/* ============================================================================
   adopcion_ux.js — Capa de adopción global · Plataforma PGE V6.1
   ----------------------------------------------------------------------------
   Se carga en TODAS las interfaces desde `assets/config.js` (función cargarUX)
   sin editar los HTML de las vistas. Aporta:

     1. Banner de novedades, discreto y descartable (una vez por versión).
     2. Guía de primeros pasos con progreso persistente.
     3. Ayuda contextual no intrusiva (panel, nunca modal ni automático).
     4. Barra de progreso global que escucha `fetch` (estado de carga).
     5. Estados vacíos reconocidos de forma automática (solo si no había clase).
     6. Microanimaciones de entrada para contenido dinámico.
     7. Integración con el shell (botón «Guía» y entradas del menú de usuario)
        y lanzador flotante para las vistas sin shell.

   Reglas de diseño (documentadas en docs/160_Diseno_Global.md):
     · Nada se abre solo de forma bloqueante: el banner espera a que el usuario
       esté inactivo y se cierra con un clic; los paneles solo se abren a
       petición del usuario.
     · Nada captura el foco al cargar la página.
     · Todo se construye con createElement/textContent (sin HTML inline ni
       manejadores en atributos): compatible con la CSP estricta.
     · Respeta prefers-reduced-motion y no anima nada que ya estaba pintado.
     · Sin dependencias: no necesita interfaz.js, shell.js ni frameworks.
   ============================================================================ */
