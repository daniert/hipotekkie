import { TAX_DATA_UPDATED } from '../../data/regional-data';
import { EURIBOR_MONTH } from '../../utils/constants';
import { ISSUES_URL, REPO_URL } from './links';

export const Footer = () => (
  <footer className="mt-10 border-t border-line pt-6 pb-4 text-[13px] leading-relaxed text-muted">
    <p>
      Herramienta informativa y gratuita. Los resultados son estimaciones: no son asesoramiento financiero ni fiscal, ni una
      oferta vinculante. Los impuestos usan tipos generales, sin todas las reducciones autonómicas. Confirma las condiciones con
      tu banco y los impuestos con una gestoría o con tu comunidad autónoma.
    </p>
    <p className="mt-2">
      Impuestos revisados en {TAX_DATA_UPDATED}. Euríbor: media de {EURIBOR_MONTH}.
    </p>
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
      <a href={REPO_URL} target="_blank" rel="noreferrer">Código en GitHub</a>
      <a href={ISSUES_URL} target="_blank" rel="noreferrer">Avisar de un error</a>
    </p>
  </footer>
);
