window.AYUDA_INDICE = {
 "version": "6.1",
 "titulo": "Maestro de Definiciones — Plataforma PGE v6.1",
 "fuente": "14_Documento_Maestro_de_Definiciones_DEMO + módulo de gestión v6.1 + datos reales V6.1",
 "secciones": [
  {
   "id": "1-c-mo-leer-una-entrada",
   "titulo": "1. Cómo leer una entrada",
   "terminos": [
    {
     "t": "Atributo",
     "def": "Qué responde",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Definición",
     "def": "Qué significa el término en el contexto de la PLATAFORMA",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Construye",
     "def": "Quién produce o diligencia la información",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Fuente",
     "def": "De dónde se extrae el dato (sistema, documento o registro)",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Carga en la plataforma",
     "def": "Quién la sube o la crea en la herramienta",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Responsable por procedimiento",
     "def": "Quién responde formalmente por la exactitud y vigencia",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Formato",
     "def": "El formato o pantalla del Catálogo v4 donde se rige",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "2-estructura-de-gobierno-del-demo",
   "titulo": "2. Estructura de gobierno dla aplicación",
   "terminos": [
    {
     "t": "Proceso estratégico",
     "def": "Conjunto de actividades que traducen la estrategia corporativa en objetivos, metas y prioridades de portafolio. Códigos E01–E09.",
     "construye": "Unidad U02 Portafolio y Valor",
     "fuente": "Plan Estratégico Institucional y actas del CPO",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "Manual de Flujos v4, cap. E",
     "sinonimos": []
    },
    {
     "t": "Proceso de entrega predictiva",
     "def": "Procesos de gestión de proyectos con planificación detallada, línea base y control de cambios. Códigos D01–D09.",
     "construye": "Gerencia de Proyecto (U05)",
     "fuente": "Charter, plan integrado y reportes de avance",
     "carga": "Gerente de Proyecto",
     "responsable": "Director de Programa (U05)",
     "formato": "Manual de Flujos v4, cap. D",
     "sinonimos": []
    },
    {
     "t": "Proceso ágil y digital",
     "def": "Procesos de desarrollo iterativo con backlog, sprints y despliegue continuo. Códigos A01–A06.",
     "construye": "Dueño de Producto y equipo ágil",
     "fuente": "Backlog, tablero de sprint y pipeline CI/CD",
     "carga": "Scrum Master / Dueño de Producto",
     "responsable": "Gerente de Canales Digitales",
     "formato": "Manual de Flujos v4, cap. A",
     "sinonimos": []
    },
    {
     "t": "Proceso operativo",
     "def": "Procesos de atención de demanda recurrente, soporte y cumplimiento del día a día. Códigos O01–O09.",
     "construye": "Operaciones y Mesa de Servicio",
     "fuente": "Tickets, circulares SIB y bitácoras operativas",
     "carga": "Jefe de Operaciones",
     "responsable": "VP de Operaciones",
     "formato": "Manual de Flujos v4, cap. O",
     "sinonimos": []
    },
    {
     "t": "Parámetros y configuración",
     "def": "Catálogos maestros, reglas y umbrales que gobiernan la plataforma: centros de costo, unidades, umbrales de aprobación, perfiles y permisos.",
     "construye": "U01 Secretaría de Gobierno de la PLATAFORMA",
     "fuente": "Documento Maestro v4 §5.7 y Formatos v4 §5.4",
     "carga": "Administrador de la plataforma",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "Formatos v4 §5.4",
     "sinonimos": []
    },
    {
     "t": "Transversal / Mi trabajo",
     "def": "Vistas personales y de gobierno que cruzan varios tipos de proceso: tableros por rol, tareas propias y reportes consolidados.",
     "construye": "U01 con cada dueño de rol",
     "fuente": "Datos consolidados de todos los módulos",
     "carga": "Automático",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "Formatos v4 §6.6",
     "sinonimos": []
    },
    {
     "t": "Familia Estratégicos",
     "def": "Agrupación del monitor para los 9 procesos E01–E09. SLA objetivo 60 min simulados.",
     "construye": "U02",
     "fuente": "process_catalog.py",
     "carga": "Sistema",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Familia Entrega predictiva",
     "def": "Agrupación para D01–D09. SLA objetivo 120 min.",
     "construye": "U05",
     "fuente": "process_catalog.py",
     "carga": "Sistema",
     "responsable": "Director de Programa",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Familia Ágiles y digitales",
     "def": "Agrupación para A01–A06. SLA objetivo 30 min.",
     "construye": "Dueño de Producto",
     "fuente": "process_catalog.py",
     "carga": "Sistema",
     "responsable": "Gerente de Canales Digitales",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Familia Operacionales",
     "def": "Agrupación para O01–O09. SLA objetivo 45 min.",
     "construye": "Operaciones",
     "fuente": "process_catalog.py",
     "carga": "Sistema",
     "responsable": "VP de Operaciones",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Agente 100% IA",
     "def": "Proceso que puede ejecutarse de punta a punta por agentes sin intervención humana, con autonomía A3 o superior.",
     "construye": "U01 con U06",
     "fuente": "Documento Maestro v4 §6 y agentes/AG-*.md",
     "carga": "Sistema",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Autonomía A1–A4",
     "def": "Escala de decisión de un agente: A1 sugiere, A2 redacta borrador, A3 ejecuta con revisión por muestreo, A4 ejecuta sin revisión.",
     "construye": "U06 Datos y Ética",
     "fuente": "Documento Maestro v4 §6.4",
     "carga": "Sistema",
     "responsable": "CDO / Guardián de Datos (AG-22)",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "3-compuertas-de-decisi-n-g0-g6",
   "titulo": "3. Compuertas de decisión (G0–G6)",
   "terminos": [
    {
     "t": "Compuerta (gate)",
     "def": "Punto de decisión formal del ciclo de vida en el que un comité autoriza, condiciona, detiene o devuelve una iniciativa antes de que consuma más capacidad.",
     "construye": "Secretaría U01",
     "fuente": "Documento Maestro v4 §5.3",
     "carga": "U04 Métodos",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F12 Checklist de compuerta",
     "sinonimos": []
    },
    {
     "t": "G0 Ideación",
     "def": "Captura y completitud de la idea: patrocinador, problema, estimación preliminar. SLA 3 días. Aprueba Dueño de dominio + U03.",
     "construye": "Solicitante con AG-02",
     "fuente": "F01 Idea de proyecto",
     "carga": "U03 Demanda",
     "responsable": "Gerente de Demanda (U03)",
     "formato": "F01",
     "sinonimos": []
    },
    {
     "t": "G1 Caso de negocio",
     "def": "Demostración de valor y viabilidad: VAN, alternativas, análisis de riesgo. SLA 10 días. Aprueba según umbral de monto.",
     "construye": "U03 con AG-04",
     "fuente": "F02 Caso de negocio",
     "carga": "U03",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F02",
     "sinonimos": []
    },
    {
     "t": "G2 Constitución",
     "def": "Movilización con plan: charter, plan integrado, RACI, riesgos, presupuesto y equipo comprometidos. SLA 5 días. Aprueba Director PLATAFORMA + patrocinador.",
     "construye": "Gerente de Proyecto",
     "fuente": "F03 Charter, F04 Plan, F10 RACI",
     "carga": "U05",
     "responsable": "Director de Programa",
     "formato": "F03/F04",
     "sinonimos": []
    },
    {
     "t": "G3 Diseño",
     "def": "Aprobación de la solución: arquitectura, seguridad, datos y privacidad, plan de cambio. SLA 10 días. Aprueba Comité de Arquitectura + Seguridad.",
     "construye": "Arquitecto Empresarial",
     "fuente": "Análisis de arquitectura y seguridad",
     "carga": "U04",
     "responsable": "Arquitecto Empresarial",
     "formato": "Formatos v4 §6.3",
     "sinonimos": []
    },
    {
     "t": "G4 Construcción",
     "def": "Confirmación de readiness: capacidad, proveedores, ambientes y criterios de aceptación. SLA 5 días. Aprueba Director de proyecto (U05).",
     "construye": "Gerente de Proyecto",
     "fuente": "F16 Recursos y capacidad",
     "carga": "U05",
     "responsable": "Director de Programa",
     "formato": "F16",
     "sinonimos": []
    },
    {
     "t": "G5 Producción",
     "def": "Autorización del go-live: pruebas, ciberseguridad, continuidad, soporte y plan de reversa. SLA 5 días. Aprueba CPO + U08 + Operaciones.",
     "construye": "U04 con U08",
     "fuente": "F13 Checklist de go-live",
     "carga": "U08 Riesgos",
     "responsable": "Oficial de Cumplimiento",
     "formato": "F13",
     "sinonimos": []
    },
    {
     "t": "G6 Cierre",
     "def": "Transferencia y medición: acta de cierre, lecciones y línea base de beneficios con dueño. SLA 15 días. Aprueba U02 + patrocinador.",
     "construye": "U02 y patrocinador",
     "fuente": "F14 Acta de cierre, F15 Lecciones, F11 Beneficios",
     "carga": "U02",
     "responsable": "Gerente de Beneficios",
     "formato": "F14",
     "sinonimos": []
    },
    {
     "t": "alias_demo / compuerta de presentación",
     "def": "Correspondencia entre las 7 compuertas canónicas y las 8 que muestra el tablero (G0–G7). El modelo de 8 desdobla G2 y G5 y agrupa G3+G4 en \"G4 Ejecución\". El canónico es el de 7.",
     "construye": "U04",
     "fuente": "08_Modelo_de_Gobernanza_y_Compuertas_v42.md",
     "carga": "Sistema",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F12",
     "sinonimos": []
    },
    {
     "t": "Go",
     "def": "Se autoriza el avance a la siguiente compuerta sin condiciones.",
     "construye": "Comité de la compuerta",
     "fuente": "F12 decisión",
     "carga": "Presidente del comité",
     "responsable": "U01 Secretaría",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Go condicionado",
     "def": "Se autoriza el avance con acciones comprometidas, cada una con dueño y fecha de verificación; su incumplimiento detiene el avance.",
     "construye": "Comité de la compuerta",
     "fuente": "F12 regla (c)",
     "carga": "Presidente del comité",
     "responsable": "U01 Secretaría",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Hold",
     "def": "Se suspende la decisión con dueño y fecha de reactivación; la iniciativa permanece en la compuerta.",
     "construye": "Comité de la compuerta",
     "fuente": "Documento Maestro §5.3",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Stop",
     "def": "Se detiene la iniciativa con reintegro de capacidad; se reporta como capital liberado al portafolio.",
     "construye": "Comité de la compuerta",
     "fuente": "F12 regla (e)",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Reciclar (Recycle)",
     "def": "Se devuelve la iniciativa a la compuerta anterior para rehacer el artefacto incompleto.",
     "construye": "Comité de la compuerta",
     "fuente": "F12 catálogo",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Ruta simplificada",
     "def": "Iniciativas ≤ RD$10 MM. Aprueba el Dueño de dominio + U03. Documentación: F01 + ficha simplificada de valor.",
     "construye": "U03",
     "fuente": "Documento Maestro §5.7",
     "carga": "U03",
     "responsable": "Gerente de Demanda",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Ruta estándar",
     "def": "> RD$10 MM y ≤ RD$40 MM. Aprueba el Director de la PLATAFORMA. Documentación: F01 + F02 + F05.",
     "construye": "U03",
     "fuente": "Documento Maestro §5.7",
     "carga": "U03",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Ruta ampliada",
     "def": "> RD$40 MM y ≤ RD$100 MM. Aprueba Director de la PLATAFORMA + CPO. Documentación: F02 completo + riesgo + capacidad.",
     "construye": "U02",
     "fuente": "Documento Maestro §5.7",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Ruta estratégica",
     "def": "> RD$100 MM y ≤ RD$400 MM. Aprueba el CPO. Documentación: F02 + escenarios + opinión U08 + plan de beneficios.",
     "construye": "U02 con U08",
     "fuente": "Documento Maestro §5.7",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Ruta Junta",
     "def": "> RD$400 MM. Aprueba el Consejo de Directores con expediente completo y recomendación del CPO.",
     "construye": "U02",
     "fuente": "Documento Maestro §5.7",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "4-riesgos-f05",
   "titulo": "4. Riesgos (F05)",
   "terminos": [
    {
     "t": "Riesgo",
     "def": "Evento incierto que, si ocurre, afecta los objetivos de alcance, plazo, costo, calidad o cumplimiento. Se expresa en estructura causa–evento–impacto.",
     "construye": "Gerente de Proyecto con AG-07",
     "fuente": "F05 Registro de riesgos",
     "carga": "Gerente de Proyecto",
     "responsable": "U08 Riesgos",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Riesgo residual",
     "def": "Nivel de riesgo que permanece después de aplicar la respuesta. Nunca puede superar al riesgo inherente.",
     "construye": "Gerente de Proyecto",
     "fuente": "F05",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Riesgo inherente",
     "def": "Nivel de riesgo antes de aplicar cualquier medida de respuesta (probabilidad × impacto original).",
     "construye": "Gerente de Proyecto",
     "fuente": "F05",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Probabilidad (1–5)",
     "def": "Frecuencia esperada de ocurrencia, de Baja (1) a Muy alta (5).",
     "construye": "Gerente de Proyecto",
     "fuente": "F05 escala aprobada por U08",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Impacto (1–5)",
     "def": "Severidad sobre costo, plazo, calidad o cumplimiento, de Bajo (1) a Muy alto (5).",
     "construye": "Gerente de Proyecto",
     "fuente": "F05",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Severidad",
     "def": "Producto probabilidad × impacto, en escala 1 a 25. Determina el nivel de escalamiento.",
     "construye": "Cálculo del sistema",
     "fuente": "Riesgos_data.py",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Nivel Bajo (1–4)",
     "def": "Riesgo tolerable sin acción adicional obligatoria; se monitorea. Color verde en la matriz de calor.",
     "construye": "Sistema",
     "fuente": "Cálculo de severidad",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Nivel Medio (5–9)",
     "def": "Riesgo que requiere respuesta documentada y seguimiento periódico. Color amarillo.",
     "construye": "Sistema",
     "fuente": "Cálculo de severidad",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Nivel Alto (10–15)",
     "def": "Riesgo que exige plan de respuesta, dueño y fecha compromiso; se reporta al comité. Color naranja.",
     "construye": "Sistema",
     "fuente": "Cálculo de severidad",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Nivel Crítico (16–25)",
     "def": "Riesgo que bloquea la compuerta si no tiene plan, dueño y fecha; exige reporte al Comité de Riesgos. Color rojo.",
     "construye": "Sistema",
     "fuente": "Cálculo de severidad",
     "carga": "Sistema",
     "responsable": "U08 / CRO",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Matriz de calor 5×5",
     "def": "Representación gráfica de riesgos cruzando probabilidad (eje vertical) e impacto (eje horizontal). Cada celda muestra cuántos riesgos caen en esa combinación.",
     "construye": "AG-07",
     "fuente": "F05",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Categoría de riesgo",
     "def": "Taxonomía del riesgo operacional: Estratégico, Financiero, Tecnológico, Operacional, Regulatorio, Terceros, Datos, Personas, Reputacional.",
     "construye": "Gerente de Proyecto",
     "fuente": "F05 catálogo",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Respuesta al riesgo",
     "def": "Estrategia adoptada: Evitar, Mitigar, Transferir, Aceptar o Escalar.",
     "construye": "Gerente de Proyecto con patrocinador",
     "fuente": "F05",
     "carga": "Gerente de Proyecto",
     "responsable": "Patrocinador (riesgos Altos y Críticos)",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Plan de acción / mitigación",
     "def": "Acciones concretas con dueño y fecha compromiso para reducir el riesgo. Obligatorio en riesgos Alto y Crítico.",
     "construye": "Gerente de Proyecto",
     "fuente": "F05",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Vínculo a riesgo operacional",
     "def": "Indicador de si el riesgo puede generar un evento de pérdida registrable ante U08.",
     "construye": "Gerente de Proyecto",
     "fuente": "F05",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F05",
     "sinonimos": []
    },
    {
     "t": "Sin plan de respuesta",
     "def": "Situación de un riesgo sin acciones, dueño o fecha definidos. En nivel Crítico bloquea la compuerta.",
     "construye": "Sistema",
     "fuente": "Regla R3 de gobernanza",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "F12",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "5-issues-f06",
   "titulo": "5. Issues (F06)",
   "terminos": [
    {
     "t": "Issue",
     "def": "Problema o impedimento que ya ocurrió y afecta la entrega. A diferencia del riesgo, no es incierto.",
     "construye": "Cualquier miembro del equipo o AG-01",
     "fuente": "F06 Registro de issues",
     "carga": "Quien lo detecta",
     "responsable": "Gerente de Proyecto",
     "formato": "F06",
     "sinonimos": []
    },
    {
     "t": "Origen del issue",
     "def": "Clasificación: Interno, Proveedor, Regulatorio, Tecnológico, Cliente u Otro. Permite análisis por causa raíz.",
     "construye": "Quien lo registra",
     "fuente": "F06 catálogo",
     "carga": "Quien lo registra",
     "responsable": "Gerente de Proyecto",
     "formato": "F06",
     "sinonimos": []
    },
    {
     "t": "Prioridad Crítica",
     "def": "Issue que bloquea la entrega; exige escalamiento al patrocinador en 24 horas y aparece en el tablero diario.",
     "construye": "Quien lo registra",
     "fuente": "F06",
     "carga": "Quien lo registra",
     "responsable": "Patrocinador",
     "formato": "F06",
     "sinonimos": []
    },
    {
     "t": "Prioridad Alta",
     "def": "Issue que compromete un hito; fecha compromiso máxima de 10 días hábiles.",
     "construye": "Quien lo registra",
     "fuente": "F06",
     "carga": "Quien lo registra",
     "responsable": "Gerente de Proyecto",
     "formato": "F06",
     "sinonimos": []
    },
    {
     "t": "Fecha compromiso",
     "def": "Fecha máxima para resolver el issue. Se monitorea su cumplimiento y los vencidos se marcan en rojo.",
     "construye": "Responsable de resolución",
     "fuente": "F06",
     "carga": "Responsable",
     "responsable": "Gerente de Proyecto",
     "formato": "F06",
     "sinonimos": []
    },
    {
     "t": "Issue vencido",
     "def": "Issue cuya fecha compromiso ya pasó sin haberse resuelto o cerrado.",
     "construye": "Sistema",
     "fuente": "Cálculo sobre fecha_compromiso",
     "carga": "Sistema",
     "responsable": "Gerente de Proyecto",
     "formato": "F06",
     "sinonimos": []
    },
    {
     "t": "Escalamiento",
     "def": "Acción de elevar un issue a un nivel superior de decisión por su criticidad o por vencimiento.",
     "construye": "AG-01 o Gerente de Proyecto",
     "fuente": "F06 regla (a)",
     "carga": "Sistema",
     "responsable": "Director de Programa",
     "formato": "F06",
     "sinonimos": []
    },
    {
     "t": "Conversión riesgo → issue",
     "def": "Registro de un issue cuando un riesgo se materializa, conservando la trazabilidad al riesgo original.",
     "construye": "Gerente de Proyecto",
     "fuente": "F06 regla (c)",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F06",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "6-cambios-y-ccb-f07",
   "titulo": "6. Cambios y CCB (F07)",
   "terminos": [
    {
     "t": "RFC (Request for Change)",
     "def": "Solicitud formal para modificar alcance, plazo, costo, calidad o arquitectura de una iniciativa con línea base aprobada.",
     "construye": "Gerente de Proyecto, Dueño de Producto o proveedor",
     "fuente": "F07 Solicitud de cambio",
     "carga": "Solicitante",
     "responsable": "U04 Métodos",
     "formato": "F07",
     "sinonimos": [
      "RFC"
     ]
    },
    {
     "t": "CCB (Change Advisory Board)",
     "def": "Comité semanal que decide las RFC. Presidido por la PLATAFORMA (U04) con Tecnología. Quórum 60%.",
     "construye": "U04",
     "fuente": "Documento Maestro §5.7",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F07",
     "sinonimos": [
      "CCB"
     ]
    },
    {
     "t": "Impacto en plazo (días)",
     "def": "Días que el cambio suma o resta a la fecha de fin del proyecto. Debe provenir del cronograma recalculado, no de una estimación verbal.",
     "construye": "Gerente de Proyecto",
     "fuente": "Cronograma del proyecto",
     "carga": "Gerente de Proyecto",
     "responsable": "U05",
     "formato": "F07",
     "sinonimos": []
    },
    {
     "t": "Impacto en costo (RD$)",
     "def": "Variación presupuestaria del cambio con desglose (licencias, integración, pruebas).",
     "construye": "Gerente de Proyecto con Finanzas",
     "fuente": "F07",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "F07",
     "sinonimos": []
    },
    {
     "t": "Alternativas consideradas",
     "def": "Al menos dos opciones evaluadas, incluida la opción \"no aprobar el cambio\".",
     "construye": "Solicitante",
     "fuente": "F07",
     "carga": "Solicitante",
     "responsable": "U04",
     "formato": "F07",
     "sinonimos": []
    },
    {
     "t": "Decisión del CCB",
     "def": "Resultado formal: Aprobado, Aprobado con condiciones, Rechazado o Diferido. Se vincula al acta F09.",
     "construye": "Presidente del CCB",
     "fuente": "F07",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F07",
     "sinonimos": []
    },
    {
     "t": "Condiciones de aprobación",
     "def": "Requisitos que deben cumplirse antes de implementar un cambio aprobado con condiciones.",
     "construye": "CCB",
     "fuente": "F07",
     "carga": "U01",
     "responsable": "U04",
     "formato": "F07",
     "sinonimos": []
    },
    {
     "t": "RFC pendiente de CCB",
     "def": "RFC radicada que aún no tiene decisión registrada.",
     "construye": "Sistema",
     "fuente": "Filtro sobre decision_ccb",
     "carga": "Sistema",
     "responsable": "U04",
     "formato": "F07",
     "sinonimos": [
      "RFC"
     ]
    }
   ]
  },
  {
   "id": "7-beneficios-f11",
   "titulo": "7. Beneficios (F11)",
   "terminos": [
    {
     "t": "Beneficio",
     "def": "Resultado de valor que la iniciativa promete entregar, medido con una métrica verificable y un dueño identificado.",
     "construye": "U02 con AG-10",
     "fuente": "F11 Registro de beneficios",
     "carga": "Dueño del beneficio",
     "responsable": "Gerente de Beneficios",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "Línea base",
     "def": "Valor de partida de la métrica antes de la iniciativa, con fuente y fecha de corte. Sin línea base no hay beneficio medible.",
     "construye": "Dueño del beneficio",
     "fuente": "Reporte del sistema origen (ERP/BI)",
     "carga": "U02",
     "responsable": "Dueño del beneficio",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "Meta",
     "def": "Valor comprometido a alcanzar en la métrica; debe superar la línea base y declarar unidad.",
     "construye": "Dueño del beneficio con U02",
     "fuente": "F11",
     "carga": "U02",
     "responsable": "Patrocinador",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "% de realización",
     "def": "Porcentaje del camino recorrido entre línea base y meta: `(medición − línea base) / (meta − línea base) × 100`.",
     "construye": "Cálculo del sistema",
     "fuente": "beneficios_data.py",
     "carga": "Sistema",
     "responsable": "Gerente de Beneficios",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "Brecha vs meta",
     "def": "Diferencia entre la meta comprometida y la última medición disponible.",
     "construye": "Cálculo del sistema",
     "fuente": "F11",
     "carga": "Sistema",
     "responsable": "Dueño del beneficio",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "Medición",
     "def": "Registro puntual del valor de la métrica en una fecha, con evidencia enlazada. El plan es a 3, 6 y 12 meses.",
     "construye": "Dueño del beneficio",
     "fuente": "Fuente transaccional declarada",
     "carga": "U02",
     "responsable": "Dueño del beneficio",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "Beneficio Realizado",
     "def": "Estado de un beneficio cuya medición alcanzó o superó la meta, con evidencia adjunta.",
     "construye": "Sistema con confirmación del dueño",
     "fuente": "F11",
     "carga": "U02",
     "responsable": "Gerente de Beneficios",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "Beneficio Parcial",
     "def": "Estado de un beneficio con avance positivo pero por debajo de la meta.",
     "construye": "Sistema",
     "fuente": "F11",
     "carga": "Sistema",
     "responsable": "Dueño del beneficio",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "Beneficio No realizado",
     "def": "Beneficio que no se alcanzó a los 12 meses; exige análisis de causa y decisión del CPO.",
     "construye": "U02",
     "fuente": "F11 regla (c)",
     "carga": "U02",
     "responsable": "CPO",
     "formato": "F11",
     "sinonimos": []
    },
    {
     "t": "KPI de realización de beneficios",
     "def": "Indicador de portafolio: porcentaje de beneficios prometidos efectivamente realizados. Meta institucional ≥ 85%.",
     "construye": "U02",
     "fuente": "Documento Maestro OE4",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F11",
     "sinonimos": [
      "KPI"
     ]
    },
    {
     "t": "Doble conteo",
     "def": "Situación prohibida: dos iniciativas declaran el mismo beneficio. Se agrega por programa y portafolio evitando duplicidad.",
     "construye": "U02",
     "fuente": "F11 regla (d)",
     "carga": "U02",
     "responsable": "U02",
     "formato": "F11",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "8-control-financiero-y-evm",
   "titulo": "8. Control financiero y EVM",
   "terminos": [
    {
     "t": "EVM (Earned Value Management)",
     "def": "Método de control que integra alcance, plazo y costo comparando lo planificado, lo ganado y lo realmente gastado.",
     "construye": "U08 con AG-08",
     "fuente": "Presupuesto y cronograma del proyecto",
     "carga": "U08",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": [
      "EVM"
     ]
    },
    {
     "t": "PV (Valor Planificado)",
     "def": "Costo presupuestado del trabajo que se planificó ejecutar hasta la fecha de corte.",
     "construye": "Gerente de Proyecto",
     "fuente": "Línea base del cronograma",
     "carga": "U08",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "PV"
     ]
    },
    {
     "t": "EV (Valor Ganado)",
     "def": "Costo presupuestado del trabajo realmente completado y aceptado a la fecha de corte.",
     "construye": "Gerente de Proyecto",
     "fuente": "Entregables aceptados",
     "carga": "U08",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "EV"
     ]
    },
    {
     "t": "AC (Costo Real)",
     "def": "Costo realmente incurrido para ejecutar el trabajo realizado.",
     "construye": "Finanzas",
     "fuente": "ERP / registro contable",
     "carga": "U08",
     "responsable": "Finanzas",
     "formato": "",
     "sinonimos": [
      "AC"
     ]
    },
    {
     "t": "BAC (Presupuesto total)",
     "def": "Presupuesto aprobado en la línea base para todo el proyecto.",
     "construye": "U02",
     "fuente": "Charter y plan integrado",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": [
      "BAC"
     ]
    },
    {
     "t": "CPI (Índice de Desempeño del Costo)",
     "def": "`EV / AC`. Mayor a 1 indica ahorro; menor a 1 indica sobrecosto. Alerta si es < 0.90.",
     "construye": "Cálculo del sistema",
     "fuente": "EVM",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "CPI"
     ]
    },
    {
     "t": "SPI (Índice de Desempeño del Cronograma)",
     "def": "`EV / PV`. Mayor a 1 indica adelanto; menor a 1 indica atraso. Alerta si es < 0.90.",
     "construye": "Cálculo del sistema",
     "fuente": "EVM",
     "carga": "Sistema",
     "responsable": "Gerente de Proyecto",
     "formato": "",
     "sinonimos": [
      "SPI"
     ]
    },
    {
     "t": "EAC (Estimación a la Conclusión)",
     "def": "`BAC / CPI`. Pronóstico del costo total al cierre manteniendo el desempeño actual.",
     "construye": "Cálculo del sistema",
     "fuente": "EVM",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "EAC"
     ]
    },
    {
     "t": "ETC (Estimación para Terminar)",
     "def": "`EAC − AC`. Costo restante proyectado desde la fecha de corte hasta el cierre.",
     "construye": "Cálculo del sistema",
     "fuente": "EVM",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "ETC"
     ]
    },
    {
     "t": "VAC (Variación a la Conclusión)",
     "def": "`BAC − EAC`. Positivo indica ahorro proyectado; negativo, sobrecosto proyectado.",
     "construye": "Cálculo del sistema",
     "fuente": "EVM",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "VAC"
     ]
    },
    {
     "t": "TCPI (Índice de Desempeño requerido)",
     "def": "`(BAC − EV) / (BAC − AC)`. Eficiencia de costo necesaria para cerrar dentro del presupuesto.",
     "construye": "Cálculo del sistema",
     "fuente": "EVM",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "TCPI"
     ]
    },
    {
     "t": "Curva S",
     "def": "Representación acumulada en el tiempo de PV, EV y AC. Muestra si el proyecto va adelantado, atrasado o sobrecosteado.",
     "construye": "Gerente de Proyecto",
     "fuente": "Reportes de avance y ERP",
     "carga": "U08",
     "responsable": "U08",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Semáforo EVM",
     "def": "Código de color: verde (CPI y SPI ≥ 0.95), ámbar (entre 0.90 y 0.95), rojo (alguno < 0.90).",
     "construye": "Sistema",
     "fuente": "Cálculo de índices",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Salud RAG",
     "def": "Semáforo del proyecto: Verde, Ámbar o Rojo, derivado de reglas objetivas (CPI/SPI, hitos vencidos, riesgo crítico sin plan, presupuesto >90% con avance <70%).",
     "construye": "Sistema con Ag-09",
     "fuente": "F08 Informe de avance",
     "carga": "U05",
     "responsable": "Director de Programa",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "9-dependencias-y-capacidad-f18",
   "titulo": "9. Dependencias y capacidad (F18)",
   "terminos": [
    {
     "t": "Dependencia",
     "def": "Relación por la cual una iniciativa requiere que otra entregue algo antes de poder avanzar.",
     "construye": "Gerente de Proyecto",
     "fuente": "F18 Registro de dependencias",
     "carga": "Gerente de Proyecto",
     "responsable": "Arquitecto Empresarial",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Tipo fin-comienzo",
     "def": "La iniciativa sucesora no puede iniciar hasta que la predecesora termine.",
     "construye": "Gerente de Proyecto",
     "fuente": "F18",
     "carga": "Gerente de Proyecto",
     "responsable": "U05",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Tipo inicio-inicio",
     "def": "La sucesora puede iniciar en paralelo con la predecesora, con desfase controlado.",
     "construye": "Gerente de Proyecto",
     "fuente": "F18",
     "carga": "Gerente de Proyecto",
     "responsable": "U05",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Dependencia bloqueante",
     "def": "Dependencia no resuelta que impide físicamente avanzar a la iniciativa dependiente.",
     "construye": "Sistema",
     "fuente": "F18 estado",
     "carga": "Sistema",
     "responsable": "Director de Programa",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Dependencia en riesgo",
     "def": "Dependencia comprometida cuya predecesora va atrasada y puede incumplir.",
     "construye": "Sistema",
     "fuente": "F18 + avance del predecesor",
     "carga": "Sistema",
     "responsable": "Gerente de Proyecto",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Ruta crítica del portafolio",
     "def": "Cadena de dependencias más larga que determina la duración mínima del programa. Su retraso retrasa el portafolio completo.",
     "construye": "U04 con PLATAFORMA",
     "fuente": "Grafo de dependencias",
     "carga": "U04",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Impacto de retraso en cascada",
     "def": "Proyectos afectados y días de arrastre si una iniciativa se retrasa N días.",
     "construye": "Cálculo del sistema",
     "fuente": "Simulador de dependencias",
     "carga": "Sistema",
     "responsable": "Director de Programa",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "WIP (trabajo en proceso)",
     "def": "Número máximo de iniciativas activas simultáneas por dominio: Tecnología 16, Operaciones 10, Negocio 8, Datos 6, Cumplimiento 6. Total 46.",
     "construye": "U02",
     "fuente": "Documento Maestro §5.5",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": [
      "WIP"
     ]
    },
    {
     "t": "FTE de entrega",
     "def": "Personas equivalentes a tiempo completo disponibles para entregar: Tecnología 60, Operaciones 36, Negocio 20, Datos 12, Cumplimiento 12. Total 140.",
     "construye": "U02",
     "fuente": "Documento Maestro §5.5",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": [
      "FTE"
     ]
    }
   ]
  },
  {
   "id": "10-portafolio-y-priorizaci-n",
   "titulo": "10. Portafolio y priorización",
   "terminos": [
    {
     "t": "Portafolio",
     "def": "Conjunto completo de iniciativas gestionadas por la PLATAFORMA. En la aplicación, RD$4,000 MM distribuidos en 50 iniciativas.",
     "construye": "U02",
     "fuente": "Modelo de Portafolio xlsx",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "03_Modelo_de_Portafolio",
     "sinonimos": []
    },
    {
     "t": "Iniciativa / Proyecto (PRY-###)",
     "def": "Unidad de inversión con identificador único PRY-001 a PRY-050, presupuesto, patrocinador, PM y cronograma.",
     "construye": "U03 y patrocinador",
     "fuente": "F01 y F02",
     "carga": "U03",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F01/F02",
     "sinonimos": []
    },
    {
     "t": "Apetito Run (Operar)",
     "def": "Bolsa de inversión destinada a mantener la operación, cumplir regulación y reducir riesgo. Objetivo 65–70% del portafolio.",
     "construye": "U02",
     "fuente": "Documento Maestro §5.4",
     "carga": "U02",
     "responsable": "CPO",
     "formato": "03_Modelo",
     "sinonimos": []
    },
    {
     "t": "Apetito Grow (Crecer)",
     "def": "Bolsa destinada a mejorar productos, canales, eficiencia y experiencia. Objetivo 20–25%.",
     "construye": "U02",
     "fuente": "Documento Maestro §5.4",
     "carga": "U02",
     "responsable": "CPO",
     "formato": "03_Modelo",
     "sinonimos": []
    },
    {
     "t": "Apetito Transform (Transformar)",
     "def": "Bolsa destinada a cambios estructurales de modelo, core, datos e IA. Objetivo 10–15%.",
     "construye": "U02",
     "fuente": "Documento Maestro §5.4",
     "carga": "U02",
     "responsable": "Junta / CPO",
     "formato": "03_Modelo",
     "sinonimos": []
    },
    {
     "t": "Score de priorización",
     "def": "Puntaje multicriterio (escala 2.25–4.70) que ordena las iniciativas para financiamiento.",
     "construye": "U02 con AG-05",
     "fuente": "Modelo de priorización",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "04 Priorización",
     "sinonimos": []
    },
    {
     "t": "Banda",
     "def": "Clasificación por score: Transformacional, Estratégico, Operativo, Mantenimiento/diferido.",
     "construye": "Sistema",
     "fuente": "04 Priorización",
     "carga": "Sistema",
     "responsable": "U02",
     "formato": "04 Priorización",
     "sinonimos": []
    },
    {
     "t": "Decisión recomendada",
     "def": "Resultado sugerido: Financiar, Financiar condicionado, Financiar (mandatorio), Encolar o Diferir.",
     "construye": "AG-05",
     "fuente": "04 Priorización",
     "carga": "U02",
     "responsable": "CPO",
     "formato": "04 Priorización",
     "sinonimos": []
    },
    {
     "t": "FTE-mes",
     "def": "Esfuerzo de la iniciativa expresado en personas-mes requeridas.",
     "construye": "U02",
     "fuente": "Modelo de capacidad",
     "carga": "U02",
     "responsable": "U02",
     "formato": "03_Modelo",
     "sinonimos": [
      "FTE"
     ]
    },
    {
     "t": "Iniciativa mandatoria",
     "def": "Iniciativa regulatoria, de continuidad crítica o de seguridad que se financia primero y no compite por score con las discrecionales.",
     "construye": "U08",
     "fuente": "Documento Maestro §5.4 regla 1",
     "carga": "U08",
     "responsable": "Oficial de Cumplimiento",
     "formato": "03_Modelo",
     "sinonimos": []
    },
    {
     "t": "CAPEX / OPEX",
     "def": "Gasto de capital (inversión en activos) frente a gasto operativo (consumo recurrente).",
     "construye": "Finanzas",
     "fuente": "ERP",
     "carga": "U02",
     "responsable": "Finanzas",
     "formato": "03_Modelo",
     "sinonimos": [
      "CAPEX"
     ]
    },
    {
     "t": "VAN (Valor Actual Neto)",
     "def": "Valor presente de los flujos futuros del proyecto descontados a la tasa de la organización. Criterio de G1.",
     "construye": "U04 con AG-04",
     "fuente": "F02 Caso de negocio",
     "carga": "U03",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F02",
     "sinonimos": [
      "VAN"
     ]
    },
    {
     "t": "TIR (Tasa Interna de Retorno)",
     "def": "Tasa de descuento que hace el VAN igual a cero. Se compara con la tasa mínima exigida.",
     "construye": "AG-04",
     "fuente": "F02",
     "carga": "U03",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F02",
     "sinonimos": [
      "TIR"
     ]
    },
    {
     "t": "Payback",
     "def": "Meses necesarios para recuperar la inversión inicial.",
     "construye": "AG-04",
     "fuente": "F02",
     "carga": "U03",
     "responsable": "Director de la PLATAFORMA",
     "formato": "F02",
     "sinonimos": []
    },
    {
     "t": "Presupuesto reservado (10%)",
     "def": "RD$400 MM del portafolio reservados para imprevistos regulatorios, de mercado y de continuidad; los administra el CPO.",
     "construye": "CPO",
     "fuente": "Documento Maestro §5.4 regla 5",
     "carga": "U01",
     "responsable": "CPO",
     "formato": "03_Modelo",
     "sinonimos": []
    },
    {
     "t": "Estado de iniciativa",
     "def": "Situación en el ciclo: Idea, Caso de negocio, Aprobado, En ejecución, Cerrado.",
     "construye": "Sistema",
     "fuente": "Catálogo de estados",
     "carga": "U03",
     "responsable": "U02",
     "formato": "03_Modelo",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "11-comit-s-y-rganos-de-gobierno",
   "titulo": "11. Comités y órganos de gobierno",
   "terminos": [
    {
     "t": "CPO (Comité de Estrategia y Portafolio)",
     "def": "Comité mensual presidido por la Presidencia Ejecutiva. Decide priorización, financiamiento, re-balanceo y stop/go. Aprueba inversiones > RD$100 MM y ≤ RD$400 MM. Quórum 60%.",
     "construye": "Secretaría U01",
     "fuente": "Documento Maestro §5.7",
     "carga": "U01",
     "responsable": "Presidencia Ejecutiva",
     "formato": "",
     "sinonimos": [
      "CPO"
     ]
    },
    {
     "t": "CIT (Comité de Inversiones Tecnológicas)",
     "def": "Comité mensual (VP Tecnología + PLATAFORMA) que decide inversión tecnológica, arquitectura y proveedores estratégicos.",
     "construye": "U04",
     "fuente": "Documento Maestro §5.7",
     "carga": "U01",
     "responsable": "VP Tecnología",
     "formato": "",
     "sinonimos": [
      "CIT"
     ]
    },
    {
     "t": "Comité de Riesgos",
     "def": "Comité mensual presidido por el CRO; decide tolerancias y escalamientos de riesgo del portafolio.",
     "construye": "U08",
     "fuente": "Documento Maestro §5.7",
     "carga": "U08",
     "responsable": "CRO",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "CCB (Change Advisory Board)",
     "def": "Comité semanal de cambios. Ver sección 6.",
     "construye": "U04",
     "fuente": "Documento Maestro §5.7",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": [
      "CCB"
     ]
    },
    {
     "t": "ARB (Comité de Arquitectura)",
     "def": "Comité quincenal que aprueba diseños de solución, estándares y deuda técnica.",
     "construye": "Arquitecto Empresarial",
     "fuente": "Documento Maestro §5.7",
     "carga": "U04",
     "responsable": "Arquitecto Empresarial",
     "formato": "",
     "sinonimos": [
      "ARB"
     ]
    },
    {
     "t": "Comité de Datos",
     "def": "Comité mensual presidido por el CDO; decide gobierno de datos, modelos, calidad e IA.",
     "construye": "U06",
     "fuente": "Documento Maestro §5.7",
     "carga": "U06",
     "responsable": "CDO",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Consejo de Directores",
     "def": "Órgano trimestral que aprueba el portafolio estratégico, el apetito de riesgo y las inversiones > RD$400 MM.",
     "construye": "Presidencia",
     "fuente": "Documento Maestro §5.7",
     "carga": "U01",
     "responsable": "Presidente del Consejo",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "PLATAFORMA Leadership Team",
     "def": "Reunión semanal del Director de la PLATAFORMA con los jefes de U01–U08 para decisiones tácticas, capacidad y riesgos.",
     "construye": "U01",
     "fuente": "Documento Maestro §5.6",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": [
      "PLATAFORMA"
     ]
    },
    {
     "t": "Quórum 60%",
     "def": "Asistencia mínima para que un comité pueda adoptar decisiones vinculantes. Sin quórum la sesión es informativa.",
     "construye": "Secretaría U01",
     "fuente": "Documento Maestro §5.7",
     "carga": "U01",
     "responsable": "Secretario del comité",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Acta (F09)",
     "def": "Documento que registra asistentes, deliberaciones, decisiones y acuerdos de un comité. Requiere firma del presidente y del secretario.",
     "construye": "Secretaría U01 con AG-15",
     "fuente": "F09 Acta de reunión",
     "carga": "U01",
     "responsable": "Presidente del comité",
     "formato": "",
     "sinonimos": [
      "F09"
     ]
    }
   ]
  },
  {
   "id": "12-unidades-organizacionales-u01-u08",
   "titulo": "12. Unidades organizacionales (U01–U08)",
   "terminos": [
    {
     "t": "U01 Secretaría de Gobierno y PLATAFORMA",
     "def": "Dirige la oficina, custodia el método, los comités y las actas. Responsable del portafolio y de la plataforma.",
     "construye": "Dirección",
     "fuente": "Documento Maestro §5.7",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "U02 Portafolio y Valor",
     "def": "Priorización, financiamiento, capacidad y realización de beneficios. Dueña del modelo de portafolio.",
     "construye": "Director PLATAFORMA",
     "fuente": "Documento Maestro",
     "carga": "U02",
     "responsable": "Gerente de Portafolio",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "U03 Demanda y Business Partnering",
     "def": "Captura y completa la demanda, elabora el caso de negocio y hace de enlace con las áreas.",
     "construye": "Director PLATAFORMA",
     "fuente": "Documento Maestro",
     "carga": "U03",
     "responsable": "Gerente de Demanda",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "U04 Métodos, Calidad y Conocimiento",
     "def": "Define metodología, compuertas, plantillas, aseguramiento de calidad y gestión del conocimiento. Preside el CCB con Tecnología.",
     "construye": "Director PLATAFORMA",
     "fuente": "Documento Maestro",
     "carga": "U04",
     "responsable": "Gerente de Métodos",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "U05 Entrega y Programas",
     "def": "Ejecuta los proyectos predictivos: cronograma, costo, calidad y riesgos del día a día.",
     "construye": "Director PLATAFORMA",
     "fuente": "Documento Maestro",
     "carga": "U05",
     "responsable": "Director de Programa",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "U06 Datos, Analítica e IA",
     "def": "Gobierno de datos, calidad, modelos analíticos y supervisión de los agentes de IA.",
     "construye": "Director PLATAFORMA",
     "fuente": "Documento Maestro",
     "carga": "U06",
     "responsable": "CDO",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "U07 Cambio y Adopción",
     "def": "Gestiona readiness, capacitación, comunicación y resistencia al cambio.",
     "construye": "Director PLATAFORMA",
     "fuente": "Documento Maestro",
     "carga": "U07",
     "responsable": "Gerente de Cambio",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "U08 Riesgos y Cumplimiento",
     "def": "Asegura cumplimiento regulatorio, evidencia y vínculo con auditoría; co-aprueba G5.",
     "construye": "Director PLATAFORMA",
     "fuente": "Documento Maestro",
     "carga": "U08",
     "responsable": "Oficial de Cumplimiento",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "13-m-dulo-de-gobernanza-de-la-plataforma",
   "titulo": "13. Módulo de gobernanza de la plataforma",
   "terminos": [
    {
     "t": "Checklist de compuerta (F12)",
     "def": "Verificación objetiva de entregables y criterios antes de someter la decisión al comité. Se diligencia 5 días hábiles antes de la sesión.",
     "construye": "Gerente de Proyecto o dueño de la iniciativa",
     "fuente": "F12",
     "carga": "Gerente de Proyecto",
     "responsable": "U04 Métodos",
     "formato": "",
     "sinonimos": [
      "F12"
     ]
    },
    {
     "t": "Entregable Completo",
     "def": "Artefacto presente, con versión vigente y firma válida. Permite avanzar.",
     "construye": "Dueño de la iniciativa",
     "fuente": "Expediente del proyecto",
     "carga": "U05",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Entregable Parcial",
     "def": "Artefacto incompleto. Solo permite un \"Go condicionado\", nunca un \"Go\" pleno.",
     "construye": "Dueño de la iniciativa",
     "fuente": "F12",
     "carga": "U05",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Entregable Ausente",
     "def": "Artefacto no existe o no tiene firma. Bloquea el Go de la compuerta.",
     "construye": "Dueño de la iniciativa",
     "fuente": "F12 regla (b)",
     "carga": "U05",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Resultado de assurance",
     "def": "Informe de verificación independiente del auditor de calidad (AG-19) con hallazgos y su severidad.",
     "construye": "AG-19 / U04",
     "fuente": "F12",
     "carga": "U04",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Condición abierta",
     "def": "Compromiso derivado de un \"Go condicionado\" que aún no se cumple. Mientras esté abierta, el avance a la siguiente compuerta se detiene.",
     "construye": "Comité de la compuerta",
     "fuente": "F12 regla (c)",
     "carga": "U01",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Hallazgo previo cerrado",
     "def": "Hallazgo o condición de una compuerta anterior que ya fue subsanado con evidencia.",
     "construye": "U04",
     "fuente": "F12",
     "carga": "U04",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Recomendación de U04",
     "def": "Insumo técnico del comité: Go, Go condicionado, Hold, Stop o Reciclar, con su fundamento.",
     "construye": "U04 Métodos",
     "fuente": "F12",
     "carga": "U04",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Umbral de aprobación",
     "def": "Ruta de aprobación que aplica a la iniciativa según su monto (ver sección 3.3).",
     "construye": "Sistema",
     "fuente": "Documento Maestro §5.7",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Historial de decisiones",
     "def": "Registro cronológico de todas las decisiones de compuerta de una iniciativa, con acta, comité y condiciones.",
     "construye": "Secretaría U01",
     "fuente": "F12 y F09",
     "carga": "U01",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Regla de bloqueo R1–R7",
     "def": "Motor de reglas que impide un Go cuando existe entregable ausente, riesgo crítico sin plan, assurance bloqueante, hallazgo previo abierto, criterio no cumplido o condición abierta.",
     "construye": "U04",
     "fuente": "08_Modelo_de_Gobernanza_y_Compuertas_v42.md",
     "carga": "Sistema",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "14-formatos-del-cat-logo-f01-f20",
   "titulo": "14. Formatos del catálogo (F01–F20)",
   "terminos": [
    {
     "t": "F01 Idea de proyecto",
     "def": "Captura inicial de una idea: nombre, unidad, centro de costo, dominio, problema, patrocinador, beneficiario, valor, riesgo, criticidad regulatoria y declaración.",
     "construye": "Solicitante",
     "fuente": "F01",
     "carga": "Solicitante",
     "responsable": "U03 Demanda",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F02 Caso de negocio",
     "def": "Justificación económica y estratégica con VAN, TIR, payback, alternativas y análisis de riesgo (arts. 79–80).",
     "construye": "U03 con patrocinador",
     "fuente": "F02",
     "carga": "U03",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F03 Project Charter",
     "def": "Documento de movilización: objetivo, alcance, entregables, hitos, equipo, presupuesto y tolerancias.",
     "construye": "Gerente de Proyecto",
     "fuente": "F03",
     "carga": "U05",
     "responsable": "Patrocinador",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F04 Plan integrado",
     "def": "Cronograma, presupuesto por periodo, recursos, dependencias y ruta crítica consolidados como línea base.",
     "construye": "Gerente de Proyecto",
     "fuente": "F04",
     "carga": "U05",
     "responsable": "U05",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F05 Registro de riesgos",
     "def": "Ver sección 4.",
     "construye": "Gerente de Proyecto",
     "fuente": "F05",
     "carga": "Gerente de Proyecto",
     "responsable": "U08",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F06 Registro de issues",
     "def": "Ver sección 5.",
     "construye": "Quien detecta",
     "fuente": "F06",
     "carga": "Quien detecta",
     "responsable": "Gerente de Proyecto",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F07 Solicitud de cambio",
     "def": "Ver sección 6.",
     "construye": "Solicitante",
     "fuente": "F07",
     "carga": "Solicitante",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F08 Informe de avance",
     "def": "Reporte mensual o semanal de avance físico y financiero, CPI, SPI, hitos, riesgos, issues y salud RAG.",
     "construye": "Gerente de Proyecto con AG-09",
     "fuente": "F08",
     "carga": "U05",
     "responsable": "Director de Programa",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F09 Acta de reunión",
     "def": "Ver sección 11.",
     "construye": "Secretaría U01",
     "fuente": "F09",
     "carga": "U01",
     "responsable": "Presidente del comité",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F10 Matriz RACI",
     "def": "Asignación de responsable (R), aprueba (A), consultado (C) e informado (I) por actividad.",
     "construye": "Gerente de Proyecto",
     "fuente": "F10",
     "carga": "U05",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F11 Registro de beneficios",
     "def": "Ver sección 7.",
     "construye": "U02 con dueño del beneficio",
     "fuente": "F11",
     "carga": "U02",
     "responsable": "Gerente de Beneficios",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F12 Checklist de compuerta",
     "def": "Ver sección 13.",
     "construye": "Dueño de la iniciativa",
     "fuente": "F12",
     "carga": "U05",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F13 Checklist de go-live",
     "def": "Verificación técnica, de seguridad, continuidad, operación, soporte y adopción antes de G5.",
     "construye": "U04 con U08",
     "fuente": "F13",
     "carga": "U08",
     "responsable": "Oficial de Cumplimiento",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F14 Acta de cierre",
     "def": "Cierre administrativo: entregables aceptados, lecciones, transición y liberación de recursos.",
     "construye": "Gerente de Proyecto",
     "fuente": "F14",
     "carga": "U05",
     "responsable": "U02",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F15 Lecciones aprendidas",
     "def": "Registro de qué funcionó, qué no y qué se recomienda, con categoría y contexto.",
     "construye": "Equipo del proyecto",
     "fuente": "F15",
     "carga": "U05",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F16 Solicitud de recursos y capacidad",
     "def": "Requerimiento de FTE, especialidad y periodo para ejecutar la iniciativa.",
     "construye": "Gerente de Proyecto",
     "fuente": "F16",
     "carga": "U05",
     "responsable": "U02",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F17 Encuesta de satisfacción (NPS)",
     "def": "Medición de satisfacción de las áreas usuarias del servicio de la PLATAFORMA.",
     "construye": "U07",
     "fuente": "F17",
     "carga": "U07",
     "responsable": "Gerente de Cambio",
     "formato": "",
     "sinonimos": [
      "NPS"
     ]
    },
    {
     "t": "F18 Registro de dependencias",
     "def": "Ver sección 9.",
     "construye": "Gerente de Proyecto",
     "fuente": "F18",
     "carga": "U05",
     "responsable": "Arquitecto Empresarial",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F19 Catálogo de requisitos e historias",
     "def": "Requisitos funcionales y no funcionales, historias de usuario y criterios de aceptación.",
     "construye": "Analista de Negocio",
     "fuente": "ALM / Jira",
     "carga": "Dueño de Producto",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "F20 Ficha de proveedor y SLA",
     "def": "Datos del proveedor, contrato, nivel de servicio y evaluación de desempeño.",
     "construye": "U04 con Compras",
     "fuente": "F20",
     "carga": "U04",
     "responsable": "U04",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Deduplicación",
     "def": "Comparación automática de una nueva idea contra las existentes. Si la similitud supera 85%, AG-02 sugiere vincular en lugar de crear.",
     "construye": "AG-02",
     "fuente": "F01 regla",
     "carga": "Sistema",
     "responsable": "U03",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Folio (INI-AAAA-DOM-###)",
     "def": "Identificador único autogenerado de una idea: año, dominio (TEC/OPS/NEG/DAT) y correlativo.",
     "construye": "Sistema",
     "fuente": "F01",
     "carga": "Sistema",
     "responsable": "U03",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Centro de costo",
     "def": "Unidad contable que absorbe el gasto de la iniciativa; debe existir y estar activo en el ERP.",
     "construye": "Finanzas",
     "fuente": "ERP",
     "carga": "U03",
     "responsable": "Finanzas",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "15-agentes-de-ia-ag-01-a-ag-22",
   "titulo": "15. Agentes de IA (AG-01 a AG-22)",
   "terminos": [
    {
     "t": "AG-01 Orquestador PLATAFORMA",
     "def": "Coordina el trabajo de los demás agentes, asigna tareas y escala bloqueos.",
     "construye": "U06",
     "fuente": "agentes/AG-01_Orquestador_APP_v4.md",
     "carga": "Sistema",
     "responsable": "CDO",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-02 Recepcionista de Demanda",
     "def": "Recibe, valida y completa las ideas; aplica deduplicación y triaje.",
     "construye": "U06",
     "fuente": "AG-02",
     "carga": "Sistema",
     "responsable": "U03",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-03 Analista de Negocio",
     "def": "Refina requisitos e historias, verifica criterios de aceptación.",
     "construye": "U06",
     "fuente": "AG-03",
     "carga": "Sistema",
     "responsable": "Dueño de Producto",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-04 Modelador de Caso de Negocio",
     "def": "Construye VAN, TIR, payback y escenarios del caso de negocio.",
     "construye": "U06",
     "fuente": "AG-04",
     "carga": "Sistema",
     "responsable": "U03",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-05 Evaluador de Portafolio",
     "def": "Calcula el score de priorización y la banda de cada iniciativa.",
     "construye": "U06",
     "fuente": "AG-05",
     "carga": "Sistema",
     "responsable": "U02",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-06 Planificador",
     "def": "Arma el cronograma, detecta hitos sin responsable y valida dependencias.",
     "construye": "U06",
     "fuente": "AG-06",
     "carga": "Sistema",
     "responsable": "U05",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-07 Gestor de Riesgos",
     "def": "Propone riesgos a partir de lecciones y proyectos similares; redacta borradores de respuesta.",
     "construye": "U06",
     "fuente": "AG-07",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-08 Analista Financiero",
     "def": "Calcula y valida índices EVM y pronósticos de costo.",
     "construye": "U06",
     "fuente": "AG-08",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-09 Controlador de Avance",
     "def": "Consolida el avance, redacta la narrativa del informe y detecta inconsistencias.",
     "construye": "U06",
     "fuente": "AG-09",
     "carga": "Sistema",
     "responsable": "U05",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-10 Gestor de Beneficios",
     "def": "Da seguimiento a la medición de beneficios y alerta desviaciones.",
     "construye": "U06",
     "fuente": "AG-10",
     "carga": "Sistema",
     "responsable": "U02",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-11 Analista de Datos",
     "def": "Prepara datos, tableros y análisis para decisiones.",
     "construye": "U06",
     "fuente": "AG-11",
     "carga": "Sistema",
     "responsable": "CDO",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-12 Reportero Ejecutivo",
     "def": "Genera reportes ejecutivos y presentaciones para comités.",
     "construye": "U06",
     "fuente": "AG-12",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-13 Coach Ágil",
     "def": "Acompaña al equipo ágil, da seguimiento a métricas del sprint.",
     "construye": "U06",
     "fuente": "AG-13",
     "carga": "Sistema",
     "responsable": "Dueño de Producto",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-14 Gestor de Cambios",
     "def": "Prepara el paquete del CCB con recomendación y antecedentes de cambios similares.",
     "construye": "U06",
     "fuente": "AG-14",
     "carga": "Sistema",
     "responsable": "U04",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-15 Archivista del Conocimiento",
     "def": "Redacta borradores de actas y organiza el repositorio de conocimiento.",
     "construye": "U06",
     "fuente": "AG-15",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-16 Cumplimiento Regulatorio",
     "def": "Verifica requisitos SIB y mantiene la evidencia de cumplimiento.",
     "construye": "U06",
     "fuente": "AG-16",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-17 Gestor de Proveedores",
     "def": "Controla contratos, SLA y evaluación de proveedores.",
     "construye": "U06",
     "fuente": "AG-17",
     "carga": "Sistema",
     "responsable": "U04",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-18 Analista de Procesos",
     "def": "Clasifica y enruta solicitudes operativas; mantiene la base de conocimiento.",
     "construye": "U06",
     "fuente": "AG-18",
     "carga": "Sistema",
     "responsable": "Operaciones",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-19 Auditor de Calidad",
     "def": "Pre-verifica el cumplimiento de compuertas y marca brechas antes de la revisión humana.",
     "construye": "U06",
     "fuente": "AG-19",
     "carga": "Sistema",
     "responsable": "U04",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-20 Gestor de Capacidad",
     "def": "Analiza ocupación, FTE y conflictos de capacidad entre iniciativas.",
     "construye": "U06",
     "fuente": "AG-20",
     "carga": "Sistema",
     "responsable": "U02",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-21 Comunicaciones y Stakeholders",
     "def": "Redacta comunicaciones y gestiona el plan de involucramiento.",
     "construye": "U06",
     "fuente": "AG-21",
     "carga": "Sistema",
     "responsable": "U07",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    },
    {
     "t": "AG-22 Guardián de Datos y Ética",
     "def": "Supervisa privacidad, sesgos y uso responsable de datos e IA.",
     "construye": "U06",
     "fuente": "AG-22",
     "carga": "Sistema",
     "responsable": "CDO",
     "formato": "",
     "sinonimos": [
      "AG"
     ]
    }
   ]
  },
  {
   "id": "16-administraci-n-de-usuarios-y-permisos",
   "titulo": "16. Administración de usuarios y permisos",
   "terminos": [
    {
     "t": "Usuario de la plataforma",
     "def": "Persona con credenciales de acceso, uno o más perfiles y estado activo o inactivo.",
     "construye": "U01",
     "fuente": "Registro de usuarios",
     "carga": "Administrador",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Perfil de acceso",
     "def": "Conjunto de permisos sobre secciones de la plataforma. Un usuario puede tener varios y sus permisos se suman (unión).",
     "construye": "U01",
     "fuente": "Módulo de perfiles",
     "carga": "Administrador",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Permiso Ver",
     "def": "Acceso de consulta a una sección: el acceso aparece y el contenido se puede leer.",
     "construye": "U01",
     "fuente": "Matriz de permisos",
     "carga": "Administrador",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Permiso Editar",
     "def": "Autorización para crear y modificar registros de una sección. Implica Ver.",
     "construye": "U01",
     "fuente": "Matriz de permisos",
     "carga": "Administrador",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Permiso Aprobar",
     "def": "Autorización para tomar decisiones formales: compuertas, cambios y financiamiento. Implica Ver.",
     "construye": "U01",
     "fuente": "Matriz de permisos",
     "carga": "Administrador",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Permisos efectivos",
     "def": "Resultado de unir los permisos de todos los perfiles asignados a un usuario.",
     "construye": "Sistema",
     "fuente": "usuarios_data.py",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Administrador (BRRD)",
     "def": "Usuario protegido del sistema: no puede eliminarse ni desactivarse.",
     "construye": "U01",
     "fuente": "usuarios_data.py",
     "carga": "U01",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": [
      "BRRD"
     ]
    },
    {
     "t": "Perfil del sistema",
     "def": "Perfil predefinido que no puede eliminarse, aunque sus permisos sí pueden modificarse.",
     "construye": "U01",
     "fuente": "usuarios_data.py",
     "carga": "U01",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Auditoría de accesos",
     "def": "Bitácora de altas, bajas y cambios de usuarios y permisos, con actor, acción y fecha.",
     "construye": "Sistema",
     "fuente": "usuarios_data.py",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Autenticación",
     "def": "Validación de credenciales de acceso. En la aplicación se valida localmente usuario BRRD y clave BR2026-27.",
     "construye": "U01",
     "fuente": "login.html",
     "carga": "Usuario",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "17-stakeholders-y-comunicaciones-f10",
   "titulo": "17. Stakeholders y comunicaciones (F10)",
   "terminos": [
    {
     "t": "Stakeholder",
     "def": "Persona o grupo con interés o influencia sobre la iniciativa y sus resultados.",
     "construye": "Gerente de Proyecto",
     "fuente": "Registro de stakeholders",
     "carga": "U05",
     "responsable": "U07 Cambio y Adopción",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Matriz poder / interés",
     "def": "Clasificación de stakeholders en cuatro cuadrantes según su poder e interés: gestionar de cerca, mantener satisfecho, mantener informado, monitorear.",
     "construye": "Gerente de Proyecto",
     "fuente": "Matriz poder/interés",
     "carga": "U05",
     "responsable": "U07",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Plan de comunicaciones",
     "def": "Definición de qué se comunica, a quién, por qué canal, con qué frecuencia y quién es responsable.",
     "construye": "Gerente de Proyecto",
     "fuente": "Plan de comunicaciones",
     "carga": "U05",
     "responsable": "U07",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "RACI",
     "def": "Ver F10 en la sección 14. R = responsable de hacer, A = aprueba, C = consultado, I = informado.",
     "construye": "Gerente de Proyecto",
     "fuente": "F10",
     "carga": "U05",
     "responsable": "U04",
     "formato": "",
     "sinonimos": [
      "RACI"
     ]
    }
   ]
  },
  {
   "id": "18-conceptos-de-interfaz-de-la-plataform",
   "titulo": "18. Conceptos de interfaz de la plataforma",
   "terminos": [
    {
     "t": "Portal de Gobierno",
     "def": "Pantalla matriz de acceso que cruza tipos de proceso (columnas) con perfiles de usuario (filas) y enlaza cada sección dla aplicación.",
     "construye": "U01",
     "fuente": "portal.html",
     "carga": "U01",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Dashboard / Tablero general",
     "def": "Vista de monitoreo con KPI, SLA por familia, simulación de procesos 100% IA y gráficas históricas.",
     "construye": "U01",
     "fuente": "inicio_portal.html",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Sección",
     "def": "Bloque temático de la plataforma (riesgos, compuertas, EVM, beneficios…). Cada una tiene un punto de ancla propio.",
     "construye": "U01",
     "fuente": "Mapa de secciones",
     "carga": "U01",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Subsección / ancla",
     "def": "Punto concreto dentro de una pantalla al que se puede enlazar directamente (por ejemplo `#checklist`).",
     "construye": "U01",
     "fuente": "id de los contenedores",
     "carga": "U01",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Enlace profundo",
     "def": "URL que abre una pantalla posicionada en una subsección determinada.",
     "construye": "Sistema",
     "fuente": "Anclas HTML",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Búsqueda global (Ctrl+K)",
     "def": "Buscador que consulta simultáneamente proyectos, procesos e ideas dla aplicación.",
     "construye": "Sistema",
     "fuente": "/api/buscar",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Filtro persistido en URL",
     "def": "Criterio de filtro guardado en la dirección web, de modo que la vista filtrada sea un enlace compartible.",
     "construye": "Sistema",
     "fuente": "interfaz.js",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Modo oscuro",
     "def": "Esquema de color alternativo con fondo profundo, persistido en el navegador del usuario.",
     "construye": "Sistema",
     "fuente": "interfaz.js",
     "carga": "Usuario",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Exportar CSV",
     "def": "Descarga de la tabla visible en formato separado por punto y coma, con codificación compatible con Excel en español.",
     "construye": "Sistema",
     "fuente": "interfaz.js",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Toast / aviso",
     "def": "Notificación breve y no bloqueante que informa el resultado de una acción.",
     "construye": "Sistema",
     "fuente": "interfaz.js",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Matriz de calor",
     "def": "Ver sección 4.",
     "construye": "AG-07",
     "fuente": "F05",
     "carga": "Sistema",
     "responsable": "U08",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Ayuda contextual",
     "def": "Ventana flotante con buscador que responde dudas de terminología sobre la pantalla en la que se está, sin abandonarla.",
     "construye": "U01",
     "fuente": "Este documento",
     "carga": "U01",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "19-indicadores-del-portafolio",
   "titulo": "19. Indicadores del portafolio",
   "terminos": [
    {
     "t": "Procesos activos por estado",
     "def": "Conteo de procesos en Pendiente, En curso, Completado, Requiere revisión o Automático.",
     "construye": "Sistema",
     "fuente": "agents.py",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "SLA por familia",
     "def": "Tiempo medio de completación de procesos por familia, comparado con el objetivo (sección 2.2).",
     "construye": "Sistema",
     "fuente": "agents.py",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": [
      "SLA"
     ]
    },
    {
     "t": "% de cumplimiento de SLA",
     "def": "Porcentaje de procesos completados dentro del tiempo objetivo de su familia.",
     "construye": "Sistema",
     "fuente": "Cálculo sobre historial",
     "carga": "Sistema",
     "responsable": "U01",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Agentes activos",
     "def": "Número de agentes que han ejecutado acciones en la ventana reciente de eventos.",
     "construye": "Sistema",
     "fuente": "agents.py",
     "carga": "Sistema",
     "responsable": "U06",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Time-to-value",
     "def": "Tiempo transcurrido desde la idea hasta el primer beneficio realizado. Meta institucional ≤ 7 meses.",
     "construye": "U02",
     "fuente": "Documento Maestro OE3",
     "carga": "U02",
     "responsable": "Director de la PLATAFORMA",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "OTIF (On Time In Full)",
     "def": "Indicador de entregas completas y a tiempo, medido contra la línea base del plan integrado.",
     "construye": "U05",
     "fuente": "F04 y F08",
     "carga": "U05",
     "responsable": "Director de Programa",
     "formato": "",
     "sinonimos": [
      "OTIF"
     ]
    },
    {
     "t": "Hito vencido",
     "def": "Hito cuya fecha planificada pasó sin cumplirse. Una desviación mayor a 5 días genera alerta.",
     "construye": "Sistema con AG-09",
     "fuente": "F08",
     "carga": "U05",
     "responsable": "Gerente de Proyecto",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Proyecto en riesgo",
     "def": "Proyecto con salud Ámbar o Roja según las reglas RAG.",
     "construye": "Sistema",
     "fuente": "Cálculo RAG",
     "carga": "Sistema",
     "responsable": "Director de Programa",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "Capacidad liberada",
     "def": "FTE que se reinvierte en la siguiente prioridad cuando un proyecto se detiene o se cierra.",
     "construye": "U02",
     "fuente": "Documento Maestro §5.4 regla 4",
     "carga": "U02",
     "responsable": "CPO",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "20-glosario-alfab-tico",
   "titulo": "20. Glosario alfabético",
   "terminos": [
    {
     "t": "AC",
     "def": "Actual Cost — costo real incurrido",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "AC"
     ]
    },
    {
     "t": "ALM",
     "def": "Application Lifecycle Management — herramienta de ciclo de vida de aplicaciones",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "ALM"
     ]
    },
    {
     "t": "ARB",
     "def": "Architecture Review Board — Comité de Arquitectura",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "ARB"
     ]
    },
    {
     "t": "BAC",
     "def": "Budget at Completion — presupuesto total aprobado",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "BAC"
     ]
    },
    {
     "t": "CAPEX",
     "def": "Capital Expenditure — gasto de capital",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "CAPEX"
     ]
    },
    {
     "t": "CCB",
     "def": "Change Advisory Board — comité de cambios",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "CCB"
     ]
    },
    {
     "t": "CDO",
     "def": "Chief Data Officer — director de datos",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "CDO"
     ]
    },
    {
     "t": "CIT",
     "def": "Comité de Inversiones Tecnológicas",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "CIT"
     ]
    },
    {
     "t": "CPI",
     "def": "Cost Performance Index",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "CPI"
     ]
    },
    {
     "t": "CPO",
     "def": "Comité de Estrategia y Portafolio",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "CPO"
     ]
    },
    {
     "t": "CRO",
     "def": "Chief Risk Officer — director de riesgos",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "CRO"
     ]
    },
    {
     "t": "EAC",
     "def": "Estimate at Completion — estimación a la conclusión",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "EAC"
     ]
    },
    {
     "t": "ETC",
     "def": "Estimate to Complete — estimación para terminar",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "ETC"
     ]
    },
    {
     "t": "EVM",
     "def": "Earned Value Management",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "EVM"
     ]
    },
    {
     "t": "FTE",
     "def": "Full Time Equivalent — persona a tiempo completo",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "FTE"
     ]
    },
    {
     "t": "G0–G6",
     "def": "Compuertas del ciclo de vida",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": []
    },
    {
     "t": "KPI",
     "def": "Key Performance Indicator — indicador clave",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "KPI"
     ]
    },
    {
     "t": "NPS",
     "def": "Net Promoter Score — índice de recomendación",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "NPS"
     ]
    },
    {
     "t": "OPEX",
     "def": "Operational Expenditure — gasto operativo",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "OPEX"
     ]
    },
    {
     "t": "OTIF",
     "def": "On Time In Full",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "OTIF"
     ]
    },
    {
     "t": "PLATAFORMA",
     "def": "Project Management Office",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "PLATAFORMA"
     ]
    },
    {
     "t": "PV",
     "def": "Planned Value — valor planificado",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "PV"
     ]
    },
    {
     "t": "RACI",
     "def": "Responsible, Accountable, Consulted, Informed",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "RACI"
     ]
    },
    {
     "t": "RAG",
     "def": "Red, Amber, Green — semáforo de salud",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "RAG"
     ]
    },
    {
     "t": "RFC",
     "def": "Request for Change — solicitud de cambio",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "RFC"
     ]
    },
    {
     "t": "SIB",
     "def": "Superintendencia de Bancos de la República Dominicana",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "SIB"
     ]
    },
    {
     "t": "SLA",
     "def": "Service Level Agreement — acuerdo de nivel de servicio",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "SLA"
     ]
    },
    {
     "t": "SPI",
     "def": "Schedule Performance Index",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "SPI"
     ]
    },
    {
     "t": "TCPI",
     "def": "To-Complete Performance Index",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "TCPI"
     ]
    },
    {
     "t": "TIR",
     "def": "Tasa Interna de Retorno",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "TIR"
     ]
    },
    {
     "t": "VAN",
     "def": "Valor Actual Neto",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "VAN"
     ]
    },
    {
     "t": "VAC",
     "def": "Variance at Completion",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "VAC"
     ]
    },
    {
     "t": "WIP",
     "def": "Work In Progress — trabajo en proceso",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "",
     "formato": "",
     "sinonimos": [
      "WIP"
     ]
    }
   ]
  },
  {
   "id": "21-control-de-versiones-del-documento",
   "titulo": "21. Control de versiones del documento",
   "terminos": [
    {
     "t": "4.4",
     "def": "2026-11-05",
     "construye": "",
     "fuente": "",
     "carga": "",
     "responsable": "Creación del documento. Indexa el Documento Maestro v4 y el Catálogo de Formatos v4, y añade las definiciones de los módulos implementados en v4.4: riesgos, issues, cambios, beneficios, EVM, dependencias, entregables, gobernanza de compuertas, administración de usuarios, stakeholders y conceptos de interfaz. Resuelve la correspondencia entre las 7 compuertas canónicas y las 8 de presentación.",
     "formato": "",
     "sinonimos": []
    }
   ]
  },
  {
   "id": "formatos-entrada",
   "titulo": "Formatos de entrada (F01–F20)",
   "terminos": [
    {
     "t": "F01 · Registro de solicitudes y demanda",
     "def": "Captura inicial de una idea: nombre, unidad, centro de costo, dominio, problema u oportunidad, beneficio esperado y patrocinador.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "intake.html",
     "sinonimos": [
      "F01",
      "Registro de solicitudes y demanda",
      "formulario F01",
      "formato F01",
      "intake",
      "demanda",
      "idea",
      "solicitud",
      "captura inicial"
     ]
    },
    {
     "t": "F02 · Caso de negocio",
     "def": "Justificación económica y estratégica con VAN, TIR, payback, alternativas e impacto. Decide si la iniciativa merece financiación.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F02",
     "sinonimos": [
      "F02",
      "Caso de negocio",
      "formulario F02",
      "formato F02",
      "business case",
      "van",
      "tir",
      "payback",
      "justificacion economica"
     ]
    },
    {
     "t": "F03 · Acta de constitución",
     "def": "Documento de movilización: objetivo, alcance, entregables, hitos, equipo y patrocinador. Autoriza formalmente el proyecto.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F03",
     "sinonimos": [
      "F03",
      "Acta de constitución",
      "formulario F03",
      "formato F03",
      "charter",
      "acta de constitucion",
      "movilizacion",
      "autorizacion"
     ]
    },
    {
     "t": "F04 · Plan de proyecto",
     "def": "Cronograma, presupuesto por periodo, recursos, dependencias y ruta crítica con línea base aprobada.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F04",
     "sinonimos": [
      "F04",
      "Plan de proyecto",
      "formulario F04",
      "formato F04",
      "plan",
      "cronograma",
      "presupuesto",
      "ruta critica",
      "linea base"
     ]
    },
    {
     "t": "F05 · Registro de riesgos",
     "def": "Alta y seguimiento de riesgos con probabilidad, impacto, severidad calculada, respuesta, dueño y plan de acción.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "riesgos.html",
     "sinonimos": [
      "F05",
      "Registro de riesgos",
      "formulario F05",
      "formato F05",
      "riesgo",
      "riesgos",
      "matriz de riesgo",
      "severidad",
      "mitigacion"
     ]
    },
    {
     "t": "F06 · Registro de issues",
     "def": "Incidencias abiertas que ya afectan al proyecto: impacto, responsable, fecha compromiso y estado.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "issues.html",
     "sinonimos": [
      "F06",
      "Registro de issues",
      "formulario F06",
      "formato F06",
      "issue",
      "incidencia",
      "problema",
      "bloqueo"
     ]
    },
    {
     "t": "F07 · Cambios y CCB (RFC)",
     "def": "Solicitud de cambio con justificación, impacto en alcance, plazo y costo, recomendación del PM y decisión del comité (CCB).",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "cambios.html",
     "sinonimos": [
      "F07",
      "Cambios y CCB (RFC)",
      "formulario F07",
      "formato F07",
      "rfc",
      "cambio",
      "ccb",
      "solicitud de cambio",
      "control de cambios"
     ]
    },
    {
     "t": "F08 · Control EVM",
     "def": "Reporte de avance con PV, EV, AC, BAC, CPI, SPI, EAC y VAC por proyecto, con curva S y semáforo de desempeño.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "evm.html",
     "sinonimos": [
      "F08",
      "Control EVM",
      "formulario F08",
      "formato F08",
      "evm",
      "valor ganado",
      "cpi",
      "spi",
      "curva s",
      "control financiero"
     ]
    },
    {
     "t": "F09 · Acta de comité",
     "def": "Registro de la sesión: fecha, comité, asistentes, decisiones y compromisos adquiridos.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F09",
     "sinonimos": [
      "F09",
      "Acta de comité",
      "formulario F09",
      "formato F09",
      "acta",
      "comite",
      "sesion",
      "decisiones",
      "compromisos"
     ]
    },
    {
     "t": "F10 · Matriz RACI y stakeholders",
     "def": "Asignación de responsable, aprueba, consultado e informado por actividad, y mapa de poder e interés de las partes.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "stakeholders.html",
     "sinonimos": [
      "F10",
      "Matriz RACI y stakeholders",
      "formulario F10",
      "formato F10",
      "raci",
      "stakeholder",
      "partes interesadas",
      "poder e interes"
     ]
    },
    {
     "t": "F11 · Registro de beneficios",
     "def": "Beneficios esperados y realizados, con métrica, línea base, meta, dueño y fecha de materialización.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "beneficios.html",
     "sinonimos": [
      "F11",
      "Registro de beneficios",
      "formulario F11",
      "formato F11",
      "beneficio",
      "beneficios",
      "retorno",
      "metrica"
     ]
    },
    {
     "t": "F12 · Checklist de compuerta",
     "def": "Criterios de salida y entregables obligatorios de cada compuerta G0–G6, con la decisión registrada.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "gobernanza.html",
     "sinonimos": [
      "F12",
      "Checklist de compuerta",
      "formulario F12",
      "formato F12",
      "compuerta",
      "gate",
      "checklist",
      "g0",
      "g1",
      "g2",
      "g3",
      "g4",
      "g5",
      "g6"
     ]
    },
    {
     "t": "F13 · Checklist técnico",
     "def": "Verificación técnica de seguridad, continuidad, operación, soporte y adopción antes de pasar a producción.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F13",
     "sinonimos": [
      "F13",
      "Checklist técnico",
      "formulario F13",
      "formato F13",
      "checklist tecnico",
      "seguridad",
      "continuidad",
      "soporte",
      "adopcion"
     ]
    },
    {
     "t": "F14 · Reportes y actas",
     "def": "Generación de reportes ejecutivos y actas de cierre a partir de plantillas, con exportación a PDF.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "reportes.html",
     "sinonimos": [
      "F14",
      "Reportes y actas",
      "formulario F14",
      "formato F14",
      "reporte",
      "informe",
      "acta de cierre",
      "pdf"
     ]
    },
    {
     "t": "F15 · Lecciones aprendidas",
     "def": "Qué funcionó, qué no y qué se recomienda, con categoría y contexto del proyecto.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "lecciones.html",
     "sinonimos": [
      "F15",
      "Lecciones aprendidas",
      "formulario F15",
      "formato F15",
      "leccion",
      "lecciones",
      "aprendizaje",
      "retrospectiva"
     ]
    },
    {
     "t": "F16 · Solicitud de recursos",
     "def": "Requerimiento de FTE, especialidad y periodo para ejecutar la iniciativa.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F16",
     "sinonimos": [
      "F16",
      "Solicitud de recursos",
      "formulario F16",
      "formato F16",
      "recurso",
      "fte",
      "dotacion",
      "especialidad"
     ]
    },
    {
     "t": "F17 · Encuesta de satisfacción",
     "def": "Medición de satisfacción de las áreas usuarias del servicio de la PLATAFORMA, con puntuación y comentario.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F17",
     "sinonimos": [
      "F17",
      "Encuesta de satisfacción",
      "formulario F17",
      "formato F17",
      "encuesta",
      "satisfaccion",
      "nps",
      "area usuaria"
     ]
    },
    {
     "t": "F18 · Registro de dependencias",
     "def": "Dependencias entre proyectos y con terceros, con tipo, criticidad y efecto en cadena.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "dependencias.html",
     "sinonimos": [
      "F18",
      "Registro de dependencias",
      "formulario F18",
      "formato F18",
      "dependencia",
      "dependencias",
      "cadena",
      "criticidad"
     ]
    },
    {
     "t": "F19 · Criterios de aceptación",
     "def": "Requisitos funcionales y no funcionales, historias de usuario y criterios de aceptación del entregable.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F19",
     "sinonimos": [
      "F19",
      "Criterios de aceptación",
      "formulario F19",
      "formato F19",
      "criterio",
      "criterios",
      "requisito",
      "historia de usuario",
      "backlog"
     ]
    },
    {
     "t": "F20 · Ficha de proveedor",
     "def": "Datos del proveedor, contrato, nivel de servicio y evaluación de desempeño.",
     "construye": "Formulario de entrada del catálogo de formatos",
     "fuente": "Documento Maestro v4 §14 · Formatos del catálogo",
     "carga": "U04 Métodos / U01 PLATAFORMA",
     "responsable": "Director de la PLATAFORMA (U01)",
     "formato": "registro_formato.html?F=F20",
     "sinonimos": [
      "F20",
      "Ficha de proveedor",
      "formulario F20",
      "formato F20",
      "proveedor",
      "contrato",
      "nivel de servicio",
      "sla",
      "evaluacion"
     ]
    }
   ]
  },
  {
   "id": "23-modulo-de-gestion-de-cronogramas",
   "titulo": "23. Módulo de gestión de cronogramas (v6.1)",
   "terminos": [
    {
     "t": "EDT · Estructura de Desglose del Trabajo",
     "def": "Árbol jerárquico que descompone el alcance del proyecto en entregables y tareas. Su código (WBS) identifica cada elemento y define su posición.",
     "construye": "U01 PLATAFORMA y el gerente de proyecto",
     "fuente": "Charter, alcance y plantilla aplicable",
     "carga": "Vista Cronograma y EDT",
     "responsable": "Gerente de proyecto",
     "formato": "F04 · Plan integrado",
     "sinonimos": [
      "WBS",
      "EDT",
      "desglose"
     ]
    },
    {
     "t": "Código WBS y niveles de la EDT",
     "def": "Numeración jerárquica (1, 1.1, 1.1.1) que refleja la profundidad de cada elemento. El nivel 1 son fases y el último nivel son tareas hoja.",
     "construye": "Automático al ordenar y sangrar tareas",
     "fuente": "Estructura de tareas del plan",
     "carga": "Vista EDT",
     "responsable": "Sistema",
     "formato": "F04",
     "sinonimos": [
      "WBS",
      "numeración EDT"
     ]
    },
    {
     "t": "Tarea resumen y tarea hoja",
     "def": "La tarea resumen agrupa otras y no tiene duración propia: su fecha y avance se calculan por roll-up. La tarea hoja es la que se ejecuta y se mide.",
     "construye": "Jerarquía del plan",
     "fuente": "EDT del proyecto",
     "carga": "Vista Cronograma",
     "responsable": "Gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "resumen",
      "hoja",
      "roll-up"
     ]
    },
    {
     "t": "Sangrar y desangrar tareas",
     "def": "Sangrar convierte una tarea en hija de la anterior; desangrar la sube un nivel y la hace hermana de su antiguo padre. El código WBS se recalcula.",
     "construye": "Decisión de planificación",
     "fuente": "EDT vigente",
     "carga": "Menú contextual o Alt+Shift+→/←",
     "responsable": "Gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "indentar",
      "outdent"
     ]
    },
    {
     "t": "Hito del cronograma",
     "def": "Evento de duración cero que marca un punto de control relevante (inicio, aprobación, go-live). Se representa con un rombo.",
     "construye": "Compromiso contractual o de gobernanza",
     "fuente": "Plan del proyecto",
     "carga": "Vista Cronograma",
     "responsable": "Gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "milestone"
     ]
    },
    {
     "t": "Dependencia entre tareas: predecesora y sucesora",
     "def": "Relación que obliga a que una tarea (sucesora) espere a otra (predecesora). Puede incluir tiempo de espera.",
     "construye": "Lógica de ejecución del plan",
     "fuente": "Análisis de secuencia",
     "carga": "Vista Red o cronograma",
     "responsable": "Gerente de proyecto",
     "formato": "F04 · F18",
     "sinonimos": [
      "enlace",
      "vínculo"
     ]
    },
    {
     "t": "Tipos de relación FS, SS, FF y SF",
     "def": "Termina-empieza (FS) es la habitual; empieza-empieza (SS), termina-termina (FF) y empieza-termina (SF) permiten solapes controlados.",
     "construye": "Definición de la lógica",
     "fuente": "Análisis de secuencia",
     "carga": "Vista Red",
     "responsable": "Gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "FS",
      "SS",
      "FF",
      "SF"
     ]
    },
    {
     "t": "Lag o tiempo de espera entre tareas",
     "def": "Días de espera añadidos a una relación, por ejemplo el curado del concreto antes de continuar. Puede ser positivo o negativo (adelanto).",
     "construye": "Restricción técnica del trabajo",
     "fuente": "Criterio técnico o contractual",
     "carga": "Vista Red",
     "responsable": "Residente o gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "lag",
      "adelanto"
     ]
    },
    {
     "t": "Método de la ruta crítica · CPM",
     "def": "Cálculo que determina la duración mínima del proyecto a partir de las duraciones y dependencias. Ejecuta un paso hacia adelante y otro hacia atrás.",
     "construye": "Motor de cálculo de la plataforma",
     "fuente": "EDT, duraciones y dependencias",
     "carga": "Automático",
     "responsable": "Sistema",
     "formato": "F04",
     "sinonimos": [
      "CPM",
      "critical path method"
     ]
    },
    {
     "t": "Ruta crítica del proyecto",
     "def": "Cadena de tareas con holgura cero: cualquier retraso en ella retrasa la fecha de fin del proyecto. Se resalta en rojo.",
     "construye": "Resultado del motor CPM",
     "fuente": "Holguras calculadas",
     "carga": "Vista Cronograma y Red",
     "responsable": "Sistema",
     "formato": "F04",
     "sinonimos": [
      "camino crítico",
      "critical path"
     ]
    },
    {
     "t": "Holgura total y holgura libre",
     "def": "La holgura total es el margen antes de retrasar el fin del proyecto; la holgura libre es el margen antes de afectar a la tarea siguiente.",
     "construye": "Paso hacia atrás del motor CPM",
     "fuente": "Fechas tempranas y tardías",
     "carga": "Automático",
     "responsable": "Sistema",
     "formato": "F04",
     "sinonimos": [
      "float",
      "margen"
     ]
    },
    {
     "t": "Paso hacia adelante y hacia atrás",
     "def": "El paso hacia adelante calcula fechas tempranas; el paso hacia atrás, fechas tardías. Su diferencia produce las holguras.",
     "construye": "Motor CPM",
     "fuente": "Duraciones y dependencias",
     "carga": "Automático",
     "responsable": "Sistema",
     "formato": "F04",
     "sinonimos": [
      "forward pass",
      "backward pass"
     ]
    },
    {
     "t": "Restricción de tarea",
     "def": "Condición que fija una fecha: lo antes posible (ASAP), lo más tarde posible (ALAP), no empezar antes de (SNET), no terminar después de (FNLT), entre otras ocho.",
     "construye": "Compromiso o imposición externa",
     "fuente": "Contrato, licencia o hito regulatorio",
     "carga": "Ficha de la tarea",
     "responsable": "Gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "ASAP",
      "ALAP",
      "SNET",
      "FNLT"
     ]
    },
    {
     "t": "Calendario laboral, feriados y jornada",
     "def": "Define los días y horas en que se puede trabajar. Incluye feriados nacionales de República Dominicana y jornadas por recurso.",
     "construye": "Norma laboral y calendario institucional",
     "fuente": "Ley y calendario del cliente",
     "carga": "Vista Calendario",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "feriado",
      "jornada",
      "día laborable"
     ]
    },
    {
     "t": "Diagrama de Gantt",
     "def": "Representación de barras en el tiempo. En la plataforma es interactiva: permite arrastrar barras para reprogramar y estirar extremos para cambiar duración.",
     "construye": "Plan del proyecto",
     "fuente": "Fechas calculadas por CPM",
     "carga": "Vista Cronograma",
     "responsable": "Gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "gantt",
      "barras",
      "carta Gantt"
     ]
    },
    {
     "t": "Diagrama de red · PERT",
     "def": "Vista de nodos y flechas que muestra la secuencia lógica y las holguras, sin escala de tiempo.",
     "construye": "Dependencias del plan",
     "fuente": "EDT y enlaces",
     "carga": "Vista Red",
     "responsable": "Gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "red",
      "PERT",
      "precedencias"
     ]
    },
    {
     "t": "Línea base y varianza",
     "def": "Foto congelada del plan aprobado. La varianza compara lo vigente contra la línea base para medir desvío de plazo y costo.",
     "construye": "Aprobación del plan",
     "fuente": "Plan validado en compuerta",
     "carga": "Vista Líneas base",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04 · F12",
     "sinonimos": [
      "baseline",
      "desvío",
      "varianza"
     ]
    },
    {
     "t": "Look-ahead y PPC",
     "def": "Ventana de corto plazo (3 a 12 semanas) que anticipa lo que debe ejecutarse. El PPC mide el porcentaje de lo planificado que se cumplió.",
     "construye": "Planificación de corto plazo",
     "fuente": "Cronograma vigente y restricciones",
     "carga": "Vista Look-Ahead",
     "responsable": "Residente o gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "look-ahead",
      "PPC",
      "plan cumplido"
     ]
    },
    {
     "t": "Avance físico y registro de avance",
     "def": "Porcentaje ejecutado de cada tarea, declarado con fecha y responsable. Alimenta el valor ganado y la curva S.",
     "construye": "Medición en campo u oficina",
     "fuente": "Reporte de supervisión",
     "carga": "Vista Progreso o cronograma",
     "responsable": "Residente o supervisor",
     "formato": "F08",
     "sinonimos": [
      "avance físico",
      "progreso"
     ]
    },
    {
     "t": "Nivelación de recursos",
     "def": "Ajuste de fechas para que la demanda de un recurso no supere su capacidad, usando la holgura disponible.",
     "construye": "Análisis de carga",
     "fuente": "Asignaciones y capacidades",
     "carga": "Vista Nivelación",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "nivelación",
      "equilibrado"
     ]
    },
    {
     "t": "Sobreasignación de recurso",
     "def": "Situación en que un recurso está asignado por encima de su capacidad en un periodo. La plataforma la detecta por semana.",
     "construye": "Comparación demanda/capacidad",
     "fuente": "Carga semanal por recurso",
     "carga": "Vista Recursos",
     "responsable": "Sistema",
     "formato": "F04",
     "sinonimos": [
      "conflicto de recursos",
      "sobrecarga"
     ]
    },
    {
     "t": "Capacidad y tarifa del recurso",
     "def": "Capacidad es la dedicación disponible del recurso; la tarifa es su costo por hora o jornada, base del costo directo.",
     "construye": "Contratación y presupuesto",
     "fuente": "Nómina o contrato de proveedor",
     "carga": "Vista Recursos y Costos",
     "responsable": "U01 PLATAFORMA y Contraloría",
     "formato": "F04",
     "sinonimos": [
      "capacidad",
      "tarifa",
      "costo hora"
     ]
    },
    {
     "t": "Costo directo y APU",
     "def": "El costo directo suma materiales, mano de obra y equipo. El APU (análisis de precios unitarios) justifica cada precio unitario.",
     "construye": "Presupuesto del proyecto",
     "fuente": "Cotizaciones y tarifario",
     "carga": "Vista Costos",
     "responsable": "Contralor de proyectos",
     "formato": "F04 · F08",
     "sinonimos": [
      "APU",
      "precio unitario"
     ]
    },
    {
     "t": "Plantilla de cronograma",
     "def": "Plan modelo por tipo de proyecto (obra, software, producto financiero, ERP) con fases y tareas predefinidas que se copian al crear el proyecto.",
     "construye": "Estándar de la PLATAFORMA",
     "fuente": "Catálogo de plantillas aprobado",
     "carga": "Vista Plantillas",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "plantilla",
      "modelo",
      "catálogo"
     ]
    },
    {
     "t": "Escenario y simulación de Monte Carlo",
     "def": "Variante del plan para comparar alternativas. La simulación ejecuta miles de combinaciones de duraciones y devuelve la probabilidad de cumplir una fecha (P80, por ejemplo).",
     "construye": "Análisis de riesgo de plazo",
     "fuente": "Distribuciones de duración",
     "carga": "Vista Escenarios y Simulación",
     "responsable": "U01 PLATAFORMA",
     "formato": "F05 · F04",
     "sinonimos": [
      "Monte Carlo",
      "simulación",
      "P80",
      "percentil"
     ]
    },
    {
     "t": "Curva S de avance programado",
     "def": "Acumulado del avance previsto en el tiempo. Comparada con el avance real muestra adelantos o retrasos.",
     "construye": "Programación del plan",
     "fuente": "Cronograma vigente",
     "carga": "Vista Progreso",
     "responsable": "Sistema",
     "formato": "F08",
     "sinonimos": [
      "curva S",
      "avance acumulado"
     ]
    },
    {
     "t": "Informe y reporte de gestión",
     "def": "Salida formal del estado del proyecto hacia comités. En la plataforma se genera desde los datos vigentes.",
     "construye": "Cierre de periodo",
     "fuente": "Datos del plan y del avance",
     "carga": "Vista Informes y Reportes",
     "responsable": "Gerente de proyecto",
     "formato": "F08 · F14",
     "sinonimos": [
      "informe",
      "reporte"
     ]
    },
    {
     "t": "Utilización, productividad y rendimiento",
     "def": "Utilización mide la ocupación del recurso frente a su capacidad; la productividad relaciona producción con esfuerzo; el rendimiento compara lo ejecutado con lo previsto.",
     "construye": "Análisis de desempeño",
     "fuente": "Registros de avance y horas",
     "carga": "Vista Uso y Productividad",
     "responsable": "U01 PLATAFORMA",
     "formato": "F08",
     "sinonimos": [
      "uso",
      "utilización",
      "productividad",
      "rendimiento"
     ]
    },
    {
     "t": "Registro de proyectos y programas",
     "def": "Catálogo de proyectos agrupados en programas y portafolios. Define cuál está activo y de dónde sale su plan.",
     "construye": "Aprobación en compuerta G1",
     "fuente": "Portafolio priorizado",
     "carga": "Vista Proyectos",
     "responsable": "U01 PLATAFORMA",
     "formato": "F03 · F12",
     "sinonimos": [
      "proyecto",
      "programa",
      "registro",
      "multiproyecto"
     ]
    },
    {
     "t": "Administración del cronograma",
     "def": "Rutinas de mantenimiento del módulo: usuarios, permisos, parámetros y reprocesos del plan.",
     "construye": "Operación del módulo",
     "fuente": "Política de acceso",
     "carga": "Vista Administración",
     "responsable": "Administrador de la plataforma",
     "formato": "F12",
     "sinonimos": [
      "administración",
      "permisos"
     ]
    },
    {
     "t": "Parámetros del cronograma",
     "def": "Valores que gobiernan el módulo: moneda, tipo de cambio, calendario por defecto, umbrales de alerta e idioma.",
     "construye": "Configuración institucional",
     "fuente": "Decisión de la PLATAFORMA",
     "carga": "Vista Configuración",
     "responsable": "U01 PLATAFORMA",
     "formato": "F12",
     "sinonimos": [
      "parámetro",
      "configuración"
     ]
    },
    {
     "t": "Versión de plantilla",
     "def": "Número que identifica el estado de una plantilla. Al cambiar el estándar se crea una versión nueva y los proyectos previos conservan la suya.",
     "construye": "Control de cambios del estándar",
     "fuente": "Aprobación de la PLATAFORMA",
     "carga": "Vista Plantillas (administración)",
     "responsable": "U01 PLATAFORMA",
     "formato": "F12",
     "sinonimos": [
      "versión",
      "control de cambios"
     ]
    },
    {
     "t": "Virtualización de filas en el Gantt",
     "def": "Técnica que dibuja solo las filas visibles más un margen, para que el cronograma siga fluido con decenas de miles de tareas.",
     "construye": "Implementación del visor",
     "fuente": "—",
     "carga": "Automático en la vista Cronograma",
     "responsable": "Sistema",
     "formato": "—",
     "sinonimos": [
      "virtualización",
      "rendimiento del Gantt"
     ]
    },
    {
     "t": "Feriado nacional y jornada efectiva",
     "def": "Días no laborables del calendario dominicano y horas realmente disponibles por jornada, descontando pausas.",
     "construye": "Ley laboral y calendario institucional",
     "fuente": "Calendario oficial",
     "carga": "Vista Calendario",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "feriado",
      "jornada",
      "horas efectivas"
     ]
    },
    {
     "t": "Calendario heredado y excepción de calendario",
     "def": "Un recurso puede heredar el calendario del proyecto o tener el suyo. Las excepciones son días puntuales que se apartan de la regla.",
     "construye": "Condición del recurso",
     "fuente": "Contrato o disponibilidad",
     "carga": "Vista Calendario",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "calendario",
      "excepción",
      "heredado"
     ]
    },
    {
     "t": "Cuenta de control y paquete de trabajo",
     "def": "La cuenta de control agrupa paquetes de trabajo en un nivel de la EDT; el paquete es el nivel donde se asigna responsable y costo.",
     "construye": "Estructura del plan",
     "fuente": "EDT del proyecto",
     "carga": "Vista EDT",
     "responsable": "Gerente de proyecto",
     "formato": "F04",
     "sinonimos": [
      "cuenta de control",
      "paquete de trabajo",
      "EDT"
     ]
    },
    {
     "t": "Ventana de look-ahead",
     "def": "Periodo de corto plazo que se planifica en detalle, normalmente de tres a doce semanas, para anticipar restricciones.",
     "construye": "Planificación de corto plazo",
     "fuente": "Cronograma vigente",
     "carga": "Vista Look-Ahead",
     "responsable": "Residente o gerente",
     "formato": "F04",
     "sinonimos": [
      "look-ahead",
      "ventana"
     ]
    },
    {
     "t": "Restricción de corto plazo en el look-ahead",
     "def": "Impedimento concreto que impide ejecutar una tarea de la ventana: permiso, material, acceso o decisión pendiente.",
     "construye": "Revisión semanal de obra",
     "fuente": "Acta de reunión de planificación",
     "carga": "Vista Look-Ahead",
     "responsable": "Residente",
     "formato": "F04",
     "sinonimos": [
      "restricción",
      "impedimento"
     ]
    },
    {
     "t": "Escenario base y escenario alternativo",
     "def": "El escenario base es el plan aprobado. El alternativo permite explorar otro camino sin tocar el vigente.",
     "construye": "Análisis de alternativas",
     "fuente": "Plan vigente",
     "carga": "Vista Escenarios",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "escenario",
      "what-if",
      "alternativo"
     ]
    },
    {
     "t": "Comparación de escenarios",
     "def": "Contraste de plazo, costo y riesgo entre dos o más escenarios para sustentar una decisión.",
     "construye": "Análisis de alternativas",
     "fuente": "Resultados de cada escenario",
     "carga": "Vista Escenarios",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "comparación",
      "escenario"
     ]
    },
    {
     "t": "Distribución de duración y percentil de confianza",
     "def": "Rango de duración posible de una tarea. El percentil indica la probabilidad de terminar en esa fecha o antes.",
     "construye": "Histórico o criterio experto",
     "fuente": "Datos de proyectos previos",
     "carga": "Vista Simulación",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "percentil",
      "P80",
      "simulación"
     ]
    },
    {
     "t": "Horas efectivas y horas planificadas",
     "def": "Las planificadas son las asignadas en el cronograma; las efectivas, las realmente trabajadas. Su diferencia mide desviación de esfuerzo.",
     "construye": "Registro de horas del equipo",
     "fuente": "Parte de trabajo",
     "carga": "Vista Uso y Productividad",
     "responsable": "Jefe de área",
     "formato": "F08",
     "sinonimos": [
      "productividad",
      "horas efectivas",
      "rendimiento"
     ]
    },
    {
     "t": "Desvío de plazo en días",
     "def": "Diferencia en días entre la fecha vigente y la línea base. Positivo significa retraso.",
     "construye": "Comparación con la línea base",
     "fuente": "Línea base aprobada",
     "carga": "Vista Líneas base",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "desvío",
      "atraso",
      "varianza"
     ]
    },
    {
     "t": "Catálogo de plantillas y tarea tipo",
     "def": "Conjunto de plantillas disponibles y las tareas modelo que cada una trae al crear un proyecto.",
     "construye": "Estándar de la PLATAFORMA",
     "fuente": "Catálogo aprobado",
     "carga": "Vista Plantillas",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "catálogo",
      "plantilla",
      "tarea tipo"
     ]
    },
    {
     "t": "Productividad de la cuadrilla",
     "def": "Producción obtenida por unidad de esfuerzo o de tiempo. Es la base para calibrar duraciones realistas.",
     "construye": "Medición en obra o registro de horas",
     "fuente": "Parte diario de trabajo",
     "carga": "Vista Uso y Productividad",
     "responsable": "Residente",
     "formato": "F04 · F08",
     "sinonimos": [
      "productividad",
      "cuadrilla"
     ]
    },
    {
     "t": "Indicador de rendimiento del recurso",
     "def": "Relación entre lo ejecutado y lo esperado para un recurso en un periodo. Alimenta alertas de desviación.",
     "construye": "Análisis de desempeño",
     "fuente": "Registros de avance",
     "carga": "Vista Uso y Productividad",
     "responsable": "U01 PLATAFORMA",
     "formato": "F08",
     "sinonimos": [
      "rendimiento",
      "indicador",
      "desempeño"
     ]
    },
    {
     "t": "Avance programado y curva acumulada",
     "def": "Valor que debía llevarse a una fecha según el plan, representado como curva acumulada. Se compara con el avance real.",
     "construye": "Programación del plan",
     "fuente": "Cronograma vigente",
     "carga": "Vista Progreso (vista lineal)",
     "responsable": "Sistema",
     "formato": "F08",
     "sinonimos": [
      "avance programado",
      "curva acumulada",
      "lineal"
     ]
    },
    {
     "t": "Distribución triangular en la simulación",
     "def": "Modelo que usa tres valores por tarea (optimista, más probable y pesimista) para simular el plazo del proyecto.",
     "construye": "Criterio experto e histórico",
     "fuente": "Datos de proyectos previos",
     "carga": "Vista Simulación",
     "responsable": "U01 PLATAFORMA",
     "formato": "F04",
     "sinonimos": [
      "simulación",
      "triangular",
      "pesimista"
     ]
    },
    {
     "t": "Simulación de escenarios y percentiles",
     "def": "Ejecución repetida del plan con duraciones aleatorias para obtener la probabilidad de cada fecha de término.",
     "construye": "Análisis cuantitativo de riesgo",
     "fuente": "Distribuciones por tarea",
     "carga": "Vista Simulación",
     "responsable": "U01 PLATAFORMA",
     "formato": "F05",
     "sinonimos": [
      "simulación",
      "percentil",
      "probabilidad"
     ]
    }
   ]
  },
  {
   "id": "24-datos-reales-y-captura-v5",
   "titulo": "24. Datos reales, captura y migración (V6.1)",
   "terminos": [
    {
     "t": "Base de datos de la plataforma",
     "def": "PostgreSQL 16 con tres esquemas: configuración, datos maestros y operación. Sustituye a los archivos JSON dla aplicación.",
     "construye": "Migración de la versión 5.0",
     "fuente": "Demo v6.1 migrado",
     "carga": "Automático al arrancar",
     "responsable": "Administrador de la base",
     "formato": "—",
     "sinonimos": [
      "base de datos",
      "PostgreSQL"
     ]
    },
    {
     "t": "Esquemas gestion_cfg, gestion_master y gestion_app",
     "def": "Separación por responsabilidad: gestion_cfg guarda normas y catálogos, gestion_master los maestros compartidos y gestion_app la operación y la identidad.",
     "construye": "Diseño de datos V6.1",
     "fuente": "Modelo en db/esquema.py",
     "carga": "Automático",
     "responsable": "Arquitecto de datos",
     "formato": "—",
     "sinonimos": [
      "esquema",
      "gestion_cfg",
      "gestion_master",
      "gestion_app"
     ]
    },
    {
     "t": "Captura de datos e interfaces de entrada",
     "def": "Formularios generados desde el modelo que dan entrada a cada columna capturable. Son 314 de las 380 columnas totales.",
     "construye": "Modelo de datos",
     "fuente": "db/esquema.py",
     "carga": "Módulo /captura",
     "responsable": "Usuario funcional",
     "formato": "—",
     "sinonimos": [
      "captura",
      "formulario",
      "interfaz de entrada"
     ]
    },
    {
     "t": "Migración desde la aplicación",
     "def": "Carga del contenido dla aplicación v6.1 a la base V6.1. Fue idempotente y trasladó 2.816 filas de los 21 módulos de datos.",
     "construye": "Proceso de puesta en marcha",
     "fuente": "Carpeta servidor_web",
     "carga": "migracion/cargar_todo.py",
     "responsable": "Administrador de la base",
     "formato": "—",
     "sinonimos": [
      "migración",
      "carga inicial"
     ]
    },
    {
     "t": "Clave natural de una fila",
     "def": "Conjunto de columnas que identifican un registro de negocio (por ejemplo proyecto y código de riesgo). Permite actualizar en lugar de duplicar.",
     "construye": "Modelo de datos",
     "fuente": "Reglas de negocio por entidad",
     "carga": "Automático en la captura",
     "responsable": "Arquitecto de datos",
     "formato": "—",
     "sinonimos": [
      "clave",
      "identificador"
     ]
    },
    {
     "t": "Columna de sistema",
     "def": "Campo que genera el motor y no se captura a mano: seriales, fechas de creación, hashes de clave y encadenamiento de auditoría.",
     "construye": "Diseño de datos",
     "fuente": "Especificación del modelo",
     "carga": "Automático",
     "responsable": "Sistema",
     "formato": "—",
     "sinonimos": [
      "campo de sistema",
      "automático"
     ]
    },
    {
     "t": "Campo obligatorio y clave foránea",
     "def": "El obligatorio no admite vacío y se marca con asterisco. La clave foránea solo admite valores existentes en su tabla de referencia y se presenta como lista.",
     "construye": "Restricciones de la base",
     "fuente": "Modelo de datos",
     "carga": "Validación en el formulario",
     "responsable": "Sistema",
     "formato": "—",
     "sinonimos": [
      "obligatorio",
      "clave foránea",
      "FK"
     ]
    },
    {
     "t": "Cobertura de interfaces",
     "def": "Porcentaje de columnas capturables que tienen formulario de entrada. La plataforma reporta 314 de 314.",
     "construye": "Auditoría del modelo",
     "fuente": "legado/suites_v5/cobertura_interfaces.py",
     "carga": "Documento de cobertura",
     "responsable": "U01 PLATAFORMA",
     "formato": "—",
     "sinonimos": [
      "cobertura",
      "trazabilidad de campos"
     ]
    },
    {
     "t": "Trazabilidad del dato y fuente",
     "def": "Origen de cada dato: quién lo construye, de qué fuente sale, quién lo carga y quién responde por él.",
     "construye": "Gobierno de datos",
     "fuente": "Maestro de Definiciones",
     "carga": "Vista Fuente",
     "responsable": "U01 PLATAFORMA",
     "formato": "F12",
     "sinonimos": [
      "trazabilidad",
      "fuente",
      "linaje"
     ]
    },
    {
     "t": "Usuario de acceso BRRD",
     "def": "Cuenta administradora del sistema, protegida: no se puede eliminar ni desactivar. Es el usuario con el que se recorre la aplicación.",
     "construye": "Alta institucional",
     "fuente": "Registro de usuarios",
     "carga": "Vista Usuarios",
     "responsable": "Administrador de la plataforma",
     "formato": "—",
     "sinonimos": [
      "BRRD",
      "administrador"
     ]
    }
   ]
  },
  {
   "id": "25-configuracion-y-preferencias",
   "titulo": "25. Configuración y preferencias de la plataforma",
   "terminos": [
    {
     "t": "Parámetro de la plataforma",
     "def": "Valor configurable que gobierna el comportamiento del sistema sin cambiar código: moneda, umbrales, idioma o modo de datos.",
     "construye": "Configuración institucional",
     "fuente": "Decisión de la PLATAFORMA",
     "carga": "Vista Configuración",
     "responsable": "U01 PLATAFORMA",
     "formato": "F12",
     "sinonimos": [
      "parámetro",
      "configuración"
     ]
    },
    {
     "t": "Idioma de la interfaz",
     "def": "Español o inglés. Cambia los rótulos visibles sin alterar los datos almacenados.",
     "construye": "Preferencia del usuario",
     "fuente": "Selección en la barra superior",
     "carga": "Vista Configuración",
     "responsable": "Usuario",
     "formato": "—",
     "sinonimos": [
      "idioma",
      "i18n"
     ]
    },
    {
     "t": "Moneda y tipo de cambio",
     "def": "Moneda de presentación (DOP o USD) y su tasa. Un cambio de tasa no reescribe los montos ya registrados.",
     "construye": "Tesorería del cliente",
     "fuente": "Tipo de cambio oficial",
     "carga": "Vista Configuración",
     "responsable": "Contraloría",
     "formato": "F08",
     "sinonimos": [
      "moneda",
      "tipo de cambio",
      "USD"
     ]
    },
    {
     "t": "Modo oscuro y densidad de la interfaz",
     "def": "Preferencias visuales: tema claro u oscuro y densidad de filas. Se guardan por usuario y no afectan a los datos.",
     "construye": "Preferencia del usuario",
     "fuente": "Selección en pantalla",
     "carga": "Vista Configuración",
     "responsable": "Usuario",
     "formato": "—",
     "sinonimos": [
      "modo oscuro",
      "densidad",
      "tema"
     ]
    },
    {
     "t": "Ruta y preferencias del usuario",
     "def": "Página de inicio y vistas favoritas. Determinan dónde aterriza el usuario al entrar.",
     "construye": "Preferencia del usuario",
     "fuente": "Uso de la plataforma",
     "carga": "Vista Configuración",
     "responsable": "Usuario",
     "formato": "—",
     "sinonimos": [
      "ruta",
      "inicio",
      "favoritos"
     ]
    },
    {
     "t": "Formato numérico y de fechas",
     "def": "Separador decimal, de miles y formato de fecha empleados en las vistas y en las exportaciones.",
     "construye": "Convención institucional",
     "fuente": "Norma de presentación",
     "carga": "Vista Configuración",
     "responsable": "U01 PLATAFORMA",
     "formato": "—",
     "sinonimos": [
      "formato numérico",
      "fecha"
     ]
    }
   ]
  },
  {
   "id": "26-lecciones-aprendidas-y-mejora",
   "titulo": "26. Lecciones aprendidas y mejora continua",
   "terminos": [
    {
     "t": "Lección aprendida",
     "def": "Conocimiento obtenido de una experiencia del proyecto que debe servir para los siguientes. Se documenta con contexto, causa y recomendación.",
     "construye": "Cierre de fase o de proyecto",
     "fuente": "Acta de cierre y retrospectiva",
     "carga": "Vista Lecciones",
     "responsable": "Gerente de proyecto",
     "formato": "F15",
     "sinonimos": [
      "lecciones",
      "aprendizaje"
     ]
    },
    {
     "t": "Causa raíz de una lección",
     "def": "Origen real del problema, no su síntoma. Se determina con análisis de los cinco porqués o diagrama de causa-efecto.",
     "construye": "Análisis posterior al evento",
     "fuente": "Evidencia del proyecto",
     "carga": "Vista Lecciones",
     "responsable": "U01 PLATAFORMA",
     "formato": "F15",
     "sinonimos": [
      "causa raíz",
      "lección"
     ]
    },
    {
     "t": "Recomendación aplicable y proceso afectado",
     "def": "Acción concreta que se propone incorporar al método, y proceso de la PLATAFORMA al que impacta (E, D u O).",
     "construye": "Análisis de la lección",
     "fuente": "Registro de lecciones",
     "carga": "Vista Lecciones",
     "responsable": "U01 PLATAFORMA",
     "formato": "F15",
     "sinonimos": [
      "recomendación",
      "lección",
      "proceso"
     ]
    },
    {
     "t": "Reutilización de lecciones en nuevos proyectos",
     "def": "Consulta de lecciones previas al iniciar un proyecto, para no repetir errores documentados.",
     "construye": "Arranque de proyecto",
     "fuente": "Base de lecciones de la PLATAFORMA",
     "carga": "Vista Lecciones",
     "responsable": "Gerente de proyecto",
     "formato": "F15 · F03",
     "sinonimos": [
      "reutilización",
      "lección",
      "buenas prácticas"
     ]
    },
    {
     "t": "Validación de una lección",
     "def": "Revisión que confirma que la lección está bien formulada y es aplicable antes de incorporarla al estándar.",
     "construye": "Comité de métodos",
     "fuente": "Registro de lecciones",
     "carga": "Vista Lecciones",
     "responsable": "U01 PLATAFORMA",
     "formato": "F15",
     "sinonimos": [
      "validación",
      "lección"
     ]
    }
   ]
  }
 ]
};
