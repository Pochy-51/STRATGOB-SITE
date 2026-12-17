/* V6.1 · ARQ-07: extraído de gestion_recursos (bloque inline) */

(function () {
  'use strict';
  /* =========================================================================
     RECURSOS Y CARGA — v6.0
     Fuente: GET /api/cronograma (claves recursos, histograma, proyecto).
     Si el endpoint no responde, se usan datos de ejemplo con el mismo esquema.
     ========================================================================= */

  var state = {
    datos: null,
    recursos: [],
    histograma: {labels: [], series: []},
    esEjemplo: false,
    serieFiltrada: '',
    recursoSel: null,
    soloSobre: false,
    filtroTexto: ''
  };
  var charts = {hist: null, dona: null, top: null};

  function esc(s) { return window.esc(s); }
  function $(s) { return document.querySelector(s); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }

  /* Colores de la paleta institucional para las series */
  var PALETA = ['#00529B', '#0A7ABF', '#E30613', '#8B5CF6', '#F59E0B', '#10B981', '#0077C0', '#0099E5', '#64748B', '#DC2626'];
  var COLOR_EXCESO = '#E30613';

  function colorSerie(i) { return PALETA[i % PALETA.length]; }

  /* Chart.js pinta en canvas y no hereda la hoja de estilos: los ejes, la
     rejilla y la leyenda se recolorean según el tema activo (body.dark). */
  function esOscuro() { return document.body.classList.contains('dark'); }
  function temaChart() {
    var d = esOscuro();
    return {
      texto: d ? '#cbd5e1' : '#475569',
      muted: d ? '#94a3b8' : '#64748b',
      rejilla: d ? 'rgba(148,163,184,.16)' : 'rgba(100,116,139,.12)',
      borde: d ? '#1f2b3d' : '#e2e8f0'
    };
  }
  function configBase() {
    var t = temaChart();
    return {
      color: t.texto,
      scales: {
        x: {ticks: {color: t.muted, font: {size: 10}}, grid: {color: t.rejilla}},
        y: {ticks: {color: t.muted, font: {size: 10}}, grid: {color: t.rejilla}}
      },
      plugins: {legend: {labels: {color: t.texto, font: {size: 10}, boxWidth: 12, boxHeight: 12, usePointStyle: true}}}
    };
  }
  /* Rehace los tres gráficos al cambiar de tema (y al arrancar) */
  function repintarTema() {
    pintarHistograma();
    pintarDona();
    pintarTop();
  }

  /* ---------- Datos de ejemplo (mismo esquema) ---------- */
  function datosEjemplo() {
    var recursos = [
      {id:'R01',nombre:'Cuadrilla civil (8 personas)',tipo:'Trabajo',capacidad:4,tarifa:48000,asignado:13,pct_uso:115.9,sobreasignado:true},
      {id:'R02',nombre:'Cuadrilla de estructura (10 personas)',tipo:'Trabajo',capacidad:4,tarifa:52000,asignado:4,pct_uso:81.8,sobreasignado:false},
      {id:'R03',nombre:'Topógrafos',tipo:'Trabajo',capacidad:2,tarifa:28000,asignado:3,pct_uso:50.0,sobreasignado:false},
      {id:'R04',nombre:'Ingeniero residente',tipo:'Trabajo',capacidad:1,tarifa:38000,asignado:7,pct_uso:254.5,sobreasignado:true},
      {id:'R05',nombre:'Ingeniero MEP',tipo:'Trabajo',capacidad:2,tarifa:36000,asignado:10,pct_uso:290.9,sobreasignado:true},
      {id:'R06',nombre:'Arquitecto supervisor',tipo:'Trabajo',capacidad:1,tarifa:32000,asignado:3,pct_uso:54.5,sobreasignado:false},
      {id:'R07',nombre:'Hormigón premezclado (m³)',tipo:'Material',capacidad:900,tarifa:1850000,asignado:4,pct_uso:0.3,sobreasignado:false},
      {id:'R08',nombre:'Acero de refuerzo (ton)',tipo:'Material',capacidad:60,tarifa:1250000,asignado:3,pct_uso:2.7,sobreasignado:false},
      {id:'R09',nombre:'Bloque, cerámica y acabados',tipo:'Material',capacidad:40,tarifa:620000,asignado:5,pct_uso:8.2,sobreasignado:false},
      {id:'R10',nombre:'Grúa torre (alquiler)',tipo:'Costo',capacidad:2,tarifa:145000,asignado:2,pct_uso:54.5,sobreasignado:false},
      {id:'R11',nombre:'Equipo de excavación',tipo:'Costo',capacidad:3,tarifa:95000,asignado:4,pct_uso:68.2,sobreasignado:false},
      {id:'R12',nombre:'Cuadrilla de acabados (6 personas)',tipo:'Trabajo',capacidad:3,tarifa:42000,asignado:6,pct_uso:71.2,sobreasignado:false}
    ];
    var labels = []; for (var i = 1; i <= 12; i++) labels.push('S' + i);
    return {
      proyecto: {nombre: 'Torre Corporativa Ágora — Fase 1', codigo: 'CRO-2026-001', moneda: 'DOP'},
      recursos: recursos,
      histograma: {
        labels: labels,
        series: [
          {nombre: 'Trabajo', valores: [4,3,6,1,2,2,4,5,7,4,4,10]},
          {nombre: 'Material', valores: [0,0,0,1,6,3,2,1,0,4,4,0]},
          {nombre: 'Costo', valores: [1,1,2,3,0,1,1,0,0,0,0,0]}
        ]
      }
    };
  }

  /* ---------- Normalización ---------- */
  function normalizar(d) {
    var rec = (d.recursos || []).map(function (r) {
      var cap = num(r.capacidad, 0);
      var asig = num(r.asignado, 0);
      var pct = num(r.pct_uso, cap > 0 ? (asig / cap) * 100 : 0);
      var sobre = r.sobreasignado === true || r.sobreasignado === 1 ||
                  String(r.sobreasignado).toLowerCase() === 'true' ||
                  (cap > 0 && pct > 100);
      return {
        id: r.id, nombre: r.nombre || r.id,
        tipo: String(r.tipo || 'Trabajo'),
        capacidad: cap, tarifa: num(r.tarifa, 0),
        asignado: asig, pct_uso: Math.round(pct * 10) / 10,
        sobreasignado: sobre,
        exceso: Math.max(0, Math.round((pct - 100) * 10) / 10)
      };
    });
    var hist = d.histograma || {labels: [], series: []};
    return {
      proyecto: d.proyecto || {},
      recursos: rec,
      /* Se conservan para la capa B4 (asignaciones, carga y nivelación). */
      tareas: d.tareas || [],
      calendario: d.calendario || null,
      histograma: {
        labels: hist.labels || [],
        series: (hist.series || []).map(function (s, i) {
          return {
            nombre: s.nombre || ('Serie ' + (i + 1)),
            recurso: s.recurso || '',
            valores: (s.valores || []).map(function (v) { return num(v, 0); })
          };
        })
      }
    };
  }

  function cargar() {
    return UX42.fetchJSON('/api/cronograma').then(function (d) {
      if (!d || !d.recursos || !d.recursos.length) throw new Error('Sin recursos');
      state.esEjemplo = false;
      return normalizar(d);
    }).catch(function (e) {
      state.esEjemplo = true;
      if (window.console && console.warn) console.warn('[PLATAFORMA recursos] /api/cronograma no disponible:', e && e.message);
      return normalizar(datosEjemplo());
    });
  }

  /* ---------- Utilidades de formato ---------- */
  function fmtNum(v) { return UX42.fmtNum(v); }
  function fmtMoneda(v) {
    try { return UX42.fmtRD ? UX42.fmtRD(v) : (UX42.prefijoMoneda() + UX42.fmtNum(v)); }
    catch (e) { return String(v); }
  }
  function tipoClase(t) {
    var s = String(t).toLowerCase();
    if (s === 'material') return 'b-mat';
    if (s === 'costo') return 'b-cos';
    return 'b-trab';
  }

  /* ---------- KPIs ---------- */
  function pintarKpis() {
    var r = state.recursos;
    var sobre = r.filter(function (x) { return x.sobreasignado; });
    var trabajo = r.filter(function (x) { return String(x.tipo).toLowerCase() === 'trabajo'; });
    var pctMedio = trabajo.length
      ? Math.round(trabajo.reduce(function (a, x) { return a + x.pct_uso; }, 0) / trabajo.length) : 0;
    var capTotal = trabajo.reduce(function (a, x) { return a + x.capacidad; }, 0);
    var asigTotal = trabajo.reduce(function (a, x) { return a + x.asignado; }, 0);
    var html = ''
      + '<div class="rc-kpi"><div class="v">' + r.length + '</div><div class="l">Recursos</div></div>'
      + '<div class="rc-kpi"><div class="v">' + trabajo.length + '</div><div class="l">De trabajo</div></div>'
      + '<div class="rc-kpi k-bad"><div class="v">' + sobre.length + '</div><div class="l">Sobreasignados</div></div>'
      + '<div class="rc-kpi"><div class="v">' + pctMedio + '%</div><div class="l">Uso medio (trabajo)</div></div>'
      + '<div class="rc-kpi"><div class="v">' + fmtNum(capTotal) + '</div><div class="l">Capacidad total</div></div>'
      + '<div class="rc-kpi"><div class="v">' + fmtNum(asigTotal) + '</div><div class="l">Asignado total</div></div>';
    $('#rc-kpis').innerHTML = html;

    var p = state.datos.proyecto || {};
    $('#rc-titulo').textContent = 'Recursos y carga de trabajo' + (p.nombre ? ' — ' + p.nombre : '');
    $('#rc-sub').textContent = [
      p.codigo ? 'Proyecto ' + p.codigo : '',
      state.esEjemplo ? '⚠ Datos de ejemplo embebidos (el endpoint /api/cronograma aún no responde)' : 'Fuente: GET /api/cronograma',
      r.length + ' recursos · ' + sobre.length + ' sobreasignados'
    ].filter(Boolean).join(' · ');
  }

  /* ---------- Tabla ---------- */
  function pintarTabla() {
    var filas = state.recursos.filter(function (x) {
      if (state.soloSobre && !x.sobreasignado) return false;
      if (state.filtroTexto) {
        var t = state.filtroTexto.toLowerCase();
        if ((x.nombre + ' ' + x.id + ' ' + x.tipo).toLowerCase().indexOf(t) === -1) return false;
      }
      return true;
    });
    var maxUso = Math.max(120, Math.max.apply(null, filas.map(function (x) { return x.pct_uso; }).concat([100])));
    var html = filas.map(function (x) {
      var ancho = Math.min(100, (x.pct_uso / maxUso) * 100);
      var sel = state.recursoSel === x.id;
      return '<tr class="' + (x.sobreasignado ? 'sobre' : '') + (sel ? ' sel' : '') + '" data-id="' + esc(x.id) + '">'
        + '<td><strong>' + esc(x.nombre) + '</strong><div class="rc-sub" style="font-size:10px">' + esc(x.id) + '</div></td>'
        + '<td><span class="badge ' + tipoClase(x.tipo) + '">' + esc(x.tipo) + '</span></td>'
        + '<td class="num">' + fmtNum(x.capacidad) + '</td>'
        + '<td class="num">' + fmtMoneda(x.tarifa) + '</td>'
        + '<td class="num">' + fmtNum(x.asignado) + '</td>'
        + '<td><div class="uso-celda"><span class="uso"><i class="' + (x.sobreasignado ? 'exc' : '') + '" style="width:' + ancho.toFixed(1) + '%"></i></span>'
        + '<span class="p' + (x.sobreasignado ? ' exc' : '') + '">' + x.pct_uso.toFixed(1) + '%</span></div></td>'
        + '<td><span class="badge ' + (x.sobreasignado ? 'b-bad' : 'b-ok') + '">' + (x.sobreasignado ? 'Sobreasignado' : 'En rango') + '</span></td>'
        + '<td><button type="button" class="rc-btn rc-cal" data-recurso="' + esc(x.id) + '">Calendario</button></td>'
        + '</tr>';
    }).join('');
    if (!filas.length) {
      html = '<tr><td colspan="8"><div class="rc-vacio">No hay recursos con esos filtros.</div></td></tr>';
    }
    $('#rc-tabla').querySelector('tbody').innerHTML = html;
    Array.prototype.forEach.call($('#rc-tabla').querySelectorAll('tbody tr[data-id]'), function (tr) {
      tr.addEventListener('click', function () {
        var id = tr.getAttribute('data-id');
        state.recursoSel = (state.recursoSel === id) ? null : id;
        pintarTabla();
        pintarHistograma();
      });
    });
    window.APP_RECURSOS = window.APP_RECURSOS || {};
    window.APP_RECURSOS.filasTabla = filas.length;
    window.APP_RECURSOS.sobreasignadosEnTabla = filas.filter(function (x) { return x.sobreasignado; }).length;
  }

  /* ---------- Histograma (barras apiladas + línea de capacidad) ---------- */
  function pintarHistograma() {
    var h = state.histograma;
    var ctx = $('#rc-hist');
    var labels = h.labels || [];
    var series = h.series || [];

    var seriesVis = series.filter(function (s) {
      return !state.serieFiltrada || s.nombre === state.serieFiltrada || s.recurso === state.serieFiltrada;
    });

    /* La capacidad se toma de los recursos de trabajo: es la que se controla. */
    var capacidad = capacidadDeSeries(seriesVis);
    var capSemanas = semanalTrabajo(seriesVis);

    /* Cada valor se expresa en % de la capacidad: así la línea del 100 % es
       el límite real y se pueden apilar tipos con escalas distintas
       (personas vs. m³ vs. alquileres) sin que una serie aplaste a las demás. */
    var datasets = seriesVis.map(function (s, i) {
      var idxReal = series.indexOf(s);
      var color = colorSerie(idxReal < 0 ? i : idxReal);
      var base = capacidadDeTipo(s.nombre);
      var valores = s.valores.slice(0, labels.length).map(function (v) {
        return base > 0 ? Math.round((v / base) * 1000) / 10 : 0;
      });
      return {
        label: s.nombre + (base ? ' (' + base + ' cap.)' : ''),
        data: valores,
        backgroundColor: color,
        borderColor: color,
        borderWidth: 0,
        stack: 'carga',
        borderSkipped: false
      };
    });

    datasets.push({
      label: 'Capacidad (100 %)',
      type: 'line',
      data: labels.map(function () { return 100; }),
      borderColor: '#E30613',
      borderWidth: 1.5,
      borderDash: [6, 4],
      pointRadius: 0,
      pointHoverRadius: 4,
      fill: false,
      stack: 'cap',
      order: 0
    });

    var tema = temaChart();
    var opts = {
      responsive: true,
      maintainAspectRatio: false,
      color: tema.texto,
      interaction: {mode: 'index', intersect: false},
      plugins: {
        legend: {position: 'bottom', labels: {color: tema.texto, boxWidth: 12, boxHeight: 12, font: {size: 10}, usePointStyle: true}},
        tooltip: {
          callbacks: {
            label: function (c) {
              return c.dataset.label + ': ' + c.parsed.y + ' %';
            }
          }
        }
      },
      scales: {
        x: {stacked: true, grid: {display: false}, ticks: {color: tema.muted, font: {size: 10}}},
        y: {
          stacked: true, beginAtZero: true,
          title: {display: true, text: '% de la capacidad del recurso', color: tema.muted, font: {size: 10}},
          ticks: {color: tema.muted, font: {size: 10}, callback: function (v) { return v + '%'; }},
          grid: {color: tema.rejilla}
        }
      }
    };

    if (charts.hist) { charts.hist.destroy(); charts.hist = null; }
    if (typeof Chart === 'undefined') {
      $('#rc-hist-lienzo').innerHTML = '<div class="rc-vacio">Chart.js no está disponible.</div>';
      return;
    }
    charts.hist = new Chart(ctx.getContext('2d'), {
      type: 'bar',
      data: {labels: labels, datasets: datasets},
      options: opts
    });

    window.APP_RECURSOS.histSeries = seriesVis.length;
    window.APP_RECURSOS.histCapacidad = capacidad;
    window.APP_RECURSOS.histLineaCapacidad = true;
    window.APP_RECURSOS.histDatasets = datasets.length;

    var nota = 'Series: ' + seriesVis.length + ' · Semanas: ' + labels.length
      + ' · Cada barra se expresa en % de la capacidad de su tipo de recurso'
      + (capacidad ? ' (capacidad de trabajo: ' + capacidad + ' unidades)' : '')
      + ' · La línea roja discontinua marca el 100 %.';
    if (state.serieFiltrada) nota += ' Filtrado a «' + state.serieFiltrada + '».';
    if (state.recursoSel) {
      var r = state.recursos.filter(function (x) { return x.id === state.recursoSel; })[0];
      if (r) nota += ' Recurso seleccionado: ' + r.nombre + ' (uso ' + r.pct_uso.toFixed(1) + ' %).';
    }
    $('#rc-hist-nota').textContent = nota;
  }

  /* Capacidad total de los recursos de un tipo (Trabajo, Material, Costo) */
  function capacidadDeTipo(tipo) {
    var t = String(tipo).toLowerCase();
    var suma = 0;
    state.recursos.forEach(function (r) {
      if (String(r.tipo).toLowerCase() === t) suma += r.capacidad;
    });
    return suma;
  }

  function semanalTrabajo(seriesVis) {
    var s = seriesVis.filter(function (x) { return String(x.nombre).toLowerCase() === 'trabajo'; })[0];
    return s ? s.valores : [];
  }

  function capacidadDeSeries(seriesVis) {
    /* Las series del histograma están agregadas por tipo de recurso y sus
       escalas no son comparables (una cuadrilla se mide en personas y el
       hormigón en m³). La línea de capacidad se calcula SOLO con los recursos
       de trabajo, que es la capacidad de entrega que de verdad se controla,
       y la serie de capacidad se dibuja sobre su propio eje. */
    var suma = 0;
    state.recursos.forEach(function (r) {
      if (String(r.tipo).toLowerCase() === 'trabajo') suma += r.capacidad;
    });
    return suma;
  }

  function seriesTrabajo(seriesVis) {
    return seriesVis.filter(function (s) {
      var n = String(s.nombre).toLowerCase();
      return n === 'trabajo' || n.indexOf('trabajo') === 0 || n === 'personal';
    }).map(function (s) { return s; });
  }

  /* ---------- Dona: costo por tipo de recurso ---------- */
  function costoDe(r) {
    /* Costo por recurso: tarifa × unidades asignadas. En los recursos de
       costo el backend ya trae la tarifa como costo total del recurso. */
    var t = String(r.tipo).toLowerCase();
    if (t === 'costo') return r.tarifa;
    return r.tarifa * Math.max(1, r.asignado);
  }

  function pintarDona() {
    var porTipo = {};
    state.recursos.forEach(function (r) {
      var t = r.tipo.charAt(0).toUpperCase() + r.tipo.slice(1).toLowerCase();
      if (!porTipo[t]) porTipo[t] = {costo: 0, recursos: 0};
      porTipo[t].costo += costoDe(r);
      porTipo[t].recursos += 1;
    });
    var etiquetas = Object.keys(porTipo);
    var datos = etiquetas.map(function (k) { return porTipo[k].costo; });
    var total = datos.reduce(function (a, b) { return a + b; }, 0);
    var colores = etiquetas.map(function (_, i) { return ['#0A7ABF', '#8B5CF6', '#F59E0B', '#10B981'][i % 4]; });

    if (charts.dona) { charts.dona.destroy(); charts.dona = null; }
    if (typeof Chart === 'undefined') {
      $('#rc-dona-lienzo').innerHTML = '<div class="rc-vacio">Chart.js no está disponible.</div>';
      return;
    }
    charts.dona = new Chart($('#rc-dona').getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: etiquetas,
        datasets: [{
          data: datos,
          backgroundColor: colores,
          borderColor: '#fff',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '58%',
        color: temaChart().texto,
        plugins: {
          legend: {position: 'bottom', labels: {color: temaChart().texto, boxWidth: 12, boxHeight: 12, font: {size: 11}, usePointStyle: true}},
          tooltip: {
            callbacks: {
              label: function (c) {
                var pct = total ? Math.round(c.parsed / total * 1000) / 10 : 0;
                return c.label + ': ' + fmtMoneda(c.parsed) + ' (' + pct + ' %)';
              }
            }
          }
        }
      }
    });
    window.APP_RECURSOS.donaSeries = etiquetas.length;
    window.APP_RECURSOS.donaTotal = total;
    $('#rc-dona-nota').textContent = etiquetas.length + ' tipos de recurso · costo total estimado '
      + fmtMoneda(total) + '.';
  }

  /* ---------- Top 10 sobreasignados (barras horizontales) ---------- */
  function pintarTop() {
    var sobre = state.recursos.filter(function (r) { return r.sobreasignado; })
      .sort(function (a, b) { return b.pct_uso - a.pct_uso; })
      .slice(0, 10);

    if (charts.top) { charts.top.destroy(); charts.top = null; }

    if (!sobre.length) {
      $('#rc-top-lienzo').innerHTML = '<div class="rc-vacio">Ningún recurso supera su capacidad.</div>';
      $('#rc-top-nota').textContent = 'No hay recursos sobreasignados en el cronograma.';
      window.APP_RECURSOS.topSobreasignados = 0;
      return;
    }
    $('#rc-top-lienzo').innerHTML = '<canvas id="rc-top"></canvas>';
    if (typeof Chart === 'undefined') {
      $('#rc-top-lienzo').innerHTML = '<div class="rc-vacio">Chart.js no está disponible.</div>';
      return;
    }
    var etiquetas = sobre.map(function (r) { return r.nombre; });
    var valores = sobre.map(function (r) { return r.pct_uso; });
    charts.top = new Chart($('#rc-top').getContext('2d'), {
      type: 'bar',
      data: {
        labels: etiquetas,
        datasets: [{
          label: '% de uso',
          data: valores,
          backgroundColor: COLOR_EXCESO,
          borderWidth: 0,
          barThickness: 14
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        color: temaChart().texto,
        plugins: {
          legend: {display: false},
          tooltip: {
            callbacks: {
              label: function (c) {
                var r = sobre[c.dataIndex];
                return 'Uso ' + r.pct_uso.toFixed(1) + ' % · exceso ' + r.exceso.toFixed(1) + ' pts';
              }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            suggestedMax: Math.max(300, Math.max.apply(null, valores) * 1.12),
            title: {display: true, text: '% de uso sobre la capacidad', color: temaChart().muted, font: {size: 10}},
            ticks: {color: temaChart().muted, font: {size: 10}},
            grid: {color: temaChart().rejilla}
          },
          y: {ticks: {color: temaChart().muted, font: {size: 10}}, grid: {color: temaChart().rejilla}}
        }
      }
    });
    window.APP_RECURSOS.topSobreasignados = sobre.length;
    $('#rc-top-nota').textContent = sobre.length + ' recurso(s) por encima de su capacidad; '
      + 'el mayor exceso es de ' + sobre[0].pct_uso.toFixed(1) + ' %.';
  }

  function pintarSelector() {
    var sel = $('#rc-sel-serie');
    var opciones = '<option value="">Todas las series</option>';
    (state.histograma.series || []).forEach(function (s) {
      opciones += '<option value="' + esc(s.nombre) + '">' + esc(s.nombre) + '</option>';
    });
    sel.innerHTML = opciones;
  }

  /* ---------- Arranque ---------- */
  function iniciar() {
    cargar().then(function (d) {
      state.datos = d;
      state.recursos = d.recursos;
      state.histograma = d.histograma;

      pintarKpis();
      pintarSelector();
      pintarTabla();
      pintarHistograma();
      pintarDona();
      pintarTop();

      window.APP_RECURSOS = window.APP_RECURSOS || {};
      window.APP_RECURSOS.recursos = state.recursos.length;
      window.APP_RECURSOS.sobreasignados = state.recursos.filter(function (r) { return r.sobreasignado; }).length;
      window.APP_RECURSOS.esEjemplo = state.esEjemplo;

      /* Capa B4: asignaciones múltiples, carga, nivelación y tarifas. */
      if (window.RecursosB4 && window.RecursosB4.iniciar) {
        try {
          var proy = d.proyecto || {};
          window.RecursosB4.iniciar({
            proyecto: proy.proyecto_id || proy.id || proy.codigo || '',
            tareas: d.tareas || [],
            calendario: d.calendario || null,
            esEjemplo: state.esEjemplo
          });
        } catch (eB4) {
          if (window.console && console.warn) console.warn('[PLATAFORMA recursos B4]', eB4);
        }
      }

      $('#rc-sel-serie').addEventListener('change', function () {
        state.serieFiltrada = this.value;
        pintarHistograma();
      });
      $('#rc-filtro').addEventListener('input', function () {
        state.filtroTexto = this.value;
        pintarTabla();
      });
      $('#rc-btn-sobre').addEventListener('click', function () {
        state.soloSobre = !state.soloSobre;
        this.setAttribute('aria-pressed', state.soloSobre ? 'true' : 'false');
        this.textContent = state.soloSobre ? '✕ Quitar filtro' : '⚠ Solo sobreasignados';
        pintarTabla();
      });

      /* El tema del shell se aplica con body.dark; al cambiar, los gráficos
         se repintan con los colores del tema activo. */
      if (window.MutationObserver) {
        var ultimoTema = esOscuro();
        var obs = new MutationObserver(function () {
          var ahora = esOscuro();
          if (ahora !== ultimoTema) { ultimoTema = ahora; repintarTema(); }
        });
        obs.observe(document.body, {attributes: true, attributeFilter: ['class']});
      }
    }).catch(function (e) {
      UX42.error($('main'), 'No se pudieron cargar los recursos',
        'Revise la consola del navegador. ' + (e && e.message ? e.message : ''));
      if (window.console && console.error) console.error('[PLATAFORMA recursos]', e);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
