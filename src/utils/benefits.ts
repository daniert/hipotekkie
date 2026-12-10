import type { MortgageData, PersonalData } from '../types';
import { BENEFITS_SOURCE, ICO_GUARANTEE, REGIONAL_BENEFITS, type BenefitContext, type RegionalBenefit } from '../data/benefits';
import { calculateMandatoryCosts, getTotalMonthlyIncome, loanToValue } from './calculations';
import { isFiniteNumber, round2, safe } from './math';

export interface BenefitMatch {
  benefit: RegionalBenefit;
  /** The data entered meets the conditions. */
  applies: boolean;
  /** Purchase tax saved compared with the general rate (0 if it doesn't lower this purchase's tax). */
  saving: number;
  /** The user chose to apply it to the figures. */
  applied: boolean;
  /** Tax amounts with the benefit. */
  taxes: { propertyTransferTax?: number; ajd?: number };
}

export interface NationalAdvantage {
  id: string;
  title: string;
  text: string;
  source: { label: string; url: string };
}

export interface BenefitsResult {
  regional: BenefitMatch[];
  national: NationalAdvantage[];
  /** Taxes to use in the figures (from the best applied benefit), if any. */
  taxOverrides: { propertyTransferTax?: number; ajd?: number };
  source: typeof BENEFITS_SOURCE;
}

export function benefitContext(m: MortgageData, p: PersonalData, isNewProperty: boolean): BenefitContext {
  const ages = p.applicants.map(a => safe(a.age)).filter(a => a > 0);
  return {
    price: Math.max(0, safe(m.propertyPrice)),
    habitual: !m.isSecondHome,
    isNewProperty,
    isProtectedHousing: m.isProtectedHousing,
    minAge: ages.length ? Math.min(...ages) : 0,
    maxAge: ages.length ? Math.max(...ages) : 0,
    children: p.applicants.reduce((t, a) => t + safe(a.children), 0),
    disability: Math.max(0, ...p.applicants.map(a => safe(a.disability))),
    largeFamily: p.largeFamily,
    singleParent: p.singleParent,
    genderViolenceVictim: p.genderViolenceVictim,
    rural: p.ruralMunicipality,
    population: p.municipalityPopulation,
    annualIncome: getTotalMonthlyIncome(p) * 12,
    ltv: loanToValue(m.propertyPrice, m.loanAmount),
  };
}

const rateOf = (rate: number | ((c: BenefitContext) => number), c: BenefitContext) => (typeof rate === 'function' ? rate(c) : rate);

/**
 * Regional tax benefits the buyers may have, deduced from the data they entered, with the tax they would save.
 * Only for the habitual home; the user decides which ones to apply to the figures.
 */
export function evaluateBenefits(m: MortgageData, p: PersonalData, isNewProperty: boolean): BenefitsResult {
  const c = benefitContext(m, p, isNewProperty);
  const general = calculateMandatoryCosts(c.price, m.loanAmount, p.region, { isNewProperty, isProtectedHousing: m.isProtectedHousing });

  const regional = REGIONAL_BENEFITS.filter(b => b.region === p.region).map((benefit): BenefitMatch => {
    const applies = c.habitual && benefit.applies(c);
    const taxes: BenefitMatch['taxes'] = {};
    if (!isNewProperty && benefit.itpRate !== undefined) taxes.propertyTransferTax = Math.round((c.price * rateOf(benefit.itpRate, c)) / 100);
    if (!isNewProperty && benefit.itpDiscount !== undefined) taxes.propertyTransferTax = Math.round(general.propertyTransferTax * (1 - benefit.itpDiscount / 100));
    if (isNewProperty && benefit.ajdRate !== undefined) taxes.ajd = Math.round((c.price * benefit.ajdRate) / 100);
    const saving = Math.max(0, general.propertyTransferTax - (taxes.propertyTransferTax ?? general.propertyTransferTax)) +
      Math.max(0, general.ajd - (taxes.ajd ?? general.ajd));
    return { benefit, applies, saving: round2(saving), applied: applies && p.appliedBenefits.includes(benefit.id), taxes };
  }).sort((a, b) => Number(b.applies) - Number(a.applies) || b.saving - a.saving);

  // The best applied benefit wins: they are not cumulative.
  const best = regional.filter(r => r.applied && r.saving > 0).sort((a, b) => b.saving - a.saving)[0];

  return { regional, national: nationalAdvantages(m, p, c), taxOverrides: best ? best.taxes : {}, source: BENEFITS_SOURCE };
}

