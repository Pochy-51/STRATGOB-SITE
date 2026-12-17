/* ============================================================
   interfaz.js — Librería JS COMPARTIDA · Plataforma PGE v4.4
   Vanilla, sin dependencias. Expone TODO bajo window.UX42.
   ------------------------------------------------------------------
   API pública:
     UX42.version                         -> '4.2.0'
     UX42.buscarAbrir() / buscarCerrar()  -> modal de búsqueda global (Ctrl+K / Ctrl+Shift+K)
     UX42.buscar(q, cb)                   -> consulta /api/buscar?q= manualmente
     UX42.toast(msg, tipo, opts)          -> toasts ('ok'|'error'|'warn'|'info')
     UX42.getFiltro(nombre, def)          -> lee ?nombre= de la URL
     UX42.setFiltro(nombre, valor, opts)  -> escribe ?nombre= (sin recargar) y lo persiste
     UX42.limpiarFiltros()                -> borra todos los querystring (mantiene hash)
     UX42.aplicarFiltrosDesdeURL(render)  -> ejecuta render() si la URL cambió (popstate)
     UX42.actualizarChips(contenedor, defs)-> pinta chips de filtro activos con ✕
     UX42.temaOscuro(activar?)            -> activa/consulta el modo oscuro (localStorage)
     UX42.toggleTemaOscuro()              -> alterna modo oscuro
     UX42.inyectarToggleTema(header)      -> añade el botón 🌙 al header
     UX42.exportarTablaACSV(nombre, tabla)-> descarga la tabla visible en CSV (Excel-ready)
     UX42.fetchJSON(url, opts)            -> fetch con manejo de error homogéneo
     UX42.html(s) / escape(s)             -> escape de HTML para inyección segura
     UX42.fmtNum / fmtRD / fmtPct / fmtFecha / fmtMM / num
     UX42.vacio(el, msg) / cargando(el, msg) / error(el, título, msg, acciones)
     UX42.nivel(valor, umbrales) / badgeSemaforo(...)
   ============================================================ */
