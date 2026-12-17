/* ============================================================================
   entrega_ui.js · Mejoras progresivas del grupo «Entrega y cronograma»
   Plataforma PGE · V6.1 · sin dependencias.

   Qué hace:
   1) Adopción no intrusiva: la guía rápida de cada vista se abre sola la
      primera vez y recuerda la preferencia del usuario (localStorage).
   2) Estados vacíos coherentes en las tablas que aún no tienen filas
      (tableros de ampliación y tablas sin clase), sin pisar el estado vacío
      que cada página ya dibuja.
   3) Accesibilidad: cabeceras de tabla con scope y avisos con role/aria-live
      cuando la vista no los declara.

   No modifica datos ni llama a la API: solo capa de presentación. Si el
   navegador bloquea localStorage o MutationObserver, la página funciona igual.
   ============================================================================ */
(function () {
  'use strict';

  var CLAVE = 'gestion.entrega.guia.';

  function almacen() {
    try {
      var t = '__gestion_ui_probe__';
      window.localStorage.setItem(t, '1');
      window.localStorage.removeItem(t);
      return window.localStorage;
    } catch (e) { return null; }
  }
  var LS = almacen();

  function leer(clave) {
    if (!LS) return null;
    try { return LS.getItem(CLAVE + clave); } catch (e) { return null; }
  }
  function guardar(clave, valor) {
    if (!LS) return;
    try { LS.setItem(CLAVE + clave, valor); } catch (e) {}
  }

  /* ---------------------------------------------------------------- Guías */
  function iniciarGuias() {
    var guias = document.querySelectorAll('details.ui-guia[data-guia]');
    Array.prototype.forEach.call(guias, function (g) {
      var clave = g.getAttribute('data-guia');
      var previa = leer(clave);
      var esPrimera = g.getAttribute('data-guia-primera') === 'si';
      if (previa === 'cerrada') g.open = false;
      else if (previa === 'abierta') g.open = true;
      else g.open = esPrimera;
      g.addEventListener('toggle', function () {
        guardar(clave, g.open ? 'abierta' : 'cerrada');
      });
    });
  }

  /* ------------------------------------------------- Estado vacío de tablas */
  var MENSAJE = {
    'gantt-tabla': { t: 'Sin actividades en el plan', d: 'Cargue o importe un cronograma para editar la jerarquía y las fechas.' },
    'gantt-maestro': { t: 'Sin subproyectos en el maestro', d: 'Cuando exista una relación maestro / subproyecto aparecerá aquí el consolidado.' },
    'mp-proyectos-tabla': { t: 'Sin programa calculado', d: 'Defina proyectos y capacidad, y pulse «Calcular programa».' },
    'safe-board': { t: 'Sin tablero de programa', d: 'Elija un PI para ver equipos × iteraciones.' }
  };

  function filaVacia(tabla, columnas) {
    var id = tabla.id || '';
    var msg = MENSAJE[id] || {
      t: 'Sin datos para mostrar',
      d: 'No hay registros con los filtros actuales. Ajuste los filtros o vuelva a cargar la vista.'
    };
    var tr = document.createElement('tr');
    tr.className = 'ui-fila-vacia';
    var td = document.createElement('td');
    td.colSpan = columnas > 0 ? columnas : 6;
    var div = document.createElement('div');
    div.className = 'ui-vacio';
    div.setAttribute('role', 'status');
    var titulo = document.createElement('span');
    titulo.className = 'ui-vacio-t';
    titulo.textContent = msg.t;
    div.appendChild(titulo);
    div.appendChild(document.createTextNode(msg.d));
    td.appendChild(div);
    tr.appendChild(td);
    return tr;
  }

  function columnasDe(tabla) {
    var th = tabla.querySelectorAll('thead th');
    return th.length;
  }

  function revisarTabla(tabla) {
    if (tabla.getAttribute('data-ui-vacio') === 'no') return;
    var tbody = tabla.tBodies && tabla.tBodies[0];
    if (!tbody) return;
    var hijos = tbody.children;
    if (hijos.length === 0) {
      tbody.appendChild(filaVacia(tabla, columnasDe(tabla)));
      return;
    }
    if (hijos.length > 1) {
      var sobrantes = tbody.querySelectorAll('tr.ui-fila-vacia');
      Array.prototype.forEach.call(sobrantes, function (tr) { tbody.removeChild(tr); });
    }
  }

  function observarTabla(tabla) {
    if (tabla.getAttribute('data-ui-vacio') === 'no') return;
    var tbody = tabla.tBodies && tabla.tBodies[0];
    if (!tbody || typeof MutationObserver === 'undefined') { revisarTabla(tabla); return; }
    revisarTabla(tabla);
    var obs = new MutationObserver(function () { revisarTabla(tabla); });
    obs.observe(tbody, { childList: true });
  }

  /* --------------------------------------------------------- Accesibilidad */
  function marcarScope(tabla) {
    var ths = tabla.querySelectorAll('th:not([scope])');
    Array.prototype.forEach.call(ths, function (th) {
      th.setAttribute('scope', 'col');
    });
  }

  var REGISTRADAS = typeof WeakSet !== 'undefined' ? new WeakSet() : null;

  function registrarTabla(tabla) {
    if (tabla.classList.contains('cg-table')) { marcarScope(tabla); return; }
    var nueva = !REGISTRADAS || !REGISTRADAS.has(tabla);
    if (REGISTRADAS && nueva) REGISTRADAS.add(tabla);
    if (nueva && !tabla.className) tabla.classList.add('ui-tabla');
    marcarScope(tabla);
    if (nueva) observarTabla(tabla);
  }

  /** Tablas que aparecen después (render por JS): scope y estado vacío. */
  function revisarTablas() {
    var tablas = document.querySelectorAll('main table');
    Array.prototype.forEach.call(tablas, registrarTabla);
  }

  function iniciarVacios() {
    revisarTablas();
    if (typeof MutationObserver === 'undefined') return;
    var pendiente = null;
    var observador = new MutationObserver(function () {
      if (pendiente) return;
      pendiente = setTimeout(function () {
        pendiente = null;
        revisarTablas();
      }, 80);
    });
    var raiz = document.querySelector('main') || document.body;
    observador.observe(raiz, { childList: true, subtree: true });
  }

  function iniciarA11y() {
    var avisos = document.querySelectorAll('.amp-msg, .ui-aviso');
    Array.prototype.forEach.call(avisos, function (a) {
      if (!a.getAttribute('role')) a.setAttribute('role', 'status');
      if (!a.getAttribute('aria-live')) a.setAttribute('aria-live', 'polite');
    });
  }

  function iniciar() {
    document.body.classList.add('ui-entrega');
    window.uiEntrega = true;
    iniciarGuias();
    iniciarA11y();
    iniciarVacios();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
