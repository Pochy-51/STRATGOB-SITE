/* V6.1 · ARQ-07: extraído de gestion_proyectos (bloque inline) */

(function () {
  'use strict';
  var E = { proyectos: [], activo: null, plantillas: [], ppm: null, estructuraPid: null };

  function el(id) { return document.getElementById(id); }
  function esc(s) { return window.esc(s); }
  /* Compatibilidad con Configuración: números y moneda salen de UX42/APP_CFG */
  function num(v, d) {
    if (window.UX42 && UX42.fmtNum) { try { return UX42.fmtNum(v, d); } catch (e) {} }
    var n = Number(v);
    return isNaN(n) ? '—' : n.toLocaleString('es-DO');
  }

  /* Porcentaje con los decimales de Configuración (UX42.pct). */
  function pct(v) {
    if (window.UX42 && typeof UX42.pct === 'function') { try { return UX42.pct(v); } catch (e) {} }
    return pct(v);
  }
  function dinero(v) {
    if (window.UX42 && UX42.fmtRD) { try { return UX42.fmtRD(v, 0); } catch (e) {} }
    return 'RD$' + num(v, 0);
  }
  function fecha(iso) {
    if (!iso) return '—';
    var p = String(iso).slice(0, 10).split('-');
    return p.length === 3 ? (p[2] + '/' + p[1] + '/' + p[0]) : iso;
  }
  function aviso(txt, tipo) {
    var a = el('px-aviso');
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 6000);
  }
  function api(url, opciones) {
    return fetch(url, opciones).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, d: d }; });
    });
  }
  function post(url, cuerpo) {
    return api(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {})
    });
  }

  function claseEstado(e) {
    var t = String(e || '').toLowerCase();
    if (t.indexOf('ejec') !== -1) return 'ejecucion';
    if (t.indexOf('escen') !== -1) return 'escenario';
    return 'planificado';
  }

  function visibles() {
    var q = (el('px-buscar').value || '').toLowerCase().trim();
    var f = el('px-estado').value;
    var o = el('px-orden').value;
    var lista = (E.proyectos || []).filter(function (p) {
      if (q) {
        var texto = [p.nombre, p.codigo, p.id, p.responsable, p.portafolio, p.tipo, p.estado]
          .join(' ').toLowerCase();
        if (texto.indexOf(q) === -1) return false;
      }
      if (f !== 'todos' && claseEstado(p.estado) !== f) return false;
      return true;
    });
    if (o === 'nombre') {
      lista = lista.slice().sort(function (a, b) {
        return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es');
      });
    } else if (o === 'activo') {
      lista = lista.slice().sort(function (a, b) {
        return (b.id === E.activo ? 1 : 0) - (a.id === E.activo ? 1 : 0);
      });
    } else {
      lista = lista.slice().sort(function (a, b) {
        return String(a.codigo || a.id || '').localeCompare(String(b.codigo || b.id || ''), 'es');
      });
    }
    return lista;
  }

  function pintar() {
    var grid = el('px-grid');
    var todos = E.proyectos || [];
    var lista = visibles();
    var conteo = el('px-conteo');
    if (conteo) {
      conteo.textContent = lista.length === todos.length
        ? lista.length + ' proyecto' + (lista.length === 1 ? '' : 's')
        : lista.length + ' de ' + todos.length + ' proyectos';
    }
    if (!todos.length) {
      grid.innerHTML = '<div class="ui-vacio" role="status"><span class="ui-vacio-t">Aún no hay proyectos</span>' +
        'Cree el primer proyecto para que el cronograma y el seguimiento tengan plan.' +
        '<div class="ui-vacio-acc"><button class="ui-btn ui-btn-pri" type="button" data-nuevo>＋ Nuevo proyecto</button></div></div>';
      return;
    }
    if (!lista.length) {
      grid.innerHTML = '<div class="ui-vacio" role="status"><span class="ui-vacio-t">Ningún proyecto coincide</span>' +
        'Ajuste la búsqueda o el estado, o limpíe los filtros para ver el registro completo.' +
        '<div class="ui-vacio-acc"><button class="ui-btn ui-btn-sec" type="button" data-limpiar>Limpiar filtros</button></div></div>';
      return;
    }
    grid.innerHTML = lista.map(function (p) {
      var activo = p.id === E.activo;
      return '<article class="pry' + (activo ? ' activo' : '') + '">' +
        (activo ? '<span class="insignia">ACTIVO</span>' : '') +
        '<div class="cab"><span class="cod">' + esc(p.codigo || p.id) + '</span>' +
        '<span class="est ' + claseEstado(p.estado) + '">' + esc(p.estado || 'Planificado') + '</span></div>' +
        '<h3>' + esc(p.nombre) + '</h3>' +
        '<p class="desc">' + esc(p.descripcion || '') + '</p>' +
        '<div class="meta">' +
          '<span><b>' + esc(p.tipo || '—') + '</b></span>' +
          '<span>' + esc(p.portafolio || '—') + '</span>' +
          (p.programa ? '<span>Programa: <b>' + esc(p.programa) + '</b></span>' : '') +
          '<span>Inicio <b>' + fecha(p.inicio) + '</b></span>' +
          (p.responsable ? '<span>' + esc(p.responsable) + '</span>' : '') +
        '</div>' +
        '<div class="datos">' +
          '<div class="dato"><b>' + num(p.tareas) + '</b>actividades</div>' +
          '<div class="dato"><b>' + num(p.hitos) + '</b>hitos</div>' +
          '<div class="dato"><b>' + num(p.fases) + '</b>fases</div>' +
          '<div class="dato"><b>' + esc(p.plantilla || 'obra') + '</b>plan</div>' +
        '</div>' +
        '<div class="acc">' +
          (activo
            ? '<a class="btn pri" href="cronograma.html">Abrir cronograma →</a>'
            : '<button class="btn pri" data-abrir="' + esc(p.id) + '">Trabajar en este</button>') +
          '<button class="btn" data-dup="' + esc(p.id) + '">Duplicar</button>' +
          '<button class="btn" data-panel="' + esc(p.id) + '">KPIs</button>' +
          '<button class="btn" data-estructura="' + esc(p.id) + '">Portafolio/Programa</button>' +
          (p.protegido ? '' : '<button class="btn peligro" data-borrar="' + esc(p.id) + '">Eliminar</button>') +
        '</div>' +
      '</article>';
    }).join('');
  }

  function cargar() {
    return api('/api/proyectos').then(function (r) {
      if (!r.d.ok) { aviso('No se pudo cargar el registro.', 'err'); return; }
      E.proyectos = r.d.proyectos || [];
      E.activo = r.d.activo;
      var s = r.d.resumen || {};
      el('px-resumen').textContent = (s.total || 0) + ' proyectos · ' +
        (s.en_ejecucion || 0) + ' en ejecución · ' + (s.planificados || 0) + ' planificados';
      pintar();
      pintarPanel();
    });
  }

  function pintarPanel() {
    var pid = E.activo;
    if (!pid) { el('px-panel').classList.remove('show'); return; }
    api('/api/proyectos/' + encodeURIComponent(pid) + '/panel').then(function (r) {
      if (!r.d.ok) return;
      var p = r.d.proyecto || {};
      var k = r.d.kpis || {};
      var evm = r.d.evm || {};
      var pr = r.d.progreso || {};
      var f = r.d.fechas || {};
      el('px-panel-titulo').textContent = 'Proyecto activo: ' + (p.nombre || pid);
      el('px-panel-kpis').innerHTML =
        kpi('Avance físico', pct(k.avance_pct), (k.completadas || 0) + ' de ' + (k.tareas || 0) + ' terminadas') +
        kpi('Costo (BAC)', dinero(k.costo_total), 'Presupuesto del plan') +
        kpi('SPI', num(evm.spi, 2), 'Plazo (EV/PV)') +
        kpi('CPI', num(evm.cpi, 2), 'Costo (EV/AC)') +
        kpi('Duración', num(k.duracion_dias) + ' d', fecha(f.inicio) + ' → ' + fecha(f.fin)) +
        kpi('Críticas', num(k.criticas), 'Holgura media ' + num(k.holgura_media, 1) + ' d') +
        kpi('Avance registrado', num(pr.registradas), (pr.fecha_estado ? 'Estado ' + fecha(pr.fecha_estado) : 'Sin fecha de estado')) +
        kpi('Líneas base', ((r.lineas_base || {}).usadas || 0) + ' / ' + ((r.lineas_base || {}).maximo || 11), 'Guardadas');
      el('px-panel').classList.add('show');
    });
  }

  function kpi(l, v, p) {
    var txt = String(v == null ? '' : v);
    var clase = txt.length > 14 ? ' xlargo' : (txt.length > 10 ? ' largo' : '');
    return '<div class="kpi"><div class="l">' + esc(l) + '</div><div class="v' + clase + '">' +
      esc(txt) + '</div><div class="p">' + esc(p || '') + '</div></div>';
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('button') : null;
    if (!b) return;
    var abrir = b.getAttribute('data-abrir');
    var dup = b.getAttribute('data-dup');
    var borrar = b.getAttribute('data-borrar');
    var panel = b.getAttribute('data-panel');
    var estructura = b.getAttribute('data-estructura');
    if (b.hasAttribute('data-nuevo')) abrirModal();
    if (b.hasAttribute('data-limpiar')) {
      el('px-buscar').value = '';
      el('px-estado').value = 'todos';
      el('px-orden').value = 'codigo';
      pintar();
    }
    if (abrir) cambiarA(abrir);
    if (dup) duplicar(dup);
    if (borrar) eliminar(borrar);
    if (panel) { E.activo = panel; pintar(); pintarPanel(); }
    if (estructura) abrirEstructura(estructura);
  });

  el('px-buscar').addEventListener('input', pintar);
  el('px-estado').addEventListener('change', pintar);
  el('px-orden').addEventListener('change', pintar);

  function cambiarA(pid) {
    post('/api/proyectos/activo', { proyecto: pid }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo cambiar.', 'err'); return; }
      try { localStorage.setItem('gestion.proyecto', pid); } catch (e) {}
      aviso('Ahora trabaja en «' + (r.d.proyecto || {}).nombre + '».');
      location.href = 'cronograma.html';
    });
  }

  function duplicar(pid) {
    post('/api/proyectos/' + encodeURIComponent(pid) + '/duplicar', {})
      .then(function (r) {
        if (!r.d.ok) { aviso(r.d.error || 'No se pudo duplicar.', 'err'); return; }
        aviso('Escenario creado: ' + ((r.d.proyecto || {}).nombre || ''));
        cargar();
      });
  }

  function eliminar(pid) {
    if (!confirm('¿Eliminar este proyecto del registro? Se perderán su avance y sus líneas base.')) return;
    api('/api/proyectos/' + encodeURIComponent(pid), { method: 'DELETE' }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo eliminar.', 'err'); return; }
      aviso('Proyecto eliminado.');
      cargar();
    });
  }

  /* ---------------- Alta de proyecto ---------------- */
  function abrirModal() {
    el('px-modal').classList.add('show');
    el('f-nombre').focus();
  }
  function cerrarModal() { el('px-modal').classList.remove('show'); }

  function cargarPlantillas() {
    return api('/api/plantillas').then(function (r) {
      E.plantillas = (r.d.plantillas || []);
      el('f-plantilla').innerHTML = E.plantillas.map(function (p) {
        return '<option value="' + esc(p.id) + '">' + esc(p.nombre) +
          ' · ' + (p.actividades || 0) + ' actividades</option>';
      }).join('');
    });
  }

  function crear() {
    var datos = {
      nombre: el('f-nombre').value.trim(),
      codigo: el('f-codigo').value.trim(),
      inicio: el('f-inicio').value,
      tipo: el('f-tipo').value,
      portafolio: el('f-portafolio').value,
      programa: el('f-programa').value,
      responsable: el('f-responsable').value.trim(),
      estado: el('f-estado').value,
      plantilla: el('f-plantilla').value,
      descripcion: el('f-desc').value.trim()
    };
    if (!datos.nombre) { aviso('Escribe un nombre para el proyecto.', 'err'); return; }
    if (!datos.plantilla) { aviso('Elige una plantilla de cronograma.', 'err'); return; }
    var b = el('px-crear');
    b.disabled = true;
    post('/api/proyectos', datos).then(function (r) {
      b.disabled = false;
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo crear.', 'err'); return; }
      cerrarModal();
      el('f-nombre').value = '';
      el('f-codigo').value = '';
      el('f-desc').value = '';
      aviso('Proyecto creado: ' + ((r.d.proyecto || {}).nombre || ''));
      cargar();
    });
  }

  /* ---------------- PPM: subportafolios y programas ---------------- */
  function opciones(select, lista, etiqueta, vacio) {
    if (!select) return;
    var html = vacio ? '<option value="">' + esc(vacio) + '</option>' : '';
    (lista || []).forEach(function (x) {
      html += '<option value="' + esc(x.codigo) + '">' + esc((x.nombre || x.codigo) +
        (etiqueta ? ' · ' + etiqueta : '')) + '</option>';
    });
    select.innerHTML = html || '<option value="">Sin opciones</option>';
  }

  function programasDe(sub) {
    return ((E.ppm || {}).programas || []).filter(function (p) {
      return !sub || String(p.subportafolio || '') === String(sub);
    });
  }

  function llenarProgramas(selectId, sub, valor) {
    var select = el(selectId);
    if (!select) return;
    select.innerHTML = '<option value="">Sin programa</option>' +
      programasDe(sub).map(function (p) {
        return '<option value="' + esc(p.codigo) + '">' + esc(p.nombre || p.codigo) + '</option>';
      }).join('');
    if (valor) select.value = valor;
  }

  function cargarPPM() {
    return api('/api/v62/ppm/catalogos').then(function (r) {
      if (!r.d.ok) throw new Error(r.d.error || 'catálogo PPM no disponible');
      E.ppm = r.d;
      var subs = r.d.subportafolios || [];
      opciones(el('f-portafolio'), subs);
      var dflt = r.d.subportafolio_default || '';
      if (dflt) el('f-portafolio').value = dflt;
      llenarProgramas('f-programa', el('f-portafolio').value, '');
      opciones(el('px-est-portafolio'), subs);
    }).catch(function () {
      var base = [
        { codigo: 'Transformación digital', nombre: 'Transformación digital' },
        { codigo: 'Crédito', nombre: 'Crédito' },
        { codigo: 'Medios de pago', nombre: 'Medios de pago' },
        { codigo: 'Construcción', nombre: 'Construcción' },
        { codigo: 'PLATAFORMA', nombre: 'PLATAFORMA' }
      ];
      opciones(el('f-portafolio'), base);
      llenarProgramas('f-programa', '', '');
    });
  }

  function abrirEstructura(pid) {
    var proyecto = (E.proyectos || []).filter(function (p) { return p.id === pid; })[0];
    if (!proyecto) return;
    E.estructuraPid = pid;
    el('px-est-proyecto').value = (proyecto.nombre || '') + ' (' + (proyecto.id || pid) + ')';
    if (!el('px-est-portafolio').options.length) {
      opciones(el('px-est-portafolio'), ((E.ppm || {}).subportafolios || []));
    }
    // Si el portafolio actual es un valor heredado, se muestra como opción
    // seleccionable sólo si sigue existiendo; el cambio debe ser a uno vigente.
    var actual = proyecto.portafolio || '';
    var existe = Array.prototype.some.call(el('px-est-portafolio').options, function (o) {
      return o.value === actual;
    });
    if (!existe && actual) {
      el('px-est-portafolio').insertAdjacentHTML('afterbegin',
        '<option value="' + esc(actual) + '">' + esc(actual) + ' (actual)</option>');
    }
    el('px-est-portafolio').value = actual;
    llenarProgramas('px-est-programa', actual, proyecto.programa || '');
    el('px-est-motivo').value = '';
    el('px-estructura-modal').classList.add('show');
    el('px-est-motivo').focus();
  }

  function cerrarEstructura() {
    el('px-estructura-modal').classList.remove('show');
    E.estructuraPid = null;
  }

  function solicitarEstructura() {
    if (!E.estructuraPid) return;
    var motivo = el('px-est-motivo').value.trim();
    if (!motivo) { aviso('Indique el motivo del cambio.', 'err'); return; }
    var b = el('px-est-solicitar');
    b.disabled = true;
    post('/api/v62/ppm/proyectos/' + encodeURIComponent(E.estructuraPid) + '/cambio', {
      portafolio: el('px-est-portafolio').value,
      programa: el('px-est-programa').value,
      motivo: motivo
    }).then(function (r) {
      b.disabled = false;
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo registrar la solicitud.', 'err'); return; }
      cerrarEstructura();
      aviso('Solicitud registrada. Otro usuario autorizado de nivel igual o superior debe aprobarla en Portafolios y programas.');
    }).catch(function () {
      b.disabled = false;
      aviso('No se pudo registrar la solicitud.', 'err');
    });
  }

  el('f-portafolio').addEventListener('change', function () {
    llenarProgramas('f-programa', this.value, '');
  });
  el('px-est-portafolio').addEventListener('change', function () {
    llenarProgramas('px-est-programa', this.value, '');
  });
  el('px-estructura-cerrar').addEventListener('click', cerrarEstructura);
  el('px-est-cancelar').addEventListener('click', cerrarEstructura);
  el('px-est-solicitar').addEventListener('click', solicitarEstructura);
  el('px-estructura-modal').addEventListener('click', function (ev) {
    if (ev.target === el('px-estructura-modal')) cerrarEstructura();
  });

  el('px-nuevo').addEventListener('click', abrirModal);
  el('px-cerrar').addEventListener('click', cerrarModal);
  el('px-cancelar').addEventListener('click', cerrarModal);
  el('px-crear').addEventListener('click', crear);
  el('px-recargar').addEventListener('click', function () { cargar(); });
  el('px-modal').addEventListener('click', function (ev) {
    if (ev.target === el('px-modal')) cerrarModal();
  });

  cargarPlantillas();
  cargarPPM();
  cargar();
})();
