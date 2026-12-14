import type { CalculationResult, MortgageData, RegionalTaxData } from '../../types';
import { formatEuro, formatPercent } from '../../utils/format';
import { LabelWithTip, Row } from '../ui/Row';

interface Props {
  result: CalculationResult;
  mortgageData: MortgageData;
  region: RegionalTaxData;
  isNewProperty: boolean;
}

/** Purchase taxes and fees, and the cost of the whole operation. */
export const CostDetails = ({ result, mortgageData, region, isNewProperty }: Props) => {
  const costs = result.mandatoryCosts;
  const { propertyPrice: price, termYears: term, loanAmount } = mortgageData;
  const { vatLabel } = region.newProperty;
  const vatRate = mortgageData.isProtectedHousing ? region.newProperty.protectedVat ?? region.newProperty.vat : region.newProperty.vat;
  const mortgageDeed = costs.mortgageNotaryFees + costs.mortgageRegistryFees + costs.mortgageManagementFees;
  const itpRate = price > 0 ? (costs.propertyTransferTax / price) * 100 : 0;
  return (
    <>
      <details className="disclosure">
        <summary>
          <span>Impuestos y gastos de compra: <span className="tabular-nums">{formatEuro(result.totalMandatoryCosts)}</span></span>
        </summary>
        <div className="disclosure-body">
          <dl className="divide-y divide-line">
            {isNewProperty ? (
              <>
                <Row
                  label={
                    <LabelWithTip term={`el ${vatLabel}`} tip="Impuesto de la vivienda nueva: IVA en la península y Baleares, IGIC en Canarias e IPSI en Ceuta y Melilla.">
                      {vatLabel} ({formatPercent(vatRate, 1)})
                    </LabelWithTip>
                  }
                  value={formatEuro(costs.vat)}
                />
                <Row
                  label={
                    <LabelWithTip term="el AJD" tip="Actos jurídicos documentados: en vivienda nueva se paga además del IVA, por la escritura de compra. El AJD de la hipoteca lo paga el banco desde 2019 (Ley 5/2019).">
                      AJD ({formatPercent(region.newProperty.ajd, 2)})
                    </LabelWithTip>
                  }
                  value={formatEuro(costs.ajd)}
                />
              </>
            ) : (
              <Row
                label={
                  <LabelWithTip term="el ITP" tip="Impuesto de transmisiones patrimoniales: lo pagas al comprar una vivienda de segunda mano. Algunas comunidades lo aplican por tramos.">
                    ITP ({formatPercent(itpRate, 2)})
                  </LabelWithTip>
                }
                value={formatEuro(costs.propertyTransferTax)}
              />
            )}
            <Row label="Notaría (escritura de compra)" value={formatEuro(costs.notaryFees)} />
            <Row label="Registro de la Propiedad" value={formatEuro(costs.registryFees)} />
            {costs.managementFees > 0 && <Row label="Gestoría (opcional)" value={formatEuro(costs.managementFees)} />}
            <Row label="Tasación" value={formatEuro(costs.appraisalCost)} />
            {mortgageDeed > 0 ? (
              <>
                {costs.mortgageNotaryFees > 0 && <Row label="Notaría (escritura de la hipoteca)" value={formatEuro(costs.mortgageNotaryFees)} />}
                {costs.mortgageRegistryFees > 0 && <Row label="Registro (inscripción de la hipoteca)" value={formatEuro(costs.mortgageRegistryFees)} />}
                {costs.mortgageManagementFees > 0 && <Row label="Gestoría (hipoteca)" value={formatEuro(costs.mortgageManagementFees)} />}
              </>
            ) : (
              <Row
                label={
                  <LabelWithTip term="los gastos de la hipoteca" tip="Desde 2019 (Ley 5/2019) el banco paga la notaría, el registro, la gestoría y el AJD de la escritura de la hipoteca. Si el tuyo no lo hace, escribe esos importes en «Otros gastos».">
                    Notaría, registro, gestoría y AJD de la hipoteca
                  </LabelWithTip>
                }
                value="Los paga el banco"
              />
            )}
          </dl>
          <p className="mt-2 text-[13px] leading-snug text-muted">
            Notaría y registro son los de la escritura de compraventa, y con la tasación son estimaciones si no has puesto tu
            presupuesto. Los de la escritura de la hipoteca solo se suman si los has escrito: desde 2019 (Ley 5/2019) los paga el banco.
          </p>
        </div>
      </details>

      <details className="disclosure">
        <summary>
          <span>Coste total de la compra: <span className="tabular-nums">{formatEuro(result.totalOperationCost)}</span></span>
        </summary>
        <div className="disclosure-body">
          <dl className="divide-y divide-line">
            <Row label="Precio de la vivienda" value={formatEuro(price)} />
            <Row label="Intereses del préstamo" value={formatEuro(result.totalInterest)} />
            <Row label="Impuestos y gastos de compra" value={formatEuro(result.totalMandatoryCosts)} />
            {result.openingCommissionCost > 0 && <Row label="Comisión de apertura" value={formatEuro(result.openingCommissionCost)} />}
            {result.totalOptionalCosts > 0 && <Row label="Otros gastos" value={formatEuro(result.totalOptionalCosts)} />}
            <Row label={`Seguros (${term} años)`} value={formatEuro(result.annualInsurance * term)} />
            {result.bonusAnnualCost > 0 && <Row label={`Productos vinculados (${term} años)`} value={formatEuro(result.bonusAnnualCost * term)} />}
            <Row label="Total" value={formatEuro(result.totalOperationCost)} strong />
          </dl>
          <p className="mt-2 text-[13px] leading-snug text-muted">
            Al banco le devuelves {formatEuro(loanAmount + result.totalInterest)} en {term * 12} cuotas.
          </p>
        </div>
      </details>
    </>
  );
};
