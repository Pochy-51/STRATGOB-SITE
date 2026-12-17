/* V6.1 · ARQ-07: extraído de gestion_costos (bloque inline) */

(function () {
  'use strict';

  var C = { datos: null, origen: 'api', charts: {} };
  var $ = function (id) { return document.getElementById(id); };

  /* ------------------------------------------------------------------
     DATOS DE EJEMPLO — mismo esquema que GET /api/cronograma.
     Se usan SOLO si el endpoint no responde (todavía no existe).
     ------------------------------------------------------------------ */
  var PERIODOS = ['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06','2026-07','2026-08','2026-09','2026-10','2026-11','2026-12'];
  function ejemplo() {
    var pv = [12, 30, 55, 82, 112, 145, 178, 210, 240, 268, 292, 315];
    var ev = [10, 26, 47, 70, 95, 122, 150, 176, 202, 226, 248, 270];
    var ac = [11, 29, 54, 84, 118, 156, 195, 232, 268, 300, 330, 358];
    var curva = { labels: [], pv: [], ev: [], ac: [], avance_plan: [], avance_real: [] };
    for (var i = 0; i < PERIODOS.length; i++) {
      curva.labels.push(PERIODOS[i]);
      curva.pv.push(pv[i] * 1000000);
      curva.ev.push(ev[i] * 1000000);
      curva.ac.push(ac[i] * 1000000);
      curva.avance_plan.push(Math.round((pv[i] / 315) * 1000) / 10);
      curva.avance_real.push(Math.round((ev[i] / 315) * 1000) / 10);
    }
    return {
      proyecto: { nombre: 'Modernización del core bancario', codigo: 'PRY-003', moneda: 'RD$' },
      evm: {
        pv: 292000000, ev: 248000000, ac: 330000000,
        sv: -44000000, cv: -82000000, spi: 0.849, cpi: 0.752,
        eac: 424000000, etc: 94000000, vac: -124000000, tcpi: 1.365,
        corte: '2026-11-15'
      },
      periodos: PERIODOS.map(function (p, i) {
        return { periodo: p, pv: pv[i] * 1000000, ev: ev[i] * 1000000, ac: ac[i] * 1000000 };
      }),
      curva_s: curva,
      lookahead: {
        semanas: ['S1', 'S2', 'S3'],
        ppc: 68,
        compromisos: []
      },
      resumen_fases: [
        { fase: 'Inicio y charter', inicio: '2026-01-05', fin: '2026-01-30', avance: 100, critica: false },
        { fase: 'Planificación detallada', inicio: '2026-02-02', fin: '2026-03-13', avance: 100, critica: true },
        { fase: 'Diseño y arquitectura', inicio: '2026-03-16', fin: '2026-05-29', avance: 100, critica: true },
        { fase: 'Construcción — oleada 1', inicio: '2026-06-01', fin: '2026-08-28', avance: 82, critica: true },
        { fase: 'Construcción — oleada 2', inicio: '2026-08-31', fin: '2026-11-27', avance: 46, critica: true },
        { fase: 'Pruebas integradas', inicio: '2026-10-05', fin: '2027-01-15', avance: 21, critica: false },
        { fase: 'Despliegue y go-live', inicio: '2027-01-18', fin: '2027-03-12', avance: 0, critica: false }
      ]
    };
  }

  /* ------------------------------------------------------------------ */
  function money(v) { return UX42.fmtMM(v); }

  /* Semántica de color:
     - índices (SPI/CPI/TCPI): <0,95 rojo · 0,95–1 ámbar · ≥1 verde
     - variaciones (SV/CV/VAC): <0 rojo · =0 neutro · >0 verde
     - montos (PV/EV/AC/EAC/ETC): neutro salvo que se indique */
  function claseIndice(v) {
    var n = UX42.num(v);
    if (!isFinite(n) || n === 0) return 'neutro';
    if (n < 0.95) return 'bad';
    if (n < 1) return 'warn';
    return 'ok';
  }
  function claseVariacion(v) {
    var n = UX42.num(v);
    if (n < 0) return 'bad';
    if (n > 0) return 'ok';
    return 'neutro';
  }
  function etiquetaClase(c) {
    return { ok: 'En meta', warn: 'Atención', bad: 'Crítico', neutro: 'Sin dato' }[c] || 'Sin dato';
  }

  /* ------------------------------------------------------------------ */
  function cargar() {
    $('ct-contenido').classList.add('ux-hidden');
    $('ct-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('ct-carga'), cargar);

    UX42.fetchJSON('/api/cronograma').then(function (d) {
      C.datos = d || {};
      C.origen = 'api';
      mostrar();
    }).catch(function (e) {
      console.warn('[costos] /api/cronograma no disponible; se usan datos de ejemplo.', e);
      C.datos = ejemplo();
      C.origen = 'ejemplo';
      mostrar();
      UX42.toast('El servicio /api/cronograma aún no responde. Se muestran datos de ejemplo con el mismo esquema.', 'warn', { titulo: 'Datos de ejemplo' });
    });
  }

  function mostrar() {
    var d = C.datos || {};
    $('ct-carga').classList.add('ux-hidden');
    $('ct-contenido').classList.remove('ux-hidden');

    pintarCabecera(d);
    pintarKpis(d.evm || {});
    pintarCurvaS(d);
    pintarAvance(d);
    pintarBarras(d);
    pintarFases(d.resumen_fases || []);
  }

  function pintarCabecera(d) {
    var p = d.proyecto || {};
    $('ct-proyecto-nombre').textContent = (p.nombre || 'Proyecto') + (p.codigo ? ' · ' + p.codigo : '');
    var e = d.evm || {};
    $('ct-corte').textContent = e.corte ? 'Corte: ' + UX42.fmtFecha(e.corte) : '';
    $('ct-subtitulo').textContent = (p.moneda || 'RD$') + ' · ' + (C.origen === 'ejemplo' ? 'datos de ejemplo' : 'datos del cronograma');
    var sel = $('ct-sel-proyecto');
    if (sel.options.length === 0) {
      sel.innerHTML = '<option value="">' + UX42.escape(p.nombre || 'Proyecto actual') + '</option>';
      sel.disabled = true;
      sel.title = 'El endpoint devuelve un proyecto por vez';
    }
  }

  function pintarKpis(evm) {
    var prim = [
      ['PV — Valor planificado', money(evm.pv), 'Trabajo previsto a la fecha', 'neutro'],
      ['EV — Valor ganado', money(evm.ev), 'Trabajo completado', 'neutro'],
      ['AC — Costo real', money(evm.ac), 'Costo incurrido', 'neutro']
    ];
    $('ct-kpi-prim').innerHTML = prim.map(function (t) {
      return '<div class="ct-tarjeta ' + t[3] + '" data-k="' + UX42.escape(t[0]) + '">'
        + '<div class="ct-lab">' + UX42.escape(t[0]) + '</div>'
        + '<div class="ct-val">' + UX42.escape(t[1]) + '</div>'
        + '<div class="ct-sub2">' + UX42.escape(t[2]) + '</div></div>';
    }).join('');

    /* Secundarias: SV, CV, SPI, CPI, EAC, ETC, VAC, TCPI */
    var sec = [
      { k: 'SV', lab: 'SV — Variación plazo', v: evm.sv, tipo: 'var', sub: 'EV − PV' },
      { k: 'CV', lab: 'CV — Variación costo', v: evm.cv, tipo: 'var', sub: 'EV − AC' },
      { k: 'SPI', lab: 'SPI — Desempeño plazo', v: evm.spi, tipo: 'idx', sub: 'EV / PV', dec: 3 },
      { k: 'CPI', lab: 'CPI — Desempeño costo', v: evm.cpi, tipo: 'idx', sub: 'EV / AC', dec: 3 },
      { k: 'EAC', lab: 'EAC — Estimación al cierre', v: evm.eac, tipo: 'monto', sub: 'BAC / CPI', fmt: money },
      { k: 'ETC', lab: 'ETC — Falta por gastar', v: evm.etc, tipo: 'monto', sub: 'EAC − AC', fmt: money },
      { k: 'VAC', lab: 'VAC — Variación al cierre', v: evm.vac, tipo: 'var', sub: 'BAC − EAC', fmt: money },
      { k: 'TCPI', lab: 'TCPI — Eficiencia requerida', v: evm.tcpi, tipo: 'idx', sub: '(BAC−EV)/(BAC−AC)', dec: 3 }
    ];
    $('ct-kpi-sec').innerHTML = sec.map(function (x) {
      var c = (x.tipo === 'idx') ? claseIndice(x.v) : (x.tipo === 'var') ? claseVariacion(x.v) : 'neutro';
      var txt;
      if (x.tipo === 'idx') {
        txt = UX42.num(x.v).toFixed(x.dec || 2);
      } else if (x.tipo === 'var' || x.tipo === 'monto') {
        /* Variaciones y montos SIEMPRE en moneda (nunca el número crudo). */
        var n = UX42.num(x.v);
        txt = (x.tipo === 'var' && n < 0 ? '−' : '') + money(Math.abs(n));
      } else {
        txt = String(x.v);
      }
      return '<div class="ct-tarjeta ct-sec ' + c + '" data-k="' + x.k + '" data-val="' + UX42.num(x.v) + '" data-clase="' + c + '">'
        + '<div class="ct-lab">' + UX42.escape(x.lab) + '</div>'
        + '<div class="ct-val">' + UX42.escape(txt) + '</div>'
        + '<div class="ct-sub2">' + UX42.escape(x.sub) + '</div>'
        + '<span class="ct-semaforo ' + c + '">' + etiquetaClase(c) + '</span></div>';
    }).join('');
  }

  /* 2. Curva S: 3 series + marca del corte */
  function pintarCurvaS(d) {
    var cs = d.curva_s || {};
    var labels = cs.labels || (d.periodos || []).map(function (p) { return p.periodo; });
    var pv = cs.pv || (d.periodos || []).map(function (p) { return UX42.num(p.pv); });
    var ev = cs.ev || (d.periodos || []).map(function (p) { return UX42.num(p.ev); });
    var ac = cs.ac || (d.periodos || []).map(function (p) { return UX42.num(p.ac); });

    $('ct-info-curva').textContent = labels.length + ' periodos';
    if (C.charts.curva) C.charts.curva.destroy();

    if (typeof Chart === 'undefined') {
      $('ct-nota-curva').textContent = 'chart.umd.min.js no está disponible; la gráfica no se pudo dibujar. Los índices siguen visibles arriba.';
      return;
    }
    if (!labels.length) {
      $('ct-nota-curva').textContent = 'El servicio no devolvió la serie de curva S.';
      return;
    }

    /* Marca del corte: índice del último periodo con datos (o el del corte si encaja) */
    var corte = (d.evm && d.evm.corte) ? String(d.evm.corte).slice(0, 7) : '';
    var idxCorte = corte ? labels.indexOf(corte) : -1;
    if (idxCorte < 0) idxCorte = Math.max(0, labels.length - 1);

    C.charts.curva = new Chart($('ct-curva-s'), {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          { label: 'PV — Planificado', data: pv, borderColor: '#00529B', backgroundColor: 'rgba(0,82,155,.10)', borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true },
          { label: 'EV — Ganado', data: ev, borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,.10)', borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true },
          { label: 'AC — Costo real', data: ac, borderColor: '#E30613', backgroundColor: 'rgba(227,6,19,.10)', borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4, tension: 0.35, fill: true }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } },
          tooltip: {
            callbacks: {
              label: function (ctx) { return ctx.dataset.label + ': ' + money(ctx.parsed.y); }
            }
          },
          /* Marca vertical del corte de fecha */
          annotation: false
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: UX42.simboloMoneda() + ' acumulados', font: { size: 10 } },
            ticks: { font: { size: 10 }, callback: function (v) { return money(v); } }
          },
          x: { ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } }
        }
      },
      /* Plugin en línea: dibuja la línea vertical del corte sin depender de
         chartjs-plugin-annotation (no cargado en esta vista). */
      plugins: [{
        id: 'ctLineaCorte',
        afterDatasetsDraw: function (chart) {
          var x = chart.scales.x;
          var y = chart.scales.y;
          if (!x || !y) return;
          var px = x.getPixelForValue(idxCorte);
          if (px === undefined || isNaN(px)) return;
          var ctx2 = chart.ctx;
          ctx2.save();
          ctx2.beginPath();
          ctx2.setLineDash([5, 4]);
          ctx2.moveTo(px, y.top);
          ctx2.lineTo(px, y.bottom);
          ctx2.lineWidth = 1.5;
          ctx2.strokeStyle = '#0f172a';
          ctx2.stroke();
          ctx2.setLineDash([]);
          ctx2.fillStyle = '#0f172a';
          ctx2.font = '700 9px "Segoe UI",Arial,sans-serif';
          ctx2.textAlign = 'center';
          ctx2.fillText('Corte', px, y.top - 4);
          ctx2.restore();
        }
      }]
    });
    $('ct-nota-curva').textContent = 'Serie de ' + labels.length + ' periodos · la línea vertical punteada marca el corte de fecha ('
      + (corte || labels[idxCorte]) + ').';
  }

  /* 4. Curva de avance plan vs real */
  function pintarAvance(d) {
    var cs = d.curva_s || {};
    var labels = cs.labels || (d.periodos || []).map(function (p) { return p.periodo; });
    var plan = cs.avance_plan || [];
    var real = cs.avance_real || [];
    $('ct-info-avance').textContent = labels.length + ' periodos';
    if (C.charts.avance) C.charts.avance.destroy();
    if (typeof Chart === 'undefined' || !labels.length) {
      $('ct-nota-avance').textContent = 'Sin serie de avance disponible.';
      return;
    }
    C.charts.avance = new Chart($('ct-curva-avance'), {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          { label: 'Avance plan (%)', data: plan, borderColor: '#00529B', backgroundColor: 'rgba(0,82,155,.10)', borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4, tension: 0.35 },
          { label: 'Avance real (%)', data: real, borderColor: '#0A7ABF', backgroundColor: 'rgba(10,122,191,.10)', borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4, tension: 0.35 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } },
          tooltip: { callbacks: { label: function (ctx) { return ctx.dataset.label + ': ' + UX42.num(ctx.parsed.y).toFixed(1) + '%'; } } }
        },
        scales: {
          y: { beginAtZero: true, max: 100, title: { display: true, text: '% avance acumulado', font: { size: 10 } }, ticks: { font: { size: 10 }, callback: function (v) { return v + '%'; } } },
          x: { ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } }
        }
      }
    });
    var dif = (plan.length && real.length) ? (UX42.num(real[real.length - 1]) - UX42.num(plan[plan.length - 1])) : 0;
    $('ct-nota-avance').textContent = 'Desviación al corte: ' + (dif >= 0 ? '+' : '') + dif.toFixed(1) + ' puntos porcentuales frente al plan.';
  }

  /* 3. Barras por periodo */
  function pintarBarras(d) {
    var per = d.periodos || [];
    $('ct-info-periodos').textContent = per.length + ' grupos';
    if (C.charts.barras) C.charts.barras.destroy();
    if (typeof Chart === 'undefined') {
      $('ct-nota-periodos').textContent = 'chart.umd.min.js no está disponible; la gráfica no se pudo dibujar.';
      return;
    }
    if (!per.length) {
      $('ct-nota-periodos').textContent = 'El servicio no devolvió periodos.';
      return;
    }
    C.charts.barras = new Chart($('ct-barras-periodos'), {
      type: 'bar',
      data: {
        labels: per.map(function (p) { return p.periodo; }),
        datasets: [
          { label: 'PV — Planificado', data: per.map(function (p) { return UX42.num(p.pv); }), backgroundColor: '#00529B' },
          { label: 'EV — Ganado', data: per.map(function (p) { return UX42.num(p.ev); }), backgroundColor: '#22c55e' },
          { label: 'AC — Costo real', data: per.map(function (p) { return UX42.num(p.ac); }), backgroundColor: '#E30613' }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } },
          tooltip: { callbacks: { label: function (ctx) { return ctx.dataset.label + ': ' + money(ctx.parsed.y); } } }
        },
        scales: {
          y: { beginAtZero: true, title: { display: true, text: UX42.simboloMoneda(), font: { size: 10 } }, ticks: { font: { size: 10 }, callback: function (v) { return money(v); } } },
          x: { ticks: { font: { size: 10 }, maxRotation: 60 } }
        }
      }
    });
    $('ct-nota-periodos').textContent = per.length + ' grupos · PV, EV y AC por periodo.';
  }

  /* 5. Tabla de fases */
  function pintarFases(fases) {
    var tb = UX42.qs('#ct-tabla-fases tbody');
    $('ct-info-fases').textContent = fases.length + ' fases';
    if (!fases.length) {
      tb.innerHTML = '<tr><td colspan="5"><div class="ux-empty">El servicio no devolvió fases.</div></td></tr>';
      return;
    }
    tb.innerHTML = fases.map(function (f) {
      var av = UX42.num(f.avance);
      var cls = av >= 100 ? 'ok' : (av > 0 ? 'warn' : 'neutro');
      return '<tr>'
        + '<td data-label="Fase"><strong>' + UX42.escape(f.fase || '—') + '</strong></td>'
        + '<td data-label="Inicio">' + UX42.fmtFecha(f.inicio) + '</td>'
        + '<td data-label="Fin">' + UX42.fmtFecha(f.fin) + '</td>'
        + '<td data-label="Avance"><div class="ct-barra"><div class="pista"><i class="relleno ' + cls + '" style="width:' + Math.max(0, Math.min(100, av)) + '%"></i></div><span>' + av + '%</span></div></td>'
        + '<td data-label="Crítica">' + (f.critica ? '<span class="ct-crit" title="Ruta crítica">◆ Sí</span>' : '<span class="ux-muted">No</span>') + '</td>'
        + '</tr>';
    }).join('');
  }

  /* ------------------------------------------------------------------ */
  $('ct-b-recargar').addEventListener('click', function () { cargar(); });
  $('ct-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('costos_evm_fases', '#ct-tabla-fases'); });

  function iniciar() {
    UX42.inyectarToggleTema();
    cargar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
