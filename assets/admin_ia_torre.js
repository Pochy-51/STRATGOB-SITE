/* ============================================================================
   A6 — Torre de control de IA (V6.1)
   Bitácora inmutable de uso de IA (modelo, versión, insumo, salida y
   aprobador), controles de gobierno, exportación de auditoría y parada de
   emergencia. Usa el API existente /api/admin/ia: lee el bloque `torre` y
   despacha las acciones A6 por el campo `accion` del POST.
   ========================================================================== */
(function (window, document) {
  'use strict';
  if (window.APP_TORRE_IA) return;

  var $ = function (id) { return document.getElementById(id); };
  var ESTADO = { torre: null, filtros: {}, ultimaExportacion: null };

  function api(ruta, opciones) {
    var cfg = Object.assign({ credentials: 'same-origin', headers: {} }, opciones || {});
    if (cfg.body && typeof cfg.body !== 'string') {
      cfg.headers['Content-Type'] = 'application/json';
      cfg.body = JSON.stringify(cfg.body);
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { estado: r.status, datos: d };
      });
    });
  }

  function esc(v) { return window.esc(v); }

  function msg(tipo, texto) {
    var m = $('ia-msg');
    if (!m) return;
    m.className = 'ia-msg ' + tipo;
    m.textContent = texto || '';
  }

  function errores(d) {
    var e = (d && (d.errores || d.error)) || '';
    return Array.isArray(e) ? e.join(' ') : String(e || 'No se pudo completar la operación.');
  }

  function corto(hash) {
    return hash ? String(hash).slice(0, 16) + '…' : '—';
  }

  function cuando(v) {
    return v ? String(v).slice(0, 19) : '—';
  }

  function chip(texto, clase) {
    return '<span class="ia-chip ' + (clase || '') + '">' + esc(texto) + '</span>';
  }

  function pintarCatalogos() {
    var catalogos = (ESTADO.torre || {}).catalogos || {};
    var tipo = $('ia-t-tipo');
    var estado = $('ia-t-estado');
    if (tipo && tipo.options.length <= 1) {
      (catalogos.tipos || []).forEach(function (t) {
        var o = document.createElement('option');
        o.value = t;
        o.textContent = t;
        tipo.appendChild(o);
      });
    }
    if (estado && estado.options.length <= 1) {
      (catalogos.estados || []).forEach(function (s) {
        var o = document.createElement('option');
        o.value = s;
        o.textContent = s;
        estado.appendChild(o);
      });
    }
    var limite = (ESTADO.torre || {}).catalogos || {};
    if ($('ia-torre-nota')) {
      $('ia-torre-nota').textContent = 'Vista de las últimas ' +
        (limite.limite_vista || 100) + ' entradas; la exportación recorre toda la bitácora.';
    }
  }

  function pintarKpis() {
    var torre = ESTADO.torre || {};
    var resumen = torre.resumen || {};
    var integridad = torre.integridad || {};
    var alertas = resumen.alertas || {};
    $('ia-torre-kpis').innerHTML =
      '<div class="ia-kpi"><b>' + (resumen.total || 0) + '</b><span>Asientos</span></div>' +
      '<div class="ia-kpi"><b>' + (resumen.pendientes_aprobacion || 0) + '</b><span>Pendientes de aprobación</span></div>' +
      '<div class="ia-kpi"><b>' + (alertas.total || 0) + '</b><span>Alertas (inyección / fuga)</span></div>' +
      '<div class="ia-kpi"><b>' + (integridad.valida ? 'Válida' : 'ROTA') + '</b><span>Integridad de la cadena</span></div>';
    var sello = 'Cadena ' + (integridad.valida ? 'válida' : 'ROTA') + ' · ' +
      (resumen.total || 0) + ' asiento(s) · cabeza ' + corto(resumen.hash_cabeza) +
      ' · verificado ' + cuando(integridad.momento || resumen.ultima);
    $('ia-torre-sello').textContent = sello;
    $('ia-torre-sello').style.color = integridad.valida ? '#166534' : '#991b1b';
  }

  function pintarControles() {
    var controles = (ESTADO.torre || {}).controles || [];
    $('ia-torre-controles').innerHTML = controles.map(function (c) {
      return '<div class="ia-control' + (c.cumple ? '' : ' alerta') + '">' +
        '<h3><span>' + esc(c.id) + ' · ' + esc(c.nombre) + '</span>' +
        chip(c.cumple ? 'Cumple' : 'Atención', c.cumple ? 'ok' : 'err') + '</h3>' +
        '<p>' + esc(c.regla) + '</p>' +
        '<p class="ia-hash">' + esc(c.detalle) + '</p></div>';
    }).join('') || '<p class="ia-aviso">Sin controles publicados.</p>';
  }

  function filtrosDePantalla() {
    return {
      tipo: ($('ia-t-tipo') || {}).value || '',
      estado: ($('ia-t-estado') || {}).value || '',
      modelo: (($('ia-t-modelo') || {}).value || '').trim(),
      texto: (($('ia-t-texto') || {}).value || '').trim(),
      desde: ($('ia-t-desde') || {}).value || '',
      hasta: ($('ia-t-hasta') || {}).value || ''
    };
  }

  function filtrar(entradas, filtros) {
    var t = (filtros.texto || '').toLowerCase();
    return entradas.filter(function (e) {
      if (filtros.tipo && e.tipo !== filtros.tipo) return false;
      if (filtros.estado && e.estado_actual !== filtros.estado) return false;
      if (filtros.modelo && String(e.modelo || '').toLowerCase().indexOf(filtros.modelo.toLowerCase()) === -1) return false;
      if (filtros.desde && String(e.momento || '').slice(0, 10) < filtros.desde) return false;
      if (filtros.hasta && String(e.momento || '').slice(0, 10) > filtros.hasta) return false;
      if (t) {
        var heno = [e.id, e.actor, e.agente, e.proceso, e.modelo, e.version, e.insumo, e.salida]
          .join(' ').toLowerCase();
        if (heno.indexOf(t) === -1) return false;
      }
      return true;
    });
  }

  function claseEstado(estado) {
    if (estado === 'Aprobado') return 'ok';
    if (estado === 'Pendiente') return 'pend';
    if (estado === 'Rechazado') return 'err';
    return '';
  }

  function pintarTabla() {
    var torre = ESTADO.torre || {};
    var filtros = filtrosDePantalla();
    var entradas = filtrar(torre.bitacora || [], filtros);
    $('ia-torre-tabla').innerHTML = entradas.map(function (e) {
      var alertas = (e.alertas || []).map(function (a) {
        return chip(a.tipo + ':' + a.regla, a.tipo === 'fuga' ? 'err' : 'pend');
      }).join('') || '<span class="ia-aviso">—</span>';
      return '<tr class="ia-torre-fila" data-id="' + esc(e.id) + '" tabindex="0">' +
        '<td class="ia-codigo">' + esc(e.id) + '</td>' +
        '<td>' + esc(cuando(e.momento)) + '</td>' +
        '<td>' + esc(e.tipo) + '</td>' +
        '<td>' + esc(e.modelo || '—') + '<div class="ia-sub">' + esc(e.version || '') + '</div></td>' +
        '<td>' + esc(e.actor || '—') + '</td>' +
        '<td>' + esc(e.aprobador_efectivo || '—') + '</td>' +
        '<td>' + chip(e.estado_actual, claseEstado(e.estado_actual)) + '</td>' +
        '<td><div class="ia-chips">' + alertas + '</div></td>' +
        '<td class="ia-hash">' + esc(corto(e.hash)) + '</td></tr>';
    }).join('') || '<tr><td colspan="9" class="ia-aviso">Sin asientos para los filtros elegidos.</td></tr>';
  }

  function mostrarDetalle(id) {
    var torre = ESTADO.torre || {};
    var entrada = (torre.bitacora || []).filter(function (e) { return e.id === id; })[0];
    if (!entrada) return;
    var elegido = {
      id: entrada.id, secuencia: entrada.secuencia, momento: entrada.momento,
      tipo: entrada.tipo, estado_actual: entrada.estado_actual,
      actor: entrada.actor, aprobador_efectivo: entrada.aprobador_efectivo,
      momento_aprobacion: entrada.momento_aprobacion,
      comentario_aprobacion: entrada.comentario_aprobacion,
      agente: entrada.agente, proceso: entrada.proceso,
      modelo: entrada.modelo, version: entrada.version, proveedor: entrada.proveedor,
      insumo: entrada.insumo, insumo_hash: entrada.insumo_hash,
      insumo_tamano: entrada.insumo_tamano,
      salida: entrada.salida, salida_hash: entrada.salida_hash,
      salida_tamano: entrada.salida_tamano,
      alertas: entrada.alertas, ref: entrada.ref, origen: entrada.origen,
      hash_anterior: entrada.hash_anterior, hash: entrada.hash
    };
    $('ia-torre-detalle').textContent = JSON.stringify(elegido, null, 2);
  }

  function pintarPendientes() {
    var torre = ESTADO.torre || {};
    var pendientes = (torre.bitacora || []).filter(function (e) {
      return e.tipo === 'accion' && e.estado_actual === 'Pendiente';
    });
    $('ia-torre-pendientes').innerHTML = pendientes.map(function (e) {
      return '<tr class="ia-pend-row" data-id="' + esc(e.id) + '">' +
        '<td class="ia-codigo">' + esc(e.id) + '</td>' +
        '<td>' + esc(cuando(e.momento)) + '</td>' +
        '<td>' + esc(e.actor || '—') + '</td>' +
        '<td>' + esc(e.insumo || '—') + '</td>' +
        '<td><input class="ia-input-mini ia-pend-col" placeholder="comentario / evidencia"></td>' +
        '<td><div class="ia-acciones" style="margin:0"><button class="ia-btn sec" data-decision="Aprobado" data-id="' + esc(e.id) + '">Aprobar</button>' +
        '<button class="ia-btn sec" data-decision="Rechazado" data-id="' + esc(e.id) + '">Rechazar</button></div></td></tr>';
    }).join('') || '<tr><td colspan="6" class="ia-aviso">Sin acciones pendientes.</td></tr>';
    $('ia-torre-pend-nota').textContent = pendientes.length
      ? pendientes.length + ' acción(es) pendiente(s). El aprobador debe ser otro usuario (segregación de funciones).'
      : 'Sin acciones pendientes: todas las acciones registradas están aprobadas o rechazadas.';
  }

  function pintarKill() {
    var torre = ESTADO.torre || {};
    var kill = torre.kill_switch || { activo: false };
    var activo = !!kill.activo;
    $('ia-kill-estado').textContent = activo ? 'Parada activa' : 'Habilitada';
    $('ia-kill-estado').style.color = activo ? '#991b1b' : '#166534';
    var panel = $('ia-kill-panel');
    if (panel) panel.className = 'ia-kill' + (activo ? ' activo' : '');
    var nota = $('ia-kill-nota');
    if (activo) {
      nota.textContent = 'Parada activa desde ' + cuando(kill.momento) + ' por ' +
        (kill.actor || '—') + '. Motivo: ' + (kill.motivo || '—') +
        '. La reactivación restablece la configuración previa.';
    } else {
      nota.textContent = 'La parada deshabilita el asistente, el orquestador y los 23 agentes; ' +
        'la reactivación restablece la configuración previa y deja asiento.';
    }
    $('ia-kill-parar').disabled = activo;
    $('ia-kill-reactivar').disabled = !activo;
  }

  function pintarTodo() {
    if (!ESTADO.torre) return;
    pintarCatalogos();
    pintarKpis();
    pintarControles();
    pintarTabla();
    pintarPendientes();
    pintarKill();
  }

  function cargar() {
    return api('/api/admin/ia').then(function (r) {
      if (!r.datos.ok) {
        msg('err', errores(r.datos));
        return false;
      }
      ESTADO.torre = r.datos.torre || null;
      pintarTodo();
      return true;
    }).catch(function () {
      msg('err', 'No se pudo contactar al servidor.');
      return false;
    });
  }

  function registrar() {
    var cuerpo = {
      accion: 'registrar_uso',
      tipo: $('ia-ru-tipo').value,
      modelo: $('ia-ru-modelo').value.trim(),
      version: $('ia-ru-version').value.trim(),
      agente: $('ia-ru-agente').value.trim(),
      proceso: $('ia-ru-proceso').value.trim(),
      aprobador: $('ia-ru-aprobador').value.trim(),
      insumo: $('ia-ru-insumo').value.trim(),
      salida: $('ia-ru-salida').value.trim()
    };
    if (!cuerpo.modelo || !cuerpo.version || !cuerpo.insumo || !cuerpo.salida) {
      msg('err', 'Modelo, versión, insumo y salida son obligatorios.');
      $('ia-ru-nota').textContent = 'Faltan campos obligatorios del asiento.';
      return Promise.resolve(false);
    }
    return api('/api/admin/ia', { method: 'POST', body: cuerpo }).then(function (r) {
      if (!r.datos.ok) {
        msg('err', errores(r.datos));
        $('ia-ru-nota').textContent = errores(r.datos);
        return false;
      }
      var entrada = r.datos.entrada || {};
      msg('ok', 'Asiento ' + entrada.id + ' anexado (estado ' + entrada.estado_actual +
        ', hash ' + corto(entrada.hash) + '). La bitácora no se modifica.');
      $('ia-ru-nota').textContent = 'Asiento ' + entrada.id + ' registrado.';
      $('ia-ru-insumo').value = '';
      $('ia-ru-salida').value = '';
      $('ia-ru-aprobador').value = '';
      return cargar().then(function () { return true; });
    }).catch(function () {
      msg('err', 'No se pudo contactar al servidor.');
      return false;
    });
  }

  function decidir(id, decision, comentario) {
    return api('/api/admin/ia', {
      method: 'POST',
      body: { accion: 'aprobar_entrada', id: id, decision: decision, comentario: comentario }
    }).then(function (r) {
      if (!r.datos.ok) {
        msg('err', errores(r.datos));
        return false;
      }
      msg('ok', 'Decisión ' + decision + ' anexada al asiento ' + id + '.');
      return cargar().then(function () { return true; });
    }).catch(function () {
      msg('err', 'No se pudo contactar al servidor.');
      return false;
    });
  }

  function sincronizar() {
    return api('/api/admin/ia', { method: 'POST', body: { accion: 'sincronizar_eventos', limite: 100 } })
      .then(function (r) {
        if (!r.datos.ok) {
          msg('err', errores(r.datos));
          return false;
        }
        msg('ok', 'Sincronización: ' + (r.datos.importados || 0) + ' asiento(s) importado(s), ' +
          (r.datos.omitidos || 0) + ' ya estaban en la bitácora.');
        return cargar().then(function () { return true; });
      }).catch(function () {
        msg('err', 'No se pudo contactar al servidor.');
        return false;
      });
  }

  function verificar() {
    return api('/api/admin/ia', { method: 'POST', body: { accion: 'verificar_bitacora' } })
      .then(function (r) {
        var integridad = (r.datos.integridad) || {};
        if (!r.datos.ok) {
          msg('err', errores(r.datos));
          return false;
        }
        msg(integridad.valida ? 'ok' : 'err',
          'Integridad ' + (integridad.valida ? 'válida' : 'ROTA') + ' · ' +
          (integridad.total || 0) + ' asiento(s) · cabeza ' + corto(integridad.hash_cabeza));
        return cargar().then(function () { return true; });
      }).catch(function () {
        msg('err', 'No se pudo contactar al servidor.');
        return false;
      });
  }

  function descargar(nombre, contenido, tipoMime) {
    try {
      var blob = new Blob([contenido], { type: tipoMime });
      var url = URL.createObjectURL(blob);
      var enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      enlace.style.display = 'none';
      document.body.appendChild(enlace);
      enlace.click();
      setTimeout(function () {
        if (enlace.parentNode) enlace.parentNode.removeChild(enlace);
        URL.revokeObjectURL(url);
      }, 2000);
    } catch (e) {
      /* el navegador puede bloquear la descarga; la entrega ya quedó auditada */
    }
  }

  function exportar() {
    var formato = $('ia-ex-formato').value;
    var filtros = filtrosDePantalla();
    var cuerpo = {
      accion: 'exportar_bitacora',
      formato: formato,
      tipo: filtros.tipo,
      estado: filtros.estado,
      modelo: filtros.modelo,
      texto: filtros.texto,
      desde: $('ia-ex-desde').value || filtros.desde,
      hasta: $('ia-ex-hasta').value || filtros.hasta
    };
    return api('/api/admin/ia', { method: 'POST', body: cuerpo }).then(function (r) {
      var datos = r.datos || {};
      if (!datos.ok) {
        msg('err', errores(datos));
        $('ia-ex-nota').textContent = errores(datos);
        return false;
      }
      ESTADO.ultimaExportacion = {
        formato: datos.formato,
        nombre: datos.nombre,
        total: (datos.metadatos || {}).total || 0,
        hash: datos.hash_exportacion
      };
      descargar(datos.nombre, datos.contenido,
        formato === 'json' ? 'application/json' : 'text/csv;charset=utf-8');
      msg('ok', 'Exportación ' + formato.toUpperCase() + ' (' +
        ESTADO.ultimaExportacion.total + ' asiento(s)) auditada con SHA-256 ' +
        datos.hash_exportacion);
      $('ia-ex-nota').textContent = 'Entrega ' + datos.nombre + ' · SHA-256 ' +
        datos.hash_exportacion;
      return cargar().then(function () { return true; });
    }).catch(function () {
      msg('err', 'No se pudo contactar al servidor.');
      return false;
    });
  }

  function parar() {
    var motivo = ($('ia-kill-motivo').value || '').trim();
    if (motivo.length < 10) {
      msg('err', 'Indique el motivo de la parada (mínimo 10 caracteres).');
      return Promise.resolve(false);
    }
    if (!window.confirm('¿Parar la IA ahora? Se deshabilitan el asistente, el orquestador y los 23 agentes.')) {
      return Promise.resolve(false);
    }
    return api('/api/admin/ia', { method: 'POST', body: { accion: 'kill_switch', motivo: motivo } })
      .then(function (r) {
        if (!r.datos.ok) {
          msg('err', errores(r.datos));
          return false;
        }
        msg('ok', 'Parada de emergencia aplicada y registrada en la bitácora.');
        $('ia-kill-motivo').value = '';
        return cargar().then(function () { return true; });
      }).catch(function () {
        msg('err', 'No se pudo contactar al servidor.');
        return false;
      });
  }

  function reactivar() {
    if (!window.confirm('¿Reactivar la IA con la configuración previa a la parada?')) {
      return Promise.resolve(false);
    }
    return api('/api/admin/ia', { method: 'POST', body: { accion: 'reactivar_ia', motivo: 'reactivación desde la torre de control' } })
      .then(function (r) {
        if (!r.datos.ok) {
          msg('err', errores(r.datos));
          return false;
        }
        msg('ok', 'IA reactivada con la configuración previa; la decisión quedó auditada.');
        return cargar().then(function () { return true; });
      }).catch(function () {
        msg('err', 'No se pudo contactar al servidor.');
        return false;
      });
  }

  function limpiarFiltros() {
    ['ia-t-tipo', 'ia-t-estado', 'ia-t-modelo', 'ia-t-texto', 'ia-t-desde', 'ia-t-hasta']
      .forEach(function (id) { if ($(id)) $(id).value = ''; });
    pintarTabla();
  }

  function aplicarFiltros() {
    pintarTabla();
    msg('info', 'Filtros aplicados a la vista. La exportación usa los mismos filtros sobre toda la bitácora.');
  }

  /* ------------------------------- eventos ------------------------------- */
  var tabla = $('ia-torre-tabla');
  if (tabla) {
    tabla.addEventListener('click', function (ev) {
      var fila = ev.target.closest ? ev.target.closest('tr[data-id]') : null;
      if (fila) mostrarDetalle(fila.getAttribute('data-id'));
    });
    tabla.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var fila = ev.target.closest ? ev.target.closest('tr[data-id]') : null;
      if (fila) { ev.preventDefault(); mostrarDetalle(fila.getAttribute('data-id')); }
    });
  }
  var pendientes = $('ia-torre-pendientes');
  if (pendientes) {
    pendientes.addEventListener('click', function (ev) {
      var boton = ev.target.closest ? ev.target.closest('[data-decision]') : null;
      if (!boton) return;
      var fila = boton.closest('tr[data-id]');
      var entrada = fila ? fila.querySelector('.ia-pend-col') : null;
      decidir(fila.getAttribute('data-id'), boton.getAttribute('data-decision'),
        entrada ? entrada.value.trim() : '');
    });
  }
  if ($('ia-torre-refrescar')) $('ia-torre-refrescar').addEventListener('click', cargar);
  if ($('ia-torre-verificar')) $('ia-torre-verificar').addEventListener('click', verificar);
  if ($('ia-torre-sincronizar')) $('ia-torre-sincronizar').addEventListener('click', sincronizar);
  if ($('ia-t-filtrar')) $('ia-t-filtrar').addEventListener('click', aplicarFiltros);
  if ($('ia-t-limpiar')) $('ia-t-limpiar').addEventListener('click', limpiarFiltros);
  if ($('ia-ru-registrar')) $('ia-ru-registrar').addEventListener('click', registrar);
  if ($('ia-ex-exportar')) $('ia-ex-exportar').addEventListener('click', exportar);
  if ($('ia-kill-parar')) $('ia-kill-parar').addEventListener('click', parar);
  if ($('ia-kill-reactivar')) $('ia-kill-reactivar').addEventListener('click', reactivar);
  if ($('ia-tab-torre')) $('ia-tab-torre').addEventListener('click', cargar);

  window.APP_TORRE_IA = {
    cargar: cargar,
    recargar: cargar,
    registrar: registrar,
    exportar: exportar,
    verificar: verificar,
    sincronizar: sincronizar,
    parar: parar,
    reactivar: reactivar,
    estado: function () { return ESTADO; },
    ultimaExportacion: function () { return ESTADO.ultimaExportacion; }
  };

  cargar();
})(window, document);

