/* ============================================================================
   compuertas_checklist.js — Checklist verificable de compuertas C0–C6 · V6.1
   ----------------------------------------------------------------------------
   Panel del WP2 (plan 202) dentro de la pantalla de compuertas
   (`gestion/compuertas.html`). Consume el contrato de
   `servidor_web/rutas_estrategia_checklist.py`:

     GET    /api/estrategia/compuertas/<c>/checklist?periodo=
     POST   /api/estrategia/compuertas/<c>/checklist/<criterio>
     GET    /api/estrategia/compuertas/<c>/bloqueos?periodo=
     GET    /api/estrategia/compuertas/criterios?compuerta=

   Reglas de la capa:
   · Todo el marcado se crea con `document.createElement` y `textContent`:
     nunca se asigna HTML por cadena ni se usan manejadores inline (CSP
     estricta).
   · Las escrituras envían el CSRF de doble envío (cookie `gestion_csrf` +
     cabecera `X-CSRF-Token`), igual que `assets/requerimientos.js`.
   · La tabla usa `th scope="col"`; los avisos viven en regiones
     `role="status"` con `aria-live="polite"`; los controles conservan el foco
     visible nativo de `accesibilidad.css`.
   · Si la API todavía no está registrada (404) se informa «módulo no
     disponible» y la pantalla no queda colgada.
   ========================================================================== */
