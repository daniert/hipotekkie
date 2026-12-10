import type { ReactNode } from 'react';
import { HowItWorks } from './HowItWorks';
import { Glossary } from './Glossary';
import { TaxSources } from './TaxSources';
import { Privacy } from './Privacy';

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <details id={id} className="disclosure scroll-mt-4 bg-surface">
    <summary>
      <h2 className="text-base font-semibold">{title}</h2>
    </summary>
    <div className="disclosure-body">{children}</div>
  </details>
);

/** Methodology, glossary, sources and privacy, collapsed at the end of the page. */
export const SupportSections = () => (
  <section aria-labelledby="info-title" className="space-y-2">
    <h2 id="info-title" className="section-title">Más información</h2>
    <Section id="como-se-calcula" title="¿Cómo se calcula?"><HowItWorks /></Section>
    <Section id="glosario" title="Glosario y preguntas frecuentes"><Glossary /></Section>
    <Section id="fuentes" title="Fuentes de los impuestos"><TaxSources /></Section>
    <Section id="privacidad" title="Privacidad"><Privacy /></Section>
  </section>
);
