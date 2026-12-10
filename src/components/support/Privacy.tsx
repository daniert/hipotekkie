export const Privacy = () => (
  <div className="prose-sm text-sm">
    <p>
      Hipotekkie no tiene servidor propio: todo se calcula en tu navegador. Tus datos se guardan solo en el almacenamiento
      local de este navegador, para que no los pierdas al volver. Bórralos cuando quieras con «Empezar de nuevo».
    </p>
    <p>No usamos cookies, analítica ni servicios de terceros.</p>
    <p>
      El enlace para compartir lleva tus datos (ingresos, edad, ahorros…) codificados, no cifrados, tras el símbolo «#». El
      navegador no envía esa parte a ningún servidor, pero quien reciba el enlace podrá verlos.
    </p>
    <p>
      La página se sirve desde GitHub Pages, que registra datos técnicos de las visitas, como la dirección IP, según su{' '}
      <a href="https://docs.github.com/es/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer">
        declaración de privacidad
      </a>
      .
    </p>
  </div>
);
