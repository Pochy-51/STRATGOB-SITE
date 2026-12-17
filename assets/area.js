/* Módulo de área — Plataforma PGE V6.1.
 *
 * Fija dos cosas en TODAS las interfaces:
 *
 *  1. El menú lateral no cambia al navegar. Si el usuario eligió la pestaña
 *     «Gestión Proyectos», el riel sigue mostrando el menú de Gestión aunque
 *     abra una vista que también existe en el menú general (Portafolio,
 *     Riesgos…). El área sólo cambia si se pulsa la otra pestaña.
 *  2. La barra de pestañas queda fijada arriba, debajo de la barra superior,
 *     en cualquier vista del producto.
 *
 * Además inyecta un botón «Volver» en la barra superior de cada interfaz.
 *
 * Se carga después de shell.js y antes de gestion.js.
 */
(function (window, document) {
  'use strict';
  if (window.APP_AREA) return;

  var CLAVE_AREA = 'gestion.area';
  var BASE = '/';

  /* ------------------------------------------------------------------ */
  /* Menú del área de Gestión Proyectos                                  */
  /* ------------------------------------------------------------------ */
  var MENU_GESTION = [
    {
      grupo: 'Proyectos y entrega',
      items: [
        { t: 'Tablero del área', u: BASE + 'gestion/inicio.html', i: '📋', key: 'tablero' },
        { t: 'Proyectos', tk: 'nav.proyectos', u: BASE + 'gestion/proyectos.html', i: '📚', key: 'proyectos' },
        { t: 'Métricas ágiles', tk: 'nav.agileB7', u: BASE + 'gestion/agile', i: '🏃', key: 'agile' },
        { t: 'Backlog ágil', u: BASE + 'gestion/agile_backlog.html', i: '🗂️', key: 'agile_backlog' },
        { t: 'SAFe · PI Planning', u: BASE + 'gestion/safe_pi.html', i: '🚂', key: 'safe_pi' }
      ]
    },
    {
      grupo: 'Gobierno del proyecto',
      items: [
        { t: 'Riesgos', u: BASE + 'riesgos.html', i: '🛡️', key: 'riesgos' },
        { t: 'Issues', u: BASE + 'issues.html', i: '⚙️', key: 'issues' },
        { t: 'RAID log', u: BASE + 'gestion/raid.html', i: '🗂️', key: 'raid' },
        { t: 'Cambios (RFC)', u: BASE + 'cambios.html', i: '🔀', key: 'cambios' },
        { t: 'Compuertas', u: BASE + 'gobernanza.html', i: '🚦', key: 'gobernanza' },
        { t: 'Diseñador de compuertas', u: BASE + 'gestion/compuertas.html', i: '🧭', key: 'compuertas' },
        { t: 'Stakeholders', u: BASE + 'stakeholders.html', i: '👥', key: 'stakeholders' },
        { t: 'Colaboración', tk: 'nav.colaboracion', u: BASE + 'gestion/colaboracion', i: '🤝', key: 'colaboracion' },
        { t: 'Colaboración y avisos', u: BASE + 'gestion/colaboracion_notificaciones.html', i: '🔔', key: 'colaboracion_notificaciones' }
      ]
    },
    {
      grupo: 'Cronograma y control',
      items: [
        { t: 'Cronograma (Gantt)', u: BASE + 'gestion/cronograma.html', i: '📊', key: 'cronograma' },
        { t: 'Diagrama de red', u: BASE + 'gestion/red.html', i: '🕸️', key: 'red' },
        { t: 'Recursos y carga', u: BASE + 'gestion/recursos.html', i: '👷', key: 'recursos' },
        { t: 'Nivelación de recursos', u: BASE + 'gestion/nivelacion.html', i: '⚖️', key: 'nivelacion' },
        { t: 'Timesheets y horas', tk: 'nav.timesheets', u: BASE + 'gestion/timesheets.html', i: '⏱️', key: 'timesheets' },
        { t: 'Costos y EVM', u: BASE + 'gestion/costos.html', i: '💰', key: 'costos' },
        { t: 'Look-ahead y Kanban', u: BASE + 'gestion/lookahead.html', i: '📅', key: 'lookahead' },
        { t: 'Líneas base', u: BASE + 'gestion/lineasbase.html', i: '📌', key: 'lineasbase' },
        { t: 'Plantillas de cronograma', tk: 'nav.plantillas', u: BASE + 'gestion/plantillas.html', i: '🗂️', key: 'plantillas' },
        { t: 'Seguimiento y avance', tk: 'nav.progreso', u: BASE + 'gestion/progreso.html', i: '📈', key: 'progreso' },
        { t: 'Configuración del cronograma', tk: 'nav.configCronograma', u: BASE + 'gestion/configuracion_cronograma.html', i: '🛠️', key: 'configuracion-cronograma' },
        { t: 'Simulación e intercambio', tk: 'nav.simulacion', u: BASE + 'gestion/simulacion.html', i: '🎲', key: 'simulacion' },
        { t: 'Calendario del cronograma', tk: 'nav.calendario', u: BASE + 'gestion/calendario.html', i: '🗓️', key: 'calendario' },
        { t: 'Uso de tareas y recursos', tk: 'nav.uso', u: BASE + 'gestion/uso.html', i: '📋', key: 'uso' },
        { t: 'Informes del cronograma', tk: 'nav.informes', u: BASE + 'gestion/informes.html', i: '📑', key: 'informes' },
        { t: 'Cronograma lineal', tk: 'nav.lineal', u: BASE + 'gestion/lineal.html', i: '📉', key: 'lineal' },
        { t: 'EDT gráfica', tk: 'nav.edt', u: BASE + 'gestion/edt.html', i: '🌳', key: 'edt' },
        { t: 'Productividad y metrajes', tk: 'nav.productividad', u: BASE + 'gestion/productividad.html', i: '🧱', key: 'productividad' },
        { t: 'Administración del cronograma', tk: 'nav.administracion', u: BASE + 'gestion/administracion_cronograma.html', i: '🔐', key: 'administracion-cronograma' }
      ]
    }
  ];

  /* Acceso contextual a las vistas de cartera. No es una función de Gestión:
     solo aparece si el usuario tiene permiso de portafolio. */
  var MENU_GESTION_CARTERA = {
    grupo: 'Vistas de cartera',
    items: [
      { t: 'Gantt maestro (cartera)', u: BASE + 'gestion/gantt_maestro.html', i: '🧱', key: 'gantt_maestro' },
      { t: 'CPM multiproyecto (cartera)', u: BASE + 'gestion/multiproyecto.html', i: '🕸️', key: 'multiproyecto' },
      { t: 'Capacidad de la cartera', tk: 'nav.capacidad', u: BASE + 'gestion/capacidad.html', i: '🧠', key: 'capacidad' },
      { t: 'Nivelación de capacidad (cartera)', u: BASE + 'gestion/capacidad_nivelacion.html', i: '📐', key: 'capacidad_nivelacion' }
    ]
  };

  /* ------------------------------------------------------------------ */
  /* Menú del área de Portafolio de Proyectos                            */
  /* ------------------------------------------------------------------ */
  var MENU_PORTAFOLIO = [
    {
      grupo: 'Resumen del portafolio',
      items: [
        { t: 'Inicio del portafolio', u: BASE + 'gestion/portafolio_inicio.html', i: '📈', key: 'portafolio_inicio' },
        { t: 'Portafolio', u: BASE + 'portafolio.html', i: '📁', key: 'portafolio' },
        { t: 'Priorización', u: BASE + 'portafolio.html#priorizacion', i: '🎯', key: 'priorizacion' },
        { t: 'Roadmap', u: BASE + 'gestion/roadmap.html', i: '🗺️', key: 'roadmap' },
        { t: 'Dependencias', u: BASE + 'dependencias.html', i: '🔗', key: 'dependencias' },
        { t: 'Gobierno de portafolio', u: BASE + 'gestion/gobierno_portafolio.html', i: '⚖️', key: 'gobierno_portafolio' },
        { t: 'Paquetes ejecutivos', u: BASE + 'gestion/reportes', i: '📦', key: 'reportes-paquetes' }
      ]
    },
    {
      grupo: 'Demanda, riesgo y analítica',
      items: [
        { t: 'Ingreso de solicitudes (F01)', tk: 'nav.demandaF01', u: BASE + 'intake', i: '📝', key: 'intake' },
        { t: 'Panel del agente AG-02', tk: 'nav.demandaAgente', u: BASE + 'intake#a5-agente', i: '🤖', key: 'intake-agente' },
        { t: 'Bandeja de triaje', tk: 'nav.demandaBandeja', u: BASE + 'intake#a5-bandeja', i: '🗃️', key: 'intake-bandeja' },
        { t: 'Riesgo cuantitativo', tk: 'nav.riesgoCuantitativo', u: BASE + 'gestion/riesgos', i: '📉', key: 'riesgo-cuantitativo' },
        { t: 'Analítica predictiva', tk: 'nav.analitica', u: BASE + 'gestion/analitica', i: '📈', key: 'analitica' },
        { t: 'Cumplimiento regulatorio', tk: 'nav.cumplimiento', u: BASE + 'gestion/cumplimiento', i: '⚖️', key: 'cumplimiento' }
      ]
    },
    {
      grupo: 'Optimización y escenarios',
      items: [
        { t: 'Optimizador', tk: 'nav.optimizadorA1', u: BASE + 'portafolio.html#a1-optimizador', i: '⚙️', key: 'optimizador-a1' },
        { t: 'Optimizador exacto', u: BASE + 'gestion/optimizador_exacto.html', i: '🧮', key: 'optimizador_exacto' },
        { t: 'Optimizador multiobjetivo', u: BASE + 'gestion/optimizador_multiobjetivo.html', i: '🎯', key: 'optimizador_multiobjetivo' },
        { t: 'Escenarios de portafolio', u: BASE + 'gestion/escenarios_portafolio.html', i: '🔀', key: 'estrategia-escenarios' },
        { t: 'Escenarios comparados', u: BASE + 'gestion/escenarios.html', i: '📊', key: 'escenarios' },
        { t: 'Modelo de portafolio', u: BASE + 'gestion/modelo_portafolio.html', i: '📊', key: 'estrategia-modelo' }
      ]
    },
    {
      grupo: 'Capacidad y multiproyecto',
      items: [
        { t: 'Gantt maestro', u: BASE + 'gestion/gantt_maestro.html', i: '🧱', key: 'gantt_maestro' },
        { t: 'CPM multiproyecto', u: BASE + 'gestion/multiproyecto.html', i: '🕸️', key: 'multiproyecto' },
        { t: 'Capacidad y habilidades', tk: 'nav.capacidad', u: BASE + 'gestion/capacidad.html', i: '🧠', key: 'capacidad' },
        { t: 'Nivelación de capacidad', u: BASE + 'gestion/capacidad_nivelacion.html', i: '📐', key: 'capacidad_nivelacion' }
      ]
    }
  ];

  /* ------------------------------------------------------------------ */
  /* Menú del área de Finanzas y Contabilidad                            */
  /* ------------------------------------------------------------------ */
  var MENU_FINANZAS = [
    {
      grupo: 'Resumen financiero',
      items: [
        { t: 'Inicio de finanzas', u: BASE + 'gestion/finanzas_inicio.html', i: '💹', key: 'finanzas_inicio' },
        { t: 'Plan financiero driver-based', u: BASE + 'gestion/plan_financiero.html', i: '📈', key: 'plan_financiero' },
        { t: 'Contabilidad de planificación', u: BASE + 'gestion/contabilidad.html', i: '📒', key: 'contabilidad' }
      ]
    },
    {
      grupo: 'Valor y rentabilidad',
      items: [
        { t: 'Caso de negocio', u: BASE + 'gestion/caso_negocio.html', i: '💰', key: 'estrategia-caso' },
        { t: 'Rentabilidad', tk: 'nav.rentabilidad', u: BASE + 'gestion/rentabilidad.html', i: '📊', key: 'rentabilidad' },
        { t: 'Beneficios', u: BASE + 'beneficios.html', i: '💎', key: 'beneficios' },
        { t: 'Medición de beneficios', tk: 'nav.beneficiosMedicion', u: BASE + 'beneficios#a11-medicion', i: '📏', key: 'beneficios-a11-medicion' },
        { t: 'Beneficios no verificados', tk: 'nav.beneficiosNoVerificado', u: BASE + 'beneficios#a11-verificacion', i: '🔎', key: 'beneficios-a11-verificacion' },
        { t: 'Recuperación de beneficios', tk: 'nav.beneficiosRecuperacion', u: BASE + 'beneficios#a11-recuperacion', i: '🛠️', key: 'beneficios-a11-recuperacion' }
      ]
    }
  ];

  /* ------------------------------------------------------------------ */
  /* Menú del área de Planificación Estratégica                         */
  /* ------------------------------------------------------------------ */
  var MENU_ESTRATEGIA = [
    {
      grupo: 'Plan estratégico',
      tk: 'estrategia.grupoPlan',
      items: [
        { t: 'Mapa estratégico', tk: 'estrategia.mapa', u: '#mapa', i: '🗺️', key: 'mapa' },
        { t: 'Objetivos y OKR', tk: 'estrategia.objetivos', u: '#objetivos', i: '🎯', key: 'objetivos' },
        { t: 'Iniciativas', tk: 'estrategia.iniciativas', u: '#iniciativas', i: '🚀', key: 'iniciativas' },
        { t: 'Seguimiento', tk: 'estrategia.seguimiento', u: '#seguimiento', i: '📈', key: 'seguimiento' },
        { t: 'Programas', tk: 'estrategia.programas', u: '#programas', i: '🗂️', key: 'programas' },
        { t: 'Conciliación', tk: 'estrategia.conciliacion', u: '#conciliacion', i: '🧩', key: 'conciliacion' },
        { t: 'Alertas', tk: 'estrategia.alertas', u: '#alertas', i: '⚠️', key: 'alertas' },
        { t: 'Escenarios', tk: 'estrategia.escenarios', u: '#escenarios', i: '🔀', key: 'escenarios' },
        { t: 'Versiones', tk: 'estrategia.versiones', u: '#versiones', i: '🏷️', key: 'versiones' },
        { t: 'Importar plan', tk: 'estrategia.importar', u: '#importar', i: '📥', key: 'importar' },
        { t: 'Decisiones', tk: 'estrategia.decisiones', u: '#decisiones', i: '✅', key: 'decisiones' },
        { t: 'Gobernanza', tk: 'estrategia.gobernanza', u: '#gobernanza', i: '⚖️', key: 'gobernanza' },
        { t: 'Trazabilidad del plan', u: BASE + 'gestion/estrategia.html', i: '🔎', key: 'estrategia-trazabilidad' }
      ]
    },
    {
      grupo: 'Datos y administración',
      items: [
        { t: 'Maestros estratégicos', u: BASE + 'gestion/maestros.html?recurso=objetivos-estrategia', i: '🗂️', key: 'estrategia-maestros' },
        { t: 'Ayuda', u: BASE + 'ayuda.html', i: '❓', key: 'estrategia-ayuda' }
      ]
    }
  ];

  var FALLBACK_ACTIVO = {
    'idea_detail': 'intake', 'solicitud_detail': 'intake',
    'process_detail': 'portal', 'proyecto': 'portafolio',
    'plantillas_admin': 'plantillas', 'plantillas-admin': 'plantillas',
    'configuracion_cronograma': 'configuracion-cronograma',
    'administracion_cronograma': 'administracion-cronograma',
    'index_v6': 'monitoreo', 'evm': 'evm', 'fuente': 'fuente',
    'escenarios_portafolio': 'estrategia-escenarios',
    'modelo_portafolio': 'estrategia-modelo',
    'caso_negocio': 'estrategia-caso'
  };

  /* V6.1 · task-73: la barra de áreas usa los tokens globales del sistema de
     diseño (--uxm-*), con respaldo a los tokens históricos del shell. Las
     medidas y la posición fija se conservan: solo cambia el acabado. */
  var CSS = [
    '.gestion-tabsbar{position:fixed;top:var(--top-h,56px);left:var(--rail-w,236px);right:0;',
    'z-index:1090;display:flex;align-items:flex-end;gap:6px;padding:0 18px;',
    'overflow-x:auto;overflow-y:hidden;flex-wrap:nowrap;',
    'background:var(--shell-bg,#f8fafc);border-bottom:1px solid var(--border,#e2e8f0);',
    'font-family:"Segoe UI",Arial,sans-serif;transition:left .18s ease;',
    'scrollbar-width:thin;scroll-snap-type:x proximity}',
    'body.rail-min .gestion-tabsbar{left:var(--rail-w-min,64px)}',
    'body.gestion-sin-rail .gestion-tabsbar{left:0}',
    '.gestion-tab{display:inline-flex;align-items:center;gap:8px;text-decoration:none;',
    'font:800 12.5px/1 "Segoe UI",Arial,sans-serif;color:#5b6b80;padding:10px 16px;',
    'border:1px solid transparent;border-bottom:none;border-radius:10px 10px 0 0;',
    'margin-bottom:-1px;white-space:nowrap;scroll-snap-align:start;',
    'transition:color .12s ease,background .12s ease,box-shadow .12s ease}',
    '.gestion-tab:hover{color:#00529B;background:rgba(0,82,155,.06)}',
    '.gestion-tab:focus-visible{outline:2px solid var(--uxm-foco,#0A7ABF);outline-offset:-2px;',
    'border-radius:8px;background:rgba(10,122,191,.08)}',
    '.gestion-tab.on{background:var(--card,#fff);color:#00529B;border-color:var(--border,#e2e8f0);',
    'box-shadow:0 -2px 0 #00529B inset}',
    '.gestion-tab.on .ctx-i{filter:saturate(1.1)}',
    '.gestion-tab .ctx-i{font-size:14px}',
    '@media (hover:hover){.gestion-tab:hover .ctx-i{transform:translateY(-1px)}',
    '.gestion-tab .ctx-i{transition:transform .12s ease}}',
    'body.dark .gestion-tab{color:#5b6b80}',
    'body.dark .gestion-tab.on{background:#111a2b;color:#93c5fd;border-color:#1e293b;',
    'box-shadow:0 -2px 0 #60a5fa inset}',
    'body.has-shell.gestion-con-pestanas{padding-top:calc(var(--top-h,56px) + 42px)!important}',
    '.gestion-top .gestion-back{font-size:15px;font-weight:800;padding:0 10px;margin-right:2px}',
    '.gestion-top .gestion-back:hover{background:rgba(0,82,155,.10)}',
    '.gestion-top .gestion-back:focus-visible{outline:2px solid var(--uxm-foco,#0A7ABF);outline-offset:2px}',
    '@media (prefers-reduced-motion: reduce){.gestion-tabsbar,.gestion-tab,.gestion-tab .ctx-i{transition:none}}'
  ].join('');

  function esc(s) { return window.esc(s); }

  function tr(clave, respaldo) {
    if (window.APP_CFG && typeof APP_CFG.t === 'function' && clave) {
      try { return APP_CFG.t(clave, respaldo); } catch (e) {}
    }
    return respaldo;
  }

  var PAGINAS_PORTAFOLIO = {
    'portafolio_inicio': 1, 'gobierno_portafolio': 1, 'optimizador_exacto': 1, 'optimizador_multiobjetivo': 1,
    'roadmap': 1, 'escenarios_portafolio': 1, 'modelo_portafolio': 1,
    'escenarios': 1, 'gantt_maestro': 1, 'multiproyecto': 1,
    'capacidad': 1, 'capacidad_nivelacion': 1
  };
  /* Vistas de /gestion/ que pertenecen a la cartera total, no a un proyecto. */
  var PAGINAS_PORTAFOLIO_GESTION = { 'riesgos': 1, 'analitica': 1 };
  var PAGINAS_PORTAFOLIO_RAIZ = { 'portafolio': 1, 'dependencias': 1, 'intake': 1 };
  var PAGINAS_FINANZAS = {
    'finanzas_inicio': 1, 'plan_financiero': 1, 'contabilidad': 1,
    'caso_negocio': 1, 'rentabilidad': 1
  };
  var PAGINAS_FINANZAS_RAIZ = { 'beneficios': 1 };
  var PAGINAS_GESTION_RAIZ = {
    'riesgos': 1, 'issues': 1, 'cambios': 1,
    'gobernanza': 1, 'stakeholders': 1, 'evm': 1
  };
  /* Vistas bajo /gestion/ que pertenecen a Gobierno Oficina. */
  var PAGINAS_GOBIERNO_GESTION = { 'reportes': 1 };

  function archivoActual() {
    var ruta = (location.pathname || '').toLowerCase();
    return (ruta.split('/').pop() || '').replace('.html', '') || 'inicio';
  }

  function enEstrategiaURL() {
    var ruta = (location.pathname || '').toLowerCase();
    return ruta.indexOf('/gestion/planificacion_estrategica') !== -1 ||
           ruta.indexOf('/gestion/estrategia') !== -1 ||
           ruta.indexOf('/estrategia/') !== -1;
  }

  function enFinanzasURL() {
    var arch = archivoActual();
    if (PAGINAS_FINANZAS[arch] || PAGINAS_FINANZAS_RAIZ[arch]) return true;
    return false;
  }

  function enPortafolioURL() {
    var arch = archivoActual();
    var ruta = (location.pathname || '').toLowerCase();
    if (PAGINAS_PORTAFOLIO[arch] || PAGINAS_PORTAFOLIO_RAIZ[arch]) return true;
    if (ruta.indexOf('/gestion/') !== -1 && PAGINAS_PORTAFOLIO_GESTION[arch]) return true;
    return false;
  }

  function enGestionURL() {
    var ruta = (location.pathname || '').toLowerCase();
    return ruta.indexOf('/gestion/') !== -1 || !!PAGINAS_GESTION_RAIZ[archivoActual()];
  }

  function enGobiernoURL() {
    var ruta = (location.pathname || '').toLowerCase();
    return ruta.indexOf('/gestion/') !== -1 && !!PAGINAS_GOBIERNO_GESTION[archivoActual()];
  }

  function leerArea() {
    try {
      var v = localStorage.getItem(CLAVE_AREA);
      if (v === 'gestion' || v === 'general' || v === 'estrategia' ||
          v === 'portafolio' || v === 'finanzas') return v;
    } catch (e) {}
    if (enEstrategiaURL()) return 'estrategia';
    if (enFinanzasURL()) return 'finanzas';
    if (enPortafolioURL()) return 'portafolio';
    return enGestionURL() ? 'gestion' : 'general';
  }

  function fijarArea(a) {
    try { localStorage.setItem(CLAVE_AREA, a); } catch (e) {}
  }

  /* El área se resuelve así: la vista estratégica pertenece a su pestaña; una
     vista de /gestion/ pertenece a Gestión; el resto respeta la pestaña elegida. */
  function areaActual() {
    if (enEstrategiaURL()) return 'estrategia';
    if (enFinanzasURL()) return 'finanzas';
    if (enPortafolioURL()) return 'portafolio';
    if (enGobiernoURL()) return 'general';
    if (enGestionURL()) return 'gestion';
    if ((location.pathname || '').toLowerCase().indexOf('/ayuda') !== -1) return 'general';
    var guardada = leerArea();
    return guardada === 'estrategia' ? 'general' : guardada;
  }

  function claveActual() {
    var ruta = (location.pathname || '').toLowerCase();
    var arch = (ruta.split('/').pop() || '').toLowerCase().replace('.html', '') || 'inicio';
    if (enEstrategiaURL()) {
      if (ruta.indexOf('/gestion/estrategia') !== -1) return 'estrategia-trazabilidad';
      var h = (location.hash || '').replace(/^#/, '');
      return h || 'mapa';
    }
    if (arch === 'inicio' && ruta.indexOf('/gestion/') !== -1) return 'tablero';
    /* A15 v2: /gestion/reportes (ruta limpia y alias .html) es la pagina de
       paquetes ejecutivos; /reportes en la raiz sigue siendo el generador F08.
       Sin esta distincion el rail resaltaba «Reportes ejecutivos». */
    if (arch === 'reportes' && ruta.indexOf('/gestion/') !== -1) return 'reportes-paquetes';
    /* A2 integración: /gestion/riesgos es el riesgo cuantitativo de cartera;
       /riesgos.html de la raíz sigue resaltando el registro F05. */
    if (arch === 'riesgos' && ruta.indexOf('/gestion/') !== -1) return 'riesgo-cuantitativo';
    if (arch === 'plantillas-admin') return 'plantillas';
    if (arch === 'configuracion_cronograma') return 'configuracion-cronograma';
    if (arch === 'administracion_cronograma') return 'administracion-cronograma';
    if (arch === 'evm' && areaActual() === 'gestion') return 'costos';
    return arch;
  }

  function tituloItem(it) {
    return it.tk ? tr(it.tk, it.t) : it.t;
  }

  /* En las vistas de /gestion/ los enlaces relativos del menú general
     apuntarían a /gestion/<archivo>; se vuelven absolutos. */
  function hrefAbsoluto(u) {
    u = String(u || '');
    if (!u || u.charAt(0) === '/' || u.charAt(0) === '#' || /^https?:/i.test(u)) return u;
    return enGestionURL() ? BASE + u : u;
  }

  function inyectarCSS() {
    if (document.getElementById('gestion-area-css')) return;
    var st = document.createElement('style');
    st.id = 'gestion-area-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------ */
  /* Un solo lugar que dibuja el riel, según el área elegida             */
  /* ------------------------------------------------------------------ */
  function puedeCartera() {
    return !!(window.APP_PERMISOS && window.APP_PERMISOS.cartera === true);
  }

  function menuDe(area) {
    if (area === 'estrategia') return MENU_ESTRATEGIA;
    if (area === 'finanzas') return MENU_FINANZAS;
    if (area === 'portafolio') return MENU_PORTAFOLIO;
    if (area === 'gestion') {
      var grupos = MENU_GESTION.slice();
      if (puedeCartera()) grupos.push(MENU_GESTION_CARTERA);
      return grupos;
    }
    var nav = (window.APP_SHELL && window.APP_SHELL.nav) || [];
    return nav;
  }

  function menuHTML(area) {
    var actual = claveActual();
    var hash = (location.hash || '').replace(/^#/, '');
    if (!hash && area === 'estrategia') hash = 'mapa';
    var grupos = menuDe(area);
    var html = '';
    grupos.forEach(function (g) {
      var tituloGrupo = g.tk ? tr(g.tk, g.grupo) : g.grupo;
      html += '<div class="gestion-nav-group">' + esc(tituloGrupo) + '</div>';
      (g.items || []).forEach(function (it) {
        var on = esActiva(String(it.key)) &&
                 (!it.u || String(it.u).indexOf('#') === -1 || String(it.u).split('#')[1] === hash);
        var cnt = '';
        if (it.cnt) {
          cnt = '<span class="cnt' + (it.cnt === '!' ? ' alerta' : '') + '">' +
                esc(it.cnt === '!' ? '!' : it.cnt) + '</span>';
        }
        html += '<a class="gestion-nav-item' + (on ? ' act' : '') + '"'
             + ' href="' + esc(hrefAbsoluto(it.u)) + '"'
             + (on ? ' aria-current="page"' : '')
             + ' title="' + esc(tituloItem(it)) + '" data-key="' + esc(it.key) + '">'
             + '<span class="ic" aria-hidden="true">' + (it.i || '•') + '</span>'
             + '<span class="tx">' + esc(tituloItem(it)) + '</span>' + cnt + '</a>';
      });
    });
    return html;
  }

  function marcarAreaSwitcher() {
    var area = areaActual();
    var enlaces = document.querySelectorAll('.gestion-rail-areas a[data-area]');
    for (var i = 0; i < enlaces.length; i++) {
      var el = enlaces[i];
      var on = el.getAttribute('data-area') === area;
      el.classList.toggle('on', on);
      if (on) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    }
  }

  var NOMBRE_AREA = {
    general: 'Gobierno Oficina',
    gestion: 'Gestión Proyectos',
    portafolio: 'Portafolio de Proyectos',
    finanzas: 'Finanzas y Contabilidad',
    estrategia: 'Planificación Estratégica'
  };

  function pintarRail(forzar) {
    var nav = document.querySelector('.gestion-rail-nav');
    if (!nav) return false;
    var area = areaActual();
    if (!forzar && nav.getAttribute('data-area') === area) {
      marcarActivo();
      return true;
    }
    nav.innerHTML = menuHTML(area);
    nav.setAttribute('data-area', area);
    nav.setAttribute('aria-label', 'Navegación de ' + (NOMBRE_AREA[area] || 'Gobierno Oficina'));
    var sub = document.querySelector('.gestion-rail-brand .rb-s');
    if (sub) {
      sub.textContent = NOMBRE_AREA[area] || NOMBRE_AREA.general;
      if (area !== 'general') sub.classList.add('area');
      else sub.classList.remove('area');
    }
    /* el repintado puede venir de otra vista (gestion.js): se remarca aquí */
    marcarActivo();
    marcarAreaSwitcher();
    return true;
  }

  /* Regla única de ítem activo: coincidencia exacta, sección de respaldo
     (vistas de detalle) o prefijo (plantillas_admin → plantillas). */
  function esActiva(clave) {
    if (!clave) return false;
    var actual = claveActual();
    /* A1 integración: «Portafolio» y «Optimizador» comparten la ruta
       /portafolio; el hash decide cuál de los dos ítems es el activo. */
    var hashA1 = (location.hash || '').replace(/^#/, '') === 'a1-optimizador';
    if (clave === 'optimizador-a1') return actual === 'portafolio' && hashA1;
    if (clave === 'priorizacion') {
      return actual === 'portafolio' && (location.hash || '').replace(/^#/, '') === 'priorizacion';
    }
    if (clave === 'portafolio' && actual === 'portafolio') {
      return !hashA1 && (location.hash || '').replace(/^#/, '') !== 'priorizacion';
    }
    /* A11 integración: «Beneficios» comparte la ruta /beneficios con las anclas
       de las pestañas A11 (a11-medicion, a11-verificacion, a11-recuperacion);
       el hash decide cuál de los ítems del riel es el activo. */
    var hashA11 = (location.hash || '').replace(/^#/, '');
    if (clave === 'beneficios') {
      return actual === 'beneficios' && hashA11.indexOf('a11-') !== 0;
    }
    if (clave.indexOf('beneficios-a11-') === 0) {
      return actual === 'beneficios'
        && hashA11 === 'a11-' + clave.slice('beneficios-a11-'.length);
    }
    if (clave === actual) return true;
    var alterno = FALLBACK_ACTIVO[actual];
    if (alterno && clave === alterno) return true;
    if (actual.indexOf(clave) === 0) return true;
    if (FALLBACK_ACTIVO[clave] && FALLBACK_ACTIVO[clave] === actual) return true;
    return false;
  }

  function marcarActivo() {
    var nav = document.querySelector('.gestion-rail-nav');
    if (!nav) return;
    var actual = claveActual();
    /* si la vista no tiene ítem propio, se marca su sección (detail pages) */
    var alterno = FALLBACK_ACTIVO[actual] || null;
    var items = nav.querySelectorAll('.gestion-nav-item');
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      var clave = el.getAttribute('data-key');
      var on = esActiva(clave);
      el.classList.toggle('act', on);
      if (on) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Pestañas fijas arriba                                               */
  /* ------------------------------------------------------------------ */
  /* Pestañas fijas arriba. En móvil se usan etiquetas cortas y la barra
     permite desplazamiento horizontal: las cinco áreas siempre se pueden
     alcanzar a 320/375 px. */
  function etiquetaTab(largo, corto) {
    return '<span class="lbl lbl-largo">' + esc(largo) + '</span>'
         + '<span class="lbl lbl-corto" aria-hidden="true">' + esc(corto) + '</span>';
  }

  function pintarPestanas() {
    var area = areaActual();
    var barra = document.querySelector('.gestion-tabsbar');
    if (!barra) {
      barra = document.createElement('nav');
      barra.className = 'gestion-tabsbar';
      barra.setAttribute('aria-label', 'Áreas del sistema');
      var top = document.querySelector('.gestion-top');
      if (top && top.parentNode) top.parentNode.insertBefore(barra, top.nextSibling);
      else document.body.insertBefore(barra, document.body.firstChild);
    }
    barra.innerHTML =
      '<a class="gestion-tab' + (area === 'general' ? ' on' : '') + '"'
      + ' href="' + BASE + 'inicio.html" data-area="general"'
      + (area === 'general' ? ' aria-current="page"' : '') + '>'
      + '<span class="ctx-i" aria-hidden="true">🏢</span>'
      + etiquetaTab(tr('gestion.tabOficina', 'Gobierno Oficina'),
                    tr('gestion.tabOficinaCorta', 'Gobierno')) + '</a>'
      + '<a class="gestion-tab' + (area === 'gestion' ? ' on' : '') + '"'
      + ' href="' + BASE + 'gestion/inicio.html" data-area="gestion"'
      + (area === 'gestion' ? ' aria-current="page"' : '') + '>'
      + '<span class="ctx-i" aria-hidden="true">📊</span>'
      + etiquetaTab(tr('gestion.tabGestion', 'Gestión Proyectos'),
                    tr('gestion.tabGestionCorta', 'Gestión')) + '</a>'
      + '<a class="gestion-tab' + (area === 'portafolio' ? ' on' : '') + '"'
      + ' href="' + BASE + 'gestion/portafolio_inicio.html" data-area="portafolio"'
      + (area === 'portafolio' ? ' aria-current="page"' : '') + '>'
      + '<span class="ctx-i" aria-hidden="true">📁</span>'
      + etiquetaTab(tr('gestion.tabPortafolio', 'Portafolio de Proyectos'),
                    tr('gestion.tabPortafolioCorta', 'Portafolio')) + '</a>'
      + '<a class="gestion-tab' + (area === 'finanzas' ? ' on' : '') + '"'
      + ' href="' + BASE + 'gestion/finanzas_inicio.html" data-area="finanzas"'
      + (area === 'finanzas' ? ' aria-current="page"' : '') + '>'
      + '<span class="ctx-i" aria-hidden="true">💹</span>'
      + etiquetaTab(tr('gestion.tabFinanzas', 'Finanzas y Contabilidad'),
                    tr('gestion.tabFinanzasCorta', 'Finanzas')) + '</a>'
      + '<a class="gestion-tab' + (area === 'estrategia' ? ' on' : '') + '"'
      + ' href="' + BASE + 'gestion/planificacion_estrategica.html" data-area="estrategia"'
      + (area === 'estrategia' ? ' aria-current="page"' : '') + '>'
      + '<span class="ctx-i" aria-hidden="true">🎯</span>'
      + etiquetaTab(tr('gestion.tabEstrategia', 'Planificación Estratégica'),
                    tr('gestion.tabEstrategiaCorta', 'Estrategia')) + '</a>';

    if (document.body.classList.contains('has-shell')) {
      document.body.classList.add('gestion-con-pestanas');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Botón Volver                                                        */
  /* ------------------------------------------------------------------ */
  function inyectarVolver() {
    var top = document.querySelector('.gestion-top');
    if (!top || top.querySelector('.gestion-back')) return;
    var b = document.createElement('button');
    b.className = 'gestion-btn gestion-back';
    b.id = 'gestionBack';
    b.type = 'button';
    b.title = 'Volver a la pantalla anterior';
    b.setAttribute('aria-label', 'Volver');
    b.textContent = '←';
    b.addEventListener('click', function () {
      var ref = document.referrer || '';
      var mismoSitio = ref && ref.indexOf(location.origin) === 0;
      if (window.history.length > 1 && (mismoSitio || !ref)) {
        window.history.back();
      } else {
        var area = areaActual();
        location.href = area === 'estrategia'
          ? BASE + 'gestion/planificacion_estrategica.html'
          : (area === 'portafolio'
            ? BASE + 'gestion/portafolio_inicio.html'
            : (area === 'finanzas'
              ? BASE + 'gestion/finanzas_inicio.html'
              : (area === 'gestion' ? BASE + 'gestion/inicio' : BASE + 'inicio')));
      }
    });
    top.insertBefore(b, top.firstChild);
  }

  /* ------------------------------------------------------------------ */
  /* Enganche con el shell                                              */
  /* ------------------------------------------------------------------ */
  function envolverRefrescar() {
    var sh = window.APP_SHELL;
    if (!sh || typeof sh.refrescar !== 'function' || sh.__areaEnvuelto) return;
    var orig = sh.refrescar;
    sh.refrescar = function () {
      var r = orig.apply(this, arguments);
      try {
        inyectarCSS();
        pintarPestanas();
        pintarRail(true);
        corregirMigas();
        inyectarVolver();
      } catch (e) {}
      return r;
    };
    sh.__areaEnvuelto = true;
  }

  /* ------------------------------------------------------------------ */
  /* Migas de pan coherentes con el área                                */
  /* ------------------------------------------------------------------ */
  function corregirMigas() {
    var c = document.querySelector('.gestion-crumbs');
    if (!c) return;
    var partes = [].slice.call(c.children);
    var area = areaActual();
    partes.forEach(function (el) {
      var txt = (el.textContent || '').trim();
      if (txt === 'PLATAFORMA' || txt === 'Vista') {
        if (txt === 'PLATAFORMA') {
          el.textContent = NOMBRE_AREA[area] || NOMBRE_AREA.general;
        } else {
          /* El último tramo toma el título real de la página. */
          var t = (document.title || '').split('—')[0].trim();
          if (t) el.textContent = t;
        }
      }
    });
    /* P1-10: elimina tramos consecutivos repetidos
       («Planificación Estratégica / Planificación Estratégica»). */
    var anterior = '';
    var nodos = [].slice.call(c.children);
    nodos.forEach(function (el) {
      if (el.classList && el.classList.contains('sep')) return;
      var txt = (el.textContent || '').trim().toLowerCase();
      if (!txt) return;
      if (txt === anterior) {
        var previo = el.previousElementSibling;
        if (previo && previo.classList && previo.classList.contains('sep')) previo.remove();
        el.remove();
        return;
      }
      anterior = txt;
    });
  }

  /* task-85 · El asistente ya no se llama «Asistente»: se normaliza el
     menú del shell (área general) para que el ítem visible sea «Asistente».
     La marca institucional del aplicativo (Plataforma PGE) no se toca. */
  function normalizarMenuAsistente() {
    var grupos = (window.APP_SHELL && window.APP_SHELL.nav) || [];
    grupos.forEach(function (grupo) {
      (grupo.items || []).forEach(function (item) {
        if (!item) return;
        var url = String(item.u || '').split('#')[0].replace(/\.html$/, '');
        if (item.key === 'asistente' || item.tk === 'nav.asistente' ||
            url === 'asistente' || url === '/asistente') {
          item.t = 'Asistente';
          delete item.tk;
        }
      });
    });
  }

  document.addEventListener('gestion:permisos', function () {
    if (areaActual() === 'gestion') pintarRail(true);
  });

  function init() {
    /* Entrar directamente a una vista de Gestión equivale a elegir su pestaña:
       así el riel se mantiene al saltar después a una vista compartida. */
    if (enEstrategiaURL()) fijarArea('estrategia');
    else if (enGestionURL()) fijarArea('gestion');
    normalizarMenuAsistente();
    inyectarCSS();
    inyectarVolver();
    pintarPestanas();
    pintarRail(true);
    marcarActivo();
    marcarAreaSwitcher();
    corregirMigas();
    envolverRefrescar();

    /* Mudanza de área sólo por las pestañas */
    document.addEventListener('click', function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest('.gestion-tab') : null;
      if (!t) return;
      var area = t.getAttribute('data-area');
      if (area) fijarArea(area);
    });

    window.addEventListener('hashchange', function () { marcarActivo(); });
    window.addEventListener('popstate', function () {
      try { pintarPestanas(); pintarRail(false); } catch (e) {}
    });

    /* Cambio de idioma o de tema puede repintar: se mantiene el área */
    document.addEventListener('gestion:idioma', function () {
      try { pintarPestanas(); pintarRail(true); } catch (e) {}
    });
  }

  window.APP_AREA = {
    CLAVE: CLAVE_AREA,
    MENU_GESTION: MENU_GESTION,
    MENU_ESTRATEGIA: MENU_ESTRATEGIA,
    actual: areaActual,
    fijar: fijarArea,
    claveActual: claveActual,
    menuHTML: menuHTML,
    pintarRail: pintarRail,
    pintarPestanas: pintarPestanas,
    marcarActivo: marcarActivo,
    inyectarVolver: inyectarVolver
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);
