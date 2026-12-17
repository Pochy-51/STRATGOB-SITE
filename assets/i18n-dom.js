/* ============================================================================
   i18n-dom.js — Motor de traducción de INTERFAZ para Plataforma PGE v6.1
   ----------------------------------------------------------------------------
   OBJETIVO
   Que el cambio de idioma (assets/config.js) aplique a TODA la interfaz de las
   23 vistas, dejando intacta LA INFORMACIÓN (nombres de proyecto, descripciones
   de riesgos, nombres de personas…).

   CÓMO SE DISTINGUE INTERFAZ DE DATO
   No se marca cada dato a mano: se traduce ÚNICAMENTE la cadena que coincide
   EXACTAMENTE con una clave del diccionario. Las etiquetas de interfaz están en
   el diccionario; los datos no, así que se quedan en español por omisión.
   Es un diccionario guiado por la interfaz, no por el contenido.

   GARANTÍAS
   - En español (es) el motor NO TOCA NI UN NODO: aplica()/restaurar() salen por
     el camino rápido sin leer ni escribir el DOM.
   - Vuelta a español sin recargar: los originales se guardan en WeakMap y en
     atributos data-i18n-orig.
   - No entra en <script>, <style>, <code>, <pre>, <textarea>, ni en [data-no-i18n]
     ni en elementos marcados contenteditable.
   - Los datos de usuario (valor de input/select) no se tocan.
   - Idempotente: aplicar dos veces no acumula cambios.

   B8 · IDIOMAS DEL PORTAFOLIO (V6.1)
   El diccionario cubre además las etiquetas de interfaz de las vistas del
   portafolio: portafolio, proyecto, beneficios (F11), dependencias (F18),
   gobernanza y compuertas (F12), matriz de gobierno, inicio, inicio_portal,
   proyectos del gestor, modelo de portafolio, escenarios de portafolio,
   escenarios what-if (B3), capacidad y habilidades, rentabilidad y métricas
   ágiles. Se traducen textos, placeholder, title y aria-label; los valores de
   datos (nombres de proyecto, personas, unidades, estados del modelo) siguen
   en español por diseño, que es el criterio de este motor.
   Los textos los verifica tests/verificar_b8_idiomas.py.

   API PÚBLICA — window.APP_I18N
     APP_I18N.aplicar()      Aplica el idioma actual (no-op si es 'es').
     APP_I18N.restaurar()    Devuelve todo el DOM al español original.
     APP_I18N.cadenas        Nº de claves del diccionario.
     APP_I18N.cubiertas      Nº de claves aplicables (idioma != es).
     APP_I18N.aplicadas      Nº de nodos traducidos en la última pasada.
     APP_I18N.idioma         Idioma actualmente aplicado.
     APP_I18N.traducir(s)    Traduce una cadena suelta (útil para pruebas).
     APP_I18N.auditar()      Lista de textos visibles aún sin traducir (para verificar).

   Se carga con <script src="assets/i18n-dom.js"></script> JUSTO DESPUÉS de
   assets/config.js. No bloquea: se aplica en DOMContentLoaded y en 'gestion:config'.
   ============================================================================ */
