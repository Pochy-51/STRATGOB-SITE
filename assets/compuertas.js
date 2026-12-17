/* ============================================================================
   Diseñador de compuertas y flujos — A4 · V6.1
   ----------------------------------------------------------------------------
   Consume la API aditiva del servidor:
     GET    /api/compuertas/catalogo
     GET    /api/compuertas/diseno
     GET    /api/compuertas/diseno/diagnostico
     GET    /api/compuertas/diseno/historial
     POST   /api/compuertas/diseno/etapas
     DELETE /api/compuertas/diseno/etapas/<id>[?forzar=1]
     POST   /api/compuertas/diseno/etapas/<id>/restaurar
     POST   /api/compuertas/diseno/quorum/<id>
     POST   /api/compuertas/diseno/checklist/<id>
     POST   /api/compuertas/diseno/reset
     GET    /api/compuertas/delegaciones
     POST   /api/compuertas/delegaciones
     POST   /api/compuertas/delegaciones/<id>/revocar
     GET    /api/compuertas/bandeja
     POST   /api/compuertas/bandeja
     POST   /api/compuertas/bandeja/<id>/aprobar
     POST   /api/compuertas/bandeja/<id>/escalar
     POST   /api/compuertas/escalamiento/procesar
     GET    /api/compuertas/escalamiento/procesar
     GET    /api/compuertas/movil
     GET    /api/compuertas/<codigo>/exigible/impacto
     POST   /api/compuertas/<codigo>/exigible
     GET    /api/compuertas/exigible/eventos?limite=10

   No hay dependencias externas. La PWA (manifiesto + service worker) cachea
   sólo los GET del diseñador y de la bandeja para consulta sin red.
   ========================================================================== */
