/* Manejadores de las vistas, sin `onclick` en el HTML.
 *
 * Por qué existe: una CSP estricta bloquea los atributos `on*="..."` porque son
 * código en línea. En lugar de permitirlos con `unsafe-hashes`, cada botón
 * declara su intención en un atributo `data-*` y este archivo la ejecuta.
 * No se usa eval ni Function: solo se invocan funciones ya definidas.
 *
 *   data-nav="portafolio"     navega
 *   data-accion="refresh"     llama a window.refresh() si existe
 *   data-accion="buscar"      abre el buscador de UX42
 *   data-scroll="kpi"         desplaza a una sección
 *   data-cerrar="ovPermisos"  cierra una capa
 */
(function () {
  'use strict';

  var ATAJOS = {
    buscar: function () {
      if (window.UX42 && typeof window.UX42.buscar === 'function') {
        window.UX42.buscar();
      }
    }
  };

  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest
      ? ev.target.closest('[data-nav],[data-accion],[data-scroll],[data-cerrar]')
      : null;
    if (!el) return;

    if (el.dataset.nav) {
      ev.preventDefault();
      location.href = el.dataset.nav;
      return;
    }
    if (el.dataset.scroll) {
      ev.preventDefault();
      if (typeof window.scrollToSection === 'function') {
        window.scrollToSection(el.dataset.scroll);
      }
      return;
    }
    if (el.dataset.cerrar) {
      ev.preventDefault();
      var capa = document.getElementById(el.dataset.cerrar);
      if (capa) capa.classList.remove('show');
      return;
    }
    if (el.dataset.accion) {
      ev.preventDefault();
      var accion = el.dataset.accion;
      if (ATAJOS[accion]) {
        ATAJOS[accion]();
      } else if (typeof window[accion] === 'function') {
        window[accion]();
      }
    }
  });

  /* Enlaces que solo servían para ejecutar código ahora solo desplazan. */
  document.addEventListener('click', function (ev) {
    var enlace = ev.target && ev.target.closest ? ev.target.closest('a[href="#"]') : null;
    if (enlace) ev.preventDefault();
  });
})();

/* Asistente: botón flotante global (no en login ni en sus propias páginas). */
(function botonAsistente() {
  var ruta = String(location.pathname || '').toLowerCase();
  if (ruta.indexOf('login') >= 0 || ruta.indexOf('asistente') >= 0) return;
  if (document.documentElement.classList.contains('login-page') ||
      (document.body && document.body.classList.contains('login-page'))) return;
  if (document.getElementById('gestion-asistente-boton')) return;
  var enlaceCss = document.createElement('link');
  enlaceCss.rel = 'stylesheet';
  enlaceCss.href = '/assets/asistente.css';
  document.head.appendChild(enlaceCss);
  var boton = document.createElement('a');
  boton.id = 'gestion-asistente-boton';
  boton.className = 'gestion-asistente-boton';
  /* B5 integración: ruta canónica limpia del asistente (el .html es alias). */
  boton.href = '/asistente';
  boton.setAttribute('aria-label', 'Abrir el Asistente (B5)');
  boton.innerHTML = '<span class="gestion-asi-icono" aria-hidden="true">&#10022;</span> Asistente';
  document.body.appendChild(boton);
})();

/* ============================================================================
   P1-15 · Tratamiento global de 429 (límite de peticiones)
   Antes, navegar rápido entre vistas devolvía una página JSON cruda sin salida.
   Ahora se intercepta la respuesta 429 y se avisa con cuenta atrás y
   «Reintentar», sin romper la vista.
   ============================================================================ */
(function () {
  if (window.__gestion429) return;
  window.__gestion429 = true;
  var fetchOriginal = window.fetch;
  if (typeof fetchOriginal !== 'function') return;

  var aviso = null;
  var intervalo = null;

  function cerrar() {
    if (intervalo) { clearInterval(intervalo); intervalo = null; }
    if (aviso && aviso.parentNode) aviso.parentNode.removeChild(aviso);
    aviso = null;
  }

  function mostrar(segundos) {
    cerrar();
    var resto = Math.max(1, parseInt(segundos, 10) || 15);
    aviso = document.createElement('div');
    aviso.id = 'gestion429';
    aviso.setAttribute('role', 'alert');
    aviso.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:5000;max-width:min(420px,92vw);' +
      'background:#7f1d1d;color:#fff;border-radius:12px;padding:13px 15px;font:600 12.5px/1.5 ' +
      '"Segoe UI",Arial,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.35);display:flex;gap:12px;' +
      'align-items:flex-start';
    aviso.innerHTML = '<div><b>Demasiadas peticiones.</b><div id="gestion429txt" ' +
      'style="font-weight:500;opacity:.95"></div></div>' +
      '<div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap">' +
      '<button type="button" id="gestion429retry" style="font:700 11.5px Segoe UI,Arial,sans-serif;' +
      'padding:6px 10px;border-radius:7px;border:1px solid #fff;background:#fff;color:#7f1d1d;' +
      'cursor:pointer">Reintentar</button>' +
      '<button type="button" id="gestion429x" aria-label="Cerrar aviso" style="font:700 12px Segoe UI;' +
      'padding:6px 9px;border-radius:7px;border:1px solid rgba(255,255,255,.5);background:transparent;' +
      'color:#fff;cursor:pointer">✕</button></div>';
    document.body.appendChild(aviso);
    function pintar() {
      var t = document.getElementById('gestion429txt');
      if (t) t.textContent = 'Espere ' + resto + ' s antes de reintentar. La vista sigue disponible.';
    }
    pintar();
    document.getElementById('gestion429retry').addEventListener('click', function () {
      if (resto > 0) { pintar(); return; }
      location.reload();
    });
    document.getElementById('gestion429x').addEventListener('click', cerrar);
    intervalo = setInterval(function () {
      resto -= 1;
      if (resto <= 0) {
        clearInterval(intervalo);
        intervalo = null;
        var b = document.getElementById('gestion429retry');
        if (b) b.textContent = 'Reintentar ahora';
        var t = document.getElementById('gestion429txt');
        if (t) t.textContent = 'Puede reintentar la operación.';
        return;
      }
      pintar();
    }, 1000);
  }

  window.fetch = function () {
    return fetchOriginal.apply(this, arguments).then(function (r) {
      try {
        if (r && r.status === 429) {
          mostrar(r.headers.get('Retry-After') || 15);
        }
      } catch (e) {}
      return r;
    });
  };
})();