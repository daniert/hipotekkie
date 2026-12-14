import { useState } from 'react';
import { useMortgageStore } from '../../store/mortgage-store';
import { LIMITS, VAT_RATE } from '../../utils/constants';
import type { CostOverrideKey, OptionalCosts } from '../../types';
import { calculateMandatoryCosts } from '../../utils/calculations';
import { isPositive } from '../../utils/math';
import { formatEuro } from '../../utils/format';
import { NumberField } from '../ui/NumberField';
import { CollapsibleCard } from '../ui/Card';
import { ICONS } from '../ui/icons';

const AGENCY_PRESETS = [3, 4, 5];
const OPTIONAL_KEYS: (keyof OptionalCosts)[] = ['realEstateCommission', 'mediationFees', 'renovationCosts', 'movingCosts', 'utilityChanges'];

const OWN_COSTS: { key: CostOverrideKey; label: string; help: string; unit: string }[] = [
  { key: 'notaryFees', label: 'Notaría de la compraventa', help: 'Escritura de compra.', unit: '€' },
  { key: 'registryFees', label: 'Registro de la compraventa', help: 'Inscripción de la compra.', unit: '€' },
  { key: 'managementFees', label: 'Gestoría', help: 'Tramita los impuestos y la inscripción de la compra. Es opcional: puedes hacerlo tú.', unit: '€' },
  { key: 'mortgageNotaryFees', label: 'Notaría de la hipoteca', help: 'Escritura del préstamo. La paga el banco: rellénalo solo si te la cobra a ti.', unit: '€' },
  { key: 'mortgageRegistryFees', label: 'Registro de la hipoteca', help: 'Inscripción del préstamo. La paga el banco: rellénalo solo si te la cobra a ti.', unit: '€' },
  { key: 'mortgageManagementFees', label: 'Gestoría de la hipoteca', help: 'La paga el banco: rellénalo solo si te la cobra a ti.', unit: '€' },
  { key: 'appraisalCost', label: 'Tasación', help: 'La pide el banco y la pagas tú. Entra en la TAE.', unit: '€' },
  { key: 'homeInsurance', label: 'Seguro de hogar', help: 'Prima anual. Entra en la TAE si el banco lo exige o lo bonifica.', unit: '€/año' },
  { key: 'lifeInsurance', label: 'Seguro de vida', help: 'Prima anual. Entra en la TAE si el banco lo exige o lo bonifica.', unit: '€/año' },
];

export const OptionalCostsForm = () => {
  const optionalCosts = useMortgageStore(s => s.optionalCosts);
  const setOptionalCosts = useMortgageStore(s => s.setOptionalCosts);
  const costOverrides = useMortgageStore(s => s.costOverrides);
  const setCostOverride = useMortgageStore(s => s.setCostOverride);
  const mortgageData = useMortgageStore(s => s.mortgageData);
  const region = useMortgageStore(s => s.personalData.region);
  const isNewProperty = useMortgageStore(s => s.isNewProperty);

  const ownCount = Object.keys(costOverrides).length;
  const total = OPTIONAL_KEYS.reduce((sum, key) => sum + (isPositive(optionalCosts[key]) ? optionalCosts[key] : 0), 0);
  // Initial state only: afterwards the user opens and closes them.
  const [overridesOpen, setOverridesOpen] = useState(ownCount > 0);

  const set = (field: keyof OptionalCosts) => (v: number | undefined) => setOptionalCosts({ [field]: v ?? 0 });
  const price = mortgageData.propertyPrice;
  const estimates = calculateMandatoryCosts(price, mortgageData.loanAmount, region, {
    isNewProperty,
    isProtectedHousing: mortgageData.isProtectedHousing,
  });

  return (
    <CollapsibleCard
      title="Otros gastos"
      subtitle="Opcional: inmobiliaria, reforma, mudanza… y tus presupuestos"
      icon={ICONS.receipt}
      summary={total > 0 ? formatEuro(total) : 'Sin añadir'}
      defaultOpen={total > 0 || ownCount > 0}
    >
      <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
        <div>
          <NumberField
            label="Comisión de la inmobiliaria"
            unit="€"
            value={optionalCosts.realEstateCommission}
            max={LIMITS.MAX_AMOUNT}
            onChange={set('realEstateCommission')}
            help="Solo si la pagas tú: normalmente la paga quien vende. Suele ser un 3-5 % del precio + IVA."
          />
          <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Calcular la comisión de la inmobiliaria">
            {AGENCY_PRESETS.map(p => (
              <button
                key={p}
                type="button"
                className="chip"
                disabled={!isPositive(price)}
                onClick={() => setOptionalCosts({ realEstateCommission: Math.round((price * p) / 100 * (1 + VAT_RATE / 100)) })}
              >
                {p} % + IVA
              </button>
            ))}
          </div>
        </div>
        <NumberField
          label="Asesor o bróker hipotecario"
          unit="€"
          value={optionalCosts.mediationFees}
          max={LIMITS.MAX_AMOUNT}
          onChange={set('mediationFees')}
          help="Sus honorarios, si contratas uno."
        />
        <NumberField
          label="Reforma"
          unit="€"
          value={optionalCosts.renovationCosts}
          max={LIMITS.MAX_AMOUNT}
          onChange={set('renovationCosts')}
          help="La hipoteca no suele cubrirla: se paga con ahorros o con un préstamo aparte."
        />
        <NumberField
          label="Mudanza y muebles"
          unit="€"
          value={optionalCosts.movingCosts}
          max={LIMITS.MAX_AMOUNT}
          onChange={set('movingCosts')}
        />
        <NumberField
          label="Altas de suministros"
          unit="€"
          value={optionalCosts.utilityChanges}
          max={LIMITS.MAX_AMOUNT}
          onChange={set('utilityChanges')}
          help="Luz, agua, gas e internet: altas, fianzas o boletines."
        />
      </div>

      <details className="disclosure mt-6" open={overridesOpen} onToggle={e => setOverridesOpen(e.currentTarget.open)}>
        <summary>
          <span>
            ¿Ya tienes presupuesto de notaría, registro, tasación o seguros?
            {ownCount > 0 && <span className="font-normal text-muted"> ({ownCount} con tu importe)</span>}
          </span>
        </summary>
        <div className="disclosure-body">
          <p className="text-[13px] leading-snug text-muted">
            Si los dejas vacíos, usamos una estimación. Escribe el importe que te han dado y el cálculo lo usará en su lugar.
          </p>
          <div className="mt-4 grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
            {OWN_COSTS.map(({ key, label, help, unit }) => (
              <NumberField
                key={key}
                label={label}
                unit={unit}
                max={LIMITS.MAX_AMOUNT}
                value={costOverrides[key]}
                placeholder={`${estimates[key] > 0 || !key.startsWith('mortgage') ? `Estimado: ${formatEuro(estimates[key])}` : 'Lo paga el banco: 0 €'}`}
                onChange={v => setCostOverride(key, v)}
                help={help}
              />
            ))}
          </div>
        </div>
      </details>
    </CollapsibleCard>
  );
};
