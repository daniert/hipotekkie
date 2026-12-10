import { useDeferredValue } from 'react';
import { useMortgageStore, useResults } from '../../store/mortgage-store';
import { getRegion } from '../../data/regional-data';
import { PaymentSummary } from './PaymentSummary';
import { CashNeeded } from './CashNeeded';
import { AffordabilityBox } from './AffordabilityBox';
import { BankRatios } from './BankRatios';
import { Tips } from './Tips';
import { CostDetails } from './CostDetails';
import { Comparisons } from './Comparisons';
import { BonusVerdict } from './BonusVerdict';
import { Amortization } from './Amortization';
import { SaleSummary } from './SaleSummary';
import { focusFirstInvalidField } from './focus';
import { LegalNotices } from './LegalNotices';
import { BenefitsPanel } from './BenefitsPanel';
import { OffersComparison } from './OffersComparison';
import { Tabs } from '../ui/Tabs';

/** Every result, most important first; details are collapsed. */
export const ResultsPanel = () => {
  // Deferred like the results, so inputs and figures always match.
  const mortgageData = useDeferredValue(useMortgageStore(s => s.mortgageData));
  const isNewProperty = useDeferredValue(useMortgageStore(s => s.isNewProperty));
  const saleData = useDeferredValue(useMortgageStore(s => s.saleData));
  const ownSavings = useDeferredValue(useMortgageStore(s => s.personalData.savings));
  const { result, validation, personalData, verdict, savingsGap, tips, affordability, terms, rateTypes, scenarios, bonus, sale, combined, legal, benefits } =
    useResults();

  if (!result || !verdict) {
    return (
      <div className="space-y-6">
      <div role="alert" className="rounded-xl bg-warn-soft p-4 text-warn">
        <p className="text-sm font-semibold">Revisa estos datos para ver el cálculo:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {validation.errors.map(e => <li key={e}>{e}</li>)}
        </ul>
        <button type="button" className="btn btn-secondary mt-3" onClick={focusFirstInvalidField}>
          Ir al dato que falta
        </button>
      </div>
      <LegalNotices notices={legal} />
      </div>
    );
  }

  const region = getRegion(personalData.region);

  return (
    <div className="space-y-6">
      <PaymentSummary result={result} verdict={verdict} mortgageData={mortgageData} />

      {validation.warnings.length > 0 && (
        <ul className="list-disc space-y-1 rounded-xl bg-warn-soft py-3 pr-4 pl-8 text-sm text-warn">
          {validation.warnings.map(w => <li key={w}>{w}</li>)}
        </ul>
      )}

      <Tabs
        label="Secciones de resultados"
        fill
        storageKey="results-tab"
        items={[
          {
            id: 'summary',
            label: 'Resumen',
            content: (
              <>
                <OffersComparison />
                <CashNeeded result={result} region={region} isNewProperty={isNewProperty} savingsGap={savingsGap} />
                {affordability && <AffordabilityBox affordability={affordability} hasSavings={savingsGap !== null} />}
                <BankRatios result={result} mortgageData={mortgageData} personalData={personalData} />
              </>
            ),
          },
          {
            id: 'advice',
            label: 'Consejos',
            content: (
              <>
                <LegalNotices notices={legal} />
                {benefits && <BenefitsPanel benefits={benefits} isNewProperty={isNewProperty} />}
                <Tips tips={tips} />
              </>
            ),
          },
          ...(sale
            ? [{
                id: 'sale',
                label: 'Venta',
                content: <SaleSummary sale={sale} saleData={saleData} combined={combined} purchase={result} mortgageData={mortgageData} savings={ownSavings} />,
              }]
            : []),
          {
            id: 'detail',
            label: 'Detalle',
            content: (
              <div className="space-y-2">
                <CostDetails result={result} mortgageData={mortgageData} region={region} isNewProperty={isNewProperty} />
                <Comparisons terms={terms} rateTypes={rateTypes} scenarios={scenarios} mortgageData={mortgageData} />
                <Amortization schedule={result.schedule} />
                {bonus && <BonusVerdict bonus={bonus} years={mortgageData.termYears} />}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
