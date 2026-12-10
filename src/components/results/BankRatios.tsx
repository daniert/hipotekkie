import type { CalculationResult, MortgageData, PersonalData } from '../../types';
import { DEFAULT_VALUES } from '../../utils/constants';
import { getOldestAge, maxLtv } from '../../utils/calculations';
import { formatPercent } from '../../utils/format';
import { LabelWithTip, Row } from '../ui/Row';
import { levelClass } from './tones';

const { COMFORTABLE_DEBT_RATIO, MAX_AFFORDABILITY_RATIO, MAX_LTV, MAX_LTV_SECOND_HOME, MAX_AGE_AT_END } = DEFAULT_VALUES;

interface Props {
  result: CalculationResult;
  mortgageData: MortgageData;
  personalData: PersonalData;
}

export const BankRatios = ({ result, mortgageData, personalData }: Props) => {
  const limitLtv = maxLtv(mortgageData);
  const ageAtEnd = getOldestAge(personalData) + mortgageData.termYears;
  return (
    <section aria-labelledby="ratios-title">
      <h3 id="ratios-title" className="section-title">Lo que mira el banco</h3>
      <dl className="divide-y divide-line">
        <Row
          label={
            <LabelWithTip term="el endeudamiento" tip={`(Cuota + otras deudas) ÷ ingresos netos. Los bancos suelen pedir que no pase del ${COMFORTABLE_DEBT_RATIO}-${MAX_AFFORDABILITY_RATIO} %.`}>
              Endeudamiento
            </LabelWithTip>
          }
          value={
            <span className={levelClass(result.affordabilityRatio, COMFORTABLE_DEBT_RATIO, MAX_AFFORDABILITY_RATIO)}>
              {formatPercent(result.affordabilityRatio, 1)} <span className="font-normal text-muted">(máx. {MAX_AFFORDABILITY_RATIO} %)</span>
            </span>
          }
        />
        <Row
          label={
            <LabelWithTip
              term="el porcentaje financiado"
              tip={`Porcentaje del precio (o de la tasación, si es menor) que te presta el banco. Lo habitual: hasta el ${MAX_LTV} % en vivienda habitual y el ${MAX_LTV_SECOND_HOME} % en segunda vivienda.`}
            >
              Financiación
            </LabelWithTip>
          }
          value={
            <span className={levelClass(result.ltvRatio, limitLtv)}>
              {formatPercent(result.ltvRatio, 1)} <span className="font-normal text-muted">(máx. {limitLtv} %)</span>
            </span>
          }
        />
        <Row
          label="Edad al terminar de pagar"
          value={
            <span className={levelClass(ageAtEnd, MAX_AGE_AT_END)}>
              {ageAtEnd} años <span className="font-normal text-muted">(máx. {MAX_AGE_AT_END})</span>
            </span>
          }
        />
      </dl>
    </section>
  );
};
