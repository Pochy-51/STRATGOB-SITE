/* Desviaciones y acciones — V6.1 · WP6 del plan 202 (cierre de brechas).
 *
 * Sección «Desviaciones y acciones» de gestión/estrategia.html. IIFE sin
 * dependencias externas que consume el contrato de
 * servidor_web/rutas_estrategia_desviacion.py:
 *
 *   GET   /api/estrategia/desviaciones?periodo=&estado=&responsable=&limite=
 *   GET   /api/estrategia/desviaciones/<id>
 *   POST  /api/estrategia/desviaciones
 *   PATCH /api/estrategia/desviaciones/<id>
 *   POST  /api/estrategia/desviaciones/<id>/estado
 *   POST  /api/estrategia/desviaciones/<id>/cerrar
 *   GET   /api/estrategia/desviaciones/resumen?periodo=
 *   GET   /api/estrategia/desviaciones/bloqueos?periodo=
 *
 * Reglas de la capa:
 *  - Todo dato de la API se pinta con textContent (nunca innerHTML): no hay
 *    HTML inline ni cadenas de marcado construidas con datos del servidor.
 *  - Toda escritura envía el CSRF de doble envío (cookie gestion_csrf +
 *    cabecera X-CSRF-Token), igual que assets/requerimientos.js.
 *  - El cierre exige evidencia: el diálogo la valida antes de llamar a la API y
 *    muestra el código `evidencia_requerida` si el servidor la rechaza.
 *  - Accesibilidad: th scope="col", regiones role="status" aria-live, foco
 *    visible de la hoja compartida, diálogo con foco inicial, Escape y
 *    devolución del foco al botón que lo abrió.
 *  - Si la API todavía no está registrada (404) la sección informa «módulo no
 *    disponible» y no queda colgada; el resto de la pantalla sigue funcionando.
 */
