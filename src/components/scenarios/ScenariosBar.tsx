import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { selectInputs, useMortgageStore } from '../../store/mortgage-store';
import { PrintOffers } from './PrintOffers';
import { MAX_EXPORT_CHARS, MAX_HOMES, MAX_OFFERS, buildHomeShareUrl, exportHomes, parseExport } from '../../utils/scenarios';

/** "⋯" menu built on <details>: closes after picking an item or clicking outside. */
const Menu = ({ label, children }: { label: string; children: (close: () => void) => ReactNode }) => {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  // Opens towards the side with room: right-aligned unless the button is too close to the left edge.
  const [alignLeft, setAlignLeft] = useState(false);
  const close = () => setOpen(false);
  useEffect(() => {
    const close = () => setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  return (
    <details ref={ref} className="relative" open={open}
      onToggle={e => {
        const el = e.currentTarget;
        setAlignLeft(el.getBoundingClientRect().right < 220);
        setOpen(el.open);
      }}
    >
      <summary className="btn btn-ghost size-10 list-none px-0 text-lg [&::-webkit-details-marker]:hidden" aria-label={label} title={label}>
        ⋯
      </summary>
      <div role="menu" className={`absolute ${alignLeft ? 'left-0' : 'right-0'} z-30 mt-1 flex min-w-48 flex-col rounded-xl border border-line bg-surface p-1 shadow-lg`}>
        {children(close)}
      </div>
    </details>
  );
};

const MenuItem = ({ onClick, danger, disabled, children }: { onClick: () => void; danger?: boolean; disabled?: boolean; children: ReactNode }) => (
  <button
    type="button"
    role="menuitem"
    disabled={disabled}
    onClick={onClick}
    className={`rounded-lg px-3 py-2 text-left text-sm hover:bg-subtle disabled:opacity-50 ${danger ? 'text-bad' : 'text-fg'}`}
  >
    {children}
  </button>
);

/** Inline name editor: Enter or leaving saves, Escape cancels. */
const NameInput = ({ initial, label, onDone }: { initial: string; label: string; onDone: (name: string | null) => void }) => {
  const [value, setValue] = useState(initial);
  return (
    <input
      autoFocus
      className="input h-10 w-48 py-1"
      aria-label={label}
      value={value}
      maxLength={60}
      onChange={e => setValue(e.target.value)}
      onBlur={() => onDone(value.trim() || null)}
      onKeyDown={e => {
        if (e.key === 'Enter') onDone(value.trim() || null);
        if (e.key === 'Escape') onDone(null);
      }}
    />
  );
};

/** Saved homes, each with its offers: switch, create, rename, duplicate, delete, export, import and share. */
export const ScenariosBar = () => {
  const homes = useMortgageStore(s => s.homes);
  const activeHomeId = useMortgageStore(s => s.activeHomeId);
  const activeOfferId = useMortgageStore(s => s.activeOfferId);
  const actions = useMortgageStore.getState();
  const home = homes.find(h => h.id === activeHomeId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null); // 'home' or an offer id
  const homeSelect = useId();
  const [printing, setPrinting] = useState(false);
  const stopPrinting = useCallback(() => setPrinting(false), []);

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportHomes(homes)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'hipotekkie-viviendas.json' });
    a.click();
    URL.revokeObjectURL(url);
  };
  const upload = async (file: File) => {
    const parsed = file.size > MAX_EXPORT_CHARS * 4 ? null : parseExport(await file.text(), selectInputs(useMortgageStore.getState()));
    const count = parsed ? actions.importHomes(parsed) : 0;
    setNote(count > 0 ? `${count === 1 ? 'Vivienda importada' : `${count} viviendas importadas`}.` : 'El fichero no es una exportación de Hipotekkie.');
  };
  const shareHome = async () => {
    if (!home) return;
    try {
      await navigator.clipboard.writeText(buildHomeShareUrl(home));
      setNote('Enlace copiado: abre esta vivienda con todas sus ofertas. Lleva el precio y las condiciones, no tus datos personales.');
    } catch {
      setNote('No se ha podido copiar el enlace.');
    }
  };

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept="application/json,.json"
      className="hidden"
      aria-label="Fichero de viviendas a importar"
      onChange={e => {
        const f = e.target.files?.[0];
        if (f) void upload(f);
        e.target.value = '';
      }}
    />
  );

  if (homes.length === 0) {
    return (
      <section aria-labelledby="scenarios-title" className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="scenarios-title" className="text-base font-semibold">¿Comparas viviendas u ofertas?</h2>
          <p className="mt-0.5 text-[13px] text-muted">Guarda esta simulación y añade las ofertas de cada banco para verlas lado a lado.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary" onClick={actions.addHome}>Guardar esta simulación</button>
          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>Importar</button>
        </div>
        {fileInput}
        <p role="status" className="w-full text-sm text-ok empty:hidden">{note}</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="scenarios-title" className="card p-4 sm:p-5">
      <h2 id="scenarios-title" className="sr-only">Mis viviendas y ofertas</h2>

      {/* Home: which one you are editing, and what to do with it */}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor={homeSelect} className="field-label">Vivienda</label>
          {renaming === 'home' && home ? (
            <NameInput initial={home.name} label="Nombre de la vivienda" onDone={name => { if (name) actions.renameHome(home.id, name); setRenaming(null); }} />
          ) : (
            <select id={homeSelect} className="input" value={activeHomeId ?? ''} onChange={e => e.target.value && actions.selectHome(e.target.value)}>
              {!home && <option value="">Simulación sin guardar</option>}
              {homes.map(h => <option key={h.id} value={h.id}>{h.name} · {h.offers.length} {h.offers.length === 1 ? 'oferta' : 'ofertas'}</option>)}
            </select>
          )}
        </div>
        <button type="button" className="btn btn-secondary" onClick={actions.addHome} disabled={homes.length >= MAX_HOMES}>+ Vivienda</button>
        <Menu label="Más acciones de viviendas">
          {close => (
            <>
              {home && <MenuItem onClick={() => { close(); setRenaming('home'); }}>Cambiar nombre</MenuItem>}
              {home && <MenuItem onClick={() => { close(); actions.duplicateHome(home.id); }} disabled={homes.length >= MAX_HOMES}>Duplicar</MenuItem>}
              {home && <MenuItem onClick={() => { close(); void shareHome(); }}>Copiar enlace para compartir</MenuItem>}
              {home && <MenuItem onClick={() => { close(); setPrinting(true); }}>Imprimir ofertas (PDF)</MenuItem>}
              <MenuItem onClick={() => { close(); download(); }}>Exportar todas (JSON)</MenuItem>
              <MenuItem onClick={() => { close(); fileRef.current?.click(); }}>Importar</MenuItem>
              {home && (
                <MenuItem danger onClick={() => { close(); if (window.confirm(`¿Borrar «${home.name}» y sus ${home.offers.length} ofertas?`)) actions.deleteHome(home.id); }}>
                  Borrar vivienda
                </MenuItem>
              )}
            </>
          )}
        </Menu>
        {fileInput}
        {printing && home && <PrintOffers shared={selectInputs(useMortgageStore.getState())} home={home} onDone={stopPrinting} />}
      </div>

      {home ? (
        <div className="mt-4 border-t border-line pt-4">
          <p className="field-label">Ofertas de esta vivienda</p>
          <div role="group" aria-label={`Ofertas de ${home.name}`} className="flex flex-wrap items-center gap-1.5">
            {home.offers.map(o =>
              renaming === o.id ? (
                <NameInput key={o.id} initial={o.name} label="Nombre de la oferta" onDone={name => { if (name) actions.renameOffer(o.id, name); setRenaming(null); }} />
              ) : (
                <button
                  key={o.id}
                  type="button"
                  className="chip"
                  aria-pressed={o.id === activeOfferId}
                  onClick={() => actions.selectOffer(o.id)}
                  onDoubleClick={() => setRenaming(o.id)}
                  title="Doble clic para cambiar el nombre"
                >
                  {o.name}
                </button>
              ),
            )}
            <button type="button" className="chip border-dashed text-muted" onClick={actions.addOffer} disabled={home.offers.length >= MAX_OFFERS}>
              + Oferta
            </button>
            {activeOfferId && (
              <Menu label="Más acciones de la oferta">
                {close => (
                  <>
                    <MenuItem onClick={() => { close(); setRenaming(activeOfferId); }}>Cambiar nombre de la oferta</MenuItem>
                    <MenuItem danger disabled={home.offers.length <= 1} onClick={() => { close(); actions.deleteOffer(activeOfferId); }}>
                      Borrar oferta{home.offers.length <= 1 ? ' (es la única)' : ''}
                    </MenuItem>
                  </>
                )}
              </Menu>
            )}
          </div>
          <p className="mt-2 text-[13px] text-muted">
            Lo que cambies abajo se guarda en la oferta marcada. «+ Oferta» copia la actual para que solo cambies las condiciones del banco.
          </p>
        </div>
      ) : (
        <p className="mt-2 text-[13px] text-muted">Estás con una simulación sin guardar: elige una vivienda o pulsa «+ Vivienda» para guardarla.</p>
      )}
      <p role="status" className="mt-2 text-sm text-ok empty:hidden">{note}</p>
    </section>
  );
};
