import type { ReactNode } from 'react';
import { useMortgageStore } from '../../store/mortgage-store';
import { LIMITS, VAT_RATE } from '../../utils/constants';
import type { SaleData } from '../../types';
import { NumberField } from '../ui/NumberField';
import { InfoTip } from '../ui/InfoTip';
import { CollapsibleCard } from '../ui/Card';
import { ICONS } from '../ui/icons';
import { SelectField } from '../ui/SelectField';
import { optionsOf } from '../ui/options';
import { MARITAL_STATUS_LABELS } from '../../utils/legal';

const ACQUISITION = { purchase: 'La compré', inheritance: 'La heredé' } as const;
const STATUS_AT_PURCHASE = { single: 'Soltero/a o pareja de hecho', community: 'Casado/a en gananciales', separate: 'Casado/a en separación de bienes' } as const;

type NumericField = { [K in keyof SaleData]: SaleData[K] extends number ? K : never }[keyof SaleData];

const AGENCY_PRESETS = [0, 3, 4, 5];

export const SaleForm = () => {
  const saleData = useMortgageStore(s => s.saleData);
  const setSaleData = useMortgageStore(s => s.setSaleData);
  const set = (field: NumericField) => (v: number | undefined) => setSaleData({ [field]: v ?? 0 });
  const money = (field: NumericField, label: string, help?: ReactNode) => (
    <NumberField label={label} unit="€" value={saleData[field]} max={LIMITS.MAX_AMOUNT} onChange={set(field)} help={help} />
  );

  return (
    <CollapsibleCard
      title="Venta de tu vivienda actual"
      subtitle="Opcional: si vendes a la vez que compras, cuánto te queda y si te cuadra"
      icon={ICONS.tag}
      summary={saleData.enabled ? 'Incluida' : 'No incluida'}
      defaultOpen={saleData.enabled}
    >
      <label className="tile">
        <input
          type="checkbox"
          role="switch"
          checked={saleData.enabled}
          onChange={e => setSaleData({ enabled: e.target.checked })}
        />
        <span>
          <span className="block text-sm font-medium">Vendo una vivienda</span>
          <span className="block text-[13px] text-muted">
            El dinero que te quede se suma a tus ahorros y verás qué precio de venta necesitas.
          </span>
        </span>
      </label>

      {saleData.enabled && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
            {money('salePrice', 'Precio de venta')}
            {money('outstandingMortgage', 'Hipoteca pendiente', 'Lo que te queda por pagar de tu hipoteca actual: se cancela al vender.')}
            <NumberField
              label="Comisión por amortización anticipada"
              unit="%"
              short
              decimals={2}
              max={5}
              value={saleData.earlyRepaymentFeeRate}
              onChange={set('earlyRepaymentFeeRate')}
              info={
                <InfoTip label="la comisión por amortización anticipada">
                  Límites legales para préstamos firmados desde 2019 (Ley 5/2019). Variable: máximo 0,25 % los 3 primeros años o
                  0,15 % los 5 primeros, y después nada. Fija: máximo 2 % los 10 primeros años y 1,5 % después.
                </InfoTip>
              }
              help="Mírala en tu escritura. Pon 0 si no la tienes."
            />
            <div>
              <NumberField
                label="Comisión de la inmobiliaria (venta)"
                unit="%"
                short
                decimals={2}
                max={10}
                value={saleData.agencyCommissionRate}
                onChange={set('agencyCommissionRate')}
                help={`Se le suma el IVA (${VAT_RATE} %). Pon 0 si vendes sin agencia.`}
              />
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Comisión de la inmobiliaria por la venta">
                {AGENCY_PRESETS.map(p => (
                  <button
                    key={p}
                    type="button"
                    className="chip"
                    aria-pressed={saleData.agencyCommissionRate === p}
                    onClick={() => setSaleData({ agencyCommissionRate: p })}
                  >
                    {p === 0 ? 'Sin agencia' : `${p} %`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <fieldset>
            <legend className="mb-3 text-base font-semibold">Quién es el dueño y quién tiene que firmar</legend>
            <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
              <SelectField label="Cómo la conseguiste" value={saleData.acquisition} options={optionsOf(ACQUISITION)} onChange={acquisition => setSaleData({ acquisition })} />
              {saleData.acquisition === 'purchase' && (
                <SelectField
                  label="Tu situación cuando la compraste"
                  value={saleData.statusAtPurchase}
                  options={optionsOf(STATUS_AT_PURCHASE)}
                  onChange={statusAtPurchase => setSaleData({ statusAtPurchase })}
                />
              )}
              <SelectField label="Tu estado civil hoy" value={saleData.statusNow} options={optionsOf(MARITAL_STATUS_LABELS)} onChange={statusNow => setSaleData({ statusNow })} />
              <NumberField
                label={saleData.acquisition === 'inheritance' ? 'Herederos propietarios' : 'Propietarios en total'}
                unit="personas"
                short
                max={50}
                value={saleData.coOwners}
                onChange={v => setSaleData({ coOwners: Math.max(1, v ?? 1) })}
                help="Contándote a ti. 1 si es solo tuya (o de tu matrimonio en gananciales)."
              />
              <NumberField
                label="Tu parte de la vivienda"
                unit="%"
                short
                max={100}
                value={saleData.ownershipShare}
                onChange={v => setSaleData({ ownershipShare: v ?? 100 })}
                help="Para repartir la ganancia y el IRPF. En gananciales, el 100 % se reparte a medias entre los cónyuges."
              />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
              <label className="tile">
                <input type="checkbox" checked={saleData.familyHome} onChange={e => setSaleData({ familyHome: e.target.checked })} />
                <span className="text-sm">Es la vivienda familiar</span>
              </label>
              {saleData.acquisition === 'purchase' && saleData.statusAtPurchase === 'community' && saleData.statusNow !== 'married' && saleData.statusNow !== 'separated' && (
                <label className="tile">
                  <input type="checkbox" checked={saleData.liquidated} onChange={e => setSaleData({ liquidated: e.target.checked })} />
                  <span className="text-sm">Los gananciales ya están liquidados</span>
                </label>
              )}
              {saleData.statusNow === 'divorced' && (
                <label className="tile">
                  <input type="checkbox" checked={saleData.useAssignedToEx} onChange={e => setSaleData({ useAssignedToEx: e.target.checked })} />
                  <span className="text-sm">Una sentencia dio el uso de la vivienda a mi ex o a mis hijos</span>
                </label>
              )}
              {saleData.acquisition === 'inheritance' && (
                <label className="tile">
                  <input type="checkbox" checked={saleData.widowUsufruct} onChange={e => setSaleData({ widowUsufruct: e.target.checked })} />
                  <span className="text-sm">Un viudo o viuda tiene el usufructo</span>
                </label>
              )}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-base font-semibold">Para calcular el IRPF de la ganancia</legend>
            <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
              {money('originalPrice', 'Precio al que la compraste')}
              {money('originalCosts', 'Impuestos y gastos de aquella compra', 'ITP o IVA, notaría, registro y gestoría que pagaste. Suben el valor de compra y bajan la ganancia.')}
              {money('improvements', 'Mejoras con factura', 'Reformas que añaden valor (no el mantenimiento).')}
              <NumberField
                label={saleData.acquisition === 'inheritance' ? 'Año de la herencia (fallecimiento)' : 'Año de compra'}
                unit="año"
                short
                plain
                max={2100}
                value={saleData.acquisitionYear}
                onChange={v => setSaleData({ acquisitionYear: v ?? NaN })}
                help="Para la plusvalía y, si es anterior a 1995, para reducir la ganancia (coeficientes de abatimiento)."
              />
              {money(
                'plusvaliaMunicipal',
                'Plusvalía municipal',
                'La cobra tu ayuntamiento. Si no conoces el importe, rellena abajo el valor catastral y la calculamos. Si vendes por menos de lo que compraste, no se paga.'
              )}
              {money('cadastralValue', 'Valor catastral (opcional)', 'Viene en el recibo del IBI. Con él calculamos la plusvalía por los dos métodos legales y te quedas con el más barato.')}
              <NumberField label="Parte del suelo en el valor catastral" unit="%" short max={100} decimals={1} value={saleData.landSharePercent} onChange={set('landSharePercent')} help="También en el recibo del IBI (valor del suelo / valor catastral)." />
              <NumberField label="Tipo de la plusvalía de tu ayuntamiento" unit="%" short max={30} decimals={1} value={saleData.plusvaliaRate} onChange={set('plusvaliaRate')} help="En su ordenanza fiscal; como máximo el 30 %." />
              {money(
                'otherCosts',
                'Otros gastos de venta',
                'Cédula de habitabilidad (según la comunidad), deudas con la comunidad de vecinos, IBI pendiente… El certificado energético (unos 150 €) ya está sumado.'
              )}
            </div>
            <label className="tile mt-5">
              <input type="checkbox" checked={saleData.sellerOver65} onChange={e => setSaleData({ sellerOver65: e.target.checked })} />
              <span>
                <span className="block text-sm font-medium">Tengo 65 años o más</span>
                <span className="block text-[13px] text-muted">Si además es tu vivienda habitual (o lo fue hasta hace menos de 2 años), la ganancia está exenta de IRPF.</span>
              </span>
            </label>
            <label className="tile mt-2">
              <input
                type="checkbox"
                checked={saleData.reinvestHabitual}
                onChange={e => setSaleData({ reinvestHabitual: e.target.checked })}
              />
              <span>
                <span className="block text-sm font-medium">Es mi vivienda habitual y la nueva también lo será</span>
                <span className="block text-[13px] text-muted">
                  Si reinviertes lo obtenido en otra vivienda habitual en 2 años, la ganancia no tributa (o solo en parte, si
                  reinviertes menos de lo que obtienes).
                </span>
              </span>
            </label>
          </fieldset>
        </div>
      )}
    </CollapsibleCard>
  );
};
