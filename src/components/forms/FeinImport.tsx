import { useRef, useState } from 'react';
import { useMortgageStore } from '../../store/mortgage-store';
import type { MortgageData } from '../../types';
import { parseFeinText, readPdfText, type FeinData, type FeinProduct } from '../../utils/fein';
import { formatEuro, formatPercent } from '../../utils/format';
import { INTEREST_TYPE_LABELS } from '../../utils/constants';

type Field = Exclude<keyof FeinData, 'bank' | 'products' | 'apr'>;
const LABELS: Record<Field, string> = {
  propertyPrice: 'Precio de la vivienda',
  loanAmount: 'Importe del préstamo',
  termYears: 'Plazo',
  interestType: 'Tipo de interés',
  interestRate: 'TIN',
  euribor: 'Euríbor',
  spread: 'Diferencial',
  fixedYears: 'Años a tipo fijo',
  openingCommission: 'Comisión de apertura',
};
const show = (field: Field, v: FeinData[Field]) =>
  field === 'interestType' ? INTEREST_TYPE_LABELS[v as keyof typeof INTEREST_TYPE_LABELS]
  : field === 'termYears' || field === 'fixedYears' ? `${String(v)} años`
  : field === 'propertyPrice' || field === 'loanAmount' ? formatEuro(v as number)
  : formatPercent(v as number);

/** Product fields from the FEIN; what it does not state keeps its value. */
const productFields = (p: FeinProduct) => ({
  rateReduction: p.rateReduction,
  active: true,
  ...(p.annualCost !== undefined && { annualCost: p.annualCost }),
  ...(p.upfrontCost !== undefined && { upfrontCost: p.upfrontCost }),
  ...(p.years !== undefined && { years: p.years }),
});

const productDetails = (p: FeinProduct) =>
  [
    p.annualCost !== undefined && `${formatEuro(p.annualCost)}/año`,
    p.upfrontCost !== undefined && `pago único ${formatEuro(p.upfrontCost)}`,
    p.years !== undefined && `durante ${p.years} años`,
  ].filter(Boolean).join(' · ');

/** Upload a FEIN (PDF, read in the browser) and copy its figures into the simulation after reviewing them. */
export const FeinImport = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<FeinData | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState('');

  const read = async (file: File) => {
    setStatus('Leyendo la FEIN…');
    try {
      const parsed = parseFeinText(await readPdfText(file));
      const found = (Object.keys(LABELS) as Field[]).filter(f => parsed[f] !== undefined);
      if (found.length === 0 && parsed.products.length === 0) {
        setData(null);
        setStatus('No hemos encontrado datos en el PDF. Si es un escaneo (una foto), no tiene texto que leer: copia los datos a mano.');
        return;
      }
      setData(parsed);
      setChosen(new Set([...found, ...parsed.products.map(p => `product:${p.kind}`)]));
      setStatus('');
    } catch {
      setData(null);
      setStatus('No se ha podido leer el PDF.');
    }
  };

  const apply = () => {
    if (!data) return;
    const s = useMortgageStore.getState();
    // With saved homes, the FEIN becomes a new offer of the active home, named after the bank.
    if (s.activeHomeId) {
      s.addOffer();
      const offerId = useMortgageStore.getState().activeOfferId;
      if (offerId && data.bank) s.renameOffer(offerId, data.bank);
    }
    const changes: Partial<MortgageData> = {};
    for (const f of Object.keys(LABELS) as Field[]) {
      if (chosen.has(f) && data[f] !== undefined) Object.assign(changes, { [f]: data[f] });
    }
    // Price first, so the loan amount is not rescaled after it.
    if (changes.propertyPrice !== undefined) s.setMortgageData({ propertyPrice: changes.propertyPrice });
    s.setMortgageData(changes);
    for (const p of data.products) {
      if (!chosen.has(`product:${p.kind}`)) continue;
      // Same kind already listed: update it instead of adding a duplicate.
      const existing = useMortgageStore.getState().mortgageData.linkedProducts.find(x => x.kind === p.kind);
      if (existing) {
        s.updateLinkedProduct(existing.id, productFields(p));
        continue;
      }
      const before = new Set(useMortgageStore.getState().mortgageData.linkedProducts.map(x => x.id));
      s.addLinkedProduct(p.kind);
      const added = useMortgageStore.getState().mortgageData.linkedProducts.find(x => !before.has(x.id));
      if (added) s.updateLinkedProduct(added.id, productFields(p));
    }
    setStatus(`Datos de la FEIN aplicados${s.activeHomeId ? ' en una oferta nueva' : ''}. Revisa los costes de los productos vinculados.`);
    setData(null);
  };

  const toggle = (key: string) => setChosen(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });

  return (
    <div className="mb-5 rounded-xl bg-subtle p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          <strong className="font-semibold">¿Tienes la FEIN del banco?</strong>{' '}
          <span className="text-muted">Súbela y rellenamos los datos. El PDF se lee en tu navegador: no se envía a ningún sitio.</span>
        </p>
        <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>Subir FEIN (PDF)</button>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          aria-label="FEIN en PDF"
          onChange={e => {
            const f = e.target.files?.[0];
            if (f) void read(f);
            e.target.value = '';
          }}
        />
      </div>
      {data && (
        <div className="mt-3" data-testid="fein-review">
          <p className="text-sm font-medium">Hemos encontrado{data.bank ? ` (${data.bank})` : ''}: marca lo que quieras usar.</p>
          <ul className="mt-2 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
            {(Object.keys(LABELS) as Field[]).filter(f => data[f] !== undefined).map(f => (
              <li key={f}>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={chosen.has(f)} onChange={() => toggle(f)} />
                  {LABELS[f]}: <strong className="tabular-nums">{show(f, data[f])}</strong>
                </label>
              </li>
            ))}
            {data.products.map(p => (
              <li key={p.kind}>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={chosen.has(`product:${p.kind}`)} onChange={() => toggle(`product:${p.kind}`)} />
                  <span>
                    {p.name}: <strong className="tabular-nums">−{formatPercent(p.rateReduction)}</strong>
                    {productDetails(p) && <span className="block text-[13px] text-muted">{productDetails(p)}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {data.apr !== undefined && <p className="mt-2 text-[13px] text-muted">TAE de la FEIN: {formatPercent(data.apr)}. Compárala con la que calculamos.</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn btn-primary" onClick={apply} disabled={chosen.size === 0}>Aplicar</button>
            <button type="button" className="btn btn-ghost" onClick={() => setData(null)}>Cancelar</button>
          </div>
        </div>
      )}
      <p role="status" className="mt-2 text-sm empty:hidden">{status}</p>
    </div>
  );
};
