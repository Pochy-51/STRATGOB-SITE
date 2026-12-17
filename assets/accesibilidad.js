/* Accesibilidad WCAG 2.1 AA — correcciones que necesitan el DOM y el color real.
 *
 * 1. Enlace de salto al contenido principal (2.4.1).
 * 2. Nombre accesible para controles, incluidos los creados después de cargar (4.1.2).
 * 3. Jerarquía de encabezados: un solo h1 y sin saltos de nivel (1.3.1).
 * 4. Región principal (1.3.1).
 * 5. Tablas y regiones con desplazamiento: foco alcanzable (2.1.1).
 * 6. Contraste: si un texto no llega a 4,5:1 (3:1 si es grande) se ajusta su
 *    color al más cercano que cumpla sobre su fondo real (1.4.3).
 * 7. ARIA imprescindible: barras de progreso con valor, toggles con nombre y
 *    elementos ocultos sin contenido enfocable.
 * 8. B8 · Idioma: los nombres accesibles que genera esta capa (enlace de salto,
 *    tablas, regiones desplazables, campos sin etiqueta) se emiten en el idioma
 *    activo y se actualizan al cambiar de idioma, para no mezclar ES/EN.
 * 9. B8 · Teclado y foco: foco visible garantizado, enlace de salto que mueve
 *    el foco, elementos que solo responden al clic convertidos en enfocables y
 *    activables con Enter/Espacio (2.1.1), diálogos con foco atrapado y Escape,
 *    y aria-current en la navegación (2.4.8).
 *
 * Se carga como archivo externo: la política de contenido no permite scripts
 * en línea.
 */
