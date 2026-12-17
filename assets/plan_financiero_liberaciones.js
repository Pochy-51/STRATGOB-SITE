/* Liberaciones y propuestas de Finanzas — WP4 · C3 libera financiamiento y capacidad.
 *
 * IIFE sin dependencias externas; se carga con `defer` desde
 * `gestion/plan_financiero.html`. Consume el contrato de
 * `servidor_web/rutas_estrategia_liberacion.py`:
 *
 *   GET  /api/estrategia/presupuesto/propuestas?periodo=&estado=&limite=
 *   GET  /api/estrategia/liberaciones?periodo=&limite=
 *   GET  /api/estrategia/presupuesto/resumen?periodo=
 *   POST /api/estrategia/presupuesto/propuestas/<id>/aprobar
 *   POST /api/estrategia/presupuesto/propuestas/<id>/rechazar
 *
 * Reglas de la capa:
 *  - Ningún dato de la API se inyecta como HTML: todo se escribe con
 *    `textContent` y nodos creados con `document.createElement`.
 *  - Todo POST envía el CSRF de doble envío (cookie `gestion_csrf` +
 *    cabecera `X-CSRF-Token`), igual que `assets/requerimientos.js`.
 *  - Los botones Aprobar/Rechazar solo se pintan si la API confirma
 *    `permisos.aprobar`; el servidor vuelve a comprobarlo en cada POST.
 *  - Los errores se anuncian en la región `role="status"` (`#liber-live`) y
 *    en el aviso visible `#liber-aviso`; si la API todavía no está publicada
 *    la pantalla del plan financiero sigue operativa.
 *  - No se recalculan fórmulas de presupuesto: la liberación es un registro y
 *    este panel muestra la propuesta y su decisión.
 */