(function (window, document) {
  'use strict';

  if (window.APP_I18N) return;

  /* --------------------------------------------------------------------------
     1. DICCIONARIO
     Clave = cadena EXACTA en español tal como aparece en la interfaz.
     Valor = [inglés, francés, portugués].
     Solo interface. Lo que no esté aquí se considera dato y se deja igual.
     -------------------------------------------------------------------------- */
  var ORDEN = { en: 0, fr: 1, pt: 2 };

  /* O-3: el diccionario vive en i18n-diccionario.js y se carga solo si el
     idioma no es español. En español este archivo queda en ~22 KB. */
  var DICCIONARIO = window.APP_I18N_DICCIONARIO || {};

  /* Prefijos de plantillas interpoladas: "Curva S — {nombre de proyecto}".
     Se traduce el prefijo y se CONSERVA el sufijo tal cual (es dato). */
  var PREFIJOS = {
    " · 2 bloqueante(s)": [" · 2 blocker(s)", " · 2 blocage(s)", " · 2 bloqueio(s)"],
    " · Tecnologico": [" · Technological", " · Technologique", " · Tecnológico"],
    "Checklist de entregables — ": ["Deliverables checklist — ", "Liste de contrôle des livrables — ", "Checklist de entregáveis — "],
    "Compuerta actual: ": ["Current stage gate: ", "Jalon actuel : ", "Portão atual: "],
    "Costos y Valor Ganado — ": ["Costs and Earned Value — ", "Coûts et valeur acquise — ", "Custos e Valor Agregado — "],
    "Cronograma · ": ["Schedule · ", "Échéancier · ", "Cronograma · "],
    "Curva S — ": ["S-curve — ", "Courbe en S — ", "Curva S — "],
    "Desviación al corte: ": ["Deviation at cut-off: ", "Écart à l'arrêté : ", "Desvio no corte: "],
    "Días restantes: ": ["Days remaining: ", "Jours restants : ", "Dias restantes: "],
    "Editar el riesgo ": ["Edit risk ", "Modifier le risque ", "Editar o risco "],
    "Editar la RFC ": ["Edit RFC ", "Modifier la RFC ", "Editar a RFC "],
    "Gestionar de cerca (": ["Manage closely (", "Gérer de près (", "Gerenciar de perto ("],
    "Gestión Proyectos — ": ["Project Management — ", "Gestion de projets — ", "Gestão de Projetos — "],
    "Look-ahead y Kanban — ": ["Look-ahead and Kanban — ", "Look-ahead et Kanban — ", "Look-ahead e Kanban — "],
    "Monto del proyecto: ": ["Project amount: ", "Montant du projet : ", "Valor do projeto: "],
    "Proyecto CRO": ["Project CRO", "Projet CRO", "Projeto CRO"],
    "Proyecto PRY": ["Project PRY", "Projet PRY", "Projeto PRY"],
    "Recursos y carga de trabajo — ": ["Resources and workload — ", "Ressources et charge de travail — ", "Recursos e carga de trabalho — "],
    "Red de precedencias (PERT) — ": ["Precedence network (PERT) — ", "Réseau de précédences (PERT) — ", "Rede de precedências (PERT) — "],
    "Registrar una decisión de compuerta para ": ["Record a stage gate decision for ", "Enregistrer une décision de jalon pour ", "Registrar uma decisão de portão para "],
    "Reparto: Pendiente ": ["Split: Pending ", "Répartition : En attente ", "Distribuição: Pendente "],
    "Serie de ": ["Series of ", "Série de ", "Série de "],
    "Todas las fases (": ["All phases (", "Toutes les phases (", "Todas as fases ("],
    "Ver el detalle de la RFC ": ["View RFC details for ", "Voir le détail de la RFC ", "Ver o detalhe da RFC "],
    "Ver el detalle del issue ": ["View issue details for ", "Voir le détail de l'incident ", "Ver o detalhe do incidente "],
    "Versión preliminar": ["Draft version", "Version préliminaire", "Versão preliminar"],
    "actualiza · ": ["updates · ", "met à jour · ", "atualiza · "],
    "analiza · ": ["analyzes · ", "analyse · ", "analisa · "],
    "aprueba · ": ["approves · ", "approuve · ", "aprova · "],
    "escala · ": ["escalates · ", "escalade · ", "escala · "],
    "genera · ": ["generates · ", "génère · ", "gera · "],
    "notifica · ": ["notifies · ", "notifie · ", "notifica · "],
    "tareas visibles (": ["visible tasks (", "tâches visibles (", "tarefas visíveis ("],
    "valida · ": ["validates · ", "valide · ", "valida · "],
    "ver fuente →": ["view source →", "voir la source →", "ver fonte →"],
    "Proyecto activo: ": ["Active project: ", "Projet actif : ", "Projeto ativo: "]
  };

  /* Plantillas con dato embebido (matriz de riesgo, tooltip de compuertas).
     Se aplican SOLO cuando el resto de la cadena no coincide con el diccionario.
     Los grupos capturados son datos y se conservan verbatim. */
  var PLANTILLAS = [
    { re: new RegExp("^Probabilidad (\\d) · Impacto (\\d) · sin riesgos · nivel ([A-Za-z]+)$"), tr: ["Probability {0} · Impact {1} · no risks · level {2}", "Probabilité {0} · Impact {1} · aucun risque · niveau {2}", "Probabilidade {0} · Impacto {1} · sem riscos · nível {2}"] },
    { re: new RegExp("^Probabilidad (\\d) · Impacto (\\d) · (\\d+) riesgo\\(s\\) · nivel ([A-Za-z]+)$"), tr: ["Probability {0} · Impact {1} · {2} risk(s) · level {3}", "Probabilité {0} · Impact {1} · {2} risque(s) · niveau {3}", "Probabilidade {0} · Impacto {1} · {2} risco(s) · nível {3}"] },
    { re: new RegExp("^(\\d+) iniciativas? en (G\\d)$"), tr: ["{0} initiatives in {1}", "{0} initiatives dans {1}", "{0} iniciativas em {1}"] },
    { re: new RegExp("^CPI ([0-9.]+) por debajo del umbral ([0-9.]+): el costo real supera el valor ganado\\.$"), tr: ["CPI {0} below the {1} threshold: actual cost exceeds earned value.", "CPI {0} en dessous du seuil {1} : le coût réel dépasse la valeur acquise.", "CPI {0} abaixo do limite {1}: o custo real supera o valor agregado."] },
    { re: new RegExp("^SPI ([0-9.]+) por debajo del umbral ([0-9.]+): el avance fisico esta por debajo del plan\\.$"), tr: ["SPI {0} below the {1} threshold: physical progress is behind plan.", "SPI {0} en dessous du seuil {1} : l'avancement physique est en retard sur le plan.", "SPI {0} abaixo do limite {1}: o avanço físico está abaixo do plano."] },
    { re: new RegExp("^SPI ([0-9.]+) por debajo del umbral ([0-9.]+): el avance f[ií]sico est[aá] por debajo del plan\\.$"), tr: ["SPI {0} below the {1} threshold: physical progress is behind plan.", "SPI {0} en dessous du seuil {1} : l'avancement physique est en retard sur le plan.", "SPI {0} abaixo do limite {1}: o avanço físico está abaixo do plano."] },
    { re: new RegExp("^([0-9]+) proyectos? con indicadores EVM calculados\\.$"), tr: ["{0} projects with calculated EVM indicators.", "{0} projets avec indicateurs EVM calculés.", "{0} projetos com indicadores EVM calculados."] },
    { re: new RegExp("^([0-9]+) dependencias? analizadas? en ([0-9]+) proyectos?\\.$"), tr: ["{0} dependencies analyzed across {1} projects.", "{0} dépendances analysées dans {1} projets.", "{0} dependências analisadas em {1} projetos."] },
    { re: new RegExp("^([0-9]+) de ([0-9]+) dependencias$"), tr: ["{0} of {1} dependencies", "{0} dépendances sur {1}", "{0} de {1} dependências"] },
    { re: new RegExp("^([0-9]+) proyectos? en secuencia cr[ií]tica$"), tr: ["{0} projects in critical sequence", "{0} projets en séquence critique", "{0} projetos em sequência crítica"] },
    { re: new RegExp("^([0-9]+) bloqueantes? de compuerta$"), tr: ["{0} stage gate blocker(s)", "{0} blocage(s) de jalon", "{0} bloqueio(s) de portão"] },
    { re: new RegExp("^([0-9]+) iniciativas? ·$"), tr: ["{0} initiatives ·", "{0} initiatives ·", "{0} iniciativas ·"] },
    { re: new RegExp("^([0-9]+) perfiles ·$"), tr: ["{0} profiles ·", "{0} profils ·", "{0} perfis ·"] },
    { re: new RegExp("^([0-9]+) decisión\\(es\\)$"), tr: ["{0} decision(s)", "{0} décision(s)", "{0} decisão(ões)"] },
    { re: new RegExp("^([0-9]+) condición\\(es\\)$"), tr: ["{0} condition(s)", "{0} condition(s)", "{0} condição(ões)"] },
    { re: new RegExp("^([0-9]+)% Agente IA$"), tr: ["{0}% AI Agent", "{0} % agent IA", "{0}% Agente IA"] },
    { re: new RegExp("^S-curve — (.+)$"), tr: ["S-curve — {0}", "Courbe en S — {0}", "Curva S — {0}"] },
    { re: new RegExp("^([0-9]+) bloqueante\\(s\\)$"), tr: ["{0} blocker(s)", "{0} blocage(s)", "{0} bloqueio(s)"] },
    { re: new RegExp("^(PRY-[0-9]+) bloqueada en (G[0-9])$"), tr: ["{0} blocked at {1}", "{0} bloquée en {1}", "{0} bloqueada no {1}"] },
    { re: new RegExp("^(RSG-[0-9-]+) cr[ií]tico sin plan$"), tr: ["{0} critical without a plan", "{0} critique sans plan", "{0} crítico sem plano"] },
    { re: new RegExp("^(G[0-9]) · Caso de negocio$"), tr: ["{0} · Business case", "{0} · Business case", "{0} · Caso de negócio"] },
    /* B8 · contadores y cifras del portafolio que se pintan después del fetch */
    { re: new RegExp("^([0-9]+) seleccionados?$"), tr: ["{0} selected", "{0} sélectionnés", "{0} selecionados"] },
    { re: new RegExp("^Total: ([0-9]+) %$"), tr: ["Total: {0} %", "Total : {0} %", "Total: {0} %"] },
    { re: new RegExp("^([0-9]+) beneficio\\(s\\) · ([0-9]+) realizado\\(s\\)$"), tr: ["{0} benefit(s) · {1} delivered", "{0} bénéfice(s) · {1} réalisé(s)", "{0} benefício(s) · {1} realizado(s)"] },
    { re: new RegExp("^([0-9.,]+) medidos / ([0-9.,]+) vencidos$"), tr: ["{0} measured / {1} overdue", "{0} mesurés / {1} en retard", "{0} medidos / {1} vencidos"] },
    { re: new RegExp("^▣ Lote \\((\\d+)\\)$"), tr: ["▣ Batch ({0})", "▣ Lot ({0})", "▣ Lote ({0})"] },
    { re: new RegExp("^Presencia: (.+)$"), tr: ["Presence: {0}", "Présence : {0}", "Presença: {0}"] },
    { re: new RegExp("^Buenos días, (.+)$"), tr: ["Good morning, {0}", "Bonjour, {0}", "Bom dia, {0}"] },
    { re: new RegExp("^Buenas tardes, (.+)$"), tr: ["Good afternoon, {0}", "Bonjour, {0}", "Boa tarde, {0}"] },
    { re: new RegExp("^Buenas noches, (.+)$"), tr: ["Good evening, {0}", "Bonsoir, {0}", "Boa noite, {0}"] },
    { re: new RegExp("^([\\d.,]+) tareas visibles \\(([\\d.,]+)\\) · ([\\d.,]+) críticas$"), tr: ["{0} visible tasks ({1}) · {2} critical", "{0} tâches visibles ({1}) · {2} critiques", "{0} tarefas visíveis ({1}) · {2} críticas"] }
  ];

  /* --------------------------------------------------------------------------
     2. CONSTANTES Y ESTADO
     -------------------------------------------------------------------------- */
  var ATRIBUTOS = ['placeholder', 'title', 'aria-label', 'alt'];
  /* Contenedores cuyo CONTENIDO no se procesa. Ojo: sus ATRIBUTOS sí
     (un <textarea placeholder="…"> es interfaz; su value de usuario no). */
  var NO_ENTRAR = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
  /* Elementos con contenido de usuario que nunca deben tocarse */
  var NO_ATRIBUTOS = { SCRIPT: 1, STYLE: 1 };
  var MARCA = 'data-i18n-orig';          /* respaldo en el DOM (auditable) */
  var MARCA_ATTR = 'data-i18n-orig-attr';

  /* Mapas de idioma: clave -> traducción */
  var IDX = {
    en: Object.create(null),
    fr: Object.create(null),
    pt: Object.create(null)
  };
  var cadenas = 0;
  /* O-3: se reindexa al cargar el diccionario diferido. */
  function indexar() {
    cadenas = 0;
    for (var clave in DICCIONARIO) {
      if (!Object.prototype.hasOwnProperty.call(DICCIONARIO, clave)) continue;
      var v = DICCIONARIO[clave];
      if (!v || v.length !== 3) continue;
      IDX.en[clave] = v[0];
      IDX.fr[clave] = v[1];
      IDX.pt[clave] = v[2];
      cadenas++;
    }
    /* Los prefijos de plantilla también se indexan: así se resuelven con la
       misma búsqueda, y un prefijo nunca queda fuera del diccionario activo. */
    for (var pref in PREFIJOS) {
      if (!Object.prototype.hasOwnProperty.call(PREFIJOS, pref)) continue;
      var pv = PREFIJOS[pref];
      if (!pv || pv.length !== 3) continue;
      if (IDX.en[pref] === undefined) IDX.en[pref] = pv[0];
      if (IDX.fr[pref] === undefined) IDX.fr[pref] = pv[1];
      if (IDX.pt[pref] === undefined) IDX.pt[pref] = pv[2];
      cadenas++;
    }
  }
  indexar();

  /* Originales: WeakMap nodo -> texto original (la fuente de verdad para
     restaurar). El atributo data-i18n-orig es la copia visible/auditable. */
  var origTexto = new WeakMap();
  var origAtributo = new WeakMap();     /* elemento -> { attr: valorOriginal } */

  var idiomaAplicado = 'es';            /* idioma realmente aplicado al DOM */
  var aplicadas = 0;
  var observando = false;
  var debounceTimer = null;
  var pendientes = [];                  /* acciones acumuladas del observer */

  /* --------------------------------------------------------------------------
     3. UTILIDADES
     -------------------------------------------------------------------------- */
  function config() {
    try {
      if (window.APP_CFG && typeof window.APP_CFG.get === 'function') {
        return window.APP_CFG.get() || {};
      }
    } catch (e) { /* sin config: español */ }
    return {};
  }

  function idiomaActual() {
    var c = config();
    var id = String(c.idioma || 'es').toLowerCase();
    return (id === 'en' || id === 'fr' || id === 'pt') ? id : 'es';
  }

  function recortar(s) {
    return String(s == null ? '' : s).replace(/^\s+|\s+$/g, '');
  }

  /* Busca una clave en el diccionario del idioma. Devuelve null si no aplica. */
  function buscar(clave) {
    var mapa = IDX[idiomaAplicado];
    if (!mapa) return null;
    var r = mapa[clave];
    return (r === undefined) ? null : r;
  }

  /* Traduce una cadena suelta. No toca el DOM. */
  function traducirCadena(texto, idioma) {
    var previo = idiomaAplicado;
    if (idioma) {
      if (idioma === 'es') return texto;
      idiomaAplicado = idioma;
    }
    var out = _traducir(texto);
    idiomaAplicado = previo;
    return out;
  }

  function _traducir(texto) {
    if (!texto) return null;
    /* match exacto (el caso normal) */
    var exacto = buscar(texto);
    if (exacto !== null) return exacto;

    /* plantillas con dato al final: "Curva S — PRY-003" */
    for (var pref in PREFIJOS) {
      if (!Object.prototype.hasOwnProperty.call(PREFIJOS, pref)) continue;
      if (texto.length > pref.length && texto.indexOf(pref) === 0) {
        var tr = IDX[idiomaAplicado][pref];
        if (tr !== undefined) return tr + texto.slice(pref.length);
      }
    }

    /* plantillas con dato embebido (solo si no hubo match literal) */
    for (var i = 0; i < PLANTILLAS.length; i++) {
      var p = PLANTILLAS[i];
      var m = p.re.exec(texto);
      if (!m) continue;
      var tpl = p.tr[ORDEN[idiomaAplicado]];
      if (!tpl) continue;
      return tpl.replace(/\{(\d)\}/g, function (_, idx) {
        var g = m[Number(idx) + 1];
        return (g === undefined || g === null) ? '' : g;
      });
    }
    return null;
  }

  /* ¿Estamos en español? Entonces el motor debe ser inerte. */
  function inertes() {
    return idiomaActual() === 'es';
  }

  /* --------------------------------------------------------------------------
     4. RECORRIDO DEL DOM
     -------------------------------------------------------------------------- */
  function entrarEn(nodo) {
    var el = nodo.nodeType === 1 ? nodo : nodo.parentElement;
    while (el && el.nodeType === 1) {
      if (NO_ENTRAR[el.tagName]) return false;
      if (el.hasAttribute && el.hasAttribute('data-no-i18n')) return false;
      if (el.getAttribute && el.getAttribute('contenteditable') === 'true') return false;
      el = el.parentElement;
    }
    return true;
  }

  /* Traduce un nodo de texto. Devuelve true si lo modificó. */
  function procesarTexto(nodo) {
    var raw = nodo.nodeValue;
    if (raw === null || raw === undefined) return false;
    var limpio = recortar(raw);
    if (!limpio) return false;
    /* Evita tocar cadenas enormes o puramente numéricas rápido */
    if (limpio.length > 400) return false;

    var tr = _traducir(limpio);
    if (tr === null) return false;
    if (!entrarEn(nodo)) return false;

    /* Conserva los espacios de los extremos para no romper el maquetado */
    var izq = raw.match(/^\s*/)[0];
    var der = raw.match(/\s*$/)[0];
    var nuevo = izq + tr + der;

    if (nodo.nodeValue === nuevo) return false;   /* idempotente */
    if (!origTexto.has(nodo)) origTexto.set(nodo, raw);
    if (nodo.parentElement && !nodo.parentElement.hasAttribute(MARCA)) {
      try { nodo.parentElement.setAttribute(MARCA, limpio); } catch (e) {}
    }
    nodo.nodeValue = nuevo;
    return true;
  }

  /* Traduce los atributos de un elemento. */
  function procesarAtributos(el) {
    if (!el || el.nodeType !== 1) return 0;
    if (NO_ATRIBUTOS[el.tagName]) return 0;
    if (el.hasAttribute && el.hasAttribute('data-no-i18n')) return 0;

    var cambios = 0;
    for (var i = 0; i < ATRIBUTOS.length; i++) {
      var attr = ATRIBUTOS[i];
      if (!el.hasAttribute(attr)) continue;
      var original = el.getAttribute(attr);
      var limpio = recortar(original);
      if (!limpio) continue;
      var tr = _traducir(limpio);
      if (tr === null) continue;
      if (el.getAttribute(attr) === tr) continue;   /* idempotente */

      var mapa = origAtributo.get(el);
      if (!mapa) { mapa = {}; origAtributo.set(el, mapa); }
      /* Se memoriza la PRIMERA vez. La comprobación de idempotencia de arriba
         garantiza que, si el valor ya está traducido, no llegamos hasta aquí;
         así el original nunca se sobrescribe con una traducción. */
      if (mapa[attr] === undefined) mapa[attr] = original;
      try {
        el.setAttribute(MARCA_ATTR, JSON.stringify(mapa));
        el.setAttribute(attr, tr);
      } catch (e) {}
      cambios++;
    }
    return cambios;
  }

  /* Recorre un subárbol (o todo el documento) aplicando traducciones. */
  function recorrer(raiz) {
    if (!raiz) return 0;
    var total = 0;

    /* Atributos del propio nodo raíz */
    if (raiz.nodeType === 1) total += procesarAtributos(raiz);

    if (!document.createTreeWalker) return total;
    var walker = document.createTreeWalker(
      raiz,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      {
        acceptNode: function (n) {
          if (n.nodeType === 1) {
            if (n.hasAttribute && n.hasAttribute('data-no-i18n')) return NodeFilter.FILTER_REJECT;
            /* TEXTAREA/SCRIPT/STYLE: se acepta el ELEMENTO (para sus atributos
               de interfaz: placeholder, title, aria-label) pero NO su interior. */
            if (NO_ENTRAR[n.tagName]) {
              procesarAtributos(n);
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      },
      false
    );

    var n = walker.nextNode();
    while (n) {
      if (n.nodeType === 3) {
        if (procesarTexto(n)) total++;
      } else if (n.nodeType === 1) {
        total += procesarAtributos(n);
      }
      n = walker.nextNode();
    }
    return total;
  }

  /* --------------------------------------------------------------------------
     5. RESTAURAR (vuelta a español exacta)
     -------------------------------------------------------------------------- */
  function restaurarNodo(nodo) {
    var orig = origTexto.get(nodo);
    if (orig === undefined) return false;
    nodo.nodeValue = orig;
    origTexto['delete'](nodo);
    return true;
  }

  function restaurarAtributos(el) {
    var mapa = origAtributo.get(el);
    if (!mapa) return 0;
    var k = 0;
    for (var attr in mapa) {
      if (!Object.prototype.hasOwnProperty.call(mapa, attr)) continue;
      try {
        el.setAttribute(attr, mapa[attr]);
        k++;
      } catch (e) {}
    }
    origAtributo['delete'](el);
    try { el.removeAttribute(MARCA_ATTR); } catch (e) {}
    return k;
  }

  /* Restaura sin depender de listas: recorre el DOM buscando lo marcado.
     Es O(nodos) pero solo se ejecuta al volver a español. */
  function restaurar() {
    if (!document.body) return 0;
    var total = 0;
    var walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      null,
      false
    );
    var n = walker.nextNode();
    while (n) {
      if (n.nodeType === 3) {
        if (restaurarNodo(n)) total++;
      } else if (n.nodeType === 1) {
        total += restaurarAtributos(n);
        if (n.hasAttribute(MARCA)) { try { n.removeAttribute(MARCA); } catch (e) {} }
      }
      n = walker.nextNode();
    }
    /* Verificación final: cualquier atributo de respaldo huérfano */
    if (document.querySelectorAll) {
      var restos = document.querySelectorAll('[' + MARCA_ATTR + ']');
      for (var i = 0; i < restos.length; i++) {
        restaurarAtributos(restos[i]);
        total++;
      }
      var marcas = document.querySelectorAll('[' + MARCA + ']');
      for (var j = 0; j < marcas.length; j++) {
        try { marcas[j].removeAttribute(MARCA); } catch (e) {}
      }
    }
    aplicadas = 0;
    idiomaAplicado = 'es';
    return total;
  }

  /* --------------------------------------------------------------------------
     6. APLICAR
     -------------------------------------------------------------------------- */
  function aplicar() {
    var idioma = idiomaActual();

    /* GARANTÍA CLAVE: si ya estamos en español y no hay nada traducido, no se
       toca ni un nodo. Este es el camino normal de arranque en español. */
    if (inertes() && idiomaAplicado === 'es') {
      aplicadas = 0;
      return 0;
    }

    /* Cambio de idioma sin recargar: primero se restaura el español y luego se
       aplica el nuevo. Así no se acumulan traducciones sobre traducciones.
       Nota: volver A español también pasa por aquí (restaurar es lo correcto). */
    if (idiomaAplicado !== idioma) {
      if (idiomaAplicado !== 'es') restaurar();
      idiomaAplicado = idioma;
    }

    /* Tras restaurar, idiomaAplicado === 'es' y no hay nada que recorrer. */
    if (idioma === 'es') {
      aplicadas = 0;
      return 0;
    }

    if (!document.body) return 0;
    var n = recorrer(document.body);
    /* 'aplicadas' es acumulativa y se reinicia al cambiar de idioma o restaurar,
       para que las pasadas de refresco (que no encuentran novedades) no lo a 0. */
    aplicadas += n;
    return n;
  }

  /* --------------------------------------------------------------------------
     7. OBSERVADOR DE RENDER DINÁMICO
     Las vistas pintan tablas con innerHTML después del load. Se observan solo
     los nodos AÑADIDOS y se traduce únicamente lo que esté en el diccionario.
     -------------------------------------------------------------------------- */
  function encolar(nodos) {
    for (var i = 0; i < nodos.length; i++) pendientes.push(nodos[i]);
    if (debounceTimer) return;
    debounceTimer = window.setTimeout(function () {
      debounceTimer = null;
      var lote = pendientes;
      pendientes = [];
      if (inertes()) return;
      var idioma = idiomaActual();
      if (idiomaAplicado !== idioma) { aplicar(); return; }
      var k = 0;
      for (var j = 0; j < lote.length; j++) {
        var nodo = lote[j];
        if (!nodo || !nodo.isConnected) continue;      /* ya no está en el DOM */
        /* innerHTML sobre un elemento existente añade NODOS DE TEXTO, no
           elementos: el paseo de recorrer() no vería el texto y la etiqueta se
           quedaba en español (p. ej. el botón Pausar/Repetir de inicio). */
        if (nodo.nodeType === 3) {
          if (procesarTexto(nodo)) k++;
        } else {
          k += recorrer(nodo);
        }
      }
      if (k) aplicadas += k;
    }, 40);
  }

  function observar() {
    if (observando || !window.MutationObserver || !document.body) return;
    observando = true;
    var obs = new MutationObserver(function (registros) {
      if (inertes()) return;               /* en español no se procesa nada */
      var añadidos = [];
      var atributos = [];
      for (var i = 0; i < registros.length; i++) {
        var r = registros[i];
        /* Solo cambios de estructura: los de texto los generamos nosotros */
        if (r.type === 'childList' && r.addedNodes && r.addedNodes.length) {
          for (var j = 0; j < r.addedNodes.length; j++) {
            var n = r.addedNodes[j];
            if (n.nodeType === 3 || n.nodeType === 1) añadidos.push(n);
          }
        } else if (r.type === 'attributes' && r.attributeName &&
                   ATRIBUTOS.indexOf(r.attributeName) >= 0) {
          /* Las vistas también reescriben title/aria-label/placeholder después
             del load (botones que cambian de estado). Sin esto la etiqueta
             accesible se quedaba en español. procesarAtributos es idempotente,
             así que la escritura que hacemos aquí no vuelve a disparar cambios. */
          if (r.target && r.target.nodeType === 1) atributos.push(r.target);
        }
      }
      if (añadidos.length) encolar(añadidos);
      if (atributos.length) {
        var k = 0;
        for (var a = 0; a < atributos.length; a++) {
          if (!atributos[a].isConnected) continue;
          k += procesarAtributos(atributos[a]);
        }
        if (k) aplicadas += k;
      }
    });
    obs.observe(document.body, { childList: true, subtree: true,
                                 attributes: true, attributeFilter: ATRIBUTOS });
  }

  /* --------------------------------------------------------------------------
     8. CICLO DE VIDA E INTEGRACIÓN
     -------------------------------------------------------------------------- */
  function iniciar() {
    aplicar();
    observar();
    /* Segunda pasada: el shell (shell.js) monta el rail y la barra superior en
       DOMContentLoaded, después de este módulo. Una pasada corta recoge tanto
       ese primer render como los textos que las vistas pintan tras el fetch. */
    if (!inertes()) {
      window.setTimeout(function () { if (!inertes()) aplicar(); }, 120);
      window.setTimeout(function () { if (!inertes()) aplicar(); }, 900);
      window.addEventListener('load', function () {
        if (!inertes()) window.setTimeout(function () { if (!inertes()) aplicar(); }, 60);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  /* config.js emite 'gestion:config' al guardar/restablecer preferencias */
  document.addEventListener('gestion:config', function () {
    try { aplicar(); } catch (e) {}
  });
  /* Por si otra vista dispare el cambio por su cuenta */
  document.addEventListener('gestion:idioma', function () {
    try { aplicar(); } catch (e) {}
  });
  window.addEventListener('storage', function (e) {
    if (e && e.key === 'gestion_config') { try { aplicar(); } catch (err) {} }
  });

  /* --------------------------------------------------------------------------
     9. AUDITORÍA (herramienta de verificación, sin coste en español)
     Devuelve los textos visibles que NO tienen traducción en el idioma actual
     y que parecen interfaz (heurística por tipo de elemento). Sirve para
     reportar cobertura real, no declarada.
     -------------------------------------------------------------------------- */
  function auditar() {
    var idioma = idiomaActual();
    var previo = idiomaAplicado;
    idiomaAplicado = (idioma === 'es') ? 'es' : idioma;
    var restos = [];
    try {
      if (!document.body) return restos;
      var TAGS_UI = { TH: 1, LABEL: 1, BUTTON: 1, H1: 1, H2: 1, H3: 1, H4: 1, LEGEND: 1, SUMMARY: 1 };
      var PAT = /\b[A-Z]{2,5}-\d{3,}\b|\bPRY-\d+\b|\bU0\d\b|\d{4}-\d{2}-\d{2}/;
      function visible(el) {
        var e = el;
        while (e && e !== document.body) {
          if (e.nodeType === 1) {
            var st = window.getComputedStyle(e);
            if (st.display === 'none' || st.visibility === 'hidden') return false;
            if (e.hasAttribute && e.hasAttribute('data-no-i18n')) return false;
          }
          e = e.parentElement;
        }
        return true;
      }
      function anotar(txt, el, tipo) {
        var t = recortar(txt);
        if (!t || t.length < 2) return;
        if (PAT.test(t)) return;                       /* contiene un ID: dato */
        if (/^[\d\s.,%$+\-–—/()]+$/.test(t)) return;   /* solo números */
        if (_traducir(t) !== null) return;             /* ya traducido */
        if (!visible(el)) return;
        restos.push({ texto: t, tipo: tipo, tag: el.tagName });
      }
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
      var n = w.nextNode();
      while (n) {
        var p = n.parentElement;
        if (p && !NO_ENTRAR[p.tagName] && TAGS_UI[p.tagName]) anotar(n.nodeValue, p, 'texto');
        n = w.nextNode();
      }
      var listos = document.querySelectorAll('[placeholder],[title],[aria-label],[alt]');
      for (var i = 0; i < listos.length; i++) {
        var el = listos[i];
        for (var a = 0; a < ATRIBUTOS.length; a++) {
          if (el.hasAttribute(ATRIBUTOS[a])) anotar(el.getAttribute(ATRIBUTOS[a]), el, ATRIBUTOS[a]);
        }
      }
    } finally {
      idiomaAplicado = previo;
    }
    return restos;
  }


  /* --------------------------------------------------------------------------
     O-3 · Carga diferida del diccionario (solo idiomas distintos de español)
     -------------------------------------------------------------------------- */
  (function cargarDiccionario() {
    try {
      var idioma = idiomaActual();
      if (idioma === 'es') return;
      if (DICCIONARIO && Object.keys(DICCIONARIO).length) return;
      var propio = document.currentScript && document.currentScript.src;
      // Sirve tanto si el motor se carga solo como si va dentro de nucleo.js:
      // el diccionario vive siempre al lado, en la misma carpeta assets/.
      var base = propio ? propio.replace(/[^/]*$/, '') : 'assets/';
      var etiqueta = document.createElement('script');
      etiqueta.src = base + 'i18n-diccionario.js';
      etiqueta.onload = function () {
        DICCIONARIO = window.APP_I18N_DICCIONARIO || {};
        try { indexar(); } catch (e) { console.warn('i18n: no se pudo indexar', e); }
        try { aplicar(); } catch (e) { console.warn('i18n: no se pudo aplicar', e); }
      };
      etiqueta.onerror = function () { console.warn('i18n: diccionario no disponible'); };
      document.head.appendChild(etiqueta);
    } catch (e) {
      console.warn('i18n: carga diferida no disponible', e);
    }
  })();

  /* --------------------------------------------------------------------------
     10. API PÚBLICA
     -------------------------------------------------------------------------- */
  window.APP_I18N = {
    version: '6.1.0',
    /* Números requeridos por la tarea de verificación */
    get cadenas() { return cadenas; },
    get cubiertas() { return (idiomaActual() === 'es') ? 0 : cadenas; },
    get aplicadas() { return aplicadas; },
    get idioma() { return idiomaAplicado; },
    /* Funciones */
    aplicar: aplicar,
    restaurar: restaurar,
    traducir: traducirCadena,
    auditar: auditar,
    /* Introspección útil para el equipo */
    diccionario: function () { return DICCIONARIO; },
    claves: function () {
      var out = [];
      for (var k in DICCIONARIO) {
        if (Object.prototype.hasOwnProperty.call(DICCIONARIO, k)) out.push(k);
      }
      return out;
    }
  };

})(window, document);
