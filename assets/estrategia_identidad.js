/* Identidad estratégica — V6.1 · WP1 del plan 202.
 *
 * Sección «Identidad estratégica» de gestion/planificacion_estrategica.html:
 * visión y misión (texto único vigente por periodo), catálogo de valores
 * (definición y comportamientos observables, o solo texto y orden en modo
 * simplificado), aprobación de la identidad e historial de versiones.
 *
 * Contrato que consume (servidor_web/rutas_estrategia_identidad.py):
 *   GET   /api/estrategia/identidad?periodo=<p>
 *   POST  /api/estrategia/identidad
 *   PATCH /api/estrategia/identidad/<id>
 *   POST  /api/estrategia/identidad/<id>/aprobar
 *   GET   /api/estrategia/identidad/historial?periodo=<p>&tipo=<t>
 *
 * Reglas de la capa:
 *  - Sin HTML inline: todo el contenido se construye con document.createElement
 *    y textContent (nunca innerHTML), así un texto de la identidad no puede
 *    inyectar marcado.
 *  - Toda escritura envía el CSRF de doble envío (cookie gestion_csrf +
 *    cabecera X-CSRF-Token), igual que assets/requerimientos.js.
 *  - El botón «Aprobar identidad» solo aparece si la API confirma el permiso
 *    `aprobar`; la edición solo con `editar`. Si la API todavía no está
 *    publicada (404) la sección informa «módulo no disponible» y no rompe la
 *    página.
 *  - Accesibilidad: th scope, caption oculto, región role="status" aria-live
 *    para el estado y foco visible (lo aporta accesibilidad.css / ui_estrategia.css).
 */
