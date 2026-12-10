import type { RegionId } from './regional-data';

/**
 * Reduced ITP/AJD rates for the habitual home by personal situation, per region (in force in December 2026).
 * Source unless noted: Ministerio de Hacienda, «Tributación Autonómica. Medidas 2026», cap. IV, which cites each article.
 * Conditions are simplified: income limits use the applicants' net income × 12 as an approximation of the tax base.
 * País Vasco and Navarra (foral rules) are not modelled: their benefits could not be checked against primary sources.
 */
export const BENEFITS_SOURCE = {
  label: 'Ministerio de Hacienda, «Tributación Autonómica. Medidas 2026», cap. IV',
  url: 'https://www.hacienda.gob.es/sgfal/financiacionterritorial/autonomica/capitulo-iv-tributacion-autonomica-2026.pdf',
};

/** What the calculator knows about the buyers and the home, for checking conditions. */
export interface BenefitContext {
  price: number;
  habitual: boolean;
  isNewProperty: boolean;
  isProtectedHousing: boolean;
  /** Youngest and oldest applicant. */
  minAge: number;
  maxAge: number;
  children: number;
  /** Highest disability degree among the applicants, %. */
  disability: number;
  largeFamily: boolean;
  singleParent: boolean;
  genderViolenceVictim: boolean;
  rural: boolean;
  /** NaN when unknown. */
  population: number;
  /** Approximate yearly income of all applicants. */
  annualIncome: number;
  /** Loan / price, %. */
  ltv: number;
}

export interface RegionalBenefit {
  id: string;
  region: RegionId;
  /** Short name of the group or situation. */
  label: string;
  /** Conditions in plain words. */
  conditions: string;
  /** Whether the calculator's data meets the conditions. */
  applies: (c: BenefitContext) => boolean;
  /** Reduced rates (%) replacing the general ones, or a % discount on the tax. */
  itpRate?: number | ((c: BenefitContext) => number);
  ajdRate?: number;
  itpDiscount?: number;
  /** Article, to find it in the regional law. */
  article: string;
}

const young = (max: number) => (c: BenefitContext) => c.minAge > 0 && c.maxAge <= max;
const disabled = (min: number) => (c: BenefitContext) => c.disability >= min;
const upTo = (price: number) => (c: BenefitContext) => c.price <= price;
const any = (...fs: ((c: BenefitContext) => boolean)[]) => (c: BenefitContext) => fs.some(f => f(c));
const all = (...fs: ((c: BenefitContext) => boolean)[]) => (c: BenefitContext) => fs.every(f => f(c));
const large = (c: BenefitContext) => c.largeFamily;
const single = (c: BenefitContext) => c.singleParent;
const victim = (c: BenefitContext) => c.genderViolenceVictim;
const rural = (c: BenefitContext) => c.rural;
const income = (max: number) => (c: BenefitContext) => c.annualIncome <= max;
const population = (max: number) => (c: BenefitContext) => c.rural || (Number.isFinite(c.population) && c.population <= max);

