/* V6.2 · Centro de capacidades: consume /api/v62/* y construye listas y
   formularios desde el catálogo declarativo del backend. */
(function () {
  'use strict';
  var API = '/api/v62';
  var estado = { tipos: [], modulos: {}, actual: null, objetos: [], grupos: {}, ppm: null };

  function $(id) { return document.getElementById(id); }
  function texto(valor) { return valor === null || valor === undefined ? '' : String(valor); }
  function escapar(valor) {
    return texto(valor).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function aviso(msg) {
    var el = $('v62-aviso');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { el.hidden = true; }, 4200);
  }

  async function api(ruta, opciones) {
    var respuesta = await fetch(API + ruta, Object.assign({
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    }, opciones || {}));
    var datos = {};
    try { datos = await respuesta.json(); } catch (e) { datos = { ok: false, error: 'respuesta no JSON' }; }
    if (!respuesta.ok || datos.ok === false) {
      throw new Error(datos.error || ('HTTP ' + respuesta.status));
    }
    return datos;
  }

  function cuerpoJson(datos) {
    return { method: 'POST', body: JSON.stringify(datos || {}) };
  }

  /* ---------------------------------------------------------------- KPIs */
  function pintarKpis() {
    var totalTipos = estado.tipos.length;
    var conDatos = estado.tipos.filter(function (t) { return (t.total || 0) > 0; }).length;
    var objetos = estado.tipos.reduce(function (a, t) { return a + (t.total || 0); }, 0);
    $('v62-kpis').innerHTML =
      '<div class="v62-kpi"><b>' + totalTipos + '</b><span>tipos de capacidad</span></div>' +
      '<div class="v62-kpi"><b>' + conDatos + '</b><span>tipos con registros</span></div>' +
      '<div class="v62-kpi"><b>' + objetos + '</b><span>registros cargados</span></div>' +
      '<div class="v62-kpi"><b>' + Object.keys(estado.modulos || {}).length + '</b><span>módulos de gestión</span></div>';
  }

  /* ---------------------------------------------------------------- catálogo */
  function pintarGrupos(filtro) {
    filtro = (filtro || '').toLowerCase();
    var grupos = {};
    estado.tipos.forEach(function (t) {
      if (filtro && (t.nombre + ' ' + t.codigo + ' ' + t.modulo + ' ' + t.grupo).toLowerCase().indexOf(filtro) < 0) return;
      if (!grupos[t.grupo]) grupos[t.grupo] = [];
      grupos[t.grupo].push(t);
    });
    var html = '';
    Object.keys(grupos).sort().forEach(function (g) {
      html += '<div class="v62-grupo">' + escapar(g) + '</div>';
      grupos[g].forEach(function (t) {
        html += '<button type="button" class="v62-item' + (t.codigo === estado.actual ? ' v62-sel' : '') +
          '" data-tipo="' + escapar(t.codigo) + '"><span>' + escapar(t.nombre) +
          '</span><span class="v62-cnt">' + (t.total || 0) + '</span></button>';
      });
    });
    $('v62-grupos').innerHTML = html || '<p class="v62-vacio">Sin tipos que coincidan.</p>';
    Array.prototype.forEach.call($('v62-grupos').querySelectorAll('[data-tipo]'), function (btn) {
      btn.addEventListener('click', function () { seleccionar(btn.getAttribute('data-tipo')); });
    });
  }

  function tipoActual() {
    return estado.tipos.filter(function (t) { return t.codigo === estado.actual; })[0] || null;
  }

  async function seleccionar(tipo) {
    estado.actual = tipo;
    pintarGrupos($('v62-buscar-tipo').value);
    var spec = tipoActual();
    if (!spec) return;
    $('v62-tipo-nombre').textContent = spec.nombre;
    $('v62-tipo-desc').textContent = (spec.descripcion || '') + ' · ' + spec.modulo + ' · ' + spec.wp;
    if ($('v62-nuevo')) {
      $('v62-nuevo').style.display = spec.codigo === 'cambio_estructura_proyecto' ? 'none' : '';
    }
    cerrarFormulario();
    await cargarObjetos();
  }

  async function cargarObjetos() {
    var spec = tipoActual();
    if (!spec) return;
    var q = $('v62-buscar-objeto').value.trim();
    var consulta = q ? '?q=' + encodeURIComponent(q) : '';
    var r = await api('/objetos/' + encodeURIComponent(spec.codigo) + consulta);
    estado.objetos = r.objetos || [];
    pintarObjetos();
  }

  function pintarObjetos() {
    var spec = tipoActual() || { codigo: '', acciones: [] };
    var cuerpo = $('v62-cuerpo');
    $('v62-contador').textContent = estado.objetos.length + ' registro(s)';
    if (!estado.objetos.length) {
      cuerpo.innerHTML = '<tr><td colspan="6" class="v62-vacio">Sin registros. Use «Nuevo» o «Sembrar demo».</td></tr>';
      return;
    }
    cuerpo.innerHTML = estado.objetos.map(function (o) {
      var controlado = spec.codigo === 'cambio_estructura_proyecto';
      var acciones = controlado ? '' : spec.acciones.map(function (a) {
        return '<button type="button" data-accion="' + escapar(a) + '" data-codigo="' + escapar(o.codigo) + '">' + escapar(a) + '</button>';
      }).join('');
      var edicion = controlado ? '' :
        '<button type="button" data-editar="' + escapar(o.codigo) + '">editar</button>' +
        '<button type="button" class="v62-btn-peligro" data-eliminar="' + escapar(o.codigo) + '">eliminar</button>';
      return '<tr>' +
        '<td><strong>' + escapar(o.codigo) + '</strong></td>' +
        '<td>' + escapar(o.titulo) + '<div class="v62-muted">' + escapar((o.datos || {}).nota || '') + '</div></td>' +
        '<td><span class="v62-badge">' + escapar(o.estado) + '</span></td>' +
        '<td>' + escapar(o.responsable || '') + '</td>' +
        '<td>' + escapar(o.periodo || '') + '</td>' +
        '<td><div class="v62-acc-cell">' + acciones + edicion +
        '</div></td></tr>';
    }).join('');
    Array.prototype.forEach.call(cuerpo.querySelectorAll('[data-accion]'), function (b) {
      b.addEventListener('click', function () { ejecutarAccion(b.getAttribute('data-codigo'), b.getAttribute('data-accion')); });
    });
    Array.prototype.forEach.call(cuerpo.querySelectorAll('[data-editar]'), function (b) {
      b.addEventListener('click', function () {
        var obj = estado.objetos.filter(function (x) { return x.codigo === b.getAttribute('data-editar'); })[0];
        abrirFormulario(obj);
      });
    });
    Array.prototype.forEach.call(cuerpo.querySelectorAll('[data-eliminar]'), function (b) {
      b.addEventListener('click', function () {
        if (!window.confirm('¿Eliminar ' + b.getAttribute('data-eliminar') + '?')) return;
        api('/objetos/' + encodeURIComponent(estado.actual) + '/' + encodeURIComponent(b.getAttribute('data-eliminar')),
          { method: 'DELETE' }).then(cargarObjetos).catch(function (e) { aviso(e.message); });
      });
    });
  }

  async function ejecutarAccion(codigo, accion) {
    try {
      var r = await api('/objetos/' + encodeURIComponent(estado.actual) + '/' + encodeURIComponent(codigo) +
        '/accion', cuerpoJson({ accion: accion }));
      aviso('Acción «' + accion + '» ejecutada' + (r.estado ? ': ' + r.estado : ''));
      if (r.resultado && typeof r.resultado === 'object') aviso('Resultado: ' + JSON.stringify(r.resultado).slice(0, 180));
      await cargarObjetos();
      await refrescarCatalogo(false);
    } catch (e) { aviso(e.message); }
  }

  /* ---------------------------------------------------------------- formulario */
  function campoHtml(c, valor) {
    var id = 'v62-c-' + c.n;
    var requerido = false;
    var control = '';
    var v = valor === null || valor === undefined ? '' : valor;
    if (c.t === 'enum') {
      control = '<select id="' + id + '" data-campo="' + escapar(c.n) + '"><option value=""></option>' +
        c.o.map(function (o) { return '<option' + (String(v) === o ? ' selected' : '') + '>' + escapar(o) + '</option>'; }).join('') + '</select>';
    } else if (c.t === 'bool') {
      control = '<input id="' + id + '" type="checkbox" data-campo="' + escapar(c.n) + '"' + (v ? ' checked' : '') + '>';
    } else if (c.t === 'numero') {
      control = '<input id="' + id + '" type="number" step="any" data-campo="' + escapar(c.n) + '" value="' + escapar(v) + '">';
    } else if (c.t === 'fecha') {
      control = '<input id="' + id + '" type="date" data-campo="' + escapar(c.n) + '" value="' + escapar(v).slice(0, 10) + '">';
    } else if (c.t === 'area' || c.t === 'json') {
      var plano = c.t === 'json' && typeof v === 'object' ? JSON.stringify(v, null, 2) : v;
      control = '<textarea id="' + id + '" data-campo="' + escapar(c.n) + '" data-tipo="' + c.t + '">' + escapar(plano) + '</textarea>';
    } else {
      control = '<input id="' + id + '" type="text" data-campo="' + escapar(c.n) + '" value="' + escapar(v) + '">';
    }
    return '<label for="' + id + '">' + escapar(c.e) + (requerido ? ' *' : '') + control + '</label>';
  }

  async function abrirFormulario(obj) {
    var spec = tipoActual();
    if (!spec) return;
    obj = obj || { datos: {}, estado: spec.estados[0] };
    var datos = obj.datos || {};
    var extra = '';
    if (!(spec.campos || []).some(function (c) { return c.n === 'estado'; })) {
      extra += '<label>Título<input id="v62-x-titulo" value="' + escapar(obj.titulo || '') + '"></label>' +
        '<label>Estado<select id="v62-x-estado">' + spec.estados.map(function (e) {
          return '<option' + (String(obj.estado) === e ? ' selected' : '') + '>' + escapar(e) + '</option>';
        }).join('') + '</select></label>' +
        '<label>Responsable<input id="v62-x-responsable" value="' + escapar(obj.responsable || '') + '"></label>' +
        '<label>Periodo<input id="v62-x-periodo" value="' + escapar(obj.periodo || '') + '"></label>';
    }
    var html = '<h3>' + (obj.codigo ? 'Editar ' + escapar(obj.codigo) : 'Nuevo · ' + escapar(spec.nombre)) + '</h3>' +
      '<div class="v62-form-grid">' + extra +
      (spec.campos || []).map(function (c) { return campoHtml(c, datos[c.n]); }).join('') +
      '</div><div class="v62-form-acciones">' +
      '<button type="button" class="v62-btn v62-btn-primary" id="v62-guardar">Guardar</button>' +
      '<button type="button" class="v62-btn" id="v62-cancelar">Cancelar</button></div>';
    var cont = $('v62-form');
    cont.innerHTML = html;
    cont.hidden = false;
    $('v62-cancelar').addEventListener('click', cerrarFormulario);
    $('v62-guardar').addEventListener('click', function () { guardarObjeto(obj.codigo || ''); });
    if (spec.codigo === 'iniciativa' || spec.codigo === 'programa') {
      try {
        await asegurarPPM();
        aplicarSelectoresPPM(spec, datos);
      } catch (e) {
        aviso('No se pudo cargar el catálogo de portafolios y programas: ' + e.message);
      }
    }
  }

  function cerrarFormulario() {
    $('v62-form').hidden = true;
    $('v62-form').innerHTML = '';
  }

  function leerFormulario() {
    var datos = {};
    Array.prototype.forEach.call($('v62-form').querySelectorAll('[data-campo]'), function (el) {
      var nombre = el.getAttribute('data-campo');
      var tipo = el.getAttribute('data-tipo') || '';
      var valor = el.type === 'checkbox' ? el.checked : el.value;
      if (valor === '') { return; }
      if (tipo === 'json') {
        try { valor = JSON.parse(valor); } catch (e) { throw new Error('JSON inválido en ' + nombre); }
      }
      datos[nombre] = valor;
    });
    if ($('v62-x-titulo')) {
      datos.titulo = $('v62-x-titulo').value;
      datos.estado = $('v62-x-estado').value;
      datos.responsable = $('v62-x-responsable').value;
      datos.periodo = $('v62-x-periodo').value;
    }
    return datos;
  }

  async function guardarObjeto(codigo) {
    try {
      var datos = leerFormulario();
      var r;
      if (codigo) {
        r = await api('/objetos/' + encodeURIComponent(estado.actual) + '/' + encodeURIComponent(codigo),
          { method: 'PUT', body: JSON.stringify(datos) });
      } else {
        r = await api('/objetos/' + encodeURIComponent(estado.actual), cuerpoJson(datos));
      }
      aviso('Guardado: ' + ((r.objeto || {}).codigo || ''));
      cerrarFormulario();
      await cargarObjetos();
      await refrescarCatalogo(false);
    } catch (e) { aviso(e.message); }
  }

  /* ---------------------------------------------------------------- catálogo */
  async function refrescarCatalogo(primera) {
    var r = await api('/catalogo');
    estado.tipos = r.tipos || [];
    estado.modulos = r.modulos || {};
    pintarKpis();
    pintarGrupos($('v62-buscar-tipo').value);
    if (primera) {
      var preferido = estado.tipos.filter(function (t) { return t.codigo === 'marco'; })[0] ||
        estado.tipos.filter(function (t) { return (t.total || 0) > 0; })[0] || estado.tipos[0];
      if (preferido) await seleccionar(preferido.codigo);
    } else if (estado.actual) {
      estado.tipos.forEach(function (t) {
        if (t.codigo === estado.actual) $('v62-tipo-nombre').textContent = t.nombre;
      });
    }
  }

  /* ---------------------------------------------------------------- mediciones */
  async function cargarMediciones() {
    var r = await api('/mediciones');
    var lista = r.mediciones || [];
    $('v62-mediciones').innerHTML = lista.length ? lista.map(function (m) {
      return '<tr><td>' + escapar(m.indicador_codigo) + '</td><td>' + escapar(m.periodo) + '</td><td>' +
        escapar(m.valor) + '</td><td>' + escapar(m.meta) + '</td><td><span class="v62-badge">' +
        escapar(m.estado) + '</span></td><td>' +
        (m.estado === 'borrador' ? '<button type="button" class="v62-btn" data-aprobar="' + m.id + '">aprobar</button>' : '') +
        '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="v62-vacio">Sin mediciones.</td></tr>';
    Array.prototype.forEach.call($('v62-mediciones').querySelectorAll('[data-aprobar]'), function (b) {
      b.addEventListener('click', function () {
        api('/mediciones/' + b.getAttribute('data-aprobar') + '/aprobar', cuerpoJson({}))
          .then(cargarMediciones).catch(function (e) { aviso(e.message); });
      });
    });
  }

  async function cargarEncuestas() {
    var r = await api('/objetos/encuesta');
    var select = $('v62-encuesta');
    select.innerHTML = (r.objetos || []).map(function (o) {
      return '<option value="' + escapar(o.codigo) + '">' + escapar(o.codigo + ' · ' + o.titulo) + '</option>';
    }).join('') || '<option value="">Sin encuestas</option>';
  }

  /* ---------------------------------------------------------------- operación */
  async function cargarCola() {
    var r = await api('/cola');
    var lista = r.cola || [];
    $('v62-cola').innerHTML = lista.length ? lista.map(function (x) {
      return '<div class="v62-lista-item"><strong>' + escapar(x.tipo) + '</strong> · ' +
        escapar(x.destino) + ' · <span class="v62-badge">' + escapar(x.estado) + '</span><br>' +
        escapar(x.asunto) + '</div>';
    }).join('') : '<p class="v62-vacio">Cola vacía.</p>';
  }

  async function cargarFlujos() {
    var r = await api('/flujos');
    var lista = r.flujos || [];
    $('v62-flujos').innerHTML = lista.length ? lista.map(function (f) {
      return '<div class="v62-lista-item"><strong>' + escapar(f.flujo_codigo) + '</strong> · ' +
        escapar(f.ejecucion) + ' · <span class="v62-badge">' + escapar(f.estado) + '</span></div>';
    }).join('') : '<p class="v62-vacio">Sin ejecuciones.</p>';
  }

  async function cargarSnapshots() {
    var r = await api('/snapshots');
    var lista = r.snapshots || [];
    $('v62-snapshots').innerHTML = lista.length ? lista.map(function (s) {
      return '<div class="v62-lista-item"><strong>' + escapar(s.ambito) + '</strong> · ' +
        escapar(s.periodo) + ' · <code>' + escapar(texto(s.huella).slice(0, 12)) + '</code></div>';
    }).join('') : '<p class="v62-vacio">Sin snapshots.</p>';
  }

  /* ---------------------------------------------------------------- IA */
  async function cargarAcciones() {
    var r = await api('/acciones');
    var lista = r.acciones || [];
    $('v62-acciones').innerHTML = lista.length ? lista.map(function (a) {
      var botones = '';
      if (a.estado === 'propuesta') {
        botones = '<button type="button" class="v62-btn" data-aprobar-accion="' + a.id + '">aprobar</button>' +
          '<button type="button" class="v62-btn v62-btn-peligro" data-rechazar-accion="' + a.id + '">rechazar</button>';
      } else if (a.estado === 'ejecutada') {
        botones = '<button type="button" class="v62-btn" data-revertir-accion="' + a.id + '">revertir</button>';
      }
      return '<div class="v62-lista-item"><strong>' + escapar(a.accion) + '</strong> · ' +
        escapar(a.objetivo) + ' · <span class="v62-badge">' + escapar(a.estado) + '</span> ' +
        '<div>' + botones + '</div></div>';
    }).join('') : '<p class="v62-vacio">Sin propuestas de agentes.</p>';
    Array.prototype.forEach.call($('v62-acciones').querySelectorAll('[data-aprobar-accion]'), function (b) {
      b.addEventListener('click', function () {
        api('/acciones/' + b.getAttribute('data-aprobar-accion') + '/aprobar', cuerpoJson({}))
          .then(cargarAcciones).catch(function (e) { aviso(e.message); });
      });
    });
    Array.prototype.forEach.call($('v62-acciones').querySelectorAll('[data-rechazar-accion]'), function (b) {
      b.addEventListener('click', function () {
        api('/acciones/' + b.getAttribute('data-rechazar-accion') + '/rechazar', cuerpoJson({}))
          .then(cargarAcciones).catch(function (e) { aviso(e.message); });
      });
    });
    Array.prototype.forEach.call($('v62-acciones').querySelectorAll('[data-revertir-accion]'), function (b) {
      b.addEventListener('click', function () {
        api('/acciones/' + b.getAttribute('data-revertir-accion') + '/revertir', cuerpoJson({}))
          .then(cargarAcciones).catch(function (e) { aviso(e.message); });
      });
    });
  }

  /* ------------------------------------------------ portafolio y programas */
  async function asegurarPPM(force) {
    if (!estado.ppm || force) {
      estado.ppm = await api('/ppm/catalogos');
    }
    return estado.ppm;
  }

  function opcionesHtml(lista, vacio) {
    return (vacio !== undefined ? '<option value="">' + escapar(vacio) + '</option>' : '') +
      (lista || []).map(function (x) {
        return '<option value="' + escapar(x.codigo) + '">' + escapar(x.nombre || x.codigo) + '</option>';
      }).join('');
  }

  function reemplazarSelect(campo, lista, valor, vacio) {
    var cont = $('v62-form');
    if (!cont) return null;
    var actual = cont.querySelector('[data-campo="' + campo + '"]');
    if (!actual) return null;
    var select = document.createElement('select');
    select.id = actual.id || ('v62-c-' + campo);
    select.setAttribute('data-campo', campo);
    select.innerHTML = opcionesHtml(lista, vacio);
    if (valor !== undefined && valor !== null) select.value = String(valor);
    actual.parentNode.replaceChild(select, actual);
    return select;
  }

  function aplicarSelectoresPPM(spec, datos) {
    if (!estado.ppm) return;
    var subs = estado.ppm.subportafolios || [];
    var progs = estado.ppm.programas || [];
    if (spec.codigo === 'programa') {
      reemplazarSelect('portafolio', subs, datos.portafolio || estado.ppm.subportafolio_default, '');
      return;
    }
    if (spec.codigo !== 'iniciativa') return;
    var sub = datos.subportafolio || estado.ppm.subportafolio_default || '';
    var selSub = reemplazarSelect('subportafolio', subs, sub, '');
    var selProg = reemplazarSelect('programa', progs.filter(function (p) {
      return String(p.subportafolio || '') === String(sub || '');
    }), datos.programa || '', 'Sin programa');
    if (!selSub || !selProg) return;
    selSub.addEventListener('change', function () {
      var elegido = selSub.value;
      selProg.innerHTML = opcionesHtml(progs.filter(function (p) {
        return String(p.subportafolio || '') === String(elegido || '');
      }), 'Sin programa');
    });
    if (datos.programa && selProg.value !== String(datos.programa)) selProg.value = '';
    selProg.querySelectorAll('option').forEach(function (o) {
      if (o.value === String(datos.programa || '')) selProg.value = o.value;
    });
  }

  async function cargarPPM(force) {
    var d = await asegurarPPM(force);
    var raiz = $('v62-ppm-raiz');
    if (raiz) raiz.value = d.portafolio_raiz || '';
    var sel = $('v62-ppm-default');
    if (sel) {
      sel.innerHTML = opcionesHtml((d.subportafolios || []).filter(function (s) {
        return s.activo !== false;
      }), '');
      sel.value = d.subportafolio_default || '';
    }
    var u = d.usuario || {};
    var info = $('v62-ppm-usuario');
    if (info && u.usuario) {
      info.textContent = 'Usuario ' + u.usuario + ' · nivel ' + (u.nivel_nombre || 'Sin nivel') +
        ' · autorizado para editar: ' + (u.puede_editar ? 'sí' : 'no') +
        '. El portafolio raíz y el subportafolio predeterminado se configuran por organización.';
    }
    var subs = $('v62-ppm-subs');
    if (subs) {
      subs.innerHTML = (d.subportafolios || []).length ? d.subportafolios.map(function (s) {
        var defecto = s.codigo === d.subportafolio_default ? ' · predeterminado' : '';
        return '<div class="v62-lista-item"><strong>' + escapar(s.nombre || s.codigo) + '</strong> · ' +
          escapar(s.codigo) + ' · ' + escapar(s.portafolio_raiz || '') +
          (s.activo === false ? ' · inactivo' : '') + defecto + '</div>';
      }).join('') : '<p class="v62-vacio">Sin subportafolios.</p>';
    }
    var prgs = $('v62-ppm-progs');
    if (prgs) {
      prgs.innerHTML = (d.programas || []).length ? d.programas.map(function (p) {
        return '<div class="v62-lista-item"><strong>' + escapar(p.nombre || p.codigo) + '</strong> · ' +
          escapar(p.codigo) + ' · subportafolio ' + escapar(p.subportafolio || '—') +
          (p.gerente_programa ? ' · gerente ' + escapar(p.gerente_programa) : '') +
          (p.patrocinador ? ' · patrocinador ' + escapar(p.patrocinador) : '') + '</div>';
      }).join('') : '<p class="v62-vacio">Sin programas.</p>';
    }
    await Promise.all([cargarIniciativasPPM(), cargarSolicitudesPPM()]);
  }

  async function cargarIniciativasPPM() {
    var cont = $('v62-ppm-inis');
    if (!cont) return;
    var d = await api('/objetos/iniciativa?limite=40');
    var objetos = d.objetos || [];
    if (!objetos.length) {
      cont.innerHTML = '<p class="v62-vacio">Sin iniciativas. Créelas desde Capacidades · Iniciativas estratégicas.</p>';
      return;
    }
    cont.innerHTML = objetos.slice(0, 20).map(function (o) {
      var x = o.datos || {};
      var proyecto = x.proyecto || '';
      var accion = proyecto
        ? '<span class="v62-muted">Proyecto: ' + escapar(proyecto) + '</span>'
        : '<button type="button" class="v62-btn" data-ppm-proyecto="' + escapar(o.codigo) + '">Crear proyecto</button>';
      return '<div class="v62-lista-item"><strong>' + escapar(o.codigo) + '</strong> · ' +
        escapar(o.titulo) + '<br><span class="v62-muted">Subportafolio: ' +
        escapar(x.subportafolio || estado.ppm.subportafolio_default || '—') +
        ' · Programa: ' + escapar(x.programa || '—') + '</span> ' + accion + '</div>';
    }).join('');
  }

  async function cargarSolicitudesPPM() {
    var cont = $('v62-ppm-solicitudes');
    if (!cont) return;
    var d = await api('/ppm/solicitudes');
    var lista = d.solicitudes || [];
    if (!lista.length) {
      cont.innerHTML = '<p class="v62-vacio">Sin solicitudes de cambio.</p>';
      return;
    }
    cont.innerHTML = lista.map(function (s) {
      var botones = '';
      if (s.estado === 'pendiente' && s.puede_aprobar) {
        botones = '<button type="button" class="v62-btn" data-ppm-aprobar="' + escapar(s.codigo) + '">aprobar</button>' +
          '<button type="button" class="v62-btn v62-btn-peligro" data-ppm-rechazar="' + escapar(s.codigo) + '">rechazar</button>';
      } else if (s.estado === 'pendiente') {
        botones = '<span class="v62-muted">Pendiente de otro usuario autorizado de nivel igual o superior</span>';
      }
      return '<div class="v62-lista-item"><strong>' + escapar(s.codigo) + '</strong> · ' +
        escapar(s.proyecto) + ' · <span class="v62-badge">' + escapar(s.estado) + '</span><br>' +
        'Subportafolio: ' + escapar(s.portafolio_actual || '—') + ' → ' + escapar(s.portafolio_nuevo || '—') +
        ' · Programa: ' + escapar(s.programa_actual || '—') + ' → ' + escapar(s.programa_nuevo || '—') +
        '<br><span class="v62-muted">Solicita ' + escapar(s.solicitante || '—') +
        (s.aprobador ? ' · decide ' + escapar(s.aprobador) : '') + ' · ' + escapar(s.motivo || '') + '</span>' +
        ' ' + botones + '</div>';
    }).join('');
  }

  function irATipo(tipo) {
    var tab = document.querySelector('.v62-tab[data-tab="capacidades"]');
    if (tab) tab.click();
    seleccionar(tipo).catch(function (e) { aviso(e.message); });
  }

  /* ---------------------------------------------------------------- eventos UI */
  function enlazar() {
    Array.prototype.forEach.call(document.querySelectorAll('.v62-tab'), function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(document.querySelectorAll('.v62-tab'), function (x) {
          x.classList.remove('v62-activo'); x.setAttribute('aria-selected', 'false');
        });
        b.classList.add('v62-activo'); b.setAttribute('aria-selected', 'true');
        Array.prototype.forEach.call(document.querySelectorAll('.v62-panel'), function (p) { p.hidden = true; });
        $('tab-' + b.getAttribute('data-tab')).hidden = false;
        if (b.getAttribute('data-tab') === 'ppm') {
          cargarPPM(true).catch(function (e) { aviso(e.message); });
        }
      });
    });
    var formPPM = $('v62-ppm-config');
    if (formPPM) {
      formPPM.addEventListener('submit', function (ev) {
        ev.preventDefault();
        api('/ppm/config', cuerpoJson({
          portafolio_raiz: $('v62-ppm-raiz').value,
          subportafolio_default: $('v62-ppm-default').value
        })).then(function () {
          aviso('Configuración PPM guardada');
          return cargarPPM(true);
        }).catch(function (e) { aviso(e.message); });
      });
    }
    if ($('v62-ppm-ir-subs')) {
      $('v62-ppm-ir-subs').addEventListener('click', function () { irATipo('subportafolio'); });
      $('v62-ppm-ir-progs').addEventListener('click', function () { irATipo('programa'); });
      $('v62-ppm-refrescar').addEventListener('click', function () {
        cargarPPM(true).catch(function (e) { aviso(e.message); });
      });
    }
    var panelPPM = $('tab-ppm');
    if (panelPPM) {
      panelPPM.addEventListener('click', function (ev) {
        var b = ev.target.closest ? ev.target.closest('button') : null;
        if (!b) return;
        var ini = b.getAttribute('data-ppm-proyecto');
        var apr = b.getAttribute('data-ppm-aprobar');
        var rec = b.getAttribute('data-ppm-rechazar');
        if (ini) {
          b.disabled = true;
          api('/ppm/iniciativas/' + encodeURIComponent(ini) + '/proyecto', cuerpoJson({}))
            .then(function (r) {
              aviso('Proyecto creado: ' + ((r.proyecto || {}).nombre || '') +
                ' · subportafolio ' + (r.subportafolio || '') +
                ' · programa ' + (r.programa || '—'));
              return cargarPPM(true);
            }).catch(function (e) { b.disabled = false; aviso(e.message); });
        } else if (apr) {
          var comentario = window.prompt('Comentario de aprobación (opcional):', '') || '';
          api('/ppm/solicitudes/' + encodeURIComponent(apr) + '/aprobar', cuerpoJson({ comentario: comentario }))
            .then(function (r) {
              aviso('Cambio aprobado y aplicado al proyecto ' + (r.proyecto || ''));
              return cargarPPM(true);
            }).catch(function (e) { aviso(e.message); });
        } else if (rec) {
          var motivo = window.prompt('Motivo del rechazo:', '') || '';
          api('/ppm/solicitudes/' + encodeURIComponent(rec) + '/rechazar', cuerpoJson({ motivo: motivo }))
            .then(function () {
              aviso('Solicitud rechazada');
              return cargarPPM(true);
            }).catch(function (e) { aviso(e.message); });
        }
      });
    }
    $('v62-buscar-tipo').addEventListener('input', function () { pintarGrupos(this.value); });
    $('v62-buscar-objeto').addEventListener('input', function () { cargarObjetos().catch(function (e) { aviso(e.message); }); });
    $('v62-refrescar').addEventListener('click', function () {
      cargarObjetos().catch(function (e) { aviso(e.message); });
    });
    $('v62-nuevo').addEventListener('click', function () { abrirFormulario(null); });
    $('v62-sembrar').addEventListener('click', function () {
      api('/sembrar', cuerpoJson({})).then(function (r) {
        aviso('Semilla: ' + r.creados + ' creados'); refrescarCatalogo(false); cargarObjetos();
      }).catch(function (e) { aviso(e.message); });
    });
    $('v62-exportar').addEventListener('click', function () {
      window.open(API + '/exportar/' + encodeURIComponent(estado.actual || '') + '?formato=csv', '_blank');
    });
    $('v62-form-medicion').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = new FormData(ev.target);
      var datos = {};
      f.forEach(function (v, k) { if (v !== '') datos[k] = v; });
      api('/mediciones', cuerpoJson(datos)).then(function () { cargarMediciones(); aviso('Medición guardada'); })
        .catch(function (e) { aviso(e.message); });
    });
    $('v62-form-respuesta').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var codigo = $('v62-encuesta').value;
      if (!codigo) { aviso('Seleccione una encuesta'); return; }
      var f = new FormData(ev.target);
      var datos = {};
      f.forEach(function (v, k) { if (v !== '') datos[k] = v; });
      api('/encuestas/' + encodeURIComponent(codigo) + '/respuestas', cuerpoJson(datos))
        .then(function () { aviso('Respuesta registrada'); ev.target.reset(); })
        .catch(function (e) { aviso(e.message); });
    });
    $('v62-nps-calcular').addEventListener('click', function () {
      var codigo = $('v62-encuesta').value;
      if (!codigo) return;
      api('/encuestas/' + encodeURIComponent(codigo) + '/nps').then(function (r) {
        $('v62-nps-resultado').textContent = 'NPS: ' + (r.nps === null ? 'sin respuestas' : r.nps) +
          ' · n=' + r.n + ' · promotores=' + r.promotores + ' · detractores=' + r.detractores;
      }).catch(function (e) { aviso(e.message); });
    });
    $('v62-cola-refrescar').addEventListener('click', function () { cargarCola().catch(function (e) { aviso(e.message); }); });
    $('v62-cola-procesar').addEventListener('click', function () {
      api('/cola/procesar', cuerpoJson({})).then(function (r) { aviso('Procesados: ' + r.procesados); cargarCola(); })
        .catch(function (e) { aviso(e.message); });
    });
    $('v62-snapshot-crear').addEventListener('click', function () {
      api('/snapshots', cuerpoJson({ ambito: 'global' })).then(function () { cargarSnapshots(); aviso('Snapshot creado'); })
        .catch(function (e) { aviso(e.message); });
    });
    $('v62-form-ia').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = new FormData(ev.target);
      var datos = { tarea: f.get('tarea'), prompt: f.get('prompt') };
      api('/ia/generar', cuerpoJson(datos)).then(function (r) {
        $('v62-ia-resultado').textContent = r.resultado + '\n\n[' + (r.modo || 'simulado') + ']';
        cargarAcciones();
      }).catch(function (e) { aviso(e.message); });
    });
    $('v62-rag-buscar').addEventListener('click', function () {
      api('/rag?q=' + encodeURIComponent($('v62-rag-q').value || '')).then(function (r) {
        $('v62-rag').innerHTML = (r.resultados || []).map(function (x) {
          return '<div class="v62-lista-item"><strong>' + escapar(x.titulo) + '</strong> (' + escapar(x.tipo) + ') — ' +
            escapar(x.extracto) + '</div>';
        }).join('') || '<p class="v62-vacio">Sin resultados.</p>';
      }).catch(function (e) { aviso(e.message); });
    });
    /* plataforma */
    var plat = function (ruta, destino) {
      return function () {
        api(ruta, ruta.indexOf('/carga') >= 0 ? cuerpoJson({}) : undefined).then(function (r) {
          $(destino).textContent = JSON.stringify(r, null, 2);
        }).catch(function (e) { $(destino).textContent = e.message; });
      };
    };
    $('v62-saml').addEventListener('click', plat('/identidad/saml/contrato', 'v62-plat-resultado'));
    $('v62-pitr').addEventListener('click', plat('/operacion/pitr', 'v62-plat-resultado'));
    $('v62-integridad').addEventListener('click', plat('/auditoria/integridad', 'v62-plat-resultado'));
    $('v62-carga').addEventListener('click', plat('/operacion/carga', 'v62-plat-resultado'));
    $('v62-adaptadores').addEventListener('click', plat('/integraciones/adaptadores', 'v62-integ-resultado'));
    $('v62-bi').addEventListener('click', plat('/integraciones/bi', 'v62-integ-resultado'));
    $('v62-marketplace').addEventListener('click', plat('/marketplace', 'v62-integ-resultado'));
    $('v62-graphql-ejecutar').addEventListener('click', function () {
      api('/graphql', cuerpoJson({ query: $('v62-graphql').value })).then(function (r) {
        $('v62-graphql-resultado').textContent = JSON.stringify(r, null, 2);
      }).catch(function (e) { $('v62-graphql-resultado').textContent = e.message; });
    });
  }

  async function iniciar() {
    enlazar();
    try {
      await refrescarCatalogo(true);
      cargarMediciones().catch(function () {});
      cargarEncuestas().catch(function () {});
      cargarCola().catch(function () {});
      cargarFlujos().catch(function () {});
      cargarSnapshots().catch(function () {});
      cargarAcciones().catch(function () {});
      if (window.location.hash === '#ppm') {
        var tabPPM = document.querySelector('.v62-tab[data-tab="ppm"]');
        if (tabPPM) tabPPM.click();
      }
    } catch (e) {
      aviso('No se pudo cargar el centro de capacidades: ' + e.message);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
