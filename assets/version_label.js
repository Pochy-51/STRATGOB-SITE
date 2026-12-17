/* V6.1 · Rotula la versión generada en la pantalla de configuración. */
(function () {
  "use strict";
  function aplicar() {
    var etiqueta = document.getElementById("ab-version");
    if (etiqueta && window.APP_VERSION_ETIQUETA) {
      etiqueta.textContent = window.APP_VERSION_ETIQUETA;
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", aplicar);
  } else {
    aplicar();
  }
})();
