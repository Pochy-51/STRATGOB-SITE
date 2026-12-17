/* ============================================================================
   UI de administración, IA e integraciones · task-78 (V6.1)
   Utilidades de presentación (progresivas, sin dependencias externas):

   · Guía de primeros pasos con cierre persistente (localStorage).
   · Estados de carga / vacío / aviso homogéneos para las consolas.
   · Filtro accesible de tablas y soporte de teclado para pestañas.
   · Botones con estado "procesando" y mensajes anunciados por lectores.

   Todo se acota a `body.uia-admin` y es seguro si el DOM no contiene las
   piezas: nunca lanza una excepción que rompa el script de la página.
   ========================================================================== */
(function (window, document) {
  'use strict';

  if (window.UIA) { return; }

  var CLAVE_ONB = 'gestion_uia_onb_';
  var UIA = { version: '1.0', inicializado: false };

  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(sel));
  }
  function esc(v) { return window.esc(v); }
  function leer(clave) {
    try { return window.localStorage.getItem(clave); } catch (e) { return null; }
  }
  function guardar(clave, valor) {
    try { window.localStorage.setItem(clave, valor); } catch (e) { /* modo privado */ }
  }

  function anunciar(texto, tipo) {
    var caja = $('#uia-anuncio');
    if (!caja) {
      caja = document.createElement('div');
      caja.id = 'uia-anuncio';
      caja.className = 'uia-oculto-visual';
      caja.setAttribute('role', 'status');
      caja.setAttribute('aria-live', 'polite');
      (document.body || document.documentElement).appendChild(caja);
    }
    caja.setAttribute('data-tipo', tipo || 'info');
    caja.textContent = texto || '';
  }
  UIA.anunciar = anunciar;

  /* ------------------------------------------------------------------
     Guía de primeros pasos
     Marcado esperado:
       <section class="uia-onb" data-uia-onb data-clave="admin_ia"> … </section>
       <button data-uia-onb-cerrar>Ocultar guía</button>
     ------------------------------------------------------------------ */
  function iniciarOnboarding() {
    $$('[data-uia-onb]').forEach(function (caja) {
      var clave = CLAVE_ONB + (caja.getAttribute('data-clave') || 'general');
      if (leer(clave) === 'oculto') { caja.hidden = true; }
      $$('[data-uia-onb-cerrar]', caja).forEach(function (boton) {
        boton.addEventListener('click', function () {
          caja.hidden = true;
          guardar(clave, 'oculto');
          anunciar('Guía de primeros pasos ocultada. Puede recuperarla recargando con Ctrl+F5 o desde Ayuda.');
        });
      });
      var mostrar = $('[data-uia-onb-mostrar]', caja);
      if (mostrar) { mostrar.addEventListener('click', function () { caja.hidden = false; guardar(clave, 'visible'); }); }
    });
    $$('[data-uia-onb-abrir]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        var destino = $(boton.getAttribute('data-uia-onb-abrir'));
        if (destino) {
          destino.hidden = false;
          destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  /* ------------------------------------------------------------------
     Estados
     ------------------------------------------------------------------ */
  UIA.vacio = function (destino, opts) {
    var el = typeof destino === 'string' ? $(destino) : destino;
    if (!el) { return; }
    var o = opts || {};
    el.innerHTML =
      '<div class="uia-vacio">' +
      '<div class="uia-vacio-icono" aria-hidden="true">' + esc(o.icono || '◇') + '</div>' +
      '<div class="uia-vacio-titulo">' + esc(o.titulo || 'Sin datos por ahora') + '</div>' +
      '<div class="uia-vacio-detalle">' + esc(o.detalle || '') + '</div>' +
      (o.accion ? '<div class="uia-vacio-acciones">' + o.accion + '</div>' : '') +
      '</div>';
    return el;
  };

  UIA.cargando = function (destino, texto) {
    var el = typeof destino === 'string' ? $(destino) : destino;
    if (!el) { return; }
    el.setAttribute('aria-busy', 'true');
    el.innerHTML = '<div class="uia-cargando">' + esc(texto || 'Cargando…') + '</div>';
  };

  UIA.esqueletoFilas = function (destino, filas) {
    var el = typeof destino === 'string' ? $(destino) : destino;
    if (!el) { return; }
    var html = '';
    for (var i = 0; i < (filas || 3); i += 1) {
      html += '<div class="uia-esqueleto--fila">' +
        '<div class="uia-esqueleto"></div><div class="uia-esqueleto"></div>' +
        '<div class="uia-esqueleto"></div><div class="uia-esqueleto"></div></div>';
    }
    el.innerHTML = '<div class="uia-esqueleto-bloque">' + html + '</div>';
  };

  UIA.aviso = function (destino, tipo, texto) {
    var el = typeof destino === 'string' ? $(destino) : destino;
    if (!el) { return; }
    el.className = 'uia-aviso' + (tipo && tipo !== 'info' ? ' uia-aviso--' + tipo : '');
    el.innerHTML = '<span class="uia-aviso-icono" aria-hidden="true">' +
      ({ ok: '✓', error: '!', aviso: '!' }[tipo] || 'i') + '</span><span>' + texto + '</span>';
    el.removeAttribute('hidden');
    anunciar(el.textContent);
  };

  UIA.marcarCargando = function (boton, texto) {
    if (!boton) { return; }
    if (boton.getAttribute('data-uia-texto-previo') == null) {
      boton.setAttribute('data-uia-texto-previo', boton.innerHTML);
    }
    boton.disabled = true;
    boton.classList.add('uia-btn-cargando');
    boton.setAttribute('aria-busy', 'true');
    if (texto) { boton.innerHTML = esc(texto); }
  };

  UIA.liberarBoton = function (boton) {
    if (!boton) { return; }
    boton.disabled = false;
    boton.classList.remove('uia-btn-cargando');
    boton.removeAttribute('aria-busy');
    var previo = boton.getAttribute('data-uia-texto-previo');
    if (previo != null) { boton.innerHTML = previo; boton.removeAttribute('data-uia-texto-previo'); }
  };

  /* ------------------------------------------------------------------
     Filtro de tablas
       <input data-uia-filtrar="#ia-agentes" data-uia-contador="#nota">
     ------------------------------------------------------------------ */
  function iniciarFiltros() {
    $$('[data-uia-filtrar]').forEach(function (input) {
      var sel = input.getAttribute('data-uia-filtrar');
      var tabla = $(sel);
      if (!tabla) { return; }
      var cuerpo = tabla.tBodies && tabla.tBodies[0] ? tabla.tBodies[0] : tabla;
      var contador = input.getAttribute('data-uia-contador') ? $(input.getAttribute('data-uia-contador')) : null;

      function crearVacio() {
        var fila = document.createElement('tr');
        fila.className = 'uia-fila-sin-resultados';
        fila.hidden = true;
        fila.innerHTML = '<td colspan="' + (tabla.querySelectorAll('thead th').length || 1) + '">' +
          '<div class="uia-vacio"><div class="uia-vacio-titulo">Sin coincidencias</div>' +
          '<div class="uia-vacio-detalle">Pruebe con otro texto o limpie el filtro.</div></div></td>';
        return fila;
      }
      var vacio = crearVacio();
      if (cuerpo.tagName === 'TBODY') { cuerpo.appendChild(vacio); }

      function aplicar() {
        if (!vacio.parentNode && cuerpo.tagName === 'TBODY') {
          /* La tabla se volvió a pintar: reinsertar el aviso de "sin resultados". */
          vacio = crearVacio();
          cuerpo.appendChild(vacio);
        }
        var q = input.value.trim().toLowerCase();
        var filas = Array.prototype.slice.call(cuerpo.rows || []).filter(function (tr) {
          return tr !== vacio && !tr.classList.contains('uia-fila-grupo') &&
            !tr.classList.contains('uia-fila-sin-resultados');
        });
        var visibles = 0;
        filas.forEach(function (tr) {
          var coincide = !q || tr.textContent.toLowerCase().indexOf(q) !== -1;
          tr.hidden = !coincide;
          if (coincide) { visibles += 1; }
        });
        vacio.hidden = !q || visibles !== 0;
        if (contador) {
          contador.textContent = q ? (visibles + ' de ' + filas.length + ' coincidencias · «' + input.value.trim() + '»')
            : (filas.length + ' registro(s)');
        }
      }
      input.addEventListener('input', aplicar);
      input.addEventListener('search', aplicar);
      filtros.push(aplicar);
      aplicar();
    });
  }
  var filtros = [];
  UIA.refiltrar = function () {
    filtros.forEach(function (aplicar) { try { aplicar(); } catch (e) { /* sin efecto */ } });
  };

  /* ------------------------------------------------------------------
     Pestañas accesibles (role=tab): flechas, Inicio, Fin y aria-selected.
     ------------------------------------------------------------------ */
  function iniciarPestanas() {
    var grupos = {};
    $$('[role="tab"]').forEach(function (tab) {
      var lista = tab.closest('[role="tablist"]');
      if (!lista) { return; }
      if (!lista.id) { lista.id = 'uia-tablist-' + Object.keys(grupos).length; }
      (grupos[lista.id] = grupos[lista.id] || []).push(tab);
      var panelId = tab.getAttribute('data-tab') ? 'ia-panel-' + tab.getAttribute('data-tab') : null;
      if (panelId && document.getElementById(panelId)) {
        tab.setAttribute('aria-controls', panelId);
        document.getElementById(panelId).setAttribute('role', 'tabpanel');
      }
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', function () { sincronizar(grupos[lista.id]); });
      tab.addEventListener('keydown', function (ev) {
        var lista = grupos[this.parentNode.id] || grupos[this.closest('[role="tablist"]').id] || [];
        var i = lista.indexOf(this);
        if (i < 0) { return; }
        var destino = null;
        if (ev.key === 'ArrowRight') { destino = lista[(i + 1) % lista.length]; }
        if (ev.key === 'ArrowLeft') { destino = lista[(i - 1 + lista.length) % lista.length]; }
        if (ev.key === 'Home') { destino = lista[0]; }
        if (ev.key === 'End') { destino = lista[lista.length - 1]; }
        if (destino) { ev.preventDefault(); destino.focus(); destino.click(); }
      });
    });
    Object.keys(grupos).forEach(function (id) { sincronizar(grupos[id]); });

    function sincronizar(lista) {
      if (!lista || !lista.length) { return; }
      /* La clase .activo manda; aria-selected solo se usa como respaldo para no
         revertir la pestaña recién pulsada (la clase la cambia el script de la
         página y aria la mantiene esta utilidad). */
      var activo = lista.filter(function (t) { return t.classList.contains('activo'); })[0] ||
        lista.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] ||
        lista[0];
      lista.forEach(function (t) {
        var on = t === activo;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panelId = t.getAttribute('aria-controls');
        if (panelId) {
          var panel = document.getElementById(panelId);
          if (panel) {
            panel.classList.toggle('activo', on);
            if (on) { panel.removeAttribute('hidden'); } else { panel.setAttribute('hidden', 'hidden'); }
          }
        }
      });
    }
  }

  /* ------------------------------------------------------------------
     Realce de tablas y anuncios para las consolas de administración.
     ------------------------------------------------------------------ */
  function iniciarTablas() {
    $$('body.uia-admin table').forEach(function (tabla) {
      if (!tabla.hasAttribute('role')) { tabla.setAttribute('role', 'table'); }
      $$('thead th', tabla).forEach(function (th) {
        if (!th.hasAttribute('scope')) { th.setAttribute('scope', 'col'); }
      });
    });
  }

  function iniciar() {
    if (UIA.inicializado) { return; }
    UIA.inicializado = true;
    try { iniciarOnboarding(); } catch (e) { /* presentación opcional */ }
    try { iniciarFiltros(); } catch (e) { /* presentación opcional */ }
    try { iniciarPestanas(); } catch (e) { /* presentación opcional */ }
    try { iniciarTablas(); } catch (e) { /* presentación opcional */ }
    document.documentElement.classList.add('uia-listo');
  }

  UIA.iniciar = iniciar;
  window.UIA = UIA;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})(window, document);
