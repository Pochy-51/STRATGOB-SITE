/* Importación .mpp con MPXJ — V6.1.
 * B4 · UI de importación: validación previa (RQ-094/RQ-101), mapeo de campos con
 * vista previa (RQ-102) y round-trip de IDs y dependencias (RQ-103).
 *
 * El round-trip se calcula en el navegador sin rutas nuevas: la vista previa
 * cargada se serializa a MSPDI XML, se envía al importador XML existente del
 * aplicativo (POST /api/importar/msproject, modo análisis, que no persiste) y
 * se compara la ida con la vuelta. Nada de lo que aquí se hace escribe en la
 * base ni en el staging.
 */
(function () {
  'use strict';

  var VERSION_UI = 'B4-IMPORT-UI 1.0';
  var EXTENSIONES = ['.mpp', '.mpt', '.mpx', '.xml'];
  var LIMITE_PREVALIDACION = 32 * 1024 * 1024; /* se ajusta con el estado del motor */
  var LIMITE_TAREAS_ROUNDTRIP = 5000;
  var HORAS_POR_DIA = 8;
  var DECIMAS_POR_DIA = HORAS_POR_DIA * 60 * 10;
  var CAMPO_TEXTO1 = 188743731;
  var FORMATO_DIAS = 7;
  var TIPO_MS = { FS: 1, SS: 3, FF: 4, SF: 5 };
  var FACTORES_DURACION = {
    d: 1, day: 1, days: 1,
    w: 5, wk: 5, week: 5, weeks: 5,
    h: 0.125, hr: 0.125, hrs: 0.125, hour: 0.125, hours: 0.125,
    m: 0.125 / 60, min: 0.125 / 60, mins: 0.125 / 60,
    minute: 0.125 / 60, minutes: 0.125 / 60,
    mo: 20, month: 20, months: 20,
    y: 240, yr: 240, year: 240, years: 240,
    '': 1, '%': 0
  };

  function $(s) { return document.querySelector(s); }
  function porId(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function escXml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }
  function num(v, d) {
    var n = Number(v);
    return isFinite(n) ? n.toLocaleString('es-DO', { maximumFractionDigits: d == null ? 1 : d }) : '—';
  }
  function pct(v) {
    var n = Number(v);
    return isFinite(n) ? n.toLocaleString('es-DO', { maximumFractionDigits: 1 }) + ' %' : '—';
  }
  function humanBytes(n) {
    var b = Number(n);
    if (!isFinite(b) || b < 0) { return '—'; }
    if (b < 1024) { return b + ' B'; }
    if (b < 1024 * 1024) { return (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB'; }
    return (b / (1024 * 1024)).toFixed(1) + ' MB';
  }
  function badge(ok, textoOk, textoNo, extra) {
    var texto = ok ? (textoOk || 'OK') : (textoNo || 'FALLA');
    return '<span class="im-badge ' + (ok ? 'ok' : 'no') + '">' + esc(texto) +
      (extra ? ' ' + esc(extra) : '') + '</span>';
  }
  function badgeInfo(texto, clase) {
    return '<span class="im-badge ' + esc(clase || '') + '">' + esc(texto) + '</span>';
  }
  function lista(items, clase) {
    return '<ul class="im-lista ' + (clase || '') + '">' + items.map(function (x) {
      return '<li>' + esc(x) + '</li>';
    }).join('') + '</ul>';
  }

  var estado = {
    disponible: false,
    limiteBytes: LIMITE_PREVALIDACION,
    importacion: null,
    pagina: 1,
    paginas: 1,
    total: 0,
    detalle: null,
    relacionesFull: [],
    archivoNombre: '',
    tareasTodas: null,
    tareasImportacion: null,
    roundtrip: null,
    rtXml: '',
    rtTruncado: false
  };

  function aviso(texto, error) {
    var c = $('#im-aviso');
    c.textContent = texto || '';
    c.className = 'im-aviso' + (error ? ' im-error' : '');
    c.style.display = texto ? 'block' : 'none';
  }

  function api(ruta, opciones) {
    var cfg = opciones || {};
    cfg.credentials = 'same-origin';
    cfg.headers = cfg.headers || {};
    if (cfg.body && !(cfg.body instanceof FormData)) {
      cfg.headers['Content-Type'] = 'application/json';
      cfg.body = JSON.stringify(cfg.body);
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { estado: r.status, datos: d };
      });
    });
  }

  var MENSAJES_CODIGO = {
    archivo_no_existe: 'El archivo no existe o no es un fichero.',
    extension_invalida: 'Extensión no soportada; use .mpp, .mpt, .mpx o .xml.',
    archivo_vacio: 'El archivo está vacío.',
    archivo_muy_grande: 'El archivo supera el tamaño máximo permitido.',
    firma_invalida: 'El contenido no corresponde al formato declarado (firma inválida).',
    xml_inseguro: 'El XML contiene declaraciones no permitidas por seguridad.',
    jre_no_encontrado: 'No se encontró el JRE portable del importador.',
    mpxj_no_disponible: 'MPXJ no está instalado en el servidor.',
    contenido_invalido: 'El contenido del archivo no pasó la validación.',
    lectura_fallida: 'El motor no pudo leer el archivo de Microsoft Project.',
    validacion_previa: 'El archivo no pasó la validación previa.'
  };

  /* ====================================================================== */
  /* Validación previa local (RQ-094) · antes de enviar el archivo          */
  /* ====================================================================== */
  function validarArchivoLocal(archivo) {
    var nombre = String((archivo && archivo.name) || '');
    var punto = nombre.lastIndexOf('.');
    var extension = punto >= 0 ? nombre.slice(punto).toLowerCase() : '';
    var bytes = archivo ? Number(archivo.size || 0) : 0;
    var limite = estado.limiteBytes || LIMITE_PREVALIDACION;
    var asientos = [
      { id: 'archivo', nombre: 'El archivo existe y es un fichero', ok: true,
        detalle: nombre || 'sin nombre' },
      { id: 'extension', nombre: 'Extensión soportada (.mpp/.mpt/.mpx/.xml)',
        ok: EXTENSIONES.indexOf(extension) >= 0, detalle: extension || 'sin extensión' },
      { id: 'tamano', nombre: 'Tamaño dentro del límite',
        ok: bytes > 0 && bytes <= limite,
        detalle: humanBytes(bytes) + ' (límite ' + humanBytes(limite) + ')' }
    ];
    var errores = [];
    if (!asientos[1].ok) { errores.push(MENSAJES_CODIGO.extension_invalida); }
    if (!asientos[2].ok) {
      errores.push(bytes === 0 ? MENSAJES_CODIGO.archivo_vacio : MENSAJES_CODIGO.archivo_muy_grande);
    }
    return { ok: errores.length === 0, asientos: asientos, errores: errores, extension: extension, bytes: bytes };
  }

  function pintarPrevalidacion(rev) {
    var c = porId('im-prevalidacion');
    var boton = porId('im-subir');
    if (!rev) { c.hidden = true; c.innerHTML = ''; if (boton) { boton.disabled = false; } return; }
    c.hidden = false;
    c.className = 'im-pre ' + (rev.ok ? 'ok' : 'no');
    c.innerHTML = '<strong>Validación previa local del archivo:</strong><br>' +
      rev.asientos.map(function (a) {
        return badge(a.ok, 'OK', 'FALLA') + ' ' + esc(a.nombre) + ' · <em>' + esc(a.detalle) + '</em>';
      }).join('<br>') +
      (rev.ok ? '<br>El archivo se enviará al importador y el servidor repetirá la validación previa.' : '');
    if (boton) { boton.disabled = !rev.ok; }
  }

  /* ====================================================================== */
  /* Estado del motor e historial                                           */
  /* ====================================================================== */
  function cargarEstado() {
    return api('/api/importar/mpp').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=gestion/importar_mpp'; return; }
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo consultar el importador.', true); return; }
      var e = r.datos.estado || {};
      estado.disponible = !!e.disponible;
      if (Number(e.limite_bytes) > 0) { estado.limiteBytes = Number(e.limite_bytes); }
      var limite = humanBytes(estado.limiteBytes);
      porId('im-estado').innerHTML =
        '<div class="im-kpi"><div class="v">' + (e.disponible ? 'Disponible' : 'No disponible') +
        '</div><div class="l">Motor MPXJ</div></div>' +
        '<p class="im-nota">JRE: ' + esc(e.java_home || 'no encontrado') +
        '<br>MPXJ: ' + esc(e.mpxj || '—') + ' · JVM: ' + (e.jvm_iniciada ? 'iniciada' : 'en espera') +
        '<br>Versión del importador: ' + esc(e.version || '—') + ' · UI B4: ' + esc(VERSION_UI) +
        '<br>Validación previa: ' + esc(e.validacion_previa || 'no declarada') +
        '<br>Mapeo con vista previa: ' + (e.mapeo_vista_previa ? 'sí' : 'no declarado') +
        '<br>Límite de archivo: ' + esc(limite) + ' · máximo de tareas: ' + esc(num(e.max_tareas, 0)) +
        ' · página: ' + esc(num(e.tamano_pagina, 0)) +
        '<br>Tipos de dependencia: ' + esc((e.tipos_dependencia || ['FS', 'SS', 'FF', 'SF']).join(', ')) +
        '<br>Extensiones: ' + esc((e.extensiones || EXTENSIONES).join(', ')) +
        (e.ultimo_error ? '<br>Último error: ' + esc(e.ultimo_error) : '') + '</p>';
      porId('im-estado-sub').textContent = e.disponible ? 'Listo para importar .mpp' : 'Falta JRE/MPXJ';
      pintarHistorial(r.datos.historial || []);
      if (!e.disponible) {
        aviso('Importador no disponible: ' + (e.ultimo_error || 'falta el JRE portable.'), true);
      } else {
        aviso('', false);
      }
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function pintarHistorial(lista) {
    var c = porId('im-historial');
    if (!lista.length) { c.textContent = 'Sin importaciones.'; return; }
    c.innerHTML = lista.map(function (i) {
      var t = i.totales || {};
      return '<div class="im-hist"><span><strong>' + esc(i.nombre_archivo || '') + '</strong> · ' +
        esc(i.fecha) + ' · ' + esc(i.proyecto || 'Sin proyecto') + ' · ' +
        esc(t.tareas || t.tareas_exportadas || 0) + ' tareas · ' + esc(t.recursos || 0) +
        ' recursos · estado ' + esc(i.estado) +
        ' <span class="im-badge">' + esc(i.id || '') + '</span></span>' +
        '<button class="im-btn" type="button" data-ver="' + esc(i.id || '') +
        '" aria-label="Ver la importación ' + esc(i.id || '') + '">Ver</button></div>';
    }).join('');
  }

  /* ====================================================================== */
  /* Resultado (lectura), validación y mapeo                                */
  /* ====================================================================== */
  function pintarResultado(r) {
    r = r || {};
    var nuevoId = String((r.importacion || {}).id || '');
    var mismo = estado.importacion === nuevoId;
    estado.importacion = nuevoId || null;
    estado.archivoNombre = r.nombre_archivo || estado.archivoNombre;
    if (!mismo) {
      estado.tareasTodas = null;
      estado.tareasImportacion = null;
      estado.relacionesFull = r.relaciones || [];
      estado.roundtrip = null;
      estado.rtXml = '';
      resetRoundTrip('');
    }
    if (r.relaciones) { estado.relacionesFull = r.relaciones; }
    estado.detalle = r;

    porId('im-resultado').style.display = 'block';
    porId('im-res-titulo').textContent = (r.proyecto || {}).nombre || (r.proyecto || {}).titulo ||
      r.nombre_archivo || 'Resultado';
    porId('im-res-sub').textContent = (r.nombre_archivo || '') + ' · ' + (r.formato || '') + ' · ' +
      ((r.proyecto || {}).inicio || '') + ' → ' + ((r.proyecto || {}).fin || '');
    var t = r.totales || {};
    var pag = r.paginacion || {};
    estado.pagina = pag.pagina || 1;
    estado.paginas = pag.paginas || 1;
    estado.total = pag.total || 0;
    porId('im-kpis').innerHTML =
      '<div class="im-kpi"><div class="v">' + esc(t.tareas || t.tareas_exportadas || 0) + '</div><div class="l">Tareas totales</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(t.recursos || 0) + '</div><div class="l">Recursos</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(t.asignaciones || 0) + '</div><div class="l">Asignaciones</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(t.relaciones || 0) + '</div><div class="l">Dependencias</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc((r.proyecto || {}).autor || '—') + '</div><div class="l">Autor</div></div>';
    pintarTareas(r.tareas || []);
    porId('im-recursos').querySelector('tbody').innerHTML = (r.recursos || []).map(function (x) {
      return '<tr><td>' + esc(x.id) + '</td><td>' + esc(x.nombre) + '</td><td>' + esc(x.tipo) +
        '</td><td class="num">' + esc(num(x.max_unidades, 0)) + '</td><td>' + esc(x.tarifa_estandar) + '</td></tr>';
    }).join('');
    porId('im-relaciones').querySelector('tbody').innerHTML = (r.relaciones || []).map(function (x) {
      return '<tr><td>' + esc(x.predecesor != null ? x.predecesor : x.predecesor_id) +
        '</td><td>' + esc(x.sucesor != null ? x.sucesor : x.sucesor_id) +
        '</td><td>' + esc(normalizarTipo(x.tipo)) + '</td></tr>';
    }).join('');
    pintarPaginacion(pag);
    pintarValidacion(r);
    pintarMapeo(r);

    /* round-trip: disponible para la importación cargada */
    porId('im-roundtrip').hidden = !estado.importacion;
    if (estado.roundtrip && estado.roundtrip.importacion === estado.importacion) {
      pintarRoundTrip(estado.roundtrip);
    }
    if (estado.importacion) {
      aviso('Importación leída: ' + esc(t.tareas || t.tareas_exportadas || 0) + ' tareas, ' +
        esc(t.recursos || 0) + ' recursos. Validación previa, mapeo con vista previa y round-trip disponibles abajo.', false);
    }
  }

  function pintarTareas(lista) {
    porId('im-tareas').querySelector('tbody').innerHTML = (lista || []).map(function (x) {
      var recursos = (x.asignaciones || []).map(function (a) { return a.recurso; }).join(', ');
      if (!recursos && x.recurso) { recursos = x.recurso; }
      return '<tr><td>' + esc(x.id) + '</td><td>' + esc(x.nombre) + '</td><td>' + esc(x.wbs) +
        '</td><td>' + esc(x.inicio) + '</td><td>' + esc(x.fin) + '</td><td>' + esc(x.duracion) +
        '</td><td class="num">' + esc(num(x.porcentaje, 0)) + '</td><td>' + esc(recursos) + '</td></tr>';
    }).join('');
  }

  function pintarPaginacion(pag) {
    pag = pag || {};
    var total = Number(pag.total || 0);
    var pagina = Number(pag.pagina || 1);
    var paginas = Number(pag.paginas || 1);
    if (!total) { porId('im-paginacion').textContent = 'Sin tareas.'; return; }
    porId('im-paginacion').innerHTML = 'Mostrando ' + esc(pag.desde || 0) + '–' + esc(pag.hasta || 0) +
      ' de ' + esc(total) + ' tareas · página ' + esc(pagina) + ' de ' + esc(paginas) +
      ' <button class="im-btn" type="button" data-pagina="' + esc(pagina - 1) + '"' +
      (pagina <= 1 ? ' disabled' : '') + '>‹ Anterior</button>' +
      ' <button class="im-btn" type="button" data-pagina="' + esc(pagina + 1) + '"' +
      (pagina >= paginas ? ' disabled' : '') + '>Siguiente ›</button>';
  }

  function pintarValidacion(r) {
    var seccion = porId('im-validacion');
    var va = r.validacion_archivo || {};
    var vc = r.validacion || {};
    var asientos = va.validaciones || [];
    var checks = vc.checks || [];
    if (!asientos.length && !checks.length) { seccion.hidden = true; return; }
    seccion.hidden = false;
    var okAsientos = asientos.filter(function (a) { return a.ok; }).length;
    var okChecks = checks.filter(function (c) { return c.ok; }).length;
    var errores = vc.errores || [];
    var avisosVal = (vc.avisos || []).concat(va.avisos || []);
    porId('im-val-kpis').innerHTML =
      '<div class="im-kpi"><div class="v">' + esc(okAsientos) + '/' + esc(asientos.length) +
      '</div><div class="l">Asientos del archivo</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(okChecks) + '/' + esc(checks.length) +
      '</div><div class="l">Checks de contenido</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(errores.length) + '</div><div class="l">Errores</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(avisosVal.length) + '</div><div class="l">Avisos</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(humanBytes(va.bytes)) + '</div><div class="l">Tamaño</div></div>';
    porId('im-val-archivo').querySelector('tbody').innerHTML = asientos.map(function (a) {
      return '<tr><td>' + esc(a.nombre || a.id) + '</td><td>' + badge(a.ok, 'OK', 'FALLA') +
        (a.bloqueante ? ' <span class="im-badge warn">Bloqueante</span>' : '') +
        '</td><td>' + esc(a.detalle) + '</td></tr>';
    }).join('');
    porId('im-val-contenido').querySelector('tbody').innerHTML = checks.map(function (c) {
      var detalle = c.detalle || '';
      if (Array.isArray(c.columnas) && c.columnas.length) {
        detalle += (detalle ? ' · ' : '') + c.columnas.filter(function (col) {
          return col.obligatorio;
        }).map(function (col) { return col.campo + ' ' + pct(col.cobertura); }).join(', ');
      }
      return '<tr><td>' + esc(c.nombre || c.id) + '</td><td>' + badge(c.ok, 'OK', 'FALLA') +
        '</td><td>' + esc(detalle) + '</td></tr>';
    }).join('');
    var cajaErrores = porId('im-val-errores');
    if (errores.length) {
      cajaErrores.hidden = false;
      porId('im-val-errores-lista').innerHTML = errores.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('');
    } else { cajaErrores.hidden = true; porId('im-val-errores-lista').innerHTML = ''; }
    var cajaAvisos = porId('im-val-avisos');
    if (avisosVal.length) {
      cajaAvisos.hidden = false;
      porId('im-val-avisos-lista').innerHTML = avisosVal.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('');
    } else { cajaAvisos.hidden = true; porId('im-val-avisos-lista').innerHTML = ''; }
    var resumen = vc.resumen || {};
    porId('im-val-nota').textContent = 'Archivo: ' + (r.nombre_archivo || va.nombre_archivo || '—') +
      ' · firma ' + (va.firma || '—') + ' (esperada ' + (va.firma_esperada || '—') + ')' +
      ' · extensión ' + (va.extension || '—') +
      ' · ' + (resumen.tareas != null ? resumen.tareas + ' tareas · ' : '') +
      (resumen.relaciones != null ? resumen.relaciones + ' relaciones · ' : '') +
      (resumen.calendarios != null ? resumen.calendarios + ' calendarios' : '') +
      (resumen.truncado ? ' · lectura truncada por el tope de tareas (validación parcial)' : '');
  }

  function pintarMapeo(r) {
    var seccion = porId('im-mapeo');
    var m = r.mapeo || {};
    var columnas = m.columnas || [];
    var vista = m.vista_previa || {};
    if (!columnas.length) { seccion.hidden = true; return; }
    seccion.hidden = false;
    var faltantes = m.obligatorios_faltantes || [];
    porId('im-mapeo-kpis').innerHTML =
      '<div class="im-kpi"><div class="v">' + esc(m.total_columnas || columnas.length) +
      '</div><div class="l">Columnas mapeadas</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(pct(m.cobertura_global)) +
      '</div><div class="l">Cobertura global</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(faltantes.length) +
      '</div><div class="l">Obligatorios faltantes</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(vista.filas || (vista.tareas || []).length) +
      '</div><div class="l">Filas de vista previa</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc((vista.dependencias || []).length) +
      '</div><div class="l">Dependencias previas</div></div>';
    porId('im-mapeo-columnas').querySelector('tbody').innerHTML = columnas.map(function (c) {
      var cobertura = Number(c.cobertura);
      var ancho = isFinite(cobertura) ? Math.max(0, Math.min(100, cobertura)) : 0;
      var muestras = (c.muestras || []).map(function (x) { return String(x == null ? '' : x); });
      var textoMuestra = muestras.slice(0, 2).join(' · ');
      if (textoMuestra.length > 70) { textoMuestra = textoMuestra.slice(0, 67) + '…'; }
      return '<tr><td>' + esc(c.externo) + '</td><td><code>' + esc(c.aplicativo) + '</code></td><td>' +
        esc(c.destino) + '</td><td>' + esc(c.tipo) + '</td><td>' +
        (c.obligatorio ? '<span class="im-badge warn">Sí</span>' : '<span class="im-badge">No</span>') +
        '</td><td>' + esc(c.transformacion) + '</td><td><div class="im-bar" title="' +
        esc(pct(cobertura)) + '"><span style="width:' + esc(ancho) + '%"></span></div>' +
        '<span class="im-nota">' + esc(pct(cobertura)) + ' (' + esc(num(c.cubiertos, 0)) + '/' +
        esc(num(c.total, 0)) + ')</span></td><td>' + esc(textoMuestra || '—') + '</td></tr>';
    }).join('');
    porId('im-mapeo-tareas').querySelector('tbody').innerHTML = (vista.tareas || []).map(function (x) {
      var preds = (x.predecesoras || []).map(function (p) {
        return String(p.id) + ' ' + normalizarTipo(p.tipo) + (Number(p.lag) ? ' (' + Number(p.lag) + 'd)' : '');
      }).join(', ');
      return '<tr><td>' + esc(x.id) + '</td><td>' + esc(x.nombre) + '</td><td class="num">' +
        esc(num(x.nivel, 0)) + '</td><td>' + esc(x.tipo) + '</td><td>' + esc(x.inicio) + '</td><td>' +
        esc(x.fin) + '</td><td class="num">' + esc(num(x.duracion_dias, 2)) + '</td><td class="num">' +
        esc(num(x.avance, 0)) + '</td><td>' + esc(x.recurso || '—') + '</td><td class="num">' +
        esc(num(x.costo, 2)) + '</td><td>' + esc(preds || '—') + '</td></tr>';
    }).join('');
    porId('im-mapeo-deps').querySelector('tbody').innerHTML = (vista.dependencias || []).map(function (d) {
      return '<tr><td>' + esc(d.predecesora) + '</td><td>' + esc(d.sucesora) + '</td><td>' +
        esc(normalizarTipo(d.tipo)) + '</td><td class="num">' + esc(num(d.lag, 1)) + '</td></tr>';
    }).join('');
    var cal = r.calendario || {};
    var totalesMapeo = m.totales || {};
    porId('im-mapeo-nota').textContent =
      'Vista previa: primeras ' + ((vista.tareas || []).length) + ' tareas y ' +
      ((vista.dependencias || []).length) + ' dependencias de ' +
      (totalesMapeo.tareas != null ? totalesMapeo.tareas : '—') + ' tareas y ' +
      (totalesMapeo.relaciones != null ? totalesMapeo.relaciones : '—') + ' relaciones.' +
      (faltantes.length ? ' Obligatorios sin cubrir: ' + faltantes.join(', ') + '.' : ' Obligatorios cubiertos al 100 %.') +
      ' Calendario: ' + (cal.minutos_dia != null ? cal.minutos_dia + ' min/día' : '—') +
      (cal.minutos_semana != null ? ' · ' + cal.minutos_semana + ' min/semana' : '') +
      (cal.dias_mes != null ? ' · ' + cal.dias_mes + ' días/mes' : '') +
      (cal.moneda ? ' · moneda ' + cal.moneda : '') +
      (cal.nombre_base ? ' · calendario base ' + cal.nombre_base : '') +
      (cal.calendarios != null ? ' · ' + cal.calendarios + ' calendarios' : '') + '.';
  }

  /* ====================================================================== */
  /* Round-trip (RQ-103) · navegador → importador XML del aplicativo        */
  /* ====================================================================== */
  function normalizarTipo(valor) {
    var t = String(valor == null ? '' : valor).toUpperCase().replace(/[\s-]+/g, '_');
    if (t === 'FS' || t === 'SS' || t === 'FF' || t === 'SF') { return t; }
    var mapa = {
      FINISH_START: 'FS', START_START: 'SS', FINISH_FINISH: 'FF', START_FINISH: 'SF',
      FINISH_TO_START: 'FS', START_TO_START: 'SS', FINISH_TO_FINISH: 'FF', START_TO_FINISH: 'SF'
    };
    if (mapa[t]) { return mapa[t]; }
    var start = t.indexOf('START');
    var finish = t.indexOf('FINISH');
    if (start >= 0 && finish >= 0) { return start < finish ? 'SF' : 'FS'; }
    if (start >= 0) { return 'SS'; }
    if (finish >= 0) { return 'FF'; }
    return 'FS';
  }

  function duracionDias(valor) {
    var s = String(valor == null ? '' : valor).trim();
    if (!s) { return 0; }
    var m = s.match(/^(-?\d+(?:[.,]\d+)?)\s*([A-Za-z%]*)\s*$/);
    if (!m) { return 0; }
    var cantidad = parseFloat(m[1].replace(',', '.'));
    if (!isFinite(cantidad)) { return 0; }
    var unidad = (m[2] || 'd').toLowerCase();
    if (unidad.charAt(0) === 'e') { unidad = unidad.slice(1); }
    var factor = FACTORES_DURACION[unidad];
    if (factor == null) { factor = 1; }
    return cantidad * factor;
  }

  function tag(nombre, valor) {
    if (valor == null || valor === '') { return ''; }
    return '<' + nombre + '>' + escXml(valor) + '</' + nombre + '>';
  }

  function fechaMs(valor) {
    if (!valor) { return ''; }
    var s = String(valor);
    if (s.length >= 19 && s.charAt(10) === 'T') { return s.slice(0, 19); }
    if (s.length >= 10) { return s.slice(0, 10) + 'T08:00:00'; }
    return '';
  }

  function nombresRecurso(tarea) {
    if (tarea.recurso) { return String(tarea.recurso); }
    var nombres = (tarea.asignaciones || []).map(function (a) { return a && a.recurso ? a.recurso : ''; });
    nombres = nombres.filter(function (x) { return !!x; });
    if (!nombres.length) { return ''; }
    var unicos = [];
    nombres.forEach(function (n) { if (unicos.indexOf(n) < 0) { unicos.push(n); } });
    return unicos.join(', ');
  }

  /** Serializa la vista previa cargada a MSPDI XML (mismo esquema que el producto). */
  function xmlMspdi(tareas, relaciones, proyecto, nombreArchivo) {
    proyecto = proyecto || {};
    var usadas = [], vistos = {}, sinId = 0, porId = {};
    (tareas || []).forEach(function (t) {
      if (!t) { return; }
      var id = t.id == null ? '' : String(t.id);
      if (!id) { sinId += 1; return; }
      if (porId[id]) { return; }
      porId[id] = true;
      usadas.push(t);
    });
    var uidDe = {};
    usadas.forEach(function (t, i) { uidDe[String(t.id)] = i + 1; });
    var preds = {}, deps = [], depsVistas = {}, depsFuera = 0;
    (relaciones || []).forEach(function (d) {
      if (!d) { return; }
      var desde = d.predecesor_id != null ? d.predecesor_id : (d.from != null ? d.from : '');
      var hasta = d.sucesor_id != null ? d.sucesor_id : (d.to != null ? d.to : '');
      desde = desde == null ? '' : String(desde);
      hasta = hasta == null ? '' : String(hasta);
      if (!desde || !hasta) { depsFuera += 1; return; }
      if (!uidDe[desde] || !uidDe[hasta]) { depsFuera += 1; return; }
      var tipo = normalizarTipo(d.tipo);
      var clave = desde + '|' + hasta + '|' + tipo;
      if (depsVistas[clave]) { return; }
      depsVistas[clave] = true;
      var lag = Math.round(duracionDias(d.lag));
      if (!preds[hasta]) { preds[hasta] = []; }
      preds[hasta].push({ id: desde, tipo: tipo, lag: lag });
      deps.push({ from: desde, to: hasta, tipo: tipo, lag: lag });
    });
    var inicios = [], fines = [];
    usadas.forEach(function (t) {
      if (t.inicio) { inicios.push(String(t.inicio)); }
      if (t.fin) { fines.push(String(t.fin)); }
    });
    inicios.sort(); fines.sort();
    var inicio = (proyecto.inicio || inicios[0] || '2026-01-12');
    var fin = (proyecto.fin || fines[fines.length - 1] || inicio);
    var nombre = proyecto.nombre || proyecto.titulo || nombreArchivo || 'Importación de cronograma';
    var moneda = String(proyecto.moneda || 'USD').toUpperCase();
    var salida = [];
    salida.push('<?xml version="6.1" encoding="UTF-8" standalone="yes"?>');
    salida.push('<Project xmlns="http://schemas.microsoft.com/project">');
    salida.push(tag('SaveVersion', 11));
    salida.push(tag('Name', nombre));
    salida.push(tag('Title', nombre));
    salida.push(tag('Subject', proyecto.codigo || ''));
    salida.push(tag('Keywords', proyecto.id || ''));
    salida.push(tag('StartDate', fechaMs(inicio)));
    salida.push(tag('FinishDate', fechaMs(fin)));
    salida.push(tag('ScheduleFromStart', 1));
    salida.push(tag('MinutesPerDay', HORAS_POR_DIA * 60));
    salida.push(tag('MinutesPerWeek', HORAS_POR_DIA * 60 * 5));
    salida.push(tag('DaysPerMonth', 20));
    salida.push(tag('CurrencyCode', moneda));
    salida.push('<Tasks>');
    usadas.forEach(function (t, i) {
      var id = String(t.id);
      var tipo = t.resumen ? 'resumen' : (t.hito ? 'hito' : 'tarea');
      var dias = tipo === 'hito' ? 0 : Math.max(0, duracionDias(t.duracion));
      var horas = Math.round(dias * HORAS_POR_DIA);
      if (!isFinite(horas) || horas < 0) { horas = 0; }
      var costo = t.costo;
      if (costo == null && t.asignaciones) {
        costo = (t.asignaciones || []).reduce(function (suma, a) {
          return suma + (Number(a && a.costo) || 0);
        }, 0);
      }
      var avance = Number(t.porcentaje);
      if (!isFinite(avance)) { avance = 0; }
      salida.push('<Task>');
      salida.push(tag('UID', i + 1));
      salida.push(tag('ID', i + 1));
      salida.push(tag('Name', t.nombre || id));
      salida.push(tag('IsNull', 0));
      salida.push(tag('WBS', t.wbs || ''));
      salida.push(tag('OutlineNumber', t.wbs || String(i + 1)));
      salida.push(tag('OutlineLevel', Math.max(1, Math.round(Number(t.nivel) || 1))));
      salida.push(tag('Priority', 500));
      salida.push(tag('Start', fechaMs(t.inicio)));
      salida.push(tag('Finish', fechaMs(t.fin)));
      salida.push(tag('Duration', 'PT' + horas + 'H0M0S'));
      salida.push(tag('DurationFormat', FORMATO_DIAS));
      salida.push(tag('EffortDriven', 0));
      salida.push(tag('Milestone', tipo === 'hito' ? 1 : 0));
      salida.push(tag('Summary', tipo === 'resumen' ? 1 : 0));
      salida.push(tag('Critical', t.critica ? 1 : 0));
      salida.push(tag('PercentComplete', Math.round(avance)));
      salida.push(tag('Cost', Number(costo || 0).toFixed(2)));
      var recursos = nombresRecurso(t);
      if (recursos) { salida.push(tag('ResourceNames', recursos)); }
      (preds[id] || []).forEach(function (p) {
        salida.push('<PredecessorLink>');
        salida.push(tag('PredecessorUID', uidDe[p.id]));
        salida.push(tag('Type', TIPO_MS[p.tipo] || 1));
        salida.push(tag('LinkLag', Math.round(p.lag) * DECIMAS_POR_DIA));
        salida.push(tag('LagFormat', FORMATO_DIAS));
        salida.push('</PredecessorLink>');
      });
      salida.push('<ExtendedAttribute>');
      salida.push(tag('FieldID', CAMPO_TEXTO1));
      salida.push(tag('Value', id));
      salida.push('</ExtendedAttribute>');
      salida.push('</Task>');
    });
    salida.push('</Tasks>');
    salida.push('</Project>');
    var xml = salida.filter(function (x) { return x !== ''; }).join('\n');
    return {
      ok: usadas.length > 0,
      xml: xml,
      bytes: xml.length,
      ids: usadas.map(function (t) { return String(t.id); }),
      dependencias: deps,
      tareas: usadas.length,
      omitidas_sin_id: sinId,
      dependencias_fuera: depsFuera
    };
  }

  function cargarTodasLasTareas() {
    var iid = estado.importacion;
    if (!iid) { return Promise.reject(new Error('No hay una importación cargada.')); }
    if (estado.tareasTodas && estado.tareasImportacion === iid) {
      return Promise.resolve({
        tareas: estado.tareasTodas,
        relaciones: estado.relacionesFull || [],
        truncado: estado.rtTruncado,
        paginas: estado.paginas
      });
    }
    var todas = [], pagina = 1, paginas = 1, deps = estado.relacionesFull || [];
    var truncado = false, cargadas = 0;
    function paso() {
      if (pagina > paginas) {
        estado.tareasTodas = todas;
        estado.tareasImportacion = iid;
        estado.rtTruncado = truncado;
        return { tareas: todas, relaciones: deps, truncado: truncado, paginas: cargadas };
      }
      var objetivo = pagina;
      return api('/api/importar/mpp/' + encodeURIComponent(iid) + '?pagina=' + objetivo +
        '&tamano=1000').then(function (r) {
        if (r.estado === 401) { throw new Error('La sesión expiró; vuelva a iniciar sesión.'); }
        if (!r.datos.ok) { throw new Error(r.datos.error || 'No se pudo leer la importación.'); }
        var lote = r.datos.tareas || [];
        for (var i = 0; i < lote.length && todas.length < LIMITE_TAREAS_ROUNDTRIP; i += 1) {
          todas.push(lote[i]);
        }
        if (objetivo === 1) {
          deps = r.datos.relaciones || deps;
          estado.detalle = r.datos;
        }
        paginas = Math.max(1, Number((r.datos.paginacion || {}).paginas) || 1);
        cargadas += 1;
        if (todas.length >= LIMITE_TAREAS_ROUNDTRIP && objetivo < paginas) {
          truncado = true;
          paginas = objetivo; /* no se siguen pidiendo páginas */
        }
        pagina += 1;
        return paso();
      });
    }
    return Promise.resolve().then(paso);
  }

  function huella(texto) {
    var h = 2166136261 >>> 0;
    var s = String(texto == null ? '' : texto);
    for (var i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  function depsCanonicas(lista) {
    var vistos = {}, salida = [];
    (lista || []).forEach(function (d) {
      if (!d) { return; }
      var desde = d.predecesor_id != null ? d.predecesor_id : (d.from != null ? d.from : '');
      var hasta = d.sucesor_id != null ? d.sucesor_id : (d.to != null ? d.to : '');
      desde = desde == null ? '' : String(desde);
      hasta = hasta == null ? '' : String(hasta);
      if (!desde || !hasta) { return; }
      var tipo = normalizarTipo(d.tipo);
      var clave = desde + '|' + hasta + '|' + tipo;
      if (vistos[clave]) { return; }
      vistos[clave] = true;
      salida.push({ from: desde, to: hasta, tipo: tipo, clave: clave });
    });
    salida.sort(function (a, b) { return a.clave < b.clave ? -1 : (a.clave > b.clave ? 1 : 0); });
    return salida;
  }

  function compararRoundTrip(armado, leido) {
    var idsIda = (armado.ids || []).slice();
    var idsVuelta = [], vistos = {};
    ((leido && leido.tareas) || []).forEach(function (t) {
      if (!t || t.id == null) { return; }
      var id = String(t.id);
      if (vistos[id]) { return; }
      vistos[id] = true;
      idsVuelta.push(id);
    });
    var setVuelta = {}, setIda = {};
    idsVuelta.forEach(function (id) { setVuelta[id] = true; });
    idsIda.forEach(function (id) { setIda[id] = true; });
    var faltantes = idsIda.filter(function (id) { return !setVuelta[id]; });
    var extra = idsVuelta.filter(function (id) { return !setIda[id]; });
    var preservados = idsIda.length - faltantes.length;
    var orden = idsIda.join('\u0001') === idsVuelta.join('\u0001');
    var depsIda = depsCanonicas(armado.dependencias);
    var depsVuelta = depsCanonicas((leido && leido.dependencias) || []);
    var clavesIda = {}, clavesVuelta = {};
    depsIda.forEach(function (d) { clavesIda[d.clave] = true; });
    depsVuelta.forEach(function (d) { clavesVuelta[d.clave] = true; });
    var depsFaltantes = depsIda.filter(function (d) { return !clavesVuelta[d.clave]; });
    var depsExtra = depsVuelta.filter(function (d) { return !clavesIda[d.clave]; });
    var depsPreservadas = depsIda.length - depsFaltantes.length;
    var firma = function (ids, deps) {
      return huella(JSON.stringify({ ids: ids, dependencias: deps.map(function (d) { return d.clave; }) }));
    };
    var huellaIda = firma(idsIda, depsIda);
    var huellaVuelta = firma(idsVuelta, depsVuelta);
    return {
      ok: faltantes.length === 0 && extra.length === 0 &&
        depsFaltantes.length === 0 && depsExtra.length === 0,
      armado: armado,
      leido: leido,
      ids: {
        total: idsIda.length, vuelta: idsVuelta.length, preservados: preservados,
        faltantes: faltantes, extra: extra, orden_preservado: orden
      },
      dependencias: {
        total: depsIda.length, vuelta: depsVuelta.length, preservadas: depsPreservadas,
        faltantes: depsFaltantes.map(function (d) { return d.clave; }),
        extra: depsExtra.map(function (d) { return d.clave; }),
        tipos_preservados: depsFaltantes.length === 0 && depsExtra.length === 0
      },
      huella: { ida: huellaIda, vuelta: huellaVuelta, iguales: huellaIda === huellaVuelta },
      detalle: depsIda.map(function (d) {
        return { from: d.from, to: d.to, tipo: d.tipo, vuelta: !!clavesVuelta[d.clave] };
      }).concat(depsExtra.map(function (d) {
        return { from: d.from, to: d.to, tipo: d.tipo, vuelta: true, extra: true };
      }))
    };
  }

  function estadoRoundTrip(texto, esError) {
    var c = porId('im-rt-estado');
    c.textContent = texto || '';
    c.className = 'im-nota';
    if (esError) { c.style.color = '#991b1b'; c.style.fontWeight = '700'; }
    else { c.style.color = ''; c.style.fontWeight = ''; }
  }

  function resetRoundTrip(motivo) {
    porId('im-rt-resultado').hidden = true;
    porId('im-rt-kpis').innerHTML = '';
    porId('im-rt-ids').querySelector('tbody').innerHTML = '';
    porId('im-rt-deps').querySelector('tbody').innerHTML = '';
    porId('im-rt-detalle').querySelector('tbody').innerHTML = '';
    porId('im-rt-alertas').innerHTML = '';
    porId('im-rt-nota').textContent = '';
    porId('im-rt-descargar').disabled = true;
    estado.rtXml = '';
    estadoRoundTrip(motivo || '');
  }

  function pintarRoundTrip(res) {
    var caja = porId('im-rt-resultado');
    caja.hidden = false;
    var ids = res.ids || {};
    var deps = res.dependencias || {};
    var huellaRes = res.huella || {};
    porId('im-rt-kpis').innerHTML =
      '<div class="im-kpi"><div class="v">' + esc(ids.total) + '</div><div class="l">Tareas exportadas</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(deps.total) + '</div><div class="l">Dependencias exportadas</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(ids.preservados) + '/' + esc(ids.total) +
      '</div><div class="l">IDs preservados</div></div>' +
      '<div class="im-kpi"><div class="v">' + esc(deps.preservadas) + '/' + esc(deps.total) +
      '</div><div class="l">Deps. preservadas</div></div>' +
      '<div class="im-kpi"><div class="v">' + (res.ok ? 'OK' : 'FALLA') +
      '</div><div class="l">Resultado del round-trip</div></div>';
    var fila = function (medicion, valor, ok) {
      return '<tr><td>' + esc(medicion) + '</td><td>' + esc(valor) + '</td><td>' +
        badge(ok, 'OK', 'FALLA') + '</td></tr>';
    };
    porId('im-rt-ids').querySelector('tbody').innerHTML =
      fila('Total en la ida', ids.total, ids.total > 0) +
      fila('Leídos en la vuelta', ids.vuelta, ids.vuelta === ids.total) +
      fila('Preservados', ids.preservados + ' / ' + ids.total, ids.preservados === ids.total) +
      fila('Faltantes', (ids.faltantes || []).join(', ') || '0', !(ids.faltantes || []).length) +
      fila('Extra', (ids.extra || []).join(', ') || '0', !(ids.extra || []).length) +
      fila('Orden preservado', ids.orden_preservado ? 'Igual' : 'Distinto', !!ids.orden_preservado) +
      fila('Huella', huellaRes.iguales ? 'Igual (' + huellaRes.ida + ')' : 'Distinta',
        !!huellaRes.iguales);
    porId('im-rt-deps').querySelector('tbody').innerHTML =
      fila('Total en la ida', deps.total, deps.total > 0) +
      fila('Leídas en la vuelta', deps.vuelta, deps.vuelta === deps.total) +
      fila('Preservadas', deps.preservadas + ' / ' + deps.total, deps.preservadas === deps.total) +
      fila('Faltantes', (deps.faltantes || []).length, !(deps.faltantes || []).length) +
      fila('Extra', (deps.extra || []).length, !(deps.extra || []).length) +
      fila('Tipos preservados', deps.tipos_preservados ? 'FS/SS/FF/SF' : 'Con diferencias',
        !!deps.tipos_preservados) +
      fila('Huella', huellaRes.iguales ? 'Igual (' + huellaRes.ida + ')' : 'Distinta',
        !!huellaRes.iguales);
    var detalle = (res.detalle || []);
    var tope = 300;
    porId('im-rt-detalle').querySelector('tbody').innerHTML = detalle.slice(0, tope).map(function (d) {
      return '<tr><td>' + esc(d.from) + '</td><td>' + esc(d.to) + '</td><td>' + esc(d.tipo) +
        '</td><td>' + (d.extra ? badgeInfo('Solo en la vuelta', 'warn') :
          badge(d.vuelta, 'Sí', 'No')) + '</td><td>' + esc(d.from + '→' + d.to + ':' + d.tipo) + '</td></tr>';
    }).join('');
    var alertas = [];
    if ((ids.faltantes || []).length) {
      alertas.push('IDs que no volvieron: ' + ids.faltantes.slice(0, 40).join(', '));
    }
    if ((ids.extra || []).length) {
      alertas.push('IDs que solo están en la vuelta: ' + ids.extra.slice(0, 40).join(', '));
    }
    if ((deps.faltantes || []).length) {
      alertas.push('Dependencias que no volvieron: ' + deps.faltantes.slice(0, 40).join(', '));
    }
    if ((deps.extra || []).length) {
      alertas.push('Dependencias que solo están en la vuelta: ' + deps.extra.slice(0, 40).join(', '));
    }
    if (res.armado && res.armado.truncado) {
      alertas.push('Muestra truncada: el round-trip se hizo sobre las primeras ' +
        LIMITE_TAREAS_ROUNDTRIP + ' tareas de la importación.');
    }
    var cajaAlertas = porId('im-rt-alertas');
    if (alertas.length) {
      cajaAlertas.innerHTML = (res.ok ? '' : '<h3 class="im-cap">Diferencias</h3>') +
        lista(alertas, res.ok ? '' : 'err');
    } else { cajaAlertas.innerHTML = ''; }
    porId('im-rt-nota').textContent = 'Vuelta leída con POST /api/importar/msproject (modo análisis, sin guardar). ' +
      'XML generado: ' + humanBytes((res.armado || {}).bytes) + ' · ' +
      (detalle.length) + ' dependencias comparadas' +
      ((detalle.length > tope) ? ' (se muestran ' + tope + ')' : '') +
      ' · duraciones fraccionarias pueden redondearse al reexportar; RQ-103 solo exige preservar IDs y dependencias.';
    estadoRoundTrip(res.ok ? 'Round-trip verificado: IDs y dependencias preservados.' :
      'Round-trip con diferencias; revise el detalle.', !res.ok);
  }

  function ejecutarRoundTrip() {
    if (!estado.importacion) {
      aviso('Importe o abra una importación antes de verificar el round-trip.', true);
      return;
    }
    var boton = porId('im-rt-ejecutar');
    boton.disabled = true;
    estadoRoundTrip('Preparando el plan completo de la importación…', false);
    cargarTodasLasTareas().then(function (carga) {
      estadoRoundTrip('Generando MSPDI XML (' + carga.tareas.length + ' tareas) y releyéndolo con el importador del aplicativo…', false);
      var proyecto = (estado.detalle && estado.detalle.proyecto) || {};
      var armado = xmlMspdi(carga.tareas, carga.relaciones, proyecto, estado.archivoNombre);
      armado.truncado = !!carga.truncado;
      armado.paginas = carga.paginas;
      if (!armado.ok) { throw new Error('La importación no tiene tareas con ID para el round-trip.'); }
      estado.rtXml = armado.xml;
      porId('im-rt-descargar').disabled = false;
      return api('/api/importar/msproject', { method: 'POST', body: { xml: armado.xml, modo: 'analisis' } })
        .then(function (r) {
          if (r.estado === 401) { throw new Error('La sesión expiró; vuelva a iniciar sesión.'); }
          if (!r.datos.ok) {
            throw new Error(r.datos.error || 'El importador XML no aceptó el documento generado.');
          }
          var res = compararRoundTrip(armado, r.datos);
          res.armado = armado;
          res.leido = r.datos;
          res.importacion = estado.importacion;
          estado.roundtrip = res;
          pintarRoundTrip(res);
        });
    }).catch(function (err) {
      estadoRoundTrip('No se pudo verificar el round-trip: ' +
        (err && err.message ? err.message : String(err)), true);
    }).then(function () { boton.disabled = false; });
  }

  function descargarXml() {
    if (!estado.rtXml) { return; }
    var nombre = 'roundtrip_' + String(estado.importacion || 'importacion').replace(/[^A-Za-z0-9_-]+/g, '_') + '.xml';
    var blob = new Blob([estado.rtXml], { type: 'application/xml' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 0);
  }

  /* ====================================================================== */
  /* Acciones                                                               */
  /* ====================================================================== */
  function cargarPagina(pagina) {
    if (!estado.importacion) { return; }
    aviso('Cargando página ' + pagina + '…', false);
    api('/api/importar/mpp/' + encodeURIComponent(estado.importacion) +
      '?pagina=' + pagina + '&tamano=500').then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo cargar la página.', true); return; }
      pintarResultado(r.datos);
      var destino = document.getElementById('im-resultado');
      if (destino) { destino.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function verImportacion(iid) {
    if (!iid) { return; }
    aviso('Cargando la importación ' + iid + '…', false);
    api('/api/importar/mpp/' + encodeURIComponent(iid) + '?pagina=1&tamano=500').then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo cargar la importación.', true); return; }
      pintarResultado(r.datos);
      var destino = document.getElementById('im-resultado');
      if (destino) { destino.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function subir() {
    var archivo = porId('im-archivo').files[0];
    if (!archivo) { aviso('Seleccione un archivo .mpp.', true); return; }
    var revision = validarArchivoLocal(archivo);
    pintarPrevalidacion(revision);
    if (!revision.ok) {
      aviso('El archivo no pasó la validación previa local: ' + revision.errores[0], true);
      return;
    }
    var fd = new FormData();
    fd.append('archivo', archivo);
    fd.append('nota', (porId('im-nota').value || ''));
    aviso('Leyendo ' + archivo.name + ' con MPXJ y validando el contenido…', false);
    porId('im-subir').disabled = true;
    api('/api/importar/mpp', { method: 'POST', body: fd }).then(function (r) {
      porId('im-subir').disabled = false;
      if (!r.datos.ok) {
        var codigo = r.datos.codigo || '';
        var mensaje = MENSAJES_CODIGO[codigo] || r.datos.error || 'No se pudo importar.';
        aviso(mensaje + (codigo ? ' (código ' + codigo + ')' : ''), true);
        return;
      }
      var va = r.datos.validacion_archivo || {};
      var vc = r.datos.validacion || {};
      var m = r.datos.mapeo || {};
      pintarResultado(r.datos);
      cargarEstado();
      marcarPrevalidacionEnviada();
      aviso('Importación leída y en staging: ' + ((r.datos.totales || {}).tareas || 0) +
        ' tareas · validación previa ' + (va.ok ? 'OK' : 'con errores') +
        ' · contenido ' + (vc.ok ? 'válido' : 'con errores') +
        ' · mapeo ' + pct(m.cobertura_global) + ' de cobertura.', false);
    }).catch(function () {
      porId('im-subir').disabled = false;
      aviso('No se pudo contactar al servidor.', true);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    porId('im-subir').addEventListener('click', subir);
    porId('im-archivo').addEventListener('change', function () {
      var archivo = porId('im-archivo').files[0];
      if (!archivo) { pintarPrevalidacion(null); return; }
      var revision = validarArchivoLocal(archivo);
      pintarPrevalidacion(revision);
      if (!revision.ok) {
        aviso('El archivo no pasó la validación previa local: ' + revision.errores[0], true);
      } else {
        aviso('Archivo listo para importar: ' + archivo.name + ' · ' + humanBytes(archivo.size) + '.', false);
      }
    });
    porId('im-rt-ejecutar').addEventListener('click', ejecutarRoundTrip);
    porId('im-rt-descargar').addEventListener('click', descargarXml);
    document.addEventListener('click', function (ev) {
      var boton = ev.target.closest('button[data-pagina]');
      if (boton && !boton.disabled) { cargarPagina(Number(boton.getAttribute('data-pagina'))); return; }
      var ver = ev.target.closest('button[data-ver]');
      if (ver) { verImportacion(ver.getAttribute('data-ver')); }
    });
    cargarEstado();
  });

  function marcarPrevalidacionEnviada() {
    var c = porId('im-prevalidacion');
    if (!c || c.hidden) { return; }
    c.innerHTML += '<br><strong>El servidor confirmó la validación previa</strong> (detalle en «Validación previa y de contenido»).';
  }

  /* Gancho de pruebas: permite a las suites Playwright comprobar el serializador. */
  window.APP_B4_IMPORT_UI = {
    version: VERSION_UI,
    normalizarTipo: normalizarTipo,
    duracionDias: duracionDias,
    xmlMspdi: xmlMspdi,
    compararRoundTrip: compararRoundTrip,
    huella: huella,
    limiteRoundTrip: LIMITE_TAREAS_ROUNDTRIP
  };
})();
