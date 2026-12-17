/* V6.1 · ARQ-07: extraído de portafolio (bloque inline) */

/* === A1 optimizador de portafolio (a1-optimizador) ===================== */
(function () {
  'use strict';
  var A1 = {datos: null, chart: null, chartCap: null};

  function $(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function mm(v) {
    var n = Number(v);
    return isFinite(n) ? (n / 1000000).toLocaleString('es-DO',
      {maximumFractionDigits: 1}) : '—';
  }
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n.toLocaleString('es-DO',
      {maximumFractionDigits: 1}) : '—';
  }
  function pct(v) { return isFinite(Number(v)) ? num(v) + ' %' : '—'; }
  function aviso(texto, error) {
    var caja = $('a1-aviso');
    if (!caja) return;
    caja.textContent = texto || '';
    caja.className = 'a1-aviso' + (error ? ' a1-error' : '');
    caja.style.display = texto ? 'block' : 'none';
  }

  function escenarios() {
    var pres = Number($('a1-op-presupuesto').value) || 0;
    var cap = Number($('a1-op-capacidad').value) || 0;
    return [
      {nombre: 'Base', presupuesto_max: pres, capacidad_max: cap},
      {nombre: 'Recorte 25 %', presupuesto_max: Math.round(pres * 0.75),
       capacidad_max: Math.round(cap * 0.75)},
      {nombre: 'Expansión 15 %', presupuesto_max: Math.round(pres * 1.15),
       capacidad_max: Math.round(cap * 1.15)}
    ];
  }

  function cuerpo() {
    return {
      optimizador: true,
      presupuesto_max: Number($('a1-op-presupuesto').value) || 0,
      capacidad_max: Number($('a1-op-capacidad').value) || 0,
      objetivo: $('a1-op-objetivo').value,
      incluir_mandatorios: $('a1-op-mandatorios').checked,
      proteger_ejecucion: $('a1-op-proteger').checked,
      riesgo_alto_pct_max: Number($('a1-op-riesgo').value),
      escenarios_optimizador: escenarios()
    };
  }

  function pintarKpis(o) {
    var m = o.seleccion.metricas;
    var c = o.comparacion || {};
    var d = c.deltas || {};
    var kpis = [
      [m.proyectos, 'Proyectos financiados', (d.proyectos > 0 ? '+' : '') + num(d.proyectos) + ' vs plan'],
      [mm(m.presupuesto), 'Presupuesto RD$ MM', mm(d.presupuesto) + ' MM vs plan'],
      [mm(m.van), 'VAN RD$ MM', (d.van > 0 ? '+' : '') + mm(d.van) + ' MM'],
      [mm(m.beneficio_anual), 'Beneficio anual MM', (d.beneficio_anual > 0 ? '+' : '') + mm(d.beneficio_anual) + ' MM'],
      [num(m.fte_mes), 'FTE-mes', pct(m.utilizacion_capacidad_pct) + ' de capacidad'],
      [pct(m.utilizacion_presupuesto_pct), 'Uso del presupuesto', m.riesgo_alto + ' de riesgo alto'],
      [o.gap_pct == null ? '—' : pct(o.gap_pct), 'Brecha vs cota superior', 'cota ' + mm(o.cota_superior) + ' MM']
    ];
    $('a1-kpis').innerHTML = kpis.map(function (it) {
      return '<div class="a1-kpi"><div class="v">' + it[0] +
        '</div><div class="l">' + it[1] + '</div><div class="d">' +
        it[2] + '</div></div>';
    }).join('');
  }

  function grafica(canvasId, puntos, campoX, tituloX, previa) {
    var lienzo = $(canvasId);
    if (!lienzo || !window.Chart) return null;
    if (previa && typeof previa.destroy === 'function') previa.destroy();
    var datos = (puntos || []).map(function (p) {
      return {x: Number(p[campoX]), y: Number(p.van) / 1000000};
    }).filter(function (p) { return isFinite(p.x) && isFinite(p.y); });
    if (!datos.length) return null;
    return new Chart(lienzo.getContext('2d'), {
      type: 'line',
      data: {
        datasets: [{
          label: 'Frontera eficiente',
          data: datos,
          borderColor: '#00529B',
          backgroundColor: 'rgba(10,122,191,.12)',
          fill: true,
          tension: 0.2,
          pointRadius: 3.5,
          pointBackgroundColor: '#00529B'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {display: false},
          tooltip: {callbacks: {label: function (ctx) {
            return tituloX + ': ' + num(ctx.parsed.x) +
              ' · VAN: ' + num(ctx.parsed.y) + ' MM';
          }}}
        },
        scales: {
          x: {type: 'linear', title: {display: true, text: tituloX},
              ticks: {callback: function (v) { return num(v); }}},
          y: {title: {display: true, text: 'VAN (RD$ MM)'},
              ticks: {callback: function (v) { return num(v); }}}
        }
      }
    });
  }

  function pintarFronteras(o) {
    var f = o.frontera || {};
    A1.chart = grafica('a1-frontera', f.puntos, 'presupuesto',
      'Presupuesto (RD$)', A1.chart);
    if (A1.chart && o.recomendado) {
      A1.chart.data.datasets.push({
        label: 'Recomendado',
        data: [{x: Number(o.recomendado.presupuesto),
                y: Number(o.recomendado.van) / 1000000}],
        type: 'scatter',
        pointRadius: 7,
        pointBackgroundColor: '#E30613',
        pointBorderColor: '#fff',
        pointBorderWidth: 2
      });
      A1.chart.update();
    }
    A1.chartCap = grafica('a1-frontera-cap',
      (f.capacidad || {}).puntos, 'fte_mes', 'Capacidad (FTE-mes)', A1.chartCap);
  }

  function pintarSeleccion(o) {
    var filas = ((o.recomendado || {}).filas || []).slice().sort(function (a, b) {
      return (a.orden || 999) - (b.orden || 999);
    });
    var tb = $('a1-tabla-seleccion').querySelector('tbody');
    if (!filas.length) {
      tb.innerHTML = '<tr><td colspan="8">Sin selección con estos topes.</td></tr>';
      return;
    }
    tb.innerHTML = filas.map(function (f) {
      var origen = f.origen === 'mandatorio' ? 'Mandatorio'
        : (f.origen === 'ejecucion' ? 'Ejecución protegida'
        : (f.origen === 'forzado' ? 'Forzado' : 'Optimizador'));
      return '<tr><td><strong>' + esc(f.id) + '</strong></td>' +
        '<td><a class="proj" href="proyecto?id=' + encodeURIComponent(f.id) +
        '">' + esc(f.nombre) + '</a></td>' +
        '<td>' + esc(f.dominio) + '</td>' +
        '<td class="num">' + mm(f.presupuesto) + '</td>' +
        '<td class="num">' + num(f.fte_mes) + '</td>' +
        '<td class="num">' + mm(f.van) + '</td>' +
        '<td class="num">' + num(f.score) + '</td>' +
        '<td><span class="a1-badge a1-b-ok">' + origen + '</span></td></tr>';
    }).join('');
  }

  function pintarEscenarios(o) {
    var comp = (o.comparacion_escenarios) || null;
    var tb = $('a1-tabla-escenarios').querySelector('tbody');
    if (!comp || !comp.escenarios || !comp.escenarios.length) {
      tb.innerHTML = '<tr><td colspan="7">Sin comparación de escenarios.</td></tr>';
      return;
    }
    var filas = comp.escenarios.filter(function (f) { return f.ok; }).sort(
      function (a, b) { return (a.orden || 999) - (b.orden || 999); });
    tb.innerHTML = filas.map(function (f) {
      var m = f.metricas || {};
      var d = (f.deltas_vs_base || {}).van;
      var clase = d > 0 ? 'a1-b-ok' : (d < 0 ? 'a1-b-bad' : 'a1-b-no');
      return '<tr><td><strong>' + esc(f.nombre) + '</strong></td>' +
        '<td class="num">' + mm(m.presupuesto) + '</td>' +
        '<td class="num">' + mm(m.van) + '</td>' +
        '<td class="num">' + num(m.proyectos) + '</td>' +
        '<td class="num">' + num(m.fte_mes) + '</td>' +
        '<td class="num"><span class="a1-badge ' + clase + '">' +
        (d > 0 ? '+' : '') + mm(d) + '</span></td>' +
        '<td>' + (f.duplicado_de
          ? '<span class="a1-badge a1-b-warn">Igual a ' +
            esc(f.duplicado_de) + '</span>'
          : (f.pareto ? '<span class="a1-badge a1-b-ok">No dominado</span>'
            : '<span class="a1-badge a1-b-warn">Dominado</span>')) +
        '</td></tr>';
    }).join('');
  }

  function pintarDiagnostico(o) {
    var d = o.diagnostico || {};
    var piso = d.piso_forzados || {};
    var comp = o.comparacion || {};
    var partes = [];
    partes.push('<strong>Piso de forzados:</strong> ' + num(piso.proyectos) +
      ' proyectos · RD$ ' + mm(piso.presupuesto) + ' MM · ' +
      num(piso.fte_mes) + ' FTE-mes.');
    if ((d.restricciones_activas || []).length) {
      partes.push('<strong>Restricciones activas:</strong> ' +
        esc(d.restricciones_activas.join(', ')) + '.');
    }
    partes.push('<strong>Plan vigente:</strong> entran ' +
      num((comp.entran || []).length) + ' proyectos y salen ' +
      num((comp.salen || []).length) + ' respecto de la cartera financiada hoy.');
    if ((d.advertencias || []).length) {
      partes.push('<ul>' + d.advertencias.map(function (a) {
        return '<li>' + esc(a) + '</li>';
      }).join('') + '</ul>');
    }
    partes.push('<em>Método:</em> ' + esc(d.metodo || ''));
    $('a1-diag').innerHTML = partes.join(' ');
  }

  function ejecutar() {
    var boton = $('a1-op-ejecutar');
    aviso('Optimizando cartera y comparando escenarios…');
    if (boton) boton.disabled = true;
    fetch('/api/portafolio/escenarios/comparar', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(cuerpo())
    }).then(function (r) {
      if (r.status === 401) {
        aviso('Sesión no válida: inicie sesión para usar el optimizador.', true);
        return null;
      }
      if (r.status === 403) {
        aviso('Su perfil no tiene permiso para optimizar el portafolio.', true);
        return null;
      }
      return r.json().catch(function () { return {}; });
    }).then(function (datos) {
      if (!datos) return;
      if (!datos.optimizacion) {
        aviso(datos.error || 'El servidor no devolvió la optimización.', true);
        return;
      }
      var o = datos.optimizacion;
      if (!o.ok) {
        aviso(o.error || 'No se pudo optimizar el portafolio.', true);
        return;
      }
      A1.datos = o;
      pintarKpis(o);
      pintarFronteras(o);
      pintarSeleccion(o);
      pintarEscenarios(o);
      pintarDiagnostico(o);
      var m = o.seleccion.metricas;
      aviso('Cartera optimizada: ' + m.proyectos + ' proyectos · RD$ ' +
        mm(m.presupuesto) + ' MM · VAN RD$ ' + mm(m.van) + ' MM · brecha ' +
        (o.gap_pct == null ? 'n/d' : pct(o.gap_pct)) + ' vs cota superior.', false);
    }).catch(function () {
      aviso('No se pudo contactar al servidor para optimizar.', true);
    }).then(function () {
      if (boton) boton.disabled = false;
    });
  }

  function arrancar() {
    var b = $('a1-op-ejecutar');
    var c = $('a1-b-escenarios');
    if (b) b.addEventListener('click', ejecutar);
    if (c) c.addEventListener('click', ejecutar);
    /* Primera optimización automática con los topes por defecto; el usuario
       puede cambiarlos y volver a ejecutar. */
    setTimeout(ejecutar, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }
})();
