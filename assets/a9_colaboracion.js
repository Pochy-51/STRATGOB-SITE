/* ============================================================================
   A9 UI · Colaboración multiproyecto — lógica de la página /gestion/colaboracion
   Ola 5 · A9 (V6.1). Desarrollo / piloto-UAT: NO es producción bancaria.

   Consume el backend A9 (``servidor_web/backend/colaboracion.py``):
     GET  /api/colaboracion/panel
     GET  /api/colaboracion/presencia
     GET  /api/colaboracion/bloqueos            POST /api/colaboracion/bloqueos
     POST /api/colaboracion/bloqueos/<id>/renovar
     POST /api/colaboracion/bloqueos/<id>/liberar
     GET  /api/colaboracion/conflictos          GET  .../conflictos/<id>
     POST /api/colaboracion/conflictos/<id>/resolver
     GET  /api/colaboracion/diagnostico         POST /api/colaboracion/sincronizar
   y, para comentarios/avisos/latido, las rutas estables de la V6.1
   (``rutas_fase4b``: /api/colaboracion/comentarios, /avisos, /latido) que
   operan sobre el mismo módulo.

   Sin scripts ni estilos en línea (la CSP estricta del aplicativo sólo admite
   ``script-src 'self'`` más la huella del bloque de arranque del shell). La
   degradación es explícita: si las rutas A9 no están registradas, la página no
   insiste y avisa en pantalla.
   ============================================================================ */
