/* ============================================================================
   Manual de Usuario · Plataforma de Planificación y Gestión Estratégica
   Interacción y accesibilidad  ·  manual_busqueda.js
   ----------------------------------------------------------------------------
   Parte de manual.js: búsqueda local (sección 5) y lightbox accesible (sección 6).
   Requiere: assets/datos.js y assets/manual.js cargados antes que este archivo.
   Script clásico: define funciones y completa window.ManualUI; la inicialización
   la orquesta manual.js a través de window.ManualUI.iniciarExtra().
   ========================================================================== */
(function () {
  "use strict";

  var U = window.ManualUI;
  var util = U._interno.util;
  var $ = util.$, $$ = util.$$, el = util.el, url = util.url;
  var norm = util.norm, escapar = util.escapar, ICON = util.iconos;
  var M = window.MANUAL || {};
  var page = document.body.getAttribute("data-page") || "";

  /* Edición 1.1 · procesos y términos agregados */
  var NUEVOS = [{"tipo": "Proceso", "grupo": "Procesos", "t": "N01 · Motor financiero y control de costos", "meta": "A3 · Entrega predictiva · Gestión", "d": "TCO y CAPEX/OPEX plurianual, tarifas por rol con vigencia y moneda, conciliación ERP con umbrales 5 % / 15 %.", "href": "procesos_complementarios.html", "kw": "finanzas costos tarifas tco capex opex erp rentabilidad"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N02 · Diseño y operación de compuertas de decisión", "meta": "A4 · Estratégicos · Estrategia", "d": "Diseñador de etapas, quórum, delegación con vigencia, bandeja única, escalamiento y aprobación móvil/PWA.", "href": "procesos_complementarios.html", "kw": "compuertas quorum delegacion bandeja escalamiento pwa gate"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N03 · Capacidad, timesheets y forecast de recursos", "meta": "A10 · Estratégicos · Oficina", "d": "Forecast de capacidad, utilización real vs plan, HCM y aprobación de horas por lote.", "href": "procesos_complementarios.html", "kw": "capacidad timesheets forecast utilizacion hcm fte horas"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N04 · Medición y realización de beneficios", "meta": "A11 · Estratégicos · Estrategia", "d": "Medición automática 3/6/12, atribución del valor, reporte de no verificado y plan de recuperación.", "href": "procesos_complementarios.html", "kw": "beneficios medicion atribucion recuperacion verificado"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N05 · Riesgo cuantitativo de cartera", "meta": "A2 · Entrega predictiva · Gestión", "d": "Costo y beneficio en riesgo, VAN ajustado, correlaciones, tornado y Monte Carlo.", "href": "procesos_complementarios.html", "kw": "riesgo cuantitativo monte carlo tornado van correlacion"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N06 · Analítica predictiva y señales tempranas", "meta": "A14 · Operacionales · Oficina", "d": "Modelos de retraso, sobrecosto, proyecto zombi y demanda futura, con señales tempranas priorizadas.", "href": "procesos_complementarios.html", "kw": "analitica predictiva retraso sobrecosto zombi demanda senal"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N07 · Intake configurable y triaje asistido", "meta": "A5 · Estratégicos · Oficina", "d": "Agente configurable, similitud semántica y bandeja de triaje con decisión humana auditada.", "href": "procesos_complementarios.html", "kw": "intake triaje similitud duplicado agente ag-02"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N08 · Torre de control y gobierno de IA", "meta": "A6 · Operacionales · Oficina", "d": "Bitácora inmutable, controles, exportación de auditoría y kill switch del uso de IA.", "href": "procesos_complementarios.html", "kw": "ia torre bitacora kill switch auditoria gobierno"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N09 · Integraciones, identidad y conectores", "meta": "A12 · Operacionales · Gestión", "d": "Conectores bidireccionales con escritura aprobada y reversión; OIDC y TOTP preparados.", "href": "procesos_complementarios.html", "kw": "integraciones conectores oidc totp escritura reversion"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N10 · Firma digital y evidencia WORM", "meta": "A13 · Entrega predictiva · Oficina", "d": "Firma delegada, sellado de tiempo RFC 3161, verificación y libro de evidencias encadenado.", "href": "procesos_complementarios.html", "kw": "firma worm sello tiempo verificacion evidencia"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N11 · Colaboración multiusuario y multiproyecto", "meta": "A9 · Ágiles y digitales · Oficina", "d": "Conflictos mío/suyo/combinar, presencia, bloqueos con caducidad y panel multiproyecto.", "href": "procesos_complementarios.html", "kw": "colaboracion multiusuario conflicto presencia bloqueo multiproyecto"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N12 · Paquetes ejecutivos y reportes de portafolio", "meta": "A15 · Operacionales · Estrategia", "d": "Informe mensual de 8 páginas, board pack de 12 láminas y PPTX con controles de calidad.", "href": "procesos_complementarios.html", "kw": "reportes informe mensual board pack pptx comite"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "N13 · Métricas ágiles Jira/ADO", "meta": "B7 · Ágiles y digitales · Oficina", "d": "Tendencia, comparación y pronóstico de velocidad con fuentes Jira, Azure DevOps o demo.", "href": "procesos_complementarios.html", "kw": "agile jira azure devops velocidad throughput forecast tendencia"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "Optimizador de portafolio (A1)", "meta": "Capacidad complementaria", "d": "Frontera eficiente, restricciones, mandatorios y comparación de carteras.", "href": "procesos_complementarios.html", "kw": "optimizador portafolio frontera eficiente restricciones"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "Escenarios what-if (B3)", "meta": "Capacidad complementaria", "d": "Supuestos persistentes, comparación por indicador y actividad, y trazabilidad.", "href": "procesos_complementarios.html", "kw": "escenarios what-if comparacion indicador actividad"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "Planificación estratégica ampliada (B2)", "meta": "Capacidad complementaria", "d": "36 requisitos, trazabilidad objetivos a proyectos, sensibilidad y reporte con evidencia.", "href": "procesos_complementarios.html", "kw": "estrategia objetivos kpi trazabilidad requisitos"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "Catálogo de datos e importadores (B6)", "meta": "Capacidad complementaria", "d": "Linaje, staging y validación de importaciones de cronograma y estrategia.", "href": "procesos_complementarios.html", "kw": "datos linaje importadores staging importacion"}, {"tipo": "Proceso", "grupo": "Procesos", "t": "Asistente con RAG y citas (B5)", "meta": "Capacidad complementaria", "d": "Búsqueda documental con citas verificables y propuestas con aprobación humana.", "href": "procesos_complementarios.html", "kw": "asistente rag citas documentos propuestas"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Atribución de beneficio", "meta": "Glosario · edición 1.1", "d": "Reparto del valor realizado entre proyecto, otros proyectos del programa, operación y BI, y factores externos; el reparto debe sumar 100 %.", "href": "glosario.html#def-atribucion-de-beneficio", "kw": "beneficios atribucion reparto"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Bandeja de triaje", "meta": "Glosario · edición 1.1", "d": "Cola de propuestas de triaje del intake que esperan una decisión humana: aprobar, devolver, rechazar o vincular.", "href": "glosario.html#def-bandeja-de-triaje", "kw": "intake triaje propuesta"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Bandeja única", "meta": "Glosario · edición 1.1", "d": "Cola consolidada de decisiones de compuerta pendientes, condiciones abiertas del F12 e ítems manuales de la PMO.", "href": "glosario.html#def-bandeja-unica", "kw": "compuertas aprobaciones bandeja"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Bitácora inmutable", "meta": "Glosario · edición 1.1", "d": "Registro de solo alta, encadenado con SHA-256, que prueba modelo, versión, insumo, salida y aprobador de cada uso de IA.", "href": "glosario.html#def-bitacora-inmutable", "kw": "ia auditoria evidencia"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Bloqueo de entidad", "meta": "Glosario · edición 1.1", "d": "Reserva temporal de edición de un registro por un usuario, con caducidad, renovación y liberación forzada por rol.", "href": "glosario.html#def-bloqueo-de-entidad", "kw": "colaboracion edicion bloqueo"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Board pack", "meta": "Glosario · edición 1.1", "d": "Paquete de 12 láminas para el Comité con notas del presentador, controles de calidad y fuente y fecha por cifra.", "href": "glosario.html#def-board-pack", "kw": "reportes comite laminas"}, {"tipo": "Definición", "grupo": "Glosario", "t": "CAPEX", "meta": "Glosario · edición 1.1", "d": "Gasto de capital invertido en activos; se planifica por año en el TCO del proyecto.", "href": "glosario.html#def-capex", "kw": "finanzas capital inversion"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Cita documental", "meta": "Glosario · edición 1.1", "d": "Referencia verificable a documento, sección y fragmento que respalda una respuesta del asistente con RAG.", "href": "glosario.html#def-cita-documental", "kw": "asistente rag fuente"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Conflicto de edición", "meta": "Glosario · edición 1.1", "d": "Diferencia entre la revisión esperada y la vigente que obliga a resolver con mío, suyo o combinar.", "href": "glosario.html#def-conflicto-de-edicion", "kw": "colaboracion conflicto revision"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Conector bidireccional", "meta": "Glosario · edición 1.1", "d": "Integración que puede leer y escribir en un sistema externo, sujeta a propuesta, aprobación con segregación y reversión.", "href": "glosario.html#def-conector-bidireccional", "kw": "integraciones escritura conector"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Delegación", "meta": "Glosario · edición 1.1", "d": "Traspaso temporal de la facultad de aprobar o votar, con vigencia, compuertas cubiertas y motivo.", "href": "glosario.html#def-delegacion", "kw": "compuertas delegacion vigencia"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Demanda futura", "meta": "Glosario · edición 1.1", "d": "Esfuerzo y dinero previstos en los próximos meses según el trabajo restante y el pipeline del portafolio.", "href": "glosario.html#def-demanda-futura", "kw": "analitica prediccion demanda"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Escalamiento", "meta": "Glosario · edición 1.1", "d": "Avance automático de un ítem vencido al siguiente nivel de aprobación según su SLA, con bitácora.", "href": "glosario.html#def-escalamiento", "kw": "compuertas sla escalamiento"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Escritura controlada", "meta": "Glosario · edición 1.1", "d": "Cambio propuesto hacia un sistema externo que exige justificación, aprobación con segregación y compensación declarada.", "href": "glosario.html#def-escritura-controlada", "kw": "integraciones sincronizacion escritura"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Firma delegada", "meta": "Glosario · edición 1.1", "d": "Firma electrónica realizada por un proveedor autorizado sobre la huella SHA-256 del documento; el piloto la simula.", "href": "glosario.html#def-firma-delegada", "kw": "firma documento huella"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Forecast de capacidad", "meta": "Glosario · edición 1.1", "d": "Proyección de la oferta frente a la demanda de los próximos meses, con factor de adopción y semáforo de cobertura.", "href": "glosario.html#def-forecast-de-capacidad", "kw": "capacidad pronostico oferta"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Frontera eficiente", "meta": "Glosario · edición 1.1", "d": "Conjunto de carteras no dominadas que muestran el máximo valor alcanzable para cada nivel de presupuesto o capacidad.", "href": "glosario.html#def-frontera-eficiente", "kw": "portafolio optimizador valor"}, {"tipo": "Definición", "grupo": "Glosario", "t": "HCM", "meta": "Glosario · edición 1.1", "d": "Sistema de gestión del capital humano; provee la plantilla y las horas disponibles para el forecast de capacidad.", "href": "glosario.html#def-hcm", "kw": "capacidad personas plantilla"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Informe mensual", "meta": "Glosario · edición 1.1", "d": "Informe de portafolio de 8 páginas con fuente y fecha por cifra, paginado para imprimir o guardar en PDF.", "href": "glosario.html#def-informe-mensual", "kw": "reportes mensual portafolio"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Interruptor de emergencia", "meta": "Glosario · edición 1.1", "d": "Control que detiene el uso de IA ante una alerta y cuya reactivación también queda auditada (kill switch).", "href": "glosario.html#def-interruptor-de-emergencia", "kw": "ia control kill switch"}, {"tipo": "Definición", "grupo": "Glosario", "t": "MCP", "meta": "Glosario · edición 1.1", "d": "Model Context Protocol: contrato JSON-RPC 2.0 por el que agentes externos consultan datos del PMO en solo lectura.", "href": "glosario.html#def-mcp", "kw": "integracion agentes api"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Modo simulado", "meta": "Glosario · edición 1.1", "d": "Ejecución sin proveedor ni sistema externo real, declarada en la evidencia con valor probatorio nulo.", "href": "glosario.html#def-modo-simulado", "kw": "firma integraciones simulacion"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Monte Carlo", "meta": "Glosario · edición 1.1", "d": "Simulación de muchos escenarios con variables correlacionadas para estimar la distribución del resultado.", "href": "glosario.html#def-monte-carlo", "kw": "riesgo simulacion cartera"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Multiproyecto", "meta": "Glosario · edición 1.1", "d": "Gestión de varios proyectos con registro y panel agregados, presencia y bloqueos independientes.", "href": "glosario.html#def-multiproyecto", "kw": "colaboracion portafolio proyectos"}, {"tipo": "Definición", "grupo": "Glosario", "t": "OPEX", "meta": "Glosario · edición 1.1", "d": "Gasto operativo recurrente; se estima tras la ejecución y se infla en el horizonte del TCO.", "href": "glosario.html#def-opex", "kw": "finanzas operacion gasto"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Optimizador de portafolio", "meta": "Glosario · edición 1.1", "d": "Herramienta que selecciona carteras bajo topes de presupuesto, capacidad y riesgo mediante una heurística declarada.", "href": "glosario.html#def-optimizador-de-portafolio", "kw": "portafolio seleccion restricciones"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Plan de recuperación", "meta": "Glosario · edición 1.1", "d": "Plan automático PRB-#### con diagnóstico, causa probable, tres acciones con responsable y fecha, avance y escalamiento.", "href": "glosario.html#def-plan-de-recuperacion", "kw": "beneficios recuperacion acciones"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Presencia", "meta": "Glosario · edición 1.1", "d": "Señal de que otro usuario está trabajando en un proyecto, con latido y caducidad de cinco minutos.", "href": "glosario.html#def-presencia", "kw": "colaboracion usuarios avisos"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Proyecto zombi", "meta": "Glosario · edición 1.1", "d": "Proyecto que consume presupuesto sin entregar valor; se detecta con reglas de plazo, costo, beneficio y estancamiento.", "href": "glosario.html#def-proyecto-zombi", "kw": "analitica prediccion valor"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Quórum", "meta": "Glosario · edición 1.1", "d": "Número o porcentaje mínimo de aprobadores efectivos que debe votar para cerrar una decisión de compuerta.", "href": "glosario.html#def-quorum", "kw": "compuertas aprobadores votos"}, {"tipo": "Definición", "grupo": "Glosario", "t": "RAG", "meta": "Glosario · edición 1.1", "d": "Generación aumentada por recuperación: el asistente busca en documentos del PMO antes de responder y cita la fuente.", "href": "glosario.html#def-rag", "kw": "asistente documentos citas"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Reversión", "meta": "Glosario · edición 1.1", "d": "Compensación declarada que deshace una escritura controlada ya ejecutada.", "href": "glosario.html#def-reversion", "kw": "integraciones compensacion escritura"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Riesgo cuantitativo", "meta": "Glosario · edición 1.1", "d": "Capa que traduce el registro de riesgos a costo y beneficio esperados en dinero y probabilidad.", "href": "glosario.html#def-riesgo-cuantitativo", "kw": "riesgo cartera cuantitativo"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Sellado de tiempo", "meta": "Glosario · edición 1.1", "d": "Token de una autoridad de sellado (RFC 3161) que prueba que un documento existía en una fecha determinada.", "href": "glosario.html#def-sellado-de-tiempo", "kw": "firma tiempo sello"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Señal temprana", "meta": "Glosario · edición 1.1", "d": "Alerta priorizada que combina retraso, sobrecosto, riesgo de beneficio y estancamiento para actuar esta semana.", "href": "glosario.html#def-senal-temprana", "kw": "analitica alerta prediccion"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Similitud semántica", "meta": "Glosario · edición 1.1", "d": "Medida de parecido entre solicitudes que compara términos y contexto, no solo coincidencia literal de palabras.", "href": "glosario.html#def-similitud-semantica", "kw": "intake duplicado similitud"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Tarifa por rol", "meta": "Glosario · edición 1.1", "d": "Precio por hora de un rol, con moneda y vigencia; el costeo informa o bloquea las tarifas vencidas.", "href": "glosario.html#def-tarifa-por-rol", "kw": "finanzas costos roles moneda"}, {"tipo": "Definición", "grupo": "Glosario", "t": "TCO", "meta": "Glosario · edición 1.1", "d": "Costo total de propiedad en un horizonte: CAPEX más OPEX, en valor nominal y descontado.", "href": "glosario.html#def-tco", "kw": "finanzas costo total"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Tendencia ágil", "meta": "Glosario · edición 1.1", "d": "Dirección de la velocidad de un equipo estimada por regresión lineal, con umbral de ±2 % por sprint.", "href": "glosario.html#def-tendencia-agil", "kw": "agile velocidad metricas"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Throughput", "meta": "Glosario · edición 1.1", "d": "Cantidad de elementos completados por el equipo en un periodo.", "href": "glosario.html#def-throughput", "kw": "agile metricas equipo"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Timesheet", "meta": "Glosario · edición 1.1", "d": "Registro de horas por persona, proyecto y tarea, con envío y aprobación.", "href": "glosario.html#def-timesheet", "kw": "capacidad horas aprobacion"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Torre de control de IA", "meta": "Glosario · edición 1.1", "d": "Consola de gobierno que registra, controla y audita el uso de IA en la plataforma.", "href": "glosario.html#def-torre-de-control-de-ia", "kw": "ia gobierno auditoria"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Tornado", "meta": "Glosario · edición 1.1", "d": "Análisis de sensibilidad que ordena los drivers de riesgo por su impacto en el resultado.", "href": "glosario.html#def-tornado", "kw": "riesgo sensibilidad drivers"}, {"tipo": "Definición", "grupo": "Glosario", "t": "TOTP", "meta": "Glosario · edición 1.1", "d": "Código temporal de un solo uso (RFC 6238) usado como segundo factor de autenticación.", "href": "glosario.html#def-totp", "kw": "seguridad mfa autenticacion"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Utilización", "meta": "Glosario · edición 1.1", "d": "Porcentaje de la capacidad disponible efectivamente consumido por las horas capturadas.", "href": "glosario.html#def-utilizacion", "kw": "capacidad horas plan"}, {"tipo": "Definición", "grupo": "Glosario", "t": "Velocidad", "meta": "Glosario · edición 1.1", "d": "Puntos completados por el equipo en un sprint, base de las métricas ágiles.", "href": "glosario.html#def-velocidad", "kw": "agile sprint puntos"}];

  /* ------------------------------------------------------------ 5. Búsqueda */
  var indice = null;
  var seleccion = 0;
  var resultadosActuales = [];

  function construirIndice() {
    if (indice) return indice;
    var items = [];
    (M.procesos || []).forEach(function (p) {
      items.push({
        tipo: "Proceso",
        grupo: "Procesos",
        titulo: p.titulo,
        meta: "Proceso " + p.n + " · " + p.areaNombre,
        snippet: p.resumen || "",
        href: url(p.archivo),
        icono: "flow",
        texto: norm(p.titulo + " " + p.areaNombre + " " + (p.resumen || "") + " proceso " + p.n)
      });
    });
    (M.interfaces || []).forEach(function (i) {
      items.push({
        tipo: "Interfaz",
        grupo: "Interfaces",
        titulo: i.titulo,
        meta: i.grupo + " · " + i.ruta,
        snippet: i.proposito || "",
        href: url("interfaces.html") + "#" + i.ancla,
        icono: "grid",
        texto: norm(i.titulo + " " + i.grupo + " " + i.ruta + " " + (i.proposito || ""))
      });
    });
    (M.agentes || []).forEach(function (a) {
      items.push({
        tipo: "Asistente IA",
        grupo: "Asistentes IA",
        titulo: a.id + " · " + a.nombre,
        meta: (a.ambito || "") + " · autonomía: " + a.autonomia,
        snippet: a.def || "",
        href: url("asistentes.html") + "#" + a.id,
        icono: "bot",
        texto: norm(a.id + " " + a.nombre + " " + (a.def || "") + " " + (a.ambito || "") + " " + (a.produce || ""))
      });
    });
    (M.glosario || []).forEach(function (g) {
      items.push({
        tipo: "Definición",
        grupo: "Glosario",
        titulo: g.t,
        meta: "Glosario · aparece en " + g.procesos.length + " proceso(s)",
        snippet: g.d || "",
        href: url("glosario.html") + "#" + anclaTermino(g.t),
        icono: "book",
        texto: norm(g.t + " " + (g.d || ""))
      });
    });
    (M.maestro || []).forEach(function (g) {
      items.push({
        tipo: "Definición",
        grupo: "Glosario",
        titulo: g.t,
        meta: "Glosario maestro de siglas",
        snippet: g.d || "",
        href: url("glosario.html") + "#" + anclaTermino(g.t),
        icono: "book",
        texto: norm(g.t + " " + (g.d || "") + " sigla maestro")
      });
    });
    (M.catalogo || []).forEach(function (p) {
      if (p.nuevo) return; /* los 13 nuevos ya se indexan en NUEVOS */
      items.push({
        tipo: "Proceso del catálogo",
        grupo: "Catálogo de 50 procesos",
        titulo: p.code + " · " + p.nombre,
        meta: p.familia + " · " + p.pctAuto + "% IA · " + p.modo,
        snippet: p.descripcion || "",
        href: url("catalogo37.html") + "#" + p.code,
        icono: "flow",
        texto: norm(p.code + " " + p.nombre + " " + p.familia + " " + (p.descripcion || "") + " " + (p.agentes || []).join(" "))
      });
    });
    NUEVOS.forEach(function (n) {
      items.push({
        tipo: n.tipo,
        grupo: n.grupo,
        titulo: n.t,
        meta: n.meta,
        snippet: n.d || "",
        href: url(n.href),
        icono: n.grupo === "Glosario" ? "book" : "flow",
        texto: norm(n.t + " " + (n.d || "") + " " + (n.kw || ""))
      });
    });
    // Secciones de la página actual (h2/h3 con id) para navegación interna
    $$(".br-main h2[id], .br-main h3[id]").forEach(function (h) {
      items.push({
        tipo: "En esta página",
        grupo: "En esta página",
        titulo: h.textContent.replace(/#$/, "").trim(),
        meta: "Ir a la sección",
        snippet: "",
        href: "#" + h.id,
        icono: "doc",
        mismaPagina: true,
        texto: norm(h.textContent)
      });
    });
    indice = items;
    return items;
  }

  function anclaTermino(t) {
    return "def-" + norm(t).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  }

  /* Ancla las definiciones del glosario para que los resultados de búsqueda
     aterricen en el término exacto, aunque la página se haya generado sin id. */
  function anclarGlosario() {
    if (page !== "glosario") return;
    var dts = $$("dt");
    if (!dts.length) return;
    var porTexto = {};
    dts.forEach(function (dt) {
      var clave = norm(dt.textContent);
      if (clave && !porTexto[clave]) porTexto[clave] = dt;
    });
    (M.glosario || []).concat(M.maestro || []).forEach(function (g) {
      var dt = porTexto[norm(g.t)];
      if (dt && !dt.id) dt.id = anclaTermino(g.t);
    });
    dts.forEach(function (dt, i) { if (!dt.id) dt.id = "glosario-" + (i + 1); });
  }

  function buscar(consulta, limitePorGrupo) {
    var q = norm(consulta);
    if (!q || q.length < 2) return [];
    var palabras = q.split(" ").filter(Boolean);
    var puntuados = [];
    construirIndice().forEach(function (item) {
      var titulo = norm(item.titulo);
      var texto = item.texto;
      var score = 0;
      if (titulo === q) score += 140;
      if (titulo.indexOf(q) === 0) score += 90;
      if (titulo.indexOf(q) > 0) score += 60;
      var coincidencias = 0;
      palabras.forEach(function (w) {
        if (titulo.indexOf(w) >= 0) { score += 28; coincidencias++; }
        else if (texto.indexOf(w) >= 0) { score += 9; coincidencias++; }
      });
      if (coincidencias === palabras.length) score += 24;
      if (item.tipo === "Proceso") score += 4;
      if (score > 0) puntuados.push({ item: item, score: score });
    });
    puntuados.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.titulo.localeCompare(b.item.titulo, "es");
    });
    var porGrupo = {};
    var salida = [];
    puntuados.forEach(function (p) {
      var g = p.item.grupo;
      porGrupo[g] = (porGrupo[g] || 0) + 1;
      if (porGrupo[g] <= limitePorGrupo) salida.push(p);
    });
    return salida.slice(0, 26);
  }

  function resaltar(texto, consulta) {
    var palabras = norm(consulta).split(" ").filter(function (w) { return w.length > 1; });
    var seguro = escapar(texto);
    if (!palabras.length) return seguro;
    var patron = palabras.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|");
    try {
      return seguro.replace(new RegExp("(" + patron + ")", "gi"), "<mark>$1</mark>");
    } catch (e) { return seguro; }
  }

  function pintarResultados(consulta) {
    var caja = $("[data-search-results]");
    var estado = $("[data-search-status]");
    if (!caja) return;
    var res = buscar(consulta, 5);
    resultadosActuales = res;
    seleccion = 0;
    caja.innerHTML = "";
    if (!consulta || norm(consulta).length < 2) {
      caja.appendChild(el("div", { "class": "br-search__empty" },
        "Escriba al menos dos letras para buscar en procesos, interfaces, asistentes y definiciones."));
      if (estado) estado.textContent = "";
      return;
    }
    if (!res.length) {
      caja.appendChild(el("div", { "class": "br-search__empty" },
        "Sin resultados para «" + escapar(consulta) + "». Pruebe con otra palabra o consulte el glosario."));
      if (estado) estado.textContent = "Sin resultados";
      return;
    }
    var grupoActual = null;
    res.forEach(function (r, i) {
      if (r.item.grupo !== grupoActual) {
        grupoActual = r.item.grupo;
        caja.appendChild(el("div", { "class": "br-search__group-title" }, escapar(grupoActual)));
      }
      var a = el("a", {
        "class": "br-result",
        href: r.item.mismaPagina ? r.item.href : r.item.href,
        "data-idx": String(i),
        role: "option",
        "aria-selected": i === 0 ? "true" : "false"
      });
      a.appendChild(el("span", { "class": "br-result__icon" }, ICON[r.item.icono] || ICON.doc));
      var body = el("span", { "class": "br-result__body" });
      body.appendChild(el("span", { "class": "br-result__title" }, resaltar(r.item.titulo, consulta)));
      body.appendChild(el("span", { "class": "br-result__meta" }, escapar(r.item.tipo + " · " + r.item.meta)));
      if (r.item.snippet) body.appendChild(el("span", { "class": "br-result__snippet" }, escapar(r.item.snippet)));
      a.appendChild(body);
      caja.appendChild(a);
    });
    if (estado) estado.textContent = res.length + (res.length === 1 ? " resultado" : " resultados");
    var primero = caja.querySelector(".br-result");
    if (primero) primero.setAttribute("aria-selected", "true");
  }

  function moverSeleccion(delta) {
    if (!resultadosActuales.length) return;
    var nodos = $$(".br-result");
    if (!nodos.length) return;
    nodos[seleccion] && nodos[seleccion].setAttribute("aria-selected", "false");
    seleccion = (seleccion + delta + nodos.length) % nodos.length;
    var nodo = nodos[seleccion];
    nodo.setAttribute("aria-selected", "true");
    nodo.scrollIntoView({ block: "nearest" });
  }

  function abrirBusqueda(consultaInicial) {
    var dlg = $("[data-search]");
    if (!dlg) return;
    if (dlg.open) { var i0 = $("[data-search-input]"); if (i0) { i0.focus(); i0.select(); } return; }
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    var input = $("[data-search-input]");
    if (input) {
      input.value = consultaInicial || "";
      setTimeout(function () { input.focus(); }, 20);
      pintarResultados(input.value);
    }
  }
  function cerrarBusqueda() {
    var dlg = $("[data-search]");
    if (!dlg) return;
    if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open");
  }

  function iniciarBusqueda() {
    var dlg = $("[data-search]");
    if (!dlg) return;
    var input = $("[data-search-input]");
    var form = $("[data-search-form]");
    if (form) form.addEventListener("submit", function (e) {
      e.preventDefault();
      var primero = $(".br-result");
      if (primero) window.location.href = primero.getAttribute("href");
    });
    if (input) {
      input.addEventListener("input", function () { pintarResultados(input.value); });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          // En <input type="search"> el navegador consume Escape para limpiar el
          // campo; se cierra el diálogo de forma explícita.
          e.preventDefault();
          e.stopPropagation();
          cerrarBusqueda();
          return;
        }
        if (e.key === "ArrowDown") { e.preventDefault(); moverSeleccion(1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); moverSeleccion(-1); }
        else if (e.key === "Enter") {
          var activo = $$(".br-result")[seleccion];
          if (activo) { e.preventDefault(); window.location.href = activo.getAttribute("href"); }
        }
      });
    }
    $$("[data-search-open]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.preventDefault();
        abrirBusqueda("");
      });
    });
    var heroForm = $("[data-hero-search]");
    if (heroForm) heroForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var campo = $("[data-hero-input]");
      abrirBusqueda(campo ? campo.value : "");
    });
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg) cerrarBusqueda();
    });
    $$("[data-search-close]", dlg).forEach(function (b) { b.addEventListener("click", cerrarBusqueda); });
    // Delegación: los resultados se regeneran en cada búsqueda.
    var cajaResultados = $("[data-search-results]");
    if (cajaResultados) {
      cajaResultados.addEventListener("mousemove", function (e) {
        var a = e.target.closest && e.target.closest(".br-result");
        if (!a) return;
        var nodos = $$(".br-result", cajaResultados);
        if (nodos[seleccion] === a) return;
        nodos.forEach(function (n) { n.setAttribute("aria-selected", "false"); });
        a.setAttribute("aria-selected", "true");
        seleccion = nodos.indexOf(a);
      });
    }
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest(".br-result");
      if (a) cerrarBusqueda();
    });
  }

  /* ------------------------------------------------------------- 6. Lightbox */
  var lbItems = [];
  var lbIdx = 0;

  function recolectarLightbox() {
    lbItems = $$("[data-lb-src]").map(function (n) {
      return {
        src: n.getAttribute("data-lb-src"),
        title: n.getAttribute("data-lb-title") || "",
        cap: n.getAttribute("data-lb-cap") || "",
        alt: (n.querySelector("img") || {}).alt || ""
      };
    });
  }
  function abrirLightbox(idx) {
    var dlg = $("[data-lightbox]");
    if (!dlg || !lbItems.length) return;
    lbIdx = (idx + lbItems.length) % lbItems.length;
    var item = lbItems[lbIdx];
    var img = $("[data-lb-img]", dlg);
    var titulo = $("[data-lb-title]", dlg);
    var cap = $("[data-lb-cap]", dlg);
    var contador = $("[data-lb-count]", dlg);
    var enlace = $("[data-lb-open]", dlg);
    if (img) { img.src = item.src; img.alt = item.alt || item.title; }
    if (titulo) titulo.textContent = item.title;
    if (cap) { cap.textContent = item.cap; cap.hidden = !item.cap; }
    if (contador) contador.textContent = (lbIdx + 1) + " / " + lbItems.length;
    if (enlace) enlace.setAttribute("href", item.src);
    if (typeof dlg.showModal === "function") { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute("open", "");
    var cerrar = $("[data-lb-close]", dlg);
    if (cerrar) setTimeout(function () { cerrar.focus(); }, 20);
  }
  function cerrarLightbox() {
    var dlg = $("[data-lightbox]");
    if (!dlg) return;
    if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open");
    var img = $("[data-lb-img]", dlg);
    if (img) img.removeAttribute("src");
  }
  function iniciarLightbox() {
    var dlg = $("[data-lightbox]");
    if (!dlg) return;
    recolectarLightbox();
    $$("[data-lb-src]").forEach(function (nodo, i) {
      nodo.addEventListener("click", function (e) {
        e.preventDefault();
        abrirLightbox(i);
      });
    });
    $$("[data-lb-close]", dlg).forEach(function (b) { b.addEventListener("click", cerrarLightbox); });
    var ant = $("[data-lb-prev]", dlg);
    var sig = $("[data-lb-next]", dlg);
    if (ant) ant.addEventListener("click", function () { abrirLightbox(lbIdx - 1); });
    if (sig) sig.addEventListener("click", function () { abrirLightbox(lbIdx + 1); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) cerrarLightbox(); });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); abrirLightbox(lbIdx - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); abrirLightbox(lbIdx + 1); }
      else if (e.key === "Escape") { e.preventDefault(); cerrarLightbox(); }
    });
  }


  // Funciones de la API pública y ganchos internos que usan los demás scripts.
  U.abrirBusqueda = abrirBusqueda;
  U.cerrarBusqueda = cerrarBusqueda;
  U.abrirLightbox = abrirLightbox;
  U.buscar = buscar;
  U._interno.iniciarBusqueda = iniciarBusqueda;
  U._interno.iniciarLightbox = iniciarLightbox;
  U._interno.anclarGlosario = anclarGlosario;
})();
