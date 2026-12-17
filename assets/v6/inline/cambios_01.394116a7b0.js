/* V6.1 · ARQ-07: extraído de cambios (bloque inline) */

(function () {
  'use strict';

  var C = { kpis: {}, cambios: [], filtros: { texto: '', proyecto: '', estado: '', decision: '', tipo: '' }, sel: null };
  var $ = function (id) { return document.getElementById(id); };

  function normDecision(d) {
    var s = String(d || '').toLowerCase();
    if (s.indexOf('aprob') === 0) return 'Aprobado';
    if (s.indexOf('rech') === 0 || s.indexOf('negad') === 0) return 'Rechazado';
    if (s.indexOf('difer') === 0 || s.indexOf('posterg') === 0) return 'Diferido';
    if (s.indexOf('pend') === 0 || s.indexOf('en revisi') === 0 || s.indexOf('en espera') === 0) return 'Pendiente';
    return d ? String(d) : 'Pendiente';
  }
  function claseDecision(d) {
    return { Aprobado: 'b-aprob', Rechazado: 'b-rech', Diferido: 'b-diferido', Pendiente: 'b-pend' }[normDecision(d)] || 'b-info';
  }
  function claseEstado(e) {
    var s = String(e || '').toLowerCase();
    if (s.indexOf('aprob') === 0) return 'b-aprob';
    if (s.indexOf('rech') === 0) return 'b-rech';
    if (s.indexOf('difer') === 0) return 'b-diferido';
    if (s.indexOf('pend') === 0 || s.indexOf('revision') > -1) return 'b-pend';
    return 'b-info';
  }
  function costo(c) { return UX42.num(c.impacto_costo !== undefined ? c.impacto_costo : c.costo); }
  function plazo(c) { return UX42.num(c.impacto_plazo_dias !== undefined ? c.impacto_plazo_dias : (c.impacto_dias !== undefined ? c.impacto_dias : c.dias)); }
  function tipos(c) {
    var t = c.tipo_cambio || c.tipo || '';
    if (Array.isArray(t)) return t;
    if (typeof t === 'string') return t.split(/[,;\/]/).map(function (x) { return x.trim(); }).filter(Boolean);
    return [];
  }
  function conds(c) {
    var x = c.condiciones;
    if (Array.isArray(x)) return x;
    if (typeof x === 'string' && x.trim()) return [x];
    return [];
  }

  /* ============================================================
     P2 v4.4 · ESCRITURA: alta rápida de RFC (F07)
     El backend v4.4 expone /api/cambios solo en GET. Se intenta POST
     y, si el endpoint no existe (404/405), el alta se hace SOLO en
     memoria: el toast avisa "modo de demostración, no persiste". Nunca se afirma
     una persistencia que no ocurrió.
     ============================================================ */

  var TIPOS_CAMBIO = ['Alcance', 'Plazo', 'Costo', 'Calidad', 'Arquitectura', 'Regulatorio'];
  var RECOMENDACIONES_PM = ['Aprobar', 'Aprobar con condiciones', 'Rechazar', 'Diferir'];

  var enviandoRfc = false;
  var modalAbierto = null, focoPrevioModal = null;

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
      return ['El servidor respondió HTTP ' + (status || 'sin código') + ' sin detalle. La RFC no se registró.'];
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

  function ovNuevaRfc() { return $('cb-ov-nueva'); }
  function cerrarNuevaRfc() { cerrarModal(ovNuevaRfc()); }

  /* v4.4 · Detalle en ventana flotante: reutiliza el mismo ayudante de
     modales (Escape, overlay, ✕, foco y trampa de Tab) del alta de RFC. */
  function ovDetalle() { return $('cb-ov-detalle'); }
  function cerrarDetalle() { cerrarModal(ovDetalle()); }
  function abrirDetalle(c) {
    if (!c) return;
    pintarDetalle(c);
    abrirModal(ovDetalle());
  }

  function mostrarMsgRfc(lista) {
    var el = $('cb-n-msg');
    el.innerHTML = '<strong>No se pudo registrar:</strong><ul style="margin:5px 0 0 16px;padding:0">'
      + lista.map(function (x) { return '<li>' + UX42.escape(x) + '</li>'; }).join('')
      + '</ul>';
    el.classList.add('show');
    el.scrollIntoView({ block: 'nearest' });
  }

  function actualizarBotonNueva() {
    var b = $('cb-b-nueva');
    if (!b) return;
    var listo = !!(C.cambios && C.cambios.length);
    b.disabled = !listo;
    b.title = listo
      ? 'Dar de alta una RFC nueva en el registro'
      : 'Cargue el registro de RFC para dar de alta';
  }

  function poblarProyectosRfc() {
    var proys = {};
    C.cambios.forEach(function (c) {
      if (c.proyecto && !proys[c.proyecto]) proys[c.proyecto] = c.proyecto_nombre || c.proyecto;
    });
    var ids = Object.keys(proys).sort();
    $('cb-n-proyecto').innerHTML = ids.map(function (id) {
      return '<option value="' + UX42.escape(id) + '">' + UX42.escape(proys[id] + ' · ' + id) + '</option>';
    }).join('');
    var pref = (C.filtros.proyecto && proys[C.filtros.proyecto]) ? C.filtros.proyecto : (ids[0] || '');
    $('cb-n-proyecto').value = pref;
    return { proys: proys, ids: ids };
  }

  function pintarTiposRfc() {
    $('cb-n-tipos').innerHTML = TIPOS_CAMBIO.map(function (t) {
      return '<label class="chk"><input type="checkbox" name="cb-tipo" value="' + UX42.escape(t) + '">'
        + '<span>' + UX42.escape(t) + '</span></label>';
    }).join('');
    UX42.qsa('#cb-n-tipos input[type=checkbox]').forEach(function (chk) {
      chk.addEventListener('change', function () {
        var lab = chk.parentNode;
        if (lab && lab.classList) lab.classList.toggle('sel', chk.checked);
      });
    });
  }
  function tiposMarcados() {
    return UX42.qsa('#cb-n-tipos input[type=checkbox]').filter(function (c) { return c.checked; })
      .map(function (c) { return c.value; });
  }
  function marcarTiposSeleccionados(lista) {
    UX42.qsa('#cb-n-tipos input[type=checkbox]').forEach(function (c) {
      c.checked = lista.indexOf(c.value) > -1;
      if (c.parentNode && c.parentNode.classList) c.parentNode.classList.toggle('sel', c.checked);
    });
  }

  function poblarRecomendacionesRfc() {
    $('cb-n-recomendacion').innerHTML = RECOMENDACIONES_PM.map(function (x) {
      return '<option value="' + UX42.escape(x) + '">' + UX42.escape(x) + '</option>';
    }).join('');
    $('cb-n-recomendacion').value = 'Aprobar con condiciones';
  }

  function actualizarContadorDescripcionRfc() {
    var n = String($('cb-n-descripcion').value || '').trim().length;
    $('cb-n-desc-n').textContent = n;
    $('cb-n-desc-hint').classList.toggle('oblig', n > 0 && n < 150);
  }
  function actualizarFormatoCosto() {
    var v = $('cb-n-costo').value;
    $('cb-n-costo-fmt').textContent = (v === '' ? 'RD$0' : UX42.fmtRD(UX42.num(v)));
  }

  function abrirNuevaRfc() {
    if (!C.cambios.length) {
      UX42.toast('No hay datos de RFC cargados para dar de alta.', 'warn', { titulo: 'Alta de RFC' });
      return;
    }
    $('cb-n-msg').classList.remove('show');
    $('cb-n-msg').innerHTML = '';
    var proy = poblarProyectosRfc();
    if (!proy.ids.length) {
      UX42.toast('El registro cargado no trae proyectos; no es posible dar el alta.', 'warn', { titulo: 'Alta de RFC' });
      return;
    }
    pintarTiposRfc();
    poblarRecomendacionesRfc();
    marcarTiposSeleccionados([]);
    $('cb-n-descripcion').value = '';
    $('cb-n-justificacion').value = '';
    $('cb-n-plazo').value = 0;
    $('cb-n-costo').value = 0;
    $('cb-n-estado').textContent = '';
    actualizarContadorDescripcionRfc();
    actualizarFormatoCosto();
    abrirModal(ovNuevaRfc(), $('cb-n-proyecto'));
  }

  function validarRfc() {
    var errs = [];
    if (!$('cb-n-proyecto').value) errs.push('Proyecto: seleccione un proyecto del registro cargado.');
    if (!tiposMarcados().length) errs.push('Tipo de cambio: marque al menos un tipo.');
    var desc = String($('cb-n-descripcion').value || '').trim();
    if (desc.length < 150) errs.push('Descripción del cambio: mínimo 150 caracteres (actual: ' + desc.length + ').');
    if (!String($('cb-n-justificacion').value || '').trim()) errs.push('Justificación: obligatoria (consecuencia de no hacer el cambio).');
    var plazo = String($('cb-n-plazo').value || '').trim();
    if (plazo === '' || !/^-?\d+$/.test(plazo)) errs.push('Impacto en plazo: entero en días (puede ser negativo).');
    var costo = String($('cb-n-costo').value || '').trim();
    if (costo === '' || isNaN(Number(costo))) errs.push('Impacto en costo: valor numérico en RD$ (puede ser negativo).');
    if (!$('cb-n-recomendacion').value) errs.push('Recomendación del PM: seleccione una opción.');
    var alc = String($('cb-n-alcance').value || '').trim();
    if (!alc) errs.push('Impacto en alcance: obligatorio.');
    var rie = String($('cb-n-riesgo').value || '').trim();
    if (!rie) {
      errs.push('Impacto en riesgo y calidad: obligatorio.');
    } else if (rie.toLowerCase().replace(/\s/g, '') === 'sinimpacto') {
      errs.push('Impacto en riesgo y calidad: no se admite «sin impacto» sin sustento.');
    }
    var alts = String($('cb-n-alternativas').value || '')
      .split('\n').map(function (x) { return x.trim(); })
      .filter(function (x) { return x.length > 0; });
    if (alts.length < 2) {
      errs.push('Alternativas consideradas: mínimo dos, una por línea (actual: ' + alts.length + ').');
    } else if (!alts.some(function (a) { return a.toLowerCase().indexOf('no aprobar') >= 0; })) {
      errs.push('Alternativas consideradas: debe incluir la alternativa «No aprobar el cambio».');
    }
    return errs;
  }

  function datosRfcFormulario() {
    var proyecto = $('cb-n-proyecto').value;
    var nombre = proyecto;
    UX42.qsa('#cb-n-proyecto option').forEach(function (o) {
      if (o.value === proyecto) nombre = o.textContent.replace(/\s+·\s+[^·]*$/, '');
    });
    return {
      proyecto: proyecto,
      proyecto_nombre: nombre,
      tipos: tiposMarcados(),
      descripcion: String($('cb-n-descripcion').value || '').trim(),
      justificacion: String($('cb-n-justificacion').value || '').trim(),
      plazo: parseInt($('cb-n-plazo').value, 10),
      costo: Number($('cb-n-costo').value),
      recomendacion: $('cb-n-recomendacion').value,
      alcance: String($('cb-n-alcance').value || '').trim(),
      riesgo: String($('cb-n-riesgo').value || '').trim(),
      alternativas: String($('cb-n-alternativas').value || '')
        .split('\n').map(function (x) { return x.trim(); })
        .filter(function (x) { return x.length > 0; })
    };
  }

  function nuevoIdLocalRfc() {
    var n = 1;
    C.cambios.forEach(function (c) {
      var m = String(c.id || c.rfc || '').match(/LOCAL-(\d+)/);
      if (m) n = Math.max(n, parseInt(m[1], 10) + 1);
    });
    return 'RFC-LOCAL-' + ('000' + n).slice(-3);
  }

  function crearRfcLocal(d) {
    return {
      id: nuevoIdLocalRfc(),
      proyecto: d.proyecto,
      proyecto_nombre: d.proyecto_nombre,
      tipo_cambio: d.tipos.slice(),
      descripcion: d.descripcion,
      justificacion: d.justificacion,
      impacto_alcance: '',
      impacto_plazo_dias: d.plazo,
      impacto_plazo_semanas: Math.round(d.plazo / 7 * 10) / 10,
      impacto_costo: d.costo,
      impacto_riesgo: '',
      alternativas: [],
      condiciones: [],
      recomendacion_pm: d.recomendacion,
      decision_ccb: '',
      estado: 'En CCB',
      solicitante: '',
      fecha_solicitud: new Date().toISOString().slice(0, 10),
      dias_en_ccb: 0,
      origen: 'alta_rapida_ui_local',
      __i: C.cambios.length
    };
  }

  function agregarRfcLocal(d) {
    var rfc = crearRfcLocal(d);
    C.cambios.push(rfc);
    /* Los KPI del servidor dejan de cuadrar tras un alta local: se
       recalculan desde la vista para no mostrar cifras engañosas. */
    C.kpis = {};
    C.filtros = { texto: '', proyecto: '', estado: '', decision: '', tipo: '' };
    UX42.limpiarFiltros({ notificar: false });
    poblarSelectores();
    pintarKPIs();
    $('cb-total-rfc').textContent = C.cambios.length + ' RFC';
    C.sel = rfc.__i;
    render();
    actualizarBotonNueva();
    return rfc;
  }

  function guardarRfc() {
    if (enviandoRfc) return;
    var errs = validarRfc();
    if (errs.length) { mostrarMsgRfc(errs); return; }
    var datos = datosRfcFormulario();
    var payload = {
      proyecto: datos.proyecto,
      tipo_cambio: datos.tipos,
      descripcion: datos.descripcion,
      justificacion: datos.justificacion,
      impacto_plazo_dias: datos.plazo,
      impacto_costo: datos.costo,
      recomendacion_pm: datos.recomendacion,
      impacto_alcance: datos.alcance,
      impacto_riesgo: datos.riesgo,
      alternativas: datos.alternativas
    };
    var btn = $('cb-n-guardar');
    enviandoRfc = true;
    btn.disabled = true;
    btn.textContent = 'Registrando…';
    $('cb-n-msg').classList.remove('show');
    $('cb-n-estado').textContent = 'Intentando POST /api/cambios…';

    postJSON('/api/cambios', payload).then(function (data) {
      if (!data || (data.ok !== true && !data.rfc && !data.cambio && !data.registro)) {
        var err = new Error('Respuesta sin confirmación del alta');
        err.status = 0;
        err.data = data;
        throw err;
      }
      var registrada = data.rfc || data.cambio || data.registro || {};
      cerrarNuevaRfc();
      UX42.toast('RFC registrada en el servidor' + (registrada.id ? ' (' + registrada.id + ')' : '') + '.',
        'ok', { titulo: 'Alta de RFC' });
      cargar();
    }).catch(function (e) {
      var st = e && e.status;
      if (st === 404 || st === 405) {
        /* El endpoint POST no existe: alta local honesta. */
        agregarRfcLocal(datos);
        cerrarNuevaRfc();
        UX42.toast('RFC añadida a la vista (modo de demostración, no persiste).', 'warn', { titulo: 'Alta local — modo de demostración' });
        return;
      }
      if (st === 400 || st === 422) {
        mostrarMsgRfc(erroresDeServidor(e && e.data, st));
      } else if (st === 0) {
        mostrarMsgRfc(['El servidor respondió sin confirmar el alta; la RFC NO se guardó.']);
        UX42.toast('El alta no se completó; no se simuló persistencia.', 'error', { titulo: 'Alta de RFC' });
      } else {
        mostrarMsgRfc(['No se pudo registrar en el servidor (HTTP ' + (st || 'sin respuesta') + '). La RFC NO se guardó.']);
        UX42.toast('El alta no se completó; no se simuló persistencia.', 'error', { titulo: 'Alta de RFC' });
      }
    }).then(function () {
      enviandoRfc = false;
      btn.disabled = false;
      btn.textContent = 'Registrar RFC';
      if ($('cb-n-estado').textContent.indexOf('Intentando') === 0) $('cb-n-estado').textContent = '';
    });
  }

  /* ---------- wiring del alta rápida ---------- */
  actualizarBotonNueva();
  $('cb-b-nueva').addEventListener('click', abrirNuevaRfc);
  $('cb-n-guardar').addEventListener('click', guardarRfc);
  $('cb-n-descripcion').addEventListener('input', actualizarContadorDescripcionRfc);
  $('cb-n-costo').addEventListener('input', actualizarFormatoCosto);
  UX42.qsa('[data-cb-cerrar]').forEach(function (b) { b.addEventListener('click', cerrarNuevaRfc); });
  ovNuevaRfc().addEventListener('click', function (e) { if (e.target === this) cerrarNuevaRfc(); });

  /* ---------- wiring de la ventana flotante de detalle (v4.4) ---------- */
  UX42.qsa('[data-cb-det-cerrar]').forEach(function (b) { b.addEventListener('click', cerrarDetalle); });
  ovDetalle().addEventListener('click', function (e) { if (e.target === this) cerrarDetalle(); });


  /* ============================================================
     P4.2 v4.4 · Edición y cierre de la RFC (PATCH /api/cambios/<id>)
     El selector de estado se pinta con `estados`/`transiciones` del servidor;
     mientras no haya respuesta se usa la referencia documental del F07.
     Un PATCH fallido NUNCA se presenta como guardado.
     ============================================================ */
  var DECISIONES_CCB = ['Aprobado', 'Aprobado con condiciones', 'Rechazado', 'Diferido'];
  var REF_ESTADOS_RFC = ['En elaboracion', 'En analisis de impacto', 'En CCB', 'En revision', 'Decidido', 'Implementado', 'Cancelado'];
  var REF_TRANSICIONES_RFC = {
    'En elaboracion': ['En analisis de impacto', 'Cancelado'],
    'En analisis de impacto': ['En CCB', 'Cancelado'],
    'En CCB': ['En revision', 'Decidido', 'Cancelado'],
    'En revision': ['Decidido', 'Cancelado'],
    'Decidido': ['Implementado', 'Cancelado'],
    'Implementado': [],
    'Cancelado': []
  };
  /* Etiquetas visibles del F07: el valor interno va sin tilde y la etiqueta con
     ella ("En revision" -> «En revisión»). La lista de estados y las transiciones
     reales las manda el servidor en la respuesta del PATCH. */
  var ETIQUETA_ESTADO_RFC = {
    'En elaboracion': 'En elaboración',
    'En analisis de impacto': 'En análisis de impacto',
    'En CCB': 'En CCB',
    'En revision': 'En revisión',
    'Decidido': 'Decidido',
    'Implementado': 'Implementado',
    'Cancelado': 'Cancelado'
  };
  function etiquetaEstadoRfc(e) {
    var s = String(e || '');
    return ETIQUETA_ESTADO_RFC[s] || s || '—';
  }
  var EDIT_META_RFC = { estados: REF_ESTADOS_RFC.slice(), transiciones: REF_TRANSICIONES_RFC };
  var editRfc = null, enviandoEdicionRfc = false;

  function actorActual() {
    try {
      var s = JSON.parse(sessionStorage.getItem('gestion_sesion') || localStorage.getItem('gestion_sesion') || 'null');
      return (s && (s.usuario || s.nombre)) || 'BRRD';
    } catch (e) { return 'BRRD'; }
  }
  function permisoEditarRfc() {
    if (typeof window.puede === 'function') {
      try { return !!window.puede(actorActual(), 'cambios', 'editar'); } catch (e) { return null; }
    }
    return null;
  }
  function esTerminalRfc(c) {
    var e = String((c && c.estado) || '').toLowerCase();
    return e.indexOf('implementado') === 0 || e.indexOf('cancelado') === 0;
  }
  function puedeEditarRfc(c) {
    if (!c) return false;
    if (permisoEditarRfc() === false) return false;
    return !esTerminalRfc(c);
  }
  function ovEditarRfc() { return $('cb-ov-editar'); }
  function cerrarEditarRfc() { cerrarModal(ovEditarRfc()); }
  function mostrarMsgEdicionRfc(lista) {
    var el = $('cb-e-msg');
    el.innerHTML = '<strong>No se pudo guardar:</strong><ul style="margin:5px 0 0 16px;padding:0">'
      + lista.map(function (x) { return '<li>' + UX42.escape(x) + '</li>'; }).join('')
      + '</ul>';
    el.classList.add('show');
    el.scrollIntoView({ block: 'nearest' });
    /* aria-invalid en campo decision si el error es sobre decisión CCB */
    if (lista.some(function(x){ return x.toLowerCase().indexOf('decisi') >= 0 || x.toLowerCase().indexOf('ccb') >= 0; })) {
      var dec = $('cb-e-decision');
      dec.setAttribute('aria-invalid', 'true');
      dec.setAttribute('aria-describedby', 'cb-e-msg');
    }
  }
  /* Decisión realmente guardada en la RFC ('' si no hay): no se usa
     normDecision aquí porque devuelve 'Pendiente' para un valor vacío. */
  function decisionActualRfc() {
    return editRfc ? String(editRfc.decision_ccb || '').trim() : '';
  }
  function destinoExigeDecisionRfc(destino) {
    return destino === 'Decidido' || destino === 'Implementado';
  }
  function aplicarRequeridosRfc() {
    var destino = $('cb-e-estado').value;
    var exige = destinoExigeDecisionRfc(destino);
    var wrap = $('cb-e-decision-wrap');
    wrap.style.display = exige ? '' : 'none';
    var opciones = (destino === 'Implementado')
      ? DECISIONES_CCB.filter(function (d) { return d.indexOf('Aprobado') === 0; })
      : DECISIONES_CCB;
    var previo = $('cb-e-decision').value || decisionActualRfc();
    $('cb-e-decision').innerHTML = '<option value="">— Seleccione la decisión del CCB —</option>'
      + opciones.map(function (d) {
          return '<option value="' + UX42.escape(d) + '">' + UX42.escape(d) + '</option>';
        }).join('');
    $('cb-e-decision').value = opciones.indexOf(previo) > -1 ? previo : '';
    var hint = $('cb-e-decision-hint');
    hint.classList.toggle('oblig', exige);
    hint.textContent = exige
      ? (destino === 'Implementado'
        ? 'Obligatoria para implementar; solo se admite Aprobado o Aprobado con condiciones (regla a).'
        : 'Obligatoria para pasar a «Decidido».')
      : 'Se habilita al elegir un estado que exige decisión del CCB.';
    $('cb-e-decision').setAttribute('aria-required', exige ? 'true' : 'false');
  }
  function poblarEstadoEditarRfc(c) {
    var actual = c.estado || '';
    var destinos = EDIT_META_RFC.transiciones[actual] || [];
    var html = '<option value="">— Mantener «' + UX42.escape(etiquetaEstadoRfc(actual)) + '» —</option>';
    destinos.forEach(function (d) {
      html += '<option value="' + UX42.escape(d) + '">' + UX42.escape(etiquetaEstadoRfc(d)) + '</option>';
    });
    var sel = $('cb-e-estado');
    sel.innerHTML = html;
    sel.value = '';
    sel.disabled = !destinos.length;
    $('cb-e-estado-actual').innerHTML = '<span class="badge ' + claseEstado(actual) + '">' + UX42.escape(etiquetaEstadoRfc(actual)) + '</span>'
      + (destinos.length ? '' : ' <span class="ux-small ux-muted">estado terminal</span>');
    aplicarRequeridosRfc();
  }
  function actualizarCostoEditarRfc() {
    var v = $('cb-e-costo').value;
    $('cb-e-costo-fmt').textContent = (v === '' ? 'RD$0' : UX42.fmtRD(UX42.num(v)));
  }
  function abrirEdicionRfc(c) {
    if (!c) { UX42.toast('Seleccione una RFC para editar.', 'warn', { titulo: 'Edición de RFC' }); return; }
    if (!puedeEditarRfc(c)) {
      UX42.toast('Esta RFC está en un estado terminal (' + (c.estado || '—') + ') y no se puede editar.',
        'warn', { titulo: 'Edición no disponible' });
      return;
    }
    editRfc = c;
    enviandoEdicionRfc = false;
    $('cb-e-msg').classList.remove('show');
    $('cb-e-msg').innerHTML = '';
    $('cb-e-id').textContent = c.id || c.rfc || '';
    $('cb-e-descripcion').value = c.descripcion || '';
    $('cb-e-justificacion').value = c.justificacion || '';
    $('cb-e-alcance').value = c.impacto_alcance || c.alcance || '';
    $('cb-e-riesgo').value = c.impacto_riesgo || '';
    $('cb-e-plazo').value = plazo(c);
    $('cb-e-costo').value = costo(c);
    $('cb-e-recomendacion').innerHTML = RECOMENDACIONES_PM.map(function (x) {
      return '<option value="' + UX42.escape(x) + '">' + UX42.escape(x) + '</option>';
    }).join('');
    $('cb-e-recomendacion').value = RECOMENDACIONES_PM.indexOf(c.recomendacion_pm) > -1
      ? c.recomendacion_pm : RECOMENDACIONES_PM[0];
    poblarEstadoEditarRfc(c);
    actualizarCostoEditarRfc();
    $('cb-e-estado-envio').textContent = '';
    abrirModal(ovEditarRfc(), $('cb-e-estado'));
  }
  /* PATCH parcial: solo los campos modificados. */
  function cambiosRfcForm() {
    var c = editRfc, out = {};
    var desc = String($('cb-e-descripcion').value || '').trim();
    var just = String($('cb-e-justificacion').value || '').trim();
    var alc = String($('cb-e-alcance').value || '').trim();
    var ries = String($('cb-e-riesgo').value || '').trim();
    var diasNuevo = UX42.num($('cb-e-plazo').value);
    var costoNuevo = UX42.num($('cb-e-costo').value);
    var rec = $('cb-e-recomendacion').value;
    var destino = $('cb-e-estado').value;
    var dec = $('cb-e-decision').value;
    if (desc !== String(c.descripcion || '').trim()) out.descripcion = desc;
    if (just !== String(c.justificacion || '').trim()) out.justificacion = just;
    if (alc !== String(c.impacto_alcance || c.alcance || '').trim()) out.impacto_alcance = alc;
    if (ries !== String(c.impacto_riesgo || '').trim()) out.impacto_riesgo = ries;
    if (diasNuevo !== plazo(c)) out.impacto_plazo_dias = diasNuevo;
    if (costoNuevo !== costo(c)) out.impacto_costo = costoNuevo;
    if (rec && rec !== String(c.recomendacion_pm || '')) out.recomendacion_pm = rec;
    if (destinoExigeDecisionRfc(destino) && dec && dec !== decisionActualRfc()) out.decision_ccb = dec;
    if (destino && destino !== c.estado) out.estado = destino;
    return out;
  }
  function validarEdicionRfc() {
    var errs = [];
    if (!Object.keys(cambiosRfcForm()).length) {
      errs.push('No hay cambios que guardar: modifique algún campo o elija un nuevo estado.');
    }
    var destino = $('cb-e-estado').value;
    if (destinoExigeDecisionRfc(destino)) {
      var dec = $('cb-e-decision').value || decisionActualRfc();
      if (!dec) {
        errs.push('Decisión del CCB: obligatoria para pasar a «' + etiquetaEstadoRfc(destino) + '».');
      } else if (destino === 'Implementado' && dec.indexOf('Aprobado') !== 0) {
        errs.push('Para «Implementado» la decisión del CCB debe ser Aprobado o Aprobado con condiciones (regla a).');
      }
    }
    return errs;
  }
  function guardarEdicionRfc() {
    if (enviandoEdicionRfc) return;
    var c = editRfc;
    if (!c) return;
    var errs = validarEdicionRfc();
    if (errs.length) { mostrarMsgEdicionRfc(errs); return; }
    var payload = cambiosRfcForm();
    payload.actor = actorActual();
    var estadoAntes = c.estado || '';
    var btn = $('cb-e-guardar');
    enviandoEdicionRfc = true;
    btn.disabled = true;
    btn.textContent = 'Guardando…';
    $('cb-e-msg').classList.remove('show');
    $('cb-e-estado-envio').textContent = 'Enviando PATCH /api/cambios/' + (c.id || c.rfc) + '…';

    fetch('/api/cambios/' + encodeURIComponent(c.id || c.rfc), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (resp) {
      return resp.text().then(function (txt) {
        var data = null;
        if (txt) { try { data = JSON.parse(txt); } catch (e) { data = null; } }
        if (!resp.ok) {
          var err = new Error('HTTP ' + resp.status);
          err.status = resp.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    }).then(function (data) {
      var upd = (data && (data.cambio || data.rfc || data.registro || data.item)) || null;
      if (!data || data.ok !== true || !upd) {
        var err = new Error('Respuesta sin confirmación del servidor');
        err.status = 0;
        err.data = data;
        throw err;
      }
      if (Array.isArray(data.estados) && data.estados.length) EDIT_META_RFC.estados = data.estados.slice();
      if (data.transiciones && typeof data.transiciones === 'object') EDIT_META_RFC.transiciones = data.transiciones;
      var idx = C.cambios.indexOf(c);
      Object.keys(upd).forEach(function (k) { c[k] = upd[k]; });
      if (idx > -1) c.__i = idx;
      C.kpis = {};
      pintarKPIs();
      render();
      C.sel = c.__i;
      cerrarEditarRfc();
      var resumenEstados = (estadoAntes && c.estado && estadoAntes !== c.estado)
        ? ' · ' + etiquetaEstadoRfc(estadoAntes) + ' → ' + etiquetaEstadoRfc(c.estado)
        : '';
      UX42.toast((c.id || c.rfc) + ' actualizada' + resumenEstados,
        'ok', { titulo: 'RFC actualizada' });
      if (Array.isArray(data.advertencias) && data.advertencias.length) {
        UX42.toast(data.advertencias.join(' · '), 'warn', { titulo: 'Advertencias del servidor' });
      }
    }).catch(function (e) {
      var st = e && e.status;
      var codigo = (e && e.data && e.data.codigo) || '';
      var errores = erroresDeServidor(e && e.data, st);
      if (st === 403) {
        if (codigo === 'TRANSICION_NO_PERMITIDA') {
          UX42.toast('Esa transición no está permitida desde «' + etiquetaEstadoRfc(estadoAntes || 'el estado actual') + '».',
            'error', { titulo: 'Transición no permitida' });
        } else if (codigo === 'SIN_PERMISO') {
          UX42.toast('Tu perfil no permite editar RFC.', 'error', { titulo: 'Sin permiso' });
        } else {
          UX42.toast(errores[0] || 'Perfil sin Acceso a esta función.', 'error', { titulo: 'Edición rechazada' });
        }
        mostrarMsgEdicionRfc(errores);
        return;
      }
      if (st === 400 || st === 422) { mostrarMsgEdicionRfc(errores); return; }
      if (st === 404 || st === 405) {
        mostrarMsgEdicionRfc(['El endpoint PATCH /api/cambios todavía no está disponible (HTTP ' + st
          + '). No se guardó ningún cambio.']);
        UX42.toast('No se guardó nada: el endpoint de edición aún no responde.', 'error',
          { titulo: 'Edición no disponible' });
        return;
      }
      mostrarMsgEdicionRfc(errores.length ? errores
        : ['No se pudo guardar en el servidor. La RFC NO se modificó.']);
      UX42.toast('La edición no se completó; no se simuló el guardado.', 'error', { titulo: 'Edición de RFC' });
    }).then(function () {
      enviandoEdicionRfc = false;
      btn.disabled = false;
      btn.textContent = 'Guardar cambios';
      if ($('cb-e-estado-envio').textContent.indexOf('Enviando') === 0) $('cb-e-estado-envio').textContent = '';
    });
  }

  /* wiring único del modal de edición */
  $('cb-e-guardar').addEventListener('click', guardarEdicionRfc);
  $('cb-e-estado').addEventListener('change', aplicarRequeridosRfc);
  $('cb-e-costo').addEventListener('input', actualizarCostoEditarRfc);
  /* limpiar aria-invalid al cambiar la decisión del CCB */
  $('cb-e-decision').addEventListener('change', function () {
    this.removeAttribute('aria-invalid');
    this.removeAttribute('aria-describedby');
  });
  UX42.qsa('[data-cb-e-cerrar]').forEach(function (b) { b.addEventListener('click', cerrarEditarRfc); });
  ovEditarRfc().addEventListener('click', function (e) { if (e.target === ovEditarRfc()) cerrarEditarRfc(); });
  $('cb-det-editar').addEventListener('click', function () {
    var c = (C.sel !== null && C.sel !== undefined) ? C.cambios[C.sel] : null;
    if (!c) return;
    cerrarDetalle();
    abrirEdicionRfc(c);
  });

  function cargar() {
    $('cb-contenido').classList.add('ux-hidden');
    $('cb-carga').classList.remove('ux-hidden');
    $('cb-b-nueva').disabled = true;
    UX42.onReintentar($('cb-carga'), cargar);

    UX42.fetchJSON('/api/cambios').then(function (d) {
      d = d || {};
      C.cambios = (d.cambios || d.rfcs || d.items || []).map(function (c, i) { c.__i = i; if (!c.id && c.rfc) c.id = c.rfc; return c; });
      C.kpis = d.kpis || {};
      $('cb-carga').classList.add('ux-hidden');
      $('cb-contenido').classList.remove('ux-hidden');
      $('cb-total-rfc').textContent = C.cambios.length + ' RFC';
      pintarKPIs();
      poblarSelectores();
      aplicarFiltrosURL();
      render();
      actualizarBotonNueva();
      UX42.toast(C.cambios.length + ' solicitudes de cambio cargadas.', 'ok', { titulo: 'Registro RFC / CCB' });
    }).catch(function (e) {
      console.error(e);
      $('cb-carga').classList.add('ux-hidden');
      $('cb-contenido').classList.add('ux-hidden');
      UX42.error($('cb-carga'), 'No se pudo cargar el registro de cambios',
        'El servicio /api/cambios no respondió (' + (e.status || e.message) + '). Verifique que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Ver issues', href: 'issues' }, { texto: 'Volver al portafolio', href: 'portafolio' }]);
      $('cb-carga').classList.remove('ux-hidden');
      UX42.toast('No se pudo conectar con /api/cambios.', 'error');
      actualizarBotonNueva();
    });
  }

  function pintarKPIs() {
    var k = C.kpis || {};
    var pendientes = (k.pendientes !== undefined) ? k.pendientes
      : C.cambios.filter(function (c) { return normDecision(c.decision_ccb || c.estado) === 'Pendiente'; }).length;
    var aprobados = (k.aprobados !== undefined) ? k.aprobados
      : C.cambios.filter(function (c) { return normDecision(c.decision_ccb) === 'Aprobado'; }).length;
    var monto = (k.monto_aprobado !== undefined) ? k.monto_aprobado
      : C.cambios.filter(function (c) { return normDecision(c.decision_ccb) === 'Aprobado'; })
          .reduce(function (a, c) { return a + costo(c); }, 0);

    var items = [
      { id: 'total', v: (k.total !== undefined ? k.total : C.cambios.length), l: 'RFC registradas', c: '' },
      { id: 'pendientes', v: pendientes, l: 'Pendientes de decisión', c: 'k-pend' },
      { id: 'aprobados', v: aprobados, l: 'Aprobadas por CCB', c: 'k-ok' },
      { id: 'monto', v: UX42.fmtMM(monto), l: 'Monto aprobado (RD$)', c: 'k-money' },
      { id: 'dias', v: (k.impacto_dias_total !== undefined ? k.impacto_dias_total : C.cambios.reduce(function (a, c) { return a + plazo(c); }, 0)), l: 'Días de impacto acumulado', c: 'k-bad' }
    ];
    $('cb-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi ' + it.c + '" data-kpi="' + it.id + '" title="Clic para filtrar"><div class="v">' + it.v + '</div><div class="l">' + it.l + '</div></div>';
    }).join('');

    UX42.qsa('#cb-kpis .kpi').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-kpi');
        C.filtros.decision = ''; C.filtros.estado = '';
        if (id === 'pendientes') C.filtros.decision = 'Pendiente';
        if (id === 'aprobados') C.filtros.decision = 'Aprobado';
        $('cb-f-decision').value = C.filtros.decision;
        $('cb-f-estado').value = '';
        UX42.qsa('#cb-kpis .kpi').forEach(function (x) { x.classList.remove('activo'); });
        el.classList.add('activo');
        render();
      });
    });
  }

  function poblarSelectores() {
    var proys = {}, estados = {}, decs = {}, tiposSet = {};
    C.cambios.forEach(function (c) {
      if (c.proyecto) proys[c.proyecto] = c.proyecto_nombre || c.proyecto;
      if (c.estado) estados[c.estado] = 1;
      var d = c.decision_ccb;
      if (d) decs[normDecision(d)] = 1;
      tipos(c).forEach(function (t) { tiposSet[t] = 1; });
    });
    $('cb-f-proyecto').innerHTML = '<option value="">Todos los proyectos</option>' + Object.keys(proys).sort().map(function (id) {
      return '<option value="' + UX42.escape(id) + '">' + UX42.escape(proys[id]) + '</option>';
    }).join('');
    $('cb-f-estado').innerHTML = '<option value="">Todos los estados</option>' + Object.keys(estados).sort().map(function (e) {
      return '<option value="' + UX42.escape(e) + '">' + UX42.escape(etiquetaEstadoRfc(e)) + '</option>';
    }).join('');
    $('cb-f-decision').innerHTML = '<option value="">Todas las decisiones del CCB</option>'
      + ['Aprobado', 'Pendiente', 'Rechazado', 'Diferido'].filter(function (d) { return decs[d]; }).map(function (d) {
        return '<option value="' + d + '">' + d + '</option>';
      }).join('');
    $('cb-f-tipo').innerHTML = '<option value="">Todos los tipos de cambio</option>' + Object.keys(tiposSet).sort().map(function (t) {
      return '<option value="' + UX42.escape(t) + '">' + UX42.escape(t) + '</option>';
    }).join('');
  }

  var DEFS = [
    { key: 'q', etiqueta: 'Texto' },
    { key: 'proyecto', etiqueta: 'Proyecto' },
    { key: 'estado', etiqueta: 'Estado' },
    { key: 'decision', etiqueta: 'Decisión CCB' },
    { key: 'tipo', etiqueta: 'Tipo' }
  ];

  function aplicarFiltrosURL() {
    C.filtros.texto = UX42.getFiltro('q', '');
    C.filtros.proyecto = UX42.getFiltro('proyecto', '');
    C.filtros.estado = UX42.getFiltro('estado', '');
    C.filtros.decision = UX42.getFiltro('decision', '');
    C.filtros.tipo = UX42.getFiltro('tipo', '');
    $('cb-f-texto').value = C.filtros.texto;
    $('cb-f-proyecto').value = C.filtros.proyecto;
    $('cb-f-estado').value = C.filtros.estado;
    $('cb-f-decision').value = C.filtros.decision;
    $('cb-f-tipo').value = C.filtros.tipo;
  }
  function sincronizarURL() {
    UX42.setFiltros({
      q: C.filtros.texto, proyecto: C.filtros.proyecto, estado: C.filtros.estado,
      decision: C.filtros.decision, tipo: C.filtros.tipo
    }, { reemplazar: true, notificar: false });
  }

  function filtrados() {
    var f = C.filtros, txt = (f.texto || '').toLowerCase();
    return C.cambios.filter(function (c) {
      if (f.proyecto && String(c.proyecto) !== f.proyecto) return false;
      if (f.estado && String(c.estado) !== f.estado) return false;
      if (f.decision && normDecision(c.decision_ccb) !== f.decision) return false;
      if (f.tipo && tipos(c).indexOf(f.tipo) === -1) return false;
      if (txt) {
        var blob = [c.id, c.rfc, c.descripcion, c.justificacion, c.solicitante, c.proyecto_nombre, c.proyecto, c.estado, c.decision_ccb].join(' ').toLowerCase();
        if (blob.indexOf(txt) === -1) return false;
      }
      return true;
    });
  }

  function render() {
    var list = filtrados();
    var tb = UX42.qs('#cb-tabla tbody');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="12"><div class="ux-empty">No hay RFC que coincidan con los filtros seleccionados.</div></td></tr>';
    } else {
      tb.innerHTML = list.map(function (c) {
        var cs = conds(c);
        var d = plazo(c);
        return '<tr data-i="' + c.__i + '" class="' + (C.sel === c.__i ? 'sel' : '') + '">'
          + '<td data-label="RFC"><strong>' + UX42.escape(c.id || c.rfc || '—') + '</strong></td>'
          + '<td data-label="Proyecto">' + UX42.escape(c.proyecto_nombre || c.proyecto || '—') + '</td>'
          + '<td data-label="Tipo">' + tipos(c).slice(0, 2).map(function (t) { return '<span class="badge b-info">' + UX42.escape(t) + '</span>'; }).join(' ') + '</td>'
          + '<td data-label="Descripción" style="max-width:320px">' + UX42.escape(recortar(c.descripcion, 90)) + '</td>'
          + '<td data-label="Impacto plazo" class="num">' + (d >= 0 ? '+' : '') + d + ' d</td>'
          + '<td data-label="Impacto costo" class="num money">' + UX42.fmtRD(costo(c)) + '</td>'
          + '<td data-label="Decisión CCB"><span class="badge ' + claseDecision(c.decision_ccb) + '">' + UX42.escape(normDecision(c.decision_ccb)) + '</span></td>'
          + '<td data-label="Condiciones">' + (cs.length ? '<span class="badge b-pend">' + cs.length + ' cond.</span>' : '<span class="ux-muted">—</span>') + '</td>'
          + '<td data-label="Solicitante">' + UX42.escape(c.solicitante || '—') + '</td>'
          + '<td data-label="Estado"><span class="badge ' + claseEstado(c.estado) + '">' + UX42.escape(etiquetaEstadoRfc(c.estado)) + '</span></td>'
          + '<td data-label="Días en CCB" class="num">' + (c.dias_en_ccb !== undefined ? c.dias_en_ccb : '—') + '</td>'
          + '<td data-label="Acciones"><div class="cb-acciones">'
          + '<button type="button" class="ux-btn ux-btn-sm" data-detalle="' + c.__i + '"'
          + ' title="Ver el detalle de la RFC ' + UX42.escape(c.id || c.rfc || '') + '"'
          + ' aria-label="Ver el detalle de la RFC ' + UX42.escape(c.id || c.rfc || '') + '">Detalle</button>'
          + '<button type="button" class="ux-btn ux-btn-sm cb-acc-edit" data-editar="' + c.__i + '"'
          + (puedeEditarRfc(c) ? '' : ' disabled')
          + ' title="' + UX42.escape(puedeEditarRfc(c) ? ('Editar la RFC ' + (c.id || c.rfc || '')) : 'La RFC está en un estado terminal y no se puede editar') + '"'
          + ' aria-label="' + UX42.escape(puedeEditarRfc(c) ? ('Editar la RFC ' + (c.id || c.rfc || '')) : 'La RFC está en un estado terminal y no se puede editar') + '">✎</button>'
          + '</div></td>'
          + '</tr>';
      }).join('');
    }
    $('cb-contador').textContent = list.length + ' de ' + C.cambios.length + ' RFC';
    var montoVis = list.reduce(function (a, c) { return a + costo(c); }, 0);
    var diasVis = list.reduce(function (a, c) { return a + plazo(c); }, 0);
    $('cb-resumen').textContent = list.length + ' RFC · impacto acumulado ' + diasVis + ' días · RD$' + UX42.fmtNum(montoVis);

    UX42.qsa('#cb-tabla tbody tr[data-i]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        C.sel = Number(tr.getAttribute('data-i'));
        UX42.qsa('#cb-tabla tbody tr').forEach(function (x) { x.classList.remove('sel'); });
        tr.classList.add('sel');
        abrirDetalle(C.cambios[C.sel]);
      });
      var btn = tr.querySelector('[data-detalle]');
      if (btn) {
        btn.addEventListener('click', function (e) {
          /* El botón abre el mismo modal; se evita que el clic se propague a la fila. */
          e.stopPropagation();
          tr.click();
        });
      }
      var btnEd = tr.querySelector('[data-editar]');
      if (btnEd) {
        btnEd.addEventListener('click', function (e) {
          e.stopPropagation();
          abrirEdicionRfc(C.cambios[Number(btnEd.getAttribute('data-editar'))]);
        });
      }
    });

    UX42.actualizarChips('cb-chips', DEFS, function () { aplicarFiltrosURL(); render(); });
    sincronizarURL();
    if (C.sel !== null) pintarDetalle(C.cambios[C.sel]);
  }

  function recortar(s, n) {
    s = String(s || '—');
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  function pintarDetalle(c) {
    if (!c) return;
    var cs = conds(c);
    var alts = Array.isArray(c.alternativas) ? c.alternativas : (c.alternativas ? [c.alternativas] : []);
    $('cb-detalle-tag').innerHTML = '<span class="badge ' + claseDecision(c.decision_ccb) + '">' + UX42.escape(normDecision(c.decision_ccb)) + '</span>'
      + ' <span class="badge ' + claseEstado(c.estado) + '">' + UX42.escape(etiquetaEstadoRfc(c.estado)) + '</span>';

    $('cb-detalle-body').innerHTML = '<div class="detalle-body">'
      + '<div class="campo"><div class="lab">Descripción del cambio</div><div class="val"><strong>' + UX42.escape(c.descripcion || '—') + '</strong></div></div>'
      + '<div class="campos-3">'
      + campo('Proyecto', c.proyecto_nombre || c.proyecto || '—')
      + campo('Tipo de cambio', tipos(c).join(', ') || '—')
      + campo('Solicitante', c.solicitante || '—')
      + campo('Impacto en plazo', (plazo(c) >= 0 ? '+' : '') + plazo(c) + ' días')
      + campo('Impacto en costo', UX42.fmtRD(costo(c)))
      + campo('Impacto en riesgo', c.impacto_riesgo || '—')
      + campo('Impacto en alcance', c.impacto_alcance || c.alcance || '—')
      + campo('Fecha de solicitud', UX42.fmtFecha(c.fecha_solicitud))
      + campo('Fecha de decisión', UX42.fmtFecha(c.fecha_decision))
      + campo('Presidente CCB', c.presidente_ccb || '—')
      + campo('Días en CCB', c.dias_en_ccb !== undefined ? c.dias_en_ccb + ' días' : '—')
      + campo('Compuertas afectadas', c.impacto_compuertas || '—')
      + '</div>'
      + '<div class="campo" style="margin-top:8px"><div class="lab">Justificación</div><div class="val">' + UX42.escape(c.justificacion || '—') + '</div></div>'
      + (alts.length ? '<div class="campo"><div class="lab">Alternativas evaluadas</div><ul class="lista-alt">'
          + alts.map(function (a) { return '<li>' + UX42.escape(typeof a === 'string' ? a : JSON.stringify(a)) + '</li>'; }).join('') + '</ul></div>' : '')
      + (c.recomendacion_pm ? '<div class="campo"><div class="lab">Recomendación del PM</div><div class="val">' + UX42.escape(c.recomendacion_pm) + '</div></div>' : '')
      + '<div class="campo"><div class="lab">Condiciones del CCB</div><div class="val">'
      + (cs.length ? '<div class="cond">' + cs.map(function (x) { return '• ' + UX42.escape(typeof x === 'string' ? x : (x.descripcion || JSON.stringify(x))); }).join('<br>') + '</div>'
          : '<span class="ux-muted">Sin condiciones registradas.</span>')
      + '</div></div>'
      + '</div>';
    actualizarBotonEditarDetalle(c);
  }
  function campo(l, v) {
    return '<div class="campo"><div class="lab">' + UX42.escape(l) + '</div><div class="val">' + UX42.escape(v) + '</div></div>';
  }
  /* P4.2: el botón Editar del detalle sigue el estado de la RFC mostrada. */
  function actualizarBotonEditarDetalle(c) {
    var b = $('cb-det-editar');
    if (!b) return;
    var ok = puedeEditarRfc(c);
    b.disabled = !ok;
    b.title = ok ? 'Editar la RFC ' + ((c && (c.id || c.rfc)) || '') : 'La RFC está en un estado terminal y no se puede editar';
    b.setAttribute('aria-label', b.title);
  }

  $('cb-f-texto').addEventListener('input', function () { C.filtros.texto = this.value.trim(); render(); });
  $('cb-f-proyecto').addEventListener('change', function () { C.filtros.proyecto = this.value; render(); });
  $('cb-f-estado').addEventListener('change', function () { C.filtros.estado = this.value; render(); });
  $('cb-f-decision').addEventListener('change', function () { C.filtros.decision = this.value; render(); });
  $('cb-f-tipo').addEventListener('change', function () { C.filtros.tipo = this.value; render(); });
  $('cb-b-limpiar').addEventListener('click', function () {
    C.filtros = { texto: '', proyecto: '', estado: '', decision: '', tipo: '' };
    aplicarFiltrosURL(); render(); UX42.limpiarFiltros({ notificar: false }); UX42.toast('Filtros restablecidos.', 'info');
  });
  $('cb-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('registro_rfc_ccb_f07', '#cb-tabla'); });

  UX42.aplicarFiltrosDesdeURL(function () { aplicarFiltrosURL(); render(); });

  /* El botón de tema lo inyecta assets/shell.js en la barra superior y persiste
     en la clave unificada gestion_tema; esta vista no duplica el toggle heredado. */
  function iniciar() { cargar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
