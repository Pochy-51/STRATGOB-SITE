/* Rentabilidad y control financiero — V6.1 Fase 2. */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  function esc(v) { return window.esc(v); }
  function mm(v) {
    var n = Number(v);
    return isFinite(n) ? (n / 1000000).toLocaleString('es-DO', {maximumFractionDigits: 0}) + ' MM' : '—';
  }
  function pc(v) {
    var n = Number(v);
    return isFinite(n) ? Math.round(n) + '%' : '—';
  }
  function num(v, d) {
    var n = Number(v);
    return isFinite(n) ? n.toLocaleString('es-DO', {maximumFractionDigits: d == null ? 1 : d}) : '—';
  }

  var estado = {resumen: {}, proyectos: [], unidades: [], sel: null};

  function api(ruta, opciones) {
    var cfg = opciones || {};
    cfg.credentials = 'same-origin';
    cfg.headers = cfg.headers || {};
    if (cfg.body && typeof cfg.body !== 'string') {
      cfg.headers['Content-Type'] = 'application/json';
      cfg.body = JSON.stringify(cfg.body);
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return {estado: r.status, datos: d};
      });
    });
  }

  function aviso(texto, error) {
    var caja = $('#rt-aviso');
    caja.textContent = texto || '';
    caja.className = 'rt-aviso' + (error ? ' rt-error' : '');
    caja.style.display = texto ? 'block' : 'none';
  }

  function cargar() {
    api('/api/rentabilidad').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=rentabilidad'; return; }
      if (!r.datos.ok) {
        aviso(r.datos.error || 'No se pudo cargar.', true);
        $('#rt-kpis').setAttribute('aria-busy', 'false');
        $('#rt-kpis').innerHTML = '';
        $('#rt-sub-tabla').textContent = 'Sin datos de cartera.';
        return;
      }
      estado.resumen = r.datos.resumen || {};
      estado.proyectos = r.datos.proyectos || [];
      estado.unidades = r.datos.unidades || [];
      poblarDominios();
      $('#rt-objetivo').value = estado.resumen.objetivo_ratio || 0.18;
      aviso('', false);
      pintarKpis();
      pintarTabla();
      pintarUnidades();
    }).catch(function () {
      aviso('No se pudo contactar al servidor.', true);
      $('#rt-kpis').setAttribute('aria-busy', 'false');
    });
  }

  function poblarDominios() {
    var select = $('#rt-dominio');
    var actual = select.value;
    var dominios = {};
    estado.proyectos.forEach(function (p) { if (p.dominio) dominios[p.dominio] = 1; });
    select.innerHTML = '<option value="">Todos</option>' +
      Object.keys(dominios).sort().map(function (d) {
        return '<option value="' + esc(d) + '">' + esc(d) + '</option>';
      }).join('');
    if (actual) select.value = actual;
  }

  function filtrados() {
    var texto = ($('#rt-buscar').value || '').toLowerCase().trim();
    var dominio = $('#rt-dominio').value;
    var alerta = $('#rt-alerta').value;
    return estado.proyectos.filter(function (p) {
      if (dominio && p.dominio !== dominio) return false;
      if (alerta && p.alerta !== alerta) return false;
      if (texto) {
        var heno = (p.nombre + ' ' + p.id + ' ' + (p.cliente || '') + ' ' + (p.dominio || '')).toLowerCase();
        if (heno.indexOf(texto) < 0) return false;
      }
      return true;
    });
  }

  function pintarKpis() {
    var r = estado.resumen;
    var objetivo = Number(r.objetivo_ratio) || 0.18;
    var ratio = Number(r.ratio_beneficio) || 0;
    var html = ''
      + '<div class="rt-kpi"><div class="v">' + mm(r.presupuesto) + '</div><div class="l">Presupuesto</div></div>'
      + '<div class="rt-kpi"><div class="v">' + mm(r.gasto_real) + '</div><div class="l">Gasto real (' + pc(r.consumo) + ')</div></div>'
      + '<div class="rt-kpi"><div class="v">' + mm(r.saldo) + '</div><div class="l">Saldo presupuestario</div></div>'
      + '<div class="rt-kpi"><div class="v">' + mm(r.beneficio_anual) + '</div><div class="l">Beneficio anual</div></div>'
      + '<div class="rt-kpi ' + (ratio < objetivo ? 'bad' : '') + '"><div class="v">' + ratio.toFixed(2) +
        '</div><div class="l">Beneficio/Presupuesto (objetivo ' + objetivo.toFixed(2) + ')</div></div>';
    $('#rt-kpis').innerHTML = html;
    $('#rt-kpis').setAttribute('aria-busy', 'false');
    var meta = $('#rt-meta-objetivo');
    if (meta) meta.textContent = objetivo.toFixed(2).replace('.', ',');
  }

  function badge(alerta) {
    var clase = alerta === 'En rango' ? 'b-ok' : (alerta === 'Sobre presupuesto' ? 'b-bad' : 'b-warn');
    return '<span class="rt-badge ' + clase + '">' + esc(alerta) + '</span>';
  }

  function pintarTabla() {
    var filas = filtrados();
    var objetivo = Number(estado.resumen.objetivo_ratio) || 0.18;
    var html = filas.map(function (p) {
      var consumo = Math.max(0, Math.min(100, Number(p.consumo) || 0));
      var bajo = Number(p.ratio_beneficio) < objetivo;
      return '<tr data-id="' + esc(p.id) + '" tabindex="0" role="button" aria-label="Ver detalle de ' + esc(p.nombre) + '" class="' + (estado.sel === p.id ? 'sel' : '') + '">' +
        '<td><strong>' + esc(p.nombre) + '</strong><div class="rt-nota">' + esc(p.id) + ' · ' + esc(p.categoria || '') + '</div></td>' +
        '<td>' + esc(p.cliente) + '</td><td>' + esc(p.dominio || '—') + '</td>' +
        '<td class="num">' + mm(p.presupuesto) + '</td>' +
        '<td class="num">' + mm(p.gasto_real) + '</td>' +
        '<td><div class="rt-bar"><i class="' + (p.consumo > 100 ? 'bad' : '') + '" style="width:' + consumo + '%"></i></div>' +
        '<div class="rt-nota">' + pc(p.consumo) + '</div></td>' +
        '<td class="num">' + mm(p.beneficio_anual) + '</td>' +
        '<td class="num">' + mm(p.van) + '</td>' +
        '<td class="num' + (bajo ? ' bad' : '') + '">' + Number(p.ratio_beneficio).toFixed(2) + '</td>' +
        '<td>' + badge(p.alerta) + '</td></tr>';
    }).join('');
    if (!html) html = '<tr><td colspan="10" class="rt-nota">Sin proyectos para los filtros.</td></tr>';
    $('#rt-tabla tbody').innerHTML = html;
    $('#rt-sub-tabla').textContent = filas.length + ' de ' + estado.proyectos.length +
      ' proyectos · objetivo ' + objetivo.toFixed(2);
  }

  function pintarUnidades() {
    var objetivo = Number(estado.resumen.objetivo_ratio) || 0.18;
    var html = (estado.unidades || []).map(function (u) {
      return '<tr><td><strong>' + esc(u.cliente) + '</strong></td>' +
        '<td class="num">' + u.proyectos + '</td>' +
        '<td class="num">' + mm(u.presupuesto) + '</td>' +
        '<td class="num">' + mm(u.gasto_real) + '</td>' +
        '<td>' + pc(u.consumo) + '</td>' +
        '<td class="num">' + mm(u.beneficio_anual) + '</td>' +
        '<td class="num">' + mm(u.van) + '</td>' +
        '<td class="num' + (Number(u.ratio_beneficio) < objetivo ? ' bad' : '') + '">' +
        Number(u.ratio_beneficio).toFixed(2) + '</td></tr>';
    }).join('');
    if (!html) {
      html = '<tr><td colspan="8"><div class="fin-vacio"><b>Sin unidades para agrupar</b>' +
        '<span>No hay proyectos con unidad o cliente interno en la cartera cargada.</span></div></td></tr>';
    }
    $('#rt-unidades tbody').innerHTML = html;
  }

  function detalle(pid) {
    estado.sel = pid;
    pintarTabla();
    var p = null;
    estado.proyectos.forEach(function (x) { if (x.id === pid) p = x; });
    if (!p) return;
    $('#rt-panel-detalle').style.display = 'block';
    $('#rt-det-nombre').textContent = p.nombre;
    $('#rt-det-sub').textContent = p.id + ' · ' + (p.estado || '—') + ' · ' + (p.cliente || '');
    var html = ''
      + '<div class="rt-kpi"><div class="v">' + mm(p.presupuesto) + '</div><div class="l">Presupuesto</div></div>'
      + '<div class="rt-kpi"><div class="v">' + mm(p.gasto_real) + '</div><div class="l">Gasto real (' + pc(p.consumo) + ')</div></div>'
      + '<div class="rt-kpi"><div class="v">' + mm(p.beneficio_anual) + '</div><div class="l">Beneficio anual</div></div>'
      + '<div class="rt-kpi"><div class="v">' + mm(p.beneficio_5a) + '</div><div class="l">Beneficio estimado 5 años</div></div>'
      + '<div class="rt-kpi"><div class="v">' + mm(p.van) + '</div><div class="l">VAN</div></div>'
      + '<div class="rt-kpi"><div class="v">' + (isFinite(p.tir) ? (Number(p.tir) * 100).toFixed(0) + '%' : '—') + '</div><div class="l">TIR</div></div>'
      + '<div class="rt-kpi"><div class="v">' + (p.payback || '—') + '</div><div class="l">Payback (meses)</div></div>'
      + '<div class="rt-kpi"><div class="v">' + Number(p.ratio_beneficio).toFixed(2) + '</div><div class="l">Beneficio/Presupuesto</div></div>';
    $('#rt-detalle').innerHTML = html;
    $('#rt-panel-detalle').scrollIntoView({behavior: 'smooth', block: 'nearest'});
  }

  function guardarObjetivo() {
    var valor = Number($('#rt-objetivo').value);
    api('/api/rentabilidad/objetivo', {method: 'POST', body: {objetivo_ratio: valor}})
      .then(function (r) {
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo guardar.', true); return; }
        aviso('Objetivo actualizado: ' + Number(r.datos.objetivo_ratio).toFixed(2), false);
        cargar();
      }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function iniciar() {
    $('#rt-buscar').addEventListener('input', pintarTabla);
    $('#rt-dominio').addEventListener('change', pintarTabla);
    $('#rt-alerta').addEventListener('change', pintarTabla);
    $('#rt-guardar-objetivo').addEventListener('click', guardarObjetivo);
    var limpiar = $('#rt-limpiar');
    if (limpiar) limpiar.addEventListener('click', function () {
      $('#rt-buscar').value = '';
      $('#rt-dominio').value = '';
      $('#rt-alerta').value = '';
      pintarTabla();
      aviso('Filtros restablecidos.', false);
      setTimeout(function () { aviso('', false); }, 2200);
    });
    $('#rt-tabla').addEventListener('click', function (ev) {
      var tr = ev.target.closest('tr[data-id]');
      if (tr) detalle(tr.getAttribute('data-id'));
    });
    $('#rt-tabla').addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var tr = ev.target.closest('tr[data-id]');
      if (!tr) return;
      ev.preventDefault();
      detalle(tr.getAttribute('data-id'));
    });
    cargar();
  }
  window.RT_RECARGAR = cargar;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
