# Hipotekkie

**Pruébala: <https://daniert.github.io/hipotekkie/>**

Calculadora de hipotecas para España. Te dice **cuánto pagarás al mes**, **cuánto dinero necesitas ahorrado** para comprar y **si el banco te la concedería**, con los impuestos de tu comunidad autónoma.

![Hipotekkie en escritorio](docs/screenshots/desktop.png)

Los resultados se recalculan al momento mientras escribes.

### Por qué Hipotekkie

Nace para ayudar a quien busca casa: elegir la oferta, saber si puede pagarla y conocer los consejos que el banco o la inmobiliaria no te van a dar. Es gratis y sin ánimo de lucro: un aporte, sin más.

- **Código abierto**: puedes ver cómo calcula cada cifra.
- **Tus datos son solo tuyos**: se guardan en tu navegador y no se envían a ningún sitio. Sin registro.
- **Te los llevas cuando quieras**: copia de seguridad de todo, de una vivienda o de una oferta, para restaurarla en otro navegador.
- **Sin servidor ni terceros**: una vez cargada, la página no envía nada a ningún servidor ni carga código de terceros.
- **Sin anuncios ni rastreo**: nadie mide lo que haces.

> Los cálculos son orientativos: no son asesoramiento financiero ni fiscal y no sustituyen a la oferta vinculante (FEIN) de un banco.

## Funcionalidades

| | |
|---|---|
| **Cuota y TAE estimada** | Hipoteca fija, variable o mixta, simulada mes a mes por tramos. Bonificaciones (nómina, seguros…) con aviso de si compensan. La TAE estimada se calcula como TIR e incluye comisión de apertura, tasación y seguros. |
| **Dinero que necesitas al comprar** | Entrada más impuestos y gastos de compra: notaría, registro y tasación (estimados o con tu presupuesto) y gestoría opcional. |
| **Impuestos por comunidad** | ITP (por tramos donde los hay) en segunda mano; IVA, IGIC o IPSI más AJD en obra nueva, con opción de vivienda protegida (VPO). Las 17 comunidades más Ceuta y Melilla, con tipos generales; los reducidos (jóvenes, familia numerosa…) se ven en «Ayudas y ventajas». |
| **¿Te la darían?** | Lo que mira el banco: porcentaje financiado, endeudamiento sobre ingresos (hasta 4 titulares), edad al terminar de pagar y ahorros. |
| **¿Cuánto me puedo permitir?** | Precio máximo según tus ingresos, deudas y ahorros, con un botón para aplicarlo a la simulación. |
| **Consejos para negociar** | Recomendaciones según tu caso, con el ahorro estimado (tipo de interés, comisiones, seguros, plazo…). |
| **Comparativas** | Cuota e intereses según el plazo, fija frente a variable y mixta, escenarios de Euríbor y cuadro de amortización. |
| **Venta + compra** | Si vendes tu vivienda actual a la vez: lo que te queda tras la hipoteca pendiente, los gastos, la plusvalía municipal (método objetivo y real) y lo que pagarás a Hacienda en la renta del año siguiente según cuánto reinviertas, repartido por titular. |
| **Productos vinculados** | Inventario editable (nómina, seguros, tarjeta…): añade, quita o activa cada uno y mira cuál compensa y qué combinación sale más barata. Cada producto admite duración propia (la rebaja del tipo acaba con él), pago único al firmar y lo que ya pagas hoy por uno parecido. |
| **Viviendas y ofertas** | Guarda varias viviendas, cada una con varias ofertas de bancos, y compáralas lado a lado. Copia de seguridad y restauración (de todo, de una vivienda o de una oferta) y enlace para compartir una vivienda. |
| **Importar la FEIN** | Sube el PDF de la FEIN y la app rellena importe, plazo, tipo, comisión y bonificaciones, para que lo revises antes de aplicarlo. El PDF se lee en el navegador. |
| **Quién tiene que firmar** | Avisos legales según el estado civil y el régimen económico (gananciales, separación, parejas de hecho), en la compra, la venta y las herencias. |
| **Ayudas y ventajas** | Detecta los tipos reducidos autonómicos (jóvenes, familia numerosa, discapacidad…), el aval ICO, la VPO, el alquiler con opción a compra y más, y deja aplicarlos al cálculo. |
| **Compartir simulación** | Copia un enlace que reproduce tu simulación en otro navegador. |
| **App instalable (PWA)** | Se instala en el móvil o el ordenador y funciona sin conexión tras la primera visita. |
| **WebMCP** | Expone herramientas (`navigator.modelContext`) para que un agente de IA en el navegador lea y cambie la simulación. |
| **Pestañas** | Formulario y resultados por pestañas para hacer menos scroll, o todo en una página con un botón. |
| **Modo oscuro y móvil** | Sigue el tema del sistema; en móvil, una barra fija resume la cuota y lleva a los resultados. |

