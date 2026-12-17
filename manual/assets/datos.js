/* ============================================================================
   Manual de Usuario Plataforma de Planificación y Gestión Estratégica — datos del manual
   ----------------------------------------------------------------------------
   Archivo generado. Fuentes reales del proyecto:
     · datos/manual_contenido.py          (26 guías de proceso)
   · datos/procesos50.json             (50 procesos del catálogo)
     · datos/manual_extension.py          (separación de procesos)
     · datos/manual_v61/contenido.py        (107 pantallas, 10 grupos)
     · datos/manual/manifiesto.json       (rutas, títulos y slugs de capturas)
     · servidor_web/frontend/assets/definiciones_origen.json §15 (22 agentes IA)
     · servidor_web/backend/raci_data.py  (unidades U01–U08)
     · datos/construir_manual.py          (glosario maestro, anexos)
   NO editar a mano: regenerar con el contrato de docs/62_Manual_Web_UI_Design.md.
   Se carga como script clásico (sin fetch) para que el manual funcione también
   abierto desde el sistema de archivos (file://).
   ========================================================================== */
window.MANUAL = {
 "meta": {
  "producto": "Plataforma de Planificación y Gestión Estratégica",
  "manual": "Manual de Usuario",
  "versionApp": "actual",
  "versionDoc": "actual",
  "fecha": "16/12/2026",
  "anio": "2026",
  "audiencia": "Usuarios, PMO, Dirección, Finanzas, Riesgos y TI",
  "clasificacion": "Uso interno",
  "ambito": "50 procesos, 108 funciones, 109 pantallas y 783 rutas de la edición actual",
  "areasProducto": [
   [
    "Oficina de Proyectos",
    "Gobierno del portafolio, demanda, priorización, riesgos, beneficios, compuertas y reportes."
   ],
   [
    "Gestión Proyectos",
    "Planificación y control del cronograma, recursos, costos, EVM, capacidad, simulación y cierre."
   ],
   [
    "Planificación Estratégica",
    "Mapa, OKR, KPI, iniciativas, programas, escenarios, conciliación, versiones, firma y decisiones."
   ],
   [
    "Administración y configuración",
    "Usuarios, perfiles, organizaciones, parámetros, integraciones, IA, sincronización y firma/WORM."
   ]
  ],
  "roles": [
   [
    "Dirección / CPO",
    "Aprueba inversión, compuertas, versiones y excepciones; consulta tableros ejecutivos."
   ],
   [
    "PMO",
    "Opera el proceso, mantiene datos, valida compuertas, concilia y configura."
   ],
   [
    "Dirección de Estrategia",
    "Formula objetivos, OKR y KPI; es dueña del contenido estratégico."
   ],
   [
    "Finanzas",
    "Valida beneficios, presupuesto y corte; participa en priorización."
   ],
   [
    "Riesgos / Cumplimiento",
    "Gobierna riesgos F05, tolerancias y evidencia."
   ],
   [
    "TI / Seguridad",
    "Administra identidades, integraciones, firma/WORM y respaldo."
   ]
  ],
  "atajos": [
   [
    "F1 o el botón «?»",
    "Abren la ayuda contextual del producto."
   ],
   [
    "Ctrl+K",
    "Abre la paleta de búsqueda del producto."
   ],
   [
    "«Volver»",
    "Regresa a la pantalla anterior conservando el área."
   ],
   [
    "Tablas",
    "Permiten ordenar, filtrar o abrir detalle según la pantalla."
   ],
   [
    "Formularios",
    "Marcan los campos obligatorios y muestran errores junto al campo."
   ]
  ]
 },
 "totales": {
  "procesos": 26,
  "procesosGuias": 27,
  "procesosCatalogo": 50,
  "procesosOperativos": 33,
  "procesosAdministracion": 4,
  "procesosNuevos": 13,
  "procesosConFicha": 37,
  "diagramasCatalogo": 50,
  "interfaces": 109,
  "funciones": 108,
  "rutas": 783,
  "agentes": 23,
  "definiciones": 138,
  "diagramas": 29,
  "capturas": 109,
  "areas": 4,
  "pasos": 158,
  "controles": 97,
  "disparadores": 36
 },
 "areas": [
  {
   "id": "fundamentos",
   "nombre": "Fundamentos",
   "orden": 1,
   "desc": "Acceso, seguridad, navegación general y uso del Portal de Gobierno.",
   "desde": 1,
   "hasta": 2
  },
  {
   "id": "oficina",
   "nombre": "Oficina de Proyectos",
   "orden": 2,
   "desc": "Demanda, portafolio, proyectos, riesgos, cambios, beneficios y compuertas.",
   "desde": 3,
   "hasta": 15
  },
  {
   "id": "estrategia",
   "nombre": "Planificación Estratégica",
   "orden": 3,
   "desc": "Mapa, OKR, KPI, escenarios, conciliación, versiones, firma y decisiones.",
   "desde": 16,
   "hasta": 22
  },
  {
   "id": "administracion",
   "nombre": "Administración y configuración",
   "orden": 4,
   "desc": "Usuarios, perfiles, organizaciones, parámetros, integraciones e IA.",
   "desde": 23,
   "hasta": 26
  }
 ],
 "procesos": [
  {
   "n": 1,
   "slug": "p01",
   "archivo": "procesos/p01.html",
   "titulo": "Acceso, seguridad y navegación general",
   "area": "fundamentos",
   "areaNombre": "Fundamentos",
   "diagrama": "diagramas/acceso.png",
   "resumen": "Este proceso explica cómo un usuario entra a STRATGOB, cómo se valida su identidad, cómo se resuelven sus permisos y cómo se mueve entre las tres áreas del producto:…",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 8
  },
  {
   "n": 2,
   "slug": "p02",
   "archivo": "procesos/p02.html",
   "titulo": "Portal de Gobierno y tablero de Oficina",
   "area": "fundamentos",
   "areaNombre": "Fundamentos",
   "diagrama": "diagramas/portal_oficina.png",
   "resumen": "El Portal de Gobierno es el punto de entrada de la Oficina de Proyectos.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 7
  },
  {
   "n": 3,
   "slug": "p03",
   "archivo": "procesos/p03.html",
   "titulo": "Ingreso de demanda: ideas y solicitudes (F01)",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/gobierno_portafolio.png",
   "resumen": "Registra una necesidad de negocio, tecnología u operación antes de convertirla en proyecto.",
   "pasos": 6,
   "capturas": 4,
   "definiciones": 6
  },
  {
   "n": 4,
   "slug": "p04",
   "archivo": "procesos/p04.html",
   "titulo": "Portafolio y priorización",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/portafolio_priorizacion.png",
   "resumen": "Administra el conjunto de proyectos y decide dónde asignar financiamiento y capacidad.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 6
  },
  {
   "n": 5,
   "slug": "p05",
   "archivo": "procesos/p05.html",
   "titulo": "Detalle y ficha del proyecto",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/gestion_proyecto.png",
   "resumen": "La ficha del proyecto concentra identificación, alcance, equipo, presupuesto, avance, riesgos, beneficios, dependencias y evidencia.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 5
  },
  {
   "n": 6,
   "slug": "p06",
   "archivo": "procesos/p06.html",
   "titulo": "Planificación del cronograma",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/cronograma_planificacion.png",
   "resumen": "Construye la EDT, la red de dependencias, el calendario, los recursos y los costos; después aprueba una línea base que permita medir el desempeño.",
   "pasos": 6,
   "capturas": 6,
   "definiciones": 6
  },
  {
   "n": 7,
   "slug": "p07",
   "archivo": "procesos/p07.html",
   "titulo": "Ejecución, seguimiento y control (EVM)",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/control_proyecto.png",
   "resumen": "Registra el avance real, actualiza el look-ahead, calcula el Valor Ganado y detecta desviaciones de alcance, plazo o costo para decidir acciones de recuperación.",
   "pasos": 6,
   "capturas": 4,
   "definiciones": 7
  },
  {
   "n": 8,
   "slug": "p08",
   "archivo": "procesos/p08.html",
   "titulo": "Demanda, capacidad y habilidades",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/demanda_capacidad.png",
   "resumen": "Cruza la demanda de proyectos con la capacidad disponible por dominio, habilidad y periodo para identificar brechas y decidir asignaciones o nivelaciones.",
   "pasos": 6,
   "capturas": 4,
   "definiciones": 6
  },
  {
   "n": 9,
   "slug": "p09",
   "archivo": "procesos/p09.html",
   "titulo": "Riesgos e issues: identificación y tratamiento",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/beneficios_riesgos.png",
   "resumen": "Gestiona eventos inciertos (riesgos) y problemas ya ocurridos (issues) del proyecto, con dueño, probabilidad, impacto, severidad, plan de acción y evidencia.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 5
  },
  {
   "n": 10,
   "slug": "p10",
   "archivo": "procesos/p10.html",
   "titulo": "Cambios y CCB",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/gobernanza_cambios.png",
   "resumen": "Gobierna las solicitudes de cambio (RFC): evalúa impacto en alcance, costo, plazo, riesgos y compuertas; decide en el CCB e implementa el cambio aprobado.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 4
  },
  {
   "n": 11,
   "slug": "p11",
   "archivo": "procesos/p11.html",
   "titulo": "Realización de beneficios (F11)",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/beneficios.png",
   "resumen": "Registra y mide los beneficios comprometidos por los proyectos, con métrica, línea base, meta, dueño y evidencia de realización.",
   "pasos": 5,
   "capturas": 2,
   "definiciones": 5
  },
  {
   "n": 12,
   "slug": "p12",
   "archivo": "procesos/p12.html",
   "titulo": "Stakeholders, RACI y lecciones aprendidas",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/stakeholders_lecciones.png",
   "resumen": "Identifica y gobierna los interesados del proyecto, asigna roles RACI y captura lecciones para mejorar la ejecución y la toma de decisiones.",
   "pasos": 6,
   "capturas": 2,
   "definiciones": 4
  },
  {
   "n": 13,
   "slug": "p13",
   "archivo": "procesos/p13.html",
   "titulo": "Gobierno y compuertas G0–G6",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/gobernanza_compuertas.png",
   "resumen": "Controla el avance del proyecto mediante compuertas, checklists, decisiones y evidencia.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 5
  },
  {
   "n": 14,
   "slug": "p14",
   "archivo": "procesos/p14.html",
   "titulo": "Reportes ejecutivos y evidencia",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/reportes.png",
   "resumen": "Genera informes consistentes para comité, dirección y auditoría a partir de las fuentes aprobadas, con fecha de corte y trazabilidad.",
   "pasos": 6,
   "capturas": 2,
   "definiciones": 4
  },
  {
   "n": 15,
   "slug": "p15",
   "archivo": "procesos/p15.html",
   "titulo": "Cierre del proyecto y lecciones",
   "area": "oficina",
   "areaNombre": "Oficina de Proyectos",
   "diagrama": "diagramas/cierre_proyecto.png",
   "resumen": "Cierra formalmente el proyecto: acepta entregables, concilia costos, transfiere beneficios, registra lecciones y archiva evidencia.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 3
  },
  {
   "n": 16,
   "slug": "p16",
   "archivo": "procesos/p16.html",
   "titulo": "Estrategia · formulación del plan, mapa y OKR",
   "area": "estrategia",
   "areaNombre": "Planificación Estratégica",
   "diagrama": "diagramas/estrategia_formulacion.png",
   "resumen": "Construye el plan estratégico del periodo: perspectivas, mapa causa-efecto, objetivos, resultados clave (OKR), KPI, iniciativas y programas.",
   "pasos": 8,
   "capturas": 5,
   "definiciones": 8
  },
  {
   "n": 17,
   "slug": "p17",
   "archivo": "procesos/p17.html",
   "titulo": "Estrategia · seguimiento, medición y alertas",
   "area": "estrategia",
   "areaNombre": "Planificación Estratégica",
   "diagrama": "diagramas/estrategia_seguimiento.png",
   "resumen": "Registra mediciones y check-ins, calcula el progreso contra línea base, detecta desviaciones y genera alertas para que el dueño del objetivo actúe.",
   "pasos": 7,
   "capturas": 4,
   "definiciones": 6
  },
  {
   "n": 18,
   "slug": "p18",
   "archivo": "procesos/p18.html",
   "titulo": "Estrategia · escenarios y comparación",
   "area": "estrategia",
   "areaNombre": "Planificación Estratégica",
   "diagrama": "diagramas/estrategia_escenarios.png",
   "resumen": "Simula decisiones estratégicas —por ejemplo, recorte de presupuesto o foco en un objetivo— sin tocar el plan vigente, y compara escenarios antes de aprobarlos o promoverlos.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 5
  },
  {
   "n": 19,
   "slug": "p19",
   "archivo": "procesos/p19.html",
   "titulo": "Estrategia · conciliación y cobertura del portafolio",
   "area": "estrategia",
   "areaNombre": "Planificación Estratégica",
   "diagrama": "diagramas/estrategia_conciliacion.png",
   "resumen": "Concilia los 59 proyectos maestros con los 50 proyectos del modelo de portafolio, dejando por proyecto una decisión, un motivo y un acta.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 5
  },
  {
   "n": 20,
   "slug": "p20",
   "archivo": "procesos/p20.html",
   "titulo": "Estrategia · importación CSV",
   "area": "estrategia",
   "areaNombre": "Planificación Estratégica",
   "diagrama": "diagramas/estrategia_importacion.png",
   "resumen": "Carga masiva de objetivos, KR, KPI e iniciativas desde una plantilla CSV, con staging, validación, vista previa, aplicación transaccional y auditoría.",
   "pasos": 6,
   "capturas": 2,
   "definiciones": 5
  },
  {
   "n": 21,
   "slug": "p21",
   "archivo": "procesos/p21.html",
   "titulo": "Estrategia · versiones, firma y reporte",
   "area": "estrategia",
   "areaNombre": "Planificación Estratégica",
   "diagrama": "diagramas/estrategia_version.png",
   "resumen": "Genera una versión candidata del plan, la somete a firma y WORM, la publica como vigente y emite el reporte ejecutivo con evidencia.",
   "pasos": 6,
   "capturas": 4,
   "definiciones": 6
  },
  {
   "n": 22,
   "slug": "p22",
   "archivo": "procesos/p22.html",
   "titulo": "Estrategia · decisiones y gobernanza",
   "area": "estrategia",
   "areaNombre": "Planificación Estratégica",
   "diagrama": "diagramas/estrategia_gobernanza.png",
   "resumen": "Registra las decisiones aprobadas del banco, su dueño y su evidencia, y las conecta con la ejecución del plan.",
   "pasos": 6,
   "capturas": 3,
   "definiciones": 4
  },
  {
   "n": 23,
   "slug": "p23",
   "archivo": "procesos/p23.html",
   "titulo": "Administración de usuarios, perfiles y organizaciones",
   "area": "administracion",
   "areaNombre": "Administración y configuración",
   "diagrama": "diagramas/admin_usuarios.png",
   "resumen": "Administra altas, bajas, perfiles, permisos, organizaciones y filiales.",
   "pasos": 6,
   "capturas": 4,
   "definiciones": 6
  },
  {
   "n": 24,
   "slug": "p24",
   "archivo": "procesos/p24.html",
   "titulo": "Configuración general y del cronograma",
   "area": "administracion",
   "areaNombre": "Administración y configuración",
   "diagrama": "diagramas/config_cronograma.png",
   "resumen": "Configura idioma, región, moneda, formato, apariencia, avisos, parámetros del cronograma, calendarios, plantillas y recursos.",
   "pasos": 6,
   "capturas": 6,
   "definiciones": 6
  },
  {
   "n": 25,
   "slug": "p25",
   "archivo": "procesos/p25.html",
   "titulo": "Matrices y Grafos: Dependencias por Módulo",
   "area": "referencia",
   "areaNombre": "Referencia operativa",
   "diagrama": "diagramas/acceso.png",
   "resumen": "Presenta las diez matrices y los diez grafos de dependencias por módulo de la versión 6.1, con sus descripciones y leyendas.",
   "pasos": 5,
   "capturas": 10,
   "definiciones": 5
  },
  {
   "n": 26,
   "slug": "p26",
   "archivo": "procesos/p26.html",
   "titulo": "Asistente, ayuda contextual y mi trabajo",
   "area": "administracion",
   "areaNombre": "Administración y configuración",
   "diagrama": "diagramas/asistente_ayuda.png",
   "resumen": "Facilita el uso de la plataforma con un asistente contextual, ayuda F1 sobre el Maestro de Definiciones y una bandeja personal de trabajo.",
   "pasos": 6,
   "capturas": 4,
   "definiciones": 5
  }
 ],
 "grupos": [
  {
   "nombre": "Acceso y navegación",
   "total": 8
  },
  {
   "nombre": "Demanda y gobierno",
   "total": 9
  },
  {
   "nombre": "Portafolio y proyectos",
   "total": 11
  },
  {
   "nombre": "Gestión · cartera",
   "total": 4
  },
  {
   "nombre": "Gestión · planificación",
   "total": 12
  },
  {
   "nombre": "Gestión · control",
   "total": 12
  },
  {
   "nombre": "Estrategia",
   "total": 1
  },
  {
   "nombre": "Administración",
   "total": 7
  }
 ],
 "interfaces": [
  {
   "n": 1,
   "archivo": "login.html",
   "ruta": "/login.html",
   "titulo": "Acceso al portal",
   "grupo": "Acceso",
   "proposito": "Autenticación con usuario y clave, segundo factor cuando está activo y resolución de la sesión y los permisos. Es la puerta de entrada a la plataforma.",
   "slug": "login",
   "ancla": "login",
   "captura": "capturas/login.jpg",
   "capturaExiste": true
  },
  {
   "n": 2,
   "archivo": "asistente.html",
   "ruta": "/asistente.html",
   "titulo": "Asistente Kairos",
   "grupo": "Principal",
   "proposito": "Asistente conversacional personal con nombre configurable (Kairos por defecto), archivos bajo la conversación, importación con confirmación y perfil en el aside. Consulta datos del portafolio, cita documentos y prepara borradores. No ejecuta escrituras: tú decides.",
   "slug": "asistente",
   "ancla": "asistente",
   "captura": "capturas/asistente.jpg",
   "capturaExiste": true
  },
  {
   "n": 3,
   "archivo": "mi_asistente.html",
   "ruta": "/mi_asistente.html",
   "titulo": "Configuración de Mi Asistente",
   "grupo": "Principal",
   "proposito": "Preferencias del asistente: nombre (Kairos por defecto), identidad, tono, formato, autonomía, privacidad y voz. Configurar motor de IA (administrador) Configurar integraciones (administrador)",
   "slug": "mi_asistente",
   "ancla": "mi_asistente",
   "captura": "capturas/mi_asistente.jpg",
   "capturaExiste": true
  },
  {
   "n": 4,
   "archivo": "inicio.html",
   "ruta": "/inicio.html",
   "titulo": "Inicio de Oficina",
   "grupo": "Principal",
   "proposito": "Tablero ejecutivo de la Oficina de Proyectos con indicadores, cartera y alertas. Desde aquí se accede a los procesos de gobierno. Tres acciones para empezar a operar el portafolio desde hoy.",
   "slug": "inicio",
   "ancla": "inicio",
   "captura": "capturas/inicio.jpg",
   "capturaExiste": true
  },
  {
   "n": 5,
   "archivo": "mi_dia.html",
   "ruta": "/mi_dia.html",
   "titulo": "Mi día",
   "grupo": "Principal",
   "proposito": "Mi día: agenda personal de decisiones, vencimientos, señales y borradores de agentes que requieren revisión humana. Fuentes: gobernanza, riesgos, issues, beneficios, dependencias, estrategia y notificaciones. Perfil aplicado: Director de PLATAFORMA. Cada asunto enlaza a la pantalla donde se resuelve.",
   "slug": "mi_dia",
   "ancla": "mi_dia",
   "captura": "capturas/mi_dia.jpg",
   "capturaExiste": true
  },
  {
   "n": 6,
   "archivo": "mi_trabajo.html",
   "ruta": "/mi_trabajo.html",
   "titulo": "Mi trabajo",
   "grupo": "Principal",
   "proposito": "Bandeja personal con asignaciones, vencimientos y prioridades del usuario autenticado. Lo que necesita tu decisión está en esta bandeja.",
   "slug": "mi_trabajo",
   "ancla": "mi_trabajo",
   "captura": "capturas/mi_trabajo.jpg",
   "capturaExiste": true
  },
  {
   "n": 7,
   "archivo": "comunicaciones.html",
   "ruta": "/comunicaciones.html",
   "titulo": "Conversaciones: correo, Teams y calendario",
   "grupo": "Principal",
   "proposito": "Bandeja de conversaciones que integra correo, Microsoft Teams y calendario para dar seguimiento a los acuerdos de los proyectos y del portafolio. Confirmar acepta la propuesta de la IA o el código que escriba; no archiva nada por sí solo más allá de ese vínculo.",
   "slug": "comunicaciones",
   "ancla": "comunicaciones",
   "captura": "capturas/comunicaciones.jpg",
   "capturaExiste": true
  },
  {
   "n": 8,
   "archivo": "ayuda.html",
   "ruta": "/ayuda.html",
   "titulo": "Ayuda y definiciones",
   "grupo": "Principal",
   "proposito": "Ayuda contextual basada en el Maestro de Definiciones; se abre con F1 o con el botón de ayuda. Guía rápida de la Suite STRATGOB. Para el glosario completo de definiciones, abra el panel de ayuda con F1 o el botón «Ayuda» de la barra superior; para preferencias de idioma, fecha, número y tema, use Configuración.",
   "slug": "ayuda",
   "ancla": "ayuda",
   "captura": "capturas/ayuda.jpg",
   "capturaExiste": true
  },
  {
   "n": 9,
   "archivo": "gestion/analitica.html",
   "ruta": "/gestion/analitica.html",
   "titulo": "Analítica predictiva · A14",
   "grupo": "Portafolio",
   "proposito": "Modelos predictivos de plazo, costo y riesgo con escenarios y explicación de variables. Piloto determinista sobre datos de demo. No es producción ni cifra oficial del cliente. Cada número trae sus factores y escenarios: haga clic en una fila para ver la explicación.",
   "slug": "gestion_analitica",
   "ancla": "gestion_analitica",
   "captura": "capturas/gestion_analitica.jpg",
   "capturaExiste": true
  },
  {
   "n": 10,
   "archivo": "gestion/capacidad.html",
   "ruta": "/gestion/capacidad.html",
   "titulo": "Capacidad y habilidades",
   "grupo": "Portafolio",
   "proposito": "Mapa de calor de demanda, capacidad y brecha por habilidad y periodo. 8 habilidades · 10 de 10 personas con habilidades · horizonte de 6 meses",
   "slug": "gestion_capacidad",
   "ancla": "gestion_capacidad",
   "captura": "capturas/gestion_capacidad.jpg",
   "capturaExiste": true
  },
  {
   "n": 11,
   "archivo": "gestion/multiproyecto.html",
   "ruta": "/gestion/multiproyecto.html",
   "titulo": "CPM multiproyecto y programa",
   "grupo": "Portafolio",
   "proposito": "Programación CPM de varios proyectos y su programa, con recursos compartidos. Cálculo conjunto de varios proyectos con capacidad compartida: holguras, dependencias cruzadas, sobreasignación y calendarios.",
   "slug": "gestion_multiproyecto",
   "ancla": "gestion_multiproyecto",
   "captura": "capturas/gestion_multiproyecto.jpg",
   "capturaExiste": true
  },
  {
   "n": 12,
   "archivo": "dependencias.html",
   "ruta": "/dependencias.html",
   "titulo": "Dependencias (F18)",
   "grupo": "Portafolio",
   "proposito": "Grafo de dependencias entre proyectos para detectar acoplamientos y riesgos de secuencia.",
   "slug": "dependencias",
   "ancla": "dependencias",
   "captura": "capturas/dependencias.jpg",
   "capturaExiste": true
  },
  {
   "n": 13,
   "archivo": "proyecto.html",
   "ruta": "/proyecto.html",
   "titulo": "Detalle de proyecto",
   "grupo": "Portafolio",
   "proposito": "Expediente único del proyecto: alcance, equipo, presupuesto, avance, riesgos y beneficios. Vicepresidencia de Negocio · Negocio · Estratégico",
   "slug": "proyecto",
   "ancla": "proyecto",
   "captura": "capturas/proyecto.jpg",
   "capturaExiste": true
  },
  {
   "n": 14,
   "archivo": "gestion/escenarios_portafolio.html",
   "ruta": "/gestion/escenarios_portafolio.html",
   "titulo": "Escenarios de portafolio",
   "grupo": "Portafolio",
   "proposito": "Simulación de restricciones de portafolio y comparación antes de promover. Simule recortes y ampliaciones de presupuesto y capacidad, compare contra la línea base y guarde la evidencia para el comité. Los mandatorios y los proyectos en ejecución se protegen primero; ningún escenario modifica el plan vivo sin una aprobación confirmada que lo aplique.",
   "slug": "gestion_escenarios_portafolio",
   "ancla": "gestion_escenarios_portafolio",
   "captura": "capturas/gestion_escenarios_portafolio.jpg",
   "capturaExiste": true
  },
  {
   "n": 15,
   "archivo": "formatos.html",
   "ruta": "/formatos.html",
   "titulo": "Formatos (F01–F20)",
   "grupo": "Portafolio",
   "proposito": "Catálogo integrado de los 20 formatos F01–F20 agrupados por uso (decisorio, planificación, control, aseguramiento, valor, cierre y terceros). Cada tarjeta muestra código, propósito, procesos que lo generan, validan o consumen, compuerta asociada y acceso a la interfaz propia o al motor de formatos; incluye búsqueda por código, nombre o proceso.",
   "slug": "formatos",
   "ancla": "formatos",
   "captura": "capturas/formatos.jpg",
   "capturaExiste": true
  },
  {
   "n": 16,
   "archivo": "gestion/gantt_maestro.html",
   "ruta": "/gestion/gantt_maestro.html",
   "titulo": "Gantt maestro y edición jerárquica",
   "grupo": "Portafolio",
   "proposito": "Gantt maestro con edición jerárquica, dependencias y avance consolidado. Plan editable con jerarquía EDT, fechas, avance y línea de tiempo, más el consolidado maestro / subproyecto con su ventana y presupuesto.",
   "slug": "gestion_gantt_maestro",
   "ancla": "gestion_gantt_maestro",
   "captura": "capturas/gestion_gantt_maestro.jpg",
   "capturaExiste": true
  },
  {
   "n": 17,
   "archivo": "gestion/gobierno_portafolio.html",
   "ruta": "/gestion/gobierno_portafolio.html",
   "titulo": "Gobierno de portafolio",
   "grupo": "Portafolio",
   "proposito": "Gobierno del portafolio: reglas de decisión, comités, capacidad, restricciones y seguimiento de las decisiones que afectan la cartera. ROI único, desviación estratégica, conflictos de capacidad, recomendaciones de reasignación, nivelación automática por confirmación humana, dependencias entre proyectos y acceso a los optimizadores.",
   "slug": "gestion_gobierno_portafolio",
   "ancla": "gestion_gobierno_portafolio",
   "captura": "capturas/gestion_gobierno_portafolio.jpg",
   "capturaExiste": true
  },
  {
   "n": 18,
   "archivo": "intake.html",
   "ruta": "/intake.html",
   "titulo": "Ingreso de Solicitudes (F01)",
   "grupo": "Portafolio",
   "proposito": "Registro de una idea o solicitud de proyecto, con identificación, necesidad, valor y criticidad. La similitud es semántica y determinista (TF-IDF + bigramas + sinónimos del dominio bancario), sin salir a Internet. En esta edición el agente no invoca un modelo generativo: la etiqueta de motor queda registrada para la fase de IA real.",
   "slug": "intake",
   "ancla": "intake",
   "captura": "capturas/intake.jpg",
   "capturaExiste": true
  },
  {
   "n": 19,
   "archivo": "gestion/maestros.html",
   "ruta": "/gestion/maestros.html",
   "titulo": "Maestros y catálogos",
   "grupo": "Portafolio",
   "proposito": "Administración de maestros y catálogos (familias, unidades, monedas y calendarios) que alimentan las vistas. Los campos obligatorios y los tipos se validan en el servidor. Los cambios quedan auditados.",
   "slug": "gestion_maestros",
   "ancla": "gestion_maestros",
   "captura": "capturas/gestion_maestros.jpg",
   "capturaExiste": true
  },
  {
   "n": 20,
   "archivo": "gestion/modelo_portafolio.html",
   "ruta": "/gestion/modelo_portafolio.html",
   "titulo": "Modelo de portafolio",
   "grupo": "Portafolio",
   "proposito": "Dimensiones, pesos y cálculo del score de priorización del portafolio. Interfaz de trabajo del modelo: catálogo de iniciativas, pesos de scoring, ranking por banda, capacidad, presupuesto, beneficios, riesgos y KPI. Los cambios de pesos o de variables recalculan el ranking; el resultado se registra en la base y en el historial de versiones.",
   "slug": "gestion_modelo_portafolio",
   "ancla": "gestion_modelo_portafolio",
   "captura": "capturas/gestion_modelo_portafolio.jpg",
   "capturaExiste": true
  },
  {
   "n": 21,
   "archivo": "gestion/capacidad_nivelacion.html",
   "ruta": "/gestion/capacidad_nivelacion.html",
   "titulo": "Nivelación de capacidad",
   "grupo": "Portafolio",
   "proposito": "Nivelación de capacidad y simulación de habilidades por periodo y dominio. Utilización mensual después de nivelar, proyectos desplazados y escenarios de habilidades con su costo y beneficio evitado.",
   "slug": "gestion_capacidad_nivelacion",
   "ancla": "gestion_capacidad_nivelacion",
   "captura": "capturas/gestion_capacidad_nivelacion.jpg",
   "capturaExiste": true
  },
  {
   "n": 22,
   "archivo": "gestion/optimizador_exacto.html",
   "ruta": "/gestion/optimizador_exacto.html",
   "titulo": "Optimizador exacto de portafolio",
   "grupo": "Portafolio",
   "proposito": "Optimización exacta de la selección de portafolio bajo restricciones de presupuesto y capacidad. Selección con presupuesto y capacidad como restricciones duras. Devuelve la mejor combinación posible y su frontera eficiente; los proyectos mandatorios se financian aunque excedan los topes. El resultado es una recomendación: no modifica el plan vivo.",
   "slug": "gestion_optimizador_exacto",
   "ancla": "gestion_optimizador_exacto",
   "captura": "capturas/gestion_optimizador_exacto.jpg",
   "capturaExiste": true
  },
  {
   "n": 23,
   "archivo": "gestion/optimizador_multiobjetivo.html",
   "ruta": "/gestion/optimizador_multiobjetivo.html",
   "titulo": "Optimizador multiobjetivo",
   "grupo": "Portafolio",
   "proposito": "Optimización multiobjetivo con frontera eficiente y trade-offs de valor, riesgo y plazo. Financia la mejor combinación bajo cinco restricciones simultáneas: presupuesto, capacidad, riesgo agregado, número máximo de proyectos y alineación estratégica mínima. La frontera valor ↔ riesgo permite ver el costo de reducir exposición.",
   "slug": "gestion_optimizador_multiobjetivo",
   "ancla": "gestion_optimizador_multiobjetivo",
   "captura": "capturas/gestion_optimizador_multiobjetivo.jpg",
   "capturaExiste": true
  },
  {
   "n": 24,
   "archivo": "gestion/portafolio_inicio.html",
   "ruta": "/gestion/portafolio_inicio.html",
   "titulo": "Portafolio y Finanzas",
   "grupo": "Portafolio",
   "proposito": "Portal de portafolio y finanzas: inversión, ejecución y valor de la cartera. Este módulo concentra la decisión de inversión, la priorización, el roadmap, la capacidad y el control del portafolio. La ejecución y el cronograma viven en Gestión Proyectos; aquí se decide qué financiar, con qué restricciones y cómo se mide.",
   "slug": "gestion_portafolio_inicio",
   "ancla": "gestion_portafolio_inicio",
   "captura": "capturas/gestion_portafolio_inicio.jpg",
   "capturaExiste": true
  },
  {
   "n": 25,
   "archivo": "portafolio.html",
   "ruta": "/portafolio.html",
   "titulo": "Portafolio y priorización",
   "grupo": "Portafolio",
   "proposito": "Ranking y decisión de financiamiento del portafolio, con score, banda y restricciones. Modelo de portafolio · 50 proyectos · RD$4,000 MM · apetito Operar 65-70% / Crecer 20-25% / Transformar 10-15%",
   "slug": "portafolio",
   "ancla": "portafolio",
   "captura": "capturas/portafolio.jpg",
   "capturaExiste": true
  },
  {
   "n": 26,
   "archivo": "gestion/proyectos.html",
   "ruta": "/gestion/proyectos.html",
   "titulo": "Proyectos del gestor",
   "grupo": "Portafolio",
   "proposito": "Listado de proyectos con filtros y acceso a la ficha y al cronograma. Alta, duplicación y selección del proyecto activo. Cada tarjeta resume el plan, los hitos y el avance del cronograma; el proyecto activo es el que abren el Gantt y el seguimiento.",
   "slug": "gestion_proyectos",
   "ancla": "gestion_proyectos",
   "captura": "capturas/gestion_proyectos.jpg",
   "capturaExiste": true
  },
  {
   "n": 27,
   "archivo": "gestion/riesgos.html",
   "ruta": "/gestion/riesgos.html",
   "titulo": "Riesgo cuantitativo de cartera",
   "grupo": "Portafolio",
   "proposito": "Riesgo cuantitativo de la cartera con simulación, correlaciones y exposición. Correlaciones moderadas: mitigar un driver reduce el riesgo de los drivers con los que comparte factor. El par más acoplado de la matriz es Cronograma–Tecnologia (r = 0.51). Promedio |r| = 0.358.",
   "slug": "gestion_riesgos",
   "ancla": "gestion_riesgos",
   "captura": "capturas/gestion_riesgos.jpg",
   "capturaExiste": true
  },
  {
   "n": 28,
   "archivo": "gestion/roadmap.html",
   "ruta": "/gestion/roadmap.html",
   "titulo": "Roadmap de portafolio",
   "grupo": "Portafolio",
   "proposito": "Hoja de ruta del portafolio por horizontes, dependencias y capacidad disponible. Carriles por dominio y ventana trimestral de ejecución. Cada barra es un proyecto; el color resume el avance. Los hitos de inicio, fin y mandatorios permiten anticipar conflictos de capacidad y decidir el orden de financiación.",
   "slug": "gestion_roadmap",
   "ancla": "gestion_roadmap",
   "captura": "capturas/gestion_roadmap.jpg",
   "capturaExiste": true
  },
  {
   "n": 29,
   "archivo": "gestion/nivelacion.html",
   "ruta": "/gestion/nivelacion.html",
   "titulo": "Nivelación de recursos",
   "grupo": "Portafolio",
   "proposito": "Resolución de sobreasignaciones y ajuste de fechas. Frentes disponibles por recurso, utilización y propuesta de nivelación; respeta la capacidad del proyecto o la que fije aquí.",
   "slug": "gestion_nivelacion",
   "ancla": "gestion_nivelacion",
   "captura": "capturas/gestion_nivelacion.jpg",
   "capturaExiste": true
  },
  {
   "n": 30,
   "archivo": "gestion/centinelas_prospectiva.html",
   "ruta": "/gestion/centinelas_prospectiva.html",
   "titulo": "Centinelas y prospectiva",
   "grupo": "Planificación",
   "proposito": "Centinelas de prospectiva: señales externas, escenarios, probabilidad e impacto para anticipar cambios que afectan la estrategia y el portafolio. Escenarios de entorno y centinelas con umbral y dirección: la evaluación compara el valor contra el umbral y marca el disparo.",
   "slug": "gestion_centinelas_prospectiva",
   "ancla": "gestion_centinelas_prospectiva",
   "captura": "capturas/gestion_centinelas_prospectiva.jpg",
   "capturaExiste": true
  },
  {
   "n": 31,
   "archivo": "gestion/cierre_estrategico.html",
   "ruta": "/gestion/cierre_estrategico.html",
   "titulo": "Cierre estratégico",
   "grupo": "Planificación",
   "proposito": "Cierre del ciclo estratégico: concilia objetivos, KPI, iniciativas y beneficios, documenta lecciones y prepara la siguiente versión del plan. Cierre de objetivos por periodo con acta, desvío y conciliación con beneficios y lecciones aprendidas.",
   "slug": "gestion_cierre_estrategico",
   "ancla": "gestion_cierre_estrategico",
   "captura": "capturas/gestion_cierre_estrategico.jpg",
   "capturaExiste": true
  },
  {
   "n": 32,
   "archivo": "gestion/diagnostico_estrategico.html",
   "ruta": "/gestion/diagnostico_estrategico.html",
   "titulo": "Diagnóstico estratégico",
   "grupo": "Planificación",
   "proposito": "Diagnóstico estratégico: analiza el contexto, los objetivos huérfanos, las brechas y las causas antes de formular o ajustar el plan. Hallazgos con fuente, vigencia y vínculo a objetivos. Sin fuente o vigencia no se guarda.",
   "slug": "gestion_diagnostico_estrategico",
   "ancla": "gestion_diagnostico_estrategico",
   "captura": "capturas/gestion_diagnostico_estrategico.jpg",
   "capturaExiste": true
  },
  {
   "n": 33,
   "archivo": "gestion/hipotesis_estrategica.html",
   "ruta": "/gestion/hipotesis_estrategica.html",
   "titulo": "Hipótesis estratégica",
   "grupo": "Planificación",
   "proposito": "Hipótesis estratégica: relaciona causas, supuestos y resultados esperados; define cómo se validará cada hipótesis y qué evidencia la confirma o refuta. Relaciones causa→efecto entre objetivos, con rezago, supuesto y evidencia. Sin rezago mayor que cero no se guarda.",
   "slug": "gestion_hipotesis_estrategica",
   "ancla": "gestion_hipotesis_estrategica",
   "captura": "capturas/gestion_hipotesis_estrategica.jpg",
   "capturaExiste": true
  },
  {
   "n": 34,
   "archivo": "gestion/madurez_estrategica.html",
   "ruta": "/gestion/madurez_estrategica.html",
   "titulo": "Madurez estratégica",
   "grupo": "Planificación",
   "proposito": "Madurez estratégica: evalúa capacidades por dimensión, calcula la brecha contra el estándar y prioriza las acciones de mejora. Evaluación por dimensión con evidencia obligatoria y serie entre periodos.",
   "slug": "gestion_madurez_estrategica",
   "ancla": "gestion_madurez_estrategica",
   "captura": "capturas/gestion_madurez_estrategica.jpg",
   "capturaExiste": true
  },
  {
   "n": 35,
   "archivo": "gestion/planificacion_estrategica.html",
   "ruta": "/gestion/planificacion_estrategica.html",
   "titulo": "Planificación Estratégica",
   "grupo": "Planificación",
   "proposito": "Módulo completo: mapa, objetivos, KPI, iniciativas, programas, escenarios, versiones, decisiones, importación y gobernanza.",
   "slug": "gestion_planificacion_estrategica",
   "ancla": "gestion_planificacion_estrategica",
   "captura": "capturas/gestion_planificacion_estrategica.jpg",
   "capturaExiste": true
  },
  {
   "n": 36,
   "archivo": "gestion/estrategia.html",
   "ruta": "/gestion/estrategia.html",
   "titulo": "Planificación Estratégica · Trazabilidad",
   "grupo": "Planificación",
   "proposito": "Trazabilidad entre objetivos, iniciativas y resultados del plan estratégico. Periodo 2027 · Plan Estratégico 2027-2029. Los requisitos del plan, la trazabilidad objetivo→proyecto, la alineación, la proyección, los escenarios y el reporte.",
   "slug": "gestion_estrategia",
   "ancla": "gestion_estrategia",
   "captura": "capturas/gestion_estrategia.jpg",
   "capturaExiste": true
  },
  {
   "n": 37,
   "archivo": "gestion/okr_tablero.html",
   "ruta": "/gestion/okr_tablero.html",
   "titulo": "Tablero OKR",
   "grupo": "Planificación",
   "proposito": "Tablero OKR: objetivos, resultados clave, metas, check-ins, progreso, semáforos y alertas de desviación para el ciclo vigente. Check-in de confianza por objetivo y mes, semáforo calculado del score y cierre del periodo con promedio.",
   "slug": "gestion_okr_tablero",
   "ancla": "gestion_okr_tablero",
   "captura": "capturas/gestion_okr_tablero.jpg",
   "capturaExiste": true
  },
  {
   "n": 38,
   "archivo": "objeto.html",
   "ruta": "/objeto.html",
   "titulo": "Expediente de objetivo",
   "grupo": "Planificación",
   "proposito": "Expediente de objetivo: concentra definición, KPI, iniciativas vinculadas, responsables, evidencia y trazabilidad del objetivo estratégico.",
   "slug": "objeto",
   "ancla": "objeto",
   "captura": "capturas/objeto.jpg",
   "capturaExiste": true
  },
  {
   "n": 39,
   "archivo": "gestion/catalogo_procesos.html",
   "ruta": "/gestion/catalogo_procesos.html",
   "titulo": "Catálogo editable de procesos y unidades",
   "grupo": "Gobierno",
   "proposito": "Catálogo editable de procesos (familia, dueño, agente 100 %, SLA, orden y activación) y de unidades de negocio, con auditoría de cambios. 50 procesos en el catálogo · 50 activos · 0 inactivos · edición con auditoría de motivo",
   "slug": "gestion_catalogo_procesos",
   "ancla": "gestion_catalogo_procesos",
   "captura": "capturas/gestion_catalogo_procesos.jpg",
   "capturaExiste": true
  },
  {
   "n": 40,
   "archivo": "gestion/cumplimiento.html",
   "ruta": "/gestion/cumplimiento.html",
   "titulo": "Cumplimiento regulatorio",
   "grupo": "Gobierno",
   "proposito": "Cumplimiento regulatorio: normas, obligaciones, evidencias, radar de exposición y verificación de la evidencia asociada a cada obligación. Matriz viva de normas y obligaciones con evidencia trazable. La evidencia automática se toma de los módulos ARCO, firma digital, auditoría y respaldo; no es asesoría legal: la validación final corresponde a Cumplimiento y Jurídico.",
   "slug": "gestion_cumplimiento",
   "ancla": "gestion_cumplimiento",
   "captura": "capturas/gestion_cumplimiento.jpg",
   "capturaExiste": true
  },
  {
   "n": 41,
   "archivo": "gestion/compuertas.html",
   "ruta": "/gestion/compuertas.html",
   "titulo": "Diseñador de compuertas y flujos",
   "grupo": "Gobierno",
   "proposito": "Diseño de compuertas G0–G6 y C0–C6: etapas, exigibilidad (exigible / no exigible), quórum, SLA, delegaciones, bandeja y escalamiento. El estado «na» exige comentario. La evidencia es un objeto JSON; la nota se guarda en «evidencia.nota» y el resto de campos estructurados se conserva.",
   "slug": "gestion_compuertas",
   "ancla": "gestion_compuertas",
   "captura": "capturas/gestion_compuertas.jpg",
   "capturaExiste": true
  },
  {
   "n": 42,
   "archivo": "reportes.html",
   "ruta": "/reportes.html",
   "titulo": "Generador de Reportes",
   "grupo": "Gobierno",
   "proposito": "Generación de informes ejecutivos por plantilla, periodo y audiencia.",
   "slug": "reportes",
   "ancla": "reportes",
   "captura": "capturas/reportes.jpg",
   "capturaExiste": true
  },
  {
   "n": 43,
   "archivo": "gobernanza.html",
   "ruta": "/gobernanza.html",
   "titulo": "Gobernanza y compuertas G0–G6",
   "grupo": "Gobierno",
   "proposito": "Control de compuertas, checklists y decisiones que autorizan el avance del proyecto. F12 · Checklist de entregables, condiciones abiertas, decisiones del comité y umbral de aprobación por monto",
   "slug": "gobernanza",
   "ancla": "gobernanza",
   "captura": "capturas/gobernanza.jpg",
   "capturaExiste": true
  },
  {
   "n": 44,
   "archivo": "lecciones.html",
   "ruta": "/lecciones.html",
   "titulo": "Lecciones Aprendidas (F15)",
   "grupo": "Gobierno",
   "proposito": "Lecciones documentadas con causa, recomendación y aplicabilidad a futuros proyectos.",
   "slug": "lecciones",
   "ancla": "lecciones",
   "captura": "capturas/lecciones.jpg",
   "capturaExiste": true
  },
  {
   "n": 45,
   "archivo": "gestion/metricas_agiles.html",
   "ruta": "/gestion/metricas_agiles.html",
   "titulo": "Métricas ágiles",
   "grupo": "Gobierno",
   "proposito": "Indicadores de entrega, flujo y calidad para equipos ágiles. STRATGOB · Métricas ágiles · Uso confidencial",
   "slug": "gestion_metricas_agiles",
   "ancla": "gestion_metricas_agiles",
   "captura": "capturas/gestion_metricas_agiles.jpg",
   "capturaExiste": true
  },
  {
   "n": 46,
   "archivo": "gestion/agile.html",
   "ruta": "/gestion/agile.html",
   "titulo": "Métricas ágiles · tendencia y pronóstico",
   "grupo": "Gobierno",
   "proposito": "Tendencia, comparación y pronóstico de métricas ágiles por equipo y periodo. La fuente es Jira o Azure DevOps cuando el conector está configurado; si no, se usa el conjunto determinista de demostración y se avisa en pantalla. El pronóstico es estadístico: no sustituye el compromiso del equipo ni cifras oficiales.",
   "slug": "gestion_agile",
   "ancla": "gestion_agile",
   "captura": "capturas/gestion_agile.jpg",
   "capturaExiste": true
  },
  {
   "n": 47,
   "archivo": "gestion/reportes.html",
   "ruta": "/gestion/reportes.html",
   "titulo": "Paquetes ejecutivos · A15",
   "grupo": "Gobierno",
   "proposito": "Generación de paquetes ejecutivos y reportes de comité por audiencia y periodo. Board pack de 12 laminas con la posicion del portafolio al corte de datos 2026-11-04. Cada cifra declara su fuente y su fecha; los controles de calidad del paquete se publican en la lamina 12. Documento piloto: no es produccion.",
   "slug": "gestion_reportes",
   "ancla": "gestion_reportes",
   "captura": "capturas/gestion_reportes.jpg",
   "capturaExiste": true
  },
  {
   "n": 48,
   "archivo": "portal.html",
   "ruta": "/portal.html",
   "titulo": "Portal de Gobierno",
   "grupo": "Gobierno",
   "proposito": "Matriz de acceso a procesos, funciones y tableros de la PLATAFORMA. Organiza la navegación por áreas y perfiles. Mapa de accesos por tipo de proceso y tipo de usuario",
   "slug": "portal",
   "ancla": "portal",
   "captura": "capturas/portal.jpg",
   "capturaExiste": true
  },
  {
   "n": 49,
   "archivo": "gestion/apetito_riesgo.html",
   "ruta": "/gestion/apetito_riesgo.html",
   "titulo": "Apetito de riesgo",
   "grupo": "Riesgo y cambio",
   "proposito": "Define el apetito y la tolerancia al riesgo por dominio, evalúa la exposición vigente y deja la decisión registrada con dueño y evidencia. Perfil de tolerancia y límites por dominio, con versión y vigencia. El apetito se versiona por dominio; no usa periodo.",
   "slug": "gestion_apetito_riesgo",
   "ancla": "gestion_apetito_riesgo",
   "captura": "capturas/gestion_apetito_riesgo.jpg",
   "capturaExiste": true
  },
  {
   "n": 50,
   "archivo": "cambios.html",
   "ruta": "/cambios.html",
   "titulo": "Cambios y CCB (F07)",
   "grupo": "Riesgo y cambio",
   "proposito": "Registro de RFC y evaluación de impacto en alcance, costo, plazo, riesgos y compuertas.",
   "slug": "cambios",
   "ancla": "cambios",
   "captura": "capturas/cambios.jpg",
   "capturaExiste": true
  },
  {
   "n": 51,
   "archivo": "issues.html",
   "ruta": "/issues.html",
   "titulo": "Registro de Issues (F06)",
   "grupo": "Riesgo y cambio",
   "proposito": "Problemas ya ocurridos, con impacto, responsable y acción de resolución.",
   "slug": "issues",
   "ancla": "issues",
   "captura": "capturas/issues.jpg",
   "capturaExiste": true
  },
  {
   "n": 52,
   "archivo": "riesgos.html",
   "ruta": "/riesgos.html",
   "titulo": "Registro de Riesgos (F05)",
   "grupo": "Riesgo y cambio",
   "proposito": "Riesgos con probabilidad, impacto, severidad, dueño, plan de acción y estado.",
   "slug": "riesgos",
   "ancla": "riesgos",
   "captura": "capturas/riesgos.jpg",
   "capturaExiste": true
  },
  {
   "n": 53,
   "archivo": "evm.html",
   "ruta": "/evm.html",
   "titulo": "Control Financiero EVM",
   "grupo": "Control",
   "proposito": "Valor Ganado, variaciones, índices de desempeño y pronóstico financiero.",
   "slug": "evm",
   "ancla": "evm",
   "captura": "capturas/evm.jpg",
   "capturaExiste": true
  },
  {
   "n": 54,
   "archivo": "v5_datos.html",
   "ruta": "/v5_datos.html",
   "titulo": "Datos  · PostgreSQL",
   "grupo": "Control",
   "proposito": "Vista de datos y estado de la base PostgreSQL de STRATGOB.",
   "slug": "v5_datos",
   "ancla": "v5_datos",
   "captura": "capturas/v5_datos.jpg",
   "capturaExiste": true
  },
  {
   "n": 55,
   "archivo": "gestion/escenarios.html",
   "ruta": "/gestion/escenarios.html",
   "titulo": "Escenarios comparados",
   "grupo": "Control",
   "proposito": "Comparación de escenarios de proyecto y sus efectos. Los mandatorios y la ejecución protegida se financian primero; el resto por score y VAN. Guardar conserva supuestos, métricas, comentario e historial.",
   "slug": "gestion_escenarios",
   "ancla": "gestion_escenarios",
   "captura": "capturas/gestion_escenarios.jpg",
   "capturaExiste": true
  },
  {
   "n": 56,
   "archivo": "fuente.html",
   "ruta": "/fuente.html",
   "titulo": "Fuente de la información",
   "grupo": "Control",
   "proposito": "Trazabilidad de la fuente, origen y fecha de corte de los datos publicados. Presupuesto por categoría (apetito de riesgo)",
   "slug": "fuente",
   "ancla": "fuente",
   "captura": "capturas/fuente.jpg",
   "capturaExiste": true
  },
  {
   "n": 57,
   "archivo": "gestion/importar_mpp.html",
   "ruta": "/gestion/importar_mpp.html",
   "titulo": "Importar Microsoft Project (.mpp)",
   "grupo": "Control",
   "proposito": "Carga de un cronograma.mpp con validación y mapeo. Lectura con MPXJ, validación previa, mapeo con vista previa y round-trip. La importación queda en staging sin tocar el cronograma definitivo.",
   "slug": "gestion_importar_mpp",
   "ancla": "gestion_importar_mpp",
   "captura": "capturas/gestion_importar_mpp.jpg",
   "capturaExiste": true
  },
  {
   "n": 58,
   "archivo": "inicio_portal.html",
   "ruta": "/inicio_portal.html",
   "titulo": "Portal demo de agentes IA",
   "grupo": "Control",
   "proposito": "Prototipo de demostración de agentes IA; se conserva como referencia y no forma parte del flujo productivo. Gobierno Oficina Híbrida • 46 procesos • 22 agentes IA en 50 procesos • Portafolio RD$4,000 MM",
   "slug": "inicio_portal",
   "ancla": "inicio_portal",
   "captura": "capturas/inicio_portal.jpg",
   "capturaExiste": true
  },
  {
   "n": 59,
   "archivo": "stakeholders.html",
   "ruta": "/stakeholders.html",
   "titulo": "Stakeholders y RACI",
   "grupo": "Control",
   "proposito": "Interesados, influencia, interés y matriz RACI para la comunicación y las decisiones.",
   "slug": "stakeholders",
   "ancla": "stakeholders",
   "captura": "capturas/stakeholders.jpg",
   "capturaExiste": true
  },
  {
   "n": 60,
   "archivo": "gestion/timesheets.html",
   "ruta": "/gestion/timesheets.html",
   "titulo": "Timesheets · registro de horas",
   "grupo": "Control",
   "proposito": "Registro y aprobación de horas por persona, proyecto y actividad. Capture horas del equipo, envíelas a aprobación y compare la utilización real con la planificada.",
   "slug": "gestion_timesheets",
   "ancla": "gestion_timesheets",
   "captura": "capturas/gestion_timesheets.jpg",
   "capturaExiste": true
  },
  {
   "n": 61,
   "archivo": "idea_detail.html",
   "ruta": "/idea_detail.html",
   "titulo": "Detalle de idea",
   "grupo": "Control",
   "proposito": "Expediente de una idea registrada: estado, historial y datos para el triaje. F01 · Idea de proyecto · Seguimiento de estado y tiempos",
   "slug": "idea_detail",
   "ancla": "idea_detail",
   "captura": "capturas/idea_detail.jpg",
   "capturaExiste": true
  },
  {
   "n": 62,
   "archivo": "process_detail.html",
   "ruta": "/process_detail.html",
   "titulo": "Detalle de proceso",
   "grupo": "Control",
   "proposito": "Describe un proceso de referencia del catálogo de la PLATAFORMA y su relación con la demanda. Visualización de flujo en vivo con tracking de solicitudes",
   "slug": "process_detail",
   "ancla": "process_detail",
   "captura": "capturas/process_detail.jpg",
   "capturaExiste": true
  },
  {
   "n": 63,
   "archivo": "solicitud_detail.html",
   "ruta": "/solicitud_detail.html",
   "titulo": "Detalle de solicitud",
   "grupo": "Control",
   "proposito": "Ficha de una solicitud con información de negocio y trazabilidad de la decisión.",
   "slug": "solicitud_detail",
   "ancla": "solicitud_detail",
   "captura": "capturas/solicitud_detail.jpg",
   "capturaExiste": true
  },
  {
   "n": 64,
   "archivo": "gestion/caso_negocio.html",
   "ruta": "/gestion/caso_negocio.html",
   "titulo": "Caso de negocio",
   "grupo": "Finanzas",
   "proposito": "Formulación y evaluación del caso de negocio: VAN, TIR, payback y supuestos de la inversión. VAN, TIR, payback, ROI y relación beneficio/costo calculados en el servidor a partir de supuestos explícitos. Los indicadores no se digitan: se recalculan; los archivos importados pasan por la misma fórmula.",
   "slug": "gestion_caso_negocio",
   "ancla": "gestion_caso_negocio",
   "captura": "capturas/gestion_caso_negocio.jpg",
   "capturaExiste": true
  },
  {
   "n": 65,
   "archivo": "gestion/contabilidad.html",
   "ruta": "/gestion/contabilidad.html",
   "titulo": "Contabilidad de planificación",
   "grupo": "Finanzas",
   "proposito": "Reglas de contabilidad del valor ganado, periodos y cierre de la planificación. Asientos de planificación derivados del portafolio: balance de comprobación que debe cuadrar, estado de resultados con depreciación e ISR, balance general devengado y consolidación multi-moneda. No sustituye al cierre contable del cliente.",
   "slug": "gestion_contabilidad",
   "ancla": "gestion_contabilidad",
   "captura": "capturas/gestion_contabilidad.jpg",
   "capturaExiste": true
  },
  {
   "n": 66,
   "archivo": "gestion/finanzas_inicio.html",
   "ruta": "/gestion/finanzas_inicio.html",
   "titulo": "Finanzas y Contabilidad",
   "grupo": "Finanzas",
   "proposito": "Portal de Finanzas y Contabilidad: inversión, costo, plan financiero, rentabilidad y control del valor del portafolio en un solo punto de entrada. Este módulo concentra la planeación financiera, la contabilidad de planificación, la rentabilidad y los beneficios consolidados del portafolio. Toda cifra debe poder explicarse: supuesto, driver, moneda, impuesto y periodo. La ejecución de costos y EVM de un proyecto vive",
   "slug": "gestion_finanzas_inicio",
   "ancla": "gestion_finanzas_inicio",
   "captura": "capturas/gestion_finanzas_inicio.jpg",
   "capturaExiste": true
  },
  {
   "n": 67,
   "archivo": "gestion/opciones_reales.html",
   "ruta": "/gestion/opciones_reales.html",
   "titulo": "Opciones reales",
   "grupo": "Finanzas",
   "proposito": "Opciones reales: valora alternativas con flexibilidad, escenarios, volatilidad y puntos de decisión para inversiones con incertidumbre. Valoración de opciones por punto de decisión: caso de negocio, VAN, TIR, payback, valor de la opción y flexibilidad.",
   "slug": "gestion_opciones_reales",
   "ancla": "gestion_opciones_reales",
   "captura": "capturas/gestion_opciones_reales.jpg",
   "capturaExiste": true
  },
  {
   "n": 68,
   "archivo": "gestion/plan_financiero.html",
   "ruta": "/gestion/plan_financiero.html",
   "titulo": "Plan financiero driver-based",
   "grupo": "Finanzas",
   "proposito": "Plan financiero por conductores con escenarios de ingreso, costo y flujo de caja. Proyección consolidada del portafolio: ingresos, CAPEX, OPEX, EBITDA y margen por año, VAN y TIR con tasa de descuento, control de gasto real contra avance y comparación de escenarios base, optimista y pesimista. Los supuestos son explícitos y auditables.",
   "slug": "gestion_plan_financiero",
   "ancla": "gestion_plan_financiero",
   "captura": "capturas/gestion_plan_financiero.jpg",
   "capturaExiste": true
  },
  {
   "n": 69,
   "archivo": "beneficios.html",
   "ruta": "/beneficios.html",
   "titulo": "Realización de Beneficios (F11)",
   "grupo": "Finanzas",
   "proposito": "Beneficios con métrica, meta, línea base, dueño, medición y porcentaje de realización. Cada hito 3/6/12 se toma del go-live del beneficio (fecha compromiso menos el horizonte del plan) con una ventana de 45 días; el conector automático registra el dato de la fuente declarada.",
   "slug": "beneficios",
   "ancla": "beneficios",
   "captura": "capturas/beneficios.jpg",
   "capturaExiste": true
  },
  {
   "n": 70,
   "archivo": "gestion/rentabilidad.html",
   "ruta": "/gestion/rentabilidad.html",
   "titulo": "Rentabilidad y control financiero",
   "grupo": "Finanzas",
   "proposito": "VAN, TIR, payback y control financiero de la inversión. Presupuesto contra gasto real, beneficio anual, VAN y razón beneficio/presupuesto del portafolio, con alertas por consumo y por rentabilidad bajo objetivo. Permite filtrar, ordenar y exportar la cartera para el comité.",
   "slug": "gestion_rentabilidad",
   "ancla": "gestion_rentabilidad",
   "captura": "capturas/gestion_rentabilidad.jpg",
   "capturaExiste": true
  },
  {
   "n": 71,
   "archivo": "gestion/agile_backlog.html",
   "ruta": "/gestion/agile_backlog.html",
   "titulo": "Backlog y ejecución ágil",
   "grupo": "Gestión Proyectos",
   "proposito": "Backlog priorizado y ejecución de historias con estado, puntos y avance. Historias, tablero por estado y burndown del sprint; backlog nativo con sincronización Jira/ADO preparada.",
   "slug": "gestion_agile_backlog",
   "ancla": "gestion_agile_backlog",
   "captura": "capturas/gestion_agile_backlog.jpg",
   "capturaExiste": true
  },
  {
   "n": 72,
   "archivo": "gestion/colaboracion_notificaciones.html",
   "ruta": "/gestion/colaboracion_notificaciones.html",
   "titulo": "Colaboración en tiempo real y avisos",
   "grupo": "Gestión Proyectos",
   "proposito": "Muro de colaboración, menciones y notificaciones en tiempo real entre equipos. Presencia, comentarios con @menciones, centro de notificaciones y flujo de eventos en vivo (SSE).",
   "slug": "gestion_colaboracion_notificaciones",
   "ancla": "gestion_colaboracion_notificaciones",
   "captura": "capturas/gestion_colaboracion_notificaciones.jpg",
   "capturaExiste": true
  },
  {
   "n": 73,
   "archivo": "gestion/colaboracion.html",
   "ruta": "/gestion/colaboracion.html",
   "titulo": "Colaboración multiproyecto",
   "grupo": "Gestión Proyectos",
   "proposito": "Coordinación de dependencias y acuerdos entre los proyectos del portafolio. La identidad del demo viaja en el cuerpo de cada petición (usuario/rol), como el resto del piloto: no hay autenticación nueva en estas rutas.",
   "slug": "gestion_colaboracion",
   "ancla": "gestion_colaboracion",
   "captura": "capturas/gestion_colaboracion.jpg",
   "capturaExiste": true
  },
  {
   "n": 74,
   "archivo": "formato_detalle.html",
   "ruta": "/formato/F02",
   "titulo": "Detalle de formato",
   "grupo": "Gestión Proyectos",
   "proposito": "Motor de la interfaz de un formato F01–F20: carga el formato seleccionado (por ejemplo F02 Caso de negocio) con su propósito, código, uso, compuerta y procesos vinculados; presenta secciones, campos obligatorios, formulario de registro, historial, exportación JSON/CSV, impresión, envío y guardado local. El alias /formato_detalle.html redirige al catálogo; el detalle se abre en /formato/F02 y equivalentes.",
   "slug": "formato_detalle",
   "ancla": "formato_detalle",
   "captura": "capturas/formato_detalle.jpg",
   "capturaExiste": true
  },
  {
   "n": 75,
   "archivo": "gestion/raid.html",
   "ruta": "/gestion/raid.html",
   "titulo": "RAID log",
   "grupo": "Gestión Proyectos",
   "proposito": "RAID log: registro consolidado de riesgos, supuestos, issues y dependencias con dueño, severidad, estado y plan de tratamiento. Vista consolidada, registro de supuestos, revisiones formales, métricas y exportación para comité.",
   "slug": "gestion_raid",
   "ancla": "gestion_raid",
   "captura": "capturas/gestion_raid.jpg",
   "capturaExiste": true
  },
  {
   "n": 76,
   "archivo": "gestion/requerimientos.html",
   "ruta": "/gestion/requerimientos.html",
   "titulo": "Requerimientos de Jira",
   "grupo": "Gestión Proyectos",
   "proposito": "Bandeja local de requerimientos con trazabilidad a Jira (B7): estado del conector, filtros por proyecto, estado, prioridad y texto, tabla con CÓDIGO, CLAVE JIRA, TÍTULO, PROYECTO, ESTADO, PRIORIDAD, RESPONSABLE, PUNTOS, PENDIENTE DE ENVÍO y ACCIONES, ficha del requerimiento y alta de propuesta local. Bandeja local de requerimientos con trazabilidad a Jira (B7). La consulta usa la API del aplicativo; la escritura real",
   "slug": "gestion_requerimientos",
   "ancla": "gestion_requerimientos",
   "captura": "capturas/gestion_requerimientos.jpg",
   "capturaExiste": true
  },
  {
   "n": 77,
   "archivo": "gestion/safe_pi.html",
   "ruta": "/gestion/safe_pi.html",
   "titulo": "SAFe · PI Planning",
   "grupo": "Gestión Proyectos",
   "proposito": "PI Planning y tablero de programa para equipos ágiles escalados. Objetivos del PI, tablero equipos × iteraciones y dependencias entre equipos, con cierre del PI por confianza.",
   "slug": "gestion_safe_pi",
   "ancla": "gestion_safe_pi",
   "captura": "capturas/gestion_safe_pi.jpg",
   "capturaExiste": true
  },
  {
   "n": 78,
   "archivo": "gestion/inicio.html",
   "ruta": "/gestion/inicio.html",
   "titulo": "Tablero de Gestión Proyectos",
   "grupo": "Gestión Proyectos",
   "proposito": "Punto de entrada de la pestaña Gestión Proyectos, con acceso a la cartera y al control de ejecución.",
   "slug": "gestion_inicio",
   "ancla": "gestion_inicio",
   "captura": "capturas/gestion_inicio.jpg",
   "capturaExiste": true
  },
  {
   "n": 79,
   "archivo": "gestion/administracion_cronograma.html",
   "ruta": "/gestion/administracion_cronograma.html",
   "titulo": "Administración del cronograma",
   "grupo": "Gestión Proyectos",
   "proposito": "Administración de recursos, calendarios y reglas del cronograma. Subcontratos y valorizaciones, vínculos e impacto, permisos, colaboración y respaldo del módulo de cronogramas.",
   "slug": "gestion_administracion_cronograma",
   "ancla": "gestion_administracion_cronograma",
   "captura": "capturas/gestion_administracion_cronograma.jpg",
   "capturaExiste": true
  },
  {
   "n": 80,
   "archivo": "gestion/plantillas_admin.html",
   "ruta": "/gestion/plantillas_admin.html",
   "titulo": "Administrar plantillas",
   "grupo": "Gestión Proyectos",
   "proposito": "Administración de plantillas de cronograma y tareas tipo. Disponibilidad paramétrica de las plantillas de cronograma: por defecto todas se pueden usar; el ajuste queda auditado.",
   "slug": "gestion_plantillas_admin",
   "ancla": "gestion_plantillas_admin",
   "captura": "capturas/gestion_plantillas_admin.jpg",
   "capturaExiste": true
  },
  {
   "n": 81,
   "archivo": "gestion/calendario.html",
   "ruta": "/gestion/calendario.html",
   "titulo": "Calendario del cronograma",
   "grupo": "Gestión Proyectos",
   "proposito": "Días laborables, jornadas y feriados que gobiernan la programación. Mes de diciembre de 2026 · del 1 al 31 · cuadrícula de 6 × 7 · 20 tareas visibles",
   "slug": "gestion_calendario",
   "ancla": "gestion_calendario",
   "captura": "capturas/gestion_calendario.jpg",
   "capturaExiste": true
  },
  {
   "n": 82,
   "archivo": "gestion/configuracion_cronograma.html",
   "ruta": "/gestion/configuracion_cronograma.html",
   "titulo": "Configuración del cronograma",
   "grupo": "Gestión Proyectos",
   "proposito": "Parámetros de planificación, calendario, moneda y reglas de cálculo. Asignaciones, calendarios, tarifas y reservas que gobiernan el cálculo del plan y su registro de avance.",
   "slug": "gestion_configuracion_cronograma",
   "ancla": "gestion_configuracion_cronograma",
   "captura": "capturas/gestion_configuracion_cronograma.jpg",
   "capturaExiste": true
  },
  {
   "n": 83,
   "archivo": "gestion/costos.html",
   "ruta": "/gestion/costos.html",
   "titulo": "Costos y Valor Ganado",
   "grupo": "Gestión Proyectos",
   "proposito": "Presupuesto, costo real, compromiso y análisis de variaciones.",
   "slug": "gestion_costos",
   "ancla": "gestion_costos",
   "captura": "capturas/gestion_costos.jpg",
   "capturaExiste": true
  },
  {
   "n": 84,
   "archivo": "gestion/cronograma.html",
   "ruta": "/gestion/cronograma.html",
   "titulo": "Cronograma Gantt",
   "grupo": "Gestión Proyectos",
   "proposito": "Tareas, fechas, dependencias, recursos y avance en una vista Gantt. Los atajos de una tecla solo actúan con el foco dentro del cronograma y se pueden desactivar o reasignar en «Atajos». La ayuda contextual está en F1.",
   "slug": "gestion_cronograma",
   "ancla": "gestion_cronograma",
   "captura": "capturas/gestion_cronograma.jpg",
   "capturaExiste": true
  },
  {
   "n": 85,
   "archivo": "gestion/lineal.html",
   "ruta": "/gestion/lineal.html",
   "titulo": "Cronograma lineal",
   "grupo": "Gestión Proyectos",
   "proposito": "Curva S y avance programado vs. real en formato lineal. Línea de balance · 64 de 64 actividades visibles",
   "slug": "gestion_lineal",
   "ancla": "gestion_lineal",
   "captura": "capturas/gestion_lineal.jpg",
   "capturaExiste": true
  },
  {
   "n": 86,
   "archivo": "gestion/edt.html",
   "ruta": "/gestion/edt.html",
   "titulo": "EDT gráfica",
   "grupo": "Gestión Proyectos",
   "proposito": "Estructura de Desglose del Trabajo en formato jerárquico. ENTREGA Y CRONOGRAMA · ESTRUCTURA DEL TRABAJO",
   "slug": "gestion_edt",
   "ancla": "gestion_edt",
   "captura": "capturas/gestion_edt.jpg",
   "capturaExiste": true
  },
  {
   "n": 87,
   "archivo": "gestion/informes.html",
   "ruta": "/gestion/informes.html",
   "titulo": "Informes del cronograma",
   "grupo": "Gestión Proyectos",
   "proposito": "Informes de hitos, varianzas y desempeño del cronograma. Informes del cronograma y del avance por periodo, con exportación CSV e impresión paginada. La selección del proyecto y del periodo determina las cifras; el informe no modifica el plan.",
   "slug": "gestion_informes",
   "ancla": "gestion_informes",
   "captura": "capturas/gestion_informes.jpg",
   "capturaExiste": true
  },
  {
   "n": 88,
   "archivo": "gestion/lookahead.html",
   "ruta": "/gestion/lookahead.html",
   "titulo": "Look-ahead y Kanban",
   "grupo": "Gestión Proyectos",
   "proposito": "Compromisos y tareas de corto plazo en formato look-ahead y tablero Kanban. ENTREGA Y CRONOGRAMA · CONTROL DE COMPROMISOS",
   "slug": "gestion_lookahead",
   "ancla": "gestion_lookahead",
   "captura": "capturas/gestion_lookahead.jpg",
   "capturaExiste": true
  },
  {
   "n": 89,
   "archivo": "gestion/lineasbase.html",
   "ruta": "/gestion/lineasbase.html",
   "titulo": "Líneas base",
   "grupo": "Gestión Proyectos",
   "proposito": "Versiones aprobadas de alcance, cronograma y costo. Fotografías del plan para comparar después contra la ejecución. Hasta 11, según la especificación.",
   "slug": "gestion_lineasbase",
   "ancla": "gestion_lineasbase",
   "captura": "capturas/gestion_lineasbase.jpg",
   "capturaExiste": true
  },
  {
   "n": 90,
   "archivo": "gestion/plantillas.html",
   "ruta": "/gestion/plantillas.html",
   "titulo": "Plantillas de cronograma",
   "grupo": "Gestión Proyectos",
   "proposito": "Plantillas reutilizables para iniciar cronogramas. EDT precargadas para desarrollo de software, productos financieros, obra, ERP y PLATAFORMA. Elija una plantilla para iniciar un proyecto en el registro.",
   "slug": "gestion_plantillas",
   "ancla": "gestion_plantillas",
   "captura": "capturas/gestion_plantillas.jpg",
   "capturaExiste": true
  },
  {
   "n": 91,
   "archivo": "gestion/productividad.html",
   "ruta": "/gestion/productividad.html",
   "titulo": "Productividad y metrajes",
   "grupo": "Gestión Proyectos",
   "proposito": "Partidas APU, metrajes y productividad de la ejecución. Análisis de precios unitarios, metrajes y días improductivos por clima: los supuestos que convierten duración planificada en trabajo real.",
   "slug": "gestion_productividad",
   "ancla": "gestion_productividad",
   "captura": "capturas/gestion_productividad.jpg",
   "capturaExiste": true
  },
  {
   "n": 92,
   "archivo": "gestion/recursos.html",
   "ruta": "/gestion/recursos.html",
   "titulo": "Recursos y carga",
   "grupo": "Gestión Proyectos",
   "proposito": "Asignación de recursos y detección de sobrecarga. Proyecto CRO-2026-001 · Fuente: GET /api/cronograma · 12 recursos · 3 sobreasignados",
   "slug": "gestion_recursos",
   "ancla": "gestion_recursos",
   "captura": "capturas/gestion_recursos.jpg",
   "capturaExiste": true
  },
  {
   "n": 93,
   "archivo": "gestion/red.html",
   "ruta": "/gestion/red.html",
   "titulo": "Red de precedencias (PERT)",
   "grupo": "Gestión Proyectos",
   "proposito": "Red de dependencias entre tareas y cálculo de ruta crítica. Proyecto CRO-2026-001 · Fuente: GET /api/cronograma · 96 tareas · 215 dependencias",
   "slug": "gestion_red",
   "ancla": "gestion_red",
   "captura": "capturas/gestion_red.jpg",
   "capturaExiste": true
  },
  {
   "n": 94,
   "archivo": "gestion/progreso.html",
   "ruta": "/gestion/progreso.html",
   "titulo": "Seguimiento y avance",
   "grupo": "Gestión Proyectos",
   "proposito": "Registro de avance de tareas y entregables con evidencia.",
   "slug": "gestion_progreso",
   "ancla": "gestion_progreso",
   "captura": "capturas/gestion_progreso.jpg",
   "capturaExiste": true
  },
  {
   "n": 95,
   "archivo": "gestion/simulacion.html",
   "ruta": "/gestion/simulacion.html",
   "titulo": "Simulación e intercambio",
   "grupo": "Gestión Proyectos",
   "proposito": "Simulación Monte Carlo P50/P80/P90 y análisis de riesgo de plazo. Distribución del fin del proyecto con percentiles P50, P80 y P90, probabilidad de cumplir la fecha y sensibilidad por actividad.",
   "slug": "gestion_simulacion",
   "ancla": "gestion_simulacion",
   "captura": "capturas/gestion_simulacion.jpg",
   "capturaExiste": true
  },
  {
   "n": 96,
   "archivo": "admin_usuarios.html",
   "ruta": "/admin_usuarios.html",
   "titulo": "Administración de Usuarios",
   "grupo": "Sistema",
   "proposito": "Altas, bajas, perfiles, unidades y estado de los usuarios. Alta, edición y baja de personas de la plataforma, con sus perfiles y la revisión de permisos efectivos. Cada cambio queda sujeto a control de acceso.",
   "slug": "admin_usuarios",
   "ancla": "admin_usuarios",
   "captura": "capturas/admin_usuarios.jpg",
   "capturaExiste": true
  },
  {
   "n": 97,
   "archivo": "admin_motor_ia.html",
   "ruta": "/admin_motor_ia.html",
   "titulo": "Administración del Motor de IA",
   "grupo": "Sistema",
   "proposito": "Proveedor, modelo, privacidad y autonomía del asistente. La configuración se guarda en el archivo .env del servidor. Para banca se recomienda el gestor de secretos del cliente.",
   "slug": "admin_motor_ia",
   "ancla": "admin_motor_ia",
   "captura": "capturas/admin_motor_ia.jpg",
   "capturaExiste": true
  },
  {
   "n": 98,
   "archivo": "configuracion.html",
   "ruta": "/configuracion.html",
   "titulo": "Configuración",
   "grupo": "Sistema",
   "proposito": "Configuración de idioma, formato regional, moneda, apariencia, avisos y parámetros generales. Plataforma de Planificación y Gestión Estratégica — Gobierno Oficina (U01) · STRATGOB",
   "slug": "configuracion",
   "ancla": "configuracion",
   "captura": "capturas/configuracion.jpg",
   "capturaExiste": true
  },
  {
   "n": 99,
   "archivo": "agentes_ia.html",
   "ruta": "/agentes_ia.html",
   "titulo": "Consola de agentes IA por proceso",
   "grupo": "Sistema",
   "proposito": "Ejecución y seguimiento de los 22 asistentes IA por proceso, con entradas, salidas y límites de autonomía. El agente propone; la persona decide. Nada se escribe, aprueba ni firma automáticamente.",
   "slug": "agentes_ia",
   "ancla": "agentes_ia",
   "captura": "capturas/agentes_ia.jpg",
   "capturaExiste": true
  },
  {
   "n": 100,
   "archivo": "admin_firma_worm.html",
   "ruta": "/admin_firma_worm.html",
   "titulo": "Firma digital y WORM",
   "grupo": "Sistema",
   "proposito": "Consola de firma, evidencias y verificación de cadena de auditoría. El aplicativo solo calcula y envía el SHA-256; nunca firma con criptografía propia.",
   "slug": "admin_firma_worm",
   "ancla": "admin_firma_worm",
   "captura": "capturas/admin_firma_worm.jpg",
   "capturaExiste": true
  },
  {
   "n": 101,
   "archivo": "admin_integraciones.html",
   "ruta": "/admin_integraciones.html",
   "titulo": "Integraciones del ecosistema",
   "grupo": "Sistema",
   "proposito": "Estado y configuración de conectores Jira, Azure DevOps, ERP, HR, BI y LDAP. Sin URL/token del cliente el conector queda declarado y en modo simulado: nada sale del aplicativo.",
   "slug": "admin_integraciones",
   "ancla": "admin_integraciones",
   "captura": "capturas/admin_integraciones.jpg",
   "capturaExiste": true
  },
  {
   "n": 102,
   "archivo": "admin_organizaciones.html",
   "ruta": "/admin_organizaciones.html",
   "titulo": "Organizaciones y Filiales",
   "grupo": "Sistema",
   "proposito": "Catálogo de organizaciones y filiales para el aislamiento de datos. Active el aislamiento por filial y registre la estructura organizacional. Al activarlo, cada organización ve y edita solo sus datos; los catálogos institucionales siguen compartidos.",
   "slug": "admin_organizaciones",
   "ancla": "admin_organizaciones",
   "captura": "capturas/admin_organizaciones.jpg",
   "capturaExiste": true
  },
  {
   "n": 103,
   "archivo": "admin_autorizacion.html",
   "ruta": "/admin_autorizacion.html",
   "titulo": "Perfiles de autorización",
   "grupo": "Sistema",
   "proposito": "Consola de perfiles de autorización híbridos: atributos AUTH, resolución RACI, escalamiento, segregación de funciones y evidencia de las decisiones de acceso. El nivel de autorización es un atributo de los perfiles de acceso. Cada usuario hereda los AUTH-* de todos sus perfiles; el RACI por iniciativa tiene prioridad cuando está definido.",
   "slug": "admin_autorizacion",
   "ancla": "admin_autorizacion",
   "captura": "capturas/admin_autorizacion.jpg",
   "capturaExiste": true
  },
  {
   "n": 104,
   "archivo": "admin_perfiles.html",
   "ruta": "/admin_perfiles.html",
   "titulo": "Perfiles y Permisos",
   "grupo": "Sistema",
   "proposito": "Matriz de secciones y acciones por perfil; base del control de acceso. Defina qué puede hacer cada perfil de acceso. La matriz concede ver, editar y aprobar por sección; el permiso efectivo de una persona es la unión de sus perfiles.",
   "slug": "admin_perfiles",
   "ancla": "admin_perfiles",
   "captura": "capturas/admin_perfiles.jpg",
   "capturaExiste": true
  },
  {
   "n": 105,
   "archivo": "admin_sincronizacion.html",
   "ruta": "/admin_sincronizacion.html",
   "titulo": "Sincronización y mapeo",
   "grupo": "Sistema",
   "proposito": "Conectores, frecuencia, mapeo de campos y monitoreo de sincronización. Defina el perfil, pruebe el mapeo con la vista previa y programe la corrida. La lectura nunca escribe en el núcleo.",
   "slug": "admin_sincronizacion",
   "ancla": "admin_sincronizacion",
   "captura": "capturas/admin_sincronizacion.jpg",
   "capturaExiste": true
  },
  {
   "n": 106,
   "archivo": "admin_ia.html",
   "ruta": "/admin_ia.html",
   "titulo": "Torre de control de IA",
   "grupo": "Sistema",
   "proposito": "Estado, actividad y gobierno de la IA: consumo, eventos, límites y trazas de los asistentes. Motor, agentes, políticas, consumo y pruebas controladas. Ningún agente aprueba, firma ni escribe: toda acción sensible exige aprobación humana y queda en la bitácora inmutable.",
   "slug": "admin_ia",
   "ancla": "admin_ia",
   "captura": "capturas/admin_ia.jpg",
   "capturaExiste": true
  },
  {
   "n": 107,
   "archivo": "gestion/uso.html",
   "ruta": "/gestion/uso.html",
   "titulo": "Uso de tareas y recursos",
   "grupo": "Sistema",
   "proposito": "Utilización por tarea y recurso para controlar capacidad. Horas asignadas por recurso o por actividad, en semanas, meses o trimestres, para leer la carga del plan de un vistazo.",
   "slug": "gestion_uso",
   "ancla": "gestion_uso",
   "captura": "capturas/gestion_uso.jpg",
   "capturaExiste": true
  },
  {
   "n": 108,
   "archivo": "v62.html",
   "ruta": "/v62.html",
   "titulo": "Centro de capacidades",
   "grupo": "Sistema",
   "proposito": "Catálogo de 156 tipos de capacidad con registros, formularios y campos ampliados de la operación estratégica.",
   "slug": "v62",
   "ancla": "v62",
   "captura": "capturas/v62.jpg",
   "capturaExiste": true
  },
  {
   "n": 109,
   "archivo": "ola7.html",
   "ruta": "/ola7.html",
   "titulo": "Centro de operación estratégica",
   "grupo": "Sistema",
   "proposito": "Ocho pestañas de gobierno, analítica, proyectos, finanzas, colaboración, automatización, agentes IA, seguridad y verticales; 23 agentes y 36 disparadores.",
   "slug": "ola7",
   "ancla": "ola7",
   "captura": "capturas/ola7.jpg",
   "capturaExiste": true
  }
 ],
 "agentes": [
  {
   "id": "AG-01",
   "nombre": "Orquestador PMO",
   "def": "Coordina el trabajo de los demás agentes, asigna tareas y escala bloqueos.",
   "responsable": "U01",
   "construye": "CDO",
   "ambito": "Coordinación multiagente",
   "produce": "Plan de trabajo entre agentes y escalamiento de bloqueos",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-02",
   "nombre": "Recepcionista de Demanda",
   "def": "Recibe, valida y completa las ideas; aplica deduplicación y triaje.",
   "responsable": "U03",
   "construye": "U03",
   "ambito": "Entrada de demanda (F01)",
   "produce": "Idea validada, deduplicada y clasificada para triaje",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-03",
   "nombre": "Analista de Negocio",
   "def": "Refina requisitos e historias, verifica criterios de aceptación.",
   "responsable": "U05",
   "construye": "Dueño de Producto",
   "ambito": "Refinamiento funcional",
   "produce": "Historias con criterios de aceptación verificados",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-04",
   "nombre": "Modelador de Caso de Negocio",
   "def": "Construye VAN, TIR, payback y escenarios del caso de negocio.",
   "responsable": "U03",
   "construye": "U03",
   "ambito": "Caso de negocio",
   "produce": "VAN, TIR, payback y escenarios en borrador",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-05",
   "nombre": "Evaluador de Portafolio",
   "def": "Calcula el score de priorización y la banda de cada iniciativa.",
   "responsable": "U02",
   "construye": "U02",
   "ambito": "Priorización del portafolio",
   "produce": "Score y banda calculados por iniciativa",
   "autonomia": "consultar",
   "carga": "Sistema"
  },
  {
   "id": "AG-06",
   "nombre": "Planificador",
   "def": "Arma el cronograma, detecta hitos sin responsable y valida dependencias.",
   "responsable": "U05",
   "construye": "U05",
   "ambito": "Planificación del cronograma",
   "produce": "Cronograma con dependencias e hitos validados",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-07",
   "nombre": "Gestor de Riesgos",
   "def": "Propone riesgos a partir de lecciones y proyectos similares; redacta borradores de respuesta.",
   "responsable": "U08",
   "construye": "U08",
   "ambito": "Riesgos del proyecto",
   "produce": "Riesgos candidatos y borradores de respuesta",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-08",
   "nombre": "Analista Financiero",
   "def": "Calcula y valida índices EVM y pronósticos de costo.",
   "responsable": "U08",
   "construye": "U08",
   "ambito": "Control financiero EVM",
   "produce": "Índices EVM y pronóstico de costo calculados",
   "autonomia": "consultar",
   "carga": "Sistema"
  },
  {
   "id": "AG-09",
   "nombre": "Controlador de Avance",
   "def": "Consolida el avance, redacta la narrativa del informe y detecta inconsistencias.",
   "responsable": "U05",
   "construye": "U05",
   "ambito": "Seguimiento y avance",
   "produce": "Consolidado de avance y narrativa del informe",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-10",
   "nombre": "Gestor de Beneficios",
   "def": "Da seguimiento a la medición de beneficios y alerta desviaciones.",
   "responsable": "U02",
   "construye": "U02",
   "ambito": "Realización de beneficios",
   "produce": "Seguimiento de medición y alertas de desviación",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-11",
   "nombre": "Analista de Datos",
   "def": "Prepara datos, tableros y análisis para decisiones.",
   "responsable": "U06",
   "construye": "CDO",
   "ambito": "Datos y tableros",
   "produce": "Datos preparados y tableros analíticos",
   "autonomia": "consultar",
   "carga": "Sistema"
  },
  {
   "id": "AG-12",
   "nombre": "Reportero Ejecutivo",
   "def": "Genera reportes ejecutivos y presentaciones para comités.",
   "responsable": "U01",
   "construye": "U01",
   "ambito": "Reportes y comités",
   "produce": "Reporte ejecutivo y presentación para comité",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-13",
   "nombre": "Coach Ágil",
   "def": "Acompaña al equipo ágil, da seguimiento a métricas del sprint.",
   "responsable": "U05",
   "construye": "Dueño de Producto",
   "ambito": "Entrega ágil",
   "produce": "Acompañamiento y métricas del sprint",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-14",
   "nombre": "Gestor de Cambios",
   "def": "Prepara el paquete del CCB con recomendación y antecedentes de cambios similares.",
   "responsable": "U04",
   "construye": "U04",
   "ambito": "Cambios y CCB",
   "produce": "Paquete de RFC con recomendación y antecedentes",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-15",
   "nombre": "Archivista del Conocimiento",
   "def": "Redacta borradores de actas y organiza el repositorio de conocimiento.",
   "responsable": "U04",
   "construye": "U01",
   "ambito": "Conocimiento y actas",
   "produce": "Borradores de acta y repositorio ordenado",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-16",
   "nombre": "Cumplimiento Regulatorio",
   "def": "Verifica requisitos SIB y mantiene la evidencia de cumplimiento.",
   "responsable": "U08",
   "construye": "U08",
   "ambito": "Cumplimiento regulatorio",
   "produce": "Evidencia de requisitos y brechas identificadas",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-17",
   "nombre": "Gestor de Proveedores",
   "def": "Controla contratos, SLA y evaluación de proveedores.",
   "responsable": "U08",
   "construye": "U04",
   "ambito": "Proveedores y contratos",
   "produce": "Control de contratos, SLA y evaluación",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-18",
   "nombre": "Analista de Procesos",
   "def": "Clasifica y enruta solicitudes operativas; mantiene la base de conocimiento.",
   "responsable": "U04",
   "construye": "Operaciones",
   "ambito": "Operación y mesa de servicio",
   "produce": "Clasificación, enrutamiento y base de conocimiento",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-19",
   "nombre": "Auditor de Calidad",
   "def": "Pre-verifica el cumplimiento de compuertas y marca brechas antes de la revisión humana.",
   "responsable": "U04",
   "construye": "U04",
   "ambito": "Assurance y compuertas",
   "produce": "Pre-verificación de compuertas y brechas marcadas",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-20",
   "nombre": "Gestor de Capacidad",
   "def": "Analiza ocupación, FTE y conflictos de capacidad entre iniciativas.",
   "responsable": "U02",
   "construye": "U02",
   "ambito": "Capacidad y habilidades",
   "produce": "Análisis de ocupación, FTE y conflictos",
   "autonomia": "consultar",
   "carga": "Sistema"
  },
  {
   "id": "AG-21",
   "nombre": "Comunicaciones y Stakeholders",
   "def": "Redacta comunicaciones y gestiona el plan de involucramiento.",
   "responsable": "U07",
   "construye": "U07",
   "ambito": "Comunicación e involucramiento",
   "produce": "Comunicaciones redactadas y plan de involucramiento",
   "autonomia": "proponer",
   "carga": "Sistema"
  },
  {
   "id": "AG-22",
   "nombre": "Guardián de Datos y Ética",
   "def": "Supervisa privacidad, sesgos y uso responsable de datos e IA.",
   "responsable": "U06",
   "construye": "CDO",
   "ambito": "Privacidad y uso responsable de IA",
   "produce": "Revisión de privacidad, sesgos y uso de IA",
   "autonomia": "consultar",
   "carga": "Sistema"
  },
  {
   "id": "AG-23",
   "nombre": "Integraciones y Automatización",
   "def": "Prepara y ejecuta integraciones con sistemas externos solo dentro de una política de escritura aprobada.",
   "responsable": "Sistema",
   "construye": "Integraciones",
   "ambito": "Operación e integraciones",
   "produce": "Plan de integración, evidencia de escritura y reversión",
   "autonomia": "proponer y ejecutar escrituras externas reversibles con confirmación",
   "carga": "Sistema"
  }
 ],
 "nivelesAutonomia": [
  {
   "id": "consultar",
   "nombre": "Consultar",
   "detalle": "Lee, calcula y explica; no genera entregables ni escribe registros."
  },
  {
   "id": "proponer",
   "nombre": "Proponer",
   "detalle": "Genera borradores y sugerencias que una persona valida antes de registrarse."
  },
  {
   "id": "confirmar",
   "nombre": "Confirmar",
   "detalle": "Ejecuta la escritura solo con confirmación explícita. No habilitado en la."
  }
 ],
 "agentesPorProceso": {
  "1": [
   {
    "id": "AG-18",
    "resp": "Clasifica y enruta incidencias de acceso; mantiene la base de conocimiento de la mesa de servicio."
   },
   {
    "id": "AG-22",
    "resp": "Vigila el tratamiento de datos de identidad y el uso responsable de la sesión."
   }
  ],
  "2": [
   {
    "id": "AG-11",
    "resp": "Prepara los datos y tableros que alimentan los KPI del Portal de Gobierno."
   },
   {
    "id": "AG-12",
    "resp": "Redacta el resumen ejecutivo del tablero para comités y dirección."
   }
  ],
  "3": [
   {
    "id": "AG-02",
    "resp": "Recibe, valida y deduplica la idea antes del triaje de la PMO."
   },
   {
    "id": "AG-18",
    "resp": "Enruta la solicitud a la cola correcta y registra la respuesta en la base de conocimiento."
   }
  ],
  "4": [
   {
    "id": "AG-05",
    "resp": "Calcula el score y la banda de priorización con el modelo vigente."
   },
   {
    "id": "AG-04",
    "resp": "Modela el caso de negocio que sustenta la decisión de financiamiento."
   }
  ],
  "5": [
   {
    "id": "AG-09",
    "resp": "Consolida el avance de la ficha y detecta inconsistencias de reporte."
   },
   {
    "id": "AG-19",
    "resp": "Pre-verifica que el expediente cumpla los criterios de la próxima compuerta."
   }
  ],
  "6": [
   {
    "id": "AG-06",
    "resp": "Arma el cronograma, valida dependencias y detecta hitos sin responsable."
   },
   {
    "id": "AG-20",
    "resp": "Analiza la carga y anticipa conflictos de capacidad del plan."
   }
  ],
  "7": [
   {
    "id": "AG-08",
    "resp": "Calcula y valida PV, EV, AC, CPI, SPI y el pronóstico de costo."
   },
   {
    "id": "AG-09",
    "resp": "Consolida el avance real y redacta la narrativa de las desviaciones."
   }
  ],
  "8": [
   {
    "id": "AG-20",
    "resp": "Analiza ocupación, FTE y conflictos de capacidad entre iniciativas."
   },
   {
    "id": "AG-11",
    "resp": "Prepara el mapa de calor y los datos de demanda por dominio y periodo."
   }
  ],
  "9": [
   {
    "id": "AG-07",
    "resp": "Propone riesgos a partir de lecciones previas y redacta borradores de respuesta."
   },
   {
    "id": "AG-22",
    "resp": "Revisa el tratamiento de datos sensibles en la descripción del riesgo o issue."
   }
  ],
  "10": [
   {
    "id": "AG-14",
    "resp": "Prepara el paquete del CCB con recomendación y antecedentes de cambios similares."
   },
   {
    "id": "AG-19",
    "resp": "Verifica que el cambio aprobado disponga de evidencia y reabra la compuerta si aplica."
   }
  ],
  "11": [
   {
    "id": "AG-10",
    "resp": "Da seguimiento a la medición y alerta desviaciones del beneficio comprometido."
   },
   {
    "id": "AG-12",
    "resp": "Incluye el estado de beneficios en el reporte ejecutivo de la cartera."
   }
  ],
  "12": [
   {
    "id": "AG-21",
    "resp": "Redacta las comunicaciones y mantiene el plan de involucramiento de interesados."
   },
   {
    "id": "AG-15",
    "resp": "Captura el borrador de lecciones y las organiza en el repositorio de conocimiento."
   }
  ],
  "13": [
   {
    "id": "AG-19",
    "resp": "Pre-verifica los criterios de compuerta y marca brechas antes de la revisión humana."
   },
   {
    "id": "AG-01",
    "resp": "Coordina la preparación entre agentes y escala los bloqueos al comité."
   }
  ],
  "14": [
   {
    "id": "AG-12",
    "resp": "Genera el reporte ejecutivo y la presentación para el comité."
   },
   {
    "id": "AG-11",
    "resp": "Verifica que las cifras del reporte provengan de la fecha de corte vigente."
   }
  ],
  "15": [
   {
    "id": "AG-15",
    "resp": "Redacta el borrador del acta de cierre y ordena la evidencia del expediente."
   },
   {
    "id": "AG-19",
    "resp": "Comprueba que los entregables y la evidencia de cierre estén completos."
   }
  ],
  "16": [
   {
    "id": "AG-11",
    "resp": "Prepara la línea base de datos del plan y valida pesos y metas."
   },
   {
    "id": "AG-05",
    "resp": "Aporta la lectura de portafolio para alinear objetivos e iniciativas."
   },
   {
    "id": "AG-01",
    "resp": "Coordina la secuencia de validaciones antes del versionado."
   }
  ],
  "17": [
   {
    "id": "AG-09",
    "resp": "Consolida mediciones y check-ins para el cálculo de progreso."
   },
   {
    "id": "AG-12",
    "resp": "Redacta el resumen de alertas y desviaciones para el comité de estrategia."
   }
  ],
  "18": [
   {
    "id": "AG-04",
    "resp": "Modela el efecto financiero de los supuestos del escenario."
   },
   {
    "id": "AG-05",
    "resp": "Traduce el escenario en impacto sobre score y bandas del portafolio."
   }
  ],
  "19": [
   {
    "id": "AG-05",
    "resp": "Contrasta los proyectos maestros con el modelo de portafolio priorizado."
   },
   {
    "id": "AG-11",
    "resp": "Calcula la cobertura de proyectos y objetivos con datos trazables."
   }
  ],
  "20": [
   {
    "id": "AG-11",
    "resp": "Valida el archivo de staging y reporta errores por fila antes de aplicar."
   },
   {
    "id": "AG-18",
    "resp": "Verifica la plantilla y registra en la base de conocimiento los errores frecuentes."
   }
  ],
  "21": [
   {
    "id": "AG-15",
    "resp": "Prepara el borrador del acta y ordena la evidencia de firma y WORM."
   },
   {
    "id": "AG-19",
    "resp": "Verifica que la versión cumpla las condiciones previas a la firma."
   },
   {
    "id": "AG-16",
    "resp": "Comprueba el requisito regulatorio de la versión institucional."
   }
  ],
  "22": [
   {
    "id": "AG-01",
    "resp": "Coordina el seguimiento de decisiones y escala bloqueos de gobierno."
   },
   {
    "id": "AG-16",
    "resp": "Verifica la evidencia de cumplimiento de las decisiones registradas."
   }
  ],
  "23": [
   {
    "id": "AG-22",
    "resp": "Revisa el tratamiento de datos personales en altas, bajas y perfiles."
   },
   {
    "id": "AG-18",
    "resp": "Enruta solicitudes de acceso y mantiene la base de conocimiento de soporte."
   }
  ],
  "24": [
   {
    "id": "AG-06",
    "resp": "Valida calendarios, jornadas y reglas de planificación del cronograma."
   },
   {
    "id": "AG-18",
    "resp": "Registra el cambio de configuración y su evidencia en la base de conocimiento."
   }
  ],
  "25": [
   {
    "id": "AG-22",
    "resp": "Vigila privacidad, sesgos y límites de autonomía del motor de IA."
   },
   {
    "id": "AG-18",
    "resp": "Controla reintentos y alertas de las integraciones y la sincronización."
   }
  ],
  "26": [
   {
    "id": "AG-01",
    "resp": "Coordina el asistente y escala consultas que requieren decisión humana."
   },
   {
    "id": "AG-15",
    "resp": "Mantiene el Maestro de Definiciones y el repositorio de ayuda contextual."
   }
  ]
 },
 "unidades": [
  {
   "codigo": "U01",
   "nombre": "Dirección y Gobierno",
   "alcance": "Dirección, secretaría de gobierno y escalamiento"
  },
  {
   "codigo": "U02",
   "nombre": "Portafolio y Valor",
   "alcance": "Priorización, beneficios y capacidad"
  },
  {
   "codigo": "U03",
   "nombre": "Demanda y Valor",
   "alcance": "Intake, casos de negocio y business partners"
  },
  {
   "codigo": "U04",
   "nombre": "Métodos, Calidad y Conocimiento",
   "alcance": "Método, assurance, CCB y cambios"
  },
  {
   "codigo": "U05",
   "nombre": "Entrega de Proyectos y Programas",
   "alcance": "Entrega, producto, agile y cronograma"
  },
  {
   "codigo": "U06",
   "nombre": "Datos, Automatización y Agentes",
   "alcance": "Datos, agentes y plataforma"
  },
  {
   "codigo": "U07",
   "nombre": "Cambio, Adopción y Experiencia",
   "alcance": "Adopción, UX y capacitación"
  },
  {
   "codigo": "U08",
   "nombre": "Riesgos, Cumplimiento y Finanzas",
   "alcance": "Riesgo, cumplimiento, finanzas y proveedores"
  }
 ],
 "glosario": [
  {
   "t": "AC",
   "d": "Actual Cost: costo real incurrido.",
   "procesos": [
    7
   ]
  },
  {
   "t": "Acta",
   "d": "Documento que registra la decisión y sus condiciones.",
   "procesos": [
    13,
    21,
    22
   ]
  },
  {
   "t": "Acta de cierre",
   "d": "Documento formal que confirma la finalización y aceptación.",
   "procesos": [
    15
   ]
  },
  {
   "t": "Alerta",
   "d": "Señal generada cuando un indicador, riesgo o hito cruza un umbral definido.",
   "procesos": [
    2
   ]
  },
  {
   "t": "API",
   "d": "Interfaz de programación usada para integración.",
   "procesos": [
    25
   ]
  },
  {
   "t": "Asistente",
   "d": "Interfaz conversacional que ayuda a consultar y explicar la plataforma.",
   "procesos": [
    26
   ]
  },
  {
   "t": "Auditoría",
   "d": "Registro encadenado e inalterable de eventos relevantes para trazabilidad.",
   "procesos": [
    1
   ]
  },
  {
   "t": "Autenticación",
   "d": "Proceso de demostrar la identidad del usuario mediante credenciales y, si aplica, un segundo factor.",
   "procesos": [
    1
   ]
  },
  {
   "t": "Ayuda contextual",
   "d": "Ayuda que se abre con el contexto de la pantalla y el término consultado.",
   "procesos": [
    26
   ]
  },
  {
   "t": "Banda",
   "d": "Clasificación de prioridad derivada del score: estratégico, transformacional, operativo o diferido.",
   "procesos": [
    4
   ]
  },
  {
   "t": "Beneficio",
   "d": "Resultado positivo medible que justifica la inversión.",
   "procesos": [
    11
   ]
  },
  {
   "t": "Brecha",
   "d": "Diferencia entre demanda y capacidad disponible.",
   "procesos": [
    8
   ]
  },
  {
   "t": "Calendario",
   "d": "Días laborables, jornada y feriados usados por el cronograma.",
   "procesos": [
    24
   ]
  },
  {
   "t": "Capacidad",
   "d": "Cantidad de trabajo que un equipo o habilidad puede absorber en un periodo.",
   "procesos": [
    8
   ]
  },
  {
   "t": "CCB",
   "d": "Change Control Board: comité que decide cambios.",
   "procesos": [
    10
   ]
  },
  {
   "t": "Check-in",
   "d": "Actualización de confianza del dueño sobre el avance del objetivo.",
   "procesos": [
    17
   ]
  },
  {
   "t": "Checklist",
   "d": "Lista de criterios verificables de una compuerta.",
   "procesos": [
    13
   ]
  },
  {
   "t": "Cobertura",
   "d": "Porcentaje de proyectos u objetivos con vínculo y datos suficientes.",
   "procesos": [
    19
   ]
  },
  {
   "t": "Compuerta",
   "d": "Punto de control G0–G6 donde se decide si un proyecto puede avanzar.",
   "procesos": [
    2,
    13
   ]
  },
  {
   "t": "Conciliación",
   "d": "Comparación y decisión sobre la correspondencia entre dos fuentes de proyectos.",
   "procesos": [
    19
   ]
  },
  {
   "t": "Conector",
   "d": "Configuración que permite intercambiar datos con un sistema externo.",
   "procesos": [
    25
   ]
  },
  {
   "t": "Configuración",
   "d": "Parámetros que gobiernan el comportamiento de la plataforma.",
   "procesos": [
    24
   ]
  },
  {
   "t": "Cookie HttpOnly",
   "d": "Cookie que el JavaScript de la página no puede leer, usada para reducir el riesgo de robo de sesión.",
   "procesos": [
    1
   ]
  },
  {
   "t": "CPI",
   "d": "Cost Performance Index: EV/AC; menor a 1 indica sobrecosto.",
   "procesos": [
    7
   ]
  },
  {
   "t": "CSV",
   "d": "Archivo de texto separado por comas o punto y coma.",
   "procesos": [
    20
   ]
  },
  {
   "t": "Decisión",
   "d": "Resolución aprobada sobre una pregunta de gobierno.",
   "procesos": [
    22
   ]
  },
  {
   "t": "Demanda",
   "d": "Trabajo solicitado por proyectos y operación en un periodo.",
   "procesos": [
    8
   ]
  },
  {
   "t": "Dueño de beneficio",
   "d": "Responsable de que el beneficio se materialice y se mida.",
   "procesos": [
    11
   ]
  },
  {
   "t": "Duplicado",
   "d": "Demanda que coincide total o parcialmente con otra ya registrada.",
   "procesos": [
    3
   ]
  },
  {
   "t": "EDT",
   "d": "Estructura de Desglose del Trabajo; jerarquía de entregables y tareas.",
   "procesos": [
    6
   ]
  },
  {
   "t": "Entregable",
   "d": "Producto o resultado verificable que el proyecto debe producir.",
   "procesos": [
    5
   ]
  },
  {
   "t": "Equivalente",
   "d": "Proyecto del maestro representado por otro código en el modelo.",
   "procesos": [
    19
   ]
  },
  {
   "t": "Escenario",
   "d": "Simulación de un conjunto de supuestos y decisiones.",
   "procesos": [
    18
   ]
  },
  {
   "t": "EV",
   "d": "Earned Value: valor del trabajo realmente completado.",
   "procesos": [
    7
   ]
  },
  {
   "t": "Evidencia",
   "d": "Archivo o registro que demuestra que un control o decisión ocurrió.",
   "procesos": [
    14
   ]
  },
  {
   "t": "EVM",
   "d": "Earned Value Management: técnica que integra alcance, plazo y costo.",
   "procesos": [
    7
   ]
  },
  {
   "t": "Excepción",
   "d": "Desviación autorizada de una regla, con justificación y aprobador.",
   "procesos": [
    22
   ]
  },
  {
   "t": "Expediente",
   "d": "Conjunto de datos, evidencias, decisiones e historial de un proyecto, idea o riesgo.",
   "procesos": [
    2
   ]
  },
  {
   "t": "F01",
   "d": "Formato de idea o solicitud inicial de proyecto.",
   "procesos": [
    3
   ]
  },
  {
   "t": "Fecha de corte",
   "d": "Fecha a la que se refieren las cifras; debe ser única y visible.",
   "procesos": [
    2,
    14
   ]
  },
  {
   "t": "Feedback",
   "d": "Retroalimentación del usuario para mejorar respuestas.",
   "procesos": [
    26
   ]
  },
  {
   "t": "Ficha de proyecto",
   "d": "Expediente maestro con los datos de identificación, alcance, equipo y control.",
   "procesos": [
    5
   ]
  },
  {
   "t": "FTE",
   "d": "Full-Time Equivalent: equivalencia de una persona a tiempo completo.",
   "procesos": [
    8
   ]
  },
  {
   "t": "G0",
   "d": "Compuerta de ideación; valida que la idea esté suficientemente definida para continuar.",
   "procesos": [
    3
   ]
  },
  {
   "t": "G0–G6",
   "d": "Siete compuertas canónicas del ciclo de vida del proyecto.",
   "procesos": [
    13
   ]
  },
  {
   "t": "Gantt",
   "d": "Diagrama de barras que muestra tareas, duraciones y fechas.",
   "procesos": [
    6
   ]
  },
  {
   "t": "Heatmap",
   "d": "Mapa de calor que usa color para mostrar intensidad de carga o brecha.",
   "procesos": [
    8
   ]
  },
  {
   "t": "Impacto",
   "d": "Efecto del cambio en alcance, costo, plazo, riesgo o compuerta.",
   "procesos": [
    10
   ]
  },
  {
   "t": "Iniciativa",
   "d": "Proyecto o acción que contribuye a un objetivo.",
   "procesos": [
    16
   ]
  },
  {
   "t": "Intake",
   "d": "Proceso de recepción, registro y triaje de demandas.",
   "procesos": [
    3
   ]
  },
  {
   "t": "Issue",
   "d": "Problema que ya ocurrió y requiere acción.",
   "procesos": [
    9
   ]
  },
  {
   "t": "KPI",
   "d": "Indicador clave de desempeño; mide un resultado relevante con meta y fuente.",
   "procesos": [
    2,
    16
   ]
  },
  {
   "t": "KR",
   "d": "Key Result: resultado clave que evidencia el avance de un objetivo.",
   "procesos": [
    16
   ]
  },
  {
   "t": "Lección aprendida",
   "d": "Conocimiento documentado para mejorar decisiones futuras.",
   "procesos": [
    12,
    15
   ]
  },
  {
   "t": "Locale",
   "d": "Combinación de idioma y convenciones regionales de fecha/número.",
   "procesos": [
    24
   ]
  },
  {
   "t": "Look-ahead",
   "d": "Vista de tareas y compromisos de las próximas semanas.",
   "procesos": [
    7
   ]
  },
  {
   "t": "Loopback",
   "d": "Dirección local del equipo (127.0.0.1 o ::1); no es accesible desde la red.",
   "procesos": [
    1
   ]
  },
  {
   "t": "Línea base",
   "d": "Versión aprobada de alcance, cronograma y costo contra la que se mide el desempeño.",
   "procesos": [
    5,
    6,
    10,
    11,
    17
   ]
  },
  {
   "t": "Maestro de Definiciones",
   "d": "Catálogo aprobado de términos, dueños y fuentes.",
   "procesos": [
    26
   ]
  },
  {
   "t": "Mandatorio",
   "d": "Proyecto exigido por regulación, continuidad o decisión institucional.",
   "procesos": [
    4
   ]
  },
  {
   "t": "Mapeo",
   "d": "Correspondencia entre campos de origen y destino.",
   "procesos": [
    25
   ]
  },
  {
   "t": "Materialidad",
   "d": "Relevancia del cambio: menor, relevante o institucional.",
   "procesos": [
    21
   ]
  },
  {
   "t": "Matriz de decisiones",
   "d": "Documento que registra pregunta, recomendación, respuesta y dueño.",
   "procesos": [
    22
   ]
  },
  {
   "t": "Medición",
   "d": "Valor de un KPI en un mes, con fuente y responsable.",
   "procesos": [
    17
   ]
  },
  {
   "t": "Menor privilegio",
   "d": "Asignar solo los permisos necesarios para la función.",
   "procesos": [
    23
   ]
  },
  {
   "t": "Meta",
   "d": "Valor objetivo del beneficio.",
   "procesos": [
    11,
    17
   ]
  },
  {
   "t": "MFA",
   "d": "Autenticación multifactor: además de la clave se exige un código temporal del autenticador.",
   "procesos": [
    1
   ]
  },
  {
   "t": "Mi trabajo",
   "d": "Bandeja personal de tareas y compromisos.",
   "procesos": [
    26
   ]
  },
  {
   "t": "Modelo de portafolio",
   "d": "Conjunto de proyectos priorizados en el modelo v4.4.",
   "procesos": [
    19
   ]
  },
  {
   "t": "Moneda",
   "d": "Unidad monetaria usada en presupuestos y reportes.",
   "procesos": [
    24
   ]
  },
  {
   "t": "Nivelación",
   "d": "Ajuste de fechas o recursos para eliminar sobreasignación.",
   "procesos": [
    6,
    8
   ]
  },
  {
   "t": "Objetivo",
   "d": "Resultado deseado con dueño y peso en el plan.",
   "procesos": [
    16
   ]
  },
  {
   "t": "Objetivo foco",
   "d": "Objetivo que recibe prioridad en la simulación.",
   "procesos": [
    18
   ]
  },
  {
   "t": "OIDC",
   "d": "Protocolo de identidad federada basado en OpenID Connect.",
   "procesos": [
    25
   ]
  },
  {
   "t": "OKR",
   "d": "Objectives and Key Results: objetivo cualitativo con resultados clave medibles.",
   "procesos": [
    16
   ]
  },
  {
   "t": "Organización",
   "d": "Entidad o filial a la que pertenece el usuario y los datos.",
   "procesos": [
    23
   ]
  },
  {
   "t": "Parámetro",
   "d": "Valor configurable que afecta cálculos o validaciones.",
   "procesos": [
    24
   ]
  },
  {
   "t": "Patrocinador",
   "d": "Ejecutivo que respalda la iniciativa y asume su prioridad de negocio.",
   "procesos": [
    3,
    5
   ]
  },
  {
   "t": "Perfil",
   "d": "Conjunto de secciones y acciones (ver, editar, aprobar) asignado a un usuario.",
   "procesos": [
    1,
    23
   ]
  },
  {
   "t": "Perspectiva",
   "d": "Dimensión del mapa: financiera, cliente, procesos, aprendizaje, riesgo o ESG.",
   "procesos": [
    16
   ]
  },
  {
   "t": "PERT",
   "d": "Técnica de red de precedencias para calcular rutas y holguras.",
   "procesos": [
    6
   ]
  },
  {
   "t": "Plan de acción",
   "d": "Actividades, responsables y fechas para mitigar o resolver.",
   "procesos": [
    9
   ]
  },
  {
   "t": "Plan de comunicación",
   "d": "Acuerdos sobre qué, a quién, cuándo y por qué canal.",
   "procesos": [
    12
   ]
  },
  {
   "t": "Plan estratégico",
   "d": "Conjunto de objetivos, metas y acciones para un periodo.",
   "procesos": [
    16
   ]
  },
  {
   "t": "Plantilla",
   "d": "Estructura predefinida de secciones, tablas y formato.",
   "procesos": [
    14,
    24
   ]
  },
  {
   "t": "Portafolio",
   "d": "Conjunto de proyectos y programas gestionados como una cartera para lograr objetivos.",
   "procesos": [
    4
   ]
  },
  {
   "t": "Portal de Gobierno",
   "d": "Interfaz que concentra el acceso a procesos, tableros y matrices de la PMO.",
   "procesos": [
    2
   ]
  },
  {
   "t": "Programa",
   "d": "Agrupación de iniciativas con presupuesto y avance consolidados.",
   "procesos": [
    16
   ]
  },
  {
   "t": "Progreso",
   "d": "Porcentaje normalizado contra línea base y meta.",
   "procesos": [
    17
   ]
  },
  {
   "t": "Promoción",
   "d": "Conversión de un escenario autorizado en versión definitiva del portafolio.",
   "procesos": [
    4,
    18
   ]
  },
  {
   "t": "Proyecto maestro",
   "d": "Registro canónico en pmo_master.proyecto.",
   "procesos": [
    19
   ]
  },
  {
   "t": "PV",
   "d": "Planned Value: valor planificado del trabajo programado.",
   "procesos": [
    7
   ]
  },
  {
   "t": "RACI",
   "d": "Matriz de responsables, aprobadores, consultados e informados.",
   "procesos": [
    5,
    12
   ]
  },
  {
   "t": "RBAC",
   "d": "Control de acceso basado en roles: el permiso se deriva del perfil, no del nombre del usuario.",
   "procesos": [
    1
   ]
  },
  {
   "t": "Realización",
   "d": "Porcentaje del beneficio efectivamente logrado.",
   "procesos": [
    11
   ]
  },
  {
   "t": "Recorte",
   "d": "Disminución simulada del presupuesto disponible.",
   "procesos": [
    18
   ]
  },
  {
   "t": "Reporte ejecutivo",
   "d": "Informe resumido para dirección con indicadores, alertas y decisiones.",
   "procesos": [
    14
   ]
  },
  {
   "t": "RFC",
   "d": "Request for Change: solicitud formal de cambio.",
   "procesos": [
    10
   ]
  },
  {
   "t": "Riesgo",
   "d": "Evento incierto que, si ocurre, afecta objetivos del proyecto.",
   "procesos": [
    9
   ]
  },
  {
   "t": "Riesgo residual",
   "d": "Riesgo que permanece después de aplicar controles.",
   "procesos": [
    9,
    13
   ]
  },
  {
   "t": "Ruta crítica",
   "d": "Secuencia de tareas que determina la duración mínima del proyecto.",
   "procesos": [
    6
   ]
  },
  {
   "t": "Score",
   "d": "Puntaje compuesto que resume el atractivo de un proyecto según dimensiones ponderadas.",
   "procesos": [
    4
   ]
  },
  {
   "t": "Sección",
   "d": "Módulo o pantalla gobernada por permisos.",
   "procesos": [
    23
   ]
  },
  {
   "t": "Semáforo",
   "d": "Estado visual: verde (en meta), ámbar (cerca), rojo (rezagado) o sin dato.",
   "procesos": [
    17
   ]
  },
  {
   "t": "Severidad",
   "d": "Combinación de probabilidad e impacto usada para priorizar.",
   "procesos": [
    9
   ]
  },
  {
   "t": "SHA-256",
   "d": "Huella criptográfica que permite verificar que el documento no cambió.",
   "procesos": [
    21
   ]
  },
  {
   "t": "SoD",
   "d": "Segregación de funciones: evitar que una persona controle todo el ciclo.",
   "procesos": [
    23
   ]
  },
  {
   "t": "SPI",
   "d": "Schedule Performance Index: EV/PV; menor a 1 indica retraso.",
   "procesos": [
    7
   ]
  },
  {
   "t": "Staging",
   "d": "Área temporal donde se valida el archivo antes de aplicarlo.",
   "procesos": [
    20
   ]
  },
  {
   "t": "Stakeholder",
   "d": "Persona o grupo con interés o influencia en el proyecto.",
   "procesos": [
    12
   ]
  },
  {
   "t": "Tablero",
   "d": "Vista resumida de indicadores y alertas para una audiencia y periodo.",
   "procesos": [
    2
   ]
  },
  {
   "t": "Token",
   "d": "Credencial de acceso a un servicio.",
   "procesos": [
    25
   ]
  },
  {
   "t": "Token de sesión",
   "d": "Credencial temporal emitida por el servidor que identifica la sesión sin exponer la clave.",
   "procesos": [
    1
   ]
  },
  {
   "t": "Transaccional",
   "d": "La importación se aplica completa o no se aplica.",
   "procesos": [
    20
   ]
  },
  {
   "t": "Transferencia de beneficio",
   "d": "Asignación del seguimiento del beneficio al dueño operativo.",
   "procesos": [
    15
   ]
  },
  {
   "t": "Triaje",
   "d": "Evaluación inicial para decidir si la demanda pasa a análisis, se devuelve o se descarta.",
   "procesos": [
    3
   ]
  },
  {
   "t": "Usuario",
   "d": "Identidad autenticada en la plataforma.",
   "procesos": [
    23
   ]
  },
  {
   "t": "UTF-8",
   "d": "Codificación de caracteres estándar para español.",
   "procesos": [
    20
   ]
  },
  {
   "t": "Versión candidata",
   "d": "Snapshot del plan aún no firmado.",
   "procesos": [
    21
   ]
  },
  {
   "t": "Versión vigente",
   "d": "Versión firmada y publicada que gobierna el periodo.",
   "procesos": [
    21
   ]
  },
  {
   "t": "Vista previa",
   "d": "Resultado de validación antes de confirmar.",
   "procesos": [
    20
   ]
  },
  {
   "t": "What-if",
   "d": "Simulación no vinculante para explorar decisiones antes de aprobarlas.",
   "procesos": [
    4,
    18
   ]
  },
  {
   "t": "WORM",
   "d": "Write Once Read Many: almacenamiento inmutable de evidencia.",
   "procesos": [
    21,
    25
   ]
  }
 ],
 "maestro": [
  {
   "t": "AC",
   "d": "Actual Cost: costo real incurrido en el trabajo ejecutado."
  },
  {
   "t": "API",
   "d": "Interfaz de programación que permite integrar sistemas."
  },
  {
   "t": "BAC",
   "d": "Budget at Completion: presupuesto total aprobado del proyecto."
  },
  {
   "t": "CCB",
   "d": "Change Control Board: comité que decide cambios."
  },
  {
   "t": "CPO",
   "d": "Comité de Portafolio y Estrategia; órgano de decisión."
  },
  {
   "t": "CPI",
   "d": "Cost Performance Index: EV/AC; mide eficiencia del costo."
  },
  {
   "t": "CSV",
   "d": "Archivo de texto separado por comas o punto y coma."
  },
  {
   "t": "EAC",
   "d": "Estimate at Completion: pronóstico del costo final."
  },
  {
   "t": "EDT",
   "d": "Estructura de Desglose del Trabajo (WBS)."
  },
  {
   "t": "EVM",
   "d": "Earned Value Management: gestión del valor ganado."
  },
  {
   "t": "EV",
   "d": "Earned Value: valor del trabajo completado."
  },
  {
   "t": "F01–F20",
   "d": "Formatos estándar del catálogo de gobierno de la PMO."
  },
  {
   "t": "FTE",
   "d": "Full-Time Equivalent: equivalencia de dedicación a tiempo completo."
  },
  {
   "t": "G0–G6",
   "d": "Compuertas canónicas del ciclo de vida del proyecto."
  },
  {
   "t": "KPI",
   "d": "Key Performance Indicator: indicador clave con meta y fuente."
  },
  {
   "t": "KR",
   "d": "Key Result: resultado clave de un objetivo OKR."
  },
  {
   "t": "MFA",
   "d": "Autenticación multifactor."
  },
  {
   "t": "OKR",
   "d": "Objectives and Key Results: marco de objetivos y resultados clave."
  },
  {
   "t": "OIDC",
   "d": "OpenID Connect: protocolo de identidad federada."
  },
  {
   "t": "PMO",
   "d": "Project Management Office: Oficina de Proyectos."
  },
  {
   "t": "PV",
   "d": "Planned Value: valor planificado del trabajo programado."
  },
  {
   "t": "RACI",
   "d": "Responsible, Accountable, Consulted, Informed."
  },
  {
   "t": "RBAC",
   "d": "Control de acceso basado en roles."
  },
  {
   "t": "RFC",
   "d": "Request for Change: solicitud formal de cambio."
  },
  {
   "t": "RLS",
   "d": "Row Level Security: aislamiento de filas por organización."
  },
  {
   "t": "SHA-256",
   "d": "Huella criptográfica de 256 bits usada para evidencia."
  },
  {
   "t": "SPI",
   "d": "Schedule Performance Index: EV/PV; mide eficiencia del plazo."
  },
  {
   "t": "SoD",
   "d": "Segregación de funciones."
  },
  {
   "t": "TOTP",
   "d": "Time-based One-Time Password: código temporal de autenticación."
  },
  {
   "t": "U02",
   "d": "Unidad de Portafolio y Finanzas de la PMO."
  },
  {
   "t": "U06",
   "d": "Unidad de Datos y Medición."
  },
  {
   "t": "U08",
   "d": "Unidad de Riesgos y Cumplimiento."
  },
  {
   "t": "WORM",
   "d": "Write Once Read Many: almacenamiento inmutable de evidencia."
  },
  {
   "t": "WIP",
   "d": "Work in Progress: trabajo en curso."
  }
 ],
 "anexos": {
  "soporte": [
   [
    "Mesa de Ayuda PMO",
    "Primer contacto para accesos, claves, permisos y errores de uso."
   ],
   [
    "Seguridad de la Información",
    "Incidentes de identidad, sesión, MFA o exposición de datos."
   ],
   [
    "Administrador funcional",
    "Configuración, catálogos, perfiles y reglas del módulo."
   ],
   [
    "Soporte técnico",
    "Disponibilidad, base de datos, ejecutable, respaldo y errores 5xx."
   ],
   [
    "Cumplimiento / Auditoría",
    "Evidencia, firma/WORM y actas."
   ]
  ],
  "verificacion": [
   [
    "Módulo estratégico",
    "61/61 comprobaciones automatizadas"
   ],
   [
    "Escenarios estratégicos",
    "16/16"
   ],
   [
    "Importación CSV",
    "14/14"
   ],
   [
    "Seguridad del módulo",
    "5/5"
   ],
   [
    "UAT estratégica",
    "16/16"
   ],
   [
    "Interfaz general",
    "16/16 · accesibilidad axe 0 violaciones en 64 vistas"
   ],
   [
    "UAT general",
    "25/25"
   ],
   [
    "Escenarios de portafolio",
    "33/33"
   ],
   [
    "Blindaje",
    "30/30 · endurecimiento 110/110"
   ]
  ]
 }
};

