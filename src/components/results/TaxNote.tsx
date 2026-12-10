import type { RegionalTaxData } from '../../types';

/** Which taxes were applied; reduced rates live in the benefits panel. */
export const TaxNote = ({ region, isNewProperty }: { region: RegionalTaxData; isNewProperty: boolean }) => (
  <p className="mt-2 text-[13px] leading-snug text-muted">
    Impuestos de {region.name}, {isNewProperty ? 'vivienda nueva' : 'vivienda usada'}, con los tipos generales. Las rebajas por edad, familia numerosa
    o discapacidad que te puedan corresponder están en la pestaña «Consejos». Tipos en la{' '}
    <a href={region.source.url} target="_blank" rel="noreferrer">
      {region.source.official ? 'fuente oficial' : 'fuente consultada (no oficial)'}
    </a>
    . <a href="#region-field">¿No es tu caso? Cámbialo</a>
  </p>
);
