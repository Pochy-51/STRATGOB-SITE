/* Timesheets · A10 — captura, listado y aprobación de horas.
 * V6.1 en desarrollo (no producción). Consume la API existente:
 *   GET  /api/timesheets?proyecto=&usuario=&estado=
 *   POST /api/timesheets
 *   POST /api/timesheets/<id>/aprobar | /rechazar
 *   GET  /api/timesheets/resumen?proyecto=
 * La identidad viaja en las cookies de sesión del portal (misma origen).
 */
(function () {
  'use strict';

  var API = '/api/timesheets';
  var MAX_DESCRIPCION = 1000;

  var estado = {
    usuario: '',
    proyecto: '',
    registros: [],
    resumen: [],
    puedeAprobar: null,   /* null = por comprobar; true/false = permiso conocido */
    proyectos: [],
    cargando: false
  };

  /* ---------------------------------------------------------------- utilidades */
  function $(id) { return document.getElementById(id); }

  function esc(v) { return window.esc(v); }

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

  function fmtHoras(v) {
    return num(v).toLocaleString('es-DO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function dosDigitos(n) { return (n < 10 ? '0' : '') + n; }

  /* La API puede devolver la fecha como ISO (AAAA-MM-DD) o como texto RFC 822
     ("Fri, 20 Nov 2026 00:00:00 GMT", serialización de los date de PostgreSQL).
     En ambos casos se muestra dd/mm/aaaa sin que la zona horaria desplace el día. */
  function fmtFecha(valor) {
    var texto = String(valor == null ? '' : valor).trim();
    var iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto);
    if (iso) return iso[3] + '/' + iso[2] + '/' + iso[1];
    var fecha = new Date(texto);
    if (!isNaN(fecha.getTime())) {
      var conZona = /(Z|GMT|UTC|[+-]\d{2}:?\d{2})\s*$/i.test(texto);
      var dia = conZona ? fecha.getUTCDate() : fecha.getDate();
      var mes = (conZona ? fecha.getUTCMonth() : fecha.getMonth()) + 1;
      var anio = conZona ? fecha.getUTCFullYear() : fecha.getFullYear();
      return dosDigitos(dia) + '/' + dosDigitos(mes) + '/' + anio;
    }
    return texto || '—';
  }

  function hoyISO() {
    var d = new Date();
    return d.getFullYear() + '-' + dosDigitos(d.getMonth() + 1) + '-' + dosDigitos(d.getDate());
  }

  function horaActual() {
    try { return new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }

  function aviso(texto, tipo) {
    var caja = $('ts-aviso');
    if (!caja) return;
    caja.textContent = texto || '';
    caja.className = 'ts-aviso' + (tipo === 'error' ? ' error' : (tipo === 'ok' ? ' ok' : '')) +
      (texto ? '' : ' ts-oculto');
    clearTimeout(aviso._t);
    if (texto && tipo !== 'error') {
      aviso._t = setTimeout(function () { caja.classList.add('ts-oculto'); }, 6000);
    }
  }

  /* GET/POST JSON con mensaje de error del servidor cuando exista. */
  function pedir(url, opciones) {
    var o = opciones || {};
    var cabeceras = { 'Accept': 'application/json' };
    var cuerpo;
    if (o.body !== undefined) {
      cabeceras['Content-Type'] = 'application/json';
      cuerpo = JSON.stringify(o.body || {});
    }
    return fetch(url, {
      method: o.method || 'GET',
      headers: cabeceras,
      body: cuerpo,
      credentials: 'same-origin'
    }).then(function (resp) {
      return resp.text().then(function (texto) {
        var datos = null;
        try { datos = texto ? JSON.parse(texto) : null; } catch (e) { datos = null; }
        if (!resp.ok) {
          var mensaje = (datos && (datos.mensaje || datos.error)) || ('HTTP ' + resp.status);
          var error = new Error(mensaje);
          error.status = resp.status;
          error.datos = datos;
          throw error;
        }
        return datos || {};
      });
    });
  }

  /* Mensaje legible para errores de la API. */
  function mensajeError(error) {
    if (!error) return 'Error desconocido.';
    if (error.status === 401) return 'La sesión no es válida o expiró. Inicia sesión en el portal.';
    if (error.status === 403) return 'Tu perfil no tiene el permiso requerido para esta operación.';
    if (error.status === 404) return 'El registro ya no existe.';
    if (error.status === 409) return 'El registro ya está aprobado.';
    return error.message || ('HTTP ' + (error.status || '?'));
  }

  /* ---------------------------------------------------------------- sesión */
  function detectarUsuario() {
    var sesion = null;
    try { sesion = JSON.parse(sessionStorage.getItem('gestion_sesion') || 'null'); } catch (e) {}
    if (sesion && sesion.usuario) {
      estado.usuario = String(sesion.usuario).toUpperCase();
      return Promise.resolve();
    }
    return pedir('/api/auth/yo').then(function (d) {
      if (d && d.usuario) estado.usuario = String(d.usuario).toUpperCase();
    }).catch(function () { /* sin sesión de token: se intenta igualmente la API */ });
  }

  /* Permiso de aprobación (cr_progreso → aprobar). Si no se puede saber,
     los botones quedan activos y el servidor decide (403 claro en pantalla). */
  function cargarPermisos() {
    if (!estado.usuario) return Promise.resolve();
    return pedir('/api/permisos/efectivos/' + encodeURIComponent(estado.usuario)).then(function (d) {
      var lista = (d && d.secciones) || [];
      estado.puedeAprobar = false;
      for (var i = 0; i < lista.length; i++) {
        var s = lista[i];
        if (s && s.id === 'cr_progreso') {
          estado.puedeAprobar = (s.permisos || []).indexOf('aprobar') >= 0;
          break;
        }
      }
    }).catch(function () { estado.puedeAprobar = null; });
  }

  /* ---------------------------------------------------------------- proyectos */
  function cargarProyectos() {
    return pedir('/api/proyectos/lista').then(function (d) {
      estado.proyectos = (d && d.proyectos) || [];
      if (!estado.proyectos.length) throw new Error('El catálogo de proyectos llegó vacío.');
      return pedir('/api/proyectos/activo').catch(function () { return {}; });
    }).then(function (activo) {
      var ids = estado.proyectos.map(function (p) { return String(p.id); });
      var porDefecto = (activo && activo.activo) || '';
      var enUrl = '';
      try { enUrl = new URLSearchParams(location.search).get('proyecto') || ''; } catch (e) {}
      if (enUrl && ids.indexOf(enUrl) >= 0) estado.proyecto = enUrl;
      else if (porDefecto && ids.indexOf(String(porDefecto)) >= 0) estado.proyecto = String(porDefecto);
      else if (ids.indexOf('PRY-001') >= 0) estado.proyecto = 'PRY-001';
      else estado.proyecto = ids[0];
      pintarProyectos();
    }).catch(function (error) {
      aviso('No se pudo cargar el catálogo de proyectos: ' + mensajeError(error), 'error');
      var filtro = $('ts-filtro-proyecto');
      var formulario = $('ts-form-proyecto');
      if (filtro) filtro.innerHTML = '<option value="">—</option>';
      if (formulario) formulario.innerHTML = '<option value="">—</option>';
      estado.proyecto = '';
    });
  }

  function opcionesProyecto(seleccionado) {
    return estado.proyectos.map(function (p) {
      var id = String(p.id == null ? '' : p.id);
      var nombre = p.nombre ? ' · ' + p.nombre : '';
      return '<option value="' + esc(id) + '"' + (id === seleccionado ? ' selected' : '') + '>'
        + esc(id + nombre) + '</option>';
    }).join('');
  }

  function pintarProyectos() {
    var filtro = $('ts-filtro-proyecto');
    var formulario = $('ts-form-proyecto');
    if (filtro) filtro.innerHTML = opcionesProyecto(estado.proyecto);
    if (formulario) formulario.innerHTML = opcionesProyecto(estado.proyecto);
  }

  /* ---------------------------------------------------------------- permisos/rol */
  function pintarRol() {
    var sub = $('ts-sub');
    var rol = $('ts-form-rol');
    var partes = [];
    if (estado.usuario) partes.push('Usuario: <b>' + esc(estado.usuario) + '</b>');
    if (estado.puedeAprobar === true) partes.push('puede aprobar horas');
    else if (estado.puedeAprobar === false) partes.push('solo captura (sin permiso de aprobación)');
    if (sub && partes.length) sub.innerHTML = partes.join(' · ');
    if (rol) {
      rol.textContent = estado.puedeAprobar === true ? 'Captura y aprobación' : 'Captura';
      rol.className = 'ts-badge ' + (estado.puedeAprobar === true ? 'b-aprobado' : 'b-borrador');
    }
  }

  /* ---------------------------------------------------------------- lista */
  function consultaLista() {
    var partes = [];
    if (estado.proyecto) partes.push('proyecto=' + encodeURIComponent(estado.proyecto));
    var estadoFiltro = $('ts-filtro-estado');
    var usuarioFiltro = $('ts-filtro-usuario');
    var filtroEstado = estadoFiltro ? estadoFiltro.value : '';
    var filtroUsuario = usuarioFiltro ? usuarioFiltro.value.trim().toUpperCase() : '';
    if (filtroEstado) partes.push('estado=' + encodeURIComponent(filtroEstado));
    if (filtroUsuario) partes.push('usuario=' + encodeURIComponent(filtroUsuario));
    return API + (partes.length ? '?' + partes.join('&') : '');
  }

  function cargarLista() {
    estado.cargando = true;
    var cuerpo = $('ts-lista-body');
    if (cuerpo) cuerpo.innerHTML = '<tr><td colspan="8" class="ts-carga">Cargando registros…</td></tr>';
    return pedir(consultaLista()).then(function (d) {
      estado.registros = (d && d.registros) || [];
      pintarLista();
      pintarKpis();
    }).catch(function (error) {
      estado.registros = [];
      if (cuerpo) {
        cuerpo.innerHTML = '<tr><td colspan="8" class="ts-error">No se pudieron cargar los registros: '
          + esc(mensajeError(error)) + '</td></tr>';
      }
      aviso('Error al listar timesheets: ' + mensajeError(error), 'error');
    }).then(function () {
      estado.cargando = false;
    });
  }

  function filaAcciones(r) {
    if (String(r.estado) === 'aprobado') {
      return '<span class="ts-nota">' + esc(r.aprobado_por ? 'Aprobó ' + r.aprobado_por : 'Aprobado') + '</span>';
    }
    var deshabilitado = estado.puedeAprobar === false;
    var discapacidad = deshabilitado ? ' disabled' : '';
    var motivo = deshabilitado
      ? ' title="Tu perfil no tiene el permiso de aprobación (cr_progreso → aprobar)."'
      : '';
    return '<button type="button" class="ts-btn aprobar" data-accion="aprobar" data-id="' + esc(r.id) + '"'
      + motivo + discapacidad + '>Aprobar</button>'
      + '<button type="button" class="ts-btn rechazar" data-accion="rechazar" data-id="' + esc(r.id) + '"'
      + motivo + discapacidad + '>Rechazar</button>';
  }

  function pintarLista() {
    var cuerpo = $('ts-lista-body');
    var sub = $('ts-lista-sub');
    if (!cuerpo) return;

    if (!estado.registros.length) {
      cuerpo.innerHTML = '<tr><td colspan="8" class="ts-vacio">'
        + 'No hay registros de horas con los filtros actuales. Registra horas con el formulario.'
        + '</td></tr>';
    } else {
      cuerpo.innerHTML = estado.registros.map(function (r) {
        var est = String(r.estado || 'borrador').toLowerCase();
        var descripcion = r.descripcion ? String(r.descripcion) : '';
        return '<tr data-id="' + esc(r.id) + '">'
          + '<td>' + esc(fmtFecha(r.fecha)) + '</td>'
          + '<td>' + esc(r.proyecto || '—') + '</td>'
          + '<td class="num">' + esc(r.tarea_id == null ? '—' : r.tarea_id) + '</td>'
          + '<td>' + esc(r.usuario || '—') + '</td>'
          + '<td class="num">' + esc(fmtHoras(r.horas)) + '</td>'
          + '<td class="ts-desc" title="' + esc(descripcion) + '">' + (descripcion ? esc(descripcion) : '—') + '</td>'
          + '<td><span class="ts-badge b-' + esc(est) + '">' + esc(est) + '</span></td>'
          + '<td class="ts-acciones-celda">' + filaAcciones(r) + '</td>'
          + '</tr>';
      }).join('');
    }

    if (sub) {
      var filtroEstado = $('ts-filtro-estado');
      var filtroUsuario = $('ts-filtro-usuario');
      var partes = [estado.registros.length + ' registro' + (estado.registros.length === 1 ? '' : 's')];
      if (estado.proyecto) partes.push('proyecto ' + estado.proyecto);
      if (filtroEstado && filtroEstado.value) partes.push('estado ' + filtroEstado.value);
      if (filtroUsuario && filtroUsuario.value.trim()) partes.push('usuario ' + filtroUsuario.value.trim().toUpperCase());
      if (estado.puedeAprobar === false) partes.push('modo consulta: sin permiso de aprobación');
      if (horaActual()) partes.push('actualizado ' + horaActual());
      sub.textContent = partes.join(' · ');
    }
  }

  /* ---------------------------------------------------------------- KPIs + resumen */
  function pintarKpis() {
    var horas = 0, registros = 0, borradores = 0, aprobadas = 0, rechazadas = 0;
    if (estado.resumen && estado.resumen.length) {
      estado.resumen.forEach(function (f) {
        var h = num(f.horas), n = num(f.registros);
        horas += h; registros += n;
        var est = String(f.estado || '').toLowerCase();
        if (est === 'aprobado') aprobadas += h;
        else if (est === 'rechazado') rechazadas += h;
        else borradores += n;
      });
    } else {
      estado.registros.forEach(function (r) {
        var h = num(r.horas);
        horas += h; registros += 1;
        var est = String(r.estado || '').toLowerCase();
        if (est === 'aprobado') aprobadas += h;
        else if (est === 'rechazado') rechazadas += h;
        else borradores += 1;
      });
    }
    if ($('ts-kpi-horas')) $('ts-kpi-horas').textContent = fmtHoras(horas) + ' h';
    if ($('ts-kpi-registros')) $('ts-kpi-registros').textContent = registros;
    if ($('ts-kpi-borradores')) $('ts-kpi-borradores').textContent = borradores;
    if ($('ts-kpi-aprobadas')) $('ts-kpi-aprobadas').textContent = fmtHoras(aprobadas) + ' h';
    if ($('ts-kpi-rechazadas')) $('ts-kpi-rechazadas').textContent = fmtHoras(rechazadas) + ' h';
  }

  function cargarResumen() {
    var cuerpo = $('ts-resumen-body');
    var pie = $('ts-resumen-foot');
    if (!estado.proyecto) {
      if (cuerpo) cuerpo.innerHTML = '<tr><td colspan="4" class="ts-vacio">Selecciona un proyecto.</td></tr>';
      if (pie) pie.innerHTML = '';
      estado.resumen = [];
      pintarKpis();
      return Promise.resolve();
    }
    if (cuerpo) cuerpo.innerHTML = '<tr><td colspan="4" class="ts-carga">Cargando resumen…</td></tr>';
    return pedir(API + '/resumen?proyecto=' + encodeURIComponent(estado.proyecto)).then(function (d) {
      estado.resumen = (d && d.resumen) || [];
      pintarResumen();
      pintarKpis();
      pintarDatalistUsuarios();
    }).catch(function (error) {
      estado.resumen = [];
      if (cuerpo) cuerpo.innerHTML = '<tr><td colspan="4" class="ts-error">No se pudo cargar el resumen: '
        + esc(mensajeError(error)) + '</td></tr>';
      if (pie) pie.innerHTML = '';
      pintarKpis();
    });
  }

  function pintarResumen() {
    var cuerpo = $('ts-resumen-body');
    var pie = $('ts-resumen-foot');
    if (!cuerpo) return;
    if (!estado.resumen.length) {
      cuerpo.innerHTML = '<tr><td colspan="4" class="ts-vacio">Sin horas registradas en este proyecto.</td></tr>';
      if (pie) pie.innerHTML = '';
      return;
    }
    var orden = { borrador: 0, aprobado: 1, rechazado: 2 };
    var filas = estado.resumen.slice().sort(function (a, b) {
      var ua = String(a.usuario || ''), ub = String(b.usuario || '');
      if (ua !== ub) return ua < ub ? -1 : 1;
      return (orden[String(a.estado || '').toLowerCase()] || 9) - (orden[String(b.estado || '').toLowerCase()] || 9);
    });
    var totalHoras = 0, totalRegistros = 0;
    cuerpo.innerHTML = filas.map(function (f) {
      totalHoras += num(f.horas);
      totalRegistros += num(f.registros);
      var est = String(f.estado || '').toLowerCase();
      return '<tr>'
        + '<td>' + esc(f.usuario || '—') + '</td>'
        + '<td><span class="ts-badge b-' + esc(est) + '">' + esc(est) + '</span></td>'
        + '<td class="num">' + esc(fmtHoras(f.horas)) + '</td>'
        + '<td class="num">' + esc(num(f.registros)) + '</td>'
        + '</tr>';
    }).join('');
    if (pie) {
      pie.innerHTML = '<tr><td>Total</td><td></td><td class="num">' + esc(fmtHoras(totalHoras))
        + '</td><td class="num">' + esc(totalRegistros) + '</td></tr>';
    }
  }

  function pintarDatalistUsuarios() {
    var lista = $('ts-usuarios');
    if (!lista) return;
    var vistos = {}, usuarios = [];
    (estado.registros || []).forEach(function (r) {
      var u = String(r.usuario || '').trim().toUpperCase();
      if (u && !vistos[u]) { vistos[u] = 1; usuarios.push(u); }
    });
    usuarios.sort();
    lista.innerHTML = usuarios.map(function (u) {
      return '<option value="' + esc(u) + '"></option>';
    }).join('');
  }

  /* ---------------------------------------------------------------- acciones */
  function accionTurno(accion, id) {
    if (!accion || !id) return;
    var url = API + '/' + encodeURIComponent(id) + '/' + encodeURIComponent(accion);
    aviso('Procesando ' + accion + ' del registro #' + id + '…');
    pedir(url, { method: 'POST', body: {} }).then(function (r) {
      aviso('Registro #' + id + ' ' + (r && r.estado ? r.estado : accion) + '.', 'ok');
      return Promise.all([cargarLista(), cargarResumen()]);
    }).catch(function (error) {
      if (error && error.status === 403) {
        estado.puedeAprobar = false;
        aviso('El servidor rechazó la operación: tu perfil no tiene el permiso de aprobación '
          + '(cr_progreso → aprobar). Solicítalo al administrador de la PLATAFORMA.', 'error');
        pintarLista();
        pintarRol();
        return;
      }
      if (error && error.status === 409) {
        aviso('El registro #' + id + ' ya estaba aprobado; se actualizó la lista.', 'error');
        return Promise.all([cargarLista(), cargarResumen()]);
      }
      aviso('No se pudo ' + accion + ' el registro #' + id + ': ' + mensajeError(error), 'error');
      pintarLista();
    });
  }

  function registrarHoras(ev) {
    if (ev) ev.preventDefault();
    var formulario = $('ts-form');
    var proyecto = $('ts-form-proyecto') ? $('ts-form-proyecto').value : '';
    var fecha = $('ts-form-fecha') ? $('ts-form-fecha').value : '';
    var horasTexto = $('ts-form-horas') ? $('ts-form-horas').value : '';
    var horas = Number(horasTexto);
    var tareaTexto = $('ts-form-tarea') ? $('ts-form-tarea').value.trim() : '';
    var descripcion = $('ts-form-desc') ? $('ts-form-desc').value.trim() : '';

    if (!proyecto) { aviso('Selecciona el proyecto antes de registrar horas.', 'error'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) { aviso('Indica una fecha válida (AAAA-MM-DD).', 'error'); return; }
    if (!horasTexto || !isFinite(horas) || horas <= 0 || horas > 24) {
      aviso('Las horas deben ser un número mayor que 0 y como máximo 24.', 'error'); return;
    }
    if (tareaTexto && (!/^\d+$/.test(tareaTexto) || Number(tareaTexto) < 1)) {
      aviso('El id de tarea debe ser un número entero positivo.', 'error'); return;
    }
    if (descripcion.length > MAX_DESCRIPCION) descripcion = descripcion.slice(0, MAX_DESCRIPCION);

    var cuerpo = { proyecto: proyecto, fecha: fecha, horas: horas, descripcion: descripcion };
    if (tareaTexto) cuerpo.tarea_id = Number(tareaTexto);

    var boton = $('ts-form-enviar');
    if (boton) { boton.disabled = true; boton.textContent = 'Guardando…'; }
    aviso('Guardando el registro de horas…');

    pedir(API, { method: 'POST', body: cuerpo }).then(function (r) {
      aviso('Registro #' + (r && r.id != null ? r.id : '') + ' guardado como borrador. '
        + 'Queda pendiente de aprobación.', 'ok');
      if ($('ts-form-horas')) $('ts-form-horas').value = '';
      if ($('ts-form-tarea')) $('ts-form-tarea').value = '';
      if ($('ts-form-desc')) $('ts-form-desc').value = '';
      /* Si se capturó para un proyecto distinto al del filtro, se cambia el
         contexto para que el registro recién creado quede a la vista. */
      if (proyecto && proyecto !== estado.proyecto) {
        estado.proyecto = proyecto;
        pintarProyectos();
      }
      return Promise.all([cargarLista(), cargarResumen()]);
    }).catch(function (error) {
      aviso('No se pudieron registrar las horas: ' + mensajeError(error), 'error');
    }).then(function () {
      if (boton) { boton.disabled = false; boton.textContent = 'Registrar horas'; }
    });
  }

  /* ---------------------------------------------------------------- eventos */
  function conectarEventos() {
    var formulario = $('ts-form');
    if (formulario) formulario.addEventListener('submit', registrarHoras);

    var filtroProyecto = $('ts-filtro-proyecto');
    if (filtroProyecto) {
      filtroProyecto.addEventListener('change', function () {
        estado.proyecto = filtroProyecto.value;
        var formularioProyecto = $('ts-form-proyecto');
        if (formularioProyecto) formularioProyecto.value = estado.proyecto;
        cargarLista();
        cargarResumen();
      });
    }

    var filtroEstado = $('ts-filtro-estado');
    if (filtroEstado) filtroEstado.addEventListener('change', function () { cargarLista(); });

    var filtroUsuario = $('ts-filtro-usuario');
    if (filtroUsuario) {
      filtroUsuario.addEventListener('change', function () { cargarLista(); });
      filtroUsuario.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); cargarLista(); }
      });
    }

    var cuerpoLista = $('ts-lista-body');
    if (cuerpoLista) {
      cuerpoLista.addEventListener('click', function (ev) {
        var boton = ev.target && ev.target.closest ? ev.target.closest('button[data-accion]') : null;
        if (!boton || boton.disabled) return;
        var accion = boton.getAttribute('data-accion');
        var id = boton.getAttribute('data-id');
        if (accion === 'rechazar') {
          var pregunta = '¿Rechazar el registro de horas #' + id + '?';
          if (typeof window.confirm === 'function' && !window.confirm(pregunta)) return;
        }
        boton.disabled = true;
        accionTurno(accion, id);
      });
    }

    var refrescar = $('ts-refrescar');
    if (refrescar) {
      refrescar.addEventListener('click', function () {
        aviso('Actualizando timesheets…');
        Promise.all([cargarLista(), cargarResumen()]).then(function () {
          aviso('Timesheets actualizados a las ' + horaActual() + '.', 'ok');
        });
      });
    }
  }

  /* ---------------------------------------------------------------- arranque */
  function iniciar() {
    conectarEventos();
    if ($('ts-form-fecha') && !$('ts-form-fecha').value) $('ts-form-fecha').value = hoyISO();
    Promise.all([detectarUsuario(), cargarProyectos()]).then(function () {
      pintarRol();
      return cargarPermisos();
    }).then(function () {
      pintarRol();
      return Promise.all([cargarLista(), cargarResumen()]);
    }).catch(function (error) {
      aviso('No se pudo iniciar la página de timesheets: ' + mensajeError(error), 'error');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