(function () {
  "use strict";

  var MINIMO_NORMAL = 4.5;
  var MINIMO_GRANDE = 3.0;

  /* ------------------------------------------------------------- idioma B8 */
  /* Esta capa también produce textos que lee el lector de pantalla. Deben
     salir en el idioma ACTIVO (idioma = preferencia de config.js o lang del
     documento), no siempre en español: si no, en inglés el usuario oiría
     "Contenido desplazable" o "Campo de selección". */
  function idiomaA11y() {
    var id = "";
    try {
      if (window.APP_CFG && typeof APP_CFG.get === "function") {
        var c = APP_CFG.get();
        if (c && c.idioma) id = c.idioma;
      }
    } catch (e) {}
    if (!id) id = document.documentElement.getAttribute("lang") || "es";
    return String(id).toLowerCase().slice(0, 2);
  }

  function esIngles() {
    return idiomaA11y() === "en";
  }

  /* Textos que genera la capa. El español es la referencia del producto. */
  function textoA11y(es, en) {
    return esIngles() ? en : es;
  }

  /* ------------------------------------------------------------- utilidades */
  function luminancia(rgb) {
    var canales = rgb.map(function (v) {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * canales[0] + 0.7152 * canales[1] + 0.0722 * canales[2];
  }

  function colorDe(texto) {
    var m = (texto || "").match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var p = m[1].split(",").map(parseFloat);
    /* Un fondo semitransparente no es una superficie: el color real lo aporta
       el ancestro opaco (p. ej. el degradado azul del encabezado). Medirlo como
       blanco hacía que el corrector pintara texto oscuro sobre azul. */
    if (p.length === 4 && p[3] < 0.9) return null;
    return [p[0], p[1], p[2]];
  }

  function hexARgb(hex) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return null;
    var n = parseInt(h, 16);
    if (isNaN(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function colorDeGradiente(texto) {
    // Un degradado sí tiene colores: se toma el primero opaco. Es el color que
    // domina la parte alta del rail y evita juzgar el texto contra el blanco.
    if (!texto || texto.indexOf("gradient") < 0) return null;
    var partes = texto.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,6}/g) || [];
    for (var i = 0; i < partes.length; i++) {
      var color = partes[i].charAt(0) === "#" ? hexARgb(partes[i]) : colorDe(partes[i]);
      if (color) return color;
    }
    return null;
  }

  function fondoReal(el) {
    // Primero el fondo propio del elemento; si es un degradado se usa su primer
    // color opaco; si es transparente se sigue subiendo hasta el primer fondo.
    var nodo = el;
    while (nodo && nodo !== document.documentElement) {
      var estilo = getComputedStyle(nodo);
      var c = colorDe(estilo.backgroundColor) || colorDeGradiente(estilo.backgroundImage);
      if (c) return c;
      nodo = nodo.parentElement;
    }
    return [255, 255, 255];
  }

  function razon(a, b) {
    var l1 = luminancia(a), l2 = luminancia(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function textoPropio(el) {
    for (var i = 0; i < el.childNodes.length; i++) {
      var n = el.childNodes[i];
      if (n.nodeType === 3 && n.textContent.trim()) return true;
    }
    return false;
  }

  /* ---------------------------------------------------------------- 1. salto */
  function textoSalto() {
    return textoA11y("Saltar al contenido principal", "Skip to main content");
  }

  function asegurarSalto() {
    if (document.querySelector("a.skip-link")) {
      var existente = document.querySelector("a.skip-link");
      existente.textContent = textoSalto();
      existente.setAttribute("aria-label", textoSalto());
      return;
    }
    var destino = document.querySelector("main, [role='main'], #contenido");
    if (!destino) return;
    if (!destino.id) destino.id = "contenido-principal";
    var enlace = document.createElement("a");
    enlace.className = "skip-link";
    enlace.href = "#" + destino.id;
    enlace.textContent = textoSalto();
    enlace.setAttribute("aria-label", textoSalto());
    /* 2.4.1 + foco: el enlace debe MOVER el foco, no solo desplazar la vista */
    enlace.addEventListener("click", function () {
      try {
        if (!destino.hasAttribute("tabindex")) destino.setAttribute("tabindex", "-1");
        destino.focus({ preventScroll: false });
      } catch (e) {}
    });
    document.body.insertBefore(enlace, document.body.firstChild);
  }

  /* -------------------------------------------------------- 2. nombre de controles */
  function nombrePara(campo) {
    var id = campo.getAttribute("id");
    if (id) {
      var etiqueta = document.querySelector("label[for='" + id + "']");
      if (etiqueta && etiqueta.textContent.trim()) return etiqueta.textContent.trim();
    }
    var contenedor = campo.closest("label");
    if (contenedor && contenedor.textContent.trim()) return contenedor.textContent.trim();
    var atributos = ["aria-label", "title", "placeholder", "data-label", "data-titulo", "name"];
    for (var i = 0; i < atributos.length; i++) {
      var valor = campo.getAttribute(atributos[i]);
      if (valor && valor.trim()) return valor.trim().replace(/[_-]+/g, " ");
    }
    if (campo.tagName === "SELECT") return textoA11y("Campo de selección", "Selection field");
    return textoA11y("Campo de entrada", "Input field");
  }

  function etiquetarControles() {
    var controles = document.querySelectorAll(
      "input, select, textarea, [aria-toggle-field-name], [role='switch'], [role='checkbox']");
    for (var i = 0; i < controles.length; i++) {
      var campo = controles[i];
      var tipo = (campo.getAttribute("type") || "").toLowerCase();
      if (["hidden", "submit", "button", "reset", "image"].indexOf(tipo) >= 0) continue;
      if (campo.getAttribute("aria-labelledby")) continue;
      var id = campo.getAttribute("id");
      if (id && document.querySelector("label[for='" + id + "']")) continue;
      if (campo.closest("label")) continue;
      /* B8: una etiqueta que generó esta capa se actualiza al cambiar idioma;
         una etiqueta escrita por la vista no se toca nunca. */
      if (campo.getAttribute("aria-label")) {
        if (campo.getAttribute("data-a11y-label") === "1") {
          campo.setAttribute("aria-label", nombrePara(campo));
        }
        continue;
      }
      campo.setAttribute("aria-label", nombrePara(campo));
      campo.setAttribute("data-a11y-label", "1");
    }
  }

  /* ------------------------------------------------------------- 3. encabezados */
  function reetiquetar(el, nivel) {
    var nuevo = document.createElement("h" + nivel);
    for (var i = 0; i < el.attributes.length; i++) {
      nuevo.setAttribute(el.attributes[i].name, el.attributes[i].value);
    }
    while (el.firstChild) nuevo.appendChild(el.firstChild);
    el.parentNode.replaceChild(nuevo, el);
    return nuevo;
  }

  function ordenarEncabezados() {
    var encabezados = Array.prototype.slice.call(
      document.querySelectorAll("h1, h2, h3, h4, h5, h6"));
    if (!encabezados.length) return;
    var anterior = 0;
    for (var i = 0; i < encabezados.length; i++) {
      var actual = parseInt(encabezados[i].tagName.substring(1), 10);
      var nivel;
      if (i === 0) nivel = 1;
      else if (actual > anterior + 1) nivel = anterior + 1;
      else if (actual === 1) nivel = Math.min(anterior + 1, 6);
      else nivel = actual;
      if (nivel !== actual) encabezados[i] = reetiquetar(encabezados[i], nivel);
      anterior = nivel;
    }
  }

  /* --------------------------------------------------------- 4. región principal */
  function asegurarRegion() {
    if (document.querySelector("main, [role='main']")) return;
    var cuerpo = document.querySelector(".contenido, .wrapper, .contenedor, body > div");
    if (cuerpo) cuerpo.setAttribute("role", "main");
  }

  /* ------------------------------------- 5. regiones con desplazamiento y tablas */
  function etiquetaTablaScroll() {
    return textoA11y("Tabla de datos con desplazamiento horizontal",
                     "Data table with horizontal scrolling");
  }

  function etiquetaContenidoDesplazable() {
    return textoA11y("Contenido desplazable", "Scrollable content");
  }

  function prepararDesplazables() {
    var tablas = document.querySelectorAll("main table");
    for (var i = 0; i < tablas.length; i++) {
      var tabla = tablas[i];
      var padre = tabla.parentNode;
      if (!padre) continue;
      if (padre.classList && padre.classList.contains("tabla-scroll")) {
        /* B8: la etiqueta que puso esta capa se reescribe al cambiar idioma */
        if (padre.getAttribute("data-a11y-label") === "1") {
          padre.setAttribute("aria-label", etiquetaTablaScroll());
        }
        continue;
      }
      var caja = document.createElement("div");
      caja.className = "tabla-scroll";
      caja.setAttribute("role", "region");
      caja.setAttribute("aria-label", etiquetaTablaScroll());
      caja.setAttribute("tabindex", "0");
      caja.setAttribute("data-a11y-label", "1");
      padre.insertBefore(caja, tabla);
      caja.appendChild(tabla);
    }
    // cualquier contenedor que desplace en horizontal debe poder recibir foco
    var todos = document.querySelectorAll("main div, main section, main pre");
    for (var j = 0; j < todos.length; j++) {
      var el = todos[j];
      var estilo = getComputedStyle(el);
      var desplaza = ["auto", "scroll"];
      if (desplaza.indexOf(estilo.overflowX) >= 0 || desplaza.indexOf(estilo.overflowY) >= 0) {
        if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
        if (!el.getAttribute("role")) el.setAttribute("role", "region");
        if (!el.getAttribute("aria-label")) {
          el.setAttribute("aria-label", etiquetaContenidoDesplazable());
          el.setAttribute("data-a11y-label", "1");
        } else if (el.getAttribute("data-a11y-label") === "1") {
          el.setAttribute("aria-label", etiquetaContenidoDesplazable());
        }
      }
    }
  }

  /* --------------------------------------------------------- 6. contraste real */
  /* RQ-123 · 1.4.3: el ajuste automático de color deja una marca en el elemento
     para poder retirarlo al cambiar de tema. Sin esto, un ajuste calculado
     durante la transición claro→oscuro (fondo intermedio) quedaba pegado y
     oscurecía el texto sobre la superficie oscura ya estable (O-05). */
  var MARCA_CONTRASTE = "data-a11y-color-auto";
  var MARCA_COMPONENTE = "data-a11y-color-fijo";

  function limpiarAjustesContraste() {
    try {
      var marcados = document.querySelectorAll("[" + MARCA_CONTRASTE + "],[" + MARCA_COMPONENTE + "]");
      for (var i = 0; i < marcados.length; i++) {
        var el = marcados[i];
        el.style.removeProperty("color");
        el.removeAttribute(MARCA_CONTRASTE);
        el.removeAttribute(MARCA_COMPONENTE);
        /* Un color en línea vacío ("") no debe quedar en el atributo style. */
        if (el.getAttribute("style") === "") el.removeAttribute("style");
      }
    } catch (e) {}
  }

  function ajustarContraste() {
    var candidatos = document.querySelectorAll(
      "p, span, a, li, td, th, label, small, h1, h2, h3, h4, button, div");
    for (var i = 0; i < candidatos.length; i++) {
      var el = candidatos[i];
      if (!textoPropio(el)) continue;
      if (el.isConnected === false) continue; /* nodo en re-render: no medir */
      var estilo = getComputedStyle(el);
      if (estilo.visibility === "hidden" || estilo.display === "none") continue;
      var frente = colorDe(estilo.color);
      if (!frente) continue;
      var fondo = fondoReal(el);
      if (!fondo) continue;
      var tamano = parseFloat(estilo.fontSize) || 16;
      var negrita = (parseInt(estilo.fontWeight, 10) || 400) >= 700;
      var grande = tamano >= 24 || (tamano >= 18.66 && negrita);
      var minimo = grande ? MINIMO_GRANDE : MINIMO_NORMAL;
      if (razon(frente, fondo) >= minimo) continue;

      // se prueba con el tono más oscuro o el más claro, según el fondo
      var oscuro = [15, 23, 42];      // #0f172a
      var claro = [255, 255, 255];
      var elegido = luminancia(fondo) > 0.45 ? oscuro : claro;
      if (razon(elegido, fondo) >= minimo) {
        el.style.setProperty("color", "rgb(" + elegido.join(",") + ")", "important");
        el.setAttribute(MARCA_CONTRASTE, "1");
      }
    }
  }

  /* --------------------------------------------------------------- 7. ARIA mínimo */
  function ajustarAria() {
    // barras de progreso sin valor declarado
    var barras = document.querySelectorAll("[role='progressbar'], progress");
    for (var i = 0; i < barras.length; i++) {
      var barra = barras[i];
      if (barra.tagName === "PROGRESS") continue;
      if (barra.hasAttribute("aria-valuenow")) continue;
      var valor = barra.getAttribute("data-valor") || barra.getAttribute("data-value");
      if (!valor) {
        var relleno = barra.querySelector("[style*='width']");
        var ancho = relleno ? (relleno.style.width || "").replace("%", "") : "";
        valor = parseFloat(ancho);
      }
      if (!isNaN(valor)) {
        barra.setAttribute("aria-valuenow", String(Math.round(valor)));
        barra.setAttribute("aria-valuemin", barra.getAttribute("aria-valuemin") || "0");
        barra.setAttribute("aria-valuemax", barra.getAttribute("aria-valuemax") || "100");
      } else {
        // sin dato fiable: se quita el rol para no mentir a lectores de pantalla
        barra.removeAttribute("role");
      }
    }
    // separadores visuales con rol de widget: no son controles, no deben tener
    // aria-valuenow; se quita el rol para no declarar un widget inexistente
    var separadores = document.querySelectorAll("[role='separator']");
    for (var k = 0; k < separadores.length; k++) {
      var separador = separadores[k];
      // es una línea divisoria, no un control: no debe declarar valores ARIA
      var attrs = Array.prototype.slice.call(separador.attributes);
      for (var a = 0; a < attrs.length; a++) {
        if (attrs[a].name.indexOf("aria-") === 0) separador.removeAttribute(attrs[a].name);
      }
      separador.removeAttribute("role");
      separador.setAttribute("role", "presentation");
    }
    // elementos ocultos que contienen algo enfocable
    var ocultos = document.querySelectorAll("[aria-hidden='true']");
    for (var j = 0; j < ocultos.length; j++) {
      var oculto = ocultos[j];
      var enfocable = oculto.matches("a[href], button, input, select, textarea, [tabindex]")
        || oculto.querySelector("a[href], button, input, select, textarea, [tabindex]");
      if (enfocable) {
        oculto.removeAttribute("aria-hidden");
      } else if (oculto.tagName.toLowerCase() === "svg") {
        // un gráfico decorativo se oculta de verdad: no debe ser enfocable
        oculto.setAttribute("focusable", "false");
      }
    }
  }


  /* ------------------------------------------- 6b. componentes con color fijo
   * Estos elementos tienen fondo propio (cabeceras azules, distintivos de
   * estado, celdas pastel). Su color se fija al valor que cumple AA sobre ese
   * fondo; así el resultado no depende de cómo se resuelva el degradado. */
  /* ------------------------------------------- 6b. componentes con estado
   * Cada uno puede estar activo o inactivo, con fondos distintos. Se mide el
   * fondo real de ESA instancia y se elige el texto que cumpla: blanco sobre
   * fondo oscuro, casi negro sobre fondo claro. */
  var COMPONENTES = [
    "button[data-p] .n", "button[data-f] .n",
    ".colhead .cc", ".colhead span", ".colhead .ct", "a[data-kpi] .buena", "a[data-kpi] .trend",
    "a[data-kpi] .trend .vs", "a[data-kpi] .trend .vs *",
    "a[data-kpi] .ciclos b", "a[data-kpi] .ciclos span",
    ".gates a .gc", ".gates a .gl",
    "td .cal-dcab .cal-dnum", ".cal-dnum", ".lv-critico", ".lv-critico .min",
    ".nv-verde .min", ".nv-amarillo .min", ".nv-rojo .min",
    ".completada.gate .cod", ".min"
  ];

  function fondoDeElemento(el) {
    var nodo = el;
    while (nodo && nodo !== document.documentElement) {
      var estilo = getComputedStyle(nodo);
      var c = colorDe(estilo.backgroundColor) || colorDeGradiente(estilo.backgroundImage);
      if (c) return c;
      nodo = nodo.parentElement;
    }
    return [255, 255, 255];
  }

  function fijarComponentes() {
    var claro = [255, 255, 255];
    /* Negro puro: en fondos de color medio (verde/ámbar institucional) el
       casi-negro se quedaba en 4,2–4,4:1. El negro cumple AA. */
    var oscuro = [0, 0, 0];
    for (var i = 0; i < COMPONENTES.length; i++) {
      var nodos = document.querySelectorAll(COMPONENTES[i]);
      for (var j = 0; j < nodos.length; j++) {
        var el = nodos[j];
        var fondo = fondoDeElemento(el);
        if (!fondo) continue;
        var conClaro = razon(claro, fondo);
        var conOscuro = razon(oscuro, fondo);
        var elegido = conClaro >= conOscuro ? claro : oscuro;
        el.style.setProperty("color", "rgb(" + elegido.join(",") + ")", "important");
        el.setAttribute(MARCA_COMPONENTE, "1");
      }
    }
  }

  /* ===========================================================================
     8. B8 · TECLADO, FOCO VISIBLE Y DIÁLOGOS
     Capa aditiva: no cambia las correcciones 1-7, solo añade lo que exige la
     operación solo con teclado (2.1.1), el foco visible (2.4.7), el foco que
     mueve el enlace de salto (2.4.1), el foco no atrapado/oculto (2.4.11) y la
     activación con Enter/Espacio de lo que solo responde al clic.
     Todo va envuelto en try/catch: una vista inesperada nunca debe romperse.
     =========================================================================== */
  var SELECTOR_INTERACTIVO = "a[href],button,input,select,textarea,summary,label," +
    "[tabindex],[role='button'],[role='link'],[role='tab'],[role='checkbox']," +
    "[role='switch'],[role='menuitem'],[role='option']";
  var ID_ESTILO_B8 = "gestion-a11y-b8";

  function b8InyectarEstilo() {
    if (document.getElementById(ID_ESTILO_B8)) return;
    var estilo = document.createElement("style");
    estilo.id = ID_ESTILO_B8;
    estilo.textContent = [
      /* foco visible en cualquier control, con halo claro para fondos oscuros */
      "html a:focus-visible,html button:focus-visible,html input:focus-visible," +
        "html select:focus-visible,html textarea:focus-visible,html summary:focus-visible," +
        "html [tabindex]:focus-visible,html [role='button']:focus-visible," +
        "html [role='tab']:focus-visible,html [role='link']:focus-visible{" +
        "outline:3px solid #1d4ed8 !important;outline-offset:2px !important;" +
        "box-shadow:0 0 0 2px #ffffff !important}",
      /* la cabecera fija no debe tapar el elemento que recibe el foco */
      "html [id]:target,html [id]:focus{scroll-margin-top:96px}",
      /* enlace de salto operativo aunque una vista no cargue la hoja completa */
      "a.skip-link{position:fixed;left:8px;top:-64px;z-index:100000;" +
        "background:#0f172a;color:#ffffff;padding:10px 16px;border-radius:6px;" +
        "text-decoration:none;font-weight:700}",
      "a.skip-link:focus{top:8px}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(estilo);
  }

  /* Elementos que solo responden al ratón (cursor: pointer sin semántica):
     se vuelven enfocables y se activan con Enter/Espacio. Se omite lo que ya
     es un control, lo decorativo y lo que tiene un control dentro. */
  function b8TecladoClicables() {
    var candidatos = document.querySelectorAll("main div, main span, main li, main tr, main td, main section, main article, main strong, .kpi, .card, .tarjeta, .fila");
    for (var i = 0; i < candidatos.length; i++) {
      var el = candidatos[i];
      if (el.getAttribute("data-a11y-teclado") === "1") continue;
      if (el.matches(SELECTOR_INTERACTIVO)) continue;
      if (el.getAttribute("role")) continue;
      if (el.getAttribute("aria-hidden") === "true") continue;
      if (el.closest("[aria-hidden='true']")) continue;
      if (el.querySelector(SELECTOR_INTERACTIVO)) continue;
      var padre = el.parentElement;
      if (padre && padre.closest(SELECTOR_INTERACTIVO)) continue;
      var estilo;
      try { estilo = getComputedStyle(el); } catch (e) { continue; }
      if (estilo.display === "none" || estilo.visibility === "hidden") continue;
      if (estilo.cursor !== "pointer") continue;
      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      el.setAttribute("data-a11y-teclado", "1");
      if (!el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby")) {
        var texto = (el.textContent || "").replace(/\s+/g, " ").trim();
        if (texto) el.setAttribute("aria-label", texto.slice(0, 140));
      }
      /* OJO: listener dentro de un bucle con var; se fija el elemento en una
         función para que Enter active ESE elemento y no el último del bucle. */
      (function (nodo) {
        nodo.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") {
            ev.preventDefault();
            ev.stopPropagation();
            try { nodo.click(); } catch (e) {}
          }
        });
      })(el);
    }
  }

  /* 2.4.8: la navegación debe indicar la página actual sin depender del color. */
  function b8AriaActual() {
    var ruta = (location.pathname || "").split("/").filter(Boolean);
    var archivo = (ruta[ruta.length - 1] || "inicio.html").toLowerCase().replace(/\.html$/, "");
    var enlaces = document.querySelectorAll(
      ".rail a[href], .nav a[href], nav a[href], header a[href], .gestion-top a[href], .topnav a[href]");
    for (var i = 0; i < enlaces.length; i++) {
      if (enlaces[i].getAttribute("aria-current")) continue;
      var href = (enlaces[i].getAttribute("href") || "").split("#")[0].split("?")[0];
      if (!href || href.charAt(0) === "#" || /^[a-z]+:/i.test(href)) continue;
      var destino = href.split("/").filter(Boolean).pop() || "";
      destino = destino.toLowerCase().replace(/\.html$/, "");
      if (destino === archivo) enlaces[i].setAttribute("aria-current", "page");
    }
  }

  /* Diálogos: foco inicial, foco atrapado con Tab y cierre con Escape.
     Si la vista ya cerró el diálogo con Escape, su evento llega con
     defaultPrevented y no se toca. */
  function b8DialogoVisible() {
    var dialogos = document.querySelectorAll("[role='dialog'], [aria-modal='true'], .ov.show, .modal.show");
    for (var i = 0; i < dialogos.length; i++) {
      var d = dialogos[i];
      var st;
      try { st = getComputedStyle(d); } catch (e) { continue; }
      if (st.display === "none" || st.visibility === "hidden") continue;
      if (d.getAttribute("aria-hidden") === "true") continue;
      if (!d.offsetParent && st.position !== "fixed") continue;
      return d;
    }
    return null;
  }

  function b8Enfocables(contenedor) {
    var lista = contenedor.querySelectorAll(
      "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled])," +
      "textarea:not([disabled]),[tabindex]:not([tabindex='-1'])");
    var salida = [];
    for (var i = 0; i < lista.length; i++) {
      var st;
      try { st = getComputedStyle(lista[i]); } catch (e) { continue; }
      if (st.display === "none" || st.visibility === "hidden") continue;
      salida.push(lista[i]);
    }
    return salida;
  }

  var b8DialogoActivo = null;
  var b8FocoPrevio = null;

  function b8EnfocarDialogo(dialogo) {
    if (!dialogo) return;
    if (dialogo.contains(document.activeElement)) return;
    var focos = b8Enfocables(dialogo);
    if (focos.length) {
      try { focos[0].focus({ preventScroll: true }); } catch (e) { try { focos[0].focus(); } catch (e2) {} }
    } else {
      if (!dialogo.hasAttribute("tabindex")) dialogo.setAttribute("tabindex", "-1");
      try { dialogo.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function b8VigilarDialogos() {
    var pendiente = null;
    var observador = new MutationObserver(function () {
      if (pendiente) return;
      pendiente = window.setTimeout(function () {
        pendiente = null;
        var dialogo = b8DialogoVisible();
        if (dialogo) {
          if (dialogo !== b8DialogoActivo) {
            var activo = document.activeElement;
            if (activo && activo !== document.body && !dialogo.contains(activo)) {
              b8FocoPrevio = activo;
            }
            b8DialogoActivo = dialogo;
            b8EnfocarDialogo(dialogo);
          }
        } else {
          if (b8DialogoActivo && b8FocoPrevio && b8FocoPrevio.isConnected &&
              typeof b8FocoPrevio.focus === "function") {
            /* 2.4.3: al cerrar, el foco vuelve a quien abrió el diálogo */
            try { b8FocoPrevio.focus({ preventScroll: true }); } catch (e) {}
          }
          b8DialogoActivo = null;
          b8FocoPrevio = null;
        }
      }, 80);
    });
    observador.observe(document.body, {
      childList: true, subtree: true,
      attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden"]
    });
  }

  /* Enlace de salto: mueve el foco al destino real (2.4.1). */
  function b8SaltoConFoco() {
    var enlace = document.querySelector("a.skip-link");
    if (!enlace || enlace.getAttribute("data-a11y-salto") === "1") return;
    enlace.setAttribute("data-a11y-salto", "1");
    enlace.addEventListener("click", function (ev) {
      var destino = null;
      try { destino = document.querySelector(enlace.getAttribute("href")); } catch (e) {}
      if (!destino) return;
      /* el foco lo mueve la capa de salto; se evita el salto brusco doble */
      if (!destino.hasAttribute("tabindex")) destino.setAttribute("tabindex", "-1");
      window.setTimeout(function () {
        try { destino.focus({ preventScroll: false }); } catch (e) {}
      }, 0);
    });
  }

  /* Teclado global: Trampa de Tab y cierre con Escape en diálogos. */
  function b8TecladoGlobal() {
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !ev.defaultPrevented) {
        var dialogo = b8DialogoVisible();
        if (!dialogo) return;
        var cerrar = dialogo.querySelector(
          "[data-close],.cerrar,[aria-label*='Cerrar'],[aria-label*='Close']," +
          ".modal-h button,.modal-f button,button[data-cerrar]");
        if (cerrar) {
          ev.preventDefault();
          try { cerrar.click(); } catch (e) {}
        }
        return;
      }
      if (ev.key !== "Tab") return;
      var d = b8DialogoVisible();
      if (!d) return;
      var focos = b8Enfocables(d);
      if (!focos.length) return;
      var primero = focos[0];
      var ultimo = focos[focos.length - 1];
      var activo = document.activeElement;
      if (!d.contains(activo)) {
        ev.preventDefault();
        b8EnfocarDialogo(d);
        return;
      }
      if (ev.shiftKey && activo === primero) {
        ev.preventDefault();
        try { ultimo.focus(); } catch (e) {}
      } else if (!ev.shiftKey && activo === ultimo) {
        ev.preventDefault();
        try { primero.focus(); } catch (e) {}
      }
    }, false);
  }

  /* Los textos que genera esta capa se reemiten en el idioma activo. */
  function b8ActualizarIdioma() {
    asegurarSalto();
    etiquetarControles();
    prepararDesplazables();
    try { document.documentElement.setAttribute("data-a11y-idioma", idiomaA11y()); } catch (e) {}
  }

  function b8Aplicar() {
    try { b8InyectarEstilo(); } catch (e) {}
    try { b8TecladoClicables(); } catch (e) {}
    try { b8AriaActual(); } catch (e) {}
    try { b8ActualizarIdioma(); } catch (e) {}
    try { b8SaltoConFoco(); } catch (e) {}
  }

  function b8Iniciar() {
    b8Aplicar();
    b8TecladoGlobal();
    try { b8VigilarDialogos(); } catch (e) {}
    document.addEventListener("gestion:config", function () {
      try { b8Aplicar(); } catch (e) {}
    });
    document.addEventListener("gestion:idioma", function () {
      try { b8Aplicar(); } catch (e) {}
    });
    try {
      var obsIdioma = new MutationObserver(function () {
        try { b8ActualizarIdioma(); } catch (e) {}
      });
      obsIdioma.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    } catch (e) {}
  }

  function aplicar() {
    try {
      asegurarRegion();
      asegurarSalto();
      ordenarEncabezados();
      etiquetarControles();
      prepararDesplazables();
      ajustarAria();
      limpiarAjustesContraste();
      ajustarContraste();
      fijarComponentes();
      b8Aplicar(); /* B8 */
    } catch (e) {
      /* una vista con estructura inesperada no debe romperse por accesibilidad */
    }
  }

  function observar() {
    // los controles pueden crearse después de cargar (filtros, tablas)
    var observador = new MutationObserver(function () {
      limpiarAjustesContraste();
      etiquetarControles();
      ajustarContraste();
      fijarComponentes();
    });
    observador.observe(document.body, { childList: true, subtree: true });
  }

  /* RQ-123 · 1.4.3: al cambiar de tema, el ajuste automático de contraste puede
     haber medido un fondo intermedio (transición de color) y dejar un color en
     línea que ya no corresponde. Se recalcula cuando el tema se estabiliza. */
  function vigilarTema() {
    try {
      var oscuro = document.body.classList.contains("dark");
      var obs = new MutationObserver(function () {
        var ahora = document.body.classList.contains("dark");
        if (ahora === oscuro) return;
        oscuro = ahora;
        setTimeout(function () {
          limpiarAjustesContraste();
          ajustarContraste();
          fijarComponentes();
        }, 450);
      });
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    } catch (e) {}
  }

  /* ===========================================================================
     10. B4 · RQ-123 · 2.1.4 · atajos de un solo carácter.
     El cronograma publica window.APP_CG_ATAJOS con una política configurable
     (solo dentro del componente / en toda la página / desactivados y remapeo).
     Esta capa corre en captura de window —antes que los manejadores de
     document, incluida la capa global de assets/atajos.js— y neutraliza las
     teclas de un carácter que la vista declara no permitidas para el contexto
     actual: fuera del componente, con los atajos desactivados o con un diálogo
     abierto. No toca el resto de teclas ni la escritura en campos.
     =========================================================================== */
  function b4AtajosUnaTecla(ev) {
    try {
      var api = window.APP_CG_ATAJOS;
      if (!api || typeof api.permiteEvento !== "function") return;
      if (!ev || ev.defaultPrevented) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var t = ev.target || {};
      if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "")) return;
      if (api.permiteEvento(ev) === false) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
      }
    } catch (e) {}
  }
  function b4InstalarAtajos() {
    try {
      if (window.__gestionCgAtajosGate) return;
      window.__gestionCgAtajosGate = true;
      window.addEventListener("keydown", b4AtajosUnaTecla, true);
    } catch (e) {}
  }

  function iniciar() {
    aplicar();
    /* segunda pasada cuando terminen las animaciones y las fuentes */
    setTimeout(aplicar, 400);
    setTimeout(aplicar, 1200);
    setTimeout(aplicar, 2400);
    observar();
    vigilarTema(); /* RQ-123 · 1.4.3 */
    b8Iniciar(); /* B8 */
    b4InstalarAtajos(); /* B4 · 2.1.4 */
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
