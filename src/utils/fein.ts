import type { InterestType, LinkedProductKind } from '../types';

/**
 * Reads the key figures of a FEIN (Ficha Europea de Información Normalizada, Ley 5/2019 annex I) from its text.
 * Banks lay it out differently, so every field is optional: the user reviews what was found before applying it.
 */
export interface FeinProduct {
  kind: LinkedProductKind;
  name: string;
  rateReduction: number;
  /** Yearly premium or fee, when the FEIN states it. */
  annualCost?: number;
  /** Single premium paid when signing. */
  upfrontCost?: number;
  /** Years the bonus lasts, when shorter than the loan. */
  years?: number;
}

export interface FeinData {
  bank?: string;
  loanAmount?: number;
  propertyPrice?: number;
  termYears?: number;
  interestType?: InterestType;
  interestRate?: number;
  euribor?: number;
  spread?: number;
  fixedYears?: number;
  /** % of the loan. */
  openingCommission?: number;
  /** TAE stated by the bank, to compare with ours. */
  apr?: number;
  products: FeinProduct[];
}

/** "200.000,50" → 200000.5 */
export const parseEsNumber = (s: string) => Number(s.replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));

const AMOUNT = String.raw`(\d{1,3}(?:[.\s]\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)\s*(?:€|euros|EUR)`;
// Some banks write decimals with a point ("4.114%", "0.50 puntos"); a percentage never has thousands.
const PERCENT = String.raw`(-?\d{1,2}(?:[.,]\d{1,4})?)\s*%`;
/** "2,60" or "2.60" → 2.6 */
const parsePercent = (s: string) => Number(s.replace(',', '.'));
const GAP = String.raw`[^\d%€]{0,90}?`;

function find(text: string, labels: string, value: string): string | undefined {
  return new RegExp(`(?:${labels})${GAP}${value}`, 'i').exec(text)?.[1];
}

const BANKS = /\b(Banco Santander|Santander|BBVA|CaixaBank|Banco Sabadell|Sabadell|Bankinter|ING|Unicaja|Abanca|Ibercaja|Kutxabank|Cajamar|Openbank|EVO Banco|MyInvestor|Deutsche Bank|Caja Rural(?: de [A-ZÁÉÍÓÚ][a-záéíóúñ]+)?|Cajasiete|Caja de Ingenieros|Globalcaja|Eurocaja Rural|Triodos|Arquia|Laboral Kutxa|Banca March|Targobank|UCI)\b/i;

const PRODUCT_WORDS: [LinkedProductKind, RegExp, string][] = [
  ['payroll', /n[óo]mina|ingresos/i, 'Nómina domiciliada'],
  ['homeInsurance', /seguro (?:del? )?hogar|multirriesgo/i, 'Seguro de hogar del banco'],
  ['lifeInsurance', /seguro (?:de )?vida/i, 'Seguro de vida del banco'],
  ['card', /tarjeta/i, 'Tarjeta con uso mínimo'],
  ['pensionPlan', /plan(?:es)? de pensiones|aportaci[oó]n/i, 'Plan de pensiones'],
  ['alarm', /alarma/i, 'Alarma del banco'],
];