(function () {
  'use strict';

  var BASE = '/api/estrategia/desviaciones';
  var LIMITE = 200;
  var MENSAJE_404 = 'Módulo no disponible: la API de desviaciones estratégicas todavía no está publicada en este servidor.';
  var ETIQUETAS_ESTADO = {
    abierta: 'Abierta',
    en_curso: 'En curso',
    cerrada: 'Cerrada'
  };
  var MENSAJE_CIERRE = 'El cierre exige evidencia y que la desviación tenga causa raíz, acción y responsable.';

  var estado = {
    iniciado: false,
    construido: false,
    desviaciones: [],
    resumen: {},
    bloqueos: [],
    ocupado: false,
    reintentar: false,
    editando: null,
    cerrando: null,
    focoAnterior: null
  };

  /* ------------------------------------------------------------ utilidades */
  function $(id) { return document.getElementById(id); }

  function crear(etiqueta, clase, contenido) {
    var nodo = document.createElement(etiqueta);
    if (clase) { nodo.className = clase; }
    if (contenido !== undefined && contenido !== null) {
      nodo.textContent = String(contenido);
    }
    return nodo;
  }

  function limpiar(nodo) {
    if (!nodo) { return; }
    while (nodo.firstChild) { nodo.removeChild(nodo.firstChild); }
  }

  function texto(valor, porDefecto) {
    if (valor === null || valor === undefined || valor === '') {
      return porDefecto === undefined ? '' : porDefecto;
    }
    return String(valor);
  }

  function normalizar(valor) {
    return String(valor === null || valor === undefined ? '' : valor)
      .toLowerCase();
  }

  function formatearFecha(valor) {
    var limpio = texto(valor, '');
    if (!limpio) { return '—'; }
    var partes = limpio.slice(0, 10).split('-');
    if (partes.length === 3) { return partes[2] + '/' + partes[1] + '/' + partes[0]; }
    return limpio;
  }

  function etiquetaEstado(valor) {
    var clave = normalizar(valor);
    return ETIQUETAS_ESTADO[clave] || texto(valor, '—');
  }

  /* --------------------------------------------------------------- avisos */
  function avisar(mensaje, tipo) {
    var caja = $('desv-aviso');
    if (!caja) { return; }
    caja.textContent = texto(mensaje, '');
    caja.className = 'b2-aviso' + (tipo ? ' ' + tipo : '');
    caja.hidden = !mensaje;
  }

  function avisarFormulario(mensaje) {
    var caja = $('desv-form-error');
    if (!caja) { return; }
    caja.textContent = texto(mensaje, '');
    caja.hidden = !mensaje;
  }

  function avisarDialogo(mensaje) {
    var caja = $('desv-dialogo-error');
    if (!caja) { return; }
    caja.textContent = texto(mensaje, '');
    caja.hidden = !mensaje;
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
      /* CSRF de doble envío: la cookie y la cabecera llevan el mismo valor. */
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
    if (!mensaje) { mensaje = texto(datos.mensaje, ''); }
    var http = resultado ? resultado.http : 0;
    if (http === 404) { return MENSAJE_404; }
    if (http === 401) {
      return 'Sesión no válida o expirada. Inicie sesión de nuevo para consultar las desviaciones.';
    }
    if (http === 403) { return 'Su perfil no tiene acceso al registro de desviaciones estratégicas.'; }
    if (http === 400 && codigo === 'evidencia_requerida') {
      return mensaje || 'El cierre exige evidencia; adjúntela antes de cerrar.';
    }
    if (http === 0) {
      return 'No se pudo contactar con el servidor. Compruebe la conexión e inténtelo de nuevo.';
    }
    if (codigo || mensaje) {
      return (codigo ? '[' + codigo + '] ' : '') + (mensaje || 'La operación no se completó.');
    }
    return 'La operación no se completó (HTTP ' + http + ').';
  }

  /* ----------------------------------------------------------- período base */
  function periodoActual() {
    var selector = $('b2-periodo');
    if (selector && selector.value) { return String(selector.value).trim(); }
    return '';
  }

  /* -------------------------------------------------------- construcción UI */
  function campoEtiquetado(etiqueta, control, ayuda) {
    var caja = crear('label', 'b2-campo');
    caja.appendChild(crear('span', null, etiqueta));
    caja.appendChild(control);
    if (ayuda) { caja.appendChild(crear('span', 'b2-nota', ayuda)); }
    return caja;
  }

  function selectConOpciones(id, opciones) {
    var selector = crear('select');
    selector.id = id;
    opciones.forEach(function (opcion) {
      var nodo = crear('option', null, opcion.etiqueta);
      nodo.value = opcion.valor;
      selector.appendChild(nodo);
    });
    return selector;
  }

  function entrada(id, tipo, valor) {
    var nodo = crear('input');
    nodo.id = id;
    nodo.type = tipo || 'text';
    if (valor !== undefined && valor !== null) { nodo.value = String(valor); }
    return nodo;
  }

  function areaTexto(id, filas) {
    var nodo = crear('textarea');
    nodo.id = id;
    nodo.rows = filas || 3;
    return nodo;
  }

  function boton(textoBoton, clase, alPulsar) {
    var nodo = crear('button', clase || 'b2-btn', textoBoton);
    nodo.type = 'button';
    nodo.addEventListener('click', alPulsar);
    return nodo;
  }

  function construirFiltros() {
    var caja = crear('div', 'b2-form');
    caja.id = 'desv-filtros';

    var selectorEstado = selectConOpciones('desv-filtro-estado', [
      { valor: '', etiqueta: 'Todos los estados' },
      { valor: 'abierta', etiqueta: 'Abierta' },
      { valor: 'en_curso', etiqueta: 'En curso' },
      { valor: 'cerrada', etiqueta: 'Cerrada' }
    ]);
    var responsable = entrada('desv-filtro-responsable', 'search');
    responsable.placeholder = 'Filtrar por responsable…';
    responsable.setAttribute('aria-label', 'Filtrar desviaciones por responsable');

    var recargar = boton('⟳ Recargar', 'b2-btn', function () { cargar(); });
    recargar.id = 'desv-recargar';
    recargar.title = 'Volver a leer las desviaciones del periodo';

    var nueva = boton('+ Nueva desviación', 'b2-btn primary', function () {
      abrirFormulario(null);
    });
    nueva.id = 'desv-nueva';

    caja.appendChild(campoEtiquetado('Estado', selectorEstado));
    caja.appendChild(campoEtiquetado('Responsable', responsable));
    caja.appendChild(recargar);
    caja.appendChild(nueva);
    return caja;
  }

  function construirFormulario() {
    var formulario = crear('form', 'b2-card');
    formulario.id = 'desv-form';
    formulario.hidden = true;
    formulario.setAttribute('novalidate', 'novalidate');
    formulario.setAttribute('aria-labelledby', 'desv-form-titulo');

    var cabecera = crear('div', 'b2-card-cab');
    cabecera.appendChild(crear('h2', null, 'Registrar desviación'));
    cabecera.lastChild.id = 'desv-form-titulo';
    cabecera.appendChild(crear(
      'div', 'sub',
      'La desviación queda abierta hasta que tenga causa raíz, acción, dueño y fecha de compromiso. ' +
      'El cierre se hace con evidencia desde la tabla.'));
    var cuerpo = crear('div', 'b2-card-cuerpo');

    var avisoFormulario = crear('div', 'b2-aviso error');
    avisoFormulario.id = 'desv-form-error';
    avisoFormulario.setAttribute('role', 'alert');
    avisoFormulario.hidden = true;
    cuerpo.appendChild(avisoFormulario);

    var rejilla1 = crear('div', 'b2-grid2');
    var periodo = entrada('desv-periodo', 'text', periodoActual());
    periodo.required = true;
    periodo.maxLength = 80;
    var estadoSelector = selectConOpciones('desv-estado', [
      { valor: 'abierta', etiqueta: 'Abierta' },
      { valor: 'en_curso', etiqueta: 'En curso' },
      { valor: 'cerrada', etiqueta: 'Cerrada (use el botón Cerrar)' }
    ]);
    var objetivo = entrada('desv-objetivo', 'text');
    objetivo.maxLength = 80;
    var kpi = entrada('desv-kpi', 'text');
    kpi.maxLength = 80;
    var responsable = entrada('desv-responsable', 'text');
    responsable.maxLength = 160;
    var fecha = entrada('desv-fecha', 'date');
    var tipo = entrada('desv-tipo', 'text', 'desviacion');
    tipo.maxLength = 40;
    rejilla1.appendChild(campoEtiquetado('Periodo *', periodo));
    rejilla1.appendChild(campoEtiquetado('Estado', estadoSelector));
    rejilla1.appendChild(campoEtiquetado('Objetivo (código)', objetivo));
    rejilla1.appendChild(campoEtiquetado('KPI (código)', kpi));
    rejilla1.appendChild(campoEtiquetado('Responsable / dueño', responsable));
    rejilla1.appendChild(campoEtiquetado('Fecha de compromiso', fecha));
    rejilla1.appendChild(campoEtiquetado('Tipo', tipo));
    cuerpo.appendChild(rejilla1);

    var descripcion = areaTexto('desv-descripcion', 3);
    descripcion.required = true;
    descripcion.maxLength = 4000;
    var causa = areaTexto('desv-causa', 3);
    causa.maxLength = 4000;
    var accion = areaTexto('desv-accion', 3);
    accion.maxLength = 4000;
    var impacto = areaTexto('desv-impacto', 2);
    impacto.maxLength = 2000;

    cuerpo.appendChild(campoEtiquetado('Descripción de la desviación *', descripcion));
    var rejilla2 = crear('div', 'b2-grid2');
    rejilla2.appendChild(campoEtiquetado('Causa raíz', causa));
    rejilla2.appendChild(campoEtiquetado('Acción correctiva', accion));
    cuerpo.appendChild(rejilla2);
    cuerpo.appendChild(campoEtiquetado('Impacto en el plan', impacto));

    var acciones = crear('div', 'b2-form');
    var guardar = crear('button', 'b2-btn primary', 'Guardar desviación');
    guardar.type = 'submit';
    guardar.id = 'desv-guardar';
    var cancelar = boton('Cancelar', 'b2-btn', function () { cerrarFormulario(); });
    cancelar.id = 'desv-cancelar';
    acciones.appendChild(guardar);
    acciones.appendChild(cancelar);
    cuerpo.appendChild(acciones);
    cuerpo.appendChild(crear('p', 'b2-nota', MENSAJE_CIERRE));

    formulario.appendChild(cabecera);
    formulario.appendChild(cuerpo);
    formulario.addEventListener('submit', guardarFormulario);
    return formulario;
  }

  function construirTabla() {
    var contenedor = crear('div', 'b2-scroll');
    contenedor.tabIndex = 0;
    contenedor.setAttribute('aria-label', 'Desviaciones y acciones del periodo');
    var tabla = crear('table', 'b2-tabla');
    tabla.id = 'desv-tabla';
    tabla.setAttribute('aria-label', 'Desviaciones del periodo con causa, acción y dueño');
    var cabecera = crear('thead');
    var fila = crear('tr');
    ['Objetivo / KPI', 'Descripción', 'Causa raíz', 'Acción', 'Responsable',
      'Fecha compromiso', 'Estado', 'Impacto', 'Acciones'].forEach(function (titulo) {
      var celda = crear('th', null, titulo);
      celda.setAttribute('scope', 'col');
      fila.appendChild(celda);
    });
    cabecera.appendChild(fila);
    tabla.appendChild(cabecera);
    var cuerpo = crear('tbody');
    cuerpo.id = 'desv-tabla-cuerpo';
    tabla.appendChild(cuerpo);
    contenedor.appendChild(tabla);
    return contenedor;
  }

  function construirDialogo() {
    var modal = crear('div', 'b2-nodo-modal');
    modal.id = 'desv-dialogo';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'desv-dialogo-titulo');

    var caja = crear('div', 'b2-nodo-caja');
    var cerrar = boton('×', 'b2-nodo-cerrar', function () { cerrarDialogo(); });
    cerrar.setAttribute('aria-label', 'Cerrar el diálogo de cierre');
    caja.appendChild(cerrar);
    var titulo = crear('h3', null, 'Cerrar desviación');
    titulo.id = 'desv-dialogo-titulo';
    caja.appendChild(titulo);
    caja.appendChild(crear('p', 'b2-nota', MENSAJE_CIERRE));

    var avisoDialogo = crear('div', 'b2-aviso error');
    avisoDialogo.id = 'desv-dialogo-error';
    avisoDialogo.setAttribute('role', 'alert');
    avisoDialogo.hidden = true;
    caja.appendChild(avisoDialogo);

    var evidencia = areaTexto('desv-evidencia', 4);
    evidencia.required = true;
    evidencia.maxLength = 4000;
    caja.appendChild(campoEtiquetado(
      'Evidencia del cierre *', evidencia,
      'Describa el acta, tablero o enlace que prueba que la acción se ejecutó.'));
    var comentario = areaTexto('desv-comentario-cierre', 2);
    comentario.maxLength = 1000;
    caja.appendChild(campoEtiquetado('Comentario (opcional)', comentario));

    var acciones = crear('div', 'b2-form');
    var confirmar = boton('Cerrar con evidencia', 'b2-btn primary', confirmarCierre);
    confirmar.id = 'desv-confirmar-cierre';
    var cancelar = boton('Cancelar', 'b2-btn', function () { cerrarDialogo(); });
    acciones.appendChild(confirmar);
    acciones.appendChild(cancelar);
    caja.appendChild(acciones);

    modal.appendChild(caja);
    modal.addEventListener('click', function (evento) {
      if (evento.target === modal) { cerrarDialogo(); }
    });
    document.addEventListener('keydown', function (evento) {
      if (evento.key === 'Escape' && !modal.hidden) {
        evento.preventDefault();
        cerrarDialogo();
      }
    });
    return modal;
  }

  function construir() {
    var contenedor = $('desv-app');
    if (!contenedor || estado.construido) { return; }
    var aviso = $('desv-aviso');
    if (!aviso) {
      aviso = crear('div', 'b2-aviso');
      aviso.id = 'desv-aviso';
      aviso.setAttribute('role', 'status');
      aviso.setAttribute('aria-live', 'polite');
      aviso.hidden = true;
      contenedor.insertBefore(aviso, contenedor.firstChild);
    }

    var resumen = crear('div', 'b2-chips');
    resumen.id = 'desv-resumen';
    resumen.setAttribute('aria-label', 'Resumen de desviaciones del periodo');
    contenedor.appendChild(resumen);

    var bloqueos = crear('div');
    bloqueos.id = 'desv-bloqueos';
    bloqueos.setAttribute('role', 'status');
    bloqueos.setAttribute('aria-live', 'polite');
    contenedor.appendChild(bloqueos);

    contenedor.appendChild(construirFiltros());

    var formulario = construirFormulario();
    contenedor.appendChild(formulario);
    contenedor.appendChild(construirTabla());
    contenedor.appendChild(construirDialogo());

    var filtroEstado = $('desv-filtro-estado');
    if (filtroEstado) {
      filtroEstado.addEventListener('change', function () { cargar(); });
    }
    var filtroResponsable = $('desv-filtro-responsable');
    if (filtroResponsable) {
      var temporizador = null;
      filtroResponsable.addEventListener('input', function () {
        if (temporizador) { window.clearTimeout(temporizador); }
        temporizador = window.setTimeout(function () { cargar(); }, 350);
      });
    }
    estado.construido = true;
  }

  /* ------------------------------------------------------------- pintado */
  function chip(etiqueta, valor) {
    var nodo = crear('span', 'b2-chip');
    nodo.appendChild(document.createTextNode(etiqueta + ' '));
    nodo.appendChild(crear('b', null, texto(valor, '0')));
    return nodo;
  }

  function pintarResumen(resumen) {
    var caja = $('desv-resumen');
    if (!caja) { return; }
    limpiar(caja);
    var datos = resumen && typeof resumen === 'object' ? resumen : {};
    caja.appendChild(chip('Abiertas', datos.abiertas));
    caja.appendChild(chip('En curso', datos.en_curso));
    caja.appendChild(chip('Cerradas', datos.cerradas));
    caja.appendChild(chip('Sin responsable', datos.sin_responsable));
    caja.appendChild(chip('Vencidas', datos.vencidas));
  }

  function pintarBloqueos(bloqueos) {
    var caja = $('desv-bloqueos');
    if (!caja) { return; }
    limpiar(caja);
    var lista = Array.isArray(bloqueos) ? bloqueos : [];
    var periodo = periodoActual();
    if (!periodo) { return; }
    if (!lista.length) {
      var sinBloqueo = crear('div', 'b2-aviso');
      sinBloqueo.appendChild(document.createTextNode(
        'C4 puede cerrarse: no hay desviaciones abiertas sin responsable ni vencidas en el periodo ' + periodo + '.'));
      caja.appendChild(sinBloqueo);
      return;
    }
    var aviso = crear('div', 'b2-aviso error');
    aviso.appendChild(crear(
      'strong', null,
      'C4 no puede cerrarse: ' + lista.length +
      (lista.length === 1 ? ' desviación bloqueante.' : ' desviaciones bloqueantes.')));
    var detalle = crear('ul', 'b2-nodo-lista');
    lista.forEach(function (motivo) {
      detalle.appendChild(crear('li', null, texto(motivo.mensaje, 'Desviación sin resolver.')));
    });
    aviso.appendChild(detalle);
    caja.appendChild(aviso);
  }

  function celda(valor, clase) {
    var nodo = crear('td', clase || null, texto(valor, '—'));
    return nodo;
  }

  function celdaEstado(valor) {
    var nodo = crear('td');
    var chipEstado = crear('span', 'b2-chip', etiquetaEstado(valor));
    nodo.appendChild(chipEstado);
    return nodo;
  }

  function filaDesviacion(desviacion) {
    var fila = crear('tr');
    var objetivoKpi = [];
    if (texto(desviacion.objetivo_codigo, '')) {
      objetivoKpi.push('Objetivo ' + desviacion.objetivo_codigo);
    }
    if (texto(desviacion.kpi_codigo, '')) {
      objetivoKpi.push('KPI ' + desviacion.kpi_codigo);
    }
    fila.appendChild(celda(objetivoKpi.join(' · ') || '—', 'cod'));
    fila.appendChild(celda(desviacion.descripcion));
    fila.appendChild(celda(desviacion.causa_raiz));
    fila.appendChild(celda(desviacion.accion));
    fila.appendChild(celda(desviacion.responsable));
    var fecha = celda(formatearFecha(desviacion.fecha_compromiso));
    if (desviacion.vencida) {
      fecha.appendChild(document.createTextNode(' ⚠ vencida'));
    }
    fila.appendChild(fecha);
    fila.appendChild(celdaEstado(desviacion.estado));
    fila.appendChild(celda(desviacion.impacto));

    var acciones = crear('td');
    var grupo = crear('div', 'b2-form');
    grupo.appendChild(boton('Editar', 'b2-btn sm', function () {
      abrirFormulario(desviacion);
    }));
    if (normalizar(desviacion.estado) === 'abierta') {
      grupo.appendChild(boton('Pasar a en curso', 'b2-btn sm', function () {
        cambiarEstado(desviacion.id, 'en_curso');
      }));
    }
    if (normalizar(desviacion.estado) !== 'cerrada') {
      grupo.appendChild(boton('Cerrar', 'b2-btn sm primary', function () {
        abrirDialogo(desviacion);
      }));
    }
    acciones.appendChild(grupo);
    fila.appendChild(acciones);
    return fila;
  }

  function pintarTabla(desviaciones) {
    var cuerpo = $('desv-tabla-cuerpo');
    if (!cuerpo) { return; }
    limpiar(cuerpo);
    var lista = Array.isArray(desviaciones) ? desviaciones : [];
    if (!lista.length) {
      var filaVacia = crear('tr');
      var celdaVacia = crear('td', 'b2-vacio');
      celdaVacia.colSpan = 9;
      celdaVacia.textContent = 'No hay desviaciones registradas para este periodo y filtros. Use «Nueva desviación» para registrar la primera.';
      filaVacia.appendChild(celdaVacia);
      cuerpo.appendChild(filaVacia);
      return;
    }
    lista.forEach(function (desviacion) {
      cuerpo.appendChild(filaDesviacion(desviacion));
    });
  }

  /* -------------------------------------------------------------- lectura */
  function consulta() {
    var partes = [];
    var periodo = periodoActual();
    if (periodo) { partes.push('periodo=' + encodeURIComponent(periodo)); }
    var filtroEstado = $('desv-filtro-estado');
    if (filtroEstado && filtroEstado.value) {
      partes.push('estado=' + encodeURIComponent(filtroEstado.value));
    }
    var filtroResponsable = $('desv-filtro-responsable');
    if (filtroResponsable && filtroResponsable.value.trim()) {
      partes.push('responsable=' + encodeURIComponent(filtroResponsable.value.trim()));
    }
    partes.push('limite=' + LIMITE);
    return BASE + '?' + partes.join('&');
  }

  function cargar() {
    if (estado.ocupado) { estado.reintentar = true; return; }
    estado.ocupado = true;
    avisar('Cargando desviaciones del periodo…');
    peticion(consulta()).then(function (resultado) {
      if (!funciono(resultado)) {
        estado.desviaciones = [];
        estado.resumen = {};
        estado.bloqueos = [];
        pintarTabla([]);
        pintarResumen({});
        var cajaBloqueos = $('desv-bloqueos');
        if (cajaBloqueos) { limpiar(cajaBloqueos); }
        avisar(mensajeDeError(resultado), 'error');
        return;
      }
      var datos = resultado.datos || {};
      estado.desviaciones = Array.isArray(datos.desviaciones) ? datos.desviaciones : [];
      estado.resumen = datos.resumen && typeof datos.resumen === 'object' ? datos.resumen : {};
      pintarTabla(estado.desviaciones);
      pintarResumen(estado.resumen);
      if (periodoActual()) {
        cargarBloqueos(periodoActual());
      } else {
        var caja = $('desv-bloqueos');
        if (caja) { limpiar(caja); }
      }
      avisar('Desviaciones actualizadas: ' + estado.desviaciones.length +
        (estado.desviaciones.length === 1 ? ' registro.' : ' registros.'));
    }).catch(function () {
      avisar('No se pudo actualizar la lista de desviaciones.', 'error');
    }).then(function () {
      estado.ocupado = false;
      if (estado.reintentar) {
        estado.reintentar = false;
        cargar();
      }
    });
  }

  function cargarBloqueos(periodo) {
    peticion(BASE + '/bloqueos?periodo=' + encodeURIComponent(periodo)).then(function (resultado) {
      if (!funciono(resultado)) {
        estado.bloqueos = [];
        pintarBloqueos([]);
        return;
      }
      estado.bloqueos = (resultado.datos || {}).bloqueos || [];
      pintarBloqueos(estado.bloqueos);
    });
  }

  /* ------------------------------------------------------------ formulario */
  function abrirFormulario(desviacion) {
    construir();
    var formulario = $('desv-form');
    if (!formulario) { return; }
    estado.editando = desviacion && desviacion.id ? desviacion.id : null;
    avisarFormulario('');
    $('desv-periodo').value = desviacion && desviacion.periodo
      ? desviacion.periodo : periodoActual();
    $('desv-estado').value = desviacion && desviacion.estado
      ? desviacion.estado : 'abierta';
    $('desv-objetivo').value = texto(desviacion && desviacion.objetivo_codigo, '');
    $('desv-kpi').value = texto(desviacion && desviacion.kpi_codigo, '');
    $('desv-responsable').value = texto(desviacion && desviacion.responsable, '');
    $('desv-fecha').value = texto(desviacion && desviacion.fecha_compromiso, '');
    $('desv-tipo').value = texto(desviacion && desviacion.tipo, 'desviacion');
    $('desv-descripcion').value = texto(desviacion && desviacion.descripcion, '');
    $('desv-causa').value = texto(desviacion && desviacion.causa_raiz, '');
    $('desv-accion').value = texto(desviacion && desviacion.accion, '');
    $('desv-impacto').value = texto(desviacion && desviacion.impacto, '');
    var titulo = $('desv-form-titulo');
    if (titulo) {
      titulo.textContent = estado.editando
        ? 'Editar desviación #' + estado.editando
        : 'Registrar desviación';
    }
    formulario.hidden = false;
    formulario.scrollIntoView({ block: 'nearest' });
    if ($('desv-descripcion')) { $('desv-descripcion').focus(); }
  }

  function cerrarFormulario() {
    var formulario = $('desv-form');
    if (formulario) { formulario.hidden = true; }
    estado.editando = null;
    avisarFormulario('');
  }

  function cuerpoFormulario() {
    return {
      periodo: $('desv-periodo').value.trim(),
      estado: $('desv-estado').value,
      objetivo_codigo: $('desv-objetivo').value.trim(),
      kpi_codigo: $('desv-kpi').value.trim(),
      responsable: $('desv-responsable').value.trim(),
      fecha_compromiso: $('desv-fecha').value.trim(),
      tipo: $('desv-tipo').value.trim() || 'desviacion',
      descripcion: $('desv-descripcion').value.trim(),
      causa_raiz: $('desv-causa').value.trim(),
      accion: $('desv-accion').value.trim(),
      impacto: $('desv-impacto').value.trim()
    };
  }

  function validarFormulario(cuerpo) {
    if (!cuerpo.periodo) { return 'El periodo es obligatorio.'; }
    if (!cuerpo.descripcion) { return 'La descripción de la desviación es obligatoria.'; }
    if (cuerpo.fecha_compromiso
        && !/^\d{4}-\d{2}-\d{2}$/.test(cuerpo.fecha_compromiso)) {
      return 'La fecha de compromiso debe tener el formato AAAA-MM-DD.';
    }
    if (cuerpo.estado === 'cerrada') {
      if (!cuerpo.causa_raiz || !cuerpo.accion || !cuerpo.responsable) {
        return 'Para cerrar hacen falta causa raíz, acción y responsable.';
      }
    }
    return '';
  }

  function guardarFormulario(evento) {
    if (evento) { evento.preventDefault(); }
    var cuerpo = cuerpoFormulario();
    var error = validarFormulario(cuerpo);
    if (error) {
      avisarFormulario(error);
      return;
    }
    avisarFormulario('');
    var botonGuardar = $('desv-guardar');
    if (botonGuardar) { botonGuardar.disabled = true; }
    var ruta = BASE;
    var opciones = { metodo: 'POST', cuerpo: cuerpo };
    if (estado.editando) {
      ruta = BASE + '/' + encodeURIComponent(estado.editando);
      opciones = { metodo: 'PATCH', cuerpo: cuerpo };
    }
    peticion(ruta, opciones).then(function (resultado) {
      if (botonGuardar) { botonGuardar.disabled = false; }
      if (!funciono(resultado)) {
        avisarFormulario(mensajeDeError(resultado));
        return;
      }
      var ficha = (resultado.datos || {}).desviacion || {};
      var numero = texto(ficha.id, '');
      avisar(estado.editando
        ? 'Desviación #' + numero + ' actualizada correctamente.'
        : 'Desviación #' + numero + ' registrada correctamente.');
      cerrarFormulario();
      cargar();
    });
  }

  /* ------------------------------------------------------- cambio de estado */
  function cambiarEstado(numero, destino) {
    if (!numero) { return; }
    peticion(BASE + '/' + encodeURIComponent(numero) + '/estado', {
      metodo: 'POST',
      cuerpo: { estado: destino, comentario: 'Cambio desde la sección de desviaciones' }
    }).then(function (resultado) {
      if (!funciono(resultado)) {
        avisar(mensajeDeError(resultado), 'error');
        return;
      }
      avisar('Desviación #' + numero + ' pasó a ' + etiquetaEstado(destino) + '.');
      cargar();
    });
  }

  /* --------------------------------------------------------------- cierre */
  function abrirDialogo(desviacion) {
    construir();
    var modal = $('desv-dialogo');
    if (!modal || !desviacion) { return; }
    estado.cerrando = desviacion.id;
    estado.focoAnterior = document.activeElement;
    avisarDialogo('');
    $('desv-evidencia').value = '';
    $('desv-comentario-cierre').value = '';
    modal.hidden = false;
    if ($('desv-evidencia')) { $('desv-evidencia').focus(); }
  }

  function cerrarDialogo() {
    var modal = $('desv-dialogo');
    if (modal) { modal.hidden = true; }
    estado.cerrando = null;
    if (estado.focoAnterior && typeof estado.focoAnterior.focus === 'function') {
      estado.focoAnterior.focus();
    }
    estado.focoAnterior = null;
  }

  function confirmarCierre() {
    var numero = estado.cerrando;
    if (!numero) { return; }
    var textoEvidencia = $('desv-evidencia').value.trim();
    if (!textoEvidencia) {
      avisarDialogo('El cierre exige evidencia. Describa el acta, tablero o enlace que la respalda.');
      $('desv-evidencia').focus();
      return;
    }
    avisarDialogo('');
    var confirmar = $('desv-confirmar-cierre');
    if (confirmar) { confirmar.disabled = true; }
    peticion(BASE + '/' + encodeURIComponent(numero) + '/cerrar', {
      metodo: 'POST',
      cuerpo: {
        evidencia: {
          descripcion: textoEvidencia,
          registrada_por: 'Sección Desviaciones y acciones'
        },
        comentario: $('desv-comentario-cierre').value.trim()
      }
    }).then(function (resultado) {
      if (confirmar) { confirmar.disabled = false; }
      if (!funciono(resultado)) {
        avisarDialogo(mensajeDeError(resultado));
        return;
      }
      cerrarDialogo();
      avisar('Desviación #' + numero + ' cerrada con evidencia.');
      cargar();
    });
  }

  /* ------------------------------------------------------------- arranque */
  function iniciar() {
    if (estado.iniciado) { return; }
    var seccion = $('desviaciones-estrategia');
    if (!seccion) { return; }
    estado.iniciado = true;
    construir();
    var selectorPeriodo = $('b2-periodo');
    if (selectorPeriodo) {
      selectorPeriodo.addEventListener('change', function () { cargar(); });
      /* El selector lo rellena otro script: si el valor llega después del
         arranque se recarga una sola vez para no consultar el periodo vacío. */
      window.setTimeout(function () {
        if (selectorPeriodo.value) { cargar(); }
      }, 900);
    }
    cargar();
  }

  /* API observable para pruebas y para la consola del navegador. */
  window.estrategiaDesviaciones = {
    iniciar: iniciar,
    recargar: cargar,
    abrirNueva: function () { abrirFormulario(null); }
  };

  document.addEventListener('DOMContentLoaded', iniciar);
  if (document.readyState !== 'loading') { iniciar(); }
}());
