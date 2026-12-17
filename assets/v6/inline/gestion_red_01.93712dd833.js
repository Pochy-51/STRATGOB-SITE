/* V6.1 · ARQ-07: extraído de gestion_red (bloque inline) */

(function () {
  'use strict';

  /* ==========================================================================
     RED DE PRECEDENCIAS (PERT) — v6.0
     Grafo dirigido en SVG puro con layout automático por capas (camino más
     largo del DAG). Fuente: GET /api/cronograma. Si el endpoint aún no está
     publicado, se usan DATOS_EJEMPLO con el MISMO esquema (se avisa en pantalla).
     ========================================================================== */

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var ANCHO_NODO = 132;
  var ALTO_NODO = 56;
  var ALTO_HITO = 46;
  var GAP_X = 62;       /* separación horizontal entre capas */
  var GAP_Y = 22;       /* separación vertical dentro de la capa */
  var PAD = 28;
  var UMBRAL_FASE = 120; /* > este nº de tareas se exige selector de fase */

  var state = {
    datos: null,
    tareas: [],          /* tareas visibles (todas o de la fase) */
    porId: {},
    preds: {},           /* id -> [ids] */
    sucs: {},            /* id -> [ids] */
    capas: [],
    pos: {},             /* id -> {x,y,w,h} */
    bbox: {w: 0, h: 0},
    view: {x: 0, y: 0, w: 0, h: 0},
    sel: null,
    soloCritica: false,
    fase: '',
    tipoFiltro: 'todas',
    esEjemplo: false
  };

  /* --------------------------------------------------------------------------
     Utilidades
     -------------------------------------------------------------------------- */
  function esc(s) { return window.esc(s); }
  function $(sel) { return document.querySelector(sel); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function el(tag, attrs, texto) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) { for (var k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]); } }
    if (texto !== undefined && texto !== null) n.textContent = texto;
    return n;
  }
  function fecha(v) {
    if (!v) return '—';
    /* Las fechas del cronograma llegan como AAAA-MM-DD: se pintan con UX42. */
    try { return UX42.fmtFecha(v); } catch (e) { return String(v); }
  }
  /* Id de tarea como atributo válido (los ids del cronograma pueden traer
     caracteres reservados en un selector CSS). */
  function idAttr(id) { return String(id).replace(/["\\]/g, ''); }

  /* --------------------------------------------------------------------------
     DATOS DE EJEMPLO (mismo esquema que /api/cronograma).
     Se usan solo si el endpoint no responde; la interfaz lo avisa.
     -------------------------------------------------------------------------- */
  function datosEjemplo() {
    var D = [
      ['T01','1','Kickoff y acta de constitución',0,'hito','Inicio',0,'2026-01-05','2026-01-05',0,1,'PLATAFORMA',[]],
      ['T02','1.1','Caso de negocio y análisis de riesgo',2,'tarea','Inicio',14,'2026-01-06','2026-01-23',0,1,'U03 Portafolio',[{id:'T01',tipo:'FS',lag:0}]],
      ['T03','1.2','Priorización y aprobación del portafolio',2,'tarea','Inicio',10,'2026-01-26','2026-02-06',0,1,'U02 Valor',[{id:'T02',tipo:'FS',lag:0}]],
      ['T04','1.3','Cierre de la compuerta G1',0,'hito','Inicio',0,'2026-02-09','2026-02-09',0,1,'Comité',[{id:'T03',tipo:'FS',lag:0}]],
      ['T05','2.1','Arquitectura de la solución',3,'tarea','Diseño',20,'2026-02-10','2026-03-09',0,0.85,'Arquitectura',[{id:'T04',tipo:'FS',lag:0}]],
      ['T06','2.2','Análisis de seguridad y privacidad',4,'tarea','Diseño',12,'2026-02-18','2026-03-05',4,0.7,'Seguridad',[{id:'T05',tipo:'SS',lag:6}]],
      ['T07','2.3','Diseño de experiencia de usuario',5,'tarea','Diseño',15,'2026-02-16','2026-03-06',2,0.75,'UX',[{id:'T05',tipo:'FS',lag:0}]],
      ['T08','2.4','Evaluación de datos y privacidad',4,'tarea','Diseño',10,'2026-03-02','2026-03-13',0,0.4,'Datos',[{id:'T06',tipo:'FS',lag:0}] ],
      ['T09','2.5','Cierre de la compuerta G3',0,'hito','Diseño',0,'2026-03-16','2026-03-16',0,1,'Comité',[{id:'T07',tipo:'FS',lag:0},{id:'T08',tipo:'FS',lag:0}]],
      ['T10','3.1','Construcción del core transaccional',6,'tarea','Construcción',90,'2026-03-17','2026-07-27',0,0.62,'Dev Backend',[{id:'T09',tipo:'FS',lag:0}]],
      ['T11','3.2','Construcción de canales digitales',7,'tarea','Construcción',70,'2026-03-24','2026-06-30',6,0.55,'Dev Frontend',[{id:'T09',tipo:'FS',lag:0}]],
      ['T12','3.3','Integración con el bus de servicios',8,'tarea','Construcción',40,'2026-05-04','2026-06-29',0,0.3,'Dev Backend',[{id:'T10',tipo:'SS',lag:20}]],
      ['T13','3.4','Migración de datos históricos',9,'tarea','Construcción',35,'2026-05-18','2026-07-03',3,0.25,'Datos',[{id:'T12',tipo:'SS',lag:14}], 'material'],
      ['T14','3.5','Ambientes de pruebas configurados',0,'hito','Construcción',0,'2026-06-08','2026-06-08',0,1,'Plataforma',[{id:'T11',tipo:'FF',lag:0}]],
      ['T15','4.1','Plan de pruebas y casos de aceptación',2,'tarea','Pruebas',12,'2026-06-15','2026-06-30',0,0.5,'QA',[{id:'T14',tipo:'FS',lag:0}]],
      ['T16','4.2','Pruebas de integración end-to-end',10,'tarea','Pruebas',25,'2026-07-01','2026-08-04',0,0.2,'QA',[{id:'T15',tipo:'FS',lag:0},{id:'T12',tipo:'FS',lag:0}]],
      ['T17','4.3','Pruebas de seguridad y penetración',11,'tarea','Pruebas',15,'2026-07-20','2026-08-07',2,0.1,'Terceros',[{id:'T16',tipo:'SS',lag:14}], 'costo'],
      ['T18','4.4','Pruebas de rendimiento y carga',12,'tarea','Pruebas',12,'2026-07-27','2026-08-11',4,0.0,'QA',[{id:'T16',tipo:'FS',lag:0}]],
      ['T19','5.1','Capacitación de usuarios y campeones',2,'tarea','Despliegue',18,'2026-07-27','2026-08-19',5,0.15,'U07 Cambio',[{id:'T07',tipo:'FS',lag:90}]],
      ['T20','5.2','Plan de comunicación al cliente',3,'tarea','Despliegue',10,'2026-08-03','2026-08-14',7,0.2,'Marketing',[{id:'T19',tipo:'SS',lag:5}]],
      ['T21','5.3','Autorización de go-live (G5)',0,'hito','Despliegue',0,'2026-08-26','2026-08-26',0,0.0,'Comité',[{id:'T17',tipo:'FS',lag:0},{id:'T18',tipo:'FS',lag:0},{id:'T19',tipo:'FS',lag:0}]],
      ['T22','6.1','Despliegue a producción',13,'tarea','Cierre',8,'2026-08-27','2026-09-07',0,0.0,'Operaciones',[{id:'T21',tipo:'FS',lag:0}]],
      ['T23','6.2','Estabilización y soporte hipercuida',14,'tarea','Cierre',30,'2026-09-08','2026-10-19',0,0.0,'Soporte',[{id:'T22',tipo:'FS',lag:0}]],
      ['T24','6.3','Transferencia a operación',15,'tarea','Cierre',10,'2026-10-20','2026-11-02',0,0.0,'Operaciones',[{id:'T23',tipo:'FS',lag:0}]],
      ['T25','6.4','Acta de cierre y lecciones (G6)',0,'hito','Cierre',0,'2026-11-03','2026-11-03',0,0.0,'PLATAFORMA',[{id:'T24',tipo:'FS',lag:0}]]
    ];
    var recursos = [
      {id:'R01',nombre:'Dev Backend',tipo:'trabajo',capacidad:4,tarifa:22000,asignado:5.5,pct_uso:138,sobreasignado:true},
      {id:'R02',nombre:'Dev Frontend',tipo:'trabajo',capacidad:3,tarifa:20000,asignado:3,pct_uso:100,sobreasignado:false},
      {id:'R03',nombre:'QA',tipo:'trabajo',capacidad:3,tarifa:15000,asignado:2.4,pct_uso:80,sobreasignado:false},
      {id:'R04',nombre:'UX',tipo:'trabajo',capacidad:2,tarifa:18000,asignado:1.2,pct_uso:60,sobreasignado:false},
      {id:'R05',nombre:'Arquitectura',tipo:'trabajo',capacidad:1,tarifa:32000,asignado:0.6,pct_uso:60,sobreasignado:false},
      {id:'R06',nombre:'Seguridad',tipo:'trabajo',capacidad:1,tarifa:30000,asignado:0.5,pct_uso:50,sobreasignado:false},
      {id:'R07',nombre:'Datos',tipo:'trabajo',capacidad:2,tarifa:19000,asignado:2.4,pct_uso:120,sobreasignado:true},
      {id:'R08',nombre:'Plataforma',tipo:'trabajo',capacidad:1,tarifa:24000,asignado:0.7,pct_uso:70,sobreasignado:false},
      {id:'R09',nombre:'Operaciones',tipo:'trabajo',capacidad:2,tarifa:14000,asignado:1.5,pct_uso:75,sobreasignado:false},
      {id:'R10',nombre:'Soporte',tipo:'trabajo',capacidad:2,tarifa:12000,asignado:1.0,pct_uso:50,sobreasignado:false},
      {id:'R11',nombre:'U07 Cambio',tipo:'trabajo',capacidad:1,tarifa:16000,asignado:0.8,pct_uso:80,sobreasignado:false},
      {id:'R12',nombre:'Marketing',tipo:'trabajo',capacidad:1,tarifa:13000,asignado:0.3,pct_uso:30,sobreasignado:false},
      {id:'R13',nombre:'Comité',tipo:'costo',capacidad:0,tarifa:0,asignado:0,pct_uso:0,sobreasignado:false},
      {id:'R14',nombre:'PLATAFORMA',tipo:'costo',capacidad:0,tarifa:0,asignado:0,pct_uso:0,sobreasignado:false},
      {id:'R15',nombre:'U02 Valor',tipo:'trabajo',capacidad:1,tarifa:21000,asignado:0.4,pct_uso:40,sobreasignado:false},
      {id:'R16',nombre:'U03 Portafolio',tipo:'trabajo',capacidad:1,tarifa:21000,asignado:0.7,pct_uso:70,sobreasignado:false},
      {id:'R17',nombre:'Terceros',tipo:'material',capacidad:0,tarifa:0,asignado:0,pct_uso:0,sobreasignado:false},
      {id:'R18',nombre:'Licencias',tipo:'material',capacidad:0,tarifa:0,asignado:0,pct_uso:0,sobreasignado:false}
    ];
    /* Histograma semanal (S1..S14): una serie por recurso de trabajo */
    var labels = []; for (var s = 1; s <= 14; s++) labels.push('S' + s);
    var series = recursos.filter(function (r) { return r.tipo === 'trabajo'; }).map(function (r) {
      var vals = [];
      for (var i = 0; i < labels.length; i++) {
        var base = r.capacidad * (0.55 + ((r.id.charCodeAt(2) + i * 7) % 50) / 100);
        if (r.sobreasignado) base = base * (1.15 + (i % 3) * 0.1);
        vals.push(Math.round(base * 10) / 10);
      }
      return { nombre: r.nombre, recurso: r.id, valores: vals };
    });

    var tareas = D.map(function (t) {
      return {
        id: t[0], wbs: t[1], nombre: t[2], nivel: (String(t[1]).split('.').length - 1),
        tipo: t[4], fase: t[5], duracion: t[6], inicio: t[7], fin: t[8],
        holgura: t[9], avance: t[10], es_critica: t[9] === 0, recurso: t[11],
        predecesoras: t[12]
      };
    });
    /* Recalcular la ruta crítica con el método de la cadena más larga
       (mismo resultado que daría el backend, útil para la demo). */
    var dependencias = [];
    tareas.forEach(function (t) {
      (t.predecesoras || []).forEach(function (p) {
        dependencias.push({from: p.id, to: t.id, tipo: p.tipo || 'FS', lag: num(p.lag, 0)});
      });
    });
    var fases = ['Inicio', 'Diseño', 'Construcción', 'Pruebas', 'Despliegue', 'Cierre'];
    var resumen_fases = fases.map(function (f) {
      var g = tareas.filter(function (t) { return t.fase === f; });
      if (!g.length) return null;
      var ini = g.map(function (t) { return t.inicio; }).sort()[0];
      var fin = g.map(function (t) { return t.fin; }).sort().pop();
      var av = g.reduce(function (a, t) { return a + num(t.avance); }, 0) / g.length;
      return {fase: f, inicio: ini, fin: fin, avance: Math.round(av * 100) / 100,
              critica: g.some(function (t) { return t.es_critica; })};
    }).filter(Boolean);

    return {
      proyecto: {nombre: 'Modernización del core bancario', codigo: 'PRY-003', moneda: 'RD$'},
      tareas: tareas,
      dependencias: dependencias,
      recursos: recursos,
      histograma: {labels: labels, series: series},
      resumen_fases: resumen_fases,
      lookahead: {semanas: labels.slice(0, 4), ppc: 0.78, compromisos: []},
      _ejemplo: true
    };
  }

  /* --------------------------------------------------------------------------
     Normalización de los datos del servicio.
     El backend real de v6.0 entrega, además del contrato acordado, estos
     detalles que aquí se aplanan para la vista:
       · avance en PORCENTAJE 0-100 (el contrato decía 0-1),
       · tareas de tipo "resumen" (las filas de la EDT),
       · predecesoras opcionales por tarea, con el arreglo global
         `dependencias` como fuente canónica.
     Se aceptan ambas convenciones para no romper si el servicio cambia.
     -------------------------------------------------------------------------- */
  function normalizarTarea(t) {
    var av = num(t.avance, 0);
    return {
      id: t.id,
      wbs: t.wbs || '',
      nombre: t.nombre || t.id,
      nivel: num(t.nivel, 0),
      tipo: String(t.tipo || 'tarea').toLowerCase(),
      fase: t.fase || '',
      duracion: num(t.duracion, 0),
      inicio: t.inicio || '',
      fin: t.fin || '',
      holgura: num(t.holgura, 0),
      /* El servicio devuelve 98.55 para 98,55 %: se normaliza a 0-1 */
      avance: av > 1.0001 ? av / 100 : av,
      es_critica: t.es_critica === true || t.es_critica === 1 || t.es_critica === 'S',
      recurso: t.recurso || '',
      predecesoras: t.predecesoras || [],
      inicio_tardio: t.inicio_tardio || '',
      fin_tardio: t.fin_tardio || '',
      holgura_libre: num(t.holgura_libre, 0),
      costo: num(t.costo, 0)
    };
  }

  /* Recorta el texto por palabra completa para no cortar a mitad de palabra */
  function recortar(txt, max) {
    var s = String(txt || '');
    if (s.length <= max) return s;
    var corte = s.slice(0, max - 1);
    var ultimoEspacio = corte.lastIndexOf(' ');
    if (ultimoEspacio > max * 0.55) corte = corte.slice(0, ultimoEspacio);
    return corte.replace(/[\s,;:.\-]+$/, '') + '…';
  }

  function esHito(t) { return String(t.tipo || '').toLowerCase() === 'hito'; }

  function normalizar(d) {
    var salida = {
      proyecto: d.proyecto || {},
      tareas: (d.tareas || []).map(normalizarTarea),
      dependencias: (d.dependencias || []).map(function (x) {
        return {from: x.from, to: x.to, tipo: String(x.tipo || 'FS').toUpperCase(), lag: num(x.lag, 0)};
      }),
      recursos: d.recursos || [],
      histograma: d.histograma || {labels: [], series: []},
      resumen_fases: d.resumen_fases || [],
      lookahead: d.lookahead || {semanas: [], ppc: 0, compromisos: []},
      hitos: d.hitos || [],
      kpis: d.kpis || {}
    };
    /* Si no llega el arreglo global, se deriva de las predecesoras */
    if (!salida.dependencias.length) {
      salida.tareas.forEach(function (t) {
        (t.predecesoras || []).forEach(function (p) {
          var pid = (typeof p === 'string') ? p : p.id;
          salida.dependencias.push({
            from: pid, to: t.id,
            tipo: String((p && p.tipo) || 'FS').toUpperCase(),
            lag: num(p && p.lag, 0)
          });
        });
      });
    }
    /* En el cronograma real las filas de RESUMEN (las fases y sus grupos de la
       EDT) llegan sin predecesoras, por lo que todas caerían en la capa 0.
       Se derivan de la jerarquía WBS: cada fila de resumen depende de sus
       hijos y cada hoja de su fila padre, de modo que el layout por capas
       reconstruye visualmente el árbol del cronograma. */
    salida = _jerarquiaWbs(salida);
    return salida;
  }

  function esResumenT(t) { return String(t.tipo || '').toLowerCase() === 'resumen'; }

  /* Nombre del tipo de fila en español para la interfaz */
  function etiquetaTipo(tipo) {
    return {tarea: 'Tarea', hito: 'Hito', resumen: 'Resumen', materia: 'Material'}
      [String(tipo || 'tarea').toLowerCase()] || String(tipo || 'Tarea');
  }

  function _profWbs(wbs) {
    if (!wbs) return 0;
    return String(wbs).split('.').filter(function (x) { return x !== ''; }).length;
  }

  function _padreWbs(wbs) {
    var p = String(wbs || '').split('.');
    p.pop();
    return p.join('.');
  }

  function _jerarquiaWbs(d) {
    var porWbs = {}, hijos = {};
    d.tareas.forEach(function (t) {
      if (t.wbs) porWbs[t.wbs] = t;
      hijos[t.id] = [];
    });
    var padreDe = {};
    d.tareas.forEach(function (t) {
      if (!t.wbs) return;
      var pw = _padreWbs(t.wbs);
      /* Se camina hacia arriba hasta la primera fila existente (algunas EDT
         omiten niveles intermedios). */
      while (pw && !porWbs[pw]) pw = _padreWbs(pw);
      if (pw && porWbs[pw] && porWbs[pw].id !== t.id) {
        padreDe[t.id] = porWbs[pw].id;
        hijos[porWbs[pw].id].push(t.id);
      }
    });

    var yaExiste = {};
    d.dependencias.forEach(function (x) { yaExiste[x.from + '>' + x.to] = true; });
    var nuevas = [];

    d.tareas.forEach(function (t) {
      /* Materialización: la fila de resumen comienza con su primer hijo y
         termina con su último hijo. */
      if (esResumenT(t) && hijos[t.id] && hijos[t.id].length) {
        var kids = hijos[t.id].slice().sort(function (a, b) {
          var ta = d.tareas.filter(function (x) { return x.id === a; })[0];
          var tb = d.tareas.filter(function (x) { return x.id === b; })[0];
          return _profWbs(ta && ta.wbs) - _profWbs(tb && tb.wbs) || String(ta && ta.wbs).localeCompare(String(tb && tb.wbs));
        });
        var primero = kids[0], ultimo = kids[kids.length - 1];
        if (!yaExiste[primero + '>' + t.id]) {
          nuevas.push({from: primero, to: t.id, tipo: 'FS', lag: 0, __wbs: true});
          yaExiste[primero + '>' + t.id] = true;
        }
        if (!yaExiste[ultimo + '>' + t.id]) {
          nuevas.push({from: ultimo, to: t.id, tipo: 'FF', lag: 0, __wbs: true});
          yaExiste[ultimo + '>' + t.id] = true;
        }
      }
      /* La hoja depende de su fila padre para situarse a su derecha */
      var pj = padreDe[t.id];
      if (pj && !yaExiste[pj + '>' + t.id]) {
        nuevas.push({from: pj, to: t.id, tipo: 'FS', lag: 0, __wbs: true});
        yaExiste[pj + '>' + t.id] = true;
      }
    });

    d.dependencias = d.dependencias.concat(nuevas);
    return d;
  }

  /* --------------------------------------------------------------------------
     Carga de datos
     -------------------------------------------------------------------------- */
  function cargar() {
    return UX42.fetchJSON('/api/cronograma').then(function (d) {
      if (!d || !d.tareas || !d.tareas.length) throw new Error('Respuesta sin tareas');
      state.esEjemplo = false;
      return normalizar(d);
    }).catch(function (e) {
      state.esEjemplo = true;
      if (window.console && console.warn) console.warn('[PLATAFORMA red] /api/cronograma no disponible:', e && e.message);
      return normalizar(datosEjemplo());
    });
  }

  /* --------------------------------------------------------------------------
     Layout por capas (camino más largo del DAG = nivel de precedencia)
     -------------------------------------------------------------------------- */
  function calcularCapas(tareas, deps) {
    var idx = {};
    tareas.forEach(function (t, i) { idx[t.id] = i; });
    var nivel = {};
    tareas.forEach(function (t) { nivel[t.id] = 0; });

    /* Relajación tipo Bellman-Ford (deps ≤ tareas², suficiente y estable) */
    var nIter = Math.min(tareas.length, 400);
    for (var it = 0; it < nIter; it++) {
      var cambio = false;
      for (var i = 0; i < deps.length; i++) {
        var d = deps[i];
        if (idx[d.from] === undefined || idx[d.to] === undefined) continue;
        if (nivel[d.to] < nivel[d.from] + 1) {
          nivel[d.to] = nivel[d.from] + 1;
          cambio = true;
        }
      }
      if (!cambio) break;
    }

    var maxNivel = 0;
    tareas.forEach(function (t) { if (nivel[t.id] > maxNivel) maxNivel = nivel[t.id]; });
    var capas = [];
    for (var c = 0; c <= maxNivel; c++) capas.push([]);
    tareas.forEach(function (t) { capas[nivel[t.id]].push(t); });

    /* Reducción de cruces: ordenar cada capa por la media del índice de sus
       predecesoras (baricentro) durante varias pasadas de barrido. */
    var orden = {};
    capas.forEach(function (capa) {
      capa.sort(function (a, b) { return String(a.wbs || a.id).localeCompare(String(b.wbs || b.id), 'es'); });
      capa.forEach(function (t, i) { orden[t.id] = i; });
    });
    var preds = {}, sucs = {};
    tareas.forEach(function (t) { preds[t.id] = []; sucs[t.id] = []; });
    deps.forEach(function (d) {
      if (preds[d.to] && sucs[d.from]) { preds[d.to].push(d.from); sucs[d.from].push(d.to); }
    });

    for (var paso = 0; paso < 6; paso++) {
      var hacia = paso % 2 === 0;
      for (var ci = hacia ? 1 : capas.length - 2;
           hacia ? ci < capas.length : ci >= 0;
           ci += hacia ? 1 : -1) {
        if (ci < 0 || ci >= capas.length) continue;
        var capa = capas[ci].slice();
        capa.sort(function (a, b) {
          var ma = baricentro(a, hacia ? preds : sucs, orden);
          var mb = baricentro(b, hacia ? preds : sucs, orden);
          if (ma === mb) return orden[a.id] - orden[b.id];
          return ma - mb;
        });
        capas[ci] = capa;
        capa.forEach(function (t, i) { orden[t.id] = i; });
      }
    }
    return {capas: capas, nivel: nivel, preds: preds, sucs: sucs};
  }

  function baricentro(t, mapa, orden) {
    var lista = mapa[t.id] || [];
    if (!lista.length) return orden[t.id] || 0;
    var s = 0;
    for (var i = 0; i < lista.length; i++) s += orden[lista[i]] === undefined ? 0 : orden[lista[i]];
    return s / lista.length;
  }

  /* --------------------------------------------------------------------------
     Geometría de los nodos y del lienzo
     -------------------------------------------------------------------------- */
  function altoDe(t) { return esHito(t) ? ALTO_HITO : ALTO_NODO; }

  /* Cada capa del layout puede partirse en varias columnas para no dejar la
     red interminablemente alta: con 96 tareas un único carril por capa
     produce un lienzo de 5.000 px de alto. Las columnas se recorren de
     izquierda a derecha en «serpentina», de modo que las aristas de una
     capa a la siguiente siguen apuntando hacia la derecha y no se cruzan de
     lado a lado. */
  var ALTO_MAX_COLUMNA = 1080;

  function partirCapas(capas) {
    var columnas = [];
    capas.forEach(function (capa, ci) {
      var trozos = [];
      var actual = [];
      var alto = 0;
      capa.forEach(function (t) {
        var h = altoDe(t) + GAP_Y;
        if (actual.length && alto + h > ALTO_MAX_COLUMNA) {
          trozos.push(actual); actual = []; alto = 0;
        }
        actual.push(t); alto += h;
      });
      if (actual.length) trozos.push(actual);
      trozos.forEach(function (troz, ti) {
        columnas.push({tareas: troz, capa: ci, sub: ti, nSub: trozos.length});
      });
    });
    /* Serpentina: las capas pares de arriba a abajo, las impares al revés */
    return columnas.map(function (col) {
      var sueltas = col.tareas.map(function (t) {
        var copia = {};
        for (var k in t) { if (Object.prototype.hasOwnProperty.call(t, k)) copia[k] = t[k]; }
        copia.__capa = col.capa; copia.__col = col.nCol;
        return copia;
      });
      return sueltas;
    });
  }

  function construirGeometria() {
    var columnas = partirCapas(state.capas);
    var pos = {};
    var x = PAD;
    var idxCol = 0;
    columnas.forEach(function (col) {
      var alto = 0;
      col.forEach(function (t) { alto += altoDe(t) + GAP_Y; });
      alto = Math.max(0, alto - GAP_Y);
      var y = PAD;
      col.forEach(function (t) {
        var h = altoDe(t);
        pos[t.id] = {x: x, y: y, w: ANCHO_NODO, h: h, capa: t.__capa, col: idxCol};
        y += h + GAP_Y;
      });
      x += ANCHO_NODO + GAP_X;
      idxCol++;
    });
    var altoMax = PAD * 2;
    for (var k in pos) {
      if (Object.prototype.hasOwnProperty.call(pos, k)) altoMax = Math.max(altoMax, pos[k].y + pos[k].h + PAD);
    }
    state.pos = pos;
    state.nColumnas = columnas.length;
    state.bbox = {
      w: Math.max(PAD * 2 + ANCHO_NODO, x - GAP_X + PAD),
      h: altoMax
    };
  }

  /* Ajuste inicial: se encuadra el inicio de la red a una escala legible en
     lugar de «todo el grafo» (con 46 capas el encuadre completo dejaría el
     texto a un 13 %, ilegible). «Ajustar todo» sí muestra la red completa. */
  function ajustarVista(completo) {
    var lienzo = $('#rd-lienzo');
    var w = lienzo.clientWidth || 900;
    var h = lienzo.clientHeight || 520;
    if (completo) {
      var escalaTodo = Math.min(w / (state.bbox.w || 1), h / (state.bbox.h || 1), 1.35);
      escalaTodo = Math.max(escalaTodo, 0.04);
      var vw0 = w / escalaTodo, vh0 = h / escalaTodo;
      state.view = {x: (state.bbox.w - vw0) / 2, y: (state.bbox.h - vh0) / 2, w: vw0, h: vh0};
    } else {
      /* Encuadre legible: ~3 columnas de ancho y el alto útil del lienzo,
         centrado verticalmente sobre la primera columna del grafo. */
      var anchoVis = Math.min(state.bbox.w, (ANCHO_NODO + GAP_X) * 3.2);
      var altoVis = Math.min(state.bbox.h, anchoVis * (h / w));
      var centroY = state.bbox.h / 2;
      var minY = 0;
      for (var kk in state.pos) {
        if (Object.prototype.hasOwnProperty.call(state.pos, kk) && state.pos[kk].col === 0) {
          var r = state.pos[kk];
          minY = Math.max(minY, r.y + r.h);
        }
      }
      centroY = minY ? minY / 2 : state.bbox.h / 2;
      state.view = {x: 0, y: Math.max(0, centroY - altoVis / 2), w: anchoVis, h: altoVis};
    }
    aplicarViewBox();
  }

  function aplicarViewBox() {
    var svg = $('#rd-svg');
    var v = state.view;
    svg.setAttribute('viewBox', [v.x.toFixed(2), v.y.toFixed(2), v.w.toFixed(2), v.h.toFixed(2)].join(' '));
    /* La escala se usa para compensar el grosor de trazos, no para el texto
       (el texto se agrupa en <g> y escala con el lienzo, como en un plano). */
    var escala = (($('#rd-lienzo').clientWidth || 900) / (v.w || 1));
    svg.style.setProperty('--rd-zoom', escala.toFixed(3));
    actualizarZoomEstado(escala);
  }

  function actualizarZoomEstado(escala) {
    var pie = $('#rd-pie');
    if (!pie) return;
    pie.setAttribute('data-zoom', (escala * 100).toFixed(0) + '%');
    pintarPie();
  }

  /* --------------------------------------------------------------------------
     Render del SVG
     -------------------------------------------------------------------------- */
  function render() {
    var svg = $('#rd-svg');
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var defs = el('defs');

    function marcador(id, color) {
      var mk = el('marker', {
        id: id, viewBox: '0 0 10 10', refX: '9', refY: '5',
        markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse',
        markerUnits: 'strokeWidth'
      });
      mk.appendChild(el('path', {d: 'M 0 0 L 10 5 L 0 10 z', fill: color}));
      return mk;
    }
    defs.appendChild(marcador('rd-flecha', '#7c8ba1'));
    defs.appendChild(marcador('rd-flecha-crit', '#D9041A'));
    defs.appendChild(marcador('rd-flecha-sel', '#00529B'));
    svg.appendChild(defs);

    var gAristas = el('g', {class: 'rd-aristas'});
    var gNodos = el('g', {class: 'rd-nodos'});
    var gEtq = el('g', {class: 'rd-etiquetas'});
    svg.appendChild(gAristas);
    svg.appendChild(gNodos);
    svg.appendChild(gEtq);

    var visibles = {};
    state.tareas.forEach(function (t) { visibles[t.id] = true; });

    /* --- Aristas ---------------------------------------------------------
       Tres recorridos según la relación, para que el grafo se lea limpio:
       · hacia adelante (a la izquierda de b): codo ortogonal normal;
       · lazo WBS (fila de resumen -> sus hijos): se dibuja sin flecha, como
         una llave de agrupación, porque no es una precedencia real;
       · hacia atrás: curva corta por arriba.                          */
    state.dependenciasVisibles = [];
    (state.datos.dependencias || []).forEach(function (d) {
      var a = state.pos[d.from], b = state.pos[d.to];
      if (!a || !b) return;
      var tipo = (d.tipo || 'FS').toUpperCase();
      /* El lazo de jerarquía se distingue: viene marcado con __wbs */
      var lazoWbs = !!d.__wbs;
      if (state.tipoFiltro === 'FS' && tipo !== 'FS') return;
      if (state.tipoFiltro === 'distintas' && tipo === 'FS') return;

      var x1 = a.x + a.w, y1 = a.y + a.h / 2;
      var x2 = b.x, y2 = b.y + b.h / 2;
      var critica = esCritica(d.from) && esCritica(d.to) && !lazoWbs;
      var ruta;
      if (lazoWbs) {
        /* Llave vertical pegada al borde izquierdo del hijo */
        var xl = x1 + 9;
        ruta = 'M ' + x1 + ' ' + y1 + ' H ' + xl + ' V ' + y2 + ' H ' + (x2 - 1);
      } else if (x2 > x1) {
        var xm = x1 + (x2 - x1) / 2;
        ruta = 'M ' + x1 + ' ' + y1 + ' H ' + xm + ' V ' + y2 + ' H ' + (x2 - 1);
      } else {
        var yy = Math.min(a.y, b.y) - 20;
        var xr = Math.max(x1, x2 + b.w) + 14;
        ruta = 'M ' + x1 + ' ' + y1 + ' C ' + xr + ' ' + y1 + ', ' + (x2 - 16) + ' ' + yy + ', ' + (x2 - 1) + ' ' + y2;
      }
      var clase = 'arista' + (critica ? ' crit' : '') + (lazoWbs ? ' wbs' : '');
      var p = el('path', {
        d: ruta, class: clase,
        'marker-end': lazoWbs ? '' : 'url(#' + (critica ? 'rd-flecha-crit' : 'rd-flecha') + ')',
        'data-el': 'arista'
      });
      p.setAttribute('data-from', idAttr(d.from));
      p.setAttribute('data-to', idAttr(d.to));
      if (lazoWbs) p.setAttribute('data-wbs', '1');
      gAristas.appendChild(p);
      state.dependenciasVisibles.push(p);

      /* Etiqueta del tipo solo cuando no es FS y la arista es corta */
      if (tipo !== 'FS' && !lazoWbs && x2 > x1) {
        var texto = tipo + (num(d.lag, 0) ? (d.lag > 0 ? '+' : '') + d.lag : '');
        var mx = x1 + (x2 - x1) / 2;
        var my = (y1 + y2) / 2;
        var wEtq = texto.length * 5 + 8;
        var g = el('g', {class: 'etq-g', 'data-el': 'etq'});
        g.appendChild(el('rect', {x: mx - wEtq / 2, y: my - 14, width: wEtq, height: 11, rx: 3, class: 'etq-fondo'}));
        g.appendChild(el('text', {x: mx, y: my - 5.5, class: 'etq', 'text-anchor': 'middle'}, texto));
        gEtq.appendChild(g);
      }
    });

    /* --- Nodos --- */
    state.tareas.forEach(function (t) {
      var p = state.pos[t.id];
      if (!p) return;
      var crit = esCritica(t.id);
      var g = el('g', {
        class: 'nodo' + (crit ? ' crit' : '') + (t.tipo === 'hito' ? ' hito' : ''),
        transform: 'translate(' + p.x + ',' + p.y + ')',
        tabindex: '0', role: 'button',
        'aria-label': (t.wbs ? t.wbs + ' ' : '') + t.nombre + (crit ? ' (crítica)' : '')
      });
      g.setAttribute('data-id', idAttr(t.id));

      if (t.tipo === 'hito') {
        /* Rombo */
        var cx = p.w / 2, cy = p.h / 2, r = Math.min(p.w / 2.6, p.h / 1.8);
        g.appendChild(el('path', {
          class: 'rombo',
          d: 'M ' + cx + ' ' + (cy - r) + ' L ' + (cx + r) + ' ' + cy + ' L ' + cx + ' ' + (cy + r) + ' L ' + (cx - r) + ' ' + cy + ' Z'
        }));
        var nombre = recortar(t.nombre, 24);
        g.appendChild(el('text', {x: cx, y: cy + 3, class: 'nom', 'text-anchor': 'middle'}, nombre));
        g.appendChild(el('title', {}, t.nombre + ' — hito ' + t.fin));
      } else {
        g.appendChild(el('rect', {class: 'caja', width: p.w, height: p.h, rx: 8}));
        /* La cabecera del nodo identifica la fila de la EDT: WBS + tipo.
           Se evita repetir «resumen» en las filas de agrupación que ya se
           reconocen por su nombre. */
        var marca = esResumenT(t) ? 'EDT' : (esHito(t) ? 'HITO' : '');
        var wbs = t.wbs ? t.wbs : '';
        g.appendChild(el('text', {x: 9, y: 15, class: 'wbs'}, wbs + (marca ? '  ·  ' + marca : '')));
        var nom = recortar(t.nombre, 27);
        g.appendChild(el('text', {x: 9, y: 29, class: 'nom'}, nom));
        /* Nombre completo en el tooltip nativo del navegador */
        g.appendChild(el('title', {}, (t.wbs ? t.wbs + ' — ' : '') + t.nombre
          + ' · ' + num(t.duracion, 0) + ' d · avance ' + Math.round(num(t.avance) * 100) + '%'));
        g.appendChild(el('text', {x: 9, y: 41, class: 'dur'}, num(t.duracion, 0) + ' d'));
        g.appendChild(el('text', {x: p.w - 9, y: 41, class: 'av', 'text-anchor': 'end'},
          Math.round(num(t.avance) * 100) + '%'));
        /* Barra de avance */
        var bw = p.w - 18;
        g.appendChild(el('rect', {class: 'barra-fondo', x: 9, y: p.h - 10, width: bw, height: 4, rx: 2}));
        var pctAv = Math.max(0, Math.min(1, num(t.avance)));
        if (pctAv > 0) {
          g.appendChild(el('rect', {class: 'barra', x: 9, y: p.h - 10, width: bw * pctAv, height: 4, rx: 2}));
        }
      }

      g.addEventListener('click', function (ev) {
        ev.stopPropagation();
        seleccionar(t.id);
      });
      g.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); seleccionar(t.id); }
      });
      gNodos.appendChild(g);
    });

    /* Conteo para verificación en consola */
    window.APP_RED = {
      nodos: state.tareas.length,
      aristas: state.dependenciasVisibles.length,
      criticos: state.tareas.filter(function (t) { return esCritica(t.id); }).length,
      zoom: function () { return (($('#rd-svg').getAttribute('viewBox')) || ''); },
      layout: function () {
        return {
          capas: state.capas.map(function (c) {
            return c.map(function (t) { return t.wbs || t.id; });
          }),
          nColumnas: state.nColumnas,
          bbox: state.bbox,
          pos: state.pos
        };
      },
      estado: state
    };
  }

  function esCritica(id) {
    var t = state.porId[id];
    if (!t) return false;
    if (t.es_critica === true || t.es_critica === 1 || t.es_critica === 'S' || t.es_critica === 'si') return true;
    return num(t.holgura, 999) <= 0;
  }

  /* --------------------------------------------------------------------------
     Filtro por fase
     -------------------------------------------------------------------------- */
  function aplicarFase() {
    var fase = state.fase;
    if (!fase) {
      state.tareas = state.datos.tareas.slice();
    } else {
      state.tareas = state.datos.tareas.filter(function (t) { return t.fase === fase; });
    }
    /* Conserva las dependencias solo entre tareas visibles */
    var ids = {};
    state.tareas.forEach(function (t) { ids[t.id] = true; });
    state.datosDeps = (state.datos.dependencias || []).filter(function (d) {
      return ids[d.from] && ids[d.to];
    });
    /* Si el backend no trae dependencias, se derivan de predecesoras */
    if (!state.datosDeps.length) {
      var deps = [];
      state.tareas.forEach(function (t) {
        (t.predecesoras || []).forEach(function (p) {
          if (ids[p.id]) deps.push({from: p.id, to: t.id, tipo: p.tipo || 'FS', lag: num(p.lag, 0)});
        });
      });
      state.datosDeps = deps;
    }
    var geo = calcularCapas(state.tareas, state.datosDeps);
    state.capas = geo.capas;
    state.preds = geo.preds;
    state.sucs = geo.sucs;
    construirGeometria();
    state.datos.dependencias = state.datosDeps;
    if (state.soloCritica) {
      /* Tras cambiar de fase se sale del filtro crítico para no dejar vacío */
      state.soloCritica = false;
      $('#rd-btn-critica').setAttribute('aria-pressed', 'false');
    }
    render();
    ajustarVista();
    pintarKpis();
  }

  /* --------------------------------------------------------------------------
     Selección de un nodo: resalta predecesoras y sucesoras + panel lateral
     -------------------------------------------------------------------------- */
  function seleccionar(id) {
    state.sel = id;
    pintarSeleccion();
    pintarPanel(id);
  }

  function pintarSeleccion() {
    var id = state.sel;
    var nodos = document.querySelectorAll('#rd-svg .nodo');
    var aristas = document.querySelectorAll('#rd-svg .arista');
    if (!id) {
      nodos.forEach(function (n) { n.classList.remove('dim', 'sel'); });
      aristas.forEach(function (a) { a.classList.remove('dim', 'sel'); });
      $('#rd-sel-mod').textContent = '';
      return;
    }
    var vecinos = {};
    vecinos[id] = 'sel';
    (state.preds[id] || []).forEach(function (p) { vecinos[p] = 'pred'; });
    (state.sucs[id] || []).forEach(function (s) { vecinos[s] = 'suc'; });

    nodos.forEach(function (n) {
      var nid = n.getAttribute('data-id');
      var clase = vecinos[nid];
      n.classList.toggle('sel', clase === 'sel');
      n.classList.toggle('dim', !clase);
    });
    aristas.forEach(function (a) {
      var f = a.getAttribute('data-from'), t = a.getAttribute('data-to');
      var tocada = (f === id || t === id);
      a.classList.toggle('sel', tocada);
      a.classList.toggle('dim', !tocada);
    });
    var t = state.porId[id];
    $('#rd-sel-mod').textContent = t ? ('WBS ' + (t.wbs || '—')) : '';
  }

  function pintarPanel(id) {
    var panel = $('#rd-panel');
    var t = state.porId[id];
    if (!t) { panel.innerHTML = ''; return; }
    var crit = esCritica(id);
    var preds = state.preds[id] || [];
    var sucs = state.sucs[id] || [];

    function fila(k, v, mono) {
      return '<div class="rd-campo"><span class="k">' + esc(k) + '</span><span class="v' + (mono ? ' mono' : '') + '">' + v + '</span></div>';
    }
    function enlaces(lista, vacio) {
      if (!lista.length) return '<div class="rd-sin">' + esc(vacio) + '</div>';
      return '<div class="rd-enlaces">' + lista.map(function (tid) {
        var o = state.porId[tid];
        var lbl = o ? ((o.wbs ? o.wbs + ' · ' : '') + o.nombre) : tid;
        return '<button type="button" class="rd-enlace' + (esCritica(tid) ? ' crit' : '') + '" data-goto="' + esc(idAttr(tid)) + '">'
          + '<b>' + esc(tid) + '</b>' + esc(lbl) + '</button>';
      }).join('') + '</div>';
    }

    var avance = Math.round(num(t.avance) * 100);
    var html = '';
    html += '<div style="margin-bottom:10px">'
      + '<div style="font-size:13px;font-weight:800;line-height:1.3">' + esc(t.nombre) + '</div>'
      + '<div style="margin-top:5px">'
      + '<span class="rd-chip' + (crit ? ' rojo' : '') + '">' + (crit ? '◆ Crítica' : 'No crítica') + '</span> '
      + '<span class="rd-chip">' + esc(etiquetaTipo(t.tipo)) + '</span> '
      + (esResumenT(t) ? '<span class="rd-chip morado">Fila de la EDT</span> ' : '')
      + '<span class="rd-chip morado">' + esc(t.fase || '—') + '</span>'
      + '</div></div>';
    html += fila('Holgura total', num(t.holgura, 0) + ' días');
    html += fila('Duración', num(t.duracion, 0) + ' días');
    html += fila('Inicio', fecha(t.inicio));
    html += fila('Fin', fecha(t.fin));
    html += fila('Avance', avance + '%');
    html += fila('Recurso', esc(t.recurso || '—'));
    html += fila('Predecesoras', String(preds.length));
    html += fila('Sucesoras', String(sucs.length));
    if (Array.isArray(t.predecesoras) && t.predecesoras.length) {
      html += '<h4>Tipo de dependencia de entrada</h4><div class="rd-enlaces">'
        + t.predecesoras.map(function (p) {
          return '<div class="rd-enlace" style="cursor:default">' + esc(p.id) + ' · '
            + esc((p.tipo || 'FS').toUpperCase()) + ' · lag ' + num(p.lag, 0) + ' d</div>';
        }).join('') + '</div>';
    }
    html += '<h4>Predecesoras (' + preds.length + ')</h4>' + enlaces(preds, 'Sin predecesoras: es el inicio del grafo.');
    html += '<h4>Sucesoras (' + sucs.length + ')</h4>' + enlaces(sucs, 'Sin sucesoras: es el final del grafo.');
    panel.innerHTML = html;

    panel.querySelectorAll('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function () { seleccionar(b.getAttribute('data-goto')); centrarEn(b.getAttribute('data-goto')); });
    });
  }

  function centrarEn(id) {
    var p = state.pos[id];
    if (!p) return;
    state.view.x = p.x + p.w / 2 - state.view.w / 2;
    state.view.y = p.y + p.h / 2 - state.view.h / 2;
    aplicarViewBox();
  }

  /* --------------------------------------------------------------------------
     Filtro «Ruta crítica»
     -------------------------------------------------------------------------- */
  function alternarCritica() {
    state.soloCritica = !state.soloCritica;
    var b = $('#rd-btn-critica');
    b.setAttribute('aria-pressed', state.soloCritica ? 'true' : 'false');
    b.innerHTML = state.soloCritica ? '◆ Ver todas' : '◆ Ruta crítica';
    aplicarFiltroCritico();
  }

  function aplicarFiltroCritico() {
    var solo = state.soloCritica;
    var nodos = document.querySelectorAll('#rd-svg .nodo');
    nodos.forEach(function (n) {
      var id = n.getAttribute('data-id');
      var vis = !solo || esCritica(id);
      n.classList.toggle('oculto', !vis);
    });
    var aristas = document.querySelectorAll('#rd-svg .arista');
    aristas.forEach(function (a) {
      var f = a.getAttribute('data-from'), t = a.getAttribute('data-to');
      var vis = !solo || (esCritica(f) && esCritica(t));
      a.classList.toggle('oculta', !vis);
    });
    var etqs = document.querySelectorAll('#rd-svg .etq-g');
    etqs.forEach(function (g) { g.style.display = solo ? 'none' : ''; });

    var visN = solo ? state.tareas.filter(function (t) { return esCritica(t.id); }).length : state.tareas.length;
    var visA = solo ? Array.prototype.filter.call(aristas, function (a) { return !a.classList.contains('oculta'); }).length
                    : aristas.length;
    window.APP_RED.visibles = {nodos: visN, aristas: visA, soloCritica: solo};
    pintarPie();
  }

  /* --------------------------------------------------------------------------
     Zoom (rueda) y pan (arrastre) modificando el viewBox
     -------------------------------------------------------------------------- */
  function engancharZoomPan() {
    var lienzo = $('#rd-lienzo');
    var arrastrando = false, movido = false;
    var inicio = null;

    lienzo.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var rect = lienzo.getBoundingClientRect();
      var pixels = lienzo.clientWidth || 1;
      var escala = pixels / (state.view.w || 1);
      var vx = state.view.x + (ev.clientX - rect.left) / escala;
      var vy = state.view.y + (ev.clientY - rect.top) / escala;
      var factor = ev.deltaY > 0 ? 1.12 : 1 / 1.12;
      var nw = state.view.w * factor;
      /* Límites de zoom expresados en ESCALA real (px de pantalla por unidad
         del grafo), no en ancho del viewBox: así el tope funciona igual sea
         cual sea el encuadre de partida. Rango 6 % a 1000 %. */
      var escalaNueva = pixels / nw;
      var minEscala = 0.06, maxEscala = 10;
      if (escalaNueva < minEscala || escalaNueva > maxEscala) return;
      state.view.w = nw;
      state.view.h = state.view.h * factor;
      state.view.x = vx - (vx - state.view.x) * factor;
      state.view.y = vy - (vy - state.view.y) * factor;
      aplicarViewBox();
    }, {passive: false});

    lienzo.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      arrastrando = true;
      movido = false;
      inicio = {
        x: ev.clientX, y: ev.clientY,
        vx: state.view.x, vy: state.view.y
      };
      lienzo.classList.add('arrastrando');
      if (lienzo.setPointerCapture) { try { lienzo.setPointerCapture(ev.pointerId); } catch (e) {} }
    });

    lienzo.addEventListener('pointermove', function (ev) {
      if (!arrastrando) return;
      var escala = (lienzo.clientWidth || 1) / (state.view.w || 1);
      var dx = (ev.clientX - inicio.x) / escala;
      var dy = (ev.clientY - inicio.y) / escala;
      if (Math.abs(ev.clientX - inicio.x) + Math.abs(ev.clientY - inicio.y) > 3) movido = true;
      state.view.x = inicio.vx - dx;
      state.view.y = inicio.vy - dy;
      aplicarViewBox();
    });

    function soltar(ev) {
      if (!arrastrando) return;
      arrastrando = false;
      lienzo.classList.remove('arrastrando');
      if (!movido) {
        /* Clic en el fondo: limpia la selección (no si fue sobre un nodo) */
        if (ev.target === lienzo || ev.target.tagName === 'svg' || ev.target.classList.contains('rd-aristas')) {
          seleccionar(null);
        }
      }
    }
    lienzo.addEventListener('pointerup', soltar);
    lienzo.addEventListener('pointercancel', soltar);

    /* Teclado: + / - / 0 para zoom, flechas para desplazar */
    lienzo.addEventListener('keydown', function (ev) {
      var paso = state.view.w * 0.12;
      var f = 1.15;
      switch (ev.key) {
        case '+': case '=': state.view.w /= f; state.view.h /= f; break;
        case '-': case '_': state.view.w *= f; state.view.h *= f; break;
        case '0': ajustarVista(); ev.preventDefault(); return;
        case 'ArrowLeft': state.view.x -= paso; break;
        case 'ArrowRight': state.view.x += paso; break;
        case 'ArrowUp': state.view.y -= paso; break;
        case 'ArrowDown': state.view.y += paso; break;
        default: return;
      }
      ev.preventDefault();
      aplicarViewBox();
    });

    window.addEventListener('resize', function () {
      /* Mantiene el encuadre: solo reajusta la escala del viewBox al contenedor */
      aplicarViewBox();
    });
  }

  /* --------------------------------------------------------------------------
     KPIs y pie
     -------------------------------------------------------------------------- */
  function pintarKpis() {
    var t = state.tareas;
    var total = t.length;
    var criticas = t.filter(function (x) { return esCritica(x.id); }).length;
    var hitos = t.filter(function (x) { return x.tipo === 'hito'; }).length;
    var sumaDur = t.reduce(function (a, x) { return a + num(x.duracion, 0); }, 0);
    var avance = total ? Math.round(t.reduce(function (a, x) { return a + num(x.avance); }, 0) / total * 100) : 0;
    var p = state.datos.proyecto || {};
    var html = ''
      + '<div class="rd-kpi"><div class="v">' + total + '</div><div class="l">Tareas</div></div>'
      + '<div class="rd-kpi k-crit"><div class="v">' + criticas + '</div><div class="l">En ruta crítica</div></div>'
      + '<div class="rd-kpi k-hito"><div class="v">' + hitos + '</div><div class="l">Hitos</div></div>'
      + '<div class="rd-kpi"><div class="v">' + (state.nColumnas || state.capas.length) + '</div><div class="l">Columnas del layout</div></div>'
      + '<div class="rd-kpi"><div class="v">' + sumaDur + ' d</div><div class="l">Duración sumada</div></div>'
      + '<div class="rd-kpi"><div class="v">' + avance + '%</div><div class="l">Avance medio</div></div>';
    $('#rd-kpis').innerHTML = html;

    $('#rd-titulo').textContent = 'Red de precedencias (PERT)' + (p.nombre ? ' — ' + p.nombre : '');
    $('#rd-sub').textContent = [
      p.codigo ? 'Proyecto ' + p.codigo : '',
      state.esEjemplo ? '⚠ Datos de ejemplo embebidos (el endpoint /api/cronograma aún no responde)' : 'Fuente: GET /api/cronograma',
      total + ' tareas · ' + (state.datos.dependencias || []).length + ' dependencias'
    ].filter(Boolean).join(' · ');
  }

  function pintarPie() {
    var pie = $('#rd-pie');
    var zoom = pie.getAttribute('data-zoom') || '100%';
    var vis = window.APP_RED && window.APP_RED.visibles ? window.APP_RED.visibles : null;
    var nodos = vis ? vis.nodos : state.tareas.length;
    var aristas = vis ? vis.aristas : (state.dependenciasVisibles || []).length;
    pie.innerHTML = 'Nodos visibles: <b>' + nodos + '</b> · Aristas visibles: <b>' + aristas + '</b>'
      + ' · Nivel de zoom: <b>' + esc(zoom) + '</b>'
      + (state.soloCritica ? ' · <b style="color:var(--ban-4)">Filtro ruta crítica activo</b>' : '');
  }

  function pintarSelectorFases() {
    var sel = $('#rd-fase');
    var fases = [];
    (state.datos.resumen_fases || []).forEach(function (f) { if (f && f.fase) fases.push(f.fase); });
    if (!fases.length) {
      state.datos.tareas.forEach(function (t) { if (t.fase && fases.indexOf(t.fase) === -1) fases.push(t.fase); });
    }
    var total = state.datos.tareas.length;
    var html = '<option value="">Todas las fases (' + total + ' tareas)</option>';
    fases.forEach(function (f) {
      var n = state.datos.tareas.filter(function (t) { return t.fase === f; }).length;
      html += '<option value="' + esc(f) + '">' + esc(f) + ' (' + n + ')</option>';
    });
    sel.innerHTML = html;
    /* La exigencia de elegir fase aparece solo con redes grandes */
    if (total > UMBRAL_FASE) {
      var primera = fases[0];
      if (primera) { sel.value = primera; state.fase = primera; }
      $('#rd-cab-lienzo').textContent = 'Grafo de precedencias — vista por fase (' + total + ' tareas en total)';
    }
  }

  /* --------------------------------------------------------------------------
     Arranque
     -------------------------------------------------------------------------- */
  function iniciar() {
    UX42.cargando($('#rd-panel'), 'Cargando cronograma…');
    cargar().then(function (d) {
      state.datos = d;
      state.porId = {};
      d.tareas.forEach(function (t) { state.porId[t.id] = t; });

      /* Dependencias: se usa el arreglo del backend; si falta, se derivan */
      if (!d.dependencias || !d.dependencias.length) {
        var deps = [];
        d.tareas.forEach(function (t) {
          (t.predecesoras || []).forEach(function (p) {
            deps.push({from: p.id, to: t.id, tipo: p.tipo || 'FS', lag: num(p.lag, 0)});
          });
        });
        d.dependencias = deps;
      }

      pintarSelectorFases();
      aplicarFase();
      engancharZoomPan();
      pintarPanelVacio();

      $('#rd-btn-critica').addEventListener('click', alternarCritica);
      $('#rd-btn-ajustar').addEventListener('click', function () {
        /* Alterna entre «todo el grafo» y «encuadre legible» */
        var completo = this.getAttribute('data-completo') !== '1';
        this.setAttribute('data-completo', completo ? '1' : '0');
        this.innerHTML = completo ? '⤢ Ver inicio' : '⤢ Ver todo';
        ajustarVista(completo);
      });
      $('#rd-btn-limpiar').addEventListener('click', function () {
        seleccionar(null);
        if (state.soloCritica) alternarCritica();
      });
      $('#rd-fase').addEventListener('change', function () {
        state.fase = this.value;
        aplicarFase();
        seleccionar(null);
        pintarPanelVacio();
      });
      $('#rd-tipo').addEventListener('change', function () {
        state.tipoFiltro = this.value;
        render();
        aplicarFiltroCritico();
        pintarSeleccion();
      });
    }).catch(function (e) {
      UX42.error($('#rd-panel'), 'No se pudo construir la red',
        'Revise la consola del navegador. ' + (e && e.message ? e.message : ''));
      if (window.console && console.error) console.error('[PLATAFORMA red]', e);
    });
  }

  function pintarPanelVacio() {
    $('#rd-sel-mod').textContent = '';
    $('#rd-panel').innerHTML = '<div class="rd-panel-vacio"><span class="ico">◆</span>'
      + 'Haga clic en cualquier nodo del grafo para ver su holgura, fechas, predecesoras y sucesoras.</div>';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
