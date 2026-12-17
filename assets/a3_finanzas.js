/* Ola 2 · A3 (V6.1) — TCO/CAPEX-OPEX, tarifas por rol y conciliación ERP.
 *
 * Consume las APIs EXISTENTES, sin rutas nuevas:
 *   GET /api/rentabilidad          → resumen (TCO, tarifas, conciliación) + proyectos
 *   GET /api/rentabilidad/<id>     → detalle (tco, capex_opex, conciliación, tarifas)
 *   GET /api/integraciones/estado  → modo del ERP (simulado si no hay URL)
 *
 * Se inyecta en /gestion/costos y no rompe nada si el endpoint falla: muestra
 * un aviso y deja el resto de la página intacto.
 */
(function () {
  'use strict';

  var A3 = {
    resumen: {},
    proyectos: [],
    detalle: null,
    sel: null,
    charts: {},
    integraciones: null
  };

  function $(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }
  function mm(v) {
    if (window.UX42 && UX42.fmtMM) { return UX42.fmtMM(num(v)); }
    return 'RD$ ' + (num(v) / 1000000).toFixed(2) + ' MM';
  }
  function n2(v) {
    if (window.UX42 && UX42.fmtNum) { return UX42.fmtNum(num(v), 2); }
    return num(v).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function n0(v) {
    if (window.UX42 && UX42.fmtNum) { return UX42.fmtNum(num(v), 0); }
    return num(v).toLocaleString('es-DO');
  }
  function pct(v) { return num(v).toFixed(1) + ' %'; }
  function fecha(v) {
    /* Fechas ISO del API en dd/mm/aaaa sin pasar por Date: evita el corrimiento
       de un día por zona horaria (America/Santo_Domingo). */
    if (!v) { return '—'; }
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
    return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(v).slice(0, 10);
  }
  function simbolo(moneda) {
    return { DOP: 'RD$', USD: 'US$', EUR: '€' }[moneda] || moneda || 'RD$';
  }

  var CLASES = { 'Conciliado': 'ok', 'Revisar': 'warn', 'Critico': 'bad',
                 'Sin movimiento': 'neutro', 'Vigente': 'ok',
                 'Programada': 'warn', 'Vencida': 'bad' };
  function badge(texto) {
    var clase = CLASES[texto] || 'neutro';
    return '<span class="badge b-' + clase + '">' + esc(texto) + '</span>';
  }
  function tarjeta(etiqueta, valor, sub, clase) {
    return '<div class="ct-tarjeta ct-sec ' + (clase || 'neutro') + '">'
      + '<div class="ct-lab">' + esc(etiqueta) + '</div>'
      + '<div class="ct-val">' + esc(valor) + '</div>'
      + (sub ? '<div class="ct-sub2">' + esc(sub) + '</div>' : '')
      + '</div>';
  }
  function aviso(texto, error) {
    var caja = $('a3-aviso');
    if (!caja) { return; }
    caja.textContent = texto || '';
    caja.className = 'a3-aviso' + (error ? ' a3-error' : '');
    caja.style.display = texto ? 'block' : 'none';
  }
  function empty(tbody, columnas, texto) {
    if (!tbody) { return; }
    tbody.innerHTML = '<tr><td colspan="' + columnas + '"><div class="ux-empty">'
      + esc(texto || 'Sin datos para mostrar.') + '</div></td></tr>';
  }

  function fetchJSON(url) {
    return fetch(url, {
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    }).then(function (r) {
      if (r.status === 401) {
        window.location.href = '/login.html?next=gestion/costos';
        throw new Error('sesión expirada');
      }
      if (!r.ok) { throw new Error('HTTP ' + r.status + ' · ' + url); }
      return r.json();
    });
  }

  /* ------------------------------------------------------------------
     Carga general del portafolio
     ------------------------------------------------------------------ */
  function cargar() {
    if (!$('a3-tco-kpis')) { return; }
    aviso('Cargando información financiera A3…', false);
    Promise.all([
      fetchJSON('/api/rentabilidad'),
      fetchJSON('/api/integraciones/estado').catch(function () { return null; })
    ]).then(function (respuestas) {
      var d = respuestas[0] || {};
      A3.resumen = d.resumen || {};
      A3.proyectos = d.proyectos || [];
      A3.integraciones = respuestas[1];
      poblarSelector();
      pintarTarifas();
      pintarErpPortafolio();
      var pid = A3.sel;
      if (!pid || !A3.proyectos.some(function (p) { return p.id === pid; })) {
        pid = A3.proyectos.some(function (p) { return p.id === 'PRY-003'; })
          ? 'PRY-003' : (A3.proyectos[0] || {}).id;
      }
      if (pid) { cargarProyecto(pid); }
      aviso('', false);
    }).catch(function (e) {
      aviso('No se pudo cargar la información financiera A3 (' + e.message + '). '
        + 'El resto de la página sigue disponible.', true);
    });
  }

  function poblarSelector() {
    var sel = $('a3-sel-proyecto');
    if (!sel) { return; }
    var actual = sel.value || A3.sel;
    sel.innerHTML = '';
    A3.proyectos.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.id;
      o.textContent = p.id + ' · ' + (p.nombre || '');
      sel.appendChild(o);
    });
    if (actual) { sel.value = actual; }
  }

  function cargarProyecto(pid) {
    A3.sel = pid;
    aviso('Cargando detalle del proyecto…', false);
    fetchJSON('/api/rentabilidad/' + encodeURIComponent(pid)).then(function (d) {
      A3.detalle = d.proyecto || null;
      pintarTco();
      pintarDetalleConciliacion();
      aviso('', false);
    }).catch(function (e) {
      aviso('No se pudo cargar el detalle de ' + pid + ': ' + e.message, true);
    });
  }

  /* ------------------------------------------------------------------
     Sección 1 · TCO y CAPEX/OPEX plurianual
     ------------------------------------------------------------------ */
  function pintarTco() {
    var d = A3.detalle || {};
    var tco = d.tco || {};
    var co = d.capex_opex || {};
    var kpis = $('a3-tco-kpis');
    if (!kpis) { return; }
    if (!tco || !co.anios || !co.anios.length) {
      kpis.innerHTML = '<div class="ux-empty" style="grid-column:1/-1">'
        + 'El proyecto no tiene datos financieros plurianuales.</div>';
      return;
    }
    var anios = num(tco.horizonte_anios);
    kpis.innerHTML = ''
      + tarjeta('TCO nominal · ' + anios + ' años', mm(tco.tco_nominal),
                'CAPEX + OPEX del horizonte', 'neutro')
      + tarjeta('CAPEX', mm(tco.capex_total),
                pct(tco.tco_nominal ? (100 * num(tco.capex_total) / num(tco.tco_nominal)) : 0)
                + ' del TCO', 'neutro')
      + tarjeta('OPEX · ' + anios + ' años', mm(tco.opex_total),
                'Ejecución ' + mm(tco.opex_ejecucion) + ' + operación '
                + mm(tco.opex_operacion), 'neutro')
      + tarjeta('TCO descontado', mm(tco.tco_descontado),
                'Tasa ' + pct(100 * num(tco.tasa_descuento)), 'ok');

    var info = $('a3-tco-info');
    if (info) {
      info.textContent = (d.id || '') + ' · ' + (d.nombre || '') + ' · '
        + anios + ' años · tasa ' + pct(100 * num(tco.tasa_descuento));
    }

    var labels = co.anios.map(function (x) { return String(x.anio); });
    var capex = co.anios.map(function (x) { return num(x.capex); });
    var opex = co.anios.map(function (x) { return num(x.opex); });
    if (window.Chart) {
      if (A3.charts.tco) { A3.charts.tco.destroy(); }
      A3.charts.tco = new Chart($('a3-chart-tco'), {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [
            { label: 'CAPEX', data: capex, backgroundColor: '#00529B', stack: 'tco' },
            { label: 'OPEX', data: opex, backgroundColor: '#f59e0b', stack: 'tco' }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } },
            tooltip: { callbacks: { label: function (ctx) {
              return ctx.dataset.label + ': ' + mm(ctx.parsed.y);
            } } }
          },
          scales: {
            x: { stacked: true, ticks: { font: { size: 10 } } },
            y: { stacked: true, beginAtZero: true,
                 ticks: { font: { size: 10 }, callback: function (v) { return mm(v); } } }
          }
        }
      });
    }

    var tbody = $('a3-tabla-tco');
    if (tbody) {
      tbody.innerHTML = co.anios.map(function (x) {
        var total = num(x.total);
        var desc = num(x.total_descontado);
        return '<tr><td>' + esc(x.anio) + '</td>'
          + '<td><span class="ux-small ux-muted">' + esc(x.fase || '—') + '</span></td>'
          + '<td class="num">' + esc(mm(x.capex)) + '</td>'
          + '<td class="num">' + esc(mm(x.opex)) + '</td>'
          + '<td class="num"><strong>' + esc(mm(total)) + '</strong></td>'
          + '<td class="num' + (desc < total ? '' : '') + '">' + esc(mm(desc)) + '</td></tr>';
      }).join('') + '<tr style="background:#f0f4f8"><td colspan="2"><strong>Total</strong></td>'
        + '<td class="num"><strong>' + esc(mm(co.totales.capex)) + '</strong></td>'
        + '<td class="num"><strong>' + esc(mm(co.totales.opex)) + '</strong></td>'
        + '<td class="num"><strong>' + esc(mm(co.totales.total)) + '</strong></td>'
        + '<td class="num"><strong>' + esc(mm(co.totales.total_descontado)) + '</strong></td></tr>';
    }

    var nota = $('a3-tco-nota');
    if (nota) {
      nota.textContent = (co.supuestos || []).join(' ');
    }
  }

  /* ------------------------------------------------------------------
     Sección 2 · Tarifas por rol con vigencia y moneda
     ------------------------------------------------------------------ */
  function tarifaFiltrada(t) {
    var moneda = ($('a3-filtro-moneda') || {}).value || '';
    var estado = ($('a3-filtro-estado') || {}).value || '';
    var texto = (($('a3-filtro-tarifa') || {}).value || '').toLowerCase().trim();
    if (moneda && t.moneda !== moneda) { return false; }
    if (estado && t.estado_vigencia !== estado) { return false; }
    if (texto && String(t.rol || '').toLowerCase().indexOf(texto) < 0) { return false; }
    return true;
  }

  function pintarTarifas() {
    var resumen = A3.resumen.tarifas_rol || {};
    var kpis = $('a3-tarifas-kpis');
    if (kpis) {
      var porEstado = resumen.por_estado || {};
      kpis.innerHTML = ''
        + tarjeta('Tarifas registradas', String(resumen.total || 0),
                  (resumen.roles || 0) + ' roles', 'neutro')
        + tarjeta('Vigentes', String(porEstado.Vigente || 0),
                  'Aplicables hoy', 'ok')
        + tarjeta('Programadas', String(porEstado.Programada || 0),
                  'Entran en vigencia después', 'warn')
        + tarjeta('Vencidas', String(porEstado.Vencida || 0),
                  'Fuera de vigencia', 'bad');
    }
    var lista = (A3.resumen.tarifas_rol_lista || []).filter(tarifaFiltrada);
    var tbody = $('a3-tabla-tarifas');
    if (!tbody) { return; }
    if (!lista.length) {
      empty(tbody, 8, 'No hay tarifas para los filtros seleccionados.');
    } else {
      tbody.innerHTML = lista.map(function (t) {
        return '<tr><td><strong>' + esc(t.rol) + '</strong></td>'
          + '<td><span class="a3-moneda">' + esc(simbolo(t.moneda)) + '</span> '
          + esc(t.moneda) + '</td>'
          + '<td class="num">' + esc(simbolo(t.moneda) + ' ' + n2(t.tarifa_hora)) + '</td>'
          + '<td class="num">' + esc(simbolo('DOP') + ' ' + n2(t.tarifa_hora_dop))
          + '<div class="ux-small ux-muted">por hora</div></td>'
          + '<td>' + esc(fecha(t.desde)) + '</td>'
          + '<td>' + esc(t.hasta ? fecha(t.hasta) : 'Abierta') + '</td>'
          + '<td>' + badge(t.estado_vigencia) + '</td>'
          + '<td class="num">' + (t.dias_restantes == null ? '—' : esc(t.dias_restantes)) + '</td></tr>';
      }).join('');
    }
    var info = $('a3-tarifas-info');
    if (info) {
      info.textContent = lista.length + ' de ' + (resumen.total || 0)
        + ' tarifas · moneda base ' + (resumen.moneda_base || 'DOP')
        + ' · tipo de cambio de referencia del demo';
    }
  }

  /* ------------------------------------------------------------------
     Sección 3 · Conciliación ERP simulada (umbrales 5 % / 15 %)
     ------------------------------------------------------------------ */
  function pintarErpPortafolio() {
    var conc = A3.resumen.conciliacion_erp || {};
    var umbrales = A3.resumen.umbrales_conciliacion || {};
    var modo = A3.resumen.modo_erp || 'simulado';

    var chip = $('a3-erp-modo');
    if (chip) {
      var configurado = !!(A3.integraciones && A3.integraciones.erp
        && A3.integraciones.erp.configurado);
      chip.innerHTML = '<span class="badge b-' + (configurado ? 'ok' : 'neutro') + '">'
        + (configurado ? 'ERP HTTP configurado' : 'ERP simulado · sin URL real')
        + '</span>';
    }
    var docUmbrales = $('a3-erp-umbrales');
    if (docUmbrales) {
      docUmbrales.textContent = 'Umbrales: <' + pct(umbrales.verde_pct || 5)
        + ' conciliado · ' + pct(umbrales.verde_pct || 5) + '–'
        + pct(umbrales.rojo_pct || 15) + ' a revisar · ≥'
        + pct(umbrales.rojo_pct || 15) + ' crítico · modo ' + modo;
    }

    var kpis = $('a3-erp-kpis');
    if (kpis) {
      kpis.innerHTML = ''
        + tarjeta('Proyectos con movimiento', String(conc.con_movimiento || 0),
                  'de ' + (conc.proyectos || 0) + ' del portafolio', 'neutro')
        + tarjeta('Conciliados', String(conc.conciliados || 0),
                  '< ' + pct(umbrales.verde_pct || 5), 'ok')
        + tarjeta('A revisar', String(conc.revisar || 0),
                  pct(umbrales.verde_pct || 5) + '–' + pct(umbrales.rojo_pct || 15), 'warn')
        + tarjeta('Críticos', String(conc.criticos || 0),
                  '≥ ' + pct(umbrales.rojo_pct || 15), 'bad');
      kpis.innerHTML += tarjeta('Desvío ponderado', pct(conc.desvio_ponderado_pct || 0),
                                'local ' + mm(conc.local_total) + ' · ERP ' + mm(conc.erp_total),
                                num(conc.desvio_ponderado_pct) >= num(umbrales.rojo_pct || 15)
                                  ? 'bad' : (num(conc.desvio_ponderado_pct) >= num(umbrales.verde_pct || 5)
                                    ? 'warn' : 'ok'));
    }

    var partidas = A3.resumen.conciliacion_por_partida || [];
    var tbodyP = $('a3-tabla-partidas');
    if (tbodyP) {
      if (!partidas.length) {
        empty(tbodyP, 7, 'Sin partidas conciliadas.');
      } else {
        tbodyP.innerHTML = partidas.map(function (p) {
          return '<tr><td><strong>' + esc(p.partida) + '</strong></td>'
            + '<td class="num">' + esc(mm(p.local)) + '</td>'
            + '<td class="num">' + esc(mm(p.erp)) + '</td>'
            + '<td class="num">' + esc(mm(p.diferencia)) + '</td>'
            + '<td class="num">' + esc(pct(p.desvio_pct)) + '</td>'
            + '<td>' + badge(p.estado) + '</td>'
            + '<td class="num">' + esc((p.conciliados || 0) + ' / ' + (p.revisar || 0)
              + ' / ' + (p.criticos || 0)) + '</td></tr>';
        }).join('');
      }
    }

    var filas = A3.proyectos.filter(function (p) {
      return p.conciliacion && p.conciliacion.movimiento;
    }).sort(function (a, b) {
      return num(b.conciliacion.desvio_pct) - num(a.conciliacion.desvio_pct);
    });
    var tbody = $('a3-tabla-erp');
    if (tbody) {
      if (!filas.length) {
        empty(tbody, 7, 'Sin movimientos para conciliar.');
      } else {
        tbody.innerHTML = filas.map(function (p) {
          var c = p.conciliacion;
          var clase = CLASES[c.estado] || 'neutro';
          return '<tr><td><strong>' + esc(p.nombre) + '</strong>'
            + '<div class="ux-small ux-muted">' + esc(p.id) + ' · ' + esc(p.cliente || '') + '</div></td>'
            + '<td class="num">' + esc(mm(c.local)) + '</td>'
            + '<td class="num">' + esc(mm(c.erp)) + '</td>'
            + '<td class="num ' + (clase === 'bad' ? 'ct-crit' : '') + '">'
            + esc(mm(c.diferencia)) + '</td>'
            + '<td class="num">' + esc(pct(c.desvio_pct)) + '</td>'
            + '<td>' + badge(c.estado) + '</td>'
            + '<td><button type="button" class="a3-link" data-a3-ver="' + esc(p.id)
            + '">Ver detalle</button></td></tr>';
        }).join('');
      }
    }
  }

  function pintarDetalleConciliacion() {
    var d = A3.detalle || {};
    var det = d.conciliacion_erp || {};
    var nombre = $('a3-detalle-nombre');
    if (nombre) {
      nombre.textContent = (d.id || '') + ' · ' + (d.nombre || '');
    }
    var estado = $('a3-detalle-estado');
    if (estado) {
      estado.innerHTML = det.estado
        ? badge(det.estado) + ' <span class="ux-small ux-muted">desvío '
          + pct(det.desvio_pct) + ' · umbral ' + pct((det.umbrales || {}).rojo_pct || 15)
          + '</span>'
        : '';
    }
    var partidas = det.partidas || [];
    var tbody = $('a3-tabla-detalle-partidas');
    if (tbody) {
      if (!partidas.length) {
        empty(tbody, 6, 'Sin partidas para este proyecto.');
      } else {
        tbody.innerHTML = partidas.map(function (p) {
          return '<tr><td>' + esc(p.partida) + '</td>'
            + '<td class="num">' + esc(mm(p.local)) + '</td>'
            + '<td class="num">' + esc(mm(p.erp)) + '</td>'
            + '<td class="num">' + esc(mm(p.diferencia)) + '</td>'
            + '<td class="num">' + esc(pct(p.desvio_pct)) + '</td>'
            + '<td>' + badge(p.estado) + '</td></tr>';
        }).join('');
      }
    }
    var asientos = det.asientos || [];
    var tbodyA = $('a3-tabla-asientos');
    if (tbodyA) {
      if (!asientos.length) {
        empty(tbodyA, 6, 'Sin asientos simulados para este proyecto.');
      } else {
        tbodyA.innerHTML = asientos.map(function (a) {
          return '<tr><td>' + esc(a.id) + '</td><td>' + esc(fecha(a.fecha)) + '</td>'
            + '<td>' + esc(a.cuenta) + '</td><td>' + esc(a.descripcion) + '</td>'
            + '<td>' + esc(a.partida) + '</td>'
            + '<td class="num">' + esc(mm(a.debito)) + '</td></tr>';
        }).join('');
      }
    }
    var mensaje = $('a3-detalle-mensaje');
    if (mensaje) {
      mensaje.textContent = det.mensaje || '';
    }
  }

  /* ------------------------------------------------------------------
     Eventos
     ------------------------------------------------------------------ */
  function conectar() {
    var sel = $('a3-sel-proyecto');
    if (sel) {
      sel.addEventListener('change', function () { cargarProyecto(sel.value); });
    }
    ['a3-filtro-moneda', 'a3-filtro-estado', 'a3-filtro-tarifa'].forEach(function (id) {
      var el = $(id);
      if (!el) { return; }
      el.addEventListener(id === 'a3-filtro-tarifa' ? 'input' : 'change', pintarTarifas);
    });
    var tablaErp = $('a3-tabla-erp');
    if (tablaErp) {
      tablaErp.addEventListener('click', function (ev) {
        var boton = ev.target.closest('[data-a3-ver]');
        if (!boton) { return; }
        var pid = boton.getAttribute('data-a3-ver');
        var sel2 = $('a3-sel-proyecto');
        if (sel2) { sel2.value = pid; }
        cargarProyecto(pid);
        var destino = $('a3-detalle-nombre');
        if (destino && destino.scrollIntoView) { destino.scrollIntoView({ block: 'center' }); }
      });
    }
    var csvErp = $('a3-b-csv-erp');
    if (csvErp && window.UX42 && UX42.exportarTablaACSV) {
      csvErp.addEventListener('click', function () {
        UX42.exportarTablaACSV('a3_conciliacion_erp', '#a3-tabla-erp');
      });
    }
    var csvTarifas = $('a3-b-csv-tarifas');
    if (csvTarifas && window.UX42 && UX42.exportarTablaACSV) {
      csvTarifas.addEventListener('click', function () {
        UX42.exportarTablaACSV('a3_tarifas_rol', '#a3-tabla-tarifas');
      });
    }
  }

  function iniciar() {
    if (!$('a3-tco-kpis')) { return; }
    conectar();
    cargar();
    // Selector de proyecto con el que ya estuviera viendo la página.
    try {
      var guardado = localStorage.getItem('gestion.proyecto');
      if (guardado && /^PRY-/.test(guardado)) { A3.sel = guardado; }
    } catch (e) { /* sin almacenamiento: se usa el proyecto por defecto */ }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  window.A3Finanzas = { iniciar: iniciar, cargar: cargar, estado: A3 };
})();