(function (window, document) {
  'use strict';
  if (window.APP_COMPUERTAS_CHECKLIST) return;

  var API = {
    checklist: '/api/estrategia/compuertas/',
    criterios: '/api/estrategia/compuertas/criterios'
  };
  var COMPUERTAS = ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6'];
  /* Estados del CHECK de gestion_app.estrategia_compuerta_check y su semáforo.
     Las clases son las del diseñador (.a4-badge + .b-*): no se inventa paleta. */
  var ESTADOS = [
    { clave: 'cumple', etiqueta: 'Cumple', clase: 'b-ok' },
    { clave: 'parcial', etiqueta: 'Parcial', clase: 'b-warn' },
    { clave: 'no_cumple', etiqueta: 'No cumple', clase: 'b-bad' },
    { clave: 'na', etiqueta: 'No aplica', clase: 'b-info' },
    { clave: 'pendiente', etiqueta: 'Pendiente', clase: 'b-gris' }
  ];
  var RESUMEN = [
    { clave: 'cumple', etiqueta: 'Cumple' },
    { clave: 'parcial', etiqueta: 'Parcial' },
    { clave: 'no_cumple', etiqueta: 'No cumple', malo: true },
    { clave: 'na', etiqueta: 'No aplica' },
    { clave: 'pendiente', etiqueta: 'Pendiente' }
  ];
  var MENSAJE_404 = 'Módulo no disponible: la API del checklist de compuertas ' +
    'todavía no está publicada en este servidor.';

  var S = {
    iniciado: false,
    compuerta: 'C0',
    periodo: '',
    criterios: [],
    cargando: false
  };

  /* ------------------------------------------------------------ utilidades */
  function $(id) { return document.getElementById(id); }

  function texto(valor) {
    return valor === null || valor === undefined ? '' : String(valor).trim();
  }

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

  function anidar(padre, hijos) {
    (hijos || []).forEach(function (hijo) {
      if (hijo) { padre.appendChild(hijo); }
    });
    return padre;
  }

  function fecha(valor) {
    var t = texto(valor);
    if (!t) { return '—'; }
    var d = new Date(t);
    if (isNaN(d.getTime())) { return t; }
    try {
      return d.toLocaleString('es-DO', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return t;
    }
  }

  function infoEstado(clave) {
    for (var i = 0; i < ESTADOS.length; i++) {
      if (ESTADOS[i].clave === clave) { return ESTADOS[i]; }
    }
    return ESTADOS[ESTADOS.length - 1];
  }

  /* Resumen legible de la evidencia JSONB (los campos estructurados se
     muestran como nota secundaria; la nota se edita en la celda). */
  function textoEvidencia(valor) {
    if (valor === null || valor === undefined || valor === '') { return ''; }
    if (typeof valor === 'string') { return valor; }
    if (typeof valor !== 'object') { return String(valor); }
    var partes = [];
    Object.keys(valor).forEach(function (clave) {
      if (clave === 'nota') { return; }
      var dato = valor[clave];
      if (dato === null || dato === undefined || dato === '') { return; }
      if (typeof dato === 'object') {
        try { dato = JSON.stringify(dato); } catch (e) { dato = ''; }
      }
      partes.push(clave + ': ' + String(dato));
    });
    return partes.join(' · ');
  }

  function notaEvidencia(valor) {
    if (valor && typeof valor === 'object' && valor.nota !== undefined) {
      return texto(valor.nota);
    }
    if (typeof valor === 'string') { return valor; }
    return '';
  }

  /* --------------------------------------------------------------- avisos */
  function aviso(mensaje, tipo) {
    var caja = $('chk-aviso');
    if (!caja) { return; }
    caja.textContent = mensaje || '';
    caja.className = 'a4-aviso' + (tipo ? ' ' + tipo : '') +
      (mensaje ? '' : ' a4-oculto');
  }

  function ocultarBloqueos() {
    var caja = $('chk-bloqueos');
    if (!caja) { return; }
    limpiar(caja);
    caja.className = 'a4-aviso a4-oculto';
  }

  function avisoBloqueos(motivos) {
    var caja = $('chk-bloqueos');
    if (!caja) { return; }
    limpiar(caja);
    var lista = Array.isArray(motivos) ? motivos : [];
    if (!lista.length) {
      caja.className = 'a4-aviso ok';
      caja.appendChild(crear('p', '',
        'Sin bloqueos: el checklist no impide registrar un Go en esta compuerta.'));
      return;
    }
    caja.className = 'a4-aviso error';
    caja.appendChild(crear('p', '',
      'Go bloqueado: ' + lista.length + ' criterio(s) obligatorio(s) ' +
      'incumplido(s) o sin evidencia.'));
    var ul = document.createElement('ul');
    lista.forEach(function (motivo) {
      ul.appendChild(crear('li', '', motivo));
    });
    caja.appendChild(ul);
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
    return !!resultado && resultado.ok && !!resultado.datos &&
      resultado.datos.ok !== false;
  }

  function mensajeError(resultado) {
    var datos = (resultado && resultado.datos) || {};
    var error = datos.error;
    var codigo = '';
    var mensaje = '';
    if (error && typeof error === 'object') {
      codigo = texto(error.codigo);
      mensaje = texto(error.mensaje);
    } else if (typeof error === 'string') {
      codigo = texto(error);
    }
    if (!mensaje) { mensaje = texto(datos.mensaje); }
    if (mensaje) { return mensaje; }
    var http = resultado ? resultado.http : 0;
    if (http === 404) { return MENSAJE_404; }
    if (http === 401) {
      return 'Sesión no válida o expirada. Inicie sesión de nuevo para ' +
        'consultar el checklist de compuertas.';
    }
    if (http === 403) {
      return 'Su perfil no tiene acceso a la planificación estratégica.';
    }
    if (http === 503) {
      return 'La base de datos del checklist no está disponible. ' +
        'Vuelva a intentarlo en unos segundos.';
    }
    if (!http) { return 'No se pudo conectar con el servidor. Revise la red.'; }
    var mapa = {
      validacion: 'Los datos enviados no son válidos.',
      no_encontrado: 'El criterio solicitado no existe.',
      base_no_disponible: 'La base de datos del checklist no está disponible.',
      no_disponible: 'La operación no se pudo completar.'
    };
    return mapa[codigo] || 'No se pudo completar la operación.';
  }

  /* ------------------------------------------------------------- marcado */
  function cabecera() {
    var ths = ['Criterio', 'Obligatorio', 'Estado', 'Evidencia',
      'Comentario', 'Actor / fecha', 'Acciones'];
    var tr = document.createElement('tr');
    ths.forEach(function (titulo) {
      var th = document.createElement('th');
      th.setAttribute('scope', 'col');
      th.textContent = titulo;
      tr.appendChild(th);
    });
    return tr;
  }

  function celdaCriterio(criterio) {
    var td = document.createElement('td');
    td.appendChild(crear('div', 'cod', texto(criterio.codigo) || '—'));
    td.appendChild(crear('div', '', texto(criterio.descripcion) || '—'));
    if (texto(criterio.ayuda)) {
      td.appendChild(crear('div', 'a4-nota', texto(criterio.ayuda)));
    }
    return td;
  }

  function celdaObligatorio(criterio) {
    var td = document.createElement('td');
    var obligatorio = criterio.obligatorio !== false;
    var chip = crear('span', 'a4-badge ' + (obligatorio ? 'b-bad' : 'b-gris'),
      obligatorio ? 'Obligatorio' : 'Opcional');
    td.appendChild(chip);
    return td;
  }

  function celdaEstado(criterio) {
    var td = document.createElement('td');
    var actual = infoEstado(texto(criterio.estado) || 'pendiente');
    var chip = crear('span', 'a4-badge ' + actual.clase, actual.etiqueta);
    var selector = document.createElement('select');
    selector.className = 'a4-select';
    selector.setAttribute('aria-label',
      'Estado del criterio ' + (texto(criterio.codigo) || '') + ': ' +
      (texto(criterio.descripcion) || ''));
    ESTADOS.forEach(function (opcion) {
      var item = document.createElement('option');
      item.value = opcion.clave;
      item.textContent = opcion.etiqueta;
      if (opcion.clave === actual.clave) { item.selected = true; }
      selector.appendChild(item);
    });
    selector.addEventListener('change', function () {
      var elegido = infoEstado(selector.value);
      chip.className = 'a4-badge ' + elegido.clase;
      chip.textContent = elegido.etiqueta;
    });
    anidar(td, [chip, document.createElement('br'), selector]);
    return td;
  }

  function celdaEvidencia(criterio) {
    var td = document.createElement('td');
    var campo = document.createElement('input');
    campo.type = 'text';
    campo.className = 'a4-input';
    campo.size = 22;
    campo.value = notaEvidencia(criterio.evidencia);
    campo.placeholder = 'Nota o referencia de la evidencia';
    campo.setAttribute('aria-label',
      'Evidencia del criterio ' + (texto(criterio.codigo) || ''));
    td.appendChild(campo);
    var resto = textoEvidencia(criterio.evidencia);
    if (resto) {
      td.appendChild(crear('div', 'a4-nota', resto));
    }
    return td;
  }

  function celdaComentario(criterio) {
    var td = document.createElement('td');
    var campo = document.createElement('input');
    campo.type = 'text';
    campo.className = 'a4-input';
    campo.size = 20;
    campo.value = texto(criterio.comentario);
    campo.placeholder = 'Obligatorio para el estado «na»';
    campo.setAttribute('aria-label',
      'Comentario del criterio ' + (texto(criterio.codigo) || ''));
    td.appendChild(campo);
    return td;
  }

  function celdaActores(criterio) {
    var td = document.createElement('td');
    var quien = texto(criterio.actor) || '—';
    var cuando = criterio.fecha ? fecha(criterio.fecha) : 'sin registrar';
    td.appendChild(crear('div', '', quien));
    td.appendChild(crear('div', 'a4-nota', cuando));
    return td;
  }

  function celdaAcciones(criterio, fila) {
    var td = document.createElement('td');
    var avisoFila = crear('div', 'a4-nota chk-aviso-fila', '');
    avisoFila.setAttribute('role', 'status');
    avisoFila.setAttribute('aria-live', 'polite');
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'a4-btn primary';
    boton.textContent = 'Guardar';
    boton.setAttribute('aria-label',
      'Guardar el estado del criterio ' + (texto(criterio.codigo) || ''));
    boton.addEventListener('click', function () {
      guardarCriterio(criterio, fila, boton, avisoFila);
    });
    anidar(td, [boton, avisoFila]);
    return td;
  }

  function guardarCriterio(criterio, fila, boton, avisoFila) {
    if (S.cargando) { return; }
    var selector = fila.querySelector('select.a4-select');
    var campos = fila.querySelectorAll('input.a4-input');
    var evidenciaCampo = campos[0];
    var comentarioCampo = campos[1];
    var estado = selector ? selector.value : 'pendiente';
    var comentario = comentarioCampo ? texto(comentarioCampo.value) : '';
    var nota = evidenciaCampo ? texto(evidenciaCampo.value) : '';
    if (estado === 'na' && !comentario) {
      avisoFila.textContent = 'El estado «na» exige un comentario.';
      avisoFila.className = 'a4-nota a4-motivo-error';
      if (comentarioCampo) { comentarioCampo.focus(); }
      return;
    }
    /* La evidencia es un objeto JSON: se conserva lo ya registrado y se
       actualiza la nota sin perder otros campos estructurados. */
    var evidencia = {};
    var previa = criterio.evidencia;
    if (previa && typeof previa === 'object' && !Array.isArray(previa)) {
      Object.keys(previa).forEach(function (clave) {
        if (clave !== 'nota') { evidencia[clave] = previa[clave]; }
      });
    }
    if (nota) { evidencia.nota = nota; }
    boton.disabled = true;
    avisoFila.textContent = 'Guardando…';
    avisoFila.className = 'a4-nota chk-aviso-fila';
    peticion(API.checklist + S.compuerta + '/checklist/' +
      encodeURIComponent(texto(criterio.codigo)),
      {
        metodo: 'POST',
        cuerpo: {
          periodo: S.periodo,
          estado: estado,
          evidencia: evidencia,
          comentario: comentario
        }
      }).then(function (resultado) {
      boton.disabled = false;
      if (!funciono(resultado)) {
        avisoFila.textContent = mensajeError(resultado);
        avisoFila.className = 'a4-nota a4-motivo-error';
        aviso(mensajeError(resultado), 'error');
        return;
      }
      avisoFila.textContent = 'Guardado.';
      avisoFila.className = 'a4-nota chk-aviso-fila';
      aviso('Criterio ' + (texto(criterio.codigo) || '') + ' guardado.', 'ok');
      /* Recarga para refrescar actor/fecha, resumen y bloqueos de Go. */
      cargar();
    });
  }

  /* -------------------------------------------------------------- render */
  function pintarResumen(resumen) {
    var caja = $('chk-resumen');
    if (!caja) { return; }
    limpiar(caja);
    RESUMEN.forEach(function (fila) {
      var cantidad = resumen && resumen[fila.clave] !== undefined
        ? resumen[fila.clave] : 0;
      var kpi = crear('div', 'a4-kpi' + (fila.malo && cantidad ? ' bad' : ''));
      kpi.appendChild(crear('div', 'v', String(cantidad)));
      kpi.appendChild(crear('div', 'l', fila.etiqueta));
      caja.appendChild(kpi);
    });
  }

  function pintarContador(criterios) {
    var caja = $('chk-contador');
    if (!caja) { return; }
    var lista = Array.isArray(criterios) ? criterios : [];
    var obligatorios = lista.filter(function (c) {
      return c.obligatorio !== false;
    }).length;
    caja.textContent = lista.length + ' criterio(s) · ' + obligatorios +
      ' obligatorio(s)';
  }

  function filaVacia(mensaje) {
    var tr = document.createElement('tr');
    var td = crear('td', 'a4-nota', mensaje);
    td.setAttribute('colspan', '7');
    tr.appendChild(td);
    return tr;
  }

  function pintarTabla(criterios) {
    var cuerpo = $('chk-cuerpo');
    if (!cuerpo) { return; }
    limpiar(cuerpo);
    var lista = Array.isArray(criterios) ? criterios : [];
    if (!lista.length) {
      cuerpo.appendChild(filaVacia(
        'La compuerta no tiene criterios activos en esta organización. ' +
        'Los criterios se administran por la API del checklist.'));
      return;
    }
    lista.forEach(function (criterio) {
      var fila = document.createElement('tr');
      fila.setAttribute('data-criterio', texto(criterio.codigo));
      anidar(fila, [
        celdaCriterio(criterio),
        celdaObligatorio(criterio),
        celdaEstado(criterio),
        celdaEvidencia(criterio),
        celdaComentario(criterio),
        celdaActores(criterio)
      ]);
      fila.appendChild(celdaAcciones(criterio, fila));
      cuerpo.appendChild(fila);
    });
  }

  function urlChecklist() {
    return API.checklist + S.compuerta + '/checklist?periodo=' +
      encodeURIComponent(S.periodo);
  }

  function cargar() {
    var periodo = texto(($('chk-periodo') || {}).value);
    if (!periodo) {
      aviso('Indique el periodo estratégico antes de consultar el checklist.',
        'error');
      return;
    }
    if (S.cargando) { return; }
    S.cargando = true;
    S.periodo = periodo;
    var seccion = $('checklist-compuertas');
    if (seccion) { seccion.setAttribute('aria-busy', 'true'); }
    var boton = $('chk-refresh');
    if (boton) { boton.disabled = true; }
    aviso('Cargando checklist de la compuerta ' + S.compuerta + '…', '');
    var cuerpo = $('chk-cuerpo');
    if (cuerpo) { limpiar(cuerpo); cuerpo.appendChild(filaVacia('Cargando…')); }
    peticion(urlChecklist()).then(function (resultado) {
      S.cargando = false;
      if (seccion) { seccion.removeAttribute('aria-busy'); }
      if (boton) { boton.disabled = false; }
      if (!funciono(resultado)) {
        var motivo = mensajeError(resultado);
        pintarResumen({});
        pintarContador([]);
        ocultarBloqueos();
        aviso('No se pudo cargar el checklist: ' + motivo, 'error');
        if (cuerpo) {
          limpiar(cuerpo);
          cuerpo.appendChild(filaVacia(
            'No se pudo cargar el checklist: ' + motivo));
        }
        return;
      }
      var datos = resultado.datos || {};
      var criterios = datos.criterios || [];
      S.criterios = criterios;
      aviso('');
      pintarContador(criterios);
      pintarResumen(datos.resumen || {});
      avisoBloqueos(datos.bloqueos || []);
      pintarTabla(criterios);
    });
  }

  /* ------------------------------------------------------------- arranque */
  function opcionesCompuerta(selector, elegida) {
    COMPUERTAS.forEach(function (codigo) {
      var opcion = document.createElement('option');
      opcion.value = codigo;
      opcion.textContent = codigo;
      if (codigo === elegida) { opcion.selected = true; }
      selector.appendChild(opcion);
    });
  }

  function periodoInicial() {
    var compartido = $('a4-estrategia-periodo');
    var valor = compartido ? texto(compartido.value) : '';
    if (/^[0-9]{4}$/.test(valor)) { return valor; }
    var anio = new Date().getFullYear();
    return String(anio || 2027);
  }

  function montarControles(contenedor) {
    var form = crear('div', 'a4-form');
    var etiquetaCompuerta = document.createElement('label');
    etiquetaCompuerta.appendChild(crear('span', '', 'Compuerta'));
    var selector = document.createElement('select');
    selector.className = 'a4-select';
    selector.id = 'chk-compuerta';
    selector.setAttribute('aria-label', 'Compuerta del ciclo estratégico');
    opcionesCompuerta(selector, S.compuerta);
    etiquetaCompuerta.appendChild(selector);

    var etiquetaPeriodo = document.createElement('label');
    etiquetaPeriodo.appendChild(crear('span', '', 'Periodo'));
    var periodo = document.createElement('input');
    periodo.type = 'text';
    periodo.className = 'a4-input';
    periodo.id = 'chk-periodo';
    periodo.maxLength = 40;
    periodo.value = S.periodo;
    periodo.setAttribute('aria-label', 'Periodo del checklist');
    etiquetaPeriodo.appendChild(periodo);

    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'a4-btn';
    boton.id = 'chk-refresh';
    boton.textContent = 'Actualizar checklist';

    var contador = crear('span', 'a4-badge b-info', '');

    contador.id = 'chk-contador';
    anidar(form, [etiquetaCompuerta, etiquetaPeriodo, boton, contador]);
    contenedor.appendChild(form);
  }

  function iniciar() {
    var seccion = $('checklist-compuertas');
    if (!seccion || S.iniciado) { return; }
    S.iniciado = true;
    limpiar(seccion);
    var titulo = crear('h2', '', 'Checklist verificable C0–C6');
    titulo.id = 'checklist-compuertas-titulo';
    seccion.setAttribute('aria-labelledby', titulo.id);
    var cabeceraPanel = crear('div', 'a4-head');
    var bloqueTitulo = document.createElement('div');
    anidar(bloqueTitulo, [
      titulo,
      crear('div', 'a4-sub',
        'Criterios administrables por organización con plantilla base ' +
        'recomendada. Cada criterio guarda estado, evidencia, actor y fecha; ' +
        'el resumen y los bloqueos indican si la compuerta puede pasar a Go.')
    ]);
    cabeceraPanel.appendChild(bloqueTitulo);
    var cuerpoPanel = crear('div', 'a4-body');
    var ayuda = crear('p', 'a4-nota', 'El estado «na» exige comentario. ' +
      'La evidencia es un objeto JSON; la nota se guarda en ' +
      '«evidencia.nota» y el resto de campos estructurados se conserva.');
    ayuda.id = 'chk-ayuda';
    var regionAviso = crear('div', 'a4-aviso a4-oculto', '');
    regionAviso.id = 'chk-aviso';
    regionAviso.setAttribute('role', 'status');
    regionAviso.setAttribute('aria-live', 'polite');
    var regionBloqueos = crear('div', 'a4-aviso a4-oculto', '');
    regionBloqueos.id = 'chk-bloqueos';
    regionBloqueos.setAttribute('role', 'status');
    regionBloqueos.setAttribute('aria-live', 'polite');
    var resumen = crear('div', 'a4-kpis', '');
    resumen.id = 'chk-resumen';
    var scroll = crear('div', 'a4-scroll', '');
    var tabla = document.createElement('table');
    tabla.className = 'a4-grid';
    tabla.id = 'chk-tabla';
    var caption = crear('caption', 'a4-nota',
      'Checklist del periodo: criterio, obligatoriedad, estado (semáforo), ' +
      'evidencia, comentario y actor/fecha. El botón Guardar registra el ' +
      'estado de ese criterio.');
    var thead = document.createElement('thead');
    thead.appendChild(cabecera());
    var tbody = document.createElement('tbody');
    tbody.id = 'chk-cuerpo';
    anidar(tabla, [caption, thead, tbody]);
    scroll.appendChild(tabla);
    anidar(cuerpoPanel, [ayuda, regionAviso, regionBloqueos, resumen, scroll]);
    anidar(seccion, [cabeceraPanel, cuerpoPanel]);

    S.periodo = periodoInicial();
    montarControles(cuerpoPanel);
    /* El formulario se insertó al final; se mueve antes de la ayuda para que
       los controles queden arriba del panel. */
    var form = cuerpoPanel.querySelector('.a4-form');
    if (form) { cuerpoPanel.insertBefore(form, ayuda); }

    var selectorCompuerta = $('chk-compuerta');
    if (selectorCompuerta) {
      S.compuerta = selectorCompuerta.value || 'C0';
      selectorCompuerta.addEventListener('change', function () {
        S.compuerta = selectorCompuerta.value || 'C0';
        cargar();
      });
    }
    var campoPeriodo = $('chk-periodo');
    if (campoPeriodo) {
      campoPeriodo.addEventListener('change', function () { cargar(); });
      campoPeriodo.addEventListener('keydown', function (evento) {
        if (evento.key === 'Enter') { evento.preventDefault(); cargar(); }
      });
    }
    var boton = $('chk-refresh');
    if (boton) { boton.addEventListener('click', function () { cargar(); }); }
    var periodoEstrategia = $('a4-estrategia-periodo');
    if (periodoEstrategia) {
      periodoEstrategia.addEventListener('change', function () {
        var valor = texto(periodoEstrategia.value);
        if (/^[0-9]{4}$/.test(valor) && campoPeriodo) {
          campoPeriodo.value = valor;
          cargar();
        }
      });
    }
    cargar();
  }

  window.APP_COMPUERTAS_CHECKLIST = {
    version: '6.1.0',
    cargar: cargar,
    compuerta: function () { return S.compuerta; },
    periodo: function () { return S.periodo; },
    estado: function () {
      return { compuerta: S.compuerta, periodo: S.periodo,
        criterios: S.criterios.length, cargando: S.cargando };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
}(window, document));
