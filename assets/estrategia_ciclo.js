/* Firma y publicación del plan — V6.1 · WP3/WP5 del plan 202.
 *
 * IIFE sin dependencias externas. Se carga en `gestion/cierre_estrategico.html`
 * sobre el contenedor `#ciclo-firma-publicacion` (el resto de la pantalla no se
 * toca). Consume el contrato de `rutas_estrategia_ciclo`:
 *   GET  /api/estrategia/firma/estado?periodo=
 *   POST /api/estrategia/firma/<periodo>/<version>
 *   GET  /api/estrategia/firmas
 *   POST /api/estrategia/publicar
 *   GET  /api/estrategia/publicaciones
 *   GET  /api/estrategia/publicaciones/<id>/cierre
 *   POST /api/estrategia/publicaciones/<id>/acuse
 *
 * Reglas de la capa:
 *  - Todo dato de la API se pinta con textContent (nunca HTML inline).
 *  - Todo POST envía el CSRF de doble envío (cookie `gestion_csrf` +
 *    cabecera X-CSRF-Token), igual que assets/requerimientos.js.
 *  - Los avisos viven en una región role="status" aria-live="polite"; los
 *    errores se muestran con su código y mensaje, sin dejar la pantalla colgada.
 *  - Los botones de escritura solo se habilitan con los permisos que devuelve
 *    la API (`aprobar` para firmar/publicar, `ver` para acusar).
 *  - La selección de unidades es un `select` múltiple porque la hoja de la
 *    pantalla ya estiliza los controles (no se inyecta CSS).
 */
