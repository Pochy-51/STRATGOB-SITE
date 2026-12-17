/* Requerimientos de Jira — V6.1 · B7 bidireccional (pantalla de requerimientos).
 *
 * IIFE sin dependencias externas. Consume el contrato de docs/199:
 *   GET  /api/jira/estado
 *   GET  /api/jira/requerimientos?proyecto=&estado=&prioridad=&texto=&pendientes=&limite=
 *   GET  /api/jira/requerimientos/<codigo>
 *   POST /api/jira/requerimientos
 *   POST /api/jira/requerimientos/<codigo>/transicion
 *   POST /api/jira/sincronizar
 *
 * Reglas de la capa:
 *  - Todo dato de la API se escapa con window.esc/escHtml (o textContent).
 *  - Todo POST/PATCH envía el CSRF de doble envío (cookie gestion_csrf +
 *    cabecera X-CSRF-Token), igual que assets/csrf.js.
 *  - Los errores se muestran en la región role="status" con el código y el
 *    mensaje del contrato; si la API todavía no existe (404) se informa
 *    «módulo no disponible» y la pantalla no queda colgada.
 *  - La escritura real está deshabilitada: el alta y las transiciones quedan
 *    como propuestas locales para aprobación.
 */
(function () {
  'use strict';

  var BASE = '/api/jira';
  var LIMITE = 50;
  var MENSAJE_404 = 'Módulo no disponible: la API de requerimientos de Jira todavía no está publicada en este servidor.';

  var estado = {
    iniciado: false,
    codigo: '',
    requerimientos: [],
    total: 0,
    ocupado: false
  };

  /* ------------------------------------------------------------ utilidades */
  function $(id) { return document.getElementById(id); }

  function esc(valor) {
    if (typeof window.esc === 'function') { return window.esc(valor); }
    if (typeof window.escHtml === 'function') { return window.escHtml(valor); }
    return String(valor === null || valor === undefined ? '' : valor)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function texto(valor, porDefecto) {
    if (valor === null || valor === undefined || valor === '') { return porDefecto; }
    return String(valor);
  }

  function limpiar(nodo) {
    if (!nodo) { return; }
    while (nodo.firstChild) { nodo.removeChild(nodo.firstChild); }
  }

  function crear(etiqueta, clase, contenido) {
    var nodo = document.createElement(etiqueta);
    if (clase) { nodo.className = clase; }
    if (contenido !== undefined && contenido !== null) { nodo.textContent = String(contenido); }
    return nodo;
  }

  function fecha(valor) {
    if (valor === null || valor === undefined || valor === '') { return 'nunca'; }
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

  function normalizar(valor) { return String(valor === null || valor === undefined ? '' : valor).toLowerCase(); }

  function campo(objeto, nombres, porDefecto) {
    if (!objeto || typeof objeto !== 'object') { return porDefecto; }
    for (var i = 0; i < nombres.length; i++) {
      var bruto = objeto[nombres[i]];
      if (bruto !== null && bruto !== undefined && bruto !== '') { return bruto; }
    }
    return porDefecto;
  }

  function textoElemento(item) {
    if (item === null || item === undefined) { return ''; }
    if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') {
      return String(item);
    }
    if (typeof item !== 'object') { return String(item); }
    var nombres = ['titulo', 'nombre', 'texto', 'comentario', 'cuerpo', 'descripcion',
      'mensaje', 'destino', 'codigo', 'clave', 'jira_key', 'id'];
    for (var i = 0; i < nombres.length; i++) {
      var valor = item[nombres[i]];
      if (valor !== null && valor !== undefined && String(valor).trim() !== '') {
        return String(valor);
      }
    }
    var partes = [];
    Object.keys(item).forEach(function (clave) {
      var dato = item[clave];
      if ((typeof dato === 'string' || typeof dato === 'number') && String(dato).trim() !== '') {
        partes.push(clave + ': ' + dato);
      }
    });
    return partes.length ? partes.join(' · ') : '—';
  }

  function textoComentario(item) {
    if (!item || typeof item !== 'object') { return textoElemento(item); }
    var autor = texto(campo(item, ['autor', 'usuario', 'creado_por'], ''), '');
    var cuando = campo(item, ['fecha', 'creado', 'jira_created'], '');
    var cuerpo = texto(campo(item, ['cuerpo', 'texto', 'comentario', 'mensaje'], ''), '');
    var cabecera = [autor, cuando ? fecha(cuando) : ''].filter(function (x) { return x; }).join(' · ');
    if (cabecera && cuerpo) { return cabecera + ': ' + cuerpo; }
    return cabecera || cuerpo || textoElemento(item);
  }

  /* --------------------------------------------------------------- avisos */
  function aviso(mensaje, tipo) {
    var caja = $('rq-aviso');
    if (!caja) { return; }
    caja.textContent = mensaje || '';
    caja.className = 'rq-aviso' + (tipo ? ' ' + tipo : '');
  }

  function avisoAlta(mensaje, tipo) {
    var caja = $('rq-alta-aviso');
    if (!caja) { return; }
    caja.textContent = mensaje || '';
    caja.className = 'rq-aviso' + (tipo ? ' ' + tipo : '');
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
    return !!resultado && resultado.ok && !!resultado.datos && resultado.datos.ok !== false;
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
    if (http === 405) {
      return MENSAJE_404 + ' El servidor todavía no habilita la operación solicitada.';
    }
    if (http === 401) { return 'Sesión no válida o expirada. Inicie sesión de nuevo para consultar los requerimientos de Jira.'; }
    if (http === 403) { return 'Su perfil no tiene acceso a los requerimientos de Jira.'; }
    if (http === 429) { return 'Demasiadas solicitudes seguidas. Espere un momento y vuelva a intentarlo.'; }
    if (http === 0) { return 'No se pudo contactar con el servidor. Compruebe la conexión e inténtelo de nuevo.'; }
    if (codigo || mensaje) {
      return (codigo ? '[' + codigo + '] ' : '') + (mensaje || 'La operación no se completó.');
    }
    return 'La operación no se completó (HTTP ' + http + ').';
  }

  /* ----------------------------------------------------- estado del conector */
  function claseEstado(valor) {
    var v = normalizar(valor);
    if (v === 'hecho' || v === 'cerrado' || v === 'done' || v === 'finalizado') { return 'ok'; }
    if (v === 'bloqueado' || v === 'cancelado' || v === 'blocked') { return 'bad'; }
    if (v === 'en_revision' || v === 'en curso' || v === 'en_curso') { return 'warn'; }
    return 'neutro';
  }

  function clasePrioridad(valor) {
    var v = normalizar(valor);
    if (v === 'critica' || v === 'crítica' || v === 'alta' || v === 'highest' || v === 'high') { return 'bad'; }
    if (v === 'media' || v === 'medium') { return 'warn'; }
    if (v === 'baja' || v === 'low') { return 'ok'; }
    return 'neutro';
  }

  var ETIQUETAS_ESTADO = {
    'nuevo': 'Nuevo', 'nueva': 'Nueva', 'por_hacer': 'Por hacer', 'abierto': 'Abierto',
    'en_curso': 'En curso', 'en_progreso': 'En progreso', 'en_revision': 'En revisión',
    'en_pruebas': 'En pruebas', 'bloqueado': 'Bloqueado', 'hecho': 'Hecho',
    'finalizado': 'Finalizado', 'cerrado': 'Cerrado', 'cancelado': 'Cancelado'
  };

  var ETIQUETAS_PRIORIDAD = {
    'critica': 'Crítica', 'crítica': 'Crítica', 'highest': 'Crítica', 'blocker': 'Bloqueante',
    'alta': 'Alta', 'high': 'Alta', 'media': 'Media', 'medium': 'Media',
    'baja': 'Baja', 'low': 'Baja', 'lowest': 'Mínima'
  };

  function etiquetaEstado(valor) {
    var v = normalizar(valor);
    return ETIQUETAS_ESTADO[v] || texto(valor, 'sin estado');
  }

  function etiquetaPrioridad(valor) {
    var v = normalizar(valor);
    return ETIQUETAS_PRIORIDAD[v] || texto(valor, '—');
  }

  function pintarConectorApagado(resultado) {
    var chip = $('rq-chip-conector');
    if (chip) { chip.className = 'rq-chip bad'; chip.textContent = 'Conector apagado'; }
    var resumen = $('rq-conector-resumen');
    if (resumen) { resumen.textContent = 'El conector Jira no está disponible en este entorno.'; }
    var definido = $('rq-estado-definido');
    if (definido) { definido.textContent = 'Sin configurar'; }
    var destino = $('rq-estado-destino');
    if (destino) { destino.textContent = '—'; }
    var modo = $('rq-estado-modo');
    if (modo) { modo.textContent = 'Deshabilitada'; }
    var outbox = $('rq-estado-outbox');
    if (outbox) { outbox.textContent = '—'; }
    var ultima = $('rq-estado-ultima');
    if (ultima) { ultima.textContent = '—'; }
    var nota = $('rq-nota-conector');
    if (nota) {
      nota.textContent = 'No se pudo consultar el diagnóstico del conector: ' + mensajeDeError(resultado)
        + ' La pantalla sigue en modo informativo y no se envía nada a Jira.';
    }
  }

  function cargarConector() {
    peticion(BASE + '/estado').then(function (resultado) {
      if (!funciono(resultado)) {
        pintarConectorApagado(resultado);
        return;
      }
      var datos = resultado.datos || {};
      var conector = datos.conector || {};
      var outbox = datos.outbox || {};
      var definido = conector.definido === true;
      var modo = normalizar(campo(conector, ['modo_escritura', 'modo'], ''));
      var escrituraReal = (modo === 'real' || modo === 'habilitada' || modo === 'on' || modo === '1');

      var chip = $('rq-chip-conector');
      if (chip) {
        if (!definido) { chip.className = 'rq-chip bad'; chip.textContent = 'Conector apagado'; }
        else if (escrituraReal) { chip.className = 'rq-chip ok'; chip.textContent = 'Conectado · escritura real'; }
        else { chip.className = 'rq-chip warn'; chip.textContent = 'Conectado · escritura deshabilitada'; }
      }

      var resumen = $('rq-conector-resumen');
      if (resumen) {
        resumen.textContent = definido
          ? 'Conector Jira configurado. El diagnóstico es informativo: el token nunca se expone al navegador.'
          : 'El conector Jira no está configurado (sin URL ni credenciales). La bandeja trabaja solo con datos locales.';
      }

      var definidoEl = $('rq-estado-definido');
      if (definidoEl) { definidoEl.textContent = definido ? 'Configurado' : 'Apagado'; }

      var destinoEl = $('rq-estado-destino');
      if (destinoEl) {
        var partes = [];
        var url = texto(campo(conector, ['url'], ''), '');
        var proyecto = texto(campo(conector, ['proyecto'], ''), '');
        var version = texto(campo(conector, ['api_version'], ''), '');
        if (url) { partes.push(url); }
        if (proyecto) { partes.push('proyecto ' + proyecto); }
        if (version) { partes.push('API v' + version); }
        destinoEl.textContent = partes.length ? partes.join(' · ') : '—';
      }

      var modoEl = $('rq-estado-modo');
      if (modoEl) {
        var etiquetaModo = 'deshabilitada';
        if (modo === 'real') { etiquetaModo = 'real'; }
        else if (modo === 'simulado' || modo === 'simulation') { etiquetaModo = 'simulado (sin red)'; }
        else if (modo) { etiquetaModo = modo; }
        modoEl.textContent = etiquetaModo;
      }

      var outboxEl = $('rq-estado-outbox');
      if (outboxEl) {
        var pendientes = campo(outbox, ['pendientes', 'pendiente'], null);
        var errores = campo(outbox, ['errores', 'fallidos', 'con_error'], null);
        var piezas = [];
        if (pendientes !== null) { piezas.push('pendientes: ' + pendientes); }
        if (errores !== null) { piezas.push('errores: ' + errores); }
        outboxEl.textContent = piezas.length ? piezas.join(' · ') : '—';
      }

      var ultimaEl = $('rq-estado-ultima');
      if (ultimaEl) { ultimaEl.textContent = fecha(datos.ultima_sincronizacion); }

      var notaEl = $('rq-nota-conector');
      if (notaEl) {
        notaEl.textContent = definido
          ? 'Modo de escritura: ' + (modo || 'no declarado') + '. Sin «real» + autorización explícita, ningún cambio sale del aplicativo.'
          : 'El conector está apagado a propósito: sin APP_JIRA_URL el cliente devuelve «no_configurado» y la pantalla muestra el modo informativo.';
      }
    });
  }

  /* ------------------------------------------------------------- filtros */
  function consultaFiltros() {
    var partes = [];
    var proyecto = $('rq-f-proyecto') ? $('rq-f-proyecto').value.trim() : '';
    var estadoSel = $('rq-f-estado') ? $('rq-f-estado').value : '';
    var prioridad = $('rq-f-prioridad') ? $('rq-f-prioridad').value : '';
    var busqueda = $('rq-f-texto') ? $('rq-f-texto').value.trim() : '';
    var pendientes = $('rq-f-pendientes') && $('rq-f-pendientes').checked;
    if (proyecto) { partes.push('proyecto=' + encodeURIComponent(proyecto)); }
    if (estadoSel) { partes.push('estado=' + encodeURIComponent(estadoSel)); }
    if (prioridad) { partes.push('prioridad=' + encodeURIComponent(prioridad)); }
    if (busqueda) { partes.push('texto=' + encodeURIComponent(busqueda)); }
    if (pendientes) { partes.push('pendientes=1'); }
    partes.push('limite=' + LIMITE);
    return partes.join('&');
  }

  function filaVacia(mensaje) {
    var cuerpo = $('rq-tabla-cuerpo');
    if (!cuerpo) { return; }
    limpiar(cuerpo);
    var fila = document.createElement('tr');
    var celda = crear('td', 'rq-sin-datos', mensaje);
    celda.colSpan = 10;
    fila.appendChild(celda);
    cuerpo.appendChild(fila);
  }

  function celdaTexto(fila, valor, clase) {
    var celda = crear('td', clase || '', valor);
    fila.appendChild(celda);
    return celda;
  }

  function celdaChip(fila, valor, clase) {
    var celda = document.createElement('td');
    var chip = crear('span', 'rq-chip ' + clase, valor);
    celda.appendChild(chip);
    fila.appendChild(celda);
    return celda;
  }

  function pintarTabla(mensajeVacio) {
    var cuerpo = $('rq-tabla-cuerpo');
    if (!cuerpo) { return; }
    var lista = estado.requerimientos || [];
    if (!lista.length) {
      filaVacia(mensajeVacio
        || 'No hay requerimientos que cumplan los filtros. Ajusta los filtros o registra una propuesta local.');
      return;
    }
    limpiar(cuerpo);
    lista.forEach(function (req) {
      var codigo = texto(campo(req, ['codigo', 'codigo_requerimiento', 'id'], ''), '—');
      var fila = document.createElement('tr');
      celdaTexto(fila, codigo, 'rq-codigo');
      celdaTexto(fila, texto(campo(req, ['jira_key', 'clave_jira', 'clave'], ''), '—'));
      celdaTexto(fila, texto(campo(req, ['titulo', 'asunto'], ''), '—'));
      celdaTexto(fila, texto(campo(req, ['proyecto', 'proyecto_codigo'], ''), '—'));
      celdaChip(fila, etiquetaEstado(campo(req, ['estado'], '')), claseEstado(campo(req, ['estado'], '')));
      celdaChip(fila, etiquetaPrioridad(campo(req, ['prioridad', 'prioridad_jira'], '')), clasePrioridad(campo(req, ['prioridad'], '')));
      celdaTexto(fila, texto(campo(req, ['responsable', 'asignado', 'responsable_nombre'], ''), '—'));
      celdaTexto(fila, texto(campo(req, ['puntos', 'story_points', 'estimacion'], ''), '—'), 'rq-num');
      var pendiente = campo(req, ['pendiente_envio', 'pendiente_de_envio'], false);
      celdaChip(fila, pendiente === true || pendiente === 1 || pendiente === '1' ? 'Sí' : 'No',
        pendiente === true || pendiente === 1 || pendiente === '1' ? 'warn' : 'neutro');

      var acciones = document.createElement('td');
      var boton = crear('button', 'rq-btn', 'Abrir ficha');
      boton.type = 'button';
      boton.setAttribute('aria-label', 'Abrir ficha del requerimiento ' + codigo);
      boton.addEventListener('click', function () { abrir(codigo); });
      acciones.appendChild(boton);
      fila.appendChild(acciones);

      cuerpo.appendChild(fila);
    });
  }

  function cargarRequerimientos(silencioso) {
    if (estado.ocupado) { return; }
    estado.ocupado = true;
    if (!silencioso) { aviso('Cargando requerimientos…', ''); }
    var resumen = $('rq-tabla-resumen');
    if (resumen) { resumen.textContent = 'Consultando la API de Jira…'; }
    var ruta = BASE + '/requerimientos?' + consultaFiltros();
    peticion(ruta).then(function (resultado) {
      estado.ocupado = false;
      if (!funciono(resultado)) {
        estado.requerimientos = [];
        estado.total = 0;
        pintarTabla('No se pudieron cargar los requerimientos. ' + mensajeDeError(resultado));
        if (resumen) { resumen.textContent = 'Sin datos disponibles.'; }
        if (!silencioso) { aviso(mensajeDeError(resultado), 'error'); }
        return;
      }
      var datos = resultado.datos || {};
      estado.requerimientos = Array.isArray(datos.requerimientos) ? datos.requerimientos : [];
      estado.total = typeof datos.total === 'number' ? datos.total : estado.requerimientos.length;
      pintarTabla();
      if (resumen) {
        resumen.textContent = estado.total + ' requerimiento(s) · mostrando ' + estado.requerimientos.length;
      }
      if (!silencioso) {
        aviso('Requerimientos cargados: ' + estado.total + '. La escritura real en Jira sigue deshabilitada.', '');
      }
    });
  }

  /* --------------------------------------------------------------- ficha */
  function pintarLista(id, elementos, transformar, vacio) {
    var lista = $(id);
    if (!lista) { return; }
    limpiar(lista);
    var items = [];
    if (Array.isArray(elementos)) {
      items = elementos;
    } else if (elementos !== null && elementos !== undefined && elementos !== '') {
      items = String(elementos).split(/\r?\n/).filter(function (linea) { return linea.trim() !== ''; });
    }
    if (!items.length) {
      var vacia = crear('li', 'rq-lista-vacia', vacio);
      lista.appendChild(vacia);
      return;
    }
    items.forEach(function (item) {
      var salida = transformar(item);
      if (salida === null || salida === undefined || salida === '') { return; }
      lista.appendChild(crear('li', '', salida));
    });
    if (!lista.children.length) {
      lista.appendChild(crear('li', 'rq-lista-vacia', vacio));
    }
  }

  function pintarTransiciones(transiciones) {
    var caja = $('rq-ficha-transiciones');
    if (!caja) { return; }
    limpiar(caja);
    var lista = Array.isArray(transiciones) ? transiciones : [];
    if (!lista.length) {
      caja.appendChild(crear('p', 'rq-nota', 'Sin transiciones disponibles en el flujo actual.'));
      return;
    }
    lista.forEach(function (transicion) {
      var nombre = textoElemento(transicion);
      if (!nombre || nombre === '—') { return; }
      var id = texto(campo(transicion, ['id', 'transicion', 'nombre', 'name', 'destino'], nombre), nombre);
      var boton = crear('button', 'rq-btn', nombre);
      boton.type = 'button';
      boton.setAttribute('aria-label', 'Solicitar transición ' + nombre + ' (queda encolada para aprobación)');
      boton.addEventListener('click', function () { solicitarTransicion(id, nombre, boton); });
      caja.appendChild(boton);
    });
    if (!caja.children.length) {
      caja.appendChild(crear('p', 'rq-nota', 'Sin transiciones disponibles en el flujo actual.'));
    }
  }

  function pintarFicha(requerimiento, vinculos, comentarios, transiciones) {
    if (!requerimiento || typeof requerimiento !== 'object') { return; }
    var vacia = $('rq-ficha-vacia');
    var detalle = $('rq-ficha-detalle');
    if (vacia) { vacia.hidden = true; }
    if (detalle) { detalle.hidden = false; }

    var titulo = texto(campo(requerimiento, ['titulo', 'asunto'], ''), 'Sin título');
    var tituloEl = $('rq-ficha-titulo');
    if (tituloEl) { tituloEl.textContent = titulo; }

    var estados = etiquetaEstado(campo(requerimiento, ['estado'], ''));
    var prioridad = etiquetaPrioridad(campo(requerimiento, ['prioridad', 'prioridad_jira'], ''));
    var metaEl = $('rq-ficha-meta');
    if (metaEl) {
      var piezas = [
        '<span class="rq-chip ' + esc(claseEstado(estados)) + '">' + esc(estados) + '</span>',
        '<span class="rq-chip ' + esc(clasePrioridad(prioridad)) + '">prioridad ' + esc(prioridad) + '</span>'
      ];
      var jiraKey = texto(campo(requerimiento, ['jira_key', 'clave_jira'], ''), '');
      if (jiraKey) { piezas.push('<span class="rq-chip neutro">Jira ' + esc(jiraKey) + '</span>'); }
      var proyecto = texto(campo(requerimiento, ['proyecto'], ''), '');
      if (proyecto) { piezas.push('<span class="rq-chip neutro">' + esc(proyecto) + '</span>'); }
      var responsable = texto(campo(requerimiento, ['responsable', 'asignado'], ''), '');
      if (responsable) { piezas.push('<span class="rq-chip neutro">' + esc(responsable) + '</span>'); }
      metaEl.innerHTML = piezas.join(' ');
    }

    var descripcionEl = $('rq-ficha-descripcion');
    if (descripcionEl) {
      descripcionEl.textContent = texto(campo(requerimiento, ['descripcion', 'detalle'], ''), 'Sin descripción registrada.');
    }

    var criterios = campo(requerimiento, ['criterios_aceptacion', 'criterios', 'criterios_de_aceptacion'], '');
    pintarLista('rq-ficha-criterios', criterios, textoElemento, 'Sin criterios registrados.');
    pintarLista('rq-ficha-vinculos', vinculos, textoElemento, 'Sin vínculos.');
    pintarLista('rq-ficha-comentarios', comentarios, textoComentario, 'Sin comentarios.');

    var notaEl = $('rq-ficha-nota');
    if (notaEl) {
      var pendiente = campo(requerimiento, ['pendiente_envio', 'pendiente_de_envio'], false);
      notaEl.textContent = (pendiente === true || pendiente === 1 || pendiente === '1')
        ? 'Este requerimiento tiene cambios pendientes de envío. La escritura real está deshabilitada: el envío queda a la espera de aprobación.'
        : 'La escritura real está deshabilitada: las transiciones quedan encoladas para aprobación.';
    }

    pintarTransiciones(transiciones);
  }

  function mostrarFichaVacia() {
    var vacia = $('rq-ficha-vacia');
    var detalle = $('rq-ficha-detalle');
    if (vacia) { vacia.hidden = false; }
    if (detalle) { detalle.hidden = true; }
  }

  function abrir(codigo, silencioso) {
    var referencia = texto(codigo, '');
    if (!referencia) {
      aviso('No se indicó el requerimiento que se quiere abrir.', 'error');
      return;
    }
    estado.codigo = referencia;
    var sub = $('rq-ficha-sub');
    if (sub) { sub.textContent = 'Cargando la ficha de ' + referencia + '…'; }
    peticion(BASE + '/requerimientos/' + encodeURIComponent(referencia)).then(function (resultado) {
      if (!funciono(resultado)) {
        mostrarFichaVacia();
        if (sub) { sub.textContent = 'No se pudo cargar la ficha.'; }
        if (!silencioso) { aviso(mensajeDeError(resultado), 'error'); }
        return;
      }
      var datos = resultado.datos || {};
      var requerimiento = datos.requerimiento || null;
      if (!requerimiento) {
        mostrarFichaVacia();
        if (sub) { sub.textContent = 'La ficha llegó vacía.'; }
        if (!silencioso) { aviso('La API no devolvió el requerimiento solicitado.', 'error'); }
        return;
      }
      if (sub) { sub.textContent = 'Detalle del requerimiento seleccionado.'; }
      pintarFicha(requerimiento, datos.vinculos, datos.comentarios, datos.transiciones);
      if (!silencioso) {
        aviso('Ficha cargada: ' + texto(campo(requerimiento, ['codigo'], referencia), referencia) + '.', '');
      }
    });
  }

  /* ---------------------------------------------------------- transiciones */
  function solicitarTransicion(id, nombre, boton) {
    if (!estado.codigo) {
      aviso('Abre la ficha de un requerimiento antes de solicitar una transición.', 'error');
      return;
    }
    if (estado.ocupado) { return; }
    estado.ocupado = true;
    if (boton) { boton.disabled = true; }
    aviso('Solicitando la transición «' + nombre + '»…', '');
    peticion(BASE + '/requerimientos/' + encodeURIComponent(estado.codigo) + '/transicion', {
      metodo: 'POST',
      cuerpo: { transicion: id, destino: nombre }
    }).then(function (resultado) {
      estado.ocupado = false;
      if (boton) { boton.disabled = false; }
      if (!funciono(resultado)) {
        aviso(mensajeDeError(resultado), 'error');
        return;
      }
      aviso('Transición «' + nombre + '» registrada como propuesta local. La escritura real en Jira está deshabilitada.', 'ok');
      cargarRequerimientos(true);
      abrir(estado.codigo, true);
    });
  }

  /* ---------------------------------------------------------------- alta */
  function validarAlta() {
    var campos = [
      { campo: $('rq-a-titulo'), nombre: 'el título' },
      { campo: $('rq-a-proyecto'), nombre: 'el proyecto' }
    ];
    var faltan = [];
    campos.forEach(function (item) {
      var nodo = item.campo;
      if (!nodo) { return; }
      nodo.removeAttribute('aria-invalid');
      if (String(nodo.value || '').trim() === '') {
        nodo.setAttribute('aria-invalid', 'true');
        faltan.push(item);
      }
    });
    if (faltan.length) {
      avisoAlta('Complete el alta: falta ' + faltan.map(function (item) { return item.nombre; }).join(' y ') + '.', 'error');
      if (faltan[0].campo) {
        try { faltan[0].campo.focus(); } catch (e) { /* foco no disponible */ }
      }
      return null;
    }
    var criterios = String($('rq-a-criterios') && $('rq-a-criterios').value || '')
      .split(/\r?\n/)
      .map(function (linea) { return linea.trim(); })
      .filter(function (linea) { return linea !== ''; });
    return {
      titulo: String($('rq-a-titulo').value || '').trim(),
      proyecto: String($('rq-a-proyecto').value || '').trim(),
      prioridad: String($('rq-a-prioridad') && $('rq-a-prioridad').value || 'media'),
      responsable: String($('rq-a-responsable') && $('rq-a-responsable').value || '').trim(),
      descripcion: String($('rq-a-descripcion') && $('rq-a-descripcion').value || '').trim(),
      criterios_aceptacion: criterios
    };
  }

  function guardarAlta(evento) {
    if (evento && typeof evento.preventDefault === 'function') { evento.preventDefault(); }
    var cuerpo = validarAlta();
    if (!cuerpo) { return; }
    var boton = $('rq-a-enviar');
    if (estado.ocupado) { return; }
    estado.ocupado = true;
    if (boton) { boton.disabled = true; }
    avisoAlta('Registrando la propuesta local…', '');
    peticion(BASE + '/requerimientos', { metodo: 'POST', cuerpo: cuerpo }).then(function (resultado) {
      estado.ocupado = false;
      if (boton) { boton.disabled = false; }
      if (!funciono(resultado)) {
        avisoAlta(mensajeDeError(resultado), 'error');
        return;
      }
      avisoAlta('Propuesta registrada en local. La escritura real en Jira está deshabilitada: quedó en la cola de envío para aprobación.', 'ok');
      var formulario = $('rq-alta');
      if (formulario && typeof formulario.reset === 'function') { formulario.reset(); }
      cargarRequerimientos();
    });
  }

  /* ------------------------------------------------------------ acciones */
  function limpiarFiltros() {
    ['rq-f-proyecto', 'rq-f-estado', 'rq-f-prioridad', 'rq-f-texto'].forEach(function (id) {
      var nodo = $(id);
      if (nodo) { nodo.value = ''; }
    });
    var pendientes = $('rq-f-pendientes');
    if (pendientes) { pendientes.checked = false; }
    cargarRequerimientos();
  }

  function sincronizar() {
    var boton = $('rq-sincronizar');
    if (estado.ocupado) { return; }
    estado.ocupado = true;
    if (boton) { boton.disabled = true; }
    aviso('Solicitando una sincronización con Jira…', '');
    peticion(BASE + '/sincronizar', { metodo: 'POST', cuerpo: { origen: 'pantalla_requerimientos' } })
      .then(function (resultado) {
        estado.ocupado = false;
        if (boton) { boton.disabled = false; }
        if (!funciono(resultado)) {
          aviso(mensajeDeError(resultado), 'error');
          return;
        }
        aviso('Sincronización solicitada. Con la escritura real deshabilitada, el envío es simulado.', 'ok');
        cargarConector();
        cargarRequerimientos(true);
      });
  }

  function recargar() {
    cargarConector();
    cargarRequerimientos();
  }

  /* ------------------------------------------------------------- arranque */
  function iniciar() {
    if (estado.iniciado) { return; }
    estado.iniciado = true;

    var filtros = $('rq-filtros');
    if (filtros) {
      filtros.addEventListener('submit', function (evento) {
        evento.preventDefault();
        cargarRequerimientos();
      });
    }
    var aplicar = $('rq-aplicar');
    if (aplicar) {
      aplicar.addEventListener('click', function (evento) {
        if (evento && typeof evento.preventDefault === 'function') { evento.preventDefault(); }
        cargarRequerimientos();
      });
    }
    var limpiarBtn = $('rq-limpiar');
    if (limpiarBtn) { limpiarBtn.addEventListener('click', limpiarFiltros); }
    var refrescar = $('rq-refrescar');
    if (refrescar) { refrescar.addEventListener('click', recargar); }
    var sincronizarBtn = $('rq-sincronizar');
    if (sincronizarBtn) { sincronizarBtn.addEventListener('click', sincronizar); }
    var alta = $('rq-alta');
    if (alta) { alta.addEventListener('submit', guardarAlta); }
    var altaLimpiar = $('rq-a-limpiar');
    if (altaLimpiar) {
      altaLimpiar.addEventListener('click', function () {
        avisoAlta('', '');
        ['rq-a-titulo', 'rq-a-proyecto'].forEach(function (id) {
          var nodo = $(id);
          if (nodo) { nodo.removeAttribute('aria-invalid'); }
        });
        setTimeout(function () {
          ['rq-a-titulo', 'rq-a-proyecto'].forEach(function (id) {
            var nodo = $(id);
            if (nodo) { nodo.removeAttribute('aria-invalid'); }
          });
        }, 0);
      });
    }

    recargar();
  }

  /* API observable para pruebas y para la consola del navegador. */
  window.Requerimientos = {
    iniciar: iniciar,
    recargar: recargar,
    abrir: abrir
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
