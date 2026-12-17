/* ============================================================================
   Preferencias del producto — Plataforma PGE v6.1
   Módulo compartido: idioma, formatos de fecha y número, tema y demás
   opciones. Se carga ANTES de shell.js en todas las vistas.

   Principio rector: EL COMPORTAMIENTO ACTUAL ES EL VALOR POR DEFECTO.
   Sin configuración guardada, todo se ve y se comporta exactamente como
   antes (español, dd/mm/aaaa, 1.234,56, tema claro).

   Uso desde cualquier interfaz:
     APP_CFG.fecha('2026-11-04')        -> según el formato elegido
     APP_CFG.numero(1234.5, 1)          -> según el formato elegido
     APP_CFG.moneda(3272200000)         -> RD$ 3.272,2 MM
     APP_CFG.t('nav.inicio')            -> etiqueta traducida
     APP_CFG.aplicar()                  -> aplica idioma y tema al documento
   ============================================================================ */
(function (window, document) {
  'use strict';
  if (window.APP_CFG) return;

  var CLAVE = 'gestion_config';

  /* ------------------------------------------------------------------
     VALORES POR DEFECTO = comportamiento actual del aplicativo
     ------------------------------------------------------------------ */
  var DEFECTOS = {
    idioma: 'es',              /* es | en | fr | pt */
    formatoFecha: 'dd/mm/aaaa',/* dd/mm/aaaa | aaaa-mm-dd | mm/dd/aaaa | dd-mmm-aaaa */
    formatoNumero: '1.234,56', /* 1.234,56 | 1,234.56 | 1 234,56 */
    moneda: 'RD$',             /* RD$ | USD | EUR */
    zonaHoraria: 'America/Santo_Domingo',
    tema: 'claro',             /* claro | oscuro */
    densidad: 'comoda',        /* comoda | compacta */
    rail: 'expandido',         /* expandido | colapsado */
    toasts: true,              /* mostrar avisos flotantes */
    decimales: 2
  };

  /* ------------------------------------------------------------------
     DICCIONARIO DE TRADUCCIONES
     Cubre el shell (grupos y vistas), la barra superior, el menú de
     usuario y las acciones más frecuentes. Lo que no esté traducido
     cae al español, que es el idioma del producto.
     ------------------------------------------------------------------ */
  var TEXTOS = {
    es: {
      'app.nombre': 'STRATGOB',
      'app.oficina': 'Centro Control Estrategia y Proyectos',
      'nav.principal': 'Principal', 'nav.portafolio': 'Portafolio',
      'nav.gobierno': 'Gobierno', 'nav.riesgo': 'Riesgo y cambio',
      'nav.control': 'Control', 'nav.sistema': 'Sistema',
      'nav.inicio': 'Inicio', 'nav.miTrabajo': 'Mi trabajo',
      'nav.asistente': 'Asistente (B5)',
      /* V6.1 (comunicaciones): etiqueta de la pantalla nueva del riel. */
      'nav.comunicaciones': 'Conversaciones: correo, Teams y calendario',
      'nav.catalogo': 'Catálogo', 'nav.priorizacion': 'Priorización',
      'nav.beneficios': 'Beneficios', 'nav.dependencias': 'Dependencias',
      /* A11 integración: enlaces del riel a las pestañas del bloque A11. */
      'nav.beneficiosMedicion': 'Medición A11',
      'nav.beneficiosNoVerificado': 'Beneficios no verificados',
      'nav.beneficiosRecuperacion': 'Recuperación de beneficios',
      'nav.compuertas': 'Compuertas', 'nav.matriz': 'Matriz de gobierno',
      'nav.reportes': 'Reportes', 'nav.paquetes': 'Paquetes ejecutivos', 'nav.lecciones': 'Actas y lecciones',
      'nav.cierreB2': 'Trazabilidad del plan',
      'nav.agileB7': 'Métricas ágiles (B7)',
      'nav.analitica': 'Analítica predictiva',
    'nav.cumplimiento': 'Cumplimiento regulatorio',
      'nav.optimizadorA1': 'Optimizador de portafolio (A1)',
      'nav.riesgoCuantitativo': 'Riesgo cuantitativo (A2)',
      /* V6.1 (task-68): claves de las interfaces de proceso que el riel de
         Gestión declara (A9, A10 y A3) y que antes caían al español. */
      'nav.colaboracion': 'Colaboración (A9)',
      'nav.timesheets': 'Timesheets y horas (A10)',
      'nav.capacidad': 'Capacidad y habilidades (A10)',
      'nav.rentabilidad': 'Rentabilidad (A3)',
      'nav.riesgos': 'Riesgos', 'nav.issues': 'Issues', 'nav.cambios': 'Cambios (RFC)',
      'nav.evm': 'EVM', 'nav.monitoreo': 'Monitoreo',
      'nav.stakeholders': 'Stakeholders', 'nav.demanda': 'Demanda (F01)', 'nav.formatos': 'Formatos (F02–F20)',
      'nav.demandaGrupo': 'Demanda e intake',
      'nav.demandaF01': 'Ingreso de solicitudes (F01)',
      'nav.demandaAgente': 'Panel del agente AG-02',
      'nav.demandaBandeja': 'Bandeja de triaje',
      'nav.trazabilidad': 'Trazabilidad', 'nav.usuarios': 'Usuarios',
      'nav.perfiles': 'Perfiles', 'nav.configuracion': 'Configuración',
      'nav.firmaWorm': 'Firma y WORM',
      'nav.integraciones': 'Integraciones',
      'nav.torreIA': 'Torre de control IA',
      'nav.admin': 'Administración',
      'top.buscar': 'Buscar…', 'top.ayuda': 'Ayuda', 'top.guardarVista': 'Guardar vista',
      'top.tema': 'Cambiar tema', 'top.salir': 'Cerrar sesión',
      'top.reiniciar': 'Reiniciar aplicativo', 'top.vistas': 'Vistas guardadas',
      'top.miTrabajo': 'Mi trabajo', 'top.permisos': 'Permisos',
      'top.usuarios': 'Usuarios', 'top.perfil': 'Mi perfil',
      'acc.guardar': 'Guardar', 'acc.enviar': 'Enviar', 'acc.cancelar': 'Cancelar',
      'acc.editar': 'Editar', 'acc.detalle': 'Detalle', 'acc.cerrar': 'Cerrar',
      'acc.exportar': 'Exportar', 'acc.limpiar': 'Limpiar', 'acc.aplicar': 'Aplicar',
      'acc.restablecer': 'Restablecer', 'acc.registrar': 'Registrar',
      'nav.proyectos': 'Proyectos',
      'nav.plantillas': 'Plantillas de cronograma',
      'nav.progreso': 'Seguimiento y avance',
      'nav.configCronograma': 'Configuración del cronograma',
      'nav.simulacion': 'Simulación e intercambio',
      'nav.calendario': 'Calendario del cronograma',
      'nav.uso': 'Uso de tareas y recursos',
      'nav.informes': 'Informes del cronograma',
      'nav.lineal': 'Cronograma lineal',
      'nav.edt': 'EDT gráfica',
      'nav.productividad': 'Productividad y metrajes',
      'nav.administracion': 'Administración del cronograma',
      'gestion.tabOficina': 'Gobierno Oficina',
      'gestion.tabGestion': 'Gestión Proyectos',
      'gestion.tabEstrategia': 'Planificación Estratégica',
      'gestion.tabOficinaCorta': 'Oficina',
      'gestion.tabGestionCorta': 'Gestión',
      'gestion.tabEstrategiaCorta': 'Estrategia',
      'gestion.area': 'Gestión Proyectos',
      'estrategia.area': 'Planificación Estratégica',
      'estrategia.grupoPlan': 'Plan estratégico',
      'estrategia.grupoIntegracion': 'Integración',
      'estrategia.mapa': 'Mapa estratégico',
      'estrategia.objetivos': 'Objetivos y OKR',
      'estrategia.iniciativas': 'Iniciativas',
      'estrategia.programas': 'Programas',
      'estrategia.conciliacion': 'Conciliación',
      'estrategia.alertas': 'Alertas',
      'estrategia.escenarios': 'Escenarios',
      'estrategia.seguimiento': 'Seguimiento',
      'estrategia.versiones': 'Versiones',
      'estrategia.decisiones': 'Decisiones',
      'estrategia.importar': 'Importar plan',
      'estrategia.gobernanza': 'Gobernanza'
    },
    en: {
      'app.nombre': 'STRATGOB',
      'app.oficina': 'Project Management Office',
      'nav.principal': 'Main', 'nav.portafolio': 'Portfolio',
      'nav.gobierno': 'Governance', 'nav.riesgo': 'Risk and change',
      'nav.control': 'Control', 'nav.sistema': 'System',
      'nav.inicio': 'Home', 'nav.miTrabajo': 'My work',
      'nav.asistente': 'PLATAFORMA Assistant (B5)',
      'nav.comunicaciones': 'Conversations: email, Teams and calendar',
      'nav.catalogo': 'Catalog', 'nav.priorizacion': 'Prioritization',
      'nav.beneficios': 'Benefits', 'nav.dependencias': 'Dependencies',
      /* A11 integración: enlaces del riel a las pestañas del bloque A11. */
      'nav.beneficiosMedicion': 'A11 measurement',
      'nav.beneficiosNoVerificado': 'Unverified benefits',
      'nav.beneficiosRecuperacion': 'Benefit recovery',
      'nav.compuertas': 'Stage gates', 'nav.matriz': 'Governance matrix',
      'nav.reportes': 'Reports', 'nav.paquetes': 'Executive packs', 'nav.lecciones': 'Minutes and lessons',
      'nav.cierreB2': 'Plan traceability',
      'nav.agileB7': 'Agile metrics (B7)',
      'nav.analitica': 'Predictive analytics',
    'nav.cumplimiento': 'Regulatory compliance',
      'nav.optimizadorA1': 'Portfolio optimizer (A1)',
      'nav.riesgoCuantitativo': 'Quantitative risk (A2)',
      'nav.colaboracion': 'Collaboration (A9)',
      'nav.timesheets': 'Timesheets and hours (A10)',
      'nav.capacidad': 'Capacity and skills (A10)',
      'nav.rentabilidad': 'Profitability (A3)',
      'nav.riesgos': 'Risks', 'nav.issues': 'Issues', 'nav.cambios': 'Changes (RFC)',
      'nav.evm': 'EVM', 'nav.monitoreo': 'Monitoring',
      'nav.stakeholders': 'Stakeholders', 'nav.demanda': 'Demand (F01)',
      'nav.demandaGrupo': 'Demand and intake',
      'nav.demandaF01': 'Request intake (F01)',
      'nav.demandaAgente': 'AG-02 agent panel',
      'nav.demandaBandeja': 'Triage inbox',
      'nav.trazabilidad': 'Traceability', 'nav.usuarios': 'Users',
      'nav.perfiles': 'Profiles', 'nav.configuracion': 'Settings',
      'nav.firmaWorm': 'Signature and WORM',
      'nav.integraciones': 'Integrations',
      'nav.torreIA': 'AI control tower',
      'nav.admin': 'Administration',
      'top.buscar': 'Search…', 'top.ayuda': 'Help', 'top.guardarVista': 'Save view',
      'top.tema': 'Toggle theme', 'top.salir': 'Sign out',
      'top.reiniciar': 'Restart demo', 'top.vistas': 'Saved views',
      'top.miTrabajo': 'My work', 'top.permisos': 'Permissions',
      'top.usuarios': 'Users', 'top.perfil': 'My profile',
      'acc.guardar': 'Save', 'acc.enviar': 'Submit', 'acc.cancelar': 'Cancel',
      'acc.editar': 'Edit', 'acc.detalle': 'Details', 'acc.cerrar': 'Close',
      'acc.exportar': 'Export', 'acc.limpiar': 'Clear', 'acc.aplicar': 'Apply',
      'acc.restablecer': 'Reset', 'acc.registrar': 'Register',
      'nav.proyectos': 'Projects',
      'nav.plantillas': 'Schedule templates',
      'nav.progreso': 'Tracking and progress',
      'nav.configCronograma': 'Schedule settings',
      'nav.simulacion': 'Simulation and exchange',
      'nav.calendario': 'Schedule calendar',
      'nav.uso': 'Task and resource usage',
      'nav.informes': 'Schedule reports',
      'nav.lineal': 'Linear schedule',
      'nav.edt': 'Graphical WBS',
      'nav.productividad': 'Productivity and quantities',
      'nav.administracion': 'Schedule administration',
      'gestion.tabOficina': 'Project Management Office',
      'gestion.tabGestion': 'Project Management',
      'gestion.tabEstrategia': 'Strategic Planning',
      'gestion.tabOficinaCorta': 'Office',
      'gestion.tabGestionCorta': 'Management',
      'gestion.tabEstrategiaCorta': 'Strategy',
      'gestion.area': 'Project Management',
      'estrategia.area': 'Strategic Planning',
      'estrategia.grupoPlan': 'Strategic plan',
      'estrategia.grupoIntegracion': 'Integration',
      'estrategia.mapa': 'Strategy map',
      'estrategia.objetivos': 'Objectives and OKRs',
      'estrategia.iniciativas': 'Initiatives',
      'estrategia.programas': 'Programs',
      'estrategia.conciliacion': 'Reconciliation',
      'estrategia.alertas': 'Alerts',
      'estrategia.escenarios': 'Scenarios',
      'estrategia.seguimiento': 'Tracking',
      'estrategia.versiones': 'Versions',
      'estrategia.decisiones': 'Decisions',
      'estrategia.importar': 'Import plan',
      'estrategia.gobernanza': 'Governance'
    },
    fr: {
      'app.nombre': 'STRATGOB',
      'app.oficina': 'Bureau de projets',
      'nav.principal': 'Principal', 'nav.portafolio': 'Portefeuille',
      'nav.gobierno': 'Gouvernance', 'nav.riesgo': 'Risque et changement',
      'nav.control': 'Contrôle', 'nav.sistema': 'Système',
      'nav.inicio': 'Accueil', 'nav.miTrabajo': 'Mon travail',
      'nav.asistente': 'Assistant PLATAFORMA (B5)',
      'nav.comunicaciones': 'Conversations : e-mail, Teams et calendrier',
      'nav.catalogo': 'Catalogue', 'nav.priorizacion': 'Priorisation',
      'nav.beneficios': 'Bénéfices', 'nav.dependencias': 'Dépendances',
      /* A11 integración: enlaces del riel a las pestañas del bloque A11. */
      'nav.beneficiosMedicion': 'Mesure A11',
      'nav.beneficiosNoVerificado': 'Bénéfices non vérifiés',
      'nav.beneficiosRecuperacion': 'Récupération des bénéfices',
      'nav.compuertas': 'Jalons', 'nav.matriz': 'Matrice de gouvernance',
      'nav.reportes': 'Rapports', 'nav.paquetes': 'Paquets exécutifs', 'nav.lecciones': 'Procès-verbaux et leçons',
      'nav.cierreB2': 'Traçabilité du plan',
      'nav.agileB7': 'Métriques agiles (B7)',
      'nav.analitica': 'Analytique prédictive',
    'nav.cumplimiento': 'Conformité réglementaire',
      'nav.optimizadorA1': 'Optimiseur de portefeuille (A1)',
      'nav.riesgoCuantitativo': 'Risque quantitatif (A2)',
      'nav.colaboracion': 'Collaboration (A9)',
      'nav.timesheets': 'Feuilles de temps et heures (A10)',
      'nav.capacidad': 'Capacité et compétences (A10)',
      'nav.rentabilidad': 'Rentabilité (A3)',
      'nav.riesgos': 'Risques', 'nav.issues': 'Incidents', 'nav.cambios': 'Changements (RFC)',
      'nav.evm': 'EVM', 'nav.monitoreo': 'Suivi',
      'nav.stakeholders': 'Parties prenantes', 'nav.demanda': 'Demande (F01)',
      'nav.demandaGrupo': 'Demande et intake',
      'nav.demandaF01': 'Saisie des demandes (F01)',
      'nav.demandaAgente': "Panneau de l'agent AG-02",
      'nav.demandaBandeja': 'Corbeille de triage',
      'nav.trazabilidad': 'Traçabilité', 'nav.usuarios': 'Utilisateurs',
      'nav.perfiles': 'Profils', 'nav.configuracion': 'Configuration',
      'nav.firmaWorm': 'Signature et WORM',
      'nav.integraciones': 'Intégrations',
      'nav.torreIA': 'Tour de contrôle IA',
      'nav.admin': 'Administration',
      'top.buscar': 'Rechercher…', 'top.ayuda': 'Aide', 'top.guardarVista': 'Enregistrer la vue',
      'top.tema': 'Changer de thème', 'top.salir': 'Se déconnecter',
      'top.reiniciar': 'Redémarrer la démo', 'top.vistas': 'Vues enregistrées',
      'top.miTrabajo': 'Mon travail', 'top.permisos': 'Autorisations',
      'top.usuarios': 'Utilisateurs', 'top.perfil': 'Mon profil',
      'acc.guardar': 'Enregistrer', 'acc.enviar': 'Envoyer', 'acc.cancelar': 'Annuler',
      'acc.editar': 'Modifier', 'acc.detalle': 'Détail', 'acc.cerrar': 'Fermer',
      'acc.exportar': 'Exporter', 'acc.limpiar': 'Effacer', 'acc.aplicar': 'Appliquer',
      'acc.restablecer': 'Réinitialiser', 'acc.registrar': 'Enregistrer',
      'nav.proyectos': 'Projets',
      'nav.plantillas': 'Modèles de planning',
      'nav.progreso': 'Suivi et avancement',
      'nav.configCronograma': 'Paramètres du planning',
      'nav.simulacion': 'Simulation et échange',
      'nav.calendario': 'Calendrier du planning',
      'nav.uso': 'Utilisation des tâches et ressources',
      'nav.informes': 'Rapports du planning',
      'nav.lineal': 'Planning linéaire',
      'nav.edt': 'WBS graphique',
      'nav.productividad': 'Productivité et métrages',
      'nav.administracion': 'Administration du planning',
      'gestion.tabOficina': 'Bureau de projets',
      'gestion.tabGestion': 'Gestion de projets',
      'gestion.tabEstrategia': 'Planification stratégique',
      'gestion.tabOficinaCorta': 'Bureau',
      'gestion.tabGestionCorta': 'Gestion',
      'gestion.tabEstrategiaCorta': 'Stratégie',
      'gestion.area': 'Gestion de projets',
      'estrategia.area': 'Planification stratégique',
      'estrategia.grupoPlan': 'Plan stratégique',
      'estrategia.grupoIntegracion': 'Intégration',
      'estrategia.mapa': 'Carte stratégique',
      'estrategia.objetivos': 'Objectifs et OKR',
      'estrategia.iniciativas': 'Initiatives',
      'estrategia.programas': 'Programmes',
      'estrategia.conciliacion': 'Rapprochement',
      'estrategia.alertas': 'Alertes',
      'estrategia.escenarios': 'Scénarios',
      'estrategia.seguimiento': 'Suivi',
      'estrategia.versiones': 'Versions',
      'estrategia.decisiones': 'Décisions',
      'estrategia.importar': 'Importer le plan',
      'estrategia.gobernanza': 'Gouvernance'
    },
    pt: {
      'app.nombre': 'STRATGOB',
      'app.oficina': 'Escritório de Projetos',
      'nav.principal': 'Principal', 'nav.portafolio': 'Portfólio',
      'nav.gobierno': 'Governança', 'nav.riesgo': 'Risco e mudança',
      'nav.control': 'Controle', 'nav.sistema': 'Sistema',
      'nav.inicio': 'Início', 'nav.miTrabajo': 'Meu trabalho',
      'nav.asistente': 'Assistente PLATAFORMA (B5)',
      'nav.comunicaciones': 'Conversas: e-mail, Teams e calendário',
      'nav.catalogo': 'Catálogo', 'nav.priorizacion': 'Priorização',
      'nav.beneficios': 'Benefícios', 'nav.dependencias': 'Dependências',
      /* A11 integración: enlaces del riel a las pestañas del bloque A11. */
      'nav.beneficiosMedicion': 'Medição A11',
      'nav.beneficiosNoVerificado': 'Benefícios não verificados',
      'nav.beneficiosRecuperacion': 'Recuperação de benefícios',
      'nav.compuertas': 'Portões', 'nav.matriz': 'Matriz de governança',
      'nav.reportes': 'Relatórios', 'nav.paquetes': 'Pacotes executivos', 'nav.lecciones': 'Atas e lições',
      'nav.cierreB2': 'Rastreabilidade do plano',
      'nav.agileB7': 'Métricas ágeis (B7)',
      'nav.analitica': 'Análise preditiva',
    'nav.cumplimiento': 'Conformidade regulatória',
      'nav.optimizadorA1': 'Otimizador de portfólio (A1)',
      'nav.riesgoCuantitativo': 'Risco quantitativo (A2)',
      'nav.colaboracion': 'Colaboração (A9)',
      'nav.timesheets': 'Timesheets e horas (A10)',
      'nav.capacidad': 'Capacidade e habilidades (A10)',
      'nav.rentabilidad': 'Rentabilidade (A3)',
      'nav.riesgos': 'Riscos', 'nav.issues': 'Problemas', 'nav.cambios': 'Mudanças (RFC)',
      'nav.evm': 'EVM', 'nav.monitoreo': 'Monitoramento',
      'nav.stakeholders': 'Partes interessadas', 'nav.demanda': 'Demanda (F01)',
      'nav.demandaGrupo': 'Demanda e intake',
      'nav.demandaF01': 'Entrada de solicitações (F01)',
      'nav.demandaAgente': 'Painel do agente AG-02',
      'nav.demandaBandeja': 'Caixa de triagem',
      'nav.trazabilidad': 'Rastreabilidade', 'nav.usuarios': 'Usuários',
      'nav.perfiles': 'Perfis', 'nav.configuracion': 'Configurações',
      'nav.firmaWorm': 'Assinatura e WORM',
      'nav.integraciones': 'Integrações',
      'nav.torreIA': 'Torre de controlo de IA',
      'nav.admin': 'Administração',
      'top.buscar': 'Buscar…', 'top.ayuda': 'Ajuda', 'top.guardarVista': 'Salvar visão',
      'top.tema': 'Alternar tema', 'top.salir': 'Sair',
      'top.reiniciar': 'Reiniciar aplicativo', 'top.vistas': 'Visões salvas',
      'top.miTrabajo': 'Meu trabalho', 'top.permisos': 'Permissões',
      'top.usuarios': 'Usuários', 'top.perfil': 'Meu perfil',
      'acc.guardar': 'Salvar', 'acc.enviar': 'Enviar', 'acc.cancelar': 'Cancelar',
      'acc.editar': 'Editar', 'acc.detalle': 'Detalhe', 'acc.cerrar': 'Fechar',
      'acc.exportar': 'Exportar', 'acc.limpiar': 'Limpar', 'acc.aplicar': 'Aplicar',
      'acc.restablecer': 'Restaurar', 'acc.registrar': 'Registrar',
      'nav.proyectos': 'Projetos',
      'nav.plantillas': 'Modelos de cronograma',
      'nav.progreso': 'Acompanhamento e avanço',
      'nav.configCronograma': 'Configuração do cronograma',
      'nav.simulacion': 'Simulação e intercâmbio',
      'nav.calendario': 'Calendário do cronograma',
      'nav.uso': 'Uso de tarefas e recursos',
      'nav.informes': 'Relatórios do cronograma',
      'nav.lineal': 'Cronograma linear',
      'nav.edt': 'EAP gráfica',
      'nav.productividad': 'Produtividade e metragens',
      'nav.administracion': 'Administração do cronograma',
      'gestion.tabOficina': 'Escritório de Projetos',
      'gestion.tabGestion': 'Gestão de Projetos',
      'gestion.tabEstrategia': 'Planejamento Estratégico',
      'gestion.tabOficinaCorta': 'Escritório',
      'gestion.tabGestionCorta': 'Gestão',
      'gestion.tabEstrategiaCorta': 'Estratégia',
      'gestion.area': 'Gestão de Projetos',
      'estrategia.area': 'Planejamento Estratégico',
      'estrategia.grupoPlan': 'Plano estratégico',
      'estrategia.grupoIntegracion': 'Integração',
      'estrategia.mapa': 'Mapa estratégico',
      'estrategia.objetivos': 'Objetivos e OKRs',
      'estrategia.iniciativas': 'Iniciativas',
      'estrategia.programas': 'Programas',
      'estrategia.conciliacion': 'Conciliação',
      'estrategia.alertas': 'Alertas',
      'estrategia.escenarios': 'Cenários',
      'estrategia.seguimiento': 'Acompanhamento',
      'estrategia.versiones': 'Versões',
      'estrategia.decisiones': 'Decisões',
      'estrategia.importar': 'Importar plano',
      'estrategia.gobernanza': 'Governança'
    }
  };

  /* Separadores de miles y decimales por formato numérico */
  var NUM_FORMATOS = {
    '1.234,56': { miles: '.', decimales: ',' },
    '1,234.56': { miles: ',', decimales: '.' },
    '1 234,56': { miles: ' ', decimales: ',' }
  };

  var NOMBRES_MES = {
    es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    fr: ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'],
    pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  };

  /* Locale para Intl según idioma */
  var LOCALES = { es: 'es-DO', en: 'en-US', fr: 'fr-FR', pt: 'pt-BR' };

  /* P1-12: si el usuario cambia SOLO el idioma, los formatos regionales se
     alinean con ese idioma (antes quedaban fijos en es-DO). Si la pantalla de
     configuración manda formatoNumero/formatoFecha explícitos, se respeta la
     elección del usuario. */
  var FORMATO_NUM_POR_IDIOMA = { es: '1.234,56', en: '1,234.56', fr: '1 234,56', pt: '1.234,56' };
  var FORMATO_FECHA_POR_IDIOMA = { es: 'dd/mm/aaaa', en: 'mm/dd/aaaa', fr: 'dd/mm/aaaa', pt: 'dd/mm/aaaa' };

  /* ------------------------------------------------------------------
     Estado
     ------------------------------------------------------------------ */
  var actual = {};
  var oyentes = [];

  function leer() {
    try {
      var bruto = window.localStorage.getItem(CLAVE);
      if (!bruto) return null;
      var obj = JSON.parse(bruto);
      return (obj && typeof obj === 'object') ? obj : null;
    } catch (e) { return null; }
  }

  function cargar() {
    var guardado = leer() || {};
    actual = {};
    for (var k in DEFECTOS) {
      if (Object.prototype.hasOwnProperty.call(DEFECTOS, k)) {
        actual[k] = (guardado[k] !== undefined && guardado[k] !== null)
          ? guardado[k] : DEFECTOS[k];
      }
    }
    /* Validación defensiva: valores desconocidos vuelven al defecto */
    if (!TEXTOS[actual.idioma]) actual.idioma = DEFECTOS.idioma;
    if (!NUM_FORMATOS[actual.formatoNumero]) actual.formatoNumero = DEFECTOS.formatoNumero;
    if (['dd/mm/aaaa', 'aaaa-mm-dd', 'mm/dd/aaaa', 'dd-mmm-aaaa'].indexOf(actual.formatoFecha) < 0) {
      actual.formatoFecha = DEFECTOS.formatoFecha;
    }
    return actual;
  }

  function guardar(cambios) {
    cargar();
    if (cambios) {
      for (var k in cambios) {
        if (Object.prototype.hasOwnProperty.call(cambios, k)) actual[k] = cambios[k];
      }
      var tiene = function (clave) {
        return Object.prototype.hasOwnProperty.call(cambios, clave);
      };
      if (cambios.idioma && FORMATO_NUM_POR_IDIOMA[cambios.idioma]) {
        if (!tiene('formatoNumero')) actual.formatoNumero = FORMATO_NUM_POR_IDIOMA[cambios.idioma];
        if (!tiene('formatoFecha')) actual.formatoFecha = FORMATO_FECHA_POR_IDIOMA[cambios.idioma];
      }
    }
    try { window.localStorage.setItem(CLAVE, JSON.stringify(actual)); } catch (e) {}
    aplicar();
    notificar();
    return actual;
  }

  function restablecer() {
    try { window.localStorage.removeItem(CLAVE); } catch (e) {}
    cargar();
    aplicar();
    notificar();
    return actual;
  }

  function notificar() {
    for (var i = 0; i < oyentes.length; i++) {
      try { oyentes[i](actual); } catch (e) {}
    }
    try {
      document.dispatchEvent(new CustomEvent('gestion:config', { detail: actual }));
    } catch (e) {}
  }

  function alCambiar(fn) {
    if (typeof fn === 'function') oyentes.push(fn);
  }

  /* ------------------------------------------------------------------
     Traducción
     ------------------------------------------------------------------ */
  function t(clave, porDefecto) {
    var idioma = actual.idioma || 'es';
    var dic = TEXTOS[idioma] || TEXTOS.es;
    if (dic && Object.prototype.hasOwnProperty.call(dic, clave)) return dic[clave];
    if (TEXTOS.es && Object.prototype.hasOwnProperty.call(TEXTOS.es, clave)) return TEXTOS.es[clave];
    return (porDefecto !== undefined) ? porDefecto : clave;
  }

  /* ------------------------------------------------------------------
     Formatos de fecha y número
     ------------------------------------------------------------------ */
  function aFecha(v) {
    if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
    if (!v) return null;
    var s = String(v).trim();
    /* ISO (aaaa-mm-dd) o ISO con hora */
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    /* dd/mm/aaaa o dd-mm-aaaa */
    m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(s);
    if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function dos(n) { return (n < 10 ? '0' : '') + n; }

  /** Formatea una fecha según la preferencia (por defecto dd/mm/aaaa). */
  function fecha(valor, opciones) {
    var d = aFecha(valor);
    if (!d) return '';
    var fmt = (opciones && opciones.formato) || actual.formatoFecha;
    var dia = dos(d.getDate());
    var mes = dos(d.getMonth() + 1);
    var anio = d.getFullYear();
    var mesNom = (NOMBRES_MES[actual.idioma] || NOMBRES_MES.es)[d.getMonth()];

    var txt;
    switch (fmt) {
      case 'aaaa-mm-dd': txt = anio + '-' + mes + '-' + dia; break;
      case 'mm/dd/aaaa': txt = mes + '/' + dia + '/' + anio; break;
      case 'dd-mmm-aaaa': txt = dia + '-' + mesNom + '-' + anio; break;
      case 'dd/mm/aaaa':
      default: txt = dia + '/' + mes + '/' + anio; break;
    }
    if (opciones && opciones.hora) {
      txt += ' ' + dos(d.getHours()) + ':' + dos(d.getMinutes());
    }
    return txt;
  }

  /** Formatea un número según la preferencia (por defecto 1.234,56). */
  function numero(valor, decimales) {
    var n = Number(valor);
    if (!isFinite(n)) return '—';
    var dec = (decimales === undefined || decimales === null)
      ? actual.decimales : decimales;
    var fmt = NUM_FORMATOS[actual.formatoNumero] || NUM_FORMATOS['1.234,56'];

    var negativo = n < 0;
    var abs = Math.abs(n);
    var fijo = abs.toFixed(dec);
    var partes = fijo.split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, fmt.miles);
    var cuerpo = partes[0] + (dec > 0 && partes[1] ? fmt.decimales + partes[1] : '');
    return (negativo ? '-' : '') + cuerpo;
  }

  /** Moneda con el símbolo elegido. Por defecto RD$ (como el producto). */
  function moneda(valor, decimales) {
    var simbolo = actual.moneda || 'RD$';
    var sep = (simbolo === 'USD') ? ' ' : ' ';
    return simbolo + sep + numero(valor, decimales);
  }

  /** Formato compacto en millones, coherente con el resto del producto. */
  function millones(valor, decimales) {
    var n = Number(valor);
    if (!isFinite(n)) return '—';
    /* Respeta la preferencia de decimales: la vista previa de configuración
       no debe mostrar «RD$ 4.000,0 MM» cuando el usuario eligió 2. */
    var dec = (decimales === undefined || decimales === null)
      ? actual.decimales : decimales;
    return moneda(n / 1000000, dec) + ' MM';
  }

  /* ------------------------------------------------------------------
     Aplicación al documento
     ------------------------------------------------------------------ */
  function aplicar() {
    var html = document.documentElement;
    if (!html) return;
    /* idioma del documento (accesibilidad y correctores) */
    html.setAttribute('lang', actual.idioma || 'es');
    try { html.setAttribute('data-idioma', actual.idioma || 'es'); } catch (e) {}

    var body = document.body;
    if (!body) return;

    /* tema: se respeta el que ya gestiona el shell (clase .dark en body) */
    if (actual.tema === 'oscuro') body.classList.add('dark');
    else body.classList.remove('dark');

    /* densidad */
    body.setAttribute('data-densidad', actual.densidad || 'comoda');
  }

  /* Carga inicial inmediata (sin esperar a DOMContentLoaded) */
  cargar();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', aplicar);
  } else {
    aplicar();
  }

  /* ------------------------------------------------------------------
     NOMBRE PARAMÉTRICO DEL PRODUCTO
     El nombre por defecto es el de config.js; el servidor puede cambiarlo
     con APP_APP_NAME o con gestion_cfg.parametro.nombre_aplicacion. Se aplica
     al riel, a los títulos y a cualquier [data-app-nombre].
     ------------------------------------------------------------------ */
  var MARCA = {nombre: 'STRATGOB', corto: 'STRATGOB'};
  function aplicarMarca(nombre) {
    if (!nombre) return;
    MARCA.nombre = String(nombre).trim();
    MARCA.corto = MARCA.nombre.length > 24 ? 'STRATGOB' : MARCA.nombre;
    TEXTOS.es['app.nombre'] = MARCA.nombre;
    document.documentElement.setAttribute('data-app-nombre', MARCA.nombre);
    var marca = document.querySelectorAll('.rb-n');
    for (var i = 0; i < marca.length; i++) marca[i].textContent = MARCA.corto;
    var rail = document.querySelector('.gestion-rail-brand');
    if (rail) rail.setAttribute('title', 'Inicio — ' + MARCA.nombre);
    var nodos = document.querySelectorAll('[data-app-nombre]');
    for (var j = 0; j < nodos.length; j++) {
      /* El propio <html> lleva el atributo como marca; nunca se le cambia el
         textContent o se destruiría todo el documento. */
      if (nodos[j] === document.documentElement || nodos[j] === document.body) continue;
      nodos[j].textContent = MARCA.nombre;
    }
  }
  window.APP_MARCA = {nombre: MARCA.nombre, corto: MARCA.corto, aplicar: aplicarMarca};

  /* ------------------------------------------------------------------
     IDENTIDAD VISUAL: logo, logotipo, eslogan y paleta.
     Un solo origen (/api/publico/identidad) aplica a todo el producto.
     ------------------------------------------------------------------ */
  function aplicarTipografiaLogin(tip) {
    if (!tip || typeof tip !== "object") return;
    var familias = {
      "Segoe UI": '"Segoe UI", Arial, sans-serif',
      "Arial": "Arial, Helvetica, sans-serif",
      "Georgia": 'Georgia, "Times New Roman", serif',
      "Times New Roman": '"Times New Roman", Times, serif',
      "Trebuchet MS": '"Trebuchet MS", Arial, sans-serif',
      "Verdana": "Verdana, Geneva, sans-serif",
      "Tahoma": "Tahoma, Geneva, sans-serif",
      "Courier New": '"Courier New", monospace'
    };
    var familia = familias[tip.familia] || familias["Segoe UI"];
    var medidas = {
      "login.titulo": tip.titulo || 22,
      "login.acceso": tip.titulo || 22,
      "login.lead": tip.texto || 14,
      "login.usuario": tip.etiqueta || 12,
      "login.clave": tip.etiqueta || 12,
      "login.piloto": tip.texto || 14,
      "login.entrar": tip.texto || 14
    };
    var nodos = document.querySelectorAll(".login-page [data-ini], .login-page #btnEntrar");
    for (var i = 0; i < nodos.length; i++) {
      nodos[i].style.fontFamily = familia;
      var clave = nodos[i].getAttribute("data-ini");
      var tam = medidas[clave] || tip.texto || 14;
      nodos[i].style.fontSize = tam + "px";
    }
  }

  function aplicarIdentidad(ident) {
    if (!ident || typeof ident !== 'object') return;
    if (ident.nombre) aplicarMarca(ident.nombre);
    var paleta = ident.paleta || {};
    var mapa = {
      primario: ['--ban-1', '--amp-1', '--mz-azul', '--ep-azul', '--b2-azul'],
      secundario: ['--ban-2', '--amp-2', '--mz-azul2', '--ep-azul2', '--b2-azul2'],
      acento: ['--ban-3', '--amp-3', '--mz-acento', '--ep-azul3', '--b2-azul3'],
      alerta: ['--ban-4', '--amp-4'],
      fondo: ['--bg', '--amp-bg', '--mz-fondo'],
      texto: ['--text', '--amp-text', '--mz-texto'],
      muted: ['--muted', '--amp-muted', '--mz-muted']
    };
    var raiz = document.documentElement;
    for (var clave in mapa) {
      var color = paleta[clave];
      if (!color || !/^#[0-9a-fA-F]{6}$/.test(color)) continue;
      for (var i = 0; i < mapa[clave].length; i++) {
        try { raiz.style.setProperty(mapa[clave][i], color); } catch (e) {}
      }
    }
    if (ident.logo) {
      var logos = document.querySelectorAll('.brand-logo img, .gestion-rail-brand img, img[data-logo]');
      for (var j = 0; j < logos.length; j++) logos[j].src = ident.logo;
    }
    if (ident.logotipo) {
      var logotipos = document.querySelectorAll('.brand-name, [data-logotipo]');
      for (var k = 0; k < logotipos.length; k++) logotipos[k].textContent = ident.logotipo;
    }
    if (ident.eslogan) {
      var esloganes = document.querySelectorAll('.brand h1, [data-eslogan]');
      for (var m = 0; m < esloganes.length; m++) esloganes[m].textContent = ident.eslogan;
    }
    if (ident.login_lead) {
      var leads = document.querySelectorAll('[data-ini="login.lead"]');
      for (var n = 0; n < leads.length; n++) leads[n].textContent = ident.login_lead;
    }
    aplicarTipografiaLogin(ident.tipografia);
    window.APP_IDENTIDAD = ident;
  }
  window.APP_IDENTIDAD_APLICAR = aplicarIdentidad;

  try {
    ((location.protocol === 'file:') ? Promise.resolve({ok: false}) : fetch('/api/publico/identidad', {credentials: 'same-origin'}))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok !== false && d.identidad) {
          aplicarIdentidad(d.identidad);
          setTimeout(function () { aplicarIdentidad(d.identidad); }, 700);
        }
      })
      .catch(function () {});
  } catch (e) {}

  try {
    ((location.protocol === 'file:') ? Promise.resolve({ok: false}) : fetch('/api/publico/resumen', {credentials: 'same-origin'}))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok !== false && d.nombre) {
          aplicarMarca(d.nombre);
          setTimeout(function () { aplicarMarca(d.nombre); }, 700);
        }
        if (d && d.ok !== false) {
          window.APP_PERMISOS = {cartera: d.puede_cartera === true};
          try {
            document.dispatchEvent(new CustomEvent('gestion:permisos', {detail: window.APP_PERMISOS}));
          } catch (e) {}
        }
      })
      .catch(function () {});
  } catch (e) {}

  /* ------------------------------------------------------------------
     CAPA GLOBAL DE DISEÑO Y ADOPCIÓN (V6.1 · task-73)
     ------------------------------------------------------------------
     `config.js` es el único recurso que cargan las 126 vistas del producto
     (incluidas administración, asistentes, manual y login). Por eso aquí se
     inyectan las dos piezas de la capa global:

       · assets/ux_moderna.css  → tokens, tarjetas, tabs, tablas, estados y
                                  microanimaciones comunes a todas las vistas.
       · assets/adopcion_ux.js  → banner de novedades, guía de primeros pasos,
                                  ayuda contextual y barra de progreso global.

     No se edita ningún HTML. La ruta se resuelve desde la URL real de este
     script, así funciona igual en /, /gestion/ y /manual/.

     CSP: solo se usan elementos <link> y <script> con src propio ('self');
     no hay scripts en línea ni eval, por lo que la política estricta del
     servidor los autoriza sin tocar sus huellas SHA-256.

     Idempotente: si otra vista o la propia capa ya los cargó (o si el
     producto se incrusta en un host que los aporta), no se duplican.
     ------------------------------------------------------------------ */
  var UX_CSS = 'ux_moderna.css';
  var UX_JS = 'adopcion_ux.js';

  /* Base de /assets/ deducida de la URL con la que se sirvió config.js. */
  function baseAssets() {
    var src = '';
    try {
      if (document.currentScript && document.currentScript.src) {
        src = document.currentScript.src;
      }
    } catch (e) { src = ''; }
    if (!src) {
      var etiquetas = document.getElementsByTagName('script');
      for (var i = etiquetas.length - 1; i >= 0; i--) {
        var s = etiquetas[i].src || '';
        // O-4: puede ser config.js o el núcleo donde viaja este módulo.
        if (/(\/config\.js|\/nucleo\.js)([?#].*)?$/.test(s)) { src = s; break; }
      }
    }
    if (!src) return '';
    // O-4: se descarta el nombre del archivo (config.js o nucleo.js) y se
    // conserva el directorio; así funciona suelto o dentro del núcleo.
    return src.replace(/[^\/]*$/, '');
  }

  function cargarCapaUX() {
    var base = baseAssets();
    if (!base) return null;
    var resultado = { base: base, css: false, js: false };
    try {
      if (!document.getElementById('gestionUxCss')) {
        var hoja = document.createElement('link');
        hoja.id = 'gestionUxCss';
        hoja.rel = 'stylesheet';
        hoja.href = base + UX_CSS;
        (document.head || document.documentElement).appendChild(hoja);
        resultado.css = true;
      }
    } catch (e) {}
    try {
      if (!window.APP_UX && !document.getElementById('gestionUxJs')) {
        var codigo = document.createElement('script');
        codigo.id = 'gestionUxJs';
        codigo.src = base + UX_JS;
        codigo.async = true;
        (document.head || document.documentElement).appendChild(codigo);
        resultado.js = true;
      }
    } catch (e) {}
    return resultado;
  }

  /* Carga inmediata: cuanto antes entre la hoja, menos salto visual. */
  var _uxCargada = cargarCapaUX();

  /* ------------------------------------------------------------------
     VIEWPORT UNIVERSAL (V6.1 · task-73, hallazgo H-01 de docs/159)
     ------------------------------------------------------------------
     Ocho vistas heredadas (portafolio, intake, proyecto, idea_detail,
     solicitud_detail, process_detail, inicio_portal y fuente) no declaran
     `<meta name="viewport">`, por lo que en un teléfono se renderizaban a
     ~980 px y el layout se veía minúsculo.

     config.js se ejecuta en el <head> de las 126 vistas, ANTES de que el
     navegador calcule el layout inicial, así que puede añadir la etiqueta
     sin editar ningún HTML. Si la página ya la declara no se toca nada
     (respeto por las pautas específicas de cada vista).

     Se expone el resultado en APP_CFG.viewportPuesto para las pruebas.
     ------------------------------------------------------------------ */
  function asegurarViewport() {
    try {
      if (document.querySelector('meta[name="viewport"]')) return false;
      var meta = document.createElement('meta');
      meta.setAttribute('name', 'viewport');
      meta.setAttribute('content', 'width=device-width, initial-scale=1');
      (document.head || document.documentElement).appendChild(meta);
      return true;
    } catch (e) { return false; }
  }
  var _viewportPuesto = asegurarViewport();

  window.APP_CFG = {
    version: '6.1.0',
    CLAVE: CLAVE,
    DEFECTOS: DEFECTOS,
    TEXTOS: TEXTOS,
    get: function () { return cargar(); },
    guardar: guardar,
    restablecer: restablecer,
    alCambiar: alCambiar,
    t: t,
    fecha: fecha,
    numero: numero,
    moneda: moneda,
    millones: millones,
    locale: function () { return LOCALES[actual.idioma] || 'es-DO'; },
    aplicar: aplicar,
    idiomas: [
      { id: 'es', nombre: 'Español', bandera: 'ES' },
      { id: 'en', nombre: 'English', bandera: 'EN' },
      { id: 'fr', nombre: 'Français', bandera: 'FR' },
      { id: 'pt', nombre: 'Português', bandera: 'PT' }
    ],
    formatosFecha: ['dd/mm/aaaa', 'aaaa-mm-dd', 'mm/dd/aaaa', 'dd-mmm-aaaa'],
    formatosNumero: ['1.234,56', '1,234.56', '1 234,56'],
    monedas: ['RD$', 'USD', 'EUR'],
    /* Capa global de diseño y adopción (task-73). Uso interno/pruebas. */
    cargarUX: cargarCapaUX,
    ux: function () { return _uxCargada; },
    viewportPuesto: _viewportPuesto
  };
})(window, document);
