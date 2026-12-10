import { DEFAULT_VALUES } from '../../utils/constants';

const { MAX_LTV, MAX_LTV_SECOND_HOME, COMFORTABLE_DEBT_RATIO, MAX_AFFORDABILITY_RATIO } = DEFAULT_VALUES;

const TERMS: [string, string][] = [
  ['Euríbor', 'Índice de referencia de las hipotecas variables en España. El Banco de España publica cada mes su media.'],
  ['Diferencial', 'Porcentaje fijo que el banco suma al Euríbor en una hipoteca variable o mixta.'],
  ['TIN', 'Tipo de interés nominal: lo que cuesta el dinero prestado, sin comisiones ni seguros.'],
  ['TAE', 'Tasa anual equivalente: el coste anual con comisiones y gastos obligatorios. Sirve para comparar ofertas.'],
  ['FEIN', 'Ficha Europea de Información Normalizada: la oferta personalizada por escrito que el banco te da antes de firmar y que debe respetar durante el plazo que indica.'],
  ['Financiación (LTV)', `Porcentaje del precio (o de la tasación, si es menor) que te presta el banco. Lo habitual: hasta el ${MAX_LTV} % en vivienda habitual y el ${MAX_LTV_SECOND_HOME} % en segunda vivienda.`],
  ['Endeudamiento', `Cuota más otras deudas, dividido entre tus ingresos netos. Los bancos suelen pedir que no pase del ${COMFORTABLE_DEBT_RATIO}-${MAX_AFFORDABILITY_RATIO} %.`],
  ['ITP', 'Impuesto de transmisiones patrimoniales: lo pagas al comprar una vivienda de segunda mano. Lo fija cada comunidad.'],
  ['IVA, IGIC e IPSI', 'Impuesto de la vivienda nueva: IVA en la península y Baleares, IGIC en Canarias e IPSI en Ceuta y Melilla.'],
  ['AJD', 'Actos jurídicos documentados: en obra nueva se paga por la escritura de compra. El de la hipoteca lo paga el banco.'],
  ['Bonificación', 'Rebaja del tipo de interés a cambio de contratar productos del banco: nómina, seguros, tarjetas…'],
  ['Amortización anticipada', 'Devolver parte o todo el préstamo antes de tiempo. La ley limita la comisión que puede cobrar el banco.'],
  ['Tasación', 'Valoración oficial de la vivienda que pide el banco. La pagas tú.'],
];

const FAQ: [string, string][] = [
  [
    '¿Por qué mi TAE no coincide con la del banco?',
    'La del banco solo incluye los gastos que exige y, en las variables, usa un Euríbor de referencia. La nuestra incluye también los seguros y productos que indiques. Para comparar bancos, usa la TAE de cada FEIN.',
  ],
  [
    '¿Qué pasa si sube el Euríbor?',
    'En una variable o mixta la cuota se revisa cada 6 o 12 meses. En los resultados, «Fija, variable o mixta» muestra la cuota con el Euríbor más alto y más bajo.',
  ],
  [
    '¿Se aplica mi tipo reducido de ITP?',
    'No: usamos los tipos generales. Si eres joven, familia numerosa o tienes una discapacidad, puede que pagues menos; mira la fuente de tu comunidad en «Fuentes de los impuestos».',
  ],
  ['¿Se guardan mis datos?', 'Solo en tu navegador. Lo tienes explicado en «Privacidad».'],
];

export const Glossary = () => (
  <div className="space-y-4 text-sm">
    <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[10rem_1fr]">
      {TERMS.map(([term, definition]) => (
        <div key={term} className="contents">
          <dt className="font-semibold">{term}</dt>
          <dd className="mb-1 text-muted sm:mb-0">{definition}</dd>
        </div>
      ))}
    </dl>
    <div>
      <h3 className="mb-2 font-semibold">Preguntas frecuentes</h3>
      <dl className="space-y-3">
        {FAQ.map(([question, answer]) => (
          <div key={question}>
            <dt className="font-medium">{question}</dt>
            <dd className="text-muted">{answer}</dd>
          </div>
        ))}
      </dl>
    </div>
  </div>
);
