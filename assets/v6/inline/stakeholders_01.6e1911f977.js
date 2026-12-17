/* V6.1 · ARQ-07: extraído de stakeholders (bloque inline) */

(function () {
  'use strict';

  var S = { kpis: {}, stakeholders: [], comunicaciones: [], proyectos: [], filtros: { texto: '', rol: '', canal: '' }, sel: null };
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- cuadrantes ---------- */
  function normCuadrante(c) {
    var s = String(c || '').toLowerCase();
    if (s.indexOf('gestion') === 0 || s.indexOf('gestión') === 0 || s.indexOf('alta') === 0) return 'q1';
    if (s.indexOf('satisf') === 0) return 'q2';
    if (s.indexOf('monitor') === 0) return 'q3';
    if (s.indexOf('inform') === 0) return 'q4';
    return '';
  }
  function cuadranteDe(e) {
    var q = normCuadrante(e.cuadrante);
    if (q) return q;
    var poder = UX42.num(e.poder), interes = UX42.num(e.interes);
    if (poder > 2.5) return interes > 2.5 ? 'q1' : 'q2';
    return interes > 2.5 ? 'q4' : 'q3';
  }
  var CUAD = {
    q1: { tit: 'Gestionar de cerca', estr: 'Alto poder · Alto interés — involucrar en todas las decisiones clave.' },
    q2: { tit: 'Mantener satisfecho', estr: 'Alto poder · Bajo interés — informar lo esencial y no saturar.' },
    q4: { tit: 'Mantener informado', estr: 'Bajo poder · Alto interés — comunicar con frecuencia y escuchar.' },
    q3: { tit: 'Monitorear', estr: 'Bajo poder · Bajo interés — seguimiento mínimo y periódico.' }
  };
  function nombreCuadrante(q) { return (CUAD[q] || {}).tit || '—'; }
  function rolDe(e) { return e.rol || e.codigo_rol || '—'; }

  /* ---------- carga ---------- */
  function cargar() {
    $('sk-contenido').classList.add('ux-hidden');
    $('sk-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('sk-carga'), cargar);

    Promise.all([
      UX42.fetchJSON('/api/stakeholders'),
      UX42.fetchJSON('/api/portafolio').catch(function () { return null; })
    ]).then(function (res) {
      var d = res[0] || {};
      S.stakeholders = (d.stakeholders || []).map(function (e, i) { e.__i = i; return e; });
      S.comunicaciones = d.plan_comunicaciones || d.comunicaciones || [];
      S.kpis = d.resumen || {};
      S.proyectos = (res[1] && res[1].proyectos) || [];

      $('sk-carga').classList.add('ux-hidden');
      $('sk-contenido').classList.remove('ux-hidden');
      pintarKPIs();
      poblarSelectores();
      pintarCuadrantes();
      render();
      renderComunicaciones();
      var pid = UX42.getFiltro('proyecto', '') || (S.proyectos[0] && S.proyectos[0].id);
      if (pid) { $('sk-sel-proyecto').value = pid; cargarRACI(pid, false); }
      else cargarRACI('', false);
      UX42.toast(S.stakeholders.length + ' stakeholders y ' + S.comunicaciones.length + ' comunicaciones planificadas.', 'ok', { titulo: 'Mapa de stakeholders' });
    }).catch(function (e) {
      console.error(e);
      $('sk-carga').classList.add('ux-hidden');
      $('sk-contenido').classList.add('ux-hidden');
      UX42.error($('sk-carga'), 'No se pudo cargar el mapa de stakeholders',
        'El servicio /api/stakeholders no respondió (' + (e.status || e.message) + '). Verifique que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Ver reportes', href: 'reportes' }, { texto: 'Volver al portafolio', href: 'portafolio' }]);
      $('sk-carga').classList.remove('ux-hidden');
      UX42.toast('No se pudo conectar con /api/stakeholders.', 'error');
    });
  }

  function contarCuad(q) { return S.stakeholders.filter(function (e) { return cuadranteDe(e) === q; }).length; }

  function pintarKPIs() {
    var k = S.kpis || {};
    var items = [
      [k.total !== undefined ? k.total : S.stakeholders.length, 'Stakeholders'],
      [(k.por_cuadrante && k.por_cuadrante['Gestionar de cerca']) || contarCuad('q1'), 'Gestionar de cerca'],
      [contarCuad('q2'), 'Mantener satisfecho'],
      [S.comunicaciones.length, 'Comunicaciones planificadas']
    ];
    $('sk-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi"><div class="v">' + UX42.fmtNum(it[0]) + '</div><div class="l">' + it[1] + '</div></div>';
    }).join('');
  }

  function poblarSelectores() {
    var roles = {};
    S.stakeholders.forEach(function (e) { if (rolDe(e) !== '—') roles[rolDe(e)] = 1; });
    $('sk-f-rol').innerHTML = '<option value="">Todos los roles</option>' + Object.keys(roles).sort().map(function (r) {
      return '<option value="' + UX42.escape(r) + '">' + UX42.escape(r) + '</option>';
    }).join('');

    var canales = {};
    S.comunicaciones.forEach(function (c) { if (c.canal) canales[c.canal] = 1; });
    $('sk-f-canal').innerHTML = '<option value="">Todos los canales</option>' + Object.keys(canales).sort().map(function (c) {
      return '<option value="' + UX42.escape(c) + '">' + UX42.escape(c) + '</option>';
    }).join('');

    var opts = S.proyectos.length
      ? S.proyectos.map(function (p) { return '<option value="' + UX42.escape(p.id) + '">' + UX42.escape(p.id + ' · ' + p.nombre) + '</option>'; }).join('')
      : S.stakeholders.reduce(function (acc, e) {
          (e.proyectos || (e.proyecto ? [e.proyecto] : [])).forEach(function (p) {
            if (acc.indexOf('value="' + UX42.escape(p) + '"') === -1) acc += '<option value="' + UX42.escape(p) + '">' + UX42.escape(p) + '</option>';
          });
          return acc;
        }, '');
    $('sk-sel-proyecto').innerHTML = opts || '<option value="">Sin proyectos disponibles</option>';
  }

  /* ---------- filtros ---------- */
  function filtrados() {
    var f = S.filtros, txt = (f.texto || '').toLowerCase();
    return S.stakeholders.filter(function (e) {
      if (f.rol && rolDe(e) !== f.rol) return false;
      if (txt) {
        var blob = [e.nombre, e.cargo, e.organizacion, rolDe(e), e.proyecto, (e.proyectos || []).join(' ')].join(' ').toLowerCase();
        if (blob.indexOf(txt) === -1) return false;
      }
      return true;
    });
  }

  function pintarCuadrantes() {
    var list = filtrados();
    var html = ['q1', 'q2', 'q4', 'q3'].map(function (q) {
      var c = CUAD[q];
      var grupo = list.filter(function (e) { return cuadranteDe(e) === q; });
      return '<div class="cuad ' + q + '">'
        + '<div class="tit">' + UX42.escape(c.tit) + ' (' + grupo.length + ')</div>'
        + '<div class="estr">' + UX42.escape(c.estr) + '</div>'
        + grupo.sort(function (a, b) { return UX42.num(b.poder) - UX42.num(a.poder); }).map(function (e) {
            return '<span class="stk-chip" data-i="' + e.__i + '" title="' + UX42.escape((e.cargo || '') + ' · ' + (e.organizacion || '')) + '">'
              + UX42.escape(e.nombre || '—')
              + '<span class="p">P' + UX42.escape(e.poder !== undefined ? e.poder : '?') + '·I' + UX42.escape(e.interes !== undefined ? e.interes : '?') + '</span></span>';
          }).join('')
        + '</div>';
    }).join('');
    $('sk-cuadrantes').innerHTML = html;
    UX42.qsa('#sk-cuadrantes .stk-chip').forEach(function (ch) {
      ch.addEventListener('click', function () {
        S.sel = Number(ch.getAttribute('data-i'));
        UX42.qsa('#sk-tabla tbody tr').forEach(function (tr) { tr.classList.toggle('sel', Number(tr.getAttribute('data-i')) === S.sel); });
        pintarDetalle(S.stakeholders[S.sel]);
      });
    });
    UX42.actualizarChips('sk-chips', [{ key: 'rol', etiqueta: 'Rol' }, { key: 'q', etiqueta: 'Texto' }], function () {
      S.filtros.rol = UX42.getFiltro('rol', ''); S.filtros.texto = UX42.getFiltro('q', '');
      $('sk-f-rol').value = S.filtros.rol; $('sk-f-texto').value = S.filtros.texto;
      pintarCuadrantes(); render();
    });
  }

  function render() {
    var list = filtrados();
    var tb = UX42.qs('#sk-tabla tbody');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="11"><div class="ux-empty">No hay stakeholders que coincidan con el filtro.</div></td></tr>';
    } else {
      tb.innerHTML = list.map(function (e) {
        var q = cuadranteDe(e);
        var proys = (e.proyectos && e.proyectos.length ? e.proyectos : (e.proyecto ? [e.proyecto] : []));
        return '<tr data-i="' + e.__i + '" class="' + (S.sel === e.__i ? 'sel' : '') + '">'
          + '<td data-label="Nombre"><strong>' + UX42.escape(e.nombre || '—') + '</strong></td>'
          + '<td data-label="Cargo">' + UX42.escape(e.cargo || '—') + '</td>'
          + '<td data-label="Organización">' + UX42.escape(e.organizacion || '—') + '</td>'
          + '<td data-label="Rol"><span class="badge b-rol">' + UX42.escape(rolDe(e)) + '</span></td>'
          + '<td data-label="Proyecto(s)" class="ux-small">' + UX42.escape(proys.join(', ') || '—') + '</td>'
          + '<td data-label="Poder" class="num">' + UX42.escape(e.poder !== undefined ? e.poder : '—') + '</td>'
          + '<td data-label="Interés" class="num">' + UX42.escape(e.interes !== undefined ? e.interes : '—') + '</td>'
          + '<td data-label="Cuadrante"><span class="badge b-cuad">' + UX42.escape(e.cuadrante || nombreCuadrante(q)) + '</span></td>'
          + '<td data-label="Estrategia" class="ux-small">' + UX42.escape(e.estrategia || '—') + '</td>'
          + '<td data-label="Canal">' + UX42.escape(e.canal || '—') + '</td>'
          + '<td data-label="Frecuencia">' + UX42.escape(e.frecuencia || '—') + '</td>'
          + '</tr>';
      }).join('');
    }
    $('sk-contador').textContent = list.length + ' de ' + S.stakeholders.length + ' stakeholders';
    UX42.setFiltros({ rol: S.filtros.rol, q: S.filtros.texto }, { reemplazar: true, notificar: false });

    UX42.qsa('#sk-tabla tbody tr[data-i]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        S.sel = Number(tr.getAttribute('data-i'));
        UX42.qsa('#sk-tabla tbody tr').forEach(function (x) { x.classList.remove('sel'); });
        tr.classList.add('sel');
        pintarDetalle(S.stakeholders[S.sel]);
      });
    });
  }

  function pintarDetalle(e) {
    if (!e) return;
    var q = cuadranteDe(e);
    var proys = (e.proyectos && e.proyectos.length ? e.proyectos : (e.proyecto ? [e.proyecto] : []));
    var coms = S.comunicaciones.filter(function (c) { return (c.stakeholder_id && c.stakeholder_id === e.id) || c.stakeholder === e.nombre; });
    $('sk-detalle-tag').innerHTML = '<span class="badge b-cuad">' + UX42.escape(e.cuadrante || nombreCuadrante(q)) + '</span>';
    $('sk-detalle-body').innerHTML = '<div class="detalle-body">'
      + '<div class="campo"><div class="lab">Stakeholder</div><div class="val"><strong>' + UX42.escape(e.nombre || '—') + '</strong><br>'
      + UX42.escape((e.cargo || '—') + ' · ' + (e.organizacion || '—')) + '</div></div>'
      + '<div class="campo"><div class="lab">Rol e influencia</div><div class="val">Rol <strong>' + UX42.escape(rolDe(e)) + '</strong> · Poder '
      + UX42.escape(e.poder !== undefined ? e.poder : '?') + '/5 · Interés ' + UX42.escape(e.interes !== undefined ? e.interes : '?') + '/5</div></div>'
      + (proys.length ? '<div class="campo"><div class="lab">Proyectos</div><div class="val">' + UX42.escape(proys.join(', ')) + '</div></div>' : '')
      + '<div class="campo"><div class="lab">Estrategia de gestión</div><div class="val">' + UX42.escape(e.estrategia || (CUAD[q] && CUAD[q].estr) || '—') + '</div></div>'
      + '<div class="campo"><div class="lab">Comunicación</div><div class="val">Canal: <strong>' + UX42.escape(e.canal || '—') + '</strong>'
      + ' · Frecuencia: ' + UX42.escape(e.frecuencia || '—')
      + (e.escalamiento ? '<br>Escalamiento: ' + UX42.escape(e.escalamiento) : '') + '</div></div>'
      + (coms.length ? '<div class="campo"><div class="lab">Comunicaciones programadas</div><div class="val">'
          + coms.map(function (c) { return '• ' + UX42.escape(c.objetivo || c.evento || '—') + ' (' + UX42.escape(c.frecuencia || '—') + ')'; }).join('<br>')
          + '</div></div>' : '')
      + '</div>';
  }

  /* ---------- plan de comunicaciones ---------- */
  function renderComunicaciones() {
    var canal = S.filtros.canal;
    var list = S.comunicaciones.filter(function (c) { return !canal || c.canal === canal; });
    var tb = UX42.qs('#sk-tabla-comunicaciones tbody');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="8"><div class="ux-empty">Sin comunicaciones planificadas para el filtro actual.</div></td></tr>';
      return;
    }
    tb.innerHTML = list.map(function (c) {
      return '<tr>'
        + '<td data-label="Stakeholder">' + UX42.escape(c.stakeholder || c.stakeholder_id || '—') + '</td>'
        + '<td data-label="Objetivo">' + UX42.escape(c.objetivo || '—') + '</td>'
        + '<td data-label="Canal"><span class="badge b-rol">' + UX42.escape(c.canal || '—') + '</span></td>'
        + '<td data-label="Frecuencia">' + UX42.escape(c.frecuencia || '—') + '</td>'
        + '<td data-label="Formato">' + UX42.escape(c.formato || '—') + '</td>'
        + '<td data-label="Responsable">' + UX42.escape(c.responsable || '—') + '</td>'
        + '<td data-label="Evento">' + UX42.escape(c.evento || '—') + '</td>'
        + '<td data-label="Proyecto">' + UX42.escape(c.proyecto || '—') + '</td>'
        + '</tr>';
    }).join('');
  }

  /* ---------- RACI ---------- */
  function cargarRACI(pid, actualizarURL) {
    if (!pid) {
      $('sk-tabla-raci').classList.add('ux-hidden');
      return;
    }
    if (actualizarURL) UX42.setFiltro('proyecto', pid, { reemplazar: true, notificar: false });
    $('sk-tabla-raci').classList.remove('ux-hidden');
    var thead = UX42.qs('#sk-tabla-raci thead');
    var tbody = UX42.qs('#sk-tabla-raci tbody');
    $('sk-raci-error').classList.add('ux-hidden');
    thead.innerHTML = '<tr><th>Actividad / entregable</th><th>Cargando…</th></tr>';
    tbody.innerHTML = '';
    $('sk-raci-meta').textContent = '';

    UX42.fetchJSON('/api/raci/' + encodeURIComponent(pid)).then(function (d) {
      d = d || {};
      var roles = d.roles || d.personas || [];
      if (!roles.length && d.actividades) {
        var set = {};
        d.actividades.forEach(function (a) {
          (a.R || []).forEach(function (r) { set[r] = rolDe2(r); });
          if (a.A) set[a.A] = rolDe2(a.A);
          (a.C || []).forEach(function (r) { set[r] = rolDe2(r); });
          (a.I || []).forEach(function (r) { set[r] = rolDe2(r); });
        });
        roles = Object.keys(set).map(function (k) { return { codigo: k, rol: set[k] }; });
      }
      var nombreRol = {};
      roles.forEach(function (r) { nombreRol[r.codigo || r.rol] = r.rol || r.codigo; });

      var actis = d.actividades || d.filas || [];
      thead.innerHTML = '<tr><th>Actividad / entregable</th>'
        + roles.map(function (r, i) {
            var cod = r.codigo || r.rol || ('R' + i);
            return '<th title="' + UX42.escape((r.rol || '') + (r.unidad ? ' · ' + r.unidad : '') + (r.titular ? ' · ' + r.titular : '')) + '">'
              + UX42.escape(cod) + '</th>';
          }).join('')
        + '<th>Segregación</th></tr>';

      if (!actis.length) {
        tbody.innerHTML = '<tr><td colspan="' + (roles.length + 2) + '"><div class="ux-empty">El proyecto no tiene matriz RACI registrada.</div></td></tr>';
      } else {
        tbody.innerHTML = actis.map(function (a) {
          var letras = {};
          if (Array.isArray(a.R)) a.R.forEach(function (x) { letras[x] = 'R'; });
          else if (a.R) letras[a.R] = 'R';
          if (Array.isArray(a.A)) a.A.forEach(function (x) { letras[x] = 'A'; });
          else if (a.A) letras[a.A] = 'A';
          var cs = Array.isArray(a.C) ? a.C : (a.C ? [a.C] : []);
          var is = Array.isArray(a.I) ? a.I : (a.I ? [a.I] : []);
          cs.forEach(function (x) { if (!letras[x]) letras[x] = 'C'; });
          is.forEach(function (x) { if (!letras[x]) letras[x] = 'I'; });

          var ok = (a.segregacion_ok !== undefined) ? a.segregacion_ok : (letras[a.A] === 'A' && cs.concat(is).indexOf(a.A) === -1);
          return '<tr>'
            + '<td><strong>' + UX42.escape(a.actividad || '—') + '</strong></td>'
            + roles.map(function (r, i) {
                var cod = r.codigo || r.rol || ('R' + i);
                var l = letras[cod];
                return '<td>' + (l ? '<span class="letra ' + l + '" title="' + UX42.escape(nombreRol[cod] || cod) + '">' + l + '</span>' : '<span class="ux-muted">·</span>') + '</td>';
              }).join('')
            + '<td>' + (ok === false ? '<span class="badge b-bad">Conflicto</span>' : '<span class="badge b-ok">OK</span>') + '</td>'
            + '</tr>';
        }).join('');
      }

      $('sk-raci-meta').textContent = (d.version ? 'Versión ' + d.version + ' · ' : '')
        + (d.fecha ? UX42.fmtFecha(d.fecha) + ' · ' : '')
        + actis.length + ' actividades · ' + roles.length + ' roles'
        + (d.fuente ? ' · Fuente ' + d.fuente : '');

      var inc = d.incidencias || [];
      $('sk-incidencias').innerHTML = inc.length
        ? '<div class="ux-small ux-muted" style="font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">Incidencias de segregación de funciones</div>'
          + inc.map(function (i) {
              return '<div class="incidencia"><strong>' + UX42.escape(i.actividad || '—') + '</strong> · ' + UX42.escape(i.mensaje || '') + '</div>';
            }).join('')
        : '';
    }).catch(function (e) {
      console.error(e);
      thead.innerHTML = '<tr><th>Actividad / entregable</th></tr>';
      tbody.innerHTML = '';
      $('sk-raci-error').classList.remove('ux-hidden');
      UX42.error($('sk-raci-error'), 'No se pudo cargar la matriz RACI de ' + pid,
        'El servicio /api/raci/' + pid + ' no respondió (' + (e.status || e.message) + ').',
        [{ texto: 'Ver portafolio', href: 'portafolio' }]);
    });
  }
  function rolDe2(r) { return typeof r === 'string' ? r : (r && r.rol) || ''; }

  /* ---------- eventos ---------- */
  $('sk-f-texto').addEventListener('input', function () { S.filtros.texto = this.value.trim(); pintarCuadrantes(); render(); });
  $('sk-f-rol').addEventListener('change', function () { S.filtros.rol = this.value; pintarCuadrantes(); render(); });
  $('sk-f-canal').addEventListener('change', function () { S.filtros.canal = this.value; renderComunicaciones(); });
  $('sk-sel-proyecto').addEventListener('change', function () { if (this.value) cargarRACI(this.value, true); });
  $('sk-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('stakeholders', '#sk-tabla'); });
  $('sk-b-csv-com').addEventListener('click', function () { UX42.exportarTablaACSV('plan_comunicaciones', '#sk-tabla-comunicaciones'); });
  $('sk-b-csv-raci') && $('sk-b-csv-raci').addEventListener('click', function () { UX42.exportarTablaACSV('matriz_raci', '#sk-tabla-raci'); });

  UX42.aplicarFiltrosDesdeURL(function () {
    var pid = UX42.getFiltro('proyecto', '');
    if (pid) cargarRACI(pid, false);
  });


  /* ============================================================
     v4.4 · Alta de stakeholder — modal con validación y POST real
     El guardado NUNCA se simula: si el endpoint falla (404/405/400/
     red), el error real se muestra dentro del modal y este no se cierra.
     ============================================================ */
  var ALT = { ov: $('sk-ov-alta'), enviando: false, previo: null };

  function enfocablesAlta() {
    return UX42.qsa('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href]', ALT.ov)
      .filter(function (el) { return el.offsetParent !== null; });
  }
  function limpiarAlta() {
    var f = $('sk-form');
    if (f) f.reset();
    var msg = $('sk-form-msg');
    if (msg) { msg.className = 'frm-msg'; msg.innerHTML = ''; }
    UX42.qsa('#sk-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    /* fecha de hoy por defecto en los campos marcados con data-hoy */
    var h = new Date();
    var iso = h.getFullYear() + '-' + ('0' + (h.getMonth() + 1)).slice(-2) + '-' + ('0' + h.getDate()).slice(-2);
    UX42.qsa('#sk-form input[type=date][data-hoy]').forEach(function (i) { if (!i.value) i.value = iso; });
  }
  function abrirAlta() {
    limpiarAlta();
    ALT.previo = document.activeElement;
    ALT.ov.classList.add('show');
    document.documentElement.style.overflow = 'hidden';
    if (window.FormSel) {
      FormSel.rellenar($('sk-a-proyecto'), 'proyecto', { placeholder: '— Seleccione proyecto —' });
      FormSel.rellenar($('sk-a-nombre'), 'empleado', { placeholder: '— Seleccione persona —' });
    }
    setTimeout(function () {
      var f = document.querySelector('#sk-form input:not([type=hidden]):not([disabled]), #sk-form select:not([disabled]), #sk-form textarea:not([disabled])') || enfocablesAlta()[0];
      if (f) { try { f.focus(); } catch (e) {} }
    }, 40);
  }
  function cerrarAlta() {
    if (!ALT.ov) return;
    ALT.ov.classList.remove('show');
    ALT.enviando = false;
    document.documentElement.style.overflow = '';
    var btn = $('sk-b-guardar');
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
    var msg = $('sk-form-msg');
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
    msg.innerHTML = '<strong>No se pudo registrar el stakeholder.</strong><ul>'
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
    UX42.qsa('#sk-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    var msg = $('sk-form-msg');
    msg.className = 'frm-msg'; msg.innerHTML = '';
    var payload = recolectarAlta();
    var errs = validarAlta(payload);
    if (errs.length) {
      errs.forEach(function (x) { marcarFalla(x.campo, x.msg); });
      try { errs[0].campo.focus(); } catch (e) {}
      return;
    }
    payload.actor = 'BRRD';
    var btn = $('sk-b-guardar');
    ALT.enviando = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Registrando…'; }
    postJSON('/api/stakeholders', payload).then(function (d) {
      var reg = d['stakeholder'] || d.registro || d.data || null;
      var folio = reg && (reg.id || reg.folio) ? (reg.id || reg.folio) : '';
      ALT.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
      cerrarAlta();
      UX42.toast('Stakeholder registrado' + (folio ? ' con folio ' + folio : '') + '.', 'ok',
        { titulo: 'Registro de stakeholders' });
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

  $('sk-b-alta').addEventListener('click', abrirAlta);
  $('sk-b-cancelar').addEventListener('click', cerrarAlta);
  $('sk-b-cerrar-alta').addEventListener('click', cerrarAlta);
  $('sk-form').addEventListener('submit', enviarAlta);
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

  var NIVE = { Alto: 4, Medio: 3, Bajo: 2 };
  function recolectarAlta() {
    var poder = val('sk-a-poder'), interes = val('sk-a-interes');
    return {
      proyecto: val('sk-a-proyecto'),
      nombre: empNombre('sk-a-nombre'),
      nombre_id: val('sk-a-nombre'),
      actividad: val('sk-a-actividad'),
      raci: val('sk-a-raci'),
      rol_raci: val('sk-a-raci'),
      rol: val('sk-a-rol'),
      /* el backend valida niveles en texto (Alto/Medio/Bajo); se envian
         tambien los valores numericos como datos extra por compatibilidad */
      poder: poder,
      interes: interes,
      poder_nivel: poder,
      interes_nivel: interes,
      poder_valor: NIVE[poder] || 3,
      interes_valor: NIVE[interes] || 3,
      canal: val('sk-a-canal'),
      frecuencia: val('sk-a-frecuencia')
    };
  }
  function validarAlta(p) {
    var out = [];
    if (!p.nombre) out.push({ campo: $('sk-a-nombre'), msg: 'Seleccione la persona (empleado).' });
    if (!p.proyecto) out.push({ campo: $('sk-a-proyecto'), msg: 'Seleccione el proyecto.' });
    if (!p.actividad) out.push({ campo: $('sk-a-actividad'), msg: 'Indique la actividad o entregable.' });
    if (!p.raci) out.push({ campo: $('sk-a-raci'), msg: 'Seleccione el rol RACI.' });
    if (!p.canal) out.push({ campo: $('sk-a-canal'), msg: 'Seleccione el canal.' });
    return out;
  }

  function iniciar() { cargar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