(function (window, document) {
  'use strict';
  if (window.APP_ESTRATEGIA_IDENTIDAD) { return; }

  var API = '/api/estrategia/identidad';
  var CONTENEDOR = 'identidad-estrategica';
  var MENSAJE_404 = 'Módulo no disponible: la API de identidad estratégica todavía no está publicada en este servidor.';
  var TIPOS = {
    vision: 'Visión',
    mision: 'Misión',
    proposito: 'Propósito',
    ambicion: 'Ambición',
    valor: 'Valor'
  };

  var estado = {
    iniciado: false,
    ocupado: false,
    cargado: false,
    periodo: '',
    modo: 'completo',
    vigentes: { vision: null, mision: null, proposito: null, ambicion: null, valores: [] },
    versiones: [],
    permisos: { editar: false, aprobar: false },
    error: '',
    /* Modo edición: '', 'vision', 'mision', 'valor-nuevo' o 'valor-<codigo>'. */
    edicion: '',
    /* id del elemento que debe recibir el foco tras el próximo render. */
    foco: ''
  };

  /* ------------------------------------------------------------ utilidades */
  function $(id) { return document.getElementById(id); }

  function T(cadena) {
    try {
      if (window.APP_I18N && typeof window.APP_I18N.traducir === 'function') {
        var traducido = window.APP_I18N.traducir(cadena);
        if (traducido) { return traducido; }
      }
    } catch (e) { /* sin diccionario: se usa el español */ }
    return cadena;
  }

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

  function entero(valor, porDefecto) {
    var numero = parseInt(valor, 10);
    return isFinite(numero) ? numero : (porDefecto === undefined ? 0 : porDefecto);
  }

  function fecha(valor) {
    if (valor === null || valor === undefined || valor === '') { return '—'; }
    try {
      if (window.APP_CFG && typeof window.APP_CFG.fecha === 'function') {
        var formateada = window.APP_CFG.fecha(valor, { hora: true });
        if (formateada) { return formateada; }
      }
    } catch (e) { /* formato local de reserva */ }
    try {
      var momento = new Date(valor);
      if (isNaN(momento.getTime())) { return String(valor); }
      return momento.toLocaleString('es-DO', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (e2) { return String(valor); }
  }

  function tokenCsrf() {
    var hallado = document.cookie.match(/(?:^|;\s*)gestion_csrf=([^;]+)/);
    return hallado ? decodeURIComponent(hallado[1]) : '';
  }

  /* ------------------------------------------------------------- red/API */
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

  function mensajeError(resultado) {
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
    if (http === 405) {
      return MENSAJE_404 + ' El servidor todavía no habilita la operación solicitada.';
    }
    if (http === 401) {
      return 'Sesión no válida o expirada. Inicie sesión de nuevo para gestionar la identidad estratégica.';
    }
    if (http === 403) {
      return 'Su perfil no tiene el permiso requerido para esta operación de identidad.';
    }
    if (http === 429) {
      return 'Demasiadas solicitudes seguidas. Espere un momento y vuelva a intentarlo.';
    }
    if (http === 0) {
      return 'No se pudo contactar con el servidor. Compruebe la conexión e inténtelo de nuevo.';
    }
    if (codigo || mensaje) {
      return (codigo ? '[' + codigo + '] ' : '') + (mensaje || 'La operación no se completó.');
    }
    return 'La operación no se completó (HTTP ' + http + ').';
  }

  /* ------------------------------------------------------- piezas de UI */
  function pill(etiqueta, clase) {
    return crear('span', 'ep-pill ' + (clase || 'p-info'), etiqueta);
  }

  function badgeEstado(registro) {
    var valor = texto(registro && registro.estado, '').toLowerCase();
    if (valor === 'aprobado') { return pill(T('Vigente'), 'p-ok'); }
    if (valor === 'borrador') { return pill(T('Borrador'), 'p-warn'); }
    if (valor === 'retirado') { return pill(T('Retirada'), 'p-bad'); }
    return pill(T('Sin estado'), 'p-info');
  }

  function etiquetaTipo(tipo) {
    return TIPOS[texto(tipo, '')] || texto(tipo, '—');
  }

  function nombreEstado(registro) {
    var valor = texto(registro && registro.estado, '').toLowerCase();
    if (valor === 'aprobado') { return T('Vigente'); }
    if (valor === 'borrador') { return T('Borrador'); }
    if (valor === 'retirado') { return T('Retirada'); }
    return T('Sin estado');
  }

  function metaRegistro(registro) {
    var caja = crear('div', 'ep-nota');
    if (!registro) {
      caja.textContent = T('Sin versión registrada.');
      return caja;
    }
    var partes = [];
    partes.push(nombreEstado(registro));
    partes.push(T('versión') + ' ' + entero(registro.version, 0));
    if (registro.aprobado_por) {
      partes.push(T('aprobada por') + ' ' + texto(registro.aprobado_por));
    }
    if (registro.aprobado_en) {
      partes.push(fecha(registro.aprobado_en));
    }
    if (registro.actualizado && !registro.aprobado_en) {
      partes.push(T('actualizada') + ' ' + fecha(registro.actualizado));
    }
    caja.textContent = partes.join(' · ');
    return caja;
  }

  /* -------------------------------------------------------- datos locales */
  function periodoActual() {
    var selector = $('ep-periodo');
    return selector ? texto(selector.value, '').trim() : '';
  }

  function ultimaVersion(tipo, codigo) {
    var mejor = null;
    for (var i = 0; i < estado.versiones.length; i += 1) {
      var registro = estado.versiones[i];
      if (!registro || texto(registro.tipo) !== tipo) { continue; }
      if (codigo !== undefined && codigo !== null
          && texto(registro.codigo) !== texto(codigo)) { continue; }
      if (!mejor || entero(registro.version, 0) > entero(mejor.version, 0)) {
        mejor = registro;
      }
    }
    return mejor;
  }

  function pendientesAprobacion() {
    /* Última versión de cada identidad; solo los borradores con texto. */
    var ultimas = {};
    for (var i = 0; i < estado.versiones.length; i += 1) {
      var registro = estado.versiones[i];
      if (!registro) { continue; }
      var clave = texto(registro.tipo) + '|' + texto(registro.codigo);
      var previa = ultimas[clave];
      if (!previa || entero(registro.version, 0) > entero(previa.version, 0)) {
        ultimas[clave] = registro;
      }
    }
    var lista = [];
    Object.keys(ultimas).forEach(function (clave) {
      var registro = ultimas[clave];
      if (texto(registro.estado).toLowerCase() !== 'borrador') { return; }
      if (!texto(registro.texto, '').trim()) { return; }
      lista.push(registro);
    });
    return lista;
  }

  function valoresVisibles() {
    /* Catálogo actual: la versión vigente de cada código o, si aún no se
       aprobó, su último borrador. Un código sin versión vigente ni borrador
       (retirado) no forma parte del catálogo. */
    var porCodigo = {};
    for (var i = 0; i < estado.versiones.length; i += 1) {
      var registro = estado.versiones[i];
      if (!registro || texto(registro.tipo) !== 'valor') { continue; }
      var codigo = texto(registro.codigo);
      if (!codigo) { continue; }
      var actual = porCodigo[codigo];
      if (!actual) { porCodigo[codigo] = registro; continue; }
      var vigenteActual = texto(actual.estado).toLowerCase() === 'aprobado' && actual.vigente;
      var vigenteNuevo = texto(registro.estado).toLowerCase() === 'aprobado' && registro.vigente;
      if (vigenteNuevo && !vigenteActual) { porCodigo[codigo] = registro; continue; }
      if (vigenteActual && !vigenteNuevo) { continue; }
      if (entero(registro.version, 0) > entero(actual.version, 0)) {
        porCodigo[codigo] = registro;
      }
    }
    var lista = Object.keys(porCodigo).map(function (codigo) {
      return porCodigo[codigo];
    });
    lista.sort(function (a, b) {
      var ordenA = entero(a.orden, 0);
      var ordenB = entero(b.orden, 0);
      if (ordenA !== ordenB) { return ordenA - ordenB; }
      return texto(a.codigo).localeCompare(texto(b.codigo));
    });
    return lista;
  }

  function valorPorCodigo(codigo) {
    var lista = valoresVisibles();
    for (var i = 0; i < lista.length; i += 1) {
      if (texto(lista[i].codigo) === texto(codigo)) { return lista[i]; }
    }
    return null;
  }

  /* ------------------------------------------------------ marco y avisos */
  function marco() {
    var contenedor = $(CONTENEDOR);
    if (!contenedor) { return null; }
    limpiar(contenedor);
    var tarjeta = crear('div', 'ep-card');
    var cabecera = crear('div', 'ep-card-cab');
    var izquierda = crear('div');
    var titulo = crear('h2', null, T('Identidad estratégica'));
    titulo.id = 'identidad-estrategica-titulo';
    izquierda.appendChild(titulo);
    izquierda.appendChild(crear('div', 'sub', T('Visión, misión y valores con versión vigente y aprobación por periodo.')));
    cabecera.appendChild(izquierda);
    var acciones = crear('div');
    cabecera.appendChild(acciones);
    tarjeta.appendChild(cabecera);
    var cuerpo = crear('div', 'ep-card-cuerpo');
    tarjeta.appendChild(cuerpo);
    contenedor.appendChild(tarjeta);
    var region = crear('div', 'ep-aviso');
    region.id = 'idn-estado';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    cuerpo.appendChild(region);
    return { contenedor: contenedor, tarjeta: tarjeta, acciones: acciones,
      cuerpo: cuerpo, region: region };
  }

  function avisar(mensaje, esError) {
    var region = $('idn-estado');
    if (!region) { return; }
    region.textContent = texto(mensaje, '');
    region.className = 'ep-aviso' + (esError ? ' ep-error' : '');
  }

  function enfocarPendiente() {
    if (!estado.foco) { return; }
    var objetivo = $(estado.foco);
    estado.foco = '';
    if (objetivo && typeof objetivo.focus === 'function') {
      try { objetivo.focus(); } catch (e) { /* foco no disponible */ }
    }
  }

  /* ------------------------------------------------------------ carga */
  function cargar() {
    var contenedor = $(CONTENEDOR);
    if (!contenedor) { return Promise.resolve(); }
    if (estado.ocupado) { return Promise.resolve(); }
    estado.ocupado = true;
    var periodo = periodoActual();
    var ruta = API + (periodo ? '?periodo=' + encodeURIComponent(periodo) : '');
    return peticion(ruta).then(function (resultado) {
      estado.ocupado = false;
      if (!funciono(resultado)) {
        estado.error = mensajeError(resultado);
        estado.cargado = false;
        pintarError();
        return;
      }
      var datos = resultado.datos || {};
      var permisos = datos.permisos || {};
      estado.cargado = true;
      estado.error = '';
      estado.periodo = texto(datos.periodo, periodo);
      estado.modo = texto(datos.modo, 'completo').toLowerCase() === 'simplificado'
        ? 'simplificado' : 'completo';
      estado.vigentes = datos.vigentes || { vision: null, mision: null, proposito: null, ambicion: null, valores: [] };
      estado.versiones = Array.isArray(datos.versiones) ? datos.versiones : [];
      estado.permisos = {
        editar: permisos.editar === true,
        aprobar: permisos.aprobar === true
      };
      pintar();
    }).catch(function () {
      estado.ocupado = false;
      estado.error = 'No se pudo cargar la identidad estratégica. Inténtelo de nuevo.';
      pintarError();
    });
  }

  function pintarError() {
    var partes = marco();
    if (!partes) { return; }
    partes.acciones.appendChild(pill(texto(estado.periodo, T('Periodo actual')), 'p-info'));
    avisar(estado.error, true);
    var reintentar = crear('button', 'ep-btn', T('Reintentar'));
    reintentar.type = 'button';
    reintentar.addEventListener('click', function () {
      estado.error = '';
      avisar(T('Cargando identidad estratégica…'));
      cargar();
    });
    partes.cuerpo.appendChild(reintentar);
    enfocarPendiente();
  }

  /* ------------------------------------------------------------ render */
  function pintar() {
    var partes = marco();
    if (!partes) { return; }
    if (estado.periodo) {
      partes.acciones.appendChild(pill(estado.periodo, 'p-info'));
    }
    partes.acciones.appendChild(pill(
      estado.modo === 'simplificado' ? T('Modo simplificado') : T('Modo completo'),
      'p-info'));
    var boton = botonAprobar();
    if (boton) { partes.acciones.appendChild(boton); }

    if (estado.modo === 'simplificado') {
      partes.cuerpo.appendChild(crear(
        'p', 'ep-nota',
        T('Modo simplificado: los valores usan solo su texto y su orden; la definición y los comportamientos no se solicitan.')));
    }

    partes.cuerpo.appendChild(bloqueTexto('vision'));
    partes.cuerpo.appendChild(bloqueTexto('mision'));
    partes.cuerpo.appendChild(bloqueTexto('proposito'));
    partes.cuerpo.appendChild(bloqueTexto('ambicion'));
    partes.cuerpo.appendChild(bloqueValores());
    partes.cuerpo.appendChild(bloqueHistorial());
    enfocarPendiente();
  }

  /* --------------------------------------------------- visión y misión */
  function bloqueTexto(tipo) {
    var caja = crear('div', 'ep-campo');
    var titulo = crear('h3', null, T(TIPOS[tipo] || tipo));
    caja.appendChild(titulo);
    var registro = estado.vigentes[tipo] || null;
    var ultima = ultimaVersion(tipo);
    if (!registro && ultima && texto(ultima.estado).toLowerCase() === 'borrador') {
      registro = ultima;
    }
    if (estado.edicion === tipo) {
      caja.appendChild(formularioTexto(tipo, registro));
      return caja;
    }
    var parrafo = crear('p', null, registro && texto(registro.texto)
      ? registro.texto
      : T('Sin ' + (TIPOS[tipo] || tipo).toLowerCase() + ' aprobado para este periodo.'));
    caja.appendChild(parrafo);
    if (registro) {
      var meta = metaRegistro(registro);
      meta.appendChild(document.createTextNode(' · '));
      meta.appendChild(badgeEstado(registro));
      caja.appendChild(meta);
    }
    if (estado.permisos.editar) {
      var acciones = crear('div');
      var editar = crear('button', 'ep-btn', T('Editar'));
      editar.type = 'button';
      editar.id = 'idn-editar-' + tipo;
      editar.setAttribute('aria-label', T('Editar ') + (TIPOS[tipo] || tipo).toLowerCase());
      editar.addEventListener('click', function () {
        estado.edicion = tipo;
        estado.foco = 'idn-' + tipo + '-texto';
        pintar();
      });
      acciones.appendChild(editar);
      caja.appendChild(acciones);
    }
    return caja;
  }

  function etiquetaFormulario(etiqueta, id) {
    var label = crear('label', null, etiqueta);
    label.setAttribute('for', id);
    return label;
  }

  function formularioTexto(tipo, registro) {
    var formulario = crear('div');
    var idArea = 'idn-' + tipo + '-texto';
    formulario.appendChild(etiquetaFormulario(
      T('Texto de ') + (TIPOS[tipo] || tipo).toLowerCase(), idArea));
    var area = crear('textarea', null);
    area.id = idArea;
    area.rows = 3;
    area.value = registro ? texto(registro.texto) : '';
    formulario.appendChild(area);
    formulario.appendChild(accionesFormulario(
      function () { guardarTexto(tipo, area.value); },
      function () {
        estado.edicion = '';
        estado.foco = 'idn-editar-' + tipo;
        pintar();
      }));
    return formulario;
  }

  function accionesFormulario(alGuardar, alCancelar) {
    var acciones = crear('div');
    var guardar = crear('button', 'ep-btn primary', T('Guardar borrador'));
    guardar.type = 'button';
    guardar.addEventListener('click', alGuardar);
    var cancelar = crear('button', 'ep-btn', T('Cancelar'));
    cancelar.type = 'button';
    cancelar.addEventListener('click', alCancelar);
    acciones.appendChild(guardar);
    acciones.appendChild(document.createTextNode(' '));
    acciones.appendChild(cancelar);
    return acciones;
  }

  function guardarTexto(tipo, valor) {
    var cuerpo = texto(valor).trim();
    if (!cuerpo) {
      avisar(T('El texto de ' + (TIPOS[tipo] || tipo).toLowerCase() + ' no puede estar vacío.'), true);
      return;
    }
    var ultima = ultimaVersion(tipo);
    var peticionHttp;
    if (ultima && ultima.id) {
      peticionHttp = peticion(API + '/' + encodeURIComponent(ultima.id), {
        metodo: 'PATCH',
        cuerpo: { texto: cuerpo }
      });
    } else {
      peticionHttp = peticion(API, {
        metodo: 'POST',
        cuerpo: { tipo: tipo, periodo: estado.periodo, texto: cuerpo }
      });
    }
    avisar(T('Guardando borrador…'));
    peticionHttp.then(function (resultado) {
      if (!funciono(resultado)) {
        avisar(mensajeError(resultado), true);
        return;
      }
      estado.edicion = '';
      estado.foco = 'idn-editar-' + tipo;
      return cargar().then(function () {
        avisar(T('Borrador guardado. La aprobación queda para el rol aprobador.'));
      });
    });
  }

  /* ------------------------------------------------------------ valores */
  function bloqueValores() {
    var caja = crear('div', 'ep-campo');
    var cabecera = crear('div');
    cabecera.appendChild(crear('h3', null, T('Valores')));
    if (estado.permisos.editar && estado.edicion !== 'valor-nuevo') {
      var nuevo = crear('button', 'ep-btn', T('+ Nuevo valor'));
      nuevo.type = 'button';
      nuevo.id = 'idn-nuevo-valor';
      nuevo.addEventListener('click', function () {
        estado.edicion = 'valor-nuevo';
        estado.foco = 'idn-valor-texto';
        pintar();
      });
      cabecera.appendChild(nuevo);
    }
    caja.appendChild(cabecera);
    if (estado.edicion === 'valor-nuevo') {
      caja.appendChild(formularioValor(null));
    }
    var valores = valoresVisibles();
    if (!valores.length) {
      caja.appendChild(crear('div', 'ep-vacio',
        T('Sin valores registrados para este periodo.')));
      return caja;
    }
    var scroll = crear('div', 'ep-tabla-scroll');
    var tabla = crear('table', 'ep-tab');
    var caption = crear('caption', 'sr-only', T('Valores de la identidad estratégica'));
    tabla.appendChild(caption);
    var thead = crear('thead');
    var filaCabecera = crear('tr');
    filaCabecera.appendChild(th(T('Orden'), 'col'));
    filaCabecera.appendChild(th(T('Valor'), 'col'));
    if (estado.modo === 'completo') {
      filaCabecera.appendChild(th(T('Definición'), 'col'));
      filaCabecera.appendChild(th(T('Comportamientos observables'), 'col'));
    }
    filaCabecera.appendChild(th(T('Estado'), 'col'));
    filaCabecera.appendChild(th(T('Acciones'), 'col'));
    thead.appendChild(filaCabecera);
    tabla.appendChild(thead);
    var tbody = crear('tbody');
    valores.forEach(function (registro) {
      tbody.appendChild(filaValor(registro));
    });
    tabla.appendChild(tbody);
    scroll.appendChild(tabla);
    caja.appendChild(scroll);
    return caja;
  }

  function th(etiqueta, alcance) {
    var celda = crear('th', null, etiqueta);
    celda.setAttribute('scope', alcance || 'col');
    return celda;
  }

  function listaComportamientos(registro) {
    var lista = Array.isArray(registro.comportamientos) ? registro.comportamientos : [];
    if (!lista.length) {
      return document.createTextNode('—');
    }
    var ul = crear('ul');
    lista.forEach(function (comportamiento) {
      ul.appendChild(crear('li', null, comportamiento));
    });
    return ul;
  }

  function filaValor(registro) {
    var fila = crear('tr');
    if (estado.edicion === 'valor-' + texto(registro.codigo)) {
      var celdaFormulario = crear('td');
      celdaFormulario.setAttribute('colspan', estado.modo === 'completo' ? '6' : '4');
      celdaFormulario.appendChild(formularioValor(registro));
      fila.appendChild(celdaFormulario);
      return fila;
    }
    var orden = crear('td', 'num', entero(registro.orden, 0));
    fila.appendChild(orden);
    var celdaTexto = crear('td');
    celdaTexto.appendChild(crear('span', 'cod', texto(registro.codigo, '—')));
    celdaTexto.appendChild(document.createTextNode(' '));
    celdaTexto.appendChild(document.createTextNode(texto(registro.texto, '—')));
    fila.appendChild(celdaTexto);
    if (estado.modo === 'completo') {
      fila.appendChild(crear('td', null, texto(registro.definicion, '—') || '—'));
      var celdaComportamientos = crear('td');
      celdaComportamientos.appendChild(listaComportamientos(registro));
      fila.appendChild(celdaComportamientos);
    }
    var celdaEstado = crear('td');
    celdaEstado.appendChild(badgeEstado(registro));
    fila.appendChild(celdaEstado);
    var celdaAcciones = crear('td');
    if (estado.permisos.editar) {
      var editar = crear('button', 'ep-btn', T('Editar'));
      editar.type = 'button';
      editar.id = 'idn-editar-valor-' + texto(registro.codigo);
      editar.setAttribute('aria-label', T('Editar el valor') + ' '
        + texto(registro.texto, ''));
      editar.addEventListener('click', function () {
        estado.edicion = 'valor-' + texto(registro.codigo);
        estado.foco = 'idn-valor-texto';
        pintar();
      });
      celdaAcciones.appendChild(editar);
    } else {
      celdaAcciones.textContent = '—';
    }
    fila.appendChild(celdaAcciones);
    return fila;
  }

  function formularioValor(registro) {
    var formulario = crear('div');
    var focoCancelar = registro
      ? 'idn-editar-valor-' + texto(registro.codigo)
      : 'idn-nuevo-valor';
    formulario.appendChild(etiquetaFormulario(T('Valor'), 'idn-valor-texto'));
    var entradaTexto = crear('input', null);
    entradaTexto.type = 'text';
    entradaTexto.id = 'idn-valor-texto';
    entradaTexto.maxLength = 400;
    entradaTexto.value = registro ? texto(registro.texto) : '';
    formulario.appendChild(entradaTexto);

    formulario.appendChild(etiquetaFormulario(T('Orden'), 'idn-valor-orden'));
    var entradaOrden = crear('input', null);
    entradaOrden.type = 'number';
    entradaOrden.id = 'idn-valor-orden';
    entradaOrden.min = '0';
    entradaOrden.value = registro ? String(entero(registro.orden, 0)) : '';
    formulario.appendChild(entradaOrden);

    var entradaDefinicion = null;
    var entradaComportamientos = null;
    if (estado.modo === 'completo') {
      formulario.appendChild(etiquetaFormulario(T('Definición'), 'idn-valor-definicion'));
      entradaDefinicion = crear('textarea', null);
      entradaDefinicion.id = 'idn-valor-definicion';
      entradaDefinicion.rows = 2;
      entradaDefinicion.value = registro ? texto(registro.definicion) : '';
      formulario.appendChild(entradaDefinicion);

      formulario.appendChild(etiquetaFormulario(
        T('Comportamientos observables (uno por línea)'),
        'idn-valor-comportamientos'));
      entradaComportamientos = crear('textarea', null);
      entradaComportamientos.id = 'idn-valor-comportamientos';
      entradaComportamientos.rows = 3;
      var comportamientos = (registro && Array.isArray(registro.comportamientos))
        ? registro.comportamientos : [];
      entradaComportamientos.value = comportamientos.join('\n');
      formulario.appendChild(entradaComportamientos);
    }

    formulario.appendChild(accionesFormulario(
      function () {
        guardarValor(registro, entradaTexto.value, entradaOrden.value,
          entradaDefinicion ? entradaDefinicion.value : '',
          entradaComportamientos ? entradaComportamientos.value : '');
      },
      function () {
        estado.edicion = '';
        estado.foco = focoCancelar;
        pintar();
      }));
    return formulario;
  }

  function guardarValor(registro, textoValor, ordenValor, definicion, comportamientos) {
    var cuerpoTexto = texto(textoValor).trim();
    if (!cuerpoTexto) {
      avisar(T('El valor no puede quedar sin texto.'), true);
      return;
    }
    var comportamientosLista = texto(comportamientos)
      .split(/\r?\n/)
      .map(function (linea) { return linea.trim(); })
      .filter(function (linea) { return !!linea; });
    var cuerpo = {
      tipo: 'valor',
      periodo: estado.periodo,
      texto: cuerpoTexto,
      definicion: texto(definicion).trim(),
      comportamientos: comportamientosLista
    };
    if (texto(ordenValor).trim() !== '' && isFinite(parseInt(ordenValor, 10))) {
      cuerpo.orden = entero(ordenValor, 0);
    }
    var codigo = registro ? texto(registro.codigo) : '';
    if (codigo) { cuerpo.codigo = codigo; }
    var peticionHttp;
    if (registro && registro.id) {
      peticionHttp = peticion(API + '/' + encodeURIComponent(registro.id), {
        metodo: 'PATCH',
        cuerpo: {
          texto: cuerpo.texto,
          definicion: cuerpo.definicion,
          comportamientos: cuerpo.comportamientos,
          orden: cuerpo.orden !== undefined ? cuerpo.orden : entero(registro.orden, 0)
        }
      });
    } else {
      peticionHttp = peticion(API, { metodo: 'POST', cuerpo: cuerpo });
    }
    avisar(T('Guardando valor…'));
    peticionHttp.then(function (resultado) {
      if (!funciono(resultado)) {
        avisar(mensajeError(resultado), true);
        return;
      }
      estado.edicion = '';
      estado.foco = registro
        ? 'idn-editar-valor-' + texto(registro.codigo)
        : 'idn-nuevo-valor';
      return cargar().then(function () {
        avisar(T('Valor guardado como borrador; requiere aprobación.'));
      });
    });
  }

  /* --------------------------------------------------------- historial */
  function bloqueHistorial() {
    var caja = crear('div', 'ep-campo');
    caja.appendChild(crear('h3', null, T('Historial de versiones')));
    if (!estado.versiones.length) {
      caja.appendChild(crear('div', 'ep-vacio',
        T('Sin versiones registradas: la identidad de este periodo aún no se ha capturado.')));
      return caja;
    }
    var scroll = crear('div', 'ep-tabla-scroll');
    var tabla = crear('table', 'ep-tab');
    var caption = crear('caption', 'sr-only', T('Historial de versiones de la identidad'));
    tabla.appendChild(caption);
    var thead = crear('thead');
    var filaCabecera = crear('tr');
    ['Tipo', 'Código', 'Versión', 'Estado', 'Vigente', 'Aprobado por', 'Aprobado en']
      .forEach(function (etiqueta) { filaCabecera.appendChild(th(T(etiqueta), 'col')); });
    thead.appendChild(filaCabecera);
    tabla.appendChild(thead);
    var tbody = crear('tbody');
    estado.versiones.forEach(function (registro) {
      var fila = crear('tr');
      fila.appendChild(crear('td', null, etiquetaTipo(registro.tipo)));
      fila.appendChild(crear('td', 'cod', texto(registro.codigo, '—') || '—'));
      fila.appendChild(crear('td', 'num', entero(registro.version, 0)));
      var celdaEstado = crear('td');
      celdaEstado.appendChild(badgeEstado(registro));
      fila.appendChild(celdaEstado);
      fila.appendChild(crear('td', null, registro.vigente ? T('Sí') : '—'));
      fila.appendChild(crear('td', null, texto(registro.aprobado_por, '—') || '—'));
      fila.appendChild(crear('td', null, registro.aprobado_en
        ? fecha(registro.aprobado_en) : '—'));
      tbody.appendChild(fila);
    });
    tabla.appendChild(tbody);
    scroll.appendChild(tabla);
    caja.appendChild(scroll);
    return caja;
  }

  /* --------------------------------------------------------- aprobación */
  function botonAprobar() {
    if (!estado.permisos.aprobar) { return null; }
    var pendientes = pendientesAprobacion();
    var boton = crear('button', 'ep-btn primary', T('Aprobar identidad'));
    boton.type = 'button';
    boton.id = 'idn-aprobar';
    boton.disabled = pendientes.length === 0;
    boton.title = pendientes.length
      ? T('Aprueba los borradores y deja una sola versión vigente por tipo.')
      : T('No hay borradores pendientes de aprobación.');
    boton.addEventListener('click', aprobarIdentidad);
    return boton;
  }

  function aprobarIdentidad() {
    var pendientes = pendientesAprobacion();
    if (!pendientes.length) {
      avisar(T('No hay borradores pendientes de aprobación.'));
      return;
    }
    var boton = $('idn-aprobar');
    if (boton) { boton.disabled = true; }
    avisar(T('Aprobando la identidad…'));
    var cadena = Promise.resolve();
    var errores = [];
    pendientes.forEach(function (registro) {
      cadena = cadena.then(function () {
        if (!registro.id) { return null; }
        return peticion(API + '/' + encodeURIComponent(registro.id) + '/aprobar', {
          metodo: 'POST',
          cuerpo: { comentario: '' }
        }).then(function (resultado) {
          if (!funciono(resultado)) {
            errores.push(etiquetaTipo(registro.tipo) + ' '
              + texto(registro.codigo, '') + ': ' + mensajeError(resultado));
          }
        });
      });
    });
    cadena.then(function () {
      estado.foco = 'idn-aprobar';
      return cargar().then(function () {
        if (errores.length) {
          avisar(T('No se pudo aprobar todo: ') + errores.join(' · '), true);
        } else {
          avisar(T('Identidad aprobada: queda una sola versión vigente por tipo.'));
        }
      });
    });
  }

  /* ------------------------------------------------------------- arranque */
  function iniciar() {
    if (estado.iniciado) { return; }
    var contenedor = $(CONTENEDOR);
    if (!contenedor) { return; }
    estado.iniciado = true;
    var selector = $('ep-periodo');
    if (selector) {
      selector.addEventListener('change', function () {
        estado.periodo = periodoActual();
        cargar();
      });
    }
    var partes = marco();
    if (partes) {
      avisar(T('Cargando identidad estratégica…'));
    }
    cargar();
  }

  window.APP_ESTRATEGIA_IDENTIDAD = {
    recargar: function () { return cargar(); },
    estado: function () { return estado; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})(window, document);