(function (window, document) {
  'use strict';
  if (window.APP_A9) return;

  /* ------------------------------------------------------------------ rutas */
  var API_PANEL = '/api/colaboracion/panel';
  var API_PRESENCIA = '/api/colaboracion/presencia';
  var API_BLOQUEOS = '/api/colaboracion/bloqueos';
  var API_CONFLICTOS = '/api/colaboracion/conflictos';
  var API_DIAGNOSTICO = '/api/colaboracion/diagnostico';
  var API_SINCRONIZAR = '/api/colaboracion/sincronizar';
  var API_LATIDO = '/api/colaboracion/latido';
  var API_CONFIRMAR = '/api/colaboracion/confirmar';
  var API_COMENTARIOS = '/api/colaboracion/comentarios';
  var API_AVISOS = '/api/colaboracion/avisos';
  var INTERVALO_AUTO = 15000;
  var ROLES_ADMIN = ['admin', 'administrador', 'gestion_admin', 'superusuario'];

  /* ------------------------------------------------------------------ estado */
  var S = {
    usuario: 'BRRD',
    rol: 'admin',
    proyecto: null,
    panel: null,
    detalle: null,
    conflicto: null,
    diagnostico: null,
    degradado: false,
    auto: false,
    temporizador: null,
    avisoTimer: null
  };

  /* -------------------------------------------------------------- utilidades */
  function $(sel) { return document.querySelector(sel); }
  function $all(sel, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(sel));
  }
  function esc(v) { return window.esc(v); }
  function texto(el, v) { if (el) el.textContent = v == null ? '' : String(v); }
  function mostrar(el, visible) { if (el) el.hidden = !visible; }
  function vacio(mensaje) { return '<div class="a9-vacio">' + esc(mensaje) + '</div>'; }
  function chip(tipo, valor) {
    return '<span class="a9-chip ' + esc(tipo || 'neutro') + '">' + esc(valor) + '</span>';
  }
  function fmtFecha(v) {
    if (!v) return '—';
    var s = String(v).replace('T', ' ');
    return s.length > 19 ? s.slice(0, 19) : s;
  }
  function haceTexto(segundos) {
    var s = Number(segundos);
    if (!isFinite(s) || s < 0) return '';
    if (s < 60) return 'hace ' + Math.round(s) + ' s';
    if (s < 3600) return 'hace ' + Math.round(s / 60) + ' min';
    return 'hace ' + Math.round(s / 3600) + ' h';
  }
  function valorTexto(v) {
    if (v === null || v === undefined) return '—';
    if (typeof v === 'object') {
      try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    return String(v);
  }
  function rolAdmin(rol) {
    return ROLES_ADMIN.indexOf(String(rol || '').toLowerCase()) !== -1;
  }
  function mensajeError(r) {
    if (r && r.datos) {
      if (r.datos.mensaje) return r.datos.mensaje;
      if (r.datos.error) return r.datos.error;
    }
    return 'HTTP ' + (r && r.status ? r.status : 'sin respuesta');
  }
  function kpi(id, valor, detalle, clase) {
    var v = $('#' + id);
    var d = $('#' + id + '-detalle');
    texto(v, valor);
    if (d) texto(d, detalle || '');
    if (v && v.parentNode) {
      v.parentNode.className = 'a9-kpi' + (clase ? ' ' + clase : '');
    }
  }

  /* -------------------------------------------------------------------- API */
  function api(ruta, opciones) {
    opciones = opciones || {};
    var conf = {
      method: opciones.metodo || 'GET',
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    };
    if (opciones.cuerpo !== undefined) {
      conf.headers['Content-Type'] = 'application/json';
      conf.body = JSON.stringify(opciones.cuerpo);
    }
    return fetch(ruta, conf).then(function (resp) {
      return resp.text().then(function (cuerpo) {
        var datos = null;
        try { datos = JSON.parse(cuerpo); } catch (e) { datos = null; }
        return { status: resp.status, ok: resp.ok, datos: datos };
      });
    });
  }
  function q(pid) { return encodeURIComponent(pid || ''); }

  /* ---------------------------------------------------------------- mensajes */
  function avisar(mensaje, tipo) {
    var el = $('#a9-aviso');
    if (!el) return;
    el.className = 'a9-aviso' + (tipo ? ' ' + tipo : '');
    el.textContent = mensaje;
    el.hidden = false;
    if (S.avisoTimer) { window.clearTimeout(S.avisoTimer); }
    S.avisoTimer = window.setTimeout(function () {
      var actual = $('#a9-aviso');
      if (actual) actual.hidden = true;
    }, 12000);
  }

  /* --------------------------------------------------------------- degradado */
  function degradar(motivo) {
    if (S.degradado) return;
    S.degradado = true;
    detenerAuto();
    var el = $('#a9-degradado');
    if (el) {
      el.hidden = false;
      el.textContent = 'Modo informativo: las rutas A9 no están registradas en ' +
        'este servidor (' + motivo + '). La página no insiste en endpoints ' +
        'inexistentes. Para activarlas, el arranque del aplicativo debe invocar ' +
        'colaboracion.registrar_rutas(app, jsonify, request).';
    }
    ['#a9-sincronizar', '#a9-latido', '#a9-bloquear', '#a9-comentar',
     '#a9-demo-conflicto', '#a9-identidad', '#a9-auto'].forEach(function (sel) {
      var el2 = $(sel);
      if (el2) el2.disabled = true;
    });
    kpi('a9-kpi-proyectos', '—', 'sin rutas A9', '');
    kpi('a9-kpi-usuarios', '—', '', '');
    kpi('a9-kpi-bloqueos', '—', '', '');
    kpi('a9-kpi-comentarios', '—', '', '');
    kpi('a9-kpi-avisos', '—', '', '');
    kpi('a9-kpi-conflictos', '—', '', '');
    texto($('#a9-motor'), 'A9 no disponible en este servidor');
    var tbody = $('#a9-proyectos');
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="9">' +
        vacio('Las rutas A9 no están registradas: no hay panel multiproyecto que mostrar.') +
        '</td></tr>';
    }
  }

  /* ------------------------------------------------------------------ panel */
  function cargarPanel() {
    return api(API_PANEL).then(function (r) {
      if (!r.datos || r.datos.ok !== true) {
        if (r.status === 404 || (r.status >= 500 && !r.datos)) {
          degradar('HTTP ' + r.status);
        } else {
          avisar('No se pudo leer el panel de colaboración: ' + mensajeError(r), 'err');
        }
        return;
      }
      S.panel = r.datos;
      renderPanel();
    }).catch(function (e) {
      avisar('El panel de colaboración no responde: ' +
             (e && e.message ? e.message : e), 'err');
    });
  }

  function renderPanel() {
    if (!S.panel) return;
    var t = S.panel.totales || {};
    kpi('a9-kpi-proyectos', t.proyectos == null ? 0 : t.proyectos,
        'con presencia: ' + (t.con_presencia == null ? 0 : t.con_presencia), '');
    kpi('a9-kpi-usuarios', t.usuarios_presentes == null ? 0 : t.usuarios_presentes,
        'últimos 5 minutos', t.usuarios_presentes ? 'ok' : '');
    kpi('a9-kpi-bloqueos', t.bloqueos_activos == null ? 0 : t.bloqueos_activos,
        'edición reservada', t.bloqueos_activos ? 'warn' : '');
    kpi('a9-kpi-comentarios', t.comentarios_abiertos == null ? 0 : t.comentarios_abiertos,
        'sin resolver', '');
    kpi('a9-kpi-avisos', t.avisos_sin_leer == null ? 0 : t.avisos_sin_leer,
        'menciones sin leer', t.avisos_sin_leer ? 'warn' : '');
    kpi('a9-kpi-conflictos', t.conflictos_pendientes == null ? 0 : t.conflictos_pendientes,
        'requieren decisión', t.conflictos_pendientes ? 'bad' : 'ok');

    texto($('#a9-panel-fecha'), 'Actualizado: ' + fmtFecha(S.panel.fecha));
    var filtro = String(($('#a9-filtro') || {}).value || '').trim().toUpperCase();
    var filas = (S.panel.proyectos || []).filter(function (p) {
      return !filtro || String(p.proyecto || '').toUpperCase().indexOf(filtro) !== -1;
    });
    var tbody = $('#a9-proyectos');
    if (!tbody) return;
    if (!filas.length) {
      tbody.innerHTML = '<tr><td colspan="9">' +
        vacio('Ningún proyecto coincide con el filtro.') + '</td></tr>';
      return;
    }
    tbody.innerHTML = filas.map(filaPanelHTML).join('');
    marcarSeleccion();
  }

  function filaPanelHTML(p) {
    var ult = p.ultimo_cambio;
    var ultimo = ult
      ? esc(ult.usuario || '—') + ' · ' + esc(fmtFecha(ult.fecha)) +
        (ult.entidad ? ' · ' + esc(ult.entidad) + (ult.campo ? '.' + esc(ult.campo) : '') : '')
      : '—';
    var claseConf = p.conflictos_pendientes ? 'bad' : 'ok';
    return '<tr data-proyecto="' + esc(p.proyecto) + '">' +
      '<td><b>' + esc(p.proyecto) + '</b></td>' +
      '<td class="a9-num">' + esc(p.revision) + '</td>' +
      '<td class="a9-num">' + esc(p.total_presencia == null ? 0 : p.total_presencia) + '</td>' +
      '<td class="a9-num">' + esc(p.total_bloqueos == null ? 0 : p.total_bloqueos) + '</td>' +
      '<td class="a9-num">' + chip(claseConf, p.conflictos_pendientes == null ? 0 : p.conflictos_pendientes) + '</td>' +
      '<td class="a9-num">' + esc(p.comentarios_abiertos == null ? 0 : p.comentarios_abiertos) + '</td>' +
      '<td class="a9-num">' + esc(p.avisos_sin_leer == null ? 0 : p.avisos_sin_leer) + '</td>' +
      '<td>' + ultimo + '</td>' +
      '<td class="a9-acciones-celda">' +
      '<button type="button" class="a9-btn sm a9-abrir" data-proyecto="' + esc(p.proyecto) + '" ' +
      'aria-label="Abrir la colaboración de ' + esc(p.proyecto) + '">Abrir</button>' +
      '</td></tr>';
  }

  function marcarSeleccion() {
    $all('#a9-proyectos tr').forEach(function (tr) {
      tr.classList.toggle('a9-sel', tr.getAttribute('data-proyecto') === S.proyecto);
    });
  }

  /* ---------------------------------------------------------------- detalle */
  function abrirProyecto(pid) {
    if (S.degradado) return;
    S.proyecto = pid;
    S.conflicto = null;
    mostrar($('#a9-conflicto-detalle'), false);
    mostrar($('#a9-detalle'), true);
    texto($('#a9-detalle-pid'), pid);
    var titulo = $('#a9-detalle-titulo');
    if (titulo) {
      try { titulo.focus(); } catch (e) { /* sin foco programático */ }
    }
    marcarSeleccion();
    cargarDetalle();
  }

  function cargarDetalle() {
    if (!S.proyecto || S.degradado) return Promise.resolve();
    var pid = S.proyecto;
    var soloPend = $('#a9-solo-pendientes') && $('#a9-solo-pendientes').checked;
    return Promise.all([
      api(API_PRESENCIA + '?proyecto=' + q(pid)),
      api(API_BLOQUEOS + '?proyecto=' + q(pid) + '&usuario=' + q(S.usuario)),
      api(API_CONFLICTOS + '?proyecto=' + q(pid) + (soloPend ? '&solo_pendientes=1' : '')),
      api(API_COMENTARIOS + '?proyecto=' + q(pid)),
      api(API_AVISOS + '?proyecto=' + q(pid) + '&usuario=' + q(S.usuario))
    ]).then(function (respuestas) {
      S.detalle = {
        presencia: (respuestas[0].datos || {}).presencia || [],
        bloqueos: (respuestas[1].datos || {}).bloqueos || [],
        conflictos: (respuestas[2].datos || {}).conflictos || [],
        comentarios: (respuestas[3].datos || {}).comentarios || [],
        avisos: (respuestas[4].datos || {}).avisos || []
      };
      renderDetalle();
    }).catch(function (e) {
      avisar('No se pudo cargar el detalle del proyecto: ' +
             (e && e.message ? e.message : e), 'err');
    });
  }

  function renderDetalle() {
    var d = S.detalle || { presencia: [], bloqueos: [], conflictos: [],
                            comentarios: [], avisos: [] };
    texto($('#a9-presencia-total'), d.presencia.length + ' presente(s)');
    texto($('#a9-bloqueos-total'), d.bloqueos.length + ' bloqueo(s)');
    texto($('#a9-conflictos-total'), d.conflictos.length + ' conflicto(s)');
    renderPresencia(d.presencia);
    renderBloqueos(d.bloqueos);
    renderConflictos(d.conflictos);
    renderComentarios(d.comentarios);
    renderAvisos(d.avisos);
  }

  function renderPresencia(lista) {
    var cont = $('#a9-presencia');
    if (!cont) return;
    if (!lista.length) {
      cont.innerHTML = vacio('Nadie está trabajando ahora mismo en este proyecto.');
      return;
    }
    cont.innerHTML = '<ul class="a9-lista">' + lista.map(function (p) {
      var vivo = p.hace_segundos != null && p.hace_segundos <= 120;
      var hace = haceTexto(p.hace_segundos);
      return '<li class="a9-item">' +
        '<div class="a9-item-cab"><span class="a9-item-t">' +
        '<span class="a9-punto ' + (vivo ? 'vivo' : 'lejos') + '"></span>' +
        esc(p.usuario) + '</span>' + chip('info', p.rol || 'gestor') + '</div>' +
        '<div class="a9-item-meta">' + (hace ? 'Latido ' + esc(hace) : 'Latido sin fecha') +
        (p.entidad ? ' · ' + esc(p.entidad) : '') +
        ' · último: ' + esc(fmtFecha(p.ultima_actividad)) + '</div></li>';
    }).join('') + '</ul>';
  }

  function renderBloqueos(lista) {
    var cont = $('#a9-bloqueos');
    if (!cont) return;
    if (!lista.length) {
      cont.innerHTML = vacio('No hay bloqueos de edición vigentes en este proyecto.');
      return;
    }
    var html = '<div class="a9-scroll"><table class="a9-tabla">' +
      '<caption class="a9-sr">Bloqueos de edición vigentes del proyecto</caption>' +
      '<thead><tr>' +
      '<th scope="col">Bloqueo</th><th scope="col">Entidad</th>' +
      '<th scope="col">Usuario</th><th scope="col">Expira</th>' +
      '<th scope="col">Restante</th><th scope="col">Motivo</th>' +
      '<th scope="col">Acciones</th></tr></thead><tbody>';
    lista.forEach(function (b) {
      var propio = b.propio === true;
      var acc;
      if (propio) {
        acc = '<button type="button" class="a9-btn sm a9-renovar" data-id="' +
          esc(b.id) + '">Renovar</button> ' +
          '<button type="button" class="a9-btn sm danger a9-liberar" data-id="' +
          esc(b.id) + '">Liberar</button>';
      } else if (rolAdmin(S.rol)) {
        acc = '<button type="button" class="a9-btn sm danger a9-liberar" data-id="' +
          esc(b.id) + '" data-forzar="1" title="Forzar la liberación exige rol ' +
          'de administración">Forzar liberación</button>';
      } else {
        acc = '<span class="a9-nota">Bloqueo ajeno</span>';
      }
      html += '<tr>' +
        '<td class="a9-id">' + esc(b.id) + '</td>' +
        '<td>' + esc(b.entidad) + (b.entidad_id ? ' ' + esc(b.entidad_id) : '') + '</td>' +
        '<td>' + esc(b.usuario) + (propio ? ' ' + chip('ok', 'tu bloqueo') : '') + '</td>' +
        '<td>' + esc(fmtFecha(b.expira)) + '</td>' +
        '<td class="a9-num">' + esc(b.restante_segundos == null ? '—' : b.restante_segundos + ' s') + '</td>' +
        '<td>' + esc(b.motivo || '—') + '</td>' +
        '<td class="a9-acciones-celda">' + acc + '</td></tr>';
    });
    cont.innerHTML = html + '</tbody></table></div>';
  }

  function renderConflictos(lista) {
    var cont = $('#a9-conflictos');
    if (!cont) return;
    if (!lista.length) {
      cont.innerHTML = vacio('No hay conflictos registrados en este proyecto.');
      return;
    }
    cont.innerHTML = '<ul class="a9-lista">' + lista.map(function (c) {
      var pendiente = !c.resolucion;
      var sug = c.sugerencia || {};
      var clase = pendiente
        ? (sug.global === 'revisar' ? 'a9-item-bad' : 'a9-item-warn')
        : 'a9-item-ok';
      return '<li class="a9-item ' + clase + '">' +
        '<div class="a9-item-cab"><span class="a9-item-t">' + esc(c.id) + '</span>' +
        (pendiente ? chip('bad', 'pendiente')
                   : chip('ok', 'resuelto: ' + (c.resolucion || '—'))) + '</div>' +
        '<div class="a9-item-meta">' + esc(fmtFecha(c.fecha)) +
        ' · propone ' + esc(c.usuario || '—') +
        ' · revisión ' + esc(c.revision_esperada) + ' → ' + esc(c.revision_actual) +
        ' · ' + (c.cambios || []).length + ' cambio(s) propio(s) · ' +
        (c.ajenos || []).length + ' ajeno(s)' +
        (c.resuelto_por ? ' · resuelto por ' + esc(c.resuelto_por) : '') + '</div>' +
        (sug.global ? '<div class="a9-item-meta">Sugerencia: <b>' + esc(sug.global) +
          '</b>' + (sug.motivo ? ' — ' + esc(sug.motivo) : '') + '</div>' : '') +
        '<div class="a9-item-acc">' +
        '<button type="button" class="a9-btn sm a9-ver-conflicto" data-id="' +
        esc(c.id) + '">Ver detalle campo a campo</button></div></li>';
    }).join('') + '</ul>';
  }

  function renderComentarios(lista) {
    var cont = $('#a9-comentarios');
    if (!cont) return;
    if (!lista.length) {
      cont.innerHTML = vacio('Sin comentarios en este proyecto.');
      return;
    }
    cont.innerHTML = '<ul class="a9-lista">' + lista.map(function (c) {
      var resuelto = c.resuelto === true;
      return '<li class="a9-item ' + (resuelto ? 'a9-item-ok' : 'a9-item-warn') + '">' +
        '<div class="a9-item-cab"><span class="a9-item-t">' + esc(c.id) + ' · ' +
        esc(c.entidad) + (c.entidad_id ? ' ' + esc(c.entidad_id) : '') + '</span>' +
        (resuelto ? chip('ok', 'resuelto') : chip('warn', 'abierto')) + '</div>' +
        '<div class="a9-item-meta">' + esc(c.autor || '—') + ' · ' + esc(fmtFecha(c.fecha)) +
        ((c.menciones || []).length ? ' · menciona a ' + esc(c.menciones.join(', ')) : '') +
        (resuelto && c.resuelto_por ? ' · resuelto por ' + esc(c.resuelto_por) : '') +
        '</div>' +
        '<div class="a9-item-txt">' + esc(c.texto) + '</div>' +
        (resuelto ? '' : '<div class="a9-item-acc">' +
          '<button type="button" class="a9-btn sm a9-resolver-comentario" data-id="' +
          esc(c.id) + '">Resolver comentario</button></div>') +
        '</li>';
    }).join('') + '</ul>';
  }

  function renderAvisos(lista) {
    var cont = $('#a9-avisos');
    if (!cont) return;
    texto($('#a9-avisos-total'), lista.length + ' aviso(s)');
    if (!lista.length) {
      cont.innerHTML = vacio('Sin avisos para ' + (S.usuario || 'el usuario') + '.');
      return;
    }
    cont.innerHTML = '<ul class="a9-lista">' + lista.map(function (a) {
      return '<li class="a9-item ' + (a.leido ? 'a9-item-ok' : 'a9-item-warn') + '">' +
        '<div class="a9-item-cab"><span class="a9-item-t">' + esc(a.id) + ' · ' +
        esc(a.tipo || 'aviso') + '</span>' +
        (a.leido ? chip('ok', 'leído') : chip('warn', 'sin leer')) + '</div>' +
        '<div class="a9-item-meta">destino: ' + esc(a.usuario_destino || '—') +
        ' · ' + esc(fmtFecha(a.fecha)) + '</div>' +
        '<div class="a9-item-txt">' + esc(a.texto) + '</div></li>';
    }).join('') + '</ul>';
  }

  function renderConflictoDetalle() {
    var d = S.conflicto;
    if (!d) return;
    var c = d.conflicto || {};
    var sug = d.sugerencia || {};
    texto($('#a9-conflicto-titulo'), 'Conflicto ' + (c.id || '—') +
          (d.pendiente ? ' · pendiente de decisión' : ' · resuelto'));
    texto($('#a9-conflicto-meta'), 'Propuesto por ' + (c.usuario || '—') +
          ' el ' + fmtFecha(c.fecha) +
          ' · revisión esperada ' + valorTexto(c.revision_esperada) +
          ' · revisión actual ' + valorTexto(c.revision_actual) +
          (c.resolucion ? ' · resuelto por ' + (c.resuelto_por || '—') +
            ' (' + c.resolucion + ')' : ''));
    var tbody = $('#a9-conflicto-campos');
    var campos = sug.campos || [];
    if (tbody) {
      tbody.innerHTML = campos.length ? campos.map(function (f) {
        var tipoSug = f.sugerencia === 'revisar' ? 'bad'
          : (f.sugerencia === 'suyo' ? 'warn' : 'ok');
        return '<tr><td>' + esc(f.entidad) + '</td>' +
          '<td class="a9-id">' + esc(f.entidad_id || '—') + '</td>' +
          '<td>' + esc(f.campo) + '</td>' +
          '<td>' + esc(valorTexto(f.mio)) + '</td>' +
          '<td>' + esc(valorTexto(f.suyo)) + '</td>' +
          '<td>' + chip(tipoSug, f.sugerencia) + '</td>' +
          '<td>' + esc(f.motivo || '') + '</td></tr>';
      }).join('') : '<tr><td colspan="7">' +
        vacio('Sin campos para comparar en este conflicto.') + '</td></tr>';
    }
    var sugEl = $('#a9-conflicto-sugerencia');
    if (sugEl) {
      sugEl.className = 'a9-sugerencia ' + (sug.global === 'revisar' ? 'bad' : 'ok');
      sugEl.textContent = 'Sugerencia global: ' + (sug.global || '—') +
        (sug.motivo ? ' — ' + sug.motivo : '');
    }
    $all('#a9-conflicto-acciones .a9-resolver').forEach(function (b) {
      b.disabled = d.pendiente !== true;
    });
  }

  /* ----------------------------------------------------------- acciones HTTP */
  function aplicarIdentidad() {
    var usuario = String(($('#a9-usuario') || {}).value || '').trim();
    var rol = String(($('#a9-rol') || {}).value || 'gestor');
    if (!usuario) {
      avisar('Indica el usuario con el que se quiere firmar las acciones.', 'warn');
      return;
    }
    S.usuario = usuario;
    S.rol = rol;
    try {
      if (window.APP_PERMISOS) { window.APP_PERMISOS.fijar(usuario, rol); }
    } catch (e) { /* sin almacenamiento local */ }
    avisar('Identidad aplicada: ' + usuario + ' (' + rol + ').', 'ok');
    return cargarPanel().then(cargarDetalle);
  }

  function enviarLatido() {
    if (!S.proyecto) {
      avisar('Abre un proyecto antes de registrar el latido de presencia.', 'warn');
      return Promise.resolve();
    }
    return api(API_LATIDO, {
      metodo: 'POST',
      cuerpo: { proyecto: S.proyecto, usuario: S.usuario, rol: S.rol }
    }).then(function (r) {
      if (r.datos && r.datos.ok) {
        avisar(r.datos.mensaje || 'Presencia registrada.', 'ok');
      } else {
        avisar('No se pudo registrar el latido: ' + mensajeError(r), 'err');
      }
      return cargarDetalle().then(cargarPanel);
    });
  }

  function tomarBloqueo(ev) {
    if (ev) ev.preventDefault();
    if (!S.proyecto) {
      avisar('Abre un proyecto antes de bloquear una entidad.', 'warn');
      return Promise.resolve();
    }
    var entidad = String(($('#a9-bloqueo-entidad') || {}).value || '').trim();
    var entidadId = String(($('#a9-bloqueo-id') || {}).value || '').trim();
    var motivo = String(($('#a9-bloqueo-motivo') || {}).value || '').trim();
    var segundos = parseInt(($('#a9-bloqueo-segundos') || {}).value, 10);
    if (!entidad) {
      avisar('Elige la entidad que se quiere bloquear.', 'warn');
      return Promise.resolve();
    }
    if (!isFinite(segundos) || segundos < 30) segundos = 900;
    return api(API_BLOQUEOS, {
      metodo: 'POST',
      cuerpo: {
        proyecto: S.proyecto, usuario: S.usuario, rol: S.rol,
        entidad: entidad, entidad_id: entidadId, motivo: motivo,
        segundos: segundos
      }
    }).then(function (r) {
      if (r.status === 409 || (r.datos && r.datos.bloqueado)) {
        var dueno = (r.datos && r.datos.bloqueo && r.datos.bloqueo.usuario) ||
          (r.datos && r.datos.propietario) || 'otro usuario';
        avisar('La entidad ya está bloqueada por ' + dueno +
          '. Respeta el bloqueo ajeno o pide su liberación.', 'warn');
      } else if (r.datos && r.datos.ok) {
        avisar(r.datos.mensaje || 'Bloqueo tomado.', 'ok');
      } else {
        avisar('No se pudo bloquear la entidad: ' + mensajeError(r), 'err');
      }
      return cargarDetalle().then(cargarPanel);
    });
  }

  function renovarBloqueo(id) {
    return api(API_BLOQUEOS + '/' + q(id) + '/renovar', {
      metodo: 'POST',
      cuerpo: { proyecto: S.proyecto, usuario: S.usuario, segundos: 900 }
    }).then(function (r) {
      if (r.datos && r.datos.ok) {
        avisar(r.datos.mensaje || 'Bloqueo renovado.', 'ok');
      } else {
        avisar('No se pudo renovar el bloqueo: ' + mensajeError(r), 'err');
      }
      return cargarDetalle().then(cargarPanel);
    });
  }

  function liberarBloqueo(id, forzar) {
    return api(API_BLOQUEOS + '/' + q(id) + '/liberar', {
      metodo: 'POST',
      cuerpo: {
        proyecto: S.proyecto, usuario: S.usuario, rol: S.rol,
        forzar: forzar === true
      }
    }).then(function (r) {
      if (r.datos && r.datos.ok) {
        avisar(r.datos.mensaje || 'Bloqueo liberado.', 'ok');
      } else if (r.datos && r.datos.requiere_rol) {
        avisar('Para liberar un bloqueo ajeno hace falta un rol de ' +
               'administración (admin, administrador, gestion_admin o superusuario).',
               'warn');
      } else {
        avisar('No se pudo liberar el bloqueo: ' + mensajeError(r), 'err');
      }
      return cargarDetalle().then(cargarPanel);
    });
  }

  function verConflicto(id) {
    return api(API_CONFLICTOS + '/' + q(id) + '?proyecto=' + q(S.proyecto))
      .then(function (r) {
        if (!r.datos || r.datos.ok !== true) {
          avisar('No se pudo abrir el conflicto ' + id + ': ' + mensajeError(r), 'err');
          return;
        }
        S.conflicto = r.datos;
        renderConflictoDetalle();
        mostrar($('#a9-conflicto-detalle'), true);
        var titulo = $('#a9-conflicto-titulo');
        if (titulo) { try { titulo.focus(); } catch (e) { /* sin foco */ } }
      });
  }

  function resolverConflicto(resolucion) {
    if (!S.conflicto || !S.conflicto.conflicto) {
      avisar('Abre primero el detalle de un conflicto.', 'warn');
      return Promise.resolve();
    }
    var id = S.conflicto.conflicto.id;
    return api(API_CONFLICTOS + '/' + q(id) + '/resolver', {
      metodo: 'POST',
      cuerpo: { proyecto: S.proyecto, usuario: S.usuario, resolucion: resolucion }
    }).then(function (r) {
      if (r.datos && r.datos.ok) {
        avisar(r.datos.mensaje || ('Conflicto ' + id + ' resuelto.'), 'ok');
        S.conflicto = null;
        mostrar($('#a9-conflicto-detalle'), false);
      } else {
        avisar('No se pudo resolver el conflicto: ' + mensajeError(r), 'err');
      }
      return cargarDetalle().then(cargarPanel);
    });
  }

  function comentar(ev) {
    if (ev) ev.preventDefault();
    if (!S.proyecto) {
      avisar('Abre un proyecto antes de comentar.', 'warn');
      return Promise.resolve();
    }
    var entidad = String(($('#a9-comentario-entidad') || {}).value || '').trim();
    var entidadId = String(($('#a9-comentario-id') || {}).value || '').trim();
    var cuerpo = String(($('#a9-comentario-texto') || {}).value || '').trim();
    if (!cuerpo) {
      avisar('Escribe el texto del comentario.', 'warn');
      return Promise.resolve();
    }
    /* La ruta V6.1 de comentarios resuelve el proyecto por consulta (su POST
       ignora el cuerpo): se envía también en la URL además del cuerpo. */
    return api(API_COMENTARIOS + '?proyecto=' + q(S.proyecto), {
      metodo: 'POST',
      cuerpo: {
        proyecto: S.proyecto, entidad: entidad, entidad_id: entidadId,
        usuario: S.usuario, texto: cuerpo
      }
    }).then(function (r) {
      if (r.datos && r.datos.ok) {
        avisar(r.datos.mensaje || 'Comentario guardado.', 'ok');
        var caja = $('#a9-comentario-texto');
        if (caja) caja.value = '';
      } else {
        avisar('No se pudo guardar el comentario: ' + mensajeError(r), 'err');
      }
      return cargarDetalle().then(cargarPanel);
    });
  }

  function resolverComentario(id) {
    return api(API_COMENTARIOS + '/' + q(id) + '/resolver?proyecto=' +
               q(S.proyecto), {
      metodo: 'POST',
      cuerpo: { proyecto: S.proyecto, usuario: S.usuario }
    }).then(function (r) {
      if (r.datos && r.datos.ok) {
        avisar(r.datos.mensaje || 'Comentario resuelto.', 'ok');
      } else {
        avisar('No se pudo resolver el comentario: ' + mensajeError(r), 'err');
      }
      return cargarDetalle().then(cargarPanel);
    });
  }

  /* Crea un conflicto de demostración con el contrato real de revisiones:
     otro gestor confirma y el usuario actual llega con la revisión vieja. */
  function simularConflicto() {
    if (!S.proyecto) {
      avisar('Abre un proyecto antes de simular un conflicto.', 'warn');
      return Promise.resolve();
    }
    var pid = S.proyecto;
    var boton = $('#a9-demo-conflicto');
    if (boton) boton.disabled = true;
    return api(API_PANEL + '?proyecto=' + q(pid)).then(function (rPanel) {
      var fila = ((rPanel.datos || {}).proyectos || [])[0] || {};
      var revision = parseInt(fila.revision, 10);
      if (!isFinite(revision)) revision = 0;
      return api(API_CONFIRMAR, {
        metodo: 'POST',
        cuerpo: {
          proyecto: pid, usuario: 'Luis Paredes', revision_esperada: revision,
          cambios: [{ entidad: 'metraje', entidad_id: 'M-001', campo: 'cantidad',
                      antes: 100, despues: 120, origen: 'demostracion_ui' }]
        }
      });
    }).then(function (r1) {
      if (!(r1.datos && r1.datos.ok)) {
        throw new Error(mensajeError(r1));
      }
      var revision = r1.datos.revision_anterior;
      return api(API_CONFIRMAR, {
        metodo: 'POST',
        cuerpo: {
          proyecto: pid, usuario: S.usuario, revision_esperada: revision,
          cambios: [{ entidad: 'metraje', entidad_id: 'M-001', campo: 'cantidad',
                      antes: 100, despues: 130, origen: 'demostracion_ui' }]
        }
      });
    }).then(function (r2) {
      if (r2.datos && r2.datos.conflicto) {
        avisar('Conflicto ' + r2.datos.conflicto_id + ' creado para la ' +
               'demostración. Revísalo en la tarjeta de conflictos.', 'ok');
      } else {
        avisar('No se generó el conflicto de demostración: ' + mensajeError(r2), 'warn');
      }
      return cargarDetalle().then(cargarPanel);
    }).catch(function (e) {
      avisar('No se pudo simular el conflicto: ' + (e && e.message ? e.message : e), 'err');
    }).then(function () {
      var b = $('#a9-demo-conflicto');
      if (b) b.disabled = false;
    });
  }

  function cargarDiagnostico() {
    return api(API_DIAGNOSTICO).then(function (r) {
      if (!r.datos || r.datos.ok !== true) return;
      S.diagnostico = r.datos;
      var d = S.diagnostico;
      texto($('#a9-diag-motor'), d.motor || '—');
      texto($('#a9-diag-tabla'), d.tabla || '—');
      texto($('#a9-diag-organizacion'), d.organizacion || '—');
      texto($('#a9-diag-persistencia'),
            d.persistencia_pendiente ? 'pendiente' : 'al día');
      texto($('#a9-diag-proyectos'), d.proyectos == null ? '—' : d.proyectos);
      texto($('#a9-diag-conteos'),
            'presencia ' + (d.presencia == null ? 0 : d.presencia) +
            ' · bloqueos ' + (d.bloqueos == null ? 0 : d.bloqueos) +
            ' · comentarios ' + (d.comentarios == null ? 0 : d.comentarios) +
            ' · avisos ' + (d.avisos == null ? 0 : d.avisos) +
            ' · conflictos ' + (d.conflictos_pendientes == null ? 0 : d.conflictos_pendientes));
      texto($('#a9-diag-error'), d.ultimo_error || '—');
      var soporte = $('#a9-soporte');
      var s = d.soporte || {};
      if (soporte) {
        var etiquetas = [];
        if (s.revisiones) etiquetas.push('revisiones');
        if (s.conflictos) etiquetas.push('conflictos');
        if (s.presencia) etiquetas.push('presencia ' + (s.presencia_ttl_segundos || '') + ' s');
        if (s.comentarios) etiquetas.push('comentarios/menciones');
        if (s.avisos) etiquetas.push('avisos');
        if (s.bloqueo_entidades) etiquetas.push('bloqueo ' + (s.bloqueo_ttl_segundos || '') + ' s');
        if (s.multiproyecto) etiquetas.push('multiproyecto');
        if (s.persistencia) etiquetas.push(s.persistencia);
        if (s.concurrencia) etiquetas.push(s.concurrencia);
        soporte.innerHTML = etiquetas.map(function (t) {
          return '<li>' + esc(t) + '</li>';
        }).join('');
      }
      aplicarMotor();
    });
  }

  function aplicarMotor() {
    var el = $('#a9-motor');
    if (!el) return;
    if (S.degradado) { texto(el, 'A9 no disponible'); return; }
    var d = S.diagnostico;
    if (!d) { texto(el, 'Motor: consultando…'); return; }
    texto(el, 'Motor: ' + (d.motor || '—') +
          (d.motor === 'postgresql' ? ' (PostgreSQL)'
                                    : ' (degradado: sin PostgreSQL)') +
          ' · organización ' + (d.organizacion || '—'));
  }

  function sincronizar() {
    return api(API_SINCRONIZAR, { metodo: 'POST', cuerpo: {} })
      .then(function (r) {
        if (r.datos && r.datos.ok) {
          avisar('Sincronizado: ' + (r.datos.proyectos || []).length +
                 ' proyecto(s) recargados desde el almacén.', 'ok');
        } else {
          avisar('No se pudo sincronizar: ' + mensajeError(r), 'err');
        }
        return Promise.all([cargarDiagnostico(), cargarPanel(), cargarDetalle()]);
      });
  }

  /* ------------------------------------------------------------ autovigilancia */
  function iniciarAuto() {
    if (S.temporizador) {
      window.clearInterval(S.temporizador);
      S.temporizador = null;
    }
    if (S.degradado) { S.auto = false; return; }
    S.auto = true;
    S.temporizador = window.setInterval(function () {
      if (S.degradado) { detenerAuto(); return; }
      cargarPanel();
      if (S.proyecto) cargarDetalle();
    }, INTERVALO_AUTO);
  }
  function detenerAuto() {
    S.auto = false;
    if (S.temporizador) {
      window.clearInterval(S.temporizador);
      S.temporizador = null;
    }
    var caja = $('#a9-auto');
    if (caja) caja.checked = false;
  }

  /* ----------------------------------------------------------------- eventos */
  function conectar(sel, evento, manejador) {
    var el = $(sel);
    if (el) el.addEventListener(evento, manejador);
  }

  function conectarEventos() {
    conectar('#a9-refrescar', 'click', function () {
      return Promise.all([cargarPanel(), cargarDetalle()]);
    });
    conectar('#a9-sincronizar', 'click', sincronizar);
    conectar('#a9-identidad', 'click', aplicarIdentidad);
    conectar('#a9-latido', 'click', enviarLatido);
    conectar('#a9-detalle-cerrar', 'click', function () {
      S.proyecto = null;
      S.conflicto = null;
      mostrar($('#a9-detalle'), false);
      mostrar($('#a9-conflicto-detalle'), false);
      marcarSeleccion();
    });
    conectar('#a9-filtro', 'input', renderPanel);
    conectar('#a9-solo-pendientes', 'change', cargarDetalle);
    conectar('#a9-demo-conflicto', 'click', simularConflicto);
    conectar('#a9-auto', 'change', function (ev) {
      if (ev.target.checked) iniciarAuto(); else detenerAuto();
    });
    conectar('#a9-form-bloqueo', 'submit', tomarBloqueo);
    conectar('#a9-form-comentario', 'submit', comentar);

    document.addEventListener('click', function (ev) {
      var objetivo = ev.target && ev.target.closest ? ev.target.closest(
        '.a9-abrir, .a9-ver-conflicto, .a9-renovar, .a9-liberar, ' +
        '.a9-resolver, .a9-resolver-comentario, #a9-conflicto-cerrar') : null;
      if (!objetivo) return;
      if (objetivo.classList.contains('a9-abrir')) {
        abrirProyecto(objetivo.getAttribute('data-proyecto'));
      } else if (objetivo.classList.contains('a9-ver-conflicto')) {
        verConflicto(objetivo.getAttribute('data-id'));
      } else if (objetivo.classList.contains('a9-renovar')) {
        renovarBloqueo(objetivo.getAttribute('data-id'));
      } else if (objetivo.classList.contains('a9-liberar')) {
        liberarBloqueo(objetivo.getAttribute('data-id'),
                       objetivo.getAttribute('data-forzar') === '1');
      } else if (objetivo.classList.contains('a9-resolver')) {
        resolverConflicto(objetivo.getAttribute('data-res'));
      } else if (objetivo.classList.contains('a9-resolver-comentario')) {
        resolverComentario(objetivo.getAttribute('data-id'));
      } else if (objetivo.id === 'a9-conflicto-cerrar') {
        S.conflicto = null;
        mostrar($('#a9-conflicto-detalle'), false);
      }
    });
  }

  function identidadInicial() {
    var usuario = '';
    var rol = 'admin';
    try {
      if (window.APP_PERMISOS) {
        var actual = window.APP_PERMISOS.actual();
        usuario = actual.usuario || '';
        rol = actual.rol || 'admin';
      } else if (window.localStorage) {
        usuario = window.localStorage.getItem('gestion.usuario') || '';
        rol = window.localStorage.getItem('gestion.rol') || 'admin';
      }
    } catch (e) { /* sin almacenamiento */ }
    if (!usuario) usuario = 'BRRD';
    S.usuario = usuario;
    S.rol = rol;
    var cajaU = $('#a9-usuario');
    var cajaR = $('#a9-rol');
    if (cajaU) cajaU.value = usuario;
    if (cajaR) {
      var existe = $all('option', cajaR).some(function (o) { return o.value === rol; });
      if (!existe) {
        var op = document.createElement('option');
        op.value = rol;
        op.textContent = rol;
        cajaR.appendChild(op);
      }
      cajaR.value = rol;
    }
  }

  function iniciar() {
    conectarEventos();
    identidadInicial();
    cargarPanel().then(function () {
      if (S.degradado) return;
      return cargarDiagnostico();
    });
  }

  window.APP_A9 = {
    version: 'A9-UI-1.0',
    cargarPanel: cargarPanel,
    cargarDetalle: cargarDetalle,
    abrir: abrirProyecto,
    estado: function () { return S; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})(window, document);
