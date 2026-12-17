/* Marca de agua de revisión: DRAFT-CONFIDENTIAL en todas las vistas. */
(function () {
  "use strict";
  if (window.__DRAFT_CONFIDENTIAL_WATERMARK__) return;
  window.__DRAFT_CONFIDENTIAL_WATERMARK__ = true;

  function instalar() {
    if (document.getElementById("draft-confidential-watermark")) return;
    if (!document.body) {
      document.addEventListener("DOMContentLoaded", instalar);
      return;
    }

    var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360' viewBox='0 0 640 360'>"
      + "<g fill='#ffffff' font-family='Arial, Helvetica, sans-serif' font-size='30' font-weight='700' letter-spacing='1.5'>"
      + "<text x='-60' y='65' transform='rotate(-24 -60 65)'>DRAFT-CONFIDENTIAL</text>"
      + "<text x='280' y='65' transform='rotate(-24 280 65)'>DRAFT-CONFIDENTIAL</text>"
      + "<text x='110' y='185' transform='rotate(-24 110 185)'>DRAFT-CONFIDENTIAL</text>"
      + "<text x='450' y='185' transform='rotate(-24 450 185)'>DRAFT-CONFIDENTIAL</text>"
      + "<text x='-40' y='305' transform='rotate(-24 -40 305)'>DRAFT-CONFIDENTIAL</text>"
      + "<text x='300' y='305' transform='rotate(-24 300 305)'>DRAFT-CONFIDENTIAL</text>"
      + "</g></svg>";
    var uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

    var style = document.createElement("style");
    style.id = "draft-confidential-watermark-style";
    style.textContent = ""
      + "#draft-confidential-watermark{position:fixed;inset:0;z-index:2147483000;"
      + "pointer-events:none;user-select:none;-webkit-user-select:none;"
      + "background-image:url(\"" + uri + "\");background-repeat:repeat;"
      + "background-size:640px 360px;background-position:0 0;"
      + "opacity:.065;filter:blur(2px);mix-blend-mode:difference;"
      + "-webkit-print-color-adjust:exact;print-color-adjust:exact;}"
      + "@media print{#draft-confidential-watermark{opacity:.07;filter:blur(1.6px);}}";
    document.head.appendChild(style);

    var capa = document.createElement("div");
    capa.id = "draft-confidential-watermark";
    capa.setAttribute("aria-hidden", "true");
    document.body.appendChild(capa);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", instalar);
  } else {
    instalar();
  }
})();
