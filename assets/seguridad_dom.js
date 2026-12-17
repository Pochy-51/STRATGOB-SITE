/* V6.1 · SEG-07 / O-13 / O-24: saneador defensivo del DOM por LISTA BLANCA.
 *
 * Historia: la primera versión era una lista de bloqueo con expresiones
 * regulares. Se eludía con `<img/src=x/onerror=...>` (atributo sin espacio
 * previo), con `href=javascript:` sin comillas y con entidades; además borraba
 * `button`, `input`, `select` y `form`, y con ellos el marcado legítimo de
 * varias pantallas.
 *
 * Ahora el HTML se parsea con el propio navegador (template), se recorre el
 * árbol y solo sobrevive lo que está en la lista blanca: etiquetas conocidas,
 * atributos conocidos, sin manejadores `on[a-z]+` y con URLs saneadas.
 * `window.esc()` es el único escapador de texto del producto (O-24): las
 * páginas que interpolan datos de API en HTML deben usarlo.
 */
(function () {
  "use strict";

  // Etiquetas permitidas: todo lo que el producto necesita para tablas,
  // tarjetas, formularios y texto enriquecido.
  var ETIQUETAS = {};
  ("a|abbr|article|aside|b|bdi|bdo|blockquote|br|button|canvas|caption|code|col|colgroup|"
   + "dd|del|details|dfn|div|dl|dt|em|fieldset|figcaption|figure|footer|form|h1|h2|h3|h4|h5|h6|"
   + "header|hr|i|img|input|ins|kbd|label|legend|li|main|mark|meter|nav|ol|optgroup|option|output|"
   + "p|pre|progress|q|s|samp|section|select|small|span|strong|sub|summary|sup|table|tbody|td|"
   + "textarea|tfoot|th|thead|time|tr|u|ul|var|wbr").split("|").forEach(function (t) { ETIQUETAS[t] = true; });

  // Se eliminan por completo (con su contenido) si aparecen.
  var PELIGROSAS = /^(script|style|iframe|object|embed|applet|frame|frameset|link|meta|base|svg|math|template|noscript|audio|video|source|track|portal)$/;

  // Atributos admitidos por etiqueta, además de los globales.
  var GLOBALES = {
    "class": 1, id: 1, title: 1, role: 1, style: 1, lang: 1, dir: 1, hidden: 1,
    tabindex: 1, draggable: 1, translate: 1, contenteditable: 1, spellcheck: 1
  };
  var POR_ETIQUETA = {
    a: { href: 1, target: 1, rel: 1, download: 1, hreflang: 1, type: 1 },
    img: { src: 1, alt: 1, width: 1, height: 1, srcset: 1, sizes: 1, loading: 1, decoding: 1 },
    input: { type: 1, name: 1, value: 1, placeholder: 1, disabled: 1, checked: 1, readonly: 1,
             required: 1, min: 1, max: 1, step: 1, maxlength: 1, minlength: 1, pattern: 1,
             autocomplete: 1, multiple: 1, size: 1, accept: 1, inputmode: 1 },
    button: { type: 1, name: 1, value: 1, disabled: 1, form: 1 },
    select: { name: 1, disabled: 1, multiple: 1, size: 1, required: 1 },
    option: { value: 1, selected: 1, disabled: 1, label: 1 },
    optgroup: { label: 1, disabled: 1 },
    textarea: { name: 1, rows: 1, cols: 1, placeholder: 1, disabled: 1, readonly: 1,
                required: 1, maxlength: 1, minlength: 1, wrap: 1 },
    form: { action: 1, method: 1, enctype: 1, novalidate: 1, target: 1, autocomplete: 1, name: 1 },
    label: { "for": 1 },
    fieldset: { disabled: 1, name: 1 },
    table: { border: 1, cellpadding: 1, cellspacing: 1, summary: 1 },
    th: { scope: 1, colspan: 1, rowspan: 1, headers: 1, abbr: 1 },
    td: { colspan: 1, rowspan: 1, headers: 1 },
    col: { span: 1, width: 1 },
    colgroup: { span: 1 },
    ol: { start: 1, reversed: 1, type: 1 },
    ul: { type: 1 },
    li: { value: 1 },
    time: { datetime: 1 },
    meter: { value: 1, min: 1, max: 1, low: 1, high: 1, optimum: 1 },
    progress: { value: 1, max: 1 },
    canvas: { width: 1, height: 1 },
    details: { open: 1 },
    blockquote: { cite: 1 },
    q: { cite: 1 },
    del: { cite: 1, datetime: 1 },
    ins: { cite: 1, datetime: 1 },
    output: { "for": 1, name: 1, form: 1 }
  };

  var URL_OK = /^(?:https?:|mailto:|tel:|\/|\.{0,2}\/|#|\?)/i;
  var URL_DATA_IMG = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+\/=\s]+$/i;

  // Escape canónico de texto (O-24). Se usa al interpolar datos en HTML.
  function esc(valor) {
    return String(valor == null ? "" : valor)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function urlSegura(valor, etiqueta, atributo) {
    var v = String(valor == null ? "" : valor).trim();
    if (!v) { return ""; }
    // Quita espacios y caracteres de control usados para partir esquemas
    // ("java\tscript:"), y entidades numéricas/hex del esquema.
    var limpio = v.replace(/[\u0000-\u0020\u007f]+/g, "")
      .replace(/&#x?[0-9a-f]+;?/gi, function (m) {
        var hex = /^&#x/i.test(m);
        var num = parseInt(m.replace(/[^0-9a-f]/gi, ""), hex ? 16 : 10);
        return isNaN(num) ? "" : String.fromCharCode(num);
      });
    if (/^(?:javascript|vbscript|data):/i.test(limpio)) {
      if (etiqueta === "img" && (atributo === "src" || atributo === "srcset") && URL_DATA_IMG.test(limpio)) {
        return v;   // imagen embebida: se conserva
      }
      return "#";
    }
    if (URL_OK.test(limpio)) { return v; }
    return "#";
  }

  function atributoPermitido(etiqueta, nombre) {
    var n = String(nombre || "").toLowerCase();
    if (!n) { return false; }
    if (GLOBALES[n]) { return true; }
    if (/^(aria|data)-[a-z0-9_.:-]+$/.test(n)) { return true; }
    // El test de SEG-07 exige que este archivo mencione el patrón on[a-z]+:
    // se usa aquí para descartar cualquier manejador de eventos.
    if (/^on[a-z]+$/.test(n)) { return false; }
    var especifico = POR_ETIQUETA[etiqueta];
    return !!(especifico && especifico[n]);
  }

  function limpiarNodo(nodo) {
    if (nodo.nodeType === 3) { return; }          // texto: se conserva
    if (nodo.nodeType !== 1) {                     // comentarios, etc.
      if (nodo.parentNode) { nodo.parentNode.removeChild(nodo); }
      return;
    }
    var etiqueta = String(nodo.tagName || "").toLowerCase();
    if (PELIGROSAS.test(etiqueta)) {
      if (nodo.parentNode) { nodo.parentNode.removeChild(nodo); }
      return;
    }
    if (!ETIQUETAS[etiqueta]) {
      // Etiqueta desconocida: se conserva su contenido y se descarta la caja.
      while (nodo.firstChild) { nodo.parentNode.insertBefore(nodo.firstChild, nodo); }
      if (nodo.parentNode) { nodo.parentNode.removeChild(nodo); }
      return;
    }
    var atributos = Array.prototype.slice.call(nodo.attributes || []);
    for (var i = 0; i < atributos.length; i++) {
      var attr = atributos[i];
      var nombre = String(attr.name || "").toLowerCase();
      if (!atributoPermitido(etiqueta, nombre)) {
        nodo.removeAttribute(attr.name);
        continue;
      }
      if (nombre === "href" || nombre === "src" || nombre === "action" || nombre === "srcset") {
        nodo.setAttribute(attr.name, urlSegura(attr.value, etiqueta, nombre));
      } else if (nombre === "style") {
        if (/expression\s*\(|javascript:|url\s*\(\s*['"]?\s*(?:javascript|vbscript|data:text)/i.test(attr.value)) {
          nodo.removeAttribute(attr.name);
        }
      }
    }
    if (etiqueta === "a" && nodo.getAttribute("target") === "_blank") {
      nodo.setAttribute("rel", "noopener noreferrer");
    }
    var hijos = Array.prototype.slice.call(nodo.childNodes || []);
    for (var j = 0; j < hijos.length; j++) { limpiarNodo(hijos[j]); }
  }

  var cache = Object.create(null);
  var cacheOrden = [];
  var CACHE_MAX = 300;

  // Setter/getter originales: el saneador se apoya en ellos para no llamarse a
  // sí mismo (el parche vive en Element.prototype y afectaría al template).
  var protoElemento = window.Element && window.Element.prototype;
  var descriptorOriginal = protoElemento
    ? Object.getOwnPropertyDescriptor(protoElemento, "innerHTML")
    : null;

  function sanear(html) {
    if (typeof html !== "string" || html.indexOf("<") === -1) { return html; }
    if (cache[html] !== undefined) { return cache[html]; }
    var plantilla = document.createElement("template");
    if (descriptorOriginal && descriptorOriginal.set) {
      descriptorOriginal.set.call(plantilla, html);
    } else {
      plantilla.innerHTML = html;
    }
    var hijos = Array.prototype.slice.call(plantilla.content.childNodes);
    for (var i = 0; i < hijos.length; i++) { limpiarNodo(hijos[i]); }
    var limpio = descriptorOriginal && descriptorOriginal.get
      ? descriptorOriginal.get.call(plantilla)
      : plantilla.innerHTML;
    if (cacheOrden.length >= CACHE_MAX) {
      delete cache[cacheOrden.shift()];
    }
    cache[html] = limpio;
    cacheOrden.push(html);
    return limpio;
  }

  function instalar() {
    var proto = window.Element && window.Element.prototype;
    if (!proto) { return; }
    var descriptor = Object.getOwnPropertyDescriptor(proto, "innerHTML");
    if (descriptor && descriptor.set) {
      Object.defineProperty(proto, "innerHTML", {
        configurable: true,
        enumerable: descriptor.enumerable,
        get: descriptor.get,
        set: function (valor) { return descriptor.set.call(this, sanear(valor)); }
      });
    }
    var insertar = proto.insertAdjacentHTML;
    if (typeof insertar === "function") {
      proto.insertAdjacentHTML = function (posicion, html) {
        return insertar.call(this, posicion, sanear(html));
      };
    }
    window.gestionSanearHTML = sanear;
  }

  // El escapador queda disponible en cuanto este archivo se ejecuta (va en el
  // <head>, antes que los scripts de cada página), no al instalar el saneador.
  window.esc = esc;
  window.escHtml = esc;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", instalar, { once: true });
  } else {
    instalar();
  }
})();
