import { useState } from 'react';
import { useMortgageStore } from '../../store/mortgage-store';
import { getRegion } from '../../data/regional-data';
import { DEFAULT_VALUES, EURIBOR_MONTH, INTEREST_TYPES, INTEREST_TYPE_LABELS, LIMITS } from '../../utils/constants';
import { MESSAGES, loanToValue } from '../../utils/calculations';
import { isPositive } from '../../utils/math';
import { formatEuro, formatPercent } from '../../utils/format';
import { NumberField } from '../ui/NumberField';
import { InfoTip } from '../ui/InfoTip';
import { Segmented } from '../ui/Segmented';
import { Card } from '../ui/Card';
import { LinkedProductsEditor } from './LinkedProductsEditor';
import { FeinImport } from './FeinImport';
import { SelectField } from '../ui/SelectField';
import { optionsOf } from '../ui/options';

const ACQUISITION_TYPES = { standard: 'Compraventa', rentToOwn: 'Alquiler con opción a compra', cooperative: 'Cooperativa', selfBuild: 'Autopromoción' } as const;
import { ICONS } from '../ui/icons';

const toNumber = (n: number | undefined) => n ?? NaN;
const FINANCING_PRESETS = [60, 70, 80, 90];
const TYPE_OPTIONS = INTEREST_TYPES.map(value => ({ value, label: INTEREST_TYPE_LABELS[value] }));
const PROPERTY_OPTIONS = [
  { value: 'used', label: 'Segunda mano' },
  { value: 'new', label: 'Obra nueva' },
] as const;
const TYPE_HELP = {
  fixed: 'El mismo tipo y la misma cuota durante todo el plazo.',
  variable: 'Euríbor + diferencial: la cuota se revisa cada 6 o 12 meses.',
  mixed: 'Unos años a tipo fijo y el resto a tipo variable (Euríbor + diferencial).',
};

