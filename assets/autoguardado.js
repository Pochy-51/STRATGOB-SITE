/* Autoguardado y recuperación de borradores — Plataforma PGE V6.1.
 *
 * Pendiente D8 del plan de diseño. Mientras el usuario escribe en un
 * formulario se guarda un borrador local; si cierra la pestaña o recarga,
 * la vista le ofrece recuperarlo.
 *
 * Reglas:
 *   · Observa input, select y textarea dentro de <form> y de contenedores
 *     con data-borrador (data-borrador="off" los excluye).
 *   · Guarda cada 3 s si hubo cambios y también en cada evento change.
 *   · Clave de localStorage: gestion.borrador.<ruta> (ruta = pathname + search).
 *   · Contenido: { url, fecha, campos: { name|id: valor } }.
 *   · Al cargar, si el borrador tiene menos de 24 h muestra una banda sobre
 *     <main>: «Hay un borrador sin guardar de las HH:MM · [Restaurar]
 *     [Descartar]».
 *   · El borrador se borra al enviar el formulario o al pulsar Descartar.
 *   · Todo acceso a localStorage va en try/catch: si falla (modo privado,
 *     cuota llena, almacenamiento deshabilitado) la vista sigue funcionando.
 *
 * Expone: window.APP_AUTOGUARDADO = { restaurar, descartar, guardar }.
 */