(function () {
  'use strict';

  var API = {
    catalogo: '/api/compuertas/catalogo',
    diseno: '/api/compuertas/diseno',
    diagnostico: '/api/compuertas/diseno/diagnostico',
    historial: '/api/compuertas/diseno/historial',
    etapas: '/api/compuertas/diseno/etapas',
    delegaciones: '/api/compuertas/delegaciones',
    bandeja: '/api/compuertas/bandeja',
    movil: '/api/compuertas/movil',
    escalamiento: '/api/compuertas/escalamiento/procesar',
    reset: '/api/compuertas/diseno/reset',
    exigibleEventos: '/api/compuertas/exigible/eventos'
  };

  var estado = {
    catalogo: null,
    diseno: null,
    bandeja: null,
    movil: null,
    seleccion: null,
    panel: 'flujo',
    voto: null,
    instalacion: null,
    exigible: { eventos: null, cargando: false, modal: null, foco: null },
    cargando: false,
    recargaPendiente: false,
    recargaCatalogoPendiente: false
  };

  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(sel));
  }
  function esc(v) { return window.esc(v); }
  function num(v, defecto) {
    var n = Number(v);
    return isFinite(n) ? n : (defecto == null ? 0 : defecto);
  }
  function toast(msg, tipo) {
    if (window.UX42 && UX42.toast) {
      UX42.toast(msg, tipo || 'ok', { titulo: 'Compuertas y flujos' });
    }
  }
  function aviso(texto, tipo) {
    var caja = $('#a4-aviso');
    if (!caja) return;
    caja.textContent = texto || '';
    caja.className = 'a4-aviso' +
      (tipo === 'error' ? ' error' : (tipo === 'ok' ? ' ok' : '')) +
      (texto ? '' : ' a4-oculto');
    if (texto) {
      clearTimeout(aviso._t);
      aviso._t = setTimeout(function () { caja.classList.add('a4-oculto'); }, 6000);
    }
  }
  function hoyIso() {
    var f = new Date();
    return f.getFullYear() + '-' + ('0' + (f.getMonth() + 1)).slice(-2) + '-' +
      ('0' + f.getDate()).slice(-2);
  }
  function sumarDias(iso, dias) {
    var f = new Date((iso || hoyIso()) + 'T12:00:00');
    f.setDate(f.getDate() + dias);
    return f.getFullYear() + '-' + ('0' + (f.getMonth() + 1)).slice(-2) + '-' +
      ('0' + f.getDate()).slice(-2);
  }

  /* ------------------------------------------------------------------ */
  /* Exigible: helpers compartidos                                      */
  /* ------------------------------------------------------------------ */
  /* Compatibilidad hacia atrás: si el servidor todavía no expone el campo
     ``exigible``, la etapa se considera exigible (comportamiento previo). */
  function esExigible(etapa) {
    if (!etapa || typeof etapa !== 'object') return true;
    var valor = etapa.exigible;
    var estadoEtapa = String(etapa.estado || '').toLowerCase().replace('-', '_');
    if (valor === undefined || valor === null) {
      /* Contrato previo: sin campo, manda el estado si el servidor ya lo envía. */
      return estadoEtapa.indexOf('no_exigib') !== 0;
    }
    if (valor === false || valor === 0 || valor === 'false' || valor === 'no' ||
        valor === '0') {
      return false;
    }
    return true;
  }
  function textoExigible(valor) {
    if (valor === true || valor === 1 || valor === 'true' || valor === 'si') return 'Exigible';
    if (valor === false || valor === 0 || valor === 'false' || valor === 'no') return 'No exigible';
    if (valor && typeof valor === 'object') return textoExigible(valor.exigible);
    return '—';
  }
  function etapasDelDiseno() {
    return (estado.diseno && estado.diseno.etapas) || [];
  }
  function etapaPorCodigo(codigo) {
    var lista = etapasDelDiseno();
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].codigo === codigo) return lista[i];
    }
    return null;
  }
  /* ``true`` si la compuerta ``codigo`` está apagada como no exigible. */
  function compuertaSinExigir(codigo) {
    if (!codigo) return false;
    var etapa = etapaPorCodigo(codigo);
    return !!etapa && !esExigible(etapa);
  }
  function urlExigible(codigo, sufijo) {
    return '/api/compuertas/' + encodeURIComponent(codigo) + '/exigible' +
      (sufijo || '');
  }
  /* Cuenta un valor de impacto que puede llegar como número, lista u objeto. */
  function cantidadImpacto(valor) {
    if (Array.isArray(valor)) return valor.length;
    if (typeof valor === 'number' && isFinite(valor)) return valor;
    if (valor && typeof valor === 'object') {
      if (Array.isArray(valor.items)) return valor.items.length;
      if (typeof valor.total === 'number') return valor.total;
    }
    return 0;
  }
  function listaImpacto(valor) {
    if (Array.isArray(valor)) return valor;
    if (valor && typeof valor === 'object' && Array.isArray(valor.items)) {
      return valor.items;
    }
    return [];
  }
  function nombreDeItem(item) {
    if (item == null) return '';
    if (typeof item === 'string' || typeof item === 'number') return String(item);
    return item.nombre || item.titulo || item.codigo || item.id || item.proyecto ||
      item.descripcion || JSON.stringify(item);
  }
  function fechaCorta(valor) {
    var texto = String(valor == null ? '' : valor);
    if (!texto) return '—';
    return texto.replace('T', ' ').slice(0, 19);
  }

  /* fetch con el error del cuerpo (no sólo el código HTTP) */
  function api(ruta, opciones) {
    var o = opciones || {};
    var cabeceras = { 'Accept': 'application/json' };
    var cfg = { method: o.method || 'GET', headers: cabeceras, credentials: 'same-origin' };
    if (o.body !== undefined) {
      cfg.body = typeof o.body === 'string' ? o.body : JSON.stringify(o.body);
      cabeceras['Content-Type'] = 'application/json';
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.text().then(function (texto) {
        var datos = null;
        try { datos = texto ? JSON.parse(texto) : null; } catch (e) { datos = { texto: texto }; }
        if (!r.ok) {
          var err = new Error((datos && (datos.error || datos.mensaje)) ||
            ('No se pudo completar la operación (HTTP ' + r.status + ')'));
          err.status = r.status;
          err.datos = datos;
          throw err;
        }
        return datos;
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Carga y pintura general                                            */
  /* ------------------------------------------------------------------ */
  function cargarTodo(recargarCatalogo) {
    /* V6.1: una recarga pedida mientras otra está en curso no se descarta.
       Antes se ignoraba y la tabla quedaba desactualizada si la escritura
       (p. ej. «Nueva etapa adicional») terminaba antes que la carga en vuelo;
       ahora se encola una única recarga que se ejecuta al terminar ésta. */
    if (estado.cargando) {
      estado.recargaPendiente = true;
      if (recargarCatalogo) estado.recargaCatalogoPendiente = true;
      return Promise.resolve();
    }
    estado.cargando = true;
    var trabajos = [api(API.diseno)];
    if (recargarCatalogo || !estado.catalogo) trabajos.push(api(API.catalogo));
    return Promise.all(trabajos).then(function (respuestas) {
      estado.diseno = respuestas[0];
      if (respuestas.length > 1) estado.catalogo = respuestas[1];
      pintarCabecera();
      pintarKpis();
      pintarFlujo();
      pintarTablaEtapas();
      pintarEditorEtapas();
      pintarPanelExigible();
      pintarFormularioDelegaciones();
      pintarTablaDelegaciones();
      pintarEscalamiento();
      return cargarBandeja();
    }).then(function () {
      if (estado.panel === 'movil') return cargarMovil();
    }).catch(function (error) {
      aviso('No se pudo cargar el diseñador: ' + (error.message || error), 'error');
      if (error.status === 401) {
        aviso('La sesión no es válida. Inicie sesión de nuevo para operar las compuertas.', 'error');
      }
    }).then(function () {
      estado.cargando = false;
      if (estado.recargaPendiente) {
        estado.recargaPendiente = false;
        var recargar = estado.recargaCatalogoPendiente;
        estado.recargaCatalogoPendiente = false;
        return cargarTodo(recargar);
      }
    });
  }

  function pintarCabecera() {
    var d = estado.diseno || {};
    var r = d.resumen || {};
    var sub = $('#a4-sub');
    if (sub) {
      sub.textContent = r.etapas + ' etapas (' + r.activas + ' activas · ' +
        r.adicionales + ' adicionales) · ' +
        (r.exigibles !== undefined ? r.exigibles + ' exigibles · ' : '') +
        r.delegaciones_vigentes +
        ' delegaciones vigentes · ' + r.bandeja_pendiente +
        ' pendientes en la bandeja · persistencia ' + (d.persistencia || '—');
    }
    var modo = $('#a4-modo');
    if (modo) {
      modo.textContent = (d.persistencia === 'postgresql' ? 'PostgreSQL' : 'Memoria') +
        ' · quórum ' + ((d.quorum_default && d.quorum_default.valor) || 60) + '%';
      modo.className = 'a4-badge ' + (d.persistencia === 'postgresql' ? 'b-ok' : 'b-warn');
    }
  }

  function pintarKpis() {
    var d = estado.diseno || {};
    var r = d.resumen || {};
    var b = (estado.bandeja && estado.bandeja.resumen) || {};
    var html = ''
      + kpi(r.etapas || 0, 'Etapas del flujo')
      + kpi(r.activas || 0, 'Etapas activas')
      + kpi(r.delegaciones_vigentes || 0, 'Delegaciones vigentes')
      + kpi(b.pendientes || 0, 'Pendientes')
      + kpi(b.vencidas || 0, 'Vencidas', (b.vencidas || 0) > 0)
      + kpi(b.escaladas || 0, 'Escaladas', (b.escaladas || 0) > 0);
    $('#a4-kpis').innerHTML = html;
  }
  function kpi(valor, etiqueta, malo) {
    return '<div class="a4-kpi' + (malo ? ' bad' : '') + '"><div class="v">' +
      esc(valor) + '</div><div class="l">' + esc(etiqueta) + '</div></div>';
  }

  /* ------------------------------------------------------------------ */
  /* Pestañas                                                           */
  /* ------------------------------------------------------------------ */
  function activarPanel(nombre) {
    estado.panel = nombre;
    $$('.a4-tab').forEach(function (b) {
      var activo = b.getAttribute('data-panel') === nombre;
      b.setAttribute('aria-selected', activo ? 'true' : 'false');
    });
    $$('.a4-panel').forEach(function (p) {
      p.hidden = p.id !== 'a4-panel-' + nombre;
    });
    if (nombre === 'bandeja') cargarBandeja();
    if (nombre === 'movil') cargarMovil();
    if (nombre === 'auditoria') cargarAuditoria();
    if (nombre === 'escalamiento') pintarEscalamiento();
    if (nombre === 'exigible') {
      pintarPanelExigible();
      cargarEventosExigible();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Flujo                                                              */
  /* ------------------------------------------------------------------ */
  function pintarFlujo() {
    var d = estado.diseno || {};
    var flujo = d.flujo || { pasos: [] };
    var cont = $('#a4-flujo');
    var pasos = flujo.pasos || [];
    /* La tira de pasos es el componente compartido con estrategia
       (assets/compuertas_gates.js): mismo marcado, clases y chips. */
    if (window.APP_GATES) {
      APP_GATES.pintar(cont, APP_GATES.desdeProyecto(pasos), {
        accion: 'Configurar etapa',
        vacio: 'Sin etapas configuradas.',
        etiqueta: 'Flujo canónico de compuertas G0–G6'
      });
    } else if (!pasos.length) {
      cont.innerHTML = '<div class="a4-nota">Sin etapas configuradas.</div>';
      return;
    }
    $$('#a4-flujo .a4-paso').forEach(function (el) {
      el.addEventListener('click', function () {
        seleccionarEtapa(el.getAttribute('data-etapa'));
        activarPanel('etapas');
      });
      el.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          seleccionarEtapa(el.getAttribute('data-etapa'));
          activarPanel('etapas');
        }
      });
    });
    var cuerpo = $('#a4-tabla-flujo tbody');
    if (cuerpo) {
      cuerpo.innerHTML = (d.etapas || []).map(function (e) {
        var q = e.quorum_info || {};
        return '<tr><td><b>' + esc(e.codigo) + '</b><br><span class="a4-nota">' +
          esc(e.nombre) + '</span>' +
          (esExigible(e) ? '' : ' <span class="a4-badge b-noex">No exigible</span>') +
          '</td><td>' + esc((e.aprobadores || []).join(', ') || '—') +
          '</td><td class="num">' + esc((q.requerido || 0) + ' de ' + (q.base || 0)) +
          '</td><td class="num">' + esc(e.sla_dias) + ' d</td><td>' +
          esc(e.siguiente || 'fin') + '</td></tr>';
      }).join('');
    }
    var resumen = $('#a4-flujo-resumen');
    if (resumen) {
      resumen.innerHTML = 'Flujo: <b>' + esc((flujo.canonicas_activas || []).join(' → ')) +
        '</b> · total de etapas configuradas: ' + esc(flujo.total || 0) +
        ' · actualizado: ' + esc(d.actualizado || 'sin cambios guardados') + '.';
    }
  }

  /* ------------------------------------------------------------------ */
  /* Etapas y checklist                                                 */
  /* ------------------------------------------------------------------ */
  function pintarTablaEtapas() {
    var etapas = (estado.diseno && estado.diseno.etapas) || [];
    var cuerpo = $('#a4-etapas-body');
    if (!cuerpo) return;
    if (!etapas.length) {
      cuerpo.innerHTML = '<tr><td colspan="9"><div class="a4-nota">Sin etapas.</div></td></tr>';
      return;
    }
    cuerpo.innerHTML = etapas.map(function (e) {
      var q = e.quorum_info || {};
      var exigible = esExigible(e);
      var estadoEtapa = e.activa
        ? '<span class="a4-badge b-ok">Activa</span>'
        : '<span class="a4-badge b-gris">Inactiva</span>';
      if (!exigible) {
        estadoEtapa += ' <span class="a4-badge b-noex">No exigible</span>';
      }
      var extra = e.adicional ? ' <span class="a4-badge b-info">GA</span>' : '';
      var interruptor = '<label class="a4-switch">'
        + '<input type="checkbox" role="switch" data-exigible="' + esc(e.codigo) + '"'
        + (exigible ? ' checked' : '')
        + ' aria-label="Exigible en la etapa ' + esc(e.codigo) + '">'
        + '<span class="pista" aria-hidden="true"></span>'
        + '<span class="txt">' + (exigible ? 'Sí' : 'No') + '</span></label>';
      var acciones = '<button class="a4-btn mini" type="button" data-accion="editar" data-etapa="' +
        esc(e.codigo) + '">Editar</button> ';
      if (e.activa) {
        acciones += '<button class="a4-btn mini" type="button" data-accion="desactivar" data-etapa="' +
          esc(e.codigo) + '">Desactivar</button> ';
      } else {
        acciones += '<button class="a4-btn mini" type="button" data-accion="activar" data-etapa="' +
          esc(e.codigo) + '">Activar</button> ';
      }
      if (e.adicional) {
        acciones += '<button class="a4-btn mini peligro" type="button" data-accion="eliminar" data-etapa="' +
          esc(e.codigo) + '">Eliminar</button>';
      } else {
        acciones += '<button class="a4-btn mini" type="button" data-accion="restaurar" data-etapa="' +
          esc(e.codigo) + '">Restaurar</button>';
      }
      return '<tr data-etapa="' + esc(e.codigo) + '">'
        + '<td><b>' + esc(e.codigo) + '</b>' + extra + '</td>'
        + '<td>' + esc(e.nombre) + '</td>'
        + '<td>' + estadoEtapa + '</td>'
        + '<td>' + interruptor + '</td>'
        + '<td class="num">' + esc(e.sla_dias) + '</td>'
        + '<td class="num">' + esc(q.requerido || 0) + ' de ' + esc(q.base || 0) + '</td>'
        + '<td class="num">' + esc((e.criterios || []).length) + '</td>'
        + '<td>' + esc((e.aprobadores || []).join(', ') || '—') + '</td>'
        + '<td>' + acciones + '</td></tr>';
    }).join('');
    $$('#a4-etapas-body [data-accion]').forEach(function (b) {
      b.addEventListener('click', function () {
        var accion = b.getAttribute('data-accion');
        var codigo = b.getAttribute('data-etapa');
        if (accion === 'editar') {
          seleccionarEtapa(codigo);
        } else if (accion === 'eliminar') {
          eliminarEtapa(codigo, true);
        } else if (accion === 'restaurar') {
          restaurarEtapa(codigo);
        } else {
          desactivarEtapa(codigo, accion === 'activar');
        }
      });
    });
    $$('#a4-etapas-body [data-exigible]').forEach(function (c) {
      c.addEventListener('change', function () {
        abrirModalExigible(c.getAttribute('data-exigible'), c.checked);
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Exigible: panel, interruptores, modal de impacto y historial        */
  /* ------------------------------------------------------------------ */
  function pintarPanelExigible() {
    var etapas = etapasDelDiseno();
    var cuerpo = $('#a4-exigible-body');
    var resumen = $('#a4-exigible-resumen');
    if (!cuerpo) return;
    var exigibles = etapas.filter(esExigible).length;
    if (resumen) {
      resumen.textContent = exigibles + ' de ' + etapas.length + ' etapas exigibles' +
        (etapas.length ? ' · mínimo 5 en el ciclo canónico' : '');
      resumen.className = 'a4-badge ' +
        (etapas.length && exigibles >= 5 ? 'b-ok' : 'b-warn');
    }
    if (!etapas.length) {
      cuerpo.innerHTML = '<tr><td colspan="5"><div class="a4-nota">Sin etapas configuradas.</div></td></tr>';
      return;
    }
    cuerpo.innerHTML = etapas.map(function (e) {
      var exigible = esExigible(e);
      var estadoEtapa = e.activa
        ? '<span class="a4-badge b-ok">Activa</span>'
        : '<span class="a4-badge b-gris">Inactiva</span>';
      if (!exigible) estadoEtapa += ' <span class="a4-badge b-noex">No exigible</span>';
      var interruptor = '<label class="a4-switch">'
        + '<input type="checkbox" role="switch" data-exigible="' + esc(e.codigo) + '"'
        + (exigible ? ' checked' : '')
        + ' aria-label="Exigible en la etapa ' + esc(e.codigo) + '">'
        + '<span class="pista" aria-hidden="true"></span>'
        + '<span class="txt">' + (exigible ? 'Exigible' : 'No exigible') + '</span></label>';
      var verImpacto = '<button class="a4-btn mini" type="button" data-ver-impacto="' +
        esc(e.codigo) + '"' + (exigible ? '' : ' data-apagar="1"') + '>Ver impacto</button>';
      return '<tr data-etapa="' + esc(e.codigo) + '">'
        + '<td><b>' + esc(e.codigo) + '</b>' + (e.adicional ? ' <span class="a4-badge b-info">GA</span>' : '') + '</td>'
        + '<td>' + esc(e.nombre) + '</td>'
        + '<td>' + estadoEtapa + '</td>'
        + '<td>' + interruptor + '</td>'
        + '<td>' + verImpacto + '</td></tr>';
    }).join('');
    $$('#a4-exigible-body [data-exigible]').forEach(function (c) {
      c.addEventListener('change', function () {
        abrirModalExigible(c.getAttribute('data-exigible'), c.checked);
      });
    });
    $$('#a4-exigible-body [data-ver-impacto]').forEach(function (b) {
      b.addEventListener('click', function () {
        var codigo = b.getAttribute('data-ver-impacto');
        /* Ver impacto abre el modal en modo consulta sobre el estado contrario. */
        abrirModalExigible(codigo, !b.getAttribute('data-apagar'), 'impacto');
      });
    });
  }

  function normalizarEventos(datos) {
    if (Array.isArray(datos)) return datos;
    if (!datos || typeof datos !== 'object') return [];
    var lista = datos.eventos || datos.historial || datos.items || [];
    return Array.isArray(lista) ? lista : [];
  }

  function cargarEventosExigible() {
    var cuerpo = $('#a4-exigible-historial-body');
    if (!cuerpo) return Promise.resolve();
    if (estado.exigible.cargando) return Promise.resolve();
    estado.exigible.cargando = true;
    cuerpo.innerHTML = '<tr><td colspan="5"><div class="a4-nota">Cargando historial…</div></td></tr>';
    return api(API.exigibleEventos + '?limite=10').then(function (datos) {
      estado.exigible.eventos = normalizarEventos(datos);
      pintarHistorialExigible();
    }).catch(function (error) {
      cuerpo.innerHTML = '<tr><td colspan="5"><div class="a4-nota">No se pudo cargar el historial exigible: ' +
        esc(error.message || error) + '</div></td></tr>';
    }).then(function () {
      estado.exigible.cargando = false;
    });
  }

  function pintarHistorialExigible() {
    var cuerpo = $('#a4-exigible-historial-body');
    if (!cuerpo) return;
    var lista = (estado.exigible.eventos || []).slice(0, 10);
    if (!lista.length) {
      cuerpo.innerHTML = '<tr><td colspan="5"><div class="a4-nota">Sin cambios de exigibilidad registrados.</div></td></tr>';
      return;
    }
    cuerpo.innerHTML = lista.map(function (h) {
      var det = (h.detalle && typeof h.detalle === 'object') ? h.detalle : {};
      var codigo = h.codigo || h.etapa || det.codigo || det.etapa || '—';
      var antes = h.antes !== undefined ? h.antes
        : (h.exigible_antes !== undefined ? h.exigible_antes : det.antes);
      var despues = h.despues !== undefined ? h.despues
        : (h.exigible_despues !== undefined ? h.exigible_despues : det.despues);
      var motivo = h.motivo || det.motivo ||
        (typeof h.detalle === 'string' ? h.detalle : '—');
      var cambio = textoExigible(antes) + ' → ' + textoExigible(despues);
      return '<tr><td>' + esc(fechaCorta(h.fecha || h.creado_en || h.actualizado_en)) + '</td>'
        + '<td><b>' + esc(codigo) + '</b></td>'
        + '<td>' + esc(h.actor || '—') + '</td>'
        + '<td>' + esc(cambio) + '</td>'
        + '<td>' + esc(motivo) + '</td></tr>';
    }).join('');
  }

  function abrirModalExigible(codigo, exigible, modo) {
    var modal = $('#a4-modal-exigible');
    if (!modal || !codigo) return;
    var esConsulta = modo === 'impacto';
    estado.exigible.modal = {
      codigo: codigo,
      exigible: !!exigible,
      modo: esConsulta ? 'impacto' : 'cambio',
      cargando: true
    };
    estado.exigible.foco = document.activeElement;
    var titulo = $('#a4-exigible-titulo');
    if (titulo) {
      titulo.textContent = (esConsulta ? 'Impacto de la compuerta ' : 'Cambiar exigibilidad · ') + codigo;
    }
    var desc = $('#a4-exigible-desc');
    if (desc) {
      if (esConsulta) {
        desc.textContent = 'Vista de impacto de la compuerta ' + codigo +
          '. Para cambiar la exigibilidad use el interruptor de la etapa y confirme con un motivo.';
      } else {
        var detalleEtapa = '';
        var etapaSel = etapaPorCodigo(codigo);
        if (etapaSel && !etapaSel.activa) {
          detalleEtapa = ' La etapa está inactiva: actívela antes de exigirla.';
        }
        desc.textContent = 'Va a ' + (exigible ? 'volver a exigir' : 'apagar como no exigible') +
          ' la compuerta ' + codigo + '. Revise el impacto antes de confirmar; el cambio exige un motivo auditado.' +
          detalleEtapa;
      }
    }
    var bloqueMotivo = $('#a4-exigible-motivo-bloque');
    if (bloqueMotivo) bloqueMotivo.hidden = esConsulta;
    var confirmar = $('#a4-exigible-confirmar');
    if (confirmar) {
      confirmar.hidden = esConsulta;
      confirmar.disabled = true;
      confirmar.textContent = 'Confirmar cambio';
    }
    var motivo = $('#a4-exigible-motivo');
    if (motivo) motivo.value = '';
    var errMotivo = $('#a4-exigible-motivo-error');
    if (errMotivo) errMotivo.textContent = '';
    var cajaError = $('#a4-exigible-error');
    if (cajaError) {
      cajaError.textContent = '';
      cajaError.className = 'a4-aviso error a4-oculto';
    }
    var impacto = $('#a4-exigible-impacto');
    if (impacto) {
      impacto.innerHTML = '<div class="a4-nota">Consultando impacto de la compuerta ' +
        esc(codigo) + '…</div>';
    }
    modal.hidden = false;
    cargarImpactoExigible(codigo, !!exigible);
  }

  function cargarImpactoExigible(codigo, exigible) {
    var impacto = $('#a4-exigible-impacto');
    if (!impacto) return;
    api(urlExigible(codigo, '/impacto')).then(function (datos) {
      var mod = estado.exigible.modal;
      if (!mod || mod.codigo !== codigo) return;
      mod.cargando = false;
      pintarImpactoExigible(datos, codigo, exigible);
      var confirmar = $('#a4-exigible-confirmar');
      if (confirmar && mod.modo === 'cambio') confirmar.disabled = false;
      var motivo = $('#a4-exigible-motivo');
      if (motivo && mod.modo === 'cambio') motivo.focus();
      var cancelar = $('#a4-exigible-cancelar');
      if (cancelar && mod.modo === 'impacto') cancelar.focus();
    }).catch(function (error) {
      var mod = estado.exigible.modal;
      if (!mod || mod.codigo !== codigo) return;
      mod.cargando = false;
      impacto.innerHTML = '<h4>Impacto de la compuerta ' + esc(codigo) + '</h4>'
        + '<div class="a4-nota">No se pudo consultar el impacto: ' +
        esc(error.message || error) + '.</div>'
        + '<p style="margin:8px 0 0"><button class="a4-btn mini" type="button" id="a4-impacto-reintentar">Reintentar consulta</button></p>';
      var reintentar = $('#a4-impacto-reintentar');
      if (reintentar) {
        reintentar.addEventListener('click', function () {
          impacto.innerHTML = '<div class="a4-nota">Consultando impacto de la compuerta ' +
            esc(codigo) + '…</div>';
          cargarImpactoExigible(codigo, exigible);
        });
      }
      var confirmar = $('#a4-exigible-confirmar');
      if (confirmar) confirmar.disabled = true;
    });
  }

  function pintarImpactoExigible(datos, codigo, exigible) {
    var cont = $('#a4-exigible-impacto');
    if (!cont) return;
    var d = (datos && (datos.impacto || datos)) || {};
    var detenidos = listaImpacto(d.proyectos_detenidos || d.proyectos);
    var decisiones = cantidadImpacto(d.decisiones);
    var entregables = cantidadImpacto(d.entregables);
    var condiciones = cantidadImpacto(d.condiciones_abiertas || d.condiciones);
    var siguientes = listaImpacto(d.siguientes_exigibles || d.siguientes);
    var detalle = '';
    if (detenidos.length) {
      detalle = '<ul style="margin:6px 0 0">' + detenidos.slice(0, 5).map(function (p) {
        return '<li>' + esc(nombreDeItem(p)) +
          (p && p.compuerta ? ' · en ' + esc(p.compuerta) : '') + '</li>';
      }).join('') + '</ul>';
    }
    var resumen = '<h4>Impacto de ' + (exigible ? 'exigir' : 'dejar de exigir') +
      ' la compuerta ' + esc(codigo) + '</h4><ul>'
      + '<li>Proyectos detenidos: <b class="' + (detenidos.length ? 'malo' : '') + '">' +
      detenidos.length + '</b></li>'
      + '<li>Decisiones registradas: <b>' + decisiones + '</b>'
      + (decisiones ? ' (se conservan y solo se bloquean las nuevas)' : '') + '</li>'
      + '<li>Entregables asociados: <b>' + entregables + '</b></li>'
      + '<li>Condiciones abiertas: <b>' + condiciones + '</b></li>'
      + '<li>Siguiente etapa exigible: <b>' +
      esc(siguientes.length ? siguientes.map(nombreDeItem).join(', ') : (exigible ? '—' : 'la siguiente exigible')) +
      '</b></li></ul>' + detalle;
    cont.innerHTML = resumen;
  }

  function cerrarModalExigible() {
    var modal = $('#a4-modal-exigible');
    if (modal) modal.hidden = true;
    estado.exigible.modal = null;
    var foco = estado.exigible.foco;
    estado.exigible.foco = null;
    /* El interruptor pudo quedar en un estado que no se guardó: se repinta. */
    pintarTablaEtapas();
    pintarPanelExigible();
    if (foco && foco.focus) {
      try { foco.focus(); } catch (e) {}
    }
  }

  function confirmarExigible() {
    var mod = estado.exigible.modal;
    if (!mod || mod.modo !== 'cambio') return;
    var motivoEl = $('#a4-exigible-motivo');
    var motivo = (motivoEl && motivoEl.value || '').trim();
    var errMotivo = $('#a4-exigible-motivo-error');
    if (motivo.length < 10) {
      if (errMotivo) errMotivo.textContent = 'El motivo es obligatorio y debe tener al menos 10 caracteres.';
      if (motivoEl) motivoEl.focus();
      return;
    }
    if (errMotivo) errMotivo.textContent = '';
    var confirmar = $('#a4-exigible-confirmar');
    if (confirmar) {
      confirmar.disabled = true;
      confirmar.textContent = 'Guardando…';
    }
    api(urlExigible(mod.codigo), {
      method: 'POST',
      body: { exigible: !!mod.exigible, motivo: motivo }
    }).then(function (r) {
      var mensaje = 'Compuerta ' + mod.codigo + ' ' +
        (mod.exigible ? 'marcada como exigible' : 'marcada como no exigible') + '.';
      toast(mensaje, 'ok');
      aviso(mensaje + ' Cambio auditado con motivo.', 'ok');
      estado.exigible.modal = null;
      var foco = estado.exigible.foco;
      estado.exigible.foco = null;
      var modal = $('#a4-modal-exigible');
      if (modal) modal.hidden = true;
      if (confirmar) {
        confirmar.disabled = true;
        confirmar.textContent = 'Confirmar cambio';
      }
      return cargarTodo(false).then(function () {
        if (estado.panel === 'exigible') return cargarEventosExigible();
      }).then(function () {
        if (foco && foco.focus) { try { foco.focus(); } catch (e) {} }
      });
    }).catch(function (error) {
      var caja = $('#a4-exigible-error');
      var mensaje = error.message || String(error);
      if (error.status === 409) {
        mensaje += ' (G0 y G6 son siempre exigibles, el ciclo conserva al menos 5 etapas exigibles y una etapa inactiva no puede ser exigible).';
      } else if (error.status === 403) {
        mensaje = 'Su perfil no permite administrar la exigibilidad de compuertas.';
      }
      if (caja) {
        caja.textContent = mensaje;
        caja.className = 'a4-aviso error';
      }
      if (confirmar) {
        confirmar.disabled = false;
        confirmar.textContent = 'Confirmar cambio';
      }
    });
  }

  function pintarEditorEtapas() {
    var etapas = (estado.diseno && estado.diseno.etapas) || [];
    var usuarios = (estado.catalogo && estado.catalogo.usuarios) || [];
    var etiqueta = $('#a4-e-etapa');
    if (etiqueta) {
      var actual = estado.seleccion || (etapas[0] && etapas[0].codigo) || '';
      etiqueta.innerHTML = etapas.map(function (e) {
        return '<option value="' + esc(e.codigo) + '"' +
          (e.codigo === actual ? ' selected' : '') + '>' + esc(e.codigo) +
          ' · ' + esc(e.nombre) + (e.activa ? '' : ' (inactiva)') + '</option>';
      }).join('');
      if (!actual && etapas[0]) estado.seleccion = etapas[0].codigo;
      var sel = estado.seleccion || (etapas[0] && etapas[0].codigo);
      if (sel) seleccionarEtapa(sel, true);
    }
    var multi = $('#a4-e-usuarios');
    if (multi) {
      var elegidos = (estado.seleccion && (etapaActual() || {}).aprobadores_usuarios) || [];
      multi.innerHTML = usuarios.map(function (u) {
        return '<option value="' + esc(u.usuario) + '"' +
          (elegidos.indexOf(u.usuario) !== -1 ? ' selected' : '') + '>' +
          esc(u.usuario) + ' · ' + esc(u.nombre || '') + '</option>';
      }).join('');
    }
  }

  function etapaActual() {
    var etapas = (estado.diseno && estado.diseno.etapas) || [];
    for (var i = 0; i < etapas.length; i++) {
      if (etapas[i].codigo === estado.seleccion) return etapas[i];
    }
    return null;
  }

  function seleccionarEtapa(codigo, silencioso) {
    estado.seleccion = codigo;
    var e = etapaActual();
    var sel = $('#a4-e-etapa');
    if (sel) sel.value = codigo;
    if (!e) return;
    $('#a4-e-nombre').value = e.nombre || '';
    $('#a4-e-proposito').value = e.proposito || '';
    $('#a4-e-criterio').value = e.criterio_salida || '';
    $('#a4-e-aprueba').value = e.aprueba || '';
    $('#a4-e-sla').value = num(e.sla_dias, 5);
    $('#a4-e-activa').checked = !!e.activa;
    $('#a4-e-aprobadores').value = (e.aprobadores || []).join(', ');
    var q = e.quorum || {};
    $('#a4-q-modo').value = q.modo || 'porcentaje';
    $('#a4-q-valor').value = num(q.valor, 60);
    $('#a4-q-minimo').value = num(q.minimo_aprobadores, 1);
    var niveles = (e.escalamiento && e.escalamiento.niveles) || [];
    $('#a4-e-escalamiento').value = niveles.map(function (n) {
      return n.rol + ' | ' + n.horas;
    }).join('\n');
    $('#a4-e-criterios').value = (e.criterios || []).map(function (c) {
      return (c.obligatorio ? '! ' : '') + c.texto;
    }).join('\n');
    var multi = $('#a4-e-usuarios');
    if (multi) {
      $$('option', multi).forEach(function (o) {
        o.selected = (e.aprobadores_usuarios || []).indexOf(o.value) !== -1;
      });
    }
    var hint = $('#a4-etapa-hint');
    if (hint) {
      var qi = e.quorum_info || {};
      hint.innerHTML = 'Quórum efectivo: <b>' + esc(qi.requerido || 0) + ' de ' +
        esc(qi.base || 0) + '</b> aprobadores · ' + esc(e.criterios ? e.criterios.length : 0) +
        ' criterios · siguiente etapa: ' + esc(e.siguiente || 'fin') +
        (e.adicional ? ' · etapa adicional (no altera el ciclo G0–G6)' : '');
    }
    var borrar = $('#a4-eliminar-etapa');
    if (borrar) borrar.hidden = !e.adicional;
    if (!silencioso) {
      var tabla = $('#a4-tabla-etapas');
      if (tabla && tabla.scrollIntoView) tabla.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function quorumDelFormulario() {
    return {
      modo: $('#a4-q-modo').value,
      valor: num($('#a4-q-valor').value, 60),
      minimo_aprobadores: num($('#a4-q-minimo').value, 1)
    };
  }

  function nivelesDelFormulario() {
    var texto = ($('#a4-e-escalamiento').value || '').split('\n');
    var niveles = [];
    texto.forEach(function (linea) {
      linea = linea.trim();
      if (!linea) return;
      var partes = linea.split('|');
      var rol = (partes[0] || '').trim();
      var horas = num((partes[1] || '24').trim(), 24);
      if (rol) niveles.push({ rol: rol, horas: horas });
    });
    return niveles;
  }

  function criteriosDelFormulario() {
    var lineas = ($('#a4-e-criterios').value || '').split('\n');
    var criterios = [];
    lineas.forEach(function (linea) {
      var texto = linea.trim();
      if (!texto) return;
      var obligatorio = true;
      if (texto.charAt(0) === '!') {
        obligatorio = true;
        texto = texto.slice(1).trim();
      }
      if (texto) criterios.push({ texto: texto, obligatorio: obligatorio });
    });
    return criterios;
  }

  function guardarEtapa(ev) {
    if (ev) ev.preventDefault();
    var codigo = estado.seleccion || $('#a4-e-etapa').value;
    if (!codigo) { aviso('Seleccione una etapa para guardar.', 'error'); return; }
    var seleccionados = [];
    var multi = $('#a4-e-usuarios');
    if (multi) seleccionados = $$('option', multi).filter(function (o) { return o.selected; })
      .map(function (o) { return o.value; });
    var aprobadores = ($('#a4-e-aprobadores').value || '').split(',')
      .map(function (t) { return t.trim(); }).filter(function (t) { return !!t; });
    var payload = {
      codigo: codigo,
      nombre: $('#a4-e-nombre').value.trim(),
      proposito: $('#a4-e-proposito').value.trim(),
      criterio_salida: $('#a4-e-criterio').value.trim(),
      aprueba: $('#a4-e-aprueba').value.trim(),
      sla_dias: num($('#a4-e-sla').value, 5),
      activa: $('#a4-e-activa').checked,
      aprobadores: aprobadores,
      aprobadores_usuarios: seleccionados,
      quorum: quorumDelFormulario(),
      escalamiento: { activo: true, niveles: nivelesDelFormulario() },
      criterios: criteriosDelFormulario()
    };
    api(API.etapas, { method: 'POST', body: payload }).then(function (r) {
      toast('Etapa ' + codigo + ' guardada.', 'ok');
      aviso('Etapa ' + codigo + ' guardada' + (r.persistido ? ' y persistida.' : ' en memoria.'), 'ok');
      return cargarTodo(false);
    }).catch(function (error) {
      aviso('No se pudo guardar la etapa: ' + (error.message || error), 'error');
    });
  }

  function desactivarEtapa(codigo, activar) {
    /* Activar/desactivar es un guardado parcial sobre la etapa existente. */
    api(API.etapas, { method: 'POST', body: { codigo: codigo, activa: !!activar } })
      .then(function () {
        toast('Etapa ' + codigo + (activar ? ' activada.' : ' desactivada.'), 'ok');
        return cargarTodo(false);
      }).catch(function (error) {
        aviso('No se pudo cambiar el estado: ' + (error.message || error), 'error');
      });
  }

  function restaurarEtapa(codigo) {
    api(API.etapas + '/' + encodeURIComponent(codigo) + '/restaurar', { method: 'POST' })
      .then(function () {
        toast('Etapa ' + codigo + ' restaurada a los valores documentales.', 'ok');
        return cargarTodo(false);
      }).catch(function (error) {
        aviso('No se pudo restaurar la etapa: ' + (error.message || error), 'error');
      });
  }

  function eliminarEtapa(codigo, confirmar) {
    if (confirmar && window.confirm && !window.confirm(
      '¿Eliminar la etapa adicional ' + codigo + '?')) return;
    api(API.etapas + '/' + encodeURIComponent(codigo) + '?forzar=1', { method: 'DELETE' })
      .then(function () {
        toast('Etapa ' + codigo + ' eliminada.', 'ok');
        estado.seleccion = null;
        return cargarTodo(false);
      }).catch(function (error) {
        aviso('No se pudo eliminar la etapa: ' + (error.message || error), 'error');
      });
  }

  function nuevaEtapa() {
    var usadas = ((estado.diseno && estado.diseno.etapas) || []).filter(function (e) {
      return e.adicional;
    }).length;
    var codigo = 'GA-C' + (usadas + 1);
    api(API.etapas, {
      method: 'POST',
      body: {
        codigo: codigo,
        nombre: 'Control adicional ' + (usadas + 1),
        proposito: 'Etapa adicional de control definida por la PLATAFORMA.',
        aprueba: 'PLATAFORMA',
        aprobadores: ['PLATAFORMA'],
        sla_dias: 3,
        criterios: [{ texto: 'Evidencia del control adicional', obligatorio: true }]
      }
    }).then(function () {
      estado.seleccion = codigo;
      toast('Etapa adicional ' + codigo + ' creada; edítela y guarde.', 'ok');
      return cargarTodo(false);
    }).catch(function (error) {
      aviso('No se pudo crear la etapa: ' + (error.message || error), 'error');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Delegaciones                                                       */
  /* ------------------------------------------------------------------ */
  function pintarFormularioDelegaciones() {
    var usuarios = (estado.catalogo && estado.catalogo.usuarios) || [];
    var opciones = usuarios.map(function (u) {
      return '<option value="' + esc(u.usuario) + '">' + esc(u.usuario) +
        ' · ' + esc(u.nombre || '') + '</option>';
    }).join('');
    ['#a4-d-de', '#a4-d-a'].forEach(function (sel) {
      var el = $(sel);
      if (el && !el.options.length) el.innerHTML = opciones;
    });
    var cont = $('#a4-d-compuertas');
    if (cont && !cont.children.length) {
      var etapas = (estado.diseno && estado.diseno.etapas) || [];
      var html = '<label class="a4-form-inline" style="font-size:12px;display:flex;gap:5px;align-items:center">' +
        '<input type="checkbox" value="*" checked> Todas</label>';
      html += etapas.map(function (e) {
        return '<label style="font-size:12px;display:flex;gap:5px;align-items:center">' +
          '<input type="checkbox" value="' + esc(e.codigo) + '"> ' + esc(e.codigo) +
          '</label>';
      }).join('');
      cont.innerHTML = html;
    }
    var desde = $('#a4-d-desde');
    var hasta = $('#a4-d-hasta');
    if (desde && !desde.value) desde.value = hoyIso();
    if (hasta && !hasta.value) hasta.value = sumarDias(hoyIso(), 30);
  }

  function crearDelegacion(ev) {
    if (ev) ev.preventDefault();
    var compuertas = $$('#a4-d-compuertas input[type="checkbox"]')
      .filter(function (c) { return c.checked; })
      .map(function (c) { return c.value; });
    if (!compuertas.length) { aviso('Seleccione al menos una compuerta (o «Todas»).', 'error'); return; }
    var payload = {
      de: $('#a4-d-de').value,
      a: $('#a4-d-a').value,
      desde: $('#a4-d-desde').value,
      hasta: $('#a4-d-hasta').value,
      motivo: $('#a4-d-motivo').value.trim(),
      compuertas: compuertas
    };
    api(API.delegaciones, { method: 'POST', body: payload }).then(function () {
      toast('Delegación creada con vigencia.', 'ok');
      aviso('Delegación creada: el delegado puede votar por el titular dentro de la vigencia.', 'ok');
      $('#a4-d-motivo').value = '';
      return cargarTodo(false);
    }).catch(function (error) {
      aviso('No se pudo crear la delegación: ' + (error.message || error), 'error');
    });
  }

  function pintarTablaDelegaciones() {
    var cuerpo = $('#a4-delegaciones-body');
    if (!cuerpo) return;
    var lista = (estado.diseno && estado.diseno.delegaciones) || [];
    var vigentes = lista.filter(function (d) { return d.estado === 'vigente'; }).length;
    var resumen = $('#a4-delegaciones-resumen');
    if (resumen) resumen.textContent = vigentes + ' vigentes de ' + lista.length;
    if (!lista.length) {
      cuerpo.innerHTML = '<tr><td colspan="9"><div class="a4-nota">No hay delegaciones registradas.</div></td></tr>';
      return;
    }
    var badges = { vigente: 'b-ok', futura: 'b-info', vencida: 'b-warn', revocada: 'b-bad', invalida: 'b-bad' };
    cuerpo.innerHTML = lista.map(function (d) {
      var acciones = d.estado === 'revocada'
        ? '<span class="a4-nota">—</span>'
        : '<button class="a4-btn mini peligro" type="button" data-revocar="' + esc(d.id) + '">Revocar</button>';
      return '<tr data-delegacion="' + esc(d.id) + '"><td><b>' + esc(d.id) + '</b></td>'
        + '<td>' + esc(d.de) + '</td><td>' + esc(d.a) + '</td>'
        + '<td>' + esc(d.desde) + '</td><td>' + esc(d.hasta) + '</td>'
        + '<td>' + esc((d.compuertas || []).join(', ')) + '</td>'
        + '<td>' + esc(d.motivo) + '</td>'
        + '<td><span class="a4-badge ' + (badges[d.estado] || 'b-gris') + '">' +
        esc(d.estado) + '</span></td><td>' + acciones + '</td></tr>';
    }).join('');
    $$('#a4-delegaciones-body [data-revocar]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-revocar');
        api(API.delegaciones + '/' + encodeURIComponent(id) + '/revocar', {
          method: 'POST', body: { motivo: 'Revocada desde el diseñador' }
        }).then(function () {
          toast('Delegación ' + id + ' revocada.', 'ok');
          return cargarTodo(false);
        }).catch(function (error) {
          aviso('No se pudo revocar: ' + (error.message || error), 'error');
        });
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Bandeja única                                                      */
  /* ------------------------------------------------------------------ */
  function consultaBandeja() {
    var q = [];
    var estadoSel = $('#a4-b-estado') ? $('#a4-b-estado').value : '';
    var tipo = $('#a4-b-tipo') ? $('#a4-b-tipo').value : '';
    var prioridad = $('#a4-b-prioridad') ? $('#a4-b-prioridad').value : '';
    var todas = $('#a4-b-todas') && $('#a4-b-todas').checked;
    if (estadoSel) q.push('estado=' + encodeURIComponent(estadoSel));
    if (tipo) q.push('tipo=' + encodeURIComponent(tipo));
    if (prioridad) q.push('prioridad=' + encodeURIComponent(prioridad));
    if (todas) q.push('todas=1');
    return q.length ? ('?' + q.join('&')) : '';
  }

  function cargarBandeja() {
    var cuerpo = $('#a4-bandeja-body');
    if (!cuerpo) return Promise.resolve();
    return api(API.bandeja + consultaBandeja()).then(function (datos) {
      estado.bandeja = datos;
      pintarKpis();
      pintarBandeja();
    }).catch(function (error) {
      cuerpo.innerHTML = '<tr><td colspan="8"><div class="a4-nota">No se pudo cargar la bandeja: ' +
        esc(error.message || error) + '</div></td></tr>';
    });
  }

  function textoBuscado() {
    var el = $('#a4-b-buscar');
    return (el && el.value || '').trim().toLowerCase();
  }

  function pintarBandeja() {
    var datos = estado.bandeja || { items: [], resumen: {} };
    var resumen = datos.resumen || {};
    var kpis = $('#a4-bandeja-kpis');
    if (kpis) {
      kpis.innerHTML = kpi(resumen.pendientes || 0, 'Pendientes') +
        kpi(resumen.escaladas || 0, 'Escaladas', (resumen.escaladas || 0) > 0) +
        kpi(resumen.vencidas || 0, 'Vencidas', (resumen.vencidas || 0) > 0) +
        kpi(resumen.prioridad_alta || 0, 'Prioridad alta', (resumen.prioridad_alta || 0) > 0) +
        kpi(resumen.resueltas || 0, 'Resueltas');
    }
    var cuerpo = $('#a4-bandeja-body');
    if (!cuerpo) return;
    var buscado = textoBuscado();
    var items = (datos.items || []).filter(function (i) {
      if (!buscado) return true;
      return ((i.proyecto || '') + ' ' + (i.proyecto_nombre || '') + ' ' +
        (i.compuerta || '') + ' ' + (i.titulo || '')).toLowerCase().indexOf(buscado) !== -1;
    });
    if (!items.length) {
      cuerpo.innerHTML = '<tr><td colspan="8"><div class="a4-nota">No hay ítems con los filtros actuales.</div></td></tr>';
      return;
    }
    var badgeEstado = {
      pendiente: 'b-warn', escalada: 'b-bad', aprobada: 'b-ok',
      rechazada: 'b-gris', atendida: 'b-info'
    };
    cuerpo.innerHTML = items.map(function (i) {
      var q = i.quorum || {};
      var votos = (i.aprobaciones || []).length;
      var pct = q.requerido ? Math.min(100, Math.round(100 * votos / q.requerido)) : 0;
      var noExigible = compuertaSinExigir(i.compuerta);
      var acciones = '';
      if (noExigible) {
        acciones += '<button class="a4-btn mini primary" type="button" disabled aria-disabled="true" ' +
          'title="La compuerta ' + esc(i.compuerta) + ' no es exigible: no admite decisiones nuevas">Aprobar</button> ';
        acciones += '<span class="a4-badge b-noex">No exigible</span>';
      } else if (!i.cerrado) {
        acciones += '<button class="a4-btn mini primary" type="button" data-votar="' + esc(i.id) + '">Aprobar</button> ';
        acciones += '<button class="a4-btn mini" type="button" data-escalar="' + esc(i.id) + '">Escalar</button>';
      } else {
        acciones = '<span class="a4-nota">' + esc(i.decision_final || i.estado) +
          (i.acta ? ' · acta ' + esc(i.acta) : '') + '</span>';
      }
      var vencido = i.vencido ? ' <span class="a4-badge b-bad">vencido</span>' : '';
      var escalado = i.escalado ? ' <span class="a4-badge b-warn">nivel ' +
        esc(i.escalado.nivel) + '</span>' : '';
      return '<tr data-item="' + esc(i.id) + '" data-tipo="' + esc(i.tipo) + '">'
        + '<td><span class="a4-prioridad ' + esc(i.prioridad || 'baja') + '">' +
        esc(i.prioridad || '—') + '</span></td>'
        + '<td><b>' + esc(i.titulo || i.id) + '</b><br><span class="a4-nota">' +
        esc(i.solicitado_por || '') + (i.acta && !i.cerrado ? ' · acta ' + esc(i.acta) : '') +
        '</span></td>'
        + '<td>' + esc(i.proyecto || '—') + '<br><span class="a4-nota">' +
        esc(i.proyecto_nombre || '') + '</span></td>'
        + '<td>' + esc(i.compuerta || '—') + vencido + escalado +
        (noExigible ? ' <span class="a4-badge b-noex">No exigible</span>' : '') + '</td>'
        + '<td>' + esc(i.fecha_limite || '—') + '<br><span class="a4-nota">' +
        esc(i.dias_restantes == null ? '' : (i.dias_restantes + ' d')) + '</span></td>'
        + '<td><div class="a4-quorum"><div class="barra"><i class="' +
        (pct >= 100 ? 'ok' : '') + '" style="width:' + pct + '%"></i></div><span>' +
        votos + '/' + esc(q.requerido || 0) + '</span></div></td>'
        + '<td><span class="a4-badge ' + (badgeEstado[i.estado] || 'b-gris') + '">' +
        esc(i.estado) + '</span></td>'
        + '<td>' + acciones + '</td></tr>';
    }).join('');
    $$('#a4-bandeja-body [data-votar]').forEach(function (b) {
      b.addEventListener('click', function () { abrirVoto(b.getAttribute('data-votar')); });
    });
    $$('#a4-bandeja-body [data-escalar]').forEach(function (b) {
      b.addEventListener('click', function () { escalarItem(b.getAttribute('data-escalar')); });
    });
  }

  function buscarItem(id) {
    var items = (estado.bandeja && estado.bandeja.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) return items[i];
    }
    return null;
  }

  function abrirVoto(id) {
    var item = buscarItem(id);
    if (!item) { aviso('No se encontró el ítem en la bandeja.', 'error'); return; }
    if (compuertaSinExigir(item.compuerta)) {
      aviso('La compuerta ' + item.compuerta + ' no es exigible: no admite decisiones nuevas.', 'error');
      return;
    }
    estado.voto = item;
    $('#a4-voto-titulo').textContent = 'Aprobar · ' + (item.titulo || item.id);
    $('#a4-voto-contexto').innerHTML = '<b>' + esc(item.proyecto || '') + '</b> · ' +
      esc(item.compuerta || '') + ' · ' + esc(item.proyecto_nombre || '') +
      '<div class="a4-nota">' + esc(item.detalle || '') + '</div>';
    $('#a4-voto-decision').value = item.recomendacion === 'Go condicionado'
      ? 'Go condicionado' : 'Go';
    $('#a4-voto-comentario').value = '';
    var canal = document.body.classList.contains('a4-modo-movil') ? 'movil' : 'web';
    $('#a4-voto-canal').value = canal;
    var q = item.quorum || {};
    $('#a4-voto-quorum').textContent = 'Quórum: ' + (item.aprobaciones || []).length +
      ' de ' + (q.requerido || 0) + ' votos efectivos' +
      (q.votantes && q.votantes.length ? ' (' + q.votantes.join(', ') + ')' : '') +
      '. Al alcanzarlo se registra el acta F09/F12.';
    $('#a4-modal-voto').hidden = false;
    $('#a4-voto-comentario').focus();
  }

  function cerrarVoto() {
    $('#a4-modal-voto').hidden = true;
    estado.voto = null;
  }

  function enviarVoto() {
    var item = estado.voto;
    if (!item) return;
    var payload = {
      decision: $('#a4-voto-decision').value,
      comentario: $('#a4-voto-comentario').value.trim(),
      canal: $('#a4-voto-canal').value
    };
    api(API.bandeja + '/' + encodeURIComponent(item.id) + '/aprobar', {
      method: 'POST', body: payload
    }).then(function (r) {
      cerrarVoto();
      var msg = 'Voto registrado (' + (r.quorum ? r.quorum.votantes.length : 0) +
        ' de ' + (r.quorum ? r.quorum.requerido : 0) + ').';
      if (r.cerrado) {
        msg += ' Quórum alcanzado: ' + (r.decision_final || 'decisión consolidada') +
          (r.acta ? ' · acta ' + r.acta : '') + '.';
      }
      toast(msg, r.cerrado ? 'ok' : 'info');
      aviso(msg, 'ok');
      return cargarTodo(false);
    }).catch(function (error) {
      aviso('No se pudo registrar el voto: ' + (error.message || error), 'error');
    });
  }

  function escalarItem(id) {
    api(API.bandeja + '/' + encodeURIComponent(id) + '/escalar', {
      method: 'POST', body: { motivo: 'Escalamiento manual desde la bandeja' }
    }).then(function (r) {
      toast('Ítem escalado al nivel ' + r.nivel + ' (' + r.rol + ').', 'ok');
      return cargarTodo(false);
    }).catch(function (error) {
      aviso('No se pudo escalar: ' + (error.message || error), 'error');
    });
  }

  function procesarEscalamientos() {
    api(API.escalamiento, { method: 'POST', body: {} }).then(function (r) {
      toast(r.total + ' ítem(s) escalados por SLA vencido.', r.total ? 'ok' : 'info');
      var cont = $('#a4-escalamiento-resultado');
      if (cont) {
        cont.innerHTML = '<b>Proceso ejecutado el ' + esc(r.fecha) + ':</b> ' +
          (r.total ? r.escalados.map(function (e) {
            return esc(e.id) + ' → nivel ' + esc((e.escalado || {}).nivel) +
              ' (' + esc((e.escalado || {}).rol) + ')';
          }).join('<br>') : 'no había pendientes vencidos sin escalar.');
      }
      return cargarTodo(false);
    }).catch(function (error) {
      aviso('No se pudo procesar el escalamiento: ' + (error.message || error), 'error');
    });
  }

  function pintarEscalamiento() {
    var etapas = (estado.diseno && estado.diseno.etapas) || [];
    var sel = $('#a4-esc-etapa');
    if (sel && !sel.options.length) {
      sel.innerHTML = etapas.map(function (e) {
        return '<option value="' + esc(e.codigo) + '">' + esc(e.codigo) + ' · ' +
          esc(e.nombre) + '</option>';
      }).join('');
      sel.addEventListener('change', pintarCadenaEscalamiento);
    }
    pintarCadenaEscalamiento();
  }

  function pintarCadenaEscalamiento() {
    var codigo = $('#a4-esc-etapa') ? $('#a4-esc-etapa').value : null;
    var etapas = (estado.diseno && estado.diseno.etapas) || [];
    var etapa = null;
    etapas.forEach(function (e) { if (e.codigo === codigo) etapa = e; });
    var cont = $('#a4-escalamiento-config');
    if (!cont) return;
    if (!etapa) { cont.textContent = 'Seleccione una etapa.'; return; }
    var niveles = (etapa.escalamiento && etapa.escalamiento.niveles) || [];
    cont.innerHTML = 'SLA de la etapa: <b>' + esc(etapa.sla_dias) + ' días</b> · ' +
      'aprueba: <b>' + esc(etapa.aprueba || '—') + '</b><br>' +
      (niveles.length ? niveles.map(function (n) {
        return 'Nivel ' + esc(n.nivel) + ': ' + esc(n.rol) + ' (a las ' +
          esc(n.horas) + ' h)';
      }).join('<br>') : 'Sin cadena configurada.');
  }

  /* ------------------------------------------------------------------ */
  /* Móvil / PWA                                                        */
  /* ------------------------------------------------------------------ */
  function cargarMovil() {
    if (!estado.diseno) return Promise.resolve();
    return api(API.movil).then(function (datos) {
      estado.movil = datos;
      pintarMovil();
      pintarPwa();
    }).catch(function (error) {
      var cont = $('#a4-movil-lista');
      if (cont) cont.innerHTML = '<div class="a4-nota">No se pudo cargar la vista móvil: ' +
        esc(error.message || error) + '</div>';
    });
  }

  function pintarMovil() {
    var d = estado.movil || { items: [], por_prioridad: {}, total: 0, vencidos: 0 };
    var kpis = $('#a4-movil-kpis');
    if (kpis) {
      kpis.innerHTML = kpi(d.total || 0, 'Pendientes') +
        kpi(d.vencidos || 0, 'Vencidos', (d.vencidos || 0) > 0) +
        kpi((d.por_prioridad || {}).alta || 0, 'Prioridad alta', true) +
        kpi((d.items || []).length, 'En la vista');
    }
    var cont = $('#a4-movil-lista');
    if (!cont) return;
    if (!(d.items || []).length) {
      cont.innerHTML = '<div class="a4-nota">No hay aprobaciones pendientes para su usuario.</div>';
      return;
    }
    var modelos = { decision: 'Decisión', condicion: 'Condición', manual: 'Manual' };
    cont.innerHTML = d.items.map(function (i) {
      var q = i.quorum || {};
      var noExigible = compuertaSinExigir(i.compuerta);
      var acciones = noExigible
        ? '<button class="a4-btn primary" type="button" disabled aria-disabled="true" ' +
          'title="Compuerta no exigible: no admite decisiones nuevas">Aprobar</button>' +
          '<span class="a4-badge b-noex" style="align-self:center">No exigible</span>' +
          '<button class="a4-btn" type="button" data-movil-ver="' + esc(i.id) + '">Detalle</button>'
        : '<button class="a4-btn primary" type="button" data-movil-go="' + esc(i.id) + '">Aprobar</button>' +
          '<button class="a4-btn" type="button" data-movil-hold="' + esc(i.id) + '">Rechazar</button>' +
          '<button class="a4-btn" type="button" data-movil-ver="' + esc(i.id) + '">Detalle</button>';
      return '<article class="a4-tarjeta" data-item="' + esc(i.id) + '">' +
        '<div class="t">' + esc(i.titulo || i.id) + '</div>' +
        '<div class="d">' + esc(i.proyecto || '') + ' · ' + esc(i.compuerta || '') +
        ' · ' + esc(modelos[i.tipo] || i.tipo) + ' · límite ' + esc(i.fecha_limite || '—') +
        (i.vencido ? ' · <b style="color:#E30613">vencido</b>' : '') + '</div>' +
        '<div class="d">Quórum ' + esc((q.votantes || []).length) + '/' +
        esc(q.requerido || 0) + ' · ' + esc(i.estado) +
        (i.escalado ? ' · nivel ' + esc(i.escalado.nivel) : '') + '</div>' +
        '<div class="acciones">' + acciones +
        '</div></article>';
    }).join('');
    $$('#a4-movil-lista [data-movil-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        votoRapido(b.getAttribute('data-movil-go'), 'Go');
      });
    });
    $$('#a4-movil-lista [data-movil-hold]').forEach(function (b) {
      b.addEventListener('click', function () {
        votoRapido(b.getAttribute('data-movil-hold'), 'Hold');
      });
    });
    $$('#a4-movil-lista [data-movil-ver]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-movil-ver');
        var item = null;
        (d.items || []).forEach(function (i) { if (i.id === id) item = i; });
        if (item) {
          estado.bandeja = estado.bandeja || { items: [] };
          estado.bandeja.items = (estado.bandeja.items || []).slice();
          estado.bandeja.items.push(item);
          abrirVoto(id);
        }
      });
    });
  }

  function votoRapido(id, decision) {
    api(API.bandeja + '/' + encodeURIComponent(id) + '/aprobar', {
      method: 'POST',
      body: { decision: decision, comentario: '', canal: 'movil' }
    }).then(function (r) {
      toast('Voto ' + decision + ' registrado desde móvil' +
        (r.acta ? ' · acta ' + r.acta : '') + '.', 'ok');
      return cargarTodo(false).then(function () { return cargarMovil(); });
    }).catch(function (error) {
      aviso('No se pudo registrar el voto móvil: ' + (error.message || error), 'error');
    });
  }

  function pintarPwa() {
    var cont = $('#a4-pwa-estado');
    if (!cont) return;
    var d = estado.movil || {};
    var pwa = d.pwa || {};
    var registrado = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    var instalada = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    cont.innerHTML = 'Manifiesto: <code>' + esc(pwa.manifest || '—') + '</code> · ' +
      'Service worker: <b>' + (registrado ? 'activo' : 'registrando…') + '</b> · ' +
      'Modo ventana: <b>' + (instalada ? 'aplicación instalada' : 'navegador') + '</b> · ' +
      'Vista móvil: <a href="compuertas.html?vista=movil">abrir sólo aprobaciones</a>.<br>' +
      'La bandeja se cachea para consulta sin red; registrar un voto requiere conexión.';
    var boton = $('#a4-instalar');
    var boton2 = $('#a4-instalar2');
    if (estado.instalacion) {
      if (boton) boton.hidden = false;
      if (boton2) boton2.disabled = false;
    }
  }

  function instalarPwa() {
    if (estado.instalacion) {
      estado.instalacion.prompt();
      estado.instalacion.userChoice.then(function (eleccion) {
        if (eleccion && eleccion.outcome === 'accepted') toast('Aplicación instalada.', 'ok');
        estado.instalacion = null;
        var b = $('#a4-instalar');
        if (b) b.hidden = true;
      });
    } else {
      aviso('Para instalar: abra el menú del navegador y elija «Instalar aplicación» o «Añadir a pantalla de inicio».', 'ok');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Auditoría                                                          */
  /* ------------------------------------------------------------------ */
  function cargarAuditoria() {
    var cuerpo = $('#a4-auditoria-body');
    if (!cuerpo) return Promise.resolve();
    return api(API.historial + '?limite=120').then(function (datos) {
      var lista = (datos && datos.historial) || [];
      if (!lista.length) {
        cuerpo.innerHTML = '<tr><td colspan="4"><div class="a4-nota">Sin cambios registrados todavía.</div></td></tr>';
        return;
      }
      cuerpo.innerHTML = lista.map(function (h) {
        return '<tr><td>' + esc(h.fecha) + '</td><td>' + esc(h.actor) + '</td><td>' +
          esc(h.accion) + '</td><td><code>' + esc(JSON.stringify(h.detalle || {})) +
          '</code></td></tr>';
      }).join('');
    }).catch(function (error) {
      cuerpo.innerHTML = '<tr><td colspan="4"><div class="a4-nota">No se pudo cargar la auditoría: ' +
        esc(error.message || error) + '</div></td></tr>';
    });
  }

  /* ------------------------------------------------------------------ */
  /* Arranque                                                           */
  /* ------------------------------------------------------------------ */
  function esModoMovil() {
    if (document.body.classList.contains('a4-modo-movil')) return true;
    var params = new URLSearchParams(window.location.search);
    return params.get('vista') === 'movil' ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches &&
        params.get('vista') !== 'escritorio');
  }

  function registrarServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw_compuertas.js', { scope: '/' })
      .then(function () { pintarPwa(); })
      .catch(function (error) {
        try { console.info('[A4] service worker no registrado: ' + error); } catch (e) {}
      });
    navigator.serviceWorker.addEventListener('controllerchange', pintarPwa);
  }

  function conectarEventos() {
    $$('.a4-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        activarPanel(b.getAttribute('data-panel'));
      });
    });
    $('#a4-refresh').addEventListener('click', function () {
      cargarTodo(true).then(function () {
        if (estado.panel === 'exigible') cargarEventosExigible();
        toast('Datos actualizados.', 'info');
      });
    });
    var exigibleRefresh = $('#a4-exigible-refresh');
    if (exigibleRefresh) {
      exigibleRefresh.addEventListener('click', function () {
        cargarEventosExigible().then(function () {
          toast('Historial exigible actualizado.', 'info');
        });
      });
    }
    var exigibleCancelar = $('#a4-exigible-cancelar');
    if (exigibleCancelar) exigibleCancelar.addEventListener('click', cerrarModalExigible);
    var exigibleConfirmar = $('#a4-exigible-confirmar');
    if (exigibleConfirmar) exigibleConfirmar.addEventListener('click', confirmarExigible);
    var modalExigible = $('#a4-modal-exigible');
    if (modalExigible) {
      modalExigible.addEventListener('click', function (ev) {
        if (ev.target === modalExigible) cerrarModalExigible();
      });
      /* Foco contenido dentro del diálogo mientras está abierto (WCAG 2.4.3). */
      modalExigible.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Tab') return;
        var enfocables = $$('button:not([hidden]):not([disabled]), textarea:not([hidden]):not([disabled]), input:not([hidden]):not([disabled]), select:not([hidden]):not([disabled]), a[href]', modalExigible);
        if (!enfocables.length) return;
        var primero = enfocables[0];
        var ultimo = enfocables[enfocables.length - 1];
        if (ev.shiftKey && document.activeElement === primero) {
          ev.preventDefault();
          ultimo.focus();
        } else if (!ev.shiftKey && document.activeElement === ultimo) {
          ev.preventDefault();
          primero.focus();
        }
      });
    }
    $('#a4-form-etapa').addEventListener('submit', guardarEtapa);
    $('#a4-etapa-nueva').addEventListener('click', nuevaEtapa);
    $('#a4-restaurar-etapa').addEventListener('click', function () {
      if (estado.seleccion) restaurarEtapa(estado.seleccion);
    });
    $('#a4-eliminar-etapa').addEventListener('click', function () {
      if (estado.seleccion) eliminarEtapa(estado.seleccion, true);
    });
    $('#a4-e-etapa').addEventListener('change', function () {
      seleccionarEtapa($('#a4-e-etapa').value);
    });
    $('#a4-form-delegacion').addEventListener('submit', crearDelegacion);
    $('#a4-b-refrescar').addEventListener('click', cargarBandeja);
    $('#a4-b-escalar').addEventListener('click', procesarEscalamientos);
    $('#a4-procesar').addEventListener('click', procesarEscalamientos);
    ['#a4-b-estado', '#a4-b-tipo', '#a4-b-prioridad', '#a4-b-todas'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('change', cargarBandeja);
    });
    var buscar = $('#a4-b-buscar');
    if (buscar) {
      buscar.addEventListener('input', function () {
        clearTimeout(buscar._t);
        buscar._t = setTimeout(pintarBandeja, 180);
      });
    }
    $('#a4-voto-cancelar').addEventListener('click', cerrarVoto);
    $('#a4-voto-enviar').addEventListener('click', enviarVoto);
    $('#a4-modal-voto').addEventListener('click', function (ev) {
      if (ev.target === $('#a4-modal-voto')) cerrarVoto();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        cerrarVoto();
        if ($('#a4-modal-exigible') && !$('#a4-modal-exigible').hidden) cerrarModalExigible();
      }
    });
    ['#a4-instalar', '#a4-instalar2'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('click', instalarPwa);
    });
  }

  function arrancar() {
    conectarEventos();
    registrarServiceWorker();
    if (esModoMovil()) {
      document.body.classList.add('a4-modo-movil');
      activarPanel('movil');
    }
    window.addEventListener('beforeinstallprompt', function (ev) {
      ev.preventDefault();
      estado.instalacion = ev;
      var b = $('#a4-instalar');
      if (b) b.hidden = false;
    });
    window.addEventListener('appinstalled', function () {
      estado.instalacion = null;
      toast('Aplicación instalada en el dispositivo.', 'ok');
    });
    cargarTodo(true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }
})();
