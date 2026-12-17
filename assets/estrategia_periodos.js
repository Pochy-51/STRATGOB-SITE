/* Periodos estratégicos parametrizables · V6.1 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var API = '/api/estrategia/periodos/config';

  function msg(texto, error) {
    var el = $('b2-per-estado-msg');
    if (!el) return;
    el.textContent = texto || '';
    el.style.color = error ? '#b42318' : '#0b6b3a';
  }

  function pintarLista(periodos) {
    var cont = $('b2-periodos-lista');
    if (!cont) return;
    periodos = periodos || [];
    if (!periodos.length) {
      cont.innerHTML = '<p class="b2-nota">No hay periodos sembrados.</p>';
      return;
    }
    var filas = periodos.map(function (p) {
      var datos = p.datos || {};
      return '<tr><td>' + esc(p.periodo) + '</td><td>' + esc(p.nombre) +
        '</td><td>' + esc(p.inicio || '') + '</td><td>' + esc(p.fin || '') +
        '</td><td>' + esc(p.estado) + '</td><td>' + esc(datos.ciclo || '') +
        '</td><td>' + esc(datos.tipo || '') + '</td></tr>';
    }).join('');
    cont.innerHTML = '<table class="b2-tabla"><thead><tr><th>Periodo</th><th>Nombre</th>' +
      '<th>Inicio</th><th>Fin</th><th>Estado</th><th>Ciclo</th><th>Tipo</th></tr></thead>' +
      '<tbody>' + filas + '</tbody></table>';
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c];
    });
  }

  function pintarConfig(cfg) {
    cfg = cfg || {};
    $('b2-per-duracion').value = cfg.duracion_anios || 3;
    $('b2-per-inicio').value = cfg.anio_inicio || 2027;
    $('b2-per-anios').value = cfg.anios_sembrar || 6;
    $('b2-per-estado').value = cfg.estado_inicial || 'aprobado';
    $('b2-per-revision').checked = cfg.revision_anual !== false;
  }

  function cargar() {
    fetch(API, {credentials: 'same-origin', headers: {'Accept': 'application/json'}})
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) { msg((d && d.error) || 'No se pudo cargar la configuración.', true); return; }
        pintarConfig(d.config);
        pintarLista(d.periodos);
      })
      .catch(function () { msg('No se pudo cargar la configuración.', true); });
  }

  function cuerpo(sembrar) {
    return {
      duracion_anios: Number($('b2-per-duracion').value || 3),
      anio_inicio: Number($('b2-per-inicio').value || 2027),
      anios_sembrar: Number($('b2-per-anios').value || 6),
      estado_inicial: $('b2-per-estado').value,
      revision_anual: !!$('b2-per-revision').checked,
      sembrar: !!sembrar
    };
  }

  function guardar(sembrar) {
    msg(sembrar ? 'Sembrando periodos…' : 'Guardando configuración…');
    fetch(API, {
      method: 'POST', credentials: 'same-origin',
      headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
      body: JSON.stringify(cuerpo(sembrar))
    }).then(function (r) { return r.json().then(function (d) { return {status: r.status, d: d}; }); })
      .then(function (x) {
        var d = x.d || {};
        if (!d.ok) { msg((d.errores && d.errores.join(' ')) || d.error || 'No se pudo guardar.', true); return; }
        if (d.semilla) {
          msg('Semilla: ' + (d.semilla.insertados || 0) + ' insertados, ' +
              (d.semilla.existentes || 0) + ' existentes. Recargando…');
          setTimeout(function () { window.location.reload(); }, 900);
        } else {
          msg('Configuración guardada.');
          cargar();
        }
      })
      .catch(function () { msg('No se pudo contactar al servidor.', true); });
  }

  function abrir() {
    var panel = $('b2-periodos-config');
    if (!panel) return;
    panel.hidden = false;
    cargar();
    panel.scrollIntoView({behavior: 'smooth', block: 'start'});
  }

  function init() {
    if (!$('b2-periodos-config')) return;
    $('b2-config-periodos').addEventListener('click', abrir);
    $('b2-periodos-cerrar').addEventListener('click', function () {
      $('b2-periodos-config').hidden = true;
    });
    $('b2-per-guardar').addEventListener('click', function () { guardar(false); });
    $('b2-per-sembrar').addEventListener('click', function () { guardar(true); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
