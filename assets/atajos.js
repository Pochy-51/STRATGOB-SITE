/* Atajos de teclado globales — Plataforma PGE V6.1.
 *
 * Pendiente D5 del plan de diseño. Instala una capa de atajos común a todas
 * las vistas y una ayuda emergente que se abre con «?».
 *
 *   Ctrl/Cmd + K        foco en la búsqueda global del producto
 *   g i                 ir a Inicio
 *   g c                 ir a Cronograma
 *   g p                 ir a Proyectos
 *   g r                 ir a Recursos
 *   g a                 ir a Seguimiento y avance
 *   g l                 ir a Líneas base
 *   n                   nuevo registro de la vista actual
 *   /                   foco en el primer buscador de la vista
 *   ?                   abrir o cerrar la ayuda de atajos
 *   Esc                 cerrar el diálogo o menú abierto
 *   Alt + ←             botón «Volver»
 *
 * No secuestra el teclado mientras se escribe: con el foco en input,
 * textarea, select o contenteditable sólo responden Esc y Ctrl/Cmd+K.
 *
 * El módulo tolera que los demás assets (shell, UX42, área, proyecto) no
 * estén cargados: todo se resuelve con if (window.X).
 *
 * Expone: window.APP_ATAJOS = { ayuda, cerrar, instalar, atajos }.
 */
