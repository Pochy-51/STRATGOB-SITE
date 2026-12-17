/* Barra global mínima para vistas que no montan el shell.
   Asegura en TODAS las interfaces: volver, asistente y ayuda.
   Uso: <script src="assets/nav_global.js" defer></script> en páginas sin shell. */
(function () {
  'use strict';
  if (window.APP_NAV_GLOBAL) return;
  window.APP_NAV_GLOBAL = true;
  if (window.APP_SHELL) return;
  if (document.body && document.body.hasAttribute('data-no-nav-global')) return;

  var css = ''
    + '.ng-bar{position:fixed;top:0;left:0;right:0;height:46px;z-index:2500;display:flex;'
    + 'align-items:center;gap:8px;padding:0 14px;background:linear-gradient(90deg,#003A70,#00529B);'
    + 'color:#fff;font:600 12.5px "Segoe UI",Arial,sans-serif;box-shadow:0 2px 10px rgba(0,20,50,.28)}'
    + '.ng-bar .ng-logo{font-weight:800;letter-spacing:.2px;white-space:nowrap}'
    + '.ng-bar .ng-sp{flex:1}'
    + '.ng-bar a,.ng-bar button{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 11px;'
    + 'border-radius:8px;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.16);'
    + 'color:#fff !important;text-decoration:none;font:700 12px "Segoe UI",Arial,sans-serif;cursor:pointer}'
    + '.ng-bar a:hover,.ng-bar button:hover{background:rgba(255,255,255,.30)}'
    + '.ng-bar a:focus-visible,.ng-bar button:focus-visible{outline:3px solid #9FD4FF;outline-offset:2px}'
    + 'body.ng-con-barra{padding-top:46px !important}'
    + '.ng-visually-hidden{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;'
    + 'overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}'
    + '@media(max-width:700px){.ng-bar .ng-logo{display:none}.ng-bar a,.ng-bar button{padding:0 9px;font-size:11px}}';
  var st = document.createElement('style');
  st.id = 'ng-estilo';
  st.textContent = css;
  document.head.appendChild(st);

  function montar() {
    if (document.getElementById('ngBarra')) return;
    var bar = document.createElement('div');
    bar.id = 'ngBarra';
    bar.className = 'ng-bar';
    bar.setAttribute('role', 'navigation');
    bar.setAttribute('aria-label', 'Navegación global');
    bar.innerHTML =
      '<button type="button" id="ngVolver" title="Volver a la vista anterior">← Volver</button>'
      + '<span class="ng-logo">Plataforma PGE</span><span class="ng-sp"></span>'
      + '<a href="/asistente" title="Abrir el asistente">✨ Asistente</a>'
      + '<a href="/manual/" title="Manual de usuario">📖 Manual</a>'
      + '<a href="/ayuda" title="Ayuda y definiciones">? Ayuda</a>';
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.classList.add('ng-con-barra');
    var volver = document.getElementById('ngVolver');
    volver.addEventListener('click', function () {
      try {
        if (window.history.length > 1) { window.history.back(); return; }
      } catch (e) {}
      window.location.href = '/inicio';
    });
    asegurarMain();
    etiquetarControles();
    corregirEncabezados();
  }

  /* Las vistas heredadas no siempre declaran <main>: se marca la primera
     región de contenido para lectores de pantalla. */
  function asegurarMain() {
    if (document.querySelector('main, [role="main"]')) return;
    var cand = document.querySelector('body > div:not(.ng-bar), body > section, body > article');
    if (!cand) return;
    cand.setAttribute('role', 'main');
    cand.id = cand.id || 'ngMain';
  }

  /* Campos heredados sin etiqueta: se usa placeholder/nombre/id como nombre
     accesible explícito. */
  function etiquetarControles() {
    var campos = document.querySelectorAll('input, select, textarea');
    for (var i = 0; i < campos.length; i++) {
      var el = campos[i];
      var tipo = (el.getAttribute('type') || '').toLowerCase();
      if (tipo === 'hidden' || tipo === 'submit' || tipo === 'button' || tipo === 'reset') continue;
      if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) continue;
      if (el.getAttribute('title')) continue;
      if (el.labels && el.labels.length) continue;
      var nombre = el.getAttribute('placeholder') || el.getAttribute('name') || el.id || 'Campo';
      el.setAttribute('aria-label', String(nombre).replace(/[_-]+/g, ' ').trim());
    }
  }

  /* Evita saltos h1 → h3 en vistas heredadas. */
  function corregirEncabezados() {
    var h1 = document.querySelector('h1');
    var h3 = document.querySelector('h3');
    if (h1 && h3 && !document.querySelector('h2')) {
      var h2 = document.createElement('h2');
      h2.className = 'ng-visually-hidden';
      h2.textContent = 'Detalle';
      h3.parentNode.insertBefore(h2, h3);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
  else montar();
})();
