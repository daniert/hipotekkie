import { DEFAULT_VALUES, EURIBOR_MONTH, THRESHOLDS } from '../../utils/constants';
import { formatPercent } from '../../utils/format';

const { MAX_LTV, MAX_LTV_SECOND_HOME, COMFORTABLE_DEBT_RATIO, MAX_AFFORDABILITY_RATIO, MAX_AGE_AT_END, APPRAISAL_COST } = DEFAULT_VALUES;

export const HowItWorks = () => (
  <div className="prose-sm space-y-3 text-sm">
    <div>
      <h3 className="font-semibold">Cuota</h3>
      <p>
        Sistema francés: cuota constante en cada tramo, con más intereses al principio y más capital al final. Simulamos el
        préstamo mes a mes. En una hipoteca variable el tipo es Euríbor + diferencial y suponemos que el Euríbor se queda como
        está (último dato: media de {EURIBOR_MONTH}, {formatPercent(DEFAULT_VALUES.EURIBOR_12M, 3)}). En una mixta, los primeros
        años usan tu tipo fijo y el resto el variable.
      </p>
    </div>
    <div>
      <h3 className="font-semibold">Bonificaciones</h3>
      <p>
        La rebaja se resta del tipo de interés y el coste anual de los productos vinculados se suma al coste total y a la TAE.
        Así ves si te compensan.
      </p>
    </div>
    <div>
      <h3 className="font-semibold">TAE estimada</h3>
      <p>
        Es la rentabilidad interna de los pagos: recibes el préstamo menos la comisión de apertura y la tasación, y pagas las
        cuotas, los seguros que indiques y los productos vinculados. Puede no coincidir con la TAE de tu banco: la oficial solo
        incluye los gastos que el banco exige, y en las variables se calcula con un Euríbor de referencia.
      </p>
    </div>
    <div>
      <h3 className="font-semibold">Impuestos y gastos de compra</h3>
      <p>
        Vivienda de segunda mano: ITP de tu comunidad, por tramos donde los hay. Obra nueva: IVA del 10 % (4 % en vivienda
        protegida; IGIC en Canarias, IPSI en Ceuta y Melilla) más AJD de tu comunidad. Notaría y registro se estiman según el
        precio, y la tasación en unos {APPRAISAL_COST} €; puedes poner tus presupuestos. Desde 2019 (Ley 5/2019) los gastos de la
        escritura de hipoteca los paga el banco.
      </p>
    </div>
    <div>
      <h3 className="font-semibold">¿Te la darían?</h3>
      <p>
        Usamos los criterios habituales de los bancos: que te financien como mucho el {MAX_LTV} % ({MAX_LTV_SECOND_HOME} % en
        segunda vivienda), que la cuota más tus deudas no pase del {COMFORTABLE_DEBT_RATIO}-{MAX_AFFORDABILITY_RATIO} % de tus
        ingresos netos y que termines de pagar antes de los {THRESHOLDS.AGE_WARNING_AT_END}-{MAX_AGE_AT_END} años. Cada banco
        aplica los suyos.
      </p>
    </div>
    <div>
      <h3 className="font-semibold">Qué no incluye</h3>
      <ul>
        <li>Tipos reducidos de ITP o AJD (jóvenes, familia numerosa, discapacidad…).</li>
        <li>Cambios futuros del Euríbor, salvo en la tabla de escenarios.</li>
        <li>Seguros o productos que no indiques, ni comisiones de mantenimiento de cuentas.</li>
        <li>Deducciones o ventajas fiscales personales.</li>
      </ul>
    </div>
  </div>
);