function nationalAdvantages(m: MortgageData, p: PersonalData, c: BenefitContext): NationalAdvantage[] {
  const out: NationalAdvantage[] = [];
  const grossApprox = c.annualIncome * 1.25; // net to gross, rough
  const icoLimit = ICO_GUARANTEE.incomeLimit + ICO_GUARANTEE.perChild * c.children;
  const icoPeople = (c.maxAge > 0 && c.maxAge <= ICO_GUARANTEE.maxAge) || c.children > 0;
  if (c.habitual && icoPeople && grossApprox <= icoLimit * (p.singleParent ? 1.7 : 1)) {
    out.push({
      id: 'ico',
      title: 'Aval ICO: podrías financiar hasta el 100 %',
      text: `Por ${c.children > 0 ? 'tener hijos menores' : 'ser menor de 36'} y con tus ingresos (límite orientativo de ${Math.round(icoLimit).toLocaleString('es-ES')} € brutos al año${p.singleParent ? ', +70 % por ser familia monoparental' : ''}), ` +
        'el Estado puede avalar hasta el 20 % del préstamo (25 % con certificado energético D o mejor) para tu primera vivienda. Con él los bancos adheridos financian hasta el 100 %. ' +
        `Requisitos: patrimonio de hasta ${ICO_GUARANTEE.maxPatrimony.toLocaleString('es-ES')} €, 2 años de residencia legal y precio máximo según la provincia.` +
        (c.ltv > 80 ? ' Encaja con tu caso: financias más del 80 %.' : ''),
      source: ICO_GUARANTEE.source,
    });
  }
  if (c.isNewProperty && m.isProtectedHousing) {
    out.push({
      id: 'vpo-vat',
      title: 'Vivienda protegida: IVA superreducido',
      text: 'Las VPO de régimen especial o de promoción pública pagan el 4 % de IVA en vez del 10 % (las de régimen general, el 10 %). Ya se aplica en el cálculo si tu comunidad lo tiene. Revisa el precio máximo y los requisitos de renta de tu comunidad.',
      source: { label: 'Ley 37/1992 del IVA, art. 91.Dos', url: 'https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740' },
    });
  }
  if (m.acquisitionType === 'rentToOwn') {
    out.push({
      id: 'rent-to-own',
      title: 'Alquiler con opción a compra',
      text: (isFiniteNumber(m.rentCredit) && m.rentCredit > 0
        ? `Las rentas que te descuentan (${Math.round(m.rentCredit).toLocaleString('es-ES')} €) bajan el dinero que tienes que poner al firmar. `
        : 'Indica las rentas pagadas que te descuentan del precio: bajan el dinero que pones al firmar. ') +
        'El ITP o el IVA se paga sobre el precio total de la compraventa, no sobre lo que queda tras descontar las rentas. Algunas comunidades (Canarias, Castilla-La Mancha, Cataluña) tienen tipos propios para la opción de compra.',
      source: BENEFITS_SOURCE,
    });
  }
  if (m.acquisitionType === 'cooperative') {
    out.push({
      id: 'cooperative',
      title: 'Vivienda en cooperativa',
      text: 'La cooperativa te entrega la vivienda como obra nueva: 10 % de IVA (4 % si es VPO de régimen especial) más el AJD de tu comunidad. Suele salir más barata que una promoción, pero pagas por fases y asumes retrasos o sobrecostes.',
      source: { label: 'Ley 37/1992 del IVA, art. 91', url: 'https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740' },
    });
  }
  if (m.acquisitionType === 'selfBuild') {
    out.push({
      id: 'self-build',
      title: 'Autopromoción',
      text: 'El terreno paga ITP o 21 % de IVA; la construcción de tu vivienda, 10 % de IVA. Al terminar pagas el AJD de la escritura de obra nueva. Los bancos suelen financiar por certificaciones de obra (hipoteca autopromotor).',
      source: { label: 'Ley 37/1992 del IVA, art. 91.Uno.3', url: 'https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740' },
    });
  }
  return out;
}