export function parseFeinText(raw: string): FeinData {
  // Worked examples ("Ejemplo: … precio de compra de 100.000 € …") are not the offer.
  const text = raw.replace(/\s+/g, ' ').replace(/(?:Ejemplo\s*:|Supuesto (?:un|una)\b).{0,400}?\.\s/gi, ' ');
  const num = (v?: string) => (v === undefined ? undefined : parseEsNumber(v));
  const pct = (v?: string) => (v === undefined ? undefined : parsePercent(v));
  const data: FeinData = { products: [] };

  // Known bank names first; otherwise the lender named in the template ("Prestamista: …").
  data.bank =
    BANKS.exec(text)?.[1] ??
    /(?:[Ee]ntidad )?[Pp]restamista\s*:\s*((?:(?!Precio|Importe|Domicilio|Duraci|Valor)[A-ZÁÉÍÓÚÑ][\wáéíóúñ]*\s?){1,4})/.exec(text)?.[1]?.trim();
  data.loanAmount = num(find(text, String.raw`importe (?:total |y moneda )?(?:del )?(?:pr[ée]stamo|cr[ée]dito)(?: que se concede)?|capital (?:del pr[ée]stamo|prestado)`, AMOUNT)) ??
    // Representative examples: "Importe : 150.000 €", "(i) importe 150.000 euros".
    num(new RegExp(String.raw`\bimporte\s*:?\s*${AMOUNT}`, 'i').exec(text)?.[1]);
  data.propertyPrice = num(find(text, String.raw`precio (?:de )?(?:compra(?:venta)?|adquisici[oó]n)|valor (?:estimado |de tasaci[oó]n )?(?:del )?(?:bien|inmueble|de la vivienda)`, AMOUNT));

  // The loan's own term first; a bare "plazo" is often a maximum or a deadline ("plazo máximo de 30 años").
  const term = [
    String.raw`(?:duraci[oó]n|plazo) del pr[ée]stamo(?: es de)?\s*:?\s*(\d{1,3})\s*(años|meses)`,
    String.raw`duraci[oó]n${GAP}(\d{1,3})\s*(años|meses)`,
    String.raw`\bplazo\s*:\s*(\d{1,3})\s*(años|meses)`,
    String.raw`plazo(?! m[áa]xim)${GAP}(\d{1,3})\s*(años|meses)`,
  ]
    .map(re => new RegExp(re, 'i').exec(text))
    .find(Boolean);
  const termValue = term?.[1];
  const termUnit = term?.[2];
  if (termValue) data.termYears = termUnit?.toLowerCase() === 'meses' ? Math.round(Number(termValue) / 12) : Number(termValue);

  // Official template: "Clase de tipo de interés aplicable: fijo / variable / mixto".
  const kind = /clase de tipo de inter[eé]s(?: aplicable)?\W{0,5}(fijo|variable|mixto)/i.exec(text)?.[1]?.toLowerCase();
  if (kind) data.interestType = kind === 'mixto' ? 'mixed' : kind === 'variable' ? 'variable' : 'fixed';
  else if (/tipo (?:de inter[eé]s )?mixto|inter[eé]s mixto/i.test(text)) data.interestType = 'mixed';
  else if (/tipo (?:de inter[eé]s )?variable|inter[eé]s variable/i.test(text)) data.interestType = 'variable';
  else if (/tipo (?:de inter[eé]s )?fijo|inter[eé]s fijo/i.test(text)) data.interestType = 'fixed';

  // An introductory rate ("fijo del 2,60 % los 12 primeros meses y … fijo de 3,60 %, a partir…"): keep the rate for the rest of the term.
  const stepped = new RegExp(String.raw`${PERCENT}\s*(?:los|durante los)\s+\d{1,2}\s+primeros\s+(?:meses|años)[^%]{0,60}?${PERCENT}`, 'i').exec(text)?.[2];
  data.interestRate = pct(stepped) ?? pct(find(text, String.raw`\bTIN\b|tipo (?:de )?inter[eé]s (?:deudor |nominal |fijo |inicial )*(?:anual )?`, PERCENT));
  const indexed = data.interestType !== 'fixed';
  data.spread = indexed ? pct(find(text, 'diferencial', PERCENT)) : undefined;
  // The Euribor value, not the spread that often follows it ("Euríbor + diferencial 0,75 %").
  data.euribor = !indexed ? undefined : pct(
    find(text, String.raw`eur[ií]bor(?: a (?:12 meses|un año))? (?:vigente|actual|de referencia|publicado)`, PERCENT) ??
      new RegExp(String.raw`eur[ií]bor(?: a (?:12 meses|un año))?[^\d%€+]{0,40}?${PERCENT}`, 'i').exec(text)?.[1],
  );
  data.apr = pct(find(text, String.raw`\bTAE(?:\s*variable)?\b|tasa anual equivalente`, PERCENT));
  const fixed = /(?:primeros|durante(?: los)?)\s+(\d{1,2})\s+(?:primeros\s+)?años/i.exec(text);
  if (data.interestType === 'mixed' && fixed?.[1]) data.fixedYears = Number(fixed[1]);

  const commissionPct = pct(find(text, String.raw`comisi[oó]n (?:de )?apertura`, PERCENT));
  const commissionEur = num(find(text, String.raw`comisi[oó]n (?:de )?apertura`, AMOUNT));
  if (commissionPct !== undefined) data.openingCommission = commissionPct;
  else if (commissionEur !== undefined && data.loanAmount) data.openingCommission = Math.round((commissionEur / data.loanAmount) * 10000) / 100;

  // Linked products laid out as a table ("… Seguro de vida … 0,25% 535,26 €"): each bonus closes a row and its yearly cost follows it.
  const table = /listado de productos.{0,200}?bonificaci/i.exec(text);
  if (table) {
    const rows = text.slice(table.index, table.index + 8000);
    const cell = new RegExp(String.raw`(\d,\d{1,4})\s*%(?:\s*${AMOUNT})?`, 'gi');
    let start = 0;
    for (const m of rows.matchAll(cell)) {
      const label = rows.slice(start, m.index);
      start = m.index + m[0].length;
      const product = PRODUCT_WORDS.find(([, re]) => re.test(label));
      const rateReduction = parsePercent(m[1] ?? '');
      if (!product || !(rateReduction > 0 && rateReduction <= 2) || data.products.some(p => p.kind === product[0])) continue;
      data.products.push({ kind: product[0], name: product[2], rateReduction, ...(m[2] !== undefined && { annualCost: parseEsNumber(m[2]) }) });
    }
  }

  // Linked products, sentence by sentence: "Seguro de hogar: bonificación de 0,15 %, prima anual de 280 €."
  if (!data.products.length && /bonific/i.test(text)) {
    for (const sentence of raw.replace(/\s+/g, ' ').split(/;|•|\.\s+(?=[A-ZÁÉÍÓÚÑ\d])/)) {
      const product = PRODUCT_WORDS.find(([, re]) => re.test(sentence));
      const rate = /(\d[,.]\d{1,3}|0)\s*(?:%|puntos)/.exec(sentence)?.[1];
      if (!product || rate === undefined || data.products.some(p => p.kind === product[0])) continue;
      const rateReduction = parsePercent(rate);
      if (!(rateReduction > 0 && rateReduction <= 2)) continue;
      const upfront = new RegExp(String.raw`prima [úu]nica(?: de)?\s*${AMOUNT}`, 'i').exec(sentence)?.[1];
      const annual = new RegExp(String.raw`(?:prima|coste|cuota|aportaci[oó]n)(?! [úu]nica)(?: anual)?(?: de)?\s*${AMOUNT}`, 'i').exec(sentence)?.[1];
      const years = /durante (?:los )?(\d{1,2}) (?:primeros )?años/i.exec(sentence)?.[1];
      data.products.push({
        kind: product[0],
        name: product[2],
        rateReduction,
        ...(annual !== undefined && { annualCost: parseEsNumber(annual) }),
        ...(upfront !== undefined && { upfrontCost: parseEsNumber(upfront) }),
        ...(years !== undefined && { years: Number(years) }),
      });
    }
  }

  // Drop absurd values (a misread page number, a date...).
  const sane = (v: number | undefined, min: number, max: number) => (v !== undefined && v >= min && v <= max ? v : undefined);
  data.loanAmount = sane(data.loanAmount, 1000, 10_000_000);
  data.propertyPrice = sane(data.propertyPrice, 1000, 50_000_000);
  data.termYears = sane(data.termYears, 1, 50);
  // A 0 % TIN or TAE is a promotional financing of something else, not the loan.
  data.interestRate = sane(data.interestRate, 0.01, 20);
  data.spread = sane(data.spread, 0, 10);
  data.euribor = sane(data.euribor, -2, 10);
  data.apr = sane(data.apr, 0.01, 25);
  data.openingCommission = sane(data.openingCommission, 0, 5);
  data.fixedYears = sane(data.fixedYears, 1, 40);
  return data;
}

/** Text of a PDF, page by page, read in the browser (pdf.js, loaded only when needed). Scanned PDFs have no text. */
/** Bigger files are refused before parsing: a real FEIN is a few hundred KB. */
export const MAX_PDF_BYTES = 20 * 1024 * 1024;

export async function readPdfText(file: File): Promise<string> {
  if (file.size > MAX_PDF_BYTES) throw new Error('PDF too large');
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 30); i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    pages.push(content.items.map(item => ('str' in item ? item.str : '')).join(' '));
  }
  return pages.join('\n');
}
