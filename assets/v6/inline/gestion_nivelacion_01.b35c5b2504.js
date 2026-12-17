/* V6.1 · ARQ-07: extraído de gestion_nivelacion (bloque inline) */

(function () {
  'use strict';
  var API = '/api';
  var E = { caps: {}, recursos: [], analisis: null };

  function el(id) { return document.getElementById(id); }
  function pid() {
    return (window.APP_PROYECTO && APP_PROYECTO.actual && APP_PROYECTO.actual()) || '';
  }
  function q() { var p = pid(); return p ? ('?proyecto=' + encodeURIComponent(p)) : ''; }
  function esc(s) { return window.esc(s); }
  function num(v, d) {
    if (window.UX42 && UX42.fmtNum) { try { return UX42.fmtNum(v, d); } catch (e) {} }
    var n = Number(v); return isNaN(n) ? '—' : n.toLocaleString('es-DO');
  }

  /* Porcentaje con los decimales de Configuración (UX42.pct). */
  function pct(v) {
    if (window.UX42 && typeof UX42.pct === 'function') { try { return UX42.pct(v); } catch (e) {} }
    return pct(v);
  }
  function aviso(txt, tipo) {
    var a = el('nv-aviso');
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 7000);
  }
  function kpi(l, v, p, alerta) {
    return '<div class="kpi' + (alerta ? ' alerta' : '') + '"><div class="l">' + esc(l) +
      '</div><div class="v">' + esc(v) + '</div><div class="p">' + esc(p || '') + '</div></div>';
  }
  function capacidades() {
    var out = {};
    Object.keys(E.caps).forEach(function (k) {
      var v = Number(E.caps[k]);
      if (isFinite(v) && v > 0) out[k] = v;
    });
    return Object.keys(out).length ? out : null;
  }

  function cargar() {
    return fetch(API + '/nivelacion' + q()).then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { aviso(d.error || 'No se pudo analizar la carga.', 'err'); return; }
        E.analisis = d;
        pintarKpis(d);
        pintarPicos(d);
        pintarRecursos(d);
      }).catch(function (e) { aviso('Error: ' + e.message, 'err'); });
  }

  function pintarKpis(d) {
    var r = d.resumen || {};
    el('nv-kpis').innerHTML =
      kpi('Días con exceso', num(r.dias_con_exceso), d.nombre || '') +
      kpi('Recursos afectados', num(r.recursos_afectados) + ' / ' + num(r.recursos),
          'Con pico de carga') +
      kpi('Mayor exceso', pct(r.mayor_exceso_pct), 'Sobre la capacidad', r.mayor_exceso_pct > 0) +
      kpi('Utilización media', pct(r.utilizacion_media_pct), 'Del período') +
      kpi('Duración actual', num(d.duracion_dias) + ' d', (d.estado || {}).aplicada
          ? 'Con nivelación aplicada' : 'Plan sin nivelar');
  }

  function pintarPicos(d) {
    var picos = d.picos || [];
    var tb = el('nv-picos').querySelector('tbody');
    tb.innerHTML = picos.length ? picos.map(function (p) {
      var pct = Math.min(100, Math.round(p.nivel / Math.max(1, p.capacidad) * 100));
      return '<tr><td>' + esc(p.recurso_nombre) + '</td><td>' + esc(p.fecha) + '</td>' +
        '<td>' + num(p.nivel, 0) + ' %</td><td>' + num(p.capacidad, 0) + ' %</td>' +
        '<td><span class="barra over"><i style="width:' + pct + '%"></i></span> ' +
        '<b style="color:#b91c1c">+' + num(p.exceso_pct, 0) + ' %</b></td></tr>';
    }).join('') : '<tr><td colspan="5" class="vacio">Sin picos de sobreasignación con estas capacidades.</td></tr>';
  }

  function pintarRecursos(d) {
    var util = {};
    (d.utilizacion || []).forEach(function (u) { util[u.recurso] = u; });
    var tb = el('nv-recursos').querySelector('tbody');
    var lista = d.utilizacion || [];
    if (!lista.length) { tb.innerHTML = '<tr><td colspan="6" class="vacio">Sin datos.</td></tr>'; return; }
    tb.innerHTML = lista.map(function (u) {
      var valor = E.caps[u.recurso] != null ? E.caps[u.recurso] : (u.capacidad_pct / 100);
      var sob = u.utilizacion_pct > 100;
      return '<tr><td>' + esc(u.recurso_nombre) + '</td><td>—</td>' +
        '<td><input class="num" data-cap="' + esc(u.recurso) + '" type="number" min="0.5" step="0.5" value="' +
        esc(valor) + '"></td>' +
        '<td>' + num(u.dias_ocupados) + '</td><td>' + num(u.unidades_dia, 0) + ' %</td>' +
        '<td><span class="barra' + (sob ? ' over' : '') + '"><i style="width:' +
        Math.min(100, u.utilizacion_pct) + '%"></i></span> ' +
        '<b style="color:' + (sob ? '#b91c1c' : '#15803d') + '">' + num(u.utilizacion_pct, 0) + ' %</b></td></tr>';
    }).join('');
  }

  document.addEventListener('input', function (ev) {
    var inp = ev.target;
    var cap = inp.getAttribute && inp.getAttribute('data-cap');
    if (!cap) return;
    E.caps[cap] = inp.value;
  });

  el('nv-recalcular').addEventListener('click', function () { cargar(); });
  el('nv-reset').addEventListener('click', function () {
    E.caps = {};
    cargar();
  });

  el('nv-proponer').addEventListener('click', function () {
    fetch(API + '/nivelacion/proponer', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: pid(), capacidades: capacidades() })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo proponer.', 'err'); return; }
      var movs = d.movimientos || [];
      el('nv-panel-prop').style.display = '';
      var r = d.resumen || {};
      el('nv-prop-res').textContent = movs.length
        ? movs.length + ' movimientos · exceso ' + r.dias_con_exceso_antes + ' → ' +
          r.dias_con_exceso_despues + ' días'
        : 'No hay movimientos posibles con las capacidades indicadas.';
      el('nv-prop').querySelector('tbody').innerHTML = movs.length ? movs.map(function (m) {
        return '<tr><td>' + esc(m.nombre || m.tarea) + '</td><td>' + esc(m.recurso_nombre) + '</td>' +
          '<td>' + esc(m.inicio_antes) + '</td><td><b>' + esc(m.inicio_despues) + '</b></td>' +
          '<td>' + num(m.holgura_disponible) + ' d</td>' +
          '<td>' + (m.critica ? '<span class="chip bad">Sí</span>' : '<span class="chip ok">No</span>') + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="vacio">Sin movimientos posibles.</td></tr>';
    });
  });

  function nivelar(permitir) {
    var b = permitir ? el('nv-nivelar-retraso') : el('nv-nivelar');
    b.disabled = true;
    b.textContent = 'Nivelando…';
    fetch(API + '/nivelacion/aplicar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        proyecto: pid(), nivelar: true, capacidades: capacidades(),
        permitir_retraso: permitir, max_rondas: 10
      })
    }).then(function (r) { return r.json(); }).then(function (d) {
      b.disabled = false;
      b.textContent = permitir ? 'Nivelar aceptando retraso' : 'Nivelar dentro de holgura';
      if (!d.ok) { aviso(d.error || 'No se pudo nivelar.', 'err'); return; }
      pintarResultado(d);
      cargar();
    }).catch(function (e) {
      b.disabled = false;
      b.textContent = permitir ? 'Nivelar aceptando retraso' : 'Nivelar dentro de holgura';
      aviso('Error: ' + e.message, 'err');
    });
  }
  el('nv-nivelar').addEventListener('click', function () { nivelar(false); });
  el('nv-nivelar-retraso').addEventListener('click', function () { nivelar(true); });

  function pintarResultado(d) {
    var r = d.resumen || {};
    el('nv-panel-res').style.display = '';
    var filas = [
      ['Días con exceso', r.dias_con_exceso_antes, r.dias_con_exceso_despues],
      ['Mayor exceso (%)', num(r.mayor_exceso_pct_antes, 1), num(r.mayor_exceso_pct_despues, 1)],
      ['Duración (días)', r.duracion_antes, r.duracion_despues],
      ['Fin del proyecto', r.fin_antes, r.fin_despues]
    ];
    var cuerpo = '<table><thead><tr><th>Indicador</th><th>Antes</th><th>Después</th><th>Variación</th></tr></thead><tbody>' +
      filas.map(function (f) {
        var a = Number(f[1]), b = Number(f[2]);
        var var_ = (isFinite(a) && isFinite(b)) ? (b - a) : null;
        var color = var_ === null ? '' : (var_ > 0 ? '#b91c1c' : (var_ < 0 ? '#15803d' : '#5b6b80'));
        return '<tr><td>' + esc(f[0]) + '</td><td>' + esc(f[1]) + '</td><td><b>' + esc(f[2]) +
          '</b></td><td style="color:' + color + '">' +
          (var_ === null ? '—' : (var_ > 0 ? '+' : '') + num(var_, 1)) + '</td></tr>';
      }).join('') + '</tbody></table>';
    if (r.revertido) {
      cuerpo += '<div class="aviso show err" style="margin-top:10px">La nivelación no mejoró la situación ' +
        'con estas capacidades: se dejó el plan como estaba.</div>';
    } else {
      cuerpo += '<p class="nota">' + num(r.tareas_movidas) + ' tareas con movimiento en ' +
        num(r.rondas) + ' rondas. ' + (r.permitir_retraso
          ? 'Se permitió mover actividades críticas: el plazo puede alargarse.'
          : 'Sólo se movieron actividades con holgura: el plazo no cambia.') + '</p>';
    }
    el('nv-res').innerHTML = cuerpo;
  }

  el('nv-quitar').addEventListener('click', function () {
    fetch(API + '/nivelacion/quitar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: pid() })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo quitar.', 'err'); return; }
      el('nv-panel-res').style.display = 'none';
      el('nv-panel-prop').style.display = 'none';
      aviso('Nivelación eliminada: el plan vuelve a su estado original.');
      cargar();
    });
  });

  function iniciar() { cargar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
