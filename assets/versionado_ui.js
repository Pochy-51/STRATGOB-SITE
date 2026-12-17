/* -*- coding: utf-8 -*- */
/* ============================================================================
 * V6.1 · B4 · RQ-010 · Versionado del cronograma (borrador · vigente · línea base)
 *
 * Módulo de interfaz que se monta sobre el contrato YA PUBLICADO de líneas base.
 * No necesita cambios de backend ni de rutas; consume:
 *
 *   GET    /api/cronograma/lineas-base?proyecto=<id>   → {ok, lineas, catalogo}
 *   POST   /api/cronograma/lineas-base                  → {ok, linea_base, catalogo}
 *   GET    /api/cronograma/lineas-base/<id>/comparar    → {ok, linea_base, filas, resumen}
 *   DELETE /api/cronograma/lineas-base/<id>             → {ok, id, catalogo}
 *
 * Semántica de los tres estados (B4-RQ-010):
 *   · Borrador    = plan vivo que se edita en el Gantt; existe siempre y no
 *                   está publicado como versión.
 *   · Vigente     = versión guardada marcada `es_actual` (la que gobierna la
 *                   comparación de desviaciones); si no hay ninguna, el estado
 *                   se informa como «sin versión vigente».
 *   · Línea base  = conjunto de versiones guardadas del proyecto (hasta 11);
 *                   la vigente es la línea base actual y el resto son
 *                   históricas que se pueden comparar o superponer.
 *
 * La comparación disponible por contrato es «versión guardada vs plan actual»
 * (el borrador). Comparar dos versiones guardadas entre sí exigiría que el
 * backend publicara las fotografías por tarea de cada versión y no lo hace en
 * V6.1; se documenta como límite en docs/131_B4_Versionado_UI.md.
 *
 * Todo el DOM se construye con createElement (sin innerHTML con datos) y sin
 * manejadores en línea, para cumplir la CSP estricta del producto.
 * ========================================================================== */
