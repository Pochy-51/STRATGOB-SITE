/* V6.1 · ARQ-07: extraído de portal (bloque inline) */

(function () {
  'use strict';

  /* ============================================================
     PERFILES DE USUARIO (filas de la matriz)
     ============================================================ */
  var PERFILES = [
    { id:'direccion', n:'Dirección y Gobierno', d:'Presidencia, CPO, Junta y Oficial de Cumplimiento: decisiones de inversión, apetito de riesgo y compuertas.', badge:'Decide' },
    { id:'gestion',       n:'PLATAFORMA y Métodos',        d:'Director de PLATAFORMA, U02 Portafolio, U03 Demanda y U04 Métodos: priorización, compuertas y estándares.', badge:'Gobierna' },
    { id:'entrega',   n:'Entrega y Proyectos',  d:'Gerentes de proyecto, analistas y arquitectos: plan, riesgos, cambios y avance del día a día.', badge:'Ejecuta' },
    { id:'operacion', n:'Operación y Sucursal', d:'Operaciones, red de oficinas, contact center y mesa de servicio: solicitudes y continuidad.', badge:'Opera' },
    { id:'datos',     n:'Datos y Tecnología',   d:'CDO, CIO, analítica y arquitectura: calidad de dato, IA, ciberseguridad e integración.', badge:'Construye' },
    { id:'control',   n:'Control y Auditoría',  d:'Riesgos (U08), auditoría interna y externa, SIB: evidencia, trazabilidad y cumplimiento.', badge:'Verifica' },
    { id:'mixto',     n:'Usuario Mixto / Comité', d:'Patrocinadores y comités transversales que consultan varias dimensiones sin ejecutar.', badge:'Consulta' }
  ];

  /* ============================================================
     COLUMNAS (tipo de proceso)
     ============================================================ */
  var COLS = [
    { id:'estrategico', n:'Estratégicos',           c:'E01–E09', color:'var(--c-estr)' },
    { id:'predictiva',  n:'Entrega Predictiva',     c:'D01–D09', color:'var(--c-pred)' },
    { id:'agiles',      n:'Ágiles y Digitales',     c:'A01–A06', color:'var(--c-agil)' },
    { id:'operativos',  n:'Operativos',             c:'O01–O09', color:'var(--c-oper)' },
    { id:'parametros',  n:'Parámetros y Config.',   c:'Catálogos', color:'var(--c-param)' },
    { id:'transversal', n:'Transversal / Mi trabajo', c:'Todo el portafolio', color:'var(--c-transv)' }
  ];

  /* ============================================================
     CONTENIDO: perfil -> columna -> lista de enlaces
     Formato de enlace: { t:titulo, u:url, i:icono, g:grupo(opcional) }
     ============================================================ */
  var MENU = {
    direccion: {
      estrategico: [
        { t:'Compuertas G0–G6', u:'gobernanza#linea-compuertas', i:'🚦', g:'Gobierno' },
        { t:'Decisiones del comité', u:'gobernanza#historial', i:'📋', g:'Gobierno' },
        { t:'Umbral de aprobación', u:'gobernanza#umbral', i:'💰', g:'Gobierno' }
      ],
      predictiva: [
        { t:'Reporte de portafolio', u:'reportes?tipo=portafolio&auto=1#generar', i:'📊', g:'Reportes' },
        { t:'Estado del portafolio', u:'portafolio#kpis', i:'📁', g:'Portafolio' },
        { t:'Priorización (score)', u:'portafolio#priorizacion', i:'🎯', g:'Portafolio' }
      ],
      agiles: [
        { t:'Indicadores EVM', u:'evm#tabla-evm', i:'📈', g:'Valor' },
        { t:'Alertas de desempeño', u:'evm#alertas', i:'⚠️', g:'Valor' },
        { t:'Realización de beneficios', u:'beneficios#agregados', i:'💎', g:'Valor' }
      ],
      operativos: [
        { t:'Métricas SLA', u:'inicio_portal.html#sla', i:'⏱️', g:'Operación' },
        { t:'Simulación 100% IA', u:'inicio_portal.html#swim', i:'🤖', g:'Operación' },
        { t:'Riesgos críticos', u:'riesgos#matriz', i:'🔥', g:'Riesgo' }
      ],
      parametros: [
        { t:'Apetito Run/Grow/Transform', u:'portafolio#kpis', i:'⚖️', g:'Configuración' },
        { t:'Compuertas y umbrales', u:'gobernanza#linea-compuertas', i:'🚦', g:'Configuración' },
        { t:'Usuarios de la plataforma', u:'admin_usuarios.html', i:'👥', g:'Administración' }
      ],
      transversal: [
        { t:'KPI del portafolio', u:'inicio_portal.html#kpi', i:'📊', g:'Mi vista' },
        { t:'Matriz de accesos', u:'portal.html#matrix', i:'🗂️', g:'Mi vista' },
        { t:'Tablero general', u:'dashboard', i:'🏠', g:'Navegación' },
        { t:'Reporte ejecutivo', u:'reportes?tipo=portafolio&auto=1#generar', i:'📄', g:'Mi vista' }
      ]
    },

    gestion: {
      estrategico: [
        { t:'Compuertas G0–G6', u:'gobernanza#linea-compuertas', i:'🚦', g:'Compuertas' },
        { t:'Checklist de entregables', u:'gobernanza#checklist', i:'✅', g:'Compuertas' },
        { t:'Condiciones abiertas', u:'gobernanza#condiciones', i:'🔓', g:'Compuertas' },
        { t:'Historial de decisiones', u:'gobernanza#historial', i:'📋', g:'Compuertas' }
      ],
      predictiva: [
        { t:'Estado del portafolio', u:'portafolio#kpis', i:'📁', g:'Portafolio' },
        { t:'Priorización (score)', u:'portafolio#priorizacion', i:'🎯', g:'Portafolio' },
        { t:'Catálogo de proyectos', u:'portafolio#catalogo', i:'🗃️', g:'Portafolio' },
        { t:'Matriz de accesos', u:'portal.html#matrix', i:'🗂️', g:'Navegación' }
      ],
      agiles: [
        { t:'RFC y CCB', u:'cambios#registro', i:'🔀', g:'Cambios' },
        { t:'Filtros de RFC', u:'cambios#filtros', i:'🔎', g:'Cambios' },
        { t:'Lecciones aprendidas', u:'lecciones#buscador', i:'💡', g:'Conocimiento' }
      ],
      operativos: [
        { t:'Procesos por familia', u:'inicio_portal.html#swim', i:'🏊', g:'Procesos' },
        { t:'SLA por familia', u:'inicio_portal.html#sla', i:'⏱️', g:'Procesos' },
        { t:'Entregables', u:'gobernanza#checklist', i:'📦', g:'Procesos' }
      ],
      parametros: [
        { t:'Umbral de aprobación', u:'gobernanza#umbral', i:'💰', g:'Reglas' },
        { t:'Apetito del portafolio', u:'portafolio#kpis', i:'⚖️', g:'Reglas' },
        { t:'Riesgos sin plan', u:'riesgos#registro', i:'🛑', g:'Reglas' },
        { t:'Administración de usuarios', u:'admin_usuarios.html', i:'👥', g:'Administración' },
        { t:'Perfiles y permisos', u:'admin_perfiles.html', i:'🔐', g:'Administración' }
      ],
      transversal: [
        { t:'Tablero general', u:'dashboard', i:'🏠', g:'Navegación' },
        { t:'Mi tablero (KPI)', u:'inicio_portal.html#kpi', i:'📊', g:'Mi vista' },
        { t:'Registro de actividad', u:'inicio_portal.html#debugSection', i:'🖥️', g:'Mi vista' },
        { t:'Gráficas históricas', u:'inicio_portal.html#charts', i:'📉', g:'Mi vista' }
      ]
    },

    entrega: {
      estrategico: [
        { t:'Compuertas del proyecto', u:'proyecto#gates', i:'🚦', g:'Gobierno' },
        { t:'Ficha del proyecto', u:'proyecto#ficha', i:'📇', g:'Gobierno' },
        { t:'Inversión y priorización', u:'proyecto#fin', i:'💵', g:'Gobierno' }
      ],
      predictiva: [
        { t:'Registro de riesgos', u:'riesgos#registro', i:'🛡️', g:'Gestión' },
        { t:'Matriz de calor', u:'riesgos#matriz', i:'🔥', g:'Gestión' },
        { t:'Issues registrados', u:'issues#registro', i:'🚧', g:'Gestión' },
        { t:'RFC y CCB', u:'cambios#registro', i:'🔀', g:'Gestión' }
      ],
      agiles: [
        { t:'Procesos ágiles', u:'inicio_portal.html#swim', i:'🏃', g:'Tableros' },
        { t:'Detalle de proceso', u:'process_detail.html?id=A03#flujo', i:'🔧', g:'Tableros' },
        { t:'Solicitudes en curso', u:'process_detail.html?id=A03#solicitudes', i:'📥', g:'Tableros' },
        { t:'Lecciones', u:'lecciones#buscador', i:'💡', g:'Conocimiento' }
      ],
      operativos: [
        { t:'Dependencias', u:'dependencias#grafo', i:'🔗', g:'Plan' },
        { t:'Ruta crítica', u:'dependencias#ruta-critica', i:'🛤️', g:'Plan' },
        { t:'Simulador de retraso', u:'dependencias#simulador', i:'🧪', g:'Plan' }
      ],
      parametros: [
        { t:'Datos del proyecto', u:'proyecto#desc', i:'📄', g:'Datos' },
        { t:'Dependencias del proyecto', u:'proyecto#dep', i:'🧩', g:'Datos' }
      ],
      transversal: [
        { t:'Mi solicitud', u:'solicitud_detail.html?id=A05-REQ-5901#recorrido', i:'🧭', g:'Mi vista' },
        { t:'Resumen de solicitud', u:'solicitud_detail.html?id=A05-REQ-5901#datos', i:'📋', g:'Mi vista' },
        { t:'Mi tablero', u:'inicio_portal.html#kpi', i:'📊', g:'Mi vista' }
      ]
    },

    operacion: {
      estrategico: [
        { t:'Demanda e intake', u:'intake#registrar', i:'📝', g:'Demanda' },
        { t:'Solicitudes registradas', u:'intake#registradas', i:'📚', g:'Demanda' },
        { t:'Ingreso F01 (alta)', u:'intake', i:'➕', g:'Demanda' }
      ],
      predictiva: [
        { t:'Detalle de solicitud', u:'solicitud_detail.html?id=A05-REQ-5901#identificacion', i:'🔍', g:'Seguimiento' },
        { t:'Recorrido del flujo', u:'solicitud_detail.html?id=A05-REQ-5901#recorrido', i:'🧭', g:'Seguimiento' },
        { t:'Estado de la idea', u:'idea_detail?id=INI-2026-NEG-047#progreso', i:'🚩', g:'Seguimiento' }
      ],
      agiles: [
        { t:'Incidentes y postmortem', u:'process_detail.html?id=A05#flujo', i:'🚨', g:'Operación IA' },
        { t:'Solicitudes del proceso', u:'process_detail.html?id=A05#solicitudes', i:'📥', g:'Operación IA' },
        { t:'Solicitudes sucursal', u:'process_detail.html?id=O01#flujo', i:'🏦', g:'Operación IA' }
      ],
      operativos: [
        { t:'SLA de operación', u:'inicio_portal.html#sla', i:'⏱️', g:'Control' },
        { t:'Procesos operativos', u:'inicio_portal.html#swim', i:'⚙️', g:'Control' },
        { t:'Issues abiertos', u:'issues#registro', i:'🚧', g:'Control' }
      ],
      parametros: [
        { t:'Origen del dato', u:'fuente#origen', i:'🗂️', g:'Trazabilidad' },
        { t:'Registros de la figura', u:'fuente#registros', i:'📑', g:'Trazabilidad' }
      ],
      transversal: [
        { t:'Timeline del trámite', u:'idea_detail?id=INI-2026-NEG-047#timeline-sec', i:'📅', g:'Mi vista' },
        { t:'Estado actual', u:'idea_detail?id=INI-2026-NEG-047#estado-actual', i:'📍', g:'Mi vista' },
        { t:'Información de la idea', u:'idea_detail?id=INI-2026-NEG-047#informacion', i:'📋', g:'Mi vista' }
      ]
    },

    datos: {
      estrategico: [
        { t:'Control financiero EVM', u:'evm#curva', i:'📈', g:'Valor' },
        { t:'Indicadores por proyecto', u:'evm#tabla-evm', i:'📊', g:'Valor' },
        { t:'Resumen del proyecto', u:'evm#resumen-proyecto', i:'📋', g:'Valor' }
      ],
      predictiva: [
        { t:'Gobierno y calidad de datos', u:'proyecto?id=PRY-040#ficha', i:'🗄️', g:'Proyectos TI' },
        { t:'Scoring de crédito IA', u:'proyecto?id=PRY-039#gates', i:'🧠', g:'Proyectos TI' },
        { t:'Nube híbrida', u:'proyecto?id=PRY-004#fin', i:'☁️', g:'Proyectos TI' }
      ],
      agiles: [
        { t:'Discovery de producto', u:'process_detail.html?id=A01#flujo', i:'🔭', g:'Ágil' },
        { t:'Deuda técnica', u:'process_detail.html?id=A06#flujo', i:'🧹', g:'Ágil' },
        { t:'Release CI/CD', u:'process_detail.html?id=A04#flujo', i:'🚀', g:'Ágil' }
      ],
      operativos: [
        { t:'Operación de agentes IA', u:'process_detail.html?id=O06#flujo', i:'🤖', g:'IA' },
        { t:'Gobierno de datos', u:'process_detail.html?id=O07#flujo', i:'🧮', g:'IA' },
        { t:'Eventos recientes', u:'inicio_portal.html#swim', i:'📡', g:'IA' }
      ],
      parametros: [
        { t:'Origen del dato', u:'fuente#origen', i:'🗂️', g:'Linaje' },
        { t:'Registros que componen', u:'fuente#registros', i:'📑', g:'Linaje' }
      ],
      transversal: [
        { t:'Agentes activos', u:'inicio_portal.html#swim', i:'👥', g:'Mi vista' },
        { t:'Gráficas en vivo', u:'inicio_portal.html#charts', i:'📉', g:'Mi vista' },
        { t:'RACI del proyecto', u:'stakeholders#raci', i:'🧩', g:'Mi vista' }
      ]
    },

    control: {
      estrategico: [
        { t:'Compuertas y evidencia', u:'gobernanza#checklist', i:'🚦', g:'Cumplimiento' },
        { t:'Decisiones y actas', u:'gobernanza#historial', i:'📋', g:'Cumplimiento' },
        { t:'Condiciones abiertas', u:'gobernanza#condiciones', i:'🔓', g:'Cumplimiento' }
      ],
      predictiva: [
        { t:'Registro de riesgos', u:'riesgos#registro', i:'🛡️', g:'Riesgo' },
        { t:'Matriz de calor', u:'riesgos#matriz', i:'🔥', g:'Riesgo' },
        { t:'Cambios aprobados (RFC)', u:'cambios#registro', i:'🔀', g:'Cambio' },
        { t:'Issues vencidos', u:'issues#registro', i:'⏰', g:'Cambio' }
      ],
      agiles: [
        { t:'Evidencia y auditoría', u:'process_detail.html?id=O03#flujo', i:'🧾', g:'Operación' },
        { t:'Cambios regulatorios SIB', u:'process_detail.html?id=O02#flujo', i:'⚖️', g:'Operación' },
        { t:'Lecciones y causas', u:'lecciones#buscador', i:'💡', g:'Conocimiento' }
      ],
      operativos: [
        { t:'Cumplimiento regulatorio', u:'proyecto?id=PRY-045#ficha', i:'📕', g:'Regulatorio' },
        { t:'Ley 172-13 y SIB', u:'proyecto?id=PRY-046#ficha', i:'📘', g:'Regulatorio' },
        { t:'Continuidad ISO 22301', u:'proyecto?id=PRY-047#ficha', i:'🛟', g:'Regulatorio' }
      ],
      parametros: [
        { t:'Origen del dato', u:'fuente#origen', i:'🗂️', g:'Trazabilidad' },
        { t:'Registros de la figura', u:'fuente#registros', i:'📑', g:'Trazabilidad' },
        { t:'Umbral de aprobación', u:'gobernanza#umbral', i:'💰', g:'Trazabilidad' }
      ],
      transversal: [
        { t:'Reporte de cierre', u:'reportes?tipo=acta&auto=1#generar', i:'📄', g:'Reportes' },
        { t:'Reporte semanal', u:'reportes?tipo=semanal&auto=1#generar', i:'🗓️', g:'Reportes' },
        { t:'Matriz de accesos', u:'portal.html#matrix', i:'🗂️', g:'Reportes' }
      ]
    },

    mixto: {
      estrategico: [
        { t:'Línea de compuertas', u:'gobernanza#linea-compuertas', i:'🚦', g:'Gobierno' },
        { t:'Umbrales por monto', u:'gobernanza#umbral', i:'💰', g:'Gobierno' }
      ],
      predictiva: [
        { t:'Reporte de portafolio', u:'reportes?tipo=portafolio&auto=1#generar', i:'📊', g:'Reportes' },
        { t:'Steering del comité', u:'reportes?tipo=steering&auto=1#generar', i:'🏛️', g:'Reportes' },
        { t:'Catálogo de proyectos', u:'portafolio#catalogo', i:'🗃️', g:'Portafolio' }
      ],
      agiles: [
        { t:'Matriz poder/interés', u:'stakeholders#matriz-poder', i:'🎭', g:'Stakeholders' },
        { t:'Plan de comunicaciones', u:'stakeholders#comunicaciones', i:'📣', g:'Stakeholders' },
        { t:'Matriz RACI', u:'stakeholders#raci', i:'🧩', g:'Stakeholders' }
      ],
      operativos: [
        { t:'Cartera de beneficios', u:'beneficios#cartera', i:'💎', g:'Valor' },
        { t:'Alertas EVM', u:'evm#alertas', i:'⚠️', g:'Valor' },
        { t:'SLA del portafolio', u:'inicio_portal.html#sla', i:'⏱️', g:'Valor' }
      ],
      parametros: [
        { t:'Agregados por tipo', u:'beneficios#agregados', i:'📦', g:'Configuración' },
        { t:'Filtros de beneficios', u:'beneficios#filtros', i:'🔎', g:'Configuración' }
      ],
      transversal: [
        { t:'Mi tablero', u:'inicio_portal.html#kpi', i:'📊', g:'Mi vista' },
        { t:'Dependencias bloqueantes', u:'dependencias#bloqueantes', i:'🔗', g:'Mi vista' },
        { t:'Matriz de accesos', u:'portal.html#matrix', i:'🗂️', g:'Mi vista' }
      ]
    }
  };

  /* Perfiles que corresponden a "Ver solo lo mío".
     Antes estaba fijo a 'entrega', un perfil que el usuario de demostración
     no tiene: la personalización era ficticia. Ahora se resuelven del
     registro real de usuarios y pueden ser varios. */
  var MIO = ['direccion'];       /* valor provisional hasta resolver el real */
  var MIO_NOMBRES = [];
  var MIO_RESUELTO = false;

  /* ================= Sesion ================= */
  var sesion = null;
  try {
    sesion = JSON.parse(sessionStorage.getItem('gestion_sesion') || localStorage.getItem('gestion_sesion') || 'null');
  } catch (e) { sesion = null; }

  if (sesion) {
    var nombre = sesion.nombre || sesion.usuario || 'BRRD';
    document.getElementById('uNombre').textContent = nombre;
    document.getElementById('uRol').textContent = sesion.rol || 'Usuario PLATAFORMA';
    document.getElementById('avatar').textContent =
      (sesion.usuario || 'BR').substring(0, 2).toUpperCase();
  }

  /* Resolver los perfiles REALES del usuario autenticado. */
  (function resolverPerfiles() {
    var usuario = (sesion && sesion.usuario) || 'BRRD';
    fetch('/api/usuarios/' + encodeURIComponent(usuario))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (u) {
        if (!u) return;
        var ids = (u.perfiles || []).filter(function (pid) {
          /* solo los que existen en este portal */
          return PERFILES.some(function (p) { return p.id === pid; });
        });
        if (ids.length) {
          MIO = ids;
          MIO_NOMBRES = u.perfiles_nombre || [];
          MIO_RESUELTO = true;
          actualizarEtiquetaMio();
          /* si el usuario ya había activado el filtro, repintar */
          if (soloMine) render();
        }
      })
      .catch(function () { /* sin red: queda el perfil de la sesión */ });
  })();

  function actualizarEtiquetaMio() {
    var lab = document.querySelector('label.toggle');
    if (!lab) return;
    var detalle = MIO_NOMBRES.length ? ' (' + MIO_NOMBRES.join(' · ') + ')' : '';
    var txt = lab.querySelector('.mio-txt');
    if (!txt) {
      txt = document.createElement('span');
      txt.className = 'mio-txt';
      lab.appendChild(txt);
    }
    txt.textContent = detalle;
    lab.title = MIO_RESUELTO
      ? 'Muestra solo los perfiles que tienes asignados: ' + MIO.join(', ')
      : 'Perfil tomado de la sesión; no se pudo consultar el registro de usuarios';
  }

  /* ================= Estado ================= */
  var soloMine = false;
  var consulta = '';
  var perfilActivo = null;

  var matrixEl = document.getElementById('matrix');
  var noneEl = document.getElementById('none');
  var tstat = document.getElementById('tstat');

  function esc(s) { return window.esc(s); }
  function norm(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  /* Agrupa una lista de enlaces por su campo g */
  function agrupar(lista) {
    var orden = [];
    var map = {};
    lista.forEach(function (l) {
      var g = l.g || 'General';
      if (!map[g]) { map[g] = []; orden.push(g); }
      map[g].push(l);
    });
    return orden.map(function (g) { return { g: g, items: map[g] }; });
  }

  function coincide(link) {
    if (!consulta) return true;
    return norm(link.t).indexOf(consulta) > -1 || norm(link.g || '').indexOf(consulta) > -1;
  }

  function render() {
    var perfiles = PERFILES;
    if (soloMine) {
      perfiles = PERFILES.filter(function (p) { return MIO.indexOf(p.id) >= 0; });
    }

    var html = '';

    /* Fila de encabezados de columna */
    if (!soloMine) {
      html += '<div class="colhead corr"><div class="ct">Tipo de usuario</div>'
            + '<div class="cc">Perfil → secciones y subsecciones</div></div>';
      COLS.forEach(function (c) {
        html += '<div class="colhead" style="background:' + c.color + '">'
              + '<div class="ct">' + esc(c.n) + '</div>'
              + '<div class="cc">' + esc(c.c) + '</div>'
              + '</div>';
      });
    }

    var mostrados = 0;

    perfiles.forEach(function (p) {
      if (!soloMine) {
        html += '<div class="rowhead ' + (p.id === 'direccion' ? 'rw-naranja' : 'rw-azul') + '">'
              + '<div class="rb">' + esc(p.badge) + '</div>'
              + '<div class="rn">' + esc(p.n) + '</div>'
              + '<div class="rd">' + esc(p.d) + '</div>'
              + '</div>';
      }

      COLS.forEach(function (c) {
        var lista = (MENU[p.id] && MENU[p.id][c.id]) || [];
        var filtrada = lista.filter(coincide);
        var contenido = '';

        if (!filtrada.length) {
          contenido = '<div class="empty">' + (consulta ? 'Sin coincidencias' : '—') + '</div>';
        } else {
          mostrados += filtrada.length;
          agrupar(filtrada).forEach(function (grp) {
            contenido += '<div class="grp"><div class="grp-t">' + esc(grp.g) + '</div>';
            grp.items.forEach(function (l) {
              contenido += '<a class="lk" href="' + esc(l.u) + '" title="' + esc(l.t) + '">'
                        + '<span class="ic">' + l.i + '</span>'
                        + '<span class="tx">' + esc(l.t) + '</span>'
                        + '<span class="ar">›</span></a>';
            });
            contenido += '</div>';
          });
        }

        html += '<div class="cell ' + (p.id === 'direccion' ? 'rw-naranja' : 'rw-azul') + (consulta && filtrada.length ? ' hl' : '') + '" data-col="' + esc(c.n) + '">'
              + contenido + '</div>';
      });
    });

    matrixEl.innerHTML = html;
    matrixEl.style.gridTemplateColumns = soloMine
      ? 'repeat(6,minmax(190px,1fr))'
      : '210px repeat(6,minmax(186px,1fr))';

    noneEl.className = 'none' + (consulta && mostrados === 0 ? ' show' : '');
    matrixEl.style.display = (consulta && mostrados === 0) ? 'none' : 'grid';

    var total = 0;
    PERFILES.forEach(function (p) {
      COLS.forEach(function (c) {
        total += ((MENU[p.id] && MENU[p.id][c.id]) || []).length;
      });
    });
    tstat.innerHTML = consulta
      ? '<b>' + mostrados + '</b> de <b>' + total + '</b> accesos'
      : '<b>' + total + '</b> accesos · <b>' + PERFILES.length + '</b> perfiles · <b>' + COLS.length + '</b> dimensiones';
  }

  /* ================= Eventos ================= */
  document.getElementById('q').addEventListener('input', function () {
    consulta = norm(this.value.trim());
    render();
  });

  document.getElementById('soloMine').addEventListener('change', function () {
    soloMine = this.checked;
    render();
  });

  document.getElementById('btnTema').addEventListener('click', function () {
    document.body.classList.toggle('dark');
    try {
      localStorage.setItem('gestion_tema', document.body.classList.contains('dark') ? 'oscuro' : 'claro');
    } catch (e) {}
  });

  document.getElementById('btnSalir').addEventListener('click', function () {
    try {
      sessionStorage.removeItem('gestion_sesion');
      localStorage.removeItem('gestion_sesion');
    } catch (e) {}
    location.href = 'login.html?salir=1';
  });

  /* Restaurar tema */
  try {
    if (localStorage.getItem('gestion_tema') === 'oscuro') document.body.classList.add('dark');
  } catch (e) {}

  /* Atajo: "/" o Ctrl+K enfoca la busqueda */
  document.addEventListener('keydown', function (ev) {
    var esBusqueda = (ev.key === '/' && !/input|textarea/i.test(document.activeElement.tagName))
                  || ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k');
    if (esBusqueda) { ev.preventDefault(); document.getElementById('q').focus(); }
    if (ev.key === 'Escape') { document.getElementById('q').value = ''; consulta = ''; render(); }
  });

  /* Marcar fila del perfil del usuario si coincide */
  if (sesion && sesion.rol && /Director de PLATAFORMA/i.test(sesion.rol)) { perfilActivo = 'gestion'; }

  render();
})();
