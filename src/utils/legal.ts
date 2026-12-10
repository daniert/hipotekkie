import type { Applicant, MaritalRegime, MaritalStatus, MortgageData, PersonalData, RegionId, SaleData } from '../types';

/**
 * Who has to sign, by marital status and economic regime. Indicative: the notary has the last word.
 * Sources (checked December 2026): Código Civil (BOE-A-1889-4763) arts. 96, 397, 399, 834-839, 1320, 1346, 1347,
 * 1355, 1361, 1377, 1392, 1396; Código Civil de Cataluña (Ley 25/2010) arts. 231-9, 231-10, 234-3;
 * Código del Derecho Foral de Aragón (D.Leg. 1/2011) art. 190; STC 82/2016 (Valencian Ley 10/2007 annulled).
 */
const CC = 'https://www.boe.es/buscar/act.php?id=BOE-A-1889-4763';
const CCCAT = 'https://www.boe.es/buscar/act.php?id=BOE-A-2010-13312';
const STC_82_2016 = 'https://www.boe.es/buscar/doc.php?id=BOE-A-2016-5194';

export type LegalLevel = 'required' | 'warning' | 'info';

export interface LegalNotice {
  id: string;
  level: LegalLevel;
  /** Which operation it is about. */
  scope: 'purchase' | 'sale';
  title: string;
  text: string;
  source: { label: string; url: string };
}

export const MARITAL_STATUS_LABELS: Record<MaritalStatus, string> = {
  single: 'Soltero/a',
  married: 'Casado/a',
  partner: 'Pareja de hecho',
  separated: 'Separado/a de hecho',
  divorced: 'Divorciado/a o separado/a legalmente',
  widowed: 'Viudo/a',
};

export const REGIME_LABELS: Record<MaritalRegime, string> = {
  community: 'Gananciales o equivalente foral',
  separate: 'Separación de bienes',
  participation: 'Participación',
};

/** Regime that applies without a prenuptial agreement, by where the home is (vecindad civil really decides). */
export function defaultRegime(region: RegionId): MaritalRegime {
  return region === 'catalunya' || region === 'baleares' ? 'separate' : 'community';
}

/** Name of the default regime, for the help text. */
export function defaultRegimeNote(region: RegionId): string {
  const notes: Partial<Record<RegionId, string>> = {
    catalunya: 'En Cataluña, sin capitulaciones, rige la separación de bienes (art. 231-10 CCCat).',
    baleares: 'En Baleares, sin capitulaciones, rige la separación de bienes (Compilación de Derecho Civil de Baleares).',
    aragon: 'En Aragón rige el consorcio conyugal, que funciona como los gananciales (CDFA art. 210 y ss.).',
    navarra: 'En Navarra rige la sociedad de conquistas, parecida a los gananciales (Fuero Nuevo, ley 82 y ss.).',
    'pais-vasco': 'En el País Vasco rigen los gananciales, salvo para aforados de Bizkaia o Ayala (comunicación foral, Ley 5/2015).',
    valencia: 'En la Comunitat Valenciana rigen los gananciales. Si os casasteis entre 2008 y 2016 sin capitulaciones, consulta al notario (STC 82/2016).',
  };
  return notes[region] ?? 'Sin capitulaciones rige la sociedad de gananciales (art. 1316 CC).';
}

const isMarried = (a: Applicant) => a.maritalStatus === 'married' || a.maritalStatus === 'separated';
const name = (index: number, total: number) => (total > 1 ? `El titular ${index + 1}` : 'Tú');