(function () {
  'use strict';

  var SECCION = 'ciclo-firma-publicacion';
  var PERIODO_DEFECTO = '2027';
  var MSG_404 = 'El módulo de firma y publicación todavía no está publicado en este servidor.';

  var estado = {
    montado: false,
    ocupado: false,
    periodo: '',
    version: '',
    firmada: false,
    puedeAprobar: false,
    puedeVer: false,
    unidad: '',
    firmadas: [],
    pendientes: [],
    publicaciones: [],
    unidades: [],
    modo: 'worm'
  };

  var nodos = {};

  /* ------------------------------------------------------------ utilidades */
  function $(id) { return document.getElementById(id); }

  function crear(etiqueta, clase, texto) {
    var nodo = document.createElement(etiqueta);
    if (clase) { nodo.className = clase; }
    if (texto !== undefined && texto !== null) { nodo.textContent = String(texto); }
    return nodo;
  }

  function vaciar(nodo) {
    if (!nodo) { return; }
    while (nodo.firstChild) { nodo.removeChild(nodo.firstChild); }
  }

  function tokenCsrf() {
    var hallado = document.cookie.match(/(?:^|;\s*)gestion_csrf=([^;]+)/);
    return hallado ? decodeURIComponent(hallado[1]) : '';
  }

  function normalizar(valor) {
    var texto = String(valor === null || valor === undefined ? '' : valor).toLowerCase();
    if (typeof texto.normalize === 'function') {
      texto = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return texto.replace(/\s+/g, ' ').trim();
  }

  function fecha(valor) {
    if (valor === null || valor === undefined || valor === '') { return '—'; }
    var fechaObjeto = new Date(valor);
    if (isNaN(fechaObjeto.getTime())) { return String(valor); }
    try {
      return fechaObjeto.toLocaleString('es-DO', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (error) {
      return fechaObjeto.toISOString();
    }
  }

  function codigoError(respuesta) {
    if (!respuesta || typeof respuesta !== 'object') { return ''; }
    var error = respuesta.error;
    if (error && typeof error === 'object') { return String(error.codigo || ''); }
    return String(error || '');
  }

  function mensajeError(respuesta) {
    var codigo = codigoError(respuesta);
    var mensaje = respuesta && respuesta.mensaje ? String(respuesta.mensaje) : '';
    var error = respuesta && respuesta.error;
    if (error && typeof error === 'object' && error.mensaje) {
      mensaje = String(error.mensaje);
    }
    var traducciones = {
      sesion_no_valida: 'La sesión no es válida o expiró: vuelve a iniciar sesión.',
      sin_permiso: 'Tu perfil no tiene el permiso necesario para esta acción.',
      version_sin_firma: 'La versión no está firmada: fírmala antes de publicar el plan.',
      firma_electronica_no_configurada:
        'La organización activó la firma electrónica pero no la tiene configurada ' +
        '(faltan proveedor y endpoint). No se firmó.',
      firma_no_disponible: 'El motor de firma del producto no está disponible.',
      unidad_no_disponible:
        'Tu perfil no declara unidad de negocio: no se puede registrar el acuse.',
      publicacion_anulada: 'La publicación está anulada y no admite acuses.',
      no_encontrado: 'No se encontró el recurso solicitado.',
      datos_requeridos: 'Faltan datos obligatorios para la operación.',
      unidades_requeridas: 'Selecciona al menos una unidad para publicar.',
      unidades_invalidas: 'Las unidades seleccionadas no son válidas.',
      red_no_disponible: 'No se pudo conectar con el servidor. Inténtalo de nuevo.'
    };
    if (!mensaje && traducciones[codigo]) { return traducciones[codigo]; }
    return mensaje || traducciones[codigo] || 'No se pudo completar la operación.';
  }

  function api(ruta, metodo, cuerpo) {
    var opciones = {
      method: metodo || 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    };
    if (opciones.method !== 'GET' && opciones.method !== 'HEAD') {
      /* CSRF de doble envío: la cookie y la cabecera llevan el mismo valor. */
      opciones.headers['X-CSRF-Token'] = tokenCsrf();
      if (cuerpo !== undefined && cuerpo !== null) {
        opciones.headers['Content-Type'] = 'application/json';
        opciones.body = JSON.stringify(cuerpo);
      }
    }
    return fetch(ruta, opciones).then(function (respuesta) {
      return respuesta.json().catch(function () {
        if (respuesta.status === 404) {
          return { ok: false, error: 'modulo_no_disponible', mensaje: MSG_404 };
        }
        return { ok: false, error: 'respuesta_no_valida',
          mensaje: 'El servidor devolvió una respuesta no válida (' + respuesta.status + ').' };
      }).then(function (datos) {
        if (datos && typeof datos === 'object' && datos.ok === undefined
            && !respuesta.ok && datos.error === undefined) {
          datos.ok = false;
        }
        return datos || { ok: false, error: 'respuesta_no_valida' };
      });
    }).catch(function () {
      return { ok: false, error: 'red_no_disponible' };
    });
  }

  function aviso(texto, tipo) {
    if (!nodos.aviso) { return; }
    nodos.aviso.textContent = texto || '';
    nodos.aviso.className = 'msg' + (tipo ? ' ' + tipo : '');
  }

  function ocupado(valor) {
    estado.ocupado = !!valor;
    var seccion = $(SECCION);
    if (seccion) { seccion.setAttribute('aria-busy', valor ? 'true' : 'false'); }
    if (nodos.botonConsultar) { nodos.botonConsultar.disabled = !!valor; }
    if (estado.montado) { pintarBotones(); }
  }

  function boton(texto, clase, accion) {
    var elemento = crear('button', clase, texto);
    elemento.type = 'button';
    elemento.addEventListener('click', accion);
    return elemento;
  }

  /* ------------------------------------------------------------- esqueleto */
  function montar() {
    var seccion = $(SECCION);
    if (!seccion) { return false; }
    var carga = $('ciclo-firma-cargando');
    if (carga) { carga.hidden = true; }
    var contenido = crear('div');
    contenido.id = 'ciclo-firma-contenido';

    /* Barra de periodo */
    var cab = crear('div', 'cab');
    var grupoPeriodo = crear('div');
    var etiquetaPeriodo = crear('label', null, 'Periodo');
    etiquetaPeriodo.setAttribute('for', 'ciclo-periodo');
    nodos.periodo = crear('input');
    nodos.periodo.id = 'ciclo-periodo';
    nodos.periodo.type = 'text';
    nodos.periodo.value = leerPeriodoInicial();
    nodos.periodo.setAttribute('autocomplete', 'off');
    nodos.periodo.setAttribute('aria-describedby', 'ciclo-firma-ayuda');
    grupoPeriodo.appendChild(etiquetaPeriodo);
    grupoPeriodo.appendChild(nodos.periodo);
    cab.appendChild(grupoPeriodo);
    nodos.botonConsultar = boton('Consultar', 'sec', function () {
      estado.periodo = nodos.periodo.value.trim();
      cargar();
    });
    var accionesCab = crear('div', 'acciones');
    accionesCab.appendChild(nodos.botonConsultar);
    cab.appendChild(accionesCab);
    contenido.appendChild(cab);

    nodos.aviso = crear('div', 'msg');
    nodos.aviso.id = 'ciclo-aviso';
    nodos.aviso.setAttribute('role', 'status');
    nodos.aviso.setAttribute('aria-live', 'polite');
    contenido.appendChild(nodos.aviso);

    var ayuda = crear('p', 'vacio',
      'Firma la versión vigente del plan (WORM con sello de tiempo o firma ' +
      'electrónica si la organización la configuró) y publica el plan para que ' +
      'las unidades registren su acuse. Los acuses obligatorios bloquean el cierre.');
    ayuda.id = 'ciclo-firma-ayuda';
    contenido.appendChild(ayuda);

    /* Bloque de firma */
    var bloqueFirma = crear('div');
    bloqueFirma.appendChild(crear('h3', null, 'Firma de la versión'));
    nodos.estadoFirma = crear('p');
    nodos.estadoFirma.id = 'ciclo-estado-firma';
    nodos.estadoFirma.setAttribute('aria-live', 'polite');
    bloqueFirma.appendChild(nodos.estadoFirma);
    var grupoComentario = crear('div');
    var etiquetaComentario = crear('label', null, 'Comentario de firma');
    etiquetaComentario.setAttribute('for', 'ciclo-comentario-firma');
    nodos.comentarioFirma = crear('textarea');
    nodos.comentarioFirma.id = 'ciclo-comentario-firma';
    nodos.comentarioFirma.maxLength = 500;
    nodos.comentarioFirma.placeholder = 'Motivo o acta de la firma (opcional)';
    grupoComentario.appendChild(etiquetaComentario);
    grupoComentario.appendChild(nodos.comentarioFirma);
    bloqueFirma.appendChild(grupoComentario);
    var accionesFirma = crear('div', 'acciones');
    nodos.botonFirmar = boton('Firmar versión', null, firmar);
    accionesFirma.appendChild(nodos.botonFirmar);
    nodos.notaFirma = crear('span', 'vacio');
    accionesFirma.appendChild(nodos.notaFirma);
    bloqueFirma.appendChild(accionesFirma);
    contenido.appendChild(bloqueFirma);

    /* Bloque de publicación */
    var bloquePublicacion = crear('div');
    bloquePublicacion.appendChild(crear('h3', null, 'Publicación del plan'));
    nodos.notaPublicacion = crear('p', 'vacio');
    nodos.notaPublicacion.setAttribute('aria-live', 'polite');
    bloquePublicacion.appendChild(nodos.notaPublicacion);
    var grid = crear('div', 'grid');
    var grupoTitulo = crear('div');
    var etiquetaTitulo = crear('label', null, 'Título de la publicación');
    etiquetaTitulo.setAttribute('for', 'ciclo-titulo');
    nodos.titulo = crear('input');
    nodos.titulo.id = 'ciclo-titulo';
    nodos.titulo.maxLength = 200;
    nodos.titulo.placeholder = 'Publicación del plan estratégico';
    grupoTitulo.appendChild(etiquetaTitulo);
    grupoTitulo.appendChild(nodos.titulo);
    grid.appendChild(grupoTitulo);
    var grupoMensaje = crear('div');
    var etiquetaMensaje = crear('label', null, 'Mensaje para las unidades');
    etiquetaMensaje.setAttribute('for', 'ciclo-mensaje');
    nodos.mensaje = crear('textarea');
    nodos.mensaje.id = 'ciclo-mensaje';
    nodos.mensaje.maxLength = 2000;
    nodos.mensaje.placeholder = 'Mensaje que acompaña la publicación (opcional)';
    grupoMensaje.appendChild(etiquetaMensaje);
    grupoMensaje.appendChild(nodos.mensaje);
    grid.appendChild(grupoMensaje);
    bloquePublicacion.appendChild(grid);

    var conjunto = crear('fieldset');
    conjunto.appendChild(crear('legend', null, 'Unidades que reciben el plan'));
    nodos.unidades = crear('select');
    nodos.unidades.id = 'ciclo-unidades';
    nodos.unidades.multiple = true;
    nodos.unidades.size = 8;
    nodos.unidades.setAttribute('aria-describedby', 'ciclo-unidades-ayuda');
    conjunto.appendChild(nodos.unidades);
    var ayudaUnidades = crear('p', 'vacio',
      'Usa Ctrl (Cmd en Mac) para seleccionar varias. Las unidades dueñas de ' +
      'objetivos del periodo tienen acuse obligatorio; el resto es informativo y ' +
      'no bloquea el cierre.');
    ayudaUnidades.id = 'ciclo-unidades-ayuda';
    conjunto.appendChild(ayudaUnidades);
    bloquePublicacion.appendChild(conjunto);

    var accionesPublicacion = crear('div', 'acciones');
    nodos.botonPublicar = boton('Publicar plan', null, publicar);
    accionesPublicacion.appendChild(nodos.botonPublicar);
    bloquePublicacion.appendChild(accionesPublicacion);
    contenido.appendChild(bloquePublicacion);

    /* Tabla de publicaciones */
    contenido.appendChild(crear('h3', null, 'Publicaciones del periodo'));
    var envoltorio = crear('div');
    nodos.tabla = crear('table');
    nodos.tabla.setAttribute('aria-describedby', 'ciclo-publicaciones-nota');
    var leyenda = crear('caption', 'sr-only',
      'Publicaciones del plan con el estado de los acuses por unidad');
    nodos.tabla.appendChild(leyenda);
    var cabecera = crear('thead');
    var filaCabecera = crear('tr');
    ['Versión', 'Publicado por', 'Fecha', 'Acuses por unidad', 'Cierre', 'Acción']
      .forEach(function (titulo) {
        var celda = crear('th', null, titulo);
        celda.setAttribute('scope', 'col');
        filaCabecera.appendChild(celda);
      });
    cabecera.appendChild(filaCabecera);
    nodos.tabla.appendChild(cabecera);
    nodos.cuerpo = crear('tbody');
    nodos.tabla.appendChild(nodos.cuerpo);
    envoltorio.appendChild(nodos.tabla);
    contenido.appendChild(envoltorio);
    nodos.notaPublicaciones = crear('p', 'vacio');
    nodos.notaPublicaciones.id = 'ciclo-publicaciones-nota';
    contenido.appendChild(nodos.notaPublicaciones);

    nodos.cierre = crear('p', 'vacio');
    nodos.cierre.id = 'ciclo-cierre';
    nodos.cierre.setAttribute('aria-live', 'polite');
    contenido.appendChild(nodos.cierre);

    var anterior = $('ciclo-firma-contenido');
    if (anterior && anterior.parentNode) {
      anterior.parentNode.replaceChild(contenido, anterior);
    } else {
      seccion.appendChild(contenido);
    }
    estado.montado = true;
    return true;
  }

  function leerPeriodoInicial() {
    var filtro = $('filtro-periodo');
    var valor = filtro && filtro.value ? String(filtro.value).trim() : '';
    if (valor) { return valor; }
    if (estado.periodo) { return estado.periodo; }
    return PERIODO_DEFECTO;
  }

  /* --------------------------------------------------------------- lectura */
  function cargar(opciones) {
    var opcionesCarga = opciones || {};
    if (!estado.montado && !montar()) { return; }
    var periodo = (nodos.periodo.value || '').trim();
    estado.periodo = periodo;
    ocupado(true);
    aviso('Cargando estado de firma y publicaciones…', '');
    var consulta = periodo ? '?periodo=' + encodeURIComponent(periodo) : '';
    Promise.all([
      api('/api/estrategia/firma/estado' + consulta),
      api('/api/estrategia/publicaciones' + consulta)
    ]).then(function (respuestas) {
      var firmaRespuesta = respuestas[0] || {};
      var publicacionesRespuesta = respuestas[1] || {};
      if (!firmaRespuesta.ok) {
        ocupado(false);
        aviso(mensajeError(firmaRespuesta), 'err');
        return;
      }
      if (!publicacionesRespuesta.ok) {
        ocupado(false);
        aviso(mensajeError(publicacionesRespuesta), 'err');
        return;
      }
      aplicarFirma(firmaRespuesta);
      estado.publicaciones = publicacionesRespuesta.publicaciones || [];
      pintarPublicaciones();
      var mensaje = opcionesCarga.aviso || '';
      aviso(mensaje, opcionesCarga.tipo || '');
      ocupado(false);
      actualizarCierre();
    }).catch(function () {
      ocupado(false);
      aviso(mensajeError({ error: 'red_no_disponible' }), 'err');
    });
  }

  function aplicarFirma(respuesta) {
    estado.modo = respuesta.modo || 'worm';
    estado.firmadas = respuesta.firmadas || [];
    estado.pendientes = respuesta.pendientes || [];
    estado.unidades = respuesta.unidades || [];
    estado.unidad = respuesta.unidad_usuario || '';
    estado.puedeAprobar = !!(respuesta.permisos && respuesta.permisos.aprobar);
    estado.puedeVer = !!(respuesta.permisos && respuesta.permisos.ver);
    estado.version = elegirVersion(respuesta);
    estado.firmada = estaFirmada(estado.version);
    pintarEstadoFirma(respuesta);
    pintarUnidades();
    pintarBotones();
  }

  function elegirVersion(respuesta) {
    if (respuesta.version_vigente) { return String(respuesta.version_vigente); }
    if (respuesta.pendientes && respuesta.pendientes.length) {
      return String(respuesta.pendientes[0]);
    }
    if (respuesta.firmadas && respuesta.firmadas.length) {
      return String(respuesta.firmadas[0].version || '');
    }
    return '';
  }

  function estaFirmada(version) {
    if (!version) { return false; }
    var buscada = normalizar(version);
    for (var i = 0; i < estado.firmadas.length; i++) {
      if (normalizar(estado.firmadas[i].version) === buscada) { return true; }
    }
    return false;
  }

  function textoModo() {
    if (estado.modo === 'electronica') {
      return 'Firma electrónica (proveedor configurado por la organización)';
    }
    return 'WORM con sello de tiempo';
  }

  function pintarEstadoFirma(respuesta) {
    vaciar(nodos.estadoFirma);
    var version = estado.version;
    if (!version) {
      nodos.estadoFirma.appendChild(crear('span', null,
        'No hay versiones del plan registradas para el periodo ' +
        (estado.periodo || '(sin periodo)') + '.'));
    } else {
      nodos.estadoFirma.appendChild(crear('strong', null, 'Versión ' + version));
      nodos.estadoFirma.appendChild(document.createTextNode(' · '));
      nodos.estadoFirma.appendChild(crear('span', 'chip',
        estado.firmada ? 'Firmada' : 'Pendiente de firma'));
      nodos.estadoFirma.appendChild(document.createTextNode(' · Modo: ' + textoModo()));
    }
    var electronica = respuesta.firma_electronica || {};
    if (electronica.solicitada && !electronica.configurada) {
      nodos.estadoFirma.appendChild(document.createTextNode(' '));
      nodos.estadoFirma.appendChild(crear('span', 'chip',
        'Electrónica solicitada sin configurar'));
    }
    if (!estado.puedeVer) {
      nodos.estadoFirma.appendChild(document.createTextNode(' '));
      nodos.estadoFirma.appendChild(crear('span', 'chip', 'Solo lectura'));
    }
  }

  function pintarUnidades() {
    vaciar(nodos.unidades);
    var lista = estado.unidades || [];
    if (!lista.length) {
      var vacia = crear('option', null, 'Sin unidades de negocio en el catálogo');
      vacia.value = '';
      vacia.disabled = true;
      nodos.unidades.appendChild(vacia);
      return;
    }
    lista.forEach(function (unidad) {
      var codigo = String(unidad.codigo || '');
      var opcion = crear('option', null, codigo + ' · ' + (unidad.nombre || codigo));
      opcion.value = codigo;
      opcion.selected = true;
      nodos.unidades.appendChild(opcion);
    });
  }

  function pintarBotones() {
    var version = estado.version;
    if (nodos.botonFirmar) {
      nodos.botonFirmar.disabled = estado.ocupado || !estado.puedeAprobar
        || !version || estado.firmada;
    }
    if (nodos.notaFirma) {
      if (!estado.puedeAprobar) {
        nodos.notaFirma.textContent = 'Firmar exige el permiso «aprobar».';
      } else if (!version) {
        nodos.notaFirma.textContent = 'No hay versión para firmar en el periodo.';
      } else if (estado.firmada) {
        nodos.notaFirma.textContent = 'La versión vigente ya está firmada.';
      } else {
        nodos.notaFirma.textContent = 'Se pedirá confirmación antes de firmar.';
      }
    }
    if (nodos.botonPublicar) {
      nodos.botonPublicar.disabled = estado.ocupado || !estado.puedeAprobar
        || !version || !estado.firmada;
    }
    if (nodos.notaPublicacion) {
      if (!estado.puedeAprobar) {
        nodos.notaPublicacion.textContent =
          'Publicar exige el permiso «aprobar».';
      } else if (!version) {
        nodos.notaPublicacion.textContent =
          'No hay versión del plan en el periodo: no se puede publicar.';
      } else if (!estado.firmada) {
        nodos.notaPublicacion.textContent =
          'La versión ' + version + ' no está firmada: fírmala antes de publicar.';
      } else {
        nodos.notaPublicacion.textContent =
          'La versión ' + version + ' está firmada y se puede publicar.';
      }
    }
  }

  /* ----------------------------------------------------------- publicaciones */
  function usuariosAcuse(acuse) {
    if (!estado.unidad) { return false; }
    var buscada = normalizar(estado.unidad);
    var datos = acuse.datos && typeof acuse.datos === 'object' ? acuse.datos : {};
    return normalizar(acuse.unidad) === buscada
      || normalizar(datos.unidad_nombre) === buscada;
  }

  function acuseDelUsuario(publicacion) {
    var acuses = publicacion.acuses || [];
    for (var i = 0; i < acuses.length; i++) {
      if (usuariosAcuse(acuses[i])) { return acuses[i]; }
    }
    return null;
  }

  function pendientesObligatorios(publicacion) {
    var total = 0;
    (publicacion.acuses || []).forEach(function (acuse) {
      if (acuse.tipo === 'obligatorio' && acuse.estado === 'pendiente') { total += 1; }
    });
    return total;
  }

  function celdaAcuses(publicacion) {
    var celda = crear('td');
    var acuses = publicacion.acuses || [];
    if (!acuses.length) {
      celda.textContent = 'Sin acuses';
      return celda;
    }
    var lista = crear('ul');
    lista.className = 'vacio';
    acuses.forEach(function (acuse) {
      var datos = acuse.datos && typeof acuse.datos === 'object' ? acuse.datos : {};
      var nombre = datos.unidad_nombre || acuse.unidad || '—';
      var texto = nombre + ' · ' + (acuse.tipo || 'informativo') + ' · '
        + (acuse.estado || 'pendiente');
      var elemento = crear('li', null, texto);
      if (acuse.estado === 'acusado') {
        elemento.appendChild(document.createTextNode(' (' + fecha(acuse.fecha) + ')'));
      }
      lista.appendChild(elemento);
    });
    celda.appendChild(lista);
    return celda;
  }

  function celdaCierre(publicacion) {
    var celda = crear('td');
    var obligatorios = pendientesObligatorios(publicacion);
    var informativos = 0;
    (publicacion.acuses || []).forEach(function (acuse) {
      if (acuse.tipo === 'informativo' && acuse.estado === 'pendiente') {
        informativos += 1;
      }
    });
    if (publicacion.estado === 'anulada') {
      celda.appendChild(crear('span', 'chip', 'Anulada'));
    } else if (obligatorios > 0) {
      celda.appendChild(crear('span', 'chip', 'Bloqueado (' + obligatorios + ')'));
    } else {
      celda.appendChild(crear('span', 'chip', 'Sin obligatorios pendientes'));
    }
    if (informativos > 0) {
      celda.appendChild(document.createTextNode(' ' + informativos + ' informativo(s)'));
    }
    return celda;
  }

  function celdaAccion(publicacion) {
    var celda = crear('td');
    var acuse = acuseDelUsuario(publicacion);
    if (publicacion.estado !== 'anulada' && estado.puedeVer && estado.unidad) {
      if (!acuse) {
        celda.appendChild(boton('Acusar', 'fila-accion', function () {
          acusar(publicacion);
        }));
      } else if (acuse.estado === 'acusado') {
        celda.appendChild(crear('span', 'chip', 'Acusado'));
      } else {
        celda.appendChild(boton('Acusar', 'fila-accion', function () {
          acusar(publicacion);
        }));
        if (acuse.tipo === 'informativo') {
          celda.appendChild(document.createTextNode(' (opcional)'));
        }
      }
    }
    celda.appendChild(document.createTextNode(' '));
    celda.appendChild(boton('Ver cierre', 'fila-accion', function () {
      verCierre(publicacion);
    }));
    return celda;
  }

  function pintarPublicaciones() {
    vaciar(nodos.cuerpo);
    var publicaciones = estado.publicaciones || [];
    if (!publicaciones.length) {
      var fila = crear('tr');
      var celda = crear('td', null, 'Sin publicaciones para el periodo.');
      celda.setAttribute('colspan', '6');
      fila.appendChild(celda);
      nodos.cuerpo.appendChild(fila);
      nodos.notaPublicaciones.textContent =
        'Cuando se publique una versión firmada, aquí aparecerán sus acuses por unidad.';
      return;
    }
    publicaciones.forEach(function (publicacion) {
      var fila = crear('tr');
      fila.appendChild(crear('td', null, publicacion.version || '—'));
      fila.appendChild(crear('td', null, publicacion.publicado_por || '—'));
      fila.appendChild(crear('td', null, fecha(publicacion.publicado_en)));
      fila.appendChild(celdaAcuses(publicacion));
      fila.appendChild(celdaCierre(publicacion));
      fila.appendChild(celdaAccion(publicacion));
      nodos.cuerpo.appendChild(fila);
    });
    nodos.notaPublicaciones.textContent = 'Los acuses «obligatorio» en pendiente ' +
      'bloquean el cierre del periodo; los «informativo» no bloquean.';
  }

  /* ------------------------------------------------------------------ cierre */
  function verCierre(publicacion) {
    if (!publicacion || !publicacion.id) { return; }
    api('/api/estrategia/publicaciones/' + encodeURIComponent(publicacion.id) + '/cierre')
      .then(function (respuesta) {
        if (!respuesta.ok) {
          aviso(mensajeError(respuesta), 'err');
          return;
        }
        pintarCierre(respuesta);
      }).catch(function () {
        aviso(mensajeError({ error: 'red_no_disponible' }), 'err');
      });
  }

  function actualizarCierre() {
    var publicaciones = estado.publicaciones || [];
    if (!publicaciones.length) {
      nodos.cierre.textContent = 'Cierre del periodo: sin publicaciones registradas.';
      return;
    }
    var ultima = publicaciones[0];
    api('/api/estrategia/publicaciones/' + encodeURIComponent(ultima.id) + '/cierre')
      .then(function (respuesta) {
        if (respuesta && respuesta.ok) { pintarCierre(respuesta); }
      }).catch(function () { /* el cierre es informativo: no bloquea la pantalla */ });
  }

  function pintarCierre(datos) {
    vaciar(nodos.cierre);
    var obligatorios = Number(datos.pendientes_obligatorios || 0);
    var informativos = Number(datos.informativos || 0);
    var texto = datos.bloqueado
      ? 'Cierre bloqueado: ' + obligatorios + ' acuse(s) obligatorio(s) pendiente(s) '
        + 'en el periodo ' + (datos.periodo || estado.periodo || '—') + '.'
      : 'Cierre habilitado: no quedan acuses obligatorios pendientes en el periodo '
        + (datos.periodo || estado.periodo || '—') + '.';
    nodos.cierre.appendChild(crear('strong', null, texto));
    if (informativos > 0) {
      nodos.cierre.appendChild(document.createTextNode(
        ' ' + informativos + ' acuse(s) informativo(s) pendiente(s) (no bloquean).'));
    }
    var detalle = datos.detalle || [];
    if (detalle.length) {
      var lista = crear('ul');
      lista.className = 'vacio';
      detalle.forEach(function (item) {
        lista.appendChild(crear('li', null,
          (item.unidad_nombre || item.unidad || '—') + ' · versión '
          + (item.version || '—')));
      });
      nodos.cierre.appendChild(lista);
    }
  }

  /* ---------------------------------------------------------------- acciones */
  function firmar() {
    if (estado.ocupado) { return; }
    if (!estado.puedeAprobar || !estado.version || estado.firmada) { return; }
    var version = estado.version;
    if (!window.confirm('¿Firmar y sellar la versión ' + version + ' del periodo '
        + estado.periodo + '? La firma queda registrada con tu usuario.')) {
      return;
    }
    var comentario = nodos.comentarioFirma.value.trim();
    ocupado(true);
    aviso('Firmando la versión ' + version + '…', '');
    api('/api/estrategia/firma/' + encodeURIComponent(estado.periodo) + '/'
        + encodeURIComponent(version), 'POST', { comentario: comentario })
      .then(function (respuesta) {
        ocupado(false);
        if (!respuesta.ok) {
          aviso(mensajeError(respuesta), 'err');
          return;
        }
        nodos.comentarioFirma.value = '';
        var texto = respuesta.ya_firmada
          ? 'La versión ' + version + ' ya estaba firmada.'
          : 'Versión ' + version + ' firmada y sellada.';
        cargar({ aviso: texto, tipo: 'ok' });
      }).catch(function () {
        ocupado(false);
        aviso(mensajeError({ error: 'red_no_disponible' }), 'err');
      });
  }

  function publicar() {
    if (estado.ocupado) { return; }
    if (!estado.puedeAprobar || !estado.version || !estado.firmada) { return; }
    var unidades = [];
    var opciones = nodos.unidades ? nodos.unidades.options : [];
    for (var i = 0; i < opciones.length; i++) {
      if (opciones[i].selected && opciones[i].value) { unidades.push(opciones[i].value); }
    }
    if (!unidades.length) {
      aviso('Selecciona al menos una unidad para publicar el plan.', 'err');
      nodos.unidades.focus();
      return;
    }
    if (!window.confirm('¿Publicar la versión ' + estado.version + ' para '
        + unidades.length + ' unidad(es)? Las unidades dueñas de objetivos '
        + 'tendrán acuse obligatorio.')) {
      return;
    }
    ocupado(true);
    aviso('Publicando el plan…', '');
    api('/api/estrategia/publicar', 'POST', {
      periodo: estado.periodo,
      version: estado.version,
      unidades: unidades,
      titulo: nodos.titulo.value.trim(),
      mensaje: nodos.mensaje.value.trim()
    }).then(function (respuesta) {
      ocupado(false);
      if (!respuesta.ok) {
        aviso(mensajeError(respuesta), 'err');
        return;
      }
      var registro = respuesta.publicacion || {};
      var texto = respuesta.ya_publicada
        ? 'La versión ya estaba publicada (publicación #' + (registro.id || '—') + ').'
        : 'Plan publicado (publicación #' + (registro.id || '—') + ') con '
          + ((registro.acuses || []).length) + ' acuse(s) creado(s).';
      cargar({ aviso: texto, tipo: 'ok' });
    }).catch(function () {
      ocupado(false);
      aviso(mensajeError({ error: 'red_no_disponible' }), 'err');
    });
  }

  function acusar(publicacion) {
    if (estado.ocupado) { return; }
    if (!estado.puedeVer) { return; }
    var version = publicacion.version || '—';
    if (!window.confirm('¿Registrar el acuse de recepción de la versión ' + version
        + ' en nombre de tu unidad' + (estado.unidad ? ' (' + estado.unidad + ')' : '')
        + '?')) {
      return;
    }
    ocupado(true);
    aviso('Registrando el acuse…', '');
    api('/api/estrategia/publicaciones/' + encodeURIComponent(publicacion.id) + '/acuse',
        'POST', { comentario: '' })
      .then(function (respuesta) {
        ocupado(false);
        if (!respuesta.ok) {
          aviso(mensajeError(respuesta), 'err');
          return;
        }
        cargar({
          aviso: respuesta.ya_acusado
            ? 'Tu unidad ya había acusado esta publicación.'
            : 'Acuse registrado para tu unidad.',
          tipo: 'ok'
        });
      }).catch(function () {
        ocupado(false);
        aviso(mensajeError({ error: 'red_no_disponible' }), 'err');
      });
  }

  /* ----------------------------------------------------------------- arranque */
  function iniciar() {
    var seccion = $(SECCION);
    if (!seccion) { return; }
    if (!montar()) { return; }
    nodos.periodo.addEventListener('change', function () {
      estado.periodo = nodos.periodo.value.trim();
      cargar();
    });
    cargar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
