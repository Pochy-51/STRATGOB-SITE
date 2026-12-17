/* V6.1 · ARQ-07: extraído de riesgos (bloque inline) */

(function () {
  'use strict';

  var ESTADO_KPIS = {
    total:    { etiqueta: '',          campo: 'total' },
    criticos: { etiqueta: 'nivel',     campo: 'Critico',  clase: 'k-crit' },
    altos:    { etiqueta: 'nivel',     campo: 'Alto',     clase: 'k-alto' },
    sin_plan: { etiqueta: 'sinplan',   campo: '1',        clase: 'k-warn' }
  };

  var R = {
    datos: null,
    kpis: {},
    riesgos: [],
    filtros: { texto: '', proyecto: '', categoria: '', nivel: '', estado: '', prob: '', imp: '' },
    sel: null
  };

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- niveles ---------- */
  function normNivel(n) {
    var s = String(n || '').toLowerCase();
    if (s.indexOf('crit') === 0) return 'Critico';
    if (s.indexOf('alt') === 0) return 'Alto';
    if (s.indexOf('med') === 0) return 'Medio';
    if (s.indexOf('baj') === 0) return 'Bajo';
    return n ? String(n) : 'Bajo';
  }
  function claseNivel(n) {
    return { Critico: 'b-critico', Alto: 'b-alto', Medio: 'b-medio', Bajo: 'b-bajo' }[normNivel(n)] || 'b-estado';
  }
  /* Escala documental (09_Modelo_de_Riesgos_e_Issues_v42):
     Bajo 1-4 · Medio 5-9 · Alto 10-15 · Critico 16-25 (probabilidad x impacto). */
  function nivelPorScore(score) {
    var s = UX42.num(score);
    if (s >= 16) return 'Critico';
    if (s >= 10) return 'Alto';
    if (s >= 5) return 'Medio';
    return 'Bajo';
  }
  /* Devuelve la clase de color segun el SCORE (probabilidad x impacto).
     Bajo 1-4 verde · Medio 5-9 amarillo · Alto 10-15 naranja · Critico 16-25 rojo. */
  function colorPorScore(score) {
    var s = UX42.num(score);
    if (s >= 16) return 'nv-rojo';
    if (s >= 10) return 'nv-naranja';
    if (s >= 5) return 'nv-amarillo';
    return 'nv-verde';
  }
  function colorCelda(prob, imp) {
    return colorPorScore(prob * imp);
  }
  function probabilidad(r) { return Math.max(1, Math.min(5, Math.round(UX42.num(r.probabilidad) || 1))); }
  function impacto(r) { return Math.max(1, Math.min(5, Math.round(UX42.num(r.impacto) || 1))); }
  function scoreRiesgo(r) {
    if (r.severidad !== undefined && r.severidad !== null) return UX42.num(r.severidad);
    if (r.score !== undefined && r.score !== null) return UX42.num(r.score);
    return probabilidad(r) * impacto(r);
  }
  function nivelRiesgo(r) {
    if (r.nivel) return normNivel(r.nivel);
    /* Sin nivel explícito se deriva de la severidad (evita la recursión
       infinita que tenía esta función y sirve para las altas locales). */
    return nivelPorScore(scoreRiesgo(r));
  }
  function claseEstado(e) {
    var s = String(e || '').toLowerCase();
    if (s.indexOf('abiert') === 0) return 'b-abierto';
    if (s.indexOf('mitig') === 0) return 'b-mitigando';
    if (s.indexOf('monitor') === 0) return 'b-monitoreando';
    if (s.indexOf('cerr') === 0) return 'b-cerrado';
    return 'b-estado';
  }
  function planDe(r) { return r.plan_accion || r.plan_mitigacion || r.plan || ''; }
  function responsableDe(r) { return r.responsable || r.dueno || '—'; }

  /* ============================================================
     P2 v4.4 · ESCRITURA: alta rápida de riesgo (F05)
     El backend v4.4 expone /api/riesgos solo en GET. Se intenta POST
     y, si el endpoint no existe (404/405), el alta se hace SOLO en
     memoria: el toast avisa "modo de demostración, no persiste". Nunca se afirma
     una persistencia que no ocurrió.
     ============================================================ */

  /* Catálogo F05: las claves son los valores canónicos del backend
     (riesgos_data.CATEGORIAS, sin tildes) y la etiqueta es la forma
     legible del catálogo documental. */
  var CATEGORIAS_F05 = [
    { v: 'Estrategico', t: 'Estratégico' },
    { v: 'Financiero', t: 'Financiero' },
    { v: 'Tecnologico', t: 'Tecnológico' },
    { v: 'Operacional', t: 'Operacional' },
    { v: 'Regulatorio', t: 'Regulatorio' },
    { v: 'Terceros', t: 'Terceros' },
    { v: 'Datos', t: 'Datos' },
    { v: 'Personas', t: 'Personas' },
    { v: 'Reputacional', t: 'Reputacional' }
  ];
  var RESPUESTAS_F05 = ['Evitar', 'Mitigar', 'Transferir', 'Aceptar', 'Escalar'];
  var PROB_DESCRIPTOR = { 1: 'Muy baja', 2: 'Baja', 3: 'Media', 4: 'Alta', 5: 'Muy alta' };
  var IMP_DESCRIPTOR = { 1: 'Muy bajo', 2: 'Bajo', 3: 'Medio', 4: 'Alto', 5: 'Muy alto' };
  var COLOR_NIVEL = { Bajo: 'verde', Medio: 'amarillo', Alto: 'naranja', Critico: 'rojo' };
  var CHIP_NIVEL = { Bajo: 'lv-bajo', Medio: 'lv-medio', Alto: 'lv-alto', Critico: 'lv-critico' };
  var BADGE_NIVEL = { Bajo: 'b-bajo', Medio: 'b-medio', Alto: 'b-alto', Critico: 'b-critico' };

  var enviandoRiesgo = false;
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
      return ['El servidor respondió HTTP ' + (status || 'sin código') + ' sin detalle. El riesgo no se registró.'];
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

  function ovNuevoRiesgo() { return $('rg-ov-nuevo'); }
  function cerrarNuevoRiesgo() { cerrarModal(ovNuevoRiesgo()); }

  function mostrarMsgRiesgo(lista) {
    var el = $('rg-n-msg');
    el.innerHTML = '<strong>No se pudo dar de alta:</strong><ul style="margin:5px 0 0 16px;padding:0">'
      + lista.map(function (x) { return '<li>' + UX42.escape(x) + '</li>'; }).join('')
      + '</ul>';
    el.classList.add('show');
    el.scrollIntoView({ block: 'nearest' });
  }

  function actualizarBotonNuevo() {
    var b = $('rg-b-nuevo');
    if (!b) return;
    var listo = !!(R.riesgos && R.riesgos.length);
    b.disabled = !listo;
    b.title = listo
      ? 'Dar de alta un riesgo nuevo en el registro'
      : 'Cargue el registro de riesgos para dar de alta';
  }

  function poblarProyectosModal() {
    var proys = {};
    R.riesgos.forEach(function (r) {
      if (r.proyecto && !proys[r.proyecto]) proys[r.proyecto] = r.proyecto_nombre || r.proyecto;
    });
    var ids = Object.keys(proys).sort();
    $('rg-n-proyecto').innerHTML = ids.map(function (id) {
      return '<option value="' + UX42.escape(id) + '">' + UX42.escape(proys[id] + ' · ' + id) + '</option>';
    }).join('');
    var pref = (R.filtros.proyecto && proys[R.filtros.proyecto]) ? R.filtros.proyecto : (ids[0] || '');
    $('rg-n-proyecto').value = pref;
    return { proys: proys, ids: ids };
  }

  function poblarCategoriasModal() {
    var cats = CATEGORIAS_F05.slice();
    R.riesgos.forEach(function (r) {
      if (r.categoria && !cats.some(function (c) { return c.v === r.categoria; })) {
        cats.push({ v: r.categoria, t: r.categoria });
      }
    });
    $('rg-n-categoria').innerHTML = cats.map(function (c) {
      return '<option value="' + UX42.escape(c.v) + '">' + UX42.escape(c.t) + '</option>';
    }).join('');
  }

  function poblarRespuestasModal() {
    $('rg-n-respuesta').innerHTML = RESPUESTAS_F05.map(function (x) {
      return '<option value="' + UX42.escape(x) + '">' + UX42.escape(x) + '</option>';
    }).join('');
    $('rg-n-respuesta').value = 'Mitigar';
  }

  function actualizarSeveridad() {
    var p = parseInt($('rg-n-probabilidad').value, 10) || 1;
    var i = parseInt($('rg-n-impacto').value, 10) || 1;
    var sev = p * i;
    var nivel = nivelPorScore(sev);
    $('rg-n-prob-out').textContent = p;
    $('rg-n-imp-out').textContent = i;
    $('rg-n-sev-chip').textContent = sev;
    $('rg-n-sev-chip').className = 'chip-nivel ' + (CHIP_NIVEL[nivel] || 'lv-bajo');
    $('rg-n-sev-chip').style.fontSize = '20px';
    $('rg-n-sev-chip').style.padding = '6px 14px';
    $('rg-n-sev-nivel').textContent = nivel;
    var badge = $('rg-n-sev-pi');
    badge.textContent = 'P' + p + ' × I' + i;
    badge.className = 'badge ' + (BADGE_NIVEL[nivel] || 'b-bajo');
    badge.style.marginLeft = 'auto';
    var exigePlan = sev >= 10;
    $('rg-n-plan-req').style.display = exigePlan ? '' : 'none';
    var hint = $('rg-n-plan-hint');
    hint.classList.toggle('oblig', exigePlan);
    hint.textContent = exigePlan
      ? 'Obligatorio: severidad ' + sev + ' ≥ 10. Sin plan, dueño y fecha, un riesgo crítico bloquea la compuerta (regla (a)).'
      : 'Recomendado. Obligatorio cuando la severidad es 10 o más (regla (a) del F05).';
    $('rg-n-plan').setAttribute('aria-required', exigePlan ? 'true' : 'false');
  }

  function actualizarContadorDescripcion() {
    var n = String($('rg-n-descripcion').value || '').trim().length;
    $('rg-n-desc-n').textContent = n;
    $('rg-n-desc-hint').classList.toggle('oblig', n > 0 && n < 100);
  }

  function abrirNuevoRiesgo() {
    if (!R.riesgos.length) {
      UX42.toast('No hay datos de riesgos cargados para dar de alta.', 'warn', { titulo: 'Alta de riesgo' });
      return;
    }
    $('rg-n-msg').classList.remove('show');
    $('rg-n-msg').innerHTML = '';
    var proy = poblarProyectosModal();
    if (!proy.ids.length) {
      UX42.toast('El registro cargado no trae proyectos; no es posible dar el alta.', 'warn', { titulo: 'Alta de riesgo' });
      return;
    }
    poblarCategoriasModal();
    poblarRespuestasModal();
    $('rg-n-descripcion').value = '';
    $('rg-n-plan').value = '';
    $('rg-n-responsable').value = '';
    $('rg-n-probabilidad').value = 3;
    $('rg-n-impacto').value = 3;
    $('rg-n-estado').textContent = '';
    actualizarContadorDescripcion();
    actualizarSeveridad();
    abrirModal(ovNuevoRiesgo(), $('rg-n-proyecto'));
  }

  function validarRiesgo() {
    var errs = [];
    if (!$('rg-n-proyecto').value) errs.push('Proyecto: seleccione un proyecto del registro cargado.');
    if (!$('rg-n-categoria').value) errs.push('Categoría: seleccione una categoría del catálogo F05.');
    var desc = String($('rg-n-descripcion').value || '').trim();
    if (desc.length < 100) errs.push('Descripción causa–evento–impacto: mínimo 100 caracteres (actual: ' + desc.length + ').');
    var p = parseInt($('rg-n-probabilidad').value, 10) || 1;
    var i = parseInt($('rg-n-impacto').value, 10) || 1;
    if (p * i >= 10 && !String($('rg-n-plan').value || '').trim()) {
      errs.push('Plan de acción: obligatorio con severidad ' + (p * i) + ' (≥ 10).');
    }
    return errs;
  }

  function datosRiesgoFormulario() {
    var proyecto = $('rg-n-proyecto').value;
    var nombre = proyecto;
    UX42.qsa('#rg-n-proyecto option').forEach(function (o) {
      if (o.value === proyecto) nombre = o.textContent.replace(/\s+·\s+[^·]*$/, '');
    });
    var p = parseInt($('rg-n-probabilidad').value, 10) || 1;
    var i = parseInt($('rg-n-impacto').value, 10) || 1;
    return {
      proyecto: proyecto,
      proyecto_nombre: nombre,
      categoria: $('rg-n-categoria').value,
      descripcion: String($('rg-n-descripcion').value || '').trim(),
      probabilidad: p,
      impacto: i,
      severidad: p * i,
      nivel: nivelPorScore(p * i),
      respuesta: $('rg-n-respuesta').value,
      plan_accion: String($('rg-n-plan').value || '').trim(),
      responsable: String($('rg-n-responsable').value || '').trim(),
      estado: 'Abierto'
    };
  }

  function nuevoIdLocalRiesgo() {
    var n = 1;
    R.riesgos.forEach(function (r) {
      var m = String(r.id || '').match(/LOCAL-(\d+)/);
      if (m) n = Math.max(n, parseInt(m[1], 10) + 1);
    });
    return 'RSG-LOCAL-' + ('000' + n).slice(-3);
  }

  function crearRiesgoLocal(d) {
    return {
      id: nuevoIdLocalRiesgo(),
      proyecto: d.proyecto,
      proyecto_nombre: d.proyecto_nombre,
      categoria: d.categoria,
      descripcion: d.descripcion,
      probabilidad: d.probabilidad,
      probabilidad_descriptor: PROB_DESCRIPTOR[d.probabilidad],
      impacto: d.impacto,
      impacto_descriptor: IMP_DESCRIPTOR[d.impacto],
      severidad: d.severidad,
      nivel: d.nivel,
      color: COLOR_NIVEL[d.nivel] || 'gris',
      respuesta: d.respuesta,
      plan_accion: d.plan_accion,
      dueno: d.responsable,
      responsable: d.responsable,
      estado: 'Abierto',
      vinculo_operacional: false,
      origen: 'alta_rapida_ui_local',
      __i: R.riesgos.length
    };
  }

  function agregarRiesgoLocal(d) {
    var r = crearRiesgoLocal(d);
    R.riesgos.push(r);
    /* Los KPI del servidor dejan de cuadrar tras un alta local: se
       recalculan desde la vista para no mostrar cifras engañosas. */
    R.kpis = {};
    R.filtros = { texto: '', proyecto: '', categoria: '', nivel: '', estado: '', prob: '', imp: '' };
    ordenarSinPlan = false;
    UX42.limpiarFiltros({ notificar: false });
    pintarKPIs();
    poblarSelectores();
    pintarMatriz();
    R.sel = r.__i;
    render();
    marcarFila(r);
    marcarCeldaOrigen(r);
    actualizarBotonNuevo();
    return r;
  }

  function guardarRiesgo() {
    if (enviandoRiesgo) return;
    var errs = validarRiesgo();
    if (errs.length) { mostrarMsgRiesgo(errs); return; }
    var datos = datosRiesgoFormulario();
    var payload = {
      proyecto: datos.proyecto,
      categoria: datos.categoria,
      descripcion: datos.descripcion,
      probabilidad: datos.probabilidad,
      impacto: datos.impacto,
      respuesta: datos.respuesta,
      plan_accion: datos.plan_accion,
      dueno: datos.responsable,
      estado: 'Abierto'
    };
    var btn = $('rg-n-guardar');
    enviandoRiesgo = true;
    btn.disabled = true;
    btn.textContent = 'Registrando…';
    $('rg-n-msg').classList.remove('show');
    $('rg-n-estado').textContent = 'Intentando POST /api/riesgos…';

    postJSON('/api/riesgos', payload).then(function (data) {
      if (!data || (data.ok !== true && !data.riesgo && !data.registro && !data.item)) {
        var err = new Error('Respuesta sin confirmación del alta');
        err.status = 0;
        err.data = data;
        throw err;
      }
      var registrado = data.riesgo || data.registro || data.item || {};
      cerrarNuevoRiesgo();
      UX42.toast('Riesgo registrado en el servidor' + (registrado.id ? ' (' + registrado.id + ')' : '') + '.',
        'ok', { titulo: 'Alta de riesgo' });
      cargar();
    }).catch(function (e) {
      var st = e && e.status;
      if (st === 404 || st === 405) {
        /* El endpoint POST no existe: alta local honesta. */
        agregarRiesgoLocal(datos);
        cerrarNuevoRiesgo();
        UX42.toast('Riesgo añadido a la vista (modo de demostración, no persiste).', 'warn', { titulo: 'Alta local — modo de demostración' });
        return;
      }
      if (st === 400 || st === 422) {
        mostrarMsgRiesgo(erroresDeServidor(e && e.data, st));
      } else if (st === 0) {
        mostrarMsgRiesgo(['El servidor respondió sin confirmar el alta; el riesgo NO se guardó.']);
        UX42.toast('El alta no se completó; no se simuló persistencia.', 'error', { titulo: 'Alta de riesgo' });
      } else {
        mostrarMsgRiesgo(['No se pudo registrar en el servidor (HTTP ' + (st || 'sin respuesta') + '). El riesgo NO se guardó.']);
        UX42.toast('El alta no se completó; no se simuló persistencia.', 'error', { titulo: 'Alta de riesgo' });
      }
    }).then(function () {
      enviandoRiesgo = false;
      btn.disabled = false;
      btn.textContent = 'Dar de alta';
      if ($('rg-n-estado').textContent.indexOf('Intentando') === 0) $('rg-n-estado').textContent = '';
    });
  }

  /* ---------- wiring del alta rápida ---------- */
  actualizarBotonNuevo();
  $('rg-b-nuevo').addEventListener('click', abrirNuevoRiesgo);
  $('rg-n-guardar').addEventListener('click', guardarRiesgo);
  $('rg-n-probabilidad').addEventListener('input', actualizarSeveridad);
  $('rg-n-impacto').addEventListener('input', actualizarSeveridad);
  $('rg-n-descripcion').addEventListener('input', actualizarContadorDescripcion);
  UX42.qsa('[data-rg-cerrar]').forEach(function (b) { b.addEventListener('click', cerrarNuevoRiesgo); });
  ovNuevoRiesgo().addEventListener('click', function (e) { if (e.target === this) cerrarNuevoRiesgo(); });


  /* Celda de acciones de la fila: ver detalle y editar (P4.2). */
  function accCell(r) {
    var id = UX42.escape(r.id || '');
    var puede = puedeEditarRiesgo(r);
    var title = puede ? 'Editar el riesgo ' + id : 'Un riesgo cerrado no se puede editar (estado terminal)';
    return '<td data-label="Acciones" class="acciones">'
      + '<button type="button" class="rg-acc" data-ver="' + r.__i + '"'
      + ' title="Ver el detalle del riesgo ' + id + '" aria-label="Ver el detalle del riesgo ' + id + '">👁</button>'
      + '<button type="button" class="rg-acc acc-edit" data-editar="' + r.__i + '"'
      + (puede ? '' : ' disabled')
      + ' title="' + UX42.escape(title) + '"'
      + ' aria-label="' + UX42.escape(title) + '">✎</button>'
      + '</td>';
  }

  /* ============================================================
     P4.2 v4.4 · Edición y cierre del riesgo (PATCH /api/riesgos/<id>)
     La máquina de estados NO se duplica: el selector se pinta con
     `estados`/`transiciones` que devuelve el servidor y, mientras no haya
     respuesta, con la referencia del backend (riesgos_data.TRANSICIONES).
     Un PATCH fallido NUNCA se presenta como guardado.
     ============================================================ */
  var REF_ESTADOS_RIESGO = ['Abierto', 'En tratamiento', 'Monitoreo', 'Materializado', 'Cerrado'];
  var REF_TRANSICIONES_RIESGO = {
    'Abierto': ['En tratamiento', 'Cerrado'],
    'En tratamiento': ['Monitoreo', 'Materializado', 'Cerrado'],
    'Monitoreo': ['Materializado', 'Cerrado'],
    'Materializado': ['Cerrado'],
    'Cerrado': []
  };
  var EDIT_META = { estados: REF_ESTADOS_RIESGO.slice(), transiciones: REF_TRANSICIONES_RIESGO };
  var editRiesgo = null, enviandoEdicion = false;

  function actorActual() {
    try {
      var s = JSON.parse(sessionStorage.getItem('gestion_sesion') || localStorage.getItem('gestion_sesion') || 'null');
      return (s && (s.usuario || s.nombre)) || 'BRRD';
    } catch (e) { return 'BRRD'; }
  }
  /* Permisos: si el producto expone window.puede(...) se respeta; si no,
     se aplica la regla mínima del P4.2 (un riesgo cerrado no se edita). */
  function permisoEditarRiesgo() {
    if (typeof window.puede === 'function') {
      try { return !!window.puede(actorActual(), 'riesgos', 'editar'); } catch (e) { return null; }
    }
    return null;
  }
  function esTerminalRiesgo(e) { return String(e || '').toLowerCase().indexOf('cerr') === 0; }
  function puedeEditarRiesgo(r) {
    if (!r) return false;
    if (permisoEditarRiesgo() === false) return false;
    return !esTerminalRiesgo(r.estado);
  }
  function fechaParaInput(v) {
    if (!v) return '';
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    var d = new Date(v);
    return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }
  function ovEditarRiesgo() { return $('rg-ov-editar'); }
  function cerrarEditarRiesgo() { cerrarModal(ovEditarRiesgo()); }
  function mostrarMsgEdicion(lista) {
    var el = $('rg-e-msg');
    el.innerHTML = '<strong>No se pudo guardar:</strong><ul style="margin:5px 0 0 16px;padding:0">'
      + lista.map(function (x) { return '<li>' + UX42.escape(x) + '</li>'; }).join('')
      + '</ul>';
    el.classList.add('show');
    el.scrollIntoView({ block: 'nearest' });
    /* aria-invalid en campos con error (mínimo: plan_accion si es obligatorio) */
    if (lista.some(function(x){ return x.toLowerCase().indexOf('plan') >= 0; })) {
      var plan = $('rg-e-plan');
      plan.setAttribute('aria-invalid', 'true');
      plan.setAttribute('aria-describedby', 'rg-e-msg');
    }
  }
  function aplicarExigenciaPlan() {
    var requiere = $('rg-e-estado').value === 'Cerrado';
    $('rg-e-plan-req').style.display = requiere ? '' : 'none';
    var hint = $('rg-e-plan-hint');
    hint.classList.toggle('oblig', requiere);
    hint.textContent = requiere
      ? 'Obligatorio para cerrar el riesgo (regla de cierre del F05).'
      : 'Recomendado para el seguimiento; obligatorio al cerrar el riesgo.';
    $('rg-e-plan').setAttribute('aria-required', requiere ? 'true' : 'false');
  }
  function poblarEstadoEditar(r) {
    var actual = r.estado || '';
    var destinos = EDIT_META.transiciones[actual] || [];
    var html = '<option value="">— Mantener «' + UX42.escape(actual || 'sin estado') + '» —</option>';
    destinos.forEach(function (d) {
      html += '<option value="' + UX42.escape(d) + '">' + UX42.escape(d) + '</option>';
    });
    var sel = $('rg-e-estado');
    sel.innerHTML = html;
    sel.value = '';
    sel.disabled = !destinos.length;
    $('rg-e-estado-actual').innerHTML = '<span class="badge ' + claseEstado(actual) + '">' + UX42.escape(actual || '—') + '</span>'
      + (destinos.length ? '' : ' <span class="ux-small ux-muted">estado terminal</span>');
    aplicarExigenciaPlan();
  }
  function actualizarSeveridadEditar() {
    var p = parseInt($('rg-e-prob').value, 10) || 1;
    var i = parseInt($('rg-e-imp').value, 10) || 1;
    var sev = p * i, nivel = nivelPorScore(sev);
    $('rg-e-prob-out').textContent = p;
    $('rg-e-imp-out').textContent = i;
    var chip = $('rg-e-sev-chip');
    chip.textContent = sev;
    chip.className = 'chip-nivel ' + (CHIP_NIVEL[nivel] || 'lv-bajo');
    chip.style.fontSize = '20px';
    chip.style.padding = '6px 14px';
    $('rg-e-sev-nivel').textContent = nivel;
    var badge = $('rg-e-sev-pi');
    badge.textContent = 'P' + p + ' × I' + i;
    badge.className = 'badge ' + (BADGE_NIVEL[nivel] || 'b-bajo');
    badge.style.marginLeft = 'auto';
  }
  function abrirEdicionRiesgo(r) {
    if (!r) { UX42.toast('Seleccione un riesgo para editar.', 'warn', { titulo: 'Edición de riesgo' }); return; }
    if (!puedeEditarRiesgo(r)) {
      UX42.toast('Un riesgo cerrado no se puede editar (estado terminal).', 'warn', { titulo: 'Edición no disponible' });
      return;
    }
    editRiesgo = r;
    enviandoEdicion = false;
    $('rg-e-msg').classList.remove('show');
    $('rg-e-msg').innerHTML = '';
    $('rg-e-id').textContent = r.id || '';
    $('rg-e-descripcion').value = r.descripcion || '';
    $('rg-e-plan').value = planDe(r);
    $('rg-e-dueno').value = r.dueno || r.responsable || '';
    $('rg-e-fecha').value = fechaParaInput(r.fecha_compromiso || r.fecha_revision);
    $('rg-e-prob').value = probabilidad(r);
    $('rg-e-imp').value = impacto(r);
    $('rg-e-respuesta').innerHTML = RESPUESTAS_F05.map(function (x) {
      return '<option value="' + UX42.escape(x) + '">' + UX42.escape(x) + '</option>';
    }).join('');
    $('rg-e-respuesta').value = RESPUESTAS_F05.indexOf(r.respuesta) > -1 ? r.respuesta : 'Mitigar';
    poblarEstadoEditar(r);
    actualizarSeveridadEditar();
    $('rg-e-estado-envio').textContent = '';
    abrirModal(ovEditarRiesgo(), $('rg-e-estado'));
  }
  /* PATCH parcial: solo los campos que realmente cambiaron. */
  function cambiosRiesgo() {
    var r = editRiesgo, out = {};
    var desc = String($('rg-e-descripcion').value || '').trim();
    var plan = String($('rg-e-plan').value || '').trim();
    var dueno = String($('rg-e-dueno').value || '').trim();
    var fecha = String($('rg-e-fecha').value || '').trim();
    var resp = $('rg-e-respuesta').value;
    var prob = parseInt($('rg-e-prob').value, 10) || 1;
    var imp = parseInt($('rg-e-imp').value, 10) || 1;
    var destino = $('rg-e-estado').value;
    if (desc !== String(r.descripcion || '').trim()) out.descripcion = desc;
    if (prob !== probabilidad(r)) out.probabilidad = prob;
    if (imp !== impacto(r)) out.impacto = imp;
    if (resp !== String(r.respuesta || '')) out.respuesta = resp;
    if (plan !== String(planDe(r) || '').trim()) out.plan_accion = plan;
    if (dueno !== String(r.dueno || r.responsable || '').trim()) out.dueno = dueno;
    if (fecha !== String(fechaParaInput(r.fecha_compromiso || r.fecha_revision) || '')) out.fecha_compromiso = fecha;
    if (destino && destino !== r.estado) out.estado = destino;
    return out;
  }
  function validarEdicionRiesgo() {
    var errs = [];
    if (!Object.keys(cambiosRiesgo()).length) {
      errs.push('No hay cambios que guardar: modifique algún campo o elija un nuevo estado.');
    }
    if ($('rg-e-estado').value === 'Cerrado' && !String($('rg-e-plan').value || '').trim()) {
      errs.push('Para cerrar el riesgo, el plan de acción es obligatorio antes de guardar.');
    }
    return errs;
  }
  function guardarEdicionRiesgo() {
    if (enviandoEdicion) return;
    var r = editRiesgo;
    if (!r) return;
    var errs = validarEdicionRiesgo();
    if (errs.length) { mostrarMsgEdicion(errs); return; }
    var payload = cambiosRiesgo();
    payload.actor = actorActual();
    var estadoAntes = r.estado || '';
    var btn = $('rg-e-guardar');
    enviandoEdicion = true;
    btn.disabled = true;
    btn.textContent = 'Guardando…';
    $('rg-e-msg').classList.remove('show');
    $('rg-e-estado-envio').textContent = 'Enviando PATCH /api/riesgos/' + r.id + '…';

    fetch('/api/riesgos/' + encodeURIComponent(r.id), {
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
      var upd = (data && (data.riesgo || data.registro || data.item)) || null;
      if (!data || data.ok !== true || !upd) {
        var err = new Error('Respuesta sin confirmación del servidor');
        err.status = 0;
        err.data = data;
        throw err;
      }
      if (Array.isArray(data.estados) && data.estados.length) EDIT_META.estados = data.estados.slice();
      if (data.transiciones && typeof data.transiciones === 'object') EDIT_META.transiciones = data.transiciones;
      var idx = R.riesgos.indexOf(r);
      Object.keys(upd).forEach(function (k) { r[k] = upd[k]; });
      if (idx > -1) r.__i = idx;
      R.kpis = {};                       /* los KPI del servidor quedan obsoletos */
      pintarKPIs();
      pintarMatriz();
      render();
      R.sel = r.__i;
      marcarFila(r);
      marcarCeldaOrigen(r);
      pintarDetalle(r);
      cerrarEditarRiesgo();
      var resumenEstados = (estadoAntes && r.estado && estadoAntes !== r.estado)
        ? ' · ' + estadoAntes + ' → ' + r.estado
        : '';
      UX42.toast(r.id + ' actualizado' + resumenEstados,
        'ok', { titulo: 'Riesgo actualizado' });
      if (Array.isArray(data.advertencias) && data.advertencias.length) {
        UX42.toast(data.advertencias.join(' · '), 'warn', { titulo: 'Advertencias del servidor' });
      }
    }).catch(function (e) {
      var st = e && e.status;
      var codigo = (e && e.data && e.data.codigo) || '';
      var errores = erroresDeServidor(e && e.data, st);
      if (st === 403) {
        if (codigo === 'TRANSICION_NO_PERMITIDA') {
          UX42.toast('Esa transición no está permitida desde «' + (estadoAntes || 'el estado actual') + '».',
            'error', { titulo: 'Transición no permitida' });
        } else if (codigo === 'SIN_PERMISO') {
          UX42.toast('Tu perfil no permite editar riesgos.', 'error', { titulo: 'Sin permiso' });
        } else {
          UX42.toast(errores[0] || 'Perfil sin Acceso a esta función.', 'error', { titulo: 'Edición rechazada' });
        }
        mostrarMsgEdicion(errores);
        return;
      }
      if (st === 400 || st === 422) { mostrarMsgEdicion(errores); return; }
      if (st === 404 || st === 405) {
        mostrarMsgEdicion(['El endpoint PATCH /api/riesgos todavía no está disponible (HTTP ' + st
          + '). No se guardó ningún cambio.']);
        UX42.toast('No se guardó nada: el endpoint de edición aún no responde.', 'error',
          { titulo: 'Edición no disponible' });
        return;
      }
      mostrarMsgEdicion(errores.length ? errores
        : ['No se pudo guardar en el servidor. El riesgo NO se modificó.']);
      UX42.toast('La edición no se completó; no se simuló el guardado.', 'error', { titulo: 'Edición de riesgo' });
    }).then(function () {
      enviandoEdicion = false;
      btn.disabled = false;
      btn.textContent = 'Guardar cambios';
      if ($('rg-e-estado-envio').textContent.indexOf('Enviando') === 0) $('rg-e-estado-envio').textContent = '';
    });
  }

  /* wiring único del modal de edición (no se acumulan listeners) */
  $('rg-e-guardar').addEventListener('click', guardarEdicionRiesgo);
  $('rg-e-estado').addEventListener('change', aplicarExigenciaPlan);
  $('rg-e-prob').addEventListener('input', actualizarSeveridadEditar);
  $('rg-e-imp').addEventListener('input', actualizarSeveridadEditar);
  /* limpiar aria-invalid al empezar a escribir en el plan */
  $('rg-e-plan').addEventListener('input', function () {
    this.removeAttribute('aria-invalid');
    this.removeAttribute('aria-describedby');
  });
  UX42.qsa('[data-rg-e-cerrar]').forEach(function (b) { b.addEventListener('click', cerrarEditarRiesgo); });
  ovEditarRiesgo().addEventListener('click', function (e) { if (e.target === ovEditarRiesgo()) cerrarEditarRiesgo(); });
  $('rg-det-editar').addEventListener('click', function () {
    if (R.sel !== null && R.sel !== undefined && R.riesgos[R.sel]) abrirEdicionRiesgo(R.riesgos[R.sel]);
  });

  /* ---------- carga ---------- */
  function cargar() {
    $('rg-contenido').classList.add('ux-hidden');
    $('rg-carga').classList.remove('ux-hidden');
    $('rg-b-nuevo').disabled = true;
    UX42.onReintentar($('rg-carga'), cargar);

    UX42.fetchJSON('/api/riesgos').then(function (d) {
      R.datos = d || {};
      R.riesgos = (d.riesgos || d.registros || d.items || []).map(function (r, i) {
        r.__i = i;
        return r;
      });
      R.kpis = d.kpis || {};
      $('rg-carga').classList.add('ux-hidden');
      $('rg-contenido').classList.remove('ux-hidden');
      pintarKPIs();
      poblarSelectores();
      aplicarFiltrosURL();
      pintarMatriz();
      render();
      preseleccionarAleatorio();
      actualizarBotonNuevo();
      UX42.toast(R.riesgos.length + ' riesgos cargados desde el registro maestro.', 'ok', { titulo: 'Registro de riesgos' });
    }).catch(function (e) {
      console.error(e);
      $('rg-carga').classList.add('ux-hidden');
      $('rg-contenido').classList.add('ux-hidden');
      UX42.error($('rg-carga'), 'No se pudo cargar el registro de riesgos',
        'El servicio /api/riesgos no respondió (' + (e.status || e.message) + '). Verifique que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Volver al portafolio', href: 'portafolio' }]);
      $('rg-carga').classList.remove('ux-hidden');
      UX42.toast('No se pudo conectar con /api/riesgos.', 'error');
      actualizarBotonNuevo();
    });
  }

  function pintarKPIs() {
    var k = R.kpis;
    var sinPlan = UX42.num(k.sin_plan) || R.riesgos.filter(function (r) { return !planDe(r); }).length;
    var items = [
      { id: 'total',    v: (k.total !== undefined ? k.total : R.riesgos.length), l: 'Riesgos totales', clase: '' },
      { id: 'criticos', v: (k.criticos !== undefined ? k.criticos : contarNivel('Critico')), l: 'Críticos', clase: 'k-crit' },
      { id: 'altos',    v: (k.altos !== undefined ? k.altos : contarNivel('Alto')), l: 'Altos', clase: 'k-alto' },
      { id: 'medios',   v: (k.medios !== undefined ? k.medios : contarNivel('Medio')), l: 'Medios', clase: '' },
      { id: 'sin_plan', v: sinPlan, l: 'Sin plan de respuesta', clase: 'k-warn' }
    ];
    $('rg-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi ' + it.clase + '" data-kpi="' + it.id + '" title="Clic para filtrar por este criterio">'
        + '<div class="v">' + UX42.fmtNum(it.v) + '</div><div class="l">' + it.l + '</div></div>';
    }).join('');

    UX42.qsa('#rg-kpis .kpi').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-kpi');
        if (id === 'total') { R.filtros.nivel = ''; R.filtros.prob = ''; R.filtros.imp = ''; }
        else if (id === 'criticos') { R.filtros.nivel = 'Critico'; }
        else if (id === 'altos') { R.filtros.nivel = 'Alto'; }
        else if (id === 'medios') { R.filtros.nivel = 'Medio'; }
        else if (id === 'sin_plan') { R.filtros.nivel = ''; ordenarSinPlan = true; }
        $('rg-f-nivel').value = R.filtros.nivel || '';
        UX42.qsa('#rg-kpis .kpi').forEach(function (x) { x.classList.remove('activo'); });
        el.classList.add('activo');
        render();
      });
    });
  }
  var ordenarSinPlan = false;

  function contarNivel(nv) {
    return R.riesgos.filter(function (r) { return nivelRiesgo(r) === nv; }).length;
  }

  function poblarSelectores() {
    var proys = {}, cats = {}, niveles = {}, estados = {};
    R.riesgos.forEach(function (r) {
      var nombre = r.proyecto_nombre || r.proyecto || '';
      var id = r.proyecto || nombre;
      if (id) proys[id] = nombre + (nombre && id !== nombre ? ' (' + id + ')' : '');
      if (r.categoria) cats[r.categoria] = 1;
      niveles[nivelRiesgo(r)] = 1;
      if (r.estado) estados[r.estado] = 1;
    });

    var sel = $('rg-f-proyecto');
    sel.innerHTML = '<option value="">Todos los proyectos</option>' + Object.keys(proys).sort().map(function (id) {
      return '<option value="' + UX42.escape(id) + '">' + UX42.escape(proys[id]) + '</option>';
    }).join('');

    $('rg-f-categoria').innerHTML = '<option value="">Todas las categorías</option>' + Object.keys(cats).sort().map(function (c) {
      return '<option value="' + UX42.escape(c) + '">' + UX42.escape(c) + '</option>';
    }).join('');

    var ordenNivel = ['Critico', 'Alto', 'Medio', 'Bajo'];
    $('rg-f-nivel').innerHTML = '<option value="">Todos los niveles</option>' + ordenNivel.filter(function (n) { return niveles[n]; }).map(function (n) {
      return '<option value="' + n + '">' + n + '</option>';
    }).join('');

    $('rg-f-estado').innerHTML = '<option value="">Todos los estados</option>' + Object.keys(estados).sort().map(function (e) {
      return '<option value="' + UX42.escape(e) + '">' + UX42.escape(e) + '</option>';
    }).join('');
  }

  /* ---------- URL: filtros compartibles ---------- */
  var DEFS_FILTRO = [
    { key: 'proyecto', etiqueta: 'Proyecto' },
    { key: 'categoria', etiqueta: 'Categoría' },
    { key: 'nivel', etiqueta: 'Nivel' },
    { key: 'estado', etiqueta: 'Estado' },
    { key: 'q', etiqueta: 'Texto' },
    { key: 'prob', etiqueta: 'Probabilidad' },
    { key: 'imp', etiqueta: 'Impacto' }
  ];

  function aplicarFiltrosURL() {
    R.filtros.texto = UX42.getFiltro('q', '');
    R.filtros.proyecto = UX42.getFiltro('proyecto', '');
    R.filtros.categoria = UX42.getFiltro('categoria', '');
    R.filtros.nivel = UX42.getFiltro('nivel', '');
    R.filtros.estado = UX42.getFiltro('estado', '');
    R.filtros.prob = UX42.getFiltro('prob', '');
    R.filtros.imp = UX42.getFiltro('imp', '');
    $('rg-f-texto').value = R.filtros.texto;
    $('rg-f-proyecto').value = R.filtros.proyecto;
    $('rg-f-categoria').value = R.filtros.categoria;
    $('rg-f-nivel').value = R.filtros.nivel;
    $('rg-f-estado').value = R.filtros.estado;
  }

  function sincronizarURL() {
    UX42.setFiltros({
      q: R.filtros.texto, proyecto: R.filtros.proyecto, categoria: R.filtros.categoria,
      nivel: R.filtros.nivel, estado: R.filtros.estado, prob: R.filtros.prob, imp: R.filtros.imp
    }, { reemplazar: true, notificar: false });
  }

  /* ---------- matriz ---------- */
  function pintarMatriz() {
    var m = $('rg-matriz');
    var html = '<div class="esq"></div>';
    for (var imp = 1; imp <= 5; imp++) html += '<div class="eje-x">I' + imp + '</div>';
    for (var p = 5; p >= 1; p--) {
      html += '<div class="eje-y">P' + p + '</div>';
      for (var i = 1; i <= 5; i++) {
        var n = R.riesgos.filter(function (r) { return probabilidad(r) === p && impacto(r) === i; }).length;
        var activo = String(R.filtros.prob) === String(p) && String(R.filtros.imp) === String(i);
        html += '<div class="celda ' + (n ? colorCelda(p, i) : 'vacia') + (activo ? ' activa' : '') + '" '
          + 'data-prob="' + p + '" data-imp="' + i + '" title="Probabilidad ' + p + ' · Impacto ' + i
          + (n ? ' · ' + n + ' riesgo(s)' : ' · sin riesgos')
          + ' · nivel ' + nivelPorScore(p * i) + '">'
          + '<span class="n">' + (n || '·') + '</span>'
          + (n ? '<span class="min">' + nivelPorScore(p * i) + '</span>' : '')
          + '</div>';
      }
    }
    m.innerHTML = html;

    UX42.qsa('.celda', m).forEach(function (c) {
      c.addEventListener('click', function () {
        var pv = c.getAttribute('data-prob'), iv = c.getAttribute('data-imp');
        if (String(R.filtros.prob) === pv && String(R.filtros.imp) === iv) { R.filtros.prob = ''; R.filtros.imp = ''; }
        else { R.filtros.prob = pv; R.filtros.imp = iv; }
        UX42.qsa('.celda', m).forEach(function (x) { x.classList.remove('activa'); });
        if (R.filtros.prob) c.classList.add('activa');
        render();
        if (R.filtros.prob) {
          var n = filtrados().length;
          UX42.toast(n
            ? n + ' riesgo(s) en P' + pv + ' × I' + iv + ' (' + nivelPorScore(Number(pv) * Number(iv)) + ').'
            : 'No hay riesgos en P' + pv + ' × I' + iv + '.',
            n ? 'ok' : 'info', { titulo: 'Matriz de calor' });
        }
      });
    });

    var porNivel = { Critico: 0, Alto: 0, Medio: 0, Bajo: 0 };
    R.riesgos.forEach(function (r) { porNivel[nivelRiesgo(r)]++; });
    var fichas = [['Critico', 'nv-rojo'], ['Alto', 'nv-naranja'], ['Medio', 'nv-amarillo'], ['Bajo', 'nv-verde']];
    $('rg-resumen-mat').innerHTML = fichas.map(function (f) {
      return '<span class="chipmat" data-niv="' + f[0] + '"><span class="ux-b-dot ' + uxDot(f[0]) + '"></span>' + f[0] + ' · ' + porNivel[f[0]] + '</span>';
    }).join('');
    UX42.qsa('#rg-resumen-mat .chipmat').forEach(function (c) {
      c.addEventListener('click', function () {
        R.filtros.nivel = (R.filtros.nivel === c.getAttribute('data-niv')) ? '' : c.getAttribute('data-niv');
        $('rg-f-nivel').value = R.filtros.nivel;
        render();
      });
    });
  }
  function uxDot(nv) {
    return { Critico: 'ux-dot-bad', Alto: 'ux-dot-bad', Medio: 'ux-dot-warn', Bajo: 'ux-dot-ok' }[nv] || 'ux-dot-neutral';
  }

  /* ---------- render de tabla ---------- */
  function filtrados() {
    var f = R.filtros;
    var txt = (f.texto || '').toLowerCase();
    var list = R.riesgos.filter(function (r) {
      if (f.proyecto && String(r.proyecto) !== f.proyecto) return false;
      if (f.categoria && String(r.categoria) !== f.categoria) return false;
      if (f.nivel && nivelRiesgo(r) !== f.nivel) return false;
      if (f.estado && String(r.estado) !== f.estado) return false;
      if (f.prob && probabilidad(r) !== Number(f.prob)) return false;
      if (f.imp && impacto(r) !== Number(f.imp)) return false;
      if (ordenarSinPlan && planDe(r)) return false;
      if (txt) {
        var blob = [r.id, r.descripcion, r.categoria, responsableDe(r), r.proyecto_nombre, r.proyecto, r.estado, r.respuesta].join(' ').toLowerCase();
        if (blob.indexOf(txt) === -1) return false;
      }
      return true;
    });
    list.sort(function (a, b) { return scoreRiesgo(b) - scoreRiesgo(a); });
    return list;
  }

  /* Al cargar, deja seleccionado un riesgo al azar para que la ficha
     de detalle nunca aparezca vacia. */
  function preseleccionarAleatorio() {
    if (!R.riesgos.length) return;
    var idx = Math.floor(Math.random() * R.riesgos.length);
    if (idx < 0 || idx >= R.riesgos.length) idx = 0;
    var elegido = R.riesgos[idx];
    R.sel = elegido.__i;
    pintarDetalle(elegido);
    marcarFila(elegido);
    marcarCeldaOrigen(elegido);
  }

  /* Marca la celda de la matriz que corresponde al riesgo seleccionado,
     limpiando antes cualquier marca anterior. */
  function marcarCeldaOrigen(r) {
    UX42.qsa('.celda.origen-sel').forEach(function (c) { c.classList.remove('origen-sel'); });
    if (!r) return;
    var celda = celdaDe(r);
    if (celda) celda.classList.add('origen-sel');
  }

  /* Devuelve la celda de la matriz que corresponde al riesgo */
  function celdaDe(r) {
    var p = probabilidad(r), i = impacto(r);
    return document.querySelector('.celda[data-prob="' + p + '"][data-imp="' + i + '"]');
  }

  function marcarFila(r) {
    var tbody = document.querySelector('#rg-tabla tbody');
    if (!tbody) return;
    UX42.qsa('tr', tbody).forEach(function (tr) { tr.classList.remove('sel'); });
    var tr = tbody.querySelector('tr[data-i="' + r.__i + '"]');
    if (tr) { tr.classList.add('sel'); }
  }

  function render() {
    if (ordenarSinPlan) UX42.toast('Mostrando solo riesgos sin plan de respuesta.', 'warn', { titulo: 'Filtro KPI' });
    var list = filtrados();
    var tb = UX42.qs('#rg-tabla tbody');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="6"><div class="ux-empty">No hay riesgos que coincidan con los filtros seleccionados.</div></td></tr>';
    } else {
      tb.innerHTML = list.map(function (r) {
        return '<tr data-i="' + r.__i + '" class="' + (R.sel === r.__i ? 'sel' : '') + '">'
          + '<td data-label="ID"><strong>' + UX42.escape(r.id || '—') + '</strong></td>'
          + '<td data-label="Proyecto">' + UX42.escape(r.proyecto_nombre || r.proyecto || '—') + '</td>'
          + '<td data-label="Categoría">' + UX42.escape(r.categoria || '—') + '</td>'
          + '<td data-label="Nivel"><span class="badge ' + claseNivel(nivelRiesgo(r)) + '">' + normNivel(nivelRiesgo(r)) + '</span></td>'
          + '<td data-label="Estado"><span class="badge ' + claseEstado(r.estado) + '">' + UX42.escape(r.estado || '—') + '</span></td>'
          + accCell(r)
          + '</tr>';
      }).join('');
    }

    $('rg-contador').textContent = list.length + ' de ' + R.riesgos.length + ' riesgos';
    $('rg-resumen-tabla').textContent = list.length + ' registro(s) · ordenado por severidad';

    UX42.qsa('#rg-tabla tbody tr[data-i]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        R.sel = Number(tr.getAttribute('data-i'));
        UX42.qsa('#rg-tabla tbody tr').forEach(function (x) { x.classList.remove('sel'); });
        tr.classList.add('sel');
        pintarDetalle(R.riesgos[R.sel]);
      });
      var ver = tr.querySelector('[data-ver]');
      if (ver) ver.addEventListener('click', function (e) { e.stopPropagation(); tr.click(); });
      var ed = tr.querySelector('[data-editar]');
      if (ed) ed.addEventListener('click', function (e) {
        e.stopPropagation();
        abrirEdicionRiesgo(R.riesgos[Number(ed.getAttribute('data-editar'))]);
      });
    });

    UX42.actualizarChips('rg-chips', DEFS_FILTRO, function () {
      aplicarFiltrosURL();
      pintarMatriz();
      render();
    });
    sincronizarURL();
    if (R.sel !== null) pintarDetalle(R.riesgos[R.sel]);
  }

    /* Mantener visible la seleccion vigente tras re-renderizar. */
    if (R.sel !== null && R.sel !== undefined) {
      var actual = R.riesgos[R.sel];
      if (actual) marcarCeldaOrigen(actual);
    }

  function recortar(s, n) {
    s = String(s || '—');
    return s.length > n ? UX42.escape(s.slice(0, n)) + '…' : UX42.escape(s);
  }

  /* ---------- panel de detalle ---------- */
  function pintarDetalle(r) {
    if (!r) return;
    var nv = nivelRiesgo(r);
    $('rg-detalle-tag').innerHTML = '<span class="badge ' + claseNivel(nv) + '">' + nv + '</span>'
      + ' <span class="ux-small ux-muted">severidad ' + scoreRiesgo(r) + '</span>';

    var residual = '';
    if (r.residual_probabilidad !== undefined || r.residual_nivel) {
      var rn = r.residual_nivel ? normNivel(r.residual_nivel) : '';
      residual = '<div class="residual"><div class="lab ux-small ux-muted" style="font-weight:700;text-transform:uppercase;letter-spacing:.5px">Riesgo residual</div>'
        + '<div class="ux-row" style="margin-top:4px">'
        + (r.residual_probabilidad !== undefined ? '<span class="badge b-estado">P ' + UX42.escape(r.residual_probabilidad) + '</span>' : '')
        + (r.residual_impacto !== undefined ? '<span class="badge b-estado">I ' + UX42.escape(r.residual_impacto) + '</span>' : '')
        + (rn ? '<span class="badge ' + claseNivel(rn) + '">' + rn + '</span>' : '')
        + '</div></div>';
    }

    $('rg-detalle-body').innerHTML =
      '<div class="campo"><div class="lab">Descripción del riesgo</div><div class="val"><strong>' + UX42.escape(r.descripcion || '—') + '</strong></div></div>'
      + '<div class="campos-2">'
      + campoFuerte('Proyecto', (r.proyecto_nombre || r.proyecto || '—') + (r.proyecto_nombre && r.proyecto ? ' · ' + r.proyecto : ''))
      + campoFuerte('Categoría', r.categoria || '—')
      + campoNivel('Probabilidad', probabilidad(r), probabilidad(r) * 5, r.probabilidad_descriptor)
      + campoNivel('Impacto', impacto(r), impacto(r) * 5, r.impacto_descriptor)
      + campo('Respuesta', r.respuesta || '—')
      + campo('Estado', r.estado || '—')
      + campo('Responsable', responsableDe(r))
      + campo('Unidad', r.dueno_unidad || '—')
      + campo('Fecha compromiso', UX42.fmtFecha(r.fecha_compromiso || r.fecha_revision))
      + campo('Vínculo operacional', textoVinculoOperacional(r))
      + '</div>'
      + '<div class="campo"><div class="lab">Plan de acción / mitigación</div><div class="val">'
      + (planDe(r) ? UX42.escape(planDe(r)) : '<span style="color:var(--bad-fg);font-weight:700">Sin plan definido — se requiere acción del PM</span>')
      + '</div></div>'
      + residual;

    /* P4.2: el botón Editar del panel sigue el estado del riesgo seleccionado. */
    var btnDet = $('rg-det-editar');
    if (btnDet) {
      var habilitado = puedeEditarRiesgo(r);
      btnDet.disabled = !habilitado;
      btnDet.title = habilitado ? 'Editar el riesgo ' + (r.id || '') : 'Un riesgo cerrado no se puede editar (estado terminal)';
      btnDet.setAttribute('aria-label', btnDet.title);
    }
  }
  /* Corrección P4: `vinculo_operacional` llega como booleano crudo del backend;
     la ficha debe mostrar "Sí"/"No" y "—" cuando el campo no aplica. */
  function textoVinculoOperacional(r) {
    var v = r.vinculo_operacional;
    if (v === undefined || v === null || v === '') return '—';
    var detalle = r.vinculo_operacional_id ? ' · ' + r.vinculo_operacional_id : '';
    if (typeof v === 'boolean') return v ? ('Sí' + detalle) : 'No';
    var s = String(v).trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'si' || s === 'sí' || s === 'yes') return 'Sí' + detalle;
    if (s === 'false' || s === '0' || s === 'no') return 'No';
    return String(v);
  }
  function campo(lab, val) {
    return '<div class="campo"><div class="lab">' + UX42.escape(lab) + '</div><div class="val">' + UX42.escape(val) + '</div></div>';
  }
  /* Campo con el valor en negrita (proyecto, categoria) */
  function campoFuerte(lab, val) {
    return '<div class="campo"><div class="lab">' + UX42.escape(lab) + '</div>'
      + '<div class="val fuerte">' + UX42.escape(val) + '</div></div>';
  }
  /* Campo con el sombreado del nivel (probabilidad, impacto).
     `valor` es el numero 1-5; `equivalente` lo proyecta a la escala 1-25 de
     la matriz para tomar el mismo color que la celda correspondiente. */
  function campoNivel(lab, valor, equivalente, descriptor) {
    var clase = { Bajo: 'lv-bajo', Medio: 'lv-medio', Alto: 'lv-alto', Critico: 'lv-critico' }[nivelPorScore(equivalente)] || 'lv-bajo';
    var texto = valor + (descriptor ? ' · ' + descriptor : '');
    return '<div class="campo"><div class="lab">' + UX42.escape(lab) + '</div>'
      + '<div class="val"><span class="chip-nivel ' + clase + '">' + UX42.escape(texto) + '</span></div></div>';
  }

  /* ---------- eventos de filtros ---------- */
  $('rg-f-texto').addEventListener('input', function () { R.filtros.texto = this.value.trim(); ordenarSinPlan = false; render(); });
  $('rg-f-proyecto').addEventListener('change', function () { R.filtros.proyecto = this.value; render(); });
  $('rg-f-categoria').addEventListener('change', function () { R.filtros.categoria = this.value; render(); });
  $('rg-f-nivel').addEventListener('change', function () { R.filtros.nivel = this.value; pintarMatriz(); render(); });
  $('rg-f-estado').addEventListener('change', function () { R.filtros.estado = this.value; render(); });
  $('rg-b-limpiar').addEventListener('click', function () {
    R.filtros = { texto: '', proyecto: '', categoria: '', nivel: '', estado: '', prob: '', imp: '' };
    ordenarSinPlan = false;
    aplicarFiltrosURL();
    pintarMatriz();
    render();
    UX42.limpiarFiltros({ notificar: false });
    UX42.toast('Filtros restablecidos.', 'info');
  });
  $('rg-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('registro_riesgos_f05', '#rg-tabla'); });

  UX42.aplicarFiltrosDesdeURL(function () { aplicarFiltrosURL(); pintarMatriz(); render(); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  /* El botón de tema lo inyecta assets/shell.js en la barra superior y persiste
     en la clave unificada gestion_tema; esta vista no duplica el toggle heredado. */
  function iniciar() {
    cargar();
  }
})();
