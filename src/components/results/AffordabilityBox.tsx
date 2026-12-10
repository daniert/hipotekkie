import { useMortgageStore } from '../../store/mortgage-store';
import { DEFAULT_VALUES } from '../../utils/constants';
import type { Affordability } from '../../utils/calculations';
import { formatEuro } from '../../utils/format';

export const AffordabilityBox = ({ affordability, hasSavings }: { affordability: Affordability; hasSavings: boolean }) => {
  const setMortgageData = useMortgageStore(s => s.setMortgageData);
  const { maxPrice, loan, payment, limitedBy, cashNeeded } = affordability;
  return (
    <section className="rounded-xl border border-line p-4" aria-labelledby="afford-title">
      <h3 id="afford-title" className="text-sm font-semibold">¿Cuánto me puedo permitir?</h3>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">Hasta {formatEuro(maxPrice)}</p>
      <p className="mt-1 text-sm text-muted">
        Con un préstamo de {formatEuro(loan)} y una cuota de {formatEuro(payment, 2)}.{' '}
        {limitedBy === 'savings'
          ? 'Te limitan los ahorros: deben cubrir la entrada y los gastos de compra.'
          : hasSavings
            ? `Te limitan los ingresos: la cuota más tus deudas no suele poder pasar del ${DEFAULT_VALUES.COMFORTABLE_DEBT_RATIO}-${DEFAULT_VALUES.MAX_AFFORDABILITY_RATIO} % de tus ingresos.`
            : `Calculado solo con tus ingresos. La entrada y los impuestos y gastos se pagan aparte, con ahorros: unos ${formatEuro(cashNeeded)}. Indica tus ahorros para tenerlos en cuenta.`}
      </p>
      <button
        type="button"
        className="btn btn-secondary mt-3"
        onClick={() => setMortgageData({ propertyPrice: maxPrice, loanAmount: loan })}
      >
        Usar estos importes
      </button>
    </section>
  );
};