### Capturas

| Modo oscuro | Móvil |
|---|---|
| ![Hipotekkie en modo oscuro](docs/screenshots/desktop-dark.png) | <img src="docs/screenshots/mobile.png" alt="Hipotekkie en móvil" width="300"> |

| Dinero necesario | Lo que mira el banco |
|---|---|
| ![Dinero que necesitas al comprar](docs/screenshots/cash-needed.png) | ![Lo que mira el banco](docs/screenshots/bank-ratios.png) |

| ¿Cuánto me puedo permitir? | Consejos para negociar |
|---|---|
| ![¿Cuánto me puedo permitir?](docs/screenshots/affordability.png) | ![Consejos para negociar](docs/screenshots/tips.png) |

## Privacidad

- **Sin servidor propio:** todo se calcula en tu navegador.
- **Tus datos se guardan en el `localStorage` de tu navegador**, para que sigan ahí cuando vuelvas. «Empezar de nuevo» vuelve al ejemplo inicial.
- **El enlace de compartir contiene tus datos** (ingresos, edad, ahorros…) **codificados, no cifrados**, tras el `#` de la URL. El navegador no envía esa parte al servidor, pero cualquiera que tenga el enlace puede leerlos: compártelo solo con quien quieras.
- **Sin terceros:** ni cookies, ni analítica, ni fuentes o scripts externos (se usan las fuentes del sistema). Un test e2e comprueba que la página no hace peticiones a otros dominios.
- La página se sirve desde GitHub Pages, que registra datos técnicos de las visitas (como la IP) según su propia política.

## Cómo se calcula

En resumen: sistema francés simulado mes a mes por tramos de tipo; TAE estimada como TIR de los flujos reales (préstamo menos comisión y tasación; cuotas más seguros y productos vinculados); impuestos según la comunidad y el tipo de vivienda; y los criterios habituales de los bancos (80 % de financiación, 70 % en segunda vivienda; endeudamiento del 30-35 %; edad máxima al terminar de pagar). La explicación completa, con lo que no se incluye, está en la propia app: **Más información → ¿Cómo se calcula?**

## Datos y mantenimiento

Los resultados dependen de datos que caducan:

| Dato | Dónde | Fuente | Cuándo revisarlo |
|---|---|---|---|
| Tipos de ITP, IVA/IGIC/IPSI y AJD por comunidad | `src/data/regional-data.ts` (cada comunidad lleva su `source`) | Ministerio de Hacienda, «Tributación Autonómica. Medidas» del año (cap. IV); BOE y boletines autonómicos o forales | Cada enero y cuando cambie una ley autonómica |
| Euríbor a 12 meses y su mes | `EURIBOR_12M` y `EURIBOR_MONTH` en `src/utils/constants.ts` | Media mensual publicada por el Banco de España | Cada pocos meses |
| Coeficientes de la plusvalía municipal | `PLUSVALIA_COEFFICIENTS` en `src/utils/sale.ts` | Ley de Presupuestos / real decreto-ley del año (BOE) | Cada enero |
| Ayudas autonómicas y límites del aval ICO | `src/data/benefits.ts` | Hacienda, «Tributación Autonómica»; ICO | Cada enero |
| Tipo fijo de referencia y diferencial típico | `TYPICAL_FIXED_RATE` y `TYPICAL_SPREAD` en `src/utils/constants.ts` | Ofertas habituales del mercado (orientativo) | Cuando cambie el mercado |

Para actualizar los impuestos:

1. Comprueba cada comunidad contra el documento «Tributación Autonómica» de Hacienda del año en curso y, si hay dudas, contra la ley en el BOE o el boletín autonómico (normativa foral en Navarra y el País Vasco).
2. Corrige los tipos y la `source` (texto y URL) de cada comunidad que cambie.
3. Actualiza `TAX_DATA_UPDATED` (el texto que se ve en la app) y `TAX_DATA_AS_OF` (fecha ISO). Un test unitario falla si `TAX_DATA_AS_OF` tiene más de un año, como recordatorio.
4. Ejecuta `pnpm check` y revisa la sección «Fuentes de los impuestos» de la app.

