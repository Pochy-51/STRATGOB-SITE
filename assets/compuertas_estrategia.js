/* ============================================================================
   Compuertas del ciclo estratégico C0–C6 y unidades de negocio · V6.1
   ----------------------------------------------------------------------------
   Amplía la interfaz de compuertas sin tocar el flujo de proyecto (G0–G6):

   · Página de compuertas (compuertas.html): selector de ámbito Proyecto |
     Estrategia. En modo Estrategia se listan C0–C6 con nombre, tipo
     (construcción/control/cambio/cierre), estado, evidencia, acta y aprobador;
     para C4 se muestra el historial de checkpoints y su formulario; para el
     resto, un botón «Decidir» con estado, acta, aprobador y observaciones.

   · Página de estrategia (estrategia.html): pestaña «Ciclo y compuertas» con
     el resumen (avance y siguiente compuerta) y la lista del periodo.

   Consume únicamente la API aditiva del servidor:
     GET  /api/estrategia/compuertas?periodo=
     GET  /api/estrategia/compuertas/catalogo?ambito=
     POST /api/estrategia/compuertas/<codigo>/decidir
     POST /api/estrategia/compuertas/control
     GET  /api/estrategia/unidades?periodo=
     POST /api/estrategia/objetivos/<codigo>/unidad
   ========================================================================== */
