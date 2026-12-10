import type { RegionalTaxData } from '../types';

/**
 * General rates in force in December 2026, checked against official sources (see each region's `source`).
 * Reduced rates (young buyers, large families...) are not applied. Indicative only.
 * IVA on new homes: 10 %, 4 % for officially protected homes (Ley 37/1992 art. 91.Uno.1.7º and 91.Dos).
 */
export const TAX_DATA_UPDATED = 'diciembre de 2026';
/** ISO date of the last check of every rate below; a test fails when it is over a year old. */
export const TAX_DATA_AS_OF = '2026-12-09';

const HACIENDA_2026 = {
  label: 'Ministerio de Hacienda, «Tributación Autonómica. Medidas 2026», cap. IV',
  url: 'https://www.hacienda.gob.es/sgfal/financiacionterritorial/autonomica/capitulo-iv-tributacion-autonomica-2026.pdf',
  official: true,
};
const LITP = 'https://www.boe.es/buscar/act.php?id=BOE-A-1993-25359';

const flat = (rate: number) => [{ rate }];
const iva = (ajd: number) => ({ vat: 10, ajd, vatLabel: 'IVA' as const, protectedVat: 4 });

// Sorted alphabetically by display name (Spanish collation).
export const REGIONAL_TAX_DATA = {
  'andalucia': {
    name: 'Andalucía',
    itp: flat(7), // Ley 5/2021 art. 41
    newProperty: iva(1.2), // art. 49
    source: HACIENDA_2026,
  },
  'aragon': {
    name: 'Aragón',
    itp: [{ upTo: 400000, rate: 8 }, { upTo: 450000, rate: 8.5 }, { upTo: 500000, rate: 9 }, { upTo: 750000, rate: 9.5 }, { rate: 10 }], // TR D.Leg. 1/2005 art. 121-1
    newProperty: iva(1.5), // art. 122-1
    source: HACIENDA_2026,
  },
  'asturias': {
    name: 'Asturias',
    itp: [{ upTo: 300000, rate: 8 }, { upTo: 500000, rate: 9 }, { rate: 10 }], // TR D.Leg. 2/2014 art. 32
    newProperty: iva(1.2), // art. 34
    source: HACIENDA_2026,
  },
  'baleares': {
    name: 'Islas Baleares',
    itp: [{ upTo: 400000, rate: 8 }, { upTo: 600000, rate: 9 }, { upTo: 1000000, rate: 10 }, { upTo: 2000000, rate: 12 }, { rate: 13 }], // TR D.Leg. 1/2014 art. 11
    newProperty: iva(1.5), // art. 15
    source: HACIENDA_2026,
  },
  'canarias': {
    name: 'Canarias',
    itp: flat(6.5), // TR D.Leg. 1/2009 art. 31
    // AJD: art. 36 TR. IGIC: Ley 4/2012 arts. 51.1 and 58 (general 7 %, 0 % for VPO).
    newProperty: { vat: 7, ajd: 0.75, vatLabel: 'IGIC', protectedVat: 0 },
    source: HACIENDA_2026,
  },
  'cantabria': {
    name: 'Cantabria',
    itp: flat(9), // TR D.Leg. 62/2008 art. 9.1
    newProperty: iva(1.5), // art. 13.3
    source: HACIENDA_2026,
  },
  'castilla-leon': {
    name: 'Castilla y León',
    itp: [{ upTo: 250000, rate: 8 }, { rate: 10 }], // TR D.Leg. 1/2013 arts. 24.1.a and 25.1
    newProperty: iva(1.5), // art. 24.2
    source: HACIENDA_2026,
  },
  'castilla-mancha': {
    name: 'Castilla-La Mancha',
    itp: flat(9), // Ley 8/2013 art. 19.1
    newProperty: iva(1.5), // art. 21.1
    source: HACIENDA_2026,
  },
  'catalunya': {
    name: 'Cataluña',
    // D.Leg. 1/2024 art. 641-1.1, as amended by DL 5/2025 (in force 27-6-2025)
    itp: [{ upTo: 600000, rate: 10 }, { upTo: 900000, rate: 11 }, { upTo: 1500000, rate: 12 }, { rate: 13 }],
    newProperty: iva(1.5), // art. 642-1.d
    source: HACIENDA_2026,
  },
  'ceuta': {
    name: 'Ceuta',
    // State ITP 6 % and AJD 0.5 % with a 50 % bonus (LITP arts. 11.1.a, 31.2 and 57 bis).
    itp: flat(3),
    // IPSI 0.5 % on the first transmission of new homes: secondary source only, ordinance not read.
    newProperty: { vat: 0.5, ajd: 0.25, vatLabel: 'IPSI' },
    source: { label: 'Ley del ITP y AJD (RDLeg 1/1993), arts. 11, 31 y 57 bis. IPSI sin verificar en fuente oficial', url: LITP, official: false },
  },
  'valencia': {
    name: 'Comunitat Valenciana',
    // Ley 13/1997 arts. 13.Uno and 14.Cuatro, as amended by Ley 5/2025 (from 1-6-2026)
    itp: [{ upTo: 1000000, rate: 9 }, { rate: 11 }],
    newProperty: iva(1.4),
    source: HACIENDA_2026,
  },
  'extremadura': {
    name: 'Extremadura',
    itp: [{ upTo: 360000, rate: 8 }, { upTo: 600000, rate: 10 }, { rate: 11 }], // TR D.Leg. 1/2018 art. 38
    newProperty: iva(1.5), // art. 46
    source: HACIENDA_2026,
  },
  'galicia': {
    name: 'Galicia',
    itp: flat(8), // TR D.Leg. 1/2011 art. 14.Uno
    newProperty: iva(1.5), // art. 15.Uno
    source: HACIENDA_2026,
  },
  'madrid': {
    name: 'Comunidad de Madrid',
    itp: flat(6), // TR D.Leg. 1/2010
    newProperty: iva(0.75), // art. 36
    source: HACIENDA_2026,
  },
  'melilla': {
    name: 'Melilla',
    itp: flat(3), // as Ceuta (LITP arts. 11.1.a and 57 bis.3.a)
    // IPSI 4 % on property; 0.5 % only for the first transmission of VPO by the developer.
    newProperty: { vat: 4, ajd: 0.25, vatLabel: 'IPSI', protectedVat: 0.5 },
    source: {
      label: 'Ciudad Autónoma de Melilla, tipos impositivos del IPSI, y Ley del ITP y AJD',
      url: 'https://www.melilla.es/melillaportal/contenedor.jsp?seccion=s_fdes_d4_v1.jsp&codbusqueda=227&language=es&codResi=1&codMenuPN=601&codMenuSN=1&codMenuTN=182&codMenu=338&layout=contenedor.jsp',
      official: true,
    },
  },
  'murcia': {
    name: 'Región de Murcia',
    itp: flat(7.75), // TR D.Leg. 1/2010 art. 6.1, as amended by Ley 3/2025
    newProperty: iva(1.5), // art. 7.1
    source: HACIENDA_2026,
  },
  'navarra': {
    name: 'Navarra',
    itp: flat(6), // DFLeg 129/1999 art. 8.1.a
    newProperty: iva(0.5), // art. 22.2
    source: { label: 'Navarra, DFLeg 129/1999 (ITP y AJD)', url: 'https://www.lexnavarra.navarra.es/detalle.asp?r=28044', official: true },
  },
  'pais-vasco': {
    // Each foral territory has its own rules: 4 % ITP verified for Gipuzkoa and Bizkaia,
    // 0.5 % AJD only for Gipuzkoa (Álava not checked).
    name: 'País Vasco (orientativo, normativa foral)',
    itp: flat(4),
    newProperty: iva(0.5),
    source: { label: 'Gipuzkoa, Norma Foral 18/1987 (texto 2025)', url: 'https://www.gipuzkoa.eus/documents/2456431/2854433/NF+18-1987+(2025).pdf', official: false },
  },
  'la-rioja': {
    name: 'La Rioja',
    itp: flat(7), // Ley 10/2017 art. 44.1
    newProperty: iva(1), // art. 48
    source: HACIENDA_2026,
  },
} satisfies Record<string, RegionalTaxData>;

export type RegionId = keyof typeof REGIONAL_TAX_DATA;

export const DEFAULT_REGION: RegionId = 'madrid';

export const isRegionId = (value: unknown): value is RegionId =>
  typeof value === 'string' && Object.hasOwn(REGIONAL_TAX_DATA, value);

export const getRegion = (id: RegionId): RegionalTaxData => REGIONAL_TAX_DATA[id];
