/* ============================================================================
   V6.0 · Tríada — capas 1 y 2 de cobertura
   ---------------------------------------------------------------------------
   Capa 2 · Directorio + Ctrl K: las funciones registradas, siempre
            alcanzables desde cualquier pantalla.
   Capa 1 · Rail de 9 propósitos con acordeón y «Retomar»: sustituye la
            navegación de la V5.1 cuando la bandera está activa.

   Activación (piloto):  ?triada=1  ·  localStorage['gestion_triada'] = '1'
                         ?triada=0  ·  localStorage['gestion_triada'] = '0'  fuerza V5.1
   Apagada por defecto (DEFECTO): con la bandera apagada no se dibuja nada y
   el producto se comporta exactamente como la V5.1.

   No modifica datos ni contratos de API.
   ============================================================================ */
(function () {
  'use strict';
  if (window.APP_TRIADA) { return; }

  var DEFECTO = true;                /* ← V6.0: Tríada activa por defecto
                                        (escape: ?triada=0 o localStorage='0') */
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var BASE = SELF ? SELF.replace(/assets\/v6\/triada\.js.*$/, 'assets/') : 'assets/';
  var CLAVE = 'gestion_triada';
  var CLAVE_ULTIMA = 'gestion_ultima_pantalla';

  /* ---------------- i18n ---------------- */
  var I18N = {
    es: {
      miDia: 'Mi día', retomar: 'Retomar', propositos: 'Propósitos',
      abrirDirectorio: 'Abrir directorio', cerrar: 'Cerrar',
      buscar: 'Buscar en las {n} funciones: escriba un nombre o una intención («horas», «compuerta», «riesgo»)',
      puerta: 'funciones con puerta directa', enRail: 'en el rail',
      retiradas: 'retiradas con redirección', vacio: 'Ninguna función coincide. Borre la búsqueda para verlas todas.',
      ayuda: '↑↓ mover · Enter abrir · Esc cerrar', origen: 'Registro generado del producto real',
      volver: 'Volver a la V5.1'
    },
    en: {
      miDia: 'My day', retomar: 'Resume', propositos: 'Purposes',
      abrirDirectorio: 'Open directory', cerrar: 'Close',
      buscar: 'Search {n} functions: type a name or an intent ("hours", "gate", "risk")',
      puerta: 'functions with a direct door', enRail: 'in the rail',
      retiradas: 'retired with redirect', vacio: 'No function matches. Clear the search to see them all.',
      ayuda: '↑↓ move · Enter open · Esc close', origen: 'Registry generated from the real product',
      volver: 'Back to V5.1'
    },
    fr: {
      miDia: 'Ma journée', retomar: 'Reprendre', propositos: 'Objectifs',
      abrirDirectorio: 'Ouvrir le répertoire', cerrar: 'Fermer',
      buscar: 'Rechercher parmi {n} fonctions : saisissez un nom ou une intention («heures», «jalon», «risque»)',
      puerta: 'fonctions avec accès direct', enRail: 'dans le rail',
      retiradas: 'retirées avec redirection', vacio: 'Aucune fonction ne correspond. Effacez la recherche pour tout voir.',
      ayuda: '↑↓ naviguer · Entrée ouvrir · Échap fermer', origen: 'Registre généré à partir du produit réel',
      volver: 'Retour à la V5.1'
    },
    pt: {
      miDia: 'Meu dia', retomar: 'Retomar', propositos: 'Propósitos',
      abrirDirectorio: 'Abrir diretório', cerrar: 'Fechar',
      buscar: 'Buscar nas {n} funções: digite um nome ou uma intenção («horas», «portão», «risco»)',
      puerta: 'funções com porta direta', enRail: 'no rail',
      retiradas: 'retiradas com redirecionamento', vacio: 'Nenhuma função corresponde. Limpe a busca para ver todas.',
      ayuda: '↑↓ mover · Enter abrir · Esc fechar', origen: 'Registro gerado do produto real',
      volver: 'Voltar à V5.1'
    }
  };

  var GRUPOS_I18N = {
    'Principal':            { en: 'Home', fr: 'Accueil', pt: 'Início' },
    'Portafolio':           { en: 'Portfolio', fr: 'Portefeuille', pt: 'Portfólio' },
    'Planificación':        { en: 'Planning', fr: 'Planification', pt: 'Planejamento' },
    'Gobierno':             { en: 'Governance', fr: 'Gouvernance', pt: 'Governança' },
    'Riesgo y cambio':      { en: 'Risk & change', fr: 'Risque et changement', pt: 'Risco e mudança' },
    'Control':              { en: 'Control', fr: 'Contrôle', pt: 'Controle' },
    'Finanzas':             { en: 'Finance', fr: 'Finance', pt: 'Finanças' },
    'Gestión Proyectos':    { en: 'Project management', fr: 'Gestion de projets', pt: 'Gestão de projetos' },
    'Sistema':              { en: 'System', fr: 'Système', pt: 'Sistema' },
    'Programación':         { en: 'Scheduling', fr: 'Ordonnancement', pt: 'Programação' }
  };

  function idioma() {
    try {
      var crudo = window.localStorage.getItem('gestion_config');
      if (crudo) {
        var cfg = JSON.parse(crudo);
        if (cfg && cfg.idioma && I18N[cfg.idioma]) { return cfg.idioma; }
      }
    } catch (e) { /* sin configuración guardada */ }
    return 'es';
  }

  function T(clave, datos) {
    var d = I18N[idioma()] || I18N.es;
    var t = d[clave] || I18N.es[clave] || clave;
    if (datos) {
      Object.keys(datos).forEach(function (k) {
        t = t.replace('{' + k + '}', datos[k]);
      });
    }
    return t;
  }

  function nombreGrupo(g) {
    var i = idioma();
    if (i !== 'es' && GRUPOS_I18N[g] && GRUPOS_I18N[g][i]) { return GRUPOS_I18N[g][i]; }
    return g;
  }

  /* ---------------- sinónimos y búsqueda ---------------- */
  var SINONIMOS = {
    horas: 'timesheet tiempo registro', timesheet: 'horas tiempo',
    riesgo: 'riesgo raid issues cuantitativo', permiso: 'perfiles usuarios acceso',
    usuario: 'usuarios perfiles alta', firma: 'firma worm acta',
    acta: 'actas lecciones acta', capacidad: 'capacidad nivelacion habilidades recursos',
    nivelar: 'nivelacion capacidad', gantt: 'gantt maestro cronograma roadmap',
    cronograma: 'cronograma edt gantt lineasbase', plata: 'finanzas plan rentabilidad presupuesto',
    presupuesto: 'finanzas plan costos capex opex', beneficio: 'beneficios rentabilidad valor',
    van: 'finanzas rentabilidad beneficios plan', tir: 'finanzas rentabilidad plan',
    compuerta: 'compuertas gobernanza gobierno', comite: 'gobierno compuertas actas',
    integracion: 'integraciones ecosistema', agente: 'agentes ia motor torre',
    ia: 'ia agentes motor torre asistente', solicitud: 'intake solicitud triaje demanda',
    idea: 'intake idea solicitud', estrategia: 'estrategia planificacion okr horizontes',
    okr: 'estrategia planificacion objetivos', escenario: 'escenarios portafolio comparados',
    optimizador: 'optimizador exacto multiobjetivo', proyecto: 'proyectos portafolio catalogo',
    hours: 'timesheet time', risk: 'risk raid issues quantitative', gate: 'gates governance',
    heures: 'timesheet temps', risque: 'risque raid', jalon: 'gates gouvernance',
    horas_: 'timesheet'
  };

  function normaliza(t) {
    return String(t || '').toLowerCase()
      .replace(/[\u00e1\u00e0\u00e4\u00e2]/g, 'a').replace(/[\u00e9\u00e8\u00eb\u00ea]/g, 'e')
      .replace(/[\u00ed\u00ec\u00ef\u00ee]/g, 'i').replace(/[\u00f3\u00f2\u00f6\u00f4]/g, 'o')
      .replace(/[\u00fa\u00f9\u00fc\u00fb]/g, 'u').replace(/\u00f1/g, 'n')
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  var estado = { datos: null, velo: null, input: null, cuerpo: null, sel: 0, railListo: false };

  function activa() {
    try {
      var q = location.search || '';
      if (/[?&]triada=0\b/.test(q)) { return false; }
      if (/[?&]triada=1\b/.test(q)) { return true; }
      /* Preferencia de Configuración · Apariencia. */
      var crudo = window.localStorage.getItem('gestion_config');
      if (crudo) {
        var cfg = JSON.parse(crudo);
        if (cfg && cfg.triada === 'clasica') { return false; }
        if (cfg && cfg.triada === 'triada') { return true; }
      }
      var ls = window.localStorage.getItem(CLAVE);
      if (ls === '0') { return false; }
      if (ls === '1') { return true; }
      return DEFECTO;
    } catch (e) { return DEFECTO; }
  }

  function prepararDatos(d) {
    if (!d) { return d; }
    var extras = d.subfunciones || [];
    if (extras.length && (d.funciones || []).length) {
      var existentes = {};
      d.funciones.forEach(function (f) { existentes[f.id] = true; });
      extras.forEach(function (s) {
        if (!existentes[s.id]) { d.funciones.push(s); existentes[s.id] = true; }
      });
    }
    return d;
  }

  function cargar() {
    if (estado.datos) { return Promise.resolve(estado.datos); }
    if (window.APP_TRIADA_DATOS) {
      estado.datos = prepararDatos(window.APP_TRIADA_DATOS);
      return Promise.resolve(estado.datos);
    }
    // O-2: el registro de funciones es un activo versionado junto al código; se
    // deja revalidar por ETag en vez de forzar su descarga en cada navegación.
    return fetch(BASE + 'registro_funciones.json', { credentials: 'same-origin', cache: 'default' })
      .then(function (r) {
        if (!r.ok) { throw new Error('registro no disponible'); }
        return r.json();
      })
      .then(function (d) { estado.datos = prepararDatos(d); return d; });
  }

  function el(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) { n.className = clase; }
    if (texto != null) { n.textContent = texto; }
    return n;
  }

  function vivos() {
    return estado.datos ? estado.datos.funciones.filter(function (f) { return f.tipo !== 'retirada'; }) : [];
  }

  function coincidencias(q) {
    var d = estado.datos;
    if (!d) { return []; }
    var nq = normaliza(q);
    var extra = '';
    if (nq) {
      nq.split(' ').forEach(function (p) { if (SINONIMOS[p]) { extra += ' ' + SINONIMOS[p]; } });
    }
    var aguja = (nq + ' ' + extra).trim();
    if (!aguja) { return d.funciones.slice(); }
    var palabras = aguja.split(' ').filter(Boolean);
    var out = [];
    d.funciones.forEach(function (f) {
      var fuerte = normaliza(f.titulo + ' ' + f.grupo);
      var debil = normaliza(f.ruta + ' ' + f.tipo);
      var puntos = 0;
      for (var i = 0; i < palabras.length; i++) {
        if (fuerte.indexOf(palabras[i]) !== -1) { puntos += 3; }
        else if (debil.indexOf(palabras[i]) !== -1) { puntos += 1; }
      }
      if (puntos > 0) {
        out.push({ f: f, p: puntos, inicio: normaliza(f.titulo).indexOf(palabras[0]) === 0 });
      }
    });
    out.sort(function (a, b) {
      if (a.inicio !== b.inicio) { return a.inicio ? -1 : 1; }
      if (a.p !== b.p) { return b.p - a.p; }
      return a.f.nivel - b.f.nivel;
    });
    return out.map(function (o) { return o.f; });
  }

  /* ---------------- capa 1 · rail de 9 propósitos ---------------- */
  function rutaActual() {
    var p = (location.pathname || '').toLowerCase();
    if (!p || p === '/') { return '/inicio.html'; }
    return p;
  }

  function gruposConItems(soloRail) {
    var d = estado.datos;
    var orden = soloRail ? d.rail_propuesto : d.grupos_canonicos;
    var por = {};
    /* Los grupos que cuelgan de otro (Programación → Gestión Proyectos) se
       agrupan por su grupo de rail y conservan su subgrupo para anidarse. */
    vivos().forEach(function (f) {
      var g = (soloRail && f.grupo_rail) ? f.grupo_rail : f.grupo;
      (por[g] = por[g] || []).push(f);
    });
    return orden.filter(function (g) { return por[g] && por[g].length; })
      .map(function (g) {
        por[g].sort(function (a, b) {
          if (!!a.subgrupo !== !!b.subgrupo) { return a.subgrupo ? 1 : -1; }
          if (a.nivel !== b.nivel) { return a.nivel - b.nivel; }
          return a.titulo.localeCompare(b.titulo, 'es');
        });
        return { grupo: g, items: por[g] };
      });
  }

  function guardarUltima() {
    try {
      var d = estado.datos;
      if (!d) { return; }
      var actual = rutaActual();
      var fn = null;
      for (var i = 0; i < d.funciones.length; i++) {
        if (d.funciones[i].ruta.toLowerCase() === actual && d.funciones[i].tipo !== 'retirada') {
          fn = d.funciones[i]; break;
        }
      }
      if (!fn) { return; }
      window.localStorage.setItem(CLAVE_ULTIMA, JSON.stringify({
        ruta: fn.ruta, titulo: fn.titulo, grupo: fn.grupo, ts: Date.now()
      }));
    } catch (e) { /* almacenamiento no disponible */ }
  }

  function leerUltima() {
    try {
      var crudo = window.localStorage.getItem(CLAVE_ULTIMA);
      if (!crudo) { return null; }
      var u = JSON.parse(crudo);
      if (!u || !u.ruta) { return null; }
      if (u.ruta.toLowerCase() === rutaActual()) { return null; }
      return u;
    } catch (e) { return null; }
  }

  function itemRail(f, actual) {
    var a = el('a', 'rt-fn' + (f.ruta.toLowerCase() === actual ? ' act' : ''));
    a.href = f.ruta;
    a.title = f.ruta;
    a.appendChild(el('span', 'rt-fn-t', f.titulo));
    if (f.nivel === 3) { a.appendChild(el('span', 'rt-fn-n', 'n3')); }
    if (f.ruta.toLowerCase() === actual) { a.setAttribute('aria-current', 'page'); }
    return a;
  }

  function construirRail() {
    var d = estado.datos;
    var actual = rutaActual();
    var nav = el('nav', 'gestion-rail-triada');
    nav.setAttribute('aria-label', T('propositos'));

    var miDia = el('a', 'rt-item rt-inicio');
    miDia.href = '/mi_dia.html';
    miDia.appendChild(el('span', 'ic', '\u25a6'));
    miDia.appendChild(el('span', 'tx', T('miDia')));
    if (actual === '/mi_dia.html') { miDia.classList.add('act'); }
    nav.appendChild(miDia);

    var ultima = leerUltima();
    if (ultima) {
      var r = el('a', 'rt-item rt-retomar');
      r.href = ultima.ruta;
      r.title = ultima.titulo;
      r.appendChild(el('span', 'ic', '\u21a9'));
      var tx = el('span', 'tx', T('retomar'));
      tx.appendChild(el('span', 'rt-sub', ultima.titulo));
      r.appendChild(tx);
      nav.appendChild(r);
    }

    nav.appendChild(el('div', 'rt-sep', T('propositos')));

    var grupos = gruposConItems(true);
    var abierto = null;
    for (var i = 0; i < grupos.length; i++) {
      var items = grupos[i].items;
      var contiene = items.some(function (f) { return f.ruta.toLowerCase() === actual; });
      if (contiene) { abierto = grupos[i].grupo; }
    }

    grupos.forEach(function (g) {
      var caja = el('div', 'rt-grupo');
      caja.setAttribute('data-grupo', g.grupo);
      var cab = el('button', 'rt-cab');
      cab.type = 'button';
      var act = g.grupo === abierto;
      cab.setAttribute('aria-expanded', act ? 'true' : 'false');
      cab.appendChild(el('span', 'rt-n', String(g.items.length)));
      cab.appendChild(el('span', 'rt-g', nombreGrupo(g.grupo)));
      cab.appendChild(el('span', 'rt-flecha', '\u203a'));
      if (act) { caja.classList.add('abierto'); }
      cab.addEventListener('click', function () {
        var abre = !caja.classList.contains('abierto');
        caja.classList.toggle('abierto', abre);
        cab.setAttribute('aria-expanded', abre ? 'true' : 'false');
      });
      caja.appendChild(cab);

      var lista = el('div', 'rt-lista');
      var subgrupos = {};
      g.items.forEach(function (f) {
        if (f.subgrupo) {
          (subgrupos[f.subgrupo] = subgrupos[f.subgrupo] || []).push(f);
        } else {
          lista.appendChild(itemRail(f, actual));
        }
      });
      /* Subnivel: funciones que pertenecen al grupo pero cuelgan de una entrada
         propia (hoy: el cronograma del proyecto dentro de Gestión Proyectos). */
      Object.keys(subgrupos).forEach(function (nombre) {
        var items = subgrupos[nombre];
        var dentro = items.some(function (f) { return f.ruta.toLowerCase() === actual; });
        var cajaSub = el('div', 'rt-sub' + (dentro ? ' abierto' : ''));
        var cabSub = el('button', 'rt-sub-cab');
        cabSub.type = 'button';
        cabSub.setAttribute('aria-expanded', dentro ? 'true' : 'false');
        cabSub.appendChild(el('span', 'rt-flecha', '\u203a'));
        cabSub.appendChild(el('span', 'rt-sub-t', nombre));
        cabSub.appendChild(el('span', 'rt-n', String(items.length)));
        cabSub.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var abre = !cajaSub.classList.contains('abierto');
          cajaSub.classList.toggle('abierto', abre);
          cabSub.setAttribute('aria-expanded', abre ? 'true' : 'false');
        });
        cajaSub.appendChild(cabSub);
        var listaSub = el('div', 'rt-sub-lista');
        items.forEach(function (f) { listaSub.appendChild(itemRail(f, actual)); });
        cajaSub.appendChild(listaSub);
        lista.appendChild(cajaSub);
      });
      caja.appendChild(lista);
      nav.appendChild(caja);
    });

    var pie = el('div', 'rt-pie');
    var bDir = el('button', 'rt-btn');
    bDir.type = 'button';
    bDir.appendChild(el('span', 'ic', '\u2315'));
    bDir.appendChild(document.createTextNode(' ' + T('abrirDirectorio')));
    bDir.appendChild(el('kbd', null, 'Ctrl K'));
    bDir.addEventListener('click', function () { abrir(); });
    pie.appendChild(bDir);
    nav.appendChild(pie);

    nav.setAttribute('data-total', String(d.funciones.length));
    return nav;
  }

  /* ---------------- señales por propósito ----------------
     Cada señal sale de un KPI que el propio producto ya calcula. No se
     inventan cifras: si el endpoint no responde, el grupo se queda sin señal. */
  var SENALES = {};

  function cargarSenales() {
    var pedidos = [
      { grupo: 'Gobierno', url: '/api/gobernanza', texto: 'decisiones pendientes',
        leer: function (d) { return ((d.resumen || {}).decisiones_pendientes) || 0; } },
      { grupo: 'Portafolio', url: '/api/dependencias', texto: 'dependencias bloqueantes',
        leer: function (d) { return ((d.kpis || {}).bloqueantes) || 0; } },
      { grupo: 'Finanzas', url: '/api/beneficios', texto: 'beneficios en riesgo',
        leer: function (d) { return ((d.kpis || {}).en_riesgo) || 0; } },
      { grupo: 'Riesgo y cambio', url: '/api/riesgos', texto: 'riesgos críticos',
        leer: function (d) { return (((d.resumen || {}).criticos) || 0); } },
      { grupo: 'Riesgo y cambio', url: '/api/issues', texto: 'issues vencidos',
        leer: function (d) { return ((d.kpis || {}).vencidos) || 0; }, sumar: true }
    ];
    return Promise.all(pedidos.map(function (p) {
      return fetch(p.url, { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d) { return null; }
          var n = 0;
          try { n = Number(p.leer(d)) || 0; } catch (e) { n = 0; }
          return { grupo: p.grupo, n: n, texto: p.texto, sumar: !!p.sumar };
        })
        .catch(function () { return null; });
    })).then(function (res) {
      SENALES = {};
      res.forEach(function (s) {
        if (!s || s.n <= 0) { return; }
        var prev = SENALES[s.grupo];
        if (prev) {
          prev.n += s.n;
          prev.texto += ' · ' + s.n + ' ' + s.texto;
        } else {
          SENALES[s.grupo] = { n: s.n, texto: s.n + ' ' + s.texto };
        }
      });
      return SENALES;
    });
  }

  function totalSenales() {
    var t = 0;
    Object.keys(SENALES).forEach(function (g) { t += SENALES[g].n; });
    return t;
  }

  function pintarSenales() {
    var nav = document.querySelector('.gestion-rail-triada');
    if (!nav) { return; }
    var previos = nav.querySelectorAll('.rt-senal');
    for (var i = 0; i < previos.length; i++) { previos[i].parentNode.removeChild(previos[i]); }

    Object.keys(SENALES).forEach(function (g) {
      var caja = nav.querySelector('.rt-grupo[data-grupo="' + g.replace(/"/g, '\\"') + '"]');
      if (!caja) { return; }
      var cab = caja.querySelector('.rt-cab');
      if (!cab) { return; }
      var s = SENALES[g];
      var b = el('span', 'rt-senal', String(s.n));
      b.title = s.texto;
      cab.insertBefore(b, cab.firstChild);
    });

    var total = totalSenales();
    var miDia = nav.querySelector('.rt-inicio');
    if (miDia && total > 0) {
      var t = el('span', 'rt-senal', String(total));
      t.title = total + ' señales abiertas en toda la plataforma';
      miDia.appendChild(t);
    }
  }

  function aplicarRail() {
    if (!activa() || !estado.datos) { return false; }
    var rail = document.querySelector('aside.gestion-rail');
    if (!rail) { return false; }
    if (rail.querySelector('.gestion-rail-triada')) { return true; }
    var original = rail.querySelector('nav.gestion-rail-nav');
    var areas = rail.querySelector('.gestion-rail-areas');
    if (original) { original.style.display = 'none'; original.setAttribute('aria-hidden', 'true'); }
    if (areas) { areas.style.display = 'none'; }
    var nuevo = construirRail();
    if (original && original.parentNode === rail) {
      rail.insertBefore(nuevo, original);
    } else {
      rail.insertBefore(nuevo, rail.firstChild ? rail.firstChild.nextSibling : null);
    }
    estado.railListo = true;
    cargarSenales().then(pintarSenales).catch(function () { /* sin señales */ });

    /* Si el armazón se vuelve a pintar (tema, idioma, re-render), se repone. */
    if (!estado.observador) {
      try {
        var pendiente = null;
        estado.observador = new MutationObserver(function () {
          if (pendiente) { return; }
          pendiente = setTimeout(function () {
            pendiente = null;
            var otra = document.querySelector('aside.gestion-rail');
            if (otra && !otra.querySelector('.gestion-rail-triada')) {
              var orig = otra.querySelector('nav.gestion-rail-nav');
              var ar = otra.querySelector('.gestion-rail-areas');
              if (orig) { orig.style.display = 'none'; }
              if (ar) { ar.style.display = 'none'; }
              otra.insertBefore(construirRail(), orig || otra.firstChild);
            }
          }, 60);
        });
        estado.observador.observe(document.body, { childList: true, subtree: true });
      } catch (e) { /* sin observador: se queda el primer pintado */ }
    }
    return true;
  }

  /* ---------------- capa 2 · directorio ---------------- */
  function pintar(q) {
    var d = estado.datos;
    var cuerpo = estado.cuerpo;
    if (!d || !cuerpo) { return; }
    cuerpo.innerHTML = '';
    var lista = coincidencias(q);
    estado.sel = 0;
    if (!lista.length) {
      cuerpo.appendChild(el('div', 'gestion-triada-vacio', T('vacio')));
      return;
    }
    var porGrupo = {};
    lista.forEach(function (f) { (porGrupo[f.grupo] = porGrupo[f.grupo] || []).push(f); });
    d.grupos_canonicos.forEach(function (g) {
      var items = porGrupo[g];
      if (!items || !items.length) { return; }
      var caja = el('div', 'gestion-triada-grupo');
      var h = el('h4');
      h.appendChild(el('span', 'etiqueta', nombreGrupo(g)));
      h.appendChild(el('span', 'n', String(items.length)));
      caja.appendChild(h);
      items.forEach(function (f) {
        var esRetirada = f.tipo === 'retirada';
        var b = el('button', 'gestion-triada-item' + (f.nivel === 3 ? ' n3' : ' ok') +
          (esRetirada ? ' retirada' : ''));
        b.type = 'button';
        b.appendChild(el('span', 'punto'));
        b.appendChild(document.createTextNode(f.titulo));
        if (esRetirada) {
          b.appendChild(el('span', 'tag', 'retirada'));
          b.title = 'retirada → ' + (f.redirige_a || '');
          b.disabled = true;
        } else if (f.nivel === 3) {
          b.appendChild(el('span', 'tag', 'n3'));
          b.title = f.ruta;
        }
        b.addEventListener('click', function () { ir(f); });
        caja.appendChild(b);
      });
      cuerpo.appendChild(caja);
    });
  }

  function ir(f) {
    if (!f || f.tipo === 'retirada') { return; }
    location.href = (f.redirige_a || f.ruta);
  }

  function construirDirectorio() {
    if (estado.velo) { return; }
    var d = estado.datos;
    var velo = el('div', 'gestion-triada-velo');
    velo.setAttribute('role', 'dialog');
    velo.setAttribute('aria-modal', 'true');
    velo.setAttribute('aria-label', T('abrirDirectorio'));
    var caja = el('div', 'gestion-triada');

    var cab = el('div', 'gestion-triada-cab');
    cab.appendChild(el('span', 'lupa', '\u2315'));
    var inp = el('input', 'gestion-triada-buscar');
    inp.type = 'search';
    inp.placeholder = T('buscar', { n: d.funciones.length });
    inp.setAttribute('aria-label', T('buscar', { n: d.funciones.length }));
    cab.appendChild(inp);
    var kbd = el('div', 'gestion-triada-kbd');
    kbd.appendChild(el('span', null, 'Esc'));
    cab.appendChild(kbd);
    var btnCerrar = el('button', 'gestion-triada-cerrar', T('cerrar'));
    btnCerrar.type = 'button';
    btnCerrar.addEventListener('click', cerrar);
    cab.appendChild(btnCerrar);
    caja.appendChild(cab);

    var res = el('div', 'gestion-triada-resumen');
    res.appendChild(el('b', null, vivos().length + '/' + d.funciones.length));
    res.appendChild(document.createTextNode(' ' + T('puerta')));
    res.appendChild(el('span', 'sep', '\u00b7'));
    res.appendChild(document.createTextNode(
      d.funciones.filter(function (f) { return f.en_rail_propuesto; }).length + ' ' + T('enRail')));
    res.appendChild(el('span', 'sep', '\u00b7'));
    res.appendChild(document.createTextNode(
      d.funciones.filter(function (f) { return f.tipo === 'retirada'; }).length + ' ' + T('retiradas')));
    res.appendChild(el('span', 'der', 'V' + (d.version || '')));
    caja.appendChild(res);

    var cuerpo = el('div', 'gestion-triada-cuerpo');
    caja.appendChild(cuerpo);

    var pie = el('div', 'gestion-triada-pie');
    var l1 = el('span', 'llave');
    l1.appendChild(el('kbd', null, 'Ctrl'));
    l1.appendChild(el('kbd', null, 'K'));
    pie.appendChild(l1);
    pie.appendChild(el('span', null, T('ayuda')));
    pie.appendChild(el('span', null, T('origen')));
    caja.appendChild(pie);

    velo.appendChild(caja);
    velo.addEventListener('click', function (ev) { if (ev.target === velo) { cerrar(); } });
    inp.addEventListener('input', function () { pintar(inp.value); });
    inp.addEventListener('keydown', navegar);
    document.body.appendChild(velo);
    estado.velo = velo;
    estado.input = inp;
    estado.cuerpo = cuerpo;
  }

  function navegar(ev) {
    var items = estado.cuerpo.querySelectorAll('.gestion-triada-item:not([disabled])');
    if (!items.length) { return; }
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (items[estado.sel]) { items[estado.sel].classList.remove('sel'); }
      estado.sel = ev.key === 'ArrowDown'
        ? Math.min(estado.sel + 1, items.length - 1)
        : Math.max(estado.sel - 1, 0);
      items[estado.sel].classList.add('sel');
      items[estado.sel].scrollIntoView({ block: 'nearest' });
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (items[estado.sel]) { items[estado.sel].click(); }
    }
  }

  function abrir(q) {
    cargar().then(function () {
      construirDirectorio();
      estado.velo.hidden = false;
      estado.input.value = q || '';
      pintar(estado.input.value);
      estado.input.focus();
    }).catch(function () {
      if (window.console) { console.warn('[triada] registro no disponible'); }
    });
  }

  function cerrar() {
    if (estado.velo) { estado.velo.hidden = true; }
  }

  function alternar() {
    if (estado.velo && !estado.velo.hidden) { cerrar(); } else { abrir(); }
  }

  function insertarBoton() {
    if (document.getElementById('gestionTriadaBtn')) { return; }
    var tema = document.getElementById('gestionTema');
    var cont = tema && tema.parentNode;
    if (!cont) { return; }
    var b = el('button', 'gestion-triada-btn');
    b.type = 'button';
    b.id = 'gestionTriadaBtn';
    b.title = T('abrirDirectorio') + ' (Ctrl K)';
    b.appendChild(el('span', 'ic', '\u2315'));
    b.appendChild(document.createTextNode(' ' + T('abrirDirectorio')));
    b.appendChild(el('kbd', null, 'Ctrl K'));
    b.addEventListener('click', function () { abrir(); });
    cont.insertBefore(b, tema);
  }

  document.addEventListener('keydown', function (ev) {
    var k = ev.key || '';
    if ((ev.ctrlKey || ev.metaKey) && (k === 'k' || k === 'K')) {
      ev.preventDefault();
      alternar();
    } else if (k === 'Escape' && estado.velo && !estado.velo.hidden) {
      cerrar();
    }
  });

  window.APP_TRIADA = {
    activa: activa,
    cargar: cargar,
    abrir: abrir,
    cerrar: cerrar,
    buscar: function (q) { return cargar().then(function () { return coincidencias(q); }); },
    i18n: idioma,
    version: '6.0.0-f1'
  };

  if (activa()) {
    var arrancar = function () {
      cargar().then(function () {
        insertarBoton();
        aplicarRail();
        guardarUltima();
      }).catch(function () {
        if (window.console) { console.warn('[triada] registro no disponible'); }
      });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', arrancar);
    } else {
      arrancar();
    }
  }
})();
