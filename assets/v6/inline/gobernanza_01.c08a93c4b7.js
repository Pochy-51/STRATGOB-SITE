/* V6.1 · ARQ-07: extraído de gobernanza (bloque inline) */

(function () {
  'use strict';

  var G = { proyectos: [], datos: null, sel: null, compuertaVista: null };
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- normalización defensiva (contrato backend-gobierno) ---------- */
  function compuertasDe(d) {
    return d.compuertas || (d.estado && d.estado.compuertas) || (d.lista_compuertas) || [];
  }
  function actualDe(d) {
    var c = d.compuerta_actual;
    if (c && typeof c === 'object') return c.codigo;
    if (typeof c === 'string') return c;
    var act = compuertasDe(d).filter(function (x) { return x.estado === 'actual'; })[0];
    return act ? act.codigo : null;
  }
  function evaluacionDe(d) { return d.evaluacion || {}; }
  function checklistDe(d) {
    var ev = evaluacionDe(d);
    if (ev.checklist) return ev.checklist;
    return d.checklist || {};
  }
  function umbralDe(d) {
    var u = d.umbral_aprobacion || d.umbral || (evaluacionDe(d) && evaluacionDe(d).umbral) || null;
    return u;
  }
  function condicionDe(d) {
    return d.condiciones_abiertas || d.condiciones || (evaluacionDe(d).condiciones_abiertas) || [];
  }
  function historialDe(d) { return d.historial || d.historial_decisiones || []; }
  function proyectoDe(d) { return d.proyecto || d.p || {}; }

  /* ============================================================
     P2 v4.4 · ESCRITURA: decisión de compuerta
     Endpoint real: POST /api/gobernanza/<proyecto>/decision
     ============================================================ */

  /* Catálogo documental de decisiones (master_v4.md §5.3 y
     formats_v4.md F12). El formulario muestra el significado. */
  var DECISIONES_CATALOGO = [
    { valor: 'Go', significado: 'Se autoriza el avance a la siguiente compuerta.' },
    { valor: 'Go condicionado', significado: 'Avanza con acciones comprometidas; si se incumplen, se detiene el avance.' },
    { valor: 'Hold', significado: 'Se suspende la decisión; la iniciativa permanece en la compuerta.' },
    { valor: 'Stop', significado: 'Se detiene la iniciativa y se libera la capacidad comprometida.' },
    { valor: 'Reciclar', significado: 'Se devuelve a la compuerta anterior para rehacer el entregable incompleto.' }
  ];
  var decisionSel = 'Go';

  /* POST con lectura del cuerpo JSON también en las respuestas de error:
     UX42.fetchJSON descarta el detalle de un 400, que aquí es necesario
     para mostrar los errores de validación del backend en el formulario. */
  function postJSON(url, payload) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.text().then(function (txt) {
        var data = null;
        if (txt) { try { data = JSON.parse(txt); } catch (e) { data = null; } }
        if (!r.ok) {
          var err = new Error('HTTP ' + r.status + ' · ' + url);
          err.status = r.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function erroresDeServidor(data, status) {
    if (data === null || data === undefined) {
      return ['El servidor respondió HTTP ' + (status || 'sin código') + ' sin detalle. La decisión no se registró.'];
    }
    var crudo = (data.errores !== undefined ? data.errores : data.error);
    var out = [];
    if (Array.isArray(crudo)) {
      out = crudo.map(function (x) { return typeof x === 'string' ? x : JSON.stringify(x); });
    } else if (crudo && typeof crudo === 'object') {
      Object.keys(crudo).forEach(function (k) {
        var v = crudo[k];
        out.push(k + ': ' + (Array.isArray(v) ? v.join(' ') : String(v)));
      });
    } else if (crudo) {
      out = [String(crudo)];
    }
    if (!out.length) {
      out = ['El servidor rechazó la solicitud (HTTP ' + (status || 'sin código') + ') sin detalle.'];
    }
    return out;
  }

  /* ---------- modal: Escape, clic en overlay, ✕, foco y trampa de Tab ---------- */
  var modalAbierto = null, focoPrevioModal = null;

  function enfocables(cont) {
    return UX42.qsa('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', cont)
      .filter(function (el) { return el.offsetParent !== null; });
  }
  function abrirModal(ov, primerCampo) {
    if (!ov) return;
    modalAbierto = ov;
    focoPrevioModal = document.activeElement;
    ov.classList.add('show');
    document.documentElement.style.overflow = 'hidden';
    var foco = primerCampo || enfocables(ov)[0];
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

  function ovDecision() { return $('gb-ov-decision'); }
  function cerrarDecision() { cerrarModal(ovDecision()); }

  function mostrarMsgDecision(lista) {
    var el = $('gb-d-msg');
    el.innerHTML = '<strong>No se pudo registrar:</strong><ul style="margin:5px 0 0 16px;padding:0">'
      + lista.map(function (x) { return '<li>' + UX42.escape(x) + '</li>'; }).join('')
      + '</ul>';
    el.classList.add('show');
    el.scrollIntoView({ block: 'nearest' });
  }

  function exigeCondiciones() { return decisionSel === 'Go condicionado' || decisionSel === 'Hold'; }
  function lineasCondiciones() {
    return String($('gb-d-condiciones').value || '').split(/\r?\n/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return !!s; });
  }
  function actualizarContadorFundamento() {
    var n = String($('gb-d-fundamento').value || '').trim().length;
    $('gb-d-fundamento-n').textContent = n;
    $('gb-d-fundamento-hint').classList.toggle('oblig', n > 0 && n < 15);
  }
  function actualizarCondCondiciones() {
    var exige = exigeCondiciones();
    $('gb-d-cond-req').style.display = exige ? '' : 'none';
    $('gb-d-cond-hint').classList.toggle('oblig', exige);
    $('gb-d-cond-hint').textContent = exige
      ? 'Obligatorio para «' + decisionSel + '»: escriba al menos una condición (una por línea).'
      : 'Opcional: una condición por línea. Obligatorio si la decisión es «Go condicionado» o «Hold».';
    $('gb-d-condiciones').setAttribute('aria-required', exige ? 'true' : 'false');
  }
  function marcarRadioDecision() {
    UX42.qsa('#gb-d-decision .radio-c').forEach(function (lab) {
      var inp = lab.querySelector('input');
      lab.classList.toggle('sel', !!(inp && inp.checked));
    });
  }
  function seleccionarDecision(valor) {
    decisionSel = valor;
    UX42.qsa('#gb-d-decision input[type=radio]').forEach(function (inp) {
      inp.checked = (inp.value === valor);
    });
    marcarRadioDecision();
    actualizarCondCondiciones();
  }
  function pintarDecisiones() {
    $('gb-d-decision').innerHTML = DECISIONES_CATALOGO.map(function (d) {
      return '<label class="radio-c' + (d.valor === decisionSel ? ' sel' : '') + '">'
        + '<input type="radio" name="gb-decision" value="' + UX42.escape(d.valor) + '"'
        + (d.valor === decisionSel ? ' checked' : '') + '>'
        + '<span><b>' + UX42.escape(d.valor) + '</b><small>' + UX42.escape(d.significado) + '</small></span>'
        + '</label>';
    }).join('');
    UX42.qsa('#gb-d-decision input[type=radio]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        if (!this.checked) return;
        decisionSel = this.value;
        marcarRadioDecision();
        actualizarCondCondiciones();
      });
    });
  }

  function actaSugerida() {
    var hist = historialDe(G.datos || {});
    var comp = $('gb-d-compuerta').value || actualDe(G.datos || {}) || 'G0';
    var n = (hist.length || 0) + 1;
    return 'ACT-' + new Date().getFullYear() + '-' + comp + '-' + ('000' + n).slice(-3);
  }
  function poblarCompuertasDecision() {
    var lista = compuertasDe(G.datos || {});
    var actual = actualDe(G.datos || {});
    var sel = $('gb-d-compuerta');
    if (!lista.length) {
      sel.innerHTML = '<option value="' + UX42.escape(actual || '') + '">'
        + UX42.escape(actual || '— sin catálogo de compuertas —') + '</option>';
    } else {
      sel.innerHTML = lista.map(function (c) {
        return '<option value="' + UX42.escape(c.codigo) + '">'
          + UX42.escape(c.codigo + ' · ' + (c.nombre || '')) + '</option>';
      }).join('');
      if (actual) sel.value = actual;
    }
    $('gb-d-compuerta-hint').textContent = actual
      ? 'Compuerta actual del proyecto: ' + actual + ' (puede registrar otra).'
      : 'El servicio no indicó la compuerta actual.';
  }

  function actualizarBotonDecision() {
    var b = $('gb-b-decision');
    if (!b) return;
    var lista = compuertasDe(G.datos || {});
    var listo = !!(G.sel && G.datos && lista.length);
    var cod = G.compuertaVista || actualDe(G.datos || {});
    var gate = lista.filter(function (x) { return x.codigo === cod; })[0] || null;
    /* exigible: una compuerta no exigible no admite decisiones nuevas. */
    var sinExigir = !!(gate && (gate.exigible === false ||
      normEstadoComp(gate.estado) === 'no-exigible'));
    b.disabled = !listo || sinExigir;
    b.title = sinExigir
      ? 'La compuerta ' + cod + ' no es exigible: no admite decisiones nuevas'
      : (listo
        ? 'Registrar una decisión de compuerta para ' + G.sel
        : 'Seleccione un proyecto (y espere su estado de gobernanza) para registrar una decisión');
  }

  function abrirDecision() {
    if (!G.sel || !G.datos) {
      UX42.toast('Seleccione un proyecto para registrar una decisión de compuerta.', 'warn', { titulo: 'Decisión de compuerta' });
      return;
    }
    var codGate = G.compuertaVista || actualDe(G.datos || {});
    var gateSel = compuertasDe(G.datos || {}).filter(function (x) { return x.codigo === codGate; })[0] || null;
    if (gateSel && (gateSel.exigible === false || normEstadoComp(gateSel.estado) === 'no-exigible')) {
      UX42.toast('La compuerta ' + codGate + ' no es exigible: no admite decisiones nuevas.', 'error', { titulo: 'Decisión de compuerta' });
      return;
    }
    $('gb-d-msg').classList.remove('show');
    $('gb-d-msg').innerHTML = '';
    poblarCompuertasDecision();
    seleccionarDecision('Go');
    $('gb-d-comite').value = 'CPO';
    $('gb-d-fundamento').value = '';
    $('gb-d-condiciones').value = '';
    $('gb-d-acta').value = actaSugerida();
    $('gb-d-estado').textContent = '';
    var p = proyectoDe(G.datos || {});
    $('gb-d-destino').textContent = 'Proyecto ' + (G.sel || '—') + (p.nombre ? ' · ' + p.nombre : '');
    actualizarContadorFundamento();
    actualizarCondCondiciones();
    abrirModal(ovDecision(), $('gb-d-compuerta'));
  }

  function validarDecision() {
    var errs = [];
    if (!$('gb-d-compuerta').value) errs.push('Compuerta: seleccione la compuerta a decidir.');
    var fund = String($('gb-d-fundamento').value || '').trim();
    if (fund.length < 15) errs.push('Fundamento: escriba al menos 15 caracteres (actual: ' + fund.length + ').');
    if (!$('gb-d-comite').value.trim()) errs.push('Comité: indique el comité que decide.');
    if (exigeCondiciones() && !lineasCondiciones().length) {
      errs.push('Condiciones: son obligatorias para la decisión «' + decisionSel + '».');
    }
    return errs;
  }

  var enviandoDecision = false;
  function enviarDecision() {
    if (enviandoDecision) return;
    var errs = validarDecision();
    if (errs.length) { mostrarMsgDecision(errs); return; }
    if (!G.sel) return;
    var comp = $('gb-d-compuerta').value;
    var payload = {
      compuerta: comp,
      decision: decisionSel,
      comite: $('gb-d-comite').value.trim(),
      fundamento: String($('gb-d-fundamento').value || '').trim(),
      condiciones: lineasCondiciones().map(function (desc) {
        return { descripcion: desc, responsable: '', fecha_verificacion: null };
      }),
      acta: $('gb-d-acta').value.trim()
    };
    var btn = $('gb-d-enviar');
    enviandoDecision = true;
    btn.disabled = true;
    btn.textContent = 'Registrando…';
    $('gb-d-msg').classList.remove('show');
    $('gb-d-estado').textContent = 'Enviando a /api/gobernanza/' + G.sel + '/decision…';

    postJSON('/api/gobernanza/' + encodeURIComponent(G.sel) + '/decision', payload).then(function (data) {
      if (!data || (data.ok !== true && !data.decision)) {
        var err = new Error('Respuesta sin confirmación de la decisión');
        err.status = 0;
        err.data = data;
        throw err;
      }
      var dec = data.decision || {};
      cerrarDecision();
      UX42.toast('Decisión «' + (dec.decision || payload.decision) + '» registrada en el servidor para '
        + comp + ' (acta ' + (dec.acta || payload.acta) + ').', 'ok', { titulo: 'Decisión de compuerta' });
      cargarDetalle(G.sel);
    }).catch(function (e) {
      mostrarMsgDecision(erroresDeServidor(e && e.data, e && e.status));
      UX42.toast('No se pudo registrar la decisión (HTTP ' + ((e && e.status) || 'sin respuesta') + '). El formulario sigue abierto.',
        'error', { titulo: 'Decisión de compuerta' });
    }).then(function () {
      enviandoDecision = false;
      btn.disabled = false;
      btn.textContent = 'Registrar decisión';
      $('gb-d-estado').textContent = '';
    });
  }

  /* ---------- wiring del flujo de decisión ---------- */
  pintarDecisiones();
  actualizarBotonDecision();
  $('gb-b-decision').addEventListener('click', abrirDecision);
  $('gb-d-enviar').addEventListener('click', enviarDecision);
  $('gb-d-fundamento').addEventListener('input', actualizarContadorFundamento);
  $('gb-d-compuerta').addEventListener('change', function () {
    var a = $('gb-d-acta');
    if (!a.value || /^ACT-\d{4}-G\d-\d{3}$/.test(a.value)) a.value = actaSugerida();
  });
  UX42.qsa('[data-gb-cerrar]').forEach(function (b) { b.addEventListener('click', cerrarDecision); });
  ovDecision().addEventListener('click', function (e) { if (e.target === this) cerrarDecision(); });

  function normEstadoComp(e) {
    var s = String(e || '').toLowerCase();
    if (s.indexOf('no_exigib') === 0 || s.indexOf('no exigib') === 0) return 'no-exigible';
    if (s.indexOf('complet') === 0 || s.indexOf('aprob') === 0) return 'completada';
    if (s.indexOf('actual') === 0 || s.indexOf('curso') > -1) return 'actual';
    return 'pendiente';
  }
  /* La decision puede llegar como texto o como objeto {decision, fecha, acta...}.
     Devuelve siempre una cadena corta y legible. */
  function normDecision(dec) {
    if (!dec) return '';
    if (typeof dec === 'string') return dec;
    if (typeof dec === 'object') {
      return dec.decision || dec.resultado || dec.tipo || dec.valor || '';
    }
    return String(dec);
  }
  function claseDecision(dec) {    var s = String(dec || '').toLowerCase();
    if (s === 'go' || s.indexOf('go cond') === 0) return s.indexOf('cond') > -1 ? 'b-warn' : 'b-ok';
    if (s.indexOf('hold') === 0) return 'b-hold';
    if (s.indexOf('stop') === 0) return 'b-bad';
    if (s.indexOf('reciclar') === 0) return 'b-neutral';
    if (s.indexOf('aprob') === 0) return 'b-ok';
    if (s.indexOf('condicion') === 0) return 'b-warn';
    if (s.indexOf('rechaz') === 0) return 'b-bad';
    return 'b-info';
  }
  function claseEntregable(estado) {
    var s = String(estado || '').toLowerCase();
    if (s.indexOf('complet') === 0) return 'ev-completo';
    if (s.indexOf('parcial') === 0) return 'ev-parcial';
    if (s.indexOf('ausente') === 0) return 'ev-ausente';
    return 'ev-pendiente';
  }

  /* ---------- carga ---------- */
  function cargarProyectos() {
    return UX42.fetchJSON('/api/portafolio').then(function (d) {
      G.proyectos = (d && d.proyectos) || [];
    }).catch(function () {
      G.proyectos = [];
    });
  }

  /* task-19: el comité que decide ya no se escribe a mano: se elige de la
     lista institucional que usa el modelo de gobierno (mismos nombres que
     backend/compuertas_data.py). El valor enviado al backend no cambia. */
  var COMITES_DECISION = [
    'CPO',
    'Comité de Arquitectura (ARB)',
    'Comité de Datos',
    'Ciberseguridad',
    'U08 Riesgos, Cumplimiento y Finanzas',
    'U02 Portafolio y Valor',
    'Director de la PLATAFORMA (U01)',
    'Consejo de Directores'
  ];
  function poblarComites() {
    var sel = $('gb-d-comite');
    if (!sel) return;
    var actual = String(sel.value || '').trim();
    var ops = COMITES_DECISION.slice();
    if (actual && ops.indexOf(actual) === -1) ops.unshift(actual);
    sel.innerHTML = ops.map(function (c) {
      return '<option value="' + UX42.escape(c) + '">' + UX42.escape(c) + '</option>';
    }).join('');
    sel.value = ops.indexOf('CPO') > -1 ? 'CPO' : ops[0];
  }

  function iniciarPantalla() {
    poblarComites();
    UX42.onReintentar($('gb-carga'), iniciarPantalla);
    $('gb-carga').classList.remove('ux-hidden');
    cargarProyectos().then(function () {
      var sel = $('gb-sel-proyecto');
      if (!G.proyectos.length) {
        /* degradación: permitir escribir el ID manualmente */
        sel.innerHTML = '<option value="">Seleccione un proyecto…</option>';
        UX42.toast('No se pudo cargar el catálogo de proyectos; puede usar ?proyecto=ID en la URL.', 'warn');
      } else {
        sel.innerHTML = G.proyectos.map(function (p) {
          return '<option value="' + UX42.escape(p.id) + '">' + UX42.escape(p.id + ' · ' + p.nombre) + '</option>';
        }).join('');
      }
      var inicial = UX42.getFiltro('proyecto', '') || (G.proyectos[0] ? G.proyectos[0].id : '');
      if (inicial) { seleccionar(inicial, false); }
      else { $('gb-carga').classList.add('ux-hidden'); }
    });
  }

  function seleccionar(id, actualizarURL) {
    G.sel = id;
    G.compuertaVista = null;
    if ($('gb-sel-proyecto')) $('gb-sel-proyecto').value = id;
    if (actualizarURL) UX42.setFiltro('proyecto', id, { reemplazar: true, notificar: false });
    cargarDetalle(id);
  }

  function cargarDetalle(id) {
    /* El estado del proyecto anterior deja de ser válido mientras se recarga:
       el botón de decisión se deshabilita hasta recibir el detalle nuevo. */
    G.datos = null;
    actualizarBotonDecision();
    $('gb-contenido').classList.remove('ux-hidden');
    $('gb-detalle').classList.add('ux-hidden');
    $('gb-error-detalle').classList.add('ux-hidden');
    $('gb-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('gb-carga'), function () { cargarDetalle(id); });

    UX42.fetchJSON('/api/gobernanza/' + encodeURIComponent(id)).then(function (d) {
      G.datos = d || {};
      $('gb-carga').classList.add('ux-hidden');
      $('gb-detalle').classList.remove('ux-hidden');
      renderTodo();
      actualizarBotonDecision();
    }).catch(function (e) {
      console.error(e);
      $('gb-carga').classList.add('ux-hidden');
      $('gb-error-detalle').classList.remove('ux-hidden');
      UX42.error($('gb-error-detalle'), 'No se pudo cargar la gobernanza del proyecto ' + id,
        'El servicio /api/gobernanza/' + id + ' no respondió (' + (e.status || e.message) + '). '
          + 'Verifique que el proyecto exista y que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Ver portafolio', href: 'portafolio' }]);
      UX42.toast('No se pudo cargar la gobernanza de ' + id + '.', 'error');
      actualizarBotonDecision();
    });
  }

  /* ---------- render ---------- */
  function renderTodo() {
    var d = G.datos || {};
    var p = proyectoDe(d);
    var ev = evaluacionDe(d);
    var actual = actualDe(d);

    /* cabecera */
    $('gb-cabecera').innerHTML =
      '<span><strong>' + UX42.escape(p.id || G.sel || '—') + '</strong> · ' + UX42.escape(p.nombre || '') + '</span>'
      + (p.estado ? '<span class="badge b-info">' + UX42.escape(p.estado) + '</span>' : '')
      + (p.avance !== undefined ? '<span class="badge b-neutral">Avance ' + Math.round(UX42.num(p.avance) * 100) + '%</span>' : '')
      + (p.pm ? '<span class="ux-small ux-muted">PM: ' + UX42.escape(p.pm) + '</span>' : '')
      + (p.patrocinador ? '<span class="ux-small ux-muted">Patrocinador: ' + UX42.escape(p.patrocinador) + '</span>' : '');

    pintarKPIs(d);
    pintarCompuertas(d, actual);
    pintarChecklist(d, actual);
    pintarUmbral(d, p);
    pintarCondiciones(d);
    pintarHistorial(d);

    /* recomendación */
    var rec = ev.recomendacion || (ev.puede_go === true ? 'Go' : (ev.puede_go === false ? 'Hold' : '—'));
    var puede = ev.puede_go;
    $('gb-recomendacion').innerHTML = '<span class="badge ' + claseDecision(rec) + '">' + UX42.escape(rec) + '</span>'
      + (puede === false ? ' <span class="ux-small" style="color:var(--ban-4);font-weight:700">no puede avanzar todavía</span>'
        : (puede === true ? ' <span class="ux-small" style="color:#166534;font-weight:700">apto para avanzar</span>' : ''));
  }

  function pintarKPIs(d) {
    var ev = evaluacionDe(d);
    var res = ev.resumen || (checklistDe(d) && checklistDe(d).resumen) || {};
    var bloq = ev.bloqueantes || [];
    var conds = condicionDe(d);
    var abiertas = conds.filter(function (c) { return String(c.estado || 'Abierta').toLowerCase().indexOf('cerr') !== 0; });
    var vencidas = conds.filter(function (c) { return c.vencida; });

    var items = [
      { v: (res.entregables !== undefined ? res.entregables : '—'), l: 'Entregables obligatorios', c: '' },
      { v: (res.completos !== undefined ? res.completos : '—'), l: 'Completos', c: 'k-ok' },
      { v: (res.ausentes !== undefined ? res.ausentes : '—'), l: 'Ausentes', c: 'k-bad' },
      { v: bloq.length, l: 'Bloqueantes de compuerta', c: bloq.length ? 'k-bad' : 'k-ok' },
      { v: abiertas.length + (vencidas.length ? ' (' + vencidas.length + ' venc.)' : ''), l: 'Condiciones abiertas', c: vencidas.length ? 'k-bad' : 'k-warn' }
    ];
    $('gb-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi ' + it.c + '"><div class="v">' + it.v + '</div><div class="l">' + it.l + '</div></div>';
    }).join('');
  }

  function pintarCompuertas(d, actual) {
    var lista = compuertasDe(d);
    var cont = $('gb-compuertas');
    if (!lista.length) {
      cont.innerHTML = '<div class="ux-empty">El servicio no devolvió la lista de compuertas.</div>';
      $('gb-comp-actual').textContent = '';
      return;
    }
    var vista = G.compuertaVista || actual;
    cont.innerHTML = lista.map(function (c) {
      var est = normEstadoComp(c.estado);
      var sinExigir = c.exigible === false || c.exigible === 'false' ||
        c.exigible === 0 || est === 'no-exigible';
      var icono = est === 'completada' ? '✔' : (est === 'actual' ? '●' : c.codigo);
      var decTxt = normDecision(c.decision);
      var dec = decTxt ? '<span class="badge ' + claseDecision(decTxt) + '" style="margin-top:4px">' + UX42.escape(decTxt) + '</span>' : '';
      var detalle = sinExigir
        ? 'No exigible'
        : (est === 'completada' ? 'Completada' : (est === 'actual' ? 'Compuerta actual' : 'Pendiente'));
      return '<div class="comp-step ' + est + (vista === c.codigo ? ' sel' : '') + '" data-cod="' + UX42.escape(c.codigo) + '" title="' + UX42.escape((c.nombre || '') + (sinExigir ? ' · no exigible: no exige avance ni admite decisiones nuevas' : '')) + '">'
        + '<div class="barra"></div>'
        + '<div class="comp-dot">' + UX42.escape(icono) + '</div>'
        + '<div class="comp-nom">' + UX42.escape(c.codigo) + ' · ' + UX42.escape(c.nombre || '') + '</div>'
        + '<div class="comp-det">' + UX42.escape(detalle) + '</div>'
        + '<div style="text-align:center">' + dec + '</div>'
        + '</div>';
    }).join('');

    UX42.qsa('#gb-compuertas .comp-step').forEach(function (el) {
      el.addEventListener('click', function () {
        G.compuertaVista = el.getAttribute('data-cod');
        pintarCompuertas(G.datos, actual);
        pintarChecklist(G.datos, actual);
        actualizarBotonDecision();
      });
    });

    var actualObj = lista.filter(function (x) { return x.codigo === actual; })[0];
    $('gb-comp-actual').textContent = actual
      ? 'Compuerta actual: ' + actual + (actualObj && actualObj.nombre ? ' · ' + actualObj.nombre : '')
      : 'No se pudo determinar la compuerta actual';
  }

  function pintarChecklist(d, actual) {
    var lista = compuertasDe(d);
    var cod = G.compuertaVista || actual;
    var ck = checklistDe(d);
    var items = ck.entregables_obligatorios || ck.items || ck.entregables || [];
    var res = ck.resumen || evaluacionDe(d).resumen || {};
    var comp = lista.filter(function (x) { return x.codigo === cod; })[0] || {};

    $('gb-titulo-checklist').textContent = 'Checklist de entregables — ' + (cod || 'compuerta actual');
    $('gb-resumen-checklist').textContent =
      (res.completos !== undefined ? res.completos + ' completos · ' + (res.parciales || 0) + ' parciales · ' + (res.ausentes || 0) + ' ausentes' : '');

    var info = '';
    if (comp.nombre || comp.aprueba || comp.criterio_salida || comp.proposito) {
      info = '<div class="campos" style="margin-bottom:10px">'
        + (comp.proposito ? '<div class="campo"><div class="lab">Propósito</div><div class="val">' + UX42.escape(comp.proposito) + '</div></div>' : '')
        + (comp.criterio_salida ? '<div class="campo"><div class="lab">Criterio de salida</div><div class="val">' + UX42.escape(comp.criterio_salida) + '</div></div>' : '')
        + '<div class="ux-row">'
        + (comp.aprueba ? '<span class="badge b-info">Aprueba: ' + UX42.escape(comp.aprueba) + '</span>' : '')
        + (comp.sla_dias !== undefined ? '<span class="badge b-neutral">SLA ' + UX42.escape(comp.sla_dias) + ' días</span>' : '')
        + (normDecision(comp.decision) ? '<span class="badge ' + claseDecision(normDecision(comp.decision)) + '">' + UX42.escape(normDecision(comp.decision)) + '</span>' : '')
        + '</div></div>';
    }
    $('gb-compuerta-info').innerHTML = info;

    var tb = UX42.qs('#gb-tabla-checklist tbody');
    if (!items.length) {
      tb.innerHTML = '<tr><td colspan="6"><div class="ux-empty">No hay checklist de entregables disponible para esta compuerta.</div></td></tr>';
      return;
    }
    tb.innerHTML = items.map(function (it, i) {
      var estado = it.estado || 'Pendiente';
      var esBloq = (it.bloqueante !== undefined) ? !!it.bloqueante : String(estado).toLowerCase().indexOf('ausente') === 0;
      return '<tr class="' + (esBloq ? 'bloq-row' : '') + '">'
        + '<td><strong>' + UX42.escape(it.entregable || '—') + '</strong>' + (esBloq ? '<span class="marca-bloq">BLOQUEANTE</span>' : '') + '</td>'
        + '<td>' + UX42.escape(it.version || '—') + '</td>'
        + '<td><span class="ev-estado ' + claseEntregable(estado) + '">' + UX42.escape(estado) + '</span></td>'
        + '<td class="ux-small">' + UX42.escape(it.causa || it.observacion || '—') + '</td>'
        + '<td class="ux-small">' + UX42.escape(it.evidencia || '—') + '</td>'
        + '<td class="ux-small">' + UX42.escape(it.responsable || '—') + '</td>'
        + '</tr>';
    }).join('');
  }

  function pintarUmbral(d, p) {
    var u = umbralDe(d);
    var el = $('gb-umbral');
    if (!u) {
      el.innerHTML = '<span class="ux-muted ux-small">El servicio no devolvió umbral de aprobación.</span>';
      $('gb-umbral-nota').textContent = '';
      return;
    }
    var apr = u.aprueba || u.aprobador || '';
    var aprobadores = u.aprobadores || [];
    var monto = (u.monto !== undefined && u.monto !== null) ? u.monto : p.presupuesto;

    el.innerHTML = '<div class="ruta">Ruta ' + UX42.escape(u.ruta || u.instancia || '—') + '</div>'
      + '<div class="apr">Aprueba: <strong>' + UX42.escape(apr || '—') + '</strong></div>'
      + (aprobadores.length ? '<div class="aprobadores">' + aprobadores.map(function (a) {
          return '<span class="badge b-info">' + UX42.escape(a) + '</span>';
        }).join('') + '</div>' : '')
      + '<div class="monto" style="margin-top:8px">Monto del proyecto: <strong>' + UX42.fmtMM(monto) + '</strong>'
      + (u.monto_min !== undefined || u.monto_max !== undefined
          ? ' · rango: ' + UX42.fmtMM(u.monto_min || 0) + (u.monto_max ? ' – ' + UX42.fmtMM(u.monto_max) : ' o más')
          : '') + '</div>'
      + (u.documentacion_minima ? '<div class="doc"><strong>Documentación mínima:</strong> ' + UX42.escape(u.documentacion_minima) + '</div>' : '');

    $('gb-umbral-nota').textContent = u.fuente ? 'Fuente: ' + u.fuente : '';
  }

  function pintarCondiciones(d) {
    var conds = condicionDe(d) || [];
    var cont = $('gb-condiciones');
    $('gb-n-condiciones').textContent = conds.length + ' condición(es)';
    if (!conds.length) {
      cont.innerHTML = '<div class="ux-empty" style="padding:14px">No hay condiciones abiertas para este proyecto.</div>';
      return;
    }
    cont.innerHTML = conds.map(function (c) {
      var cerrada = String(c.estado || '').toLowerCase().indexOf('cerr') === 0;
      return '<div class="cond-item' + (c.vencida && !cerrada ? ' vencida' : '') + '">'
        + '<div class="cab"><span class="id">' + UX42.escape(c.id || '—') + '</span>'
        + '<span class="badge ' + (cerrada ? 'b-ok' : (c.vencida ? 'b-bad' : 'b-warn')) + '">'
        + UX42.escape(c.vencida && !cerrada ? 'Vencida' : (c.estado || 'Abierta')) + '</span></div>'
        + '<div>' + UX42.escape(c.descripcion || '—') + '</div>'
        + '<div class="ux-row" style="margin-top:5px;gap:10px">'
        + (c.responsable ? '<span class="ux-small ux-muted">Responsable: <strong style="color:var(--text)">' + UX42.escape(c.responsable) + '</strong></span>' : '')
        + (c.fecha_verificacion ? '<span class="ux-small ux-muted">Verificación: ' + UX42.fmtFecha(c.fecha_verificacion) + '</span>' : '')
        + (c.compuerta ? '<span class="badge b-info">' + UX42.escape(c.compuerta) + '</span>' : '')
        + (c.acta ? '<span class="ux-small ux-muted">Acta: ' + UX42.escape(c.acta) + '</span>' : '')
        + '</div></div>';
    }).join('');
  }

  function pintarHistorial(d) {
    var hist = historialDe(d) || [];
    var tb = UX42.qs('#gb-tabla-historial tbody');
    $('gb-n-historial').textContent = hist.length + ' decisión(es)';
    if (!hist.length) {
      tb.innerHTML = '<tr><td colspan="8"><div class="ux-empty">Sin historial de decisiones registrado.</div></td></tr>';
      return;
    }
    var orden = hist.slice().sort(function (a, b) { return String(b.fecha || '').localeCompare(String(a.fecha || '')); });
    tb.innerHTML = orden.map(function (h) {
      var conds = Array.isArray(h.condiciones) ? h.condiciones : (h.condiciones ? [h.condiciones] : []);
      return '<tr>'
        + '<td>' + UX42.fmtFecha(h.fecha) + '</td>'
        + '<td class="ux-small">' + UX42.escape(h.acta || '—') + '</td>'
        + '<td><strong>' + UX42.escape(h.compuerta || '—') + '</strong>' + (h.compuerta_nombre ? '<br><span class="ux-small ux-muted">' + UX42.escape(h.compuerta_nombre) + '</span>' : '') + '</td>'
        + '<td><span class="badge ' + claseDecision(h.decision) + '">' + UX42.escape(h.decision || '—') + '</span></td>'
        + '<td class="ux-small">' + UX42.escape(h.comite || '—') + '</td>'
        + '<td class="ux-small" style="max-width:280px">' + UX42.escape(h.fundamento || '—') + '</td>'
        + '<td class="ux-small">' + (conds.length ? conds.map(function (c) { return UX42.escape(typeof c === 'string' ? c : (c.descripcion || '')); }).join('; ') : '—') + '</td>'
        + '<td class="ux-small">' + UX42.escape(h.umbral_aplicado || '—') + '</td>'
        + '</tr>';
    }).join('');
  }

  /* ---------- eventos ---------- */
  $('gb-sel-proyecto').addEventListener('change', function () { if (this.value) seleccionar(this.value, true); });
  $('gb-b-recargar').addEventListener('click', function () { if (G.sel) cargarDetalle(G.sel); });
  $('gb-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('historial_compuertas_' + (G.sel || 'proyecto'), '#gb-tabla-historial'); });
  UX42.aplicarFiltrosDesdeURL(function () {
    var id = UX42.getFiltro('proyecto', '');
    if (id) seleccionar(id, false);
  });

  /* El botón de tema lo inyecta assets/shell.js en la barra superior y persiste
     en la clave unificada gestion_tema; esta vista no duplica el toggle heredado. */
  function iniciar() { iniciarPantalla(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
