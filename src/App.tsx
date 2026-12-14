import { useEffect, useRef, useState } from 'react';
import { MortgageForm } from './components/forms/MortgageForm';
import { PersonalDataForm } from './components/forms/PersonalDataForm';
import { OptionalCostsForm } from './components/forms/OptionalCostsForm';
import { SaleForm } from './components/forms/SaleForm';
import { ResultsPanel } from './components/results/ResultsPanel';
import { MobileSummaryBar } from './components/results/MobileSummaryBar';
import { SupportSections } from './components/support/SupportSections';
import { Footer } from './components/support/Footer';
import { Icon, Logo } from './components/ui/Icon';
import { ICONS } from './components/ui/icons';
import { selectInputs, useMortgageStore } from './store/mortgage-store';
import { buildShareUrl } from './utils/share';
import { PwaPrompts } from './components/PwaPrompts';
import { ScenariosBar } from './components/scenarios/ScenariosBar';
import { Tabs } from './components/ui/Tabs';
import { useViewStore } from './store/view-store';
import { REPO_URL } from './components/support/links';

const COPIED_MS = 4000;

/** What sets it apart from other mortgage calculators, in plain words. */
const OPEN_SOURCE = 'Código abierto';
const PROMISES = [
  OPEN_SOURCE,
  'Tus datos no salen de tu navegador',
  'Te los llevas con una copia de seguridad',
  'Nada se envía a servidores ni a terceros',
  'Sin anuncios ni rastreo',
];

export const App = () => {
  const resetAll = useMortgageStore(s => s.resetAll);
  const [copied, setCopied] = useState(false);
  const view = useViewStore(s => s.view);
  const setView = useViewStore(s => s.setView);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleShare = async () => {
    const url = buildShareUrl(selectInputs(useMortgageStore.getState()));
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      window.prompt('Copia este enlace:', url);
    }
  };

  const demoOn = useMortgageStore(s => s.demoBackup !== null);
  const startDemo = useMortgageStore(s => s.startDemo);
  const exitDemo = useMortgageStore(s => s.exitDemo);

  const handleReset = () => {
    if (demoOn) return exitDemo();
    if (window.confirm('¿Borrar todos tus datos y volver al ejemplo?')) resetAll();
  };

  return (
    <div className="min-h-screen pb-28 xl:pb-0">
      <a
        href="#formulario"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        Saltar al formulario
      </a>
      <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 xl:py-10">
        <header className="mb-6 xl:mb-8">
          <div className="flex items-center gap-3">
            <Logo className="size-11 shrink-0" />
            <h1 className="flex-1 text-2xl font-semibold tracking-tight sm:text-3xl">Hipotekkie</h1>
            <button type="button" onClick={() => void handleShare()} className="btn btn-secondary size-11 px-0 sm:w-auto sm:px-4" aria-describedby="share-note">
              <Icon d={ICONS.share} />
              <span className="sr-only sm:not-sr-only">Compartir simulación</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary hidden md:inline-flex"
              aria-pressed={view === 'all'}
              onClick={() => setView(view === 'all' ? 'tabs' : 'all')}
            >
              {view === 'all' ? 'Ver por pestañas' : 'Ver todo en una página'}
            </button>
            <button type="button" onClick={handleReset} className="btn btn-secondary size-11 px-0 sm:w-auto sm:px-4">
              <Icon d={ICONS.reset} />
              <span className="sr-only sm:not-sr-only">Empezar de nuevo</span>
            </button>
          </div>
          <p className="mt-3 max-w-2xl text-[15px] text-muted">
            Calcula tu cuota, cuánto dinero necesitas ahorrado y si el banco te daría la hipoteca, con los impuestos de tu
            comunidad. Cambia el ejemplo por tus datos: todo se calcula al momento.
            {!demoOn && (
              <>
                {' '}
                <button type="button" className="font-medium text-accent underline underline-offset-2 hover:text-accent-strong" onClick={startDemo}>
                  Ver una simulación de demostración
                </button>
                .
              </>
            )}
          </p>
          <ul aria-label="Ventajas" className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-muted">
            {PROMISES.map(p => (
              <li key={p} className="flex items-center gap-1.5">
                <Icon d={ICONS.check} className="size-4 shrink-0 text-ok" />
                {p === OPEN_SOURCE ? <a href={REPO_URL} target="_blank" rel="noreferrer">{p}</a> : p}
              </li>
            ))}
          </ul>
          <p id="share-note" role="status" className="mt-2 text-sm font-medium text-ok empty:hidden">
            {copied ? 'Enlace copiado. Incluye tus datos (ingresos, edad, ahorros): compártelo solo con quien quieras.' : ''}
          </p>

        </header>

        <main className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_440px] xl:gap-8">
          <div id="formulario" tabIndex={-1} className="space-y-6 outline-none xl:col-start-1 xl:row-start-1">
            <ScenariosBar />
            <Tabs
              label="Secciones del formulario"
              storageKey="form-tab"
              items={[
                { id: 'mortgage', label: 'Vivienda y préstamo', content: <MortgageForm /> },
                { id: 'personal', label: 'Tus datos', content: <PersonalDataForm /> },
                { id: 'costs', label: 'Otros gastos', content: <OptionalCostsForm /> },
                { id: 'sale', label: 'Venta', content: <SaleForm /> },
              ]}
            />
          </div>

          <aside
            id="resultados"
            aria-label="Resultados"
            className="scroll-mt-4 xl:sticky xl:top-6 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:max-h-[calc(100vh-3rem)] xl:self-start xl:overflow-y-auto xl:overscroll-contain xl:rounded-2xl"
          >
            <div className="card p-4 sm:p-6">
              <h2 className="sr-only">Resultados</h2>
              <ResultsPanel />
            </div>
          </aside>

          <div className="space-y-6 xl:col-start-1 xl:row-start-2">
            <SupportSections />
          </div>
        </main>

        <Footer />
      </div>
      {demoOn && (
        <>
          {/* Soft glow around the viewport edge: the page is showing example data. */}
          <div aria-hidden className="pointer-events-none fixed inset-0 z-20 shadow-[inset_0_0_90px_8px_color-mix(in_oklab,var(--color-warn)_35%,transparent)] print:hidden" />
          <button type="button" className="btn fixed top-3 left-1/2 z-40 -translate-x-1/2 border border-warn bg-warn-soft text-warn shadow-md print:hidden" onClick={exitDemo}>
            Salir de la demostración
          </button>
        </>
      )}
      <MobileSummaryBar />
      <PwaPrompts />
    </div>
  );
};
