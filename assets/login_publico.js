/* Hidrata el login con el nombre y las cifras reales del aplicativo.
   Sin sesión: /api/publico/resumen es público. Si falla, deja los valores
   de respaldo del HTML. */
(function () {
  'use strict';
  function txt(id, valor) {
    var el = document.getElementById(id);
    if (el && valor !== undefined && valor !== null && String(valor) !== '') {
      el.textContent = String(valor);
    }
  }
  fetch('api/publico/resumen', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || d.ok === false) return;
      var nombre = d.nombre || 'STRATGOB';
      document.title = 'Acceso — ' + nombre;
      txt('brandSub', nombre);
      txt('factProcesos', d.procesos);
      txt('factIniciativas', d.iniciativas);
      txt('factAgentes', d.agentes);
      txt('factCompuertas', d.compuertas_texto || d.compuertas);
      window.APP_APP_NOMBRE = nombre;
      window.APP_CIFRAS = d;
      document.documentElement.setAttribute('data-app-nombre', nombre);
    })
    .catch(function () { /* respaldo del HTML */ });

  /* Versión y entorno visibles en el login. */
  fetch('/api/version', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d) return;
      txt('app-version', 'Versión ' + (d.version || '6.1.0'));
      var entorno = String(d.entorno || 'desarrollo').toLowerCase();
      var etiqueta = d.entorno_etiqueta || (entorno === 'produccion' ? 'Producción' : 'Desarrollo');
      var badge = document.getElementById('app-entorno');
      if (badge) {
        badge.textContent = etiqueta;
        badge.className = 'build-env ' + (entorno === 'produccion' ? 'prod' : entorno === 'pruebas' ? 'test' : 'dev');
      }
    })
    .catch(function () { /* respaldo del HTML */ });
})();
