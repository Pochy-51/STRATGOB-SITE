/* V6.1 · ARQ-07: extraído de issues (bloque inline) */

(function () {
  'use strict';

  var S = {
    kpis: {},
    issues: [],
    filtros: { texto: '', prioridad: '', proyecto: '', estado: '', vence: '' },
    sel: null
  };
  var $ = function (id) { return document.getElementById(id); };
  var ORDEN_PRIO = { Critica: 0, Critico: 0, Alta: 1, Media: 2, Baja: 3 };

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

  function ovDetalle() { return $('is-ov-detalle'); }
  function cerrarDetalle() { cerrarModal(ovDetalle()); }
  function abrirDetalle(i) {
    if (!i) return;
    pintarDetalle(i);
    abrirModal(ovDetalle());
  }

  function normPrioridad(p) {
    var s = String(p || '').toLowerCase();
    if (s.indexOf('crit') === 0) return 'Critica';
    if (s.indexOf('alta') === 0 || s === 'alto') return 'Alta';
    if (s.indexOf('media') === 0 || s === 'medio') return 'Media';
    if (s.indexOf('baja') === 0 || s === 'bajo') return 'Baja';
    return p ? String(p) : 'Media';
  }
  function clasePrioridad(p) {
    return { Critica: 'b-critica', Alta: 'b-alta', Media: 'b-media', Baja: 'b-baja' }[normPrioridad(p)] || 'b-estado';
  }
  function claseEstado(e) {
    var s = String(e || '').toLowerCase();
    if (s.indexOf('abiert') === 0) return 'b-abierto';
    if (s.indexOf('progres') === 0 || s.indexOf('tratamiento') === 0) return 'b-progreso';
    if (s.indexOf('bloq') === 0) return 'b-bloqueado';
    if (s.indexOf('resuel') === 0 || s.indexOf('cerr') === 0) return 'b-resuelto';
    if (s.indexOf('escal') === 0) return 'b-escalado';
    return 'b-estado';
  }
  function esCerrado(i) {
    var s = String(i.estado || '').toLowerCase();
    return s.indexOf('resuel') === 0 || s.indexOf('cerr') === 0;
  }
  function diasRestantes(i) {
    if (i.dias_restantes !== undefined && i.dias_restantes !== null) return Number(i.dias_restantes);
    var f = i.fecha_compromiso;
    if (!f) return null;
    var d = new Date(f);
    if (isNaN(d.getTime())) return null;
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    d.setHours(0, 0, 0, 0);
    return Math.round((d - hoy) / 86400000);
  }
  function impLista(i) {
    var v = i.impacto;
    if (!v) return [];
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') return v.split(/[,;\/]/).map(function (x) { return x.trim(); }).filter(Boolean);
    return [String(v)];
  }

  /* ---------------- carga ---------------- */
  function cargar() {
    $('is-contenido').classList.add('ux-hidden');
    $('is-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('is-carga'), cargar);

    UX42.fetchJSON('/api/issues').then(function (d) {
      d = d || {};
      S.issues = (d.issues || d.registros || d.items || []).map(function (i, idx) { i.__i = idx; return i; });
      S.kpis = d.kpis || {};
      $('is-carga').classList.add('ux-hidden');
      $('is-contenido').classList.remove('ux-hidden');
      pintarKPIs();
      poblarSelectores();
      aplicarFiltrosURL();
      render();
      UX42.toast(S.issues.length + ' issues cargados.', 'ok', { titulo: 'Registro de issues' });
    }).catch(function (e) {
      console.error(e);
      $('is-carga').classList.add('ux-hidden');
      $('is-contenido').classList.add('ux-hidden');
      UX42.error($('is-carga'), 'No se pudo cargar el registro de issues',
        'El servicio /api/issues no respondió (' + (e.status || e.message) + '). Verifique que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Ver riesgos', href: 'riesgos' }, { texto: 'Volver al portafolio', href: 'portafolio' }]);
      $('is-carga').classList.remove('ux-hidden');
      UX42.toast('No se pudo conectar con /api/issues.', 'error');
    });
  }

  function numK(k, a, b) {
    if (k[a] !== undefined && k[a] !== null) return k[a];
    if (b && k[b] !== undefined && k[b] !== null) return k[b];
    return undefined;
  }
  function contar(fn) { return S.issues.filter(fn).length; }

  function pintarKPIs() {
    var k = S.kpis || {};
    var vencidos = contar(function (i) {
      var d = diasRestantes(i);
      return !esCerrado(i) && d !== null && d < 0;
    });
    var items = [
      { id: 'total', v: (k.total !== undefined ? k.total : S.issues.length), l: 'Issues totales', c: '' },
      { id: 'alta', v: numK(k, 'alta', 'altas') !== undefined ? numK(k, 'alta', 'altas') : contar(function (i) { return normPrioridad(i.prioridad) === 'Alta'; }), l: 'Prioridad alta', c: 'k-alta' },
      { id: 'media', v: numK(k, 'media', 'medias') !== undefined ? numK(k, 'media', 'medias') : contar(function (i) { return normPrioridad(i.prioridad) === 'Media'; }), l: 'Prioridad media', c: 'k-media' },
      { id: 'abiertos', v: numK(k, 'abiertos') !== undefined ? k.abiertos : contar(function (i) { return !esCerrado(i); }), l: 'Abiertos', c: '' },
      { id: 'vencidos', v: numK(k, 'vencidos') !== undefined ? k.vencidos : vencidos, l: 'Compromisos vencidos', c: 'k-venc' }
    ];
    $('is-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi ' + it.c + '" data-kpi="' + it.id + '" title="Clic para filtrar"><div class="v">' + UX42.fmtNum(it.v) + '</div><div class="l">' + it.l + '</div></div>';
    }).join('');

    UX42.qsa('#is-kpis .kpi').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-kpi');
        S.filtros.prioridad = ''; S.filtros.vence = ''; S.filtros.estado = '';
        if (id === 'alta') S.filtros.prioridad = 'Alta';
        if (id === 'media') S.filtros.prioridad = 'Media';
        if (id === 'vencidos') S.filtros.vence = 'vencidos';
        if (id === 'abiertos') S.filtros.estado = '';
        $('is-f-prioridad').value = S.filtros.prioridad;
        $('is-f-vence').value = S.filtros.vence;
        UX42.qsa('#is-kpis .kpi').forEach(function (x) { x.classList.remove('activo'); });
        el.classList.add('activo');
        render();
      });
    });
  }

  function poblarSelectores() {
    var prios = {}, proys = {}, estados = {};
    S.issues.forEach(function (i) {
      prios[normPrioridad(i.prioridad)] = 1;
      if (i.proyecto) proys[i.proyecto] = i.proyecto_nombre || i.proyecto;
      if (i.estado) estados[i.estado] = 1;
    });
    $('is-f-prioridad').innerHTML = '<option value="">Todas las prioridades</option>'
      + ['Critica', 'Alta', 'Media', 'Baja'].filter(function (p) { return prios[p]; }).map(function (p) {
        return '<option value="' + p + '">' + p + '</option>';
      }).join('');
    $('is-f-proyecto').innerHTML = '<option value="">Todos los proyectos</option>' + Object.keys(proys).sort().map(function (id) {
      return '<option value="' + UX42.escape(id) + '">' + UX42.escape(proys[id] + (id !== proys[id] ? ' (' + id + ')' : '')) + '</option>';
    }).join('');
    $('is-f-estado').innerHTML = '<option value="">Todos los estados</option>' + Object.keys(estados).sort().map(function (e) {
      return '<option value="' + UX42.escape(e) + '">' + UX42.escape(e) + '</option>';
    }).join('');
  }

  var DEFS = [
    { key: 'q', etiqueta: 'Texto' },
    { key: 'prioridad', etiqueta: 'Prioridad' },
    { key: 'proyecto', etiqueta: 'Proyecto' },
    { key: 'estado', etiqueta: 'Estado' },
    { key: 'vence', etiqueta: 'Compromiso', map: { vencidos: 'Vencidos', '7': 'Vencen en 7 días', '30': 'Vencen en 30 días' } }
  ];

  function aplicarFiltrosURL() {
    S.filtros.texto = UX42.getFiltro('q', '');
    S.filtros.prioridad = UX42.getFiltro('prioridad', '');
    S.filtros.proyecto = UX42.getFiltro('proyecto', '');
    S.filtros.estado = UX42.getFiltro('estado', '');
    S.filtros.vence = UX42.getFiltro('vence', '');
    $('is-f-texto').value = S.filtros.texto;
    $('is-f-prioridad').value = S.filtros.prioridad;
    $('is-f-proyecto').value = S.filtros.proyecto;
    $('is-f-estado').value = S.filtros.estado;
    $('is-f-vence').value = S.filtros.vence;
  }
  function sincronizarURL() {
    UX42.setFiltros({
      q: S.filtros.texto, prioridad: S.filtros.prioridad, proyecto: S.filtros.proyecto,
      estado: S.filtros.estado, vence: S.filtros.vence
    }, { reemplazar: true, notificar: false });
  }

  function filtrados() {
    var f = S.filtros, txt = (f.texto || '').toLowerCase();
    var list = S.issues.filter(function (i) {
      if (f.prioridad && normPrioridad(i.prioridad) !== f.prioridad) return false;
      if (f.proyecto && String(i.proyecto) !== f.proyecto) return false;
      if (f.estado && String(i.estado) !== f.estado) return false;
      var d = diasRestantes(i);
      if (f.vence === 'vencidos' && !(!esCerrado(i) && d !== null && d < 0)) return false;
      if (f.vence === '7' && !(!esCerrado(i) && d !== null && d >= 0 && d <= 7)) return false;
      if (f.vence === '30' && !(!esCerrado(i) && d !== null && d >= 0 && d <= 30)) return false;
      if (txt) {
        var blob = [i.id, i.titulo, i.descripcion, i.responsable, i.proyecto_nombre, i.proyecto, i.estado, i.origen].join(' ').toLowerCase();
        if (blob.indexOf(txt) === -1) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      var ca = esCerrado(a) ? 1 : 0, cb = esCerrado(b) ? 1 : 0;
      if (ca !== cb) return ca - cb;
      var pa = ORDEN_PRIO[normPrioridad(a.prioridad)];
      var pb = ORDEN_PRIO[normPrioridad(b.prioridad)];
      if (pa !== pb) return (pa === undefined ? 9 : pa) - (pb === undefined ? 9 : pb);
      var da = diasRestantes(a), db = diasRestantes(b);
      return (da === null ? 9999 : da) - (db === null ? 9999 : db);
    });
    return list;
  }

  function render() {
    var list = filtrados();
    var tb = UX42.qs('#is-tabla tbody');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="12"><div class="ux-empty">No hay issues que coincidan con los filtros seleccionados.</div></td></tr>';
    } else {
      tb.innerHTML = list.map(function (i) {
        var d = diasRestantes(i);
        var venc = !esCerrado(i) && d !== null && d < 0;
        var claseDias = d === null ? '' : (d < 0 ? 'bad' : (d <= 7 ? 'warn' : 'ok'));
        var txtDias = d === null ? '—' : (d < 0 ? 'Vencido (' + Math.abs(d) + ' d)' : (d === 0 ? 'Hoy' : d + ' d'));
        var imps = impLista(i);
        return '<tr data-i="' + i.__i + '" class="' + (venc ? 'vencido' : '') + (S.sel === i.__i ? ' sel' : '') + '">'
          + '<td data-label="ID"><strong>' + UX42.escape(i.id || '—') + '</strong></td>'
          + '<td data-label="Proyecto">' + UX42.escape(i.proyecto_nombre || i.proyecto || '—') + '</td>'
          + '<td data-label="Título" style="max-width:340px">' + UX42.escape(i.titulo || i.descripcion || '—') + '</td>'
          + '<td data-label="Prioridad"><span class="badge ' + clasePrioridad(i.prioridad) + '">' + normPrioridad(i.prioridad) + '</span></td>'
          + '<td data-label="Estado"><span class="badge ' + claseEstado(i.estado) + '">' + UX42.escape(i.estado || '—') + '</span></td>'
          + '<td data-label="Impacto"><span class="chips-imp">' + imps.slice(0, 3).map(function (x) {
              return '<span class="chip-imp">' + UX42.escape(x) + '</span>';
            }).join('') + (imps.length > 3 ? '<span class="chip-imp">+' + (imps.length - 3) + '</span>' : '') + '</span></td>'
          + '<td data-label="Responsable">' + UX42.escape(i.responsable || '—') + '</td>'
          + '<td data-label="Fecha compromiso">' + UX42.fmtFecha(i.fecha_compromiso) + '</td>'
          + '<td data-label="Días restantes" class="num"><span class="dias ' + claseDias + '">' + UX42.escape(txtDias) + '</span></td>'
          + '<td data-label="Origen">' + UX42.escape(i.origen || '—') + '</td>'
          + '<td data-label="Escalado"><span class="badge ' + (i.escalado ? 'b-escalado' : 'b-estado') + '">' + (i.escalado ? 'Sí' : 'No') + '</span></td>'
          + '<td data-label="Detalle"><button type="button" class="ux-btn ux-btn-sm" data-detalle="' + i.__i + '"'
          + ' title="Ver el detalle del issue ' + UX42.escape(i.id || '') + '"'
          + ' aria-label="Ver el detalle del issue ' + UX42.escape(i.id || '') + '">Detalle</button></td>'
          + '</tr>';
      }).join('');
    }

    $('is-contador').textContent = list.length + ' de ' + S.issues.length + ' issues';
    $('is-resumen').textContent = list.length + ' registro(s) · prioridad y vencimiento primero';

    UX42.qsa('#is-tabla tbody tr[data-i]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        S.sel = Number(tr.getAttribute('data-i'));
        UX42.qsa('#is-tabla tbody tr').forEach(function (x) { x.classList.remove('sel'); });
        tr.classList.add('sel');
        abrirDetalle(S.issues[S.sel]);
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

    UX42.actualizarChips('is-chips', DEFS, function () { aplicarFiltrosURL(); render(); });
    sincronizarURL();
    if (S.sel !== null) pintarDetalle(S.issues[S.sel]);
  }

  function pintarDetalle(i) {
    if (!i) return;
    var d = diasRestantes(i);
    var venc = !esCerrado(i) && d !== null && d < 0;
    $('is-detalle-tag').innerHTML = '<span class="badge ' + clasePrioridad(i.prioridad) + '">' + normPrioridad(i.prioridad) + '</span>'
      + (venc ? ' <span class="badge b-alta">Compromiso vencido</span>' : '');
    var imps = impLista(i);
    $('is-detalle-body').innerHTML = '<div class="detalle-body">'
      + '<div class="campo"><div class="lab">Título / descripción</div><div class="val"><strong>' + UX42.escape(i.titulo || '—') + '</strong>'
      + (i.descripcion && i.descripcion !== i.titulo ? '<br>' + UX42.escape(i.descripcion) : '') + '</div></div>'
      + '<div class="campos-2">'
      + campo('Proyecto', (i.proyecto_nombre || i.proyecto || '—') + (i.proyecto_nombre && i.proyecto ? ' · ' + i.proyecto : ''))
      + campo('Estado', i.estado || '—')
      + campo('Responsable', i.responsable || '—')
      + campo('Origen', i.origen || '—')
      + campo('Fecha de identificación', UX42.fmtFecha(i.fecha_identificacion))
      + campo('Fecha compromiso', UX42.fmtFecha(i.fecha_compromiso))
      + campo('Días restantes', d === null ? '—' : (d < 0 ? 'Vencido hace ' + Math.abs(d) + ' día(s)' : d + ' día(s)'))
      + campo('Escalado', i.escalado ? 'Sí' : 'No')
      + campo('Riesgo vinculado', i.vinculo_riesgo || '—')
      + campo('Cambio vinculado', i.vinculo_cambio || '—')
      + '</div>'
      + '<div class="campo"><div class="lab">Impacto</div><div class="val"><span class="chips-imp">'
      + (imps.length ? imps.map(function (x) { return '<span class="chip-imp">' + UX42.escape(x) + '</span>'; }).join('') : '—')
      + '</span></div></div>'
      + '</div>';

  }
  function campo(l, v) {
    return '<div class="campo"><div class="lab">' + UX42.escape(l) + '</div><div class="val">' + UX42.escape(v) + '</div></div>';
  }

  $('is-f-texto').addEventListener('input', function () { S.filtros.texto = this.value.trim(); render(); });
  $('is-f-prioridad').addEventListener('change', function () { S.filtros.prioridad = this.value; render(); });
  $('is-f-proyecto').addEventListener('change', function () { S.filtros.proyecto = this.value; render(); });
  $('is-f-estado').addEventListener('change', function () { S.filtros.estado = this.value; render(); });
  $('is-f-vence').addEventListener('change', function () { S.filtros.vence = this.value; render(); });
  $('is-b-limpiar').addEventListener('click', function () {
    S.filtros = { texto: '', prioridad: '', proyecto: '', estado: '', vence: '' };
    aplicarFiltrosURL(); render(); UX42.limpiarFiltros({ notificar: false }); UX42.toast('Filtros restablecidos.', 'info');
  });
  $('is-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('registro_issues_f06', '#is-tabla'); });

  /* ---------- wiring de la ventana flotante de detalle (v4.4) ---------- */
  UX42.qsa('[data-is-cerrar]').forEach(function (b) { b.addEventListener('click', cerrarDetalle); });
  ovDetalle().addEventListener('click', function (e) { if (e.target === this) cerrarDetalle(); });

  UX42.aplicarFiltrosDesdeURL(function () { aplicarFiltrosURL(); render(); });


  /* ============================================================
     v4.4 · Alta de issue — modal con validación y POST real
     El guardado NUNCA se simula: si el endpoint falla (404/405/400/
     red), el error real se muestra dentro del modal y este no se cierra.
     ============================================================ */
  var ALT = { ov: $('is-ov-alta'), enviando: false, previo: null };

  function enfocablesAlta() {
    return UX42.qsa('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href]', ALT.ov)
      .filter(function (el) { return el.offsetParent !== null; });
  }
  function limpiarAlta() {
    var f = $('is-form');
    if (f) f.reset();
    var msg = $('is-form-msg');
    if (msg) { msg.className = 'frm-msg'; msg.innerHTML = ''; }
    UX42.qsa('#is-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    /* fecha de hoy por defecto en los campos marcados con data-hoy */
    var h = new Date();
    var iso = h.getFullYear() + '-' + ('0' + (h.getMonth() + 1)).slice(-2) + '-' + ('0' + h.getDate()).slice(-2);
    UX42.qsa('#is-form input[type=date][data-hoy]').forEach(function (i) { if (!i.value) i.value = iso; });
  }
  function abrirAlta() {
    limpiarAlta();
    ALT.previo = document.activeElement;
    ALT.ov.classList.add('show');
    document.documentElement.style.overflow = 'hidden';
    if (window.FormSel) {
      FormSel.rellenar($('is-a-proyecto'), 'proyecto', { placeholder: '— Seleccione proyecto —' });
      FormSel.rellenar($('is-a-responsable'), 'empleado', { placeholder: '— Seleccione persona —' });
    }
    setTimeout(function () {
      var f = document.querySelector('#is-form input:not([type=hidden]):not([disabled]), #is-form select:not([disabled]), #is-form textarea:not([disabled])') || enfocablesAlta()[0];
      if (f) { try { f.focus(); } catch (e) {} }
    }, 40);
  }
  function cerrarAlta() {
    if (!ALT.ov) return;
    ALT.ov.classList.remove('show');
    ALT.enviando = false;
    document.documentElement.style.overflow = '';
    var btn = $('is-b-guardar');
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
    var msg = $('is-form-msg');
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
    msg.innerHTML = '<strong>No se pudo registrar el issue.</strong><ul>'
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
    UX42.qsa('#is-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    var msg = $('is-form-msg');
    msg.className = 'frm-msg'; msg.innerHTML = '';
    var payload = recolectarAlta();
    var errs = validarAlta(payload);
    if (errs.length) {
      errs.forEach(function (x) { marcarFalla(x.campo, x.msg); });
      try { errs[0].campo.focus(); } catch (e) {}
      return;
    }
    payload.actor = 'BRRD';
    var btn = $('is-b-guardar');
    ALT.enviando = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Registrando…'; }
    postJSON('/api/issues', payload).then(function (d) {
      var reg = d['issue'] || d.registro || d.data || null;
      var folio = reg && (reg.id || reg.folio) ? (reg.id || reg.folio) : '';
      ALT.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
      cerrarAlta();
      UX42.toast('Issue registrado' + (folio ? ' con folio ' + folio : '') + '.', 'ok',
        { titulo: 'Registro de issues F06' });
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

  $('is-b-alta').addEventListener('click', abrirAlta);
  $('is-b-cancelar').addEventListener('click', cerrarAlta);
  $('is-b-cerrar-alta').addEventListener('click', cerrarAlta);
  $('is-form').addEventListener('submit', enviarAlta);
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

  var MAPA_PRIORIDAD = { Alto: 'Alta', Medio: 'Media', Bajo: 'Baja' };
  var MAPA_IMPACTO = { 'Alcance': 'Alcance', 'Plazo': 'Plazo', 'Costo': 'Costo', 'Calidad': 'Calidad', 'Cumplimiento': 'Cumplimiento', 'Reputación': 'Reputacion' };
  var MAPA_ORIGEN = { 'Interno': 'Interno', 'Proveedor': 'Proveedor', 'Regulatorio': 'Regulatorio', 'Tecnológico': 'Tecnologico', 'Cliente': 'Cliente', 'Otro': 'Otro' };
  var MAPA_ESTADO = { 'Abierto': 'Abierto', 'En análisis': 'En analisis', 'En resolución': 'En resolucion', 'Resuelto': 'Resuelto', 'Cerrado': 'Cerrado', 'Escalado': 'Escalado' };
  function recolectarAlta() {
    var nivel = val('is-a-nivel');
    return {
      proyecto: val('is-a-proyecto'),
      titulo: val('is-a-titulo'),
      descripcion: val('is-a-descripcion'),
      impacto: [MAPA_IMPACTO[val('is-a-dimension')] || val('is-a-dimension')],
      impacto_nivel: nivel,
      prioridad: MAPA_PRIORIDAD[nivel] || 'Media',
      origen: MAPA_ORIGEN[val('is-a-origen')] || val('is-a-origen'),
      estado: MAPA_ESTADO[val('is-a-estado')] || val('is-a-estado'),
      responsable: empNombre('is-a-responsable'),
      responsable_id: val('is-a-responsable'),
      fecha_identificacion: val('is-a-fecha-id'),
      fecha_compromiso: val('is-a-fecha'),
      registrador: 'BRRD'
    };
  }
  function validarAlta(p) {
    var out = [];
    if (!p.proyecto) out.push({ campo: $('is-a-proyecto'), msg: 'Seleccione el proyecto.' });
    if (p.titulo.length < 10 || p.titulo.length > 120) out.push({ campo: $('is-a-titulo'), msg: 'El título debe tener entre 10 y 120 caracteres (actual: ' + p.titulo.length + ').' });
    if (p.descripcion.length < 100) out.push({ campo: $('is-a-descripcion'), msg: 'La descripción debe tener al menos 100 caracteres (actual: ' + p.descripcion.length + ').' });
    if (!p.impacto[0]) out.push({ campo: $('is-a-dimension'), msg: 'Seleccione la dimensión del impacto.' });
    if (!p.responsable) out.push({ campo: $('is-a-responsable'), msg: 'Seleccione el responsable.' });
    if (!p.fecha_identificacion) out.push({ campo: $('is-a-fecha-id'), msg: 'Indique la fecha de identificación.' });
    if (!p.fecha_compromiso) out.push({ campo: $('is-a-fecha'), msg: 'Indique la fecha compromiso.' });
    return out;
  }

  function iniciar() { cargar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
