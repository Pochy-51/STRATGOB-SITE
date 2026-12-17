/* ============================================================================
   ui_nucleo.js — Mejoras progresivas del núcleo (task-74).
   Plataforma PGE V6.1.

   Qué hace (siempre de forma aditiva; nunca altera datos ni contratos):
   1. Marca el documento para la capa CSS y anuncia la versión en
      window.APP_UI_NUCLEO.
   2. Tablas: les añade .un-table, las envuelve en un contenedor desplazable
      con nombre accesible y foco de teclado cuando desbordan.
   3. Filas de estado vacío/carga: marca las filas con una sola celda
      (colspan) para darles el aspecto de estado y no de dato.
   4. Espejos de encabezado: copia el texto de un campo dinámico (por ejemplo
      el h1 de la cabecera, que el shell oculta) al hero visible de la página.
   5. Onboarding: bloque [data-un-onboarding] descartable con memoria en
      localStorage y reinicio accesible desde configuración/tests.
   6. Reaplica lo anterior a tablas creadas después (MutationObserver).

   Sin dependencias, sin innerHTML de datos, sin manejadores en línea. Respeta
   prefers-reduced-motion (la animación es solo CSS).
   ========================================================================== */
(function () {
  'use strict';

  var VERSION = '1.0';
  var API = {
    version: VERSION,
    listo: false,
    tablas: 0,
    espejos: 0,
    onboarding: 0
  };
  var observador = null;
  var pendiente = false;

  /* ------------------------------------------------------------------------
     Textos propios de la capa de modernización. Las cadenas nuevas se pintan
     desde aquí (no quedan fijas en el HTML) para no romper el diccionario
     compartido de i18n: el producto sigue traduciendo ES/EN/FR/PT.
     ---------------------------------------------------------------------- */
  var TEXTOS = {
    es: {
      'inicio.eyebrow': 'Gobierno Oficina · Centro de gobierno',
      'onb.cerrar': 'Ocultar guía',
      'skip.contenido': 'Saltar al contenido',
      'onb.inicio.titulo': 'Primeros pasos en la PLATAFORMA',
      'onb.inicio.desc': 'Tres acciones para empezar a operar el portafolio desde hoy.',
      'onb.inicio.p1': 'Registra una solicitud',
      'onb.inicio.p1d': 'Toda iniciativa entra por el ingreso de demanda y queda trazada.',
      'onb.inicio.p2': 'Revisa tu bandeja',
      'onb.inicio.p2d': 'Compuertas, riesgos, issues y cambios que esperan tu decisión.',
      'onb.inicio.p3': 'Aprende los atajos',
      'onb.inicio.p3d': 'F1 abre la ayuda y Ctrl+K la búsqueda global.',
      'onb.trabajo.titulo': 'Tu día en la PLATAFORMA',
      'onb.trabajo.desc': 'Lo que necesita tu decisión está en esta bandeja.',
      'onb.trabajo.p1': 'Filtra por tipo',
      'onb.trabajo.p1d': 'Gobierno, riesgos, issues, cambios o beneficios.',
      'onb.trabajo.p2': 'Decide o delega',
      'onb.trabajo.p2d': 'Cada tarjeta abre el registro exacto para actuar.',
      'onb.trabajo.p3': 'Registra tus horas',
      'onb.trabajo.p3d': 'Timesheets captura y aprueba el tiempo del equipo.',
      'mi.eyebrow': 'Gobierno Oficina · Mi espacio de trabajo',
      'mi.asistente': 'Mi asistente',
      'mi.horas': 'Registrar horas',
      'mi.ayuda': 'Ayuda y atajos',
      'mi.horas.sub': 'Timesheets · captura y aprobación',
      'mi.asistente.sub': 'Preferencias y memoria del asistente',
      'mi.ayuda.sub': 'Guía rápida, glosario y atajos',
      'nav.portafolio': 'Volver al portafolio',
      'nav.compuestas': 'Compuertas',
      'nav.dependencias': 'Dependencias',
      'nav.disennador': 'Diseñador de compuertas',
      'nav.fuente': 'Ver fuente del dato',
      'nav.dashboard': 'Dashboard',
      'nav.solicitudes': 'Ingreso de solicitudes',
      'nav.optimizador': 'Optimizador de portafolio',
      'nav.escenarios': 'Escenarios comparables',
      'nav.proceso': 'Ver proceso completo',
      'nav.asistentes': 'Asistentes IA',
      'nav.formato': 'Registro de formato',
      'nav.ayuda': 'Ayuda y guía',
      'nav.config': 'Configuración',
      'hero.proyecto.eyebrow': 'Detalle del proyecto · Ficha y compuertas',
      'hero.portafolio.eyebrow': 'Portafolio de Proyectos · Priorización',
      'hero.gobernanza.eyebrow': 'Gobierno Oficina · Gobierno',
      'hero.vision.eyebrow': 'Monitoreo de procesos · Actividad en vivo',
      'hero.portal.eyebrow': 'Portal de Gobierno · Mapa de accesos',
      'hero.login.eyebrow': 'Acceso seguro · Uso interno',
      'hero.config.eyebrow': 'Administración · Preferencias del producto',
      'hero.ayuda.eyebrow': 'Centro de ayuda · Guía rápida',
      'hero.fuente.eyebrow': 'Trazabilidad · Origen del dato',
      'hero.registro.eyebrow': 'Formatos · Registro de interfaz',
      'hero.datos.eyebrow': 'Datos · Capa PostgreSQL',
      'hero.idea.eyebrow': 'Ingreso de demanda · Detalle de solicitud',
      'hero.solicitud.eyebrow': 'Ingreso de demanda · Seguimiento',
      'hero.proceso.eyebrow': 'Monitor de procesos · Flujo en vivo',
      'hero.asistente.eyebrow': 'Asistente · Preferencias y memoria',
      'asistente.nav': 'Ir a la sección',
      'asistente.nav1': 'Quién eres',
      'asistente.nav2': 'Cómo te gusta trabajar',
      'asistente.nav3': 'Voz',
      'asistente.nav4': 'Privacidad y memoria',
      'asistente.nav5': 'Lo que recuerda de ti',
      'asistente.nav6': 'Uso y motor de IA',
      'datos.nav': 'Secciones de datos',
      'tabla.region': 'Contenedor con desplazamiento horizontal.',
      'tabla.titulo': 'Tabla de datos.',
      'tabla.nombre': 'Tabla: '
    },
    en: {
      'inicio.eyebrow': 'Project Office · Governance hub',
      'onb.cerrar': 'Hide guide',
      'skip.contenido': 'Skip to content',
      'onb.inicio.titulo': 'First steps in the PLATAFORMA',
      'onb.inicio.desc': 'Three actions to start operating the portfolio today.',
      'onb.inicio.p1': 'Register a request',
      'onb.inicio.p1d': 'Every initiative enters through demand intake and stays traceable.',
      'onb.inicio.p2': 'Check your inbox',
      'onb.inicio.p2d': 'Stage gates, risks, issues and changes awaiting your decision.',
      'onb.inicio.p3': 'Learn the shortcuts',
      'onb.inicio.p3d': 'F1 opens help and Ctrl+K the global search.',
      'onb.trabajo.titulo': 'Your day in the PLATAFORMA',
      'onb.trabajo.desc': 'Everything that needs your decision is in this inbox.',
      'onb.trabajo.p1': 'Filter by type',
      'onb.trabajo.p1d': 'Governance, risks, issues, changes or benefits.',
      'onb.trabajo.p2': 'Decide or delegate',
      'onb.trabajo.p2d': 'Each card opens the exact record to act on.',
      'onb.trabajo.p3': 'Log your hours',
      'onb.trabajo.p3d': 'Timesheets captures and approves team time.',
      'mi.eyebrow': 'Project Office · My workspace',
      'mi.asistente': 'My assistant',
      'mi.horas': 'Log hours',
      'mi.ayuda': 'Help and shortcuts',
      'mi.horas.sub': 'Timesheets · capture and approval',
      'mi.asistente.sub': 'Assistant preferences and memory',
      'mi.ayuda.sub': 'Quick guide, glossary and shortcuts',
      'nav.portafolio': 'Back to portfolio',
      'nav.compuestas': 'Stage gates',
      'nav.dependencias': 'Dependencies',
      'nav.disennador': 'Stage gate designer',
      'nav.fuente': 'View data source',
      'nav.dashboard': 'Dashboard',
      'nav.solicitudes': 'Request intake',
      'nav.optimizador': 'Portfolio optimizer',
      'nav.escenarios': 'Comparable scenarios',
      'nav.proceso': 'View full process',
      'nav.asistentes': 'AI assistants',
      'nav.formato': 'Format registry',
      'nav.ayuda': 'Help and guide',
      'nav.config': 'Settings',
      'hero.proyecto.eyebrow': 'Project detail · Profile and gates',
      'hero.portafolio.eyebrow': 'Portfolio and Finance · Prioritization',
      'hero.gobernanza.eyebrow': 'Project Office · Governance',
      'hero.vision.eyebrow': 'Process monitoring · Live activity',
      'hero.portal.eyebrow': 'Governance Portal · Access map',
      'hero.login.eyebrow': 'Secure sign-in · Internal use',
      'hero.config.eyebrow': 'Administration · Product preferences',
      'hero.ayuda.eyebrow': 'Help center · Quick guide',
      'hero.fuente.eyebrow': 'Traceability · Data origin',
      'hero.registro.eyebrow': 'Formats · Interface registry',
      'hero.datos.eyebrow': 'Data · PostgreSQL layer',
      'hero.idea.eyebrow': 'Demand intake · Request detail',
      'hero.solicitud.eyebrow': 'Demand intake · Tracking',
      'hero.proceso.eyebrow': 'Process monitor · Live flow',
      'hero.asistente.eyebrow': 'PLATAFORMA assistant · Preferences and memory',
      'asistente.nav': 'Go to section',
      'asistente.nav1': 'Who you are',
      'asistente.nav2': 'How you like to work',
      'asistente.nav3': 'Voice',
      'asistente.nav4': 'Privacy and memory',
      'asistente.nav5': 'What it remembers about you',
      'asistente.nav6': 'Usage and AI engine',
      'datos.nav': 'Data sections',
      'tabla.region': 'Horizontally scrollable container.',
      'tabla.titulo': 'Data table.',
      'tabla.nombre': 'Table: '
    },
    fr: {
      'inicio.eyebrow': 'Bureau de projets · Centre de gouvernance',
      'onb.cerrar': 'Masquer le guide',
      'skip.contenido': 'Aller au contenu',
      'onb.inicio.titulo': 'Premiers pas dans la PLATAFORMA',
      'onb.inicio.desc': 'Trois actions pour commencer à piloter le portefeuille dès aujourd’hui.',
      'onb.inicio.p1': 'Enregistrer une demande',
      'onb.inicio.p1d': 'Chaque initiative entre par la demande et reste traçable.',
      'onb.inicio.p2': 'Consulter votre boîte',
      'onb.inicio.p2d': 'Jalons, risques, incidents et changements en attente de votre décision.',
      'onb.inicio.p3': 'Apprendre les raccourcis',
      'onb.inicio.p3d': 'F1 ouvre l’aide et Ctrl+K la recherche globale.',
      'onb.trabajo.titulo': 'Votre journée dans la PLATAFORMA',
      'onb.trabajo.desc': 'Tout ce qui attend votre décision est dans cette boîte.',
      'onb.trabajo.p1': 'Filtrer par type',
      'onb.trabajo.p1d': 'Gouvernance, risques, incidents, changements ou bénéfices.',
      'onb.trabajo.p2': 'Décider ou déléguer',
      'onb.trabajo.p2d': 'Chaque carte ouvre l’enregistrement exact.',
      'onb.trabajo.p3': 'Enregistrer vos heures',
      'onb.trabajo.p3d': 'Timesheets saisit et approuve le temps de l’équipe.',
      'mi.eyebrow': 'Bureau de projets · Mon espace de travail',
      'mi.asistente': 'Mon assistant',
      'mi.horas': 'Enregistrer des heures',
      'mi.ayuda': 'Aide et raccourcis',
      'mi.horas.sub': 'Timesheets · saisie et approbation',
      'mi.asistente.sub': 'Préférences et mémoire de l’assistant',
      'mi.ayuda.sub': 'Guide rapide, glossaire et raccourcis',
      'nav.portafolio': 'Retour au portefeuille',
      'nav.compuestas': 'Jalons',
      'nav.dependencias': 'Dépendances',
      'nav.disennador': 'Concepteur de jalons',
      'nav.fuente': 'Voir la source',
      'nav.dashboard': 'Tableau de bord',
      'nav.solicitudes': 'Saisie des demandes',
      'nav.optimizador': 'Optimiseur de portefeuille',
      'nav.escenarios': 'Scénarios comparables',
      'nav.proceso': 'Voir le processus complet',
      'nav.asistentes': 'Assistants IA',
      'nav.formato': 'Registre des formats',
      'nav.ayuda': 'Aide et guide',
      'nav.config': 'Configuration',
      'hero.proyecto.eyebrow': 'Détail du projet · Fiche et jalons',
      'hero.portafolio.eyebrow': 'Portefeuille et Finances · Priorisation',
      'hero.gobernanza.eyebrow': 'Bureau de projets · Gouvernance',
      'hero.vision.eyebrow': 'Suivi des processus · Activité en direct',
      'hero.portal.eyebrow': 'Portail de gouvernance · Carte des accès',
      'hero.login.eyebrow': 'Accès sécurisé · Usage interne',
      'hero.config.eyebrow': 'Administration · Préférences du produit',
      'hero.ayuda.eyebrow': 'Centre d’aide · Guide rapide',
      'hero.fuente.eyebrow': 'Traçabilité · Origine de la donnée',
      'hero.registro.eyebrow': 'Formats · Registre d’interface',
      'hero.datos.eyebrow': 'Données · Couche PostgreSQL',
      'hero.idea.eyebrow': 'Saisie des demandes · Détail',
      'hero.solicitud.eyebrow': 'Saisie des demandes · Suivi',
      'hero.proceso.eyebrow': 'Moniteur de processus · Flux en direct',
      'hero.asistente.eyebrow': 'Assistant PLATAFORMA · Préférences et mémoire',
      'asistente.nav': 'Aller à la section',
      'asistente.nav1': 'Qui vous êtes',
      'asistente.nav2': 'Votre façon de travailler',
      'asistente.nav3': 'Voix',
      'asistente.nav4': 'Confidentialité et mémoire',
      'asistente.nav5': 'Ce qu’il retient de vous',
      'asistente.nav6': 'Usage et moteur IA',
      'datos.nav': 'Sections de données',
      'tabla.region': 'Conteneur à défilement horizontal.',
      'tabla.titulo': 'Tableau de données.',
      'tabla.nombre': 'Tableau : '
    },
    pt: {
      'inicio.eyebrow': 'Escritório de Projetos · Centro de governança',
      'onb.cerrar': 'Ocultar guia',
      'skip.contenido': 'Ir para o conteúdo',
      'onb.inicio.titulo': 'Primeiros passos na PLATAFORMA',
      'onb.inicio.desc': 'Três ações para começar a operar o portfólio hoje.',
      'onb.inicio.p1': 'Registre uma solicitação',
      'onb.inicio.p1d': 'Toda iniciativa entra pelo intake e permanece rastreável.',
      'onb.inicio.p2': 'Revise sua caixa',
      'onb.inicio.p2d': 'Portões, riscos, issues e mudanças aguardando sua decisão.',
      'onb.inicio.p3': 'Aprenda os atalhos',
      'onb.inicio.p3d': 'F1 abre a ajuda e Ctrl+K a busca global.',
      'onb.trabajo.titulo': 'Seu dia na PLATAFORMA',
      'onb.trabajo.desc': 'Tudo o que precisa da sua decisão está nesta caixa.',
      'onb.trabajo.p1': 'Filtre por tipo',
      'onb.trabajo.p1d': 'Governança, riscos, issues, mudanças ou benefícios.',
      'onb.trabajo.p2': 'Decida ou delegue',
      'onb.trabajo.p2d': 'Cada cartão abre o registro exato para agir.',
      'onb.trabajo.p3': 'Registre suas horas',
      'onb.trabajo.p3d': 'Timesheets captura e aprova o tempo da equipe.',
      'mi.eyebrow': 'Escritório de Projetos · Meu espaço de trabalho',
      'mi.asistente': 'Meu assistente',
      'mi.horas': 'Registrar horas',
      'mi.ayuda': 'Ajuda e atalhos',
      'mi.horas.sub': 'Timesheets · captura e aprovação',
      'mi.asistente.sub': 'Preferências e memória do assistente',
      'mi.ayuda.sub': 'Guia rápido, glossário e atalhos',
      'nav.portafolio': 'Voltar ao portfólio',
      'nav.compuestas': 'Portões',
      'nav.dependencias': 'Dependências',
      'nav.disennador': 'Projetista de portões',
      'nav.fuente': 'Ver fonte do dado',
      'nav.dashboard': 'Dashboard',
      'nav.solicitudes': 'Entrada de solicitações',
      'nav.optimizador': 'Otimizador de portfólio',
      'nav.escenarios': 'Cenários comparáveis',
      'nav.proceso': 'Ver processo completo',
      'nav.asistentes': 'Assistentes IA',
      'nav.formato': 'Registro de formato',
      'nav.ayuda': 'Ajuda e guia',
      'nav.config': 'Configuração',
      'hero.proyecto.eyebrow': 'Detalhe do projeto · Ficha e portões',
      'hero.portafolio.eyebrow': 'Portfólio e Finanças · Priorização',
      'hero.gobernanza.eyebrow': 'Escritório de Projetos · Governança',
      'hero.vision.eyebrow': 'Monitoramento de processos · Atividade ao vivo',
      'hero.portal.eyebrow': 'Portal de Governança · Mapa de acessos',
      'hero.login.eyebrow': 'Acesso seguro · Uso interno',
      'hero.config.eyebrow': 'Administração · Preferências do produto',
      'hero.ayuda.eyebrow': 'Central de ajuda · Guia rápido',
      'hero.fuente.eyebrow': 'Rastreabilidade · Origem do dado',
      'hero.registro.eyebrow': 'Formatos · Registro de interface',
      'hero.datos.eyebrow': 'Dados · Camada PostgreSQL',
      'hero.idea.eyebrow': 'Entrada de demanda · Detalhe da solicitação',
      'hero.solicitud.eyebrow': 'Entrada de demanda · Acompanhamento',
      'hero.proceso.eyebrow': 'Monitor de processos · Fluxo ao vivo',
      'hero.asistente.eyebrow': 'Assistente PLATAFORMA · Preferências e memória',
      'asistente.nav': 'Ir para a seção',
      'asistente.nav1': 'Quem você é',
      'asistente.nav2': 'Como prefere trabalhar',
      'asistente.nav3': 'Voz',
      'asistente.nav4': 'Privacidade e memória',
      'asistente.nav5': 'O que ele lembra de você',
      'asistente.nav6': 'Uso e motor de IA',
      'datos.nav': 'Seções de dados',
      'tabla.region': 'Contêiner com rolagem horizontal.',
      'tabla.titulo': 'Tabela de dados.',
      'tabla.nombre': 'Tabela: '
    }
  };

  function idioma() {
    try {
      if (window.APP_CFG && typeof window.APP_CFG.get === 'function') {
        return window.APP_CFG.get().idioma || 'es';
      }
      var guardado = window.localStorage.getItem('gestion_config');
      if (guardado) { return JSON.parse(guardado).idioma || 'es'; }
    } catch (e) { /* almacenamiento no disponible */ }
    return 'es';
  }

  function t(clave, respaldo) {
    var tabla = TEXTOS[idioma()] || TEXTOS.es;
    if (tabla && Object.prototype.hasOwnProperty.call(tabla, clave)) { return tabla[clave]; }
    if (TEXTOS.es && Object.prototype.hasOwnProperty.call(TEXTOS.es, clave)) { return TEXTOS.es[clave]; }
    return respaldo == null ? clave : respaldo;
  }

  function aplicarTextos() {
    Array.prototype.forEach.call($('[data-un-t]'), function (el) {
      var clave = el.getAttribute('data-un-t');
      if (!clave) { return; }
      var valor = t(clave, '');
      var atributo = el.getAttribute('data-un-t-attr');
      if (atributo) {
        el.setAttribute(atributo, valor);
      } else if (texto(el) !== valor) {
        el.textContent = valor;
      }
    });
  }

  function $(sel, raiz) { return (raiz || document).querySelectorAll(sel); }

  function texto(el) {
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  /* ---------------------------------------------------------- 2. tablas --- */
  function contenedorDesplazable(tabla) {
    var nodo = tabla.parentElement;
    var limite = 0;
    while (nodo && limite < 4) {
      if (nodo.matches('.scroll, .un-table-wrap, .matrix-scroll, [data-un-scroll]')) {
        return nodo;
      }
      nodo = nodo.parentElement;
      limite += 1;
    }
    return null;
  }

  function nombreDeTabla(tabla) {
    var cap = tabla.querySelector('caption');
    var nombre = texto(cap);
    if (nombre) { return nombre; }
    var caja = tabla.closest('section, .card, .un-card, [role="region"]') || tabla.parentElement;
    if (caja) {
      var h = caja.querySelector('h1, h2, h3, h4, h5, legend');
      if (texto(h)) { return texto(h); }
    }
    var ths = Array.prototype.map.call(
      tabla.querySelectorAll('thead th'), texto).filter(Boolean).slice(0, 3);
    return ths.length ? ths.join(' · ') : '';
  }

  function etiquetarRegion(wrap) {
    if (!wrap || wrap.getAttribute('data-un-label-auto') !== '1') { return; }
    var nombre = wrap.getAttribute('data-un-nombre') || '';
    var etiqueta = nombre
      ? t('tabla.nombre', 'Tabla: ') + nombre + '. ' + t('tabla.region', 'Contenedor con desplazamiento horizontal.')
      : t('tabla.titulo', 'Tabla de datos. ') + t('tabla.region', 'Contenedor con desplazamiento horizontal.');
    wrap.setAttribute('aria-label', etiqueta);
  }

  function etiquetarRegiones() {
    Array.prototype.forEach.call($('.un-table-wrap[data-un-label-auto="1"]'), etiquetarRegion);
  }

  function marcarFilasEstado(tabla) {
    Array.prototype.forEach.call(
      tabla.querySelectorAll('tbody tr'), function (fila) {
        var celdas = fila.querySelectorAll('td');
        if (celdas.length !== 1) { return; }
        if (!celdas[0].hasAttribute('colspan')) { return; }
        fila.classList.add('un-empty-row');
      });
  }

  function marcarAlcance(tabla) {
    Array.prototype.forEach.call(
      tabla.querySelectorAll('thead th'), function (th) {
        if (!th.hasAttribute('scope')) { th.setAttribute('scope', 'col'); }
      });
    Array.prototype.forEach.call(
      tabla.querySelectorAll('tbody th'), function (th) {
        if (!th.hasAttribute('scope')) { th.setAttribute('scope', 'row'); }
      });
  }

  /* Corrige el corrector de contraste compartido: en contadores de filtro
     (texto blanco sobre chip azul) fijaba negro con !important y dejaba el
     contraste en 2,27:1. Se retira esa fijación y manda la hoja de la página. */
  function corregirColoresFijos() {
    Array.prototype.forEach.call(
      $('.chip [data-a11y-color-fijo], .chips [data-a11y-color-fijo], ' +
        '.qb [data-a11y-color-fijo], .pill [data-a11y-color-fijo]'), function (el) {
        try {
          if (el.style && el.style.color) { el.style.removeProperty('color'); }
        } catch (e) { /* sin estilo en línea */ }
        el.removeAttribute('data-a11y-color-fijo');
      });
  }

  function marcarEstadosCarga() {
    Array.prototype.forEach.call(
      $('.loading, .load, .ux42-loading, [data-un-loading]'), function (caja) {
        if (caja.hasAttribute('role') || caja.getAttribute('aria-hidden') === 'true') { return; }
        caja.setAttribute('role', 'status');
        if (!caja.hasAttribute('aria-live')) { caja.setAttribute('aria-live', 'polite'); }
      });
  }

  function mejorarTabla(tabla) {
    if (!tabla || tabla.classList.contains('un-table')) { return; }
    if (tabla.hasAttribute('data-un-skip')) { return; }
    if (tabla.closest('[data-un-skip]')) { return; }
    tabla.classList.add('un-table');

    var wrap = contenedorDesplazable(tabla);
    if (wrap) {
      wrap.classList.add('un-table-wrap');
    } else {
      wrap = document.createElement('div');
      wrap.className = 'un-table-wrap';
      tabla.parentNode.insertBefore(wrap, tabla);
      wrap.appendChild(tabla);
    }
    if (!wrap.hasAttribute('tabindex') && !wrap.querySelector('a, button, input, select, textarea')) {
      wrap.setAttribute('tabindex', '0');
    }
    if (!wrap.hasAttribute('role')) { wrap.setAttribute('role', 'region'); }
    if (!wrap.hasAttribute('data-un-label-auto')) {
      wrap.setAttribute('data-un-label-auto', '1');
      wrap.setAttribute('data-un-nombre', nombreDeTabla(tabla) || '');
    }
    etiquetarRegion(wrap);
    marcarFilasEstado(tabla);
    marcarAlcance(tabla);

    function comprobarDesborde() {
      if (!wrap || !wrap.isConnected) { return; }
      var desborda = wrap.scrollWidth > wrap.clientWidth + 2;
      wrap.classList.toggle('is-overflow', desborda);
      wrap.setAttribute('data-un-overflow', desborda ? '1' : '0');
    }
    comprobarDesborde();
    if (window.ResizeObserver) {
      try { new ResizeObserver(comprobarDesborde).observe(wrap); } catch (e) { /* sin soporte */ }
    } else {
      window.addEventListener('resize', comprobarDesborde, { passive: true });
    }
    API.tablas += 1;
  }

  function mejorarTablas() {
    Array.prototype.forEach.call($('table'), function (tabla) {
      mejorarTabla(tabla);
      marcarAlcance(tabla);
    });
    marcarEstadosCarga();
  }

  /* ------------------------------------------- 4. espejos de encabezado --- */
  var fuentesEspejo = (typeof window.WeakSet === 'function') ? new WeakSet() : null;

  function conectarEspejos() {
    API.espejos = 0;
    var vistas = {};
    Array.prototype.forEach.call($('[data-un-espejo]'), function (destino) {
      var id = destino.getAttribute('data-un-espejo');
      if (!id || vistas[id]) { return; }
      var origen = document.getElementById(id);
      if (!origen) { return; }
      vistas[id] = true;
      API.espejos += 1;
      function sincronizar() {
        /* El destino puede haberse reetiquetado (h1 -> h2) al ordenar
           encabezados; se resuelve de nuevo por atributo en cada cambio. */
        var nuevoTexto = texto(origen);
        if (!nuevoTexto) { return; }
        Array.prototype.forEach.call(
          $('[data-un-espejo="' + id + '"]'), function (d) {
            if (texto(d) !== nuevoTexto) { d.textContent = nuevoTexto; }
          });
      }
      sincronizar();
      if (!window.MutationObserver) { return; }
      if (fuentesEspejo && fuentesEspejo.has(origen)) { return; }
      try {
        new MutationObserver(sincronizar).observe(origen, {
          childList: true, characterData: true, subtree: true
        });
        if (fuentesEspejo) { fuentesEspejo.add(origen); }
      } catch (e) { /* sin soporte */ }
    });
    API.espejosVistas = Object.keys(vistas).length;
  }

  /* ------------------------------------------------ 5. onboarding -------- */
  function claveOnboarding(caja) {
    var clave = caja.getAttribute('data-un-onboarding') || 'nucleo';
    return 'gestion_un_onboarding_' + clave.replace(/[^a-z0-9_-]/gi, '');
  }

  function cerrarOnboarding(caja, guardar) {
    caja.setAttribute('hidden', 'hidden');
    caja.classList.add('un-onboarding--oculto');
    if (guardar) {
      try { window.localStorage.setItem(claveOnboarding(caja), '1'); } catch (e) { /* privado */ }
    }
  }

  function conectarOnboarding() {
    Array.prototype.forEach.call($('[data-un-onboarding]'), function (caja) {
      if (caja.getAttribute('data-un-conectado') === '1') { return; }
      caja.setAttribute('data-un-conectado', '1');
      var guardado = false;
      try { guardado = window.localStorage.getItem(claveOnboarding(caja)) === '1'; } catch (e) { /* privado */ }
      if (guardado) { cerrarOnboarding(caja, false); return; }
      caja.removeAttribute('hidden');
      Array.prototype.forEach.call(
        caja.querySelectorAll('[data-un-onboarding-cerrar]'), function (btn) {
          btn.addEventListener('click', function () { cerrarOnboarding(caja, true); });
        });
      API.onboarding += 1;
    });
  }

  /* ---------------------------------------------------- arranque --------- */
  function observar() {
    if (!window.MutationObserver || observador) { return; }
    observador = new MutationObserver(function () {
      if (pendiente) { return; }
      pendiente = true;
      window.setTimeout(function () {
        pendiente = false;
        mejorarTablas();
        conectarEspejos();
        marcarEstadosCarga();
        corregirColoresFijos();
      }, 180);
    });
    try { observador.observe(document.body, { childList: true, subtree: true }); } catch (e) { /* sin soporte */ }
  }

  function iniciar() {
    document.documentElement.classList.add('un-nucleo');
    if (document.body && !document.body.classList.contains('un-page')) {
      document.body.classList.add('un-page');
    }
    aplicarTextos();
    marcarEstadosCarga();
    corregirColoresFijos();
    mejorarTablas();
    conectarEspejos();
    conectarOnboarding();
    observar();
    /* El cambio de idioma del producto repinta también los textos propios. */
    document.addEventListener('gestion:config', function () {
      aplicarTextos();
      etiquetarRegiones();
    });
    API.listo = true;
    window.APP_UI_NUCLEO = API;
    try {
      document.dispatchEvent(new CustomEvent('gestion:ui-nucleo', { detail: { version: VERSION } }));
    } catch (e) { /* navegador antiguo */ }
  }

  /* API de apoyo para pruebas y para configuración */
  API.reiniciarOnboarding = function (nombre) {
    try {
      if (nombre) {
        window.localStorage.removeItem('gestion_un_onboarding_' + nombre);
      } else {
        Object.keys(window.localStorage).forEach(function (k) {
          if (k.indexOf('gestion_un_onboarding_') === 0) { window.localStorage.removeItem(k); }
        });
      }
    } catch (e) { /* privado */ }
    Array.prototype.forEach.call($('[data-un-onboarding]'), function (caja) {
      caja.removeAttribute('data-un-conectado');
      caja.removeAttribute('hidden');
      caja.classList.remove('un-onboarding--oculto');
    });
    API.onboarding = 0;
    conectarOnboarding();
  };
  API.mejorarTablas = mejorarTablas;
  API.aplicarTextos = aplicarTextos;
  API.texto = t;
  window.APP_UI_NUCLEO = API;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  } else {
    iniciar();
  }
})();
