import { useId } from 'react';
import { useMortgageStore } from '../../store/mortgage-store';
import { REGIONAL_TAX_DATA, isRegionId } from '../../data/regional-data';
import { DEFAULT_VALUES, LIMITS, THRESHOLDS } from '../../utils/constants';
import { getTotalMonthlyIncome } from '../../utils/calculations';
import { formatEuro } from '../../utils/format';
import { NumberField } from '../ui/NumberField';
import { InfoTip } from '../ui/InfoTip';
import { Card } from '../ui/Card';
import { SelectField } from '../ui/SelectField';
import { optionsOf } from '../ui/options';
import { MARITAL_STATUS_LABELS, REGIME_LABELS, defaultRegime, defaultRegimeNote } from '../../utils/legal';
import { ICONS } from '../ui/icons';

const toNumber = (n: number | undefined) => n ?? NaN;

const regionOptions = Object.entries(REGIONAL_TAX_DATA)
  .map(([value, data]) => ({ value, label: data.name }))
  .sort((a, b) => a.label.localeCompare(b.label, 'es'));

export const PersonalDataForm = () => {
  const personalData = useMortgageStore(s => s.personalData);
  const setPersonalData = useMortgageStore(s => s.setPersonalData);
  const updateApplicant = useMortgageStore(s => s.updateApplicant);
  const addApplicant = useMortgageStore(s => s.addApplicant);
  const removeApplicant = useMortgageStore(s => s.removeApplicant);
  const regionId = useId();
  const { applicants } = personalData;
  const several = applicants.length > 1;

  return (
    <Card title="Tus datos" subtitle="Para saber si el banco te la concedería y qué impuestos pagas" icon={ICONS.people}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold">
          Titulares <span className="font-normal text-muted">({applicants.length} de {LIMITS.MAX_APPLICANTS})</span>
        </h3>
        <button type="button" className="btn btn-secondary" onClick={addApplicant} disabled={applicants.length >= LIMITS.MAX_APPLICANTS}>
          + Añadir titular
        </button>
      </div>

      <ol className="space-y-3">
        {applicants.map((applicant, index) => (
          <li key={applicant.id} className="rounded-xl bg-subtle p-4 sm:p-5">
            {several && (
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="font-medium">Titular {index + 1}</h4>
                <button
                  type="button"
                  className="btn btn-danger-ghost -my-2 -mr-2"
                  onClick={() => removeApplicant(applicant.id)}
                  aria-label={`Quitar titular ${index + 1}`}
                >
                  Quitar
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
              <NumberField
                label="Ingresos netos al mes"
                unit="€"
                value={applicant.monthlyIncome}
                max={LIMITS.MAX_AMOUNT}
                onChange={v => updateApplicant(applicant.id, { monthlyIncome: toNumber(v) })}
                help="Lo que cobras después de impuestos. Si tienes pagas extra, repártelas entre 12."
                error={!(applicant.monthlyIncome >= 0) ? 'Indica tus ingresos (0 si no tienes).' : undefined}
              />
              <NumberField
                label="Edad"
                unit="años"
                short
                value={applicant.age}
                max={120}
                onChange={v => updateApplicant(applicant.id, { age: toNumber(v) })}
                help={`Muchos bancos exigen terminar de pagar antes de los ${THRESHOLDS.AGE_WARNING_AT_END}-${DEFAULT_VALUES.MAX_AGE_AT_END} años.`}
                error={
                  !(applicant.age >= LIMITS.MIN_AGE && applicant.age <= LIMITS.MAX_AGE)
                    ? `Indica una edad entre ${LIMITS.MIN_AGE} y ${LIMITS.MAX_AGE} años.`
                    : undefined
                }
              />
              <SelectField
                label="Estado civil"
                value={applicant.maritalStatus}
                options={optionsOf(MARITAL_STATUS_LABELS)}
                onChange={maritalStatus => updateApplicant(applicant.id, {
                  maritalStatus,
                  // A newly married applicant starts with the regime that applies by default where the home is.
                  ...(maritalStatus === 'married' && applicant.maritalStatus !== 'married' ? { regime: defaultRegime(personalData.region) } : {}),
                })}
                help="Decide quién tiene que firmar la compra y la hipoteca."
              />
              <NumberField label="Hijos a cargo" unit="hijos" short max={20} value={applicant.children} onChange={v => updateApplicant(applicant.id, { children: v ?? 0 })} help="Menores o dependientes. Cuentan para avales y rebajas de impuestos." />
              <NumberField label="Discapacidad" unit="%" short max={100} value={applicant.disability} onChange={v => updateApplicant(applicant.id, { disability: v ?? 0 })} help="Grado reconocido (0 si no tienes). Desde el 33 % hay rebajas en muchas comunidades." />
              {(applicant.maritalStatus === 'married' || applicant.maritalStatus === 'separated') && (
                <SelectField
                  label="Régimen económico"
                  value={applicant.regime}
                  options={optionsOf(REGIME_LABELS)}
                  onChange={regime => updateApplicant(applicant.id, { regime })}
                  help={defaultRegimeNote(personalData.region)}
                />
              )}
              {(applicant.maritalStatus === 'married' || applicant.maritalStatus === 'separated' || applicant.maritalStatus === 'partner') && several && (
                <label className="tile md:col-span-2">
                  <input type="checkbox" checked={applicant.partnerIsApplicant} onChange={e => updateApplicant(applicant.id, { partnerIsApplicant: e.target.checked })} />
                  <span className="text-sm">Mi cónyuge o pareja es otro titular de esta hipoteca</span>
                </label>
              )}
              {(applicant.maritalStatus === 'divorced' || applicant.maritalStatus === 'widowed') && (
                <label className="tile md:col-span-2">
                  <input type="checkbox" checked={applicant.pendingLiquidation} onChange={e => updateApplicant(applicant.id, { pendingLiquidation: e.target.checked })} />
                  <span className="text-sm">Los gananciales de mi matrimonio están sin liquidar</span>
                </label>
              )}
            </div>
          </li>
        ))}
      </ol>
      {several && (
        <p className="mt-3 text-sm text-muted">
          Ingresos totales: <strong className="font-semibold text-fg">{formatEuro(getTotalMonthlyIncome(personalData))}</strong> al mes.
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 items-start gap-x-6 gap-y-5 md:grid-cols-2">
        <NumberField
          label="Otras deudas al mes"
          unit="€"
          value={personalData.monthlyDebts}
          max={LIMITS.MAX_AMOUNT}
          onChange={v => setPersonalData({ monthlyDebts: v ?? 0 })}
          info={
            <InfoTip label="otras deudas">
              Cuotas de préstamos, tarjetas o compras a plazos que seguirás pagando. El alquiler actual no cuenta: desaparece al comprar.
            </InfoTip>
          }
          help="Se suman a la cuota para calcular tu endeudamiento."
        />

        <NumberField
          label="Ahorros disponibles"
          unit="€"
          value={personalData.savings}
          max={LIMITS.MAX_AMOUNT}
          placeholder="Opcional"
          onChange={v => setPersonalData({ savings: v ?? NaN })}
          help="Te diremos si te llegan para la entrada y los gastos."
        />

        <div id="region-field" className="scroll-mt-4 md:col-span-2">
          <div className="field-label">
            <label htmlFor={regionId}>Comunidad autónoma de la vivienda</label>
            <InfoTip label="la comunidad autónoma">
              Cada comunidad fija el ITP (vivienda de segunda mano) y el AJD (obra nueva). Basta con la comunidad: no hace falta la provincia.
            </InfoTip>
          </div>
          <select
            id={regionId}
            className="input"
            value={personalData.region}
            onChange={e => {
              if (isRegionId(e.target.value)) setPersonalData({ region: e.target.value });
            }}
          >
            {regionOptions.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <fieldset className="md:col-span-2">
          <legend className="field-label">Tu situación (para buscar rebajas de impuestos y ayudas)</legend>
          <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
            {([
              ['largeFamily', 'Familia numerosa (con título)'],
              ['singleParent', 'Familia monoparental'],
              ['genderViolenceVictim', 'Víctima de violencia de género'],
              ['ruralMunicipality', 'La vivienda está en un municipio rural o en despoblación'],
            ] as const).map(([key, label]) => (
              <label key={key} className="tile">
                <input type="checkbox" checked={personalData[key]} onChange={e => setPersonalData({ [key]: e.target.checked })} />
                <span className="text-sm">{label}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 md:w-1/2">
            <NumberField
              label="Habitantes del municipio"
              unit="hab."
              placeholder="Opcional"
              max={LIMITS.MAX_AMOUNT}
              value={personalData.municipalityPopulation}
              onChange={v => setPersonalData({ municipalityPopulation: v ?? NaN })}
              help="Algunas comunidades rebajan impuestos en municipios pequeños."
            />
          </div>
        </fieldset>
      </div>
    </Card>
  );
};