(function (window, document) {
  'use strict';
  if (window.APP_COMPUERTAS_ESTRATEGIA) return;

  var API = {
    compuertas: '/api/estrategia/compuertas',
    catalogo: '/api/estrategia/compuertas/catalogo',
    decidir: '/api/estrategia/compuertas/',
    control: '/api/estrategia/compuertas/control',
    unidades: '/api/estrategia/unidades',
    objetivoUnidad: '/api/estrategia/objetivos/'
  };
  var PERIODO_DEFECTO = '2027';
  /* Etiquetas del catálogo gestion_cfg.compuerta.tipo. */
  var TIPOS = {
    construccion: 'Construcción',
    control: 'Control',
    cambio: 'Cambio',
    cierre: 'Cierre'
  };
  /* Estados de gestion_app.estrategia_compuerta.estado. */
  var ESTADOS = {
    pendiente: 'Pendiente',
    en_curso: 'En curso',
    cumplida: 'Cumplida',
    no_cumplida: 'No cumplida',
    reprogramada: 'Reprogramada'
  };
  var BADGE_A4 = {
    pendiente: 'b-gris',
    en_curso: 'b-warn',
    cumplida: 'b-ok',
    no_cumplida: 'b-bad',
    reprogramada: 'b-info'
  };
  var BADGE_B2 = {
    pendiente: 'p-info',
    en_curso: 'p-warn',
    cumplida: 'p-ok',
    no_cumplida: 'p-bad',
    reprogramada: 'p-warn'
  };
  var ESTADOS_DECISION = ['cumplida', 'en_curso', 'pendiente', 'no_cumplida', 'reprogramada'];
  /* Etiqueta visual del tipo de compuerta, con las clases que ya existen en
     cada página (A4 usa b-*, B2 usa p-*). */
  var BADGE_TIPO_A4 = {
    construccion: 'b-info',
    control: 'b-warn',
    cambio: 'b-bad',
    cierre: 'b-ok'
  };
  var BADGE_TIPO_B2 = {
    construccion: 'p-info',
    control: 'p-warn',
    cambio: 'p-bad',
    cierre: 'p-ok'
  };
  /* Respaldo local del requisito de acta: la API ya publica `requiere_acta`
     (C2, C3, C5 y C6), pero algunas respuestas antiguas no lo incluían. */
  var ACTA_OBLIGATORIA = { C2: true, C3: true, C5: true, C6: true };
  /* Compuertas cuya decisión exige el permiso `aprobar` (contrato del API). */
  var COMPUERTAS_APROBAR = ['C2','C3','C5','C6'];
  /* Traducción de los códigos de error que devuelve la API. El `mensaje` del
     backend tiene prioridad; este mapa es el respaldo y cubre además los
     códigos que la capa de datos devuelve sin texto (retroceso_no_permitido,
     no_persistido, acta_requerida, etc.). */
  var ERRORES = {
    /* Sesión y permisos */
    sesion_no_valida: 'La sesión no es válida. Inicie sesión de nuevo para operar las compuertas.',
    sin_permiso: 'Su perfil no tiene permiso para esta operación sobre las compuertas de estrategia.',
    sin_permiso_aprobar: 'Para aprobar esta compuerta se necesita el permiso de aprobación. La decisión no se registró.',
    permiso_no_verificable: 'No se pudo verificar el permiso de la sesión. Vuelva a iniciar sesión.',
    /* Cuerpo y campos de la escritura */
    cuerpo_invalido: 'La petición no tiene el formato esperado. Recargue la página e inténtelo de nuevo.',
    periodo_requerido: 'Indique el periodo estratégico (AAAA) antes de registrar.',
    periodo_inexistente: 'El periodo estratégico no existe; no se guardó nada. Elija un periodo registrado.',
    estado_requerido: 'Seleccione el estado de la compuerta antes de registrar la decisión.',
    estado_invalido: 'El estado seleccionado no es válido para la compuerta.',
    evidencia_invalida: 'La evidencia debe ser un objeto JSON válido.',
    acta_invalida: 'La referencia del acta no es válida: debe ser texto de hasta 80 caracteres.',
    aprobado_por_invalido: 'El aprobador no es válido: debe ser texto de hasta 160 caracteres.',
    fecha_invalida: 'La fecha no es válida: use el formato AAAA-MM-DD.',
    observaciones_invalidas: 'Las observaciones deben ser texto.',
    /* Reglas de la decisión */
    acta_requerida: 'Esta compuerta exige acta para marcarse como cumplida.',
    retroceso_no_permitido: 'La compuerta ya está cumplida. Para reabrirla (pendiente o en curso) registre el acta y las observaciones.',
    compuerta_desconocida: 'La compuerta no pertenece al ciclo estratégico C0–C6.',
    /* Unidades de negocio y objetivos */
    unidad_invalida: 'La unidad de negocio debe ser texto o quedar vacía para liberar el objetivo.',
    unidad_desconocida: 'La unidad de negocio no existe en el catálogo o está inactiva.',
    objetivo_no_encontrado: 'El objetivo estratégico no existe en el periodo seleccionado; no se asignó la unidad.',
    /* Persistencia, límites y red */
    no_persistido: 'No se pudo guardar el cambio en la base de datos. Vuelva a intentarlo en unos segundos.',
    demasiadas_peticiones: 'Se hicieron demasiadas peticiones seguidas. Espere unos segundos.',
    recurso_no_encontrado: 'El recurso solicitado no existe. Actualice la página e inténtelo de nuevo.',
    servidor_no_disponible: 'El servidor no pudo completar la operación. Vuelva a intentarlo en unos segundos.',
    sin_conexion: 'No se pudo conectar con el servidor. Revise la red e inténtelo de nuevo.'
  };

  var S = {
    ambito: 'proyecto',
    periodo: PERIODO_DEFECTO,
    compuertas: [],
    datos: null,
    vista: 'compuertas',
    cargando: false,
    modal: null,
    foco: null
  };

  /* ------------------------------------------------------------- utilidades */
  function $(id) { return document.getElementById(id); }

  function esc(v) { return window.esc(v); }

  function texto(v) {
    return v == null ? '' : String(v).trim();
  }

  function valorCampo(id) {
    var el = $(id);
    return el ? texto(el.value) : '';
  }

  function fechaCorta(valor) {
    var t = texto(valor);
    if (!t) return '—';
    return t.replace('T', ' ').slice(0, 10);
  }

  function fechaHoyIso() {
    var f = new Date();
    return f.getFullYear() + '-' + ('0' + (f.getMonth() + 1)).slice(-2) + '-' +
      ('0' + f.getDate()).slice(-2);
  }

  function porcentaje(valor, decimales) {
    var n = Number(valor);
    if (!isFinite(n)) return '—';
    var d = decimales == null ? 1 : decimales;
    return (n * 100).toFixed(d).replace('.', ',') + ' %';
  }

  /* Evidencia es un JSONB libre: se muestra como nota o pares clave/valor. */
  function textoEvidencia(valor) {
    if (valor === null || valor === undefined || valor === '') return '—';
    if (typeof valor === 'string') return valor;
    if (typeof valor === 'number' || typeof valor === 'boolean') return String(valor);
    if (Array.isArray(valor)) {
      if (!valor.length) return '—';
      return valor.map(textoEvidencia).join(' · ');
    }
    if (typeof valor === 'object') {
      if (valor.nota) return texto(valor.nota);
      var claves = Object.keys(valor);
      if (!claves.length) return '—';
      return claves.map(function (k) {
        var v = valor[k];
        return k + ': ' + ((v && typeof v === 'object') ? JSON.stringify(v) : String(v));
      }).join(' · ');
    }
    return String(valor);
  }

  function nombreEstado(estado) {
    return ESTADOS[estado] || texto(estado) || 'Pendiente';
  }

  function nombreTipo(tipo) {
    return TIPOS[tipo] || texto(tipo) || '—';
  }

  /* Etiqueta visual del tipo de compuerta. Si la API no publica el tipo se
     deduce del código (C4 = control) y, en último caso, no se inventa color. */
  function tipoCompuerta(compuerta) {
    var tipo = texto(compuerta && compuerta.tipo).toLowerCase();
    if (TIPOS[tipo]) return tipo;
    return texto(compuerta && compuerta.codigo).toUpperCase() === 'C4' ? 'control' : '';
  }

  function badgeTipoA4(compuerta) {
    var tipo = tipoCompuerta(compuerta);
    return '<span class="a4-badge ' + (BADGE_TIPO_A4[tipo] || 'b-info') +
      '" title="Tipo de compuerta: ' + esc(nombreTipo(tipo)) + '">' +
      esc(nombreTipo(tipo)) + '</span>';
  }

  function badgeTipoB2(compuerta) {
    var tipo = tipoCompuerta(compuerta);
    return '<span class="b2-pill ' + (BADGE_TIPO_B2[tipo] || 'p-info') +
      '" title="Tipo de compuerta: ' + esc(nombreTipo(tipo)) + '">' +
      esc(nombreTipo(tipo)) + '</span>';
  }

  /* ¿La compuerta exige acta para marcarse como cumplida? La API manda; el
     mapa local cubre respuestas antiguas y deja C3 cubierta. */
  function requiereActa(compuerta) {
    if (!compuerta) return false;
    if (typeof compuerta.requiere_acta === 'boolean') return compuerta.requiere_acta;
    if (tipoCompuerta(compuerta) === 'control') return false;
    return ACTA_OBLIGATORIA[texto(compuerta.codigo).toUpperCase()] === true;
  }

  function badgeActaA4(compuerta) {
    return requiereActa(compuerta)
      ? ' <span class="a4-badge b-warn" title="El acta es obligatoria para marcarla como cumplida">Acta obligatoria</span>'
      : '';
  }

  function badgeActaB2(compuerta) {
    return requiereActa(compuerta)
      ? ' <span class="b2-pill p-warn" title="Acta obligatoria para marcarla como cumplida">Acta obligatoria</span>'
      : '';
  }

  /* ¿La decisión exige el permiso `aprobar` (C2, C5 y C6)? */
  function exigeAprobar(codigo) {
    return COMPUERTAS_APROBAR.indexOf(texto(codigo).toUpperCase()) !== -1;
  }

  /* Mensaje en español para un fallo del API.
     Prioridad: `mensaje` del backend > mapa local por código > por estado HTTP
     > mensaje de red > texto genérico. `contexto` ('aprobar' | 'editar')
     distingue el 403 de la decisión de compuertas que requieren aprobación. */
  function mensajeError(error, contexto) {
    var datos = (error && error.datos) || {};
    var codigo = texto(datos.error);
    var delBackend = texto(datos.mensaje);
    if (delBackend) return delBackend;
    if (codigo === 'sin_permiso' && contexto === 'aprobar') return ERRORES.sin_permiso_aprobar;
    if (codigo && ERRORES[codigo]) return ERRORES[codigo];
    var status = Number(error && error.status) || 0;
    if (status === 401) return ERRORES.sesion_no_valida;
    if (status === 403) {
      return contexto === 'aprobar' ? ERRORES.sin_permiso_aprobar : ERRORES.sin_permiso;
    }
    if (status === 404) return ERRORES.recurso_no_encontrado;
    if (status === 429) return ERRORES.demasiadas_peticiones;
    if (status >= 500) return ERRORES.servidor_no_disponible;
    if (!status && !codigo) return ERRORES.sin_conexion;
    return texto(error && error.message) || 'No se pudo completar la operación.';
  }

  /* Aviso de error en el contenedor accesible del formulario o del panel.
     El HTML declara role="alert"/aria-live, así que basta actualizar el texto;
     nunca se deshabilita el formulario y el aviso se limpia al reintentar. */
  function ponerError(caja, mensaje) {
    if (!caja) return;
    var oculto = !mensaje;
    caja.textContent = mensaje || '';
    caja.hidden = oculto;
    if (caja.classList) caja.classList.toggle('a4-oculto', oculto);
    try {
      caja.setAttribute('aria-hidden', oculto ? 'true' : 'false');
    } catch (e) {}
  }

  /* fetch con credenciales y error del cuerpo (no sólo el código HTTP). */
  function api(ruta, opciones) {
    var o = opciones || {};
    var cabeceras = { 'Accept': 'application/json' };
    var cfg = { method: o.method || 'GET', headers: cabeceras, credentials: 'same-origin' };
    if (o.body !== undefined) {
      cfg.body = typeof o.body === 'string' ? o.body : JSON.stringify(o.body);
      cabeceras['Content-Type'] = 'application/json';
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.text().then(function (respuesta) {
        var datos = null;
        try { datos = respuesta ? JSON.parse(respuesta) : null; } catch (e) { datos = { texto: respuesta }; }
        if (!r.ok || (datos && datos.ok === false)) {
          var err = new Error(mensajeError({ status: r.status, datos: datos }));
          err.status = r.status;
          err.datos = datos;
          throw err;
        }
        return datos;
      });
    });
  }

  function urlCompuertas(periodo) {
    return API.compuertas + '?periodo=' + encodeURIComponent(periodo);
  }

  function compuertaPorCodigo(codigo) {
    for (var i = 0; i < S.compuertas.length; i++) {
      if (S.compuertas[i].codigo === codigo) return S.compuertas[i];
    }
    return null;
  }

  function filaNota(textoFila, columnas) {
    return '<tr><td colspan="' + columnas + '"><div class="a4-nota">' +
      esc(textoFila) + '</div></td></tr>';
  }

  /* ==================================================================== A4 */
  /* Página compuertas.html: selector de ámbito y panel del ciclo C0–C6.   */
  /* ==================================================================== */

  function periodoA4() {
    var v = valorCampo('a4-estrategia-periodo');
    return /^[0-9]{4}$/.test(v) ? v : PERIODO_DEFECTO;
  }

  function avisoA4(mensaje, tipo) {
    var caja = $('a4-estrategia-aviso');
    if (!caja) return;
    clearTimeout(avisoA4._t);
    caja.textContent = mensaje || '';
    caja.className = 'a4-aviso' + (tipo === 'error' ? ' error' : (tipo === 'ok' ? ' ok' : '')) +
      (mensaje ? '' : ' a4-oculto');
    /* Los errores quedan visibles hasta reintentar o recargar el ciclo; el
       resto de avisos se oculta solo para no tapar la tabla. */
    if (mensaje && tipo !== 'error') {
      avisoA4._t = setTimeout(function () { caja.classList.add('a4-oculto'); }, 7000);
    }
  }

  function kpiA4(valor, etiqueta, malo) {
    return '<div class="a4-kpi' + (malo ? ' bad' : '') + '"><div class="v">' +
      esc(valor) + '</div><div class="l">' + esc(etiqueta) + '</div></div>';
  }

  /* Ámbito inicial: ?ambito=estrategia o el valor por defecto (proyecto). */
  function ambitoInicial() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      return params.get('ambito') === 'estrategia' ? 'estrategia' : 'proyecto';
    } catch (e) {
      return /[?&]ambito=estrategia(&|$)/.test(window.location.search || '') ? 'estrategia' : 'proyecto';
    }
  }

  function aplicarAmbito(valor, recargar) {
    S.ambito = valor === 'estrategia' ? 'estrategia' : 'proyecto';
    if (document.body) {
      document.body.classList.toggle('a4-ambito-estrategia', S.ambito === 'estrategia');
    }
    var panel = $('a4-panel-estrategia');
    if (panel) panel.hidden = S.ambito !== 'estrategia';
    var selector = $('a4-ambito');
    if (selector && selector.value !== S.ambito) selector.value = S.ambito;
    if (S.ambito === 'estrategia' && (recargar || !S.datos)) cargarA4();
  }

  /* `conservarAviso` evita que la recarga posterior a una decisión borre el
     mensaje de éxito recién mostrado. */
  function cargarA4(conservarAviso) {
    if (S.cargando) return Promise.resolve();
    S.cargando = true;
    var periodo = periodoA4();
    S.periodo = periodo;
    /* Reintento: se retira el error anterior mientras se vuelve a consultar. */
    if (!conservarAviso) avisoA4('');
    var cuerpo = $('a4-estrategia-body');
    if (cuerpo) cuerpo.innerHTML = filaNota('Cargando compuertas del ciclo estratégico…', 8);
    return api(urlCompuertas(periodo)).then(function (datos) {
      S.datos = datos;
      pintarA4(datos);
      if (!conservarAviso) avisoA4('');
    }).catch(function (error) {
      var mensaje = mensajeError(error);
      if (cuerpo) cuerpo.innerHTML = filaNota('No se pudo cargar el ciclo: ' + mensaje, 8);
      avisoA4('No se pudo cargar el ciclo estratégico: ' + mensaje, 'error');
    }).then(function () {
      S.cargando = false;
    });
  }

  function pintarA4(datos) {
    datos = datos || {};
    var resumen = datos.resumen || {};
    var estado = datos.estado || {};
    var compuertas = estado.compuertas || [];
    S.compuertas = compuertas;
    S.periodo = resumen.periodo || estado.periodo || S.periodo;

    var modo = $('a4-estrategia-modo');
    if (modo) {
      modo.textContent = 'Ámbito Estrategia · ' + compuertas.length + ' compuertas · periodo ' +
        (S.periodo || '—');
      modo.className = 'a4-badge b-info';
    }

    var kpis = $('a4-estrategia-kpis');
    if (kpis) {
      var cumplidas = (resumen.cumplidas || []).length;
      var noCumplidas = (resumen.no_cumplidas || []).length;
      kpis.innerHTML =
        kpiA4(porcentaje(resumen.avance, 1), 'Avance del ciclo') +
        kpiA4(cumplidas + ' de ' + (resumen.total || compuertas.length), 'Compuertas cumplidas') +
        kpiA4(noCumplidas, 'No cumplidas', noCumplidas > 0) +
        kpiA4(resumen.siguiente || '—', 'Siguiente compuerta') +
        kpiA4(S.periodo || '—', 'Periodo');
    }

    pintarTablaA4(compuertas);
    pintarControlA4(compuertas);
  }

  function accionesCompuertaA4(c) {
    if (tipoCompuerta(c) === 'control') {
      return '<button class="a4-btn mini" type="button" data-checkpoint="' + esc(c.codigo) +
        '" aria-label="Registrar checkpoint de control ' + esc(c.codigo) + '">Registrar checkpoint</button>';
    }
    return '<button class="a4-btn mini primary" type="button" data-decidir="' + esc(c.codigo) +
      '" aria-label="Decidir compuerta ' + esc(c.codigo) + '">Decidir</button>';
  }

  function pintarTablaA4(compuertas) {
    var cuerpo = $('a4-estrategia-body');
    if (!cuerpo) return;
    if (!compuertas.length) {
      cuerpo.innerHTML = filaNota('Sin compuertas de estrategia en el catálogo.', 8);
      return;
    }
    cuerpo.innerHTML = compuertas.map(function (c) {
      var estado = texto(c.estado) || 'pendiente';
      var badgeEstado = '<span class="a4-badge ' + (BADGE_A4[estado] || 'b-gris') + '">' +
        esc(nombreEstado(estado)) + '</span>';
      var criterios = (c.criterios || []).length;
      var detalle = (c.aprueba ? 'Aprueba ' + texto(c.aprueba) : 'Sin aprobador declarado') +
        ' · ' + criterios + ' criterio(s)' +
        (c.sla_dias != null ? ' · SLA ' + c.sla_dias + ' d' : '');
      return '<tr data-compuerta="' + esc(c.codigo) + '">' +
        '<td><b>' + esc(c.codigo) + '</b></td>' +
        '<td>' + esc(c.nombre || '—') + '<div class="a4-nota">' + esc(detalle) + '</div></td>' +
        '<td>' + badgeTipoA4(c) + '</td>' +
        '<td>' + badgeEstado + badgeActaA4(c) + '</td>' +
        '<td>' + esc(textoEvidencia(c.evidencia)) + '</td>' +
        '<td>' + esc(texto(c.acta) || '—') + '</td>' +
        '<td>' + esc(texto(c.aprobado_por) || '—') + '</td>' +
        '<td>' + accionesCompuertaA4(c) + '</td></tr>';
    }).join('');
    Array.prototype.slice.call(cuerpo.querySelectorAll('[data-decidir]')).forEach(function (b) {
      b.addEventListener('click', function () {
        abrirModalDecision(b.getAttribute('data-decidir'));
      });
    });
    Array.prototype.slice.call(cuerpo.querySelectorAll('[data-checkpoint]')).forEach(function (b) {
      b.addEventListener('click', function () {
        irFormularioControl();
      });
    });
  }

  function pintarControlA4(compuertas) {
    var c4 = null;
    for (var i = 0; i < compuertas.length; i++) {
      if (compuertas[i].tipo === 'control' || compuertas[i].codigo === 'C4') {
        c4 = compuertas[i];
        break;
      }
    }
    var resumen = $('a4-c4-resumen');
    if (resumen) {
      resumen.textContent = c4
        ? 'Última medición: ' + fechaCorta(c4.fecha) + ' · ' + nombreEstado(c4.estado) +
          (texto(c4.aprobado_por) ? ' · aprobada por ' + texto(c4.aprobado_por) : '') +
          ' · ' + ((c4.historial || []).length) + ' checkpoint(s) en el periodo.'
        : 'Sin compuerta de control en el catálogo.';
    }
    var cuerpo = $('a4-c4-historial-body');
    if (!cuerpo) return;
    var historial = (c4 && c4.historial) || [];
    if (!historial.length) {
      cuerpo.innerHTML = filaNota('Sin checkpoints registrados en el periodo.', 5);
      return;
    }
    cuerpo.innerHTML = historial.map(function (h) {
      var estado = texto(h.estado) || 'pendiente';
      return '<tr><td>' + esc(fechaCorta(h.fecha)) + '</td>' +
        '<td><span class="a4-badge ' + (BADGE_A4[estado] || 'b-gris') + '">' +
        esc(nombreEstado(estado)) + '</span></td>' +
        '<td>' + esc(texto(h.aprobado_por) || '—') + '</td>' +
        '<td>' + esc(textoEvidencia(h.evidencia)) + '</td>' +
        '<td>' + esc(texto(h.observaciones) || '—') + '</td></tr>';
    }).join('');
  }

  function irFormularioControl() {
    var form = $('a4-c4-form');
    if (!form) return;
    if (form.scrollIntoView) form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    var fecha = $('a4-c4-fecha');
    if (fecha) {
      if (!fecha.value) fecha.value = fechaHoyIso();
      try { fecha.focus(); } catch (e) {}
    }
  }

  /* --------------------------- Modal de decisión (C0–C3, C5, C6) ------- */
  function abrirModalDecision(codigo) {
    var compuerta = compuertaPorCodigo(codigo);
    var modal = $('a4-modal-estrategia');
    if (!compuerta || !modal) return;
    S.modal = { codigo: codigo, compuerta: compuerta };
    S.foco = document.activeElement;

    var tipo = tipoCompuerta(compuerta);
    var actaObligatoria = requiereActa(compuerta);
    var titulo = $('a4-estrategia-titulo-modal');
    if (titulo) titulo.textContent = 'Decidir compuerta ' + codigo +
      (compuerta.nombre ? ' · ' + compuerta.nombre : '');
    var desc = $('a4-estrategia-desc');
    if (desc) {
      desc.textContent = 'Tipo de compuerta: ' + nombreTipo(tipo) + '. ' +
        (actaObligatoria
          ? 'Esta compuerta exige acta para marcarse como cumplida. '
          : '') +
        'La decisión se registra en el periodo ' + periodoA4() +
        ' con el aprobador y las observaciones.';
    }
    var estadoSel = $('a4-estrategia-estado');
    if (estadoSel) {
      estadoSel.value = ESTADOS_DECISION.indexOf(compuerta.estado) !== -1
        ? compuerta.estado : 'cumplida';
    }
    var acta = $('a4-estrategia-acta');
    if (acta) {
      acta.value = texto(compuerta.acta);
      /* Requisito de acta visible también en el campo (C2, C3, C5 y C6). */
      if (acta.placeholder !== undefined) {
        acta.placeholder = actaObligatoria
          ? 'Obligatoria para marcarla como cumplida (F09/F12)'
          : 'Referencia del acta F09/F12';
      }
      try {
        acta.setAttribute('aria-required', actaObligatoria ? 'true' : 'false');
      } catch (e) {}
    }
    var aprobado = $('a4-estrategia-aprobado');
    if (aprobado) aprobado.value = texto(compuerta.aprobado_por);
    var observaciones = $('a4-estrategia-observaciones');
    if (observaciones) observaciones.value = '';
    ponerError($('a4-estrategia-error'), '');
    var confirmar = $('a4-estrategia-confirmar');
    if (confirmar) {
      confirmar.disabled = false;
      confirmar.textContent = 'Registrar decisión';
    }
    modal.hidden = false;
    setTimeout(function () {
      var primero = $('a4-estrategia-estado');
      if (primero) {
        try { primero.focus(); } catch (e) {}
      }
    }, 30);
  }

  function cerrarModalDecision() {
    var modal = $('a4-modal-estrategia');
    if (modal) modal.hidden = true;
    S.modal = null;
    /* Cerrar (o cancelar) limpia el aviso del modal: al reabrir no queda pegado. */
    ponerError($('a4-estrategia-error'), '');
    var foco = S.foco;
    S.foco = null;
    var confirmar = $('a4-estrategia-confirmar');
    if (confirmar) {
      confirmar.disabled = false;
      confirmar.textContent = 'Registrar decisión';
    }
    if (foco && typeof foco.focus === 'function') {
      try { foco.focus(); } catch (e) {}
    }
  }

  function confirmarDecision() {
    var mod = S.modal;
    if (!mod) return;
    var estado = valorCampo('a4-estrategia-estado');
    var acta = valorCampo('a4-estrategia-acta');
    var aprobado = valorCampo('a4-estrategia-aprobado');
    var observaciones = valorCampo('a4-estrategia-observaciones');
    var cajaError = $('a4-estrategia-error');

    function fallar(mensaje, foco) {
      ponerError(cajaError, mensaje);
      if (foco && foco.focus) {
        try { foco.focus(); } catch (e) {}
      }
    }

    if (!estado) {
      fallar(ERRORES.estado_requerido, $('a4-estrategia-estado'));
      return;
    }
    if (requiereActa(mod.compuerta) && estado === 'cumplida' && !acta) {
      fallar('El acta es obligatoria para marcar la compuerta ' + mod.codigo +
        ' como cumplida.', $('a4-estrategia-acta'));
      return;
    }
    /* Reintento: se limpia el aviso anterior antes de volver a llamar al API. */
    ponerError(cajaError, '');
    var confirmar = $('a4-estrategia-confirmar');
    if (confirmar) {
      confirmar.disabled = true;
      confirmar.textContent = 'Registrando…';
    }
    api(API.decidir + encodeURIComponent(mod.codigo) + '/decidir', {
      method: 'POST',
      body: {
        periodo: periodoA4(),
        estado: estado,
        acta: acta || null,
        aprobado_por: aprobado || null,
        observaciones: observaciones || null,
        /* La evidencia se conserva: el formulario de decisión no la edita. */
        evidencia: mod.compuerta.evidencia || {}
      }
    }).then(function (resultado) {
      var mensaje = 'Compuerta ' + mod.codigo + ' registrada como ' +
        nombreEstado((resultado && resultado.estado) || estado).toLowerCase() + '.';
      cerrarModalDecision();
      avisoA4(mensaje, 'ok');
      return cargarA4(true);
    }).catch(function (error) {
      fallar(mensajeError(error, exigeAprobar(mod.codigo) ? 'aprobar' : 'editar'), null);
      if (confirmar) {
        confirmar.disabled = false;
        confirmar.textContent = 'Registrar decisión';
      }
    });
  }

  function cicloFoco(ev, modal) {
    var focos = Array.prototype.slice.call(modal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
      'textarea:not([disabled]), a[href]'
    ));
    if (!focos.length) return;
    var primero = focos[0];
    var ultimo = focos[focos.length - 1];
    /* Si el foco se escapó del diálogo, se devuelve al primer campo. */
    if (!modal.contains(document.activeElement)) {
      ev.preventDefault();
      primero.focus();
      return;
    }
    if (ev.shiftKey && document.activeElement === primero) {
      ev.preventDefault();
      ultimo.focus();
    } else if (!ev.shiftKey && document.activeElement === ultimo) {
      ev.preventDefault();
      primero.focus();
    }
  }

  /* --------------------------- Formulario de checkpoint de C4 ---------- */
  function registrarCheckpoint(ev) {
    if (ev) ev.preventDefault();
    var fecha = valorCampo('a4-c4-fecha');
    var estado = valorCampo('a4-c4-estado') || 'en_curso';
    var aprobado = valorCampo('a4-c4-aprobado');
    var evidencia = valorCampo('a4-c4-evidencia');
    var observaciones = valorCampo('a4-c4-observaciones');
    var errorEl = $('a4-c4-error');
    var boton = $('a4-c4-enviar');

    if (!fecha) {
      ponerError(errorEl, 'Indique la fecha del checkpoint.');
      var campoFecha = $('a4-c4-fecha');
      if (campoFecha) campoFecha.focus();
      return;
    }
    /* Reintento: se limpia el aviso anterior antes de volver a llamar al API. */
    ponerError(errorEl, '');
    if (boton) {
      boton.disabled = true;
      boton.textContent = 'Registrando…';
    }
    api(API.control, {
      method: 'POST',
      body: {
        periodo: periodoA4(),
        estado: estado,
        fecha: fecha,
        aprobado_por: aprobado || null,
        observaciones: observaciones || null,
        evidencia: evidencia ? { nota: evidencia } : {}
      }
    }).then(function () {
      ponerError(errorEl, '');
      avisoA4('Checkpoint de control registrado para el periodo ' + periodoA4() + '.', 'ok');
      var form = $('a4-c4-form');
      if (form) form.reset();
      var campoFecha = $('a4-c4-fecha');
      if (campoFecha) campoFecha.value = fechaHoyIso();
      var campoEstado = $('a4-c4-estado');
      if (campoEstado) campoEstado.value = 'en_curso';
      return cargarA4(true);
    }).catch(function (error) {
      ponerError(errorEl, mensajeError(error, 'editar'));
    }).then(function () {
      if (boton) {
        boton.disabled = false;
        boton.textContent = 'Registrar checkpoint';
      }
    });
  }

  function inicializarA4() {
    var selector = $('a4-ambito');
    if (!selector) return;
    var inicial = ambitoInicial();
    selector.value = inicial;
    selector.addEventListener('change', function () {
      aplicarAmbito(selector.value, true);
    });
    aplicarAmbito(inicial, false);

    var refrescar = $('a4-estrategia-refresh');
    if (refrescar) refrescar.addEventListener('click', function () { cargarA4(); });

    var periodo = $('a4-estrategia-periodo');
    if (periodo) {
      periodo.addEventListener('change', function () {
        if (S.ambito === 'estrategia') cargarA4();
      });
    }

    var form = $('a4-c4-form');
    if (form) form.addEventListener('submit', registrarCheckpoint);
    var fecha = $('a4-c4-fecha');
    if (fecha && !fecha.value) fecha.value = fechaHoyIso();

    var cancelar = $('a4-estrategia-cancelar');
    if (cancelar) cancelar.addEventListener('click', cerrarModalDecision);
    var confirmar = $('a4-estrategia-confirmar');
    if (confirmar) confirmar.addEventListener('click', confirmarDecision);
    var modal = $('a4-modal-estrategia');
    if (modal) {
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) cerrarModalDecision();
      });
    }
    document.addEventListener('keydown', function (ev) {
      var m = $('a4-modal-estrategia');
      if (!m || m.hidden) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        cerrarModalDecision();
      } else if (ev.key === 'Tab') {
        cicloFoco(ev, m);
      }
    });
  }

  /* ==================================================================== B2 */
  /* Página estrategia.html: pestaña «Ciclo y compuertas» (sólo lectura).  */
  /* ==================================================================== */

  function periodoB2() {
    var v = valorCampo('b2-periodo');
    return /^[0-9]{4}$/.test(v) ? v : PERIODO_DEFECTO;
  }

  function avisoB2(mensaje, esError) {
    var caja = $('b2-ciclo-aviso');
    if (!caja) return;
    caja.hidden = !mensaje;
    caja.className = 'b2-aviso' + (esError ? ' error' : '');
    caja.textContent = mensaje || '';
  }

  function chipB2(etiqueta, valor) {
    return '<span class="b2-chip">' + esc(etiqueta) + ' <b>' + esc(valor) + '</b></span>';
  }

  /* ------------------------------- tira de compuertas C0–C6 (compartida) --
     La tira la dibuja assets/compuertas_gates.js, el mismo componente que usa
     el diseñador de proyecto (G0–G6). Aquí sólo se adaptan los datos de
     /api/estrategia/compuertas y se conecta la tarjeta con la página de
     gestión (equivalente al botón «Gestionar compuertas · Estrategia»). */
  function abrirGestionEstrategia() {
    window.location.href = 'compuertas.html?ambito=estrategia';
  }

  /* Normaliza la lista para la tira compartida.
     `exigible` es el único dato que decide el tratamiento «No exigible»: la
     tarjeta se pinta con borde discontinuo y chip b-noex sólo cuando la API
     publica `exigible === false`. Si la respuesta no trae el campo (cliente o
     respuesta antigua) la compuerta se trata como exigible, igual que las
     compuertas de proyecto G0–G6, para no degradar una tarjeta blanca a
     «No exigible» por omisión. El endpoint ya publica `exigible` desde
     gestion_cfg.compuerta, así que el caso normal es el valor real de la BD. */
  function etapasTira(compuertas) {
    return (compuertas || []).map(function (c) {
      var etapa = {};
      for (var clave in c) {
        if (Object.prototype.hasOwnProperty.call(c, clave)) etapa[clave] = c[clave];
      }
      etapa.exigible = c.exigible === false ? false : true;
      return etapa;
    });
  }

  function pintarTiraB2(compuertas) {
    var tira = $('b2-ciclo-tira');
    if (!tira) return;
    if (!window.APP_GATES) {
      tira.innerHTML = '<div class="gestion-gates-hueco">No se pudo cargar el ' +
        'componente compartido de compuertas.</div>';
      return;
    }
    if (!compuertas.length) {
      APP_GATES.hueco(tira,
        'Sin compuertas de estrategia en el catálogo para este periodo.');
      return;
    }
    APP_GATES.pintar(tira, APP_GATES.desdeEstrategia(etapasTira(compuertas)), {
      mostrarEstado: true,
      accion: 'Gestionar compuerta',
      etiqueta: 'Tira de compuertas del ciclo estratégico C0–C6',
      onSeleccionar: abrirGestionEstrategia
    });
  }

  /* Conmutador «Compuertas | Tabla»: la tira es la vista principal y la tabla
     existente queda accesible como vista secundaria. */
  function aplicarVistaB2(vista) {
    S.vista = vista === 'tabla' ? 'tabla' : 'compuertas';
    var tira = $('b2-ciclo-tira');
    var tabla = $('b2-ciclo-tabla-vista');
    var botonTira = $('b2-ciclo-vista-compuertas');
    var botonTabla = $('b2-ciclo-vista-tabla');
    if (tira) tira.hidden = S.vista !== 'compuertas';
    if (tabla) tabla.hidden = S.vista !== 'tabla';
    if (botonTira) {
      botonTira.classList.toggle('activo', S.vista === 'compuertas');
      botonTira.setAttribute('aria-pressed', S.vista === 'compuertas' ? 'true' : 'false');
    }
    if (botonTabla) {
      botonTabla.classList.toggle('activo', S.vista === 'tabla');
      botonTabla.setAttribute('aria-pressed', S.vista === 'tabla' ? 'true' : 'false');
    }
  }

  function cargarB2() {
    if (S.cargando) return Promise.resolve();
    S.cargando = true;
    S.periodo = periodoB2();
    /* Reintento: el aviso anterior no se queda pegado a la tabla. */
    avisoB2('');
    var cuerpo = document.querySelector('#b2-ciclo-tabla tbody');
    if (cuerpo) {
      cuerpo.innerHTML = '<tr><td colspan="7" class="b2-vacio">Cargando compuertas del ciclo…</td></tr>';
    }
    if (window.APP_GATES) {
      APP_GATES.hueco($('b2-ciclo-tira'), 'Cargando compuertas del ciclo estratégico…');
    }
    return api(urlCompuertas(S.periodo)).then(function (datos) {
      S.datos = datos;
      pintarB2(datos);
    }).catch(function (error) {
      var mensaje = mensajeError(error);
      if (cuerpo) {
        cuerpo.innerHTML = '<tr><td colspan="7" class="b2-vacio">No se pudo cargar el ciclo: ' +
          esc(mensaje) + '</td></tr>';
      }
      if (window.APP_GATES) {
        APP_GATES.hueco($('b2-ciclo-tira'), 'No se pudo cargar el ciclo: ' + mensaje);
      }
      avisoB2('No se pudo cargar el ciclo estratégico: ' + mensaje, true);
    }).then(function () {
      S.cargando = false;
    });
  }

  function pintarB2(datos) {
    datos = datos || {};
    var estado = datos.estado || {};
    var resumen = datos.resumen || {};
    var compuertas = estado.compuertas || [];
    S.compuertas = compuertas;
    S.periodo = resumen.periodo || estado.periodo || S.periodo;
    avisoB2('');

    var chips = $('b2-ciclo-resumen');
    if (chips) {
      var cumplidas = (resumen.cumplidas || []).length;
      var noCumplidas = (resumen.no_cumplidas || []).length;
      chips.innerHTML =
        chipB2('Periodo', S.periodo || '—') +
        chipB2('Avance del ciclo', porcentaje(resumen.avance, 1)) +
        chipB2('Cumplidas', cumplidas + '/' + (resumen.total || compuertas.length)) +
        chipB2('No cumplidas', String(noCumplidas)) +
        chipB2('Siguiente compuerta', resumen.siguiente || '—');
    }

    var sub = $('b2-ciclo-sub');
    if (sub) {
      sub.textContent = 'Ciclo C0–C6 del periodo ' + (S.periodo || '—') + ': ' +
        (resumen.siguiente
          ? 'la siguiente compuerta a resolver es ' + resumen.siguiente + '.'
          : 'todas las compuertas de construcción, cambio y cierre están cumplidas.') +
        ' Las decisiones y los checkpoints de control se registran en la página de compuertas, ámbito Estrategia.';
    }

    pintarTiraB2(compuertas);

    var cuerpo = document.querySelector('#b2-ciclo-tabla tbody');
    if (!cuerpo) return;
    if (!compuertas.length) {
      cuerpo.innerHTML = '<tr><td colspan="7" class="b2-vacio">Sin compuertas de estrategia ' +
        'en el catálogo para este periodo.</td></tr>';
      return;
    }
    cuerpo.innerHTML = compuertas.map(function (c) {
      var estadoCompuerta = texto(c.estado) || 'pendiente';
      var detalle = (c.aprueba ? 'Aprueba ' + texto(c.aprueba) : 'Sin aprobador declarado') +
        ((c.criterios || []).length ? ' · ' + c.criterios.length + ' criterio(s)' : '');
      return '<tr data-compuerta="' + esc(c.codigo) + '">' +
        '<td class="cod">' + esc(c.codigo) + '</td>' +
        '<td>' + esc(c.nombre || '—') + '<div class="b2-nota" style="margin:2px 0 0">' +
        esc(detalle) + '</div></td>' +
        '<td>' + badgeTipoB2(c) + '</td>' +
        '<td><span class="b2-pill ' + (BADGE_B2[estadoCompuerta] || 'p-info') + '">' +
        esc(nombreEstado(estadoCompuerta)) + '</span>' + badgeActaB2(c) + '</td>' +
        '<td>' + esc(textoEvidencia(c.evidencia)) + '</td>' +
        '<td>' + esc(texto(c.acta) || '—') + '</td>' +
        '<td>' + esc(texto(c.aprobado_por) || '—') + '</td></tr>';
    }).join('');
  }

  function inicializarB2() {
    var panel = $('pn-ciclo');
    if (!panel) return;
    /* La pestaña puede activarse con clic, con flechas del teclado o al
       restaurar el estado; el observador del atributo hidden las cubre. */
    if (typeof window.MutationObserver === 'function') {
      var observador = new window.MutationObserver(function () {
        if (!panel.hidden) cargarB2();
      });
      observador.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    }
    var recargar = $('b2-ciclo-recargar');
    if (recargar) recargar.addEventListener('click', function () { cargarB2(); });
    var periodo = $('b2-periodo');
    if (periodo) {
      periodo.addEventListener('change', function () {
        if (!panel.hidden) cargarB2();
      });
    }
    /* Conmutador «Compuertas | Tabla». */
    var botonTira = $('b2-ciclo-vista-compuertas');
    if (botonTira) {
      botonTira.addEventListener('click', function () { aplicarVistaB2('compuertas'); });
    }
    var botonTabla = $('b2-ciclo-vista-tabla');
    if (botonTabla) {
      botonTabla.addEventListener('click', function () { aplicarVistaB2('tabla'); });
    }
    aplicarVistaB2(S.vista);
  }

  /* ------------------------------------------------------------- arranque */
  function iniciar() {
    if ($('a4-ambito')) inicializarA4();
    if ($('pn-ciclo')) inicializarB2();
  }

  window.APP_COMPUERTAS_ESTRATEGIA = {
    version: '6.1.0',
    cargar: function (periodo) {
      if (periodo) S.periodo = String(periodo);
      return $('pn-ciclo') ? cargarB2() : cargarA4();
    },
    compuertas: function () { return S.compuertas.slice(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
}(window, document));
