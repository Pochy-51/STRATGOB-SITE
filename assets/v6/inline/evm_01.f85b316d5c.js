/* V6.1 · ARQ-07: extraído de evm (bloque inline) */

(function () {
  'use strict';


  /* ============================================================
     CROSS-FILTER EVM  (#1 del documento de decisiones)
     Bidireccional, single-select, con contador, URL e historial.
     El resaltado usa setActiveElements(): no re-renderiza la gráfica.
     ============================================================ */
  function xfTotal() { return (E.proyectos || []).length; }

  /* Pinta el chip de estado de la selección (decisión 1.3) */
  function xfPintarChip() {
    var box = $('ev-xfiltro');
    if (!box) return;
    var id = E.sel;
    /* El chip representa un cross-filter APLICADO POR EL USUARIO. La página
       elige un proyecto al cargar (para la curva), pero eso no filtra nada. */
    if (!id || !E.xfActivo) { box.hidden = true; return; }
    box.hidden = false;
    var idEl = $('ev-xf-id');
    var nEl = $('ev-xf-n');
    if (idEl) idEl.textContent = id;
    if (nEl) {
      var p = (E.proyectos || []).filter(function (x) { return x.id === id; })[0] || {};
      var idx = (E.proyectos || []).findIndex(function (x) { return x.id === id; });
      nEl.textContent = (p.nombre ? p.nombre + ' · ' : '')
        + 'de ' + xfTotal() + ' proyectos · posición ' + (idx + 1);
    }
    /* La leyenda bajo la gráfica indica qué barra está activa */
    var ley = $('ev-xf-leyenda');
    if (ley) {
      if (E.xfActivo) {
        ley.innerHTML = 'Seleccionado: <b>' + UX42.escape(id) + '</b> · '
          + 'clic en otra barra para cambiar · clic en la misma para quitar.';
      } else {
        ley.textContent = 'Haga clic en una barra para filtrar el portafolio por ese proyecto.';
      }
    }
  }

  /* Resalta la barra del proyecto sin re-renderizar (decisión 1.7) */
  /* Colores base de la gráfica de índices (se guardan al crearla) */
  var XF_COLORES = null;
  function xfGuardarColores() {
    var ch = E.chartIdx;
    if (!ch || XF_COLORES) return;
    XF_COLORES = ch.data.datasets.map(function (ds) {
      return Array.isArray(ds.backgroundColor) ? ds.backgroundColor.slice() : ds.backgroundColor;
    });
  }

  function xfResaltarBarra(id) {
    var ch = E.chartIdx;
    if (!ch) return;
    xfGuardarColores();

    var i = id ? ch.data.labels.indexOf(id) : -1;
    var acento = ['#E30613', '#B30510'];   /* rojo institucional para la barra activa */

    /* 1) Resaltado VISUAL: color por barra. No depende de la API de
          elementos activos, así que siempre se ve. */
    ch.data.datasets.forEach(function (ds, di) {
      var base = XF_COLORES ? XF_COLORES[di] : ds.backgroundColor;
      /* Solo se cambia el RELLENO. El borde y su grosor quedan bajo el
         estándar global (assets/chart-estilo.js -> borderWidth 1.5). */
      if (i < 0) {
        ds.backgroundColor = base;
      } else {
        var arr = [];
        for (var k = 0; k < ch.data.labels.length; k++) {
          arr.push(k === i ? acento[di % acento.length] : base);
        }
        ds.backgroundColor = arr;
      }
    });

    /* 2) Tooltip del punto activo, cuando la versión lo soporta */
    try {
      var activos = [];
      if (i >= 0) {
        ch.data.datasets.forEach(function (ds, di) {
          activos.push({ datasetIndex: di, index: i });
        });
      }
      if (ch.tooltip && typeof ch.tooltip.setActiveElements === 'function') {
        ch.tooltip.setActiveElements(activos, { x: 0, y: 0 });
      }
    } catch (e) { /* sin soporte: el color ya marca la barra */ }

    ch.update('none');
  }

  /* Sincroniza todo lo que depende de la selección */
  function xfSincronizar(id) {
    /* El selector debe reflejar siempre la selección activa, venga de donde
       venga (barra, fila o el propio selector). */
    var sb = $('ev-sel-proyecto');
    if (sb && id && sb.value !== id) sb.value = id;
    xfPintarChip();
    xfResaltarBarra(id);
    renderTabla();
    /* La tabla se filtra visualmente: al haber selección, se destaca la fila
       y se desplaza a la vista (decisión 1.2: granularidad de proyecto). */
    if (id) {
      var fila = document.querySelector('#ev-tabla tbody tr[data-id="' + id + '"]');
      if (fila) {
        try { fila.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
      }
    }
  }

  /* Quita el filtro y vuelve al portafolio completo (decisión 1.3) */
  function xfLimpiar(actualizarURL) {
    /* La página siempre mantiene un proyecto seleccionado para la curva
       (cae al primero si no hay filtro). «Quitar filtro» significa volver a
       la vista de portafolio SIN chip ni resaltado, no dejar la vista vacía. */
    E.xfSilencioso = true;
    E.xfActivo = false;
    E.sel = null;
    if (actualizarURL && UX42.setFiltro) {
      UX42.setFiltro('proyecto', '', { reemplazar: false, notificar: false });
      try { history.pushState({ proyecto: '' }, '', location.pathname); } catch (e) {}
    }
    xfPintarChip();
    xfResaltarBarra(null);
    renderTabla();
    /* Recarga la vista de portafolio; el modo silencioso evita que la
       selección por defecto vuelva a pintar el chip. */
    try { iniciar(); } catch (e) {}
    setTimeout(function () {
      E.xfSilencioso = false;
      xfPintarChip();
      xfResaltarBarra(null);
    }, 2200);
  }

  /* Clic en la gráfica de índices -> selecciona el proyecto (1.1, 1.5) */
  function xfEngancharGrafica() {
    if (!E.chartIdx) return;
    var cv = document.getElementById('ev-chart-idx');
    if (!cv || cv.__xf) return;
    cv.__xf = true;
    cv.style.cursor = 'pointer';
    cv.addEventListener('click', function (ev) {
      var pts = [];
      try {
        pts = E.chartIdx.getElementsAtEventForMode(ev, 'nearest',
          { intersect: true }, false);
      } catch (e) { pts = []; }
      if (!pts || !pts.length) return;
      var id = E.chartIdx.data.labels[pts[0].index];
      if (!id) return;
      /* Clic en la misma barra = quitar (single-select) */
      if (E.sel === id) { xfLimpiar(true); return; }
      E.xfActivo = true;
      seleccionarProyecto(id, true);
      xfSincronizar(id);
      try { history.pushState({ proyecto: id }, '', '?proyecto=' + encodeURIComponent(id)); } catch (e) {}
    });
  }

  /* Envuelve la selección para que CUALQUIER camino (selector, fila o barra)
     sincronice el cross-filter, sin duplicar manejadores. */
  function xfEnvolverSeleccion() {
    if (seleccionarProyecto.__xf) return;
    var original = seleccionarProyecto;
    var envuelta = function (id, actualizarURL) {
      original(id, actualizarURL);
      if (!E.xfSilencioso) xfSincronizar(id);
      /* La carga del detalle es asíncrona y puede repoblar el selector:
         se re-aplica el valor para que no vuelva al primer proyecto. */
      if (id) {
        setTimeout(function () {
          var sb = $('ev-sel-proyecto');
          if (sb && sb.value !== id) sb.value = id;
        }, 350);
        setTimeout(function () {
          var sb = $('ev-sel-proyecto');
          if (sb && sb.value !== id) sb.value = id;
        }, 900);
      }
    };
    envuelta.__xf = true;
    seleccionarProyecto = envuelta;
  }

  /* Clic en una fila de la tabla -> resalta la barra (1.1, bidireccional) */
  function xfEngancharTabla() {
    var tb = document.querySelector('#ev-tabla tbody');
    if (!tb || tb.__xf) return;
    tb.__xf = true;
    tb.addEventListener('click', function (ev) {
      var tr = ev.target.closest ? ev.target.closest('tr[data-id]') : null;
      if (!tr) return;
      var id = tr.getAttribute('data-id');
      if (!id) return;
      if (E.sel === id) { xfLimpiar(true); return; }
      E.xfActivo = true;
      seleccionarProyecto(id, true);
      xfSincronizar(id);
    });
  }

  /* El botón de limpiar */
  function xfEngancharBoton() {
    /* Cambiar el proyecto desde el selector también es una acción del
       usuario: aplica el cross-filter igual que un clic en la barra. */
    var selBox = $('ev-sel-proyecto');
    if (selBox && !selBox.__xf) {
      selBox.__xf = true;
      selBox.addEventListener('change', function () {
        if (this.value) {
          E.xfActivo = true;
          xfSincronizar(this.value);
        } else {
          xfLimpiar(true);
        }
      });
    }

    var b = $('ev-xf-limpiar');
    if (!b || b.__xf) return;
    b.__xf = true;
    b.addEventListener('click', function () { xfLimpiar(true); });
  }

  /* Estado inicial: si la URL trae ?proyecto=, la selección se refleja */
  function xfIniciar() {
    xfEnvolverSeleccion();
    xfEngancharGrafica();
    xfEngancharTabla();
    xfEngancharBoton();
    if (!E.xfSilencioso) xfSincronizar(E.sel || null);
  }

  var E = { kpis: {}, proyectos: [], alertas: [], sel: null, filtroTexto: '', chartCurva: null, chartIdx: null };
  var $ = function (id) { return document.getElementById(id); };
  var num = UX42.num;

  function semaforo(cpi, spi) {
    var c = num(cpi), s = num(spi);
    var nv = Math.min(
      c <= 0 ? 0 : (c < 0.9 ? 1 : (c < 0.95 ? 2 : 3)),
      s <= 0 ? 0 : (s < 0.9 ? 1 : (s < 0.95 ? 2 : 3))
    );
    return nv === 3 ? 'ok' : (nv === 2 ? 'warn' : 'bad');
  }
  function claseSem(n) { return { ok: 'ux-b-ok', warn: 'ux-b-warn', bad: 'ux-b-bad' }[n] || 'ux-b-neutral'; }
  function etiquetaSem(n) { return { ok: 'En línea', warn: 'En riesgo', bad: 'Crítico' }[n] || '—'; }
  function claseIdx(v) {
    var x = num(v);
    if (x < 0.9) return 'bad';
    if (x < 0.95) return 'warn';
    return 'ok';
  }
  /* Formato monetario: UNA sola función en todo el producto (UX42.fmtMM).
     MM = millones (1e6): RD$ 3.272,2 MM equivale a 3.272.200.000, y la propia
     función aplica la escala, los separadores de miles/decimales y el signo.
     (Así EVM y el resto de vistas muestran exactamente el mismo formato.) */
  function money(v) { return UX42.fmtMM(v); }

  /* ---------------- carga principal ---------------- */
  function cargar() {
    $('ev-contenido').classList.add('ux-hidden');
    $('ev-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('ev-carga'), cargar);

    UX42.fetchJSON('/api/evm').then(function (d) {
      d = d || {};
      /* El backend v4.4 entrega los proyectos dentro de portafolio. */
      var pf = d.portafolio || {};
      var lista = d.proyectos || pf.proyectos || d.items || [];
      E.proyectos = lista.map(function (p, i) { p.__i = i; return p; });
      E.kpis = d.kpis || {};
      E.alertas = d.alertas || [];
      /* Derivar los KPIs que la vista necesita si el backend usa otros nombres. */
      if (E.kpis.proyectos === undefined) E.kpis.proyectos = E.proyectos.length;
      if (E.kpis.cpi_promedio === undefined) E.kpis.cpi_promedio = (E.kpis.cpi !== undefined ? E.kpis.cpi : null);
      if (E.kpis.spi_promedio === undefined) E.kpis.spi_promedio = (E.kpis.spi !== undefined ? E.kpis.spi : null);
      if (E.kpis.alertas === undefined) E.kpis.alertas = E.alertas.length;
      if (E.kpis.vac_total === undefined) E.kpis.vac_total = pf.kpis && pf.kpis.vac_total;
      $('ev-carga').classList.add('ux-hidden');
      $('ev-contenido').classList.remove('ux-hidden');
      pintarKPIs();
      pintarAlertas(E.alertas);
      renderTabla();
      pintarChartIdx();
      poblarSelector();
      var inicial = UX42.getFiltro('proyecto', '') || (E.proyectos[0] && E.proyectos[0].id);
      if (inicial) seleccionarProyecto(inicial, false);
      UX42.toast(E.proyectos.length + ' proyectos con indicadores EVM calculados.', 'ok', { titulo: 'Control financiero' });
    }).catch(function (e) {
      console.error(e);
      $('ev-carga').classList.add('ux-hidden');
      $('ev-contenido').classList.add('ux-hidden');
      UX42.error($('ev-carga'), 'No se pudo cargar el control financiero EVM',
        'El servicio /api/evm no respondió (' + (e.status || e.message) + '). Verifique que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Ver beneficios', href: 'beneficios' }, { texto: 'Volver al portafolio', href: 'portafolio' }]);
      $('ev-carga').classList.remove('ux-hidden');
      UX42.toast('No se pudo conectar con /api/evm.', 'error');
    });
  }

  function pintarKPIs() {
    var k = E.kpis || {};
    var proy = E.proyectos;
    var cpiProm = k.cpi_promedio !== undefined ? num(k.cpi_promedio)
      : (proy.length ? proy.reduce(function (a, p) { return a + num(p.cpi); }, 0) / proy.length : 0);
    var spiProm = k.spi_promedio !== undefined ? num(k.spi_promedio)
      : (proy.length ? proy.reduce(function (a, p) { return a + num(p.spi); }, 0) / proy.length : 0);
    var eacTotal = k.eac_total !== undefined ? k.eac_total : proy.reduce(function (a, p) { return a + num(p.eac); }, 0);
    var vacTotal = k.vac_total !== undefined ? k.vac_total : proy.reduce(function (a, p) { return a + num(p.vac); }, 0);

    var items = [
      { v: (k.proyectos !== undefined ? k.proyectos : proy.length), l: 'Proyectos medidos', c: '' },
      { v: (k.alertas !== undefined ? k.alertas : E.alertas.length), l: 'Alertas activas', c: E.alertas.length ? 'k-warn' : 'k-ok' },
      { v: cpiProm.toFixed(2), l: 'CPI promedio', c: cpiProm < 0.9 ? 'k-bad' : (cpiProm < 0.95 ? 'k-warn' : 'k-ok') },
      { v: spiProm.toFixed(2), l: 'SPI promedio', c: spiProm < 0.9 ? 'k-bad' : (spiProm < 0.95 ? 'k-warn' : 'k-ok') },
      { v: money(eacTotal) + ' / ' + money(vacTotal), l: 'EAC total / VAC', c: vacTotal < 0 ? 'k-bad' : 'k-ok' }
    ];
    $('ev-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi ' + it.c + '"><div class="v">' + it.v + '</div><div class="l">' + it.l + '</div></div>';
    }).join('');
  }

  function pintarAlertas(lista) {
    var cont = $('ev-alertas');
    $('ev-n-alertas').textContent = lista.length + ' alerta(s)';
    if (!lista.length) {
      cont.innerHTML = '<div class="ux-empty" style="padding:16px">Sin alertas: todos los proyectos están dentro de los umbrales.</div>';
      return;
    }
    cont.innerHTML = lista.map(function (a) {
      var lvl = String(a.nivel || 'Medio').toLowerCase();
      var clase = lvl.indexOf('crit') === 0 ? 'critico' : (lvl.indexOf('alt') === 0 ? 'alto' : 'medio');
      return '<div class="alerta ' + clase + '">'
        + '<div class="cab"><span class="prj">' + UX42.escape(a.proyecto || '—') + '</span>'
        + '<span class="badge ' + (clase === 'medio' ? 'b-warn' : 'b-bad') + '">' + UX42.escape(a.tipo || a.nivel) + '</span></div>'
        + UX42.escape(a.mensaje || '—') + '</div>';
    }).join('');
  }

  function renderTabla() {
    var txt = (E.filtroTexto || '').toLowerCase();
    var list = E.proyectos.filter(function (p) {
      if (!txt) return true;
      return [p.id, p.nombre, p.dominio, p.estado].join(' ').toLowerCase().indexOf(txt) > -1;
    });
    list.sort(function (a, b) { return num(a.cpi) - num(b.cpi) || num(a.spi) - num(b.spi); });

    var tb = UX42.qs('#ev-tabla tbody');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="12"><div class="ux-empty">No hay proyectos que coincidan con el filtro.</div></td></tr>';
      return;
    }
    tb.innerHTML = list.map(function (p) {
      var s = semaforo(p.cpi, p.spi);
      return '<tr data-id="' + UX42.escape(p.id) + '" class="' + (E.sel === p.id ? 'sel' : '') + '">'
        + '<td data-label="ID"><strong>' + UX42.escape(p.id) + '</strong></td>'
        + '<td data-label="Proyecto">' + UX42.escape(p.nombre || '—') + '</td>'
        + '<td data-label="Dominio">' + UX42.escape(p.dominio || '—') + '</td>'
        + '<td data-label="PV" class="num">' + money(p.pv) + '</td>'
        + '<td data-label="EV" class="num">' + money(p.ev) + '</td>'
        + '<td data-label="AC" class="num">' + money(p.ac) + '</td>'
        + '<td data-label="BAC" class="num">' + money(p.bac) + '</td>'
        + '<td data-label="CPI" class="num"><span class="idx ' + claseIdx(p.cpi) + '">' + num(p.cpi).toFixed(2) + '</span></td>'
        + '<td data-label="SPI" class="num"><span class="idx ' + claseIdx(p.spi) + '">' + num(p.spi).toFixed(2) + '</span></td>'
        + '<td data-label="EAC" class="num">' + money(p.eac) + '</td>'
        + '<td data-label="VAC" class="num" style="color:' + (num(p.vac) < 0 ? 'var(--ban-4)' : '#166534') + ';font-weight:700">' + money(p.vac) + '</td>'
        + '<td data-label="Semáforo"><span class="badge ' + claseSem(s) + '">' + etiquetaSem(s) + '</span></td>'
        + '</tr>';
    }).join('');

    UX42.qsa('#ev-tabla tbody tr[data-id]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        seleccionarProyecto(tr.getAttribute('data-id'), true);
      });
    });
  }

  function poblarSelector() {
    var sel = $('ev-sel-proyecto');
    sel.innerHTML = E.proyectos.map(function (p) {
      return '<option value="' + UX42.escape(p.id) + '">' + UX42.escape(p.id + ' · ' + (p.nombre || '')) + '</option>';
    }).join('');
  }

  /* ---------------- proyecto seleccionado ---------------- */
  function seleccionarProyecto(id, actualizarURL) {
    E.sel = id;
    $('ev-sel-proyecto').value = id;
    UX42.qsa('#ev-tabla tbody tr').forEach(function (tr) {
      tr.classList.toggle('sel', tr.getAttribute('data-id') === id);
    });
    if (actualizarURL) UX42.setFiltro('proyecto', id, { reemplazar: true, notificar: false });
    cargarDetalle(id);
  }

  function cargarDetalle(id) {
    var cargando = $('ev-curva-carga');
    var errBox = $('ev-curva-error');
    cargando.classList.remove('ux-hidden');
    errBox.classList.add('ux-hidden');

    UX42.fetchJSON('/api/evm/' + encodeURIComponent(id)).then(function (d) {
      d = d || {};
      cargando.classList.add('ux-hidden');
      var p = d.proyecto || E.proyectos.filter(function (x) { return x.id === id; })[0] || {};
      var r = d.resumen || p;
      $('ev-titulo-curva').textContent = 'Curva S — ' + (p.nombre || id);
      pintarCurva(d.curva || d.curva_s || [], p);
      pintarResumen(r, p);
      if (d.alertas) pintarAlertasProyecto(d.alertas, id);
    }).catch(function (e) {
      console.error(e);
      cargando.classList.add('ux-hidden');
      errBox.classList.remove('ux-hidden');
      errBox.innerHTML = '<div class="ux42-error"><div class="ux42-error-title">No se pudo cargar la curva del proyecto ' + UX42.escape(id) + '</div>'
        + '<div class="ux42-error-msg">El servicio /api/evm/' + UX42.escape(id) + ' no respondió (' + UX42.escape(e.status || e.message) + ').</div>'
        + '<div class="ux42-error-actions"><a href="portafolio">Volver al portafolio</a></div></div>';
      pintarResumen(detalleLocal(id), { id: id });
      UX42.toast('No se pudo cargar el detalle de ' + id + '.', 'error');
    });
  }

  function detalleLocal(id) {
    var p = E.proyectos.filter(function (x) { return x.id === id; })[0] || {};
    return p;
  }

  function pintarResumen(r, p) {
    r = r || {};
    $('ev-corte').textContent = r.semana_corte || p.semana_corte ? 'Corte: semana ' + (r.semana_corte || p.semana_corte) : 'Último corte disponible';
    var vac = num(r.vac);
    var items = [
      { l: 'PV — Valor planificado', v: money(r.pv), s: 'Trabajo previsto a la fecha' },
      { l: 'EV — Valor ganado', v: money(r.ev), s: 'Trabajo realmente completado' },
      { l: 'AC — Costo real', v: money(r.ac), s: 'Costo incurrido a la fecha' },
      { l: 'BAC — Presupuesto total', v: money(r.bac || p.presupuesto), s: 'Línea base aprobada' },
      { l: 'CPI', v: num(r.cpi).toFixed(2), s: 'Eficiencia en costo (EV/AC)' },
      { l: 'SPI', v: num(r.spi).toFixed(2), s: 'Eficiencia en plazo (EV/PV)' },
      { l: 'EAC — Estimación a la conclusión', v: money(r.eac), s: 'Proyección del costo final' },
      { l: 'VAC — Variación', v: money(vac), s: vac < 0 ? 'Sobre presupuesto' : 'Bajo presupuesto' }
    ];
    $('ev-resumen').innerHTML = items.map(function (it) {
      return '<div class="metrica"><div class="lab">' + it.l + '</div><div class="val">' + it.v + '</div><div class="sub2">' + it.s + '</div></div>';
    }).join('');
  }

  function pintarAlertasProyecto(lista, id) {
    if (!lista || !lista.length) return;
    pintarAlertas(lista);
    $('ev-n-alertas').textContent = lista.length + ' alerta(s) · ' + id;
  }

  /* ---------------- gráficas ---------------- */
  function pintarCurva(curva, p) {
    if (typeof Chart === 'undefined') {
      $('ev-leyenda-curva').textContent = 'No se pudo cargar chart.umd.min.js; la gráfica no está disponible. Los datos siguen visibles en el resumen y la tabla.';
      return;
    }
    if (E.chartCurva) { E.chartCurva.destroy(); E.chartCurva = null; }
    if (!curva.length) {
      $('ev-leyenda-curva').textContent = 'El servicio no devolvió una serie de curva S para este proyecto.';
      return;
    }
    var labels = curva.map(function (c) { return c.periodo || c.mes || c.fecha || ''; });
    var pv = curva.map(function (c) { return num(c.pv); });
    var ev = curva.map(function (c) { return num(c.ev); });
    var ac = curva.map(function (c) { return num(c.ac); });

    E.chartCurva = new Chart(document.getElementById('ev-curva'), {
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
        responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } },
          tooltip: {
            callbacks: {
              label: function (ctx) { return ctx.dataset.label + ': ' + money(ctx.parsed.y); }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: UX42.simboloMoneda() + ' acumulados (millones)', font: { size: 10 } },
            ticks: { font: { size: 10 }, callback: function (v) { return money(v); } }
          },
          x: { ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } }
        }
      }
    });
    $('ev-leyenda-curva').textContent = 'Serie de ' + curva.length + ' periodos · los cortes donde EV < AC indican sobrecosto; EV < PV indican retraso.';
  }

  function pintarChartIdx() {
    if (typeof Chart === 'undefined') return;
    if (E.chartIdx) { E.chartIdx.destroy(); E.chartIdx = null; }
    XF_COLORES = null;   /* la gráfica se recrea: se vuelven a capturar los colores */
    var top = E.proyectos.slice().sort(function (a, b) { return num(a.cpi) - num(b.cpi); }).slice(0, 12);
    E.chartIdx = new Chart(document.getElementById('ev-chart-idx'), {
      type: 'bar',
      data: {
        labels: top.map(function (p) { return p.id; }),
        datasets: [
          { label: 'CPI', data: top.map(function (p) { return num(p.cpi); }), backgroundColor: '#00529B' },
          { label: 'SPI', data: top.map(function (p) { return num(p.spi); }), backgroundColor: '#0A7ABF' }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } },
          tooltip: { callbacks: { label: function (ctx) { return ctx.dataset.label + ': ' + UX42.num(ctx.parsed.y).toFixed(2); } } }
        },
        scales: {
          y: { beginAtZero: false, suggestedMin: 0.6, suggestedMax: 1.2, ticks: { font: { size: 10 } }, title: { display: true, text: 'Índice', font: { size: 10 } } },
          x: { ticks: { font: { size: 9 }, maxRotation: 60 } }
        }
      }
    });
    /* La gráfica se acaba de (re)crear: se asegura el clic del cross-filter
       y se refresca el resaltado (la guarda interna evita listeners dobles). */
    if (typeof xfIniciar === 'function') xfIniciar();
  }

  /* ---------------- eventos ---------------- */
  $('ev-sel-proyecto').addEventListener('change', function () { seleccionarProyecto(this.value, true); });
  $('ev-f-texto').addEventListener('input', function () { E.filtroTexto = this.value.trim(); renderTabla(); });
  $('ev-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('control_evm', '#ev-tabla'); });
  UX42.aplicarFiltrosDesdeURL(function () {
    var id = UX42.getFiltro('proyecto', '');
    if (id) seleccionarProyecto(id, false);
  });

  /* La nota del pie usa el símbolo de moneda configurado. */
  function actualizarSimboloMoneda() {
    var nota = $('ev-mm-nota');
    if (nota) nota.textContent = UX42.simboloMoneda() + ' 1.000.000';
  }

  function iniciar() { actualizarSimboloMoneda(); cargar(); if (typeof xfIniciar === 'function') xfIniciar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