/** Purchase and mortgage: whose signature the bank and the notary will ask for. */
export function purchaseNotices(m: MortgageData, p: PersonalData): LegalNotice[] {
  const notices: LegalNotice[] = [];
  const habitual = !m.isSecondHome;
  const total = p.applicants.length;
  p.applicants.forEach((a, i) => {
    const who = name(i, total);
    const id = (k: string) => `${k}-${a.id}`;
    if (isMarried(a) && a.regime !== 'separate' && a.regime !== 'participation' && !a.partnerIsApplicant) {
      notices.push({
        id: id('spouse-community'),
        level: 'required',
        scope: 'purchase',
        title: `${who}: tu cónyuge tiene que firmar la hipoteca`,
        text:
          'Casado en gananciales (o un régimen foral de comunidad), lo que compres con dinero común será ganancial, y para hipotecar un bien ' +
          'ganancial hacen falta los dos cónyuges. El banco te pedirá que tu cónyuge firme, al menos como hipotecante. Añádelo como titular ' +
          'si también va a pagar. Si compras con dinero privativo (una herencia, ahorros de antes de casarte), tu cónyuge debe reconocerlo en la escritura.' +
          (a.maritalStatus === 'separated' ? ' Separado de hecho sigues casado a estos efectos.' : ''),
        source: { label: 'Código Civil, arts. 1347, 1361 y 1377', url: CC },
      });
    }
    if (isMarried(a) && (a.regime === 'separate' || a.regime === 'participation') && !a.partnerIsApplicant && habitual) {
      notices.push({
        id: id('spouse-family-home'),
        level: 'warning',
        scope: 'purchase',
        title: `${who}: tu cónyuge deberá consentir si es la vivienda familiar`,
        text:
          'En separación de bienes la vivienda será solo tuya, pero para hipotecar o vender la vivienda familiar hace falta el consentimiento del otro cónyuge. ' +
          'Muchos bancos lo piden ya al firmar.',
        source: p.region === 'catalunya'
          ? { label: 'Código Civil de Cataluña, art. 231-9', url: CCCAT }
          : { label: 'Código Civil, art. 1320', url: CC },
      });
    }
    if (a.maritalStatus === 'partner' && !a.partnerIsApplicant && habitual) {
      notices.push({
        id: id('partner'),
        level: p.region === 'catalunya' ? 'warning' : 'info',
        scope: 'purchase',
        title: `${who}: pareja de hecho`,
        text: p.region === 'catalunya'
          ? 'En Cataluña la pareja estable debe consentir para hipotecar o vender la vivienda familiar, aunque sea solo tuya.'
          : 'Si compras solo, la vivienda es solo tuya: tu pareja no tiene que firmar. Algunas comunidades (Navarra, Baleares, País Vasco, Aragón) ' +
            'tienen reglas propias para la vivienda familiar: consúltalo con el notario.',
        source: { label: p.region === 'catalunya' ? 'Código Civil de Cataluña, art. 234-3' : 'Leyes autonómicas de parejas de hecho', url: p.region === 'catalunya' ? CCCAT : CC },
      });
    }
    if ((a.maritalStatus === 'divorced' || a.maritalStatus === 'widowed') && a.pendingLiquidation) {
      notices.push({
        id: id('pending-liquidation'),
        level: 'warning',
        scope: 'purchase',
        title: `${who}: tenéis los gananciales sin repartir`,
        text:
          'Hasta liquidar la sociedad de gananciales, los bienes comunes son de los dos (o de tu ex y los herederos). Si usas dinero común para esta compra, ' +
          'tu ex o los herederos pueden reclamar su parte. Conviene liquidar antes de comprar.',
        source: { label: 'Código Civil, arts. 1392 y 1396', url: CC },
      });
    }
    if (p.region === 'valencia' && isMarried(a) && a.regime === 'community') {
      notices.push({
        id: id('valencia'),
        level: 'info',
        scope: 'purchase',
        title: `${who}: régimen económico en la Comunitat Valenciana`,
        text: 'Si os casasteis entre el 1 de julio de 2008 y el 31 de mayo de 2016 sin capitulaciones, vuestro régimen podría ser el de separación de bienes. Confírmalo con el notario.',
        source: { label: 'STC 82/2016', url: STC_82_2016 },
      });
    }
  });
  // Two married applicants who say their spouse is an applicant, but only one of them says so.
  const marriedTogether = p.applicants.filter(a => isMarried(a) && a.partnerIsApplicant);
  if (marriedTogether.length === 1) {
    notices.push({
      id: 'spouse-mismatch',
      level: 'warning',
      scope: 'purchase',
      title: 'Revisa el estado civil de los titulares',
      text: 'Un titular dice que su cónyuge también es titular, pero ningún otro titular aparece como casado. Indica el estado civil de los dos.',
      source: { label: 'Código Civil, art. 1377', url: CC },
    });
  }
  return notices;
}