export const MortgageForm = () => {
  const mortgageData = useMortgageStore(s => s.mortgageData);
  const setMortgageData = useMortgageStore(s => s.setMortgageData);
  const isNewProperty = useMortgageStore(s => s.isNewProperty);
  const setIsNewProperty = useMortgageStore(s => s.setIsNewProperty);
  const regionId = useMortgageStore(s => s.personalData.region);
  // Open at first if the user already has bonuses; afterwards the user decides.
  const [bonusOpen, setBonusOpen] = useState(() => mortgageData.linkedProducts.length > 0);

  const { propertyPrice, loanAmount, interestType: type } = mortgageData;
  const region = getRegion(regionId);
  const ltv = isPositive(propertyPrice) && isPositive(loanAmount) ? loanToValue(propertyPrice, loanAmount) : NaN;
  const { vatLabel, vat, ajd, protectedVat } = region.newProperty;

  const loanError = !isPositive(loanAmount) ? MESSAGES.loanRequired : ltv > 100 ? MESSAGES.loanAbovePrice(ltv) : undefined;
  const termError = !(mortgageData.termYears >= LIMITS.MIN_TERM_YEARS && mortgageData.termYears <= LIMITS.MAX_TERM_YEARS)
    ? MESSAGES.termRange
    : undefined;

  const setFinancing = (percent: number) => {
    if (isPositive(propertyPrice)) setMortgageData({ loanAmount: Math.round((propertyPrice * percent) / 100) });
  };

  return (
    <div className="space-y-6">
    <Card title="La vivienda" subtitle="Qué compras: precio, tipo de vivienda y forma de adquirirla" icon={ICONS.home}>
      <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
        <NumberField
          label="Precio de la vivienda"
          unit="€"
          value={propertyPrice}
          max={LIMITS.MAX_AMOUNT}
          onChange={v => setMortgageData({ propertyPrice: toNumber(v) })}
          error={!isPositive(propertyPrice) ? MESSAGES.priceRequired : undefined}
          help="Precio de compraventa, sin impuestos."
        />

        <div>
          <Segmented
            legend="Tipo de vivienda"
            value={isNewProperty ? 'new' : 'used'}
            options={PROPERTY_OPTIONS}
            onChange={v => setIsNewProperty(v === 'new')}
          />
          <p className="field-help">
            {isNewProperty
              ? `Pagas ${vatLabel} (${formatPercent(vat, 1)}) y AJD (${formatPercent(ajd, 2)}) en ${region.name}.`
              : `Pagas el ITP de ${region.name}.`}
          </p>
        </div>

        <SelectField
          label="Tipo de adquisición"
          value={mortgageData.acquisitionType}
          options={optionsOf(ACQUISITION_TYPES)}
          onChange={acquisitionType => setMortgageData({ acquisitionType })}
        />
        {mortgageData.acquisitionType === 'rentToOwn' && (
          <NumberField
            label="Rentas que te descuentan del precio"
            unit="€"
            max={LIMITS.MAX_AMOUNT}
            value={mortgageData.rentCredit}
            onChange={v => setMortgageData({ rentCredit: v ?? 0 })}
            help="La parte del alquiler pagado que el contrato descuenta al comprar."
          />
        )}

        <div className="grid gap-3 md:col-span-2 md:grid-cols-2">
          {isNewProperty && protectedVat !== undefined && (
            <label className="tile">
              <input
                type="checkbox"
                checked={mortgageData.isProtectedHousing}
                onChange={e => setMortgageData({ isProtectedHousing: e.target.checked })}
              />
              <span>
                <span className="block text-sm font-medium">Vivienda protegida (VPO)</span>
                <span className="block text-[13px] text-muted">{vatLabel} reducido del {formatPercent(protectedVat, 1)}.</span>
              </span>
            </label>
          )}
          <label className="tile">
            <input
              type="checkbox"
              checked={mortgageData.isSecondHome}
              onChange={e => setMortgageData({ isSecondHome: e.target.checked })}
            />
            <span>
              <span className="block text-sm font-medium">Segunda vivienda o inversión</span>
              <span className="block text-[13px] text-muted">
                Los bancos suelen financiar como máximo el {DEFAULT_VALUES.MAX_LTV_SECOND_HOME} %.
              </span>
            </span>
          </label>
        </div>

      </div>
    </Card>

    <Card title="El préstamo hipotecario" subtitle="Cuánto pides al banco y en qué condiciones" icon={ICONS.receipt}>
      <FeinImport />
      <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
        <div>
          <NumberField
            label="Importe del préstamo"
            unit="€"
            value={loanAmount}
            max={LIMITS.MAX_AMOUNT}
            onChange={v => setMortgageData({ loanAmount: toNumber(v) })}
            error={loanError}
            info={
              <InfoTip label="el importe del préstamo">
                Lo que te presta el banco. El resto del precio (la entrada) y los gastos de compra los pagas con tus ahorros.
              </InfoTip>
            }
            help={
              Number.isFinite(ltv)
                ? <>Financias el <strong className="font-semibold text-fg">{formatPercent(ltv, 1)}</strong> del precio · entrada de {formatEuro(Math.max(0, propertyPrice - loanAmount))}</>
                : `Normalmente, hasta el ${DEFAULT_VALUES.MAX_LTV} % del precio.`
            }
          />
          <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Financiar un porcentaje del precio">
            {FINANCING_PRESETS.map(p => (
              <button
                key={p}
                type="button"
                className="chip"
                aria-pressed={Math.round(ltv * 10) === p * 10}
                onClick={() => setFinancing(p)}
                disabled={!isPositive(propertyPrice)}
              >
                {p} %
              </button>
            ))}
          </div>
        </div>

        <NumberField
          label="Plazo"
          unit="años"
          short
          value={mortgageData.termYears}
          max={99}
          onChange={v => setMortgageData({ termYears: toNumber(v) })}
          error={termError}
          help="Lo habitual es entre 20 y 30 años. A más plazo, menos cuota pero más intereses."
        />

        <div className="md:col-span-2">
          <Segmented legend="Tipo de interés" value={type} options={TYPE_OPTIONS} onChange={interestType => setMortgageData({ interestType })} />
          <p className="field-help">{TYPE_HELP[type]}</p>
        </div>

        {type !== 'variable' && (
          <NumberField
            label={type === 'mixed' ? 'TIN de los años fijos' : 'Tipo de interés (TIN)'}
            unit="%"
            short
            decimals={2}
            max={LIMITS.MAX_INTEREST_RATE}
            value={mortgageData.interestRate}
            onChange={v => setMortgageData({ interestRate: toNumber(v) })}
            error={!(mortgageData.interestRate >= 0) ? 'Indica el tipo de interés.' : undefined}
            info={
              <InfoTip label="el TIN">
                Tipo de interés nominal: lo que te cobra el banco por el dinero, sin comisiones ni seguros. La TAE sí los incluye.
              </InfoTip>
            }
            help="El de la oferta de tu banco, sin bonificaciones."
          />
        )}
        {type === 'mixed' && (
          <NumberField
            label="Años a tipo fijo"
            unit="años"
            short
            max={LIMITS.MAX_TERM_YEARS}
            value={mortgageData.fixedYears}
            onChange={v => setMortgageData({ fixedYears: toNumber(v) })}
            error={
              !(mortgageData.fixedYears >= 1 && mortgageData.fixedYears < mortgageData.termYears)
                ? 'Debe ser al menos 1 año y menos que el plazo.'
                : undefined
            }
            help="Lo habitual son 5, 10 o 15 años. Después, la cuota se recalcula con el Euríbor."
          />
        )}
        {type !== 'fixed' && (
          <>
            <NumberField
              label="Euríbor"
              unit="%"
              short
              decimals={3}
              min={-1}
              max={LIMITS.MAX_INTEREST_RATE}
              value={mortgageData.euribor}
              onChange={v => setMortgageData({ euribor: toNumber(v) })}
              info={
                <InfoTip label="el Euríbor">
                  Índice al que se referencian las hipotecas variables. El Banco de España publica cada mes su media; en los
                  resultados verás qué pasa si sube o baja.
                </InfoTip>
              }
              help={`Media de ${EURIBOR_MONTH}: ${formatPercent(DEFAULT_VALUES.EURIBOR_12M, 3)}. El cálculo lo supone constante.`}
            />
            <NumberField
              label="Diferencial"
              unit="%"
              short
              decimals={2}
              max={10}
              value={mortgageData.spread}
              onChange={v => setMortgageData({ spread: toNumber(v) })}
              info={
                <InfoTip label="el diferencial">
                  El porcentaje fijo que el banco suma al Euríbor. Es lo que se negocia en una hipoteca variable.
                </InfoTip>
              }
              help={`Tipo variable resultante: ${formatPercent(mortgageData.euribor + mortgageData.spread)}.`}
            />
          </>
        )}

        <NumberField
          label="Comisión de apertura"
          unit="%"
          short
          decimals={2}
          max={5}
          value={mortgageData.openingCommission}
          onChange={v => setMortgageData({ openingCommission: v ?? 0 })}
          info={
            <InfoTip label="la comisión de apertura">
              Porcentaje del préstamo que cobra el banco al firmar. Muchos bancos ya no la cobran.
            </InfoTip>
          }
          help={isPositive(loanAmount) && mortgageData.openingCommission > 0
            ? `Son ${formatEuro((loanAmount * mortgageData.openingCommission) / 100)}.`
            : 'Pon 0 si tu banco no la cobra.'}
        />
      </div>

      <details className="disclosure mt-6" open={bonusOpen} onToggle={e => setBonusOpen(e.currentTarget.open)}>
        <summary>
          <span>
            Bonificaciones <span className="font-normal text-muted">(opcional): ¿qué productos del banco te conviene contratar?</span>
          </span>
        </summary>
        <div className="disclosure-body">
          <LinkedProductsEditor />
        </div>
      </details>
    </Card>
    </div>
  );
};