La fecha de los impuestos y el mes del Euríbor se muestran en el pie de la página.

## Desarrollo

Requisitos: Node 22.12 o superior (ver `.nvmrc`) y pnpm 12 (la versión exacta está en `packageManager` de `package.json`).

```bash
pnpm install
pnpm dev           # servidor de desarrollo con recarga
pnpm check         # lint + tipos + tests unitarios (lo mismo que la CI)
pnpm test          # tests unitarios y de componentes (Vitest)
pnpm test:watch    # tests en modo watch
pnpm test:coverage # tests con informe de cobertura
pnpm test:e2e      # e2e con Playwright, en escritorio y móvil
pnpm test:e2e:pwa  # build + comprueba manifest, modo sin conexión y metas de iOS
pnpm icons         # regenera iconos de la PWA desde public/logo.svg
pnpm build         # build de producción en dist/
pnpm preview       # sirve el build localmente
```

También hay un `Makefile` con los mismos comandos (`make help`).

La primera vez, antes de los e2e: `pnpm exec playwright install chromium`. Playwright arranca su propio servidor de Vite en un puerto derivado de la carpeta del proyecto (se puede fijar con `E2E_PORT`).

### Contribuir

- Trabaja en una rama y abre un pull request contra `main`.
- Mensajes de commit con [Conventional Commits](https://www.conventionalcommits.org/es/) (`feat:`, `fix:`, `test:`, `docs:`…).
- Antes del PR, ejecuta `pnpm check` y `pnpm test:e2e`. La CI ejecuta lo mismo en cada PR (`.github/workflows/ci.yml`).
- Código y comentarios en inglés; textos de la interfaz y documentación en español.

### Estructura

```
src/
├── components/
│   ├── forms/      # formularios: vivienda e hipoteca, tus datos, otros gastos, venta
│   ├── scenarios/  # viviendas guardadas y sus ofertas
│   ├── results/    # panel de resultados, consejos, comparativas, barra móvil
│   ├── support/    # cómo se calcula, glosario, fuentes, privacidad, pie
│   └── ui/         # piezas comunes: tarjetas, campos numéricos, tooltips, iconos
├── data/           # impuestos por comunidad autónoma, con sus fuentes
├── store/          # estado global (Zustand) y persistencia en localStorage
├── types/          # tipos compartidos
└── utils/          # cálculos, consejos, venta, formato y enlaces compartidos
tests/              # tests unitarios y de componentes (Vitest)
e2e/                # tests end-to-end por funcionalidad (Playwright)
public/             # logo, favicon, iconos de la PWA, capturas, imagen para redes (og-image.png) y 404.html
docs/screenshots/   # capturas de este README (node scripts/screenshots.mjs <url>)
```

### Stack

React 19 · TypeScript 7 · Vite · Tailwind CSS 4 · Zustand · Vitest · Testing Library · Playwright

TypeScript 7 (el compilador nativo, paquete `typescript7`) hace la comprobación de tipos en `pnpm typecheck` y `pnpm build`. Como TypeScript 7 aún no ofrece la API de JavaScript que usa typescript-eslint, el paquete `typescript` apunta a `@typescript/typescript6`, que solo sirve al lint y al editor. Cuando typescript-eslint soporte la versión 7, basta con dejar un único `typescript@^7`.

### Despliegue

Cada push a `main` pasa la CI (`check` y e2e) y, si va bien, `.github/workflows/deploy.yml` construye la app y la publica en GitHub Pages. La URL canónica es <https://daniert.github.io/hipotekkie/>.

### Licencia

[GNU AGPL-3.0](LICENSE): puedes usar, modificar y distribuir el código, también con fines comerciales, pero cualquier derivado (incluido el que se ofrece como servicio web) debe publicarse bajo la misma licencia y con su código fuente. El nombre y el logo «Hipotekkie» no están cubiertos por la licencia y están reservados: consulta [TRADEMARK.md](TRADEMARK.md).

### Contribuciones

Copyright (c) 2026 Daniel Rivas. Este proyecto no acepta contribuciones de código externas (pull requests); así el autor sigue siendo el único titular de los derechos. Los fallos y sugerencias se pueden comunicar abriendo un issue.