/** Sale: whose consent is needed today, depending on how it was acquired and what changed since. */
export function saleNotices(s: SaleData, region: RegionId): LegalNotice[] {
  if (!s.enabled) return [];
  const notices: LegalNotice[] = [];
  const add = (n: Omit<LegalNotice, 'scope'>) => notices.push({ ...n, scope: 'sale' });
  const marriedNow = s.statusNow === 'married' || s.statusNow === 'separated';

  if (s.acquisition === 'purchase' && s.statusAtPurchase === 'community') {
    if (marriedNow) {
      add({
        id: 'sale-community', level: 'required', title: 'Tienen que firmar la venta los dos cónyuges',
        text: 'La compraste casado en gananciales: es ganancial y para venderla hace falta el consentimiento de los dos. Sin él, la venta se puede anular.',
        source: { label: 'Código Civil, arts. 1377 y 1301', url: CC },
      });
    } else if (!s.liquidated) {
      add({
        id: 'sale-post-community', level: 'required',
        title: s.statusNow === 'widowed' ? 'Firman también los herederos de tu cónyuge' : 'Tiene que firmar también tu ex',
        text: 'La compraste en gananciales y la sociedad no se ha liquidado: la vivienda es de la comunidad postganancial y tienen que vender todos sus miembros. ' +
          'Liquidar antes simplifica la venta.',
        source: { label: 'Código Civil, arts. 1392, 1396 y 397', url: CC },
      });
    } else {
      add({
        id: 'sale-liquidated', level: 'info', title: 'Liquidación hecha: vende quien se la adjudicó',
        text: 'Tras liquidar los gananciales la vivienda es de quien se la adjudicó en la liquidación.', source: { label: 'Código Civil, art. 1404', url: CC },
      });
    }
  }

  const privateToSeller = s.acquisition === 'inheritance' || s.statusAtPurchase !== 'community';
  if (privateToSeller && marriedNow && s.familyHome) {
    add({
      id: 'sale-family-home', level: 'required', title: 'Tu cónyuge debe consentir la venta de la vivienda familiar',
      text: (s.statusAtPurchase === 'single' && s.acquisition === 'purchase' ? 'La compraste soltero y es tuya, ' : 'Aunque la vivienda sea solo tuya, ') +
        'si es la vivienda familiar hace falta el consentimiento de tu cónyuge (o una autorización judicial).' +
        (s.statusAtPurchase === 'single' ? ' Si se pagó parte de la hipoteca con dinero común, tu cónyuge tiene derecho a que se le reembolse.' : ''),
      source: region === 'catalunya' ? { label: 'Código Civil de Cataluña, art. 231-9', url: CCCAT } : { label: 'Código Civil, arts. 1320 y 1358', url: CC },
    });
  }
  if (s.statusNow === 'partner' && s.familyHome && region === 'catalunya') {
    add({
      id: 'sale-partner-cat', level: 'required', title: 'Tu pareja estable debe consentir la venta',
      text: 'En Cataluña la venta de la vivienda familiar necesita el consentimiento de la pareja estable aunque no sea propietaria.',
      source: { label: 'Código Civil de Cataluña, arts. 234-3 y 231-9', url: CCCAT },
    });
  }
  if (s.useAssignedToEx) {
    add({
      id: 'sale-use-assigned', level: 'required', title: 'Necesitas el consentimiento de quien tiene el uso',
      text: 'Una sentencia atribuyó el uso de la vivienda a tu ex o a tus hijos: para venderla hace falta su consentimiento o una autorización judicial, y el uso inscrito sigue al comprador.',
      source: { label: 'Código Civil, art. 96', url: CC },
    });
  }
  if (s.coOwners > 1) {
    add({
      id: 'sale-co-owners', level: 'required', title: `Tienen que firmar los ${s.coOwners} propietarios`,
      text: (s.acquisition === 'inheritance' ? 'En una herencia sin dividir, ' : 'En una copropiedad, ') +
        'vender la vivienda entera exige el acuerdo de todos. Cada uno puede vender solo su parte, y si no hay acuerdo cualquiera puede pedir la división (venta judicial).',
      source: { label: 'Código Civil, arts. 397, 399, 400 y 404', url: CC },
    });
  }
  if (s.acquisition === 'inheritance') {
    if (s.widowUsufruct) {
      add({
        id: 'sale-usufruct', level: 'required', title: 'El viudo o la viuda debe firmar también',
        text: 'El cónyuge viudo tiene el usufructo (1/3, 1/2 o 2/3 de la herencia según haya hijos o padres). Sin su firma solo se vende la nuda propiedad, que vale bastante menos.',
        source: { label: 'Código Civil, arts. 834 a 839', url: CC },
      });
    }
    add({
      id: 'sale-inheritance-taxes', level: 'info', title: 'Impuestos de una vivienda heredada',
      text: 'Al heredar ya se pagó plusvalía municipal e impuesto de sucesiones. Al vender, el valor de compra para el IRPF es el declarado en sucesiones (más gastos) y la fecha, la del fallecimiento: pon esos datos como precio y año de compra.',
      source: { label: 'Ley del IRPF, art. 36', url: 'https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764' },
    });
  }
  return notices;
}
