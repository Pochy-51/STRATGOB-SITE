/* V6.1 · ARQ-07: extraído de beneficios (bloque inline) */

(function () {
  'use strict';

  var B = { kpis: {}, beneficios: [], porTipo: [], filtros: { texto: '', proyecto: '', tipo: '', estado: '' }, sel: null };
  var $ = function (id) { return document.getElementById(id); };

  /* ============================================================
     v4.4 · Detalle en ventana flotante
     El bloque fijo `.detalle` se retiró del flujo: la ficha se abre
     solo al pulsar «Detalle» (o al hacer clic en la fila), se cierra
     con Escape, con clic en el overlay o con ✕, y el foco vuelve al
     disparador. Incluye trampa de Tab y `aria-modal`.
     ============================================================ */
  var modalAbierto = null, focoPrevioModal = null;

  function enfocables(cont) {
    return UX42.qsa('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', cont)
      .filter(function (el) { return el.offsetParent !== null; });
  }
  function abrirModal(ov) {
    if (!ov) return;
    modalAbierto = ov;
    focoPrevioModal = document.activeElement;
    ov.classList.add('show');
    document.documentElement.style.overflow = 'hidden';
    var foco = enfocables(ov)[0];
    if (foco) { setTimeout(function () { try { foco.focus(); } catch (e) {} }, 30); }
  }
  function cerrarModal(ov) {
    if (!ov) return;
    ov.classList.remove('show');
    if (modalAbierto === ov) modalAbierto = null;
    document.documentElement.style.overflow = '';
    if (focoPrevioModal && focoPrevioModal.focus) {
      try { focoPrevioModal.focus(); } catch (e) {}
    }
    focoPrevioModal = null;
  }
  document.addEventListener('keydown', function (e) {
    if (!modalAbierto) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      cerrarModal(modalAbierto);
      return;
    }
    if (e.key !== 'Tab') return;
    var f = enfocables(modalAbierto);
    if (!f.length) return;
    var primero = f[0], ultimo = f[f.length - 1];
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  });

  function ovDetalle() { return $('bn-ov-detalle'); }
  function cerrarDetalle() { cerrarModal(ovDetalle()); }
  function abrirDetalle(b) {
    if (!b) return;
    pintarDetalle(b);
    abrirModal(ovDetalle());
  }

  function normEstado(e) {
    var s = String(e || '').toLowerCase();
    if (s.indexOf('realiz') === 0 || s.indexOf('cumpl') === 0) return 'Realizado';
    if (s.indexOf('parcial') === 0) return 'Parcial';
    if (s.indexOf('seguimiento') > -1 || s.indexOf('en curso') > -1) return 'En seguimiento';
    if (s.indexOf('no realiz') === 0 || s.indexOf('brecha') === 0) return 'No realizado';
    if (s.indexOf('prometid') === 0) return 'Prometido';
    if (s.indexOf('cancel') === 0) return 'Cancelado';
    return e ? String(e) : 'En seguimiento';
  }
  function semaforoEstado(e) {
    return { Realizado: 'ok', Parcial: 'warn', 'En seguimiento': 'warn', 'No realizado': 'bad', Prometido: 'neutro', Cancelado: 'neutro' }[normEstado(e)] || 'neutro';
  }
  /* Ola 2 · A11: estado de verificación de la última medición del beneficio. */
  function estadoVerificacion(b) {
    return ((b && b.a11 && b.a11.verificacion) || {}).estado || 'Sin medición';
  }
  function claseVerificacion(b) {
    return { 'Verificado': 'ux-b-ok', 'No verificado': 'ux-b-bad',
      'Pendiente de verificación': 'ux-b-warn', 'Sin medición': 'ux-b-neutral' }[estadoVerificacion(b)] || 'ux-b-neutral';
  }
  function claseSemaforo(n) {
    return { ok: 'ux-b-ok', warn: 'ux-b-warn', bad: 'ux-b-bad', neutro: 'ux-b-neutral' }[n] || 'ux-b-neutral';
  }
  function colorBarra(n) {
    return { ok: 'ok', warn: 'warn', bad: 'bad', neutro: 'neutro' }[n] || 'neutro';
  }
  function pct(b) {
    if (b.pct_realizacion !== undefined && b.pct_realizacion !== null) {
      var v = UX42.num(b.pct_realizacion);
      return v <= 1.0001 && v > 0 && String(b.pct_realizacion).indexOf('%') === -1 ? v * 100 : v;
    }
    var base = UX42.num(b.linea_base), meta = UX42.num(b.meta), act = UX42.num(b.medicion_actual);
    var rango = meta - base;
    if (!rango) return 0;
    return ((act - base) / rango) * 100;
  }
  function metrica(b) { return b.nombre_metrica || b.beneficio || b.metrica || '—'; }
  function esMonetario(b) {
    var u = String(b.unidad || '').toLowerCase();
    return u.indexOf('rd$') > -1 || u.indexOf('$') > -1 || u.indexOf('mill') > -1;
  }
  function fmtVal(b, v) {
    if (v === null || v === undefined || v === '') return '—';
    return esMonetario(b) ? UX42.fmtMM(v) : UX42.fmtNum(v, String(v).indexOf('.') > -1 ? 1 : 0);
  }

  function cargar() {
    $('bn-contenido').classList.add('ux-hidden');
    $('bn-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('bn-carga'), cargar);

    UX42.fetchJSON('/api/beneficios').then(function (d) {
      d = d || {};
      B.beneficios = (d.beneficios || d.registros || d.items || []).map(function (b, i) { b.__i = i; return b; });
      B.porTipo = d.por_tipo || d.agregados_tipo || [];
      B.kpis = d.kpis || {};
      $('bn-carga').classList.add('ux-hidden');
      $('bn-contenido').classList.remove('ux-hidden');
      pintarKPIs();
      pintarTipos();
      poblarSelectores();
      aplicarFiltrosURL();
      render();
      UX42.toast(B.beneficios.length + ' beneficios cargados desde el registro F11.', 'ok', { titulo: 'Cartera de beneficios' });
    }).catch(function (e) {
      console.error(e);
      $('bn-carga').classList.add('ux-hidden');
      $('bn-contenido').classList.add('ux-hidden');
      UX42.error($('bn-carga'), 'No se pudo cargar la realización de beneficios',
        'El servicio /api/beneficios no respondió (' + (e.status || e.message) + '). Verifique que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Ver control EVM', href: 'evm' }, { texto: 'Volver al portafolio', href: 'portafolio' }]);
      $('bn-carga').classList.remove('ux-hidden');
      UX42.toast('No se pudo conectar con /api/beneficios.', 'error');
    });
  }

  function contarEst(est) { return B.beneficios.filter(function (b) { return normEstado(b.estado) === est; }).length; }

  function pintarKPIs() {
    var k = B.kpis || {};
    var prom = 0;
    B.beneficios.forEach(function (b) { prom += pct(b); });
    prom = B.beneficios.length ? prom / B.beneficios.length : 0;

    var items = [
      { id: 'total', v: (k.total !== undefined ? k.total : B.beneficios.length), l: 'Beneficios registrados', c: '' },
      { id: 'realizados', v: (k.realizados !== undefined ? k.realizados : contarEst('Realizado')), l: 'Realizados', c: 'k-ok' },
      { id: 'parciales', v: (k.parciales !== undefined ? k.parciales : contarEst('Parcial')), l: 'Parciales', c: 'k-warn' },
      { id: 'no_realizados', v: (k.no_realizados !== undefined ? k.no_realizados : contarEst('No realizado')), l: 'No realizados', c: 'k-bad' },
      { id: 'pct', v: (k.realizacion_pct !== undefined ? UX42.num(k.realizacion_pct).toFixed(1) + '%' : Math.round(prom) + '%'), l: 'Realización promedio', c: '' }
    ];
    $('bn-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi ' + it.c + '" data-kpi="' + it.id + '" title="Clic para filtrar"><div class="v">' + it.v + '</div><div class="l">' + it.l + '</div></div>';
    }).join('');

    UX42.qsa('#bn-kpis .kpi').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-kpi');
        B.filtros.estado = '';
        if (id === 'realizados') B.filtros.estado = 'Realizado';
        if (id === 'parciales') B.filtros.estado = 'Parcial';
        if (id === 'no_realizados') B.filtros.estado = 'No realizado';
        $('bn-f-estado').value = B.filtros.estado;
        UX42.qsa('#bn-kpis .kpi').forEach(function (x) { x.classList.remove('activo'); });
        el.classList.add('activo');
        render();
      });
    });
  }

  function pintarTipos() {
    var tipos = B.porTipo;
    if (!tipos.length) {
      var agg = {};
      B.beneficios.forEach(function (b) {
        var t = b.tipo || 'Sin tipo';
        if (!agg[t]) agg[t] = { tipo: t, total: 0, realizados: 0, pct: 0, brecha_total: 0 };
        agg[t].total++;
        if (normEstado(b.estado) === 'Realizado') agg[t].realizados++;
        agg[t].pct += pct(b);
        agg[t].brecha_total += UX42.num(b.brecha);
      });
      tipos = Object.keys(agg).map(function (t) {
        agg[t].pct = agg[t].pct / agg[t].total;
        return agg[t];
      });
    }
    if (!tipos.length) { $('bn-tipos').innerHTML = '<div class="ux-empty">Sin datos por tipo.</div>'; return; }
    var maxPct = 0;
    tipos.forEach(function (t) { maxPct = Math.max(maxPct, UX42.num(t.pct)); });
    $('bn-tipos').innerHTML = tipos.map(function (t) {
      var p = UX42.num(t.pct);
      var nv = p >= 90 ? 'ok' : (p >= 60 ? 'warn' : 'bad');
      return '<div class="tipo-card">'
        + '<div class="t">' + UX42.escape(t.tipo || 'Sin tipo') + '<span class="badge ' + claseSemaforo(nv) + '">' + Math.round(p) + '%</span></div>'
        + '<div class="n">' + UX42.fmtNum(t.total) + ' beneficio(s) · ' + UX42.fmtNum(t.realizados || 0) + ' realizado(s)</div>'
        + '<div class="real"><div class="bar"><i class="' + colorBarra(nv) + '" style="width:' + Math.max(0, Math.min(100, p)) + '%"></i></div></div>'
        + (t.brecha_total ? '<div class="ux-small ux-muted" style="margin-top:6px">Brecha total: ' + UX42.fmtNum(t.brecha_total, 1) + '</div>' : '')
        + '</div>';
    }).join('');
    $('bn-resumen-tipos').textContent = tipos.length + ' tipos · máximo ' + Math.round(maxPct) + '%';
  }

  function poblarSelectores() {
    var proys = {}, tiposSet = {}, estados = {};
    B.beneficios.forEach(function (b) {
      if (b.proyecto) proys[b.proyecto] = b.proyecto_nombre || b.proyecto;
      if (b.tipo) tiposSet[b.tipo] = 1;
      estados[normEstado(b.estado)] = 1;
    });
    $('bn-f-proyecto').innerHTML = '<option value="">Todos los proyectos</option>' + Object.keys(proys).sort().map(function (id) {
      return '<option value="' + UX42.escape(id) + '">' + UX42.escape(proys[id]) + '</option>';
    }).join('');
    $('bn-f-tipo').innerHTML = '<option value="">Todos los tipos</option>' + Object.keys(tiposSet).sort().map(function (t) {
      return '<option value="' + UX42.escape(t) + '">' + UX42.escape(t) + '</option>';
    }).join('');
    $('bn-f-estado').innerHTML = '<option value="">Todos los estados</option>' + Object.keys(estados).sort().map(function (e) {
      return '<option value="' + UX42.escape(e) + '">' + UX42.escape(e) + '</option>';
    }).join('');
  }

  var DEFS = [
    { key: 'q', etiqueta: 'Texto' },
    { key: 'proyecto', etiqueta: 'Proyecto' },
    { key: 'tipo', etiqueta: 'Tipo' },
    { key: 'estado', etiqueta: 'Estado' }
  ];

  function aplicarFiltrosURL() {
    B.filtros.texto = UX42.getFiltro('q', '');
    B.filtros.proyecto = UX42.getFiltro('proyecto', '');
    B.filtros.tipo = UX42.getFiltro('tipo', '');
    B.filtros.estado = UX42.getFiltro('estado', '');
    $('bn-f-texto').value = B.filtros.texto;
    $('bn-f-proyecto').value = B.filtros.proyecto;
    $('bn-f-tipo').value = B.filtros.tipo;
    $('bn-f-estado').value = B.filtros.estado;
  }
  function sincronizarURL() {
    UX42.setFiltros({ q: B.filtros.texto, proyecto: B.filtros.proyecto, tipo: B.filtros.tipo, estado: B.filtros.estado },
      { reemplazar: true, notificar: false });
  }

  function filtrados() {
    var f = B.filtros, txt = (f.texto || '').toLowerCase();
    return B.beneficios.filter(function (b) {
      if (f.proyecto && String(b.proyecto) !== f.proyecto) return false;
      if (f.tipo && String(b.tipo) !== f.tipo) return false;
      if (f.estado && normEstado(b.estado) !== f.estado) return false;
      if (txt) {
        var blob = [b.id, b.proyecto_nombre, b.proyecto, metrica(b), b.tipo, b.dueno_beneficio, b.estado].join(' ').toLowerCase();
        if (blob.indexOf(txt) === -1) return false;
      }
      return true;
    });
  }

  function render() {
    var list = filtrados();
    var tb = UX42.qs('#bn-tabla tbody');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="13"><div class="ux-empty">No hay beneficios que coincidan con los filtros.</div></td></tr>';
    } else {
      tb.innerHTML = list.map(function (b) {
        var p = Math.max(0, Math.min(100, pct(b)));
        var nv = semaforoEstado(b.estado);
        return '<tr data-i="' + b.__i + '" class="' + (B.sel === b.__i ? 'sel' : '') + '">'
          + '<td data-label="Proyecto">' + UX42.escape(b.proyecto_nombre || b.proyecto || '—') + '</td>'
          + '<td data-label="Beneficio" style="max-width:300px">' + UX42.escape(metrica(b)) + '</td>'
          + '<td data-label="Tipo"><span class="badge b-tipo">' + UX42.escape(b.tipo || '—') + '</span></td>'
          + '<td data-label="Línea base" class="num">' + fmtVal(b, b.linea_base) + '</td>'
          + '<td data-label="Meta" class="num">' + fmtVal(b, b.meta) + '</td>'
          + '<td data-label="Última medición" class="num"><strong>' + fmtVal(b, b.medicion_actual) + '</strong></td>'
          + '<td data-label="% realización"><div class="real"><div class="bar"><i class="' + colorBarra(nv) + '" style="width:' + p + '%"></i></div><span>' + Math.round(p) + '%</span></div></td>'
          + '<td data-label="Semáforo"><span class="badge ' + claseSemaforo(nv) + '">' + UX42.escape(normEstado(b.estado)) + '</span></td>'
          + '<td data-label="Verificación"><span class="badge ' + claseVerificacion(b) + '">' + UX42.escape(estadoVerificacion(b)) + '</span></td>'
          + '<td data-label="Unidad">' + UX42.escape(b.unidad || '—') + '</td>'
          + '<td data-label="Compromiso">' + UX42.fmtFecha(b.fecha_compromiso || b.periodo) + '</td>'
          + '<td data-label="Dueño">' + UX42.escape(b.dueno_beneficio || '—') + '</td>'
          + '<td data-label="Detalle"><button type="button" class="ux-btn ux-btn-sm" data-detalle="' + b.__i + '"'
          + ' title="Detalle: ver la ficha del beneficio ' + UX42.escape(b.id || '') + '"'
          + ' aria-label="Detalle: ver la ficha del beneficio ' + UX42.escape(b.id || '') + '">Detalle</button></td>'
          + '</tr>';
      }).join('');
    }
    $('bn-contador').textContent = list.length + ' de ' + B.beneficios.length + ' beneficios';
    $('bn-resumen').textContent = list.length + ' registro(s)';

    UX42.qsa('#bn-tabla tbody tr[data-i]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        B.sel = Number(tr.getAttribute('data-i'));
        UX42.qsa('#bn-tabla tbody tr').forEach(function (x) { x.classList.remove('sel'); });
        tr.classList.add('sel');
        abrirDetalle(B.beneficios[B.sel]);
      });
      var btn = tr.querySelector('[data-detalle]');
      if (btn) {
        btn.addEventListener('click', function (e) {
          /* El botón abre el mismo modal; se evita que el clic se propague a la fila. */
          e.stopPropagation();
          tr.click();
        });
      }
    });

    UX42.actualizarChips('bn-chips', DEFS, function () { aplicarFiltrosURL(); render(); });
    sincronizarURL();
    if (B.sel !== null) pintarDetalle(B.beneficios[B.sel]);
  }

  function pintarDetalle(b) {
    if (!b) return;
    var p = Math.max(0, Math.min(100, pct(b)));
    var nv = semaforoEstado(b.estado);
    $('bn-detalle-tag').innerHTML = '<span class="badge ' + claseSemaforo(nv) + '">' + UX42.escape(normEstado(b.estado)) + '</span>'
      + ' <span class="ux-small ux-muted">' + Math.round(p) + '% de realización</span>';

    var meds = Array.isArray(b.mediciones) ? b.mediciones : [];
    var tablaMeds = meds.length
      ? '<table class="mediciones"><thead><tr><th>Fecha</th><th class="num">Valor</th><th>Fuente</th><th>Evidencia</th></tr></thead><tbody>'
        + meds.map(function (m) {
            return '<tr><td>' + UX42.fmtFecha(m.fecha) + '</td><td class="num">' + UX42.escape(m.valor) + '</td>'
              + '<td>' + UX42.escape(m.fuente || '—') + '</td><td>' + UX42.escape(m.evidencia || '—') + '</td></tr>';
          }).join('') + '</tbody></table>'
      : '<span class="ux-muted">Sin mediciones registradas.</span>';

    $('bn-detalle-body').innerHTML = '<div class="detalle-body">'
      + '<div class="campo"><div class="lab">Métrica de beneficio</div><div class="val"><strong>' + UX42.escape(metrica(b)) + '</strong></div></div>'
      + '<div class="campos-3">'
      + campo('Proyecto', (b.proyecto_nombre || b.proyecto || '—') + (b.proyecto_nombre && b.proyecto ? ' · ' + b.proyecto : ''))
      + campo('Tipo', b.tipo || '—')
      + campo('Unidad de medida', b.unidad || '—')
      + campo('Línea base', fmtVal(b, b.linea_base))
      + campo('Meta', fmtVal(b, b.meta))
      + campo('Última medición', fmtVal(b, b.medicion_actual))
      + campo('% de realización', Math.round(p) + '%')
      + campo('Brecha', b.brecha !== undefined ? UX42.fmtNum(b.brecha, 1) : '—')
      + campo('Fecha compromiso', UX42.fmtFecha(b.fecha_compromiso || b.periodo))
      + campo('Dueño del beneficio', b.dueno_beneficio || '—')
      + campo('Método de medición', b.metodo_medicion || '—')
      + campo('Fuente', b.fuente || '—')
      + '</div>'
      + '<div class="campo" style="margin-top:6px"><div class="real"><div class="bar"><i class="' + colorBarra(nv) + '" style="width:' + p + '%"></i></div><span>' + Math.round(p) + '%</span></div></div>'
      + (b.plan_medicion ? '<div class="campo"><div class="lab">Plan de medición</div><div class="val">' + UX42.escape(b.plan_medicion) + '</div></div>' : '')
      + '<div class="campo"><div class="lab">Historial de mediciones</div><div class="val">' + tablaMeds + '</div></div>'
      + bloqueA11Detalle(b)
      + '</div>';

    /* P4: la tabla se pinta luego de cargar; el shell debe reaplicar el modo
       tarjeta (.gestion-cards + data-label) para que el responsive funcione. */
    if (window.APP_SHELL) APP_SHELL.refrescar();
  }

  /* Ola 2 · A11: hitos 3/6/12, atribución y plan de recuperación en la ficha. */
  function bloqueA11Detalle(b) {
    var a11 = b.a11 || {};
    var med = a11.medicion || {};
    var ver = a11.verificacion || {};
    var at = a11.atribucion || {};
    var plan = a11.plan_recuperacion || {};
    var hitos = (med.hitos || []).map(function (h) {
      var clase = { Medido: 'ok', Vencido: 'bad', Pendiente: 'warn', 'No aplica': 'na' }[h.estado] || 'na';
      return '<tr><td>' + h.mes + ' meses</td><td>' + UX42.fmtFecha(h.fecha_objetivo) + '</td>'
        + '<td><span class="a11-chip ' + clase + '">' + UX42.escape(h.estado) + '</span></td>'
        + '<td class="num">' + (h.valor === null || h.valor === undefined ? '—' : UX42.escape(h.valor)) + '</td>'
        + '<td>' + UX42.escape(h.verificacion || '—') + '</td>'
        + '<td>' + UX42.escape(h.origen || '—') + '</td></tr>';
    }).join('');
    var reparto = (at.reparto || []).map(function (f) {
      return '<div class="ux-row" style="justify-content:space-between;gap:8px">'
        + '<span class="ux-small">' + UX42.escape(f.etiqueta) + '</span>'
        + '<strong class="ux-small">' + UX42.escape(f.pct) + ' %</strong></div>';
    }).join('');
    var acciones = (plan.acciones || []).map(function (a) {
      return '<li><strong>' + UX42.escape(a.id) + '</strong> · ' + UX42.escape(a.accion)
        + ' <span class="ux-small ux-muted">(' + UX42.escape(a.responsable) + ', '
        + UX42.fmtFecha(a.fecha_limite) + ', ' + UX42.escape(a.prioridad) + ', '
        + UX42.escape(a.estado) + ')</span></li>';
    }).join('');
    var planHtml = plan.aplica
      ? ('<strong>' + UX42.escape(plan.gravedad) + ' · ' + UX42.escape(plan.estado_plan)
        + '</strong> · avance ' + Math.round(plan.avance_pct || 0) + ' %'
        + '<div class="ux-small" style="margin-top:3px">' + UX42.escape(plan.diagnostico || '') + '</div>'
        + '<div class="ux-small ux-muted">Causa: ' + UX42.escape(plan.causa_probable || '') + '</div>'
        + (acciones ? '<ul class="ux-small" style="margin:6px 0 0 16px">' + acciones + '</ul>' : ''))
      : '<span class="ux-muted">No requiere plan de recuperación al corte.</span>';
    return '<div class="campo"><div class="lab">Medición automática 3/6/12 (A11)</div><div class="val">'
      + (hitos
        ? '<table class="mediciones"><thead><tr><th>Hito</th><th>Fecha objetivo</th>'
          + '<th>Estado</th><th class="num">Valor</th><th>Verificación</th><th>Origen</th>'
          + '</tr></thead><tbody>' + hitos + '</tbody></table>'
        : '<span class="ux-muted">Sin hitos de medición.</span>')
      + '<div class="ux-small ux-muted" style="margin-top:4px">Go-live: '
      + UX42.fmtFecha(med.fecha_go_live) + ' · plan: ' + UX42.escape(med.plan_medicion || '—')
      + ' · cobertura: ' + UX42.fmtNum(med.medidos || 0) + ' medidos / '
      + UX42.fmtNum(med.vencidos || 0) + ' vencidos</div></div></div>'
      + '<div class="campo"><div class="lab">Verificación (A11)</div><div class="val">'
      + '<span class="badge ' + claseVerificacion(b) + '">' + UX42.escape(ver.estado || 'Sin medición')
      + '</span> <span class="ux-small ux-muted">' + UX42.escape(ver.motivo || '') + '</span></div></div>'
      + '<div class="campo"><div class="lab">Atribución del beneficio (A11)</div><div class="val">'
      + (reparto || '—')
      + '<div class="ux-small ux-muted" style="margin-top:4px">'
      + UX42.escape(at.estado_conciliacion || '') + ' · valor atribuible al proyecto: '
      + UX42.fmtNum(at.valor_atribuible_proyecto || 0, 1) + ' ' + UX42.escape(b.unidad || '')
      + '</div></div></div>'
      + '<div class="campo"><div class="lab">Plan de recuperación (A11)</div><div class="val">'
      + planHtml + '</div></div>';
  }
  function campo(l, v) {
    return '<div class="campo"><div class="lab">' + UX42.escape(l) + '</div><div class="val">' + UX42.escape(v) + '</div></div>';
  }

  $('bn-f-texto').addEventListener('input', function () { B.filtros.texto = this.value.trim(); render(); });
  $('bn-f-proyecto').addEventListener('change', function () { B.filtros.proyecto = this.value; render(); });
  $('bn-f-tipo').addEventListener('change', function () { B.filtros.tipo = this.value; render(); });
  $('bn-f-estado').addEventListener('change', function () { B.filtros.estado = this.value; render(); });
  $('bn-b-limpiar').addEventListener('click', function () {
    B.filtros = { texto: '', proyecto: '', tipo: '', estado: '' };
    aplicarFiltrosURL(); render(); UX42.limpiarFiltros({ notificar: false }); UX42.toast('Filtros restablecidos.', 'info');
  });
  $('bn-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('realizacion_beneficios_f11', '#bn-tabla'); });

  /* ---------- wiring de la ventana flotante de detalle (v4.4) ---------- */
  UX42.qsa('[data-bn-cerrar]').forEach(function (b) { b.addEventListener('click', cerrarDetalle); });
  ovDetalle().addEventListener('click', function (e) { if (e.target === this) cerrarDetalle(); });

  UX42.aplicarFiltrosDesdeURL(function () { aplicarFiltrosURL(); render(); });

  /* Ola 2 · A11: cuando el bloque A11 registra mediciones, verifica o ajusta
     la atribución, la cartera principal se vuelve a cargar. */
  window.addEventListener('beneficios:recargar', function () { cargar(); });


  /* ============================================================
     v4.4 · Alta de beneficio — modal con validación y POST real
     El guardado NUNCA se simula: si el endpoint falla (404/405/400/
     red), el error real se muestra dentro del modal y este no se cierra.
     ============================================================ */
  var ALT = { ov: $('bn-ov-alta'), enviando: false, previo: null };

  function enfocablesAlta() {
    return UX42.qsa('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href]', ALT.ov)
      .filter(function (el) { return el.offsetParent !== null; });
  }
  function limpiarAlta() {
    var f = $('bn-form');
    if (f) f.reset();
    var msg = $('bn-form-msg');
    if (msg) { msg.className = 'frm-msg'; msg.innerHTML = ''; }
    UX42.qsa('#bn-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    /* fecha de hoy por defecto en los campos marcados con data-hoy */
    var h = new Date();
    var iso = h.getFullYear() + '-' + ('0' + (h.getMonth() + 1)).slice(-2) + '-' + ('0' + h.getDate()).slice(-2);
    UX42.qsa('#bn-form input[type=date][data-hoy]').forEach(function (i) { if (!i.value) i.value = iso; });
  }
  function abrirAlta() {
    limpiarAlta();
    ALT.previo = document.activeElement;
    ALT.ov.classList.add('show');
    document.documentElement.style.overflow = 'hidden';
    if (window.FormSel) {
      FormSel.rellenar($('bn-a-proyecto'), 'proyecto', { placeholder: '— Seleccione proyecto —' });
      FormSel.rellenar($('bn-a-dueno'), 'empleado', { placeholder: '— Seleccione persona —' });
    }
    setTimeout(function () {
      var f = document.querySelector('#bn-form input:not([type=hidden]):not([disabled]), #bn-form select:not([disabled]), #bn-form textarea:not([disabled])') || enfocablesAlta()[0];
      if (f) { try { f.focus(); } catch (e) {} }
    }, 40);
  }
  function cerrarAlta() {
    if (!ALT.ov) return;
    ALT.ov.classList.remove('show');
    ALT.enviando = false;
    document.documentElement.style.overflow = '';
    var btn = $('bn-b-guardar');
    if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
    if (ALT.previo && ALT.previo.focus) { try { ALT.previo.focus(); } catch (e) {} }
    ALT.previo = null;
  }
  function marcarFalla(campo, msg) {
    if (!campo) return;
    var cont = campo.closest ? campo.closest('.campo-frm') : null;
    if (!cont) return;
    cont.classList.add('falla');
    var e = cont.querySelector('.err');
    if (e) e.textContent = msg;
  }
  function mostrarErrorAlta(err) {
    var msg = $('bn-form-msg');
    var lista = [];
    if (err && err.datos && err.datos.errores) {
      var e = err.datos.errores;
      if (Array.isArray(e)) lista = e.map(String);
      else if (typeof e === 'object') Object.keys(e).forEach(function (k) { lista.push(k + ': ' + e[k]); });
      else lista = [String(e)];
    }
    if (!lista.length) {
      lista = [err && err.status
        ? 'El servidor respondió HTTP ' + err.status + ' y no confirmó el registro (no se guardó nada).'
        : 'No se pudo conectar con el servidor; el registro no se guardó.'];
    }
    msg.className = 'frm-msg bad';
    msg.innerHTML = '<strong>No se pudo registrar el beneficio.</strong><ul>'
      + lista.map(function (x) { return '<li>' + UX42.escape(x) + '</li>'; }).join('') + '</ul>';
    try { msg.scrollIntoView({ block: 'nearest' }); } catch (e2) {}
  }
  function postJSON(url, payload) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
        if (!r.ok) {
          var err = new Error('HTTP ' + r.status);
          err.status = r.status;
          err.datos = data;
          throw err;
        }
        return data || {};
      });
    });
  }
  function enviarAlta(ev) {
    if (ev) ev.preventDefault();
    if (ALT.enviando) return;
    UX42.qsa('#bn-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    var msg = $('bn-form-msg');
    msg.className = 'frm-msg'; msg.innerHTML = '';
    var payload = recolectarAlta();
    var errs = validarAlta(payload);
    if (errs.length) {
      errs.forEach(function (x) { marcarFalla(x.campo, x.msg); });
      try { errs[0].campo.focus(); } catch (e) {}
      return;
    }
    payload.actor = 'BRRD';
    var btn = $('bn-b-guardar');
    ALT.enviando = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Registrando…'; }
    postJSON('/api/beneficios', payload).then(function (d) {
      var reg = d['beneficio'] || d.registro || d.data || null;
      var folio = reg && (reg.id || reg.folio) ? (reg.id || reg.folio) : '';
      ALT.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
      cerrarAlta();
      UX42.toast('Beneficio registrado' + (folio ? ' con folio ' + folio : '') + '.', 'ok',
        { titulo: 'Cartera de beneficios F11' });
      if (Array.isArray(d.advertencias) && d.advertencias.length) {
        UX42.toast(d.advertencias.join(' '), 'info', { titulo: 'Observaciones del backend' });
      }
      cargar();
    }, function (err) {
      ALT.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
      mostrarErrorAlta(err);   /* el modal se queda abierto con el error real */
    });
  }

  $('bn-b-alta').addEventListener('click', abrirAlta);
  $('bn-b-cancelar').addEventListener('click', cerrarAlta);
  $('bn-b-cerrar-alta').addEventListener('click', cerrarAlta);
  $('bn-form').addEventListener('submit', enviarAlta);
  ALT.ov.addEventListener('click', function (e) { if (e.target === ALT.ov) cerrarAlta(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ALT.ov.classList.contains('show')) { e.preventDefault(); cerrarAlta(); }
  });


  /* ---------- lectura del formulario ---------- */
  function val(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }
  function empNombre(id) {
    var el = $(id); if (!el) return '';
    var op = (el.options && el.selectedIndex >= 0) ? el.options[el.selectedIndex] : null;
    if (op) {
      if (String(op.value || '') === '') return '';           /* opción vacía (placeholder) */
      return String(op.textContent).split(' — ')[0].trim();
    }
    return String(el.value || '').trim();
  }
  function numONull(v) { return v === '' ? null : Number(String(v).replace(',', '.')); }

  function recolectarAlta() {
    var metrica = val('bn-a-metrica');
    return {
      proyecto: val('bn-a-proyecto'),
      tipo: val('bn-a-tipo'),
      nombre_metrica: metrica,
      beneficio: metrica,
      linea_base: numONull(val('bn-a-linea-base')),
      meta: numONull(val('bn-a-meta')),
      unidad: val('bn-a-unidad'),
      fecha_compromiso: val('bn-a-fecha'),
      plan_medicion: val('bn-a-plan'),
      dueno_beneficio: empNombre('bn-a-dueno'),
      dueno_id: val('bn-a-dueno'),
      descripcion: val('bn-a-descripcion'),
      estado: val('bn-a-estado')
    };
  }
  function validarAlta(p) {
    var out = [];
    if (!p.proyecto) out.push({ campo: $('bn-a-proyecto'), msg: 'Seleccione el proyecto.' });
    if (!p.tipo) out.push({ campo: $('bn-a-tipo'), msg: 'Seleccione el tipo de beneficio.' });
    if (!p.nombre_metrica) out.push({ campo: $('bn-a-metrica'), msg: 'Indique la métrica del beneficio.' });
    if (p.linea_base === null || isNaN(p.linea_base)) out.push({ campo: $('bn-a-linea-base'), msg: 'Línea base numérica obligatoria.' });
    if (p.meta === null || isNaN(p.meta)) out.push({ campo: $('bn-a-meta'), msg: 'Meta numérica obligatoria.' });
    if (!p.fecha_compromiso) out.push({ campo: $('bn-a-fecha'), msg: 'Indique la fecha de materialización.' });
    if (!p.dueno_beneficio) out.push({ campo: $('bn-a-dueno'), msg: 'Seleccione la persona dueña del beneficio.' });
    return out;
  }

  function iniciar() { cargar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