(function (window, document) {
  'use strict';
  if (window.APP_UX) return;

  /* ------------------------------------------------------------------
     CONSTANTES
     ------------------------------------------------------------------ */
  var VERSION = (window.APP_VERSION || '6.1.0');
  var CAPA = 'ux-global-v51';
  var CLAVE_NOV = 'gestion_ux_novedades';        /* versión del banner ya vista */
  var CLAVE_PASOS = 'gestion_ux_guia_pasos';     /* ids de pasos completados */
  var CLAVE_GUIA_VISTA = 'gestion_ux_guia_vista';/* la guía ya se abrió alguna vez */
  var CLAVE_SILENCIO = 'gestion_ux_silenciar';    /* el usuario silenció los avisos */
  var RETRASO_BANNER = 2200;                 /* ms de inactividad antes de asomar */
  var ICONO = '📘';

  /* Contenido del banner. Una entrada por versión de la capa. */
  var NOVEDADES = {
    id: CAPA,
    titulo: 'Novedades de esta versión',
    intro: 'La interfaz estrena una capa común de diseño y acompañamiento.',
    puntos: [
      'Tarjetas, tablas y pestañas con un acabado más claro y uniforme.',
      'Estados vacíos y de carga legibles, sin pantallas en blanco.',
      'Guía de primeros pasos y ayuda contextual en todas las pantallas.',
      'Microanimaciones suaves, con opción de movimiento reducido.'
    ],
    accion: 'Ver la guía'
  };

  /* Pasos de la guía. `url` es opcional; se resuelve relativa a la raíz. */
  var PASOS = [
    { id: 'shell', tit: 'Recorre el menú lateral',
      des: 'Agrupa todo el producto; el ítem activo se marca solo.',
      url: '/inicio.html', urlTxt: 'Ir a Inicio' },
    { id: 'buscar', tit: 'Busca desde cualquier pantalla',
      des: 'Ctrl + K abre la paleta de comandos y el buscador global.',
      url: '', urlTxt: '' },
    { id: 'preferencias', tit: 'Ajusta idioma, tema y densidad',
      des: 'Tus preferencias se guardan y se aplican a todo el producto.',
      url: '/configuracion.html', urlTxt: 'Abrir Configuración' },
    { id: 'ayuda', tit: 'Pide ayuda sin salir de la vista',
      des: 'F1 abre la ayuda y las definiciones; «?» muestra los atajos.',
      url: '/ayuda', urlTxt: 'Abrir Ayuda' },
    { id: 'trabajo', tit: 'Empieza por tu trabajo diario',
      des: 'Mi trabajo reúne pendientes, riesgos y avances de tu cartera.',
      url: '/mi_trabajo.html', urlTxt: 'Ir a Mi trabajo' }
  ];

  /* Pistas por módulo para la ayuda contextual. */
  var AYUDA_MODULOS = {
    inicio: ['El tablero resume el estado de la cartera y los avisos del día.',
             'Los indicadores son accesibles: cada tarjeta enlaza a su detalle.'],
    mi_trabajo: ['Aquí se concentran tus tareas, riesgos y solicitudes asignadas.',
                 'Los filtros por estado y fecha se conservan al volver.'],
    portal: ['La matriz de gobierno reúne compuertas y entregables por proceso.',
             'Puedes abrir el detalle de una compuerta con Enter sobre la fila.'],
    portafolio: ['El catálogo prioriza proyectos por valor, riesgo y capacidad.',
                 'El buscador de la barra superior filtra cualquier vista.'],
    cronograma: ['El cronograma se opera con teclado: Enter edita, N crea tarea.',
                 'Atajos: flechas para recorrer filas y Ctrl + flechas para reordenar.'],
    gantt: ['El Gantt y su tabla comparten selección: lo que eliges en uno se ve en el otro.',
            'Las dependencias se editan desde el menú contextual de la tarea.'],
    riesgos: ['El registro F05 clasifica riesgos por probabilidad e impacto.',
              'El riesgo cuantitativo de cartera vive en la sección de gestión.'],
    estrategia: ['El mapa estratégico conecta objetivos, iniciativas y KPIs.',
                 'Versiones y escenarios permiten comparar el plan vigente.'],
    configuracion: ['Los cambios de idioma, tema, densidad y formatos se aplican al instante.',
                    '«Restablecer» vuelve a los valores por defecto del producto.'],
    ayuda: ['La ayuda agrupa definiciones y procesos sin salir de la aplicación.',
            'F1 o Ctrl + Alt + A abre y cierra este panel en cualquier vista.'],
    admin: ['Estas consolas concentran usuarios, perfiles, integraciones e IA.',
            'Los cambios sensibles quedan registrados en la bitácora del sistema.']
  };

  /* ------------------------------------------------------------------
     UTILIDADES SEGURAS
     ------------------------------------------------------------------ */
  function leer(clave, defecto) {
    try {
      var v = window.localStorage.getItem(clave);
      if (v === null || v === undefined) return defecto;
      return JSON.parse(v);
    } catch (e) { return defecto; }
  }
  function guardar(clave, valor) {
    try { window.localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) {}
  }
  function borrarClave(clave) {
    try { window.localStorage.removeItem(clave); } catch (e) {}
  }
  function crear(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto !== undefined && texto !== null) n.textContent = String(texto);
    return n;
  }
  function atributo(n, k, v) { if (n && v !== undefined && v !== null) n.setAttribute(k, String(v)); return n; }
  function quitar(n) { if (n && n.parentNode) n.parentNode.removeChild(n); }
  function esTexto(s) { return s === null || s === undefined ? '' : String(s).trim(); }
  function redirigir(url) {
    try { window.location.href = url; return true; } catch (e) { return false; }
  }
  function rutaActual() {
    return String((window.location && window.location.pathname) || '/').toLowerCase();
  }
  function enLogin() { return /\/login(\.html)?$/.test(rutaActual()); }
  function enManual() { return /^\/manual(\/|$)/.test(rutaActual()); }
  function hayShell() { return !!document.querySelector('.gestion-top'); }
  function movimientoReducido() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }
  function dialogoAbierto() {
    try {
      if (document.querySelector('dialog[open]')) return true;
      var modales = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      for (var i = 0; i < modales.length; i++) {
        var m = modales[i];
        if (m === panelGuia || m === panelAyuda) continue;
        var estilo = window.getComputedStyle ? window.getComputedStyle(m) : null;
        if (estilo && estilo.display !== 'none' && estilo.visibility !== 'hidden') return true;
      }
    } catch (e) {}
    return false;
  }
  function esCampo(el) {
    if (!el) return false;
    var tag = String(el.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (el.isContentEditable) return true;
    return false;
  }

  /* Anuncio para lectores de pantalla (una sola región viva y educada). */
  var regionViva = null;
  function anunciar(msg) {
    try {
      var region = asegurarRegionViva();
      if (!region) return;
      region.textContent = '';
      window.setTimeout(function () { region.textContent = String(msg || ''); }, 30);
    } catch (e) {}
  }

  /* ------------------------------------------------------------------
      ESTADO DEL MÓDULO
     ------------------------------------------------------------------ */
  var montado = false;
  var banner = null;
  var panelGuia = null;
  var panelAyuda = null;
  var fab = null;
  var barraProgreso = null;
  var temporizadorBanner = null;
  var temporizadorCierre = null;
  var escuchaInactividad = false;
  var bannerYaAsomado = false;   /* evita reasomar en la misma carga */
  var focoPrevio = null;
  var entradaProcesada = false;

  function pasoHecho(id) {
    var lista = leer(CLAVE_PASOS, []);
    return !!(lista && lista.indexOf && lista.indexOf(id) !== -1);
  }
  function marcarPaso(id, hecho) {
    var lista = leer(CLAVE_PASOS, []);
    if (!lista || typeof lista.push !== 'function') lista = [];
    var i = lista.indexOf(id);
    if (hecho && i === -1) lista.push(id);
    if (!hecho && i !== -1) lista.splice(i, 1);
    guardar(CLAVE_PASOS, lista);
    pintarProgresoGuia();
  }
  function progreso() {
    var hechos = 0;
    for (var i = 0; i < PASOS.length; i++) if (pasoHecho(PASOS[i].id)) hechos++;
    return { hechos: hechos, total: PASOS.length };
  }

  /* ------------------------------------------------------------------
     BARRA DE PROGRESO GLOBAL (estado de carga)
     Envuelve window.fetch sin cambiar su contrato: se devuelve la misma
     promesa original y solo se añaden efectos visuales.
     ------------------------------------------------------------------ */
  function asegurarBarra() {
    if (barraProgreso || !document.body) return barraProgreso;
    barraProgreso = crear('div', 'uxm-progreso');
    atributo(barraProgreso, 'aria-hidden', 'true');
    document.body.appendChild(barraProgreso);
    return barraProgreso;
  }
  function envolverFetch() {
    if (!window.fetch || window.fetch.__gestionUx) return;
    var original = window.fetch;
    var pendientes = 0;
    var mostrar = null;
    var ocultar = null;
    var envuelto = function (recurso, opciones) {
      var promesa;
      try {
        promesa = original.call(window, recurso, opciones);
      } catch (e) {
        return original.call(window, recurso, opciones);
      }
      var url = '';
      try { url = String((recurso && recurso.url) || recurso || ''); } catch (e) {}
      /* Los informes de CSP y las sondas de límites no deben mostrar progreso. */
      if (/\/api\/(csp|observabilidad)\//.test(url)) return promesa;
      pendientes++;
      if (!mostrar) {
        mostrar = window.setTimeout(function () {
          mostrar = null;
          var b = asegurarBarra();
          if (b) { b.setAttribute('data-activo', '1'); }
        }, 220);
      }
      var cerrar = function () {
        pendientes = Math.max(0, pendientes - 1);
        if (pendientes > 0) return;
        if (mostrar) { window.clearTimeout(mostrar); mostrar = null; }
        if (ocultar) window.clearTimeout(ocultar);
        ocultar = window.setTimeout(function () {
          ocultar = null;
          if (barraProgreso) barraProgreso.removeAttribute('data-activo');
        }, 160);
      };
      promesa.then(cerrar, cerrar);
      return promesa;
    };
    envuelto.__gestionUx = true;
    try { window.fetch = envuelto; } catch (e) {}
  }

  /* ------------------------------------------------------------------
     ESTADOS VACÍOS AUTOMÁTICOS
     El producto ya usa .ux-empty / .empty / .vacio. Cuando una vista pinta
     el vacío como texto dentro de una celda o párrafo, se marca con
     data-uxm-vacio para que la capa CSS lo presente igual que el resto.
     Solo se aplica en vistas de producto (con shell), nunca en el manual.
     ------------------------------------------------------------------ */
  var RE_VACIO = /^(sin datos|sin resultados|sin registros|sin informaci[oó]n|no hay |no hay datos|no se encontr|no existen|nada que mostrar|a[uú]n no hay)/i;
  function marcarVacios() {
    if (!document.body || !hayShell() || enManual()) return 0;
    var candidatos = document.querySelectorAll('main td[colspan], main p, main div.vacio, main .sin-datos');
    var marcados = 0;
    for (var i = 0; i < candidatos.length && marcados < 60; i++) {
      var el = candidatos[i];
      if (el.hasAttribute('data-uxm-vacio')) continue;
      if (el.getAttribute('data-uxm-no-vacio') === '1') continue;
      if (el.closest && el.closest('.uxm-panel, .uxm-banner, .uxm-fab, dialog, .manual')) continue;
      var t = esTexto(el.textContent);
      if (!t || t.length > 160) continue;
      /* solo si el propio nodo tiene texto directo reconocible */
      if (!RE_VACIO.test(t)) continue;
      var hijos = el.children ? el.children.length : 0;
      if (tagEs(el, 'DIV') && hijos > 1) continue;
      atributo(el, 'data-uxm-vacio', '1');
      marcados++;
    }
    return marcados;
  }
  function tagEs(el, tag) { return String((el && el.tagName) || '').toUpperCase() === tag; }

  /* ------------------------------------------------------------------
     MICROANIMACIONES DE CONTENIDO NUEVO
      Solo marca nodos añadidos DESPUÉS del montaje (no reanima lo ya pintado).
     ------------------------------------------------------------------ */
  var observadorEntrada = null;
  var pendienteEntrada = false;
  function marcarEntrada(nodos) {
    if (movimientoReducido()) return;
    var limite = 12;
    for (var i = 0; i < nodos.length && limite > 0; i++) {
      var n = nodos[i];
      if (!n || n.nodeType !== 1) continue;
      if (n.classList && (n.classList.contains('uxm-banner') || n.classList.contains('uxm-panel'))) continue;
      var objetivos = [];
      if (n.matches && n.matches('.card, .amp-card, .kpi, .ux-card, .gestion-card-selector')) {
        objetivos.push(n);
      } else if (n.querySelectorAll) {
        var dentro = n.querySelectorAll('.card, .amp-card, .kpi, .ux-card');
        for (var j = 0; j < dentro.length && j < 4; j++) objetivos.push(dentro[j]);
      }
      for (var k = 0; k < objetivos.length && limite > 0; k++) {
        var o = objetivos[k];
        if (o.__uxmEntra) continue;
        o.__uxmEntra = true;
        o.classList.add('uxm-entra');
        limite--;
      }
    }
  }
  function observarEntrada() {
    if (observadorEntrada || typeof window.MutationObserver === 'undefined' || !document.body) return;
    observadorEntrada = new MutationObserver(function (cambios) {
      var nodos = [];
      for (var i = 0; i < cambios.length; i++) {
        for (var j = 0; j < cambios[i].addedNodes.length; j++) {
          nodos.push(cambios[i].addedNodes[j]);
        }
      }
      if (!nodos.length) return;
      if (pendienteEntrada) return;
      pendienteEntrada = true;
      window.setTimeout(function () {
        pendienteEntrada = false;
        marcarEntrada(nodos);
        marcarVacios();
      }, 260);
    });
    try {
      observadorEntrada.observe(document.body, { childList: true, subtree: true });
    } catch (e) { observadorEntrada = null; }
  }

  /* ------------------------------------------------------------------
     REFUERZO ESTRUCTURAL SIN TOCAR LAS PÁGINAS (docs/159)
     Atiende, desde la capa global, los hallazgos que se pueden resolver en
     tiempo de ejecución sin editar los HTML:
       H-01 viewport ............ lo pone config.js antes del primer pintado
       H-02 migas ............... barra global heredada (vistas sin shell)
       H-04 encabezados ......... h1 duplicado o ausente
       H-08 región viva ......... anuncios para lectores de pantalla
       H-09 estructura .......... main, skip-link, scope de th y caption
     Todos los cambios son aditivos: no se mueve ni se reescribe contenido.
     ------------------------------------------------------------------ */
  function esVisible(el) {
    try {
      if (!el) return false;
      var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
      return !!(el.getClientRects && el.getClientRects().length);
    } catch (e) { return false; }
  }

  function limpiarTitulo(texto) {
    return esTexto(texto)
      .replace(/\s*[—|·-]\s*PLATAFORMA.*$/i, '')
      .replace(/^Aplicativo PLATAFORMA[^—|·-]*[—|·-]\s*/i, '')
      .trim();
  }
  function tituloVisible() {
    var h1s = document.querySelectorAll('h1');
    for (var i = 0; i < h1s.length; i++) {
      if (!esVisible(h1s[i])) continue;
      var t = esTexto(h1s[i].textContent);
      if (t) return t;
    }
    var now = document.querySelector('.gestion-crumbs .now');
    if (now) return esTexto(now.textContent);
    return limpiarTitulo(document.title);
  }
  function moduloDeArchivo() {
    var ruta = rutaActual();
    var archivo = (ruta.split('/').pop() || '').replace('.html', '');
    if (ruta.indexOf('/gestion/') !== -1) return 'Gestión de Proyectos';
    if (archivo.indexOf('admin_') === 0) return 'Administración';
    if (archivo === 'agentes_ia' || archivo === 'v5_datos' ||
        archivo === 'asistente' || archivo === 'mi_asistente') return 'Sistema';
    if (archivo === 'caso_negocio' || archivo === 'maestros') return 'Portafolio de Proyectos';
    if (archivo === 'ayuda') return 'Soporte';
    return 'Gobierno Oficina';
  }

  /* H-02 · migas en las 12 vistas que solo tienen la barra global heredada.
     Se insertan dentro de #ngBarra (que ya es fija): no hay salto de layout. */
  function migasHeredadas() {
    if (hayShell() || enManual()) return false;
    var barra = document.getElementById('ngBarra');
    if (!barra || barra.querySelector('.uxm-migas-ng')) return false;
    var titulo = tituloVisible();
    if (!titulo) return false;
    var cont = crear('div', 'uxm-migas-ng');
    cont.setAttribute('role', 'group');
    atributo(cont, 'aria-label', 'Ubicación');
    var ini = crear('a', 'uxm-migas-ng__a', 'Inicio');
    ini.href = '/inicio.html';
    var sep1 = crear('span', 'uxm-migas-ng__sep', '/');
    atributo(sep1, 'aria-hidden', 'true');
    var mod = crear('span', 'uxm-migas-ng__mod', moduloDeArchivo());
    var sep2 = crear('span', 'uxm-migas-ng__sep', '/');
    atributo(sep2, 'aria-hidden', 'true');
    var act = crear('strong', 'uxm-migas-ng__act', titulo);
    act.title = titulo;
    cont.appendChild(ini);
    cont.appendChild(sep1);
    cont.appendChild(mod);
    cont.appendChild(sep2);
    cont.appendChild(act);
    var logo = barra.querySelector('.ng-logo') || barra.querySelector('#ngVolver');
    if (logo && logo.parentNode === barra) barra.insertBefore(cont, logo.nextSibling);
    else barra.insertBefore(cont, barra.firstChild);
    return true;
  }

  /* H-04 · jerarquía de encabezados: oculta del árbol de accesibilidad los
     h1 duplicados (el texto sigue visible) y crea un h1 solo-lector si la
     vista no declara ninguno. */
  function ajustarEncabezados() {
    var h1s = document.querySelectorAll('h1');
    var visibles = [];
    for (var i = 0; i < h1s.length; i++) {
      if (esVisible(h1s[i])) visibles.push(h1s[i]);
    }
    if (visibles.length > 1) {
      for (var j = 1; j < visibles.length; j++) {
        if (visibles[j].getAttribute('aria-hidden') === 'true') continue;
        visibles[j].setAttribute('aria-hidden', 'true');
        visibles[j].setAttribute('data-uxm-h1-duplicado', '1');
      }
      return 'duplicado';
    }
    if (visibles.length === 0) {
      if (document.getElementById('uxm-h1')) return 'existente';
      var principal = document.querySelector('main, [role="main"]') || document.body;
      if (!principal) return 'sin-destino';
      var t = limpiarTitulo(document.title) || 'Pantalla del producto';
      var h1 = crear('h1', 'uxm-sr', t);
      h1.id = 'uxm-h1';
      principal.insertBefore(h1, principal.firstChild);
      return 'creado';
    }
    return 'correcto';
  }

  /* H-09 · región main cuando la vista no la declara. */
  function asegurarMain() {
    if (document.querySelector('main, [role="main"]')) return false;
    if (enManual() || enLogin()) return false;
    var candidatos = document.querySelectorAll('body > div, body > section, body > article');
    for (var i = 0; i < candidatos.length; i++) {
      var el = candidatos[i];
      if (el.id === 'ngBarra') continue;
      if (el.classList && (el.classList.contains('uxm-banner') ||
                           el.classList.contains('uxm-panel') ||
                           el.classList.contains('ng-bar'))) continue;
      if (el.getAttribute('aria-hidden') === 'true' || !esVisible(el)) continue;
      if (esTexto(el.textContent).length < 120) continue;
      el.setAttribute('role', 'main');
      el.id = el.id || 'uxm-main';
      return true;
    }
    return false;
  }

  /* H-09 · enlace de salto en las vistas que no lo heredan del shell. */
  function agregarSkipLink() {
    if (document.querySelector('a.skip-link, a.gestion-skip, a.uxm-skip')) return false;
    if (enManual() || enLogin()) return false;
    var main = document.querySelector('main, [role="main"]');
    if (!main) return false;
    if (!main.id) main.id = 'uxm-main';
    var a = crear('a', 'uxm-skip', 'Saltar al contenido');
    a.href = '#' + main.id;
    main.setAttribute('tabindex', main.getAttribute('tabindex') || '-1');
    document.body.insertBefore(a, document.body.firstChild);
    return true;
  }

  /* H-09 · scope de encabezados de tabla y caption solo-lector cuando falta. */
  function mejorarTablas() {
    var tablas = document.querySelectorAll('main table, [role="main"] table');
    var mejoradas = 0;
    for (var i = 0; i < tablas.length; i++) {
      var tb = tablas[i];
      if (tb.getAttribute('role') === 'presentation' ||
          tb.getAttribute('aria-hidden') === 'true') continue;
      var ths = tb.querySelectorAll('th');
      for (var j = 0; j < ths.length; j++) {
        if (ths[j].hasAttribute('scope')) continue;
        var enThead = !!(ths[j].closest && ths[j].closest('thead'));
        ths[j].setAttribute('scope', enThead ? 'col' : 'row');
        mejoradas++;
      }
      if (!tb.querySelector('caption') && !tb.getAttribute('aria-label') &&
          !tb.getAttribute('aria-labelledby')) {
        var cap = crear('caption', 'uxm-sr');
        var contenedor = tb.closest ? tb.closest('section, .card, .panel, .amp-card, [role="region"]') : null;
        var titulo = contenedor ? contenedor.querySelector('h1, h2, h3, h4') : null;
        cap.textContent = limpiarTitulo(titulo ? titulo.textContent : '') ||
                          (limpiarTitulo(document.title) + ' · tabla de datos');
        tb.insertBefore(cap, tb.firstChild);
        mejoradas++;
      }
    }
    return mejoradas;
  }

  /* H-08 · región viva única para los anuncios de la capa. */
  function asegurarRegionViva() {
    if (regionViva) return regionViva;
    try {
      regionViva = document.createElement('div');
      regionViva.id = 'gestionUxVivo';
      regionViva.className = 'uxm-sr';
      regionViva.setAttribute('role', 'status');
      regionViva.setAttribute('aria-live', 'polite');
      regionViva.setAttribute('aria-atomic', 'true');
      document.body.appendChild(regionViva);
    } catch (e) { regionViva = null; }
    return regionViva;
  }

  function refuerzoEstructural() {
    if (enManual()) return null;
    asegurarMain();
    agregarSkipLink();
    var h1 = ajustarEncabezados();
    var tablas = mejorarTablas();
    var migas = migasHeredadas();
    asegurarRegionViva();
    return { h1: h1, tablas: tablas, migas: migas, regionViva: !!regionViva };
  }

  /* ------------------------------------------------------------------
     BANNER DE NOVEDADES
     ------------------------------------------------------------------ */
  function construirBanner() {
    if (banner) return banner;
    banner = crear('section', 'uxm-banner');
    banner.id = 'gestionUxBanner';
    atributo(banner, 'hidden', '');
    banner.setAttribute('aria-labelledby', 'gestionUxBannerTit');
    banner.setAttribute('role', 'region');

    var cab = crear('div', 'uxm-banner__cab');
    var ico = crear('span', 'uxm-banner__ico', '🎉');
    atributo(ico, 'aria-hidden', 'true');
    var tit = crear('h2', 'uxm-banner__tit', NOVEDADES.titulo);
    tit.id = 'gestionUxBannerTit';
    var x = crear('button', 'uxm-banner__x', '✕');
    x.type = 'button';
    atributo(x, 'aria-label', 'Cerrar novedades');
    x.addEventListener('click', function () { cerrarNovedades(true); });
    cab.appendChild(ico); cab.appendChild(tit); cab.appendChild(x);

    var cuerpo = crear('div', 'uxm-banner__cuerpo');
    var txt = crear('p', 'uxm-banner__txt', NOVEDADES.intro);
    var lista = crear('ul', 'uxm-banner__lista');
    for (var i = 0; i < NOVEDADES.puntos.length; i++) {
      lista.appendChild(crear('li', '', NOVEDADES.puntos[i]));
    }
    var acc = crear('div', 'uxm-banner__acc');
    var ver = crear('button', 'uxm-btn uxm-btn--pri', NOVEDADES.accion);
    ver.type = 'button';
    ver.addEventListener('click', function () {
      cerrarNovedades(true);
      abrirGuia();
    });
    var ok = crear('button', 'uxm-btn', 'Entendido');
    ok.type = 'button';
    ok.addEventListener('click', function () { cerrarNovedades(true); });
    acc.appendChild(ver); acc.appendChild(ok);

    cuerpo.appendChild(txt);
    cuerpo.appendChild(lista);
    cuerpo.appendChild(acc);
    banner.appendChild(cab);
    banner.appendChild(cuerpo);

    banner.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.stopPropagation(); cerrarNovedades(true); }
    });
    document.body.appendChild(banner);
    return banner;
  }

  function novedadesVistas() {
    return leer(CLAVE_NOV, '') === NOVEDADES.id;
  }
  function marcarNovedadesVistas() { guardar(CLAVE_NOV, NOVEDADES.id); }

  function mostrarNovedades(forzar) {
    if (!document.body || enLogin() || enManual()) return false;
    if (forzar !== true && (novedadesVistas() || leer(CLAVE_SILENCIO, false) === true)) return false;
    /* En móvil el banner no se asoma solo: ocuparía media pantalla. Sigue
       disponible desde el menú y desde el botón de la guía. */
    if (forzar !== true && (window.innerWidth || 1024) < 640) return false;
    if (dialogoAbierto()) return false;
    construirBanner();
    banner.removeAttribute('hidden');
    bannerYaAsomado = true;
    /* El banner no se queda para siempre: si nadie lo atiende se retira solo.
       No se marca como visto para que pueda reaparecer en otra visita. */
    if (temporizadorCierre) window.clearTimeout(temporizadorCierre);
    temporizadorCierre = window.setTimeout(function () {
      temporizadorCierre = null;
      cerrarNovedades(false);
    }, 30000);
    /* el banner nunca roba el foco; se anuncia de forma educada */
    anunciar(NOVEDADES.titulo + '. ' + NOVEDADES.intro);
    return true;
  }
  function cerrarNovedades(recordar) {
    if (recordar === undefined) recordar = true;
    if (temporizadorCierre) { window.clearTimeout(temporizadorCierre); temporizadorCierre = null; }
    if (banner) banner.setAttribute('hidden', '');
    if (recordar) marcarNovedadesVistas();
  }

  /* El banner aparece solo cuando la persona lleva un instante sin interactuar,
     así no interrumpe una tarea en curso ni aparece encima de lo que se está
     leyendo o rellenando. En cuanto vuelve a interactuar, se retira. */
  function programarBanner() {
    if (temporizadorBanner) window.clearTimeout(temporizadorBanner);
    if (enLogin() || enManual() || bannerYaAsomado || novedadesVistas() ||
        leer(CLAVE_SILENCIO, false) === true) return;
    temporizadorBanner = window.setTimeout(function () {
      temporizadorBanner = null;
      mostrarNovedades(false);
    }, RETRASO_BANNER);
    if (!escuchaInactividad) {
      escuchaInactividad = true;
      var reiniciar = function (ev) {
        var visible = !!(banner && !banner.hasAttribute('hidden'));
        if (visible) {
          /* Los clics/teclas dentro del banner no lo cierran: son suyos. */
          if (ev && ev.target && banner.contains(ev.target)) return;
          /* el usuario volvió a trabajar: el aviso se aparta sin marcarse como
             visto, y no se vuelve a asomar en esta carga */
          cerrarNovedades(false);
          return;
        }
        if (!temporizadorBanner) return;
        programarBanner();
      };
      ['pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart'].forEach(function (evt) {
        window.addEventListener(evt, reiniciar, { passive: true, once: false });
      });
    }
  }

  /* ------------------------------------------------------------------
     GUÍA DE PRIMEROS PASOS
     ------------------------------------------------------------------ */
  function construirGuia() {
    if (panelGuia) return panelGuia;
    panelGuia = crear('section', 'uxm-panel');
    panelGuia.id = 'gestionUxGuia';
    atributo(panelGuia, 'hidden', '');
    atributo(panelGuia, 'role', 'dialog');
    atributo(panelGuia, 'aria-labelledby', 'gestionUxGuiaTit');
    atributo(panelGuia, 'tabindex', '-1');

    var cab = crear('div', 'uxm-panel__cab');
    var ico = crear('span', 'uxm-panel__ico', ICONO);
    atributo(ico, 'aria-hidden', 'true');
    var tit = crear('h2', 'uxm-panel__tit', 'Primeros pasos');
    tit.id = 'gestionUxGuiaTit';
    var x = crear('button', 'uxm-panel__x', '✕');
    x.type = 'button';
    atributo(x, 'aria-label', 'Cerrar la guía de primeros pasos');
    x.addEventListener('click', function () { cerrarGuia(); });
    cab.appendChild(ico); cab.appendChild(tit); cab.appendChild(x);

    var cuerpo = crear('div', 'uxm-panel__cuerpo');
    cuerpo.id = 'gestionUxGuiaCuerpo';
    var intro = crear('p', 'uxm-panel__ayuda',
      'Cinco pasos para sacar provecho del producto. Puedes marcar tu avance; se guarda en este equipo.');
    var prog = crear('div', 'uxm-progreso-guia');
    prog.id = 'gestionUxGuiaProgreso';
    prog.appendChild(crear('div', 'uxm-progreso-guia__barra')).appendChild(crear('i', ''));
    prog.appendChild(crear('span', 'uxm-progreso-guia__txt', ''));
    cuerpo.appendChild(intro);
    cuerpo.appendChild(prog);

    for (var i = 0; i < PASOS.length; i++) {
      cuerpo.appendChild(construirPaso(PASOS[i], i));
    }

    var pie = crear('div', 'uxm-panel__pie');
    var ayuda = crear('button', 'uxm-btn uxm-btn--texto', '❔ Ayuda de esta pantalla');
    ayuda.type = 'button';
    ayuda.addEventListener('click', function () { abrirAyuda(); });
    var cerrar = crear('button', 'uxm-btn', 'Cerrar');
    cerrar.type = 'button';
    cerrar.addEventListener('click', function () { cerrarGuia(); });
    pie.appendChild(ayuda);
    pie.appendChild(cerrar);

    panelGuia.appendChild(cab);
    panelGuia.appendChild(cuerpo);
    panelGuia.appendChild(pie);
    document.body.appendChild(panelGuia);

    panelGuia.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.stopPropagation(); cerrarGuia(); }
    });
    pintarProgresoGuia();
    return panelGuia;
  }

  function construirPaso(paso, indice) {
    var fila = crear('div', 'uxm-paso');
    fila.setAttribute('data-paso', paso.id);
    var check = crear('button', 'uxm-paso__check', '✓');
    check.type = 'button';
    var hecho = pasoHecho(paso.id);
    atributo(check, 'aria-pressed', hecho ? 'true' : 'false');
    atributo(check, 'aria-label', (hecho ? 'Desmarcar' : 'Marcar') + ' el paso: ' + paso.tit);
    check.addEventListener('click', function () {
      var nuevo = check.getAttribute('aria-pressed') !== 'true';
      atributo(check, 'aria-pressed', nuevo ? 'true' : 'false');
      atributo(check, 'aria-label', (nuevo ? 'Desmarcar' : 'Marcar') + ' el paso: ' + paso.tit);
      marcarPaso(paso.id, nuevo);
      var est = progreso();
      anunciar(est.hechos + ' de ' + est.total + ' pasos completados.');
    });
    var txt = crear('div', 'uxm-paso__txt');
    var t = crear('span', 'uxm-paso__tit', (indice + 1) + '. ' + paso.tit);
    var d = crear('span', 'uxm-paso__des', paso.des);
    txt.appendChild(t); txt.appendChild(d);
    if (paso.url) {
      var a = crear('a', 'uxm-paso__ir', paso.urlTxt + ' →');
      a.href = paso.url;
      txt.appendChild(a);
    }
    fila.appendChild(check);
    fila.appendChild(txt);
    return fila;
  }

  function pintarProgresoGuia() {
    var cont = document.getElementById('gestionUxGuiaProgreso');
    if (!cont) return;
    var est = progreso();
    var pct = est.total ? Math.round((est.hechos / est.total) * 100) : 0;
    var barra = cont.querySelector('.uxm-progreso-guia__barra > i');
    if (barra) barra.style.width = pct + '%';
    var txt = cont.querySelector('.uxm-progreso-guia__txt');
    if (txt) txt.textContent = est.hechos + ' de ' + est.total + ' pasos · ' + pct + ' %';
    var filas = cont.parentNode ? cont.parentNode.querySelectorAll('.uxm-paso') : [];
    for (var i = 0; i < filas.length; i++) {
      var id = filas[i].getAttribute('data-paso');
      var check = filas[i].querySelector('.uxm-paso__check');
      if (check) atributo(check, 'aria-pressed', pasoHecho(id) ? 'true' : 'false');
    }
  }

  function abrirGuia() {
    if (!document.body) return false;
    construirGuia();
    cerrarAyuda();
    cerrarNovedades(true);
    focoPrevio = document.activeElement;
    panelGuia.removeAttribute('hidden');
    guardar(CLAVE_GUIA_VISTA, true);
    actualizarBotones();
    try { panelGuia.focus({ preventScroll: true }); } catch (e) { try { panelGuia.focus(); } catch (e2) {} }
    return true;
  }
  function cerrarGuia(devolverFoco) {
    if (!panelGuia || panelGuia.hasAttribute('hidden')) return false;
    panelGuia.setAttribute('hidden', '');
    actualizarBotones();
    if (devolverFoco !== false) devolverFocoA(focoPrevio);
    return true;
  }

  /* ------------------------------------------------------------------
     AYUDA CONTEXTUAL (no intrusiva)
     ------------------------------------------------------------------ */
  function moduloDePagina() {
    var ruta = rutaActual();
    var claves = Object.keys(AYUDA_MODULOS);
    for (var i = 0; i < claves.length; i++) {
      if (ruta.indexOf('/' + claves[i]) !== -1) return claves[i];
    }
    if (ruta.indexOf('/admin') !== -1) return 'admin';
    if (ruta.indexOf('/gestion/') !== -1) return 'gestion';
    return 'inicio';
  }
  function tituloDePagina() {
    var el = document.querySelector('.gestion-crumbs .now, h1');
    var t = el ? esTexto(el.textContent) : '';
    return t || esTexto(document.title) || 'esta pantalla';
  }
  function pistasDePagina() {
    var mod = moduloDePagina();
    if (AYUDA_MODULOS[mod]) return AYUDA_MODULOS[mod];
    if (mod === 'gestion') {
      return ['Esta área agrupa la ejecución: proyectos, cronograma, recursos y costos.',
              'La barra de pestañas cambia de área sin perder tu sesión.'];
    }
    return ['Usa la barra superior para buscar, cambiar el tema o abrir el asistente.',
            'F1 abre la ayuda completa y «?» muestra los atajos de teclado.'];
  }

  function construirAyuda() {
    if (panelAyuda) return panelAyuda;
    panelAyuda = crear('section', 'uxm-panel');
    panelAyuda.id = 'gestionUxAyuda';
    atributo(panelAyuda, 'hidden', '');
    atributo(panelAyuda, 'role', 'dialog');
    atributo(panelAyuda, 'aria-labelledby', 'gestionUxAyudaTit');
    atributo(panelAyuda, 'tabindex', '-1');

    var cab = crear('div', 'uxm-panel__cab');
    var ico = crear('span', 'uxm-panel__ico', '❔');
    atributo(ico, 'aria-hidden', 'true');
    var tit = crear('h2', 'uxm-panel__tit', 'Ayuda rápida');
    tit.id = 'gestionUxAyudaTit';
    var x = crear('button', 'uxm-panel__x', '✕');
    x.type = 'button';
    atributo(x, 'aria-label', 'Cerrar la ayuda rápida');
    x.addEventListener('click', function () { cerrarAyuda(); });
    cab.appendChild(ico); cab.appendChild(tit); cab.appendChild(x);

    var cuerpo = crear('div', 'uxm-panel__cuerpo');
    cuerpo.id = 'gestionUxAyudaCuerpo';

    var pie = crear('div', 'uxm-panel__pie');
    var completa = crear('a', 'uxm-btn uxm-btn--texto', 'Abrir Ayuda completa');
    completa.href = '/ayuda';
    var manual = crear('a', 'uxm-btn uxm-btn--texto', 'Manual web');
    manual.href = '/manual/';
    var nov = crear('button', 'uxm-btn', 'Novedades');
    nov.type = 'button';
    nov.addEventListener('click', function () {
      cerrarAyuda();
      mostrarNovedades(true);
    });
    pie.appendChild(completa);
    pie.appendChild(manual);
    pie.appendChild(nov);

    panelAyuda.appendChild(cab);
    panelAyuda.appendChild(cuerpo);
    panelAyuda.appendChild(pie);
    document.body.appendChild(panelAyuda);

    panelAyuda.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.stopPropagation(); cerrarAyuda(); }
    });
    return panelAyuda;
  }

  function pintarAyuda() {
    construirAyuda();
    var cuerpo = document.getElementById('gestionUxAyudaCuerpo');
    if (!cuerpo) return;
    while (cuerpo.firstChild) cuerpo.removeChild(cuerpo.firstChild);
    var intro = crear('p', 'uxm-panel__ayuda',
      'Estás en «' + tituloDePagina() + '». Esto es lo que más se usa aquí:');
    var lista = crear('ul', 'uxm-ayuda-lista');
    var pistas = pistasDePagina();
    for (var i = 0; i < pistas.length; i++) {
      var li = crear('li');
      li.appendChild(crear('span', 'uxm-ico', '💡'));
      var txt = crear('span');
      txt.textContent = pistas[i];
      li.appendChild(txt);
      lista.appendChild(li);
    }
    var atajos = [
      ['Ctrl', 'K', 'Buscar en todo el producto'],
      ['F1', '', 'Ayuda y definiciones'],
      ['?', '', 'Atajos de teclado'],
      ['Alt', 'G', 'Abrir esta guía de primeros pasos'],
      ['Alt', 'N', 'Ver las novedades de la versión']
    ];
    var bloque = crear('div');
    bloque.style.marginTop = '10px';
    var sub = crear('p', 'uxm-panel__ayuda', 'Atajos que funcionan en cualquier pantalla:');
    sub.style.margin = '0 0 6px';
    bloque.appendChild(sub);
    var ul2 = crear('ul', 'uxm-ayuda-lista');
    for (var j = 0; j < atajos.length; j++) {
      var li2 = crear('li');
      li2.appendChild(crear('span', 'uxm-ico', '⌨'));
      var sp = crear('span');
      sp.appendChild(crear('b', '', atajos[j][2] + ': '));
      sp.appendChild(crear('kbd', 'uxm-kbd', atajos[j][0]));
      if (atajos[j][1]) sp.appendChild(document.createTextNode(' + '));
      if (atajos[j][1]) sp.appendChild(crear('kbd', 'uxm-kbd', atajos[j][1]));
      li2.appendChild(sp);
      ul2.appendChild(li2);
    }
    bloque.appendChild(ul2);

    cuerpo.appendChild(intro);
    cuerpo.appendChild(lista);
    cuerpo.appendChild(bloque);
  }

  function abrirAyuda() {
    if (!document.body) return false;
    pintarAyuda();
    cerrarGuia(false);
    cerrarNovedades(true);
    focoPrevio = document.activeElement;
    panelAyuda.removeAttribute('hidden');
    actualizarBotones();
    try { panelAyuda.focus({ preventScroll: true }); } catch (e) { try { panelAyuda.focus(); } catch (e2) {} }
    return true;
  }
  function cerrarAyuda(devolverFoco) {
    if (!panelAyuda || panelAyuda.hasAttribute('hidden')) return false;
    panelAyuda.setAttribute('hidden', '');
    actualizarBotones();
    if (devolverFoco !== false) devolverFocoA(focoPrevio);
    return true;
  }
  function devolverFocoA(el) {
    try {
      if (el && el.focus && document.documentElement.contains(el)) el.focus({ preventScroll: true });
    } catch (e) {}
  }
  function cerrarTodo() {
    var cerrado = false;
    if (cerrarGuia()) cerrado = true;
    if (cerrarAyuda()) cerrado = true;
    if (banner && !banner.hasAttribute('hidden')) { cerrarNovedades(true); cerrado = true; }
    return cerrado;
  }
  function actualizarBotones() {
    var guiaAbierta = !!(panelGuia && !panelGuia.hasAttribute('hidden'));
    var ayudaAbierta = !!(panelAyuda && !panelAyuda.hasAttribute('hidden'));
    [document.getElementById('gestionUxGuiaBtn'), fab].forEach(function (b) {
      if (!b) return;
      atributo(b, 'aria-expanded', guiaAbierta ? 'true' : 'false');
    });
    var bAyuda = document.getElementById('gestionUxAyudaBtn');
    if (bAyuda) atributo(bAyuda, 'aria-expanded', ayudaAbierta ? 'true' : 'false');
  }

  /* ------------------------------------------------------------------
     LANZADOR FLOTANTE (vistas sin shell: administración, asistentes, manual)
     ------------------------------------------------------------------ */
  function montarFab() {
    if (fab || !document.body || enLogin() || enManual()) return fab;
    if (hayShell()) return null; /* el shell ya tiene su botón */
    fab = crear('button', 'uxm-fab');
    fab.type = 'button';
    fab.id = 'gestionUxFab';
    atributo(fab, 'aria-label', 'Abrir la guía de primeros pasos');
    atributo(fab, 'aria-expanded', 'false');
    var ico = crear('span', 'uxm-fab__ico', ICONO);
    atributo(ico, 'aria-hidden', 'true');
    var txt = crear('span', 'uxm-fab__txt', 'Guía');
    fab.appendChild(ico);
    fab.appendChild(txt);
    if (!novedadesVistas() && leer(CLAVE_SILENCIO, false) !== true) {
      fab.appendChild(crear('span', 'uxm-fab__punto'));
      atributo(fab, 'aria-label', 'Abrir la guía de primeros pasos (hay novedades)');
    }
    fab.addEventListener('click', function () {
      if (panelGuia && !panelGuia.hasAttribute('hidden')) cerrarGuia();
      else abrirGuia();
    });
    document.body.appendChild(fab);
    return fab;
  }
  function quitarFab() { if (fab) { quitar(fab); fab = null; } }

  /* ------------------------------------------------------------------
     INTEGRACIÓN CON EL SHELL
     shell.js llama a APP_UX.integrarShell() al montar la barra superior; si
     adopcion_ux.js llega después, el evento gestion:shell-listo lo reintenta.
     ------------------------------------------------------------------ */
  function integrarShell() {
    if (!document.body || !hayShell()) { montarFab(); return false; }
    quitarFab();
    var act = document.querySelector('.gestion-top-act');
    if (act && !document.getElementById('gestionUxGuiaBtn')) {
      var btn = crear('button', 'gestion-btn', '');
      btn.type = 'button';
      btn.id = 'gestionUxGuiaBtn';
      btn.title = 'Guía de primeros pasos y novedades (Alt + G)';
      atributo(btn, 'aria-label', 'Guía de primeros pasos');
      atributo(btn, 'aria-haspopup', 'dialog');
      atributo(btn, 'aria-expanded', 'false');
      var ico = crear('span', '', ICONO);
      atributo(ico, 'aria-hidden', 'true');
      var lbl = crear('span', 'lbl', ' Guía');
      btn.appendChild(ico);
      btn.appendChild(lbl);
      var tema = document.getElementById('gestionTema');
      if (tema && tema.parentNode === act) act.insertBefore(btn, tema);
      else act.appendChild(btn);
      btn.addEventListener('click', function () {
        if (panelGuia && !panelGuia.hasAttribute('hidden')) cerrarGuia();
        else abrirGuia();
      });
      if (!novedadesVistas() && leer(CLAVE_SILENCIO, false) !== true) {
        btn.appendChild(crear('span', 'uxm-top-punto'));
      }
    }
    var menu = document.getElementById('gestionMenu');
    if (menu && !menu.querySelector('.gestion-ux-entrada')) {
      var ref = menu.querySelector('hr');
      var entradas = [
        { txt: '📘 Guía de primeros pasos', fn: function () { cerrarMenuShell(); abrirGuia(); } },
        { txt: '🔔 Novedades de la versión', fn: function () { cerrarMenuShell(); mostrarNovedades(true); } },
        { txt: '❔ Ayuda rápida de esta pantalla', fn: function () { cerrarMenuShell(); abrirAyuda(); } }
      ];
      for (var i = 0; i < entradas.length; i++) {
        var b = crear('button', 'gestion-ux-entrada', entradas[i].txt);
        b.type = 'button';
        b.setAttribute('role', 'menuitem');
        b.addEventListener('click', entradas[i].fn);
        menu.insertBefore(b, ref || null);
      }
      if (ref) menu.insertBefore(crear('hr'), ref);
    }
    /* El botón de Ayuda nativo del shell abre también la ayuda rápida? No:
       conserva su comportamiento (AYUDA.abrir); aquí solo se añade el atajo. */
    return true;
  }
  function cerrarMenuShell() {
    var menu = document.getElementById('gestionMenu');
    var ubtn = document.getElementById('gestionUserBtn');
    if (menu) menu.classList.remove('on');
    if (ubtn) atributo(ubtn, 'aria-expanded', 'false');
  }

  /* ------------------------------------------------------------------
      ATAJOS GLOBALES DE ADOPCIÓN
     Alt + G guía · Alt + N novedades · Alt + A ayuda rápida.
     No se capturan si el foco está en un campo o dentro de un diálogo.
     ------------------------------------------------------------------ */
  function conectarAtajos() {
    document.addEventListener('keydown', function (ev) {
      if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      if (esCampo(ev.target)) return;
      if (ev.target && ev.target.closest && ev.target.closest('dialog[open], [role="dialog"][aria-modal="true"]')) return;
      var k = String(ev.key || '').toLowerCase();
      if (k === 'g') { ev.preventDefault(); abrirGuia(); }
      else if (k === 'n') { ev.preventDefault(); mostrarNovedades(true); }
      else if (k === 'a') { ev.preventDefault(); abrirAyuda(); }
      else if (k === 'escape') { /* Escape se gestiona en cada panel */ }
    }, false);

    /* Clic fuera de los paneles: se cierran sin robar navegación. */
    document.addEventListener('pointerdown', function (ev) {
      var t = ev.target;
      if (!t) return;
      if (panelGuia && !panelGuia.hasAttribute('hidden') && !panelGuia.contains(t)) {
        var btn = document.getElementById('gestionUxGuiaBtn');
        if (!(btn && btn.contains(t))) cerrarGuia();
      }
      if (panelAyuda && !panelAyuda.hasAttribute('hidden') && !panelAyuda.contains(t)) {
        cerrarAyuda();
      }
    }, true);
  }

  /* ------------------------------------------------------------------
     ARRANQUE
     ------------------------------------------------------------------ */
  function marcarCapa() {
    try {
      document.documentElement.classList.add('uxm-capa');
      document.documentElement.setAttribute('data-uxm', '1');
    } catch (e) {}
  }

  function marcarListo() {
    if (entradaProcesada) return;
    entradaProcesada = true;
    try { document.body.classList.add('uxm-listo'); } catch (e) {}
    window.setTimeout(function () {
      try { document.body.classList.remove('uxm-listo'); } catch (e) {}
    }, 700);
  }

  function iniciar() {
    if (montado) return;
    if (!document.body) return;
    montado = true;
    marcarCapa();
    asegurarBarra();
    envolverFetch();
    marcarVacios();
    refuerzoEstructural();
    observarEntrada();
    integrarShell();
    conectarAtajos();
    programarBanner();
    marcarListo();
    try {
      document.dispatchEvent(new CustomEvent('gestion:ux-listo', {
        detail: { version: VERSION, id: CAPA }
      }));
    } catch (e) {}
  }

  /* API pública (también la usan las pruebas y shell.js) */
  window.APP_UX = {
    version: VERSION,
    id: CAPA,
    abrir: function (que) {
      if (que === 'novedades') return mostrarNovedades(true);
      if (que === 'ayuda') return abrirAyuda();
      return abrirGuia();
    },
    abrirGuia: abrirGuia,
    abrirNovedades: function () { return mostrarNovedades(true); },
    abrirAyuda: abrirAyuda,
    /** Anuncia un mensaje en la región viva global (para vistas que lo usen). */
    anunciar: anunciar,
    cerrar: cerrarTodo,
    integrarShell: integrarShell,
    silenciar: function (v) {
      guardar(CLAVE_SILENCIO, v !== false);
      if (v !== false) {
        if (banner) banner.setAttribute('hidden', '');
        if (temporizadorBanner) { window.clearTimeout(temporizadorBanner); temporizadorBanner = null; }
        var p = document.querySelector('.uxm-top-punto, .uxm-fab__punto');
        if (p) quitar(p);
        return true;
      }
      programarBanner();
      return false;
    },
    reiniciar: function () {
      [CLAVE_NOV, CLAVE_PASOS, CLAVE_GUIA_VISTA, CLAVE_SILENCIO].forEach(borrarClave);
      if (banner) banner.setAttribute('hidden', '');
      if (fab) quitarFab();
      integrarShell();
      pintarProgresoGuia();
      return true;
    },
    estado: function () {
      var est = progreso();
      return {
        version: VERSION,
        montado: montado,
        shell: hayShell(),
        banner: !!(banner && !banner.hasAttribute('hidden')),
        novedadesVistas: novedadesVistas(),
        guia: !!(panelGuia && !panelGuia.hasAttribute('hidden')),
        ayuda: !!(panelAyuda && !panelAyuda.hasAttribute('hidden')),
        progreso: est,
        silenciado: leer(CLAVE_SILENCIO, false) === true,
        reducido: movimientoReducido(),
        vacios: document.querySelectorAll('[data-uxm-vacio]').length,
        progresoGlobal: !!(barraProgreso && barraProgreso.getAttribute('data-activo') === '1'),
        /* Refuerzo estructural (docs/159) */
        regionViva: !!document.getElementById('gestionUxVivo'),
        migas: !!document.querySelector('.uxm-migas-ng'),
        skip: !!document.querySelector('a.uxm-skip, a.gestion-skip, a.skip-link'),
        main: !!document.querySelector('main, [role="main"]'),
        h1: document.querySelectorAll('h1').length,
        h1Duplicados: document.querySelectorAll('[data-uxm-h1-duplicado]').length,
        thScope: document.querySelectorAll('main table th[scope]').length
      };
    },
    _internal: {
      marcarVacios: marcarVacios,
      refuerzoEstructural: refuerzoEstructural,
      mostrarNovedades: mostrarNovedades,
      PASOS: PASOS,
      NOVEDADES: NOVEDADES
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  /* Si el shell se monta después, se integra en cuanto avisa. */
  document.addEventListener('gestion:shell-listo', function () {
    try { integrarShell(); } catch (e) {}
  });

  /* Si el tema cambia, el banner y los paneles heredan los tokens de body.dark:
     no hay nada que recomputar a mano. Solo se refresca el estado accesible. */
  document.addEventListener('gestion:config', function () {
    try { actualizarBotones(); } catch (e) {}
  });
})(window, document);
