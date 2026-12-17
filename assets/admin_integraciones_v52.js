/* V6.1 · Pool, HCM y ERP en Integraciones. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function txt(el, s, ok) { if (!el) return; el.textContent = s; el.className = 'eco-resultado ' + (ok ? 'ok' : 'error'); }
  function peticion(url, opciones) {
    return fetch(url, Object.assign({ credentials: 'same-origin' }, opciones || {}))
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, datos: d }; }); });
  }
  function cargarPool() {
    var caja = $('v52-pool-tabla'); if (!caja) return;
    caja.textContent = 'Cargando…';
    peticion('/api/recursos/pool').then(function (x) {
      if (!x.ok || !x.datos.ok) { caja.textContent = x.datos.error || 'No se pudo cargar.'; return; }
      var rs = x.datos.recursos || [];
      if (!rs.length) { caja.textContent = 'Pool vacío. Use POST /api/recursos/pool o impórtelo desde HCM.'; return; }
      caja.innerHTML = '<table class="eco-tabla"><thead><tr><th>Código</th><th>Nombre</th><th>Cap.</th><th>Proyectos</th></tr></thead><tbody>' +
        rs.map(function (r) {
          return '<tr><td>' + (r.codigo || '') + '</td><td>' + (r.nombre || '') + '</td><td>' +
            (r.capacidad == null ? '' : r.capacidad) + '</td><td>' +
            ((r.proyectos || []).join(', ') || '—') + '</td></tr>';
        }).join('') + '</tbody></table>';
    }).catch(function (e) { caja.textContent = e.message; });
  }
  function sembrarPool() {
    var caja = $('v52-pool-tabla'); if (caja) caja.textContent = 'Sembrando…';
    peticion('/api/recursos/pool/sembrar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: 'PRY-CRO-001' }) }).then(function (x) {
      if (!x.ok || !x.datos.ok) { if (caja) caja.textContent = x.datos.error || 'No se pudo sembrar.'; return; }
      cargarPool();
    }).catch(function (e) { if (caja) caja.textContent = e.message; });
  }
  function importarHcm() {
    var caja = $('v52-hcm-resultado'); var area = $('v52-hcm-csv');
    txt(caja, 'Importando…', true);
    peticion('/api/integraciones/hcm/importar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv: area ? area.value : '' }) }).then(function (x) {
      if (!x.ok || !x.datos.ok) { txt(caja, x.datos.error || 'No se pudo importar.', false); return; }
      txt(caja, 'Importados: ' + x.datos.importados + ' · errores: ' + (x.datos.errores || []).length, true);
      cargarPool();
    }).catch(function (e) { txt(caja, e.message, false); });
  }
  function probarErp() {
    var caja = $('v52-erp-resultado');
    txt(caja, 'Consultando…', true);
    peticion('/api/integraciones/erp/costo-beneficio', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: 'PRY-001', costo_total: 1000, beneficio_anual: 400, vida_util_anios: 3 }) })
      .then(function (x) {
        if (!x.ok || !x.datos.ok) { txt(caja, x.datos.error || 'No se pudo consultar.', false); return; }
        var d = x.datos;
        if (d.modo === 'simulado') {
          txt(caja, 'Modo simulado · ROI ' + (d.roi * 100).toFixed(1) + ' % · payback ' + (d.payback_anios == null ? 'n/d' : d.payback_anios + ' años'), true);
        } else {
          txt(caja, 'ERP respondió en modo ' + d.modo, true);
        }
      }).catch(function (e) { txt(caja, e.message, false); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    if ($('v52-pool-cargar')) $('v52-pool-cargar').addEventListener('click', cargarPool);
    if ($('v52-hcm-importar')) $('v52-hcm-importar').addEventListener('click', importarHcm);
    if ($('v52-erp-probar')) $('v52-erp-probar').addEventListener('click', probarErp);
    if ($('v52-pool-sembrar')) $('v52-pool-sembrar').addEventListener('click', sembrarPool);
  });
})();
