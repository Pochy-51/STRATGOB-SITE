/* V6.1 · ARQ-07: extraído de gestion_inicio (bloque inline) */

(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  function fmt(v, d) {
    if (window.UX42 && UX42.fmtNum) { try { return UX42.fmtNum(v, d); } catch (e) {} }
    if (window.APP_CFG) { try { return APP_CFG.numero(v, d); } catch (e) {} }
    return String(v);
  }
  function mm(v) {
    var n = Number(v) || 0;
    var sym = 'RD$';
    if (window.APP_CFG) { try { sym = APP_CFG.get().moneda || 'RD$'; } catch (e) {} }
    return sym + ' ' + fmt(n / 1000000, 1) + ' MM';
  }
  function fecha(v) {
    if (window.APP_CFG) { try { return APP_CFG.fecha(v); } catch (e) {} }
    return String(v || '');
  }
  function esc(s) { return window.esc(s); }
  function claseSemaforo(valor, bueno) {
    var v = Number(valor);
    if (!isFinite(v)) return '';
    if (bueno === 'menor') { return v > 5 ? 'bad' : (v > 0 ? 'warn' : 'ok'); }
    return v < 0.95 ? 'bad' : (v < 1 ? 'warn' : 'ok');
  }

  var CH = {};

  function pintarProyecto(p) {
    if (!p) return;
    $('projCodigo').textContent = (p.codigo || '') + ' · ' + (p.portafolio || 'Portafolio');
    $('projNombre').textContent = p.nombre || '';
    $('projMeta').innerHTML =
      '<div><b>' + esc(fecha(p.inicio)) + '</b><span>Inicio</span></div>'
      + '<div><b>' + esc(fecha(p.fin)) + '</b><span>Fin</span></div>'
      + '<div><b>' + esc(p.estado || '—') + '</b><span>Estado</span></div>'
      + '<div><b>' + esc(p.responsable || '—') + '</b><span>Responsable</span></div>';
  }

  function pintarKPIs(k, evm) {
    var items = [
      { l: 'Tareas', v: k.tareas, d: (k.resumen || 0) + ' resúmenes · ' + (k.hitos || 0) + ' hitos' },
      { l: 'Avance', v: fmt(k.avance_pct, 1) + ' %', d: (k.completadas || 0) + ' completadas', c: '' },
      { l: 'Ruta crítica', v: k.criticas, d: 'holgura media ' + fmt(k.holgura_media, 1) + ' d', c: 'bad' },
      { l: 'Días de retraso', v: (k.dias_retraso > 0 ? '+' : '') + fmt(k.dias_retraso, 0),
        d: 'frente a la línea base', c: claseSemaforo(k.dias_retraso, 'menor') },
      { l: 'SPI', v: fmt(evm.spi, 2), d: 'desempeño en plazo', c: claseSemaforo(evm.spi) },
      { l: 'CPI', v: fmt(evm.cpi, 2), d: 'desempeño en costo', c: claseSemaforo(evm.cpi) }
    ];
    $('kpis').innerHTML = items.map(function (i) {
      return '<div class="kpi ' + (i.c || '') + '"><div class="l">' + esc(i.l)
        + '</div><div class="v">' + esc(i.v) + '</div><div class="d">' + esc(i.d) + '</div></div>';
    }).join('');
  }

  function pintarCurva(cs) {
    if (!cs || !cs.labels || !cs.labels.length) return;
    if (CH.curva) CH.curva.destroy();
    CH.curva = new Chart($('chCurva'), {
      type: 'line',
      data: {
        labels: cs.labels,
        datasets: [
          { label: 'PV · planificado', data: cs.pv, borderColor: '#5b6b80', backgroundColor: 'transparent' },
          { label: 'EV · ganado', data: cs.ev, borderColor: '#00529B', backgroundColor: 'rgba(0,82,155,.08)', fill: true },
          { label: 'AC · costo real', data: cs.ac, borderColor: '#E30613', backgroundColor: 'transparent' }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } } },
        scales: {
          y: { ticks: { font: { size: 10 }, callback: function (v) { return fmt(v / 1000000, 0) + ' MM'; } },
               title: { display: true, text: 'Acumulado', font: { size: 10 } } },
          x: { ticks: { font: { size: 9 }, maxRotation: 60 } }
        }
      }
    });
  }

  function pintarEVM(evm) {
    if (CH.evm) CH.evm.destroy();
    CH.evm = new Chart($('chEVM'), {
      type: 'bar',
      data: {
        labels: ['SPI', 'CPI', 'TCPI'],
        datasets: [{
          data: [Number(evm.spi) || 0, Number(evm.cpi) || 0, Number(evm.tcpi) || 0],
          backgroundColor: ['#00529B', '#0A7ABF', '#7c3aed'],
          borderRadius: 4
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { min: 0, max: 1.4, ticks: { font: { size: 10 } },
               grid: { color: function (c) { return c.tick && c.tick.value === 1 ? '#E30613' : '#eef2f7'; } } },
          x: { ticks: { font: { size: 10 } } }
        }
      }
    });
    $('evmNota').textContent = 'SPI ' + fmt(evm.spi, 2) + ' · CPI ' + fmt(evm.cpi, 2)
      + ' · EAC ' + mm(evm.eac) + ' · VAC ' + mm(evm.vac) + '. La línea roja marca 1,00.';
  }

  function pintarFases(fases) {
    if (!fases || !fases.length) { $('tbFases').innerHTML = '<tr><td colspan="5">Sin datos</td></tr>'; return; }
    $('tbFases').innerHTML = fases.map(function (f) {
      var pct = Math.max(0, Math.min(100, Number(f.avance) || 0));
      return '<tr><td>' + esc(f.fase) + (f.critica ? ' <span class="crit">●</span>' : '') + '</td>'
        + '<td>' + esc(fecha(f.inicio)) + '</td>'
        + '<td>' + esc(fecha(f.fin)) + '</td>'
        + '<td>' + fmt(pct, 0) + ' %</td>'
        + '<td style="width:32%"><div class="barra"><span style="width:' + pct + '%"></span></div></td></tr>';
    }).join('');
  }

  function pintarHitos(hitos) {
    if (!hitos || !hitos.length) { $('lhHitos').innerHTML = '<li>Sin hitos</li>'; return; }
    $('lhHitos').innerHTML = hitos.map(function (h) {
      return '<li><span class="m ' + (h.cumplido ? 'ok' : 'no') + '"></span>'
        + '<span>' + esc(h.nombre) + '</span>'
        + '<span class="f">' + esc(fecha(h.fecha)) + '</span></li>';
    }).join('');
  }

  function pintarRecursos(hist) {
    if (!hist || !hist.series || !hist.series.length) return;
    if (CH.rec) CH.rec.destroy();
    var colores = ['#00529B', '#0A7ABF', '#7c3aed', '#0d9488', '#b45309', '#E30613'];
    CH.rec = new Chart($('chRecursos'), {
      type: 'bar',
      data: {
        labels: hist.labels,
        datasets: hist.series.slice(0, 6).map(function (s, i) {
          return { label: s.nombre, data: s.valores, backgroundColor: colores[i % colores.length] };
        })
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { font: { size: 9 }, boxWidth: 10 } } },
        scales: {
          x: { stacked: true, ticks: { font: { size: 9 } } },
          y: { stacked: true, ticks: { font: { size: 10 } }, title: { display: true, text: 'Horas', font: { size: 10 } } }
        }
      }
    });
  }

  function pintarTareas(k) {
    if (CH.tar) CH.tar.destroy();
    CH.tar = new Chart($('chTareas'), {
      type: 'doughnut',
      data: {
        labels: ['Completadas', 'En curso', 'Pendientes'],
        datasets: [{
          data: [k.completadas || 0,
                 Math.max(0, (k.tareas || 0) - (k.completadas || 0) - (k.criticas || 0)),
                 k.criticas || 0],
          backgroundColor: ['#15803d', '#0A7ABF', '#E30613'],
          borderWidth: 1.5
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } } },
        cutout: '58%'
      }
    });
    $('tareasNota').textContent = (k.tareas || 0) + ' tareas en la EDT · '
      + (k.criticas || 0) + ' en la ruta crítica.';
  }

  function cargar() {
    fetch('/api/cronograma', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        pintarProyecto(d.proyecto);
        pintarKPIs(d.kpis || {}, d.evm || {});
        pintarCurva(d.curva_s);
        pintarEVM(d.evm || {});
        pintarFases(d.resumen_fases);
        pintarHitos(d.hitos);
        pintarRecursos(d.histograma);
        pintarTareas(d.kpis || {});
      })
      .catch(function (e) {
        $('projNombre').textContent = 'No se pudo cargar el proyecto';
        $('projMeta').innerHTML = '<div style="opacity:.9;font-size:12px">'
          + esc(e.message) + ' — el módulo de cronogramas aún no está disponible.</div>';
      });
  }

  cargar();
})();