export const REGIONAL_BENEFITS: RegionalBenefit[] = [
  // Madrid
  { id: 'mad-large', region: 'madrid', label: 'Familia numerosa', conditions: 'Vivienda habitual de familia numerosa.', applies: large, itpRate: 4, article: 'TR D.Leg. 1/2010, art. 29' },
  { id: 'mad-young-rural', region: 'madrid', label: 'Menores de 35 en municipio pequeño', conditions: 'Menores de 35, vivienda de hasta 250.000 € en un municipio de menos de 2.500 habitantes: AJD bonificado al 100 %.', applies: all(young(34), upTo(250000), population(2499)), ajdRate: 0, article: 'TR D.Leg. 1/2010, art. 38 bis' },
  // Cataluña
  { id: 'cat-groups', region: 'catalunya', label: 'Jóvenes, familia numerosa o monoparental, discapacidad o violencia machista', conditions: 'Hasta 35 años, familia numerosa o monoparental, discapacidad o víctima de violencia machista, con base imponible de hasta 36.000 €.', applies: all(any(young(35), large, single, disabled(33), victim), income(36000)), itpRate: 5, article: 'D.Leg. 1/2024, arts. 641-2 a 641-5 bis' },
  { id: 'cat-rural', region: 'catalunya', label: 'Municipio rural', conditions: 'Vivienda habitual en un municipio rural (lista oficial), con requisitos de renta.', applies: rural, itpRate: 4, article: 'D.Leg. 1/2024, Libro sexto' },
  // Andalucía
  { id: 'and-young', region: 'andalucia', label: 'Menores de 35', conditions: 'Menores de 35, vivienda habitual de hasta 150.000 €.', applies: all(young(34), upTo(150000)), itpRate: 3.5, ajdRate: 0.3, article: 'Ley 5/2021, art. 43' },
  { id: 'and-large-disab', region: 'andalucia', label: 'Familia numerosa o discapacidad', conditions: 'Familia numerosa o discapacidad, vivienda habitual de hasta 250.000 €.', applies: all(any(large, disabled(33)), upTo(250000)), itpRate: 3.5, ajdRate: 0.1, article: 'Ley 5/2021, art. 43' },
  { id: 'and-victim-rural', region: 'andalucia', label: 'Violencia de género o municipio en despoblación', conditions: 'Víctima de violencia de género o municipio en riesgo de despoblación, vivienda de hasta 150.000 €.', applies: all(any(victim, rural), upTo(150000)), itpRate: 3.5, ajdRate: 0.3, article: 'Ley 5/2021, art. 43' },
  { id: 'and-general', region: 'andalucia', label: 'Vivienda habitual económica', conditions: 'Vivienda habitual de hasta 150.000 €.', applies: upTo(150000), itpRate: 6, ajdRate: 1, article: 'Ley 5/2021, art. 43.1.a' },
  // Comunitat Valenciana
  { id: 'val-young', region: 'valencia', label: 'Menores de 35', conditions: 'Menores de 35, primera vivienda habitual (con límite de renta).', applies: young(34), itpRate: c => (c.price <= 180000 ? 6 : 8), article: 'Ley 13/1997, art. 13' },
  { id: 'val-groups', region: 'valencia', label: 'Familia numerosa o monoparental, discapacidad o violencia de género', conditions: 'Familia numerosa o monoparental, discapacidad de al menos el 65 % o víctima de violencia de género.', applies: any(large, single, disabled(65), victim), itpRate: c => (c.price <= 180000 ? 3 : 4), article: 'Ley 13/1997, art. 13' },
  // Galicia
  { id: 'gal-young', region: 'galicia', label: 'Menores de 36', conditions: 'Menores de 36, con patrimonio de hasta 240.000 €.', applies: young(35), itpRate: 3, ajdRate: 0.5, article: 'TR D.Leg. 1/2011, art. 14' },
  { id: 'gal-large', region: 'galicia', label: 'Familia numerosa', conditions: 'Familia numerosa, vivienda de hasta 400.000 €.', applies: all(large, upTo(400000)), itpRate: 3, ajdRate: 0.5, article: 'TR D.Leg. 1/2011, art. 14' },
  { id: 'gal-disab', region: 'galicia', label: 'Discapacidad', conditions: 'Discapacidad de al menos el 65 %.', applies: disabled(65), itpRate: 3, ajdRate: 0.5, article: 'TR D.Leg. 1/2011, art. 14' },
  { id: 'gal-victim-single', region: 'galicia', label: 'Violencia de género o familia monoparental', conditions: 'Víctima de violencia de género (vivienda de hasta 240.000 €) o familia monoparental inscrita.', applies: any(all(victim, upTo(240000)), single), itpRate: 3, article: 'TR D.Leg. 1/2011, art. 14' },
  // Castilla y León
  { id: 'cyl-young-rural', region: 'castilla-leon', label: 'Menores de 36 en municipio pequeño', conditions: 'Todos menores de 36, municipio de hasta 10.000 habitantes y vivienda de menos de 150.000 €.', applies: all(young(35), population(10000), upTo(149999)), itpRate: 0.01, ajdRate: 0.01, article: 'TR D.Leg. 1/2013, arts. 25 y 26' },
  { id: 'cyl-groups', region: 'castilla-leon', label: 'Familia numerosa, discapacidad o menores de 36', conditions: 'Familia numerosa, discapacidad de al menos el 65 %, todos menores de 36 o vivienda protegida.', applies: c => any(large, disabled(65), young(35))(c) || c.isProtectedHousing, itpRate: 4, ajdRate: 0.5, article: 'TR D.Leg. 1/2013, arts. 25 y 26' },
  // Castilla-La Mancha
  { id: 'clm-young', region: 'castilla-mancha', label: 'Menores de 36', conditions: 'Menores de 36, primera vivienda de hasta 240.000 € financiada en más del 50 %.', applies: c => young(35)(c) && c.price <= 240000 && c.ltv > 50, itpRate: 3, ajdRate: 0.25, article: 'Ley 8/2013, arts. 19 y 21' },
  { id: 'clm-groups', region: 'castilla-mancha', label: 'Familia numerosa o monoparental, discapacidad', conditions: 'Familia numerosa o monoparental o discapacidad de al menos el 65 %, primera vivienda de hasta 240.000 € financiada en más del 50 %.', applies: c => any(large, single, disabled(65))(c) && c.price <= 240000 && c.ltv > 50, itpRate: 5, ajdRate: 0.5, article: 'Ley 8/2013, arts. 19 y 21' },
  { id: 'clm-first', region: 'castilla-mancha', label: 'Primera vivienda financiada', conditions: 'Primera vivienda de hasta 240.000 € financiada en más del 50 %.', applies: c => c.price <= 240000 && c.ltv > 50, itpRate: 6, ajdRate: 0.75, article: 'Ley 8/2013, arts. 19 y 21' },
  // Aragón
  { id: 'ara-large', region: 'aragon', label: 'Familia numerosa', conditions: 'Familia numerosa (con requisitos de superficie y renta): 50 % menos de ITP.', applies: large, itpDiscount: 50, article: 'TR D.Leg. 1/2005, art. 121-5' },
  { id: 'ara-groups', region: 'aragon', label: 'Menores de 35, discapacidad o violencia de género', conditions: 'Menores de 35, discapacidad de al menos el 65 % o víctima de violencia de género, vivienda de hasta 100.000 €: 12,5 % menos de ITP.', applies: all(any(young(34), disabled(65), victim), upTo(100000)), itpDiscount: 12.5, article: 'TR D.Leg. 1/2005, art. 121-4' },
  // Asturias
  { id: 'ast-groups', region: 'asturias', label: 'Jóvenes, familia numerosa o monoparental, violencia de género o zona rural', conditions: 'Hasta 35 años, familia numerosa o monoparental, víctima de violencia de género o concejo rural en riesgo de despoblación.', applies: any(young(35), large, single, victim, rural), itpRate: c => (c.price <= 150000 ? 4 : 6), article: 'TR D.Leg. 2/2014, art. 32 bis' },
  // Cantabria
  { id: 'cant-disab65', region: 'cantabria', label: 'Discapacidad de al menos el 65 %', conditions: 'Discapacidad de al menos el 65 %.', applies: disabled(65), itpRate: 3, ajdRate: 0.05, article: 'TR D.Leg. 62/2008, art. 9.3' },
  { id: 'cant-groups', region: 'cantabria', label: 'Menores de 40, familia numerosa o monoparental, discapacidad', conditions: 'Menores de 40, familia numerosa o monoparental, discapacidad del 33 % o vivienda protegida.', applies: c => any(young(39), large, single, disabled(33))(c) || c.isProtectedHousing, itpRate: 4, ajdRate: 0.1, article: 'TR D.Leg. 62/2008, arts. 9.3 y 13.4' },
  // Murcia
  { id: 'mur-young', region: 'murcia', label: 'Hasta 40 años', conditions: 'Hasta 40 años, base imponible de menos de 40.000 €.', applies: all(young(40), income(39999)), itpRate: 3, ajdRate: 0.1, article: 'TR D.Leg. 1/2010, art. 6' },
  { id: 'mur-large-disab', region: 'murcia', label: 'Familia numerosa o discapacidad', conditions: 'Familia numerosa (base de menos de 44.000 €) o discapacidad de al menos el 65 % (menos de 40.000 €).', applies: any(all(large, income(43999)), all(disabled(65), income(39999))), itpRate: 3, ajdRate: 0.1, article: 'TR D.Leg. 1/2010, art. 6' },
  // Extremadura
  { id: 'ext-groups', region: 'extremadura', label: 'Menores de 36, familia numerosa, discapacidad o municipio pequeño', conditions: 'Menores de 36, familia numerosa, discapacidad de más del 65 % o municipio de menos de 3.000 habitantes; vivienda de hasta 200.000 € y renta de hasta 30.000 € (55.000 € en conjunta).', applies: all(any(young(35), large, disabled(66), population(2999)), upTo(200000), income(55000)), itpRate: 4, article: 'TR D.Leg. 1/2018, arts. 39 a 47 bis' },
  { id: 'ext-general', region: 'extremadura', label: 'Vivienda habitual económica', conditions: 'Vivienda habitual de hasta 200.000 € y renta de hasta 30.000 € (55.000 € en conjunta).', applies: all(upTo(200000), income(55000)), itpRate: 7, ajdRate: 0.5, article: 'TR D.Leg. 1/2018, art. 39' },
  // Baleares
  { id: 'bal-groups', region: 'baleares', label: 'Menores de 36, discapacidad, familia numerosa o monoparental', conditions: 'Menores de 36 (primera vivienda), discapacidad, familia numerosa o monoparental; vivienda de hasta 270.151,20 € (350.000 € familia numerosa especial).', applies: c => any(young(35), disabled(33), large, single)(c) && c.price <= (c.largeFamily ? 350000 : 270151.2), itpRate: 2, ajdRate: 0.5, article: 'TR D.Leg. 1/2014, art. 10 y DA 5ª' },
  { id: 'bal-habitual', region: 'baleares', label: 'Vivienda habitual económica', conditions: 'Única vivienda habitual de hasta 270.151,20 €.', applies: upTo(270151.2), itpRate: 4, ajdRate: 1, article: 'TR D.Leg. 1/2014, art. 10' },
  // Canarias
  { id: 'can-groups', region: 'canarias', label: 'Familia numerosa o monoparental, discapacidad', conditions: 'Familia numerosa o monoparental o discapacidad de al menos el 65 %, renta de hasta 46.455 €.', applies: all(any(large, single, disabled(65)), income(46455)), itpRate: 1, article: 'TR D.Leg. 1/2009, arts. 31 a 36' },
  { id: 'can-habitual', region: 'canarias', label: 'Vivienda habitual económica', conditions: 'Única vivienda habitual de hasta 200.000 €.', applies: upTo(200000), itpRate: 5, ajdRate: 0.4, article: 'TR D.Leg. 1/2009, art. 32' },
  // La Rioja
  { id: 'rio-young', region: 'la-rioja', label: 'Menores de 40', conditions: 'Menores de 40, primera vivienda habitual.', applies: young(39), itpRate: c => (c.rural ? 3 : 4), article: 'Ley 10/2017, art. 45' },
  { id: 'rio-large-disab', region: 'la-rioja', label: 'Familia numerosa o discapacidad', conditions: 'Familia numerosa o discapacidad de al menos el 33 %.', applies: any(large, disabled(33)), itpRate: 5, ajdRate: 0.1, article: 'Ley 10/2017, art. 45' },
];

/** Línea de avales ICO para la primera vivienda (jóvenes y familias con menores), extended to 31-12-2027. */
export const ICO_GUARANTEE = {
  maxAge: 35,
  /** Gross yearly income limit (4.5 × IPREM) plus an amount per minor. */
  incomeLimit: 37800,
  perChild: 2520,
  maxPatrimony: 100000,
  source: { label: 'Línea de avales ICO (Real Decreto-ley 42/2021 y adenda 2026)', url: 'https://www.ico.es/linea-avales-hipotecas-primera-vivienda' },
};
