/* ============================================================================
   Área «Gestión Proyectos» — Plataforma PGE v6.1
   ----------------------------------------------------------------------------
   Este asset hace cuatro cosas, solo cuando la página lo pide:

   1. Pinta la barra de pestañas de contexto:
        [ Gobierno Oficina ]  [ Gestión Proyectos ]

   2. Dentro del área reemplaza el menú lateral por el de gestores. Ese menú
      es ESTABLE: no cambia al navegar entre vistas del área y no vuelve al
      menú general por sí solo. Las únicas formas de cambiarlo son:
        · la pestaña «Gobierno Oficina», o
        · el acceso «Inicio» (idéntico en ambos menús).

   3. Reaplica el menú si algo externo lo reconstruye (shell.refrescar(), cambio
      de tema, etc.). Eso es lo que provocaba el «autorollback».

   4. Corrige el breadcrumb de las vistas del área, que si no cae en «Vista».

   Se carga DESPUÉS de shell.js.
   ============================================================================ */
(function (window, document) {
  'use strict';
  if (window.APP_GESTION) return;

  var BASE = '/';

  function tr(clave, respaldo) {
    if (window.APP_CFG && typeof APP_CFG.t === 'function') {
      try { return APP_CFG.t(clave, respaldo); } catch (e) {}
    }
    return respaldo;
  }
  function esc(s) { return window.esc(s); }

  /* ------------------------------------------------------------------
     ¿Estamos dentro del área de gestión?
     ------------------------------------------------------------------ */
  var RUTA = String(location.pathname || '').toLowerCase();
  var EN_GESTION = RUTA.indexOf('/gestion/') >= 0 || RUTA.indexOf('gestion_') >= 0;

  /* Título de cada vista del área: se usa en el breadcrumb y en el menú */
  var TITULOS = {
    'inicio': 'Gestión Proyectos',
    'cronograma': 'Cronograma',
    'red': 'Diagrama de red',
    'recursos': 'Recursos y carga',
    'costos': 'Costos y EVM',
    'lookahead': 'Look-ahead y Kanban'
  };

  /* ------------------------------------------------------------------
     MENÚ DEL ÁREA
     El acceso «Inicio» es EXACTAMENTE el mismo que en el menú general:
     mismo texto, mismo icono y mismo destino. Es una de las dos formas
     de salir del área, así que al pulsarlo el menú cambia de área.
     ------------------------------------------------------------------ */
  var GRUPOS = [
    {
      grupo: 'General',
      items: [
        { t: 'Inicio', tk: 'nav.inicio', u: BASE + 'inicio.html', i: '🏠', key: 'inicio' },
        { t: 'Mi trabajo', u: BASE + 'mi_trabajo.html', i: '✅', key: 'mi_trabajo' }
      ]
    },
    {
      grupo: 'Gestión del proyecto',
      items: [
        { t: 'Tablero del área', u: BASE + 'gestion/inicio.html', i: '📋', key: 'tablero' },
        { t: 'Proyectos', u: BASE + 'portafolio.html', i: '📚', key: 'portafolio' },
        { t: 'Riesgos', u: BASE + 'riesgos.html', i: '🛡️', key: 'riesgos' },
        { t: 'Issues', u: BASE + 'issues.html', i: '⚙️', key: 'issues' },
        { t: 'Cambios (RFC)', u: BASE + 'cambios.html', i: '🔀', key: 'cambios' },
        { t: 'Compuertas', u: BASE + 'gobernanza.html', i: '🚦', key: 'gobernanza' },
        { t: 'Dependencias', u: BASE + 'dependencias.html', i: '🔗', key: 'dependencias' },
        { t: 'Beneficios', u: BASE + 'beneficios.html', i: '💎', key: 'beneficios' },
        { t: 'Stakeholders', u: BASE + 'stakeholders.html', i: '👥', key: 'stakeholders' },
        { t: 'Reportes', u: BASE + 'reportes.html', i: '📄', key: 'reportes' }
      ]
    },
    {
      grupo: 'Cronograma y control',
      items: [
        { t: 'Cronograma (Gantt)', u: BASE + 'gestion/cronograma.html', i: '📊', key: 'cronograma' },
        { t: 'Diagrama de red', u: BASE + 'gestion/red.html', i: '🕸️', key: 'red' },
        { t: 'Recursos y carga', u: BASE + 'gestion/recursos.html', i: '👷', key: 'recursos' },
        { t: 'Costos y EVM', u: BASE + 'gestion/costos.html', i: '💰', key: 'costos' },
        { t: 'Look-ahead y Kanban', u: BASE + 'gestion/lookahead.html', i: '📅', key: 'lookahead' },
        { t: 'Líneas base', u: BASE + 'gestion/lineasbase.html', i: '📌', key: 'lineasbase' },
        { t: 'Plantillas de cronograma', u: BASE + 'gestion/plantillas.html', i: '🗂️', key: 'plantillas' },
        { t: 'Seguimiento y avance', u: BASE + 'gestion/progreso.html', i: '📈', key: 'progreso' }
      ]
    }
  ];

  /* El menú del área vive en assets/area.js (se carga en todas las vistas). */
  if (window.APP_AREA && APP_AREA.MENU_GESTION) {
    GRUPOS = APP_AREA.MENU_GESTION;
  }

  /* ------------------------------------------------------------------
     CSS
     ------------------------------------------------------------------ */
  var CSS = ''
    + '.gestion-ctx{display:flex;gap:6px;align-items:flex-end;padding:0 0 0 2px;'
    + 'margin:0 0 14px;border-bottom:1px solid var(--border,#e2e8f0);flex-wrap:wrap}'
    + '.gestion-ctx a{display:inline-flex;align-items:center;gap:8px;text-decoration:none;'
    + 'font:800 12.5px/1 "Segoe UI",Arial,sans-serif;color:#5b6b80;padding:10px 16px;'
    + 'border:1px solid transparent;border-bottom:none;border-radius:10px 10px 0 0;'
    + 'margin-bottom:-1px;transition:.13s}'
    + '.gestion-ctx a:hover{color:#00529B;background:#f8fafc}'
    + '.gestion-ctx a.on{background:#fff;color:#00529B;border-color:var(--border,#e2e8f0);'
    + 'box-shadow:0 -2px 0 #00529B inset}'
    + '.gestion-ctx a .ctx-i{font-size:14px}'
    + 'body.dark .gestion-ctx a{color:#5b6b80}'
    + 'body.dark .gestion-ctx a:hover{background:#16233a;color:#93c5fd}'
    + 'body.dark .gestion-ctx a.on{background:#111a2b;color:#93c5fd;'
    + 'border-color:#1e293b;box-shadow:0 -2px 0 #0A7ABF inset}'
    + '.gestion-rail-brand .rb-s.area{color:#0A7ABF}'
    + '.gestion-ctx-proy{margin-left:auto;display:inline-flex;align-items:center;gap:8px;'
    + 'font:700 11px/1 "Segoe UI",Arial,sans-serif;color:#00529B;background:#eff6ff;'
    + 'border:1px solid #bfdbfe;border-radius:999px;padding:6px 12px;margin-bottom:6px}'
    + 'body.dark .gestion-ctx-proy{background:#16233a;border-color:#1e3a5f;color:#93c5fd}';

  function inyectarCSS() {
    if (document.getElementById('gestion-gestion-css')) return;
    var st = document.createElement('style');
    st.id = 'gestion-gestion-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------
     Pestañas de contexto
     ------------------------------------------------------------------ */
  function pintarPestanas() {
    /* V6.1: las pestañas y el riel los administra assets/area.js para que
       se mantengan en TODAS las interfaces, no sólo en las de esta área. */
    if (window.APP_AREA) { APP_AREA.pintarPestanas(); return; }
    if (document.querySelector('.gestion-ctx')) return;
    var main = document.querySelector('main') || document.body;
    var barra = document.createElement('nav');
    barra.className = 'gestion-ctx';
    barra.setAttribute('aria-label', 'Áreas del sistema');
    barra.innerHTML =
      '<a href="' + BASE + 'inicio.html" class="' + (EN_GESTION ? '' : 'on') + '"'
      + (EN_GESTION ? '' : ' aria-current="page"') + '>'
      + '<span class="ctx-i" aria-hidden="true">🏢</span>'
      + esc(tr('gestion.tabOficina', 'Gobierno Oficina')) + '</a>'
      + '<a href="' + BASE + 'gestion/inicio.html" class="' + (EN_GESTION ? 'on' : '') + '"'
      + (EN_GESTION ? ' aria-current="page"' : '') + '>'
      + '<span class="ctx-i" aria-hidden="true">📊</span>'
      + esc(tr('gestion.tabGestion', 'Gestión Proyectos')) + '</a>'
      + '<a href="' + BASE + 'gestion/planificacion_estrategica.html" class="">'
      + '<span class="ctx-i" aria-hidden="true">🎯</span>'
      + esc(tr('gestion.tabEstrategia', 'Planificación Estratégica')) + '</a>'
      + '<span class="gestion-ctx-proy" id="gestionCtxProy" hidden></span>';
    main.insertBefore(barra, main.firstChild);
  }

  /* ------------------------------------------------------------------
     Menú del área — estable, con marca para detectar reconstrucciones
     ------------------------------------------------------------------ */
  function claveActual() {
    var ruta = (location.pathname || '').toLowerCase();
    var arch = (ruta.split('/').pop() || '').toLowerCase();
    arch = arch.replace('.html', '') || 'inicio';
    /* El tablero del área vive en /gestion/inicio.html: ahí el activo es
       «Tablero del área», no el Inicio general. */
    if (arch === 'inicio' && ruta.indexOf('/gestion/') !== -1) return 'tablero';
    /* La administración de plantillas cuelga de «Plantillas de cronograma». */
    if (arch === 'plantillas-admin') return 'plantillas';
    return arch;
  }

  /* El texto de un item puede venir de una clave compartida con el menu
     general (nav.inicio): asi «Inicio» se ve igual en ambos menus. */
  function tituloItem(it) {
    return it.tk ? tr(it.tk, it.t) : it.t;
  }

  function menuHTML() {
    var actual = claveActual();
    var html = '';
    GRUPOS.forEach(function (g) {
      html += '<div class="gestion-nav-group">' + esc(g.grupo) + '</div>';
      g.items.forEach(function (it) {
        var cls = (it.key === actual) ? ' act' : '';
        var aria = (it.key === actual) ? ' aria-current="page"' : '';
        html += '<a class="gestion-nav-item' + cls + '" href="' + esc(it.u) + '"'
             + aria + ' title="' + esc(tituloItem(it)) + '" data-key="' + esc(it.key) + '">'
             + '<span class="ic" aria-hidden="true">' + it.i + '</span>'
             + '<span class="tx">' + esc(tituloItem(it)) + '</span></a>';
      });
    });
    return html;
  }

  function pintarRail(forzar) {
    if (window.APP_AREA) { return APP_AREA.pintarRail(forzar); }
    var nav = document.querySelector('.gestion-rail-nav');
    if (!nav) return false;
    /* idempotente: si ya es el nuestro y no se fuerza, no se toca (así no
       parpadea ni pierde el scroll al navegar) */
    if (nav.getAttribute('data-area') === 'gestion' && !forzar) return true;
    nav.innerHTML = menuHTML();
    nav.setAttribute('data-area', 'gestion');
    nav.setAttribute('aria-label', 'Navegación de Gestión Proyectos');
    var sub = document.querySelector('.gestion-rail-brand .rb-s');
    if (sub) {
      sub.textContent = tr('gestion.area', 'Gestión Proyectos');
      sub.classList.add('area');
    }
    return true;
  }

  /* ------------------------------------------------------------------
     Anti-autorrollback: si algo reconstruye el rail (shell.refrescar,
     cambio de tema, re-render del shell), se vuelve a poner el del área.
     ------------------------------------------------------------------ */
  var observando = false;
  function vigilarRail() {
    if (window.APP_AREA) return;   /* area.js mantiene el riel siempre */
    if (observando || !EN_GESTION) return;
    var nav = document.querySelector('.gestion-rail-nav');
    if (!nav || typeof MutationObserver === 'undefined') return;
    observando = true;
    var pendiente = null;
    var obs = new MutationObserver(function () {
      if (pendiente) return;
      pendiente = setTimeout(function () {
        pendiente = null;
        var n = document.querySelector('.gestion-rail-nav');
        if (!n) return;
        if (n.getAttribute('data-area') !== 'gestion') pintarRail(true);
      }, 40);
    });
    obs.observe(nav, { childList: true });
  }

  /* Envuelve shell.refrescar para reaplicar el menú después de su refresco */
  function envolverRefrescar() {
    var sh = window.APP_SHELL;
    if (!sh || typeof sh.refrescar !== 'function' || sh.__gestionEnvuelto) return;
    var orig = sh.refrescar;
    sh.refrescar = function () {
      var r = orig.apply(this, arguments);
      try { pintarRail(true); vigilarRail(); } catch (e) {}
      return r;
    };
    sh.__gestionEnvuelto = true;
  }

  /* ------------------------------------------------------------------
     Breadcrumb de las vistas del área
     ------------------------------------------------------------------ */
  function corregirBreadcrumb() {
    if (!EN_GESTION) return;
    var bc = document.querySelector('.gestion-crumbs');
    if (!bc) return;
    var clave = claveActual();
    var titulo = TITULOS[clave] || 'Gestión Proyectos';
    var partes = [].map.call(bc.children, function (e) { return e.textContent.trim(); });
    /* el shell escribe «Inicio / PLATAFORMA / Vista» cuando no conoce la página */
    if (partes.indexOf('Vista') >= 0 || partes.indexOf('PLATAFORMA') >= 0) {
      bc.innerHTML = '<a href="' + BASE + 'inicio.html">Inicio</a>'
        + '<span aria-current="page">' + esc(titulo) + '</span>';
    }
  }

  /* ------------------------------------------------------------------
     Pastilla con el proyecto activo
     ------------------------------------------------------------------ */
  function pintarProyecto() {
    var el = document.getElementById('gestionCtxProy');
    if (!el) return;
    fetch(BASE + 'api/cronograma', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.proyecto) return;
        var p = d.proyecto;
        el.innerHTML = '<span aria-hidden="true">📌</span> '
          + esc(p.codigo || '') + ' · ' + esc(p.nombre || '');
        el.title = 'Proyecto activo: ' + (p.nombre || '');
        el.hidden = false;
      })
      .catch(function () {});
  }

  /* ------------------------------------------------------------------
     Arranque
     ------------------------------------------------------------------ */
  function iniciar() {
    inyectarCSS();
    pintarPestanas();
    if (window.APP_AREA) {
      APP_AREA.pintarRail(true);
    }
    if (EN_GESTION) {
      if (!window.APP_AREA) pintarRail(true);
      envolverRefrescar();
      vigilarRail();
      corregirBreadcrumb();
      pintarProyecto();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
  /* segunda pasada: el shell puede montar el rail con defer */
  window.addEventListener('load', function () {
    if (!EN_GESTION) return;
    pintarRail(true);
    envolverRefrescar();
    vigilarRail();
    corregirBreadcrumb();
  });

  window.APP_GESTION = {
    version: '6.1.0',
    enGestion: EN_GESTION,
    grupos: GRUPOS,
    iniciar: iniciar,
    refrescarRail: function () { return pintarRail(true); }
  };
})(window, document);
