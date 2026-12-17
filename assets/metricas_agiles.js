/* Métricas ágiles — V6.1 Fase 3. */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  function esc(v) { return window.esc(v); }
  function num(v, d) {
    var n = Number(v);
    return isFinite(n) ? n.toLocaleString('es-DO', {maximumFractionDigits: d == null ? 1 : d}) : '—';
  }
  function pc(v) {
    var n = Number(v);
    return isFinite(n) ? Math.round(n) + '%' : '—';
  }

  var estado = {datos: null, equipo: '', sprint: ''};

  function api(ruta) {
    return fetch(ruta, {credentials: 'same-origin'}).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return {estado: r.status, datos: d};
      });
    });
  }

  function aviso(texto, error) {
    var caja = $('#ag-aviso');
    caja.textContent = texto || '';
    caja.className = 'ag-aviso' + (error ? ' ag-error' : '');
    caja.style.display = texto ? 'block' : 'none';
  }

  function cargar() {
    var ruta = '/api/agile/metricas';
    var qs = [];
    if (estado.equipo) qs.push('equipo=' + encodeURIComponent(estado.equipo));
    if (estado.sprint) qs.push('sprint=' + encodeURIComponent(estado.sprint));
    if (qs.length) ruta += '?' + qs.join('&');
    api(ruta).then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=metricas_agiles'; return; }
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudieron cargar las métricas.', true); return; }
      estado.datos = r.datos;
      aviso(r.datos.aviso || '', false);
      if (!r.datos.aviso) aviso('', false);
      poblar();
      pintarKpis();
      pintarVelocidad();
      pintarTabla();
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function poblar() {
    var eq = $('#ag-equipo'), sp = $('#ag-sprint');
    var equipos = (estado.datos.equipos || []);
    eq.innerHTML = '<option value="">Todos</option>' + equipos.map(function (x) {
      return '<option value="' + esc(x) + '"' + (x === estado.equipo ? ' selected' : '') + '>' + esc(x) + '</option>';
    }).join('');
    var sprints = (estado.datos.sprints || []).map(function (s) { return s.sprint; });
    sp.innerHTML = '<option value="">Todos</option>' + sprints.map(function (x) {
      return '<option value="' + esc(x) + '"' + (x === estado.sprint ? ' selected' : '') + '>' + esc(x) + '</option>';
    }).join('');
  }

  function pintarKpis() {
    var k = (estado.datos && estado.datos.kpis) || {};
    $('#ag-kpis').innerHTML = ''
      + '<div class="ag-kpi"><div class="v">' + num(k.velocidad) + '</div><div class="l">Velocidad (puntos/sprint)</div></div>'
      + '<div class="ag-kpi"><div class="v">' + num(k.throughput) + '</div><div class="l">Throughput (issues/sprint)</div></div>'
      + '<div class="ag-kpi"><div class="v">' + pc(k.predictibilidad) + '</div><div class="l">Predictibilidad</div></div>'
      + '<div class="ag-kpi"><div class="v">' + num(k.lead_time) + ' d</div><div class="l">Lead time</div></div>'
      + '<div class="ag-kpi"><div class="v">' + num(k.cycle_time) + ' d</div><div class="l">Cycle time</div></div>';
  }

  function pintarVelocidad() {
    var sprints = (estado.datos.sprints || []).slice(-8);
    var max = Math.max.apply(null, sprints.map(function (s) { return Math.max(s.comprometido || 0, s.completado || 0); }).concat([1]));
    $('#ag-velocidad').innerHTML = sprints.map(function (s) {
      var hc = Math.max(2, Math.round((s.completado / max) * 160));
      var hp = Math.max(2, Math.round((s.comprometido / max) * 160));
      return '<div class="ag-col" title="' + esc(s.equipo) + ' · ' + esc(s.sprint) + '">' +
        '<div style="display:flex;gap:3px;align-items:flex-end">' +
        '<div class="barra p" style="height:' + hp + 'px"></div>' +
        '<div class="barra" style="height:' + hc + 'px"></div></div>' +
        '<div class="lbl">' + esc(s.sprint) + '</div></div>';
    }).join('');
    $('#ag-sub-vel').textContent = sprints.length + ' sprint(s) · gris = comprometido, azul = completado';
  }

  function pintarTabla() {
    var sprints = (estado.datos.sprints || []).slice().reverse();
    $('#ag-sub-tabla').textContent = sprints.length + ' sprint(s) · fuente: ' + (estado.datos.fuente || '—');
    var html = sprints.map(function (s) {
      var p = Number(s.completado || 0) / Math.max(1, Number(s.comprometido || 0)) * 100;
      var lead = (s.lead && s.lead.length) ? s.lead.reduce(function (a, b) { return a + b; }, 0) / s.lead.length : 0;
      var cycle = (s.cycle && s.cycle.length) ? s.cycle.reduce(function (a, b) { return a + b; }, 0) / s.cycle.length : 0;
      return '<tr><td>' + esc(s.equipo) + '</td><td>' + esc(s.sprint) +
        '</td><td class="num">' + num(s.comprometido) + '</td>' +
        '<td class="num">' + num(s.completado) + '</td>' +
        '<td><div class="ag-bar"><i class="' + (p >= 85 ? 'ok' : (p < 70 ? 'bad' : '')) + '" style="width:' +
        Math.max(0, Math.min(100, p)) + '%"></i></div><div class="ag-nota">' + pc(p) + '</div></td>' +
        '<td class="num">' + num(s.issues) + '</td>' +
        '<td class="num">' + num(lead) + ' d</td>' +
        '<td class="num">' + num(cycle) + ' d</td></tr>';
    }).join('');
    $('#ag-tabla tbody').innerHTML = html || '<tr><td colspan="8" class="ag-nota">Sin sprints.</td></tr>';
  }

  function iniciar() {
    $('#ag-equipo').addEventListener('change', function () {
      estado.equipo = this.value; estado.sprint = ''; cargar();
    });
    $('#ag-sprint').addEventListener('change', function () {
      estado.sprint = this.value; cargar();
    });
    $('#ag-actualizar').addEventListener('click', cargar);
    cargar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
