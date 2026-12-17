/* V6.1 · ARQ-07: primitivas de componentes reutilizables.
   No impone framework: expone funciones pequeñas que devuelven nodos DOM.
   Las páginas pueden usarlas sin cambiar su lógica ni su HTML. */
(function (global) {
  "use strict";

  function el(etiqueta, attrs, hijos) {
    var nodo = document.createElement(etiqueta || "div");
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "texto") { nodo.textContent = attrs[k]; }
      else if (k === "clase") { nodo.className = attrs[k]; }
      else if (k === "htmlSeguro" && global.gestionSanearHTML) { nodo.innerHTML = global.gestionSanearHTML(attrs[k]); }
      else { nodo.setAttribute(k, attrs[k]); }
    });
    (hijos || []).forEach(function (h) { if (h) { nodo.appendChild(h); } });
    return nodo;
  }

  function tarjeta(titulo, contenido) {
    return el("section", { clase: "gestion-card" }, [
      el("h3", { texto: titulo }),
      el("div", { clase: "gestion-card-body", texto: contenido })
    ]);
  }

  function tabla(columnas, filas) {
    var cabecera = el("tr", {}, columnas.map(function (c) { return el("th", { texto: c }); }));
    var cuerpo = filas.map(function (f) {
      return el("tr", {}, f.map(function (c) { return el("td", { texto: String(c) }); }));
    });
    return el("table", { clase: "gestion-table" }, [el("thead", {}, [cabecera]), el("tbody", {}, cuerpo)]);
  }

  function etiqueta(texto, tono) {
    return el("span", { clase: "gestion-badge" + (tono ? " gestion-badge-" + tono : ""), texto: texto });
  }

  global.PLATAFORMAComponentes = { el: el, tarjeta: tarjeta, tabla: tabla, etiqueta: etiqueta };
})(window);