(function (window, document) {
  'use strict';
  if (!window || window.APP_ATAJOS) return;

  var ESPERA_G = 1200;
  var ID_PANEL = 'gestionAtajos';

  var instalado = false;
  var gPendiente = null;
  var panel = null;
  var focoPrevio = null;

  /* Destinos de la navegación tipo Gmail. */
  var DESTINOS = {
    i: { url: '/inicio.html', nombre: 'Inicio', icono: '🏠' },
    c: { url: '/gestion/cronograma.html', nombre: 'Cronograma', icono: '📊' },
    p: { url: '/gestion/proyectos.html', nombre: 'Proyectos', icono: '📚' },
    r: { url: '/gestion/recursos.html', nombre: 'Recursos', icono: '👷' },
    a: { url: '/gestion/progreso.html', nombre: 'Seguimiento y avance', icono: '📈' },
    l: { url: '/gestion/lineasbase.html', nombre: 'Líneas base', icono: '📌' }
  };

  /* Lista que se pinta en la ayuda. */
  var ATAJOS = [
    { k: ['Ctrl', 'K'], t: 'Búsqueda global del producto', mac: '⌘ K en Mac' },
    { k: ['g', 'i'], t: 'Ir a Inicio', secuencia: true },
    { k: ['g', 'c'], t: 'Ir a Cronograma', secuencia: true },
    { k: ['g', 'p'], t: 'Ir a Proyectos', secuencia: true },
    { k: ['g', 'r'], t: 'Ir a Recursos', secuencia: true },
    { k: ['g', 'a'], t: 'Ir a Seguimiento y avance', secuencia: true },
    { k: ['g', 'l'], t: 'Ir a Líneas base', secuencia: true },
    { k: ['n'], t: 'Nuevo registro en la vista actual' },
    { k: ['/'], t: 'Foco en el buscador de la vista' },
    { k: ['?'], t: 'Abrir o cerrar esta ayuda' },
    { k: ['Esc'], t: 'Cerrar el diálogo o menú abierto' },
    { k: ['Alt', '←'], t: 'Volver a la pantalla anterior' }
  ];

  var CSS = [
    '.gestion-atajos-ov{position:fixed;inset:0;z-index:12000;display:flex;align-items:center;',
    'justify-content:center;padding:18px;background:rgba(15,23,42,.52);',
    'font-family:"Segoe UI",Arial,sans-serif;',
    'animation:gestionAtajosFondo .14s ease-out}',
    '.gestion-atajos-ov[hidden]{display:none!important}',
    '.gestion-atajos{width:min(620px,100%);max-height:calc(100vh - 36px);overflow:auto;',
    'background:var(--card,#fff);color:var(--text,#0f172a);',
    'border:1px solid var(--border,#e2e8f0);border-radius:16px;',
    'box-shadow:0 24px 70px rgba(15,23,42,.32);animation:gestionAtajosIn .16s ease-out}',
    '.gestion-atajos-cab{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;',
    'padding:18px 20px 14px;border-bottom:1px solid var(--border,#e2e8f0)}',
    '.gestion-atajos-cab h2{margin:0;font-size:17px;font-weight:800;letter-spacing:-.2px;',
    'color:var(--text,#0f172a)}',
    '.gestion-atajos-cab p{margin:4px 0 0;font-size:11.5px;line-height:1.5;',
    'color:var(--muted,#5b6b80);max-width:44ch}',
    '.gestion-atajos-x{border:1px solid var(--border,#e2e8f0);background:transparent;',
    'color:var(--muted,#5b6b80);width:30px;height:30px;border-radius:8px;cursor:pointer;',
    'font:700 18px/1 "Segoe UI",Arial,sans-serif;flex-shrink:0}',
    '.gestion-atajos-x:hover{background:rgba(0,82,155,.08);color:#00529B}',
    '.gestion-atajos-lista{list-style:none;margin:0;padding:8px 20px 10px}',
    '.gestion-atajos-fila{display:grid;grid-template-columns:170px 1fr;align-items:center;',
    'gap:12px;padding:8px 0;border-bottom:1px solid var(--border,#e2e8f0)}',
    '.gestion-atajos-fila:last-child{border-bottom:none}',
    '.gestion-atajos-teclas{display:flex;align-items:center;gap:5px;flex-wrap:wrap}',
    '.gestion-atajos-teclas kbd{display:inline-block;min-width:22px;text-align:center;',
    'padding:3px 7px;border:1px solid #cbd5e1;border-bottom-width:2px;border-radius:6px;',
    'background:#f8fafc;color:#0f172a;font:800 10.5px/1.5 Consolas,"Courier New",monospace;',
    'white-space:nowrap}',
    '.gestion-atajos-mas{color:var(--muted,#5b6b80);font-size:10px;font-weight:800;',
    'text-transform:uppercase;letter-spacing:.3px}',
    '.gestion-atajos-txt{font-size:12.5px;line-height:1.45;color:var(--text,#0f172a)}',
    '.gestion-atajos-txt small{display:block;font-size:10.5px;color:var(--muted,#5b6b80);',
    'margin-top:1px}',
    '.gestion-atajos-pie{display:flex;align-items:center;justify-content:space-between;gap:12px;',
    'flex-wrap:wrap;padding:11px 20px 15px;border-top:1px solid var(--border,#e2e8f0);',
    'background:#fafbfc;border-radius:0 0 16px 16px}',
    '.gestion-atajos-pie span{font-size:10.5px;line-height:1.45;color:var(--muted,#5b6b80);max-width:46ch}',
    '.gestion-atajos-cerrar{border:1px solid var(--border,#e2e8f0);background:var(--card,#fff);',
    'color:#00529B;border-radius:8px;padding:7px 14px;cursor:pointer;',
    'font:800 11.5px "Segoe UI",Arial,sans-serif}',
    '.gestion-atajos-cerrar:hover{background:#eff6ff;border-color:#bfdbfe}',
    'body.dark .gestion-atajos{background:#111a2b;border-color:#1e293b;color:#e2e8f0}',
    'body.dark .gestion-atajos-cab,body.dark .gestion-atajos-fila{border-bottom-color:#1e293b}',
    'body.dark .gestion-atajos-cab h2,body.dark .gestion-atajos-txt{color:#e2e8f0}',
    'body.dark .gestion-atajos-teclas kbd{background:#16233a;border-color:#334155;color:#e2e8f0}',
    'body.dark .gestion-atajos-pie{background:#0d1625;border-top-color:#1e293b}',
    'body.dark .gestion-atajos-cerrar{background:#16233a;border-color:#334155;color:#93c5fd}',
    '@keyframes gestionAtajosFondo{from{opacity:0}to{opacity:1}}',
    '@keyframes gestionAtajosIn{from{opacity:0;transform:translateY(8px) scale(.99)}',
    'to{opacity:1;transform:none}}',
    '@media (prefers-reduced-motion:reduce){.gestion-atajos,.gestion-atajos-ov{animation:none}}',
    '@media (max-width:560px){.gestion-atajos-fila{grid-template-columns:1fr;gap:5px}',
    '.gestion-atajos-cab{padding:15px 16px 12px}.gestion-atajos-lista{padding:6px 16px 8px}',
    '.gestion-atajos-pie{padding:10px 16px 13px}}',
    '@media print{.gestion-atajos-ov{display:none!important}}'
  ].join('');

  /* ------------------------------------------------------------------ */
  /* Utilidades defensivas                                              */
  /* ------------------------------------------------------------------ */
  function esc(s) { return window.esc(s); }

  function nodos(sel, raiz) {
    try {
      return Array.prototype.slice.call((raiz || document).querySelectorAll(sel));
    } catch (e) {
      return [];
    }
  }

  function uno(sel, raiz) {
    try {
      return (raiz || document).querySelector(sel);
    } catch (e) {
      return null;
    }
  }

  function texto(el) {
    try {
      return String(el.textContent || el.innerText || '').replace(/\s+/g, ' ').trim();
    } catch (e) {
      return '';
    }
  }

  function esVisible(el) {
    if (!el) return false;
    try {
      if (el.hidden) return false;
      if (el.disabled) return false;
      if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) {
        return false;
      }
      if (window.getComputedStyle) {
        var st = window.getComputedStyle(el);
        if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
      }
    } catch (e) {}
    return true;
  }

  function esEditable(el) {
    if (!el) return false;
    try {
      var tag = String(el.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (el.isContentEditable) return true;
      var ce = el.getAttribute ? el.getAttribute('contenteditable') : null;
      if (ce !== null && ce !== undefined && String(ce).toLowerCase() !== 'false') return true;
    } catch (e) {}
    return false;
  }

  /* La tecla «?» según la distribución del teclado. */
  function esPregunta(k, ev) {
    return k === '?' || (k === '/' && !!(ev && ev.shiftKey));
  }

  function enfocar(el, soloFoco) {
    if (!el || typeof el.focus !== 'function') return false;
    try {
      el.focus({ preventScroll: true });
    } catch (e) {
      try { el.focus(); } catch (e2) { return false; }
    }
    try {
      if (!soloFoco && el.select && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
        el.select();
      }
    } catch (e) {}
    return true;
  }

  function ir(url) {
    try {
      if (!window.location) return;
      if (typeof window.location.assign === 'function') window.location.assign(url);
      else window.location.href = url;
    } catch (e) {
      try { window.location.href = url; } catch (e2) {}
    }
  }

  /* ------------------------------------------------------------------ */
  /* Búsqueda global y buscador de la vista                             */
  /* ------------------------------------------------------------------ */
  function buscarGlobal() {
    /* La paleta del shell tiene prioridad si ya está abierta; después el
       buscador de la barra superior y, por último, un role=search. */
    var sels = ['#gestionPalQ', '#ux42-search-input', '#gestionSearch',
      '[role="search"] input', '[role="search"]'];
    for (var i = 0; i < sels.length; i++) {
      var el = uno(sels[i]);
      if (el && esVisible(el)) return el;
    }
    return null;
  }

  /* ¿Hay una búsqueda global abierta? En ese caso Ctrl+K ya significa
     «cerrar» para el shell/UX42 y no conviene robarles el foco. */
  function busquedaAbierta() {
    try {
      var q = document.getElementById('gestionPalQ');
      if (q && esVisible(q)) return true;
      var u = document.getElementById('ux42-search-input');
      if (u && esVisible(u)) return true;
    } catch (e) {}
    return false;
  }

  function primerBuscadorVista() {
    var sels = [
      'input[type="search"]',
      '#sg-buscar',
      '#ap-buscar',
      'input[placeholder*="Buscar" i]',
      'input[placeholder*="buscar" i]',
      '[role="search"] input'
    ];
    for (var s = 0; s < sels.length; s++) {
      var lista = nodos(sels[s]);
      for (var i = 0; i < lista.length; i++) {
        var el = lista[i];
        if (!esVisible(el)) continue;
        if (el.readOnly) continue;
        /* No robar el foco a un diálogo abierto. */
        var dlg = el.closest ? el.closest('[role="dialog"]') : null;
        if (dlg && esVisible(dlg)) continue;
        return el;
      }
    }
    return null;
  }

  function primerNuevo() {
    var i, el;
    var directos = nodos('[data-nuevo]');
    for (i = 0; i < directos.length; i++) {
      el = directos[i];
      if (esVisible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true') return el;
    }
    var candidatos = nodos('button, a');
    for (i = 0; i < candidatos.length; i++) {
      el = candidatos[i];
      if (!esVisible(el) || el.disabled) continue;
      if (el.getAttribute('aria-disabled') === 'true') continue;
      if (el.hasAttribute('data-borrar') || el.hasAttribute('data-eliminar') ||
          el.hasAttribute('data-peligro')) continue;
      var t = texto(el);
      if (!t) continue;
      if (/^\s*[+＋]\s*/.test(t) || /\b(nuevo|nueva)\b/i.test(t)) return el;
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Cerrar diálogos, menús y quitar el foco                            */
  /* ------------------------------------------------------------------ */
  function panelAbierto() {
    return !!(panel && !panel.hidden);
  }

  function cerrarMenu() {
    var menu = uno('.gestion-menu.on');
    if (menu && esVisible(menu)) {
      try { menu.classList.remove('on'); } catch (e) {}
      var btn = uno('#gestionUserBtn');
      if (btn) {
        try { btn.setAttribute('aria-expanded', 'false'); } catch (e) {}
      }
      return true;
    }
    return false;
  }

  function dialogoVisible() {
    var lista = nodos('[role="dialog"]');
    for (var i = 0; i < lista.length; i++) {
      if (lista[i] !== panel && esVisible(lista[i])) return lista[i];
    }
    return null;
  }

  function hayDialogoVisible() {
    return !!dialogoVisible();
  }

  function cerrarDialogos() {
    /* Ayuda y definiciones del producto (ayuda.js). */
    var ayudaWin = document.getElementById('ayudaWin');
    if (ayudaWin && esVisible(ayudaWin)) {
      var x = document.getElementById('ayudaX');
      if (x && typeof x.click === 'function') {
        x.click();
        return true;
      }
    }

    /* Paleta de comandos del shell. */
    var pal = document.getElementById('gestionPalOv');
    if (pal && pal.classList && pal.classList.contains('on') && esVisible(pal)) {
      try { pal.classList.remove('on'); } catch (e) {}
      return true;
    }

    /* Búsqueda global de interfaz.js. */
    var ux = document.getElementById('ux42-search-backdrop');
    if (ux && ux.classList && !ux.classList.contains('ux-hidden') && esVisible(ux)) {
      if (window.UX42 && typeof window.UX42.buscarCerrar === 'function') {
        try { window.UX42.buscarCerrar(); return true; } catch (e) {}
      }
      try { ux.classList.add('ux-hidden'); } catch (e) {}
      return true;
    }

    /* Cualquier otro diálogo con un botón de cierre reconocible. */
    var dlg = dialogoVisible();
    if (dlg && dlg !== panel) {
      var cierre = uno('[aria-label*="Cerrar" i], [data-cerrar], [data-close], .cerrar, .close', dlg);
      if (cierre && typeof cierre.click === 'function') {
        cierre.click();
        return true;
      }
    }
    return false;
  }

  function quitarFoco() {
    try {
      var a = document.activeElement;
      if (a && a !== document.body && typeof a.blur === 'function') a.blur();
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /* Ayuda de atajos                                                    */
  /* ------------------------------------------------------------------ */
  function inyectarCSS() {
    try {
      if (document.getElementById('gestion-atajos-css')) return;
      if (!document.head || !document.createElement) return;
      var st = document.createElement('style');
      st.id = 'gestion-atajos-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    } catch (e) {}
  }

  function filaHTML(a) {
    var teclas = '';
    for (var i = 0; i < a.k.length; i++) {
      if (i > 0) {
        teclas += '<span class="gestion-atajos-mas">' + (a.secuencia ? 'luego' : '+') + '</span>';
      }
      teclas += '<kbd>' + esc(a.k[i]) + '</kbd>';
    }
    return '<li class="gestion-atajos-fila">'
      + '<span class="gestion-atajos-teclas">' + teclas + '</span>'
      + '<span class="gestion-atajos-txt">' + esc(a.t)
      + (a.mac ? '<small>' + esc(a.mac) + '</small>' : '') + '</span></li>';
  }

  function construirPanel() {
    if (panel && panel.parentNode) return panel;
    inyectarCSS();
    if (!document.body || !document.createElement) return null;

    var filas = '';
    for (var i = 0; i < ATAJOS.length; i++) filas += filaHTML(ATAJOS[i]);

    var ov = document.createElement('div');
    ov.id = ID_PANEL;
    ov.className = 'gestion-atajos-ov no-print';
    ov.hidden = true;
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-labelledby', 'gestionAtajosTitulo');
    ov.setAttribute('aria-describedby', 'gestionAtajosDesc');
    ov.innerHTML = ''
      + '<div class="gestion-atajos">'
      + '  <div class="gestion-atajos-cab">'
      + '    <div>'
      + '      <h2 id="gestionAtajosTitulo">Atajos de teclado</h2>'
      + '      <p id="gestionAtajosDesc">Muévase por el producto sin soltar el teclado. '
      + '        Los atajos se desactivan mientras escribe en un campo.</p>'
      + '    </div>'
      + '    <button type="button" class="gestion-atajos-x" id="gestionAtajosX" '
      + '            aria-label="Cerrar la ayuda de atajos">×</button>'
      + '  </div>'
      + '  <ul class="gestion-atajos-lista">' + filas + '</ul>'
      + '  <div class="gestion-atajos-pie">'
      + '    <span>Pulse <kbd>?</kbd> en cualquier vista para abrir o cerrar esta ayuda.</span>'
      + '    <button type="button" class="gestion-atajos-cerrar" id="gestionAtajosCerrar">Cerrar</button>'
      + '  </div>'
      + '</div>';
    document.body.appendChild(ov);

    ov.addEventListener('click', function (ev) {
      if (ev.target === ov) cerrar();
    });
    var bx = document.getElementById('gestionAtajosX');
    if (bx) bx.addEventListener('click', cerrar);
    var bc = document.getElementById('gestionAtajosCerrar');
    if (bc) bc.addEventListener('click', cerrar);
    ov.addEventListener('keydown', atraparTab);

    panel = ov;
    return panel;
  }

  function atraparTab(ev) {
    if (!ev || ev.key !== 'Tab' || !panel) return;
    var f = nodos('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', panel);
    if (!f.length) return;
    var primero = f[0];
    var ultimo = f[f.length - 1];
    try {
      if (!panel.contains(document.activeElement)) {
        ev.preventDefault();
        primero.focus();
        return;
      }
    } catch (e) {}
    if (ev.shiftKey && document.activeElement === primero) {
      ev.preventDefault();
      try { ultimo.focus(); } catch (e) {}
    } else if (!ev.shiftKey && document.activeElement === ultimo) {
      ev.preventDefault();
      try { primero.focus(); } catch (e) {}
    }
  }

  /** Abre o cierra la ayuda. Sin argumento alterna; true abre; false cierra. */
  function ayuda(forzar) {
    try {
      if (forzar === false) {
        cerrar();
        return false;
      }
      if (panelAbierto()) {
        if (forzar === true) return true;
        cerrar();
        return false;
      }
      if (!construirPanel()) return false;
      focoPrevio = document.activeElement;
      panel.hidden = false;
      var bx = document.getElementById('gestionAtajosX');
      if (bx) {
        setTimeout(function () {
          if (!panelAbierto()) return;
          try { bx.focus(); } catch (e) {}
        }, 20);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function cerrar() {
    try {
      if (!panelAbierto()) return false;
      panel.hidden = true;
      if (focoPrevio && typeof focoPrevio.focus === 'function') {
        try { focoPrevio.focus(); } catch (e) {}
      }
      focoPrevio = null;
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Secuencia «g» y manejo global del teclado                          */
  /* ------------------------------------------------------------------ */
  function limpiarG() {
    if (gPendiente) {
      try { clearTimeout(gPendiente); } catch (e) {}
      gPendiente = null;
    }
  }

  function esperarG() {
    limpiarG();
    try {
      gPendiente = setTimeout(limpiarG, ESPERA_G);
    } catch (e) {
      gPendiente = null;
    }
  }

  function manejar(ev) {
    if (!ev || !ev.key) return;
    if (ev.defaultPrevented) return;
    if (ev.isComposing || ev.keyCode === 229) return;
    var k = ev.key;

    /* Ctrl/Cmd+K funciona también mientras se escribe. */
    var ctrlK = (ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey &&
      (k === 'k' || k === 'K');
    if (ctrlK) {
      if (panelAbierto()) cerrar();
      /* Si ya hay una búsqueda abierta, Ctrl+K le corresponde al shell:
         se limita a cerrarla sin mover el foco a un campo oculto. */
      if (busquedaAbierta()) return;
      var buscador = buscarGlobal();
      if (!buscador) return;
      ev.preventDefault();
      enfocar(buscador);
      /* El shell abre su paleta en el mismo evento: se enfoca en cuanto
         exista para que el usuario pueda escribir de inmediato. */
      setTimeout(function () {
        try {
          /* Si ux42 abrió su modal, queda por encima de la paleta del shell:
             el foco debe ir al campo que el usuario está viendo. */
          var ux = document.getElementById('ux42-search-backdrop');
          if (ux && ux.classList && !ux.classList.contains('ux-hidden') && esVisible(ux)) {
            var uxi = document.getElementById('ux42-search-input');
            if (uxi && esVisible(uxi)) { enfocar(uxi, true); return; }
          }
          var q = document.getElementById('gestionPalQ');
          if (q && esVisible(q)) enfocar(q, true);
        } catch (e) {}
      }, 80);
      return;
    }

    /* Esc funciona siempre, también dentro de un campo. */
    if (k === 'Escape' || k === 'Esc') {
      var cerrado = false;
      if (panelAbierto()) {
        cerrar();
        cerrado = true;
      } else if (cerrarMenu()) {
        cerrado = true;
      } else if (cerrarDialogos()) {
        cerrado = true;
      }
      if (cerrado) ev.preventDefault();
      else quitarFoco();
      return;
    }

    /* A partir de aquí no se intercepta la escritura. */
    if (esEditable(ev.target)) return;

    if (panelAbierto()) {
      if (esPregunta(k, ev)) {
        ev.preventDefault();
        cerrar();
      }
      return;
    }

    /* Alt + ← vuelve a la pantalla anterior. */
    if (ev.altKey && !ev.ctrlKey && !ev.metaKey && (k === 'ArrowLeft' || k === 'Left')) {
      var volver = document.getElementById('gestionBack');
      if (volver && esVisible(volver)) {
        ev.preventDefault();
        try { volver.click(); } catch (e) {}
      }
      return;
    }

    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.repeat) return;

    if (esPregunta(k, ev)) {
      if (hayDialogoVisible()) return;
      ev.preventDefault();
      ayuda();
      return;
    }

    if (k === '/' && !ev.shiftKey) {
      var campo = primerBuscadorVista();
      if (!campo) return;
      ev.preventDefault();
      ev.stopPropagation();
      enfocar(campo);
      return;
    }

    if (k === 'n' && !ev.shiftKey) {
      if (hayDialogoVisible()) return;
      var nuevo = primerNuevo();
      if (nuevo && typeof nuevo.click === 'function') {
        ev.preventDefault();
        try { nuevo.click(); } catch (e) {}
      }
      return;
    }

    if (k === 'g' && !ev.shiftKey) {
      if (hayDialogoVisible()) return;
      ev.preventDefault();
      esperarG();
      return;
    }

    if (gPendiente) {
      var destino = DESTINOS[String(k).toLowerCase()];
      limpiarG();
      if (destino) {
        ev.preventDefault();
        ir(destino.url);
      }
    }
  }

  function alPulsar(ev) {
    try {
      manejar(ev);
    } catch (e) {
      /* Un atajo nunca debe romper la vista. */
    }
  }

  /* ------------------------------------------------------------------ */
  /* Instalación                                                       */
  /* ------------------------------------------------------------------ */
  function instalar() {
    if (instalado) return true;
    try {
      inyectarCSS();
    } catch (e) {}
    try {
      if (document && typeof document.addEventListener === 'function') {
        document.addEventListener('keydown', alPulsar, true);
      }
      if (window && typeof window.addEventListener === 'function') {
        window.addEventListener('blur', limpiarG);
        window.addEventListener('pagehide', limpiarG);
      }
    } catch (e) {
      instalado = false;
      return false;
    }
    instalado = true;
    return true;
  }

  window.APP_ATAJOS = {
    version: '6.1.0',
    atajos: ATAJOS,
    destinos: DESTINOS,
    ayuda: ayuda,
    cerrar: cerrar,
    instalar: instalar
  };

  try {
    if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
      document.addEventListener('DOMContentLoaded', function () {
        try { instalar(); } catch (e) {}
      });
    } else {
      instalar();
    }
  } catch (e) {
    try { instalar(); } catch (e2) {}
  }
})(window, document);
