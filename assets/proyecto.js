/* Selector de proyecto activo — Plataforma PGE V6.1.
 *
 * Un gestor trabaja con varios proyectos a la vez. Este selector se inyecta en
 * la barra superior de TODAS las interfaces: al cambiar de proyecto se guarda
 * en el servidor y la vista se recarga, de modo que cronograma, avance,
 * líneas base, costos y recursos muestran siempre el mismo proyecto.
 *
 * Respeta la configuración del usuario (idioma, tema y densidad vienen del
 * shell; aquí sólo se dibuja un control nativo).
 */
(function (window, document) {
  'use strict';
  if (window.APP_PROYECTO) return;

  var CLAVE = 'gestion.proyecto';
  var API = '/api/proyectos';
  var cache = { proyectos: [], activo: null };

  var CSS = [
    /* La miga de pan debe ser la protagonista (P1-10): el selector no absorbe
       el espacio libre con margin-right:auto ni ocupa media barra. */
    '.gestion-proy{display:flex;align-items:center;gap:7px;margin-right:0;min-width:0;max-width:280px}',
    '.gestion-proy-lbl{font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;',
    'letter-spacing:.5px;white-space:nowrap}',
    '.gestion-proy select{max-width:min(280px,26vw);border:1px solid var(--border,#e2e8f0);',
    'background:var(--card,#fff);color:var(--text,#0f172a);border-radius:8px;',
    'padding:5px 8px;font:700 11.5px "Segoe UI",Arial,sans-serif;cursor:pointer}',
    '.gestion-proy select:hover{border-color:#93c5fd}',
    '.gestion-proy .gestion-proy-chip{font-size:9.5px;font-weight:800;color:#00529B;',
    'background:#eff6ff;border:1px solid #bfdbfe;border-radius:999px;padding:2px 8px;white-space:nowrap}',
    'body.dark .gestion-proy .gestion-proy-chip{background:#16233a;border-color:#1e3a5f;color:#93c5fd}',
    '@media (max-width:1100px){.gestion-proy-lbl{display:none}}',
    '@media (max-width:900px){.gestion-proy{max-width:190px}.gestion-proy select{max-width:170px}}',
    /* En móvil el selector no cabe junto a las acciones: la miga y las
       3 áreas mandan (P0-01). El proyecto activo sigue visible en las vistas. */
    '@media (max-width:640px){.gestion-proy{display:none}}'
  ].join('');

  function esc(s) { return window.esc(s); }

  function inyectarCSS() {
    if (document.getElementById('gestion-proy-css')) return;
    var st = document.createElement('style');
    st.id = 'gestion-proy-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function recordar(pid) {
    try { localStorage.setItem(CLAVE, pid); } catch (e) {}
  }

  function recordado() {
    try { return localStorage.getItem(CLAVE); } catch (e) { return null; }
  }

  function pintar() {
    var top = document.querySelector('.gestion-top');
    if (!top) return;
    var caja = top.querySelector('.gestion-proy');
    if (!caja) {
      caja = document.createElement('div');
      caja.className = 'gestion-proy';
      /* A la izquierda de las acciones, después de la miga de pan */
      var act = top.querySelector('.gestion-top-act');
      if (act && act.parentNode === top) top.insertBefore(caja, act);
      else top.appendChild(caja);
    }
    var lista = cache.proyectos || [];
    /* P2-10: los datos de demostración no se mezclan con los proyectos
       reales en el combobox; quedan en un grupo aparte y rotulado. */
    function esDemo(p) {
      var txt = String((p.codigo || '') + ' ' + (p.nombre || ''));
      return /prueba|qa-cron|demo|proyecto de interfaz|importado de prueba|test/i.test(txt);
    }
    function opcion(p) {
      return '<option value="' + esc(p.id) + '"' +
        (p.id === cache.activo ? ' selected' : '') + '>' +
        esc(p.codigo ? (p.codigo + ' · ') : '') + esc(p.nombre) + '</option>';
    }
    var reales = lista.filter(function (p) { return !esDemo(p); });
    var demo = lista.filter(esDemo);
    caja.innerHTML = '<span class="gestion-proy-lbl">Proyecto</span>' +
      '<select id="gestionProySel" aria-label="Proyecto activo" title="Cambiar de proyecto">' +
      reales.map(opcion).join('') +
      (demo.length ? '<optgroup label="Datos de demostración">' + demo.map(opcion).join('') + '</optgroup>' : '') +
      '</select>' +
      '<span class="gestion-proy-chip" id="gestionProyChip">' + lista.length + ' proyectos</span>';

    var sel = caja.querySelector('#gestionProySel');
    if (sel) {
      sel.addEventListener('change', function () {
        cambiar(sel.value);
      });
    }
  }

  function cambiar(pid) {
    if (!pid || pid === cache.activo) return;
    var sel = document.getElementById('gestionProySel');
    if (sel) sel.disabled = true;
    fetch(API + '/activo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: pid, usuario: usuario() })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) {
        if (sel) sel.disabled = false;
        aviso(d.error || 'No se pudo cambiar de proyecto.');
        return;
      }
      recordar(pid);
      /* Recarga para que todas las vistas pidan el proyecto nuevo */
      location.reload();
    }).catch(function (e) {
      if (sel) sel.disabled = false;
      aviso('Error al cambiar de proyecto: ' + e.message);
    });
  }

  function aviso(txt) {
    try {
      var a = document.createElement('div');
      a.textContent = txt;
      a.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);' +
        'background:#b91c1c;color:#fff;padding:10px 16px;border-radius:9px;z-index:9999;' +
        'font:700 12px "Segoe UI",Arial,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.2)';
      document.body.appendChild(a);
      setTimeout(function () { a.remove(); }, 5000);
    } catch (e) {}
  }

  function usuario() {
    try {
      if (window.APP_PERMISOS && APP_PERMISOS.actual) return APP_PERMISOS.actual().usuario;
    } catch (e) {}
    return 'Usuario demo';
  }

  function cargar() {
    return fetch(API).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) return;
      cache.proyectos = d.proyectos || [];
      cache.activo = d.activo || null;
      if (cache.activo) recordar(cache.activo);
      /* ?proyecto=PRY-### permite enlazar una vista a un proyecto concreto */
      try {
        var deseado = new URLSearchParams(location.search).get('proyecto');
        if (deseado && deseado !== cache.activo &&
            (cache.proyectos || []).some(function (p) { return p.id === deseado; })) {
          cambiar(deseado);
          return;
        }
      } catch (e) {}
      pintar();
    }).catch(function () {});
  }

  function init() {
    inyectarCSS();
    /* Se pinta en cuanto el shell exista */
    var intentos = 0;
    (function esperar() {
      if (document.querySelector('.gestion-top')) {
        cargar();
        return;
      }
      if (intentos++ < 40) setTimeout(esperar, 60);
    })();
  }

  window.APP_PROYECTO = {
    cargar: cargar,
    pintar: pintar,
    cambiar: cambiar,
    actual: function () { return cache.activo; },
    lista: function () { return cache.proyectos.slice(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);