(function (window, document) {
  'use strict';
  if (!window || window.APP_AUTOGUARDADO) return;

  var PREFIJO = 'gestion.borrador.';
  var VIGENCIA = 24 * 60 * 60 * 1000;   /* 24 horas */
  var INTERVALO = 3000;                  /* 3 segundos */
  var ID_BANDA = 'gestionBorradorBanda';

  var sucio = false;
  var restaurando = false;

  var CSS = [
    '.gestion-borrador-banda{display:flex;align-items:center;gap:9px;flex-wrap:wrap;',
    'margin:10px 24px 0;padding:8px 12px;background:#fffbeb;border:1px solid #fcd34d;',
    'border-radius:10px;color:#92400e;',
    'font:600 12px/1.4 "Segoe UI",Arial,sans-serif}',
    '.gestion-borrador-banda .gestion-borrador-ico{font-size:14px;line-height:1}',
    '.gestion-borrador-banda .gestion-borrador-txt{flex:1 1 240px;min-width:0}',
    '.gestion-borrador-banda .gestion-borrador-sep{color:#d97706;font-weight:800}',
    '.gestion-borrador-banda button{border:1px solid #f59e0b;background:#fff;color:#92400e;',
    'border-radius:7px;padding:4px 10px;cursor:pointer;',
    'font:800 11px "Segoe UI",Arial,sans-serif;white-space:nowrap}',
    '.gestion-borrador-banda button:hover{background:#fef3c7}',
    '.gestion-borrador-banda .gestion-borrador-x{border:none;background:transparent;color:#b45309;',
    'font-size:16px;line-height:1;padding:1px 6px;margin-left:2px}',
    '.gestion-borrador-banda .gestion-borrador-x:hover{background:#fef3c7}',
    'body.dark .gestion-borrador-banda{background:#3a2a0a;border-color:#a16207;color:#fcd34d}',
    'body.dark .gestion-borrador-banda button{background:#1c2a3f;border-color:#a16207;color:#fcd34d}',
    'body.dark .gestion-borrador-banda .gestion-borrador-x{background:transparent}',
    '@media (max-width:640px){.gestion-borrador-banda{margin:8px 12px 0;padding:8px 10px}}',
    '@media print{.gestion-borrador-banda{display:none!important}}'
  ].join('');

  /* ------------------------------------------------------------------ */
  /* Utilidades defensivas                                              */
  /* ------------------------------------------------------------------ */
  function esc(s) { return window.esc(s); }

  function dos(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function rutaActual() {
    try {
      var l = window.location || {};
      var p = String(l.pathname || '/');
      if (!p) p = '/';
      return p + String(l.search || '');
    } catch (e) {
      return '/';
    }
  }

  function urlActual() {
    try {
      return String(window.location.href || rutaActual());
    } catch (e) {
      return rutaActual();
    }
  }

  function clave() {
    return PREFIJO + rutaActual();
  }

  function lsGet(k) {
    try {
      return window.localStorage ? window.localStorage.getItem(k) : null;
    } catch (e) {
      return null;
    }
  }

  function lsSet(k, v) {
    try {
      if (!window.localStorage) return false;
      window.localStorage.setItem(k, v);
      return true;
    } catch (e) {
      return false;
    }
  }

  function lsDel(k) {
    try {
      if (window.localStorage) window.localStorage.removeItem(k);
    } catch (e) {}
  }

  function inyectarCSS() {
    try {
      if (document.getElementById('gestion-autoguardado-css')) return;
      if (!document.head || !document.createElement) return;
      var st = document.createElement('style');
      st.id = 'gestion-autoguardado-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /* Lectura del borrador                                               */
  /* ------------------------------------------------------------------ */
  function leer() {
    var bruto = lsGet(clave());
    if (!bruto) return null;
    var d = null;
    try {
      d = JSON.parse(bruto);
    } catch (e) {
      return null;
    }
    if (!d || typeof d !== 'object' || !d.campos || typeof d.campos !== 'object') {
      return null;
    }
    var f = Number(d.fecha);
    if (!isFinite(f) || f <= 0) return null;
    /* Vencido: se descarta para no ofrecer borradores viejos. */
    if (Date.now() - f > VIGENCIA) {
      lsDel(clave());
      return null;
    }
    return d;
  }

  /* ------------------------------------------------------------------ */
  /* Campos observados                                                  */
  /* ------------------------------------------------------------------ */
  function claveCampo(el) {
    try {
      var k = String(el.name || el.id || '').trim();
      if (!k) return '';
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return '';
      return k;
    } catch (e) {
      return '';
    }
  }

  function admite(el) {
    if (!el || !el.tagName) return false;
    var tag = String(el.tagName).toUpperCase();
    if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') return false;
    try {
      if (el.disabled || el.readOnly) return false;
      if (el.getAttribute('data-no-borrador') !== null) return false;
      if (el.getAttribute('data-borrador') === 'off') return false;
    } catch (e) {}
    if (tag === 'INPUT') {
      var tipo = String(el.type || 'text').toLowerCase();
      if (tipo === 'password' || tipo === 'file' ||
          tipo === 'submit' || tipo === 'button' || tipo === 'reset' ||
          tipo === 'image' || tipo === 'hidden') return false;
    }
    return !!claveCampo(el);
  }

  function contenedores() {
    var lista = [];
    try {
      lista = Array.prototype.slice.call(document.querySelectorAll('form, [data-borrador]'));
    } catch (e) {
      return [];
    }
    var out = [];
    for (var i = 0; i < lista.length; i++) {
      var c = lista[i];
      try {
        if (c.getAttribute && c.getAttribute('data-borrador') === 'off') continue;
      } catch (e) {}
      if (out.indexOf(c) === -1) out.push(c);
    }
    return out;
  }

  function campos() {
    var cajas = contenedores();
    var vistos = [];
    var out = [];
    for (var c = 0; c < cajas.length; c++) {
      var lista = [];
      try {
        lista = Array.prototype.slice.call(
          cajas[c].querySelectorAll('input, select, textarea'));
      } catch (e) {
        continue;
      }
      for (var i = 0; i < lista.length; i++) {
        var el = lista[i];
        if (vistos.indexOf(el) !== -1) continue;
        if (!admite(el)) continue;
        vistos.push(el);
        out.push(el);
      }
    }
    return out;
  }

  function enContenedor(el) {
    var p = el;
    var pasos = 0;
    while (p && pasos++ < 60) {
      try {
        var tag = String(p.tagName || '').toUpperCase();
        if (tag === 'FORM') return true;
        if (p.getAttribute) {
          var v = p.getAttribute('data-borrador');
          if (v !== null && v !== 'off') return true;
        }
      } catch (e) {}
      p = p.parentNode;
    }
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* Recolectar y restaurar valores                                     */
  /* ------------------------------------------------------------------ */
  function valorCampo(el) {
    var tag = String(el.tagName || '').toUpperCase();
    if (tag === 'SELECT') {
      if (el.multiple) {
        var vals = [];
        try {
          for (var i = 0; i < el.options.length; i++) {
            if (el.options[i].selected) vals.push(String(el.options[i].value));
          }
        } catch (e) {}
        return vals;
      }
      return String(el.value == null ? '' : el.value);
    }
    if (tag === 'INPUT') {
      var tipo = String(el.type || 'text').toLowerCase();
      if (tipo === 'checkbox' || tipo === 'radio') {
        return el.checked ? String(el.value || 'on') : '';
      }
    }
    return String(el.value == null ? '' : el.value);
  }

  function agregar(obj, k, v) {
    if (v === '' || v === null || v === undefined) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) obj[k] = '';
      return;
    }
    if (Array.isArray(v) && v.length === 0) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) obj[k] = '';
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(obj, k) || obj[k] === '') {
      obj[k] = v;
      return;
    }
    if (Array.isArray(obj[k])) {
      var nuevos = Array.isArray(v) ? v : [v];
      for (var i = 0; i < nuevos.length; i++) {
        if (obj[k].indexOf(nuevos[i]) === -1) obj[k].push(nuevos[i]);
      }
      return;
    }
    if (Array.isArray(v)) {
      obj[k] = [obj[k]].concat(v);
      return;
    }
    if (obj[k] !== v) obj[k] = [obj[k], v];
  }

  function recolectar(lista) {
    var obj = {};
    for (var i = 0; i < lista.length; i++) {
      var el = lista[i];
      var k = claveCampo(el);
      if (!k) continue;
      agregar(obj, k, valorCampo(el));
    }
    return obj;
  }

  function tieneDatos(obj) {
    for (var k in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
      var v = obj[k];
      if (Array.isArray(v)) {
        if (v.length) return true;
      } else if (v !== '' && v !== null && v !== undefined) {
        return true;
      }
    }
    return false;
  }

  function disparar(el) {
    try {
      if (typeof window.Event === 'function') {
        el.dispatchEvent(new window.Event('input', { bubbles: true }));
        el.dispatchEvent(new window.Event('change', { bubbles: true }));
        return;
      }
    } catch (e) {}
    try {
      var ev = document.createEvent('HTMLEvents');
      ev.initEvent('input', true, false);
      el.dispatchEvent(ev);
      ev = document.createEvent('HTMLEvents');
      ev.initEvent('change', true, false);
      el.dispatchEvent(ev);
    } catch (e) {}
  }

  function aplicarCampo(el, v) {
    var tag = String(el.tagName || '').toUpperCase();
    var i;

    if (tag === 'INPUT') {
      var tipo = String(el.type || 'text').toLowerCase();

      if (tipo === 'checkbox') {
        var propio = String(el.value == null ? 'on' : (el.value || 'on'));
        var marcado;
        if (Array.isArray(v)) {
          marcado = v.map(String).indexOf(propio) !== -1;
        } else {
          var sv = String(v);
          marcado = sv === propio ||
            (propio === 'on' && (sv === '1' || sv === 'true' || sv === 'on'));
        }
        el.checked = marcado;
        disparar(el);
        return true;
      }

      if (tipo === 'radio') {
        var valor = String(el.value == null ? '' : el.value);
        var on = Array.isArray(v)
          ? v.map(String).indexOf(valor) !== -1
          : String(v) === valor;
        el.checked = on;
        disparar(el);
        return true;
      }
    }

    if (tag === 'SELECT') {
      var valores = Array.isArray(v) ? v.map(String) : [String(v)];
      var hay = false;
      try {
        for (i = 0; i < el.options.length; i++) {
          var opt = el.options[i];
          var sel = valores.indexOf(String(opt.value)) !== -1;
          opt.selected = sel;
          if (sel) hay = true;
        }
      } catch (e) {
        return false;
      }
      if (!hay && valores.length && valores[0] !== '') return false;
      disparar(el);
      return true;
    }

    try {
      el.value = Array.isArray(v) ? v.join(', ') : String(v == null ? '' : v);
    } catch (e) {
      return false;
    }
    disparar(el);
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Banda de recuperación                                              */
  /* ------------------------------------------------------------------ */
  function hora(f) {
    try {
      var d = new Date(Number(f));
      if (isNaN(d.getTime())) return '--:--';
      return dos(d.getHours()) + ':' + dos(d.getMinutes());
    } catch (e) {
      return '--:--';
    }
  }

  function ocultarBanda() {
    try {
      var b = document.getElementById(ID_BANDA);
      if (b && b.parentNode) b.parentNode.removeChild(b);
    } catch (e) {}
  }

  function mostrarBanda(d) {
    try {
      if (!d || !d.campos) return;
      if (document.getElementById(ID_BANDA)) return;
      var main = document.querySelector('main');
      if (!main || !main.parentNode) return;

      var banda = document.createElement('div');
      banda.id = ID_BANDA;
      banda.className = 'gestion-borrador-banda no-print';
      banda.setAttribute('role', 'region');
      banda.setAttribute('aria-label', 'Borrador sin guardar');
      banda.innerHTML = ''
        + '<span class="gestion-borrador-ico" aria-hidden="true">💾</span>'
        + '<span class="gestion-borrador-txt">Hay un borrador sin guardar de las '
        + esc(hora(d.fecha)) + '</span>'
        + '<span class="gestion-borrador-sep" aria-hidden="true">·</span>'
        + '<button type="button" data-borrador-accion="restaurar">Restaurar</button>'
        + '<button type="button" data-borrador-accion="descartar">Descartar</button>'
        + '<button type="button" class="gestion-borrador-x" aria-label="Ocultar el aviso">×</button>';
      main.parentNode.insertBefore(banda, main);

      var br = banda.querySelector('[data-borrador-accion="restaurar"]');
      if (br) br.addEventListener('click', function () { restaurar(); });
      var bd = banda.querySelector('[data-borrador-accion="descartar"]');
      if (bd) bd.addEventListener('click', function () { descartar(); });
      var bx = banda.querySelector('.gestion-borrador-x');
      if (bx) bx.addEventListener('click', ocultarBanda);
    } catch (e) {}
  }

  function aviso(texto, tipo, titulo) {
    try {
      if (window.UX42 && typeof window.UX42.toast === 'function') {
        window.UX42.toast(texto, tipo || 'info', { titulo: titulo });
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* API pública                                                       */
  /* ------------------------------------------------------------------ */
  function guardar() {
    if (restaurando) return null;
    try {
      var lista = campos();
      if (!lista.length) return null;
      var datos = recolectar(lista);
      if (!tieneDatos(datos)) {
        lsDel(clave());
        sucio = false;
        return null;
      }
      var d = {
        url: urlActual(),
        fecha: Date.now(),
        campos: datos
      };
      if (!lsSet(clave(), JSON.stringify(d))) {
        sucio = false;
        return null;
      }
      sucio = false;
      return d;
    } catch (e) {
      return null;
    }
  }

  function restaurar() {
    var d = null;
    try {
      d = leer();
    } catch (e) {
      return false;
    }
    if (!d) return false;

    var puestos = 0;
    restaurando = true;
    try {
      var lista = campos();
      for (var i = 0; i < lista.length; i++) {
        var el = lista[i];
        var k = claveCampo(el);
        if (!k || !Object.prototype.hasOwnProperty.call(d.campos, k)) continue;
        try {
          if (aplicarCampo(el, d.campos[k])) puestos++;
        } catch (e) {}
      }
    } catch (e) {
      /* nunca romper la vista por un campo problemático */
    } finally {
      restaurando = false;
    }

    if (puestos) {
      sucio = false;
      ocultarBanda();
      aviso('Se recuperó el borrador de las ' + hora(d.fecha) + '.',
        'ok', 'Borrador restaurado');
      return true;
    }
    aviso('El borrador no coincide con los campos de esta vista.', 'warn',
      'No se pudo restaurar');
    return false;
  }

  function descartar(silencioso) {
    try {
      lsDel(clave());
    } catch (e) {}
    sucio = false;
    ocultarBanda();
    if (!silencioso) {
      aviso('Se descartó el borrador sin guardar.', 'info', 'Borrador descartado');
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Eventos e instalación                                              */
  /* ------------------------------------------------------------------ */
  function alEntrada(ev) {
    try {
      if (restaurando) return;
      var el = ev && ev.target;
      if (!el || !el.tagName) return;
      var tag = String(el.tagName).toUpperCase();
      if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') return;
      if (!enContenedor(el)) return;
      sucio = true;
    } catch (e) {}
  }

  function alCambio(ev) {
    try {
      if (restaurando) return;
      var el = ev && ev.target;
      if (!el || !el.tagName) return;
      if (!enContenedor(el)) return;
      sucio = true;
      guardar();
    } catch (e) {}
  }

  function alEnviar(ev) {
    try {
      var f = ev && ev.target;
      if (!f || String(f.tagName || '').toUpperCase() !== 'FORM') return;
      descartar(true);
    } catch (e) {}
  }

  function init() {
    try { inyectarCSS(); } catch (e) {}
    try {
      var d = leer();
      if (d) mostrarBanda(d);
    } catch (e) {}

    try {
      if (document && typeof document.addEventListener === 'function') {
        document.addEventListener('input', alEntrada, true);
        document.addEventListener('change', alCambio, true);
        document.addEventListener('submit', alEnviar, true);
        document.addEventListener('visibilitychange', function () {
          try {
            if (document.visibilityState === 'hidden' && sucio) guardar();
          } catch (e) {}
        });
      }
    } catch (e) {}

    try {
      setInterval(function () {
        if (sucio) guardar();
      }, INTERVALO);
    } catch (e) {}

    try {
      if (window && typeof window.addEventListener === 'function') {
        window.addEventListener('pagehide', function () {
          if (sucio) guardar();
        });
      }
    } catch (e) {}
  }

  window.APP_AUTOGUARDADO = {
    restaurar: restaurar,
    descartar: descartar,
    guardar: guardar
  };

  try {
    if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  } catch (e) {
    try { init(); } catch (e2) {}
  }
})(window, document);
