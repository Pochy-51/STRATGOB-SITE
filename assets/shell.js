/* ============================================================================
   Shell persistente — Plataforma PGE v6.1
   Inyecta rail lateral, barra superior, breadcrumbs y menú de usuario en
   todas las vistas. Una sola fuente de navegación para todo el producto.

   Resuelve del análisis de diseño:
     P0  Shell único con rail fijo, breadcrumbs y logout global
     P3  Tema oscuro unificado (una sola clave) y foco visible
   ============================================================================ */
(function () {
  'use strict';
  if (window.APP_SHELL) return;

  var CLAVE_TEMA = 'gestion_tema';        /* una sola clave para todo el producto */
  var CLAVE_RAIL = 'gestion_rail_min';
  var CLAVE_SESION = 'gestion_sesion';

  /* ---------------------------------------------------------------------
     MAPA DE NAVEGACIÓN
     Cada item: {t:texto, u:url, i:icono, key:clave-de-deteccion, cnt:contador}
     Los grupos dan jerarquía y evitan el "muro de 130 enlaces".
     --------------------------------------------------------------------- */
  var NAV = [
    {
      grupo: 'Principal',
      items: [
        { t: 'Inicio', tk: 'nav.inicio', u: 'inicio.html', i: '🏠', key: 'inicio' },
        { t: 'Mi trabajo', u: 'mi_trabajo.html', i: '✅', key: 'mi_trabajo' },
        { t: 'Asistente', tk: 'nav.asistente', u: 'asistente', i: '✨', key: 'asistente' },
        { t: 'Manual de usuario', u: '/manual/', i: '📖', key: 'manual' }
      ]
    },
    {
      grupo: 'Gobierno',
      items: [
        { t: 'Matriz de gobierno', u: 'portal.html', i: '🗂️', key: 'portal' },
        { t: 'Reportes ejecutivos', u: 'reportes', i: '📄', key: 'reportes' },
        { t: 'Paquetes ejecutivos', u: 'gestion/reportes', i: '📦', key: 'reportes-paquetes' },
        { t: 'Actas y lecciones', u: 'lecciones.html', i: '💡', key: 'lecciones' }
      ]
    },
    {
      grupo: 'Control',
      items: [
        { t: 'Formatos (F01–F20)', u: 'formatos', i: '📋', key: 'formatos' },
        { t: 'Trazabilidad del dato', u: 'fuente', i: '🔍', key: 'fuente' },
        { t: 'Catálogo de procesos', u: 'gestion/catalogo_procesos', i: '🗂️', key: 'catalogo_procesos' }
      ]
    },
    {
      grupo: 'Sistema',
      items: [
        { t: 'Usuarios', u: 'admin_usuarios.html', i: '👤', key: 'admin_usuarios' },
        { t: 'Perfiles', u: 'admin_perfiles.html', i: '🔐', key: 'admin_perfiles' },
        { t: 'Configuración', u: 'configuracion.html', i: '⚙️', key: 'configuracion' },
        { t: 'Firma y WORM', tk: 'nav.firmaWorm', u: '/admin_firma_worm', i: '✍️', key: 'admin_firma_worm' },
        { t: 'Integraciones', tk: 'nav.integraciones', u: '/admin_integraciones', i: '🔌', key: 'admin_integraciones' },
        { t: 'Torre de control IA', tk: 'nav.torreIA', u: '/admin_ia.html#torre', i: '🛰️', key: 'admin_ia_torre' }
      ]
    }
  ];

  /* Mapa de página → {grupo, titulo, padres[]} para breadcrumbs */
  var PAGINAS = {
    /* V6.1: interfaz por proposito de cada formato F01-F20. */
    'formatos':             { g: 'Portafolio', t: 'Formatos (F01\u2013F20)' },
    'formatos.html':        { g: 'Portafolio', t: 'Formatos (F01\u2013F20)' },
    'formato_detalle':      { g: 'Portafolio', t: 'Interfaz de formato' },
    'formato_detalle.html': { g: 'Portafolio', t: 'Interfaz de formato' },
    'inicio':               { g: 'Principal', t: 'Inicio' },
    'mi_trabajo':           { g: 'Principal', t: 'Mi trabajo' },
    /* B5 integración: miga de la pantalla del asistente en ruta limpia y alias. */
    'asistente':            { g: 'Principal', t: 'Asistente' },
    'asistente.html':       { g: 'Principal', t: 'Asistente' },
    'mi_asistente':         { g: 'Principal', t: 'Mi Asistente' },
    'mi_asistente.html':    { g: 'Principal', t: 'Mi Asistente' },
    /* Ocho capacidades estratégicas: migas propias para no caer en «PLATAFORMA / Vista». */
    'diagnostico_estrategico': { g: 'Planificación', t: 'Diagnóstico estratégico' },
    'diagnostico_estrategico.html': { g: 'Planificación', t: 'Diagnóstico estratégico' },
    'hipotesis_estrategica': { g: 'Planificación', t: 'Hipótesis estratégica' },
    'hipotesis_estrategica.html': { g: 'Planificación', t: 'Hipótesis estratégica' },
    'apetito_riesgo':       { g: 'Riesgo y cambio', t: 'Apetito de riesgo' },
    'apetito_riesgo.html':  { g: 'Riesgo y cambio', t: 'Apetito de riesgo' },
    'cierre_estrategico':   { g: 'Planificación', t: 'Cierre estratégico' },
    'cierre_estrategico.html': { g: 'Planificación', t: 'Cierre estratégico' },
    'opciones_reales':      { g: 'Finanzas', t: 'Opciones reales' },
    'opciones_reales.html': { g: 'Finanzas', t: 'Opciones reales' },
    'okr_tablero':          { g: 'Planificación', t: 'Tablero OKR' },
    'okr_tablero.html':     { g: 'Planificación', t: 'Tablero OKR' },
    'centinelas_prospectiva': { g: 'Planificación', t: 'Centinelas y prospectiva' },
    'centinelas_prospectiva.html': { g: 'Planificación', t: 'Centinelas y prospectiva' },
    'madurez_estrategica':  { g: 'Planificación', t: 'Madurez estratégica' },
    'madurez_estrategica.html': { g: 'Planificación', t: 'Madurez estratégica' },
    /* Planificación Estratégica: la miga no repite el nombre del módulo
       («Planificación Estratégica / Planificación Estratégica», P1-10). */
    'planificacion_estrategica': { g: 'Principal', t: 'Planificación Estratégica' },
    /* B2 integración: página del cierre B2 (36 RF) publicada por el servidor
       estático; sin esta clave la miga caía en «PLATAFORMA / Vista». */
    'estrategia':           { g: 'Planificación Estratégica', t: 'Trazabilidad del plan' },
    'estrategia.html':      { g: 'Planificación Estratégica', t: 'Trazabilidad del plan' },
    /* B7 integración: ruta limpia y alias .html de métricas ágiles. */
    'agile':                { g: 'Gobierno', t: 'Métricas ágiles' },
    'agile.html':           { g: 'Gobierno', t: 'Métricas ágiles' },
    /* A14 integración: ruta limpia y alias .html de la analítica predictiva. */
    'analitica':            { g: 'Portafolio de Proyectos', t: 'Analítica predictiva' },
    'analitica.html':       { g: 'Portafolio de Proyectos', t: 'Analítica predictiva' },
    /* V6.1 (task-68): páginas de las olas 2-5 que no tenían miga declarada
       (caían a «PLATAFORMA / Vista» o a la corrección de área). Las rutas limpias y
       los alias .html se declaran juntos porque comparten título. */
    'compuertas':           { g: 'Gobierno', t: 'Diseñador de compuertas' },
    'compuertas.html':      { g: 'Gobierno', t: 'Diseñador de compuertas' },
    /* V6.1 · catálogo editable de procesos: miga y título de la pantalla. */
    'catalogo_procesos':    { g: 'Gobierno', t: 'Catálogo editable de procesos' },
    'catalogo_procesos.html': { g: 'Gobierno', t: 'Catálogo editable de procesos' },
    'timesheets':           { g: 'Control', t: 'Timesheets y horas' },
    'timesheets.html':      { g: 'Control', t: 'Timesheets y horas' },
    'capacidad':            { g: 'Portafolio de Proyectos', t: 'Capacidad y habilidades' },
    'capacidad.html':       { g: 'Portafolio de Proyectos', t: 'Capacidad y habilidades' },
    'rentabilidad':         { g: 'Finanzas y Contabilidad', t: 'Rentabilidad y control financiero' },
    'rentabilidad.html':    { g: 'Finanzas y Contabilidad', t: 'Rentabilidad y control financiero' },
    'caso_negocio':         { g: 'Finanzas y Contabilidad', t: 'Caso de negocio' },
    'caso_negocio.html':    { g: 'Finanzas y Contabilidad', t: 'Caso de negocio' },
    'modelo_portafolio':    { g: 'Portafolio', t: 'Modelo de portafolio' },
    'modelo_portafolio.html': { g: 'Portafolio', t: 'Modelo de portafolio' },
    'escenarios_portafolio': { g: 'Portafolio', t: 'Escenarios de portafolio' },
    'escenarios_portafolio.html': { g: 'Portafolio', t: 'Escenarios de portafolio' },
    /* B3: escenarios comparados por indicador/actividad. */
    'escenarios':           { g: 'Control', t: 'Escenarios comparados' },
    'escenarios.html':      { g: 'Control', t: 'Escenarios comparados' },
    'maestros':             { g: 'Portafolio', t: 'Maestros y catálogos' },
    'maestros.html':        { g: 'Portafolio', t: 'Maestros y catálogos' },
    'importar_mpp':         { g: 'Control', t: 'Importar Microsoft Project (.mpp)' },
    'importar_mpp.html':    { g: 'Control', t: 'Importar Microsoft Project (.mpp)' },
    'metricas_agiles':      { g: 'Gobierno', t: 'Métricas ágiles' },
    'metricas_agiles.html': { g: 'Gobierno', t: 'Métricas ágiles' },
    /* N08 · consolas de IA y administración de página única. */
    'agentes_ia':           { g: 'Sistema', t: 'Consola de agentes IA por proceso' },
    'agentes_ia.html':      { g: 'Sistema', t: 'Consola de agentes IA por proceso' },
    'admin_ia':             { g: 'Sistema', t: 'Torre de control de IA' },
    'admin_motor_ia':       { g: 'Sistema', t: 'Administración del motor de IA' },
    'admin_motor_ia.html':  { g: 'Sistema', t: 'Administración del motor de IA' },
    'admin_sincronizacion': { g: 'Sistema', t: 'Sincronización y mapeo' },
    'admin_sincronizacion.html': { g: 'Sistema', t: 'Sincronización y mapeo' },
    'admin_organizaciones': { g: 'Sistema', t: 'Organizaciones y filiales' },
    'admin_organizaciones.html': { g: 'Sistema', t: 'Organizaciones y filiales' },
    /* Datos: vista de solo lectura que ahora exige administración. */
    'v5_datos':             { g: 'Control', t: 'Datos de la base' },
    'v5_datos.html':        { g: 'Control', t: 'Datos de la base' },
    'inicio_portal.html':        { g: 'Control', t: 'Monitoreo' },
    /* Las vistas también se sirven por ruta limpia; sin estas claves el
       breadcrumb caía al fallback «PLATAFORMA / Vista». */
    'dashboard':            { g: 'Control', t: 'Monitoreo' },
    'portafolio':           { g: 'Portafolio', t: 'Catálogo de proyectos' },
    'beneficios':           { g: 'Finanzas y Contabilidad', t: 'Realización de beneficios' },
    'dependencias':         { g: 'Portafolio', t: 'Dependencias' },
    'gobernanza':           { g: 'Gobierno', t: 'Compuertas G0–G6' },
    'portal':               { g: 'Gobierno', t: 'Matriz de gobierno' },
    'reportes':             { g: 'Gobierno', t: 'Reportes ejecutivos' },
    'lecciones':            { g: 'Gobierno Oficina', t: 'Lecciones aprendidas' },
    'colaboracion':         { g: 'Gestión Proyectos', t: 'Colaboración multiproyecto' },
    'riesgos':              { g: 'Gestión Proyectos', t: 'Registro de riesgos' },
    'riesgos.html':         { g: 'Riesgo y cambio', t: 'Registro de riesgos' },
    /* A2 integración: /gestion/riesgos comparte nombre de archivo con el
       registro F05; la miga y el ítem activo se resuelven por ruta en
       construirTop() y en area.js (clave «riesgo-cuantitativo»). */
    'riesgo-cuantitativo': { g: 'Portafolio de Proyectos', t: 'Riesgo cuantitativo de cartera' },
    'issues':               { g: 'Riesgo y cambio', t: 'Registro de issues' },
    'raid':                 { g: 'Gestión Proyectos', t: 'RAID log' },
    'raid.html':            { g: 'Gestión Proyectos', t: 'RAID log' },
    'cambios':              { g: 'Riesgo y cambio', t: 'Cambios y CCB' },
    'evm':                  { g: 'Control', t: 'Control financiero EVM' },
    'stakeholders':         { g: 'Control', t: 'Stakeholders y RACI' },
    'intake':               { g: 'Portafolio de Proyectos', t: 'Ingreso de solicitudes' },
    'fuente':               { g: 'Control', t: 'Trazabilidad del dato' },
    'formatos.html': { g: 'Portafolio', t: 'Formatos (F01–F20)' },
'formatos': { g: 'Portafolio', t: 'Formatos (F01–F20)' },
'registro_formato.html': { g: 'Portafolio', t: 'Formatos (F01–F20)' },
    'registro_formato':      { g: 'Portafolio', t: 'Formatos (F02–F20)' },
    'configuracion.html':   { g: 'Sistema', t: 'Configuración' },
    'configuracion':        { g: 'Sistema', t: 'Configuración' },
    'admin_usuarios.html':  { g: 'Sistema', t: 'Usuarios' },
    'admin_perfiles.html':  { g: 'Sistema', t: 'Perfiles y permisos' },
    'admin_autorizacion':   { g: 'Sistema', t: 'Perfiles de autorización' },
    'admin_autorizacion.html': { g: 'Sistema', t: 'Perfiles de autorización' },
    /* A13 integración: miga de la pantalla de firma y WORM en su ruta limpia
       (/admin_firma_worm) y en el alias .html. */
    'admin_firma_worm':     { g: 'Sistema', t: 'Firma digital y WORM' },
    'admin_firma_worm.html':{ g: 'Sistema', t: 'Firma digital y WORM' },
    /* A12 integración: miga de la consola de integraciones en su ruta limpia
       (/admin_integraciones) y en el alias .html. */
    'admin_integraciones':  { g: 'Sistema', t: 'Integraciones del ecosistema' },
    'admin_integraciones.html': { g: 'Sistema', t: 'Integraciones del ecosistema' },
    /* A6 integración: miga de la torre de control de IA. La página se sirve
       como /admin_ia.html (no tiene alias de ruta limpia); el ancla #torre no
       forma parte del nombre de página. */
    'admin_ia.html':        { g: 'Sistema', t: 'Torre de control de IA' },
    /* Páginas de la ampliación, con migas por módulo (Portafolio/Finanzas o Gestión). */
    /* Centros de operación y capacidades. */
    'v62':                  { g: 'Sistema', t: 'Centro de capacidades' },
    'ola7':                 { g: 'Sistema', t: 'Centro de operación estratégica' },
    'ola7.html':            { g: 'Sistema', t: 'Centro de operación estratégica' },
    'v62.html':             { g: 'Sistema', t: 'Centro de capacidades' },
    'portafolio_inicio.html': { g: 'Portafolio de Proyectos', t: 'Portafolio de Proyectos' },
    'portafolio_inicio':      { g: 'Portafolio de Proyectos', t: 'Portafolio de Proyectos' },
    'finanzas_inicio.html':   { g: 'Finanzas y Contabilidad', t: 'Finanzas y Contabilidad' },
    'finanzas_inicio':        { g: 'Finanzas y Contabilidad', t: 'Finanzas y Contabilidad' },
    'gobierno_portafolio':    { g: 'Portafolio de Proyectos', t: 'Gobierno de portafolio' },
    'gobierno_portafolio.html': { g: 'Portafolio de Proyectos', t: 'Gobierno de portafolio' },
    'plan_financiero.html':   { g: 'Finanzas y Contabilidad', t: 'Plan financiero driver-based' },
    'plan_financiero':        { g: 'Finanzas y Contabilidad', t: 'Plan financiero driver-based' },
    'contabilidad.html':      { g: 'Finanzas y Contabilidad', t: 'Contabilidad de planificación' },
    'contabilidad':           { g: 'Finanzas y Contabilidad', t: 'Contabilidad de planificación' },
    'optimizador_exacto.html':{ g: 'Portafolio de Proyectos', t: 'Optimizador exacto' },
    'optimizador_exacto':     { g: 'Portafolio de Proyectos', t: 'Optimizador exacto' },
    'optimizador_multiobjetivo.html': { g: 'Portafolio de Proyectos', t: 'Optimizador multiobjetivo' },
    'optimizador_multiobjetivo': { g: 'Portafolio de Proyectos', t: 'Optimizador multiobjetivo' },
    'roadmap.html':           { g: 'Portafolio de Proyectos', t: 'Roadmap de portafolio' },
    'roadmap':                { g: 'Portafolio de Proyectos', t: 'Roadmap de portafolio' },
    'multiproyecto.html':     { g: 'Portafolio de Proyectos', t: 'CPM multiproyecto' },
    'multiproyecto':          { g: 'Portafolio de Proyectos', t: 'CPM multiproyecto' },
    'gantt_maestro.html':     { g: 'Portafolio de Proyectos', t: 'Gantt maestro' },
    'gantt_maestro':          { g: 'Portafolio de Proyectos', t: 'Gantt maestro' },
    'capacidad_nivelacion.html': { g: 'Portafolio de Proyectos', t: 'Nivelación de capacidad' },
    'capacidad_nivelacion':   { g: 'Portafolio de Proyectos', t: 'Nivelación de capacidad' },
    'agile_backlog.html':     { g: 'Gestión Proyectos', t: 'Backlog ágil' },
    'agile_backlog':          { g: 'Gestión Proyectos', t: 'Backlog ágil' },
    'safe_pi.html':           { g: 'Gestión Proyectos', t: 'SAFe · PI Planning' },
    'safe_pi':                { g: 'Gestión Proyectos', t: 'SAFe · PI Planning' },
    'colaboracion_notificaciones.html': { g: 'Gestión Proyectos', t: 'Colaboración y avisos' },
    'colaboracion_notificaciones': { g: 'Gestión Proyectos', t: 'Colaboración y avisos' },
    'proyecto':             { g: 'Portafolio', t: 'Detalle de proyecto', p: ['portafolio'] },
    'process_detail.html':  { g: 'Control', t: 'Detalle de proceso' },
    'solicitud_detail.html':{ g: 'Control', t: 'Detalle de solicitud' },
    'idea_detail':          { g: 'Control', t: 'Detalle de idea', p: ['intake'] }
  };

  /* ---------------------------------------------------------------------
     Utilidades
     --------------------------------------------------------------------- */
  /* ============================================================
     Traducción de etiquetas (assets/config.js)
     Sin configuración guardada devuelve el español de siempre, así que
     el comportamiento actual no cambia.
     ============================================================ */
  var I18N_GRUPO = {
    'Principal': 'nav.principal',
    'Portafolio': 'nav.portafolio',
    'Gobierno': 'nav.gobierno',
    'Demanda e intake': 'nav.demandaGrupo',
    'Riesgo y cambio': 'nav.riesgo',
    'Control': 'nav.control',
    'Sistema': 'nav.sistema'
  };
  var I18N_ITEM = {
    'inicio': 'nav.inicio', 'mi_trabajo': 'nav.miTrabajo',
    /* B5 integración: etiqueta traducible del enlace al asistente. */
    'asistente': 'nav.asistente',
    'portafolio': 'nav.catalogo', 'priorizacion': 'nav.priorizacion',
    'beneficios': 'nav.beneficios', 'dependencias': 'nav.dependencias',
    /* A11 integración: etiquetas traducibles de los enlaces a las pestañas
       del bloque A11 de /beneficios (medición, no verificado, recuperación). */
    'beneficios-a11-medicion': 'nav.beneficiosMedicion',
    'beneficios-a11-verificacion': 'nav.beneficiosNoVerificado',
    'beneficios-a11-recuperacion': 'nav.beneficiosRecuperacion',
    'gobernanza': 'nav.compuertas', 'portal': 'nav.matriz',
    'reportes': 'nav.reportes', 'reportes-paquetes': 'nav.paquetes', 'lecciones': 'nav.lecciones',
    'agile': 'nav.agileB7',
    'analitica': 'nav.analitica',
    /* A1 integración: etiqueta traducible del enlace al optimizador. */
    'optimizador-a1': 'nav.optimizadorA1',
    'estrategia': 'nav.cierreB2', 'estrategia-cierre': 'nav.cierreB2',
    'riesgos': 'nav.riesgos', 'issues': 'nav.issues', 'cambios': 'nav.cambios',
    'riesgo-cuantitativo': 'nav.riesgoCuantitativo',
    'evm': 'nav.evm', 'index_v6': 'nav.monitoreo',
    'stakeholders': 'nav.stakeholders', 'intake': 'nav.demandaF01',
    'intake-agente': 'nav.demandaAgente', 'intake-bandeja': 'nav.demandaBandeja',
    'fuente': 'nav.trazabilidad', 'admin_usuarios': 'nav.usuarios',
    'admin_perfiles': 'nav.perfiles', 'configuracion': 'nav.configuracion', 'formatos': 'nav.formatos', 'registro_formato': 'nav.formatos',
    'colaboracion': 'nav.colaboracion',
    /* A13 integración: etiqueta traducible del enlace de firma y WORM. */
    'admin_firma_worm': 'nav.firmaWorm',
    /* A12 integración: etiqueta traducible del enlace de integraciones. */
    'admin_integraciones': 'nav.integraciones',
    /* A6 integración: etiqueta traducible del enlace de la torre de control IA. */
    'admin_ia_torre': 'nav.torreIA'
  };

  function tr(clave, respaldo) {
    if (window.APP_CFG && typeof APP_CFG.t === 'function') {
      try { return APP_CFG.t(clave, respaldo); } catch (e) {}
    }
    return respaldo;
  }
  function trGrupo(nombre) { return tr(I18N_GRUPO[nombre], nombre); }
  function trItem(item) {
    var clave = I18N_ITEM[item.key];
    return clave ? tr(clave, item.t) : item.t;
  }

  /* Devuelve la etiqueta visible de un href segun el mapa de navegacion */
  function etiquetaDeRuta(href) {
    var base = String(href || '').split('#')[0].split('?')[0].toLowerCase();
    var modelo = navModelo();
    for (var i = 0; i < modelo.length; i++) {
      var it = modelo[i].items;
      for (var j = 0; j < it.length; j++) {
        if (it[j].u.split('#')[0].split('?')[0].toLowerCase() === base) {
          return trItem(it[j]);
        }
      }
    }
    return '';
  }

  function esc(s) { return window.esc(s); }
  function leer(clave, def) {
    try { return localStorage.getItem(clave) || def; } catch (e) { return def; }
  }
  function guardar(clave, v) {
    try { localStorage.setItem(clave, v); } catch (e) {}
  }
  function borrar(clave) {
    try { localStorage.removeItem(clave); } catch (e) {}
  }
  function sesion() {
    try {
      return JSON.parse(sessionStorage.getItem(CLAVE_SESION) ||
                        localStorage.getItem(CLAVE_SESION) || 'null');
    } catch (e) { return null; }
  }

  /* Clave de página actual (nombre de archivo sin extensión, o nombre con .html
     para las que se sirven por ruta limpia) */
  function paginaActual() {
    var ruta = (location.pathname || '/').toLowerCase();
    /* V6.1: /formato/<Fxx> usa la misma pagina del motor de formatos. */
    if (/\/formato\/f\d{2}\/?$/.test(ruta)) return 'formato_detalle';
    var p = (location.pathname || '/').split('/').pop();
    if (!p || p === '/') return 'inicio';
    return p;
  }

  /* Construye la ruta del enlace respetando índices con ancla */
  function href(u) {
    return u;
  }

  /* Rutas absolutas para los enlaces del shell: una ruta relativa dentro de
     /gestion/ resolvía a /gestion/<archivo> y devolvía 404 (P0-02). */
  function absoluta(u) {
    u = String(u || '');
    if (!u || u.charAt(0) === '/' || u.charAt(0) === '#' || /^https?:/i.test(u)) return u;
    return '/' + u;
  }

  /* El saneador de URLs del producto (assets/seguridad_dom.js) convierte en
     «#» cualquier href relativo. Los accesos curados del NAV son relativos
     desde la V5.1; se absolutizan antes de pintar para que el rail no pierda
     destinos. Los nuevos salen del registro ya con ruta absoluta. */
  function normalizarNav() {
    NAV.forEach(function (g) {
      g.items.forEach(function (it) { it.u = absoluta(it.u); });
    });
  }

  /* ---------------------------------------------------------------------
     RAIL
     --------------------------------------------------------------------- */
  /* V6.1 · Cobertura total del menú del shell.
     El rail clásico nació con 17 accesos directos. La Tríada se alimenta del
     registro único de funciones, así que el shell también lo consume: sobre
     los accesos curados se añaden las funciones registradas que falten, en su
     grupo canónico. Una sola fuente de verdad para ambos menús. */
  var GRUPOS_CANON = [
    'Principal', 'Portafolio', 'Planificación', 'Gobierno',
    'Riesgo y cambio', 'Control', 'Finanzas', 'Gestión Proyectos', 'Sistema'
  ];
  var GRUPO_CANONICO = {
    'Portafolio de Proyectos': 'Portafolio',
    'Planificación Estratégica': 'Planificación',
    'Gobierno Oficina': 'Gobierno',
    'Finanzas y Contabilidad': 'Finanzas',
    'Control y datos': 'Control'
  };
  var ICONO_GRUPO = {
    'Principal': '🏠', 'Portafolio': '🗂️', 'Planificación': '🎯',
    'Gobierno': '⚖️', 'Riesgo y cambio': '⚠️', 'Control': '📊',
    'Finanzas': '💹', 'Gestión Proyectos': '📋', 'Sistema': '⚙️'
  };
  var NAV_COMPLETA = null;
  var DIRECTORIO_PEDIDO = false;

  /* Clave de ruta tolerante a /ruta, /ruta.html y barra final. Conserva el
     ancla para que los accesos profundos de la Ola 7 no se colapsen en una
     sola entrada al completar el rail desde el registro. */
  function rutaClave(u) {
    var s = String(u || '').toLowerCase();
    var ancla = '';
    var p = s.indexOf('#');
    if (p >= 0) { ancla = s.slice(p); s = s.slice(0, p); }
    s = s.split('?')[0];
    s = s.replace(/^\/+/, '').replace(/\/+$/, '');
    return s.replace(/\.html$/, '') + ancla;
  }
  function navModelo() { return NAV_COMPLETA || NAV; }
  function grupoCanonico(g) { return GRUPO_CANONICO[g] || g; }

  /* Construye el modelo completo: curados primero y registro después, sin
     duplicar rutas. El grupo de cada función sale de grupo_rail. */
  function combinarNav(registro) {
    var vistos = {};
    var grupos = {};
    GRUPOS_CANON.forEach(function (g) { grupos[g] = []; });

    function agregar(grupo, item) {
      var k = rutaClave(item.u);
      if (!grupo || !grupos[grupo] || vistos[k]) { return; }
      vistos[k] = true;
      grupos[grupo].push(item);
    }

    /* 1 · Accesos curados, en el orden en que ya estaban. */
    NAV.forEach(function (g) {
      g.items.forEach(function (it) {
        agregar(grupoCanonico(g.grupo), {
          t: it.t, u: absoluta(it.u), i: it.i, key: it.key, tk: it.tk
        });
      });
    });

    /* 2 · Funciones del registro que aún no tienen entrada. Los accesos de
       menú Ola 7 (subfunciones) se distribuyen por propósito. */
    var funciones = ((registro && registro.funciones) || [])
      .concat((registro && registro.subfunciones) || []);
    funciones.slice().sort(function (a, b) {
      if (a.nivel !== b.nivel) { return a.nivel - b.nivel; }
      return String(a.titulo).localeCompare(String(b.titulo), 'es');
    }).forEach(function (f) {
      var grupo = grupoCanonico(f.grupo_rail || f.grupo);
      var k = rutaClave(f.ruta);
      if (!grupo || !grupos[grupo] || vistos[k]) { return; }
      agregar(grupo, {
        t: f.titulo,
        u: f.ruta,
        i: ICONO_GRUPO[grupo] || '📄',
        key: f.id || k
      });
    });

    /* 3 · El manual no es una función de producto, pero debe seguir a un clic. */
    agregar('Principal', {
      t: 'Manual de usuario', u: '/manual/', i: '📖', key: 'manual'
    });

    return GRUPOS_CANON.filter(function (g) { return grupos[g].length; })
      .map(function (g) { return { grupo: g, items: grupos[g] }; });
  }

  function navItemsHtml() {
    var actual = (location.pathname || '/').toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    var hashActual = (location.hash || '').replace(/^#/, '');
    var html = '';
    navModelo().forEach(function (g) {
      html += '<div class="gestion-nav-group">' + esc(trGrupo(g.grupo)) + '</div>';
      g.items.forEach(function (it) {
        /* El hash forma parte de la identidad: sin el, el ancla de
           Priorización y Catálogo (misma ruta) quedaban activas a la vez. */
        var partes = it.u.split('#');
        var base = partes[0].split('?')[0].toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '');
        var hashIt = partes[1] || '';
        var act = (base === actual) && (hashIt === hashActual) ? ' act' : '';
        var cnt = '';
        if (it.cnt) {
          var tip = it.cnt === '!'
            ? '\u00a1Requiere atenci\u00f3n inmediata!'
            : (it.cnt + ' elemento' + (it.cnt > 1 ? 's' : '') + ' pendiente' + (it.cnt > 1 ? 's' : ''));
          cnt = '<span class="cnt' + (it.cnt === '!' ? ' alerta' : '') + '" title="' + esc(tip) + '">'
              + (it.cnt === '!' ? '!' : it.cnt) + '</span>';
        }
        var _t = trItem(it);
        html += '<a class="gestion-nav-item' + act + '" href="' + esc(href(it.u)) + '"'
             + ' title="' + esc(_t) + '" data-key="' + esc(it.key) + '"'
             + (act ? ' aria-current="page"' : '') + '>'
             + '<span class="ic" aria-hidden="true">' + it.i + '</span>'
             + '<span class="tx">' + esc(_t) + '</span>' + cnt + '</a>';
      });
    });
    return html;
  }

  function cabeceraDeGrupo(nav, grupo) {
    var cabeceras = nav.querySelectorAll('.gestion-nav-group');
    for (var i = 0; i < cabeceras.length; i++) {
      if (grupoCanonico((cabeceras[i].textContent || '').trim()) === grupo) {
        return cabeceras[i];
      }
    }
    return null;
  }

  function crearItemNav(it) {
    var a = document.createElement('a');
    var destino = absoluta(it.u).split('#');
    var actual = (location.pathname || '/').toLowerCase()
      .replace(/\.html$/, '').replace(/\/+$/, '');
    var base = destino[0].split('?')[0].toLowerCase()
      .replace(/\.html$/, '').replace(/\/+$/, '');
    var hashActual = (location.hash || '').replace(/^#/, '');
    a.className = 'gestion-nav-item';
    a.href = absoluta(it.u);
    var texto = trItem(it);
    a.title = texto;
    a.setAttribute('data-key', it.key || rutaClave(it.u));
    if (base === actual && (!destino[1] || destino[1] === hashActual)) {
      a.classList.add('act');
      a.setAttribute('aria-current', 'page');
    }
    var ic = document.createElement('span');
    ic.className = 'ic';
    ic.setAttribute('aria-hidden', 'true');
    ic.textContent = it.i || '📄';
    var tx = document.createElement('span');
    tx.className = 'tx';
    tx.textContent = texto;
    a.appendChild(ic);
    a.appendChild(tx);
    return a;
  }

  /* Añade al rail solo las funciones que aún no estén pintadas. No reemplaza
     el innerHTML: preserva los enlaces que otros módulos inyectan (por
     ejemplo, las anclas A11 de beneficios). */
  function integrarDirectorio() {
    var nav = document.querySelector('aside.gestion-rail nav.gestion-rail-nav');
    if (!nav || !NAV_COMPLETA) { return; }
    var vistos = {};
    Array.prototype.forEach.call(nav.querySelectorAll('a.gestion-nav-item'), function (a) {
      vistos[rutaClave(a.getAttribute('href'))] = true;
    });

    var pendientes = {};
    NAV_COMPLETA.forEach(function (g) {
      g.items.forEach(function (it) {
        var k = rutaClave(it.u);
        if (vistos[k]) { return; }
        (pendientes[g.grupo] = pendientes[g.grupo] || []).push(it);
      });
    });

    GRUPOS_CANON.forEach(function (grupo) {
      var items = pendientes[grupo] || [];
      if (!items.length) { return; }
      var cab = cabeceraDeGrupo(nav, grupo);
      if (!cab) {
        cab = document.createElement('div');
        cab.className = 'gestion-nav-group';
        cab.textContent = trGrupo(grupo);
        /* Insertar en el orden canónico, no al final: el rail del shell y el
           de la Tríada deben leer las secciones en el mismo orden. */
        var ref = null;
        var desde = GRUPOS_CANON.indexOf(grupo);
        for (var sig = desde + 1; sig < GRUPOS_CANON.length; sig++) {
          ref = cabeceraDeGrupo(nav, GRUPOS_CANON[sig]);
          if (ref) { break; }
        }
        nav.insertBefore(cab, ref || null);
      }
      var siguiente = cab.nextElementSibling;
      while (siguiente && !(siguiente.classList &&
                            siguiente.classList.contains('gestion-nav-group'))) {
        siguiente = siguiente.nextElementSibling;
      }
      items.forEach(function (it) {
        nav.insertBefore(crearItemNav(it), siguiente || null);
      });
    });

    nav.setAttribute('data-completo', '1');
    if (window.APP_SHELL) { window.APP_SHELL.nav = NAV_COMPLETA; }
    /* El observador de aria-current vuelve a marcar la página actual. */
    depurarAriaActual();
  }

  function cargarDirectorio() {
    if (DIRECTORIO_PEDIDO || typeof fetch !== 'function') { return; }
    DIRECTORIO_PEDIDO = true;
    // Mismo registro versionado que usa la Tríada; cache revalidable por ETag.
    fetch('/assets/registro_funciones.json', {
      credentials: 'same-origin', cache: 'default'
    }).then(function (r) {
      if (!r.ok) { throw new Error('registro no disponible'); }
      return r.json();
    }).then(function (d) {
      if (!d || !d.funciones || !d.funciones.length) { return; }
      NAV_COMPLETA = combinarNav(d);
      integrarDirectorio();
    }).catch(function () {
      /* Sin registro se conserva el menú curado: nunca se queda sin navegar. */
    });
  }

  function construirRail() {
    var html = '';

    /* Marca */
    html += '<a class="gestion-rail-brand" href="inicio.html" title="Inicio — ' + esc((window.APP_MARCA && APP_MARCA.nombre) || 'Plataforma PGE') + '">'
         + '<img src="/assets/marca/isotipo.png" alt="PLATAFORMA · Nombre Cliente">'
         + '<span class="rb-txt"><span class="rb-n">' + esc((window.APP_MARCA && APP_MARCA.nombre) || 'Plataforma PGE') + '</span>'
         + '<span class="rb-s">Gobierno Oficina</span></span></a>';

    /* Selector de áreas: visible en el menú hamburguesa de móvil (P0-01).
       Las tres áreas están siempre a un toque, aunque la barra de pestañas
       no quepa en el ancho de la pantalla. */
    html += '<div class="gestion-rail-areas" aria-label="Áreas del sistema">'
         + '<a href="/inicio.html" data-area="general">🏢 <span>' + esc(tr('gestion.tabOficinaCorta', 'Oficina')) + '</span></a>'
         + '<a href="/gestion/inicio.html" data-area="gestion">📊 <span>' + esc(tr('gestion.tabGestionCorta', 'Gestión')) + '</span></a>'
         + '<a href="/gestion/planificacion_estrategica.html" data-area="estrategia">🎯 <span>' + esc(tr('gestion.tabEstrategiaCorta', 'Estrategia')) + '</span></a>'
         + '</div>';

    /* Navegación */
    html += '<nav class="gestion-rail-nav" aria-label="Navegación principal">'
         + navItemsHtml() + '</nav>';

    /* Pie: administración rápida. Rutas absolutas: desde /gestion/ una ruta
       relativa resolvería a /gestion/admin_usuarios.html (404). */
    html += '<div class="gestion-rail-foot">'
         + '<a class="gestion-nav-item" href="/admin_usuarios.html" title="Administración de usuarios">'
         + '<span class="ic" aria-hidden="true">⚙️</span><span class="tx">Administración</span></a>'
         + '</div>';

    /* Toggle */
    html += '<button class="gestion-rail-toggle" id="gestionRailToggle" '
         + 'title="Colapsar menú" aria-label="Colapsar menú lateral">‹</button>';

    return html;
  }

  /* ---------------------------------------------------------------------
     TOPBAR
     --------------------------------------------------------------------- */
  function construirTop() {
    var pag = paginaActual();
    var info = PAGINAS[pag] || PAGINAS[pag.toLowerCase()] || { g: 'PLATAFORMA', t: 'Vista' };
    /* V6.1: el detalle de formato muestra su codigo en la miga. */
    var mFormato = (location.pathname || '').match(/\/formato\/(F\d{2})/i);
    if (mFormato) {
      info = { g: 'Portafolio', t: 'Formato ' + mFormato[1].toUpperCase() };
    }
    /* A15 v2: /gestion/reportes es la pagina integrada de paquetes ejecutivos;
       /reportes en la raiz sigue siendo el generador de reportes F08. */
    if (pag === 'reportes' &&
        (location.pathname || '').toLowerCase().indexOf('/gestion/') !== -1) {
      info = { g: 'Gobierno', t: 'Paquetes ejecutivos' };
    }
    /* A2 integración: /gestion/riesgos y su alias son el riesgo cuantitativo;
       /riesgos y /riesgos.html de la raíz siguen siendo el registro F05. */
    if ((pag === 'riesgos' || pag === 'riesgos.html') &&
        (location.pathname || '').toLowerCase().indexOf('/gestion/') !== -1) {
      info = { g: 'Riesgo y cambio', t: 'Riesgo cuantitativo de cartera' };
    }
    var s = sesion();
    var nombre = (s && (s.nombre || s.usuario)) || 'BRRD';
    var rol = (s && s.rol) || 'Director de PLATAFORMA (U01)';
    var ini = (nombre || 'BR').substring(0, 2).toUpperCase();

    /* En el propio home el breadcrumb es solo "Inicio", sin duplicar.
       En /gestion/inicio.html la miga debe identificar el área (P1-10):
       «Inicio / Gestión Proyectos / Tablero del área». */
    var enGestionRuta = (location.pathname || '').toLowerCase().indexOf('/gestion/') !== -1;
    if (pag === 'inicio' || pag === 'inicio.html') {
      var crumbsHome = enGestionRuta
        ? '<div class="gestion-crumbs" aria-label="Ubicación">'
          + '<a href="/inicio.html">Inicio</a><span class="sep">/</span>'
          + '<a href="/gestion/inicio.html">' + esc(tr('gestion.area', 'Gestión Proyectos')) + '</a>'
          + '<span class="sep">/</span><span class="now">Tablero del área</span></div>'
        : '<div class="gestion-crumbs" aria-label="Ubicación"><span class="now">Inicio</span></div>';
      return ''
        + '<button class="gestion-btn gestion-burger" id="gestionBurger" aria-label="Abrir menú">☰</button>'
        + crumbsHome
        + '<div class="gestion-top-act">'
        + '  <div class="gestion-search" id="gestionSearch" role="button" tabindex="0" aria-label="Buscar en el producto">'
        + '    <span class="si" aria-hidden="true">🔍</span><span class="st">' + esc(tr('top.buscar', 'Buscar…')) + '</span>'
        + '    <span class="k">Ctrl K</span></div>'
        + '  <button class="gestion-btn" id="gestionGuardarVista" title="Guardar esta vista con un nombre"'
      + '          aria-label="Guardar vista">⭐</button>'
      + '  <button class="gestion-btn" id="gestionTema" title="Cambiar tema" aria-label="Cambiar tema">🌙</button>'
      + '  <a class="gestion-btn gestion-asistente-btn" href="/asistente" title="Abrir el asistente"'
      + '     aria-label="Abrir el asistente">✨<span class="lbl"> Asistente</span></a>'
        + '  <div class="gestion-user">'
        + '    <button class="gestion-user-btn" id="gestionUserBtn" aria-haspopup="true" aria-expanded="false">'
        + '      <span class="gestion-avatar">' + esc(ini) + '</span>'
        + '      <span class="gestion-user-meta"><span class="un">' + esc(nombre) + '</span>'
        + '        <span class="ur">' + esc(rol) + '</span></span>'
        + '      <span class="gestion-user-dot" aria-hidden="true">▾</span>'
        + '    </button>'
        + '    <div class="gestion-menu" id="gestionMenu" role="menu">'
        + '      <div class="gestion-menu-head"><div class="un">' + esc(nombre) + '</div>'
        + '        <div class="ur">' + esc(rol) + '</div>'
        + '        <div id="gestionChipAltas" class="gestion-chip-altas" hidden></div></div>'
        + '      <a href="/mi_trabajo.html" role="menuitem">✅ Mi trabajo</a>'
        + '      <a href="/admin_perfiles.html" role="menuitem">🔐 Permisos</a>'
        + '      <a href="/admin_usuarios.html" role="menuitem">👤 Usuarios</a>'
        + '      <hr>'
      + '      <button id="gestionReset" role="menuitem">↺ Reiniciar aplicativo</button>'
      + '      <button id="gestionSalir" class="danger" role="menuitem">⏻ Cerrar sesión</button>'
        + '    </div></div></div>';
    }

    var crumbs = '<div class="gestion-crumbs" aria-label="Ubicación">'
      + '<a href="/inicio.html">Inicio</a>'
      + '<span class="sep">/</span>';

    /* Enlace real del grupo: su primer item en el rail (antes era "#").
       Las migas usan nombres heredados («Portafolio de Proyectos»), así que
       se normalizan al grupo canónico que comparten shell y Tríada. */
    var grupoInfo = grupoCanonico(info.g || '');
    if (grupoInfo && grupoInfo !== 'Principal') {
      var urlGrupo = '';
      var modelo = navModelo();
      for (var gi = 0; gi < modelo.length; gi++) {
        if (modelo[gi].grupo === grupoInfo && modelo[gi].items.length) {
          urlGrupo = modelo[gi].items[0].u;
          break;
        }
      }
      crumbs += (urlGrupo
        ? '<a href="' + esc(absoluta(urlGrupo)) + '">' + esc(trGrupo(grupoInfo)) + '</a>'
        : '<span class="now" style="color:#64748b;font-weight:600">' + esc(trGrupo(grupoInfo)) + '</span>')
        + '<span class="sep">/</span>';
    }
    /* Padre: etiqueta legible desde el NAV (antes mostraba el href crudo). */
    if (info.p && info.p.length) {
      var padreHref = info.p[0];
      var padreLabel = etiquetaDeRuta(padreHref) || padreHref;
      crumbs += '<a href="' + esc(absoluta(padreHref)) + '">' + esc(padreLabel) + '</a>'
             + '<span class="sep">/</span>';
    }
    /* Titulo de la vista + ID del registro cuando la URL lo trae. */
    var idReg = '';
    try {
      var qp = new URLSearchParams(location.search);
      var candidato = qp.get('id') || qp.get('proyecto') || qp.get('folio') || '';
      if (candidato) idReg = ' · ' + candidato;
    } catch (e) {}
    crumbs += '<span class="now">' + esc(info.t) + esc(idReg) + '</span></div>';

    var html = ''
      + '<button class="gestion-btn gestion-burger" id="gestionBurger" aria-label="Abrir menú">☰</button>'
      + crumbs
      + '<div class="gestion-top-act">'
      + '  <div class="gestion-search" id="gestionSearch" role="button" tabindex="0"'
      + '       aria-label="Buscar en el producto">'
      + '    <span class="si" aria-hidden="true">🔍</span>'
      + '    <span class="st">' + esc(tr('top.buscar', 'Buscar…')) + '</span>'
      + '    <span class="k">Ctrl K</span>'
      + '  </div>'
      + '  <button class="gestion-btn" id="gestionGuardarVista" title="Guardar esta vista con un nombre"'
      + '          aria-label="Guardar vista">⭐</button>'
      + '  <button class="gestion-btn" id="gestionTema" title="Cambiar tema" aria-label="Cambiar tema">🌙</button>'
      + '  <a class="gestion-btn gestion-asistente-btn" href="/asistente" title="Abrir el asistente"'
      + '     aria-label="Abrir el asistente">✨<span class="lbl"> Asistente</span></a>'
      + '  <div class="gestion-user">'
      + '    <button class="gestion-user-btn" id="gestionUserBtn" aria-haspopup="true" aria-expanded="false">'
      + '      <span class="gestion-avatar">' + esc(ini) + '</span>'
      + '      <span class="gestion-user-meta">'
      + '        <span class="un">' + esc(nombre) + '</span>'
      + '        <span class="ur">' + esc(rol) + '</span>'
      + '      </span>'
      + '      <span class="gestion-user-dot" aria-hidden="true">▾</span>'
      + '    </button>'
      + '    <div class="gestion-menu" id="gestionMenu" role="menu">'
      + '      <div class="gestion-menu-head">'
      + '        <div class="un">' + esc(nombre) + '</div>'
      + '        <div class="ur">' + esc(rol) + '</div>'
      + '        <div id="gestionChipAltas" class="gestion-chip-altas" hidden></div>'
      + '      </div>'
      + '      <a href="/mi_trabajo.html" role="menuitem">✅ Mi trabajo</a>'
      + '      <a href="/admin_perfiles.html" role="menuitem">🔐 Permisos</a>'
      + '      <a href="/admin_usuarios.html" role="menuitem">👤 Usuarios</a>'
      + '      <hr>'
      + '      <button id="gestionSalir" class="danger" role="menuitem">⏻ Cerrar sesión</button>'
      + '    </div>'
      + '  </div>'
      + '</div>';
    return html;
  }

  /* ---------------------------------------------------------------------
     MONTAJE
     --------------------------------------------------------------------- */
  function montar() {
    /* No aplicar en login ni en una vista sin shell */
    if (document.body.hasAttribute('data-no-shell')) return;
    var pag = paginaActual().toLowerCase();
    if (pag === 'login' || pag === 'login.html') return;

    document.body.classList.add('has-shell');
    normalizarNav();

    /* Enlace de salto global (H-09): apunta al contenido principal de la vista. */
    var main = document.querySelector('main, [role="main"]');
    if (main && !document.querySelector('a.gestion-skip')) {
      if (!main.id) main.id = 'contenido-principal';
      var skip = document.createElement('a');
      skip.className = 'gestion-skip';
      skip.href = '#' + main.id;
      skip.textContent = 'Saltar al contenido';
      document.body.insertBefore(skip, document.body.firstChild);
    }

    /* Rail */
    var rail = document.createElement('aside');
    rail.className = 'gestion-rail';
    rail.id = 'gestionRail';
    rail.innerHTML = construirRail();
    document.body.insertBefore(rail, document.body.firstChild);

    /* El rail no debe auto-scrollarse por foco, anclaje o repintado: solo se
       mueve cuando el usuario usa rueda, arrastre o barra del ratón. */
    var railNav = rail.querySelector('.gestion-rail-nav');
    if (railNav) {
      var railY = railNav.scrollTop;
      var railIntencion = false;
      var railRestaurando = false;
      ['wheel', 'pointerdown', 'mousedown', 'touchstart'].forEach(function (evt) {
        railNav.addEventListener(evt, function () { railIntencion = true; }, { passive: true });
      });
      railNav.addEventListener('scroll', function () {
        if (railIntencion) {
          railY = railNav.scrollTop;
          return;
        }
        if (railRestaurando) return;
        if (Math.abs(railNav.scrollTop - railY) > 0.5) {
          railRestaurando = true;
          railNav.scrollTop = railY;
          railRestaurando = false;
        }
      }, { passive: true });
      /* Al cargar una vista, el foco puede intentar revelar el ítem activo.
         Se conserva la posición que tenía el usuario. */
      railNav.addEventListener('focusin', function () {
        if (railIntencion) return;
        var y = railY;
        setTimeout(function () { if (!railIntencion) railNav.scrollTop = y; }, 0);
      });
    }

    /* Topbar */
    var top = document.createElement('div');
    top.className = 'gestion-top';
    top.id = 'gestionTop';
    top.setAttribute('role', 'banner');
    top.innerHTML = construirTop();
    document.body.insertBefore(top, document.body.firstChild);

    /* El rail se completa con el registro único de funciones. El menú curado
       queda visible mientras llega; si el fetch falla, no se bloquea nada. */
    cargarDirectorio();

    /* Estado inicial del rail: manda la preferencia de Configuración
       (APP_CFG.rail). Si no está colapsado, se respeta el último estado manual
       guardado con el botón del rail (comportamiento anterior). */
    var cfgIni = null;
    try { cfgIni = (window.APP_CFG && typeof APP_CFG.get === 'function') ? APP_CFG.get() : null; } catch (e) { cfgIni = null; }
    var railColapsado = (cfgIni && cfgIni.rail === 'colapsado') || leer(CLAVE_RAIL, '0') === '1';
    if (railColapsado) {
      document.body.classList.add('rail-min');
    }

    /* Tema unificado: se combinan la preferencia de Configuración y la clave
       histórica gestion_tema, para no perder el tema ya elegido por el usuario. */
    var temaOscuro = (cfgIni && cfgIni.tema === 'oscuro') || leer(CLAVE_TEMA, 'claro') === 'oscuro';
    document.body.classList.toggle('dark', temaOscuro);
    /* Sincroniza la configuración con el estado real (una sola verdad visible
       en la página de Configuración). */
    if (cfgIni && window.APP_CFG && typeof APP_CFG.guardar === 'function') {
      try {
        var sync = {};
        if (cfgIni.rail !== (railColapsado ? 'colapsado' : 'expandido')) sync.rail = railColapsado ? 'colapsado' : 'expandido';
        if (cfgIni.tema !== (temaOscuro ? 'oscuro' : 'claro')) sync.tema = temaOscuro ? 'oscuro' : 'claro';
        if (Object.keys(sync).length) APP_CFG.guardar(sync);
      } catch (e) {}
    }
    actualizarIconoTema();

    /* Reacción en vivo a los cambios hechos en Configuración (misma pestaña). */
    if (window.APP_CFG && typeof APP_CFG.alCambiar === 'function') {
      APP_CFG.alCambiar(function (cfg) {
        if (!cfg || !document.body) return;
        var colapsado = cfg.rail === 'colapsado';
        document.body.classList.toggle('rail-min', colapsado);
        if (typeof reflejarToggle === 'function') reflejarToggle();
        guardar(CLAVE_RAIL, colapsado ? '1' : '0');
        var oscuro = cfg.tema === 'oscuro';
        document.body.classList.toggle('dark', oscuro);
        guardar(CLAVE_TEMA, oscuro ? 'oscuro' : 'claro');
        actualizarIconoTema();
      });
    }

    /* Eventos */
    var tg = document.getElementById('gestionRailToggle');
    /* El botón anuncia su estado: colapsar/expandir el menú lateral. */
    function reflejarToggle() {
      if (!tg) return;
      var min = document.body.classList.contains('rail-min');
      tg.textContent = min ? '›' : '‹';
      tg.setAttribute('aria-expanded', min ? 'false' : 'true');
      tg.title = min ? 'Expandir menú' : 'Colapsar menú';
      tg.setAttribute('aria-label', min ? 'Expandir menú lateral' : 'Colapsar menú lateral');
    }
    reflejarToggle();
    tg.addEventListener('click', function () {
      var min = document.body.classList.toggle('rail-min');
      reflejarToggle();
      guardar(CLAVE_RAIL, min ? '1' : '0');
      /* Refleja el cambio en Configuración para que ambas vistas coincidan. */
      if (window.APP_CFG && typeof APP_CFG.guardar === 'function') {
        try { APP_CFG.guardar({ rail: min ? 'colapsado' : 'expandido' }); } catch (e) {}
      }
    });

    var bv = document.getElementById('gestionGuardarVista');
    if (bv) bv.addEventListener('click', vistaGuardar);

    document.getElementById('gestionTema').addEventListener('click', function () {
      var oscuro = document.body.classList.toggle('dark');
      guardar(CLAVE_TEMA, oscuro ? 'oscuro' : 'claro');
      if (window.APP_CFG && typeof APP_CFG.guardar === 'function') {
        try { APP_CFG.guardar({ tema: oscuro ? 'oscuro' : 'claro' }); } catch (e) {}
      }
      actualizarIconoTema();
    });

    var ubtn = document.getElementById('gestionUserBtn');
    var menu = document.getElementById('gestionMenu');
    ubtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var on = menu.classList.toggle('on');
      ubtn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { vistasPintarMenu(); consultarAltas(); }
    });
    document.addEventListener('click', function (ev) {
      if (!menu.contains(ev.target) && ev.target !== ubtn) {
        menu.classList.remove('on');
        ubtn.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        var estabaAbierto = menu.classList.contains('on');
        menu.classList.remove('on');
        ubtn.setAttribute('aria-expanded', 'false');
        /* Al cerrar con Escape, el foco vuelve al botón que abrió el menú. */
        if (estabaAbierto && menu.contains(document.activeElement)) {
          try { ubtn.focus(); } catch (e) {}
        }
        if (document.body.classList.contains('rail-open')) {
          document.body.classList.remove('rail-open');
          var burgEsc = document.getElementById('gestionBurger');
          if (burgEsc) burgEsc.setAttribute('aria-expanded', 'false');
        }
      }
    });
    /* Elegir una entrada del menú de usuario lo cierra, como un menú nativo. */
    menu.addEventListener('click', function (ev) {
      var destino = ev.target && ev.target.closest ? ev.target.closest('a, button') : null;
      if (!destino) return;
      menu.classList.remove('on');
      ubtn.setAttribute('aria-expanded', 'false');
    });

    var br = document.getElementById('gestionReset');
    if (br) br.addEventListener('click', reiniciarDemo);
    consultarAltas();

    document.getElementById('gestionSalir').addEventListener('click', function () {
      borrar(CLAVE_SESION);
      try { sessionStorage.removeItem(CLAVE_SESION); } catch (e) {}
      location.href = 'login.html?salir=1';
    });

    /* Buscador: usa el command palette existente si está, si no abre /api/buscar */
    function abrirBusqueda() {
      /* La paleta del shell funciona en TODAS las vistas, tanto si la
         pagina carga interfaz.js como si no. */
      paletaAbrir();
    }
    var sc = document.getElementById('gestionSearch');
    sc.addEventListener('click', abrirBusqueda);
    sc.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrirBusqueda(); }
    });

    /* Menú móvil */
    var burg = document.getElementById('gestionBurger');
    if (burg) {
      burg.setAttribute('aria-controls', 'gestionRail');
      burg.addEventListener('click', function () {
        var abierto = document.body.classList.toggle('rail-open');
        burg.setAttribute('aria-expanded', abierto ? 'true' : 'false');
      });
      document.addEventListener('click', function (ev) {
        if (document.body.classList.contains('rail-open') &&
            !rail.contains(ev.target) && ev.target !== burg) {
          document.body.classList.remove('rail-open');
          burg.setAttribute('aria-expanded', 'false');
        }
      });
    }

    /* Añadir data-label a celdas para el modo tarjeta (responsive) */
    prepararTablasResponsive();
    observarTablas();

    /* Skip-link de accesibilidad hacia el contenido principal.
       Un único enlace por página (P2-02): si la vista carga
       accesibilidad.js, ese módulo es el dueño del skip link y aquí no se
       dibuja nada; en las pocas vistas sin ese módulo el shell lo aporta. */
    var main = document.querySelector('main');
    if (main && !main.id) main.id = 'gestion-main';
    var haySkipAccesible = document.querySelector('a.skip-link, a.gestion-skip');
    var cargaAccesibilidad = !!document.querySelector('script[src*="accesibilidad.js"]');
    if (main && !haySkipAccesible && !cargaAccesibilidad) {
      var skip = document.createElement('a');
      skip.className = 'gestion-skip';
      skip.href = '#' + (main.id || 'gestion-main');
      skip.textContent = 'Saltar al contenido';
      document.body.insertBefore(skip, document.body.firstChild);
    }

    /* Integrar la Ayuda en la topbar: deja de flotar sobre el contenido */
    integraAyuda();

    /* V6.1 · Capa global de adopción (task-73): botón «Guía», entradas del
       menú de usuario y aviso de shell montado. */
    integraAdopcion();

    /* Marcar la sección activa aunque la URL use ancla */
    marcarActivo();
  }

  /* ---------------------------------------------------------------------
     V6.1 · CAPA GLOBAL DE ADOPCIÓN
     El módulo `assets/adopcion_ux.js` puede ejecutarse antes o después del
     shell (config.js lo inyecta de forma asíncrona). Aquí se le pide que se
     integre si ya está, y siempre se emite `gestion:shell-listo` para que se
     integre si llega más tarde. Sin el módulo, el shell funciona igual.
     --------------------------------------------------------------------- */
  function integraAdopcion() {
    if (window.APP_UX && typeof APP_UX.integrarShell === 'function') {
      try { APP_UX.integrarShell(); } catch (e) {}
    }
    try {
      document.dispatchEvent(new CustomEvent('gestion:shell-listo', {
        detail: { pagina: paginaActual() }
      }));
    } catch (e) {}
  }

  /* Mueve el boton flotante de Ayuda a la barra superior del shell.
     Si la Ayuda aun no se ha inyectado, se reintenta al cargar. */
  /* Botón de Ayuda NATIVO del shell (P3 del informe).
     Antes el shell "robaba" el botón flotante de ayuda.js con reintentos y
     un MutationObserver: si ayuda.js tardaba, el flotante reaparecía unos
     instantes sobre el contenido. Ahora el botón nace en la topbar y
     ayuda.js no dibuja el flotante cuando hay shell. */
  function integraAyuda() {
    var act = document.querySelector('.gestion-top-act');
    if (!act || document.getElementById('gestionAyudaBtn')) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gestion-btn gestion-ayuda-btn';
    btn.id = 'gestionAyudaBtn';
    btn.title = 'Ayuda y definiciones (F1)';
    btn.setAttribute('aria-label', 'Ayuda y definiciones');
    btn.innerHTML = '<span aria-hidden="true">?</span><span class="lbl">'
      + esc(tr('top.ayuda', 'Ayuda')) + '</span>';
    btn.addEventListener('click', function () {
      if (window.AYUDA && typeof AYUDA.abrir === 'function') AYUDA.abrir();
      else if (window.AYUDA && typeof AYUDA.alternar === 'function') AYUDA.alternar();
      else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1' }));
    });

    /* Se inserta antes del toggle de tema para agrupar las acciones */
    var tema = document.getElementById('gestionTema');
    if (tema && tema.parentNode === act) act.insertBefore(btn, tema);
    else act.appendChild(btn);

    /* Si ayuda.js ya había dibujado su flotante, se retira: el nativo manda */
    var flotante = document.getElementById('ayudaBtn');
    if (flotante && flotante.parentNode) flotante.parentNode.removeChild(flotante);
  }


  /* ============================================================
     PALETA DE COMANDOS GLOBAL (Ctrl+K)
     Disponible en todas las vistas porque vive en el shell, no en
     interfaz.js. Combina navegacion local (instantanea) con registros
     del backend (con debounce).
     ============================================================ */
  var _paleta = null;
  var _paletaSel = 0;
  var _paletaItems = [];
  var _paletaTimer = null;
  var _paletaFoco = null;

  function paletaHTML() {
    return '<div class="gestion-pal-ov" id="gestionPalOv" role="dialog" aria-modal="true"'
      + ' aria-label="Buscar en el producto">'
      + '  <div class="gestion-pal">'
      + '    <div class="gestion-pal-in">'
      + '      <span aria-hidden="true">🔍</span>'
      + '      <input id="gestionPalQ" type="text" autocomplete="off" spellcheck="false"'
      + '             placeholder="Buscar vistas, proyectos, procesos…"'
      + '             aria-label="Término de búsqueda" aria-controls="gestionPalList">'
      + '      <span class="k">Esc</span>'
      + '    </div>'
      + '    <div class="gestion-pal-list" id="gestionPalList" role="listbox"></div>'
      + '    <div class="gestion-pal-foot">'
      + '      <span><b>↑↓</b> navegar</span><span><b>Enter</b> abrir</span>'
      + '      <span><b>Esc</b> cerrar</span>'
      + '    </div>'
      + '  </div></div>';
  }

  function paletaAbrir() {
    if (!_paleta) {
      var d = document.createElement('div');
      d.innerHTML = paletaHTML();
      _paleta = d.firstChild;
      document.body.appendChild(_paleta);
      _paleta.addEventListener('click', function (ev) {
        if (ev.target === _paleta) paletaCerrar();
      });
      var inp = document.getElementById('gestionPalQ');
      inp.addEventListener('input', function () {
        paletaBuscar(inp.value);
      });
      inp.addEventListener('keydown', paletaTecla);
    }
    _paleta.classList.add('on');
    _paletaFoco = document.activeElement;
    var q = document.getElementById('gestionPalQ');
    q.value = '';
    paletaBuscar('');
    setTimeout(function () { q.focus(); }, 30);
  }

  function paletaCerrar() {
    if (_paleta) _paleta.classList.remove('on');
    /* devuelve el foco a quien abrió la paleta (accesibilidad) */
    try { if (_paletaFoco && _paletaFoco.focus) _paletaFoco.focus(); } catch (e) {}
    _paletaFoco = null;
  }

  function paletaTecla(ev) {
    if (ev.key === 'Escape') { ev.preventDefault(); paletaCerrar(); return; }
    if (ev.key === 'Tab') {
      /* el foco no debe escapar de la paleta */
      ev.preventDefault();
      var campo = document.getElementById('gestionPalQ');
      if (campo) campo.focus();
      return;
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      _paletaSel = Math.min(_paletaSel + 1, _paletaItems.length - 1);
      paletaPintarSeleccion();
      return;
    }
    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      _paletaSel = Math.max(_paletaSel - 1, 0);
      paletaPintarSeleccion();
      return;
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      var it = _paletaItems[_paletaSel];
      if (it) { paletaCerrar(); location.href = it.u; }
    }
  }

  function paletaPintarSeleccion() {
    var cont = document.getElementById('gestionPalList');
    if (!cont) return;
    var filas = cont.querySelectorAll('.gestion-pal-row');
    for (var i = 0; i < filas.length; i++) {
      filas[i].classList.toggle('sel', i === _paletaSel);
      if (i === _paletaSel) filas[i].scrollIntoView({ block: 'nearest' });
    }
  }

  /* Navegacion local: índice de las TRES áreas del producto (P1-06).
     Antes solo listaba 8 vistas de Oficina: buscar «plan» devolvía dos
     procesos y no la Planificación Estratégica. Ahora se indexan las tres
     áreas, las anclas del plan y sinónimos de uso frecuente; las rutas son
     absolutas para que funcionen desde /gestion/ y desde la raíz. */
  var SINONIMOS = {
    plan: ['estrategia', 'planificacion', 'okr', 'objetivo', 'plan'],
    estrategia: ['plan', 'planificacion', 'okr', 'objetivo', 'estrategia'],
    okr: ['objetivo', 'estrategia', 'plan', 'kpi'],
    presupuesto: ['costo', 'costos', 'evm', 'presupuesto', 'financiero', 'portafolio'],
    costo: ['costos', 'evm', 'presupuesto'],
    informe: ['reporte', 'reportes', 'informe'],
    reporte: ['reportes', 'informe', 'reporte'],
    config: ['configuracion', 'ajustes', 'idioma', 'tema'],
    tarea: ['mi trabajo', 'pendiente', 'tarea'],
    riesgo: ['riesgos', 'riesgo'],
    cambio: ['cambios', 'rfc', 'cambio'],
    ayuda: ['ayuda', 'definicion', 'glosario'],
    permiso: ['perfiles', 'permisos', 'usuarios'],
    proyecto: ['portafolio', 'proyectos', 'catalogo', 'cartera'],
    cronograma: ['gantt', 'cronograma', 'plan', 'edt', 'red'],
    kpi: ['seguimiento', 'okr', 'indicador', 'meta']
  };
  var CLAVES = {
    inicio: 'home portada inicio', mi_trabajo: 'tareas pendientes trabajo',
    portafolio: 'proyectos catalogo cartera portafolio',
    priorizacion: 'prioridad priorizacion ranking', beneficios: 'beneficios valor',
    dependencias: 'dependencias', gobernanza: 'compuertas gates gobernanza',
    portal: 'matriz gobierno', reportes: 'reportes informes', lecciones: 'lecciones actas',
    riesgos: 'riesgos', 'riesgo-cuantitativo': 'riesgo cuantitativo cartera monte carlo tornado correlaciones van perdida', issues: 'issues incidentes', cambios: 'rfc cambios',
    evm: 'evm costo presupuesto valor ganado', index_v6: 'monitoreo dashboard',
    stakeholders: 'interesados stakeholders', intake: 'demanda solicitudes',
    formatos: 'formatos f01 f20 registrar imprimir enviar guardar',
    formato_detalle: 'formato registro f01 f20 imprimir enviar guardar',
    registro_formato: 'formatos f01 f20', fuente: 'trazabilidad',
    admin_usuarios: 'usuarios', admin_perfiles: 'permisos perfiles',
    configuracion: 'configuracion ajustes idioma tema',
    tablero: 'tablero gestion inicio', proyectos: 'proyectos cartera',
    plantillas: 'plantillas cronograma', progreso: 'seguimiento avance',
    cronograma: 'gantt cronograma plan kanban tablero', red: 'red pert',
    recursos: 'recursos carga trabajo', costos: 'costos evm presupuesto',
    lookahead: 'kanban lookahead', lineasbase: 'lineas base',
    configuracion_cronograma: 'configuracion cronograma ajustes',
    simulacion: 'simulacion intercambio', calendario: 'calendario',
    uso: 'uso tareas recursos', informes: 'informes reportes cronograma',
    lineal: 'cronograma lineal', edt: 'edt wbs', productividad: 'productividad metrajes',
    administracion_cronograma: 'administracion cronograma',
    nivelacion: 'nivelacion recursos', escenarios: 'escenarios comparados',
    mapa: 'mapa estrategia', objetivos: 'objetivos okr', iniciativas: 'iniciativas proyectos',
    programas: 'programas', alertas: 'alertas desviaciones', seguimiento: 'seguimiento kpi medicion',
    versiones: 'versiones aprobar versionar snapshot', importar: 'importar csv plan',
    decisiones: 'decisiones aprobadas', gobernanza: 'gobernanza reglas',
    estrategia: 'trazabilidad plan estrategico objetivo iniciativa proyecto'
  };

  function catalogoPaleta() {
    var out = [];
    var areaItems = [
      ['Gobierno Oficina', '/inicio.html', '🏢', 'gobierno oficina'],
      ['Gestión Proyectos', '/gestion/inicio.html', '📊', 'gestion proyectos'],
      ['Planificación Estratégica', '/gestion/planificacion_estrategica.html', '🎯', 'estrategia plan okr']
    ];
    areaItems.forEach(function (a) {
      out.push({ area: 'Áreas', tipo: 'Área', titulo: a[0], sub: 'Cambiar de módulo',
                 u: a[1], ico: a[2], kw: a[3] });
    });
    navModelo().forEach(function (g) {
      g.items.forEach(function (it) {
        out.push({ area: 'Oficina', tipo: 'Vista', titulo: trItem(it),
                   sub: trGrupo(g.grupo), u: absoluta(it.u), ico: it.i,
                   kw: CLAVES[it.key] || '' });
      });
    });
    var area = window.APP_AREA;
    if (area && area.MENU_GESTION) {
      area.MENU_GESTION.forEach(function (g) {
        g.items.forEach(function (it) {
          out.push({ area: 'Gestión', tipo: 'Vista',
                     titulo: it.tk ? tr(it.tk, it.t) : it.t,
                     sub: g.tk ? tr(g.tk, g.grupo) : g.grupo,
                     u: absoluta(it.u), ico: it.i, kw: CLAVES[it.key] || '' });
        });
      });
    }
    if (area && area.MENU_ESTRATEGIA) {
      area.MENU_ESTRATEGIA.forEach(function (g) {
        g.items.forEach(function (it) {
          var u = String(it.u || '');
          if (u.charAt(0) === '#') u = '/gestion/planificacion_estrategica.html' + u;
          out.push({ area: 'Estrategia', tipo: u.indexOf('#') >= 0 ? 'Sección' : 'Vista',
                     titulo: it.tk ? tr(it.tk, it.t) : it.t,
                     sub: g.tk ? tr(g.tk, g.grupo) : g.grupo,
                     u: u, ico: it.i, kw: CLAVES[it.key] || '' });
        });
      });
    }
    return out;
  }

  function paletaNav(term) {
    var t = normalizar(term);
    var expansiones = [t];
    if (SINONIMOS[t]) {
      SINONIMOS[t].forEach(function (s) { expansiones.push(normalizar(s)); });
    }
    var catalogo = catalogoPaleta();
    var grupos = [];
    ['Áreas', 'Oficina', 'Gestión', 'Estrategia'].forEach(function (nombreArea) {
      var items = catalogo.filter(function (x) {
        if (x.area !== nombreArea) return false;
        if (!t) return true;
        var heno = normalizar(x.titulo + ' ' + x.sub + ' ' + x.tipo + ' ' + x.kw);
        for (var i = 0; i < expansiones.length; i++) {
          if (heno.indexOf(expansiones[i]) >= 0) return true;
        }
        return false;
      });
      if (!items.length) return;
      if (!t) {
        var tope = nombreArea === 'Áreas' ? 3
          : (nombreArea === 'Estrategia' ? 11 : (nombreArea === 'Gestión' ? 9 : 8));
        items = items.slice(0, tope);
      }
      grupos.push({
        titulo: nombreArea,
        items: items.map(function (x) {
          return { tipo: x.tipo, titulo: x.titulo, sub: x.sub, u: x.u, ico: x.ico };
        })
      });
    });
    return grupos;
  }

  function normalizar(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function paletaPintar(grupos) {
    var cont = document.getElementById('gestionPalList');
    if (!cont) return;
    _paletaItems = [];
    var html = '';
    grupos.forEach(function (g) {
      if (!g.items.length) return;
      html += '<div class="gestion-pal-grp">' + esc(g.titulo) + '</div>';
      g.items.forEach(function (it) {
        var idx = _paletaItems.length;
        _paletaItems.push(it);
        html += '<div class="gestion-pal-row' + (idx === _paletaSel ? ' sel' : '') + '"'
          + ' role="option" data-idx="' + idx + '" data-u="' + esc(it.u) + '">'
          + '<span class="ico" aria-hidden="true">' + (it.ico || '•') + '</span>'
          + '<span class="txt"><span class="t">' + esc(it.titulo) + '</span>'
          + (it.sub ? '<span class="s">' + esc(it.sub) + '</span>' : '') + '</span>'
          + '<span class="tag">' + esc(it.tipo) + '</span></div>';
      });
    });
    if (!_paletaItems.length) {
      html = '<div class="gestion-pal-empty">Sin resultados para «'
        + esc((document.getElementById('gestionPalQ') || {}).value || '') + '».</div>';
    }
    /* Contador de resultados en el footer de la paleta */
    var totalItems = _paletaItems.length;
    var foot = _paleta && _paleta.querySelector('.gestion-pal-foot');
    if (foot) {
      foot.innerHTML = '<span>' + totalItems + ' resultado' + (totalItems !== 1 ? 's' : '') + '</span>'
        + '<span><b>\u2191\u2193</b> navegar \u00b7 <b>Enter</b> abrir \u00b7 <b>Esc</b> cerrar</span>';
    }
    cont.innerHTML = html;
    Array.prototype.forEach.call(cont.querySelectorAll('.gestion-pal-row'), function (r) {
      r.addEventListener('click', function () {
        paletaCerrar();
        location.href = r.getAttribute('data-u');
      });
    });
  }

  function paletaBuscar(term) {
    var q = String(term || '').trim();
    _paletaSel = 0;
    /* 1. Navegacion de las tres áreas (siempre, instantánea) */
    var grupos = paletaNav(q.replace(/^>/, ''));
    paletaPintar(grupos);

    /* 2. Registros del backend, con debounce */
    if (_paletaTimer) clearTimeout(_paletaTimer);
    if (q.length < 2 || q.charAt(0) === '>') return;
    _paletaTimer = setTimeout(function () {
      fetch('/api/buscar?q=' + encodeURIComponent(q))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !_paleta) return;
          /* si el usuario ya escribio otra cosa, descartar */
          var actual = (document.getElementById('gestionPalQ') || {}).value || '';
          if (String(actual).trim() !== q) return;
          var regs = (d.resultados || []).slice(0, 10).map(function (x) {
            return {
              tipo: x.tipo === 'proyecto' ? 'Proyecto' : 'Proceso',
              titulo: x.titulo || x.nombre || x.id || '',
              sub: x.id || '',
              u: x.url || '#',
              ico: x.tipo === 'proyecto' ? '📁' : '⚙️'
            };
          });
          if (regs.length) {
            grupos = paletaNav(q.replace(/^>/, ''));
            grupos.push({ titulo: 'Registros', items: regs });
            paletaPintar(grupos);
          }
        })
        .catch(function () { /* sin red: queda solo la navegacion */ });
    }, 180);
  }

  /* Atajo global: Ctrl+K / Cmd+K */
  document.addEventListener('keydown', function (ev) {
    var k = (ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K');
    if (k) {
      ev.preventDefault();
      if (_paleta && _paleta.classList.contains('on')) paletaCerrar();
      else paletaAbrir();
    }
  });


  /* ============================================================
     VISTAS GUARDADAS CON NOMBRE
     Guarda la URL actual (filtros incluidos) bajo un nombre, y la
     expone en el menu de usuario. Clave: gestion_vistas.
     ============================================================ */
  /* Las vistas guardadas son POR USUARIO (P5 del informe): antes dos
     personas del mismo equipo compartían la lista. */
  function claveVistas() {
    var usuario = 'demo';
    try {
      var ses = JSON.parse(sessionStorage.getItem('gestion_sesion') ||
                           localStorage.getItem('gestion_sesion') || 'null');
      if (ses && ses.usuario) usuario = String(ses.usuario).toUpperCase();
    } catch (e) {}
    return 'gestion_vistas_' + usuario;
  }
  var _claveVistasMigrada = false;
  function migrarVistasAntiguas() {
    if (_claveVistasMigrada) return;
    _claveVistasMigrada = true;
    try {
      var viejo = localStorage.getItem('gestion_vistas');
      if (!viejo) return;
      var destino = claveVistas();
      if (!localStorage.getItem(destino)) localStorage.setItem(destino, viejo);
      localStorage.removeItem('gestion_vistas');
    } catch (e) {}
  }

  function vistasLeer() {
    migrarVistasAntiguas();
    try {
      var v = JSON.parse(localStorage.getItem(claveVistas()) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function vistasEscribir(lista) {
    try {
      localStorage.setItem(claveVistas(), JSON.stringify(lista.slice(0, 20)));
    } catch (e) {}
  }

  function vistasPintarMenu() {
    var menu = document.getElementById('gestionMenu');
    if (!menu) return;
    var prev = menu.querySelector('.gestion-vistas-bloque');
    if (prev) prev.remove();

    var lista = vistasLeer();
    var cont = document.createElement('div');
    cont.className = 'gestion-vistas-bloque';

    var h = document.createElement('div');
    h.className = 'gestion-menu-etq';
    h.textContent = lista.length ? 'Vistas guardadas' : 'Sin vistas guardadas';
    cont.appendChild(h);

    lista.forEach(function (v, i) {
      var fila = document.createElement('div');
      fila.className = 'gestion-vista-fila';
      var a = document.createElement('a');
      a.href = v.url;
      a.className = 'gestion-vista-ir';
      a.innerHTML = '<span aria-hidden="true">⭐</span><span class="gestion-vista-n"></span>';
      a.querySelector('.gestion-vista-n').textContent = v.nombre;
      a.title = v.url;
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'gestion-vista-del';
      del.setAttribute('aria-label', 'Eliminar la vista ' + v.nombre);
      del.textContent = '✕';
      del.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var l = vistasLeer();
        l.splice(i, 1);
        vistasEscribir(l);
        vistasPintarMenu();
      });
      fila.appendChild(a);
      fila.appendChild(del);
      cont.appendChild(fila);
    });
    menu.insertBefore(cont, menu.querySelector('hr') || null);
  }

  function vistaGuardar() {
    var sugerido = (document.querySelector('.gestion-crumbs .now') || {}).textContent || 'Vista';
    var nombre = window.prompt(
      'Nombre para esta vista (se guarda con los filtros actuales):',
      sugerido.trim().substring(0, 60));
    if (nombre === null) return;
    nombre = String(nombre).trim();
    if (!nombre) return;
    var lista = vistasLeer();
    /* reemplazar si ya existe una con el mismo nombre */
    lista = lista.filter(function (v) { return v.nombre !== nombre; });
    lista.unshift({
      nombre: nombre,
      url: location.pathname.replace(/^\//, '') + location.search + location.hash,
      fecha: new Date().toISOString()
    });
    vistasEscribir(lista);
    vistasPintarMenu();
    if (window.UX42 && UX42.toast) {
      UX42.toast('Vista «' + nombre + '» guardada.', 'ok', { titulo: 'Vistas guardadas' });
    }
  }


  /* ============================================================
     P2 del informe — estado del aplicativo y reinicio con interfaz
     Sin esto el presentador dependía de curl para volver al estado
     limpio y no había ninguna señal de que hubiera datos modificados.
     ============================================================ */
  var _altas = { riesgos: 0, cambios: 0, total: 0, hay_altas: false };

  function consultarAltas() {
    return fetch('/api/demo/altas')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return _altas;
        _altas = {
          riesgos: d.riesgos || 0,
          cambios: d.cambios || 0,
          total: d.total || 0,
          hay_altas: !!d.hay_altas
        };
        pintarChipAltas();
        return _altas;
      })
      .catch(function () { return _altas; });
  }

  function pintarChipAltas() {
    var chip = document.getElementById('gestionChipAltas');
    if (!chip) return;
    if (!_altas.hay_altas) {
      chip.hidden = true;
      chip.textContent = '';
      return;
    }
    chip.hidden = false;
    var partes = [];
    if (_altas.riesgos) partes.push(_altas.riesgos + ' riesgo' + (_altas.riesgos === 1 ? '' : 's'));
    if (_altas.cambios) partes.push(_altas.cambios + ' RFC');
    chip.textContent = '● Datos modificados · ' + partes.join(' · ');
    chip.title = 'Hay altas guardadas en disco que no forman parte del estado base del aplicativo. '
               + 'Usa «Reiniciar aplicativo» para volver a los 28 riesgos y 16 RFC originales.';
  }

  function reiniciarDemo() {
    var confirmar = true;
    try {
      confirmar = window.confirm(
        '¿Reiniciar el aplicativo?\n\nSe borrarán las altas guardadas'
        + (_altas.total ? ' (' + _altas.total + ')' : '')
        + ' y se volverá al estado base: 28 riesgos y 16 RFC.');
    } catch (e) {}
    if (!confirmar) return;

    fetch('/api/demo/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.ok) throw new Error('respuesta no válida');
        _altas = { riesgos: 0, cambios: 0, total: 0, hay_altas: false };
        pintarChipAltas();
        if (window.UX42 && UX42.toast) {
          UX42.toast('Demo reiniciado: ' + d.riesgos + ' riesgos y ' + d.cambios + ' RFC.',
            'ok', { titulo: 'Estado limpio' });
        }
        setTimeout(function () { location.reload(); }, 600);
      })
      .catch(function () {
        if (window.UX42 && UX42.toast) {
          UX42.toast('No se pudo reiniciar el aplicativo.', 'error', { titulo: 'Reiniciar' });
        }
      });
  }

  function actualizarIconoTema() {
    var b = document.getElementById('gestionTema');
    if (!b) return;
    var oscuro = document.body.classList.contains('dark');
    b.textContent = oscuro ? '☀️' : '🌙';
    b.title = oscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro';
  }

  /* Añade data-label a las celdas usando el texto del <th> correspondiente */
  /* P1 — Observa el DOM para re-etiquetar las tablas que se pintan de
     forma asincrona despues del arranque del shell. Sin esto, 7 vistas
     quedaban sin etiqueta en movil porque solo se preparaban una vez. */
  var _obsTablas = null;
  var _pendienteTablas = null;
  function observarTablas() {
    if (_obsTablas || typeof MutationObserver === 'undefined') return;
    _obsTablas = new MutationObserver(function (mutaciones) {
      var hayTabla = false;
      for (var i = 0; i < mutaciones.length && !hayTabla; i++) {
        var m = mutaciones[i];
        if (m.type !== 'childList') continue;
        for (var j = 0; j < m.addedNodes.length; j++) {
          var n = m.addedNodes[j];
          if (n.nodeType !== 1) continue;
          if (n.tagName === 'TABLE' || (n.querySelector && n.querySelector('table'))) {
            hayTabla = true;
            break;
          }
        }
      }
      if (!hayTabla) return;
      if (_pendienteTablas) clearTimeout(_pendienteTablas);
      _pendienteTablas = setTimeout(function () {
        prepararTablasResponsive();
      }, 120);
    });
    _obsTablas.observe(document.body, { childList: true, subtree: true });
  }

  function prepararTablasResponsive() {
    var tablas = document.querySelectorAll('main table, .content table, .wrap table');
    Array.prototype.forEach.call(tablas, function (tb) {
      if (tb.getAttribute('data-cards') === 'no') return;
      tb.classList.add('gestion-cards');
      var ths = tb.querySelectorAll('thead th');
      if (!ths.length) return;
      /* accesibilidad: scope en los th */
      Array.prototype.forEach.call(ths, function (th) {
        if (!th.hasAttribute('scope')) th.setAttribute('scope', 'col');
      });
      var etiquetas = [];
      Array.prototype.forEach.call(ths, function (th) {
        etiquetas.push((th.textContent || '').trim());
      });
      Array.prototype.forEach.call(tb.querySelectorAll('tbody tr'), function (tr) {
        var tds = tr.querySelectorAll('td');
        if (tds.length !== etiquetas.length) return;   /* colspan: se omite */
        Array.prototype.forEach.call(tds, function (td, i) {
          if (!td.hasAttribute('data-label')) {
            td.setAttribute('data-label', etiquetas[i] || '');
          }
        });
      });
    });
  }

  function marcarActivo() {
    var actual = paginaActual().toLowerCase();
    var hash = (location.hash || '').replace(/^#/, '');
    /* Si un área (Gestión) administra el rail, su menú se marca solo: aquí
       no se toca, o se le quitaría la marca activa. */
    var navArea = document.querySelector('.gestion-rail-nav[data-area]');
    if (navArea && navArea.getAttribute('data-area') === 'gestion') return;
    var sinHtml = function (s) { return String(s || '').replace(/\.html$/, ''); };
    Array.prototype.forEach.call(
      document.querySelectorAll('.gestion-nav-item'), function (a) {
        var href = a.getAttribute('href') || '';
        var partes = href.split('#');
        var base = partes[0].split('?')[0].toLowerCase();
        var h = partes[1] || '';
        var esActual = (sinHtml(base) === sinHtml(actual))
                        && h === hash;
        if (esActual) {
          a.classList.add('act');
          a.setAttribute('aria-current', 'page');
        } else {
          a.classList.remove('act');
          a.removeAttribute('aria-current');
        }
      });
  }

  /* ---------------------------------------------------------------------
     A2 integración · aria-current correcto en enlaces que comparten nombre.
     accesibilidad.js marca como página actual todo enlace cuyo nombre de
     archivo coincide con el de la URL. Con dos vistas que comparten nombre
     (/riesgos y /gestion/riesgos) eso marca de más: aquí se valida el destino
     real de cada ítem del riel y se retira la marca equivocada; la miga nunca
     lleva aria-current (el tramo actual es un span). El ítem correcto lo marca
     area.js (área de Gestión) o marcarActivo() (resto de vistas).
     --------------------------------------------------------------------- */
  function rutaNormal(u) {
    try {
      var ruta = new URL(u, location.href).pathname.toLowerCase();
      return ruta.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    } catch (e) { return ''; }
  }

  /* Destino resuelto de un ítem: ruta sin .html y hash (sin «#»). */
  function destinoDe(a) {
    try {
      var url = new URL(a.getAttribute('href') || '', location.href);
      return {
        p: url.pathname.toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/',
        h: (url.hash || '').replace(/^#/, '')
      };
    } catch (e) { return { p: '', h: '' }; }
  }

  function depurarAriaActual() {
    var actual = rutaNormal(location.pathname);
    var hash = (location.hash || '').replace(/^#/, '');
    /* Planificación Estratégica navega por anclas; sin hash el tramo «mapa»
       es el vigente (area.js usa la misma regla). */
    if (!hash && actual.indexOf('/gestion/planificacion_estrategica') !== -1) {
      hash = 'mapa';
    }
    Array.prototype.forEach.call(
      document.querySelectorAll('.gestion-nav-item[aria-current]'), function (a) {
        var destino = destinoDe(a);
        /* Un ítem con ancla solo es actual si la ruta y el ancla coinciden;
           el ítem de la vista (sin ancla) se conserva con cualquier ancla. */
        var vale = destino.p === actual &&
                   (!destino.h || destino.h === hash);
        if (!vale) { a.removeAttribute('aria-current'); }
      });
    Array.prototype.forEach.call(
      document.querySelectorAll('.gestion-crumbs a[aria-current]'), function (a) {
        a.removeAttribute('aria-current');
      });
  }

  function vigilarAriaActual() {
    depurarAriaActual();
    if (typeof MutationObserver === 'undefined' || document.body.__gestionAriaVigia) {
      return;
    }
    document.body.__gestionAriaVigia = true;
    new MutationObserver(function () { depurarAriaActual(); }).observe(
      document.body, { subtree: true, childList: true, attributes: true,
                       attributeFilter: ['aria-current'] });
  }

  /* ---------------------------------------------------------------------
     INICIALIZACIÓN
     --------------------------------------------------------------------- */
  function init() {
    montar();
    vigilarAriaActual();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.APP_SHELL = {
    version: '6.1.0',
    nav: NAV,
    pagina: paginaActual,
    temaOscuro: function (v) {
      if (v === undefined) return document.body.classList.contains('dark');
      document.body.classList.toggle('dark', !!v);
      guardar(CLAVE_TEMA, v ? 'oscuro' : 'claro');
      if (window.APP_CFG && typeof APP_CFG.guardar === 'function') {
        try { APP_CFG.guardar({ tema: v ? 'oscuro' : 'claro' }); } catch (e) {}
      }
      actualizarIconoTema();
    },
    refrescar: function () {
      prepararTablasResponsive();
      marcarActivo();
    },
    /* V6.1 · Puente con la capa de adopción (assets/adopcion_ux.js). */
    guia: function () {
      if (window.APP_UX && typeof APP_UX.abrirGuia === 'function') return APP_UX.abrirGuia();
      return false;
    },
    novedades: function () {
      if (window.APP_UX && typeof APP_UX.abrirNovedades === 'function') return APP_UX.abrirNovedades();
      return false;
    },
    ayudaRapida: function () {
      if (window.APP_UX && typeof APP_UX.abrirAyuda === 'function') return APP_UX.abrirAyuda();
      return false;
    },
    ux: function () {
      if (window.APP_UX && typeof APP_UX.estado === 'function') {
        try { return APP_UX.estado(); } catch (e) { return null; }
      }
      return null;
    }
  };

  /* V6.1 · Tríada — capa de cobertura (directorio + Ctrl K).
     ACTIVA POR DEFECTO en V6.1. Escape: ?triada=0 o localStorage['gestion_triada']='0'.
     ?triada=1 fuerza la activación aunque el almacenamiento diga lo contrario. */
  (function cargaTriada() {
    var activa = true;
    var q = location.search || '';
    if (/[?&]triada=0\b/.test(q)) {
      activa = false;
    } else if (/[?&]triada=1\b/.test(q)) {
      activa = true;
    } else {
      try {
        /* La preferencia de Configuración · Apariencia manda sobre la clave
           suelta: gestion_config.triada = 'triada' | 'clasica'. */
        var _crudo = window.localStorage.getItem('gestion_config');
        var _cfg = _crudo ? JSON.parse(_crudo) : null;
        if (_cfg && _cfg.triada === 'clasica') {
          activa = false;
        } else if (_cfg && _cfg.triada === 'triada') {
          activa = true;
        } else {
          activa = window.localStorage.getItem('gestion_triada') !== '0';
        }
      } catch (e) {
        activa = true;
      }
    }
    if (!activa || document.getElementById('gestionTriadaCss')) return;
    var ref = document.querySelector('script[src$="shell.js"], script[src*="/shell."]');
    var base = ref ? String(ref.getAttribute('src')).replace(/[^/]*$/, '') : 'assets/';
    var lk = document.createElement('link');
    lk.id = 'gestionTriadaCss';
    lk.rel = 'stylesheet';
    lk.href = base + 'v6/triada.css';
    document.head.appendChild(lk);
    var sc = document.createElement('script');
    sc.src = base + 'v6/triada.js';
    sc.async = false;
    document.body.appendChild(sc);
    var orb = document.createElement('script');
    orb.src = base + 'v6/orbita.js';
    orb.async = false;
    document.body.appendChild(orb);
  })();
})();
