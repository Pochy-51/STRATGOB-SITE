/* V6.1 · O-4: núcleo de arranque en un solo archivo.
   Agrupa seguridad_dom, csrf, config, i18n y los ayudantes de interfaz en
   el orden de dependencias: el saneador primero (parchea innerHTML antes
   de que cualquier página lo use), después CSRF (parchea fetch), config,
   i18n y los auxiliares. Cada módulo conserva su guarda de idempotencia. */
/* ==== seguridad_dom.js ==== */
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

/* ==== csrf.js ==== */
/* V6.1 · SEG-12: interceptor CSRF (doble envío cookie + encabezado/campo).
   Se carga en todas las páginas del producto. No altera la lógica de negocio. */
(function () {
  "use strict";
  function token() {
    var m = document.cookie.match(/(?:^|;\s*)gestion_csrf=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function mismoOrigen(url) {
    try {
      var u = new URL(url, window.location.href);
      return u.origin === window.location.origin;
    } catch (e) { return true; }
  }
  var METODOS = { POST: 1, PUT: 1, PATCH: 1, DELETE: 1 };

  function organizacionConsulta() {
    try {
      return (window.localStorage.getItem("gestion.organizacion.consulta") || "").trim().toUpperCase();
    } catch (e) { return ""; }
  }

  if (window.fetch) {
    var fetchOriginal = window.fetch;
    window.fetch = function (entrada, opciones) {
      var url = (typeof entrada === "string") ? entrada : (entrada && entrada.url) || "";
      var metodo = ((opciones && opciones.method) || (entrada && entrada.method) || "GET").toUpperCase();
      var cambiar = false;
      var cabeceras = new Headers((opciones && opciones.headers) || (entrada && entrada.headers) || {});
      if (METODOS[metodo] && mismoOrigen(url)) {
        cabeceras.set("X-CSRF-Token", token());
        cambiar = true;
      }
      var org = organizacionConsulta();
      if (org && mismoOrigen(url)) {
        cabeceras.set("X-PLATAFORMA-Organizacion", org);
        cambiar = true;
      }
      if (cambiar) {
        opciones = opciones || {};
        opciones.headers = cabeceras;
      }
      return fetchOriginal.call(this, entrada, opciones);
    };
  }

  var abrirOriginal = XMLHttpRequest.prototype.open;
  var enviarOriginal = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (metodo, url) {
    this._gestionMetodo = String(metodo || "GET").toUpperCase();
    this._gestionUrl = url;
    return abrirOriginal.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    if (METODOS[this._gestionMetodo] && mismoOrigen(this._gestionUrl)) {
      try { this.setRequestHeader("X-CSRF-Token", token()); } catch (e) {}
    }
    var org = organizacionConsulta();
    if (org && mismoOrigen(this._gestionUrl)) {
      try { this.setRequestHeader("X-PLATAFORMA-Organizacion", org); } catch (e) {}
    }
    return enviarOriginal.apply(this, arguments);
  };

  document.addEventListener("submit", function (evento) {
    var formulario = evento.target;
    if (!formulario || formulario.method.toUpperCase() === "GET") { return; }
    if (formulario.querySelector('input[name="csrf_token"]')) { return; }
    var campo = document.createElement("input");
    campo.type = "hidden";
    campo.name = "csrf_token";
    campo.value = token();
    formulario.appendChild(campo);
  }, true);
})();

/* ==== config.js ==== */
/* ============================================================================
   Preferencias del producto — Plataforma PGE v6.1
   Módulo compartido: idioma, formatos de fecha y número, tema y demás
   opciones. Se carga ANTES de shell.js en todas las vistas.

   Principio rector: EL COMPORTAMIENTO ACTUAL ES EL VALOR POR DEFECTO.
   Sin configuración guardada, todo se ve y se comporta exactamente como
   antes (español, dd/mm/aaaa, 1.234,56, tema claro).

   Uso desde cualquier interfaz:
     APP_CFG.fecha('2026-11-04')        -> según el formato elegido
     APP_CFG.numero(1234.5, 1)          -> según el formato elegido
     APP_CFG.moneda(3272200000)         -> RD$ 3.272,2 MM
     APP_CFG.t('nav.inicio')            -> etiqueta traducida
     APP_CFG.aplicar()                  -> aplica idioma y tema al documento
   ============================================================================ */
(function (window, document) {
  'use strict';
  if (window.APP_CFG) return;

  var CLAVE = 'gestion_config';

  /* ------------------------------------------------------------------
     VALORES POR DEFECTO = comportamiento actual del aplicativo
     ------------------------------------------------------------------ */
  var DEFECTOS = {
    idioma: 'es',              /* es | en | fr | pt */
    formatoFecha: 'dd/mm/aaaa',/* dd/mm/aaaa | aaaa-mm-dd | mm/dd/aaaa | dd-mmm-aaaa */
    formatoNumero: '1.234,56', /* 1.234,56 | 1,234.56 | 1 234,56 */
    moneda: 'RD$',             /* RD$ | USD | EUR */
    zonaHoraria: 'America/Santo_Domingo',
    tema: 'claro',             /* claro | oscuro */
    densidad: 'comoda',        /* comoda | compacta */
    rail: 'expandido',         /* expandido | colapsado */
    toasts: true,              /* mostrar avisos flotantes */
    decimales: 2
  };

  /* ------------------------------------------------------------------
     DICCIONARIO DE TRADUCCIONES
     Cubre el shell (grupos y vistas), la barra superior, el menú de
     usuario y las acciones más frecuentes. Lo que no esté traducido
     cae al español, que es el idioma del producto.
     ------------------------------------------------------------------ */
  var TEXTOS = {
    es: {
      'app.nombre': 'STRATGOB',
      'app.oficina': 'Centro Control Estrategia y Proyectos',
      'nav.principal': 'Principal', 'nav.portafolio': 'Portafolio',
      'nav.gobierno': 'Gobierno', 'nav.riesgo': 'Riesgo y cambio',
      'nav.control': 'Control', 'nav.sistema': 'Sistema',
      'nav.inicio': 'Inicio', 'nav.miTrabajo': 'Mi trabajo',
      'nav.asistente': 'Asistente (B5)',
      /* V6.1 (comunicaciones): etiqueta de la pantalla nueva del riel. */
      'nav.comunicaciones': 'Conversaciones: correo, Teams y calendario',
      'nav.catalogo': 'Catálogo', 'nav.priorizacion': 'Priorización',
      'nav.beneficios': 'Beneficios', 'nav.dependencias': 'Dependencias',
      /* A11 integración: enlaces del riel a las pestañas del bloque A11. */
      'nav.beneficiosMedicion': 'Medición A11',
      'nav.beneficiosNoVerificado': 'Beneficios no verificados',
      'nav.beneficiosRecuperacion': 'Recuperación de beneficios',
      'nav.compuertas': 'Compuertas', 'nav.matriz': 'Matriz de gobierno',
      'nav.reportes': 'Reportes', 'nav.paquetes': 'Paquetes ejecutivos', 'nav.lecciones': 'Actas y lecciones',
      'nav.cierreB2': 'Trazabilidad del plan',
      'nav.agileB7': 'Métricas ágiles (B7)',
      'nav.analitica': 'Analítica predictiva',
    'nav.cumplimiento': 'Cumplimiento regulatorio',
      'nav.optimizadorA1': 'Optimizador de portafolio (A1)',
      'nav.riesgoCuantitativo': 'Riesgo cuantitativo (A2)',
      /* V6.1 (task-68): claves de las interfaces de proceso que el riel de
         Gestión declara (A9, A10 y A3) y que antes caían al español. */
      'nav.colaboracion': 'Colaboración (A9)',
      'nav.timesheets': 'Timesheets y horas (A10)',
      'nav.capacidad': 'Capacidad y habilidades (A10)',
      'nav.rentabilidad': 'Rentabilidad (A3)',
      'nav.riesgos': 'Riesgos', 'nav.issues': 'Issues', 'nav.cambios': 'Cambios (RFC)',
      'nav.evm': 'EVM', 'nav.monitoreo': 'Monitoreo',
      'nav.stakeholders': 'Stakeholders', 'nav.demanda': 'Demanda (F01)', 'nav.formatos': 'Formatos (F02–F20)',
      'nav.demandaGrupo': 'Demanda e intake',
      'nav.demandaF01': 'Ingreso de solicitudes (F01)',
      'nav.demandaAgente': 'Panel del agente AG-02',
      'nav.demandaBandeja': 'Bandeja de triaje',
      'nav.trazabilidad': 'Trazabilidad', 'nav.usuarios': 'Usuarios',
      'nav.perfiles': 'Perfiles', 'nav.configuracion': 'Configuración',
      'nav.firmaWorm': 'Firma y WORM',
      'nav.integraciones': 'Integraciones',
      'nav.torreIA': 'Torre de control IA',
      'nav.admin': 'Administración',
      'top.buscar': 'Buscar…', 'top.ayuda': 'Ayuda', 'top.guardarVista': 'Guardar vista',
      'top.tema': 'Cambiar tema', 'top.salir': 'Cerrar sesión',
      'top.reiniciar': 'Reiniciar aplicativo', 'top.vistas': 'Vistas guardadas',
      'top.miTrabajo': 'Mi trabajo', 'top.permisos': 'Permisos',
      'top.usuarios': 'Usuarios', 'top.perfil': 'Mi perfil',
      'acc.guardar': 'Guardar', 'acc.enviar': 'Enviar', 'acc.cancelar': 'Cancelar',
      'acc.editar': 'Editar', 'acc.detalle': 'Detalle', 'acc.cerrar': 'Cerrar',
      'acc.exportar': 'Exportar', 'acc.limpiar': 'Limpiar', 'acc.aplicar': 'Aplicar',
      'acc.restablecer': 'Restablecer', 'acc.registrar': 'Registrar',
      'nav.proyectos': 'Proyectos',
      'nav.plantillas': 'Plantillas de cronograma',
      'nav.progreso': 'Seguimiento y avance',
      'nav.configCronograma': 'Configuración del cronograma',
      'nav.simulacion': 'Simulación e intercambio',
      'nav.calendario': 'Calendario del cronograma',
      'nav.uso': 'Uso de tareas y recursos',
      'nav.informes': 'Informes del cronograma',
      'nav.lineal': 'Cronograma lineal',
      'nav.edt': 'EDT gráfica',
      'nav.productividad': 'Productividad y metrajes',
      'nav.administracion': 'Administración del cronograma',
      'gestion.tabOficina': 'Gobierno Oficina',
      'gestion.tabGestion': 'Gestión Proyectos',
      'gestion.tabEstrategia': 'Planificación Estratégica',
      'gestion.tabOficinaCorta': 'Oficina',
      'gestion.tabGestionCorta': 'Gestión',
      'gestion.tabEstrategiaCorta': 'Estrategia',
      'gestion.area': 'Gestión Proyectos',
      'estrategia.area': 'Planificación Estratégica',
      'estrategia.grupoPlan': 'Plan estratégico',
      'estrategia.grupoIntegracion': 'Integración',
      'estrategia.mapa': 'Mapa estratégico',
      'estrategia.objetivos': 'Objetivos y OKR',
      'estrategia.iniciativas': 'Iniciativas',
      'estrategia.programas': 'Programas',
      'estrategia.conciliacion': 'Conciliación',
      'estrategia.alertas': 'Alertas',
      'estrategia.escenarios': 'Escenarios',
      'estrategia.seguimiento': 'Seguimiento',
      'estrategia.versiones': 'Versiones',
      'estrategia.decisiones': 'Decisiones',
      'estrategia.importar': 'Importar plan',
      'estrategia.gobernanza': 'Gobernanza'
    },
    en: {
      'app.nombre': 'STRATGOB',
      'app.oficina': 'Project Management Office',
      'nav.principal': 'Main', 'nav.portafolio': 'Portfolio',
      'nav.gobierno': 'Governance', 'nav.riesgo': 'Risk and change',
      'nav.control': 'Control', 'nav.sistema': 'System',
      'nav.inicio': 'Home', 'nav.miTrabajo': 'My work',
      'nav.asistente': 'PLATAFORMA Assistant (B5)',
      'nav.comunicaciones': 'Conversations: email, Teams and calendar',
      'nav.catalogo': 'Catalog', 'nav.priorizacion': 'Prioritization',
      'nav.beneficios': 'Benefits', 'nav.dependencias': 'Dependencies',
      /* A11 integración: enlaces del riel a las pestañas del bloque A11. */
      'nav.beneficiosMedicion': 'A11 measurement',
      'nav.beneficiosNoVerificado': 'Unverified benefits',
      'nav.beneficiosRecuperacion': 'Benefit recovery',
      'nav.compuertas': 'Stage gates', 'nav.matriz': 'Governance matrix',
      'nav.reportes': 'Reports', 'nav.paquetes': 'Executive packs', 'nav.lecciones': 'Minutes and lessons',
      'nav.cierreB2': 'Plan traceability',
      'nav.agileB7': 'Agile metrics (B7)',
      'nav.analitica': 'Predictive analytics',
    'nav.cumplimiento': 'Regulatory compliance',
      'nav.optimizadorA1': 'Portfolio optimizer (A1)',
      'nav.riesgoCuantitativo': 'Quantitative risk (A2)',
      'nav.colaboracion': 'Collaboration (A9)',
      'nav.timesheets': 'Timesheets and hours (A10)',
      'nav.capacidad': 'Capacity and skills (A10)',
      'nav.rentabilidad': 'Profitability (A3)',
      'nav.riesgos': 'Risks', 'nav.issues': 'Issues', 'nav.cambios': 'Changes (RFC)',
      'nav.evm': 'EVM', 'nav.monitoreo': 'Monitoring',
      'nav.stakeholders': 'Stakeholders', 'nav.demanda': 'Demand (F01)',
      'nav.demandaGrupo': 'Demand and intake',
      'nav.demandaF01': 'Request intake (F01)',
      'nav.demandaAgente': 'AG-02 agent panel',
      'nav.demandaBandeja': 'Triage inbox',
      'nav.trazabilidad': 'Traceability', 'nav.usuarios': 'Users',
      'nav.perfiles': 'Profiles', 'nav.configuracion': 'Settings',
      'nav.firmaWorm': 'Signature and WORM',
      'nav.integraciones': 'Integrations',
      'nav.torreIA': 'AI control tower',
      'nav.admin': 'Administration',
      'top.buscar': 'Search…', 'top.ayuda': 'Help', 'top.guardarVista': 'Save view',
      'top.tema': 'Toggle theme', 'top.salir': 'Sign out',
      'top.reiniciar': 'Restart demo', 'top.vistas': 'Saved views',
      'top.miTrabajo': 'My work', 'top.permisos': 'Permissions',
      'top.usuarios': 'Users', 'top.perfil': 'My profile',
      'acc.guardar': 'Save', 'acc.enviar': 'Submit', 'acc.cancelar': 'Cancel',
      'acc.editar': 'Edit', 'acc.detalle': 'Details', 'acc.cerrar': 'Close',
      'acc.exportar': 'Export', 'acc.limpiar': 'Clear', 'acc.aplicar': 'Apply',
      'acc.restablecer': 'Reset', 'acc.registrar': 'Register',
      'nav.proyectos': 'Projects',
      'nav.plantillas': 'Schedule templates',
      'nav.progreso': 'Tracking and progress',
      'nav.configCronograma': 'Schedule settings',
      'nav.simulacion': 'Simulation and exchange',
      'nav.calendario': 'Schedule calendar',
      'nav.uso': 'Task and resource usage',
      'nav.informes': 'Schedule reports',
      'nav.lineal': 'Linear schedule',
      'nav.edt': 'Graphical WBS',
      'nav.productividad': 'Productivity and quantities',
      'nav.administracion': 'Schedule administration',
      'gestion.tabOficina': 'Project Management Office',
      'gestion.tabGestion': 'Project Management',
      'gestion.tabEstrategia': 'Strategic Planning',
      'gestion.tabOficinaCorta': 'Office',
      'gestion.tabGestionCorta': 'Management',
      'gestion.tabEstrategiaCorta': 'Strategy',
      'gestion.area': 'Project Management',
      'estrategia.area': 'Strategic Planning',
      'estrategia.grupoPlan': 'Strategic plan',
      'estrategia.grupoIntegracion': 'Integration',
      'estrategia.mapa': 'Strategy map',
      'estrategia.objetivos': 'Objectives and OKRs',
      'estrategia.iniciativas': 'Initiatives',
      'estrategia.programas': 'Programs',
      'estrategia.conciliacion': 'Reconciliation',
      'estrategia.alertas': 'Alerts',
      'estrategia.escenarios': 'Scenarios',
      'estrategia.seguimiento': 'Tracking',
      'estrategia.versiones': 'Versions',
      'estrategia.decisiones': 'Decisions',
      'estrategia.importar': 'Import plan',
      'estrategia.gobernanza': 'Governance'
    },
    fr: {
      'app.nombre': 'STRATGOB',
      'app.oficina': 'Bureau de projets',
      'nav.principal': 'Principal', 'nav.portafolio': 'Portefeuille',
      'nav.gobierno': 'Gouvernance', 'nav.riesgo': 'Risque et changement',
      'nav.control': 'Contrôle', 'nav.sistema': 'Système',
      'nav.inicio': 'Accueil', 'nav.miTrabajo': 'Mon travail',
      'nav.asistente': 'Assistant PLATAFORMA (B5)',
      'nav.comunicaciones': 'Conversations : e-mail, Teams et calendrier',
      'nav.catalogo': 'Catalogue', 'nav.priorizacion': 'Priorisation',
      'nav.beneficios': 'Bénéfices', 'nav.dependencias': 'Dépendances',
      /* A11 integración: enlaces del riel a las pestañas del bloque A11. */
      'nav.beneficiosMedicion': 'Mesure A11',
      'nav.beneficiosNoVerificado': 'Bénéfices non vérifiés',
      'nav.beneficiosRecuperacion': 'Récupération des bénéfices',
      'nav.compuertas': 'Jalons', 'nav.matriz': 'Matrice de gouvernance',
      'nav.reportes': 'Rapports', 'nav.paquetes': 'Paquets exécutifs', 'nav.lecciones': 'Procès-verbaux et leçons',
      'nav.cierreB2': 'Traçabilité du plan',
      'nav.agileB7': 'Métriques agiles (B7)',
      'nav.analitica': 'Analytique prédictive',
    'nav.cumplimiento': 'Conformité réglementaire',
      'nav.optimizadorA1': 'Optimiseur de portefeuille (A1)',
      'nav.riesgoCuantitativo': 'Risque quantitatif (A2)',
      'nav.colaboracion': 'Collaboration (A9)',
      'nav.timesheets': 'Feuilles de temps et heures (A10)',
      'nav.capacidad': 'Capacité et compétences (A10)',
      'nav.rentabilidad': 'Rentabilité (A3)',
      'nav.riesgos': 'Risques', 'nav.issues': 'Incidents', 'nav.cambios': 'Changements (RFC)',
      'nav.evm': 'EVM', 'nav.monitoreo': 'Suivi',
      'nav.stakeholders': 'Parties prenantes', 'nav.demanda': 'Demande (F01)',
      'nav.demandaGrupo': 'Demande et intake',
      'nav.demandaF01': 'Saisie des demandes (F01)',
      'nav.demandaAgente': "Panneau de l'agent AG-02",
      'nav.demandaBandeja': 'Corbeille de triage',
      'nav.trazabilidad': 'Traçabilité', 'nav.usuarios': 'Utilisateurs',
      'nav.perfiles': 'Profils', 'nav.configuracion': 'Configuration',
      'nav.firmaWorm': 'Signature et WORM',
      'nav.integraciones': 'Intégrations',
      'nav.torreIA': 'Tour de contrôle IA',
      'nav.admin': 'Administration',
      'top.buscar': 'Rechercher…', 'top.ayuda': 'Aide', 'top.guardarVista': 'Enregistrer la vue',
      'top.tema': 'Changer de thème', 'top.salir': 'Se déconnecter',
      'top.reiniciar': 'Redémarrer la démo', 'top.vistas': 'Vues enregistrées',
      'top.miTrabajo': 'Mon travail', 'top.permisos': 'Autorisations',
      'top.usuarios': 'Utilisateurs', 'top.perfil': 'Mon profil',
      'acc.guardar': 'Enregistrer', 'acc.enviar': 'Envoyer', 'acc.cancelar': 'Annuler',
      'acc.editar': 'Modifier', 'acc.detalle': 'Détail', 'acc.cerrar': 'Fermer',
      'acc.exportar': 'Exporter', 'acc.limpiar': 'Effacer', 'acc.aplicar': 'Appliquer',
      'acc.restablecer': 'Réinitialiser', 'acc.registrar': 'Enregistrer',
      'nav.proyectos': 'Projets',
      'nav.plantillas': 'Modèles de planning',
      'nav.progreso': 'Suivi et avancement',
      'nav.configCronograma': 'Paramètres du planning',
      'nav.simulacion': 'Simulation et échange',
      'nav.calendario': 'Calendrier du planning',
      'nav.uso': 'Utilisation des tâches et ressources',
      'nav.informes': 'Rapports du planning',
      'nav.lineal': 'Planning linéaire',
      'nav.edt': 'WBS graphique',
      'nav.productividad': 'Productivité et métrages',
      'nav.administracion': 'Administration du planning',
      'gestion.tabOficina': 'Bureau de projets',
      'gestion.tabGestion': 'Gestion de projets',
      'gestion.tabEstrategia': 'Planification stratégique',
      'gestion.tabOficinaCorta': 'Bureau',
      'gestion.tabGestionCorta': 'Gestion',
      'gestion.tabEstrategiaCorta': 'Stratégie',
      'gestion.area': 'Gestion de projets',
      'estrategia.area': 'Planification stratégique',
      'estrategia.grupoPlan': 'Plan stratégique',
      'estrategia.grupoIntegracion': 'Intégration',
      'estrategia.mapa': 'Carte stratégique',
      'estrategia.objetivos': 'Objectifs et OKR',
      'estrategia.iniciativas': 'Initiatives',
      'estrategia.programas': 'Programmes',
      'estrategia.conciliacion': 'Rapprochement',
      'estrategia.alertas': 'Alertes',
      'estrategia.escenarios': 'Scénarios',
      'estrategia.seguimiento': 'Suivi',
      'estrategia.versiones': 'Versions',
      'estrategia.decisiones': 'Décisions',
      'estrategia.importar': 'Importer le plan',
      'estrategia.gobernanza': 'Gouvernance'
    },
    pt: {
      'app.nombre': 'STRATGOB',
      'app.oficina': 'Escritório de Projetos',
      'nav.principal': 'Principal', 'nav.portafolio': 'Portfólio',
      'nav.gobierno': 'Governança', 'nav.riesgo': 'Risco e mudança',
      'nav.control': 'Controle', 'nav.sistema': 'Sistema',
      'nav.inicio': 'Início', 'nav.miTrabajo': 'Meu trabalho',
      'nav.asistente': 'Assistente PLATAFORMA (B5)',
      'nav.comunicaciones': 'Conversas: e-mail, Teams e calendário',
      'nav.catalogo': 'Catálogo', 'nav.priorizacion': 'Priorização',
      'nav.beneficios': 'Benefícios', 'nav.dependencias': 'Dependências',
      /* A11 integración: enlaces del riel a las pestañas del bloque A11. */
      'nav.beneficiosMedicion': 'Medição A11',
      'nav.beneficiosNoVerificado': 'Benefícios não verificados',
      'nav.beneficiosRecuperacion': 'Recuperação de benefícios',
      'nav.compuertas': 'Portões', 'nav.matriz': 'Matriz de governança',
      'nav.reportes': 'Relatórios', 'nav.paquetes': 'Pacotes executivos', 'nav.lecciones': 'Atas e lições',
      'nav.cierreB2': 'Rastreabilidade do plano',
      'nav.agileB7': 'Métricas ágeis (B7)',
      'nav.analitica': 'Análise preditiva',
    'nav.cumplimiento': 'Conformidade regulatória',
      'nav.optimizadorA1': 'Otimizador de portfólio (A1)',
      'nav.riesgoCuantitativo': 'Risco quantitativo (A2)',
      'nav.colaboracion': 'Colaboração (A9)',
      'nav.timesheets': 'Timesheets e horas (A10)',
      'nav.capacidad': 'Capacidade e habilidades (A10)',
      'nav.rentabilidad': 'Rentabilidade (A3)',
      'nav.riesgos': 'Riscos', 'nav.issues': 'Problemas', 'nav.cambios': 'Mudanças (RFC)',
      'nav.evm': 'EVM', 'nav.monitoreo': 'Monitoramento',
      'nav.stakeholders': 'Partes interessadas', 'nav.demanda': 'Demanda (F01)',
      'nav.demandaGrupo': 'Demanda e intake',
      'nav.demandaF01': 'Entrada de solicitações (F01)',
      'nav.demandaAgente': 'Painel do agente AG-02',
      'nav.demandaBandeja': 'Caixa de triagem',
      'nav.trazabilidad': 'Rastreabilidade', 'nav.usuarios': 'Usuários',
      'nav.perfiles': 'Perfis', 'nav.configuracion': 'Configurações',
      'nav.firmaWorm': 'Assinatura e WORM',
      'nav.integraciones': 'Integrações',
      'nav.torreIA': 'Torre de controlo de IA',
      'nav.admin': 'Administração',
      'top.buscar': 'Buscar…', 'top.ayuda': 'Ajuda', 'top.guardarVista': 'Salvar visão',
      'top.tema': 'Alternar tema', 'top.salir': 'Sair',
      'top.reiniciar': 'Reiniciar aplicativo', 'top.vistas': 'Visões salvas',
      'top.miTrabajo': 'Meu trabalho', 'top.permisos': 'Permissões',
      'top.usuarios': 'Usuários', 'top.perfil': 'Meu perfil',
      'acc.guardar': 'Salvar', 'acc.enviar': 'Enviar', 'acc.cancelar': 'Cancelar',
      'acc.editar': 'Editar', 'acc.detalle': 'Detalhe', 'acc.cerrar': 'Fechar',
      'acc.exportar': 'Exportar', 'acc.limpiar': 'Limpar', 'acc.aplicar': 'Aplicar',
      'acc.restablecer': 'Restaurar', 'acc.registrar': 'Registrar',
      'nav.proyectos': 'Projetos',
      'nav.plantillas': 'Modelos de cronograma',
      'nav.progreso': 'Acompanhamento e avanço',
      'nav.configCronograma': 'Configuração do cronograma',
      'nav.simulacion': 'Simulação e intercâmbio',
      'nav.calendario': 'Calendário do cronograma',
      'nav.uso': 'Uso de tarefas e recursos',
      'nav.informes': 'Relatórios do cronograma',
      'nav.lineal': 'Cronograma linear',
      'nav.edt': 'EAP gráfica',
      'nav.productividad': 'Produtividade e metragens',
      'nav.administracion': 'Administração do cronograma',
      'gestion.tabOficina': 'Escritório de Projetos',
      'gestion.tabGestion': 'Gestão de Projetos',
      'gestion.tabEstrategia': 'Planejamento Estratégico',
      'gestion.tabOficinaCorta': 'Escritório',
      'gestion.tabGestionCorta': 'Gestão',
      'gestion.tabEstrategiaCorta': 'Estratégia',
      'gestion.area': 'Gestão de Projetos',
      'estrategia.area': 'Planejamento Estratégico',
      'estrategia.grupoPlan': 'Plano estratégico',
      'estrategia.grupoIntegracion': 'Integração',
      'estrategia.mapa': 'Mapa estratégico',
      'estrategia.objetivos': 'Objetivos e OKRs',
      'estrategia.iniciativas': 'Iniciativas',
      'estrategia.programas': 'Programas',
      'estrategia.conciliacion': 'Conciliação',
      'estrategia.alertas': 'Alertas',
      'estrategia.escenarios': 'Cenários',
      'estrategia.seguimiento': 'Acompanhamento',
      'estrategia.versiones': 'Versões',
      'estrategia.decisiones': 'Decisões',
      'estrategia.importar': 'Importar plano',
      'estrategia.gobernanza': 'Governança'
    }
  };

  /* Separadores de miles y decimales por formato numérico */
  var NUM_FORMATOS = {
    '1.234,56': { miles: '.', decimales: ',' },
    '1,234.56': { miles: ',', decimales: '.' },
    '1 234,56': { miles: ' ', decimales: ',' }
  };

  var NOMBRES_MES = {
    es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    fr: ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'],
    pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  };

  /* Locale para Intl según idioma */
  var LOCALES = { es: 'es-DO', en: 'en-US', fr: 'fr-FR', pt: 'pt-BR' };

  /* P1-12: si el usuario cambia SOLO el idioma, los formatos regionales se
     alinean con ese idioma (antes quedaban fijos en es-DO). Si la pantalla de
     configuración manda formatoNumero/formatoFecha explícitos, se respeta la
     elección del usuario. */
  var FORMATO_NUM_POR_IDIOMA = { es: '1.234,56', en: '1,234.56', fr: '1 234,56', pt: '1.234,56' };
  var FORMATO_FECHA_POR_IDIOMA = { es: 'dd/mm/aaaa', en: 'mm/dd/aaaa', fr: 'dd/mm/aaaa', pt: 'dd/mm/aaaa' };

  /* ------------------------------------------------------------------
     Estado
     ------------------------------------------------------------------ */
  var actual = {};
  var oyentes = [];

  function leer() {
    try {
      var bruto = window.localStorage.getItem(CLAVE);
      if (!bruto) return null;
      var obj = JSON.parse(bruto);
      return (obj && typeof obj === 'object') ? obj : null;
    } catch (e) { return null; }
  }

  function cargar() {
    var guardado = leer() || {};
    actual = {};
    for (var k in DEFECTOS) {
      if (Object.prototype.hasOwnProperty.call(DEFECTOS, k)) {
        actual[k] = (guardado[k] !== undefined && guardado[k] !== null)
          ? guardado[k] : DEFECTOS[k];
      }
    }
    /* Validación defensiva: valores desconocidos vuelven al defecto */
    if (!TEXTOS[actual.idioma]) actual.idioma = DEFECTOS.idioma;
    if (!NUM_FORMATOS[actual.formatoNumero]) actual.formatoNumero = DEFECTOS.formatoNumero;
    if (['dd/mm/aaaa', 'aaaa-mm-dd', 'mm/dd/aaaa', 'dd-mmm-aaaa'].indexOf(actual.formatoFecha) < 0) {
      actual.formatoFecha = DEFECTOS.formatoFecha;
    }
    return actual;
  }

  function guardar(cambios) {
    cargar();
    if (cambios) {
      for (var k in cambios) {
        if (Object.prototype.hasOwnProperty.call(cambios, k)) actual[k] = cambios[k];
      }
      var tiene = function (clave) {
        return Object.prototype.hasOwnProperty.call(cambios, clave);
      };
      if (cambios.idioma && FORMATO_NUM_POR_IDIOMA[cambios.idioma]) {
        if (!tiene('formatoNumero')) actual.formatoNumero = FORMATO_NUM_POR_IDIOMA[cambios.idioma];
        if (!tiene('formatoFecha')) actual.formatoFecha = FORMATO_FECHA_POR_IDIOMA[cambios.idioma];
      }
    }
    try { window.localStorage.setItem(CLAVE, JSON.stringify(actual)); } catch (e) {}
    aplicar();
    notificar();
    return actual;
  }

  function restablecer() {
    try { window.localStorage.removeItem(CLAVE); } catch (e) {}
    cargar();
    aplicar();
    notificar();
    return actual;
  }

  function notificar() {
    for (var i = 0; i < oyentes.length; i++) {
      try { oyentes[i](actual); } catch (e) {}
    }
    try {
      document.dispatchEvent(new CustomEvent('gestion:config', { detail: actual }));
    } catch (e) {}
  }

  function alCambiar(fn) {
    if (typeof fn === 'function') oyentes.push(fn);
  }

  /* ------------------------------------------------------------------
     Traducción
     ------------------------------------------------------------------ */
  function t(clave, porDefecto) {
    var idioma = actual.idioma || 'es';
    var dic = TEXTOS[idioma] || TEXTOS.es;
    if (dic && Object.prototype.hasOwnProperty.call(dic, clave)) return dic[clave];
    if (TEXTOS.es && Object.prototype.hasOwnProperty.call(TEXTOS.es, clave)) return TEXTOS.es[clave];
    return (porDefecto !== undefined) ? porDefecto : clave;
  }

  /* ------------------------------------------------------------------
     Formatos de fecha y número
     ------------------------------------------------------------------ */
  function aFecha(v) {
    if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
    if (!v) return null;
    var s = String(v).trim();
    /* ISO (aaaa-mm-dd) o ISO con hora */
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    /* dd/mm/aaaa o dd-mm-aaaa */
    m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(s);
    if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function dos(n) { return (n < 10 ? '0' : '') + n; }

  /** Formatea una fecha según la preferencia (por defecto dd/mm/aaaa). */
  function fecha(valor, opciones) {
    var d = aFecha(valor);
    if (!d) return '';
    var fmt = (opciones && opciones.formato) || actual.formatoFecha;
    var dia = dos(d.getDate());
    var mes = dos(d.getMonth() + 1);
    var anio = d.getFullYear();
    var mesNom = (NOMBRES_MES[actual.idioma] || NOMBRES_MES.es)[d.getMonth()];

    var txt;
    switch (fmt) {
      case 'aaaa-mm-dd': txt = anio + '-' + mes + '-' + dia; break;
      case 'mm/dd/aaaa': txt = mes + '/' + dia + '/' + anio; break;
      case 'dd-mmm-aaaa': txt = dia + '-' + mesNom + '-' + anio; break;
      case 'dd/mm/aaaa':
      default: txt = dia + '/' + mes + '/' + anio; break;
    }
    if (opciones && opciones.hora) {
      txt += ' ' + dos(d.getHours()) + ':' + dos(d.getMinutes());
    }
    return txt;
  }

  /** Formatea un número según la preferencia (por defecto 1.234,56). */
  function numero(valor, decimales) {
    var n = Number(valor);
    if (!isFinite(n)) return '—';
    var dec = (decimales === undefined || decimales === null)
      ? actual.decimales : decimales;
    var fmt = NUM_FORMATOS[actual.formatoNumero] || NUM_FORMATOS['1.234,56'];

    var negativo = n < 0;
    var abs = Math.abs(n);
    var fijo = abs.toFixed(dec);
    var partes = fijo.split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, fmt.miles);
    var cuerpo = partes[0] + (dec > 0 && partes[1] ? fmt.decimales + partes[1] : '');
    return (negativo ? '-' : '') + cuerpo;
  }

  /** Moneda con el símbolo elegido. Por defecto RD$ (como el producto). */
  function moneda(valor, decimales) {
    var simbolo = actual.moneda || 'RD$';
    var sep = (simbolo === 'USD') ? ' ' : ' ';
    return simbolo + sep + numero(valor, decimales);
  }

  /** Formato compacto en millones, coherente con el resto del producto. */
  function millones(valor, decimales) {
    var n = Number(valor);
    if (!isFinite(n)) return '—';
    /* Respeta la preferencia de decimales: la vista previa de configuración
       no debe mostrar «RD$ 4.000,0 MM» cuando el usuario eligió 2. */
    var dec = (decimales === undefined || decimales === null)
      ? actual.decimales : decimales;
    return moneda(n / 1000000, dec) + ' MM';
  }

  /* ------------------------------------------------------------------
     Aplicación al documento
     ------------------------------------------------------------------ */
  function aplicar() {
    var html = document.documentElement;
    if (!html) return;
    /* idioma del documento (accesibilidad y correctores) */
    html.setAttribute('lang', actual.idioma || 'es');
    try { html.setAttribute('data-idioma', actual.idioma || 'es'); } catch (e) {}

    var body = document.body;
    if (!body) return;

    /* tema: se respeta el que ya gestiona el shell (clase .dark en body) */
    if (actual.tema === 'oscuro') body.classList.add('dark');
    else body.classList.remove('dark');

    /* densidad */
    body.setAttribute('data-densidad', actual.densidad || 'comoda');
  }

  /* Carga inicial inmediata (sin esperar a DOMContentLoaded) */
  cargar();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', aplicar);
  } else {
    aplicar();
  }

  /* ------------------------------------------------------------------
     NOMBRE PARAMÉTRICO DEL PRODUCTO
     El nombre por defecto es el de config.js; el servidor puede cambiarlo
     con APP_APP_NAME o con gestion_cfg.parametro.nombre_aplicacion. Se aplica
     al riel, a los títulos y a cualquier [data-app-nombre].
     ------------------------------------------------------------------ */
  var MARCA = {nombre: 'STRATGOB', corto: 'STRATGOB'};
  function aplicarMarca(nombre) {
    if (!nombre) return;
    MARCA.nombre = String(nombre).trim();
    MARCA.corto = MARCA.nombre.length > 24 ? 'STRATGOB' : MARCA.nombre;
    TEXTOS.es['app.nombre'] = MARCA.nombre;
    document.documentElement.setAttribute('data-app-nombre', MARCA.nombre);
    var marca = document.querySelectorAll('.rb-n');
    for (var i = 0; i < marca.length; i++) marca[i].textContent = MARCA.corto;
    var rail = document.querySelector('.gestion-rail-brand');
    if (rail) rail.setAttribute('title', 'Inicio — ' + MARCA.nombre);
    var nodos = document.querySelectorAll('[data-app-nombre]');
    for (var j = 0; j < nodos.length; j++) {
      /* El propio <html> lleva el atributo como marca; nunca se le cambia el
         textContent o se destruiría todo el documento. */
      if (nodos[j] === document.documentElement || nodos[j] === document.body) continue;
      nodos[j].textContent = MARCA.nombre;
    }
  }
  window.APP_MARCA = {nombre: MARCA.nombre, corto: MARCA.corto, aplicar: aplicarMarca};

  /* ------------------------------------------------------------------
     IDENTIDAD VISUAL: logo, logotipo, eslogan y paleta.
     Un solo origen (/api/publico/identidad) aplica a todo el producto.
     ------------------------------------------------------------------ */
  function aplicarTipografiaLogin(tip) {
    if (!tip || typeof tip !== "object") return;
    var familias = {
      "Segoe UI": '"Segoe UI", Arial, sans-serif',
      "Arial": "Arial, Helvetica, sans-serif",
      "Georgia": 'Georgia, "Times New Roman", serif',
      "Times New Roman": '"Times New Roman", Times, serif',
      "Trebuchet MS": '"Trebuchet MS", Arial, sans-serif',
      "Verdana": "Verdana, Geneva, sans-serif",
      "Tahoma": "Tahoma, Geneva, sans-serif",
      "Courier New": '"Courier New", monospace'
    };
    var familia = familias[tip.familia] || familias["Segoe UI"];
    var medidas = {
      "login.titulo": tip.titulo || 22,
      "login.acceso": tip.titulo || 22,
      "login.lead": tip.texto || 14,
      "login.usuario": tip.etiqueta || 12,
      "login.clave": tip.etiqueta || 12,
      "login.piloto": tip.texto || 14,
      "login.entrar": tip.texto || 14
    };
    var nodos = document.querySelectorAll(".login-page [data-ini], .login-page #btnEntrar");
    for (var i = 0; i < nodos.length; i++) {
      nodos[i].style.fontFamily = familia;
      var clave = nodos[i].getAttribute("data-ini");
      var tam = medidas[clave] || tip.texto || 14;
      nodos[i].style.fontSize = tam + "px";
    }
  }

  function aplicarIdentidad(ident) {
    if (!ident || typeof ident !== 'object') return;
    if (ident.nombre) aplicarMarca(ident.nombre);
    var paleta = ident.paleta || {};
    var mapa = {
      primario: ['--ban-1', '--amp-1', '--mz-azul', '--ep-azul', '--b2-azul'],
      secundario: ['--ban-2', '--amp-2', '--mz-azul2', '--ep-azul2', '--b2-azul2'],
      acento: ['--ban-3', '--amp-3', '--mz-acento', '--ep-azul3', '--b2-azul3'],
      alerta: ['--ban-4', '--amp-4'],
      fondo: ['--bg', '--amp-bg', '--mz-fondo'],
      texto: ['--text', '--amp-text', '--mz-texto'],
      muted: ['--muted', '--amp-muted', '--mz-muted']
    };
    var raiz = document.documentElement;
    for (var clave in mapa) {
      var color = paleta[clave];
      if (!color || !/^#[0-9a-fA-F]{6}$/.test(color)) continue;
      for (var i = 0; i < mapa[clave].length; i++) {
        try { raiz.style.setProperty(mapa[clave][i], color); } catch (e) {}
      }
    }
    if (ident.logo) {
      var logos = document.querySelectorAll('.brand-logo img, .gestion-rail-brand img, img[data-logo]');
      for (var j = 0; j < logos.length; j++) logos[j].src = ident.logo;
    }
    if (ident.logotipo) {
      var logotipos = document.querySelectorAll('.brand-name, [data-logotipo]');
      for (var k = 0; k < logotipos.length; k++) logotipos[k].textContent = ident.logotipo;
    }
    if (ident.eslogan) {
      var esloganes = document.querySelectorAll('.brand h1, [data-eslogan]');
      for (var m = 0; m < esloganes.length; m++) esloganes[m].textContent = ident.eslogan;
    }
    if (ident.login_lead) {
      var leads = document.querySelectorAll('[data-ini="login.lead"]');
      for (var n = 0; n < leads.length; n++) leads[n].textContent = ident.login_lead;
    }
    aplicarTipografiaLogin(ident.tipografia);
    window.APP_IDENTIDAD = ident;
  }
  window.APP_IDENTIDAD_APLICAR = aplicarIdentidad;

  try {
    fetch('/api/publico/identidad', {credentials: 'same-origin'})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok !== false && d.identidad) {
          aplicarIdentidad(d.identidad);
          setTimeout(function () { aplicarIdentidad(d.identidad); }, 700);
        }
      })
      .catch(function () {});
  } catch (e) {}

  try {
    fetch('/api/publico/resumen', {credentials: 'same-origin'})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok !== false && d.nombre) {
          aplicarMarca(d.nombre);
          setTimeout(function () { aplicarMarca(d.nombre); }, 700);
        }
        if (d && d.ok !== false) {
          window.APP_PERMISOS = {cartera: d.puede_cartera === true};
          try {
            document.dispatchEvent(new CustomEvent('gestion:permisos', {detail: window.APP_PERMISOS}));
          } catch (e) {}
        }
      })
      .catch(function () {});
  } catch (e) {}

  /* ------------------------------------------------------------------
     CAPA GLOBAL DE DISEÑO Y ADOPCIÓN (V6.1 · task-73)
     ------------------------------------------------------------------
     `config.js` es el único recurso que cargan las 126 vistas del producto
     (incluidas administración, asistentes, manual y login). Por eso aquí se
     inyectan las dos piezas de la capa global:

       · assets/ux_moderna.css  → tokens, tarjetas, tabs, tablas, estados y
                                  microanimaciones comunes a todas las vistas.
       · assets/adopcion_ux.js  → banner de novedades, guía de primeros pasos,
                                  ayuda contextual y barra de progreso global.

     No se edita ningún HTML. La ruta se resuelve desde la URL real de este
     script, así funciona igual en /, /gestion/ y /manual/.

     CSP: solo se usan elementos <link> y <script> con src propio ('self');
     no hay scripts en línea ni eval, por lo que la política estricta del
     servidor los autoriza sin tocar sus huellas SHA-256.

     Idempotente: si otra vista o la propia capa ya los cargó (o si el
     producto se incrusta en un host que los aporta), no se duplican.
     ------------------------------------------------------------------ */
  var UX_CSS = 'ux_moderna.css';
  var UX_JS = 'adopcion_ux.js';

  /* Base de /assets/ deducida de la URL con la que se sirvió config.js. */
  function baseAssets() {
    var src = '';
    try {
      if (document.currentScript && document.currentScript.src) {
        src = document.currentScript.src;
      }
    } catch (e) { src = ''; }
    if (!src) {
      var etiquetas = document.getElementsByTagName('script');
      for (var i = etiquetas.length - 1; i >= 0; i--) {
        var s = etiquetas[i].src || '';
        // O-4: puede ser config.js o el núcleo donde viaja este módulo.
        if (/(\/config\.js|\/nucleo\.js)([?#].*)?$/.test(s)) { src = s; break; }
      }
    }
    if (!src) return '';
    // O-4: se descarta el nombre del archivo (config.js o nucleo.js) y se
    // conserva el directorio; así funciona suelto o dentro del núcleo.
    return src.replace(/[^\/]*$/, '');
  }

  function cargarCapaUX() {
    var base = baseAssets();
    if (!base) return null;
    var resultado = { base: base, css: false, js: false };
    try {
      if (!document.getElementById('gestionUxCss')) {
        var hoja = document.createElement('link');
        hoja.id = 'gestionUxCss';
        hoja.rel = 'stylesheet';
        hoja.href = base + UX_CSS;
        (document.head || document.documentElement).appendChild(hoja);
        resultado.css = true;
      }
    } catch (e) {}
    try {
      if (!window.APP_UX && !document.getElementById('gestionUxJs')) {
        var codigo = document.createElement('script');
        codigo.id = 'gestionUxJs';
        codigo.src = base + UX_JS;
        codigo.async = true;
        (document.head || document.documentElement).appendChild(codigo);
        resultado.js = true;
      }
    } catch (e) {}
    return resultado;
  }

  /* Carga inmediata: cuanto antes entre la hoja, menos salto visual. */
  var _uxCargada = cargarCapaUX();

  /* ------------------------------------------------------------------
     VIEWPORT UNIVERSAL (V6.1 · task-73, hallazgo H-01 de docs/159)
     ------------------------------------------------------------------
     Ocho vistas heredadas (portafolio, intake, proyecto, idea_detail,
     solicitud_detail, process_detail, inicio_portal y fuente) no declaran
     `<meta name="viewport">`, por lo que en un teléfono se renderizaban a
     ~980 px y el layout se veía minúsculo.

     config.js se ejecuta en el <head> de las 126 vistas, ANTES de que el
     navegador calcule el layout inicial, así que puede añadir la etiqueta
     sin editar ningún HTML. Si la página ya la declara no se toca nada
     (respeto por las pautas específicas de cada vista).

     Se expone el resultado en APP_CFG.viewportPuesto para las pruebas.
     ------------------------------------------------------------------ */
  function asegurarViewport() {
    try {
      if (document.querySelector('meta[name="viewport"]')) return false;
      var meta = document.createElement('meta');
      meta.setAttribute('name', 'viewport');
      meta.setAttribute('content', 'width=device-width, initial-scale=1');
      (document.head || document.documentElement).appendChild(meta);
      return true;
    } catch (e) { return false; }
  }
  var _viewportPuesto = asegurarViewport();

  window.APP_CFG = {
    version: '6.1.0',
    CLAVE: CLAVE,
    DEFECTOS: DEFECTOS,
    TEXTOS: TEXTOS,
    get: function () { return cargar(); },
    guardar: guardar,
    restablecer: restablecer,
    alCambiar: alCambiar,
    t: t,
    fecha: fecha,
    numero: numero,
    moneda: moneda,
    millones: millones,
    locale: function () { return LOCALES[actual.idioma] || 'es-DO'; },
    aplicar: aplicar,
    idiomas: [
      { id: 'es', nombre: 'Español', bandera: 'ES' },
      { id: 'en', nombre: 'English', bandera: 'EN' },
      { id: 'fr', nombre: 'Français', bandera: 'FR' },
      { id: 'pt', nombre: 'Português', bandera: 'PT' }
    ],
    formatosFecha: ['dd/mm/aaaa', 'aaaa-mm-dd', 'mm/dd/aaaa', 'dd-mmm-aaaa'],
    formatosNumero: ['1.234,56', '1,234.56', '1 234,56'],
    monedas: ['RD$', 'USD', 'EUR'],
    /* Capa global de diseño y adopción (task-73). Uso interno/pruebas. */
    cargarUX: cargarCapaUX,
    ux: function () { return _uxCargada; },
    viewportPuesto: _viewportPuesto
  };
})(window, document);

/* ==== i18n-dom.js ==== */
/* ============================================================================
   i18n-dom.js — Motor de traducción de INTERFAZ para Plataforma PGE v6.1
   ----------------------------------------------------------------------------
   OBJETIVO
   Que el cambio de idioma (assets/config.js) aplique a TODA la interfaz de las
   23 vistas, dejando intacta LA INFORMACIÓN (nombres de proyecto, descripciones
   de riesgos, nombres de personas…).

   CÓMO SE DISTINGUE INTERFAZ DE DATO
   No se marca cada dato a mano: se traduce ÚNICAMENTE la cadena que coincide
   EXACTAMENTE con una clave del diccionario. Las etiquetas de interfaz están en
   el diccionario; los datos no, así que se quedan en español por omisión.
   Es un diccionario guiado por la interfaz, no por el contenido.

   GARANTÍAS
   - En español (es) el motor NO TOCA NI UN NODO: aplica()/restaurar() salen por
     el camino rápido sin leer ni escribir el DOM.
   - Vuelta a español sin recargar: los originales se guardan en WeakMap y en
     atributos data-i18n-orig.
   - No entra en <script>, <style>, <code>, <pre>, <textarea>, ni en [data-no-i18n]
     ni en elementos marcados contenteditable.
   - Los datos de usuario (valor de input/select) no se tocan.
   - Idempotente: aplicar dos veces no acumula cambios.

   B8 · IDIOMAS DEL PORTAFOLIO (V6.1)
   El diccionario cubre además las etiquetas de interfaz de las vistas del
   portafolio: portafolio, proyecto, beneficios (F11), dependencias (F18),
   gobernanza y compuertas (F12), matriz de gobierno, inicio, inicio_portal,
   proyectos del gestor, modelo de portafolio, escenarios de portafolio,
   escenarios what-if (B3), capacidad y habilidades, rentabilidad y métricas
   ágiles. Se traducen textos, placeholder, title y aria-label; los valores de
   datos (nombres de proyecto, personas, unidades, estados del modelo) siguen
   en español por diseño, que es el criterio de este motor.
   Los textos los verifica tests/verificar_b8_idiomas.py.

   API PÚBLICA — window.APP_I18N
     APP_I18N.aplicar()      Aplica el idioma actual (no-op si es 'es').
     APP_I18N.restaurar()    Devuelve todo el DOM al español original.
     APP_I18N.cadenas        Nº de claves del diccionario.
     APP_I18N.cubiertas      Nº de claves aplicables (idioma != es).
     APP_I18N.aplicadas      Nº de nodos traducidos en la última pasada.
     APP_I18N.idioma         Idioma actualmente aplicado.
     APP_I18N.traducir(s)    Traduce una cadena suelta (útil para pruebas).
     APP_I18N.auditar()      Lista de textos visibles aún sin traducir (para verificar).

   Se carga con <script src="assets/i18n-dom.js"></script> JUSTO DESPUÉS de
   assets/config.js. No bloquea: se aplica en DOMContentLoaded y en 'gestion:config'.
   ============================================================================ */
(function (window, document) {
  'use strict';

  if (window.APP_I18N) return;

  /* --------------------------------------------------------------------------
     1. DICCIONARIO
     Clave = cadena EXACTA en español tal como aparece en la interfaz.
     Valor = [inglés, francés, portugués].
     Solo interface. Lo que no esté aquí se considera dato y se deja igual.
     -------------------------------------------------------------------------- */
  var ORDEN = { en: 0, fr: 1, pt: 2 };

  /* O-3: el diccionario vive en i18n-diccionario.js y se carga solo si el
     idioma no es español. En español este archivo queda en ~22 KB. */
  var DICCIONARIO = window.APP_I18N_DICCIONARIO || {};

  /* Prefijos de plantillas interpoladas: "Curva S — {nombre de proyecto}".
     Se traduce el prefijo y se CONSERVA el sufijo tal cual (es dato). */
  var PREFIJOS = {
    " · 2 bloqueante(s)": [" · 2 blocker(s)", " · 2 blocage(s)", " · 2 bloqueio(s)"],
    " · Tecnologico": [" · Technological", " · Technologique", " · Tecnológico"],
    "Checklist de entregables — ": ["Deliverables checklist — ", "Liste de contrôle des livrables — ", "Checklist de entregáveis — "],
    "Compuerta actual: ": ["Current stage gate: ", "Jalon actuel : ", "Portão atual: "],
    "Costos y Valor Ganado — ": ["Costs and Earned Value — ", "Coûts et valeur acquise — ", "Custos e Valor Agregado — "],
    "Cronograma · ": ["Schedule · ", "Échéancier · ", "Cronograma · "],
    "Curva S — ": ["S-curve — ", "Courbe en S — ", "Curva S — "],
    "Desviación al corte: ": ["Deviation at cut-off: ", "Écart à l'arrêté : ", "Desvio no corte: "],
    "Días restantes: ": ["Days remaining: ", "Jours restants : ", "Dias restantes: "],
    "Editar el riesgo ": ["Edit risk ", "Modifier le risque ", "Editar o risco "],
    "Editar la RFC ": ["Edit RFC ", "Modifier la RFC ", "Editar a RFC "],
    "Gestionar de cerca (": ["Manage closely (", "Gérer de près (", "Gerenciar de perto ("],
    "Gestión Proyectos — ": ["Project Management — ", "Gestion de projets — ", "Gestão de Projetos — "],
    "Look-ahead y Kanban — ": ["Look-ahead and Kanban — ", "Look-ahead et Kanban — ", "Look-ahead e Kanban — "],
    "Monto del proyecto: ": ["Project amount: ", "Montant du projet : ", "Valor do projeto: "],
    "Proyecto CRO": ["Project CRO", "Projet CRO", "Projeto CRO"],
    "Proyecto PRY": ["Project PRY", "Projet PRY", "Projeto PRY"],
    "Recursos y carga de trabajo — ": ["Resources and workload — ", "Ressources et charge de travail — ", "Recursos e carga de trabalho — "],
    "Red de precedencias (PERT) — ": ["Precedence network (PERT) — ", "Réseau de précédences (PERT) — ", "Rede de precedências (PERT) — "],
    "Registrar una decisión de compuerta para ": ["Record a stage gate decision for ", "Enregistrer une décision de jalon pour ", "Registrar uma decisão de portão para "],
    "Reparto: Pendiente ": ["Split: Pending ", "Répartition : En attente ", "Distribuição: Pendente "],
    "Serie de ": ["Series of ", "Série de ", "Série de "],
    "Todas las fases (": ["All phases (", "Toutes les phases (", "Todas as fases ("],
    "Ver el detalle de la RFC ": ["View RFC details for ", "Voir le détail de la RFC ", "Ver o detalhe da RFC "],
    "Ver el detalle del issue ": ["View issue details for ", "Voir le détail de l'incident ", "Ver o detalhe do incidente "],
    "Versión preliminar": ["Draft version", "Version préliminaire", "Versão preliminar"],
    "actualiza · ": ["updates · ", "met à jour · ", "atualiza · "],
    "analiza · ": ["analyzes · ", "analyse · ", "analisa · "],
    "aprueba · ": ["approves · ", "approuve · ", "aprova · "],
    "escala · ": ["escalates · ", "escalade · ", "escala · "],
    "genera · ": ["generates · ", "génère · ", "gera · "],
    "notifica · ": ["notifies · ", "notifie · ", "notifica · "],
    "tareas visibles (": ["visible tasks (", "tâches visibles (", "tarefas visíveis ("],
    "valida · ": ["validates · ", "valide · ", "valida · "],
    "ver fuente →": ["view source →", "voir la source →", "ver fonte →"],
    "Proyecto activo: ": ["Active project: ", "Projet actif : ", "Projeto ativo: "]
  };

  /* Plantillas con dato embebido (matriz de riesgo, tooltip de compuertas).
     Se aplican SOLO cuando el resto de la cadena no coincide con el diccionario.
     Los grupos capturados son datos y se conservan verbatim. */
  var PLANTILLAS = [
    { re: new RegExp("^Probabilidad (\\d) · Impacto (\\d) · sin riesgos · nivel ([A-Za-z]+)$"), tr: ["Probability {0} · Impact {1} · no risks · level {2}", "Probabilité {0} · Impact {1} · aucun risque · niveau {2}", "Probabilidade {0} · Impacto {1} · sem riscos · nível {2}"] },
    { re: new RegExp("^Probabilidad (\\d) · Impacto (\\d) · (\\d+) riesgo\\(s\\) · nivel ([A-Za-z]+)$"), tr: ["Probability {0} · Impact {1} · {2} risk(s) · level {3}", "Probabilité {0} · Impact {1} · {2} risque(s) · niveau {3}", "Probabilidade {0} · Impacto {1} · {2} risco(s) · nível {3}"] },
    { re: new RegExp("^(\\d+) iniciativas? en (G\\d)$"), tr: ["{0} initiatives in {1}", "{0} initiatives dans {1}", "{0} iniciativas em {1}"] },
    { re: new RegExp("^CPI ([0-9.]+) por debajo del umbral ([0-9.]+): el costo real supera el valor ganado\\.$"), tr: ["CPI {0} below the {1} threshold: actual cost exceeds earned value.", "CPI {0} en dessous du seuil {1} : le coût réel dépasse la valeur acquise.", "CPI {0} abaixo do limite {1}: o custo real supera o valor agregado."] },
    { re: new RegExp("^SPI ([0-9.]+) por debajo del umbral ([0-9.]+): el avance fisico esta por debajo del plan\\.$"), tr: ["SPI {0} below the {1} threshold: physical progress is behind plan.", "SPI {0} en dessous du seuil {1} : l'avancement physique est en retard sur le plan.", "SPI {0} abaixo do limite {1}: o avanço físico está abaixo do plano."] },
    { re: new RegExp("^SPI ([0-9.]+) por debajo del umbral ([0-9.]+): el avance f[ií]sico est[aá] por debajo del plan\\.$"), tr: ["SPI {0} below the {1} threshold: physical progress is behind plan.", "SPI {0} en dessous du seuil {1} : l'avancement physique est en retard sur le plan.", "SPI {0} abaixo do limite {1}: o avanço físico está abaixo do plano."] },
    { re: new RegExp("^([0-9]+) proyectos? con indicadores EVM calculados\\.$"), tr: ["{0} projects with calculated EVM indicators.", "{0} projets avec indicateurs EVM calculés.", "{0} projetos com indicadores EVM calculados."] },
    { re: new RegExp("^([0-9]+) dependencias? analizadas? en ([0-9]+) proyectos?\\.$"), tr: ["{0} dependencies analyzed across {1} projects.", "{0} dépendances analysées dans {1} projets.", "{0} dependências analisadas em {1} projetos."] },
    { re: new RegExp("^([0-9]+) de ([0-9]+) dependencias$"), tr: ["{0} of {1} dependencies", "{0} dépendances sur {1}", "{0} de {1} dependências"] },
    { re: new RegExp("^([0-9]+) proyectos? en secuencia cr[ií]tica$"), tr: ["{0} projects in critical sequence", "{0} projets en séquence critique", "{0} projetos em sequência crítica"] },
    { re: new RegExp("^([0-9]+) bloqueantes? de compuerta$"), tr: ["{0} stage gate blocker(s)", "{0} blocage(s) de jalon", "{0} bloqueio(s) de portão"] },
    { re: new RegExp("^([0-9]+) iniciativas? ·$"), tr: ["{0} initiatives ·", "{0} initiatives ·", "{0} iniciativas ·"] },
    { re: new RegExp("^([0-9]+) perfiles ·$"), tr: ["{0} profiles ·", "{0} profils ·", "{0} perfis ·"] },
    { re: new RegExp("^([0-9]+) decisión\\(es\\)$"), tr: ["{0} decision(s)", "{0} décision(s)", "{0} decisão(ões)"] },
    { re: new RegExp("^([0-9]+) condición\\(es\\)$"), tr: ["{0} condition(s)", "{0} condition(s)", "{0} condição(ões)"] },
    { re: new RegExp("^([0-9]+)% Agente IA$"), tr: ["{0}% AI Agent", "{0} % agent IA", "{0}% Agente IA"] },
    { re: new RegExp("^S-curve — (.+)$"), tr: ["S-curve — {0}", "Courbe en S — {0}", "Curva S — {0}"] },
    { re: new RegExp("^([0-9]+) bloqueante\\(s\\)$"), tr: ["{0} blocker(s)", "{0} blocage(s)", "{0} bloqueio(s)"] },
    { re: new RegExp("^(PRY-[0-9]+) bloqueada en (G[0-9])$"), tr: ["{0} blocked at {1}", "{0} bloquée en {1}", "{0} bloqueada no {1}"] },
    { re: new RegExp("^(RSG-[0-9-]+) cr[ií]tico sin plan$"), tr: ["{0} critical without a plan", "{0} critique sans plan", "{0} crítico sem plano"] },
    { re: new RegExp("^(G[0-9]) · Caso de negocio$"), tr: ["{0} · Business case", "{0} · Business case", "{0} · Caso de negócio"] },
    /* B8 · contadores y cifras del portafolio que se pintan después del fetch */
    { re: new RegExp("^([0-9]+) seleccionados?$"), tr: ["{0} selected", "{0} sélectionnés", "{0} selecionados"] },
    { re: new RegExp("^Total: ([0-9]+) %$"), tr: ["Total: {0} %", "Total : {0} %", "Total: {0} %"] },
    { re: new RegExp("^([0-9]+) beneficio\\(s\\) · ([0-9]+) realizado\\(s\\)$"), tr: ["{0} benefit(s) · {1} delivered", "{0} bénéfice(s) · {1} réalisé(s)", "{0} benefício(s) · {1} realizado(s)"] },
    { re: new RegExp("^([0-9.,]+) medidos / ([0-9.,]+) vencidos$"), tr: ["{0} measured / {1} overdue", "{0} mesurés / {1} en retard", "{0} medidos / {1} vencidos"] },
    { re: new RegExp("^▣ Lote \\((\\d+)\\)$"), tr: ["▣ Batch ({0})", "▣ Lot ({0})", "▣ Lote ({0})"] },
    { re: new RegExp("^Presencia: (.+)$"), tr: ["Presence: {0}", "Présence : {0}", "Presença: {0}"] },
    { re: new RegExp("^Buenos días, (.+)$"), tr: ["Good morning, {0}", "Bonjour, {0}", "Bom dia, {0}"] },
    { re: new RegExp("^Buenas tardes, (.+)$"), tr: ["Good afternoon, {0}", "Bonjour, {0}", "Boa tarde, {0}"] },
    { re: new RegExp("^Buenas noches, (.+)$"), tr: ["Good evening, {0}", "Bonsoir, {0}", "Boa noite, {0}"] },
    { re: new RegExp("^([\\d.,]+) tareas visibles \\(([\\d.,]+)\\) · ([\\d.,]+) críticas$"), tr: ["{0} visible tasks ({1}) · {2} critical", "{0} tâches visibles ({1}) · {2} critiques", "{0} tarefas visíveis ({1}) · {2} críticas"] }
  ];

  /* --------------------------------------------------------------------------
     2. CONSTANTES Y ESTADO
     -------------------------------------------------------------------------- */
  var ATRIBUTOS = ['placeholder', 'title', 'aria-label', 'alt'];
  /* Contenedores cuyo CONTENIDO no se procesa. Ojo: sus ATRIBUTOS sí
     (un <textarea placeholder="…"> es interfaz; su value de usuario no). */
  var NO_ENTRAR = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
  /* Elementos con contenido de usuario que nunca deben tocarse */
  var NO_ATRIBUTOS = { SCRIPT: 1, STYLE: 1 };
  var MARCA = 'data-i18n-orig';          /* respaldo en el DOM (auditable) */
  var MARCA_ATTR = 'data-i18n-orig-attr';

  /* Mapas de idioma: clave -> traducción */
  var IDX = {
    en: Object.create(null),
    fr: Object.create(null),
    pt: Object.create(null)
  };
  var cadenas = 0;
  /* O-3: se reindexa al cargar el diccionario diferido. */
  function indexar() {
    cadenas = 0;
    for (var clave in DICCIONARIO) {
      if (!Object.prototype.hasOwnProperty.call(DICCIONARIO, clave)) continue;
      var v = DICCIONARIO[clave];
      if (!v || v.length !== 3) continue;
      IDX.en[clave] = v[0];
      IDX.fr[clave] = v[1];
      IDX.pt[clave] = v[2];
      cadenas++;
    }
    /* Los prefijos de plantilla también se indexan: así se resuelven con la
       misma búsqueda, y un prefijo nunca queda fuera del diccionario activo. */
    for (var pref in PREFIJOS) {
      if (!Object.prototype.hasOwnProperty.call(PREFIJOS, pref)) continue;
      var pv = PREFIJOS[pref];
      if (!pv || pv.length !== 3) continue;
      if (IDX.en[pref] === undefined) IDX.en[pref] = pv[0];
      if (IDX.fr[pref] === undefined) IDX.fr[pref] = pv[1];
      if (IDX.pt[pref] === undefined) IDX.pt[pref] = pv[2];
      cadenas++;
    }
  }
  indexar();

  /* Originales: WeakMap nodo -> texto original (la fuente de verdad para
     restaurar). El atributo data-i18n-orig es la copia visible/auditable. */
  var origTexto = new WeakMap();
  var origAtributo = new WeakMap();     /* elemento -> { attr: valorOriginal } */

  var idiomaAplicado = 'es';            /* idioma realmente aplicado al DOM */
  var aplicadas = 0;
  var observando = false;
  var debounceTimer = null;
  var pendientes = [];                  /* acciones acumuladas del observer */

  /* --------------------------------------------------------------------------
     3. UTILIDADES
     -------------------------------------------------------------------------- */
  function config() {
    try {
      if (window.APP_CFG && typeof window.APP_CFG.get === 'function') {
        return window.APP_CFG.get() || {};
      }
    } catch (e) { /* sin config: español */ }
    return {};
  }

  function idiomaActual() {
    var c = config();
    var id = String(c.idioma || 'es').toLowerCase();
    return (id === 'en' || id === 'fr' || id === 'pt') ? id : 'es';
  }

  function recortar(s) {
    return String(s == null ? '' : s).replace(/^\s+|\s+$/g, '');
  }

  /* Busca una clave en el diccionario del idioma. Devuelve null si no aplica. */
  function buscar(clave) {
    var mapa = IDX[idiomaAplicado];
    if (!mapa) return null;
    var r = mapa[clave];
    return (r === undefined) ? null : r;
  }

  /* Traduce una cadena suelta. No toca el DOM. */
  function traducirCadena(texto, idioma) {
    var previo = idiomaAplicado;
    if (idioma) {
      if (idioma === 'es') return texto;
      idiomaAplicado = idioma;
    }
    var out = _traducir(texto);
    idiomaAplicado = previo;
    return out;
  }

  function _traducir(texto) {
    if (!texto) return null;
    /* match exacto (el caso normal) */
    var exacto = buscar(texto);
    if (exacto !== null) return exacto;

    /* plantillas con dato al final: "Curva S — PRY-003" */
    for (var pref in PREFIJOS) {
      if (!Object.prototype.hasOwnProperty.call(PREFIJOS, pref)) continue;
      if (texto.length > pref.length && texto.indexOf(pref) === 0) {
        var tr = IDX[idiomaAplicado][pref];
        if (tr !== undefined) return tr + texto.slice(pref.length);
      }
    }

    /* plantillas con dato embebido (solo si no hubo match literal) */
    for (var i = 0; i < PLANTILLAS.length; i++) {
      var p = PLANTILLAS[i];
      var m = p.re.exec(texto);
      if (!m) continue;
      var tpl = p.tr[ORDEN[idiomaAplicado]];
      if (!tpl) continue;
      return tpl.replace(/\{(\d)\}/g, function (_, idx) {
        var g = m[Number(idx) + 1];
        return (g === undefined || g === null) ? '' : g;
      });
    }
    return null;
  }

  /* ¿Estamos en español? Entonces el motor debe ser inerte. */
  function inertes() {
    return idiomaActual() === 'es';
  }

  /* --------------------------------------------------------------------------
     4. RECORRIDO DEL DOM
     -------------------------------------------------------------------------- */
  function entrarEn(nodo) {
    var el = nodo.nodeType === 1 ? nodo : nodo.parentElement;
    while (el && el.nodeType === 1) {
      if (NO_ENTRAR[el.tagName]) return false;
      if (el.hasAttribute && el.hasAttribute('data-no-i18n')) return false;
      if (el.getAttribute && el.getAttribute('contenteditable') === 'true') return false;
      el = el.parentElement;
    }
    return true;
  }

  /* Traduce un nodo de texto. Devuelve true si lo modificó. */
  function procesarTexto(nodo) {
    var raw = nodo.nodeValue;
    if (raw === null || raw === undefined) return false;
    var limpio = recortar(raw);
    if (!limpio) return false;
    /* Evita tocar cadenas enormes o puramente numéricas rápido */
    if (limpio.length > 400) return false;

    var tr = _traducir(limpio);
    if (tr === null) return false;
    if (!entrarEn(nodo)) return false;

    /* Conserva los espacios de los extremos para no romper el maquetado */
    var izq = raw.match(/^\s*/)[0];
    var der = raw.match(/\s*$/)[0];
    var nuevo = izq + tr + der;

    if (nodo.nodeValue === nuevo) return false;   /* idempotente */
    if (!origTexto.has(nodo)) origTexto.set(nodo, raw);
    if (nodo.parentElement && !nodo.parentElement.hasAttribute(MARCA)) {
      try { nodo.parentElement.setAttribute(MARCA, limpio); } catch (e) {}
    }
    nodo.nodeValue = nuevo;
    return true;
  }

  /* Traduce los atributos de un elemento. */
  function procesarAtributos(el) {
    if (!el || el.nodeType !== 1) return 0;
    if (NO_ATRIBUTOS[el.tagName]) return 0;
    if (el.hasAttribute && el.hasAttribute('data-no-i18n')) return 0;

    var cambios = 0;
    for (var i = 0; i < ATRIBUTOS.length; i++) {
      var attr = ATRIBUTOS[i];
      if (!el.hasAttribute(attr)) continue;
      var original = el.getAttribute(attr);
      var limpio = recortar(original);
      if (!limpio) continue;
      var tr = _traducir(limpio);
      if (tr === null) continue;
      if (el.getAttribute(attr) === tr) continue;   /* idempotente */

      var mapa = origAtributo.get(el);
      if (!mapa) { mapa = {}; origAtributo.set(el, mapa); }
      /* Se memoriza la PRIMERA vez. La comprobación de idempotencia de arriba
         garantiza que, si el valor ya está traducido, no llegamos hasta aquí;
         así el original nunca se sobrescribe con una traducción. */
      if (mapa[attr] === undefined) mapa[attr] = original;
      try {
        el.setAttribute(MARCA_ATTR, JSON.stringify(mapa));
        el.setAttribute(attr, tr);
      } catch (e) {}
      cambios++;
    }
    return cambios;
  }

  /* Recorre un subárbol (o todo el documento) aplicando traducciones. */
  function recorrer(raiz) {
    if (!raiz) return 0;
    var total = 0;

    /* Atributos del propio nodo raíz */
    if (raiz.nodeType === 1) total += procesarAtributos(raiz);

    if (!document.createTreeWalker) return total;
    var walker = document.createTreeWalker(
      raiz,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      {
        acceptNode: function (n) {
          if (n.nodeType === 1) {
            if (n.hasAttribute && n.hasAttribute('data-no-i18n')) return NodeFilter.FILTER_REJECT;
            /* TEXTAREA/SCRIPT/STYLE: se acepta el ELEMENTO (para sus atributos
               de interfaz: placeholder, title, aria-label) pero NO su interior. */
            if (NO_ENTRAR[n.tagName]) {
              procesarAtributos(n);
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      },
      false
    );

    var n = walker.nextNode();
    while (n) {
      if (n.nodeType === 3) {
        if (procesarTexto(n)) total++;
      } else if (n.nodeType === 1) {
        total += procesarAtributos(n);
      }
      n = walker.nextNode();
    }
    return total;
  }

  /* --------------------------------------------------------------------------
     5. RESTAURAR (vuelta a español exacta)
     -------------------------------------------------------------------------- */
  function restaurarNodo(nodo) {
    var orig = origTexto.get(nodo);
    if (orig === undefined) return false;
    nodo.nodeValue = orig;
    origTexto['delete'](nodo);
    return true;
  }

  function restaurarAtributos(el) {
    var mapa = origAtributo.get(el);
    if (!mapa) return 0;
    var k = 0;
    for (var attr in mapa) {
      if (!Object.prototype.hasOwnProperty.call(mapa, attr)) continue;
      try {
        el.setAttribute(attr, mapa[attr]);
        k++;
      } catch (e) {}
    }
    origAtributo['delete'](el);
    try { el.removeAttribute(MARCA_ATTR); } catch (e) {}
    return k;
  }

  /* Restaura sin depender de listas: recorre el DOM buscando lo marcado.
     Es O(nodos) pero solo se ejecuta al volver a español. */
  function restaurar() {
    if (!document.body) return 0;
    var total = 0;
    var walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      null,
      false
    );
    var n = walker.nextNode();
    while (n) {
      if (n.nodeType === 3) {
        if (restaurarNodo(n)) total++;
      } else if (n.nodeType === 1) {
        total += restaurarAtributos(n);
        if (n.hasAttribute(MARCA)) { try { n.removeAttribute(MARCA); } catch (e) {} }
      }
      n = walker.nextNode();
    }
    /* Verificación final: cualquier atributo de respaldo huérfano */
    if (document.querySelectorAll) {
      var restos = document.querySelectorAll('[' + MARCA_ATTR + ']');
      for (var i = 0; i < restos.length; i++) {
        restaurarAtributos(restos[i]);
        total++;
      }
      var marcas = document.querySelectorAll('[' + MARCA + ']');
      for (var j = 0; j < marcas.length; j++) {
        try { marcas[j].removeAttribute(MARCA); } catch (e) {}
      }
    }
    aplicadas = 0;
    idiomaAplicado = 'es';
    return total;
  }

  /* --------------------------------------------------------------------------
     6. APLICAR
     -------------------------------------------------------------------------- */
  function aplicar() {
    var idioma = idiomaActual();

    /* GARANTÍA CLAVE: si ya estamos en español y no hay nada traducido, no se
       toca ni un nodo. Este es el camino normal de arranque en español. */
    if (inertes() && idiomaAplicado === 'es') {
      aplicadas = 0;
      return 0;
    }

    /* Cambio de idioma sin recargar: primero se restaura el español y luego se
       aplica el nuevo. Así no se acumulan traducciones sobre traducciones.
       Nota: volver A español también pasa por aquí (restaurar es lo correcto). */
    if (idiomaAplicado !== idioma) {
      if (idiomaAplicado !== 'es') restaurar();
      idiomaAplicado = idioma;
    }

    /* Tras restaurar, idiomaAplicado === 'es' y no hay nada que recorrer. */
    if (idioma === 'es') {
      aplicadas = 0;
      return 0;
    }

    if (!document.body) return 0;
    var n = recorrer(document.body);
    /* 'aplicadas' es acumulativa y se reinicia al cambiar de idioma o restaurar,
       para que las pasadas de refresco (que no encuentran novedades) no lo a 0. */
    aplicadas += n;
    return n;
  }

  /* --------------------------------------------------------------------------
     7. OBSERVADOR DE RENDER DINÁMICO
     Las vistas pintan tablas con innerHTML después del load. Se observan solo
     los nodos AÑADIDOS y se traduce únicamente lo que esté en el diccionario.
     -------------------------------------------------------------------------- */
  function encolar(nodos) {
    for (var i = 0; i < nodos.length; i++) pendientes.push(nodos[i]);
    if (debounceTimer) return;
    debounceTimer = window.setTimeout(function () {
      debounceTimer = null;
      var lote = pendientes;
      pendientes = [];
      if (inertes()) return;
      var idioma = idiomaActual();
      if (idiomaAplicado !== idioma) { aplicar(); return; }
      var k = 0;
      for (var j = 0; j < lote.length; j++) {
        var nodo = lote[j];
        if (!nodo || !nodo.isConnected) continue;      /* ya no está en el DOM */
        /* innerHTML sobre un elemento existente añade NODOS DE TEXTO, no
           elementos: el paseo de recorrer() no vería el texto y la etiqueta se
           quedaba en español (p. ej. el botón Pausar/Repetir de inicio). */
        if (nodo.nodeType === 3) {
          if (procesarTexto(nodo)) k++;
        } else {
          k += recorrer(nodo);
        }
      }
      if (k) aplicadas += k;
    }, 40);
  }

  function observar() {
    if (observando || !window.MutationObserver || !document.body) return;
    observando = true;
    var obs = new MutationObserver(function (registros) {
      if (inertes()) return;               /* en español no se procesa nada */
      var añadidos = [];
      var atributos = [];
      for (var i = 0; i < registros.length; i++) {
        var r = registros[i];
        /* Solo cambios de estructura: los de texto los generamos nosotros */
        if (r.type === 'childList' && r.addedNodes && r.addedNodes.length) {
          for (var j = 0; j < r.addedNodes.length; j++) {
            var n = r.addedNodes[j];
            if (n.nodeType === 3 || n.nodeType === 1) añadidos.push(n);
          }
        } else if (r.type === 'attributes' && r.attributeName &&
                   ATRIBUTOS.indexOf(r.attributeName) >= 0) {
          /* Las vistas también reescriben title/aria-label/placeholder después
             del load (botones que cambian de estado). Sin esto la etiqueta
             accesible se quedaba en español. procesarAtributos es idempotente,
             así que la escritura que hacemos aquí no vuelve a disparar cambios. */
          if (r.target && r.target.nodeType === 1) atributos.push(r.target);
        }
      }
      if (añadidos.length) encolar(añadidos);
      if (atributos.length) {
        var k = 0;
        for (var a = 0; a < atributos.length; a++) {
          if (!atributos[a].isConnected) continue;
          k += procesarAtributos(atributos[a]);
        }
        if (k) aplicadas += k;
      }
    });
    obs.observe(document.body, { childList: true, subtree: true,
                                 attributes: true, attributeFilter: ATRIBUTOS });
  }

  /* --------------------------------------------------------------------------
     8. CICLO DE VIDA E INTEGRACIÓN
     -------------------------------------------------------------------------- */
  function iniciar() {
    aplicar();
    observar();
    /* Segunda pasada: el shell (shell.js) monta el rail y la barra superior en
       DOMContentLoaded, después de este módulo. Una pasada corta recoge tanto
       ese primer render como los textos que las vistas pintan tras el fetch. */
    if (!inertes()) {
      window.setTimeout(function () { if (!inertes()) aplicar(); }, 120);
      window.setTimeout(function () { if (!inertes()) aplicar(); }, 900);
      window.addEventListener('load', function () {
        if (!inertes()) window.setTimeout(function () { if (!inertes()) aplicar(); }, 60);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  /* config.js emite 'gestion:config' al guardar/restablecer preferencias */
  document.addEventListener('gestion:config', function () {
    try { aplicar(); } catch (e) {}
  });
  /* Por si otra vista dispare el cambio por su cuenta */
  document.addEventListener('gestion:idioma', function () {
    try { aplicar(); } catch (e) {}
  });
  window.addEventListener('storage', function (e) {
    if (e && e.key === 'gestion_config') { try { aplicar(); } catch (err) {} }
  });

  /* --------------------------------------------------------------------------
     9. AUDITORÍA (herramienta de verificación, sin coste en español)
     Devuelve los textos visibles que NO tienen traducción en el idioma actual
     y que parecen interfaz (heurística por tipo de elemento). Sirve para
     reportar cobertura real, no declarada.
     -------------------------------------------------------------------------- */
  function auditar() {
    var idioma = idiomaActual();
    var previo = idiomaAplicado;
    idiomaAplicado = (idioma === 'es') ? 'es' : idioma;
    var restos = [];
    try {
      if (!document.body) return restos;
      var TAGS_UI = { TH: 1, LABEL: 1, BUTTON: 1, H1: 1, H2: 1, H3: 1, H4: 1, LEGEND: 1, SUMMARY: 1 };
      var PAT = /\b[A-Z]{2,5}-\d{3,}\b|\bPRY-\d+\b|\bU0\d\b|\d{4}-\d{2}-\d{2}/;
      function visible(el) {
        var e = el;
        while (e && e !== document.body) {
          if (e.nodeType === 1) {
            var st = window.getComputedStyle(e);
            if (st.display === 'none' || st.visibility === 'hidden') return false;
            if (e.hasAttribute && e.hasAttribute('data-no-i18n')) return false;
          }
          e = e.parentElement;
        }
        return true;
      }
      function anotar(txt, el, tipo) {
        var t = recortar(txt);
        if (!t || t.length < 2) return;
        if (PAT.test(t)) return;                       /* contiene un ID: dato */
        if (/^[\d\s.,%$+\-–—/()]+$/.test(t)) return;   /* solo números */
        if (_traducir(t) !== null) return;             /* ya traducido */
        if (!visible(el)) return;
        restos.push({ texto: t, tipo: tipo, tag: el.tagName });
      }
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
      var n = w.nextNode();
      while (n) {
        var p = n.parentElement;
        if (p && !NO_ENTRAR[p.tagName] && TAGS_UI[p.tagName]) anotar(n.nodeValue, p, 'texto');
        n = w.nextNode();
      }
      var listos = document.querySelectorAll('[placeholder],[title],[aria-label],[alt]');
      for (var i = 0; i < listos.length; i++) {
        var el = listos[i];
        for (var a = 0; a < ATRIBUTOS.length; a++) {
          if (el.hasAttribute(ATRIBUTOS[a])) anotar(el.getAttribute(ATRIBUTOS[a]), el, ATRIBUTOS[a]);
        }
      }
    } finally {
      idiomaAplicado = previo;
    }
    return restos;
  }


  /* --------------------------------------------------------------------------
     O-3 · Carga diferida del diccionario (solo idiomas distintos de español)
     -------------------------------------------------------------------------- */
  (function cargarDiccionario() {
    try {
      var idioma = idiomaActual();
      if (idioma === 'es') return;
      if (DICCIONARIO && Object.keys(DICCIONARIO).length) return;
      var propio = document.currentScript && document.currentScript.src;
      // Sirve tanto si el motor se carga solo como si va dentro de nucleo.js:
      // el diccionario vive siempre al lado, en la misma carpeta assets/.
      var base = propio ? propio.replace(/[^/]*$/, '') : 'assets/';
      var etiqueta = document.createElement('script');
      etiqueta.src = base + 'i18n-diccionario.js';
      etiqueta.onload = function () {
        DICCIONARIO = window.APP_I18N_DICCIONARIO || {};
        try { indexar(); } catch (e) { console.warn('i18n: no se pudo indexar', e); }
        try { aplicar(); } catch (e) { console.warn('i18n: no se pudo aplicar', e); }
      };
      etiqueta.onerror = function () { console.warn('i18n: diccionario no disponible'); };
      document.head.appendChild(etiqueta);
    } catch (e) {
      console.warn('i18n: carga diferida no disponible', e);
    }
  })();

  /* --------------------------------------------------------------------------
     10. API PÚBLICA
     -------------------------------------------------------------------------- */
  window.APP_I18N = {
    version: '6.1.0',
    /* Números requeridos por la tarea de verificación */
    get cadenas() { return cadenas; },
    get cubiertas() { return (idiomaActual() === 'es') ? 0 : cadenas; },
    get aplicadas() { return aplicadas; },
    get idioma() { return idiomaAplicado; },
    /* Funciones */
    aplicar: aplicar,
    restaurar: restaurar,
    traducir: traducirCadena,
    auditar: auditar,
    /* Introspección útil para el equipo */
    diccionario: function () { return DICCIONARIO; },
    claves: function () {
      var out = [];
      for (var k in DICCIONARIO) {
        if (Object.prototype.hasOwnProperty.call(DICCIONARIO, k)) out.push(k);
      }
      return out;
    }
  };

})(window, document);

/* ==== press.js ==== */
/* Indicador de pulsación para botones y enlaces de acción — V6.1 */
(function () {
    'use strict';
    if (window.__APP_PRESS__) return;
    window.__APP_PRESS__ = true;

    var SELECTOR = 'button, input[type="button"], input[type="submit"], input[type="reset"], ' +
        '[role="button"], a.btn, a.button, a.ep-btn, a.mp-btn, a.rt-btn, a.ag-btn, ' +
        'a.cg-btn, a.sy-btn, a.asi-boton, a.ux42-btn';

    function marcar(el, activo) {
        if (!el) return;
        if (activo) el.classList.add('gestion-pressed');
        else el.classList.remove('gestion-pressed');
    }

    document.addEventListener('pointerdown', function (ev) {
        var el = ev.target && ev.target.closest ? ev.target.closest(SELECTOR) : null;
        if (!el || el.disabled) return;
        marcar(el, true);
    }, { passive: true });

    ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(function (tipo) {
        document.addEventListener(tipo, function (ev) {
            var el = ev.target && ev.target.closest ? ev.target.closest(SELECTOR) : null;
            if (el) setTimeout(function () { marcar(el, false); }, 120);
        }, true);
    });

    document.addEventListener('keydown', function (ev) {
        if (ev.key !== ' ' && ev.key !== 'Enter') return;
        var el = document.activeElement;
        if (el && el.matches && el.matches(SELECTOR)) marcar(el, true);
    });

    document.addEventListener('keyup', function (ev) {
        if (ev.key !== ' ' && ev.key !== 'Enter') return;
        var el = document.activeElement;
        if (el && el.matches && el.matches(SELECTOR)) setTimeout(function () { marcar(el, false); }, 120);
    });
})();

/* ==== ayuda.js ==== */
/* ============================================================================
   Ayuda Contextual — Plataforma PGE v6.1
   Ventana flotante con buscador sobre el Documento Maestro de Definiciones.
   Se sobrepone a la pagina sin recargarla.
   Expone window.AYUDA con: abrir(), cerrar(), alternar(), buscar(q)
   - Se abre con el boton "? Ayuda" inyectado o con la tecla F1 / Ctrl+Alt+A
   - Permite recibir un contexto: AYUDA.abrir('riesgo') muestra ese termino
   - Los resultados muestran definicion, quien construye, fuente, quien carga
     y quien es responsable por procedimiento.
   ============================================================================ */
(function () {
  'use strict';
  if (window.AYUDA) return;

  /* Desde la versión 5.0 el Maestro de Definiciones vive en PostgreSQL y se
     sirve por /api/ayuda/indice con el mismo formato JSON de antes. La ruta es
     absoluta, así que funciona igual en la raíz y en /gestion/. */
  var RUTA_INDICE = '/api/ayuda/indice';
  var INDEX = null;          // indice cargado
  var cargando = false;
  var seleccion = 0;         // indice del resultado activo (teclado)
  var resultados = [];

  /* ---------- utilidades ---------- */
  function esc(s) { return window.esc(s); }
  function norm(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function $(id) { return document.getElementById(id); }

  /* ---------- estilos (inyectados una sola vez) ---------- */
  var CSS = ''
    + '#ayudaOv{position:fixed;inset:0;background:rgba(15,23,42,.42);z-index:9998;'
    + 'display:none;backdrop-filter:blur(2px)}'
    + '#ayudaOv.on{display:block}'
    + '#ayudaWin{position:fixed;z-index:9999;top:6vh;left:50%;transform:translateX(-50%);'
    + 'width:min(880px,94vw);max-height:84vh;background:#fff;border-radius:16px;'
    + 'box-shadow:0 28px 80px rgba(0,20,50,.45);display:none;flex-direction:column;'
    + 'overflow:hidden;font-family:"Segoe UI",Arial,sans-serif}'
    + '#ayudaWin.on{display:flex}'
    + '.ay-head{background:linear-gradient(90deg,#003A70,#00529B 65%,#0A7ABF);color:#fff;'
    + 'padding:14px 18px;display:flex;align-items:center;gap:12px;flex-shrink:0}'
    + '.ay-head .ay-t{font-size:15px;font-weight:800;line-height:1.2}'
    + '.ay-head .ay-s{font-size:10px;opacity:.85;letter-spacing:.4px;text-transform:uppercase;margin-top:2px}'
    + '.ay-x{margin-left:auto;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);'
    + 'color:#fff;width:30px;height:30px;border-radius:8px;font-size:17px;cursor:pointer;line-height:1;'
    + 'font-family:inherit;flex-shrink:0}'
    + '.ay-x:hover{background:rgba(255,255,255,.3)}'
    + '.ay-buscar{padding:12px 16px;border-bottom:1px solid #e2e8f0;background:#f8fafc;flex-shrink:0;'
    + 'display:flex;gap:9px;align-items:center}'
    + '.ay-buscar .ic{font-size:15px;opacity:.45}'
    + '#ayudaQ{flex:1;padding:10px 13px;border:1.5px solid #e2e8f0;border-radius:10px;'
    + 'font-size:13.5px;font-family:inherit;background:#fff;transition:border-color .15s,box-shadow .15s}'
    + '#ayudaQ:focus{outline:none;border-color:#0A7ABF;box-shadow:0 0 0 3px rgba(10,122,191,.14)}'
    + '.ay-cont{display:flex;flex:1;min-height:0}'
    + '.ay-list{width:300px;border-right:1px solid #e2e8f0;overflow-y:auto;flex-shrink:0;background:#fbfcfe}'
    + '.ay-item{padding:9px 13px;cursor:pointer;border-left:3px solid transparent;'
    + 'border-bottom:1px solid #f1f5f9;transition:background .12s}'
    + '.ay-item:hover{background:#eff6ff}'
    + '.ay-item.sel{background:#e0edfa;border-left-color:#00529B}'
    + '.ay-item .tt{font-size:12px;font-weight:700;color:#0f172a;line-height:1.3}'
    + '.ay-item .ss{font-size:9.5px;color:#5b6b80;margin-top:2px;white-space:nowrap;'
    + 'overflow:hidden;text-overflow:ellipsis}'
    + '.ay-item .hh{display:inline-block;background:#eef2ff;color:#3730a3;font-size:8.5px;'
    + 'font-weight:700;padding:1px 6px;border-radius:999px;margin-top:4px}'
    + '.ay-detail{flex:1;overflow-y:auto;padding:16px 18px;min-width:0}'
    + '.ay-detail h4{margin:0 0 3px;font-size:16px;font-weight:800;color:#003A70}'
    + '.ay-detail .sec{font-size:9.5px;text-transform:uppercase;letter-spacing:.5px;'
    + 'color:#5b6b80;font-weight:700;margin-bottom:11px}'
    + '.ay-def{background:#f8fafc;border-left:4px solid #00529B;border-radius:9px;'
    + 'padding:11px 13px;font-size:13px;line-height:1.55;color:#0f172a;margin-bottom:14px}'
    + '.ay-grid{display:grid;gap:9px}'
    + '.ay-row{display:grid;grid-template-columns:150px 1fr;gap:10px;align-items:start;'
    + 'padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:12px}'
    + '.ay-row:last-child{border-bottom:none}'
    + '.ay-row .k{color:#003A70;font-weight:800;font-size:9.5px;text-transform:uppercase;'
    + 'letter-spacing:.4px;padding-top:2px}'
    + '.ay-row .v{color:#0f172a;line-height:1.5;word-break:break-word}'
    + '.ay-row .v.vacio{color:#cbd5e1;font-style:italic}'
    + '.ay-vacio{padding:34px 20px;text-align:center;color:#5b6b80;font-size:12.5px}'
    + '.ay-foot{padding:9px 16px;border-top:1px solid #e2e8f0;background:#f8fafc;'
    + 'font-size:10px;color:#5b6b80;display:flex;gap:14px;flex-wrap:wrap;flex-shrink:0}'
    + '.ay-foot b{color:#00529B;font-weight:700}'
    + '.ay-btn{position:fixed;bottom:20px;right:20px;z-index:9990;background:linear-gradient(90deg,#003A70,#0A7ABF);'
    + 'color:#fff;border:none;border-radius:999px;padding:11px 17px;font-size:12.5px;font-weight:800;'
    + 'cursor:pointer;box-shadow:0 8px 22px rgba(0,82,155,.42);font-family:inherit;'
    + 'display:flex;align-items:center;gap:7px;transition:transform .13s,box-shadow .13s}'
    + '.ay-btn:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(0,82,155,.55)}'
    + '.ay-btn:active{transform:translateY(0)}'
    /* Modo oscuro */
    + 'body.dark #ayudaWin{background:#111a2b}'
    + 'body.dark .ay-buscar{background:#0b1220;border-bottom-color:#1e293b}'
    + 'body.dark #ayudaQ{background:#0b1220;color:#e2e8f0;border-color:#1e293b}'
    + 'body.dark .ay-list{background:#0b1220;border-right-color:#1e293b}'
    + 'body.dark .ay-item{border-bottom-color:#1e293b}'
    + 'body.dark .ay-item:hover{background:#16233a}'
    + 'body.dark .ay-item.sel{background:#16294a;border-left-color:#0A7ABF}'
    + 'body.dark .ay-item .tt{color:#e2e8f0}'
    + 'body.dark .ay-detail h4{color:#93c5fd}'
    + 'body.dark .ay-def{background:#0b1220;border-left-color:#0A7ABF;color:#e2e8f0}'
    + 'body.dark .ay-row{border-bottom-color:#1e293b}'
    + 'body.dark .ay-row .k{color:#93c5fd}'
    + 'body.dark .ay-row .v{color:#cbd5e1}'
    + 'body.dark .ay-foot{background:#0b1220;border-top-color:#1e293b}'
    + '@media (max-width:700px){.ay-cont{flex-direction:column}'
    + '.ay-list{width:100%;max-height:34vh;border-right:none;border-bottom:1px solid #e2e8f0}'
    + '#ayudaWin{width:96vw;top:3vh;max-height:92vh}'
    + '.ay-row{grid-template-columns:1fr;gap:2px}}';

  function inyectarCSS() {
    if (document.getElementById('ayudaCSS')) return;
    var st = document.createElement('style');
    st.id = 'ayudaCSS';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* ---------- construccion del DOM ---------- */
  function construir() {
    if (document.getElementById('ayudaWin')) return;
    var ov = document.createElement('div');
    ov.id = 'ayudaOv';
    ov.addEventListener('click', cerrar);

    var win = document.createElement('div');
    win.id = 'ayudaWin';
    win.setAttribute('role', 'dialog');
    win.setAttribute('aria-modal', 'true');
    win.setAttribute('aria-label', 'Ayuda y definiciones');
    win.innerHTML = ''
      + '<div class="ay-head">'
      + '  <div><div class="ay-t">Ayuda y definiciones</div>'
      + '  <div class="ay-s">Maestro de Definiciones</div></div>'
      + '  <button class="ay-x" id="ayudaX" aria-label="Cerrar ayuda">×</button>'
      + '</div>'
      + '<div class="ay-buscar">'
      + '  <span class="ic">🔍</span>'
      + '  <input id="ayudaQ" type="search" autocomplete="off" spellcheck="false" '
      + '    placeholder="Buscar un término, formato (F05), rol (U08), agente (AG-09)…">'
      + '</div>'
      + '<div class="ay-cont">'
      + '  <div class="ay-list" id="ayudaList"></div>'
      + '  <div class="ay-detail" id="ayudaDetail"></div>'
      + '</div>'
      + '<div class="ay-foot">'
      + '  <span><b>↑ ↓</b> navegar</span><span><b>Enter</b> abrir</span>'
      + '  <span><b>Esc</b> cerrar</span><span><b>F1</b> o <b>Ctrl+Alt+A</b> abrir</span>'
      + '</div>';

    document.body.appendChild(ov);
    document.body.appendChild(win);

    document.getElementById('ayudaX').addEventListener('click', cerrar);
    var q = document.getElementById('ayudaQ');
    q.addEventListener('input', function () { filtrar(this.value); });
    q.addEventListener('keydown', navegarTeclado);
    win.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.stopPropagation(); cerrar(); }
    });
  }

  /* ---------- carga del indice ---------- */
  function cargarIndice(cb) {
    if (INDEX) { cb(); return; }
    if (cargando) return;
    cargando = true;
    fetch(RUTA_INDICE).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      INDEX = d;
      cargando = false;
      cb();
    }).catch(function (e) {
      cargando = false;
      document.getElementById('ayudaList').innerHTML =
        '<div class="ay-vacio">No se pudo cargar el maestro de definiciones.<br>'
        + esc(e.message) + '</div>';
    });
  }

  /* ---------- indice plano de busqueda ---------- */
  function aplanar() {
    var out = [];
    if (!INDEX || !INDEX.secciones) return out;
    INDEX.secciones.forEach(function (s) {
      (s.terminos || []).forEach(function (t) {
        out.push({
          t: t.t, def: t.def, construye: t.construye, fuente: t.fuente,
          carga: t.carga, responsable: t.responsable, formato: t.formato,
          sin: t.sinonimos || [], sec: s.titulo,
          bus: norm([t.t, t.def, t.construye, t.fuente, t.carga,
                     t.responsable, t.formato, (t.sinonimos || []).join(' '),
                     s.titulo].join(' '))
        });
      });
    });
    return out;
  }

  var PLANO = null;

  function filtrar(q) {
    if (!PLANO) PLANO = aplanar();
    q = norm(q.trim());
    if (!q) {
      // Sin consulta: mostrar los primeros terminos y el contexto de la pagina
      resultados = contextoPagina().concat(PLANO.slice(0, 60));
      // evitar duplicados
      var vistos = {};
      resultados = resultados.filter(function (r) {
        if (vistos[r.t]) return false;
        vistos[r.t] = 1; return true;
      });
    } else {
      var tokens = q.split(/\s+/).filter(Boolean);
      resultados = PLANO.filter(function (r) {
        return tokens.every(function (tk) { return r.bus.indexOf(tk) > -1; });
      });
      // Priorizar los que empiezan por el termino buscado
      resultados.sort(function (a, b) {
        var na = norm(a.t), nb = norm(b.t);
        var pa = na.indexOf(q) === 0 ? 0 : (na.indexOf(q) > -1 ? 1 : 2);
        var pb = nb.indexOf(q) === 0 ? 0 : (nb.indexOf(q) > -1 ? 1 : 2);
        return pa - pb;
      });
    }
    pintarLista(q);
  }

  /* Terminos relacionados con la pagina actual */
  function contextoPagina() {
    if (!PLANO) PLANO = aplanar();
    var path = (location.pathname || '').toLowerCase();
    var mapa = {
      'asistente': ['portafolio', 'riesgo', 'proyecto', 'cronograma', 'indicador'],
      'agentes_ia': ['agente', 'proceso', 'consola'],
      'admin_ia': ['agente', 'política', 'modelo', 'auditoría'],
      'riesgos': ['riesgo', 'matriz', 'severidad', 'nivel', 'f05'],
      'raid': ['riesgo', 'dependencia', 'issue', 'f05', 'f06', 'f18'],
      'issues': ['issue', 'prioridad', 'f06'],
      'cambios': ['rfc', 'ccb', 'cambio', 'f07'],
      'beneficios': ['beneficio', 'linea base', 'meta', 'f11'],
      'lecciones': ['lecciones', 'f15'],
      'evm': ['evm', 'cpi', 'spi', 'eac', 'vac', 'curva'],
      'dependencias': ['dependencia', 'ruta', 'wip', 'f18'],
      'gobernanza': ['compuerta', 'go', 'checklist', 'entregable', 'f12'],
      'reportes': ['informe', 'f08', 'salud'],
      'stakeholders': ['stakeholder', 'raci', 'comunicaciones'],
      'portafolio': ['portafolio', 'score', 'banda', 'van'],
      'intake': ['idea', 'f01', 'deduplicacion', 'folio'],
      'proyecto': ['proyecto', 'iniciativa', 'charter'],
      'proceso_detail': ['proceso', 'familia', 'agente'],
      'process_detail': ['proceso', 'familia', 'agente', 'flujo'],
      'solicitud_detail': ['solicitud', 'proceso'],
      'idea_detail': ['idea', 'folio'],
      'admin_usuarios': ['usuario', 'perfil', 'permiso'],
      'admin_perfiles': ['perfil', 'permiso'],
      'admin_organizaciones': ['organizacion', 'filial', 'multiorganizacion',
                               'aislamiento', 'proveedor de identidad'],
      'portal': ['portal', 'seccion', 'perfil'],
      'dashboard': ['dashboard', 'tablero', 'kpi', 'sla'],
      'login': ['autenticacion', 'usuario'],
      'mi_trabajo': ['mi trabajo', 'tarea', 'asignacion', 'avance'],
      'index_v6': ['portal', 'iniciativa', 'dashboard'],
      'fuente': ['trazabilidad', 'fuente', 'dato'],
      'registro_formato': ['formato', 'registro', 'f01'],
    'formatos': ['formato', 'formatos', 'f01'],
      /* --- modulo de gestion de cronogramas (v6.1) --- */
      'cronograma': ['edt', 'gantt', 'ruta critica', 'holgura', 'cpm', 'hito'],
      'gantt': ['gantt', 'barra', 'linea de tiempo', 'ruta critica'],
      'edt': ['edt', 'wbs', 'tarea resumen', 'tarea hoja', 'sangrar'],
      'red': ['red', 'pert', 'predecesora', 'sucesora', 'dependencia'],
      'recursos': ['recurso', 'perfil', 'capacidad', 'tarifa', 'sobreasignacion'],
  'timesheets': ['cronograma', 'recurso', 'proyecto', 'horas', 'capacidad'],
        'capacidad': ['capacidad', 'demanda', 'brecha'],
        'admin_motor_ia': ['proveedor', 'capacidad'],
        'admin_integraciones': ['capacidad'],
        'admin_sincronizacion': ['capacidad'],
        'admin_firma_worm': ['capacidad'],
      'nivelacion': ['nivelacion', 'sobreasignacion', 'holgura', 'recurso'],
      'costos': ['costo', 'tarifa', 'presupuesto', 'apu', 'moneda'],
      'lineasbase': ['linea base', 'varianza', 'desvio', 'baseline'],
      'lookahead': ['look-ahead', 'ppc', 'plan cumplido', 'ventana'],
      'progreso': ['avance', 'avance fisico', 'registro de avance'],
      'plantillas': ['plantilla', 'catalogo', 'tarea tipo'],
      'calendario': ['calendario', 'feriado', 'jornada', 'dia laborable'],
      'escenarios': ['escenario', 'monte carlo', 'simulacion', 'what if'],
        'escenarios_portafolio': ['escenario', 'monte carlo', 'simulacion', 'what if', 'promoción de escenario a definitivo', 'análisis de impacto del escenario'],
        'rentabilidad': ['costo', 'presupuesto', 'beneficio', 'van'],
        'metricas_agiles': ['indicador', 'kpi'],
        'modelo_portafolio': ['portafolio', 'score de priorización', 'wip'],
        'caso_negocio': ['caso de negocio', 'van', 'tir', 'payback', 'roi'],
        'maestros': ['maestro', 'catalogo', 'configuracion'],
      /* V6.1 · catálogo editable de procesos (alta, familia, dueño y activación). */
      'catalogo_procesos': ['proceso', 'catalogo', 'familia', 'dueño', 'unidad', 'sla',
                            'agente', 'activacion'],
        'importar_mpp': ['importación de microsoft project', 'mpxj', 'cronograma'],
        'planificacion_estrategica': ['planificación estratégica', 'mapa estratégico',
                                      'objetivo estratégico', 'kpi estratégico',
                                      'iniciativa estratégica', 'versión del plan'],
      'simulacion': ['monte carlo', 'simulacion', 'percentil', 'p80'],
      'informes': ['informe', 'reporte', 'f08'],
      'uso': ['uso', 'utilizacion', 'productividad', 'capacidad'],
      'productividad': ['productividad', 'rendimiento', 'indicador'],
      'administracion_cronograma': ['administracion', 'usuario', 'permiso', 'cronograma'],
      'configuracion_cronograma': ['configuracion', 'parametro', 'moneda', 'calendario'],
      'plantillas_admin': ['plantilla', 'catalogo', 'version'],
      'lineal': ['lineal', 'curva s', 'avance programado'],
      'proyectos': ['proyecto', 'programa', 'portafolio', 'registro'],
      'inicio': ['inicio', 'portal', 'seccion', 'perfil'],
      'ayuda': ['ayuda contextual', 'definicion', 'glosario'],
      'configuracion': ['parametro', 'configuracion', 'idioma', 'moneda'],
      /* --- datos reales y captura (v6.1) --- */
      'v5_datos': ['base de datos', 'esquema', 'captura', 'migracion'],
      'v5': ['base de datos', 'esquema', 'captura', 'migracion'],
      /* --- expediente de comunicaciones, mi día y ficha de objeto (6.1) --- */
      'comunicaciones': ['comunicación', 'comunicaciones', 'acta', 'reunión',
                         'comité', 'vínculo', 'stakeholder', 'decisión'],
      'mi_dia': ['tarea', 'hito', 'aprobación', 'acta', 'decisión'],
      'objeto': ['proyecto', 'iniciativa', 'riesgo', 'beneficio', 'kpi',
                 'trazabilidad'],
      /* --- cumplimiento regulatorio (C1) --- */
      'cumplimiento': ['cumplimiento', 'regulatorio', 'auditor', 'riesgo',
                       'control'],
      /* --- paginas nuevas de las olas 2-5 (v6.1): contexto propio --- */
      'colaboracion': ['proyecto', 'usuario', 'permiso', 'aviso', 'bloqueo'],
      'compuertas': ['compuerta', 'quorum', 'gate', 'aprobacion', 'escalamiento'],
      'estrategia': ['objetivo', 'mapa estrat', 'trazabilidad', 'kpi', 'escenario', 'meta'],
      'agile': ['agil', 'historia', 'requisito', 'kpi'],
      'analitica': ['analitica', 'predictiva', 'riesgo', 'demanda'],
      /* --- ampliación funcional 2026 --- */
      'plan_financiero': ['presupuesto', 'costo', 'van', 'indicador'],
      'optimizador_exacto': ['portafolio', 'priorizacion', 'escenario', 'van'],
      'safe_pi': ['agil', 'historia', 'requisito', 'dependencia'],
      'roadmap': ['portafolio', 'proyecto', 'hito', 'cronograma'],
      'capacidad_nivelacion': ['capacidad', 'recurso', 'habilidad', 'utilizacion'],
      'gantt_maestro': ['cronograma', 'tarea', 'linea base', 'ruta critica'],
      'colaboracion_notificaciones': ['usuario', 'permiso', 'aviso', 'bloqueo', 'comentario'],
      'optimizador_multiobjetivo': ['portafolio', 'priorizacion', 'riesgo', 'escenario'],
      'contabilidad': ['presupuesto', 'costo', 'impuesto', 'ingreso', 'balance'],
      'multiproyecto': ['cronograma', 'tarea', 'ruta critica', 'recurso', 'calendario'],
      'agile_backlog': ['agil', 'historia', 'requisito', 'sprint', 'velocidad'],
      'portafolio_inicio': ['portafolio', 'priorizacion', 'presupuesto', 'beneficio'],
      'finanzas_inicio': ['finanzas', 'contabilidad', 'presupuesto', 'beneficio'],
    };
    var claves = [];
    Object.keys(mapa).forEach(function (k) {
      if (path.indexOf(k) > -1) claves = claves.concat(mapa[k]);
    });
    if (!claves.length) return [];
    var sel = [];
    claves.forEach(function (k) {
      var nk = norm(k);
      PLANO.forEach(function (r) {
        if (sel.length < 12 && norm(r.t).indexOf(nk) > -1 && sel.indexOf(r) === -1) {
          sel.push(r);
        }
      });
    });
    return sel;
  }

  function pintarLista(q) {
    var list = document.getElementById('ayudaList');
    if (!resultados.length) {
      list.innerHTML = '<div class="ay-vacio">Sin resultados para «' + esc(q) + '».<br>'
        + 'Prueba con: riesgo, compuerta, CPI, perfil, F05, U08…</div>';
      document.getElementById('ayudaDetail').innerHTML = '';
      return;
    }
    seleccion = 0;
    var ctx = contextoPagina();
    list.innerHTML = resultados.map(function (r, i) {
      var esCtx = ctx.indexOf(r) > -1 && !q;
      return '<div class="ay-item' + (i === 0 ? ' sel' : '') + '" data-i="' + i + '">'
        + '<div class="tt">' + esc(r.t) + '</div>'
        + '<div class="ss">' + esc(r.sec) + '</div>'
        + (esCtx ? '<span class="hh">de esta pantalla</span>' : '')
        + '</div>';
    }).join('');
    Array.prototype.forEach.call(list.querySelectorAll('.ay-item'), function (el) {
      el.addEventListener('click', function () {
        seleccion = Number(el.getAttribute('data-i'));
        marcarSel();
      });
      el.addEventListener('dblclick', function () { cerrar(); });
    });
    pintarDetalle(0);
  }

  function marcarSel() {
    var items = document.querySelectorAll('.ay-item');
    Array.prototype.forEach.call(items, function (el, i) {
      el.classList.toggle('sel', i === seleccion);
    });
    pintarDetalle(seleccion);
    var act = items[seleccion];
    if (act) act.scrollIntoView({ block: 'nearest' });
  }

  function campo(k, v) {
    var vacio = !v || !String(v).trim() || v === '—';
    return '<div class="ay-row"><div class="k">' + esc(k) + '</div>'
      + '<div class="v' + (vacio ? ' vacio' : '') + '">'
      + (vacio ? 'No aplica / no definido' : esc(v)) + '</div></div>';
  }

  function pintarDetalle(i) {
    var r = resultados[i];
    var det = document.getElementById('ayudaDetail');
    if (!r) { det.innerHTML = ''; return; }
    det.innerHTML = ''
      + '<h4>' + esc(r.t) + '</h4>'
      + '<div class="sec">' + esc(r.sec) + (r.formato ? ' · ' + esc(r.formato) : '') + '</div>'
      + '<div class="ay-def">' + esc(r.def) + '</div>'
      + '<div class="ay-grid">'
      + campo('Quién la construye', r.construye)
      + campo('De dónde se extrae', r.fuente)
      + campo('Quién la carga', r.carga)
      + campo('Responsable', r.responsable)
      + campo('Formato asociado', r.formato)
      + (r.sin && r.sin.length ? campo('También conocido como', r.sin.join(' · ')) : '')
      + '</div>';
  }

  function navegarTeclado(ev) {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (seleccion < resultados.length - 1) { seleccion++; marcarSel(); }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (seleccion > 0) { seleccion--; marcarSel(); }
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      cerrar();
    } else if (ev.key === 'Escape') {
      cerrar();
    }
  }

  /* ---------- abrir / cerrar ---------- */
  function abrir(consulta) {
    inyectarCSS();
    construir();
    document.getElementById('ayudaOv').classList.add('on');
    document.getElementById('ayudaWin').classList.add('on');
    var q = document.getElementById('ayudaQ');
    var mostrar = function () {
      if (typeof consulta === 'string' && consulta.trim()) {
        q.value = consulta;
        filtrar(consulta);
      } else {
        q.value = '';
        filtrar('');
      }
      q.focus();
      q.select && q.select();
    };
    cargarIndice(mostrar);
  }

  function cerrar() {
    var ov = document.getElementById('ayudaOv');
    var win = document.getElementById('ayudaWin');
    if (ov) ov.classList.remove('on');
    if (win) win.classList.remove('on');
  }

  function alternar() {
    var win = document.getElementById('ayudaWin');
    if (win && win.classList.contains('on')) cerrar(); else abrir();
  }

  /* ---------- boton flotante ---------- */
  function boton() {
    if (document.getElementById('ayudaBtn')) return;
    /* Con shell, la Ayuda vive en la topbar (botón nativo #gestionAyudaBtn).
       Dibujar además el flotante duplicaría el acceso y taparía contenido. */
    if (window.APP_SHELL || document.querySelector('.gestion-top')) return;
    var b = document.createElement('button');
    b.id = 'ayudaBtn';
    b.className = 'ay-btn';
    b.type = 'button';
    b.title = 'Ayuda y definiciones (F1)';
    b.innerHTML = '<span>?</span><span>Ayuda</span>';
    b.addEventListener('click', function () { abrir(); });
    document.body.appendChild(b);
  }

  /* ---------- atajos de teclado ---------- */
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'F1') { ev.preventDefault(); alternar(); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.altKey && (ev.key === 'a' || ev.key === 'A')) {
      ev.preventDefault(); alternar();
    }
  });

  /* ---------- inicializacion ---------- */
  function init() {
    inyectarCSS();
    boton();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.AYUDA = {
    abrir: abrir, cerrar: cerrar, alternar: alternar,
    buscar: function (q) { abrir(q); },
    version: '6.1.0'
  };
})();
