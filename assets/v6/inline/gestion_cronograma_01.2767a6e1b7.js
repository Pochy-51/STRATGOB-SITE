/* V6.1 · ARQ-07: extraído de gestion_cronograma (bloque inline) */

(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  /* A8: densidad de fila. ROW/BAR_H/BAR_TOP son mutables: al cambiar la
     densidad se recalculan y todo el render usa los nuevos valores. */
  var DENSIDADES = { compacta: { row: 24, bar: 10 }, normal: { row: 30, bar: 14 }, comoda: { row: 38, bar: 18 } };
  var ROW = 30, HEAD = 48, BAR_H = 14, BAR_TOP = 8;
  /* A8: columnas del Gantt. Las dos primeras son fijas (sticky) y no se
     pueden ocultar ni reordenar; el resto se puede mostrar/ocultar y reordenar. */
  var COLS_DEF = {
    wbs: { label: 'WBS', width: 64, fija: true },
    nombre: { label: 'Tarea', width: 190, fija: true },
    duracion: { label: 'Dur.', width: 58, num: true },
    inicio: { label: 'Inicio', width: 78 },
    fin: { label: 'Fin', width: 78 },
    holgura: { label: 'Holg.', width: 56, num: true },
    avance: { label: 'Avance', width: 96 },
    ini_real: { label: 'Ini. real', width: 92 },
    fin_real: { label: 'Fin real', width: 92 },
    recurso: { label: 'Recurso', width: 118 }
  };
  var COLS_ORDEN = ['wbs', 'nombre', 'duracion', 'inicio', 'fin', 'holgura', 'avance', 'ini_real', 'fin_real', 'recurso'];
  /* D1 · virtualización por ventana: con más de UMBRAL_VIRTUAL filas solo se
     pintan las visibles más un margen (arriba/abajo) y el resto se sustituye
     por dos filas espaciadoras que conservan el alto total. Por debajo del
     umbral se renderiza todo como siempre (proyectos de 64-113 tareas). */
  var UMBRAL_VIRTUAL = 300;
  var MARGEN_SUP = 12;
  var MARGEN_INF = 24;
  var MIN_VENTANA = 12;
  var ZOOM = { dia: 26, semana: 6.2, mes: 1.7, trimestre: 0.75, ano: 0.22 };
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

  /* B4 · RQ-123 · H-03 (WCAG 2.1.4): atajos de un solo carácter.
     La política es configurable y persistente. Por defecto solo actúan con el
     foco dentro del propio cronograma; nunca en el armazón ni en el resto de
     la página. El modo «off» desactiva todos los atajos de una tecla. */
  var ATAJOS_CLAVE = 'gestion_cg_atajos_v2';
  var ATAJOS_DEFECTO = {
    modo: 'componente', /* componente | pagina | off */
    mapa: {
      nueva: 'n', editar: 'e', duplicar: 'd', copiar: 'c',
      pegar: 'v', dependencia: 'l', eliminar: 'delete'
    }
  };
  var ATAJOS_ETIQUETA = {
    nueva: 'Nueva tarea', editar: 'Editar tarea', duplicar: 'Duplicar tarea',
    copiar: 'Copiar tarea', pegar: 'Pegar tarea',
    dependencia: 'Crear dependencia', eliminar: 'Eliminar tarea'
  };
  /* Teclas que no pueden asignarse: modificadores, navegación y las que usa la
     capa global de atajos del producto (g, /, ?). */
  var ATAJOS_RESERVADAS = ['g', '/', '?', ' ', 'enter', 'escape', 'esc', 'tab',
    'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'f10', 'shift', 'control', 'alt'];
  var ATAJOS_GLOBALES = ['n', '/', '?', 'g'];

  var E = {
    datos: null,
    modoDemo: false,
    zoom: 'semana',
    nivel: 3,
    colapsados: {},
    seleccion: null,
    filtradas: [],
    busqueda: '',
    filtro: '',
    orden: '',
    criterioGrupo: '',
    grupoSel: '',
    rango: { ini: null, fin: null, dias: 0 },
    px: 6,
    arrastre: null,
    syncLock: false,
    /* D1 · ventana de filas virtualizadas */
    virtual: false,
    ventana: { ini: 0, fin: 0 },
    rafVentana: 0,
    observador: null,
    /* A8 */
    densidad: 'normal',
    colOrden: COLS_ORDEN.slice(),
    anchos: {},
    colOcultas: {},
    baseOn: false,
    holguraOn: false,
    baseline: null,          /* { id, nombre, filas: {taskId: {base_inicio, base_fin, desv_*} } } */
    baselineEstado: 'cargando', /* cargando | ok | sin */
    imgUI: false,
    refsUI: false,
    /* B4 · RQ-010: controlador del diálogo de versionado (borrador/vigente/línea base) */
    versionado: null,
    /* Bloque `versionado` del payload /api/cronograma (backend B4: vigente/borrador/total). */
    versionadoServidor: null,
    /* B4 · RQ-123 · H-03: política de atajos de un solo carácter */
    atajos: { modo: ATAJOS_DEFECTO.modo, mapa: copiarMapa(ATAJOS_DEFECTO.mapa) }
  };

  function copiarMapa(m) {
    var out = {};
    for (var k in m) { if (Object.prototype.hasOwnProperty.call(m, k)) out[k] = m[k]; }
    return out;
  }

  /* ============================ utilidades de fecha ============================ */
  function parseISO(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  }
  function iso(d) {
    if (!d) return '';
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function addDias(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + Number(n || 0)); return x; }
  function difDias(a, b) { return Math.round((b.getTime() - a.getTime()) / 86400000); }
  function hoy() { var h = new Date(); return new Date(h.getFullYear(), h.getMonth(), h.getDate(), 12, 0, 0); }
  function fmtCorto(d) { return ('0' + d.getDate()).slice(-2) + ' ' + MESES[d.getMonth()]; }
  function fmtLargo(d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function fmtDur(t) {
    if (t.tipo === 'hito') return '0 d';
    var d = Number(t.duracion || 0);
    if (t.unidad && t.unidad !== 'dias' && t.unidad !== 'días') return d + ' ' + t.unidad;
    return d + ' d';
  }
  function fmtMoneda(v) {
    if (v === null || v === undefined || v === '') return '—';
    var n = Number(v);
    if (!isFinite(n)) return String(v);
    if (window.UX42 && UX42.fmtMM) return UX42.fmtMM(n);
    return 'RD$ ' + n.toLocaleString('es-DO', { maximumFractionDigits: 0 });
  }

  /* ============================ datos de ejemplo ============================ */
  /* Se usan solo si GET /api/cronograma no responde (backend en construcción).
     Estructura EXACTA del contrato del endpoint. */
  function datosEjemplo() {
    var ini = new Date(2026, 8, 1, 12);   /* 2026-09-01 */
    var T = [];
    function t(id, wbs, nombre, nivel, tipo, fase, dur, inicio, avance, recurso, costo, preds, hito) {
      T.push({
        id: id, wbs: wbs, nombre: nombre, nivel: nivel, tipo: tipo, fase: fase,
        duracion: dur, unidad: 'dias',
        inicio: iso(inicio), fin: iso(addDias(inicio, (tipo === 'hito' ? 0 : dur - 1))),
        avance: avance, recurso: recurso, costo: costo,
        predecesoras: (preds || []).map(function (p) { return { id: p, tipo: 'FS', lag: 0 }; }),
        es_critica: false
      });
    }
    var d0 = new Date(2026, 8, 1, 12);
    t('T-100', '1', 'Gestión del programa', 1, 'resumen', 'Dirección', 120, d0, 0, 'PLATAFORMA', 0, []);
    t('T-110', '1.1', 'Inicio y planificación', 2, 'resumen', 'Inicio', 20, d0, 0, 'PLATAFORMA', 0, []);
    t('T-111', '1.1.1', 'Acta de constitución', 3, 'tarea', 'Inicio', 5, d0, 100, 'PLATAFORMA', 180000, []);
    t('T-112', '1.1.2', 'Plan de gestión del proyecto', 3, 'tarea', 'Inicio', 8, addDias(d0, 5), 100, 'PLATAFORMA', 240000, ['T-111']);
    t('T-113', '1.1.3', 'Kick-off con el patrocinador', 3, 'hito', 'Inicio', 0, addDias(d0, 13), 100, 'PLATAFORMA', 0, ['T-112']);
    t('T-120', '1.2', 'Análisis y diseño', 2, 'resumen', 'Diseño', 34, addDias(d0, 13), 60, 'Arquitectura', 0, []);
    t('T-121', '1.2.1', 'Levantamiento de procesos AS-IS', 3, 'tarea', 'Diseño', 11, addDias(d0, 13), 100, 'Negocio', 320000, ['T-113']);
    t('T-122', '1.2.2', 'Diseño de arquitectura objetivo', 3, 'tarea', 'Diseño', 13, addDias(d0, 21), 75, 'Arquitectura', 540000, ['T-121']);
    t('T-123', '1.2.3', 'Diseño de experiencia de usuario', 3, 'tarea', 'Diseño', 9, addDias(d0, 24), 55, 'Digital', 290000, ['T-121']);
    t('T-124', '1.2.4', 'Aprobación del diseño en comité', 3, 'hito', 'Diseño', 0, addDias(d0, 34), 0, 'Comité', 0, ['T-122', 'T-123']);
    t('T-130', '1.3', 'Construcción', 2, 'resumen', 'Construcción', 62, addDias(d0, 34), 30, 'Tecnología', 0, []);
    t('T-131', '1.3.1', 'Configuración de ambientes', 3, 'tarea', 'Construcción', 7, addDias(d0, 34), 100, 'Infraestructura', 210000, ['T-124']);
    t('T-132', '1.3.2', 'Desarrollo del módulo de cuentas', 3, 'tarea', 'Construcción', 22, addDias(d0, 41), 35, 'Fábrica', 1450000, ['T-131']);
    t('T-133', '1.3.3', 'Desarrollo del módulo de crédito', 3, 'tarea', 'Construcción', 18, addDias(d0, 41), 20, 'Fábrica', 1180000, ['T-131']);
    t('T-134', '1.3.4', 'Integración con el bus de servicios', 3, 'tarea', 'Construcción', 12, addDias(d0, 59), 10, 'Integración', 760000, ['T-132']);
    t('T-135', '1.3.5', 'Pruebas de integración', 3, 'tarea', 'Construcción', 9, addDias(d0, 71), 0, 'QA', 340000, ['T-134', 'T-133']);
    t('T-136', '1.3.6', 'Hito de construcción completa', 3, 'hito', 'Construcción', 0, addDias(d0, 79), 0, 'PLATAFORMA', 0, ['T-135']);
    t('T-140', '1.4', 'Pruebas y salida a producción', 2, 'resumen', 'Cierre', 30, addDias(d0, 79), 0, 'QA', 0, []);
    t('T-141', '1.4.1', 'Pruebas de aceptación del usuario', 3, 'tarea', 'Cierre', 10, addDias(d0, 79), 0, 'Negocio', 260000, ['T-136']);
    t('T-142', '1.4.2', 'Plan de migración de datos', 3, 'tarea', 'Cierre', 8, addDias(d0, 84), 0, 'Datos', 180000, ['T-141']);
    t('T-143', '1.4.3', 'Piloto controlado en oficinas', 3, 'tarea', 'Cierre', 7, addDias(d0, 89), 0, 'Operaciones', 150000, ['T-142']);
    t('T-144', '1.4.4', 'Go-live', 3, 'hito', 'Cierre', 0, addDias(d0, 96), 0, 'Comité', 0, ['T-143']);
    t('T-145', '1.4.5', 'Estabilización y transferencia', 3, 'tarea', 'Cierre', 12, addDias(d0, 96), 0, 'Soporte', 220000, ['T-144']);
    t('T-146', '1.4.6', 'Cierre administrativo y lecciones', 3, 'tarea', 'Cierre', 6, addDias(d0, 108), 0, 'PLATAFORMA', 90000, ['T-145']);
    var fin = addDias(d0, 113);
    var kpis = {
      tareas: T.length, completadas: T.filter(function (x) { return x.avance >= 100; }).length,
      avance_pct: Math.round(T.reduce(function (a, x) { return a + (x.avance || 0); }, 0) / T.length),
      criticas: 0, dias_retraso: 4
    };
    return {
      proyecto: { nombre: 'Onboarding digital de cuentas', codigo: 'PRY-001', inicio: iso(d0), fin: iso(fin), moneda: 'RD$', fecha_corte: '2026-11-08' },
      kpis: kpis, tareas: T, dependencias: [], hitos: [], es_ejemplo: true
    };
  }

  /* ============================ normalización + CPM ============================ */
  function normalizar(d) {
    d = d || {};
    var tareas = (d.tareas || []).map(function (t) {
      t.id = String(t.id);
      t.nivel = Number(t.nivel || 3);
      t.duracion = Number(t.duracion || 0);
      t.avance = Number(t.avance || 0) > 1 ? Number(t.avance) : Math.round(Number(t.avance || 0) * 100);
      t.inicio_d = parseISO(t.inicio);
      t.fin_d = parseISO(t.fin) || (t.inicio_d ? addDias(t.inicio_d, Math.max(0, t.duracion - 1)) : null);
      /* A8: el endpoint entrega inicio_real/fin_real en la tarea; la
         tabla los pinta desde __prog. Antes la columna salía siempre vacía. */
      t.__prog = { inicio_real: t.inicio_real || '', fin_real: t.fin_real || '' };
      /* El endpoint entrega el CPM ya calculado: se conserva y solo se
         recalcula si falta (o si el usuario mueve una barra). */
      t.__cpmBackend = (t.holgura !== undefined && t.holgura !== null && t.inicio_tardio && !d.es_ejemplo);
      if (t.__cpmBackend) {
        t.__holguraB = Number(t.holgura);
        t.__critB = !!t.es_critica;
        t.__lsB = t.inicio_tardio; t.__lfB = t.fin_tardio;
      }
      t.predecesoras = (t.predecesoras || []).map(function (p) {
        return typeof p === 'string' ? { id: p, tipo: 'FS', lag: 0 } : { id: String(p.id || p.predecesora || ''), tipo: p.tipo || 'FS', lag: Number(p.lag || 0) };
      }).filter(function (p) { return p.id; });
      return t;
    });
    var porId = {};
    tareas.forEach(function (t) { porId[t.id] = t; });
    /* dependencias explícitas + las declaradas en cada tarea */
    var deps = [];
    var vistos = {};
    function addDep(from, to, tipo, lag) {
      if (!from || !to || from === to) return;
      var k = from + '>' + to;
      if (vistos[k]) return;
      vistos[k] = 1;
      deps.push({ from: from, to: to, tipo: tipo || 'FS', lag: Number(lag || 0) });
    }
    (d.dependencias || []).forEach(function (x) { addDep(String(x.from), String(x.to), x.tipo, x.lag); });
    tareas.forEach(function (t) {
      t.predecesoras.forEach(function (p) { addDep(p.id, t.id, p.tipo, p.lag); });
    });
    var out = {
      proyecto: d.proyecto || {},
      kpis: d.kpis || {},
      tareas: tareas,
      dependencias: deps,
      hitos: d.hitos || [],
      es_ejemplo: !!d.es_ejemplo
    };
    jerarquia(out);
    return out;
  }

  /* hijos por WBS (o por nivel como respaldo) */
  function jerarquia(d) {
    var porWbs = {};
    d.tareas.forEach(function (t) { porWbs[String(t.wbs || '')] = t; t.__hijos = 0; });
    d.tareas.forEach(function (t) {
      var w = String(t.wbs || '');
      var partes = w.split('.');
      var padre = null;
      while (partes.length > 1) {
        partes.pop();
        padre = porWbs[partes.join('.')];
        if (padre) break;
      }
      t.__padre = padre ? padre.id : null;
      if (padre) padre.__hijos = (padre.__hijos || 0) + 1;
    });
    /* sumariza duración/extremos de los resúmenes a partir de sus hijas */
    d.tareas.forEach(function (t) {
      if (t.tipo === 'resumen' && t.__hijos) {
        var hijas = d.tareas.filter(function (x) { return x.__padre === t.id; });
        if (hijas.length) {
          t.inicio_d = hijas.reduce(function (a, x) { return (!a || (x.inicio_d && x.inicio_d < a)) ? x.inicio_d : a; }, null) || t.inicio_d;
          t.fin_d = hijas.reduce(function (a, x) { return (x.fin_d && (!a || x.fin_d > a)) ? x.fin_d : a; }, null) || t.fin_d;
          t.inicio = iso(t.inicio_d); t.fin = iso(t.fin_d);
        }
      }
    });
  }

  function hijosDe(id) { return E.datos.tareas.filter(function (x) { return x.__padre === id; }); }
  function ancestrosOcultos(t) {
    var p = t.__padre, guard = 0;
    while (p && guard++ < 20) {
      if (E.colapsados[p]) return true;
      var pt = porId(p);
      p = pt ? pt.__padre : null;
    }
    return false;
  }
  /* D1 · con 20 000 tareas, buscar el id recorriendo el arreglo en cada
     dependencia (40 000 búsquedas por repintado) bloqueaba el navegador: se
     memoriza el índice del dataset y se invalida cuando cambia. */
  var _indiceId = null, _indiceDatos = null, _indiceLargo = -1;
  function porId(id) {
    if (!E.datos || !E.datos.tareas) return null;
    var tareas = E.datos.tareas;
    if (!_indiceId || _indiceDatos !== E.datos || _indiceLargo !== tareas.length) {
      _indiceId = Object.create(null);
      for (var i = 0; i < tareas.length; i++) _indiceId[tareas[i].id] = tareas[i];
      _indiceDatos = E.datos;
      _indiceLargo = tareas.length;
    }
    return _indiceId[String(id)] || null;
  }

  function visibles() {
    var q = (E.busqueda || '').trim().toLowerCase();
    var f = E.filtro || '';
    var out = E.datos.tareas.filter(function (t) {
      if (t.nivel > E.nivel) return false;
      if (ancestrosOcultos(t)) return false;
      if (q) {
        var texto = ((t.id || '') + ' ' + (t.wbs || '') + ' ' + (t.nombre || '') + ' ' + (t.recurso || '')).toLowerCase();
        if (texto.indexOf(q) < 0) return false;
      }
      if (f === 'critica' && !t.es_critica) return false;
      if (f === 'hito' && t.tipo !== 'hito') return false;
      if (f === 'holgura' && !(Number(t.holgura || 0) > 0)) return false;
      if (f === 'abierta' && Number(t.avance || 0) >= 100) return false;
      if (f === 'prio_alta' && t.prioridad !== 'Alta') return false;
      if (f === 'prio_media' && t.prioridad !== 'Media') return false;
      if (f === 'prio_baja' && t.prioridad !== 'Baja') return false;
      if (E.grupoSel) {
        var gv = E.criterioGrupo === 'recurso' ? t.recurso : (E.criterioGrupo === 'dominio' ? (t.dominio || 'Sin dominio') : t.fase);
        if ((gv || 'Sin ' + (E.criterioGrupo || 'fase')) !== E.grupoSel) return false;
      }
      return true;
    });
    if (E.orden) {
      var campo = E.orden;
      out = out.slice().sort(function (a, b) {
        var va = campo === 'inicio' ? String(a.inicio || '') : Number(a[campo] || 0);
        var vb = campo === 'inicio' ? String(b.inicio || '') : Number(b[campo] || 0);
        if (campo === 'nombre') { va = String(a.nombre || ''); vb = String(b.nombre || ''); }
        if (campo === 'prioridad') { var R = { Alta: 0, Media: 1, Baja: 2 }; va = R[a.prioridad] == null ? 9 : R[a.prioridad]; vb = R[b.prioridad] == null ? 9 : R[b.prioridad]; }
        return va < vb ? -1 : va > vb ? 1 : 0;
      });
    }
    return out;
  }

  /* ---- CPM: forward/backward + holgura + ruta crítica ---- */
  function cpm() {
    var T = E.datos.tareas, byId = {}, deps = E.datos.dependencias;
    T.forEach(function (t) { t.__sucesoras = []; t.__predsCalc = []; });
    T.forEach(function (t) { byId[t.id] = t; });
    /* duración efectiva: hitos 0, resumen la de sus hijas */
    function durEf(t) {
      if (t.tipo === 'hito') return 0;
      if (t.tipo === 'resumen') {
        var h = hijosDe(t.id);
        if (!h.length) return Math.max(1, Number(t.duracion || 0));
        return Math.max(1, h.reduce(function (a, x) { return a + (x.tipo === 'resumen' ? durEf(x) : Math.max(0, x.duracion)); }, 0));
      }
      return Math.max(1, Number(t.duracion || 1));
    }
    T.forEach(function (t) { t.__dur = (t.tipo === 'resumen') ? Math.max(1, Number(t.duracion || 0)) : durEf(t); });
    /* ES/EF por propagación (varias pasadas hasta estabilizar) */
    var guard = 0, cambio = true;
    while (cambio && guard++ < 40) {
      cambio = false;
      deps.forEach(function (dp) {
        var a = byId[dp.from], b = byId[dp.to];
        if (!a || !b || !a.inicio_d || !b.inicio_d) return;
        var lag = Number(dp.lag || 0);
        var esB, efB;
        var tipo = String(dp.tipo || 'FS').toUpperCase();
        if (tipo === 'SS') {
          esB = addDias(a.inicio_d, lag);
        } else if (tipo === 'FF') {
          esB = addDias(a.fin_d, lag - b.__dur + 1);
        } else if (tipo === 'SF') {
          esB = addDias(a.fin_d, lag);
        } else { /* FS */
          esB = addDias(a.fin_d, 1 + lag);
        }
        efB = addDias(esB, Math.max(0, b.__dur - 1));
        if (!b.__fijada && esB > b.inicio_d) {
          b.inicio_d = esB; b.inicio = iso(esB);
          b.fin_d = efB; b.fin = iso(efB);
          cambio = true;
        }
        b.__es = b.inicio_d; b.__ef = b.fin_d;
      });
      T.forEach(function (t) { t.__es = t.inicio_d; t.__ef = t.fin_d; });
    }
    /* backwards desde el fin del proyecto */
    var finProyecto = T.reduce(function (a, t) { return (t.fin_d && (!a || t.fin_d > a)) ? t.fin_d : a; }, null);
    T.forEach(function (t) { t.__lf = finProyecto; t.__ls = addDias(finProyecto, -(t.__dur - 1)); });
    guard = 0; cambio = true;
    while (cambio && guard++ < 40) {
      cambio = false;
      deps.forEach(function (dp) {
        var a = byId[dp.from], b = byId[dp.to];
        if (!a || !b) return;
        var lag = Number(dp.lag || 0);
        var tipo = String(dp.tipo || 'FS').toUpperCase();
        var lfB = b.__lf, lsB = b.__ls;
        var lfA;
        if (tipo === 'SS') lfA = addDias(lsB, a.__dur - 1 - lag);
        else if (tipo === 'FF') lfA = addDias(lfB, -lag);
        else if (tipo === 'SF') lfA = addDias(lfB, -lag);
        else lfA = addDias(lsB, -1 - lag);
        if (lfA < a.__lf) { a.__lf = lfA; a.__ls = addDias(lfA, -(a.__dur - 1)); cambio = true; }
      });
    }
    T.forEach(function (t) {
      t.holgura = Math.max(0, difDias(t.__es, t.__ls));
      t.inicio_tardio = iso(t.__ls);
      t.fin_tardio = iso(t.__lf);
      t.es_critica = t.holgura <= 0;
      t.duracion = (t.tipo === 'hito') ? 0 : (t.tipo === 'resumen' ? Math.max(0, difDias(t.inicio_d, t.fin_d) + 1) : t.__dur);
    });
    /* resúmenes: extremos de sus hijas */
    T.forEach(function (t) {
      if (t.tipo === 'resumen' && t.__hijos) {
        var h = hijosDe(t.id);
        if (h.length) {
          t.inicio_d = h.reduce(function (a, x) { return (!a || x.inicio_d < a) ? x.inicio_d : a; }, null) || t.inicio_d;
          t.fin_d = h.reduce(function (a, x) { return (!a || x.fin_d > a) ? x.fin_d : a; }, null) || t.fin_d;
          t.inicio = iso(t.inicio_d); t.fin = iso(t.fin_d);
          var tot = 0, sum = 0;
          h.forEach(function (x) { tot += Math.max(1, x.duracion || 1); sum += (Math.max(1, x.duracion || 1) * (x.avance || 0)) / 100; });
          t.avance = tot ? Math.round((sum / tot) * 100) : 0;
        }
      }
    });
    /* Conserva el CPM del endpoint para las tareas que el usuario no movió. */
    T.forEach(function (t) {
      if (t.__cpmBackend && !t.__fijada) {
        t.holgura = t.__holguraB; t.es_critica = t.__critB;
        t.inicio_tardio = t.__lsB; t.fin_tardio = t.__lfB;
      }
    });
    E.datos.dependencias.forEach(function (dp) {
      var a = byId[dp.from];
      if (a) { a.__sucesoras = a.__sucesoras || []; a.__sucesoras.push(dp); }
      var b = byId[dp.to];
      if (b) { b.__predsCalc = b.__predsCalc || []; b.__predsCalc.push(dp); }
    });
    E.datos.kpis = E.datos.kpis || {};
    var criticas = T.filter(function (t) { return t.es_critica && t.tipo !== "resumen" && t.tipo !== "hito" && t.nivel <= E.nivel; }).length;
    E.datos.kpis.criticas = criticas;
    if (!E.datos.kpis.tareas) E.datos.kpis.tareas = T.length;
  }

  /* ============================ geometría ============================ */
  function calcularRango() {
    var ini = null, fin = null;
    E.datos.tareas.forEach(function (t) {
      if (t.inicio_d && (!ini || t.inicio_d < ini)) ini = t.inicio_d;
      if (t.fin_d && (!fin || t.fin_d > fin)) fin = t.fin_d;
    });
    var p = E.datos.proyecto || {};
    if (p.inicio && parseISO(p.inicio) && (!ini || parseISO(p.inicio) < ini)) ini = parseISO(p.inicio);
    if (p.fin && parseISO(p.fin) && (!fin || parseISO(p.fin) > fin)) fin = parseISO(p.fin);
    if (!ini) ini = hoy();
    if (!fin) fin = addDias(ini, 30);
    ini = addDias(ini, -4); fin = addDias(fin, 6);
    E.rango.ini = ini; E.rango.fin = fin; E.rango.dias = Math.max(7, difDias(ini, fin) + 1);
  }
  function xDe(fecha) { return difDias(E.rango.ini, fecha) * E.px; }
  function aplicarZoom() {
    E.px = ZOOM[E.zoom] || ZOOM.semana;
    /* límites de legibilidad */
    if (E.px < 0.6) E.px = 0.6;
  }

  /* ============================ render ============================ */
  /* ---- D1 · ventana de filas visibles + margen ---- */
  function anchoTimeline() { return Math.max(320, Math.round(E.rango.dias * E.px) + 24); }
  function altoTimeline() { return E.filtradas.length * ROW; }
  function altoVisible() {
    var cont = $('cg-tl-scroll');
    var h = cont ? cont.clientHeight : 0;
    if (!h) { var alt = $('cg-tabla-scroll'); h = alt ? alt.clientHeight : 0; }
    return h || ROW * 20;
  }
  function calcularVentana() {
    var n = E.filtradas.length;
    if (!E.virtual) { E.ventana.ini = 0; E.ventana.fin = n; return; }
    var cont = $('cg-tl-scroll');
    var arriba = cont ? cont.scrollTop : 0;
    var ini = Math.floor(arriba / ROW) - MARGEN_SUP;
    var fin = Math.ceil((arriba + altoVisible()) / ROW) + MARGEN_INF;
    if (fin - ini < MIN_VENTANA) fin = ini + MIN_VENTANA;
    ini = Math.max(0, Math.min(ini, n - 1));
    fin = Math.max(ini + 1, Math.min(fin, n));
    E.ventana.ini = ini;
    E.ventana.fin = fin;
  }
  /* Recalcula en el siguiente cuadro (requestAnimationFrame): el scroll no
     repinta en cada píxel, solo cuando cambia la ventana de filas. */
  function programarVentana() {
    if (!E.datos || !E.virtual || E.rafVentana) return;
    var pedir = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
    E.rafVentana = pedir(function () {
      E.rafVentana = 0;
      if (!E.datos || !E.virtual) return;
      var antes = E.ventana.ini + ':' + E.ventana.fin;
      calcularVentana();
      if (E.ventana.ini + ':' + E.ventana.fin === antes) return;
      pintarVentana();
    });
  }
  /* Repinta solo la ventana (tabla + bandas + barras + enlaces). */
  function pintarVentana() {
    var W = anchoTimeline(), H = altoTimeline();
    pintarTabla();
    pintarBandas(H);
    pintarBarras(W);
    pintarLineasVerticales(W);
    pintarEnlaces(W, H);
  }

  function render() {
    /* B4: al repintar se conserva el foco de teclado en la misma fila */
    var focoPrevio = null;
    var activo = document.activeElement;
    if (activo && activo.closest && activo.closest('#cg-tabla tr[data-id]')) {
      focoPrevio = activo.closest('tr[data-id]').getAttribute('data-id');
    }
    E.filtradas = visibles();
    aplicarZoom();
    /* La virtualización se activa sola por encima del umbral y se desactiva
       por debajo: los proyectos normales (64-113 tareas) no cambian. */
    E.virtual = E.filtradas.length > UMBRAL_VIRTUAL;
    calcularVentana();
    var W = anchoTimeline();
    var H = altoTimeline();

    pintarEstructuraTabla();
    pintarTabla();
    pintarCabeceraTimeline(W);
    pintarRejilla(W, H);
    pintarBandas(H);
    pintarBarras(W);
    pintarLineasVerticales(W);
    pintarEnlaces(W, H);
    pintarDetalle();
    pintarContador();
    depRefrescarEstado();
    $('cg-tl-inner').style.width = W + 'px';
    $('cg-tl-inner').style.height = Math.max(H, 1) + 'px';
    $('cg-tabla').style.height = 'auto';
    if (window.APP_SHELL && APP_SHELL.refrescar) { try { APP_SHELL.refrescar(); } catch (e) {} }
    /* B4: etiqueta del gráfico y foco itinerante tras el repintado */
    actualizarEtiquetasGrafico();
    if (focoPrevio) {
      E.focoId = String(focoPrevio);
      marcarFilaFoco(filaPorId(focoPrevio) || null);
      if (document.activeElement !== filaPorId(focoPrevio)) enfocarFila(focoPrevio);
    }
    programarI18nCg(document.body);
  }

  function pintarContador() {
    var Tareas = E.datos.tareas;
    var crit = Tareas.filter(function (t) { return t.es_critica && t.tipo !== "resumen" && t.tipo !== "hito"; }).length;
    var vis = E.filtradas.length;
    $('cg-counter').innerHTML = '<b>' + vis + '</b> ' + T('tareas visibles') + ' (' + Tareas.length + ') · <span class="crit">' + crit + '</span> ' + T('críticas');
    programarI18nCg($('cg-counter'));
  }

  /* ============================ tabla: columnas dinámicas (A8) ============================ */
  /* El usuario puede ocultar y reordenar las columnas 3..10 desde el menú
     «Columnas». WBS y Tarea van siempre primero y quedan fijas al desplazar
     la tabla en horizontal (CSS sticky). */
  function colsVisibles() {
    var out = [];
    E.colOrden.forEach(function (k) { if (!E.colOcultas[k] && COLS_DEF[k]) out.push(k); });
    return out;
  }

  function hl(text) {
    var esc = UX42_escape(text || '');
    var q = (E.busqueda || '').trim();
    if (!q) return esc;
    try { return esc.replace(new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); }
    catch (e) { return esc; }
  }
  function celdaHTML(t, key) {
    var html = celdaHTMLBase(t, key);
    /* B4 · RQ-124: dentro de la tabla sólo la fila entra en el orden de
       tabulación; las celdas e inputs se alcanzan con el ratón o abriendo la
       ficha con Enter (si no, cada fila sumaría 5 paradas de Tab). */
    html = html.replace(/contenteditable="true"/g, 'tabindex="-1" contenteditable="true"');
    html = html.replace(/<input class="ge-celda/g, '<input tabindex="-1" class="ge-celda');
    html = html.replace(/<button type="button" class="cg-caret/g, '<button tabindex="-1" type="button" class="cg-caret');
    /* B4: cada celda declara su cabecera de columna para lectores de pantalla */
    return html.indexOf('<td') === 0 ? html.replace('<td', '<td headers="cg-h-' + key + '"') : html;
  }
  function celdaHTMLBase(t, key) {
    var av = Math.max(0, Math.min(100, t.avance || 0));
    switch (key) {
      case 'wbs':
        return '<td class="cg-wbs cg-edit" data-colkey="wbs" contenteditable="true" spellcheck="false" data-campo="wbs" title="Editar WBS">' + hl(t.wbs || '') + '</td>';
      case 'nombre':
        var tieneHijos = t.__hijos > 0;
        var caret = '<button type="button" class="cg-caret' + (tieneHijos ? '' : ' hidden') + '" data-col="' + t.id + '" aria-label="Expandir o colapsar ' + UX42_escape(t.nombre) + '" aria-expanded="' + (E.colapsados[t.id] ? 'false' : 'true') + '">' + (E.colapsados[t.id] ? '▶' : '▼') + '</button>';
        var indent = Math.max(0, (t.nivel - 1) * 14) + 'px';
        return '<td data-colkey="nombre"><div class="cg-cell-nombre" style="padding-left:' + indent + '">' + caret + '<span class="cg-edit" contenteditable="true" spellcheck="false" data-campo="nombre" title="' + UX42_escape(t.nombre) + '">' + hl(t.nombre) + '</span></div></td>';
      case 'duracion':
        return '<td class="num cg-edit" data-colkey="duracion" contenteditable="true" spellcheck="false" data-campo="duracion" title="Editar duración">' + fmtDur(t) + '</td>';
      case 'inicio':
        return '<td data-colkey="inicio">' + (t.inicio_d ? fmtLargo(t.inicio_d) : '—') + '</td>';
      case 'fin':
        return '<td data-colkey="fin">' + (t.fin_d ? fmtLargo(t.fin_d) : '—') + '</td>';
      case 'holgura':
        return '<td class="num" data-colkey="holgura">' + (t.holgura !== undefined ? t.holgura + ' d' : '—') + '</td>';
      case 'avance':
        return '<td data-colkey="avance">' + (t.tipo === 'tarea'
          ? '<input class="ge-celda cg-edit-num" type="number" min="0" max="100" step="1" value="' + av + '" data-grid-id="' + UX42_escape(t.id) + '" data-grid-campo="avance" data-grid-tipo="numero" aria-label="Avance de ' + UX42_escape(t.nombre) + '">'
          : '<div class="cg-adv"><div class="bar"><i class="' + (t.es_critica ? 'crit' : '') + '" style="width:' + av + '%"></i></div><span>' + av + '%</span></div>') + '</td>';
      case 'ini_real':
        return '<td data-colkey="ini_real"><input class="ge-celda" type="date" value="' + UX42_escape((t.__prog || {}).inicio_real || '') + '" data-grid-id="' + UX42_escape(t.id) + '" data-grid-campo="inicio_real" data-grid-tipo="fecha"' + (t.tipo === 'tarea' ? '' : ' disabled') + ' aria-label="Inicio real de ' + UX42_escape(t.nombre) + '"></td>';
      case 'fin_real':
        return '<td data-colkey="fin_real"><input class="ge-celda" type="date" value="' + UX42_escape((t.__prog || {}).fin_real || '') + '" data-grid-id="' + UX42_escape(t.id) + '" data-grid-campo="fin_real" data-grid-tipo="fecha"' + (t.tipo === 'tarea' ? '' : ' disabled') + ' aria-label="Fin real de ' + UX42_escape(t.nombre) + '"></td>';
      case 'recurso':
        return '<td data-colkey="recurso" title="' + UX42_escape(t.recurso || '') + '">' + UX42_escape(t.recurso || '—') + '</td>';
      default:
        return '<td data-colkey="' + key + '"></td>';
    }
  }

  function filaTablaHTML(t, i) {
    var clases = [];
    if (E.seleccion === t.id) clases.push('sel');
    if (E.multi && E.multi[t.id]) clases.push('multi');
    if (t.es_critica) clases.push('crit');
    if (i % 2 === 1) clases.push('par');
    if (t.tipo === 'hito') clases.push('cg-row-ms');
    /* B4: foco itinerante de la tabla. La fila activa entra con Tab; el resto
       se alcanza con las flechas. */
    var activo = E.focoId ? String(E.focoId) : (E.filtradas[0] ? String(E.filtradas[0].id) : '');
    var tabindex = String(t.id) === activo ? ' tabindex="0"' : ' tabindex="-1"';
    return '<tr data-id="' + t.id + '"' + tabindex + (clases.length ? ' class="' + clases.join(' ') + '"' : '') + '>'
      + colsVisibles().map(function (k) { return celdaHTML(t, k); }).join('')
      + '</tr>';
  }

  /* Cabecera y colgroup se generan con el mismo orden/visibilidad que las
     celdas para que tabla, encabezado y timeline queden alineados. */
  function pintarEstructuraTabla() {
    var cols = colsVisibles();
    var colHtml = cols.map(function (k) {
      var c = COLS_DEF[k];
      return '<col data-colkey="' + k + '"' + ((E.anchos && E.anchos[k]) ? ' style="width:' + E.anchos[k] + 'px"' : (c.width ? ' style="width:' + c.width + 'px"' : '')) + '>';
    }).join('');
    var thHtml = cols.map(function (k) {
      var c = COLS_DEF[k];
      return '<th data-colkey="' + k + '"' + (c.num ? ' class="num"' : '') + '>' + T(c.label) + '<span class="cg-rz" data-col="' + k + '" aria-hidden="true" title="' + T('Ajustar ancho') + '"></span></th>';
    }).join('');
    $('cg-colgroup-head').innerHTML = colHtml;
    $('cg-colgroup-body').innerHTML = colHtml;
    $('cg-head-row').innerHTML = thHtml;
    /* B4: cabecera semántica oculta de la tabla de datos (ver prepararTablaAccesible) */
    pintarCabeceraAccesible();
  }

  /* Fila espaciadora: conserva en el DOM el alto de las filas fuera de ventana
     para que el scroll y el tamaño total de la tabla no cambien. */
  function filaEspaciadora(alto) {
    return '<tr class="cg-esp" aria-hidden="true" style="height:' + alto + 'px">'
      + '<td colspan="' + colsVisibles().length + '" style="height:' + alto + 'px"></td></tr>';
  }

  function pintarTabla() {
    var tb = $('cg-tabla').querySelector('tbody');
    var n = E.filtradas.length;
    var html = [], i;
    if (!E.virtual) {
      for (i = 0; i < n; i++) html.push(filaTablaHTML(E.filtradas[i], i));
      tb.innerHTML = html.join('');
      return;
    }
    /* Solo las filas de la ventana: espaciador arriba + ventana + espaciador abajo */
    var ini = E.ventana.ini, fin = E.ventana.fin;
    var altoArriba = ini * ROW;
    var altoAbajo = Math.max(0, n - fin) * ROW;
    if (altoArriba > 0) html.push(filaEspaciadora(altoArriba));
    for (i = ini; i < fin; i++) html.push(filaTablaHTML(E.filtradas[i], i));
    if (altoAbajo > 0) html.push(filaEspaciadora(altoAbajo));
    tb.innerHTML = html.join('');
  }

  function UX42_escape(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pintarCabeceraTimeline(W) {
    var html = '';
    var ini = E.rango.ini, fin = E.rango.fin;
    if (E.zoom !== 'ano' && E.zoom !== 'trimestre') {
      var mes = new Date(ini.getFullYear(), ini.getMonth(), 1, 12);
      while (mes <= fin) {
        var x = Math.max(0, xDe(mes));
        var sigMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1, 12);
        var w = Math.max(0, Math.min(W, xDe(sigMes)) - x);
        if (w > 2) html += '<div class="cg-th-month" style="left:' + x + 'px;width:' + w + 'px">' + MESES[mes.getMonth()] + ' ' + mes.getFullYear() + '</div>';
        mes = sigMes;
      }
    }
    if (E.zoom === 'ano') {
      var an = ini.getFullYear();
      while (an <= fin.getFullYear()) {
        var xa = Math.max(0, xDe(new Date(an, 0, 1, 12)));
        if (xa <= W) html += '<div class="cg-th-tick" style="left:' + xa + 'px">' + an + '</div>';
        an++;
      }
    } else if (E.zoom === 'trimestre') {
      var q = new Date(ini.getFullYear(), Math.floor(ini.getMonth() / 3) * 3, 1, 12);
      while (q <= fin) {
        var xq = Math.max(0, xDe(q));
        if (xq <= W) html += '<div class="cg-th-tick" style="left:' + xq + 'px">T' + (Math.floor(q.getMonth() / 3) + 1) + ' ' + q.getFullYear() + '</div>';
        q = new Date(q.getFullYear(), q.getMonth() + 3, 1, 12);
      }
    } else if (E.zoom === 'dia') {
      var d = new Date(ini.getTime());
      var pasoD = E.px >= 16 ? 1 : (E.px >= 8 ? 2 : 7);
      while (d <= fin) {
        var xd = xDe(d);
        if (xd >= 0 && xd <= W && (pasoD === 1 || d.getDate() === 1 || (difDias(ini, d) % pasoD === 0))) {
          var lab = pasoD === 1 ? ('0' + d.getDate()).slice(-2) : fmtCorto(d);
          html += '<div class="cg-th-tick' + (d.getDay() === 1 ? ' week' : '') + '" style="left:' + xd + 'px">' + lab + '</div>';
        }
        d = addDias(d, pasoD === 1 ? 1 : pasoD);
      }
    } else if (E.zoom === 'semana') {
      var d2 = new Date(ini.getTime());
      /* alinear a lunes */
      while (d2.getDay() !== 1) d2 = addDias(d2, 1);
      var paso = Math.max(1, Math.round((86 / E.px) / 7));
      while (d2 <= fin) {
        var x2 = xDe(d2);
        if (x2 >= 0 && x2 <= W) html += '<div class="cg-th-tick week" style="left:' + x2 + 'px">' + fmtCorto(d2) + '</div>';
        d2 = addDias(d2, 7 * paso);
      }
    } else {
      var m2 = new Date(ini.getFullYear(), ini.getMonth(), 1, 12);
      while (m2 <= fin) {
        var x3 = xDe(m2);
        if (x3 >= 0 && x3 <= W) html += '<div class="cg-th-tick" style="left:' + x3 + 'px">' + MESES[m2.getMonth()] + '</div>';
        m2 = new Date(m2.getFullYear(), m2.getMonth() + 1, 1, 12);
      }
    }
    $('cg-tl-head-inner').innerHTML = html;
    $('cg-tl-head-inner').style.width = W + 'px';
    $('cg-tl-head').style.setProperty('--cg-w', W + 'px');
  }

  function pintarRejilla(W, H) {
    /* rejilla vertical (SVG) de todo el alto del proyecto */
    var svg = '<svg width="' + W + '" height="' + Math.max(H, 1) + '" style="position:absolute;inset:0">';
    var ini = E.rango.ini, fin = E.rango.fin;
    var paso = E.zoom === 'dia' ? (E.px >= 16 ? 1 : 2) : (E.zoom === 'semana' ? 7 : 0);
    if (paso) {
      var d = new Date(ini.getTime());
      var i = 0;
      while (d <= fin) {
        var x = xDe(d);
        if (x >= 0 && x <= W) {
          var sem = d.getDay() === 1 || d.getDate() === 1;
          svg += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + Math.max(H, 1) + '" stroke="' + (sem ? '#e2e8f0' : '#f1f5f9') + '" stroke-width="1"/>';
        }
        d = addDias(d, paso); i++;
        if (i > 2000) break;
      }
    } else {
      var m = new Date(ini.getFullYear(), ini.getMonth(), 1, 12);
      while (m <= fin) {
        var xm = xDe(m);
        if (xm >= 0 && xm <= W) svg += '<line x1="' + xm + '" y1="0" x2="' + xm + '" y2="' + Math.max(H, 1) + '" stroke="#e2e8f0" stroke-width="1"/>';
        m = new Date(m.getFullYear(), m.getMonth() + 1, 1, 12);
      }
    }
    svg += '</svg>';
    $('cg-tl-bg').innerHTML = svg;
  }

  /* Bandas de fila del timeline. En modo virtual solo se crean las de la
     ventana visible (las de fuera no aportan nada y son miles de divs). */
  function pintarBandas(H) {
    var n = E.filtradas.length, i, t, cls;
    var ini = E.virtual ? E.ventana.ini : 0;
    var fin = E.virtual ? E.ventana.fin : n;
    var filas = [];
    for (i = ini; i < fin; i++) {
      t = E.filtradas[i];
      cls = 'cg-tl-row' + (i % 2 === 1 ? ' par' : '') + (E.seleccion === t.id ? ' sel' : '') + (t.es_critica ? ' crit' : '');
      filas.push('<div class="' + cls + '" data-id="' + t.id + '" style="top:' + (i * ROW) + 'px"></div>');
    }
    $('cg-tl-rows').innerHTML = filas.join('');
    $('cg-tl-rows').style.height = Math.max(H, 1) + 'px';
  }

  /* A8: franja de referencias de una fila.
     - Holgura: banda rayada del fin temprano al fin tardío (detrás de la barra).
     - Línea base: barra gris fina debajo de la barra real; naranja si hay
       retraso respecto a la base, verde si hay adelanto. */
  function referenciasFila(t, y) {
    var out = '';
    if (E.holguraOn && Number(t.holgura || 0) > 0 && t.fin_d && t.tipo !== 'resumen') {
      var hx = Math.max(0, xDe(t.fin_d)) + 1;
      var hw = Math.max(2, Math.round(Number(t.holgura) * E.px));
      var finTardio = t.fin_tardio ? parseISO(t.fin_tardio) : addDias(t.fin_d, Number(t.holgura));
      out += '<div class="cg-slack" data-id="' + t.id + '" style="left:' + hx + 'px;top:' + (y + BAR_TOP) + 'px;width:' + hw + 'px;height:' + BAR_H + 'px" title="Holgura total ' + t.holgura + ' d: del fin temprano ' + (t.fin_d ? fmtLargo(t.fin_d) : '—') + ' al fin tardío ' + (finTardio ? fmtLargo(finTardio) : '—') + '"></div>';
    }
    var b = (E.baseOn && E.baseline && E.baseline.filas) ? E.baseline.filas[String(t.id)] : null;
    if (b && b.base_inicio) {
      var bi = parseISO(b.base_inicio), bf = parseISO(b.base_fin || b.base_inicio) || bi;
      if (bi) {
        var bx = Math.max(0, xDe(bi));
        var bw = Math.max(3, (difDias(bi, bf) + 1) * E.px);
        var desv = (b.desv_fin === undefined || b.desv_fin === null) ? null : Number(b.desv_fin);
        var cls = 'cg-base' + (desv === null ? '' : (desv > 0 ? ' atras' : (desv < 0 ? ' adel' : '')));
        var ttip = 'Línea base: ' + fmtLargo(bi) + ' → ' + fmtLargo(bf) + (desv === null ? '' : ' · desviación del fin ' + (desv > 0 ? '+' : '') + desv + ' d');
        if (t.tipo === 'hito') {
          out += '<div class="cg-base-ms" data-id="' + t.id + '" style="left:' + (bx + 1) + 'px;top:' + (y + BAR_TOP + BAR_H - 1) + 'px" title="' + UX42_escape(ttip) + '"></div>';
        } else {
          out += '<div class="' + cls + '" data-id="' + t.id + '" style="left:' + bx + 'px;top:' + (y + BAR_TOP + BAR_H + 2) + 'px;width:' + bw + 'px" title="' + UX42_escape(ttip) + '"></div>';
        }
      }
    }
    return out;
  }

  function pintarBarras(W) {
    var html = '';
    var n = E.filtradas.length;
    var ini = E.virtual ? E.ventana.ini : 0;
    var fin = E.virtual ? E.ventana.fin : n;
    for (var i = ini; i < fin; i++) {
      var t = E.filtradas[i];
      var y = i * ROW;
      if (!t.inicio_d) continue;
      var x = Math.max(0, xDe(t.inicio_d));
      var w = Math.max(2, (difDias(t.inicio_d, t.fin_d || t.inicio_d) + 1) * E.px);
      var sel = E.seleccion === t.id ? ' sel' : '';
      var crit = t.es_critica ? ' crit' : '';
      var topBarra = y + BAR_TOP;
      var topHito = y + Math.max(0, Math.round((ROW - 13) / 2));
      if (t.tipo === 'hito') {
        html += referenciasFila(t, y);
        html += '<div class="cg-ms' + crit + sel + '" data-id="' + t.id + '" style="left:' + (x - 6) + 'px;top:' + topHito + 'px" title="' + UX42_escape(t.nombre) + '"></div>';
        continue;
      }
      if (t.tipo === 'resumen') {
        html += referenciasFila(t, y);
        html += '<div class="cg-bar sum" data-id="' + t.id + '" style="left:' + x + 'px;top:' + (topBarra + 2) + 'px;width:' + w + 'px" data-tipo="resumen"></div>';
        continue;
      }
      var av = Math.max(0, Math.min(100, t.avance || 0));
      html += referenciasFila(t, y);
      html += '<div class="cg-bar' + crit + sel + '" data-id="' + t.id + '" style="left:' + x + 'px;top:' + topBarra + 'px;width:' + w + 'px">'
        + '<div class="cg-prog" style="width:' + av + '%"></div>'
        + (w > 70 ? '<span class="cg-label">' + av + '%</span>' : '')
        + '<div class="cg-resize" data-resize="' + t.id + '" title="Arrastrar para cambiar la duración"></div>'
        + '<div class="cg-link" data-link="' + t.id + '" title="Arrastrar hasta otra barra para crear una dependencia FS"></div>'
        + '</div>';
    }
    $('cg-tl-rows').insertAdjacentHTML('beforeend', html);
  }

  function pintarLineasVerticales(W) {
    var html = '';
    var h = hoy();
    if (h >= E.rango.ini && h <= E.rango.fin) {
      var x = xDe(h);
      html += '<div class="cg-vline hoy" style="left:' + x + 'px"></div><div class="cg-vlabel hoy" style="left:' + (x + 3) + 'px">HOY</div>';
    }
    var corte = (E.datos.proyecto && parseISO(E.datos.proyecto.fecha_corte)) || (E.datos.fecha_corte ? parseISO(E.datos.fecha_corte) : null);
    if (corte && corte >= E.rango.ini && corte <= E.rango.fin) {
      var xc = xDe(corte);
      html += '<div class="cg-vline corte" style="left:' + xc + 'px"></div><div class="cg-vlabel corte" style="left:' + (xc + 3) + 'px">CORTE ' + fmtCorto(corte) + '</div>';
    }
    $('cg-tl-rows').insertAdjacentHTML('beforeend', html);
  }

  function pintarEnlaces(W, H) {
    /* D1: el índice solo cubre las filas pintadas (la ventana en modo
       virtual), así el SVG no acumula miles de trazados fuera de pantalla. */
    var indice = {};
    var n = E.filtradas.length;
    var ini = E.virtual ? E.ventana.ini : 0;
    var fin = E.virtual ? E.ventana.fin : n;
    for (var i = ini; i < fin; i++) {
      if (E.filtradas[i].inicio_d) indice[E.filtradas[i].id] = i;
    }
    var svg = $('cg-links');
    svg.setAttribute('width', W);
    svg.setAttribute('height', Math.max(H, 1));
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Math.max(H, 1));
    var path = '';
    E.datos.dependencias.forEach(function (dp) {
      var a = porId(dp.from), b = porId(dp.to);
      if (!a || !b || !indice.hasOwnProperty(a.id) || !indice.hasOwnProperty(b.id)) return;
      if (!a.fin_d || !b.inicio_d) return;
      var y1 = indice[a.id] * ROW + ROW / 2;
      var y2 = indice[b.id] * ROW + ROW / 2;
      var x1 = xDe(a.fin_d) + (a.tipo === 'hito' ? 8 : 2);
      var x2 = xDe(b.inicio_d) - 2;
      var activo = !!(E.seleccion && (dp.from === E.seleccion || dp.to === E.seleccion));
      var codo = x2 - x1 > 16 ? x1 + Math.min(14, (x2 - x1) / 2) : x2 - 12;
      var dCuerpo = 'M ' + x1 + ' ' + y1 + ' H ' + codo + ' V ' + y2 + ' H ' + (x2 - 4);
      var dFlecha = 'M ' + (x2 - 4) + ' ' + (y2 - 3.5) + ' L ' + x2 + ' ' + y2 + ' L ' + (x2 - 4) + ' ' + (y2 + 3.5);
      /* B4 · RQ-036: cada enlace lleva la relación para poder abrir su editor
         con un clic; la copia «dep-hit» es la zona de pulsación accesible al
         puntero (el SVG sigue oculto para lectores: la tabla es la vía). */
      var attrs = ' data-dep-from="' + UX42_escape(dp.from) + '" data-dep-to="' + UX42_escape(dp.to) + '"';
      var titulo = '<title>' + UX42_escape(dp.from + ' → ' + dp.to + ' · ' + (dp.tipo || 'FS') +
        (Number(dp.lag || 0) ? ' ' + (Number(dp.lag) > 0 ? '+' : '') + Number(dp.lag) + ' d' : '')) + '</title>';
      path += '<path class="dep-hit"' + attrs + ' d="' + dCuerpo + '">' + titulo + '</path>'
        + '<path class="dep' + (activo ? ' hl' : '') + '"' + attrs + ' d="' + dCuerpo + '"/>'
        + '<path class="dep' + (activo ? ' hl' : '') + '"' + attrs + ' d="' + dFlecha + '"/>';
    });
    if (E.arrastre && E.arrastre.tipo === 'link' && E.arrastre.puntero) {
      var a2 = porId(E.arrastre.id);
      var ia = indice[a2 && a2.id];
      if (a2 && ia !== undefined && E.arrastre.puntero) {
        var y1t = ia * ROW + ROW / 2;
        var x1t = xDe(a2.fin_d) + 2;
        path += '<path class="temp" d="M ' + x1t + ' ' + y1t + ' L ' + E.arrastre.puntero.x + ' ' + E.arrastre.puntero.y + '"/>';
      }
    }
    svg.innerHTML = path;
  }

  /* ============================ detalle ============================ */
  function pintarDetalle() {
    var t = E.seleccion ? porId(E.seleccion) : null;
    if (!t) {
      $('cg-d-nombre').textContent = 'Espiral de la tarea';
      $('cg-d-wbs').textContent = '—';
      $('cg-d-crit').className = 'badge'; $('cg-d-crit').textContent = '—';
      $('cg-d-ms').className = 'badge'; $('cg-d-ms').textContent = '—';
      $('cg-d-body').innerHTML = '<div class="cg-empty">Seleccione una tarea en la tabla o en el gráfico para ver su ficha completa (ES/EF, LS/LF, holgura, predecesoras y sucesoras).</div>';
      return;
    }
    $('cg-d-nombre').textContent = t.nombre;
    $('cg-d-wbs').textContent = 'WBS ' + (t.wbs || '—') + ' · ' + (t.tipo || 'tarea');
    $('cg-d-crit').className = 'badge ' + (t.es_critica ? 'crit' : 'ok');
    $('cg-d-crit').textContent = t.es_critica ? 'Crítica (holgura ' + (t.holgura || 0) + ' d)' : 'No crítica';
    $('cg-d-ms').className = 'badge';
    $('cg-d-ms').textContent = 'Avance ' + (t.avance || 0) + '%';

    /* B4 · RQ-020/036: cada relación de la ficha se puede editar o eliminar. */
    function depAcciones(from, to) {
      var attrs = ' data-dep-from="' + UX42_escape(from) + '" data-dep-to="' + UX42_escape(to) + '"';
      return '<button type="button" class="cg-dep-btn"' + attrs + ' data-dep-accion="editar"'
        + ' aria-label="' + UX42_escape(T('Editar dependencia') + ' ' + from + ' → ' + to) + '"'
        + ' title="' + UX42_escape(T('Editar dependencia')) + '">✎</button>'
        + '<button type="button" class="cg-dep-btn"' + attrs + ' data-dep-accion="eliminar"'
        + ' aria-label="' + UX42_escape(T('Eliminar dependencia') + ' ' + from + ' → ' + to) + '"'
        + ' title="' + UX42_escape(T('Eliminar dependencia')) + '">✕</button>';
    }
    var preds = (t.__predsCalc || []).map(function (d) {
      var p = porId(d.from);
      return '<div class="cg-dep-fila"><span class="rel" data-sel="' + d.from + '">' + UX42_escape(d.from) + (p ? ' · ' + UX42_escape(p.nombre) : '') + '</span>'
        + depAcciones(d.from, t.id) + '</div>';
    }).join('') || '<span style="color:#5b6b80">Sin predecesoras</span>';
    var sucs = (t.__sucesoras || []).map(function (d) {
      var s = porId(d.to);
      return '<div class="cg-dep-fila"><span class="rel" data-sel="' + d.to + '">' + UX42_escape(d.to) + (s ? ' · ' + UX42_escape(s.nombre) : '') + '</span>'
        + depAcciones(t.id, d.to) + '</div>';
    }).join('') || '<span style="color:#5b6b80">Sin sucesoras</span>';
    var prec = (t.predecesoras || []).map(function (p) { return p.id + ' (' + p.tipo + (p.lag ? ' +' + p.lag : '') + ')'; }).join(', ') || '—';

    $('cg-d-body').innerHTML =
      '<div class="cg-dcol"><h3>Identificación</h3>'
        + kv('Nombre', t.nombre)
        + kv('WBS', t.wbs || '—')
        + kv('Tipo', t.tipo || 'tarea')
        + kv('Fase', t.fase || '—')
        + kv('Duración', fmtDur(t))
      + '</div>'
      + '<div class="cg-dcol"><h3>Programación (CPM)</h3>'
        + kv('ES (inicio temprano)', t.inicio_d ? fmtLargo(t.inicio_d) : '—')
        + kv('EF (fin temprano)', t.fin_d ? fmtLargo(t.fin_d) : '—')
        + kv('LS (inicio tardío)', t.inicio_tardio ? fmtLargo(parseISO(t.inicio_tardio)) : '—')
        + kv('LF (fin tardío)', t.fin_tardio ? fmtLargo(parseISO(t.fin_tardio)) : '—')
        + kv('Holgura total', (t.holgura !== undefined ? t.holgura + ' días' : '—'))
      + '</div>'
      + '<div class="cg-dcol"><h3>Gestión</h3>'
        + kv('Avance', (t.avance || 0) + '%')
        + kv('Recurso', t.recurso || '—')
        + kv('Responsable', t.responsable || '—')
        + kv('Prioridad', t.prioridad || 'Media')
        + kv('Costo', fmtMoneda(t.costo), 'money')
        + kv('Crítica', t.es_critica ? 'Sí' : 'No')
        + kv('Ruta crítica', String((E.datos.criticas || []).length) + ' tareas')
        + kv('Explicación', t.es_critica ? 'Holgura total 0: cualquier retraso desplaza el fin del proyecto.' : 'Tiene holgura ' + (t.holgura || 0) + ' d; no está en la ruta crítica.')
        + kv('Hito', t.tipo === 'hito' ? 'Sí' : 'No')
      + '</div>'
      + '<div class="cg-dcol"><h3>Relaciones</h3>'
        + '<div class="cg-rel" style="margin-bottom:5px">'
        + '<button type="button" class="cg-btn cg-mini" data-dep-nueva="1" title="Crear una dependencia para esta tarea">＋ ' + T('Nueva dependencia') + '</button> '
        + '<button type="button" class="cg-btn cg-mini" data-dep-ver="1" title="Ver las dependencias en una tabla">' + T('Tabla') + '</button>'
        + '</div>'
        + '<div class="cg-rel"><b>Predecesoras</b><br>' + preds + '<br><span style="color:#5b6b80">Declaradas: ' + UX42_escape(prec) + '</span></div>'
        + '<div class="cg-rel" style="margin-top:6px"><b>Sucesoras</b><br>' + sucs + '</div>'
      + '</div>'
      + '<div class="cg-dcol"><h3>Comentarios</h3>'
        + '<div id="cg-comentarios-lista" style="font-size:11px;color:#5b6b80;max-height:110px;overflow:auto">Cargando comentarios…</div>'
        + '<textarea id="cg-comentario-texto" maxlength="1000" rows="2" placeholder="Comentar o mencionar con @usuario…" style="width:100%;margin-top:6px;font:11px Segoe UI,Arial;padding:6px"></textarea>'
        + '<button type="button" class="cg-btn" id="cg-comentario-btn" style="margin-top:4px">Comentar</button>'
      + '</div>';
    cargarComentarios(t.id);
  }
  function cargarComentarios(taskId) {
    var caja = $('cg-comentarios-lista'); if (!caja) return;
    var pid = proyectoActual();
    fetch('/api/colaboracion/comentarios?proyecto=' + encodeURIComponent(pid || '') +
          '&entidad=tarea&entidad_id=' + encodeURIComponent(taskId), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (d) {
        var cs = (d && d.comentarios) || [];
        if (!cs.length) { caja.innerHTML = '<span style="color:#5b6b80">Sin comentarios.</span>'; return; }
        caja.innerHTML = cs.slice(0, 8).map(function (c) {
          return '<div style="border-bottom:1px solid #eef2f7;padding:4px 0"><b>' + UX42_escape(c.usuario || '') +
            '</b> · <span style="color:#5b6b80">' + UX42_escape((c.creado || '').slice(0, 16).replace('T', ' ')) +
            '</span><br>' + UX42_escape(c.texto || '') + '</div>';
        }).join('');
      }).catch(function () { if (caja) caja.textContent = 'Comentarios no disponibles.'; });
  }
  function kv(k, v, cls) {
    return '<div class="cg-kv"><span>' + UX42_escape(k) + '</span><b class="' + (cls || '') + '" title="' + UX42_escape(v) + '">' + UX42_escape(v) + '</b></div>';
  }

  /* ============================ selección / tooltip ============================ */
  function seleccionar(id) {
    E.seleccion = (E.seleccion === id) ? null : id;
    E.focoId = E.seleccion ? String(E.seleccion) : null;
    if (E.seleccion) {
      var i = E.filtradas.findIndex(function (t) { return t.id === id; });
      if (i >= 0) asegurarVisible(i);
    }
    render();
  }
  function asegurarVisible(i) {
    var top = i * ROW, h = $('cg-tl-scroll').clientHeight;
    if (top < $('cg-tl-scroll').scrollTop || top > $('cg-tl-scroll').scrollTop + h - ROW) {
      $('cg-tl-scroll').scrollTop = Math.max(0, top - h / 2);
      $('cg-tabla-scroll').scrollTop = $('cg-tl-scroll').scrollTop;
    }
  }

  function tooltipHTML(t) {
    var crit = t.es_critica ? ' <span class="t-crit">● Crítica</span>' : ' <span style="color:#86efac">No crítica</span>';
    return '<div><b>' + UX42_escape(t.nombre) + '</b>' + crit + '</div>'
      + '<div>WBS ' + UX42_escape(t.wbs || '—') + ' · ' + UX42_escape(t.tipo || 'tarea') + '</div>'
      + '<div>Inicio → Fin: ' + (t.inicio_d ? fmtLargo(t.inicio_d) : '—') + ' → ' + (t.fin_d ? fmtLargo(t.fin_d) : '—') + '</div>'
      + '<div>Duración: ' + fmtDur(t) + ' · Holgura: ' + (t.holgura !== undefined ? t.holgura + ' d' : '—') + '</div>'
      + '<div>Avance: ' + (t.avance || 0) + '% · Recurso: ' + UX42_escape(t.recurso || '—') + '</div>'
      + '<div>ES/EF: ' + (t.inicio ? t.inicio : '—') + ' → ' + (t.fin ? t.fin : '—') + '</div>'
      + (t.costo !== undefined && t.costo !== null && t.costo !== '' ? '<div>Costo: ' + fmtMoneda(t.costo) + '</div>' : '');
  }

  function moverTip(ev, html) {
    var tip = $('cg-tip');
    tip.innerHTML = html;
    tip.style.display = 'block';
    var x = ev.clientX + 14, y = ev.clientY + 14;
    var r = tip.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 8) x = ev.clientX - r.width - 12;
    if (y + r.height > window.innerHeight - 8) y = ev.clientY - r.height - 12;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function ocultarTip() { $('cg-tip').style.display = 'none'; }

  /* ============================ arrastres ============================ */
  var MAG = 3;
  function iniciarArrastre(ev) {
    var bar = ev.target.closest ? ev.target.closest('.cg-bar,.cg-ms') : null;
    if (!bar) return;
    var id = bar.getAttribute('data-id');
    var t = porId(id);
    if (!t) return;
    var tipo = 'move';
    if (ev.target.closest('.cg-resize')) tipo = 'resize';
    else if (ev.target.closest('.cg-link')) tipo = 'link';
    else if (t.tipo === 'resumen') tipo = 'none';
    if (ev.button !== undefined && ev.button !== 0) return;
    E.arrastre = {
      tipo: tipo, id: id, x0: ev.clientX, y0: ev.clientY,
      inicio0: t.inicio_d, fin0: t.fin_d, dur0: t.tipo === 'hito' ? 0 : Math.max(1, Number(t.duracion || 1)),
      movido: false, puntero: { x: xDe(t.fin_d) + 2, y: (E.filtradas.findIndex(function (x) { return x.id === id; })) * ROW + ROW / 2 }
    };
    if (tipo === 'move' || tipo === 'resize') { try { bar.setPointerCapture(ev.pointerId); } catch (e) {} }
    if (tipo === 'link') {
      /* evita que el navegador arrastre la selección de texto */
      ev.preventDefault();
      document.body.style.userSelect = 'none';
    }
    ev.preventDefault();
  }
  function moverArrastre(ev) {
    var a = E.arrastre;
    if (!a) return;
    if (!a.movido && Math.abs(ev.clientX - a.x0) + Math.abs(ev.clientY - a.y0) > MAG) a.movido = true;
    if (!a.movido) return;
    var t = porId(a.id);
    if (!t) return;
    var dpx = ev.clientX - a.x0;
    var dias = Math.round(dpx / Math.max(0.5, E.px));
    if (a.tipo === 'move') {
      var ini = addDias(a.inicio0, dias);
      t.inicio_d = ini; t.inicio = iso(ini);
      t.fin_d = addDias(ini, Math.max(0, a.dur0 - 1)); t.fin = iso(t.fin_d);
      t.__fijada = true;
      render();
    } else if (a.tipo === 'resize') {
      var dur = Math.max(1, a.dur0 + dias);
      t.fin_d = addDias(t.inicio_d, dur - 1); t.fin = iso(t.fin_d);
      t.duracion = dur;
      render();
    } else if (a.tipo === 'link') {
      var cont = $('cg-tl-scroll').getBoundingClientRect();
      a.puntero = { x: ev.clientX - cont.left + $('cg-tl-scroll').scrollLeft, y: ev.clientY - cont.top + $('cg-tl-scroll').scrollTop };
      pintarEnlaces(Math.max(320, Math.round(E.rango.dias * E.px) + 24), E.filtradas.length * ROW);
    }
  }
  function terminarArrastre(ev) {
    var a = E.arrastre;
    if (!a) return;
    document.body.style.userSelect = '';
    if (a.tipo === 'link' && a.movido) {
      var destino = ev.target.closest ? ev.target.closest('.cg-bar,.cg-ms') : null;
      var idDestino = destino ? destino.getAttribute('data-id') : null;
      E.arrastre = null;
      if (idDestino && idDestino !== a.id) crearDependencia(a.id, idDestino);
      else render();
      return;
    }
    E.arrastre = null;
    if (a.movido) {
      var t = porId(a.id);
      if (t) {
        recalcularCPM();
        render();
        toast('Tarea movida: ' + t.nombre + ' → ' + fmtLargo(t.inicio_d), 'info', 'Cronograma');
      }
    } else {
      seleccionar(a.id);
    }
  }
  function crearDependencia(desde, hacia, tipo, lag) {
    if (desde === hacia) { render(); return; }
    tipo = String(tipo || 'FS').toUpperCase();
    lag = Number(lag || 0);
    var existe = E.datos.dependencias.some(function (d) { return d.from === desde && d.to === hacia; });
    if (existe) { toast('La dependencia ' + desde + ' → ' + hacia + ' ya existe.', 'warn', 'Cronograma'); render(); return; }
    /* evita ciclos simples: si 'hacia' llega a 'desde' por la cadena actual */
    var visto = {}, cola = [hacia], ciclo = false;
    while (cola.length) {
      var n = cola.shift();
      if (n === desde) { ciclo = true; break; }
      if (visto[n]) continue;
      visto[n] = 1;
      E.datos.dependencias.forEach(function (d) { if (d.from === n) cola.push(d.to); });
    }
    if (ciclo) { toast('No se puede crear la dependencia: generaría un ciclo.', 'error', 'Cronograma'); render(); return; }
    E.datos.dependencias.push({ from: desde, to: hacia, tipo: tipo, lag: lag, __local: true });
    var b = porId(hacia);
    if (b) b.predecesoras = (b.predecesoras || []).concat([{ id: desde, tipo: tipo, lag: lag }]);
    recalcularCPM();
    render();
    var etiqueta = tipo + (lag ? (lag > 0 ? ' +' + lag : ' ' + lag) : '');
    toast('Dependencia ' + etiqueta + ' creada: ' + desde + ' → ' + hacia + '.', 'ok', 'Cronograma');
    anunciar('Dependencia ' + etiqueta + ' creada: ' + desde + ' → ' + hacia + '.');
    /* B4 · RQ-036: se persiste por la API; si no está activa, la relación
       queda marcada como local y la vista lo avisa. */
    depPersistirNueva(desde, hacia, tipo, lag);
  }

  /* ============================ CPM público (Recomputar) ============================ */
  function recalcularCPM() {
    E.datos.tareas.forEach(function (t) { t.__fijada = true; });
    cpm();
    E.datos.tareas.forEach(function (t) { delete t.__fijada; });
    var T = E.datos.tareas;
    E.datos.kpis.avance_pct = T.length ? Math.round(T.reduce(function (a, x) { return a + (x.avance || 0); }, 0) / T.length) : 0;
    E.datos.kpis.completadas = T.filter(function (x) { return x.avance >= 100; }).length;
    E.datos.kpis.tareas = T.length;
  }

  function toast(msg, tipo, titulo) {
    if (window.UX42 && UX42.toast) { UX42.toast(msg, tipo || 'info', { titulo: titulo || 'Cronograma' }); return; }
    var tip = $('cg-tip');
    tip.innerHTML = '<b>' + UX42_escape(msg) + '</b>';
    tip.style.display = 'block'; tip.style.left = '24px'; tip.style.top = '24px';
    setTimeout(function () { tip.style.display = 'none'; }, 3000);
  }

  /* ============================ zoom / ajustar / nivel / colapsar ============================ */
  function setZoom(z) {
    E.zoom = z;
    document.querySelectorAll('#cg-zoom button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-z') === z); });
    render();
  }
  function ajustarPantalla() {
    var ancho = $('cg-tl-scroll').clientWidth - 18;
    if (ancho < 200) ancho = 600;
    E.px = Math.max(0.5, Math.min(60, ancho / Math.max(1, E.rango.dias)));
    E.zoom = 'manual';
    document.querySelectorAll('#cg-zoom button').forEach(function (b) { b.classList.remove('on'); });
    render();
    toast('Zoom ajustado al ancho disponible (' + E.px.toFixed(2) + ' px/día).', 'info', 'Cronograma');
  }
  function setNivel(n) {
    E.nivel = Number(n);
    render();
  }
  function toggleColapso(id) {
    E.colapsados[id] = !E.colapsados[id];
    render();
  }

  /* ============================ sincronización de scroll ============================ */
  function conectarScroll() {
    var izq = $('cg-tabla-scroll'), der = $('cg-tl-scroll');
    function sincronizar(destino, origen) {
      if (E.syncLock) return;
      E.syncLock = true;
      destino.scrollTop = origen.scrollTop;
      E.syncLock = false;
    }
    izq.addEventListener('scroll', function () {
      sincronizar(der, izq);
      /* A8: el encabezado se desplaza con scrollLeft (no con transform)
         para que las celdas sticky de WBS/Tarea queden fijas también arriba. */
      var lh = document.querySelector('.cg-lhead');
      if (lh) lh.scrollLeft = izq.scrollLeft;
      programarVentana();
    });
    der.addEventListener('scroll', function () {
      sincronizar(izq, der);
      $('cg-tl-head-inner').style.transform = 'translateX(' + (-der.scrollLeft) + 'px)';
      programarVentana();
    });
    /* rueda con Shift = desplazamiento horizontal en el gráfico */
    der.addEventListener('wheel', function (e) {
      if (e.shiftKey) { der.scrollLeft += (e.deltaY || e.deltaX); e.preventDefault(); }
    }, { passive: false });
  }

  /* D1 · la ventana también se recalcula al cambiar el tamaño del contenedor */
  function conectarVentana() {
    if (window.ResizeObserver) {
      E.observador = new ResizeObserver(function () { programarVentana(); });
      E.observador.observe($('cg-split'));
      E.observador.observe($('cg-tl-scroll'));
    }
    window.addEventListener('resize', function () { programarVentana(); });
  }

  /* ============================ divisor arrastrable ============================ */
  function conectarDivisor() {
    var div = $('cg-divider'), izq = $('cg-left');
    var arr = null;
    div.addEventListener('pointerdown', function (e) {
      arr = { x0: e.clientX, w0: izq.getBoundingClientRect().width, total: $('cg-split').getBoundingClientRect().width };
      div.setPointerCapture(e.pointerId);
      document.body.style.cursor = 'col-resize';
      e.preventDefault();
    });
    div.addEventListener('pointermove', function (e) {
      if (!arr) return;
      var w = Math.max(250, Math.min(arr.total - 220, arr.w0 + (e.clientX - arr.x0)));
      izq.style.flex = '0 0 ' + w + 'px';
      render();
    });
    function fin() { if (!arr) return; arr = null; document.body.style.cursor = ''; }
    div.addEventListener('pointerup', fin);
    div.addEventListener('pointercancel', fin);
    div.addEventListener('keydown', function (e) {
      var w = izq.getBoundingClientRect().width;
      if (e.key === 'ArrowLeft') { izq.style.flex = '0 0 ' + Math.max(250, w - 24) + 'px'; e.preventDefault(); render(); }
      if (e.key === 'ArrowRight') { izq.style.flex = '0 0 ' + Math.min(1400, w + 24) + 'px'; e.preventDefault(); render(); }
    });
  }

  /* ============================ eventos ============================ */
  function conectarEventos() {
    $('cg-nivel').addEventListener('change', function () { setNivel(this.value); });
    document.querySelectorAll('#cg-zoom button').forEach(function (b) {
      b.addEventListener('click', function () { setZoom(b.getAttribute('data-z')); });
    });
    $('cg-b-ajustar').addEventListener('click', ajustarPantalla);
    $('cg-b-recalcular').addEventListener('click', function () {
      recalcularCPM();
      render();
      var body = JSON.stringify({ proyecto: (E.datos.proyecto || {}).codigo || '', tareas: E.datos.tareas.length });
      fetch('/api/cronograma/recalcular', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function () { toast('Ruta crítica recalculada en cliente y servidor.', 'ok', 'Cronograma'); })
        .catch(function () { toast('Ruta crítica recalculada en cliente (el endpoint /api/cronograma/recalcular no está disponible).', 'warn', 'Cronograma'); });
    });

    /* tabla: clic en fila/caret */
    $('cg-tabla').addEventListener('click', function (e) {
      var caret = e.target.closest ? e.target.closest('.cg-caret') : null;
      if (caret) { e.stopPropagation(); toggleColapso(caret.getAttribute('data-col')); return; }
      var tr = e.target.closest ? e.target.closest('tr[data-id]') : null;
      if (tr) seleccionar(tr.getAttribute('data-id'));
    });

    /* gráfico: selección, tooltip y arrastres */
    var cont = $('cg-tl-scroll');
    cont.addEventListener('pointerdown', iniciarArrastre);
    cont.addEventListener('pointerdown', function (e) {
      if (e.target.getAttribute && e.target.getAttribute('data-dep-from')) return;
      if (!e.target.closest('.cg-bar,.cg-ms') && !E.arrastre) {
        /* clic en zona vacía: selecciona fila por Y */
        var r = cont.getBoundingClientRect();
        var y = e.clientY - r.top + cont.scrollTop;
        var i = Math.floor(y / ROW);
        if (E.filtradas[i]) seleccionar(E.filtradas[i].id);
      }
    });
    cont.addEventListener('pointermove', function (e) {
      moverArrastre(e);
      if (E.arrastre) { ocultarTip(); return; }
      var bar = e.target.closest ? e.target.closest('.cg-bar,.cg-ms') : null;
      if (!bar) { ocultarTip(); return; }
      var t = porId(bar.getAttribute('data-id'));
      if (t) moverTip(e, tooltipHTML(t));
    });
    window.addEventListener('pointermove', function (e) { if (E.arrastre) moverArrastre(e); });
    window.addEventListener('pointerup', terminarArrastre);
    window.addEventListener('pointercancel', terminarArrastre);
    cont.addEventListener('pointerleave', ocultarTip);

    /* mini chips de relaciones del detalle (B4: editar/eliminar dependencia) */
    $('cg-d-body').addEventListener('click', function (e) {
      var depBtn = e.target.closest ? e.target.closest('[data-dep-accion]') : null;
      if (depBtn) {
        var dep = depBuscar(depBtn.getAttribute('data-dep-from'), depBtn.getAttribute('data-dep-to'));
        if (!dep) { toast(T('La dependencia ya no está en la vista.'), 'warn', 'Cronograma'); return; }
        if (depBtn.getAttribute('data-dep-accion') === 'editar') abrirDependencias({ dep: dep });
        else depEliminar(dep);
        return;
      }
      var nuevaDep = e.target.closest ? e.target.closest('[data-dep-nueva]') : null;
      if (nuevaDep) { abrirDependencias({ desde: E.seleccion }); return; }
      var verDeps = e.target.closest ? e.target.closest('[data-dep-ver]') : null;
      if (verDeps) { abrirDependencias({ tarea: E.seleccion, focoTabla: true }); return; }
      var rel = e.target.closest ? e.target.closest('[data-sel]') : null;
      if (rel) seleccionar(rel.getAttribute('data-sel'));
    });

    /* Escape limpia la selección */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && E.seleccion) { E.seleccion = null; render(); }
    });
    window.addEventListener('resize', function () { if (E.datos) render(); });
  }

  /* ======================================================================
     B4 · Accesibilidad WCAG 2.2 AA (RQ-123 a RQ-127)

     Este bloque concentra lo que necesita conocer el estado del Gantt:
       a) tabla con semántica real (caption + cabecera oculta + headers),
       b) foco de fila y operación completa con teclado,
       c) regiones de anuncio y avisos con reintento,
       d) red de seguridad i18n ES/EN para cadenas que el diccionario global
          no cubra (si el diccionario global ya las traduce, no se tocan).
     ====================================================================== */

  /* ---------------------- B4.a · i18n de respaldo (ES/EN) ---------------------- */
  var CG_EN = {
    /* barra de herramientas y menús (si el diccionario global no las cubre) */
    "Trimestre": "Quarter", "Año": "Year",
    "Compacta": "Compact", "Normal": "Normal", "Cómoda": "Comfortable",
    "Holgura": "Total float", "Con holgura": "With float",
    "Solo críticas": "Critical only", "Solo hitos": "Milestones only",
    "Avance < 100 %": "Progress < 100 %",
    "Prioridad alta": "High priority", "Prioridad media": "Medium priority",
    "Prioridad baja": "Low priority",
    "Sin agrupar": "No grouping", "Agrupar por fase": "Group by phase",
    "Agrupar por recurso": "Group by resource", "Agrupar por dominio": "Group by domain",
    "Orden WBS": "WBS order", "Espiral de la tarea": "Task drill-down",
    "Importar .mpp": "Import .mpp", "Incluir tabla de tareas": "Include task table",
    "PNG · imagen (2×)": "PNG · image (2×)", "SVG · vectorial": "SVG · vector",
    "PDF · vectorial": "PDF · vector",
    "Presencia: —": "Presence: —",
    "— tareas · — críticas": "— tasks · — critical",
    "Seleccione una tarea en la tabla o en el gráfico para ver su ficha completa (ES/EF, LS/LF, holgura, predecesoras y sucesoras).":
      "Select a task in the table or chart to see its full record (ES/EF, LS/LF, float, predecessors and successors).",
    "▭ Línea base": "▭ Baseline", "↔ Holgura": "↔ Total float",
    "＋ Tarea": "＋ Task", "✕ Eliminar": "✕ Delete", "⧉ Duplicar": "⧉ Duplicate",
    "▣ Lote (0)": "▣ Batch (0)", "★ Vistas": "★ Views", "⎙ Imprimir": "⎙ Print",
    "🖼 Exportar imagen": "🖼 Export image", "▦ Columnas": "▦ Columns",
    "⭳ CSV": "⭳ CSV", "⭳ MSPDI": "⭳ MSPDI", "⭳ XLSX": "⭳ XLSX",
    "Atajos:": "Shortcuts:", "Esc": "Esc", "Shift": "Shift",
    /* atributos (si el diccionario global no los cubre) */
    "Buscar WBS, tarea, recurso o ID…": "Search WBS, task, resource or ID…",
    "Buscar tareas": "Search tasks", "Filtrar tareas": "Filter tasks",
    "Agrupar tareas": "Group tasks", "Ordenar": "Sort",
    "Densidad de las filas del cronograma": "Schedule row density",
    "Filas compactas: más tareas en pantalla": "Compact rows: more tasks on screen",
    "Densidad normal": "Normal density",
    "Filas cómodas: más aire entre tareas": "Comfortable rows: more space between tasks",
    "Crear una tarea": "Create a task",
    "Editar la tarea seleccionada": "Edit the selected task",
    "Eliminar la tarea seleccionada": "Delete the selected task",
    "Duplicar tarea": "Duplicate task",
    "Editar tareas seleccionadas (Ctrl+clic)": "Edit selected tasks (Ctrl+click)",
    "Vistas guardadas": "Saved views", "Vista de impresión": "Print view",
    "Exportar las tareas visibles a CSV": "Export visible tasks to CSV",
    "Exportar MSPDI XML": "Export MSPDI XML", "Exportar Excel": "Export Excel",
    "Exportar el Gantt como imagen o PDF": "Export the Gantt as image or PDF",
    "Imagen PNG a 2×": "PNG image at 2×",
    "SVG vectorial, escalable sin pérdida": "Vector SVG, scales without loss",
    "PDF vectorial listo para imprimir": "Vector PDF, print ready",
    "Importar un archivo de Microsoft Project (.mpp)": "Import a Microsoft Project file (.mpp)",
    "Mostrar la línea base guardada del proyecto": "Show the project's saved baseline",
    "Mostrar la holgura total de cada tarea (del fin temprano al fin tardío)":
      "Show each task's total float (early finish to late finish)",
    "Mostrar, ocultar y reordenar columnas": "Show, hide and reorder columns",
    "Presencia de usuarios": "Users online",
    "Proyecto con cronograma y registro en el maestro": "Project with a schedule and master record",
    "Subir tarea en su nivel": "Move task up in its level",
    "Bajar tarea en su nivel": "Move task down in its level",
    "Aplicar sangría (nivel +1)": "Indent (level +1)",
    "Quitar sangría (nivel -1)": "Outdent (level -1)",
    "Ajustar el zoom al ancho disponible": "Fit zoom to available width",
    "Recalcular la ruta crítica (CPM)": "Recalculate the critical path (CPM)",
    /* textos propios del bloque B4 */
    "Controles del cronograma": "Schedule controls",
    "Cronograma del proyecto": "Project schedule",
    "Tabla de tareas del cronograma": "Schedule task table",
    "Gráfico de Gantt: representación visual de la tabla de tareas":
      "Gantt chart: visual representation of the task table",
    "Ajustar el ancho de la tabla (flechas izquierda y derecha)":
      "Adjust the table width (left and right arrows)",
    "Acciones de la tarea seleccionada": "Actions for the selected task",
    /* B4 · RQ-020/036: dependencias editables en el Gantt */
    "Dependencias": "Dependencies", "solo en pantalla": "on screen only",
    "Crear dependencia…": "Create dependency…",
    "Eliminar dependencia…": "Delete dependency…",
    "Crear dependencia": "Create dependency",
    "Editar dependencia": "Edit dependency",
    "Eliminar dependencia": "Delete dependency",
    "Nueva dependencia": "New dependency",
    "Tabla": "Table", "Nueva": "New",
    "Editar": "Edit", "Eliminar": "Delete",
    "Predecesora": "Predecessor", "Sucesora": "Successor",
    "Tipo": "Type", "Lag (días)": "Lag (days)", "Lag (d)": "Lag (d)",
    "Origen": "Source", "Acciones": "Actions",
    "Servidor": "Server", "Plan": "Plan", "Vista": "View",
    "Seleccione una tarea": "Select a task", "fuera de la vista": "outside the view",
    "Relaciones": "Relationships", "Relaciones de ": "Relationships of ",
    "guardadas en el servidor": "saved on the server",
    "del plan": "from the plan",
    "consultando la API de dependencias…": "querying the dependency API…",
    "Consultando la API de dependencias…": "Querying the dependency API…",
    "Se edita solo en esta vista.": "Editing applies to this view only.",
    "Los cambios de dependencias se aplican solo en pantalla.":
      "Dependency changes apply on screen only.",
    "Modo de demostración: los cambios de dependencias se aplican solo en pantalla.":
      "Demo mode: dependency changes apply on screen only.",
    "La API de dependencias no está activa en este servidor: los cambios se aplican solo en esta vista.":
      "The dependency API is not active on this server: changes apply to this view only.",
    "No se pudo leer la API de dependencias": "The dependency API could not be read",
    "Editar, crear o eliminar dependencias de tareas":
      "Edit, create or delete task dependencies",
    "Seleccione la tarea predecesora.": "Select the predecessor task.",
    "Seleccione la tarea sucesora.": "Select the successor task.",
    "La predecesora y la sucesora deben ser tareas distintas.":
      "The predecessor and successor must be different tasks.",
    "Tipo de dependencia inválido.": "Invalid dependency type.",
    "El lag debe estar entre -3650 y 3650 días.":
      "Lag must be between -3650 and 3650 days.",
    "No se pudo identificar el proyecto activo.":
      "The active project could not be identified.",
    "La dependencia ya no está en la vista.":
      "The dependency is no longer in the view.",
    "La sesión no es válida o expiró. Inicie sesión de nuevo.":
      "The session is invalid or expired. Sign in again.",
    "No tiene permiso para editar el cronograma (cr_cronograma).":
      "You do not have permission to edit the schedule (cr_cronograma).",
    "La dependencia cambió en el servidor. Recargue la vista y reintente.":
      "The dependency changed on the server. Reload the view and try again.",
    "revisión": "revision",
    "Dependencia creada y guardada en el servidor.":
      "Dependency created and saved on the server.",
    "Dependencia actualizada en el servidor.":
      "Dependency updated on the server.",
    "Dependencia guardada en el servidor.": "Dependency saved on the server.",
    "Dependencia eliminada.": "Dependency deleted.",
    "Dependencia retirada de la vista.": "Dependency removed from the view.",
    "Relación del plan retirada de la vista.":
      "Plan relationship removed from the view.",
    "La relación provenía del plan y se retiró solo de esta vista; el plan de origen no se modificó.":
      "The relationship came from the plan and was removed from this view only; the source plan was not changed.",
    "La relación se quitó solo de esta vista (sin API de dependencias activa).":
      "The relationship was removed from this view only (no active dependency API).",
    "Sin conexión con el servidor: la dependencia se aplicó solo en esta vista.":
      "No connection to the server: the dependency was applied to this view only.",
    "Modo de demostración: la dependencia se aplicó solo en pantalla.":
      "Demo mode: the dependency was applied on screen only.",
    "La API de dependencias no está activa en el servidor: la dependencia se aplicó solo en esta vista.":
      "The dependency API is not active on the server: the dependency was applied to this view only.",
    "El servidor no expone la API de dependencias: la relación se muestra solo en esta vista.":
      "The server does not expose the dependency API: the relationship is shown in this view only.",
    "Sin conexión con el servidor: la relación queda solo en esta vista.":
      "No connection to the server: the relationship remains in this view only.",
    "No hay dependencias para mostrar. Cree una con el formulario.":
      "There are no dependencies to show. Create one with the form.",
    "Total listado: ": "Listed total: ",
    "¿Eliminar la dependencia ": "Delete the dependency ",
    "Fin-Comienzo": "Finish-Start", "Comienzo-Comienzo": "Start-Start",
    "Fin-Fin": "Finish-Finish", "Comienzo-Fin": "Start-Finish",
    "Reintentar": "Retry",
    "tareas visibles": "visible tasks", "críticas": "critical",
    "Lote": "Batch", "Presencia: solo tú": "Presence: just you",
    "Seleccione una tarea primero.": "Select a task first.",
    "La tarea no tiene fila editable en la base; el cambio no se puede guardar.":
      "The task has no editable database row; the change cannot be saved.",
    "La tarea no tiene fila editable en la base.": "The task has no editable database row.",
    "Inicio movido a ": "Start moved to ",
    "Inicio actualizado: ": "Start updated: ",
    "No se pudo guardar el nuevo inicio.": "The new start could not be saved.",
    "La tarea quedó como estaba; reintente.": "The task was left unchanged; try again.",
    "Duración actualizada: ": "Duration updated: ",
    "No se pudo guardar la nueva duración.": "The new duration could not be saved.",
    "Elija una tarea destino distinta del origen.": "Choose a target task different from the source.",
    "Creando dependencia desde «": "Creating dependency from «",
    "». Use las flechas arriba y abajo para elegir la tarea destino y Enter para confirmar; Esc cancela.":
      "». Use the up and down arrows to choose the target task and Enter to confirm; Esc cancels.",
    "Dependencia creada desde ": "Dependency created from ",
    " hacia ": " to ", "Dependencia cancelada.": "Dependency cancelled.",
    "Tarea copiada.": "Task copied.",
    "No se pudo cargar el cronograma desde el servidor. Se muestran datos de ejemplo; los cambios no se guardarán.":
      "The schedule could not be loaded from the server. Sample data is shown; changes will not be saved.",
    "Tareas del cronograma de ": "Schedule tasks for ",
    ". Use las flechas para recorrer y Enter para editar.":
      ". Use the arrows to move and Enter to edit.",
    "Reducir el ancho de la columna ": "Narrow column ", "Ampliar el ancho de la columna ":
      "Widen column ",
    "Subir la columna ": "Move column up ", "Bajar la columna ": "Move column down ",
    "fija": "fixed", "Presencia: ": "Presence: ", "solo tú": "just you",
    "Ini. real": "Actual start", "Fin real": "Actual finish",
    "Ajustar ancho": "Adjust width",
    "Ancho de la columna ": "Column width ", " píxeles.": " pixels.",
    "Escriba el nombre de la tarea.": "Enter the task name.",
    "La duración debe estar entre 0 y 3650 días.": "Duration must be between 0 and 3650 days.",
    "El fin no puede ser anterior al inicio.": "The finish cannot be earlier than the start.",
    "El avance debe estar entre 0 y 100 %.": "Progress must be between 0 and 100 %.",
    "No se pudo contactar al servidor. Reintente con Guardar.":
      "Could not reach the server. Retry with Save.",
    "Esta tarea no tiene fila editable en la base.": "This task has no editable database row.",
    "Ruta crítica recalculada en cliente y servidor.": "Critical path recalculated on client and server.",
    "Tabla de tareas del cronograma, operativa con teclado. Use Tab para entrar en la tabla y las flechas arriba y abajo para recorrer las tareas. Enter abre la edición; N crea una tarea; Escape cancela o limpia la selección. Supr elimina; Ctrl+flecha arriba o abajo reordena; Ctrl+flecha izquierda o derecha aplica o quita sangría; Ctrl+Mayúsculas+flecha izquierda o derecha mueve el inicio un día; Ctrl+Mayúsculas+flecha arriba o abajo cambia la duración un día. La tecla L inicia una dependencia y Enter la confirma en la tarea destino; C copia, V pega y D duplica. Mayúsculas+F10 abre el menú de acciones. El gráfico de Gantt es la representación visual de esta misma tabla.":
      "Schedule task table, keyboard operable. Press Tab to enter the table and the up and down arrows to move between tasks. Enter edits; N creates a task; Escape cancels or clears the selection. Delete removes; Ctrl+up or down reorders; Ctrl+left or right indents or outdents; Ctrl+Shift+left or right moves the start by one day; Ctrl+Shift+up or down changes the duration by one day. Press L to start a dependency and Enter to confirm it on the target task; C copies, V pastes and D duplicates. Shift+F10 opens the actions menu. The Gantt chart is the visual representation of this same table.",
    /* B4 · RQ-010: versionado (borrador / vigente / línea base) */
    "Versiones del cronograma": "Schedule versions",
    "Distinga el borrador (plan editable), la versión vigente y las líneas base guardadas; compare una versión con el plan actual y supéngala en el Gantt.":
      "Tell apart the draft (editable plan), the current version and the saved baselines; compare a version with the current plan and overlay it on the Gantt.",
    "B4 · RQ-010 · El versionado consume el contrato de líneas base del cronograma. Comparar dos versiones guardadas entre sí requiere que el backend publique sus fotografías por tarea; hoy se compara la versión seleccionada contra el plan actual.":
      "B4 · RQ-010 · Versioning uses the schedule baselines contract. Comparing two saved versions with each other would require the backend to publish their per-task snapshots; today the selected version is compared with the current plan.",
    "Estados del versionado: borrador, vigente y línea base":
      "Versioning states: draft, current and baseline",
    "Borrador": "Draft", "Vigente": "Current", "Línea base": "Baseline",
    "Versiones guardadas": "Saved versions",
    "Versiones guardadas del cronograma": "Saved schedule versions",
    "Nombre de la nueva versión (opcional)": "New version name (optional)",
    "Línea base del plan actual": "Baseline of the current plan",
    "Guardar versión del plan actual": "Save current plan as version",
    "Comparar con el plan actual": "Compare with the current plan",
    "Mostrar en el Gantt": "Show on the Gantt",
    "Eliminar versión": "Delete version", "Cerrar": "Close",
    "Solo tareas con cambios": "Only changed tasks",
    "Comparación de la versión seleccionada con el plan actual":
      "Comparison of the selected version with the current plan",
    "Inicio base": "Baseline start", "Inicio actual": "Current start",
    "Desv. inicio": "Start variance", "Fin base": "Baseline finish",
    "Fin actual": "Current finish", "Desv. fin": "Finish variance",
    "Desv. costo": "Cost variance",
    "Versiones del cronograma: borrador, vigente y líneas base; comparar y superponer":
      "Schedule versions: draft, current and baselines; compare and overlay",
    "Guarda una fotografía del plan actual como nueva línea base":
      "Saves a snapshot of the current plan as a new baseline",
    "Compara la versión seleccionada con el plan actual (borrador)":
      "Compares the selected version with the current plan (draft)",
    "Muestra la versión seleccionada como barras de línea base en el Gantt":
      "Shows the selected version as baseline bars on the Gantt",
    "Elimina la versión seleccionada": "Deletes the selected version",
    "Estado del versionado del cronograma": "Schedule versioning status",
    "Versión": "Version", "Estado": "Status", "Fecha": "Date",
    "Tareas": "Tasks", "Costo": "Cost", "Histórica": "Historical",
    "Sin versión vigente": "No current version",
    "Guarde el plan actual como versión para fijar la referencia.":
      "Save the current plan as a version to set the reference.",
    "Cargando versiones…": "Loading versions…",
    "No se pudo consultar la API de líneas base.":
      "The baselines API could not be queried.",
    "No hay versiones guardadas para este proyecto.":
      "There are no saved versions for this project.",
    "Seleccionar la versión ": "Select the version ",
    "Seleccione una versión y pulse «Comparar con el plan actual» para ver las desviaciones.":
      "Select a version and press «Compare with the current plan» to see variances.",
    "Tareas comparadas": "Compared tasks", "Con cambios": "With changes",
    "Con retraso": "Late", "Adelantadas": "Ahead", "En plazo": "On time",
    "Retraso máximo": "Maximum delay", "Costo base": "Baseline cost",
    "Costo actual": "Current cost", "Desviación de costo": "Cost variance",
    "Ninguna tarea cambió respecto de esta versión.":
      "No task changed against this version.",
    "Versión seleccionada: ": "Version selected: ",
    "Comparando la versión con el plan actual…":
      "Comparing the version with the current plan…",
    "Comparación lista. ": "Comparison ready. ",
    "tareas con cambios": "tasks with changes",
    "La API de líneas base no está disponible":
      "The baselines API is not available",
    "Se alcanzó el máximo de 11 líneas base: borre una para guardar otra":
      "The maximum of 11 baselines was reached: delete one to save another",
    "Versión superpuesta en el Gantt: ": "Version overlaid on the Gantt: ",
    "Las barras grises muestran la línea base.":
      "Grey bars show the baseline.",
    "Versión guardada: ": "Version saved: ",
    "Versión eliminada: ": "Version deleted: ",
    "Borrador, versión vigente y líneas base del proyecto":
      "Draft, current version and project baselines",
    "líneas base": "baselines", "tareas": "tasks", "Máximo": "Maximum",
    "Comparación lista: ": "Comparison ready: ",
    "Seleccione una versión para comparar.": "Select a version to compare.",
    "Seleccione una versión para mostrar en el Gantt.":
      "Select a version to show on the Gantt.",
    "Seleccione una versión para eliminar.": "Select a version to delete.",
    "No se pudo comparar la versión: ": "The version could not be compared: ",
    "No se pudo guardar la versión: ": "The version could not be saved: ",
    "No se pudo eliminar la versión: ": "The version could not be deleted: ",
    "Versión guardada. Compare o superpóngala en el Gantt.":
      "Version saved. Compare it or overlay it on the Gantt.",
    "Versión eliminada.": "Version deleted.",
    "Guardando la versión del plan actual…": "Saving the current plan as a version…",
    "Eliminando la versión…": "Deleting the version…",
    "El nombre de la versión admite como máximo 60 caracteres.":
      "The version name allows up to 60 characters.",
    "¿Eliminar la versión «": "Delete the version «",
    "»? Esta acción no se puede deshacer.": "»? This action cannot be undone.",
    "No se pudo identificar el proyecto activo: no hay versiones que mostrar.":
      "The active project could not be identified: there are no versions to show.",
    "No se pudieron cargar las versiones del cronograma.":
      "The schedule versions could not be loaded.",
    "No se pudo comparar la versión seleccionada (":
      "The selected version could not be compared (",
    "La API de líneas base no respondió (":
      "The baselines API did not respond (",
    "). No se puede versionar el cronograma en este servidor.":
      "). The schedule cannot be versioned on this server.",
    "Modo de demostración: no hay servidor, la versión mostrada es de ejemplo y no se guardan cambios.":
      "Demo mode: there is no server, the version shown is a sample and changes are not saved.",
    /* Bloque de versionado del servidor (backend B4: vigente/borrador/total) */
    "vigente ": "current ", "sin versión vigente": "no current version",
    "servidor: ": "server: ", "versiones": "versions",
    "Versionado del servidor: vigente ": "Server versioning: current ",
    "ninguna": "none", "ninguno": "none", "borrador ": "draft ",
    "Borrador versionado del servidor: ": "Server draft version: ",
    "El servidor no tiene un borrador versionado.":
      "The server has no draft version.",
    "El servidor no publica el bloque de versionado.":
      "The server does not publish the versioning block.",
    "Versión vigente publicada en el servidor: ":
      "Current version published on the server: ",
    "Sin versión vigente publicada en el servidor.":
      "No current version published on the server.",
    "El servidor conserva ": "The server keeps ",
    "revisión de calendario: ": "calendar revision: ",
    "El bloque de versionado del servidor se muestra en modo lectura.":
      "The server versioning block is shown read-only.",
    "Línea base vigente: ": "Current baseline: "
  };
  var CG_EN_REGLAS = [
    [/^▣ Lote \((\d+)\)$/, function (m, n) { return '▣ Batch (' + n + ')'; }],
    [/^Presencia: solo tú$/, function () { return 'Presence: just you'; }],
    [/^Presencia: (.+)$/, function (m, x) { return 'Presence: ' + x; }],
    [/^(\d+) tareas visibles \((\d+)\) · (\d+) críticas$/,
      function (m, a, b, c) { return a + ' visible tasks (' + b + ') · ' + c + ' critical'; }],
    [/^— tareas · — críticas$/, function () { return '— tasks · — critical'; }],
    [/^Borrador · vigente (.+) · (\d+)\/(\d+) líneas base$/,
      function (m, nombre, usadas, maximo) {
        return 'Draft · current ' + nombre + ' · ' + usadas + '/' + maximo + ' baselines';
      }],
    [/^Borrador · sin versión vigente$/, function () { return 'Draft · no current version'; }],
    [/^(\d+)\/(\d+) versiones guardadas$/, function (m, u, max) {
      return u + '/' + max + ' saved versions';
    }],
    [/^(\d+) históricas · (\d+) disponibles$/, function (m, h, d) {
      return h + ' historical · ' + d + ' available';
    }],
    [/^(\d+) tareas editables en el plan actual$/, function (m, n) {
      return n + ' editable tasks in the current plan';
    }],
    [/^(FS|SS|FF|SF) · (Fin-Comienzo|Comienzo-Comienzo|Fin-Fin|Comienzo-Fin)$/,
      function (m, tipo, nombre) {
        var en = { 'Fin-Comienzo': 'Finish-Start', 'Comienzo-Comienzo': 'Start-Start',
          'Fin-Fin': 'Finish-Finish', 'Comienzo-Fin': 'Start-Finish' };
        return tipo + ' · ' + (en[nombre] || nombre);
      }]
  ];
  var CG_I18N_CAMBIOS = [];
  var CG_I18N_TIMER = 0;
  var CG_I18N_OBS = null;

  function idiomaCg() {
    try {
      var cfg = JSON.parse(window.localStorage.getItem('gestion_config') || '{}');
      return String(cfg.idioma || 'es').toLowerCase();
    } catch (e) { return 'es'; }
  }
  function traducirGlobalCg(texto) {
    try {
      if (window.APP_I18N && typeof APP_I18N.traducir === 'function') {
        return APP_I18N.traducir(texto);
      }
    } catch (e) { /* sin motor global: se usa el diccionario propio */ }
    return null;
  }
  function T(texto) {
    var global = traducirGlobalCg(texto);
    if (global !== null && global !== undefined) return global;
    if (idiomaCg() === 'en' && Object.prototype.hasOwnProperty.call(CG_EN, texto)) return CG_EN[texto];
    return texto;
  }
  function traducirPropioCg(texto) {
    if (Object.prototype.hasOwnProperty.call(CG_EN, texto)) return CG_EN[texto];
    for (var i = 0; i < CG_EN_REGLAS.length; i++) {
      if (CG_EN_REGLAS[i][0].test(texto)) return texto.replace(CG_EN_REGLAS[i][0], CG_EN_REGLAS[i][1]);
    }
    return null;
  }
  function nodoTraducibleCg(nodo) {
    var padre = nodo.parentElement;
    if (!padre) return false;
    if (padre.closest("script, style, code, pre, textarea, [contenteditable], [data-no-i18n]")) return false;
    return true;
  }
  function restaurarI18nCg() {
    for (var i = 0; i < CG_I18N_CAMBIOS.length; i++) {
      var c = CG_I18N_CAMBIOS[i];
      try {
        if (!c.nodo) continue;
        if (c.atributo) c.nodo.setAttribute(c.atributo, c.original);
        else c.nodo.nodeValue = c.original;
      } catch (e) { /* el nodo pudo desaparecer */ }
    }
    CG_I18N_CAMBIOS = [];
  }
  function aplicarI18nCg(raiz) {
    if (idiomaCg() !== 'en' || !raiz || !raiz.ownerDocument) return;
    var doc = raiz.ownerDocument;
    /* texto */
    var caminante = doc.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null);
    var nodos = [];
    var n;
    while ((n = caminante.nextNode())) {
      if (!nodoTraducibleCg(n)) continue;
      var original = n.nodeValue;
      var nucleo = (original || '').trim();
      if (!nucleo) continue;
      if (traducirGlobalCg(nucleo) !== null) continue;
      var tr = traducirPropioCg(nucleo);
      if (tr === null || tr === nucleo) continue;
      CG_I18N_CAMBIOS.push({ nodo: n, original: original, atributo: null });
      n.nodeValue = original.replace(nucleo, tr);
    }
    /* atributos visibles o leídos por lectores de pantalla */
    var ATRIBUTOS = ['placeholder', 'title', 'aria-label', 'alt'];
    var elementos = raiz.querySelectorAll ? raiz.querySelectorAll('[placeholder],[title],[aria-label],[alt]') : [];
    for (var i = 0; i < elementos.length; i++) {
      var el = elementos[i];
      if (el.closest && el.closest('[contenteditable], [data-no-i18n]')) continue;
      for (var j = 0; j < ATRIBUTOS.length; j++) {
        var attr = ATRIBUTOS[j];
        var valor = el.getAttribute(attr);
        if (!valor || !valor.trim()) continue;
        var nucleo2 = valor.trim();
        if (traducirGlobalCg(nucleo2) !== null) continue;
        var tr2 = traducirPropioCg(nucleo2);
        if (tr2 === null || tr2 === nucleo2) continue;
        CG_I18N_CAMBIOS.push({ nodo: el, original: valor, atributo: attr });
        el.setAttribute(attr, valor.replace(nucleo2, tr2));
      }
    }
  }
  function refrescarI18nCg(raiz) {
    if (idiomaCg() !== 'en') return;
    restaurarI18nCg();
    aplicarI18nCg(raiz || document.body);
  }
  function programarI18nCg(raiz) {
    if (idiomaCg() !== 'en') return;
    if (CG_I18N_TIMER) window.clearTimeout(CG_I18N_TIMER);
    CG_I18N_TIMER = window.setTimeout(function () {
      CG_I18N_TIMER = 0;
      refrescarI18nCg(raiz || document.body);
    }, 90);
  }
  function iniciarI18nCg() {
    if (CG_I18N_OBS) return;
    document.addEventListener('gestion:idioma', function () {
      window.setTimeout(function () {
        if (idiomaCg() === 'en') refrescarI18nCg(document.body); else restaurarI18nCg();
      }, 90);
    });
    document.addEventListener('gestion:config', function () {
      window.setTimeout(function () {
        if (idiomaCg() === 'en') refrescarI18nCg(document.body); else restaurarI18nCg();
      }, 90);
    });
    window.addEventListener('storage', function (e) {
      if (e && e.key === 'gestion_config') {
        window.setTimeout(function () {
          if (idiomaCg() === 'en') refrescarI18nCg(document.body); else restaurarI18nCg();
        }, 90);
      }
    });
    if (!window.MutationObserver || !document.body) return;
    CG_I18N_OBS = new MutationObserver(function (registros) {
      if (idiomaCg() !== 'en') return;
      for (var i = 0; i < registros.length; i++) {
        if (registros[i].type === 'childList' && registros[i].addedNodes.length) {
          programarI18nCg(document.body);
          return;
        }
      }
    });
    CG_I18N_OBS.observe(document.body, { childList: true, subtree: true });
    window.setTimeout(function () { if (idiomaCg() === 'en') refrescarI18nCg(document.body); }, 120);
  }

  /* ------------------- B4.b · anuncios y avisos accesibles ------------------- */
  function anunciar(mensaje) {
    var el = $('cg-anuncio');
    if (!el) return;
    el.textContent = '';
    window.setTimeout(function () { el.textContent = T(mensaje); }, 40);
  }
  function limpiarAviso() {
    var el = $('cg-avisos');
    if (!el) return;
    el.hidden = true;
    el.className = 'cg-avisos error';
    el.innerHTML = '';
  }
  function mostrarAviso(texto, opciones) {
    var el = $('cg-avisos');
    if (!el) return;
    var o = opciones || {};
    el.className = 'cg-avisos ' + (o.tipo || 'error');
    el.innerHTML = '';
    var cuerpo = document.createElement('span');
    cuerpo.className = 'cg-aviso-txt';
    cuerpo.textContent = T(texto);
    el.appendChild(cuerpo);
    if (o.detalle) {
      var detalle = document.createElement('span');
      detalle.className = 'cg-aviso-detalle';
      detalle.textContent = ' ' + T(o.detalle);
      el.appendChild(detalle);
    }
    if (typeof o.reintentar === 'function') {
      var boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'cg-btn';
      boton.textContent = T('Reintentar');
      boton.addEventListener('click', function () { limpiarAviso(); o.reintentar(); });
      el.appendChild(boton);
    }
    el.hidden = false;
    anunciar(texto + (o.detalle ? '. ' + T(o.detalle) : ''));
    programarI18nCg(el);
  }

  /* ------------------- B4.c · tabla con semántica y foco ------------------- */
  E.focoId = null;
  E.enlaceOrigen = null;

  function prepararTablaAccesible() {
    var tabla = $('cg-tabla');
    if (!tabla) return;
    if (!tabla.querySelector('caption')) {
      var cap = document.createElement('caption');
      cap.id = 'cg-tabla-caption';
      tabla.insertBefore(cap, tabla.firstChild);
    }
    var thead = tabla.querySelector('thead');
    if (!thead) {
      thead = document.createElement('thead');
      tabla.insertBefore(thead, tabla.querySelector('tbody'));
    }
    thead.className = 'cg-sr';
    tabla.setAttribute('aria-describedby', 'cg-ayuda-tabla cg-teclas');
  }
  function pintarCabeceraAccesible() {
    var tabla = $('cg-tabla');
    if (!tabla) return;
    var cols = colsVisibles();
    var thead = tabla.querySelector('thead');
    if (thead) {
      thead.innerHTML = '<tr>' + cols.map(function (k) {
        var etiqueta = (COLS_DEF[k] && COLS_DEF[k].label) || k;
        return '<th scope="col" id="cg-h-' + k + '">' + T(etiqueta) + '</th>';
      }).join('') + '</tr>';
    }
    var cap = tabla.querySelector('caption');
    if (cap) {
      var p = (E.datos && E.datos.proyecto) || {};
      cap.textContent = T('Tareas del cronograma de ') + (p.nombre || p.codigo || '') +
        ' (' + (E.filtradas ? E.filtradas.length : 0) + ')' +
        T('. Use las flechas para recorrer y Enter para editar.');
    }
  }
  function actualizarEtiquetasGrafico() {
    var tl = $('cg-tl-scroll');
    if (!tl) return;
    var p = (E.datos && E.datos.proyecto) || {};
    tl.setAttribute('aria-label', T('Gráfico de Gantt: representación visual de la tabla de tareas') +
      ' · ' + (p.nombre || p.codigo || '') + ' · ' + (E.filtradas ? E.filtradas.length : 0));
  }
  function indiceDeId(id) {
    if (!E.filtradas) return -1;
    for (var i = 0; i < E.filtradas.length; i++) {
      if (String(E.filtradas[i].id) === String(id)) return i;
    }
    return -1;
  }
  function filaPorId(id) {
    var tabla = $('cg-tabla');
    if (!tabla) return null;
    var filas = tabla.querySelectorAll('tbody tr[data-id]');
    for (var i = 0; i < filas.length; i++) {
      if (filas[i].getAttribute('data-id') === String(id)) return filas[i];
    }
    return null;
  }
  function marcarFilaFoco(tr) {
    var tabla = $('cg-tabla');
    if (!tabla) return;
    var filas = tabla.querySelectorAll('tbody tr[data-id]');
    for (var i = 0; i < filas.length; i++) filas[i].tabIndex = filas[i] === tr ? 0 : -1;
  }
  function enfocarFila(id) {
    var tr = filaPorId(id);
    if (!tr) return false;
    marcarFilaFoco(tr);
    try { tr.focus({ preventScroll: true }); } catch (e) { try { tr.focus(); } catch (e2) {} }
    return true;
  }
  function fijarSeleccion(id) {
    if (!porId(id)) return;
    E.seleccion = id;
    E.focoId = String(id);
    render();
  }

  /* ---------------------- B4.d · operaciones con teclado ---------------------- */
  function tareaParaTeclado() {
    var t = tareaSeleccionada();
    if (!t) { mostrarAviso('Seleccione una tarea primero.', { tipo: 'error' }); return null; }
    var dbId = t.db_id || t.id;
    if (!dbId) {
      mostrarAviso('La tarea no tiene fila editable en la base; el cambio no se puede guardar.', { tipo: 'error' });
      return null;
    }
    return { t: t, dbId: dbId };
  }
  function moverInicioTeclado(dias) {
    if (!E.datos || !E.filtradas) return;
    var x = tareaParaTeclado();
    if (!x) return;
    var t = x.t;
    if (!t.inicio_d) { mostrarAviso('La tarea no tiene fecha de inicio; use Editar para fijarla.', { tipo: 'error' }); return; }
    var nuevaIni = addDias(t.inicio_d, dias);
    var dur = t.tipo === 'hito' ? 0 : Math.max(1, Number(t.duracion || 1));
    var nuevaFin = addDias(nuevaIni, Math.max(0, dur - 1));
    var antes = { ini_d: t.inicio_d, fin_d: t.fin_d, ini: t.inicio, fin: t.fin };
    t.inicio_d = nuevaIni; t.inicio = iso(nuevaIni);
    t.fin_d = nuevaFin; t.fin = iso(nuevaFin);
    render();
    anunciar('Inicio movido a ' + fmtLargo(nuevaIni));
    parcheTarea(x.dbId, { inicio: iso(nuevaIni), fin: iso(nuevaFin) }).then(function (r) {
      if (!r.ok || !r.datos.ok) throw new Error((r.datos && r.datos.error) || 'HTTP');
      toast('Inicio actualizado: ' + fmtLargo(nuevaIni), 'ok', 'Cronograma');
    }).catch(function (e) {
      t.inicio_d = antes.ini_d; t.fin_d = antes.fin_d; t.inicio = antes.ini; t.fin = antes.fin;
      render();
      var det = String(e.message || e); if (det.slice(-1) !== '.') det += '.';
      mostrarAviso('No se pudo guardar el nuevo inicio.', {
        tipo: 'error', detalle: det + ' ' + 'La tarea quedó como estaba; reintente.',
        reintentar: function () { moverInicioTeclado(dias); }
      });
    });
  }
  function cambiarDuracionTeclado(dias) {
    if (!E.datos || !E.filtradas) return;
    var x = tareaParaTeclado();
    if (!x) return;
    var t = x.t;
    if (t.tipo === 'hito') { anunciar('Un hito no tiene duración.'); return; }
    if (!t.inicio_d) { mostrarAviso('La tarea no tiene fecha de inicio; use Editar para fijarla.', { tipo: 'error' }); return; }
    var durAntes = Math.max(1, Number(t.duracion || 1));
    var dur = Math.max(1, Math.min(3650, durAntes + dias));
    if (dur === durAntes) { anunciar('La duración ya es ' + dur + ' días.'); return; }
    var finAntes = { fin_d: t.fin_d, fin: t.fin, duracion: t.duracion };
    var nuevaFin = addDias(t.inicio_d, dur - 1);
    t.duracion = dur; t.fin_d = nuevaFin; t.fin = iso(nuevaFin);
    render();
    anunciar('Duración: ' + dur + ' días');
    parcheTarea(x.dbId, { duracion: dur, fin: iso(nuevaFin) }).then(function (r) {
      if (!r.ok || !r.datos.ok) throw new Error((r.datos && r.datos.error) || 'HTTP');
      toast('Duración actualizada: ' + dur + ' d', 'ok', 'Cronograma');
    }).catch(function (e) {
      t.duracion = finAntes.duracion; t.fin_d = finAntes.fin_d; t.fin = finAntes.fin;
      render();
      var det = String(e.message || e); if (det.slice(-1) !== '.') det += '.';
      mostrarAviso('No se pudo guardar la nueva duración.', {
        tipo: 'error', detalle: det + ' ' + 'La tarea quedó como estaba; reintente.',
        reintentar: function () { cambiarDuracionTeclado(dias); }
      });
    });
  }
  function editarTareaActual() {
    var t = tareaSeleccionada();
    if (!t) { mostrarAviso('Seleccione una tarea primero.', { tipo: 'error' }); return; }
    abrirModalTarea(t);
  }
  function copiarTarea() {
    var t = tareaSeleccionada();
    if (!t) { mostrarAviso('Seleccione una tarea primero.', { tipo: 'error' }); return; }
    try { window.localStorage.setItem('gestion_cg_portapapeles', JSON.stringify(t)); } catch (e) {}
    toast('Tarea copiada.', 'ok', 'Cronograma');
    anunciar('Tarea copiada.');
  }
  function iniciarEnlaceTeclado() {
    var t = tareaSeleccionada();
    if (!t) { mostrarAviso('Seleccione una tarea primero.', { tipo: 'error' }); return; }
    E.enlaceOrigen = t.id;
    var i = indiceDeId(t.id);
    var j = (i >= 0 && i + 1 < E.filtradas.length) ? i + 1 : 0;
    mostrarAviso('Creando dependencia desde «' + t.nombre + '». Use las flechas arriba y abajo para elegir la tarea destino y Enter para confirmar; Esc cancela.', { tipo: 'info' });
    if (E.filtradas[j]) { fijarSeleccion(E.filtradas[j].id); asegurarVisible(j); enfocarFila(E.filtradas[j].id); }
  }
  function cancelarEnlaceTeclado() {
    if (E.enlaceOrigen === null) return;
    E.enlaceOrigen = null;
    anunciar('Dependencia cancelada.');
    limpiarAviso();
  }
  function confirmarEnlaceTeclado() {
    var desde = E.enlaceOrigen;
    var destino = tareaSeleccionada();
    if (!desde) return;
    if (!destino) { mostrarAviso('Seleccione una tarea primero.', { tipo: 'error' }); return; }
    if (String(destino.id) === String(desde)) {
      mostrarAviso('Elija una tarea destino distinta del origen.', { tipo: 'error' });
      E.enlaceOrigen = desde;
      return;
    }
    E.enlaceOrigen = null;
    eliminarAvisoSiInfo();
    crearDependencia(desde, destino.id);
    anunciar('Dependencia creada desde ' + desde + ' hacia ' + destino.id + '.');
  }
  function eliminarAvisoSiInfo() {
    var el = $('cg-avisos');
    if (el && !el.hidden && el.className.indexOf('info') >= 0) limpiarAviso();
  }
  function abrirContextoTeclado() {
    var id = E.focoId || E.seleccion;
    var tr = id ? filaPorId(id) : null;
    if (!tr) return;
    var m = $('cg-ctx');
    if (!m) return;
    var r = tr.getBoundingClientRect();
    m.style.left = Math.min(Math.max(8, r.left + 16), window.innerWidth - 220) + 'px';
    m.style.top = Math.min(Math.max(8, r.bottom + 2), window.innerHeight - 300) + 'px';
    m.classList.add('on');
    E.ctxFocoDevuelto = tr;
    E.ctxFocoId = String(id);
    var primero = m.querySelector('button[data-action]');
    if (primero) primero.focus();
  }
  function cerrarContextoFoco() {
    var m = $('cg-ctx');
    if (!m) return;
    m.classList.remove('on');
    var id = E.ctxFocoId;
    E.ctxFocoDevuelto = null;
    E.ctxFocoId = null;
    /* El foco se devuelve a la fila de origen; si un re-render la reemplazó se
       busca de nuevo por su identificador. */
    if (id !== null && id !== undefined) {
      window.setTimeout(function () {
        if (!enfocarFila(id) && E.seleccion) enfocarFila(E.seleccion);
      }, 0);
    }
  }
  function manejarTeclaFila(e, id) {
    var t = porId(id);
    if (!t) return;
    var ctrl = e.ctrlKey || e.metaKey, alt = e.altKey, shift = e.shiftKey;
    var k = e.key;
    if (E.enlaceOrigen !== null) {
      if (k === 'Enter') { e.preventDefault(); confirmarEnlaceTeclado(); return; }
      if (k === 'Escape') { e.preventDefault(); cancelarEnlaceTeclado(); return; }
    }
    if (k === 'F10' && shift) { e.preventDefault(); abrirContextoTeclado(); return; }
    if (k === 'Escape') { e.preventDefault(); if (E.seleccion) { E.seleccion = null; render(); } return; }
    if (ctrl && shift && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      e.preventDefault(); moverInicioTeclado(k === 'ArrowRight' ? 1 : -1); return;
    }
    if (ctrl && shift && (k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault(); cambiarDuracionTeclado(k === 'ArrowDown' ? 1 : -1); return;
    }
    if (ctrl && (k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault(); moverOrden(k === 'ArrowUp' ? -1 : 1); return;
    }
    if (ctrl && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      e.preventDefault(); cambiarNivel(k === 'ArrowRight' ? 1 : -1); return;
    }
    if (!ctrl && !alt && (k === 'ArrowDown' || k === 'ArrowUp')) {
      e.preventDefault();
      var i = indiceDeId(id);
      if (i < 0) i = 0;
      var j = k === 'ArrowDown' ? Math.min(E.filtradas.length - 1, i + 1) : Math.max(0, i - 1);
      var destino = E.filtradas[j];
      if (!destino) return;
      fijarSeleccion(destino.id);
      asegurarVisible(j);
      enfocarFila(destino.id);
      anunciar((destino.wbs ? destino.wbs + ' ' : '') + destino.nombre +
        (destino.inicio_d ? ' · ' + fmtLargo(destino.inicio_d) + ' → ' + fmtLargo(destino.fin_d || destino.inicio_d) : '') +
        (destino.es_critica ? ' · crítica' : ''));
      return;
    }
    if (!ctrl && !alt && (k === 'ArrowRight' || k === 'ArrowLeft')) {
      if (t.__hijos > 0) {
        e.preventDefault();
        toggleColapso(id);
        anunciar((t.nombre || '') + (E.colapsados[id] ? ': contraída' : ': expandida'));
      }
      return;
    }
    if (k === 'Enter') { e.preventDefault(); editarTareaActual(); return; }
    if (k === ' ' || k === 'Spacebar') { e.preventDefault(); anunciar('Tarea seleccionada: ' + (t.nombre || '')); return; }
    if (!ctrl && !alt && !shift) {
      /* H-03: las teclas se resuelven con el mapa configurable (2.1.4); si el
         usuario las desactiva, no se ejecuta ninguna acción de una tecla. */
      var accion = accionDeEventoAtajo(e);
      if (accion === 'editar') { e.preventDefault(); editarTareaActual(); return; }
      if (accion === 'duplicar') { e.preventDefault(); duplicarTareaSeleccionada(); return; }
      if (accion === 'dependencia') { e.preventDefault(); iniciarEnlaceTeclado(); return; }
      if (accion === 'copiar') { e.preventDefault(); copiarTarea(); return; }
      if (accion === 'pegar') { e.preventDefault(); pegarTarea(); return; }
      if (accion === 'eliminar') { e.preventDefault(); eliminarTareaSeleccionada(); return; }
      if (accion === 'nueva') { e.preventDefault(); $('cg-b-nueva').click(); return; }
    }
  }
  function conectarTecladoTabla() {
    if (E.tecladoTabla) return;
    E.tecladoTabla = true;
    var tabla = $('cg-tabla');
    if (!tabla) return;
    tabla.addEventListener('focusin', function (e) {
      var tr = e.target.closest ? e.target.closest('tr[data-id]') : null;
      if (!tr) return;
      var id = tr.getAttribute('data-id');
      E.focoId = String(id);
      marcarFilaFoco(tr);
      if (e.target !== tr) return; /* el foco está en un campo editable: no se re-renderiza */
      if (String(E.seleccion) !== String(id)) {
        E.seleccion = id;
        render();
        enfocarFila(id);
      }
    });
    tabla.addEventListener('keydown', function (e) {
      var objetivo = e.target;
      if (objetivo.closest && objetivo.closest('input, select, textarea, button, a[href], [contenteditable="true"], [contenteditable=""]')) return;
      var tr = objetivo.closest ? objetivo.closest('tr[data-id]') : null;
      if (!tr) return;
      manejarTeclaFila(e, tr.getAttribute('data-id'));
    });
  }
  function conectarContextoTeclado() {
    if (E.ctxTeclado) return;
    E.ctxTeclado = true;
    var m = $('cg-ctx');
    if (!m) return;
    m.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(m.querySelectorAll('button[data-action]'));
      var i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(0, i - 1)].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
      else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); cerrarContextoFoco(); }
    });
  }

  /* ------------------- B4.e · teclado en la tabla y menús ------------------- */
  function conectarDivisorTeclado() {
    /* El divisor ya tiene su manejador de flechas; aquí solo se anuncia el
       ancho resultante para lectores de pantalla. */
    var div = $('cg-divider');
    if (!div) return;
    div.addEventListener('keyup', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var w = Math.round($('cg-left').getBoundingClientRect().width);
      anunciar('Ancho de la tabla: ' + w + ' píxeles.');
    });
  }

  /* ======================================================================
     B4 · Dependencias editables (B4-RQ-020 y B4-RQ-036)

     - Menú contextual de la tarea: «Crear dependencia…» y «Eliminar
       dependencia…» (RQ-020).
     - Editor y tabla de dependencias en el propio Gantt; un clic sobre un
       enlace del gráfico abre la relación (RQ-036).
     - Consume la API documentada en docs/113_B4_Dependencias.md:
         GET    /api/cronograma/dependencias?proyecto=<codigo>
         POST   /api/cronograma/dependencias
         PATCH  /api/cronograma/dependencias/<id>?revision=<n>
         DELETE /api/cronograma/dependencias/<id>?revision=<n>
       Si el servidor todavía no registra la API (404) la vista lo avisa y
       mantiene la edición en memoria —el comportamiento previo del Gantt—
       para no romper la operación. No se declara producción.
     ====================================================================== */
  var DEP_TIPOS = {
    FS: 'Fin-Comienzo', SS: 'Comienzo-Comienzo',
    FF: 'Fin-Fin', SF: 'Comienzo-Fin'
  };
  E.depEstado = 'inicial';   /* inicial | cargando | ok | demo | no_disponible | error */
  E.depApi = null;           /* true = API disponible; false = 404 (no activa) */
  E.depError = '';
  E.depFiltro = null;        /* tarea cuyas relaciones se listan */
  E.depEdit = null;          /* dependencia en edición */

  function depClave(d) { return String(d.from) + '>' + String(d.to); }
  function depBuscar(from, to) {
    if (!E.datos || !E.datos.dependencias) return null;
    var f = String(from), t = String(to);
    for (var i = 0; i < E.datos.dependencias.length; i++) {
      var d = E.datos.dependencias[i];
      if (String(d.from) === f && String(d.to) === t) return d;
    }
    return null;
  }
  function depNombre(id) {
    var t = porId(id);
    if (!t) return String(id);
    return (t.wbs ? t.wbs + ' · ' : '') + (t.nombre || t.id);
  }
  function depTipoNombre(tipo) {
    return DEP_TIPOS[String(tipo || 'FS').toUpperCase()] || String(tipo || 'FS');
  }
  function depOrigen(d) {
    if (d && d.__depId) return 'servidor';
    if (d && d.__local) return 'vista';
    return 'plan';
  }
  function depOrigenTexto(d) {
    var o = depOrigen(d);
    return o === 'servidor' ? T('Servidor') : (o === 'vista' ? T('Vista') : T('Plan'));
  }
  function depRefrescarEstado() {
    var el = $('cg-dep-estado');
    if (!el) return;
    var deps = (E.datos && E.datos.dependencias) || [];
    var servidor = 0, plan = 0, vista = 0;
    deps.forEach(function (d) {
      var o = depOrigen(d);
      if (o === 'servidor') servidor++;
      else if (o === 'vista') vista++;
      else plan++;
    });
    var txt;
    if (E.depEstado === 'cargando') txt = T('Consultando la API de dependencias…');
    else if (E.depEstado === 'ok') txt = T('Relaciones') + ': ' + deps.length + ' · ' + T('guardadas en el servidor') + ': ' + servidor + ' · ' + T('del plan') + ': ' + plan;
    else if (E.depEstado === 'demo') txt = T('Modo de demostración: los cambios de dependencias se aplican solo en pantalla.');
    else if (E.depEstado === 'no_disponible') txt = T('La API de dependencias no está activa en este servidor: los cambios se aplican solo en esta vista.');
    else if (E.depEstado === 'error') txt = T('No se pudo leer la API de dependencias') + (E.depError ? ': ' + E.depError : '') + '. ' + T('Se edita solo en esta vista.');
    else txt = T('Relaciones') + ': ' + deps.length + ' · ' + T('del plan') + ': ' + plan;
    el.textContent = txt;
    var btn = $('cg-b-dependencias');
    if (btn) {
      btn.textContent = '🔗 ' + T('Dependencias') + ' (' + deps.length + ')';
      btn.title = T('Editar, crear o eliminar dependencias de tareas') +
        ((E.depEstado === 'no_disponible' || E.depEstado === 'demo') ? ' · ' + T('solo en pantalla') : '');
    }
  }
  /* Fusiona las dependencias persistidas con las del plan ya cargadas.
     Clave de identidad: (predecesora, sucesora); la fila persistida manda en
     tipo/lag/id/revisión. Las relaciones huérfanas (tarea inexistente) se
     ignoran para no romper el CPM. */
  function depFusionar(lista) {
    if (!E.datos || !Array.isArray(lista)) return 0;
    var indice = {};
    E.datos.dependencias.forEach(function (d, i) { indice[depClave(d)] = i; });
    var aplicadas = 0;
    lista.forEach(function (x) {
      var from = String(x.predecesora || x.from || '');
      var to = String(x.sucesora || x.to || '');
      if (!from || !to || from === to) return;
      if (!porId(from) || !porId(to)) return;
      var k = from + '>' + to;
      var d = E.datos.dependencias[indice[k]];
      var tipo = String(x.tipo || 'FS').toUpperCase();
      var lag = Number(x.lag || 0);
      if (d) {
        d.tipo = tipo; d.lag = lag; d.__local = false;
        if (x.id !== undefined && x.id !== null) d.__depId = Number(x.id);
        if (x.revision !== undefined && x.revision !== null) d.__revision = Number(x.revision);
      } else {
        E.datos.dependencias.push({
          from: from, to: to, tipo: tipo, lag: lag,
          __depId: (x.id !== undefined && x.id !== null) ? Number(x.id) : null,
          __revision: Number(x.revision || 1)
        });
        indice[k] = E.datos.dependencias.length - 1;
      }
      aplicadas++;
    });
    return aplicadas;
  }
  function depCargar() {
    if (!E.datos) return;
    if (E.modoDemo || !proyectoActual()) {
      E.depEstado = E.modoDemo ? 'demo' : 'no_disponible';
      depRefrescarEstado();
      return;
    }
    E.depEstado = 'cargando';
    depRefrescarEstado();
    var pid = proyectoActual();
    fetch('/api/cronograma/dependencias?proyecto=' + encodeURIComponent(pid),
      { credentials: 'same-origin', headers: { 'Accept': 'application/json' } })
      .then(function (r) {
        if (r.status === 404) return { http: 404, datos: null };
        return r.text().then(function (texto) {
          var datos = null;
          try { datos = texto ? JSON.parse(texto) : null; } catch (e) { datos = null; }
          return { http: r.status, datos: datos };
        });
      })
      .then(function (x) {
        if (x.http === 404 && !x.datos) {
          E.depApi = false; E.depEstado = 'no_disponible';
          depRefrescarEstado(); return;
        }
        var d = x.datos || {};
        if (x.http === 401 || x.http === 403) {
          E.depApi = true; E.depEstado = 'error';
          E.depError = d.error || ('HTTP ' + x.http);
          depRefrescarEstado(); return;
        }
        if (!d.ok) {
          E.depEstado = 'error';
          E.depError = d.error || (d.errores || [])[0] || ('HTTP ' + x.http);
          depRefrescarEstado(); return;
        }
        E.depApi = true; E.depEstado = 'ok';
        var n = depFusionar(d.dependencias || []);
        if (n) { try { cpm(); } catch (e2) {} render(); }
        depRefrescarEstado();
      })
      .catch(function () {
        E.depEstado = 'error'; E.depError = '';
        depRefrescarEstado();
      });
  }
  function depPeticion(url, opciones) {
    return fetch(url, opciones || {}).then(function (r) {
      return r.text().then(function (texto) {
        var datos = null;
        try { datos = texto ? JSON.parse(texto) : null; } catch (e) { datos = null; }
        return { http: r.status, ok: r.ok, datos: datos, sinJson: !datos };
      });
    });
  }
  function depErrorTexto(x) {
    var d = (x && x.datos) || {};
    if (x && x.http === 401) return T('La sesión no es válida o expiró. Inicie sesión de nuevo.');
    if (x && x.http === 403) return T('No tiene permiso para editar el cronograma (cr_cronograma).');
    if (d.error === 'conflicto_edicion') {
      return T('La dependencia cambió en el servidor. Recargue la vista y reintente.') +
        (d.revision_actual !== undefined && d.revision_actual !== null ? ' (' + T('revisión') + ' ' + d.revision_actual + ')' : '');
    }
    if (d.errores && d.errores.length) return d.errores.join(' ');
    return d.error || ('HTTP ' + (x ? x.http : '?'));
  }
  function depMensaje(texto, campo) {
    var m = $('cg-dep-msg');
    if (!m) return;
    m.style.display = 'block';
    m.style.background = '#fee2e2';
    m.style.color = '#991b1b';
    m.textContent = texto;
    anunciar(texto);
    if (campo) {
      var c = $(campo);
      if (c) {
        c.setAttribute('aria-invalid', 'true');
        c.setAttribute('aria-describedby', 'cg-dep-msg');
        try { c.focus(); } catch (e) {}
      }
    }
  }
  function depLimpiarMensaje() {
    var m = $('cg-dep-msg');
    if (m) { m.style.display = 'none'; m.textContent = ''; }
    ['cg-dep-pred', 'cg-dep-succ', 'cg-dep-tipo', 'cg-dep-lag'].forEach(function (id) {
      var c = $(id);
      if (c) { c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); }
    });
  }
  function depAsegurarOpcion(idSelect, valor) {
    var sel = $(idSelect);
    if (!sel || !valor) return;
    for (var i = 0; i < sel.options.length; i++) {
      if (String(sel.options[i].value) === String(valor)) return;
    }
    var t = porId(valor);
    var o = document.createElement('option');
    o.value = String(valor);
    o.textContent = t
      ? ((t.wbs ? t.wbs + ' · ' : '') + (t.nombre || t.id))
      : (String(valor) + ' (' + T('fuera de la vista') + ')');
    sel.appendChild(o);
  }
  function depLlenarSelects() {
    var pred = $('cg-dep-pred'), succ = $('cg-dep-succ');
    if (!pred || !succ || !E.datos) return;
    var tareas = E.datos.tareas || [];
    /* Proyectos de 20 000 tareas: no se crean 20 000 <option>; se usan las
       visibles (hasta 800) y las tareas de la relación se añaden aparte. */
    var fuente = tareas;
    if (tareas.length > 1500) {
      fuente = (E.filtradas || []).slice(0, 800);
      if (!fuente.length) fuente = tareas.slice(0, 800);
    }
    function llenar(sel) {
      var valor = sel.value;
      sel.innerHTML = '<option value="">— ' + T('Seleccione una tarea') + ' —</option>';
      fuente.forEach(function (t) {
        var o = document.createElement('option');
        o.value = String(t.id);
        o.textContent = (t.wbs ? t.wbs + ' · ' : '') + (t.nombre || t.id);
        sel.appendChild(o);
      });
      if (valor) { depAsegurarOpcion(sel.id, valor); sel.value = valor; }
    }
    llenar(pred);
    llenar(succ);
  }
  function depPintarTabla() {
    var tbody = $('cg-dep-filas');
    if (!tbody || !E.datos) return;
    var deps = (E.datos.dependencias || []).slice();
    if (E.depFiltro) {
      deps = deps.filter(function (d) {
        return String(d.from) === String(E.depFiltro) || String(d.to) === String(E.depFiltro);
      });
    }
    deps.sort(function (a, b) {
      var ka = String(a.from) + '>' + String(a.to), kb = String(b.from) + '>' + String(b.to);
      return ka < kb ? -1 : (ka > kb ? 1 : 0);
    });
    var total = $('cg-dep-total');
    if (total) total.textContent = String(deps.length);
    if (!deps.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="cg-dep-vacio">' +
        T('No hay dependencias para mostrar. Cree una con el formulario.') + '</td></tr>';
      return;
    }
    tbody.innerHTML = deps.map(function (d) {
      var from = UX42_escape(d.from), to = UX42_escape(d.to);
      var origen = depOrigen(d);
      var tipo = UX42_escape(String(d.tipo || 'FS').toUpperCase());
      var lag = Number(d.lag || 0);
      var lagTxt = lag === 0 ? '0' : (lag > 0 ? '+' + lag : String(lag));
      return '<tr>'
        + '<td><b>' + from + '</b> · ' + UX42_escape(depNombre(d.from)) + '</td>'
        + '<td><b>' + to + '</b> · ' + UX42_escape(depNombre(d.to)) + '</td>'
        + '<td>' + tipo + ' · ' + UX42_escape(depTipoNombre(tipo)) + '</td>'
        + '<td>' + lagTxt + '</td>'
        + '<td><span class="cg-dep-badge ' + origen + '">' + UX42_escape(depOrigenTexto(d)) + '</span></td>'
        + '<td><button type="button" class="cg-btn cg-mini" data-dep-accion="editar" data-dep-from="' + from + '" data-dep-to="' + to + '"'
        + ' aria-label="' + UX42_escape(T('Editar dependencia') + ' ' + d.from + ' → ' + d.to) + '">✎ ' + T('Editar') + '</button> '
        + '<button type="button" class="cg-btn cg-mini" data-dep-accion="eliminar" data-dep-from="' + from + '" data-dep-to="' + to + '"'
        + ' aria-label="' + UX42_escape(T('Eliminar dependencia') + ' ' + d.from + ' → ' + d.to) + '">✕ ' + T('Eliminar') + '</button></td>'
        + '</tr>';
    }).join('');
    programarI18nCg($('cg-dep'));
  }
  function depPrepararFormulario(dep, desde) {
    E.depEdit = dep || null;
    var pred = $('cg-dep-pred'), succ = $('cg-dep-succ');
    if (!pred || !succ) return;
    pred.value = ''; succ.value = '';
    depLlenarSelects();
    var from = dep ? String(dep.from) : (desde ? String(desde) : '');
    var to = dep ? String(dep.to) : '';
    if (from) { depAsegurarOpcion('cg-dep-pred', from); pred.value = from; }
    if (to) { depAsegurarOpcion('cg-dep-succ', to); succ.value = to; }
    $('cg-dep-tipo').value = dep ? String(dep.tipo || 'FS').toUpperCase() : 'FS';
    $('cg-dep-lag').value = dep ? Number(dep.lag || 0) : 0;
    $('cg-dep-titulo').textContent = dep ? T('Editar dependencia') : T('Crear dependencia');
    var btnE = $('cg-dep-eliminar');
    if (btnE) { btnE.hidden = !dep; btnE.disabled = !dep; }
    var info = $('cg-dep-origen');
    if (info) {
      if (dep) {
        info.hidden = false;
        info.textContent = T('Origen') + ': ' + depOrigenTexto(dep) + ' · ' + dep.from + ' → ' + dep.to;
      } else {
        info.hidden = true; info.textContent = '';
      }
    }
    var filtro = $('cg-dep-filtro');
    if (filtro) {
      if (E.depFiltro) {
        var ft = porId(E.depFiltro);
        filtro.hidden = false;
        filtro.textContent = T('Relaciones de ') + (ft ? ((ft.wbs ? ft.wbs + ' · ' : '') + ft.nombre) : E.depFiltro);
      } else { filtro.hidden = true; filtro.textContent = ''; }
    }
    depLimpiarMensaje();
    depPintarTabla();
    depRefrescarEstado();
    programarI18nCg($('cg-dep'));
  }
  function abrirDependencias(opciones) {
    opciones = opciones || {};
    var dlg = $('cg-dep');
    if (!dlg) return;
    E.depFiltro = opciones.tarea ? String(opciones.tarea) : null;
    depPrepararFormulario(opciones.dep || null, opciones.desde);
    if (!dlg.open) {
      try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
    }
    setTimeout(function () {
      var c = null;
      if (opciones.focoTabla) c = dlg.querySelector('#cg-dep-filas button[data-dep-accion]');
      if (!c) c = opciones.dep ? $('cg-dep-pred') : (opciones.desde ? $('cg-dep-succ') : $('cg-dep-pred'));
      if (c) { try { c.focus(); } catch (e2) {} }
    }, 40);
  }
  function cerrarDependencias() {
    var d = $('cg-dep');
    if (d && d.open) d.close();
  }
  function depCerrarYRefrescar() {
    cerrarDependencias();
    E.depEdit = null;
    render();
  }
  /* Edición en memoria (modo demo o servidor sin la API). Es la vía de
     respaldo: el Gantt sigue siendo operativo aunque falte la ruta. */
  function depAplicarLocal(payload, motivo, dep) {
    var from = String(payload.predecesora), to = String(payload.sucesora);
    var tipo = String(payload.tipo || 'FS').toUpperCase();
    var lag = Number(payload.lag || 0);
    var actual = dep || depBuscar(from, to);
    if (actual) {
      actual.tipo = tipo;
      actual.lag = lag;
      if (!actual.__depId) actual.__local = true;
    } else {
      actual = { from: from, to: to, tipo: tipo, lag: lag, __local: true };
      E.datos.dependencias.push(actual);
    }
    var succ = porId(to);
    if (succ) {
      succ.predecesoras = (succ.predecesoras || []).filter(function (p) { return String(p.id) !== from; });
      succ.predecesoras.push({ id: from, tipo: tipo, lag: lag });
    }
    recalcularCPM();
    depCerrarYRefrescar();
    E.depEstado = E.modoDemo ? 'demo' : 'no_disponible';
    depRefrescarEstado();
    var msg = motivo === 'demo'
      ? T('Modo de demostración: la dependencia se aplicó solo en pantalla.')
      : (motivo === 'sin_conexion'
        ? T('Sin conexión con el servidor: la dependencia se aplicó solo en esta vista.')
        : T('La API de dependencias no está activa en el servidor: la dependencia se aplicó solo en esta vista.'));
    toast(msg, 'warn', 'Cronograma');
    anunciar(msg);
  }
  function depGuardar(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var from = $('cg-dep-pred').value;
    var to = $('cg-dep-succ').value;
    var tipo = String($('cg-dep-tipo').value || 'FS').toUpperCase();
    var lag = Number($('cg-dep-lag').value || 0);
    depLimpiarMensaje();
    if (!from) { depMensaje(T('Seleccione la tarea predecesora.'), 'cg-dep-pred'); return; }
    if (!to) { depMensaje(T('Seleccione la tarea sucesora.'), 'cg-dep-succ'); return; }
    if (String(from) === String(to)) { depMensaje(T('La predecesora y la sucesora deben ser tareas distintas.'), 'cg-dep-succ'); return; }
    if (DEP_TIPOS[tipo] === undefined) { depMensaje(T('Tipo de dependencia inválido.'), 'cg-dep-tipo'); return; }
    if (!isFinite(lag) || lag < -3650 || lag > 3650) { depMensaje(T('El lag debe estar entre -3650 y 3650 días.'), 'cg-dep-lag'); return; }
    var ed = E.depEdit;
    var payload = {
      proyecto: proyectoActual(), predecesora: String(from),
      sucesora: String(to), tipo: tipo, lag: lag
    };
    if (!payload.proyecto) { depMensaje(T('No se pudo identificar el proyecto activo.')); return; }
    if (E.modoDemo) { depAplicarLocal(payload, 'demo', ed); return; }
    if (ed && ed.__depId) {
      var url = '/api/cronograma/dependencias/' + encodeURIComponent(ed.__depId) +
        '?revision=' + encodeURIComponent(ed.__revision || 1);
      depPeticion(url, {
        method: 'PATCH', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ predecesora: String(from), sucesora: String(to), tipo: tipo, lag: lag })
      }).then(function (x) {
        if (x.http === 404 && x.sinJson) { E.depApi = false; depAplicarLocal(payload, 'no_disponible', ed); return; }
        if (!x.ok || !x.datos || !x.datos.ok) { depMensaje(depErrorTexto(x)); return; }
        cerrarDependencias(); E.depEdit = null;
        toast(T('Dependencia actualizada en el servidor.'), 'ok', 'Cronograma');
        anunciar(T('Dependencia actualizada en el servidor.'));
        iniciar();
      }).catch(function () {
        depAplicarLocal(payload, 'sin_conexion', ed);
      });
      return;
    }
    depPeticion('/api/cronograma/dependencias', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (x) {
      if (x.http === 404 && x.sinJson) { E.depApi = false; depAplicarLocal(payload, 'no_disponible', ed); return; }
      if (x.http === 401 || x.http === 403) { depMensaje(depErrorTexto(x)); return; }
      if (!x.ok || !x.datos || !x.datos.ok) { depMensaje(depErrorTexto(x)); return; }
      cerrarDependencias(); E.depEdit = null;
      toast(T('Dependencia creada y guardada en el servidor.'), 'ok', 'Cronograma');
      anunciar(T('Dependencia creada y guardada en el servidor.'));
      iniciar();
    }).catch(function () {
      depAplicarLocal(payload, 'sin_conexion', ed);
    });
  }
  function depQuitarLocal(dep, motivo) {
    if (!dep || !E.datos) return;
    var clave = depClave(dep);
    E.datos.dependencias = E.datos.dependencias.filter(function (d) { return depClave(d) !== clave; });
    var succ = porId(dep.to);
    if (succ) {
      succ.predecesoras = (succ.predecesoras || []).filter(function (p) { return String(p.id) !== String(dep.from); });
    }
    recalcularCPM();
    if (E.depEdit && depClave(E.depEdit) === clave) { cerrarDependencias(); E.depEdit = null; }
    render();
    depRefrescarEstado();
    /* Si el editor está abierto (baja desde su tabla), se repinta en el sitio. */
    var dlgDep = $('cg-dep');
    if (dlgDep && dlgDep.open) { depLimpiarMensaje(); depPintarTabla(); }
    if (motivo === 'plan') {
      toast(T('La relación provenía del plan y se retiró solo de esta vista; el plan de origen no se modificó.'), 'warn', 'Cronograma');
      anunciar(T('Relación del plan retirada de la vista.'));
    } else if (motivo === 'no_disponible' || motivo === 'demo') {
      toast(T('La relación se quitó solo de esta vista (sin API de dependencias activa).'), 'warn', 'Cronograma');
      anunciar(T('Dependencia retirada de la vista.'));
    } else {
      toast(T('Dependencia eliminada.'), 'ok', 'Cronograma');
      anunciar(T('Dependencia eliminada.'));
    }
  }
  function depEliminar(dep) {
    if (!dep) return;
    if (!confirm(T('¿Eliminar la dependencia ') + dep.from + ' → ' + dep.to + ' (' + String(dep.tipo || 'FS') + ')?')) return;
    if (E.modoDemo) { depQuitarLocal(dep, 'demo'); return; }
    if (!dep.__depId) { depQuitarLocal(dep, dep.__local ? 'no_disponible' : 'plan'); return; }
    depPeticion('/api/cronograma/dependencias/' + encodeURIComponent(dep.__depId) +
      '?revision=' + encodeURIComponent(dep.__revision || 1),
      { method: 'DELETE', credentials: 'same-origin', headers: { 'Accept': 'application/json' } })
      .then(function (x) {
        if (x.http === 404 && x.sinJson) { E.depApi = false; depQuitarLocal(dep, 'no_disponible'); return; }
        if (!x.ok || !x.datos || !x.datos.ok) {
          var texto = depErrorTexto(x);
          depMensaje(texto);
          toast(texto, 'warn', 'Cronograma');
          anunciar(texto);
          return;
        }
        toast(T('Dependencia eliminada.'), 'ok', 'Cronograma');
        anunciar(T('Dependencia eliminada.'));
        E.depEdit = null;
        cerrarDependencias();
        iniciar();
      }).catch(function () {
        depQuitarLocal(dep, 'no_disponible');
      });
  }
  /* Persiste una relación creada arrastrando el conector o por teclado (L). */
  function depPersistirNueva(desde, hacia, tipo, lag) {
    if (E.modoDemo) return;
    var payload = {
      proyecto: proyectoActual(), predecesora: String(desde), sucesora: String(hacia),
      tipo: String(tipo || 'FS').toUpperCase(), lag: Number(lag || 0)
    };
    if (!payload.proyecto) return;
    depPeticion('/api/cronograma/dependencias', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (x) {
      if (x.http === 404 && x.sinJson) {
        E.depApi = false; E.depEstado = 'no_disponible'; depRefrescarEstado();
        toast(T('El servidor no expone la API de dependencias: la relación se muestra solo en esta vista.'), 'warn', 'Cronograma');
        return;
      }
      if (x.http === 401 || x.http === 403) { toast(depErrorTexto(x), 'warn', 'Cronograma'); return; }
      if (!x.datos || !x.datos.ok) { toast(depErrorTexto(x), 'warn', 'Cronograma'); return; }
      var dep = depBuscar(desde, hacia);
      if (dep) {
        dep.__local = false;
        dep.__depId = x.datos.id;
        dep.__revision = x.datos.revision;
      }
      E.depApi = true; E.depEstado = 'ok'; depRefrescarEstado();
      toast(T('Dependencia guardada en el servidor.'), 'ok', 'Cronograma');
    }).catch(function () {
      toast(T('Sin conexión con el servidor: la relación queda solo en esta vista.'), 'warn', 'Cronograma');
    });
  }
  function conectarDependenciasUI() {
    if (E.depUI) return;
    E.depUI = true;
    var b = $('cg-b-dependencias');
    if (b) b.addEventListener('click', function () { abrirDependencias({}); });
    var form = $('cg-form-dep');
    if (form) form.addEventListener('submit', depGuardar);
    var nb = $('cg-dep-nueva');
    if (nb) nb.addEventListener('click', function () { depPrepararFormulario(null, E.depFiltro || E.seleccion); });
    var cb = $('cg-dep-cancelar');
    if (cb) cb.addEventListener('click', cerrarDependencias);
    var eb = $('cg-dep-eliminar');
    if (eb) eb.addEventListener('click', function () { depEliminar(E.depEdit); });
    var dlg = $('cg-dep');
    if (dlg) {
      dlg.addEventListener('close', function () {
        E.depEdit = null;
        E.depFiltro = null;
        var f = $('cg-dep-filtro');
        if (f) { f.hidden = true; f.textContent = ''; }
        var destino = E.seleccion ? filaPorId(E.seleccion) : $('cg-b-dependencias');
        if (destino) { try { destino.focus(); } catch (e) {} }
      });
    }
    var filas = $('cg-dep-filas');
    if (filas) {
      filas.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('button[data-dep-accion]') : null;
        if (!btn) return;
        var dep = depBuscar(btn.getAttribute('data-dep-from'), btn.getAttribute('data-dep-to'));
        if (!dep) { toast(T('La dependencia ya no está en la vista.'), 'warn', 'Cronograma'); return; }
        if (btn.getAttribute('data-dep-accion') === 'editar') depPrepararFormulario(dep, null);
        else depEliminar(dep);
      });
    }
    var svg = $('cg-links');
    if (svg) {
      svg.addEventListener('click', function (e) {
        var el = e.target;
        if (!el || !el.getAttribute) return;
        var from = el.getAttribute('data-dep-from');
        var to = el.getAttribute('data-dep-to');
        if (!from || !to) return;
        var dep = depBuscar(from, to);
        if (dep) abrirDependencias({ dep: dep });
      });
    }
  }

  /* ============================ carga ============================ */
  function iniciar() {
    $('cg-carga').classList.remove('ux-hidden');
    $('cg-app').classList.add('ux-hidden');
    $('cg-app').setAttribute('aria-busy', 'true');
    var pid = pidUrl();
    var url = '/api/cronograma' + (pid ? '?proyecto=' + encodeURIComponent(pid) : '');
    fetch(url, { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { arrancarCon(d, false); })
      .catch(function () {
        arrancarCon(datosEjemplo(), true);
        /* RQ-127: el fallo se anuncia y ofrece recuperación real */
        mostrarAviso('No se pudo cargar el cronograma desde el servidor. Se muestran datos de ejemplo; los cambios no se guardarán.', {
          tipo: 'info',
          reintentar: function () { iniciar(); }
        });
      });
  }
  function arrancarCon(d, demo) {
    limpiarAviso();
    E.modoDemo = !!demo;
    E.versionadoServidor = (d && d.versionado) || null;
    E.datos = normalizar(d);
    if (!E.datos.tareas.length) { E.datos = normalizar(datosEjemplo()); E.modoDemo = true; }
    $('cg-chip-demo').classList.toggle('on', E.modoDemo);
    $('cg-nombre').textContent = (E.datos.proyecto.nombre || 'Proyecto sin nombre');
    $('cg-codigo').textContent = (E.datos.proyecto.codigo || '—') + (E.modoDemo ? ' · datos de ejemplo' : '');
    $('cg-moneda').textContent = (E.datos.proyecto.moneda || 'RD$') + ' · millones (MM)';
    calcularRango();
    cpm();
    if (E.datos.proyecto.inicio) E.rango.ini = addDias(parseISO(E.datos.proyecto.inicio), -1) < E.rango.ini ? addDias(parseISO(E.datos.proyecto.inicio), -1) : E.rango.ini;
    var p = E.datos.proyecto;
    $('cg-rango').textContent = (p.inicio ? fmtLargo(parseISO(p.inicio)) : '—') + ' → ' + (p.fin ? fmtLargo(parseISO(p.fin)) : '—');
    $('cg-carga').classList.add('ux-hidden');
    $('cg-app').classList.remove('ux-hidden');
    $('cg-app').setAttribute('aria-busy', 'false');
    conectarScroll();
    conectarVentana();
    conectarDivisor();
    conectarEventos();
    conectarSelectorProyecto();
    conectarTareasUI();
    inicializarAtaijos();
    conectarAtajosGantt();
    conectarEdicionCeldas();
    prepararTablaAccesible();
    conectarTecladoTabla();
    conectarContextoTeclado();
    conectarDivisorTeclado();
    iniciarI18nCg();
    cargarPreferencias();
    aplicarDensidad();
    conectarA8UI();
    conectarColumnas();
    conectarContexto();
    conectarDependenciasUI();
    pintarTogglesRefs();
    render();
    cargarLineaBase();
    conectarVersionado();
    iniciarPresencia();
    depCargar();
    setTimeout(function () {
      if (!E.datos || !E.datos.tareas.length) return;
      var inicial = null;
      for (var i = 0; i < E.datos.tareas.length; i++) { var cand = E.datos.tareas[i]; if (cand.nivel === 3 && cand.tipo === 'tarea') { inicial = cand; break; } }
      if (!inicial) inicial = E.datos.tareas[0];
      if (inicial) seleccionar(inicial.id);
    }, 60);
    if (E.modoDemo) toast('Mostrando datos de ejemplo: /api/cronograma aún no responde.', 'warn', 'Cronograma');
  }

  function iniciarPresencia() {
    if (E.presenciaTimer) clearInterval(E.presenciaTimer);
    function latir() {
      fetch('/api/colaboracion/latido', { method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proyecto: proyectoActual(), entidad: E.seleccion || null })
      }).then(function (r) { return r.json(); }).then(function (d) {
        var el = $('cg-presencia'); if (!el) return;
        var otros = (d && d.otros) || [];
        el.textContent = (otros.length ? T('Presencia: ') + otros.join(', ') : T('Presencia: solo tú'));
        programarI18nCg(el);
      }).catch(function () {});
    }
    latir();
    E.presenciaTimer = setInterval(latir, 60000);
  }

  /* ============================ selector de proyecto ============================ */
  function pidUrl() {
    try { return new URLSearchParams(window.location.search).get('proyecto') || ''; }
    catch (e) { return ''; }
  }
  function cargarSelectorProyecto() {
    var sel = $('cg-proyecto');
    if (!sel) return;
    var actual = pidUrl() || ((E.datos && E.datos.proyecto && (E.datos.proyecto.proyecto_id || E.datos.proyecto.id)) || '');
    fetch('/api/cronograma/proyectos', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var lista = (d && d.proyectos) || [];
        sel.innerHTML = '';
        var hay = false;
        lista.forEach(function (p) {
          var o = document.createElement('option');
          o.value = p.id; o.textContent = p.id + ' · ' + p.nombre;
          if (String(p.id) === String(actual)) { o.selected = true; hay = true; }
          sel.appendChild(o);
        });
        if (!hay && actual) {
          var o = document.createElement('option');
          o.value = actual; o.textContent = actual + ' · (no está en el maestro)';
          o.selected = true; sel.appendChild(o);
        }
        if (!sel.options.length) {
          var o = document.createElement('option'); o.value = ''; o.textContent = 'Sin proyectos válidos';
          sel.appendChild(o);
        }
      }).catch(function () {
        sel.innerHTML = '<option value="">No se pudo cargar la lista</option>';
      });
  }

  /* ============================ CRUD de tareas (A8) ============================ */
  E.tareaEdit = null;
  function tareaSeleccionada() {
    if (!E.seleccion || !E.datos) return null;
    return (E.datos.tareas || []).find(function (t) { return String(t.id) === String(E.seleccion); }) || null;
  }
  function proyectoActual() {
    var p = (E.datos && E.datos.proyecto) || {};
    return p.proyecto_id || p.id || p.codigo || '';
  }
  function limpiarErrorTarea() {
    var campos = ['cg-t-nombre', 'cg-t-wbs', 'cg-t-duracion', 'cg-t-inicio', 'cg-t-fin', 'cg-t-avance'];
    for (var i = 0; i < campos.length; i++) {
      var c = $(campos[i]);
      if (c) { c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); }
    }
    var m = $('cg-t-msg');
    if (m) { m.style.display = 'none'; m.textContent = ''; }
  }
  function abrirModalTarea(t) {
    E.tareaEdit = t || null;
    limpiarErrorTarea();
    $('cg-modal-titulo').textContent = t ? 'Editar tarea' : 'Nueva tarea';
    $('cg-t-nombre').value = t ? (t.nombre || '') : '';
    $('cg-t-wbs').value = t ? (t.wbs || '') : '';
    $('cg-t-duracion').value = t ? (t.duracion || 0) : 1;
    if ($('cg-t-unidad')) $('cg-t-unidad').value = t ? (t.unidad_duracion || 'dias') : 'dias';
    if ($('cg-t-prioridad')) $('cg-t-prioridad').value = t ? (t.prioridad || 'Media') : 'Media';
    if ($('cg-t-responsable')) $('cg-t-responsable').value = t ? (t.responsable || '') : '';
    $('cg-t-inicio').value = t && t.inicio ? String(t.inicio).slice(0, 10) : '';
    $('cg-t-fin').value = t && t.fin ? String(t.fin).slice(0, 10) : '';
    $('cg-t-recurso').value = t ? (t.recurso || '') : '';
    $('cg-t-avance').value = t ? Math.round(Number(t.avance || 0)) : 0;
    $('cg-t-notas').value = t ? (t.nota || '') : '';
    $('cg-modal').showModal();
    setTimeout(function () { $('cg-t-nombre').focus(); }, 30);
  }
  function mensajeTarea(texto, ok, campo) {
    /* RQ-127: el error es específico, se anuncia (role=alert) y devuelve el
       foco al campo que lo provoca, marcado como inválido. */
    var m = $('cg-t-msg');
    if (!m) return;
    m.style.display = 'block';
    m.style.background = ok ? '#dcfce7' : '#fee2e2';
    m.style.color = ok ? '#166534' : '#991b1b';
    m.textContent = texto;
    if (!ok) {
      anunciar(texto);
      if (campo) {
        var c = $(campo);
        if (c) {
          c.setAttribute('aria-invalid', 'true');
          c.setAttribute('aria-describedby', 'cg-t-msg');
          try { c.focus(); } catch (e) {}
        }
      }
    }
    return m;
  }
  function cargarRevisionTarea(dbId) {
    var proyecto = proyectoActual();
    return fetch('/api/cronograma/tareas/edicion?proyecto=' + encodeURIComponent(proyecto), { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, datos: d }; }); })
      .then(function (x) {
        if (!x.ok || !x.datos.ok) throw new Error(x.datos.error || 'No se pudo leer la tarea.');
        return (x.datos.tareas || []).find(function (t) { return String(t.id) === String(dbId); }) || null;
      });
  }
  function guardarTarea(ev) {
    ev.preventDefault();
    limpiarErrorTarea();
    var t = E.tareaEdit;
    var dbId = t && (t.db_id || t.id);
    /* B4 · RQ-127: validación cliente con mensaje específico y foco en el campo */
    var nombre = ($('cg-t-nombre').value || '').trim();
    if (!nombre) { mensajeTarea('Escriba el nombre de la tarea.', false, 'cg-t-nombre'); return; }
    var durValor = Number($('cg-t-duracion').value || 0);
    if (!isFinite(durValor) || durValor < 0 || durValor > 3650) {
      mensajeTarea('La duración debe estar entre 0 y 3650 días.', false, 'cg-t-duracion'); return;
    }
    var iniValor = $('cg-t-inicio').value || '';
    var finValor = $('cg-t-fin').value || '';
    if (iniValor && finValor && finValor < iniValor) {
      mensajeTarea('El fin no puede ser anterior al inicio.', false, 'cg-t-fin'); return;
    }
    var avValor = Number($('cg-t-avance').value || 0);
    if (!isFinite(avValor) || avValor < 0 || avValor > 100) {
      mensajeTarea('El avance debe estar entre 0 y 100 %.', false, 'cg-t-avance'); return;
    }
    function enviar(revision) {
      var payload = {
        nombre: $('cg-t-nombre').value.trim(), wbs: $('cg-t-wbs').value.trim(),
        duracion: Number($('cg-t-duracion').value || 0),
        inicio: $('cg-t-inicio').value || null, fin: $('cg-t-fin').value || null,
        recurso: $('cg-t-recurso').value.trim(),
            unidad_duracion: $('cg-t-unidad') ? $('cg-t-unidad').value : 'dias',
            prioridad: $('cg-t-prioridad') ? $('cg-t-prioridad').value : 'Media',
            responsable: $('cg-t-responsable') ? $('cg-t-responsable').value.trim() : '',
        avance: Math.max(0, Math.min(1, Number($('cg-t-avance').value || 0) / 100)),
        notas: $('cg-t-notas').value.trim()
      };
      if (!t) payload.proyecto = proyectoActual();
      var url = '/api/cronograma/tareas' + (t ? '/' + encodeURIComponent(dbId) + '?revision=' + encodeURIComponent(revision) : '');
      fetch(url, { method: t ? 'PATCH' : 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, datos: d }; }); })
        .then(function (x) {
          if (!x.ok || !x.datos.ok) { mensajeTarea((x.datos.error || 'No se pudo guardar.') + ' Revise los datos y reintente con Guardar.', false); return; }
          $('cg-modal').close();
          toast(t ? 'Tarea actualizada.' : 'Tarea creada.', 'ok', 'Cronograma');
          iniciar();
        }).catch(function () { mensajeTarea('No se pudo contactar al servidor. Reintente con Guardar.', false); });
    }
    if (t) {
      if (!dbId) { mensajeTarea('Esta tarea no tiene fila editable en la base.', false); return; }
      cargarRevisionTarea(dbId).then(function (fresca) {
        if (!fresca) { mensajeTarea('La tarea ya no existe.', false); return; }
        enviar(fresca.revision || 1);
      }).catch(function (e) { mensajeTarea(e.message, false); });
    } else {
      enviar(1);
    }
  }
  function eliminarTareaSeleccionada() {
    var t = tareaSeleccionada();
    if (!t) { toast('Seleccione una tarea primero.', 'warn', 'Cronograma'); return; }
    var dbId = t.db_id || t.id;
    if (!dbId) { toast('Esta tarea no tiene fila editable en la base.', 'warn', 'Cronograma'); return; }
    if (!confirm('¿Eliminar la tarea «' + (t.nombre || t.id) + '»?')) return;
    cargarRevisionTarea(dbId).then(function (fresca) {
      if (!fresca) throw new Error('La tarea ya no existe.');
      return fetch('/api/cronograma/tareas/' + encodeURIComponent(dbId) + '?revision=' + encodeURIComponent(fresca.revision || 1),
        { method: 'DELETE', credentials: 'same-origin' });
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, datos: d }; }); })
      .then(function (x) {
        if (!x.ok || !x.datos.ok) { toast(x.datos.error || 'No se pudo eliminar.', 'warn', 'Cronograma'); return; }
        toast('Tarea eliminada.', 'ok', 'Cronograma');
        iniciar();
      }).catch(function (e) { toast(e.message, 'warn', 'Cronograma'); });
  }
  function descargarArchivo(nombre, texto, tipo) {
    var blob = new Blob([texto], { type: tipo || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function exportarCSV() {
    var filas = [['WBS', 'Tarea', 'Duracion_dias', 'Inicio', 'Fin', 'Holgura', 'Avance_pct', 'Recurso', 'Critica']];
    (E.filtradas || []).forEach(function (t) {
      filas.push([t.wbs || '', t.nombre || '', t.duracion || 0, t.inicio || '', t.fin || '',
        t.holgura !== undefined ? t.holgura : '', t.avance || 0, t.recurso || '', t.es_critica ? 'Sí' : 'No']);
    });
    var csv = filas.map(function (f) {
      return f.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    descargarArchivo('cronograma_' + (proyectoActual() || 'proyecto') + '.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
    toast('CSV exportado (' + (E.filtradas || []).length + ' tareas).', 'ok', 'Cronograma');
  }

  /* ============================ edición en celda (A8/B4) ============================ */
  function guardarCeldaEditada(td) {
    if (!td || !td.closest) return;
    var tr = td.closest('tr[data-id]'); if (!tr) return;
    var t = (E.datos.tareas || []).find(function (x) { return String(x.id) === String(tr.getAttribute('data-id')); });
    if (!t) return;
    var campo = td.getAttribute('data-campo');
    var dbId = t.db_id || t.id;
    if (!dbId) { toast('Esta tarea no tiene fila editable en la base.', 'warn', 'Cronograma'); iniciar(); return; }
    var texto = (td.innerText || '').trim();
    var valor = texto;
    if (campo === 'duracion') {
      valor = parseFloat(texto.replace(/[^0-9.,-]/g, '').replace(',', '.'));
      if (!isFinite(valor) || valor < 0 || valor > 3650) {
        toast('Duración inválida (0 a 3650 días).', 'warn', 'Cronograma'); iniciar(); return;
      }
    }
    if (!texto) { iniciar(); return; }
    var payload = {}; payload[campo] = valor;
    cargarRevisionTarea(dbId).then(function (fresca) {
      if (!fresca) throw new Error('La tarea ya no existe.');
      return fetch('/api/cronograma/tareas/' + encodeURIComponent(dbId) + '?revision=' + encodeURIComponent(fresca.revision || 1),
        { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, datos: d }; }); })
      .then(function (x) {
        if (!x.ok || !x.datos.ok) { toast(x.datos.error || 'No se pudo guardar la celda.', 'warn', 'Cronograma'); iniciar(); return; }
        toast('Tarea actualizada.', 'ok', 'Cronograma'); iniciar();
      }).catch(function (e) { toast(e.message, 'warn', 'Cronograma'); iniciar(); });
  }
  function conectarEdicionCeldas() {
    if (E.celdasConectadas) return;
    E.celdasConectadas = true;
    $('cg-tabla').addEventListener('focusout', function (e) {
      var el = e.target.closest ? e.target.closest('[data-campo]') : null;
      if (el) setTimeout(function () { guardarCeldaEditada(el); }, 0);
    });
    $('cg-tabla').addEventListener('keydown', function (e) {
      if (e.target && e.target.isContentEditable && e.key === 'Enter') {
        e.preventDefault(); e.target.blur();
      }
    });
  }

  function tareaDbSeleccionada() {
    var t = tareaSeleccionada();
    if (!t) { toast('Seleccione una tarea primero.', 'warn', 'Cronograma'); return null; }
    var dbId = t.db_id || t.id;
    if (!dbId) { toast('La tarea no tiene fila editable.', 'warn', 'Cronograma'); return null; }
    return { t: t, dbId: dbId };
  }
  function parcheTarea(dbId, payload) {
    return cargarRevisionTarea(dbId).then(function (fresca) {
      if (!fresca) throw new Error('La tarea ya no existe.');
      return fetch('/api/cronograma/tareas/' + encodeURIComponent(dbId) + '?revision=' + encodeURIComponent(fresca.revision || 1),
        { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, datos: d }; }); });
  }
  function cambiarNivel(delta) {
    var x = tareaDbSeleccionada(); if (!x) return;
    var nivel = Math.max(1, Math.min(3, Number(x.t.nivel || 1) + delta));
    if (nivel === Number(x.t.nivel || 1)) { toast('La tarea ya está en el nivel límite.', 'warn', 'Cronograma'); return; }
    parcheTarea(x.dbId, { nivel: nivel }).then(function (r) {
      if (!r.ok || !r.datos.ok) { toast(r.datos.error || 'No se pudo cambiar el nivel.', 'warn', 'Cronograma'); return; }
      toast('Nivel actualizado.', 'ok', 'Cronograma'); iniciar();
    }).catch(function (e) { toast(e.message, 'warn', 'Cronograma'); });
  }
  function moverOrden(delta) {
    var x = tareaDbSeleccionada(); if (!x) return;
    cargarRevisionTarea(x.dbId).then(function (actual) {
      if (!actual) throw new Error('La tarea ya no existe.');
      var proyecto = proyectoActual();
      return fetch('/api/cronograma/tareas/edicion?proyecto=' + encodeURIComponent(proyecto), { headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var lista = (d.tareas || []).filter(function (t) { return Number(t.nivel) === Number(actual.nivel); })
            .sort(function (a, b) { return (Number(a.orden) || 0) - (Number(b.orden) || 0) || Number(a.id) - Number(b.id); });
          var idx = lista.findIndex(function (t) { return String(t.id) === String(actual.id); });
          var otro = lista[idx + delta];
          if (idx < 0 || !otro) { toast('No hay tarea en esa dirección.', 'warn', 'Cronograma'); return null; }
          var ordenA = Number(actual.orden) || 0, ordenB = Number(otro.orden) || 0;
          return parcheTarea(actual.id, { orden: ordenB }).then(function (r1) {
            if (!r1.ok || !r1.datos.ok) throw new Error(r1.datos.error || 'No se pudo mover.');
            return parcheTarea(otro.id, { orden: ordenA });
          }).then(function (r2) {
            if (!r2.ok || !r2.datos.ok) throw new Error(r2.datos.error || 'No se pudo mover.');
            toast('Orden actualizado.', 'ok', 'Cronograma'); iniciar();
          });
        });
    }).catch(function (e) { toast(e.message, 'warn', 'Cronograma'); });
  }

  function exportarMSPDI() {
    var pid = proyectoActual();
    fetch('/api/cronograma/exportar-mspdi' + (pid ? '?proyecto=' + encodeURIComponent(pid) : ''),
      { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
      .then(function (b) {
        descargarArchivo('cronograma_' + (pid || 'proyecto') + '.mspdi.xml', b, 'application/xml');
        toast('MSPDI exportado.', 'ok', 'Cronograma');
      }).catch(function (e) { toast('No se pudo exportar MSPDI: ' + e.message, 'warn', 'Cronograma'); });
  }

  /* ============================ A8 · densidad de fila ============================ */
  function aplicarDensidad() {
    var d = DENSIDADES[E.densidad] || DENSIDADES.normal;
    ROW = d.row;
    BAR_H = d.bar;
    BAR_TOP = Math.max(2, Math.round((ROW - BAR_H) / 2));
    var st = document.documentElement.style;
    st.setProperty('--cg-row', ROW + 'px');
    st.setProperty('--cg-bar-h', BAR_H + 'px');
    st.setProperty('--cg-bar-lh', BAR_H + 'px');
    st.setProperty('--cg-bar-fs', (BAR_H < 12 ? 8.5 : 9.5) + 'px');
    document.querySelectorAll('#cg-densidad button').forEach(function (b) {
      var on = b.getAttribute('data-d') === E.densidad;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function setDensidad(d) {
    if (!DENSIDADES[d]) return;
    E.densidad = d;
    guardarPreferencias();
    aplicarDensidad();
    if (E.datos) render();
  }

  /* ============================ A8 · preferencias de vista ============================ */
  function guardarPreferencias() {
    try {
      localStorage.setItem('gestion_cg_vista_a8', JSON.stringify({
        densidad: E.densidad, zoom: E.zoom, baseOn: E.baseOn, holguraOn: E.holguraOn, anchos: E.anchos
      }));
    } catch (e) {}
  }
  function cargarPreferencias() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem('gestion_cg_vista_a8') || 'null'); } catch (e) {}
    if (!d) return;
    if (DENSIDADES[d.densidad]) E.densidad = d.densidad;
    if (ZOOM[d.zoom]) E.zoom = d.zoom;
    E.baseOn = !!d.baseOn;
    E.holguraOn = !!d.holguraOn;
    E.anchos = d.anchos || {};
  }
  function pintarTogglesRefs() {
    var b = $('cg-b-base'), h = $('cg-b-holgura');
    if (b) { b.classList.toggle('on', E.baseOn); b.setAttribute('aria-pressed', E.baseOn ? 'true' : 'false'); }
    if (h) { h.classList.toggle('on', E.holguraOn); h.setAttribute('aria-pressed', E.holguraOn ? 'true' : 'false'); }
  }
  function actualizarEstadoBase() {
    var b = $('cg-b-base');
    if (!b) return;
    if (E.baselineEstado === 'ok' && E.baseline && E.baselineInfo) {
      b.title = 'Línea base: ' + E.baselineInfo.nombre + ' (' + (E.baselineInfo.fecha || '') + ')';
    } else if (E.baselineEstado === 'sin') {
      b.title = 'No hay línea base guardada para este proyecto';
    } else {
      b.title = 'Cargando la línea base del proyecto…';
    }
  }
  function toggleBase() {
    if (!E.baseOn && E.baselineEstado !== 'ok') {
      toast(E.baselineEstado === 'cargando' ? 'La línea base aún se está cargando.' : 'No hay línea base guardada para este proyecto (Cronogramas › Líneas base).', 'warn', 'Cronograma');
      return;
    }
    E.baseOn = !E.baseOn;
    guardarPreferencias(); pintarTogglesRefs();
    if (E.datos) render();
    if (E.baseOn && E.baselineInfo) toast('Línea base: ' + E.baselineInfo.nombre + '.', 'info', 'Cronograma');
  }
  function toggleHolgura() {
    E.holguraOn = !E.holguraOn;
    guardarPreferencias(); pintarTogglesRefs();
    if (E.datos) render();
  }

  /* ============================ A8 · línea base ============================ */
  function baselineDemo() {
    var filas = {};
    (E.datos.tareas || []).forEach(function (t, i) {
      if (t.tipo === 'resumen' || !t.inicio_d) return;
      var desv = (i % 6 === 0) ? 2 : ((i % 9 === 0) ? -1 : 0);
      var d1 = addDias(t.inicio_d, desv), d2 = addDias(t.fin_d || t.inicio_d, desv + (i % 4 === 0 ? 1 : 0));
      filas[String(t.id)] = {
        id: t.id, base_inicio: iso(d1), base_fin: iso(d2),
        desv_inicio: desv, desv_fin: desv + (i % 4 === 0 ? 1 : 0)
      };
    });
    return { id: 'DEMO', nombre: 'Línea base de ejemplo', fecha: iso(hoy()), filas: filas, ejemplo: true };
  }
  function cargarLineaBase() {
    if (E.modoDemo) {
      E.baseline = baselineDemo();
      E.baselineInfo = { id: 'DEMO', nombre: E.baseline.nombre, fecha: E.baseline.fecha };
      E.baselineEstado = 'ok';
      actualizarEstadoBase(); pintarTogglesRefs();
      if (E.baseOn && E.datos) render();
      return;
    }
    var pid = proyectoActual();
    if (!pid) { E.baselineEstado = 'sin'; E.baseline = null; actualizarEstadoBase(); return; }
    E.baselineEstado = 'cargando';
    fetch('/api/cronograma/lineas-base?proyecto=' + encodeURIComponent(pid), { headers: { 'Accept': 'application/json' }, credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        var lista = (d && d.lineas) || [];
        var lb = null;
        for (var i = 0; i < lista.length; i++) { if (lista[i].es_actual) { lb = lista[i]; break; } }
        if (!lb && lista.length) lb = lista[lista.length - 1];
        if (!lb) { E.baseline = null; E.baselineEstado = 'sin'; actualizarEstadoBase(); return; }
        E.baselineInfo = lb;
        return fetch('/api/cronograma/lineas-base/' + encodeURIComponent(lb.id) + '/comparar', { headers: { 'Accept': 'application/json' }, credentials: 'same-origin' })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (c) {
            var map = {};
            ((c && c.filas) || []).forEach(function (f) { if (f && f.id !== undefined && f.id !== null) map[String(f.id)] = f; });
            E.baseline = { id: lb.id, nombre: lb.nombre, fecha: lb.fecha, filas: map };
            E.baselineEstado = 'ok';
            actualizarEstadoBase(); pintarTogglesRefs();
            if (E.baseOn && E.datos) render();
          });
      })
      .catch(function () {
        E.baseline = null;
        if (E.baselineEstado !== 'ok') E.baselineEstado = 'sin';
        actualizarEstadoBase();
      });
  }

  /* ================== B4 · RQ-010 · versionado del cronograma ==================
     Monta el diálogo «Versiones» sobre el contrato de líneas base ya publicado:
       GET/POST /api/cronograma/lineas-base y GET .../<id>/comparar, DELETE .../<id>.
     No se modifica el backend. La lógica de modelo vive en
     assets/versionado_ui.js (PLATAFORMAVersionadoUI) y aquí solo se conecta la página. */
  function conectarVersionado() {
    if (E.versionado) return;
    var chip = $('cg-version-chip');
    if (!window.PLATAFORMAVersionadoUI || typeof window.PLATAFORMAVersionadoUI.crear !== 'function') {
      if (chip) { chip.textContent = T('Versionado: módulo no disponible'); chip.setAttribute('data-versionado', 'error'); }
      return;
    }
    E.versionado = window.PLATAFORMAVersionadoUI.crear({
      proyecto: proyectoActual,
      moneda: function () { return (E.datos && E.datos.proyecto && E.datos.proyecto.moneda) || 'DOP'; },
      modoDemo: function () { return !!E.modoDemo; },
      tareasActuales: function () { return (E.datos && E.datos.tareas) || []; },
      versionadoServidor: function () { return E.versionadoServidor; },
      T: T,
      toast: function (texto, tipo) { toast(texto, tipo || 'info', 'Cronograma'); },
      anunciar: anunciar,
      i18n: function (raiz) { programarI18nCg(raiz); },
      confirmar: function (texto) { return window.confirm(texto); },
      alAplicar: function (info, filas) { aplicarVersionEnGantt(info, filas); }
    });
    E.versionado.iniciar();
    /* Gancho de solo lectura para las suites de interfaz (Playwright). */
    window.APP_CG_VERSIONADO = E.versionado;
  }
  function aplicarVersionEnGantt(info, filas) {
    /* Sustituye la línea base que pinta el Gantt por la versión elegida y
       enciende el toggle «Línea base» para que las barras sean visibles. */
    if (!info) return;
    E.baselineInfo = { id: info.id, nombre: info.nombre, fecha: info.fecha };
    E.baseline = { id: info.id, nombre: info.nombre, fecha: info.fecha, filas: filas || {} };
    E.baselineEstado = 'ok';
    E.baseOn = true;
    guardarPreferencias(); pintarTogglesRefs(); actualizarEstadoBase();
    if (E.datos) render();
  }

  /* ============================ A8 · columnas configurables ============================ */
  function guardarColumnas() {
    try { localStorage.setItem('gestion_cg_columnas_v2', JSON.stringify({ orden: E.colOrden, ocultas: E.colOcultas, anchos: E.anchos })); } catch (e) {}
  }
  function cargarColumnas() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem('gestion_cg_columnas_v2') || 'null'); } catch (e) {}
    if (d && Array.isArray(d.orden)) {
      var orden = [];
      d.orden.forEach(function (k) { if (COLS_DEF[k] && orden.indexOf(k) < 0) orden.push(k); });
      COLS_ORDEN.forEach(function (k) { if (orden.indexOf(k) < 0) orden.push(k); });
      orden = ['wbs', 'nombre'].concat(orden.filter(function (k) { return k !== 'wbs' && k !== 'nombre'; }));
      E.colOrden = orden;
    }
    if (d && d.ocultas) {
      E.anchos = d.anchos || {};
    Object.keys(d.ocultas).forEach(function (k) { if (COLS_DEF[k] && !COLS_DEF[k].fija) E.colOcultas[k] = !!d.ocultas[k]; });
    }
  }
  function pintarMenuColumnas() {
    var html = '';
    E.colOrden.forEach(function (k) {
      var c = COLS_DEF[k]; if (!c) return;
      var fija = !!c.fija;
      var oculta = !!E.colOcultas[k] && !fija;
      var i = E.colOrden.indexOf(k);
      html += '<div class="cg-col-row" data-colkey="' + k + '">'
        + '<label class="cg-col-nom"><input type="checkbox" data-col-toggle="' + k + '"' + ((fija || !oculta) ? ' checked' : '') + (fija ? ' disabled' : '') + '><span>' + T(c.label) + '</span>' + (fija ? '<i class="fija">' + T('fija') + '</i>' : '') + '</label>'
        + '<button type="button" data-ancho="-8" aria-label="' + T('Reducir el ancho de la columna ') + T(c.label) + '" title="' + T('Reducir el ancho de la columna ') + T(c.label) + '">−</button>'
        + '<button type="button" data-ancho="8" aria-label="' + T('Ampliar el ancho de la columna ') + T(c.label) + '" title="' + T('Ampliar el ancho de la columna ') + T(c.label) + '">＋</button>'
        + '<button type="button" data-mover="-1" aria-label="' + T('Subir la columna ') + T(c.label) + '" title="' + T('Subir la columna ') + T(c.label) + '"' + (i <= 2 ? ' disabled' : '') + '>↑</button>'
        + '<button type="button" data-mover="1" aria-label="' + T('Bajar la columna ') + T(c.label) + '" title="' + T('Bajar la columna ') + T(c.label) + '"' + (i >= E.colOrden.length - 1 ? ' disabled' : '') + '>↓</button>'
        + '</div>';
    });
    $('cg-cols-menu').innerHTML = html;
    programarI18nCg($('cg-cols-menu'));
  }
  function ajustarAnchoColumna(key, delta) {
    var c = COLS_DEF[key];
    if (!c) return;
    var actual = Number((E.anchos && E.anchos[key]) || c.width || 80);
    var nuevo = Math.max(48, Math.min(600, actual + delta));
    if (nuevo === actual) return;
    E.anchos[key] = nuevo;
    guardarPreferencias(); guardarColumnas();
    if (E.datos) render();
    anunciar('Ancho de la columna ' + T(c.label) + ': ' + nuevo + ' píxeles.');
    var m = $('cg-cols-menu');
    if (m) m.classList.add('on');
  }
  function moverColumna(key, delta) {
    var i = E.colOrden.indexOf(key), j = i + delta;
    if (i < 2 || j < 2 || j >= E.colOrden.length) return;
    var tmp = E.colOrden[i]; E.colOrden[i] = E.colOrden[j]; E.colOrden[j] = tmp;
    guardarColumnas(); pintarMenuColumnas();
    if (E.datos) render();
  }
  function alternarColumna(key, visible) {
    if (COLS_DEF[key] && COLS_DEF[key].fija) return;
    E.colOcultas[key] = !visible;
    guardarColumnas();
    if (E.datos) render();
  }
  function cerrarMenus() {
    var m1 = $('cg-cols-menu'); if (m1) m1.classList.remove('on');
    var m2 = $('cg-img-menu'); if (m2) m2.classList.remove('on');
  }
  function conectarA8UI() {
    if (E.refsUI) return;
    E.refsUI = true;
    document.querySelectorAll('#cg-densidad button').forEach(function (b) {
      b.addEventListener('click', function () { setDensidad(b.getAttribute('data-d')); });
    });
    $('cg-b-base').addEventListener('click', toggleBase);
    $('cg-b-holgura').addEventListener('click', toggleHolgura);
    conectarExportImagen();
  }
  function conectarColumnas() {
    if (E.columnasUI) return;
    E.columnasUI = true;
    cargarColumnas();
    pintarMenuColumnas();
    $('cg-b-cols').addEventListener('click', function (e) {
      e.stopPropagation();
      var m = $('cg-cols-menu');
      var abrir = !m.classList.contains('on');
      cerrarMenus();
      m.classList.toggle('on', abrir);
      if (abrir) {
        var primero = m.querySelector('input, button');
        if (primero) primero.focus();
      }
    });
    $('cg-cols-menu').addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        cerrarMenus();
        var b = $('cg-b-cols');
        if (b) b.focus();
      }
    });
    $('cg-cols-menu').addEventListener('click', function (e) {
      var ancho = e.target.closest ? e.target.closest('button[data-ancho]') : null;
      if (ancho) {
        e.stopPropagation();
        var filaAncho = ancho.closest('.cg-col-row');
        if (filaAncho) ajustarAnchoColumna(filaAncho.getAttribute('data-colkey'), Number(ancho.getAttribute('data-ancho')));
        return;
      }
      var b = e.target.closest ? e.target.closest('button[data-mover]') : null;
      if (!b) return;
      /* El menú se reconstruye al mover la columna: se detiene la propagación
         para que el clic no llegue al documento (el botón ya está desmontado). */
      e.stopPropagation();
      var fila = b.closest('.cg-col-row');
      if (fila) {
        var keyMover = fila.getAttribute('data-colkey');
        moverColumna(keyMover, Number(b.getAttribute('data-mover')));
        var m2 = $('cg-cols-menu');
        if (m2) {
          var botonFoco = m2.querySelector('.cg-col-row[data-colkey="' + keyMover + '"] button[data-mover="' + b.getAttribute('data-mover') + '"]');
          if (botonFoco && !botonFoco.disabled) botonFoco.focus();
        }
      }
    });
    $('cg-cols-menu').addEventListener('change', function (e) {
      e.stopPropagation();
      var el = e.target;
      if (!el || !el.getAttribute) return;
      var k = el.getAttribute('data-col-toggle');
      if (k) alternarColumna(k, !!el.checked);
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.cg-cols')) cerrarMenus();
    });
  }

  /* ============================ A8 · exportación PNG/SVG/PDF ============================ */
  /* Se compone una «escena» de primitivas (rectángulos, líneas, textos y
     polígonos) una sola vez y se pinta a SVG o a PDF vectorial. PNG se genera
     rasterizando el SVG en un canvas (sin librerías externas). */
  function columnasExport() {
    var defs = {
      wbs: { l: 'WBS', w: 56 }, nombre: { l: 'Tarea', w: 230 },
      duracion: { l: 'Dur.', w: 42 }, inicio: { l: 'Inicio', w: 66 },
      fin: { l: 'Fin', w: 66 }, holgura: { l: 'Holg.', w: 44 },
      avance: { l: 'Av.', w: 42 }, ini_real: { l: 'Ini. real', w: 66 },
      fin_real: { l: 'Fin real', w: 66 }, recurso: { l: 'Recurso', w: 104 }
    };
    var out = [];
    E.colOrden.forEach(function (k) {
      if (E.colOcultas[k] || !defs[k]) return;
      out.push({ key: k, label: defs[k].l, w: defs[k].w });
    });
    return out;
  }
  function recortarTexto(s, ancho, size) {
    s = String(s === null || s === undefined ? '' : s);
    var max = Math.max(1, Math.floor(ancho / (size * 0.52)));
    if (s.length <= max) return s;
    return s.slice(0, Math.max(1, max - 1)) + '…';
  }
  function valorColumna(t, key) {
    switch (key) {
      case 'wbs': return t.wbs || '';
      case 'nombre': return t.nombre || '';
      case 'duracion': return fmtDur(t);
      case 'inicio': return t.inicio_d ? fmtLargo(t.inicio_d) : '—';
      case 'fin': return t.fin_d ? fmtLargo(t.fin_d) : '—';
      case 'holgura': return t.holgura !== undefined ? t.holgura + ' d' : '—';
      case 'avance': return (t.avance || 0) + '%';
      case 'ini_real': return (t.__prog || {}).inicio_real || '—';
      case 'fin_real': return (t.__prog || {}).fin_real || '—';
      case 'recurso': return t.recurso || '—';
      default: return '';
    }
  }
  function construirEscena(incluirTabla) {
    incluirTabla = incluirTabla !== false;
    var filas = (E.filtradas || []).slice(0, 900);
    var truncadas = (E.filtradas || []).length - filas.length;
    var rowH = 20, headH = 26, margen = 18, titulo = 30, leyenda = 30;
    var cols = incluirTabla ? columnasExport() : [];
    var tableW = 0;
    cols.forEach(function (c) { tableW += c.w; });
    if (incluirTabla) tableW += 10;
    var px = Math.max(0.35, E.px);
    var dias = Math.max(1, E.rango.dias || 1);
    var tlW = Math.max(240, Math.round(dias * px));
    var W = margen * 2 + tableW + (incluirTabla ? 12 : 0) + tlW;
    var y0 = margen + titulo + headH;
    var H = y0 + filas.length * rowH + leyenda + margen;
    var xTl = margen + tableW + (incluirTabla ? 12 : 0);
    var esc = {
      W: Math.round(W), H: Math.round(H), tableW: tableW, rowH: rowH, cols: cols,
      rects: [], lines: [], texts: [], polys: [], filas: filas.length, truncadas: truncadas,
      proyecto: (E.datos && E.datos.proyecto) || {}, rango: E.rango
    };
    var R = {
      add: function (x, y, w, h, fill, op, stroke, sw) {
        esc.rects.push({ x: x, y: y, w: w, h: h, fill: fill || null, op: op === undefined ? 1 : op, stroke: stroke || null, sw: sw || 1 });
      },
      line: function (x1, y1, x2, y2, stroke, sw, dash) {
        esc.lines.push({ x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke || '#5b6b80', sw: sw || 1, dash: dash || null });
      },
      text: function (x, y, s, size, bold, color, anchor) {
        esc.texts.push({ x: x, y: y, s: String(s), size: size || 8, bold: !!bold, color: color || '#0f172a', anchor: anchor || 'start' });
      },
      poly: function (pts, fill, stroke, sw) {
        esc.polys.push({ pts: pts, fill: fill || null, stroke: stroke || null, sw: sw || 1 });
      }
    };
    var COLOR = { azul: '#0A7ABF', azulD: '#003A70', rojo: '#E30613', sum: '#5b7ba6', gris: '#5b6b80', linea: '#e2e8f0', linea2: '#cbd5e1', texto: '#0f172a', suave: '#475569', panel: '#f1f5f9', par: '#fbfcfd' };
    /* Encabezado del documento */
    R.text(margen, margen + 12, (esc.proyecto.nombre || 'Cronograma') + (esc.proyecto.codigo ? ' · ' + esc.proyecto.codigo : ''), 13, true, COLOR.azulD);
    var sub = 'Cronograma · ' + (E.rango.ini ? fmtLargo(E.rango.ini) : '') + ' → ' + (E.rango.fin ? fmtLargo(E.rango.fin) : '') + ' · nivel ' + E.nivel + ' · ' + filas.length + ' tareas';
    if (E.baseOn && E.baselineInfo) sub += ' · línea base: ' + E.baselineInfo.nombre;
    if (E.holguraOn) sub += ' · holgura total';
    if (truncadas > 0) sub += ' · (' + truncadas + ' tareas más no incluidas)';
    R.text(margen, margen + 25, sub, 8, false, COLOR.suave);
    /* Cabecera de la tabla */
    var xt = margen;
    if (incluirTabla) {
      R.add(margen, margen + titulo, tableW, headH, COLOR.panel);
      cols.forEach(function (c) {
        var num = c.key === 'avance' || c.key === 'holgura' || c.key === 'duracion';
        R.text(xt + 4, margen + titulo + 16, c.label, 7.5, true, '#334155');
        xt += c.w;
      });
    }
    /* Cabecera del timeline */
    var xh = xTl;
    R.add(xTl, margen + titulo, tlW, headH, COLOR.panel);
    var mes = new Date(E.rango.ini.getFullYear(), E.rango.ini.getMonth(), 1, 12);
    while (mes <= E.rango.fin) {
      var xm = xTl + Math.max(0, difDias(E.rango.ini, mes) * px);
      var sig = new Date(mes.getFullYear(), mes.getMonth() + 1, 1, 12);
      var wm = Math.max(0, (difDias(E.rango.ini, sig) * px));
      if (xm < xTl + tlW) R.text(xm + 3, margen + titulo + 11, MESES[mes.getMonth()] + ' ' + mes.getFullYear(), 7, true, '#334155');
      mes = sig;
    }
    /* Etiquetas de semanas/meses en la segunda banda */
    if (E.zoom !== 'mes') {
      var paso = E.zoom === 'dia' ? 7 : Math.max(7, Math.round((86 / Math.max(1, px)) / 7) * 7);
      var d = new Date(E.rango.ini.getTime());
      while (d.getDay() !== 1) d = addDias(d, 1);
      var guard = 0;
      while (d <= E.rango.fin && guard++ < 600) {
        var xd = xTl + difDias(E.rango.ini, d) * px;
        if (xd >= xTl && xd <= xTl + tlW) R.text(xd + 2, margen + titulo + 23, fmtCorto(d), 6.5, false, '#475569');
        d = addDias(d, paso);
      }
    }
    /* Rejilla vertical y bandas de fila */
    var pasoGrid = E.zoom === 'dia' ? 7 : (E.zoom === 'semana' ? 7 : 0);
    if (pasoGrid) {
      var dg = new Date(E.rango.ini.getTime()), g = 0;
      while (dg <= E.rango.fin && g++ < 900) {
        var xg = xTl + difDias(E.rango.ini, dg) * px;
        if (xg >= xTl && xg <= xTl + tlW) R.line(xg, y0, xg, y0 + filas.length * rowH, dg.getDay() === 1 ? COLOR.linea2 : COLOR.linea, 1);
        dg = addDias(dg, 7);
      }
    } else {
      var dm = new Date(E.rango.ini.getFullYear(), E.rango.ini.getMonth(), 1, 12);
      while (dm <= E.rango.fin) {
        var xm2 = xTl + difDias(E.rango.ini, dm) * px;
        if (xm2 >= xTl && xm2 <= xTl + tlW) R.line(xm2, y0, xm2, y0 + filas.length * rowH, COLOR.linea, 1);
        dm = new Date(dm.getFullYear(), dm.getMonth() + 1, 1, 12);
      }
    }
    /* Filas: tabla + barras */
    var xTl2 = xTl;
    function xfecha(f) { return xTl2 + difDias(E.rango.ini, f) * px; }
    var indice = {};
    filas.forEach(function (t, i) {
      var y = y0 + i * rowH;
      indice[t.id] = i;
      if (i % 2 === 1) {
        if (incluirTabla) R.add(margen, y, tableW, rowH, COLOR.par);
        R.add(xTl, y, tlW, rowH, COLOR.par);
      }
      R.line(margen, y + rowH, W - margen, y + rowH, '#eef2f7', 1);
      if (t.es_critica) R.add(margen, y, 2.5, rowH, COLOR.rojo);
      if (incluirTabla) {
        var xc = margen;
        cols.forEach(function (c) {
          var txt = recortarTexto(valorColumna(t, c.key), c.w - 7, 7.5);
          var align = (c.key === 'nombre') ? 'start' : ((c.key === 'duracion' || c.key === 'holgura' || c.key === 'avance') ? 'end' : 'start');
          var pad = (c.key === 'nombre') ? 4 + Math.max(0, (t.nivel - 1) * 7) : (align === 'end' ? c.w - 4 : 4);
          R.text(xc + pad, y + 14, txt, 7.5, false, COLOR.texto, align);
          xc += c.w;
        });
      }
      if (!t.inicio_d) return;
      var bb = rowH;
      var barH = 9, barTop = y + Math.round((bb - barH) / 2);
      if (E.holguraOn && Number(t.holgura || 0) > 0 && t.fin_d && t.tipo !== 'resumen') {
        var hx = xfecha(t.fin_d) + 1, hw = Math.max(2, Number(t.holgura) * px);
        R.add(hx, barTop, hw, barH, '#fbbf24', 0.45);
      }
      if (t.tipo === 'hito') {
        var cx = xfecha(t.inicio_d) + 4, cy = y + rowH / 2;
        R.poly([[cx, cy - 5], [cx + 5, cy], [cx, cy + 5], [cx - 5, cy]], t.es_critica ? COLOR.rojo : COLOR.azul);
      } else if (t.tipo === 'resumen') {
        var sx = xfecha(t.inicio_d), sw2 = Math.max(2, (difDias(t.inicio_d, t.fin_d || t.inicio_d) + 1) * px);
        R.add(sx, barTop + 2, sw2, 5, COLOR.sum);
        R.line(sx, barTop - 1, sx, barTop + 9, COLOR.sum, 1.5);
        R.line(sx + sw2, barTop - 1, sx + sw2, barTop + 9, COLOR.sum, 1.5);
      } else {
        var bx = xfecha(t.inicio_d);
        var bw = Math.max(2, (difDias(t.inicio_d, t.fin_d || t.inicio_d) + 1) * px);
        R.add(bx, barTop, bw, barH, t.es_critica ? COLOR.rojo : COLOR.azul);
        var av2 = Math.max(0, Math.min(100, t.avance || 0));
        if (av2 > 0) R.add(bx, barTop, Math.max(1, bw * av2 / 100), barH, '#003A70', 0.55);
        if (bw > 46) R.text(bx + 4, barTop + barH - 2.5, av2 + '%', 6.5, true, '#ffffff');
      }
      /* Línea base */
      var bl = (E.baseOn && E.baseline && E.baseline.filas) ? E.baseline.filas[String(t.id)] : null;
      if (bl && bl.base_inicio) {
        var bi2 = parseISO(bl.base_inicio), bf2 = parseISO(bl.base_fin || bl.base_inicio) || bi2;
        if (bi2) {
          var bbx = xfecha(bi2), bbw = Math.max(2.5, (difDias(bi2, bf2) + 1) * px);
          R.add(bbx, y + rowH - 5, bbw, 2.5, '#5b6b80', 0.9);
        }
      }
    });
    /* Enlaces de dependencia */
    (E.datos.dependencias || []).forEach(function (dp) {
      var a = porId(dp.from), b = porId(dp.to);
      if (!a || !b || !a.fin_d || !b.inicio_d) return;
      if (indice[a.id] === undefined || indice[b.id] === undefined) return;
      var y1 = y0 + indice[a.id] * rowH + rowH / 2, y2 = y0 + indice[b.id] * rowH + rowH / 2;
      var x1 = xfecha(a.fin_d) + 2, x2 = xfecha(b.inicio_d) - 3;
      var codo = x2 - x1 > 14 ? x1 + Math.min(12, (x2 - x1) / 2) : x2 - 10;
      R.line(x1, y1, codo, y1, '#5b6b80', 1);
      R.line(codo, y1, codo, y2, '#5b6b80', 1);
      R.line(codo, y2, x2 - 3, y2, '#5b6b80', 1);
      R.poly([[x2 - 3, y2 - 3], [x2, y2], [x2 - 3, y2 + 3]], '#5b6b80');
    });
    /* Líneas de hoy y de corte */
    var h = hoy();
    if (h >= E.rango.ini && h <= E.rango.fin) {
      var xhoy = xfecha(h);
      for (var yy = y0; yy < y0 + filas.length * rowH; yy += 4) R.line(xhoy, yy, xhoy, Math.min(yy + 2, y0 + filas.length * rowH), '#E30613', 1);
      R.text(xhoy + 2, y0 - 3, 'HOY', 6.5, true, '#E30613');
    }
    var corte = (E.datos.proyecto && parseISO(E.datos.proyecto.fecha_corte)) || (E.datos.fecha_corte ? parseISO(E.datos.fecha_corte) : null);
    if (corte && corte >= E.rango.ini && corte <= E.rango.fin) {
      var xcorte = xfecha(corte);
      R.line(xcorte, y0, xcorte, y0 + filas.length * rowH, '#7c3aed', 1, [4, 3]);
      R.text(xcorte + 2, y0 - 3, 'CORTE', 6.5, true, '#7c3aed');
    }
    /* Leyenda y pie */
    var ly = y0 + filas.length * rowH + 18, lx = margen;
    function sw(texto, color, tipo) {
      if (tipo === 'ms') { R.poly([[lx + 4, ly - 6], [lx + 9, ly - 1], [lx + 4, ly + 4], [lx - 1, ly - 1]], color); }
      else if (tipo === 'linea') { R.line(lx, ly - 4, lx, ly + 4, color, 2); }
      else { R.add(lx, ly - 5, 11, tipo === 'suma' ? 3 : 5, color); }
      R.text(lx + 16, ly + 2, texto, 7, false, COLOR.suave);
      lx += 18 + texto.length * 4.2 + 14;
    }
    sw('Tarea', COLOR.azul);
    sw('Ruta crítica', COLOR.rojo);
    sw('Resumen', COLOR.sum, 'suma');
    sw('Hito', COLOR.azul, 'ms');
    if (E.baseOn) sw('Línea base', '#5b6b80');
    if (E.holguraOn) sw('Holgura', '#f59e0b');
    R.text(W - margen, ly + 2, 'Plataforma PGE · ' + (E.datos.proyecto.codigo || '') + ' · ' + fmtLargo(hoy()), 6.5, false, '#5b6b80', 'end');
    return esc;
  }
  function svgDeEscena(esc) {
    var p = [];
    p.push('<?xml version="6.0" encoding="UTF-8"?>');
    p.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + esc.W + '" height="' + esc.H + '" viewBox="0 0 ' + esc.W + ' ' + esc.H + '">');
    p.push('<rect width="' + esc.W + '" height="' + esc.H + '" fill="#ffffff"/>');
    esc.rects.forEach(function (r) {
      if (!r.fill && !r.stroke) return;
      p.push('<rect x="' + r.x.toFixed(2) + '" y="' + r.y.toFixed(2) + '" width="' + Math.max(0, r.w).toFixed(2) + '" height="' + Math.max(0, r.h).toFixed(2) + '"'
        + (r.fill ? ' fill="' + r.fill + '"' : ' fill="none"')
        + (r.stroke ? ' stroke="' + r.stroke + '" stroke-width="' + (r.sw || 1) + '"' : '')
        + (r.op < 1 ? ' fill-opacity="' + r.op + '"' : '') + '/>');
    });
    esc.lines.forEach(function (l) {
      p.push('<line x1="' + l.x1.toFixed(2) + '" y1="' + l.y1.toFixed(2) + '" x2="' + l.x2.toFixed(2) + '" y2="' + l.y2.toFixed(2) + '" stroke="' + l.stroke + '" stroke-width="' + l.sw + '"'
        + (l.dash ? ' stroke-dasharray="' + l.dash.join(' ') + '"' : '') + '/>');
    });
    esc.polys.forEach(function (o) {
      var pts = o.pts.map(function (xy) { return xy[0].toFixed(2) + ',' + xy[1].toFixed(2); }).join(' ');
      p.push('<polygon points="' + pts + '"' + (o.fill ? ' fill="' + o.fill + '"' : ' fill="none"') + (o.stroke ? ' stroke="' + o.stroke + '" stroke-width="' + o.sw + '"' : '') + '/>');
    });
    esc.texts.forEach(function (t) {
      p.push('<text x="' + t.x.toFixed(2) + '" y="' + t.y.toFixed(2) + '" font-family="Segoe UI, Arial, sans-serif" font-size="' + t.size + '"'
        + (t.bold ? ' font-weight="700"' : ' font-weight="400"')
        + ' fill="' + t.color + '"' + (t.anchor !== 'start' ? ' text-anchor="' + t.anchor + '"' : '') + '>'
        + UX42_escape(t.s) + '</text>');
    });
    p.push('</svg>');
    return p.join('\n');
  }
  /* --- PDF: escritor mínimo sin librerías (una página, vectores y texto) --- */
  function pdfBytesDeEscena(esc) {
    var k = 0.75;
    var wpt = (esc.W * k).toFixed(2), hpt = (esc.H * k).toFixed(2);
    var op = [];
    function Y(y) { return (esc.H - y).toFixed(2); }
    function rgb(hex, stroke) {
      if (!hex) return '';
      var h = String(hex).replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
      if (!isFinite(r) || !isFinite(g) || !isFinite(b)) r = g = b = 0;
      return r.toFixed(3) + ' ' + g.toFixed(3) + ' ' + b.toFixed(3) + (stroke ? ' RG' : ' rg');
    }
    function mezclar(hex, alpha) {
      var h = String(hex).replace('#', '');
      var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      r = Math.round(alpha * r + (1 - alpha) * 255); g = Math.round(alpha * g + (1 - alpha) * 255); b = Math.round(alpha * b + (1 - alpha) * 255);
      return '#' + [r, g, b].map(function (v) { return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); }).join('');
    }
    op.push('q 0.75 0 0 0.75 0 0 cm');
    esc.rects.forEach(function (r) {
      if (!r.fill && !r.stroke) return;
      if (r.op < 1 && r.fill) op.push(rgb(mezclar(r.fill, r.op)));
      else if (r.fill) op.push(rgb(r.fill));
      op.push(r.x.toFixed(2) + ' ' + Y(r.y + Math.max(0, r.h)) + ' ' + Math.max(0, r.w).toFixed(2) + ' ' + Math.max(0, r.h).toFixed(2) + ' re');
      op.push(r.stroke ? 'B' : 'f');
    });
    esc.lines.forEach(function (l) {
      op.push(rgb(l.stroke, true));
      op.push((l.sw || 1) + ' w');
      if (l.dash) op.push('[' + l.dash.join(' ') + '] 0 d'); else op.push('[] 0 d');
      op.push(l.x1.toFixed(2) + ' ' + Y(l.y1) + ' m ' + l.x2.toFixed(2) + ' ' + Y(l.y2) + ' l S');
    });
    esc.polys.forEach(function (o) {
      var pts = o.pts;
      if (!pts.length) return;
      op.push(pts[0][0].toFixed(2) + ' ' + Y(pts[0][1]) + ' m');
      for (var i = 1; i < pts.length; i++) op.push(pts[i][0].toFixed(2) + ' ' + Y(pts[i][1]) + ' l');
      op.push('h');
      if (o.fill) op.push(rgb(o.fill));
      if (o.stroke) op.push(rgb(o.stroke, true));
      op.push(o.fill ? (o.stroke ? 'B' : 'f') : 'S');
    });
    function pdfText(s) {
      var mapa = { '\u2014': '-', '\u2013': '-', '\u2192': '->', '\u2190': '<-', '\u00b7': '-' };
      var out = '';
      for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i);
        if (mapa[c] !== undefined) { out += mapa[c]; continue; }
        var code = s.charCodeAt(i);
        if (code === 10 || code === 13) { out += ' '; continue; }
        if (code > 255 || (code >= 128 && code <= 159)) code = 63;
        var ch = String.fromCharCode(code);
        if (ch === '\\' || ch === '(' || ch === ')') out += '\\' + ch;
        else out += ch;
      }
      return out;
    }
    esc.texts.forEach(function (t) {
      var ancho = t.s.length * t.size * (t.bold ? 0.54 : 0.5);
      var x = t.x;
      if (t.anchor === 'end') x -= ancho;
      else if (t.anchor === 'middle') x -= ancho / 2;
      op.push('BT /' + (t.bold ? 'F2' : 'F1') + ' ' + t.size + ' Tf ' + rgb(t.color) + ' ' + x.toFixed(2) + ' ' + Y(t.y) + ' Td (' + pdfText(t.s) + ') Tj ET');
    });
    op.push('Q');
    var contenido = op.join('\n');
    var objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wpt + ' ' + hpt + '] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
      '<< /Length ' + contenido.length + ' >>\nstream\n' + contenido + '\nendstream',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
    ];
    var out = '%PDF-1.4\n';
    var offsets = [];
    for (var i = 0; i < objs.length; i++) {
      offsets.push(out.length);
      out += (i + 1) + ' 0 obj\n' + objs[i] + '\nendobj\n';
    }
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (off) { out += ('0000000000' + off).slice(-10) + ' 00000 n \n'; });
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    var bytes = new Uint8Array(out.length);
    for (var j = 0; j < out.length; j++) bytes[j] = out.charCodeAt(j) & 0xFF;
    return bytes;
  }
  function descargarBytes(nombre, bytes, tipo) {
    var blob = new Blob([bytes], { type: tipo || 'application/octet-stream' });
    descargarBlob(nombre, blob);
  }
  function descargarBlob(nombre, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function nombreExport(ext) {
    return 'cronograma_' + (proyectoActual() || 'proyecto') + '_' + iso(hoy()) + '.' + ext;
  }
  function exportarImagen(formato) {
    var incluir = !$('cg-img-tabla') || $('cg-img-tabla').checked;
    var esc;
    try { esc = construirEscena(incluir); } catch (e) { toast('No se pudo preparar la imagen: ' + e.message, 'error', 'Cronograma'); return; }
    if (formato === 'svg') {
      descargarArchivo(nombreExport('svg'), svgDeEscena(esc), 'image/svg+xml;charset=utf-8');
      toast('SVG exportado (' + esc.W + '×' + esc.H + ' px).', 'ok', 'Cronograma');
      return;
    }
    if (formato === 'pdf') {
      descargarBytes(nombreExport('pdf'), pdfBytesDeEscena(esc), 'application/pdf');
      toast('PDF exportado (' + esc.filas + ' tareas).', 'ok', 'Cronograma');
      return;
    }
    /* PNG: se rasteriza el SVG en un canvas, a 2× o menos si la escena es enorme */
    var svg = svgDeEscena(esc);
    var escala = 2;
    var areaMax = 40000000;
    if (esc.W * esc.H * escala * escala > areaMax) escala = Math.max(1, Math.sqrt(areaMax / (esc.W * esc.H)));
    var img = new Image();
    img.onload = function () {
      try {
        var cv = document.createElement('canvas');
        cv.width = Math.round(esc.W * escala);
        cv.height = Math.round(esc.H * escala);
        var cx = cv.getContext('2d');
        cx.setTransform(escala, 0, 0, escala, 0, 0);
        cx.drawImage(img, 0, 0);
        cv.toBlob(function (b) {
          if (!b) { toast('No se pudo generar el PNG.', 'error', 'Cronograma'); return; }
          descargarBlob(nombreExport('png'), b);
          toast('PNG exportado (' + cv.width + '×' + cv.height + ' px).', 'ok', 'Cronograma');
        }, 'image/png');
      } catch (e) { toast('No se pudo generar el PNG: ' + e.message, 'error', 'Cronograma'); }
    };
    img.onerror = function () { toast('No se pudo rasterizar el SVG para PNG.', 'error', 'Cronograma'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function conectarExportImagen() {
    if (E.imgUI) return;
    E.imgUI = true;
    $('cg-b-img').addEventListener('click', function (e) {
      e.stopPropagation();
      var m = $('cg-img-menu');
      var abrir = !m.classList.contains('on');
      cerrarMenus();
      m.classList.toggle('on', abrir);
      if (abrir) {
        var primero = m.querySelector('button[data-img]');
        if (primero) primero.focus();
      }
    });
    $('cg-img-menu').addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        cerrarMenus();
        var b = $('cg-b-img');
        if (b) b.focus();
      }
    });
    $('cg-img-menu').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-img]') : null;
      if (!b) return;
      e.stopPropagation();
      cerrarMenus();
      exportarImagen(b.getAttribute('data-img'));
    });
  }

  function duplicarTareaSeleccionada() {
    var x = tareaDbSeleccionada(); if (!x) return;
    fetch('/api/cronograma/tareas/' + encodeURIComponent(x.dbId) + '/duplicar',
      { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, datos: d }; }); })
      .then(function (r) {
        if (!r.ok || !r.datos.ok) { toast(r.datos.error || 'No se pudo duplicar.', 'warn', 'Cronograma'); return; }
        toast('Tarea duplicada.', 'ok', 'Cronograma'); iniciar();
      }).catch(function (e) { toast(e.message, 'warn', 'Cronograma'); });
  }

  function exportarExcel() {
    var pid = proyectoActual();
    fetch('/api/cronograma/exportar-excel' + (pid ? '?proyecto=' + encodeURIComponent(pid) : ''), { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
      .then(function (b) {
        descargarArchivo('cronograma_' + (pid || 'proyecto') + '.xlsx', b,
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        toast('Excel exportado.', 'ok', 'Cronograma');
      }).catch(function (e) { toast('No se pudo exportar Excel: ' + e.message, 'warn', 'Cronograma'); });
  }

  function pegarTarea() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem('gestion_cg_portapapeles') || 'null'); } catch (e) {}
    if (!d) { toast('No hay tarea copiada.', 'warn', 'Cronograma'); return; }
    var payload = {
      proyecto: proyectoActual(), nombre: (d.nombre || 'Tarea') + ' (pegada)',
      wbs: (d.wbs || '') + '-P', duracion: d.duracion || 0, inicio: d.inicio || null,
      fin: d.fin || null, recurso: d.recurso || '', avance: (Number(d.avance || 0) / 100),
      notas: d.nota || ''
    };
    fetch('/api/cronograma/tareas', { method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().then(function (x) { return { ok: r.ok, datos: x }; }); })
      .then(function (x) {
        if (!x.ok || !x.datos.ok) { toast(x.datos.error || 'No se pudo pegar.', 'warn', 'Cronograma'); return; }
        toast('Tarea pegada.', 'ok', 'Cronograma'); iniciar();
      });
  }
  function accionContexto(accion) {
    var t = tareaSeleccionada();
    if (!t) return;
    if (accion === 'editar') abrirModalTarea(t);
    else if (accion === 'duplicar') duplicarTareaSeleccionada();
    else if (accion === 'eliminar') eliminarTareaSeleccionada();
    else if (accion === 'indentar') cambiarNivel(1);
    else if (accion === 'desindentar') cambiarNivel(-1);
    else if (accion === 'copiar') copiarTarea();
    else if (accion === 'pegar') pegarTarea();
    else if (accion === 'crear-dependencia') abrirDependencias({ desde: t.id });
    else if (accion === 'eliminar-dependencia') abrirDependencias({ tarea: t.id, focoTabla: true });
  }
  function conectarContexto() {
    if (E.ctxUI) return;
    E.ctxUI = true;
    $('cg-tabla').addEventListener('contextmenu', function (e) {
      var tr = e.target.closest ? e.target.closest('tr[data-id]') : null;
      if (!tr) return;
      e.preventDefault(); seleccionar(tr.getAttribute('data-id'));
      var m = $('cg-ctx'); m.style.left = Math.min(e.clientX, window.innerWidth - 210) + 'px';
      m.style.top = Math.min(e.clientY, window.innerHeight - 260) + 'px'; m.classList.add('on');
    });
    document.addEventListener('click', function (e) {
      var m = $('cg-ctx'); if (!e.target.closest || !e.target.closest('#cg-ctx')) { m.classList.remove('on'); E.ctxFocoDevuelto = null; }
    });
    $('cg-ctx').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-action]') : null;
      if (!b) return;
      $('cg-ctx').classList.remove('on');
      E.ctxFocoDevuelto = null;
      accionContexto(b.getAttribute('data-action'));
    });
  }

  E.multi = E.multi || {};
  function actualizarBotonLote() {
    var n = Object.keys(E.multi || {}).length;
    var b = $('cg-b-lote');
    if (b) { b.innerHTML = '▣ ' + T('Lote') + ' (' + n + ')'; programarI18nCg(b); }
  }
  function abrirLote() {
    var ids = Object.keys(E.multi || {});
    if (!ids.length) { mostrarAviso('Use Ctrl+clic (o Mayúsculas+flechas) para seleccionar tareas antes de editar el lote.', { tipo: 'info' }); return; }
    $('cg-lote-n').textContent = ids.length;
    var m = $('cg-l-msg');
    if (m) { m.style.display = 'none'; m.textContent = ''; }
    $('cg-lote').showModal();
  }
  function aplicarLote(ev) {
    ev.preventDefault();
    var ids = Object.keys(E.multi || {}).map(function (x) { return Number(x); }).filter(function (x) { return isFinite(x); });
    var payload = { ids: ids };
    var dur = $('cg-l-duracion').value, av = $('cg-l-avance').value;
    var rec = $('cg-l-recurso').value.trim(), res = $('cg-l-restriccion').value.trim();
    if (dur !== '') payload.duracion = Number(dur);
    if (av !== '') payload.avance = Math.max(0, Math.min(1, Number(av) / 100));
    if (rec !== '') payload.recurso = rec;
    if (res !== '') payload.restriccion = res;
    fetch('/api/cronograma/tareas/lote', { method: 'PATCH', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, datos: d }; }); })
      .then(function (x) {
        if (!x.ok || !x.datos.ok) {
          var m = $('cg-l-msg'); m.style.display = 'block'; m.textContent = x.datos.error || 'No se pudo aplicar el lote. Revise los valores y reintente.';
          anunciar(m.textContent);
          return;
        }
        $('cg-lote').close(); E.multi = {}; actualizarBotonLote(); toast('Lote actualizado.', 'ok', 'Cronograma'); iniciar();
      }).catch(function (e) {
        var m = $('cg-l-msg'); m.style.display = 'block'; m.textContent = 'No se pudo contactar al servidor. Reintente con Aplicar. (' + e.message + ')';
        anunciar(m.textContent);
      });
  }

  function abrirVistas() {
    var d = $('cg-vistas'); if (!d) return;
    $('cg-vistas-lista').textContent = 'Cargando…';
    fetch('/api/cronograma/vistas?proyecto=' + encodeURIComponent(proyectoActual() || ''), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (j) {
        var vs = (j && j.vistas) || [];
        if (!vs.length) { $('cg-vistas-lista').innerHTML = '<span style="color:#5b6b80">No hay vistas guardadas.</span>'; return; }
        $('cg-vistas-lista').innerHTML = vs.map(function (v, i) {
          return '<div style="display:flex;gap:8px;align-items:center;border-bottom:1px solid #eef2f7;padding:6px 0">' +
            '<button type="button" class="cg-btn" data-vista="' + i + '">Aplicar</button>' +
            '<b>' + UX42_escape(v.nombre || '') + '</b><span style="color:#5b6b80">' + UX42_escape((v.propietario || '') + (v.compartida ? ' · compartida' : '')) + '</span></div>';
        }).join('');
        Array.prototype.forEach.call($('cg-vistas-lista').querySelectorAll('button[data-vista]'), function (b) {
          b.addEventListener('click', function () { aplicarVista(vs[Number(b.getAttribute('data-vista'))]); });
        });
      }).catch(function () { $('cg-vistas-lista').textContent = 'No se pudieron cargar las vistas.'; });
    d.showModal();
  }
  function aplicarVista(v) {
    var f = (v && v.filtros) || {};
    E.busqueda = f.texto || '';
    E.filtro = f.solo_criticas ? 'critica' : (f.solo_abiertas ? 'abierta' : '');
    var o = (v && v.orden) || [];
    E.orden = o.length ? (typeof o[0] === 'string' ? o[0] : '') : '';
    var bs = $('cg-buscar'), fs = $('cg-filtro'), os = $('cg-orden');
    if (bs) bs.value = E.busqueda; if (fs) fs.value = E.filtro; if (os) os.value = E.orden;
    $('cg-vistas').close(); render(); toast('Vista aplicada.', 'ok', 'Cronograma');
  }
  function guardarVista() {
    var nombre = ($('cg-vista-nombre').value || '').trim();
    if (!nombre) { toast('Escriba un nombre para la vista.', 'warn', 'Cronograma'); return; }
    var filtros = {};
    if (E.busqueda) filtros.texto = E.busqueda;
    if (E.filtro === 'critica') filtros.solo_criticas = true;
    if (E.filtro === 'abierta') filtros.solo_abiertas = true;
    fetch('/api/cronograma/vistas', { method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: proyectoActual(), nombre: nombre, criterio: 'ninguno', filtros: filtros, orden: E.orden ? [E.orden] : [], compartida: false })
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); }).then(function (x) {
      if (!x.ok || !x.d.ok) { toast((x.d.errores || ['No se pudo guardar'])[0] || 'No se pudo guardar.', 'warn', 'Cronograma'); return; }
      toast('Vista guardada.', 'ok', 'Cronograma'); abrirVistas();
    }).catch(function (e) { toast(e.message, 'warn', 'Cronograma'); });
  }

  /* ======================================================================
     B4 · RQ-123 · H-03 · atajos de un solo carácter (WCAG 2.1.4)
     Los atajos N/E/D/C/V/L/Supr se pueden DESACTIVAR y REMAPEAR, y por
     defecto solo actúan con el foco dentro del propio cronograma. La política
     se guarda en localStorage y se aplica tanto a los manejadores de esta
     vista como a la capa global de atajos (assets/atajos.js), que se anula
     desde accesibilidad.js cuando la tecla no está permitida.
     ====================================================================== */
  function normalizarClaveAtajo(v) {
    var t = String(v == null ? '' : v).trim();
    if (!t) return '';
    var low = t.toLowerCase();
    if (low === 'supr' || low === 'suprimir' || low === 'delete' || low === 'del') return 'delete';
    if (t.length !== 1) return '';
    if (ATAJOS_RESERVADAS.indexOf(low) >= 0) return '';
    return low;
  }
  function etiquetaTeclaAtajo(clave) {
    if (clave === 'delete') return 'Supr';
    return String(clave || '').toUpperCase();
  }
  function cargarAtaijos() {
    var cfg = { modo: ATAJOS_DEFECTO.modo, mapa: copiarMapa(ATAJOS_DEFECTO.mapa) };
    try {
      var d = JSON.parse(localStorage.getItem(ATAJOS_CLAVE) || 'null');
      if (d && typeof d === 'object') {
        if (['componente', 'pagina', 'off'].indexOf(d.modo) >= 0) cfg.modo = d.modo;
        var usadas = {};
        for (var a in cfg.mapa) {
          if (!Object.prototype.hasOwnProperty.call(cfg.mapa, a)) continue;
          var nk = normalizarClaveAtajo(d.mapa && d.mapa[a]);
          if (!nk || usadas[nk]) continue;
          cfg.mapa[a] = nk; usadas[nk] = true;
        }
      }
    } catch (e) {}
    return cfg;
  }
  function guardarAtaijos() {
    try { localStorage.setItem(ATAJOS_CLAVE, JSON.stringify(E.atajos)); } catch (e) {}
  }
  function dentroComponenteAtaijos(el) {
    if (!el || typeof el.closest !== 'function') return false;
    return !!el.closest('#cg-app, .cg-head, #cg-detail, #cg-teclas, #cg-atajos');
  }
  function claveDeEventoAtajo(ev) {
    var k = (ev && ev.key) || '';
    return k.length === 1 ? k.toLowerCase() : String(k).toLowerCase();
  }
  function esClavePropiaAtaijo(k) {
    for (var a in E.atajos.mapa) {
      if (Object.prototype.hasOwnProperty.call(E.atajos.mapa, a) && E.atajos.mapa[a] === k) return true;
    }
    return false;
  }
  function atajoPermitido(ev) {
    if (!ev) return false;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return false;
    var t = ev.target || {};
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')) return false;
    if (document.querySelector('dialog[open]')) return false;
    if (E.atajos.modo === 'off') return false;
    if (E.atajos.modo === 'pagina') return true;
    return dentroComponenteAtaijos(t);
  }
  function accionDeEventoAtajo(ev) {
    if (!atajoPermitido(ev)) return null;
    var k = claveDeEventoAtajo(ev);
    for (var a in E.atajos.mapa) {
      if (Object.prototype.hasOwnProperty.call(E.atajos.mapa, a) && E.atajos.mapa[a] === k) return a;
    }
    return null;
  }
  /* Consultada por la capa de accesibilidad (captura de window, antes que
     atajos.js): false = la tecla no puede ejecutar ningún atajo de esta vista
     ni de la capa global de un solo carácter. true = se deja pasar. */
  function permiteEventoAtajo(ev) {
    if (!ev) return true;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return true;
    var t = ev.target || {};
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')) return true;
    var k = claveDeEventoAtajo(ev);
    if (k.length !== 1) return true;
    if (!esClavePropiaAtaijo(k) && ATAJOS_GLOBALES.indexOf(k) < 0) return true;
    if (E.atajos.modo === 'off') return false;
    return atajoPermitido(ev);
  }
  function estadoAtaijos() {
    return { modo: E.atajos.modo, mapa: copiarMapa(E.atajos.mapa) };
  }
  function textoModoAtaijos() {
    if (E.atajos.modo === 'off') return 'Atajos de una tecla desactivados';
    if (E.atajos.modo === 'pagina') return 'Atajos de una tecla activos en toda la página';
    return 'Atajos de una tecla: solo con el foco en el cronograma';
  }
  function aplicarEstadoAtaijosDom() {
    var txt = $('cg-atajos-texto');
    if (txt) txt.textContent = textoModoAtaijos();
    var mapaBtn = { nueva: 'cg-b-nueva', editar: 'cg-b-editar', duplicar: 'cg-b-duplicar', eliminar: 'cg-b-eliminar' };
    for (var a in mapaBtn) {
      if (!Object.prototype.hasOwnProperty.call(mapaBtn, a)) continue;
      var b = $(mapaBtn[a]);
      if (b) b.setAttribute('aria-keyshortcuts', E.atajos.mapa[a] === 'delete' ? 'Delete' : etiquetaTeclaAtajo(E.atajos.mapa[a]));
    }
  }
  function estadoDialogoAtaijos(msg) {
    var el = $('cg-atajos-estado');
    if (el) el.textContent = msg || '';
  }
  function sincronizarDialogoAtaijos() {
    var radios = document.querySelectorAll('input[name="cg-atajos-modo"]');
    Array.prototype.forEach.call(radios, function (r) { r.checked = r.value === E.atajos.modo; });
    var inputs = document.querySelectorAll('#cg-atajos-filas .cg-atajo-input');
    Array.prototype.forEach.call(inputs, function (inp) {
      inp.value = etiquetaTeclaAtajo(E.atajos.mapa[inp.getAttribute('data-accion')]);
    });
  }
  function construirFilasAtaijos() {
    var tb = $('cg-atajos-filas');
    if (!tb || tb.getAttribute('data-construido') === '1') return;
    var html = '';
    for (var a in ATAJOS_ETIQUETA) {
      if (!Object.prototype.hasOwnProperty.call(ATAJOS_ETIQUETA, a)) continue;
      html += '<tr>' +
        '<th scope="row" style="text-align:left;font-weight:600;padding:4px 6px;border-bottom:1px solid #e2e8f0">' + ATAJOS_ETIQUETA[a] + '</th>' +
        '<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0">' +
        '<input type="text" class="cg-atajo-input" data-accion="' + a + '" maxlength="5" aria-label="Tecla para ' + ATAJOS_ETIQUETA[a] + '" style="width:90px;padding:4px 6px;border:1px solid #5b6b80;border-radius:6px;font:12px Segoe UI,Arial">' +
        '</td></tr>';
    }
    tb.innerHTML = html;
    tb.setAttribute('data-construido', '1');
    Array.prototype.forEach.call(tb.querySelectorAll('.cg-atajo-input'), function (inp) {
      inp.addEventListener('change', function () { cambiarClaveAtajo(inp); });
      inp.addEventListener('blur', function () { cambiarClaveAtajo(inp); });
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); cambiarClaveAtajo(inp); } });
    });
  }
  function cambiarClaveAtajo(inp) {
    var accion = inp.getAttribute('data-accion');
    var nueva = normalizarClaveAtajo(inp.value);
    var error = '';
    if (!nueva) {
      error = 'Tecla no válida: use una letra o un número, o escriba «Supr» para eliminar.';
    } else if (nueva !== 'delete') {
      for (var a in E.atajos.mapa) {
        if (!Object.prototype.hasOwnProperty.call(E.atajos.mapa, a)) continue;
        if (a !== accion && E.atajos.mapa[a] === nueva) {
          error = 'La tecla «' + etiquetaTeclaAtajo(nueva) + '» ya está asignada a «' + ATAJOS_ETIQUETA[a] + '».';
          break;
        }
      }
    }
    if (error) {
      inp.value = etiquetaTeclaAtajo(E.atajos.mapa[accion]);
      estadoDialogoAtaijos(error);
      return;
    }
    if (E.atajos.mapa[accion] === nueva) return;
    var mapa = copiarMapa(E.atajos.mapa);
    mapa[accion] = nueva;
    definirAtaijos(E.atajos.modo, mapa);
    sincronizarDialogoAtaijos();
    estadoDialogoAtaijos('«' + ATAJOS_ETIQUETA[accion] + '» ahora se activa con «' + etiquetaTeclaAtajo(nueva) + '».');
  }
  function definirAtaijos(modo, mapa) {
    if (['componente', 'pagina', 'off'].indexOf(modo) >= 0) E.atajos.modo = modo;
    if (mapa) {
      var usadas = {};
      for (var a in E.atajos.mapa) {
        if (!Object.prototype.hasOwnProperty.call(E.atajos.mapa, a)) continue;
        var nk = normalizarClaveAtajo(mapa[a]) || E.atajos.mapa[a];
        if (usadas[nk]) nk = E.atajos.mapa[a];
        if (usadas[nk]) continue;
        E.atajos.mapa[a] = nk; usadas[nk] = true;
      }
    }
    guardarAtaijos();
    aplicarEstadoAtaijosDom();
    return estadoAtaijos();
  }
  function restaurarAtaijos() {
    E.atajos.modo = ATAJOS_DEFECTO.modo;
    E.atajos.mapa = copiarMapa(ATAJOS_DEFECTO.mapa);
    guardarAtaijos();
    aplicarEstadoAtaijosDom();
    if ($('cg-atajos-filas')) sincronizarDialogoAtaijos();
    estadoDialogoAtaijos('Valores por defecto restaurados: atajos solo con el foco en el cronograma.');
    anunciar('Atajos restaurados a los valores por defecto.');
    return estadoAtaijos();
  }
  function abrirDialogoAtaijos() {
    construirFilasAtaijos();
    sincronizarDialogoAtaijos();
    estadoDialogoAtaijos('');
    var dlg = $('cg-atajos');
    if (!dlg) return;
    if (!dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    }
  }
  function inicializarAtaijos() {
    if (E.atajosUI) { aplicarEstadoAtaijosDom(); return; }
    E.atajosUI = true;
    E.atajos = cargarAtaijos();
    aplicarEstadoAtaijosDom();
    construirFilasAtaijos();
    var abrir = [$('cg-b-atajos'), $('cg-atajos-abrir')];
    Array.prototype.forEach.call(abrir, function (b) {
      if (b) b.addEventListener('click', abrirDialogoAtaijos);
    });
    var cerrar = $('cg-atajos-cerrar');
    if (cerrar) cerrar.addEventListener('click', function () { $('cg-atajos').close(); });
    var rest = $('cg-atajos-restaurar');
    if (rest) rest.addEventListener('click', restaurarAtaijos);
    var radios = document.querySelectorAll('input[name="cg-atajos-modo"]');
    Array.prototype.forEach.call(radios, function (r) {
      r.addEventListener('change', function () {
        if (!r.checked) return;
        definirAtaijos(r.value, null);
        estadoDialogoAtaijos(textoModoAtaijos() + '.');
        anunciar(textoModoAtaijos() + '.');
      });
    });
    /* API pública para verificaciones y para la capa de accesibilidad. */
    window.APP_CG_ATAJOS = {
      version: '6.0.0',
      acciones: ATAJOS_ETIQUETA,
      estado: estadoAtaijos,
      definir: function (modo, mapa) { return definirAtaijos(modo, mapa); },
      restaurar: restaurarAtaijos,
      abrir: abrirDialogoAtaijos,
      permiteEvento: permiteEventoAtajo,
      accionDeEvento: accionDeEventoAtajo,
      dentroComponente: function () { return dentroComponenteAtaijos(document.activeElement); },
      clave: ATAJOS_CLAVE
    };
  }

  function conectarAtajosGantt() {
    document.addEventListener('keydown', function (e) {
      var el = e.target || {};
      if (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || '')) return;
      var dlg = document.querySelector('dialog[open]');
      if (dlg) { if (e.key === 'Escape') { dlg.close(); e.preventDefault(); } return; }
      /* B4: si el foco está en la tabla, las teclas las resuelve el manejador
         de fila (evita que una flecha o Supr se ejecute dos veces). */
      if (el.closest && el.closest('#cg-tabla')) return;
      if (e.key === 'Escape') {
        if (E.enlaceOrigen !== null) { e.preventDefault(); cancelarEnlaceTeclado(); return; }
        cerrarMenus();
        cerrarContextoFoco();
      }
      /* Si la capa global ya atendió el atajo (p. ej. «N»), no se repite. */
      if (e.defaultPrevented) return;
      var accion = accionDeEventoAtajo(e);
      if (accion === 'nueva') { e.preventDefault(); $('cg-b-nueva').click(); return; }
      if (accion === 'editar') { e.preventDefault(); $('cg-b-editar').click(); return; }
      if (accion === 'eliminar' && E.seleccion) { e.preventDefault(); eliminarTareaSeleccionada(); return; }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && E.filtradas.length) {
        e.preventDefault();
        var i = E.filtradas.findIndex(function (t) { return t.id === E.seleccion; });
        if (i < 0) i = 0; else i = e.key === 'ArrowDown' ? Math.min(E.filtradas.length - 1, i + 1) : Math.max(0, i - 1);
        seleccionar(E.filtradas[i].id); asegurarVisible(i);
      }
    });
  }

  function cargarGrupos(criterio) {
    E.criterioGrupo = criterio; E.grupoSel = '';
    var barra = $('cg-grupos'); if (!barra) return;
    if (!criterio) { barra.innerHTML = ''; render(); return; }
    barra.textContent = 'Cargando grupos…';
    fetch('/api/cronograma/agrupacion?proyecto=' + encodeURIComponent(proyectoActual() || '') + '&criterio=' + encodeURIComponent(criterio), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); }).then(function (d) {
        var gs = (d && d.grupos) || [];
        barra.innerHTML = '<button type="button" class="cg-btn" data-grupo="">Todos</button>' + gs.map(function (g) {
          return '<button type="button" class="cg-btn" data-grupo="' + UX42_escape(g.clave) + '">' + UX42_escape(g.clave) + ' (' + (g.tareas || 0) + ')</button>';
        }).join('');
        Array.prototype.forEach.call(barra.querySelectorAll('button[data-grupo]'), function (b) {
          b.addEventListener('click', function () { E.grupoSel = b.getAttribute('data-grupo'); render(); });
        });
        E.grupoSel = '';
        render();
      }).catch(function () { barra.textContent = 'No se pudo agrupar.'; });
  }

  function conectarTareasUI() {
    if (E.tareasUI) return;
    E.tareasUI = true;
    $('cg-b-csv').addEventListener('click', exportarCSV);
    $('cg-b-mspdi').addEventListener('click', exportarMSPDI);
    $('cg-b-xlsx').addEventListener('click', exportarExcel);
    $('cg-b-imprimir').addEventListener('click', function () { window.print(); });
    $('cg-b-vistas').addEventListener('click', abrirVistas);
    $('cg-vista-guardar').addEventListener('click', guardarVista);
    $('cg-vista-cerrar').addEventListener('click', function () { $('cg-vistas').close(); });
    $('cg-head-row').addEventListener('pointerdown', function (e) {
      var rz = e.target.closest ? e.target.closest('.cg-rz') : null;
      if (!rz) return;
      e.preventDefault(); e.stopPropagation();
      var key = rz.getAttribute('data-col');
      var th = rz.parentNode; var iniX = e.clientX; var iniW = th.getBoundingClientRect().width;
      function mover(ev2) {
        var w = Math.max(48, Math.round(iniW + (ev2.clientX - iniX)));
        E.anchos[key] = w; th.style.width = w + 'px';
        var cols = document.querySelectorAll('col[data-colkey="' + key + '"]');
        Array.prototype.forEach.call(cols, function (c) { c.style.width = w + 'px'; });
      }
      function fin() { document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', fin); guardarPreferencias(); guardarColumnas(); }
      document.addEventListener('pointermove', mover); document.addEventListener('pointerup', fin);
    });
    $('cg-buscar').addEventListener('input', function () { E.busqueda = this.value; render(); });
    $('cg-filtro').addEventListener('change', function () { E.filtro = this.value; render(); });
    $('cg-orden').addEventListener('change', function () { E.orden = this.value; render(); });
    $('cg-agrupar').addEventListener('change', function () { cargarGrupos(this.value); });
    $('cg-b-nueva').addEventListener('click', function () { abrirModalTarea(null); });
    $('cg-b-editar').addEventListener('click', function () {
      var t = tareaSeleccionada();
      if (!t) { toast('Seleccione una tarea primero.', 'warn', 'Cronograma'); return; }
      abrirModalTarea(t);
    });
    $('cg-b-eliminar').addEventListener('click', eliminarTareaSeleccionada);
    $('cg-b-duplicar').addEventListener('click', duplicarTareaSeleccionada);
    $('cg-b-subir').addEventListener('click', function () { moverOrden(-1); });
    $('cg-b-bajar').addEventListener('click', function () { moverOrden(1); });
    $('cg-b-indentar').addEventListener('click', function () { cambiarNivel(1); });
    $('cg-b-desindentar').addEventListener('click', function () { cambiarNivel(-1); });
    $('cg-form-tarea').addEventListener('submit', guardarTarea);
    $('cg-t-cancelar').addEventListener('click', function () { $('cg-modal').close(); });
  }

  function conectarSelectorProyecto() {
    if (E.selectorConectado) return;
    E.selectorConectado = true;
    cargarSelectorProyecto();
    $('cg-proyecto').addEventListener('change', function () {
      var u = new URL(window.location.href);
      if (this.value) u.searchParams.set('proyecto', this.value);
      else u.searchParams.delete('proyecto');
      window.location.href = u.toString();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