(function () {
  'use strict';

  var API = '/api/estrategia';
  var MENSAJE_SIN_API = 'El panel de liberaciones todavía no está disponible en este servidor; el plan financiero sigue operativo.';

  var ETIQUETAS_ESTADO = {
    pendiente: 'Pendiente',
    aprobada: 'Aprobada',
    rechazada: 'Rechazada',
    aplicada: 'Aplicada',
    anulada: 'Anulada',
    propuesta: 'Propuesta',
    revertida: 'Revertida'
  };

  var ETIQUETAS_TIPO = {
    liberacion: 'Liberación C3',
    ajuste: 'Ajuste',
    reversa: 'Reversa'
  };

  var estado = {
    iniciado: false,
    periodo: '',
    puedeAprobar: false,
    umbral: 0,
    ocupado: false,
    propuestas: [],
    focoPendiente: false
  };

  /* ------------------------------------------------------------ utilidades */
  function $(id) { return document.getElementById(id); }

  function limpiar(nodo) {
    if (!nodo) { return; }
    while (nodo.firstChild) { nodo.removeChild(nodo.firstChild); }
  }

  function crear(etiqueta, clase, contenido) {
    var nodo = document.createElement(etiqueta);
    if (clase) { nodo.className = clase; }
    if (contenido !== undefined && contenido !== null) {
      nodo.textContent = String(contenido);
    }
    return nodo;
  }

  function texto(valor, porDefecto) {
    if (valor === null || valor === undefined || valor === '') {
      return porDefecto === undefined ? '' : porDefecto;
    }
    return String(valor);
  }

  function numero(valor) {
    var n = Number(valor);
    return isFinite(n) ? n : 0;
  }

  function normalizar(valor) {
    return String(valor === null || valor === undefined ? '' : valor)
      .toLowerCase().trim();
  }

  function formatearMonto(valor, moneda) {
    var n = numero(valor);
    var etiqueta = texto(moneda, 'DOP');
    try {
      return etiqueta + ' ' + n.toLocaleString('es-DO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    } catch (e) {
      return etiqueta + ' ' + n.toFixed(2);
    }
  }

  function formatearFte(valor) {
    var n = numero(valor);
    try {
      return n.toLocaleString('es-DO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }) + ' FTE';
    } catch (e) {
      return n.toFixed(2) + ' FTE';
    }
  }

  function fecha(valor) {
    if (valor === null || valor === undefined || valor === '') { return '—'; }
    var d = new Date(valor);
    if (isNaN(d.getTime())) { return String(valor); }
    try {
      return d.toLocaleString('es-DO', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return d.toISOString();
    }
  }

  function etiquetaEstado(valor) {
    var clave = normalizar(valor);
    return ETIQUETAS_ESTADO[clave] || texto(valor, 'sin estado');
  }

  function etiquetaTipo(valor) {
    var clave = normalizar(valor);
    return ETIQUETAS_TIPO[clave] || texto(valor, '—');
  }

  function claseEstado(valor) {
    var clave = normalizar(valor);
    if (clave === 'aprobada' || clave === 'aplicada') { return 'ok'; }
    if (clave === 'pendiente' || clave === 'propuesta') { return 'warn'; }
    if (clave === 'rechazada' || clave === 'anulada' || clave === 'revertida') {
      return 'bad';
    }
    return 'info';
  }

  function anunciar(mensaje, tipo) {
    var caja = $('liber-aviso');
    if (caja) {
      caja.textContent = texto(mensaje, '');
      caja.className = 'fin-aviso' + (tipo ? ' liber-aviso-' + tipo : '');
    }
    var vivo = $('liber-live');
    if (vivo) {
      vivo.textContent = '';
      window.setTimeout(function () { vivo.textContent = texto(mensaje, ''); }, 30);
    }
  }

  /* --------------------------------------------------------------- red/API */
  function tokenCsrf() {
    var hallado = document.cookie.match(/(?:^|;\s*)gestion_csrf=([^;]+)/);
    return hallado ? decodeURIComponent(hallado[1]) : '';
  }

  function peticion(ruta, opciones) {
    var ajustes = opciones || {};
    var metodo = String(ajustes.metodo || 'GET').toUpperCase();
    var cabeceras = { Accept: 'application/json' };
    if (metodo !== 'GET' && metodo !== 'HEAD') {
      cabeceras['X-CSRF-Token'] = tokenCsrf();
      if (ajustes.cuerpo !== undefined && ajustes.cuerpo !== null) {
        cabeceras['Content-Type'] = 'application/json';
      }
    }
    var inicio = {
      method: metodo,
      credentials: 'same-origin',
      headers: cabeceras,
      cache: 'no-store'
    };
    if (ajustes.cuerpo !== undefined && ajustes.cuerpo !== null) {
      inicio.body = JSON.stringify(ajustes.cuerpo);
    }
    return fetch(ruta, inicio).then(function (respuesta) {
      return respuesta.text().then(function (bruto) {
        var datos = null;
        if (bruto) {
          try { datos = JSON.parse(bruto); } catch (e) { datos = null; }
        }
        return { http: respuesta.status, ok: respuesta.ok, datos: datos };
      });
    }).catch(function () {
      return { http: 0, ok: false, datos: null };
    });
  }

  function funciono(resultado) {
    return !!resultado && resultado.ok && !!resultado.datos
      && resultado.datos.ok !== false;
  }

  function mensajeDeError(resultado) {
    var datos = (resultado && resultado.datos) || {};
    var error = datos.error;
    var codigo = '';
    var mensaje = '';
    if (error && typeof error === 'object') {
      codigo = texto(error.codigo, '');
      mensaje = texto(error.mensaje, '');
    } else if (typeof error === 'string') {
      codigo = error;
    }
    if (!mensaje) { mensaje = texto(datos.mensaje, '');
    }

    var http = resultado ? resultado.http : 0;
    if (http === 404) { return MENSAJE_SIN_API; }
    if (http === 401) {
      return 'Sesión no válida o expirada. Inicie sesión de nuevo para consultar las liberaciones.';
    }
    if (http === 403) {
      return 'Su perfil no tiene acceso a las liberaciones y propuestas presupuestarias.';
    }
    if (http === 503) {
      return 'La base de datos de liberaciones no está disponible en este momento.';
    }
    if (http === 0) {
      return 'No se pudo contactar con el servidor. Compruebe la conexión.';
    }
    if (codigo || mensaje) {
      return (codigo ? '[' + codigo + '] ' : '') + (mensaje || 'La operación no se completó.');
    }
    return 'La operación no se completó (HTTP ' + http + ').';
  }

  /* ------------------------------------------------------------- peticiones */
  function periodoDeUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      return String(params.get('periodo') || '').trim();
    } catch (e) {
      return '';
    }
  }

  function conPeriodo(ruta, extra) {
    var partes = [];
    if (estado.periodo) {
      partes.push('periodo=' + encodeURIComponent(estado.periodo));
    }
    if (extra) { partes.push(extra); }
    return ruta + (partes.length ? '?' + partes.join('&') : '');
  }

  /* --------------------------------------------------------------- pintado */
  function pintarResumen(resumen) {
    var host = $('liber-resumen');
    if (!host) { return; }
    limpiar(host);
    var datos = resumen && typeof resumen === 'object' ? resumen : {};
    var filas = [
      ['Pendientes de Finanzas', String(numero(datos.pendientes)), 'warn'],
      ['Aprobadas', String(numero(datos.aprobadas)), 'ok'],
      ['Monto aprobado', formatearMonto(datos.monto_aprobado), 'ok'],
      ['Monto pendiente', formatearMonto(datos.monto_pendiente), 'warn'],
      ['Capacidad aprobada', formatearFte(datos.fte_aprobado), 'info']
    ];
    filas.forEach(function (fila) {
      var tarjeta = crear('div', 'amp-kpi ' + fila[2]);
      tarjeta.appendChild(crear('div', 'v', fila[1]));
      tarjeta.appendChild(crear('div', 'l', fila[0]));
      host.appendChild(tarjeta);
    });
    host.removeAttribute('aria-busy');
  }

  function pintarUmbral(valor, periodo) {
    var caja = $('liber-umbral');
    if (!caja) { return; }
    limpiar(caja);
    var umbral = numero(valor);
    if (umbral > 0) {
      caja.appendChild(document.createTextNode(
        'Aprobación automática vigente: las propuestas de hasta '));
      caja.appendChild(crear('strong', '', formatearMonto(umbral)));
      caja.appendChild(document.createTextNode(
        ' se aprueban sin paso adicional por Finanzas. Por encima de ese monto decide una persona con permiso de aprobación.'));
    } else {
      caja.appendChild(crear('strong', '', 'Umbral en 0'));
      caja.appendChild(document.createTextNode(
        ': Finanzas decide cada propuesta; no hay aprobación automática.'));
    }
    if (periodo) {
      caja.appendChild(document.createTextNode(' Periodo consultado: '));
      caja.appendChild(crear('strong', '', texto(periodo)));
      caja.appendChild(document.createTextNode('.'));
    }
  }

  function celda(contenido, clase) {
    var nodo = crear('td', clase || '');
    nodo.textContent = texto(contenido, '—');
    return nodo;
  }

  function celdaEstado(propuesta) {
    var nodo = crear('td', '');
    var valor = propuesta.estado;
    var insignia = crear('span', 'fin-badge ' + claseEstado(valor),
                         etiquetaEstado(valor));
    nodo.appendChild(insignia);
    var liberacion = texto(propuesta.liberacion_estado, '');
    if (liberacion && liberacion !== valor) {
      nodo.appendChild(document.createTextNode(' '));
      nodo.appendChild(crear('span', 'fin-badge ' + claseEstado(liberacion),
                             'Liberación: ' + etiquetaEstado(liberacion)));
    }
    return nodo;
  }

  function filaVacia(columnas, mensaje) {
    var fila = document.createElement('tr');
    var nodo = crear('td', '', mensaje);
    nodo.colSpan = columnas;
    fila.appendChild(nodo);
    return fila;
  }

  function botonAccion(id, accion, etiqueta) {
    var boton = crear('button', 'fin-btn', etiqueta);
    boton.type = 'button';
    boton.setAttribute('data-liber-id', String(id));
    boton.setAttribute('data-liber-accion', accion);
    boton.setAttribute('aria-label', etiqueta + ' la propuesta presupuestaria ' + id);
    return boton;
  }

  function pintarPropuestas(lista) {
    var cuerpo = $('liber-propuestas');
    if (!cuerpo) { return; }
    limpiar(cuerpo);
    var propuestas = lista || [];
    if (!propuestas.length) {
      cuerpo.appendChild(filaVacia(
        10, 'No hay propuestas presupuestarias registradas para este periodo.'));
      return;
    }
    propuestas.forEach(function (propuesta) {
      var fila = document.createElement('tr');
      fila.appendChild(celda(propuesta.id));
      fila.appendChild(celda(texto(propuesta.periodo, '—')));
      fila.appendChild(celda(texto(propuesta.version, '—')));
      fila.appendChild(celda(etiquetaTipo(propuesta.tipo)));
      fila.appendChild(celda(formatearMonto(propuesta.monto, propuesta.moneda), 'num'));
      fila.appendChild(celda(formatearFte(propuesta.fte), 'num'));
      fila.appendChild(celdaEstado(propuesta));
      fila.appendChild(celda(texto(propuesta.solicitante, '—')));
      fila.appendChild(celda(fecha(propuesta.creado)));
      var acciones = crear('td', '');
      var pendiente = normalizar(propuesta.estado) === 'pendiente';
      if (estado.puedeAprobar && pendiente) {
        acciones.appendChild(botonAccion(propuesta.id, 'aprobar', 'Aprobar'));
        acciones.appendChild(document.createTextNode(' '));
        acciones.appendChild(botonAccion(propuesta.id, 'rechazar', 'Rechazar'));
      } else {
        acciones.textContent = pendiente
          ? 'Requiere permiso de aprobación'
          : '—';
      }
      fila.appendChild(acciones);
      cuerpo.appendChild(fila);
    });
  }

  function pintarLiberaciones(lista) {
    var host = $('liber-lista');
    if (!host) { return; }
    limpiar(host);
    var liberaciones = lista || [];
    if (!liberaciones.length) {
      host.appendChild(crear('li', '', 'Sin liberaciones registradas para este periodo.'));
      return;
    }
    liberaciones.forEach(function (liberacion) {
      var item = crear('li', '');
      item.appendChild(crear('strong', '',
        texto(liberacion.periodo, '—') + ' · versión ' + texto(liberacion.version, '—')));
      item.appendChild(document.createTextNode(
        ' — ' + formatearMonto(liberacion.monto, 'DOP')
        + ' · ' + formatearFte(liberacion.fte)
        + ' · ' + etiquetaEstado(liberacion.estado)
        + (liberacion.propuesta_id ? ' · propuesta ' + String(liberacion.propuesta_id) : '')
        + (liberacion.actor ? ' · actor ' + String(liberacion.actor) : '')));
      host.appendChild(item);
    });
  }

  function marcarCargando() {
    var host = $('liber-resumen');
    if (host) { host.setAttribute('aria-busy', 'true'); }
    var cuerpo = $('liber-propuestas');
    if (cuerpo && !cuerpo.firstChild) {
      cuerpo.appendChild(filaVacia(10, 'Cargando propuestas presupuestarias…'));
    }
  }

  function enfocarTitulo() {
    var titulo = $('liberaciones-c3-titulo');
    if (titulo && typeof titulo.focus === 'function') {
      try { titulo.focus(); } catch (e) { /* la página sigue operativa */ }
    }
  }

  /* --------------------------------------------------------------- carga */
  function cargar() {
    if (estado.ocupado) { return; }
    estado.ocupado = true;
    marcarCargando();
    var pedidos = [
      peticion(conPeriodo(API + '/presupuesto/propuestas', 'limite=100')),
      peticion(conPeriodo(API + '/liberaciones', 'limite=100')),
      peticion(conPeriodo(API + '/presupuesto/resumen'))
    ];
    Promise.all(pedidos).then(function (resultados) {
      estado.ocupado = false;
      var propuestas = resultados[0];
      var liberaciones = resultados[1];
      var resumen = resultados[2];
      if (!funciono(propuestas)) {
        pintarResumen({});
        pintarPropuestas([]);
        pintarLiberaciones([]);
        anunciar(mensajeDeError(propuestas), 'bad');
        return;
      }
      var datos = propuestas.datos || {};
      var permisos = datos.permisos || {};
      estado.puedeAprobar = permisos.aprobar === true;
      estado.umbral = numero(datos.umbral);
      estado.propuestas = datos.propuestas || [];
      var resumenDatos = (funciono(resumen) && resumen.datos && resumen.datos.resumen)
        || datos.resumen || {};
      pintarResumen(resumenDatos);
      pintarUmbral(estado.umbral, texto(datos.periodo, ''));
      pintarPropuestas(estado.propuestas);
      var lista = (funciono(liberaciones) && liberaciones.datos
        && liberaciones.datos.liberaciones) || [];
      pintarLiberaciones(lista);
      if (!funciono(liberaciones)) {
        anunciar(mensajeDeError(liberaciones), 'warn');
      } else {
        anunciar('Liberaciones y propuestas actualizadas: '
          + estado.propuestas.length + ' propuesta(s), '
          + lista.length + ' liberación(es).', 'ok');
      }
      if (estado.focoPendiente) {
        estado.focoPendiente = false;
        enfocarTitulo();
      }
    }).catch(function () {
      estado.ocupado = false;
      pintarResumen({});
      anunciar('No se pudo cargar el panel de liberaciones.', 'bad');
    });
  }

  /* -------------------------------------------------------------- acciones */
  function actuar(id, accion, boton) {
    if (estado.ocupado || !id || !accion) { return; }
    if (accion === 'rechazar' && typeof window.confirm === 'function'
        && !window.confirm('¿Rechazar la propuesta presupuestaria ' + id
          + '? La liberación no se aplicará.')) {
      return;
    }
    estado.ocupado = true;
    if (boton) {
      boton.disabled = true;
      boton.setAttribute('aria-busy', 'true');
    }
    var ruta = API + '/presupuesto/propuestas/' + encodeURIComponent(id)
      + '/' + encodeURIComponent(accion);
    peticion(ruta, { metodo: 'POST', cuerpo: { comentario: '' } }).then(function (resultado) {
      estado.ocupado = false;
      if (funciono(resultado)) {
        var datos = resultado.datos || {};
        estado.focoPendiente = true;
        anunciar(texto(datos.mensaje, 'Propuesta actualizada.'), 'ok');
        cargar();
      } else {
        anunciar(mensajeDeError(resultado), 'bad');
        if (boton) {
          boton.disabled = false;
          boton.removeAttribute('aria-busy');
        }
      }
    });
  }

  function enlazarAcciones() {
    var cuerpo = $('liber-propuestas');
    if (!cuerpo) { return; }
    cuerpo.addEventListener('click', function (evento) {
      var objetivo = evento.target;
      if (!objetivo || typeof objetivo.closest !== 'function') { return; }
      var boton = objetivo.closest('button[data-liber-accion]');
      if (!boton) { return; }
      actuar(boton.getAttribute('data-liber-id'),
        boton.getAttribute('data-liber-accion'), boton);
    });
  }

  function iniciar() {
    if (estado.iniciado) { return; }
    estado.iniciado = true;
    estado.periodo = periodoDeUrl();
    enlazarAcciones();
    cargar();
    window.LIBERACIONES_C3 = { recargar: cargar };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