/* ==== Catálogo de 50 procesos (generado por datos/actualizar_datos_js.py) ==== */
window.MANUAL.catalogo = [
 {
  "code": "E01",
  "nombre": "Planificación estratégica y cascada",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-01",
   "AG-05",
   "AG-11",
   "AG-12",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "E02",
  "nombre": "Gestión de demanda e intake",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-11",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "E03",
  "nombre": "Triaje y clasificación",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-11",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "E04",
  "nombre": "Caso de negocio",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-11",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "E05",
  "nombre": "Priorización y aprobación del portafolio",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-11",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "E06",
  "nombre": "Financiamiento y asignación de capacidad",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-11",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "E07",
  "nombre": "Revisión y re-priorización trimestral",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-11",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "E08",
  "nombre": "Gestión de beneficios",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-11",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "E09",
  "nombre": "Gestión de capacidad y recursos",
  "familia": "Estratégicos",
  "grupo": "estrategicos",
  "agentes": [
   "AG-11",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D01",
  "nombre": "Movilización y charter",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D02",
  "nombre": "Planificación integrada",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D03",
  "nombre": "Ejecución y control de avance",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D04",
  "nombre": "Gestión de cambios (CCB)",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D05",
  "nombre": "Gestión de riesgos e issues",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D06",
  "nombre": "Calidad y aseguramiento",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D07",
  "nombre": "Proveedores y contratos",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D08",
  "nombre": "Dependencias y arquitectura",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "D09",
  "nombre": "Cierre, transición y lecciones aprendidas",
  "familia": "Entrega predictiva",
  "grupo": "predictiva",
  "agentes": [
   "AG-06",
   "AG-03",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "A01",
  "nombre": "Discovery de producto",
  "familia": "Ágiles y digitales",
  "grupo": "agiles",
  "agentes": [
   "AG-11",
   "AG-03"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "A02",
  "nombre": "Backlog y refinamiento",
  "familia": "Ágiles y digitales",
  "grupo": "agiles",
  "agentes": [
   "AG-11",
   "AG-03"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "A03",
  "nombre": "Sprint e iteración",
  "familia": "Ágiles y digitales",
  "grupo": "agiles",
  "agentes": [
   "AG-11",
   "AG-03"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "A04",
  "nombre": "Release y despliegue CI/CD",
  "familia": "Ágiles y digitales",
  "grupo": "agiles",
  "agentes": [
   "AG-11",
   "AG-03"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "A05",
  "nombre": "Incidentes y postmortem",
  "familia": "Ágiles y digitales",
  "grupo": "agiles",
  "agentes": [
   "AG-11",
   "AG-03"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "A06",
  "nombre": "Deuda técnica",
  "familia": "Ágiles y digitales",
  "grupo": "agiles",
  "agentes": [
   "AG-11",
   "AG-03"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O01",
  "nombre": "Solicitudes de sucursales y regiones",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O02",
  "nombre": "Cambios regulatorios SIB",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O03",
  "nombre": "Evidencia y auditoría",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O04",
  "nombre": "Capacitación y adopción",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O05",
  "nombre": "Comunicación y stakeholders",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O06",
  "nombre": "Operación de agentes IA",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O07",
  "nombre": "Gobierno de datos y analítica",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O08",
  "nombre": "Innovación y experimentación",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "O09",
  "nombre": "Continuidad de proyectos críticos",
  "familia": "Operacionales",
  "grupo": "operacionales",
  "agentes": [
   "AG-02",
   "AG-18"
  ],
  "pctAuto": 100,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "ADM-01",
  "nombre": "Administración de usuarios, perfiles y organizaciones",
  "familia": "Administración y configuración",
  "grupo": "administracion",
  "agentes": [
   "AG-01",
   "AG-22",
   "AG-11"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "ADM-02",
  "nombre": "Configuración general y del cronograma",
  "familia": "Administración y configuración",
  "grupo": "administracion",
  "agentes": [
   "AG-01",
   "AG-22",
   "AG-11"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "ADM-03",
  "nombre": "Integraciones, IA, sincronización y firma/WORM",
  "familia": "Administración y configuración",
  "grupo": "administracion",
  "agentes": [
   "AG-01",
   "AG-22",
   "AG-11"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "ADM-04",
  "nombre": "Asistente, ayuda contextual y mi trabajo",
  "familia": "Administración y configuración",
  "grupo": "administracion",
  "agentes": [
   "AG-01",
   "AG-22",
   "AG-11"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": false,
  "descripcion": ""
 },
 {
  "code": "N01",
  "nombre": "Motor financiero y control de costos",
  "familia": "Entrega predictiva",
  "grupo": "nuevos",
  "agentes": [
   "AG-04",
   "AG-08",
   "AG-12"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": true,
  "descripcion": "Control financiero del portafolio: TCO y costo total por iniciativa, tarifas por rol con vigencia y moneda, conciliación ERP simulada y alertas por umbral de desviación de 5 % / 15 %."
 },
 {
  "code": "N02",
  "nombre": "Diseño y operación de compuertas de decisión",
  "familia": "Estratégicos",
  "grupo": "nuevos",
  "agentes": [
   "AG-01",
   "AG-14",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": true,
  "descripcion": "Compuertas de decisión con etapas y checklist, quórum, delegaciones con vigencia, bandeja única, escalamiento por SLA vencido y acta con evidencia y firmantes."
 },
 {
  "code": "N03",
  "nombre": "Capacidad, timesheets y forecast de recursos",
  "familia": "Estratégicos",
  "grupo": "nuevos",
  "agentes": [
   "AG-06",
   "AG-11",
   "AG-20"
  ],
  "pctAuto": 100,
  "modo": "Automatizado con control humano",
  "nuevo": true,
  "descripcion": "Forecast de capacidad y brecha, utilización real frente a la planificada, sobreasignaciones y conflictos, movimientos HCM simulados y aprobación de horas de timesheets."
 },
 {
  "code": "N04",
  "nombre": "Medición y realización de beneficios",
  "familia": "Estratégicos",
  "grupo": "nuevos",
  "agentes": [
   "AG-09",
   "AG-10",
   "AG-11"
  ],
  "pctAuto": 100,
  "modo": "Automatizado con control humano",
  "nuevo": true,
  "descripcion": "Medición automática de beneficios a 3, 6 y 12 meses, atribución del valor, reporte separado de lo no verificado y plan de recuperación con alertas."
 },
 {
  "code": "N05",
  "nombre": "Riesgo cuantitativo de cartera",
  "familia": "Entrega predictiva",
  "grupo": "nuevos",
  "agentes": [
   "AG-07",
   "AG-08",
   "AG-11"
  ],
  "pctAuto": 100,
  "modo": "Automatizado con control humano",
  "nuevo": true,
  "descripcion": "Riesgo cuantitativo de cartera: P50/P80/P90 del valor, tornado de sensibilidad, Monte Carlo de costo, beneficio y realización, y recomendación de mitigación."
 },
 {
  "code": "N06",
  "nombre": "Analítica predictiva y señales tempranas",
  "familia": "Operacionales",
  "grupo": "nuevos",
  "agentes": [
   "AG-11",
   "AG-12",
   "AG-19"
  ],
  "pctAuto": 100,
  "modo": "Automatizado con control humano",
  "nuevo": true,
  "descripcion": "Analítica predictiva: probabilidad de retraso y sobrecosto, detección de proyectos zombi, proyección de demanda futura y señales tempranas priorizadas."
 },
 {
  "code": "N07",
  "nombre": "Intake configurable y triaje asistido",
  "familia": "Estratégicos",
  "grupo": "nuevos",
  "agentes": [
   "AG-02",
   "AG-03",
   "AG-05"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": true,
  "descripcion": "Intake configurable con agente de autonomía declarada, similitud semántica para detectar duplicados y bandeja de triaje con decisión humana auditada."
 },
 {
  "code": "N08",
  "nombre": "Torre de control y gobierno de IA",
  "familia": "Operacionales",
  "grupo": "nuevos",
  "agentes": [
   "AG-01",
   "AG-19",
   "AG-22"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": true,
  "descripcion": "Gobierno de la IA: bitácora inmutable append-only, métricas de precisión y costo, alertas de sesgo o fuga, interruptor de emergencia y exportación de auditoría."
 },
 {
  "code": "N09",
  "nombre": "Integraciones, identidad y conectores",
  "familia": "Operacionales",
  "grupo": "nuevos",
  "agentes": [
   "AG-11",
   "AG-16",
   "AG-22"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": true,
  "descripcion": "Conectores ERP/HCM/BI con lectura y escritura controlada, aprobación con segregación de funciones, sesiones OIDC/TOTP y staging de sincronización trazable."
 },
 {
  "code": "N10",
  "nombre": "Firma digital y evidencia WORM",
  "familia": "Entrega predictiva",
  "grupo": "nuevos",
  "agentes": [
   "AG-15",
   "AG-16",
   "AG-19"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": true,
  "descripcion": "Firma digital preparada para proveedor autorizado, evidencia con sello de tiempo, cadena de custodia y verificación criptográfica en expediente WORM inmutable."
 },
 {
  "code": "N11",
  "nombre": "Colaboración multiusuario y multiproyecto",
  "familia": "Ágiles y digitales",
  "grupo": "nuevos",
  "agentes": [
   "AG-09",
   "AG-13",
   "AG-21"
  ],
  "pctAuto": 83,
  "modo": "Híbrido",
  "nuevo": true,
  "descripcion": "Colaboración multiusuario y multiproyecto: resolución de conflictos mío/suyo/combinar/revisar, bloqueos con TTL, comentarios, menciones y panel multiproyecto."
 },
 {
  "code": "N12",
  "nombre": "Paquetes ejecutivos y reportes de portafolio",
  "familia": "Operacionales",
  "grupo": "nuevos",
  "agentes": [
   "AG-11",
   "AG-12",
   "AG-21"
  ],
  "pctAuto": 100,
  "modo": "Automatizado con control humano",
  "nuevo": true,
  "descripcion": "Informe mensual de 8 páginas con fuente por cifra, board pack PPTX de 12 láminas, control de consistencia y paquete distribuible auditado."
 },
 {
  "code": "N13",
  "nombre": "Métricas ágiles Jira/ADO",
  "familia": "Ágiles y digitales",
  "grupo": "nuevos",
  "agentes": [
   "AG-13",
   "AG-09",
   "AG-11"
  ],
  "pctAuto": 100,
  "modo": "Automatizado con control humano",
  "nuevo": true,
  "descripcion": "Métricas ágiles de Jira/Azure DevOps: velocidad, throughput, predictibilidad, lead time, cycle time, tendencia, comparación y forecast de cierre."
 }
];
/* ==== fin catálogo 50 ==== */