(function (window, document) {
  'use strict';

  var UX42 = {};
  UX42.version = '6.1.0';

  /* ------------------------------------------------------------------
     Utilidades base
  ------------------------------------------------------------------ */
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  UX42.escape = function (s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  UX42.html = UX42.escape;

  UX42.num = function (v) {
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  };

  /* ==================================================================
     Preferencias del producto (assets/config.js → window.APP_CFG)
     Regla de compatibilidad: con los valores POR DEFECTO (español,
     dd/mm/aaaa, 1.234,56, RD$, 2 decimales) el producto se tiene que ver
     y numerar exactamente igual que antes. Por eso cada formateador
     conserva su implementación histórica mientras la preferencia siga en
     su valor de defecto y aplica el formato elegido en cuanto se cambia.
     ================================================================== */
  UX42.cfg = function () { return window.APP_CFG || null; };
  UX42.cfgGet = function () {
    var c = window.APP_CFG;
    if (!c || typeof c.get !== 'function') return null;
    try { return c.get(); } catch (e) { return null; }
  };
  /* true solo si la preferencia difiere de su valor de defecto */
  UX42.cfgCambiada = function (campo) {
    var c = window.APP_CFG, v = UX42.cfgGet();
    if (!c || !v || !c.DEFECTOS) return false;
    if (c.DEFECTOS[campo] === undefined) return false;
    return String(v[campo]) !== String(c.DEFECTOS[campo]);
  };
  /* Símbolo de moneda configurado (RD$ por defecto). */
  UX42.simboloMoneda = function () {
    var v = UX42.cfgGet();
    return (v && v.moneda) ? String(v.moneda) : 'RD$';
  };
  /* Prefijo monetario: RD$ va pegado como siempre; USD/EUR con espacio. */
  UX42.prefijoMoneda = function () {
    var s = UX42.simboloMoneda();
    return s === 'RD$' ? 'RD$' : s + ' ';
  };
  /* Decimales configurados (2 por defecto). */
  UX42.decimalesCfg = function () {
    var v = UX42.cfgGet();
    var d = v ? Number(v.decimales) : 2;
    return isFinite(d) ? d : 2;
  };
  /* Decimales efectivos: si el usuario los cambió en Configuración, mandan. */
  UX42.dec = function (porDefecto) {
    try {
      if (UX42.cfgCambiada && UX42.cfgCambiada('decimales')) return UX42.decimalesCfg();
    } catch (e) {}
    return porDefecto;
  };

  /* Porcentaje con el formato y los decimales de Configuración. */
  UX42.pct = function (v) {
    return UX42.fmtNum(v, UX42.dec(1)) + ' %';
  };

  UX42.fmtNum = function (v, dec) {
    var n = UX42.num(v);
    /* Formato de número / decimales configurados: se aplican cuando el
       llamador no impone los decimales (dec === undefined). */
    if (UX42.cfgCambiada('formatoNumero') || UX42.cfgCambiada('decimales')) {
      var cfg = window.APP_CFG;
      var d = (dec !== undefined) ? dec : (UX42.cfgCambiada('decimales') ? UX42.decimalesCfg() : 0);
      try { return cfg.numero(n, d); } catch (e) { /* cae al formato histórico */ }
    }
    return n.toLocaleString('es-DO', {
      minimumFractionDigits: dec || 0,
      maximumFractionDigits: (dec === undefined ? 0 : dec)
    });
  };
  /* Formato monetario con el símbolo configurado: RD$1,234,567 */
  UX42.fmtRD = function (v, dec) {
    return UX42.prefijoMoneda() + UX42.fmtNum(v, dec === undefined ? 0 : dec);
  };
  /* Formato monetario en MILLONES (MM = RD$ 1.000.000).
     Una sola escala para todo el producto: nunca se divide por 1e9.
     Decimales adaptativos: se recortan los ceros sobrantes dejando
     siempre al menos un decimal, para que 3.272.200.000 se lea
     "RD$ 3.272,2 MM" y 3.272.219.434 como "RD$ 3.272,22 MM".
     Separador de miles "." y decimal "," (convencion institucional). */
  UX42.fmtMM = function (v, dec) {
    var n = UX42.num(v);
    var simbolo = UX42.simboloMoneda();
    var millones = n / 1000000;
    var neg = millones < 0;
    var abs = Math.abs(millones);

    /* Con preferencia de número/decimales cambiada se aplica ese formato. */
    if (UX42.cfgCambiada('formatoNumero') || UX42.cfgCambiada('decimales')) {
      var cfg = window.APP_CFG;
      var dc = (dec !== undefined) ? dec : (UX42.cfgCambiada('decimales') ? UX42.decimalesCfg() : 2);
      try { return (neg ? '-' : '') + simbolo + ' ' + cfg.numero(abs, dc) + ' MM'; } catch (e) {}
    }

    /* Comportamiento histórico (idéntico por defecto): decimales adaptativos
       con separador de miles "." y decimal ",". */
    var d = (dec === undefined) ? 2 : dec;
    var fijo = abs.toFixed(d);
    if (dec === undefined) {
      fijo = fijo.replace(/(\.\d*?)0+$/, '$1');   /* recorta ceros finales */
      if (/\.$/.test(fijo)) fijo = fijo.slice(0, -1);
      if (fijo.indexOf('.') === -1) fijo += '.0';  /* al menos 1 decimal */
    }

    var partes = fijo.split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    var txt = partes[0] + (partes[1] ? ',' + partes[1] : '');
    return (neg ? '-' : '') + simbolo + ' ' + txt + ' MM';
  };
  /* Estilo histórico de portafolio/fuente: símbolo + millones redondeados con
     separador local ("RD$4,000 MM"). Idéntico por defecto; aplica moneda,
     formato de número y decimales cuando el usuario los cambia. */
  UX42.fmtMMCorto = function (v) {
    var n = UX42.num(v) / 1000000;
    var simbolo = UX42.simboloMoneda();
    if (UX42.cfgCambiada('formatoNumero') || UX42.cfgCambiada('decimales') || UX42.cfgCambiada('moneda')) {
      var cfg = window.APP_CFG;
      var d = UX42.cfgCambiada('decimales') ? UX42.decimalesCfg() : 0;
      try { return UX42.prefijoMoneda() + cfg.numero(n, d) + ' MM'; } catch (e) {}
    }
    return UX42.prefijoMoneda() + Math.round(n).toLocaleString('es-DO') + ' MM';
  };
  UX42.fmtPct = function (v, dec) {
    var n = UX42.num(v);
    if (Math.abs(n) <= 1.0001 && String(v).indexOf('%') === -1) n = n * 100;
    return n.toFixed(dec === undefined ? 1 : dec) + '%';
  };
  UX42.fmtFecha = function (v, opts) {
    if (!v) return '—';
    /* Formato de fecha configurado (por defecto dd/mm/aaaa = comportamiento
       histórico). Se usa el parser de config.js, que interpreta «aaaa-mm-dd»
       como fecha local y no como UTC. */
    if (UX42.cfgCambiada('formatoFecha') && window.APP_CFG) {
      try {
        var pref = window.APP_CFG.fecha(v, opts);
        if (pref) return pref;
      } catch (e) {}
    }
    var d = new Date(v);
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };
  /* Fecha y hora actuales. Consume la zona horaria configurada: con los
     valores por defecto (America/Santo_Domingo) el texto es el histórico. */
  UX42.ahora = function () {
    var v = UX42.cfgGet();
    if (v) {
      if (UX42.cfgCambiada('zonaHoraria')) {
        try {
          return new Intl.DateTimeFormat('es-DO', {
            timeZone: v.zonaHoraria,
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
          }).format(new Date());
        } catch (e) {}
      }
      if (UX42.cfgCambiada('formatoFecha') && window.APP_CFG) {
        try { return window.APP_CFG.fecha(new Date(), { hora: true }); } catch (e) {}
      }
    }
    return new Date().toLocaleString('es-DO');
  };

  /* Semáforo por umbrales: valor >= ok -> 'ok', >= warn -> 'warn', resto 'bad' */
  UX42.nivel = function (valor, ok, warn) {
    var v = UX42.num(valor);
    var tOk = ok === undefined ? 0.95 : ok;
    var tWarn = warn === undefined ? 0.85 : warn;
    if (v >= tOk) return 'ok';
    if (v >= tWarn) return 'warn';
    return 'bad';
  };
  UX42.badgeSemaforo = function (texto, nivel) {
    var mapa = { ok: 'ux-b-ok', warn: 'ux-b-warn', bad: 'ux-b-bad', info: 'ux-b-info', neutral: 'ux-b-neutral' };
    return '<span class="ux-badge ' + (mapa[nivel] || 'ux-b-neutral') + '">' + UX42.escape(texto) + '</span>';
  };
  UX42.barra = function (pct, nivel) {
    var p = Math.max(0, Math.min(100, UX42.num(pct)));
    return '<span class="ux-bar-wrap"><span class="ux-bar' + (nivel ? ' ux-bar-' + nivel : '') + '"><i style="width:' + p + '%"></i></span>'
      + '<span>' + Math.round(p) + '%</span></span>';
  };

  /* ------------------------------------------------------------------
     Fetch con manejo de error homogéneo
  ------------------------------------------------------------------ */
  UX42.fetchJSON = function (url, opts) {
    var o = opts || {};
    return fetch(url, {
      method: o.method || 'GET',
      headers: o.headers || { 'Accept': 'application/json' },
      body: o.body || undefined
    }).then(function (r) {
      if (!r.ok) {
        var err = new Error('HTTP ' + r.status + ' · ' + url);
        err.status = r.status;
        throw err;
      }
      return r.json();
    });
  };

  /* ------------------------------------------------------------------
     Estado de carga / vacío / error (degradación con gracia)
  ------------------------------------------------------------------ */
  UX42.cargando = function (el, msg) {
    if (!el) return;
    el.innerHTML = '<div class="ux42-loading"><div class="ux42-spinner"></div>' + UX42.escape(msg || 'Cargando información…') + '</div>';
  };
  UX42.vacio = function (el, msg) {
    if (!el) return;
    el.innerHTML = '<div class="ux-empty">' + UX42.escape(msg || 'No hay registros para mostrar con los filtros actuales.') + '</div>';
  };
  /* Muestra una tarjeta de error clara + enlaces de vuelta.
     acciones: [{texto, href}] o [{texto, onclick}]  ('Reintentar' se añade solo) */
  UX42.error = function (el, titulo, mensaje, acciones) {
    if (!el) return;
    var ops = acciones || [];
    var html = '<div class="ux42-error">'
      + '<div class="ux42-error-title">' + UX42.escape(titulo || 'No se pudo cargar la información') + '</div>'
      + '<div class="ux42-error-msg">' + UX42.escape(mensaje || 'Verifique que el servidor del aplicativo esté en ejecución y vuelva a intentarlo.') + '</div>'
      + '<div class="ux42-error-actions">';
    html += '<button type="button" data-ux42-retry="1">↻ Reintentar</button>';
    ops.forEach(function (a) {
      if (a.href) html += '<a href="' + UX42.escape(a.href) + '">' + UX42.escape(a.texto) + '</a>';
      else if (a.onclick) html += '<button type="button" data-ux42-act="' + UX42.escape(a.texto) + '">' + UX42.escape(a.texto) + '</button>';
    });
    html += '<a href="inicio.html">← Volver al inicio</a></div></div>';
    el.innerHTML = html;
    var retry = qs('[data-ux42-retry]', el);
    if (retry && typeof el.__ux42retry === 'function') retry.addEventListener('click', el.__ux42retry);
    else if (retry) retry.addEventListener('click', function () { window.location.reload(); });
    ops.forEach(function (a) {
      if (a.onclick) {
        var b = qs('[data-ux42-act="' + a.texto + '"]', el);
        if (b) b.addEventListener('click', a.onclick);
      }
    });
  };
  /* Registra la función de reintento de una vista */
  UX42.onReintentar = function (el, fn) { if (el) el.__ux42retry = fn; };

  /* ------------------------------------------------------------------
     (b) Sistema de toasts
  ------------------------------------------------------------------ */
  var TOAST_ICON = { ok: '✔', error: '✖', warn: '⚠', info: 'ℹ' };
  var TOAST_TITLE = { ok: 'Listo', error: 'Error', warn: 'Atención', info: 'Información' };

  function contenedorToasts() {
    var c = document.getElementById('ux42-toasts');
    if (!c) {
      c = document.createElement('div');
      c.id = 'ux42-toasts';
      c.setAttribute('aria-live', 'polite');
      c.setAttribute('aria-atomic', 'true');
      document.body.appendChild(c);
    }
    return c;
  }

  UX42.toast = function (msg, tipo, opts) {
    var o = opts || {};
    var t = tipo || 'info';
    /* Preferencia «avisos flotantes»: se silencian SOLO los éxitos (queda
       constancia en consola). Los errores y advertencias se muestran siempre:
       la configuración no debe ocultar fallos. */
    var tipoOriginal = String(tipo || 'info').toLowerCase();
    var esExito = (tipoOriginal === 'ok' || tipoOriginal === 'success');
    var vCfg = UX42.cfgGet();
    if (vCfg && vCfg.toasts === false && esExito) {
      try { console.info('[aviso silenciado por configuración] ' + msg); } catch (e) {}
      return { cerrado: true, suprimido: true };
    }
    if (!TOAST_TITLE[t]) t = 'info';
    var c = contenedorToasts();
    var el = document.createElement('div');
    el.className = 'ux42-toast ux42-toast-' + t;
    el.setAttribute('role', t === 'error' ? 'alert' : 'status');
    el.innerHTML = '<div class="ux42-toast-icon">' + TOAST_ICON[t] + '</div>'
      + '<div class="ux42-toast-body">'
      + '<div class="ux42-toast-title">' + UX42.escape(o.titulo || TOAST_TITLE[t]) + '</div>'
      + '<div class="ux42-toast-msg">' + UX42.escape(msg) + '</div></div>'
      + '<button type="button" class="ux42-toast-close" aria-label="Cerrar notificación">×</button>';
    c.appendChild(el);

    var cerrado = false;
    function cerrar() {
      if (cerrado) return;
      cerrado = true;
      el.classList.add('ux42-toast-out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
    }
    qs('.ux42-toast-close', el).addEventListener('click', cerrar);
    setTimeout(cerrar, o.durar || (t === 'error' ? 6500 : 4200));
    return { cerrar: cerrar, el: el };
  };
  /* Alias global solicitado en el spec */
  window.toast = function (msg, tipo, opts) { return UX42.toast(msg, tipo, opts); };

  /* ------------------------------------------------------------------
     (c) Filtros persistentes en la URL
  ------------------------------------------------------------------ */
  function urlActual() { return new URL(window.location.href); }

  UX42.getFiltro = function (nombre, porDefecto) {
    var v = urlActual().searchParams.get(nombre);
    if (v === null || v === '') return porDefecto === undefined ? '' : porDefecto;
    return v;
  };
  UX42.getFiltros = function () {
    var out = {};
    urlActual().searchParams.forEach(function (v, k) { out[k] = v; });
    return out;
  };
  UX42.setFiltro = function (nombre, valor, opts) {
    var o = opts || {};
    var u = urlActual();
    if (valor === null || valor === undefined || valor === '') u.searchParams.delete(nombre);
    else u.searchParams.set(nombre, valor);
    var nueva = u.pathname + (u.searchParams.toString() ? '?' + u.searchParams.toString() : '') + (o.hash === false ? '' : u.hash);
    if (o.reemplazar === false) window.history.pushState({ ux42: true }, '', nueva);
    else window.history.replaceState({ ux42: true }, '', nueva);
    if (o.notificar !== false && typeof UX42.__onFiltro === 'function') UX42.__onFiltro(nombre, valor);
    return nueva;
  };
  UX42.setFiltros = function (obj, opts) {
    var keys = Object.keys(obj || {});
    if (!keys.length) return window.location.href;
    keys.forEach(function (k, i) {
      UX42.setFiltro(k, obj[k], { reemplazar: opts && opts.reemplazar, notificar: i === keys.length - 1, hash: opts && opts.hash });
    });
    return window.location.href;
  };
  UX42.limpiarFiltros = function (opts) {
    var u = urlActual();
    u.search = '';
    var o = opts || {};
    var nueva = u.pathname + (o.hash === false ? '' : u.hash);
    window.history.replaceState({ ux42: true }, '', nueva);
    if (o.notificar !== false && typeof UX42.__onFiltro === 'function') UX42.__onFiltro(null, null);
  };
  /* Al navegar atrás/adelante se re-aplica el estado desde la URL */
  UX42.aplicarFiltrosDesdeURL = function (render) {
    window.addEventListener('popstate', function () {
      if (typeof render === 'function') render(UX42.getFiltros());
    });
  };

  /* Chips de filtro activos (lee la URL y deja quitar cada filtro con ✕) */
  UX42.actualizarChips = function (contenedor, defs, onCambio) {
    var el = typeof contenedor === 'string' ? qs(contenedor) : contenedor;
    if (!el) return;
    var defs2 = defs || [];
    var activos = UX42.getFiltros();
    var html = '';
    var hay = false;
    defs2.forEach(function (d) {
      var v = activos[d.key];
      if (v === undefined || v === '') return;
      hay = true;
      var etiqueta = d.etiqueta || d.key;
      var texto = v;
      if (d.map && d.map[v] !== undefined) texto = d.map[v];
      html += '<span class="ux-chip ux-chip-chip">' + UX42.escape(etiqueta) + ': ' + UX42.escape(texto)
        + '<button type="button" data-ux42-quitar="' + UX42.escape(d.key) + '" title="Quitar filtro">×</button></span>';
    });
    if (hay) html += '<button type="button" class="ux-chip-clear" data-ux42-limpiar="1">✕ Limpiar todos los filtros</button>';
    el.innerHTML = html;
    qsa('[data-ux42-quitar]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        UX42.setFiltro(b.getAttribute('data-ux42-quitar'), '', { notificar: false });
        if (typeof onCambio === 'function') onCambio();
      });
    });
    var limpiar = qs('[data-ux42-limpiar]', el);
    if (limpiar) limpiar.addEventListener('click', function () {
      UX42.limpiarFiltros({ notificar: false });
      if (typeof onCambio === 'function') onCambio();
    });
  };

  /* ------------------------------------------------------------------
     (d) Toggle de modo oscuro persistido en localStorage
  ------------------------------------------------------------------ */
  var LS_TEMA = 'gestion_tema';

  function leerTema() {
    try {
    /* v4.2 usaba 'ux42-tema' con 'dark'/'light'. Se migra a gestion_tema
       con 'oscuro'/'claro' para no arrastrar dos claves en conflicto. */
    var v = window.localStorage.getItem(LS_TEMA);
    if (!v) {
      var viejo = window.localStorage.getItem('ux42-tema');
      if (viejo) {
        v = (viejo === 'dark') ? 'oscuro' : 'claro';
        window.localStorage.setItem(LS_TEMA, v);
        window.localStorage.removeItem('ux42-tema');
      }
    }
    if (v === 'dark') v = 'oscuro';
    if (v === 'light') v = 'claro';
    return v || '';
  } catch (e) { return ''; }
  }
  function guardarTema(v) {
    try {
    var norm = (v === 'dark' || v === 'oscuro') ? 'oscuro' : 'claro';
    window.localStorage.setItem(LS_TEMA, norm);
  } catch (e) { /* modo privado: se ignora */ }
  }

  UX42.temaOscuro = function (activar) {
    if (activar === undefined) return document.body.classList.contains('dark');
    document.body.classList.toggle('dark', !!activar);
    guardarTema(activar ? 'dark' : 'claro');
    var btn = qs('#ux42-dark-toggle');
    if (btn) {
      var ico = qs('span[data-ux42-ico]', btn);
      if (ico) ico.textContent = activar ? '☀' : '🌙';
      btn.setAttribute('aria-pressed', activar ? 'true' : 'false');
      btn.title = activar ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    }
    return !!activar;
  };
  UX42.toggleTemaOscuro = function () { return UX42.temaOscuro(!UX42.temaOscuro()); };

  /* Inyecta el botón 🌙 en el header (antes del bloque .nav, o al final) */
  UX42.inyectarToggleTema = function (header) {
    var h = typeof header === 'string' ? qs(header) : (header || qs('header'));
    if (!h || qs('#ux42-dark-toggle')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'ux42-dark-toggle';
    btn.className = 'ux42-dark-toggle';
    btn.setAttribute('aria-pressed', UX42.temaOscuro() ? 'true' : 'false');
    btn.title = UX42.temaOscuro() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    btn.innerHTML = '<span data-ux42-ico>' + (UX42.temaOscuro() ? '☀' : '🌙') + '</span><span>Modo oscuro</span>';
    btn.addEventListener('click', function () { UX42.toggleTemaOscuro(); });
    var nav = qs('.nav', h);
    if (nav && nav.parentNode) nav.parentNode.insertBefore(btn, nav);
    else h.appendChild(btn);
  };

  /* Aplica el tema guardado lo antes posible (evita parpadeo) */
  (function aplicarTemaInicial() {
    var t = leerTema();
    if (t === 'dark') document.documentElement.classList.add('ux42-dark-pendiente');
    function aplicar() {
      if (t === 'dark') { document.body.classList.add('dark'); }
      document.documentElement.classList.remove('ux42-dark-pendiente');
    }
    if (document.body) aplicar();
    else document.addEventListener('DOMContentLoaded', aplicar);
  })();

  /* ------------------------------------------------------------------
     (e) Exportación de tabla a CSV
  ------------------------------------------------------------------ */
  function celdaCSV(v) {
    var s = (v === null || v === undefined) ? '' : String(v);
    s = s.replace(/\s+/g, ' ').trim();
    if (/[";\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function descargar(blob, nombre) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  /* Exporta la tabla VISIBLE (respetando filtros y orden actual).
     tabla: selector CSS o elemento <table>. Solo exporta las columnas que no
     tengan data-ux-csv="off". Separador ';' (Excel en español) y BOM UTF-8. */
  UX42.exportarTablaACSV = function (nombre, tabla) {
    var el = typeof tabla === 'string' ? qs(tabla) : (tabla || qs('main table, table'));
    if (!el) {
      UX42.toast('No se encontró una tabla para exportar en esta vista.', 'warn');
      return;
    }
    var ths = qsa('thead th', el);
    var filas = [];
    var i;

    /* Cabeceras: descarta columnas marcadas como no exportables */
    var columnas = [];
    ths.forEach(function (th, idx) {
      if (th.getAttribute('data-ux-csv') === 'off') return;
      columnas.push(idx);
    });
    if (!columnas.length) columnas = ths.map(function (th, idx) { return idx; });

    var cab = columnas.map(function (idx) {
      return celdaCSV((ths[idx].innerText || ths[idx].textContent || '').replace(/[▲▼↕]/g, ''));
    });
    filas.push(cab.join(';'));

    qsa('tbody tr', el).forEach(function (tr) {
      if (tr.style.display === 'none' || tr.getAttribute('data-ux-oculto') === '1') return;
      var tds = qsa('td', tr);
      if (!tds.length) return;
      var fila = columnas.map(function (idx) {
        var td = tds[idx];
        if (!td) return '';
        var b = qs('.ux-bar i', td);
        var txt = (td.innerText || td.textContent || '');
        if (b) {
          var w = (b.style.width || '').replace('%', '');
          txt = (txt || '').replace(/%/g, '').trim() + (w ? '' : '');
        }
        return celdaCSV(txt);
      });
      filas.push(fila.join(';'));
    });

    if (filas.length <= 1) {
      UX42.toast('La tabla no tiene filas visibles; ajuste los filtros antes de exportar.', 'warn');
      return;
    }

    var base = (nombre || 'exportacion_gestion').replace(/[^\w\-]+/g, '_');
    var fecha = new Date().toISOString().slice(0, 10);
    var blob = new Blob(['\ufeff' + filas.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    descargar(blob, base + '_' + fecha + '.csv');
    UX42.toast('Se descargó el CSV con ' + (filas.length - 1) + ' fila(s) visibles.', 'ok', { titulo: 'Exportación lista' });
  };

  /* ------------------------------------------------------------------
     (a) Búsqueda global Ctrl+K -> /api/buscar?q=
  ------------------------------------------------------------------ */
  var buscarAbierto = false;
  var buscarTimer = null;
  var buscarIndice = -1;
  var ultimosResultados = [];

  function construirModalBusqueda() {
    var wrap = document.createElement('div');
    wrap.id = 'ux42-search-backdrop';
    wrap.className = 'ux42-search-backdrop ux-hidden';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Búsqueda global');
    wrap.innerHTML =
      '<div class="ux42-search-modal">'
      + '<div class="ux42-search-head">'
      + '<span class="ux42-search-ico">🔍</span>'
      + '<input id="ux42-search-input" class="ux42-search-input" type="search" autocomplete="off" '
      + 'placeholder="Buscar proyectos, riesgos, issues, RFC, lecciones…" aria-label="Texto a buscar">'
      + '<span class="ux42-search-kbd">Esc</span>'
      + '</div>'
      + '<div id="ux42-search-list" class="ux42-search-list" role="listbox">'
      + '<div class="ux42-search-empty">Escriba al menos 2 caracteres para buscar en todo el portafolio.</div>'
      + '</div>'
      + '<div class="ux42-search-foot">'
      + '<span><kbd>↑</kbd> <kbd>↓</kbd> navegar · <kbd>Enter</kbd> abrir</span>'
      + '<span>Búsqueda global PLATAFORMA · Ctrl+K</span>'
      + '</div></div>';
    document.body.appendChild(wrap);

    var input = qs('#ux42-search-input', wrap);
    input.addEventListener('input', function () {
      var q = input.value.trim();
      clearTimeout(buscarTimer);
      if (q.length < 2) {
        pintarResultados([]);
        qs('#ux42-search-list', wrap).innerHTML =
          '<div class="ux42-search-empty">Escriba al menos 2 caracteres para buscar en todo el portafolio.</div>';
        return;
      }
      qs('#ux42-search-list', wrap).innerHTML =
        '<div class="ux42-loading" style="padding:26px"><div class="ux42-spinner" style="width:22px;height:22px"></div>Buscando…</div>';
      buscarTimer = setTimeout(function () { ejecutarBusqueda(q); }, 240);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); moverSeleccion(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moverSeleccion(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var act = qs('.ux42-search-item.is-active', wrap) || qs('.ux42-search-item', wrap);
        if (act) abrirResultado(act);
      }
    });
    wrap.addEventListener('mousedown', function (e) {
      if (e.target === wrap) UX42.buscarCerrar();
    });
    qs('#ux42-search-list', wrap).addEventListener('click', function (e) {
      var it = e.target.closest ? e.target.closest('.ux42-search-item') : null;
      if (it) abrirResultado(it);
    });
    return wrap;
  }

  function abrirResultado(el) {
    var url = el.getAttribute('data-url');
    var titulo = el.getAttribute('data-titulo') || '';
    UX42.buscarCerrar();
    if (!url) { UX42.toast('El resultado "' + titulo + '" no tiene destino navegable.', 'warn'); return; }
    window.location.href = url;
  }

  function moverSeleccion(delta) {
    var wrap = qs('#ux42-search-backdrop');
    if (!wrap) return;
    var items = qsa('.ux42-search-item', wrap);
    if (!items.length) return;
    buscarIndice = (buscarIndice + delta + items.length) % items.length;
    items.forEach(function (it, i) { it.classList.toggle('is-active', i === buscarIndice); });
    var act = items[buscarIndice];
    if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
  }

  function normalizarResultados(data) {
    if (!data) return [];
    var lista = data.resultados || data.results || data.items || [];
    if (!Array.isArray(lista)) lista = [];
    return lista.map(function (r) {
      return {
        tipo: r.tipo || r.type || 'registro',
        titulo: r.titulo || r.title || r.nombre || r.id || '(sin título)',
        descripcion: r.descripcion || r.detalle || r.subtitulo || '',
        url: r.url || r.href || r.link || '',
        relevancia: r.relevancia || 0
      };
    });
  }

  function pintarResultados(lista) {
    ultimosResultados = lista;
    buscarIndice = lista.length ? 0 : -1;
    var cont = qs('#ux42-search-list');
    if (!cont) return;
    if (!lista.length) return;
    cont.innerHTML = lista.map(function (r, i) {
      return '<a class="ux42-search-item' + (i === 0 ? ' is-active' : '') + '" role="option" '
        + 'data-url="' + UX42.escape(r.url) + '" data-titulo="' + UX42.escape(r.titulo) + '">'
        + '<div class="ux42-search-item-top"><span class="ux42-search-tipo">' + UX42.escape(r.tipo) + '</span>'
        + '<span class="ux42-search-titulo">' + UX42.escape(r.titulo) + '</span></div>'
        + (r.descripcion ? '<div class="ux42-search-desc">' + UX42.escape(r.descripcion) + '</div>' : '')
        + '</a>';
    }).join('');
  }

  function ejecutarBusqueda(q) {
    UX42.buscar(q, function (err, data) {
      var cont = qs('#ux42-search-list');
      if (!cont) return;
      if (err) {
        cont.innerHTML = '<div class="ux42-search-empty" style="color:var(--bad-fg)">'
          + 'No se pudo completar la búsqueda (el servicio /api/buscar no respondió).<br>'
          + '<span class="ux-small ux-muted">Puede seguir navegando con el menú lateral.</span></div>';
        return;
      }
      var lista = normalizarResultados(data);
      if (!lista.length) {
        cont.innerHTML = '<div class="ux42-search-empty">Sin resultados para “' + UX42.escape(q) + '”.</div>';
        return;
      }
      pintarResultados(lista);
    });
  }

  /* Consulta /api/buscar?q= ; cb(error, data) */
  UX42.buscar = function (q, cb) {
    var url = '/api/buscar?q=' + encodeURIComponent(q || '');
    UX42.fetchJSON(url).then(function (data) {
      if (typeof cb === 'function') cb(null, data);
    }).catch(function (e) {
      if (typeof cb === 'function') cb(e, null);
    });
  };

  UX42.buscarAbrir = function () {
    var wrap = qs('#ux42-search-backdrop') || construirModalBusqueda();
    wrap.classList.remove('ux-hidden');
    buscarAbierto = true;
    var input = qs('#ux42-search-input', wrap);
    if (input) { input.value = ''; setTimeout(function () { input.focus(); }, 30); }
  };
  UX42.buscarCerrar = function () {
    var wrap = qs('#ux42-search-backdrop');
    if (wrap) wrap.classList.add('ux-hidden');
    buscarAbierto = false;
    clearTimeout(buscarTimer);
  };

  document.addEventListener('keydown', function (e) {
    var ctrlK = (e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K');
    var barra = e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ''));
    if (ctrlK || barra) {
      e.preventDefault();
      if (buscarAbierto) UX42.buscarCerrar(); else UX42.buscarAbrir();
    } else if (e.key === 'Escape' && buscarAbierto) {
      UX42.buscarCerrar();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D')) {
      e.preventDefault();
      UX42.toggleTemaOscuro();
    }
  });

  /* ------------------------------------------------------------------
     Exportación global del namespace
  ------------------------------------------------------------------ */
  UX42.qs = qs;
  UX42.qsa = qsa;
  window.UX42 = UX42;

})(window, document);