(function (global) {
  'use strict';

  var MAX_LINEAS = 11;

  /* ------------------------------- modelo puro ------------------------------- */

  function num(valor) {
    var n = Number(valor);
    return isFinite(n) ? n : 0;
  }

  /** Estado de una versión guardada: 'vigente' | 'historica'. */
  function estadoVersion(linea) {
    return (linea && linea.es_actual) ? 'vigente' : 'historica';
  }

  /** Etiqueta humana del estado de una versión guardada. */
  function etiquetaVersion(linea) {
    return estadoVersion(linea) === 'vigente' ? 'Vigente' : 'Línea base histórica';
  }

  /**
   * Deriva los tres estados del versionado a partir del contrato de líneas base
   * y del bloque `versionado` del servidor que viaja en GET/POST /api/cronograma
   * (B4 · task-47: `{vigente, borrador, total, revision_calendario, una_vigente}`).
   * Devuelve {borrador, vigente, linea_base, versionado_servidor} sin tocar el DOM.
   */
  function derivarEstados(lineas, catalogo, versionadoServidor) {
    var lista = Array.isArray(lineas) ? lineas.filter(Boolean) : [];
    var vigente = null;
    var i;
    for (i = 0; i < lista.length; i++) {
      if (lista[i].es_actual) { vigente = lista[i]; break; }
    }
    if (!vigente && lista.length) vigente = lista[lista.length - 1];
    var usadas = (catalogo && typeof catalogo.usadas === 'number') ? catalogo.usadas : lista.length;
    var maximo = (catalogo && typeof catalogo.maximo === 'number') ? catalogo.maximo : MAX_LINEAS;
    var disponibles = (catalogo && typeof catalogo.disponibles === 'number')
      ? catalogo.disponibles : Math.max(0, maximo - usadas);
    var ultima = lista.length ? lista[lista.length - 1] : null;
    var fs = versionadoServidor || null;
    var servidor = {
      disponible: !!fs,
      vigente_id: fs && fs.vigente ? String(fs.vigente) : null,
      borrador_id: fs && fs.borrador ? String(fs.borrador) : null,
      total: num(fs && fs.total),
      revision_calendario: num(fs && fs.revision_calendario),
      una_vigente: fs ? !!fs.una_vigente : null
    };
    return {
      borrador: {
        estado: 'borrador',
        etiqueta: 'Borrador',
        detalle: 'Plan editable actual; los cambios no están publicados como versión.',
        servidor_id: servidor.borrador_id
      },
      vigente: vigente ? {
        estado: 'vigente',
        etiqueta: 'Vigente',
        id: vigente.id,
        nombre: vigente.nombre,
        fecha: vigente.fecha,
        tareas: num(vigente.tareas),
        costo: num(vigente.costo),
        inicio: vigente.inicio || null,
        fin: vigente.fin || null,
        es_actual: true,
        servidor_id: servidor.vigente_id
      } : {
        estado: 'sin',
        etiqueta: 'Sin versión vigente',
        id: null,
        nombre: null,
        fecha: null,
        tareas: 0,
        costo: 0,
        servidor_id: servidor.vigente_id
      },
      linea_base: {
        estado: 'linea_base',
        etiqueta: 'Línea base',
        total: num(usadas),
        maximo: num(maximo),
        disponibles: num(disponibles),
        historicas: Math.max(0, lista.length - (vigente ? 1 : 0)),
        ultima: ultima ? { id: ultima.id, nombre: ultima.nombre, fecha: ultima.fecha } : null
      },
      versionado_servidor: servidor
    };
  }

  /** Normaliza las filas de /comparar con una clase de desviación. */
  function filasComparacion(respuesta) {
    var filas = (respuesta && Array.isArray(respuesta.filas)) ? respuesta.filas : [];
    var salida = [];
    for (var i = 0; i < filas.length; i++) {
      var f = filas[i] || {};
      var desvFin = (f.desv_fin === null || f.desv_fin === undefined) ? null : num(f.desv_fin);
      var desvIni = (f.desv_inicio === null || f.desv_inicio === undefined) ? null : num(f.desv_inicio);
      var desvCosto = (f.desv_costo === null || f.desv_costo === undefined) ? null : num(f.desv_costo);
      var clase = 'sin';
      if (desvFin !== null) {
        if (desvFin > 0) clase = 'retraso';
        else if (desvFin < 0) clase = 'adelanto';
        else clase = 'plazo';
      }
      salida.push({
        id: f.id,
        wbs: f.wbs || '',
        nombre: f.nombre || '',
        base_inicio: f.base_inicio || null,
        base_fin: f.base_fin || null,
        act_inicio: f.act_inicio || null,
        act_fin: f.act_fin || null,
        desv_inicio: desvIni,
        desv_fin: desvFin,
        base_costo: num(f.base_costo),
        act_costo: num(f.act_costo),
        desv_costo: desvCosto,
        es_critica: !!f.es_critica,
        clase: clase,
        con_cambio: (desvIni || 0) !== 0 || (desvFin || 0) !== 0 || (desvCosto || 0) !== 0
      });
    }
    return salida;
  }

  /** Totales de la comparación (incluye cuántas tareas cambiaron de verdad). */
  function resumenComparacion(respuesta) {
    var r = (respuesta && respuesta.resumen) || {};
    var filas = filasComparacion(respuesta);
    var cambios = 0;
    for (var i = 0; i < filas.length; i++) { if (filas[i].con_cambio) cambios++; }
    return {
      tareas: num(r.tareas) || filas.length,
      cambios: cambios,
      sin_cambios: Math.max(0, filas.length - cambios),
      con_retraso: num(r.con_retraso),
      adelantadas: num(r.adelantadas),
      en_plazo: num(r.en_plazo),
      retraso_maximo_dias: num(r.retraso_maximo_dias),
      costo_base: num(r.costo_base),
      costo_actual: num(r.costo_actual),
      desv_costo: num(r.desv_costo),
      desv_costo_pct: num(r.desv_costo_pct),
      estado_plan: cambios ? 'borrador_con_cambios' : 'sin_cambios'
    };
  }

  /** Texto del estado del plan frente a la versión comparada. */
  function textoEstadoPlan(resumen) {
    var r = resumen || {};
    if (!r.tareas) return 'Sin tareas comparables en la versión.';
    if (r.cambios) {
      return 'Borrador con ' + r.cambios + ' cambio' + (r.cambios === 1 ? '' : 's') +
        ' respecto de la versión seleccionada.';
    }
    return 'El plan actual coincide con la versión seleccionada.';
  }

  function formatearDias(valor) {
    if (valor === null || valor === undefined || valor === '') return '—';
    var n = num(valor);
    if (n === 0) return '0 d';
    return (n > 0 ? '+' : '') + String(n) + ' d';
  }

  function formatearPct(valor) {
    if (valor === null || valor === undefined || valor === '') return '—';
    var n = num(valor);
    var texto = (n > 0 ? '+' : '') + n.toFixed(2).replace('.', ',') + ' %';
    return texto;
  }

  function formatearMoneda(valor, moneda) {
    var n = num(valor);
    var signo = n < 0 ? '-' : '';
    var entero = Math.round(Math.abs(n)).toString();
    var partes = [];
    while (entero.length > 3) {
      partes.unshift(entero.slice(-3));
      entero = entero.slice(0, -3);
    }
    partes.unshift(entero);
    var etiqueta = moneda || 'DOP';
    return signo + etiqueta + ' ' + partes.join('.');
  }

  function formatearFecha(valor) {
    if (!valor) return '—';
    var texto = String(valor).slice(0, 16);
    return texto.replace(' ', ' · ');
  }

  /* ----------------------------- controlador UI ----------------------------- */

  /**
   * Crea el controlador del diálogo de versiones.
   * `ctx` lo provee la página (cronograma.html) para no duplicar utilidades:
   *   proyecto()        id del proyecto activo
   *   moneda()          código de moneda del proyecto
   *   modoDemo()        true si el cronograma se muestra con datos de ejemplo
   *   tareasActuales()  lista de tareas del plan actual
   *   toast(texto, tipo) / anunciar(texto) / T(texto) / i18n(raiz)
   *   avisar(texto, tipo) / limpiarAviso()
   *   confirmar(texto)  confirmación nativa
   *   alAplicar(info, filas)  superpone una versión como barras de línea base
   *   alCambiarEstado(estado) actualiza el indicador del encabezado
   */
  function crear(ctx) {
    var c = ctx || {};
    var st = {
      lineas: [],
      catalogo: null,
      estados: null,
      fase: 'inicial',      /* inicial | cargando | ok | error | demo */
      seleccion: null,
      comparacion: null,
      resumen: null,
      ocupado: false
    };
    var refs = {};

    function $(id) { return document.getElementById(id); }
    function T(texto) { return c.T ? c.T(texto) : texto; }
    function mostrarToast(texto, tipo) { if (c.toast) c.toast(texto, tipo || 'info'); }
    function anunciar(texto) { if (c.anunciar) c.anunciar(texto); }
    function i18n(raiz) { if (c.i18n && raiz) c.i18n(raiz); }
    function proyecto() { return c.proyecto ? String(c.proyecto() || '') : ''; }

    /** Estados de la UI cruzando líneas base con el bloque `versionado` del servidor. */
    function _estados() {
      return derivarEstados(st.lineas, st.catalogo,
        c.versionadoServidor ? c.versionadoServidor() : null);
    }

    function avisar(texto) {
      var el = refs.aviso;
      if (!el) return;
      el.textContent = T(texto);
      el.hidden = false;
    }
    function limpiarAviso() {
      if (refs.aviso) { refs.aviso.hidden = true; refs.aviso.textContent = ''; }
    }

    function estado() {
      return {
        fase: st.fase,
        lineas: st.lineas.slice(),
        catalogo: st.catalogo,
        seleccion: st.seleccion,
        resumen: st.resumen,
        estados: st.estados,
        ocupado: st.ocupado
      };
    }

    function notificar() {
      if (c.alCambiarEstado) {
        try { c.alCambiarEstado(estado()); } catch (e) { /* la página decide */ }
      }
    }

    /* ------------------------------ carga ------------------------------ */

    function _fetchJson(url, opciones) {
      var o = opciones || {};
      return fetch(url, {
        method: o.metodo || 'GET',
        credentials: 'same-origin',
        headers: o.cuerpo
          ? { 'Accept': 'application/json', 'Content-Type': 'application/json' }
          : { 'Accept': 'application/json' },
        body: o.cuerpo ? JSON.stringify(o.cuerpo) : undefined
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          return { ok: r.ok, estado: r.status, datos: d || {} };
        });
      });
    }

    function cargar(opciones) {
      var o = opciones || {};
      if (c.modoDemo && c.modoDemo()) {
        /* Sin servidor no se consulta la API: la versión es de ejemplo y las
           acciones de escritura quedan deshabilitadas. */
        cargarDemo();
        return Promise.resolve(estado());
      }
      if (!proyecto()) {
        st.fase = 'error';
        st.lineas = [];
        st.catalogo = null;
        st.estados = _estados();
        st.seleccion = null;
        st.comparacion = null;
        st.resumen = null;
        pintar();
        notificar();
        if (o.panel) avisar('No se pudo identificar el proyecto activo: no hay versiones que mostrar.');
        return Promise.resolve(estado());
      }
      if (st.ocupado) return Promise.resolve(estado());
      st.ocupado = true;
      st.fase = 'cargando';
      pintar();
      var url = '/api/cronograma/lineas-base?proyecto=' + encodeURIComponent(proyecto());
      return _fetchJson(url).then(function (x) {
        st.ocupado = false;
        if (!x.ok || !x.datos || x.datos.ok === false) throw new Error('HTTP ' + x.estado);
        st.lineas = Array.isArray(x.datos.lineas) ? x.datos.lineas : [];
        st.catalogo = x.datos.catalogo || null;
        st.estados = _estados();
        st.fase = 'ok';
        var vig = st.estados.vigente;
        if (!st.seleccion || !_existe(st.seleccion)) {
          st.seleccion = vig.id || null;
        }
        st.comparacion = null;
        st.resumen = null;
        pintar();
        notificar();
        if (o.panel) limpiarAviso();
        return estado();
      }).catch(function (e) {
        st.ocupado = false;
        st.fase = st.lineas.length ? 'ok' : 'error';
        st.estados = _estados();
        pintar();
        notificar();
        if (o.panel) {
          avisar('La API de líneas base no respondió (' + e.message + '). No se puede versionar el cronograma en este servidor.');
          mostrarToast('No se pudieron cargar las versiones del cronograma.', 'warn');
        }
        return estado();
      });
    }

    function _existe(id) {
      for (var i = 0; i < st.lineas.length; i++) { if (st.lineas[i].id === id) return true; }
      return false;
    }

    function _linea(id) {
      for (var i = 0; i < st.lineas.length; i++) { if (st.lineas[i].id === id) return st.lineas[i]; }
      return null;
    }

    /* ------------------------------ pintura ------------------------------ */

    function pintar() {
      if (refs.dialog && !refs.dialog.open) {
        _pintarChip();
        return;
      }
      _pintarChipSiHay();
      _pintarEstados();
      _pintarLista();
      _pintarAcciones();
      _pintarComparacion();
    }

    function _pintarChipSiHay() { if (refs.chip) _pintarChip(); }

    function _textoChip() {
      var e = st.estados || _estados();
      var vig = e.vigente;
      var partes = [T('Borrador')];
      partes.push(vig && vig.id ? T('vigente ') + vig.nombre : T('sin versión vigente'));
      partes.push(e.linea_base.total + '/' + e.linea_base.maximo + ' ' + T('líneas base'));
      var srv = e.versionado_servidor || {};
      if (srv.disponible) partes.push(T('servidor: ') + srv.total + ' ' + T('versiones'));
      return partes.join(' · ');
    }

    function _pintarChip() {
      if (!refs.chip) return;
      var texto;
      if (st.fase === 'cargando' && !st.lineas.length) texto = T('Versionado: cargando…');
      else if (st.fase === 'error') texto = T('Versionado: no disponible');
      else texto = _textoChip();
      refs.chip.textContent = texto;
      var e = st.estados || _estados();
      refs.chip.setAttribute('data-versionado', st.fase === 'ok' ? (e.vigente && e.vigente.id ? 'con-vigente' : 'sin-vigente') : st.fase);
      var titulo = st.fase === 'ok'
        ? T('Borrador, versión vigente y líneas base del proyecto') + ': ' +
          (e.vigente && e.vigente.id ? e.vigente.nombre + ' (' + formatearFecha(e.vigente.fecha) + ')' : T('sin versión vigente'))
        : T('Estado del versionado del cronograma');
      var srv = e.versionado_servidor || {};
      if (st.fase === 'ok' && srv.disponible) {
        titulo += '. ' + T('Versionado del servidor: vigente ') + (srv.vigente_id || T('ninguna')) +
          ', ' + T('borrador ') + (srv.borrador_id || T('ninguno')) +
          ', ' + srv.total + ' ' + T('versiones');
      }
      refs.chip.title = titulo;
    }

    function _vacio(nodo) { while (nodo && nodo.firstChild) nodo.removeChild(nodo.firstChild); }

    function _parrafo(texto, clase) {
      var p = document.createElement('p');
      p.className = clase || '';
      p.textContent = texto;
      return p;
    }

    function _pintarEstados() {
      var e = st.estados || _estados();
      var srv = e.versionado_servidor || { disponible: false };
      var b = refs.borrador;
      if (b) {
        _vacio(b);
        b.appendChild(_parrafo(e.borrador.detalle, 'cg-ver-detalle'));
        b.appendChild(_parrafo(_textoPlanActual(), 'cg-ver-dato'));
        b.appendChild(_parrafo(
          srv.disponible
            ? (srv.borrador_id
              ? T('Borrador versionado del servidor: ') + srv.borrador_id
              : T('El servidor no tiene un borrador versionado.'))
            : T('El servidor no publica el bloque de versionado.'),
          'cg-ver-detalle cg-ver-servidor'));
      }
      var v = refs.vigente;
      if (v) {
        _vacio(v);
        if (e.vigente.id) {
          var prefijo = (srv.disponible && !srv.vigente_id) ? T('Línea base vigente: ') : '';
          v.appendChild(_parrafo(prefijo + e.vigente.nombre + ' · ' + e.vigente.id, 'cg-ver-dato'));
          v.appendChild(_parrafo(formatearFecha(e.vigente.fecha) + ' · ' + e.vigente.tareas + ' ' + T('tareas') + ' · ' + formatearMoneda(e.vigente.costo, c.moneda ? c.moneda() : ''), 'cg-ver-detalle'));
        } else {
          v.appendChild(_parrafo(T('Sin versión vigente'), 'cg-ver-dato'));
          v.appendChild(_parrafo(T('Guarde el plan actual como versión para fijar la referencia.'), 'cg-ver-detalle'));
        }
        if (srv.disponible) {
          v.appendChild(_parrafo(
            srv.vigente_id
              ? T('Versión vigente publicada en el servidor: ') + srv.vigente_id
              : T('Sin versión vigente publicada en el servidor.'),
            'cg-ver-detalle cg-ver-servidor'));
        }
      }
      var lb = refs.lineaBase;
      if (lb) {
        _vacio(lb);
        lb.appendChild(_parrafo(e.linea_base.total + ' / ' + e.linea_base.maximo + ' ' + T('versiones guardadas'), 'cg-ver-dato'));
        lb.appendChild(_parrafo(e.linea_base.historicas + ' ' + T('históricas') + ' · ' + e.linea_base.disponibles + ' ' + T('disponibles'), 'cg-ver-detalle'));
        if (srv.disponible) {
          lb.appendChild(_parrafo(
            T('El servidor conserva ') + srv.total + ' ' + T('versiones') +
            (srv.revision_calendario ? ' · ' + T('revisión de calendario: ') + srv.revision_calendario : ''),
            'cg-ver-detalle cg-ver-servidor'));
        }
      }
      if (refs.total) {
        refs.total.textContent = '(' + e.linea_base.total + '/' + e.linea_base.maximo + ')';
      }
      if (refs.descripcion) {
        refs.descripcion.textContent = T('Distinga el borrador (plan editable), la versión vigente y las líneas base guardadas; compare una versión con el plan actual y supéngala en el Gantt.') +
          ' ' + T('El bloque de versionado del servidor se muestra en modo lectura.');
      }
    }

    function _textoPlanActual() {
      var t = c.tareasActuales ? c.tareasActuales() : [];
      var tareas = 0;
      for (var i = 0; i < (t || []).length; i++) { if (t[i] && t[i].tipo !== 'resumen') tareas++; }
      return tareas + ' ' + T('tareas editables en el plan actual');
    }

    function _pintarLista() {
      var lista = refs.lista;
      if (!lista) return;
      _vacio(lista);
      if (st.fase === 'cargando' && !st.lineas.length) {
        lista.appendChild(_parrafo(T('Cargando versiones…'), 'cg-ver-vacio'));
        return;
      }
      if (st.fase === 'error') {
        lista.appendChild(_parrafo(T('No se pudo consultar la API de líneas base.'), 'cg-ver-vacio'));
        return;
      }
      if (!st.lineas.length) {
        lista.appendChild(_parrafo(T('No hay versiones guardadas para este proyecto.'), 'cg-ver-vacio'));
        return;
      }
      var e = st.estados || _estados();
      var tabla = document.createElement('table');
      tabla.className = 'cg-ver-tabla';
      var caption = document.createElement('caption');
      caption.textContent = T('Versiones guardadas del cronograma');
      tabla.appendChild(caption);
      var thead = document.createElement('thead');
      var trh = document.createElement('tr');
      var columnas = [T('Versión'), T('Estado'), T('Fecha'), T('Tareas'), T('Costo')];
      for (var k = 0; k < columnas.length; k++) {
        var th = document.createElement('th');
        th.scope = 'col';
        th.textContent = columnas[k];
        trh.appendChild(th);
      }
      thead.appendChild(trh);
      tabla.appendChild(thead);
      var tbody = document.createElement('tbody');
      for (var i = 0; i < st.lineas.length; i++) {
        (function (lb) {
          var tr = document.createElement('tr');
          if (st.seleccion === lb.id) tr.className = 'seleccionada';
          var tdNombre = document.createElement('td');
          var boton = document.createElement('button');
          boton.type = 'button';
          boton.className = 'cg-ver-sel';
          boton.setAttribute('data-version', String(lb.id));
          boton.setAttribute('aria-pressed', st.seleccion === lb.id ? 'true' : 'false');
          boton.textContent = lb.nombre || lb.id;
          boton.title = T('Seleccionar la versión ') + (lb.nombre || lb.id);
          boton.addEventListener('click', function () { seleccionar(lb.id); });
          tdNombre.appendChild(boton);
          var id = document.createElement('span');
          id.className = 'cg-ver-id';
          id.textContent = ' ' + (lb.id || '');
          tdNombre.appendChild(id);
          tr.appendChild(tdNombre);
          var tdEstado = document.createElement('td');
          var badge = document.createElement('span');
          var esVigente = !!(e.vigente && e.vigente.id === lb.id);
          badge.className = 'cg-ver-badge ' + (esVigente ? 'vigente' : 'historica');
          badge.textContent = esVigente ? T('Vigente') : T('Histórica');
          tdEstado.appendChild(badge);
          tr.appendChild(tdEstado);
          var tdFecha = document.createElement('td');
          tdFecha.textContent = formatearFecha(lb.fecha);
          tr.appendChild(tdFecha);
          var tdTareas = document.createElement('td');
          tdTareas.textContent = String(num(lb.tareas));
          tr.appendChild(tdTareas);
          var tdCosto = document.createElement('td');
          tdCosto.textContent = formatearMoneda(lb.costo, c.moneda ? c.moneda() : '');
          tr.appendChild(tdCosto);
          tbody.appendChild(tr);
        })(st.lineas[i]);
      }
      tabla.appendChild(tbody);
      lista.appendChild(tabla);
      var leyenda = _parrafo(
        T('Vigente') + ': ' + (e.vigente.id ? (e.vigente.nombre || e.vigente.id) : T('sin versión vigente')) +
        ' · ' + T('Máximo') + ' ' + e.linea_base.maximo + ' ' + T('líneas base'), 'cg-ver-leyenda');
      lista.appendChild(leyenda);
      i18n(lista);
    }

    function _pintarAcciones() {
      var hay = !!st.seleccion && !!_linea(st.seleccion);
      var e = st.estados || _estados();
      var puedeGuardar = st.fase === 'ok' && e.linea_base.disponibles > 0 && !st.ocupado;
      if (refs.guardar) {
        refs.guardar.disabled = !puedeGuardar;
        refs.guardar.title = puedeGuardar
          ? T('Guarda una fotografía del plan actual como nueva línea base')
          : (e.linea_base.disponibles === 0
            ? T('Se alcanzó el máximo de 11 líneas base: borre una para guardar otra')
            : T('La API de líneas base no está disponible'));
      }
      if (refs.nombre) refs.nombre.disabled = st.fase !== 'ok';
      var puedeAccionar = hay && st.fase === 'ok' && !st.ocupado;
      if (refs.comparar) refs.comparar.disabled = !puedeAccionar;
      if (refs.superponer) refs.superponer.disabled = !puedeAccionar;
      if (refs.eliminar) refs.eliminar.disabled = !puedeAccionar;
    }

    function _pintarComparacion() {
      var resumen = refs.resumen;
      var filas = refs.filas;
      if (!resumen || !filas) return;
      _vacio(resumen);
      var tabla = refs.tabla;
      var info = refs.filtroInfo;
      if (tabla) tabla.hidden = true;
      if (!st.comparacion) {
        resumen.appendChild(_parrafo(T('Seleccione una versión y pulse «Comparar con el plan actual» para ver las desviaciones.'), 'cg-ver-vacio'));
        if (info) info.textContent = '';
        return;
      }
      var r = st.resumen || resumenComparacion(st.comparacion);
      var tarjetas = [
        { etiqueta: T('Tareas comparadas'), valor: String(r.tareas), tono: '' },
        { etiqueta: T('Con cambios'), valor: String(r.cambios), tono: r.cambios ? 'aviso' : 'ok' },
        { etiqueta: T('Con retraso'), valor: String(r.con_retraso), tono: r.con_retraso ? 'malo' : 'ok' },
        { etiqueta: T('Adelantadas'), valor: String(r.adelantadas), tono: 'ok' },
        { etiqueta: T('En plazo'), valor: String(r.en_plazo), tono: '' },
        { etiqueta: T('Retraso máximo'), valor: formatearDias(r.retraso_maximo_dias), tono: r.retraso_maximo_dias > 0 ? 'malo' : 'ok' },
        { etiqueta: T('Costo base'), valor: formatearMoneda(r.costo_base, c.moneda ? c.moneda() : ''), tono: '' },
        { etiqueta: T('Costo actual'), valor: formatearMoneda(r.costo_actual, c.moneda ? c.moneda() : ''), tono: '' },
        { etiqueta: T('Desviación de costo'), valor: formatearMoneda(r.desv_costo, c.moneda ? c.moneda() : '') + ' (' + formatearPct(r.desv_costo_pct) + ')', tono: r.desv_costo > 0 ? 'malo' : (r.desv_costo < 0 ? 'bueno' : 'ok') }
      ];
      var cont = document.createElement('div');
      cont.className = 'cg-ver-kpis';
      for (var i = 0; i < tarjetas.length; i++) {
        var caja = document.createElement('div');
        caja.className = 'cg-ver-kpi ' + (tarjetas[i].tono || '');
        var et = document.createElement('span');
        et.className = 'cg-ver-kpi-et';
        et.textContent = tarjetas[i].etiqueta;
        var va = document.createElement('strong');
        va.textContent = tarjetas[i].valor;
        caja.appendChild(et);
        caja.appendChild(va);
        cont.appendChild(caja);
      }
      resumen.appendChild(cont);
      resumen.appendChild(_parrafo(textoEstadoPlan(r), 'cg-ver-estado-plan' + (r.cambios ? ' con-cambios' : '')));
      var soloCambios = refs.soloCambios ? !!refs.soloCambios.checked : false;
      var todas = filasComparacion(st.comparacion);
      var visibles = soloCambios ? todas.filter(function (f) { return f.con_cambio; }) : todas;
      if (tabla) {
        tabla.hidden = false;
        _vacio(filas);
        for (var j = 0; j < visibles.length; j++) {
          var f = visibles[j];
          var tr = document.createElement('tr');
          if (f.clase === 'retraso') tr.className = 'retraso';
          else if (f.clase === 'adelanto') tr.className = 'adelanto';
          var celdas = [f.wbs, f.nombre, f.base_inicio || '—', f.act_inicio || '—', formatearDias(f.desv_inicio), f.base_fin || '—', f.act_fin || '—', formatearDias(f.desv_fin), formatearMoneda(f.desv_costo, c.moneda ? c.moneda() : '')];
          for (var m = 0; m < celdas.length; m++) {
            var td = document.createElement('td');
            td.textContent = celdas[m];
            tr.appendChild(td);
          }
          if (f.es_critica) tr.setAttribute('data-critica', '1');
          filas.appendChild(tr);
        }
        if (!visibles.length) {
          var trot = document.createElement('tr');
          var tdc = document.createElement('td');
          tdc.colSpan = 9;
          tdc.textContent = T('Ninguna tarea cambió respecto de esta versión.');
          trot.appendChild(tdc);
          filas.appendChild(trot);
        }
        i18n(tabla);
      }
      if (info) {
        info.textContent = visibles.length + ' / ' + todas.length + ' ' + T('tareas mostradas') +
          (soloCambios ? ' (' + T('solo cambios') + ')' : '');
      }
    }

    /* ------------------------------ acciones ------------------------------ */

    function seleccionar(id) {
      st.seleccion = id;
      st.comparacion = null;
      st.resumen = null;
      pintar();
      var lb = _linea(id);
      if (lb) anunciar(T('Versión seleccionada: ') + (lb.nombre || lb.id) + '.');
    }

    function comparar(opciones) {
      var o = opciones || {};
      var id = st.seleccion;
      if (!id) { mostrarToast('Seleccione una versión para comparar.', 'warn'); return Promise.resolve(null); }
      var url = '/api/cronograma/lineas-base/' + encodeURIComponent(id) + '/comparar';
      if (refs.estado) refs.estado.textContent = T('Comparando la versión con el plan actual…');
      notificar();
      return _fetchJson(url).then(function (x) {
        if (!x.ok || !x.datos || x.datos.ok === false) {
          var err = (x.datos && (x.datos.errores || [x.datos.error])) || [];
          throw new Error(err[0] || ('HTTP ' + x.estado));
        }
        st.comparacion = x.datos;
        st.resumen = resumenComparacion(x.datos);
        pintar();
        if (refs.estado) {
          refs.estado.textContent = T('Comparación lista: ') + st.resumen.cambios + ' ' + T('tareas con cambios') + '.';
        }
        anunciar(T('Comparación lista. ') + textoEstadoPlan(st.resumen));
        if (!o.silencioso) mostrarToast('Comparación calculada contra el plan actual.', 'ok');
        return st.comparacion;
      }).catch(function (e) {
        st.comparacion = null;
        st.resumen = null;
        pintar();
        if (refs.estado) refs.estado.textContent = T('No se pudo comparar la versión: ') + e.message;
        avisar('No se pudo comparar la versión seleccionada (' + e.message + ').');
        return null;
      });
    }

    function superponer() {
      var id = st.seleccion;
      var lb = _linea(id);
      if (!lb) { mostrarToast('Seleccione una versión para mostrar en el Gantt.', 'warn'); return; }
      var tarea = st.comparacion ? Promise.resolve(st.comparacion) : comparar({ silencioso: true });
      tarea.then(function (datos) {
        if (!datos) return;
        var map = {};
        var filas = datos.filas || [];
        for (var i = 0; i < filas.length; i++) {
          var f = filas[i];
          if (f && f.id !== undefined && f.id !== null) map[String(f.id)] = f;
        }
        if (c.alAplicar) {
          c.alAplicar({ id: lb.id, nombre: lb.nombre, fecha: lb.fecha }, map);
        }
        if (refs.estado) refs.estado.textContent = T('Versión superpuesta en el Gantt: ') + (lb.nombre || lb.id) + '.';
        mostrarToast('Versión superpuesta en el Gantt: ' + (lb.nombre || lb.id) + '.', 'ok');
        anunciar(T('Versión superpuesta en el Gantt: ') + (lb.nombre || lb.id) + '. ' + T('Las barras grises muestran la línea base.'));
        cerrar();
      });
    }

    function guardar() {
      if (refs.guardar) refs.guardar.disabled = true;
      if (refs.estado) refs.estado.textContent = T('Guardando la versión del plan actual…');
      var nombre = refs.nombre ? String(refs.nombre.value || '').trim() : '';
      if (nombre.length > 60) {
        avisar('El nombre de la versión admite como máximo 60 caracteres.');
        if (refs.estado) refs.estado.textContent = '';
        _pintarAcciones();
        return Promise.resolve(null);
      }
      limpiarAviso();
      var cuerpo = { proyecto: proyecto() };
      if (nombre) cuerpo.nombre = nombre;
      return _fetchJson('/api/cronograma/lineas-base', { metodo: 'POST', cuerpo: cuerpo }).then(function (x) {
        if (!x.ok || !x.datos || x.datos.ok === false) {
          var errores = (x.datos && x.datos.errores) || [x.datos && x.datos.error || ('HTTP ' + x.estado)];
          throw new Error(errores[0] || 'No se pudo guardar la versión.');
        }
        var creada = x.datos.linea_base || {};
        if (refs.nombre) refs.nombre.value = '';
        mostrarToast('Versión guardada: ' + (creada.nombre || creada.id || 'línea base') + '.', 'ok');
        anunciar(T('Versión guardada: ') + (creada.nombre || creada.id || 'línea base') + '.');
        st.seleccion = creada.id || st.seleccion;
        return cargar({ panel: true }).then(function () {
          if (refs.estado) refs.estado.textContent = T('Versión guardada. Compare o superpóngala en el Gantt.');
          return creada;
        });
      }).catch(function (e) {
        avisar(e.message);
        if (refs.estado) refs.estado.textContent = T('No se pudo guardar la versión: ') + e.message;
        mostrarToast('No se pudo guardar la versión: ' + e.message, 'warn');
        _pintarAcciones();
        return null;
      });
    }

    function eliminar() {
      var id = st.seleccion;
      var lb = _linea(id);
      if (!lb) { mostrarToast('Seleccione una versión para eliminar.', 'warn'); return Promise.resolve(null); }
      var pregunta = T('¿Eliminar la versión «') + (lb.nombre || lb.id) + T('»? Esta acción no se puede deshacer.');
      if (c.confirmar && !c.confirmar(pregunta)) return Promise.resolve(null);
      if (refs.estado) refs.estado.textContent = T('Eliminando la versión…');
      return _fetchJson('/api/cronograma/lineas-base/' + encodeURIComponent(id), { metodo: 'DELETE' }).then(function (x) {
        if (!x.ok || !x.datos || x.datos.ok === false) {
          var errores = (x.datos && (x.datos.errores || [x.datos.error])) || [];
          throw new Error(errores[0] || ('HTTP ' + x.estado));
        }
        mostrarToast('Versión eliminada: ' + (lb.nombre || lb.id) + '.', 'ok');
        anunciar(T('Versión eliminada: ') + (lb.nombre || lb.id) + '.');
        st.seleccion = null;
        st.comparacion = null;
        st.resumen = null;
        return cargar({ panel: true }).then(function () {
          if (refs.estado) refs.estado.textContent = T('Versión eliminada.');
          return true;
        });
      }).catch(function (e) {
        avisar('No se pudo eliminar la versión (' + e.message + ').');
        if (refs.estado) refs.estado.textContent = T('No se pudo eliminar la versión: ') + e.message;
        _pintarAcciones();
        return null;
      });
    }

    function abrir() {
      if (!refs.dialog) return;
      if (refs.dialog.showModal && !refs.dialog.open) refs.dialog.showModal();
      limpiarAviso();
      cargar({ panel: true }).then(function () {
        var primero = refs.lista && refs.lista.querySelector('button.cg-ver-sel');
        if (primero) primero.focus();
      });
    }

    function cerrar() {
      if (refs.dialog && refs.dialog.open) refs.dialog.close();
    }

    /* ------------------------------ demo ------------------------------ */

    function cargarDemo() {
      /* Sin servidor: se muestran datos de ejemplo coherentes con el Gantt
         de demostración; las acciones de guardar/eliminar quedan deshabilitadas. */
      var actuales = c.tareasActuales ? (c.tareasActuales() || []) : [];
      st.fase = 'demo';
      st.lineas = [{
        id: 'DEMO-LB-01', nombre: 'Línea base de ejemplo', fecha: new Date().toISOString().slice(0, 16).replace('T', ' '),
        tareas: actuales.filter(function (t) { return t && t.tipo !== 'resumen'; }).length,
        costo: 0, es_actual: true
      }];
      st.catalogo = { maximo: MAX_LINEAS, usadas: 1, disponibles: MAX_LINEAS - 1 };
      st.estados = _estados();
      st.seleccion = 'DEMO-LB-01';
      st.comparacion = null;
      st.resumen = null;
      pintar();
      notificar();
      avisar('Modo de demostración: no hay servidor, la versión mostrada es de ejemplo y no se guardan cambios.');
    }

    /* ------------------------------ montaje ------------------------------ */

    function iniciar() {
      refs.dialog = $('cg-ver');
      if (!refs.dialog) return false;
      refs.chip = $('cg-version-chip');
      refs.borrador = $('cg-ver-estado-borrador');
      refs.vigente = $('cg-ver-estado-vigente');
      refs.lineaBase = $('cg-ver-estado-lb');
      refs.total = $('cg-ver-total');
      refs.descripcion = $('cg-ver-desc');
      refs.lista = $('cg-ver-lista');
      refs.nombre = $('cg-ver-nombre');
      refs.guardar = $('cg-ver-guardar');
      refs.comparar = $('cg-ver-comp');
      refs.superponer = $('cg-ver-super');
      refs.eliminar = $('cg-ver-eliminar');
      refs.cancelar = $('cg-ver-cerrar');
      refs.aviso = $('cg-ver-aviso');
      refs.estado = $('cg-ver-estado');
      refs.resumen = $('cg-ver-resumen');
      refs.tabla = $('cg-ver-tabla');
      refs.filas = $('cg-ver-filas');
      refs.filtroInfo = $('cg-ver-filtro-info');
      refs.soloCambios = $('cg-ver-solo-cambios');

      var boton = $('cg-b-versiones');
      if (boton) boton.addEventListener('click', abrir);
      if (refs.cancelar) refs.cancelar.addEventListener('click', cerrar);
      if (refs.guardar) refs.guardar.addEventListener('click', guardar);
      if (refs.comparar) refs.comparar.addEventListener('click', function () { comparar(); });
      if (refs.superponer) refs.superponer.addEventListener('click', superponer);
      if (refs.eliminar) refs.eliminar.addEventListener('click', eliminar);
      if (refs.soloCambios) refs.soloCambios.addEventListener('change', function () { _pintarComparacion(); });
      if (refs.nombre) {
        refs.nombre.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); guardar(); }
        });
      }
      if (refs.dialog) {
        refs.dialog.addEventListener('close', function () {
          /* al cerrar se conserva el estado; el chip del encabezado sigue vivo */
          _pintarChip();
        });
      }
      if (c.modoDemo && c.modoDemo()) cargarDemo();
      else cargar({ panel: false });
      return true;
    }

    function alCambiarProyecto() {
      st.seleccion = null;
      st.comparacion = null;
      st.resumen = null;
      st.lineas = [];
      st.catalogo = null;
      st.estados = _estados();
      if (c.modoDemo && c.modoDemo()) cargarDemo();
      else cargar({ panel: false });
    }

    return {
      iniciar: iniciar,
      abrir: abrir,
      cerrar: cerrar,
      cargar: cargar,
      cargarDemo: cargarDemo,
      comparar: comparar,
      superponer: superponer,
      guardar: guardar,
      eliminar: eliminar,
      seleccionar: seleccionar,
      alCambiarProyecto: alCambiarProyecto,
      estado: estado,
      pintar: pintar
    };
  }

  global.PLATAFORMAVersionadoUI = {
    MAX_LINEAS: MAX_LINEAS,
    estadoVersion: estadoVersion,
    etiquetaVersion: etiquetaVersion,
    derivarEstados: derivarEstados,
    filasComparacion: filasComparacion,
    resumenComparacion: resumenComparacion,
    textoEstadoPlan: textoEstadoPlan,
    formatearDias: formatearDias,
    formatearPct: formatearPct,
    formatearMoneda: formatearMoneda,
    formatearFecha: formatearFecha,
    crear: crear
  };
})(typeof window !== 'undefined' ? window : this);
