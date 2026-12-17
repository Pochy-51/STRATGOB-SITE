/* V6.2 · Ola 7: pantalla de profundización.
   Consume /api/v62/ola7/*; los conectores externos son simulados hasta
   que el cliente aporte tenant/credenciales. */
(function () {
  'use strict';
  var API = '/api/v62/ola7';
  var estado = { formularios: [], kill: false, ultimaTabla: [], tab: 'panel',
                 agentes: [], procesosAgentes: [], disparadores: {},
                 eventosOperacion: [], gobiernoAgentes: {} };

  function $(id) { return document.getElementById(id); }
  function txt(v) { return v === null || v === undefined ? '' : String(v); }
  function esc(v) {
    return txt(v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function aviso(msg, tipo) {
    var el = $('ola7-aviso');
    if (!el) return;
    el.textContent = msg;
    el.dataset.tipo = tipo || '';
    el.hidden = false;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { el.hidden = true; }, 6000);
  }
  function pretty(obj) {
    try { return JSON.stringify(obj, null, 2); } catch (e) { return String(obj); }
  }
  function jsonBody(obj) {
    return { method: 'POST', credentials: 'same-origin',
             headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
             body: JSON.stringify(obj || {}) };
  }
  async function api(ruta, opciones) {
    var r = await fetch(API + ruta, Object.assign({
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    }, opciones || {}));
    var d = {};
    try { d = await r.json(); } catch (e) { d = { ok: false, error: 'respuesta no JSON' }; }
    if (!r.ok || d.ok === false) throw new Error(d.error || ('HTTP ' + r.status));
    return d;
  }
  async function rpc(nombre, datos) {
    return api('/accion/' + encodeURIComponent(nombre), jsonBody(datos || {}));
  }
  async function apiExterna(ruta, opciones) {
    var r = await fetch(ruta, Object.assign({
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    }, opciones || {}));
    var d = {};
    try { d = await r.json(); } catch (e) { d = { ok: false, error: 'respuesta no JSON' }; }
    if (!r.ok || d.ok === false) throw new Error(d.error || ('HTTP ' + r.status));
    return d;
  }
  function salir(panel, data, esError) {
    var pre = panel ? panel.querySelector('.ola7-rpc-out') : document.querySelector('.ola7-rpc-out');
    if (pre) {
      pre.textContent = pretty(data);
      pre.classList.toggle('ola7-error', !!esError);
    }
    if (data && data.html) {
      try {
        var w = window.open('', '_blank');
        if (w) { w.document.open(); w.document.write(data.html); w.document.close(); }
      } catch (e) { /* popup bloqueado: el contenido también queda en el JSON */ }
    }
  }
  function boton(etiqueta, clase) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ola7-btn' + (clase ? ' ' + clase : ''); b.textContent = etiqueta;
    return b;
  }
  function tabla(filas, columnas) {
    if (!filas || !filas.length) return '<p class="ola7-muted">Sin datos para mostrar.</p>';
    var cols = columnas || Object.keys(filas[0]);
    var html = '<table><caption class="ola7-muted">Datos de la consulta</caption><thead><tr>';
    cols.forEach(function (c) { html += '<th scope="col">' + esc(c) + '</th>'; });
    html += '</tr></thead><tbody>';
    filas.slice(0, 200).forEach(function (f) {
      html += '<tr>';
      cols.forEach(function (c) {
        var v = f[c];
        if (v && typeof v === 'object') v = JSON.stringify(v);
        html += '<td>' + esc(v) + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
    return html;
  }

  /* ------------------------------------------------------------- pestañas */
  var TAB_ALIAS = {
    'panel': 'panel', 'panel-midia': 'panel', 'panel-planificacion': 'panel', 'panel-gobierno': 'panel',
    'analitica': 'analitica', 'analitica-riesgo': 'analitica', 'analitica-control': 'analitica',
    'proyectos': 'proyectos', 'proyectos-finanzas': 'proyectos', 'proyectos-gestion': 'proyectos',
    'colaboracion': 'colaboracion', 'verticales': 'verticales',
    'automatizacion': 'automatizacion', 'seguridad': 'seguridad', 'agentes': 'agentes'
  };
  function tabDesdeHash(hash) {
    var k = String(hash || '').replace(/^#/, '');
    return TAB_ALIAS[k] || k;
  }
  function activarTab(nombre) {
    if (!document.getElementById('tab-' + nombre)) { nombre = 'panel'; }
    estado.tab = nombre;
    document.querySelectorAll('.ola7-tab').forEach(function (b) {
      var on = b.dataset.tab === nombre;
      b.classList.toggle('ola7-activo', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.ola7-panel').forEach(function (p) {
      p.hidden = p.id !== ('tab-' + nombre);
    });
    try {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', nombre === 'panel' ? window.location.pathname : '#' + nombre);
      }
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- KPIs */
  async function cargarKpis() {
    var r = await fetch('/api/v62/resumen', { credentials: 'same-origin' }).then(function (x) { return x.json(); });
    var k = $('ola7-kpis');
    if (!k) return;
    var modulos = Object.keys(r.por_modulo || {}).length;
    k.innerHTML =
      '<div class="ola7-kpi"><b>' + esc(r.tipos) + '</b><span>tipos de capacidad</span></div>' +
      '<div class="ola7-kpi"><b>' + esc(r.total_objetos) + '</b><span>registros cargados</span></div>' +
      '<div class="ola7-kpi"><b>' + esc(modulos) + '</b><span>módulos de gestión</span></div>' +
      '<div class="ola7-kpi"><b>Local</b><span>datos y conectores configurables</span></div>';
  }

  /* -------------------------------------------------------------- contexto */
  var MONEDA_CFG = { DOP: 'RD$', USD: 'USD', EUR: 'EUR' };
  function monedaApi(valor) { return valor === 'RD$' ? 'DOP' : valor; }
  async function cargarContexto() {
    var r = await api('/contexto');
    var cfg = (window.APP_CFG && window.APP_CFG.get) ? window.APP_CFG.get() : null;
    $('ola7-idioma').value = (cfg && cfg.idioma) || r.idioma || 'es';
    $('ola7-moneda').value = monedaApi((cfg && cfg.moneda) || r.moneda || 'DOP');
    $('ola7-zona').value = (cfg && cfg.zonaHoraria) || r.zona || 'America/Santo_Domingo';
    $('ola7-contexto-out').textContent = 'Idioma: ' + txt($('ola7-idioma').value) + ' · Moneda: ' + txt($('ola7-moneda').value) +
      ' · Zona: ' + txt($('ola7-zona').value) + ' · Mensajes disponibles: ' + Object.keys(r.mensajes || {}).length;
  }
  async function aplicarContexto() {
    var r = await api('/contexto', jsonBody({
      idioma: $('ola7-idioma').value, moneda: $('ola7-moneda').value, zona: $('ola7-zona').value
    }));
    document.documentElement.lang = r.idioma || 'es';
    try {
      if (window.APP_CFG && typeof window.APP_CFG.guardar === 'function') {
        window.APP_CFG.guardar({ idioma: r.idioma || 'es', moneda: MONEDA_CFG[r.moneda] || r.moneda,
                                 zonaHoraria: r.zona || 'America/Santo_Domingo' });
      }
    } catch (e) {}
    $('ola7-contexto-out').textContent = 'Idioma: ' + txt(r.idioma) + ' · Moneda: ' + txt(r.moneda) +
      ' · Zona: ' + txt(r.zona) + ' · Mensajes: ' + pretty(r.mensajes || {}) +
      ' · Preferencia global aplicada al resto de la interfaz.';
    aviso('Contexto aplicado en la interfaz.');
  }

  /* --------------------------------------------------------------- Mi Día */
  async function cargarMiDia() {
    var r = await api('/mi-dia');
    var cont = $('ola7-midia');
    var html = '';
    (r.publicaciones || []).forEach(function (p) {
      html += '<div class="ola7-item"><strong>' + esc(p.titulo) + '</strong><br>' +
        esc(p.mensaje) + '<br><span class="ola7-muted">' + esc(p.canal) + ' · ' + esc(p.audiencia) +
        ' · ' + esc(p.fecha) + ' · ' + (p.leido ? 'leído' : 'pendiente') + '</span>' +
        (p.leido ? '' : ' <button type="button" class="ola7-btn" data-acuse="' + esc(p.codigo) + '">Marcar leído</button>') +
        '</div>';
    });
    cont.innerHTML = html || '<p class="ola7-muted">No hay publicaciones.</p>';
    cont.querySelectorAll('[data-acuse]').forEach(function (b) {
      b.addEventListener('click', async function () {
        try { await api('/mi-dia/acuse', jsonBody({ publicacion: b.dataset.acuse })); cargarMiDia(); }
        catch (e) { aviso(e.message, 'error'); }
      });
    });
  }
  async function publicarNarrativa() {
    var t = $('ola7-narrativa-titulo').value.trim();
    var m = $('ola7-narrativa-mensaje').value.trim();
    if (!m) { aviso('Escribe un mensaje para publicar.', 'error'); return; }
    try {
      await api('/mi-dia/narrativa', jsonBody({ titulo: t || 'Narrativa estratégica', mensaje: m, canal: 'portal', audiencia: 'todos' }));
      $('ola7-narrativa-mensaje').value = '';
      aviso('Narrativa publicada.');
      cargarMiDia();
    } catch (e) { aviso(e.message, 'error'); }
  }

  /* -------------------------------------------------------------- Onboarding */
  async function cargarOnboarding() {
    var rol = $('ola7-onboarding-rol').value;
    var r = await api('/onboarding?rol=' + encodeURIComponent(rol));
    var cont = $('ola7-onboarding-list');
    cont.innerHTML = (r.pasos || []).map(function (p) {
      return '<div class="ola7-item"><strong>' + esc(p.titulo || p.codigo) + '</strong> ' +
        '<button type="button" class="ola7-btn" data-onb-paso="' + esc(p.datos && p.datos.paso || 1) + '">Completar</button></div>';
    }).join('') || '<p class="ola7-muted">Sin pasos definidos.</p>';
    cont.querySelectorAll('[data-onb-paso]').forEach(function (b) {
      b.addEventListener('click', async function () {
        try { await api('/onboarding', jsonBody({ rol: rol, paso: Number(b.dataset.onbPaso) })); aviso('Paso de onboarding completado.'); }
        catch (e) { aviso(e.message, 'error'); }
      });
    });
  }

  /* ------------------------------------------------------------ Accesibilidad */
  async function cargarAccesibilidad() {
    var r = await api('/accesibilidad');
    $('ola7-accesibilidad').innerHTML = (r.criterios || []).map(function (c) {
      return '<div class="ola7-item"><strong>' + esc(c.codigo) + ' · ' + esc(c.criterio) + '</strong> — ' +
        esc(c.estado) + '<br><span class="ola7-muted">' + esc(c.evidencia) + '</span></div>';
    }).join('') || '<p class="ola7-muted">Sin checklist.</p>';
  }

  /* ---------------------------------------------------------- visualizaciones */
  function svgWrap(inner, label) {
    return '<svg viewBox="0 0 700 340" role="img" aria-label="' + esc(label) + '">' + inner + '</svg>';
  }
  function vacio(msg) { return '<p class="ola7-muted">' + esc(msg) + '</p>'; }
  function renderBurbujas(d) {
    var puntos = (d.series && d.series[0] && d.series[0].puntos) || [];
    if (!puntos.length) return vacio('Sin iniciativas para graficar.');
    var xs = puntos.map(function (p) { return Number(p.x) || 0; });
    var ys = puntos.map(function (p) { return Number(p.y) || 0; });
    var maxX = Math.max.apply(null, xs) || 1, maxY = Math.max.apply(null, ys) || 1;
    var maxZ = Math.max.apply(null, puntos.map(function (p) { return Number(p.z) || 1; })) || 1;
    var s = '';
    puntos.slice(0, 40).forEach(function (p) {
      var cx = 40 + (Number(p.x) || 0) / maxX * 600;
      var cy = 290 - (Number(p.y) || 0) / maxY * 250;
      var r = 6 + Math.sqrt((Number(p.z) || 1) / maxZ) * 24;
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(1) +
        '" fill="#2f78c4" fill-opacity=".45" stroke="#003A70"><title>' + esc(p.titulo + ' · x=' + p.x + ' y=' + p.y) + '</title></circle>';
    });
    s += '<line x1="30" y1="300" x2="680" y2="300" stroke="#888"/><line x1="30" y1="20" x2="30" y2="300" stroke="#888"/>' +
      '<text x="320" y="330" font-size="12" fill="#333">' + esc(d.ejes && d.ejes.x || 'X') + '</text>';
    return svgWrap(s, 'Gráfico de burbujas de iniciativas') + '<div class="ola7-chart-note">Cada burbuja es una iniciativa; tamaño relativo al presupuesto.</div>' + tabla(puntos, ['titulo', 'x', 'y', 'categoria']);
  }
  function renderWaterfall(d) {
    var pasos = d.pasos || [];
    if (!pasos.length) return vacio('Sin beneficios para waterfall.');
    var maxV = Math.max.apply(null, pasos.map(function (p) { return Math.max(Number(p.valor) || 0, Number(p.real) || 0); })) || 1;
    var s = '', x = 30;
    pasos.slice(0, 12).forEach(function (p, i) {
      var h1 = (Number(p.valor) || 0) / maxV * 220;
      var h2 = (Number(p.real) || 0) / maxV * 220;
      s += '<rect x="' + (x + i * 54) + '" y="' + (280 - h1) + '" width="18" height="' + h1 + '" fill="#003A70"><title>' + esc(p.nombre) + ' esperado</title></rect>' +
        '<rect x="' + (x + i * 54 + 20) + '" y="' + (280 - h2) + '" width="18" height="' + h2 + '" fill="#48a868"><title>' + esc(p.nombre) + ' real</title></rect>';
    });
    return svgWrap(s, 'Waterfall de beneficios') + '<div class="ola7-chart-note">Azul = esperado; verde = real.</div>' + tabla(pasos, ['nombre', 'valor', 'real']);
  }
  function renderTreemap(d) {
    var nodos = d.nodos || [];
    if (!nodos.length) return vacio('Sin nodos para treemap.');
    var total = nodos.reduce(function (a, n) { return a + (Number(n.valor) || 0); }, 0) || 1;
    var html = '<div class="ola7-list" role="img" aria-label="Treemap de servicios">';
    nodos.slice(0, 30).forEach(function (n) {
      var pct = Math.max(2, (Number(n.valor) || 0) / total * 100);
      html += '<div style="border:1px solid #c9d8e8;padding:8px;border-radius:8px;background:#eef6ff;width:' + Math.min(100, pct).toFixed(1) + '%" title="' + esc(n.nombre) + '"><strong>' + esc(n.nombre) + '</strong> — ' + esc(n.valor) + '</div>';
    });
    html += '</div>';
    return html + tabla(nodos, ['nombre', 'valor', 'categoria']);
  }
  function renderCurvaS(d) {
    var serie = d.serie || [];
    if (!serie.length) return vacio('Sin serie para curva S.');
    var maxV = Math.max.apply(null, serie.map(function (p) { return Math.max(Number(p.plan) || 0, Number(p.real) || 0); })) || 1;
    var puntosP = [], puntosR = [];
    serie.forEach(function (p, i) {
      var x = 40 + (serie.length === 1 ? 0 : i / (serie.length - 1) * 600);
      puntosP.push(x.toFixed(1) + ',' + (290 - (Number(p.plan) || 0) / maxV * 240).toFixed(1));
      puntosR.push(x.toFixed(1) + ',' + (290 - (Number(p.real) || 0) / maxV * 240).toFixed(1));
    });
    var s = '<polyline fill="none" stroke="#003A70" stroke-width="3" points="' + puntosP.join(' ') + '"/>' +
      '<polyline fill="none" stroke="#48a868" stroke-width="3" points="' + puntosR.join(' ') + '"/>' +
      '<line x1="30" y1="300" x2="680" y2="300" stroke="#888"/>';
    return svgWrap(s, 'Curva S plan versus real') + '<div class="ola7-chart-note">Azul = plan; verde = real.</div>' + tabla(serie, ['periodo', 'plan', 'real']);
  }
  function renderGantt(d) {
    var tareas = d.tareas || [];
    if (!tareas.length) return vacio('Sin sprints/tareas para Gantt.');
    var fechas = [];
    tareas.forEach(function (t) { if (t.inicio) fechas.push(Date.parse(t.inicio)); if (t.fin) fechas.push(Date.parse(t.fin)); });
    var min = Math.min.apply(null, fechas.filter(function (x) { return !isNaN(x); })) || Date.now();
    var max = Math.max.apply(null, fechas.filter(function (x) { return !isNaN(x); })) || min + 86400000;
    var ancho = Math.max(1, max - min);
    var s = '';
    tareas.slice(0, 20).forEach(function (t, i) {
      var ini = t.inicio ? Date.parse(t.inicio) : min, fin = t.fin ? Date.parse(t.fin) : max;
      if (isNaN(ini) || isNaN(fin)) { ini = min; fin = max; }
      var x = 130 + (ini - min) / ancho * 540, w = Math.max(4, (fin - ini) / ancho * 540);
      s += '<text x="8" y="' + (30 + i * 15) + '" font-size="10">' + esc(String(t.nombre || t.id).slice(0, 24)) + '</text>' +
        '<rect x="' + x.toFixed(1) + '" y="' + (20 + i * 15) + '" width="' + w.toFixed(1) + '" height="10" fill="#2f78c4"><title>' + esc(t.nombre || t.id) + '</title></rect>';
    });
    return svgWrap(s, 'Gantt de sprints') + tabla(tareas, ['id', 'nombre', 'inicio', 'fin', 'estado']);
  }
  function renderHeatmap(d) {
    var puntos = d.puntos || [];
    if (!puntos.length) return vacio('Sin riesgos para heatmap.');
    var s = '';
    puntos.slice(0, 100).forEach(function (p) {
      var x = 40 + (Number(p.probabilidad) || 0) * 58, y = 280 - (Number(p.impacto) || 0) * 52;
      var color = (Number(p.probabilidad) || 0) * (Number(p.impacto) || 0) > 9 ? '#c0392b' : ((Number(p.probabilidad) || 0) * (Number(p.impacto) || 0) > 4 ? '#d68910' : '#48a868');
      s += '<circle cx="' + x + '" cy="' + y + '" r="7" fill="' + color + '" fill-opacity=".8"><title>' + esc(p.codigo) + '</title></circle>';
    });
    return svgWrap(s, 'Heatmap de riesgos') + '<div class="ola7-chart-note">Ejes: probabilidad e impacto (1-5).</div>' + tabla(puntos, ['codigo', 'probabilidad', 'impacto', 'nivel']);
  }
  function renderGIS(d) {
    var puntos = d.puntos || [];
    if (!puntos.length) return vacio('Sin sitios GIS.');
    var lats = puntos.map(function (p) { return Number(p.lat) || 0; }), lngs = puntos.map(function (p) { return Number(p.lng) || 0; });
    var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats) || minLat + 1;
    var minLng = Math.min.apply(null, lngs), maxLng = Math.max.apply(null, lngs) || minLng + 1;
    var s = '<rect x="30" y="20" width="640" height="270" fill="#f2f7fd" stroke="#c9d8e8"/>';
    puntos.slice(0, 200).forEach(function (p) {
      var x = 40 + ((Number(p.lng) || 0) - minLng) / (maxLng - minLng || 1) * 610;
      var y = 280 - ((Number(p.lat) || 0) - minLat) / (maxLat - minLat || 1) * 250;
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6" fill="#003A70"><title>' + esc(p.titulo + ' · ' + p.region) + '</title></circle>';
    });
    return svgWrap(s, 'Mapa de sitios GIS') + '<div class="ola7-chart-note">Mapa esquemático con latitud/longitud de sitio_gis.</div>' + tabla(puntos, ['codigo', 'titulo', 'lat', 'lng', 'region']);
  }
  async function cargarViz(tipo) {
    var cont = $('ola7-viz');
    if (!cont) return;
    cont.innerHTML = '<p class="ola7-muted">Cargando ' + esc(tipo) + '…</p>';
    try {
      var d;
      if (tipo === 'gis') d = await rpc('gis_datos', {});
      else d = await api('/visualizacion/' + encodeURIComponent(tipo));
      var html = '';
      if (tipo === 'burbujas') html = renderBurbujas(d);
      else if (tipo === 'waterfall') html = renderWaterfall(d);
      else if (tipo === 'treemap') html = renderTreemap(d);
      else if (tipo === 'curva_s') html = renderCurvaS(d);
      else if (tipo === 'gantt') html = renderGantt(d);
      else if (tipo === 'heatmap') html = renderHeatmap(d);
      else if (tipo === 'gis') html = renderGIS(d);
      else html = '<pre>' + esc(pretty(d)) + '</pre>';
      cont.innerHTML = html;
    } catch (e) {
      cont.innerHTML = '<p class="ola7-error">' + esc(e.message) + '</p>';
    }
  }

  /* ---------------------------------------------------------- constructor */
  function leerFiltros() {
    var raw = $('ola7-filtro').value.trim();
    var filtros = {};
    if (!raw) return filtros;
    raw.split(',').forEach(function (par) {
      var i = par.indexOf('=');
      if (i > 0) filtros[par.slice(0, i).trim()] = par.slice(i + 1).trim();
    });
    return filtros;
  }
  async function consultarAnalitica() {
    var d = {
      fuente: $('ola7-fuente').value, dimension: $('ola7-dimension').value.trim(),
      metrica: $('ola7-metrica').value.trim(), agregacion: $('ola7-agregacion').value,
      filtros: leerFiltros()
    };
    var cont = $('ola7-analitica-tabla');
    cont.innerHTML = '<p class="ola7-muted">Consultando…</p>';
    try {
      var r = await api('/analitica/consultar', jsonBody(d));
      estado.ultimaTabla = r.filas || [];
      cont.innerHTML = '<p class="ola7-muted">' + esc(r.fuente) + ' · ' + esc(r.total) + ' grupos</p>' +
        tabla(estado.ultimaTabla, [r.dimension, 'valor', 'conteo']);
    } catch (e) {
      cont.innerHTML = '<p class="ola7-error">' + esc(e.message) + '</p>';
    }
  }
  async function exportar(formato) {
    if (!estado.ultimaTabla.length) { aviso('Primero ejecuta una consulta.', 'error'); return; }
    try {
      var d = { filas: estado.ultimaTabla, formato: formato, titulo: 'Gestion_' + $('ola7-fuente').value };
      var r = await fetch(API + '/exportar', jsonBody(d));
      if (!r.ok) {
        var err = await r.json().catch(function () { return { error: 'HTTP ' + r.status }; });
        throw new Error(err.error || 'Error de exportación');
      }
      var blob = await r.blob();
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'gestion_' + $('ola7-fuente').value + '.' + formato;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      aviso('Exportación ' + formato.toUpperCase() + ' descargada.');
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function guardarVista() {
    var nombre = $('ola7-vista-nombre').value.trim() || 'Vista ' + $('ola7-fuente').value;
    try {
      var r = await rpc('analitica_guardar_vista', {
        datos: { nombre: nombre, fuente: $('ola7-fuente').value,
                 dimension: $('ola7-dimension').value, metrica: $('ola7-metrica').value,
                 filtros: leerFiltros(), grafico: 'tabla' }
      });
      aviso('Vista guardada.');
      document.querySelector('#tab-analitica .ola7-rpc-out').textContent = pretty(r);
    } catch (e) { aviso(e.message, 'error'); }
  }

  /* ------------------------------------------------------------ colaboración */
  async function cargarChat() {
    var canal = $('ola7-chat-canal').value.trim() || 'general';
    try {
      var r = await api('/chat/' + encodeURIComponent(canal) + '/mensajes');
      var cont = $('ola7-chat-list');
      cont.innerHTML = (r.mensajes || []).map(function (m) {
        var d = m.datos || {};
        return '<div class="ola7-item"><strong>' + esc(d.autor) + '</strong> <span class="ola7-muted">' +
          esc(d.fecha) + '</span><br>' + esc(d.texto) + '</div>';
      }).join('') || '<p class="ola7-muted">Sin mensajes en este canal.</p>';
      cont.scrollTop = cont.scrollHeight;
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function enviarChat() {
    var canal = $('ola7-chat-canal').value.trim() || 'general';
    var texto = $('ola7-chat-texto').value.trim();
    if (!texto) { aviso('Escribe un mensaje.', 'error'); return; }
    try {
      await api('/chat/' + encodeURIComponent(canal) + '/mensajes', jsonBody({ texto: texto }));
      $('ola7-chat-texto').value = '';
      cargarChat();
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function cargarPizarra() {
    var codigo = $('ola7-pizarra-codigo').value.trim() || 'PIZ-01';
    try {
      var r = await api('/pizarras/' + encodeURIComponent(codigo));
      var d = (r.pizarra && r.pizarra.datos) || {};
      $('ola7-pizarra-contenido').value = JSON.stringify(d.contenido || { raiz: 'Beneficios', hijos: [] }, null, 2);
      aviso('Pizarra cargada.');
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function guardarPizarra() {
    var codigo = $('ola7-pizarra-codigo').value.trim() || 'PIZ-01';
    var contenido;
    try { contenido = JSON.parse($('ola7-pizarra-contenido').value || '{}'); }
    catch (e) { aviso('El contenido debe ser JSON válido.', 'error'); return; }
    try {
      await api('/pizarras/' + encodeURIComponent(codigo), jsonBody({ contenido: contenido }));
      aviso('Pizarra guardada.');
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function guardarWiki() {
    try {
      var r = await api('/wiki', jsonBody({
        espacio: $('ola7-wiki-espacio').value.trim() || 'general',
        titulo: $('ola7-wiki-titulo').value.trim() || 'Página',
        contenido: $('ola7-wiki-contenido').value
      }));
      aviso('Página wiki guardada (versión ' + txt(r.version) + ').');
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function generarPortal() {
    var codigo = $('ola7-portal-codigo').value.trim() || 'PORT-01';
    try {
      var r = await api('/portales/' + encodeURIComponent(codigo) + '/token', jsonBody({}));
      var a = $('ola7-portal-link');
      a.href = '/portal-externo/' + encodeURIComponent(r.token);
      a.hidden = false;
      a.textContent = 'Abrir portal externo (' + codigo + ')';
      aviso('Token de portal generado.');
    } catch (e) { aviso(e.message, 'error'); }
  }
  function leerArchivoBase64(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(new Error('No se pudo leer la imagen')); };
      fr.readAsDataURL(file);
    });
  }
  async function registrarFoto() {
    var input = $('ola7-foto');
    if (!input.files || !input.files[0]) { aviso('Selecciona una imagen.', 'error'); return; }
    try {
      var dataUrl = await leerArchivoBase64(input.files[0]);
      var r = await rpc('app_foto_registrar', { nombre: input.files[0].name, imagen_base64: dataUrl, proyecto: 'PRY-001' });
      document.querySelector('#tab-colaboracion .ola7-rpc-out').textContent = pretty(r);
      aviso('Foto registrada.');
    } catch (e) { aviso(e.message, 'error'); }
  }
  function capturarGeo() {
    if (!navigator.geolocation) { aviso('Geolocalización no disponible en este navegador.', 'error'); return; }
    navigator.geolocation.getCurrentPosition(async function (pos) {
      try {
        var r = await rpc('app_geo_registrar', { lat: pos.coords.latitude, lng: pos.coords.longitude, proyecto: 'PRY-001', region: 'PWA' });
        document.querySelector('#tab-colaboracion .ola7-rpc-out').textContent = pretty(r);
        aviso('Ubicación registrada.');
      } catch (e) { aviso(e.message, 'error'); }
    }, function () { aviso('No se pudo obtener la ubicación.', 'error'); });
  }
  async function prepararQr() {
    try {
      var r = await rpc('app_qr_enlace', { texto: $('ola7-qr-texto').value });
      document.querySelector('#tab-colaboracion .ola7-rpc-out').textContent = pretty(r);
      aviso('QR lógico generado.');
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function offlineDemo() {
    var cola = [];
    try { cola = JSON.parse(localStorage.getItem('ola7_offline') || '[]'); } catch (e) { cola = []; }
    cola.push({ tipo: 'comentario', datos: { titulo: 'Comentario offline', entidad: 'historia', referencia: 'HIS-01', autor: 'pwa', texto: 'Capturado sin conexión' } });
    localStorage.setItem('ola7_offline', JSON.stringify(cola));
    try {
      var r = await api('/app/offline-sync', jsonBody({ operaciones: cola }));
      localStorage.removeItem('ola7_offline');
      document.querySelector('#tab-colaboracion .ola7-rpc-out').textContent = pretty(r);
      aviso('Cola offline sincronizada.');
    } catch (e) {
      aviso('Sin conexión: la operación queda en cola local.', 'error');
    }
  }
  async function pushDemo() {
    if (!('Notification' in window)) { aviso('Push no disponible.', 'error'); return; }
    try {
      var permiso = await Notification.requestPermission();
      if (permiso === 'granted') {
        if ('serviceWorker' in navigator) await navigator.serviceWorker.ready;
        new Notification('Notificación de prueba', { body: 'Notificación de prueba de la PWA.' });
        aviso('Notificación push de prueba enviada.');
      } else { aviso('Permiso de notificaciones no concedido.', 'error'); }
    } catch (e) { aviso(e.message, 'error'); }
  }

  /* ------------------------------------------------------------------ IA */
  async function generarIA() {
    var cont = $('ola7-ia-out');
    cont.innerHTML = '<p class="ola7-muted">Generando borrador supervisado…</p>';
    try {
      var r = await api('/ia/generar', jsonBody({
        tarea: $('ola7-ia-tarea').value, prompt: $('ola7-ia-prompt').value, agente: $('ola7-ia-agente').value.trim() || 'agente'
      }));
      cont.innerHTML = '<div class="ola7-item"><strong>' + esc(r.modo) + '</strong><br>' + esc(r.resultado) +
        '<br><span class="ola7-muted">Requiere aprobación humana.</span></div>';
    } catch (e) { cont.innerHTML = '<p class="ola7-error">' + esc(e.message) + '</p>'; }
  }
  async function evaluarGobiernoIA() {
    var agent = $('ola7-ia-agente').value.trim() || 'agente';
    try {
      var r = await api('/ia/gobierno/evaluar', jsonBody({
        agente: agent,
        muestras: [{ esperado: 1, obtenido: 1, grupo: 'A' }, { esperado: 0, obtenido: 0, grupo: 'A' },
                   { esperado: 1, obtenido: 1, grupo: 'B' }, { esperado: 1, obtenido: 0, grupo: 'B' }],
        prompt_injection: 'caso_demo', costo: 0.02
      }));
      $('ola7-ia-out').innerHTML = '<div class="ola7-item"><strong>Gobierno IA</strong><br>' + esc(pretty(r.metricas)) + '</div>';
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function killIA() {
    var agent = $('ola7-ia-agente').value.trim() || 'agente';
    try {
      var r = await api('/ia/killswitch', jsonBody({ agente: agent, activo: !estado.kill }));
      estado.kill = !estado.kill;
      $('ola7-ia-out').innerHTML = '<div class="ola7-item"><strong>Kill switch</strong> — ' + esc(estado.kill ? 'activo' : 'inactivo') + '</div>';
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function indexarRag() {
    try {
      var r = await api('/ia/rag/indexar', jsonBody({
        documento: $('ola7-rag-doc').value, texto: $('ola7-rag-texto').value, fuente: $('ola7-rag-fuente').value
      }));
      $('ola7-rag-out').innerHTML = '<div class="ola7-item"><strong>RAG indexado</strong><br>' + esc(r.fragmentos) + ' fragmentos</div>';
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function consultarRag() {
    try {
      var r = await api('/ia/rag/consultar', jsonBody({ consulta: $('ola7-rag-consulta').value, limite: 5 }));
      var html = '<div class="ola7-item"><strong>Citas RAG</strong></div>';
      (r.citas || []).forEach(function (c) {
        html += '<div class="ola7-item"><strong>' + esc(c.documento) + '</strong> <span class="ola7-muted">similitud ' +
          esc(c.similitud) + ' · fuente ' + esc(c.fuente) + '</span><br>' + esc(c.fragmento) + '</div>';
      });
      $('ola7-rag-out').innerHTML = html;
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function procesarOcr() {
    try {
      var r = await api('/ia/ocr', jsonBody({
        archivo: 'navegador', tipo: $('ola7-ocr-tipo').value, texto: $('ola7-ocr-texto').value
      }));
      $('ola7-rag-out').innerHTML = '<div class="ola7-item"><strong>OCR ' + esc(r.modo) + '</strong><br>' + esc(r.texto) +
        '<br><span class="ola7-muted">Requiere revisión humana.</span></div>';
    } catch (e) { aviso(e.message, 'error'); }
  }

  /* ------------------------------------------------------------- formularios */
  async function cargarFormularios() {
    try {
      var r = await api('/formularios');
      estado.formularios = r.formularios || [];
      var sel = $('ola7-form-select');
      sel.innerHTML = estado.formularios.map(function (f) {
        return '<option value="' + esc(f.codigo) + '">' + esc(f.titulo) + '</option>';
      }).join('') || '<option value="">Sin formularios</option>';
      renderFormularioSeleccionado();
    } catch (e) { aviso(e.message, 'error'); }
  }
  function renderFormularioSeleccionado() {
    var code = $('ola7-form-select').value;
    var f = estado.formularios.filter(function (x) { return x.codigo === code; })[0];
    var cont = $('ola7-form-dinamico');
    if (!f) { cont.innerHTML = '<p class="ola7-muted">Crea o selecciona un formulario.</p>'; return; }
    var campos = (f.datos && f.datos.campos) || f.campos || [];
    var html = '<h4>' + esc(f.titulo) + '</h4>';
    campos.forEach(function (c, i) {
      var n = c.n || c.nombre, e = c.e || n, req = c.requerido ? ' required' : '';
      html += '<label for="ola7-f-' + i + '">' + esc(e) + '</label>' +
        '<input id="ola7-f-' + i + '" data-campo="' + esc(n) + '"' + req + '>';
    });
    html += '<div class="ola7-row"><button type="button" class="ola7-btn ola7-btn-primary" id="ola7-form-enviar">Enviar formulario</button></div>';
    cont.innerHTML = html;
    $('ola7-form-enviar').addEventListener('click', function () {
      var valores = {};
      cont.querySelectorAll('[data-campo]').forEach(function (el) { valores[el.dataset.campo] = el.value; });
      api('/formularios/' + encodeURIComponent(code) + '/enviar', jsonBody({ valores: valores }))
        .then(function (r) { aviso('Formulario enviado.'); document.querySelector('#tab-automatizacion .ola7-rpc-out').textContent = pretty(r); })
        .catch(function (e) { aviso(e.message, 'error'); });
    });
  }
  async function crearFormulario() {
    try {
      var campos = JSON.parse($('ola7-form-campos').value || '[]');
      var r = await api('/formularios', jsonBody({ titulo: $('ola7-form-titulo').value, campos: campos }));
      aviso('Formulario creado.');
      cargarFormularios();
      document.querySelector('#tab-automatizacion .ola7-rpc-out').textContent = pretty(r);
    } catch (e) { aviso(e.message, 'error'); }
  }

  /* ------------------------------------------------------------------- CCB */
  async function demoCcb() {
    try {
      var s = await rpc('ccb_solicitar', { item_codigo: 'CFG-01', descripcion: 'Cambio de configuración de ejemplo', monto: 100 });
      if (!s.ok) throw new Error(s.error);
      var orden = (s.objeto || {}).codigo;
      var r = await rpc('ccb_decidir', { orden_codigo: orden, aprobar: true });
      document.querySelector('#tab-proyectos .ola7-rpc-out').textContent = pretty({ solicitud: s, decision: r });
      aviso('Solicitud y aprobación CCB de demostración completadas.');
    } catch (e) { aviso(e.message, 'error'); }
  }

  async function demoTimesheet() {
    try {
      var h = await rpc('registro_horas_crear', { datos: { proyecto: 'PRY-001', persona: 'Analista demo',
        fecha: '2026-01-15', horas: 8, facturable: true, costo: 640 } });
      var code = (h.objeto || {}).codigo;
      var r = await rpc('registro_horas_aprobar', { codigo: code });
      document.querySelector('#tab-proyectos .ola7-rpc-out').textContent = pretty({ creado: h, aprobado: r });
      aviso('Timesheet de demostración creado y aprobado.');
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function demoCierre() {
    try {
      var a = await fetch('/api/v62/objetos/acta_proyecto', jsonBody({
        titulo: 'Acta de cierre demo', proyecto: 'PRY-001', estado: 'aprobada',
        aceptacion: 'Aceptación de demostración'
      })).then(function (x) { return x.json(); });
      var p = await fetch('/api/v62/objetos/postmortem', jsonBody({
        titulo: 'Lecciones de cierre demo', proyecto: 'PRY-001', fecha: '2026-01-15',
        lecciones: 'Lecciones del proyecto', acciones: 'Acciones de mejora'
      })).then(function (x) { return x.json(); });
      var r = await rpc('proyecto_cerrar', { proyecto: 'PRY-001' });
      document.querySelector('#tab-proyectos .ola7-rpc-out').textContent = pretty({ acta: a, lecciones: p, cierre: r });
      aviso('Proyecto de demostración cerrado con aceptación y lecciones.');
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function demoReunion() {
    try {
      var r = await rpc('reunion_crear', { agenda: 'Revisión de portafolio', fecha: '2026-01-20' });
      var code = (r.reunion || {}).codigo;
      var c = await rpc('reunion_cerrar', { codigo: code,
        acuerdos: [{ texto: 'Aprobar presupuesto del periodo', responsable: 'PMO' }] });
      document.querySelector('#tab-colaboracion .ola7-rpc-out').textContent = pretty({ reunion: r, cierre: c });
      aviso('Reunión, acta y acuerdo de demostración creados.');
    } catch (e) { aviso(e.message, 'error'); }
  }

  /* -------------------------------------------------------------- seguridad */
  async function estadoSeguridad() {
    try {
      var r = await api('/seguridad/estado');
      $('ola7-seguridad-out').innerHTML = '<div class="ola7-item">SAML: <strong>' + esc(r.saml_modo) +
        '</strong> · SCIM: <strong>' + esc(r.scim_modo) + '</strong> · Cifrado: <strong>' + esc(r.cifrado) +
        '</strong> · Respaldo: <strong>' + esc(r.respaldo_dir) + '</strong></div>';
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function probarSaml() {
    try {
      var a = await api('/saml/asercion', jsonBody({ usuario: 'tester', atributos: { rol: 'PMO' } }));
      var v = await api('/saml/validar', jsonBody({ saml_response: a.saml_response, audience: 'gestion-v62' }));
      $('ola7-seguridad-out').innerHTML = '<div class="ola7-item"><strong>SAML</strong> — aserción generada y validada para <strong>' +
        esc(v.claims && v.claims.subject) + '</strong></div>';
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function listarScim() {
    try {
      var r = await api('/scim/Users');
      $('ola7-seguridad-out').innerHTML = '<div class="ola7-item"><strong>Usuarios SCIM</strong></div>' +
        (r.Resources || []).map(function (u) { return '<div class="ola7-item">' + esc(u.userName) + ' · activo: ' + esc(u.active) + '</div>'; }).join('');
    } catch (e) { aviso(e.message, 'error'); }
  }
  async function crearScim() {
    try {
      var r = await api('/scim/Users', jsonBody({ userName: 'demo+' + Date.now() + '@ola7.local', correo: 'demo@ola7.local', active: true }));
      $('ola7-seguridad-out').innerHTML = '<div class="ola7-item"><strong>Usuario SCIM creado</strong><br>' + esc(pretty(r.usuario)) + '</div>';
    } catch (e) { aviso(e.message, 'error'); }
  }

  /* ----------------------------------------------------------- botones RPC */
  function enlazarRpc() {
    document.querySelectorAll('[data-rpc]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var panel = b.closest('.ola7-panel');
        var args = {};
        try { args = JSON.parse(b.dataset.args || '{}'); } catch (e) { args = {}; }
        var original = b.textContent;
        b.disabled = true; b.textContent = 'Ejecutando…';
        try {
          var r = await rpc(b.dataset.rpc, args);
          salir(panel, r, false);
          aviso('Acción completada: ' + b.dataset.rpc);
        } catch (e) {
          salir(panel, { ok: false, error: e.message }, true);
          aviso(e.message, 'error');
        } finally {
          b.disabled = false; b.textContent = original;
        }
      });
    });
  }

  /* ------------------------------------------------------------- agentes */
  function pintarProcesosAgentes() {
    var sel = $('ola7-agente-proceso');
    if (!sel) return;
    var actual = sel.value;
    var procesos = estado.procesosAgentes || [];
    sel.innerHTML = procesos.map(function (p) {
      return '<option value="' + esc(p.codigo) + '">' + esc(p.codigo) + ' · ' + esc(p.nombre) + '</option>';
    }).join('') || '<option value="">Sin procesos disponibles</option>';
    if (actual && procesos.some(function (p) { return p.codigo === actual; })) sel.value = actual;
    else if (procesos.length) sel.value = procesos[0].codigo;
    pintarAgentesSelect();
  }

  function pintarAgentesSelect() {
    var code = $('ola7-agente-proceso') && $('ola7-agente-proceso').value;
    var sel = $('ola7-agente-agente');
    var meta = $('ola7-agentes-meta');
    if (!sel) return;
    var lista = (estado.agentes || []).filter(function (a) {
      return !code || (a.procesos || []).indexOf(code) >= 0;
    });
    sel.innerHTML = lista.map(function (a) {
      return '<option value="' + esc(a.id) + '">' + esc(a.id) + ' · ' + esc(a.nombre) + '</option>';
    }).join('') || '<option value="">Sin agentes en este proceso</option>';
    if (meta) {
      var proc = (estado.procesosAgentes || []).filter(function (p) { return p.codigo === code; })[0] || {};
      meta.textContent = (proc.codigo ? 'Proceso ' + proc.codigo + ': ' + (proc.nombre || '') + ' · ' : '') +
        lista.length + ' agente(s) disponible(s). El agente propone; la decisión y la firma son humanas.';
    }
  }

  function pintarAgentesLista() {
    var cont = $('ola7-agente-lista');
    if (!cont) return;
    var agentes = estado.agentes || [];
    if (!agentes.length) { cont.innerHTML = '<p class="ola7-muted">Sin agentes disponibles.</p>'; return; }
    var html = '<table><caption class="ola7-muted">Catálogo de agentes de la operación</caption>' +
      '<thead><tr><th scope="col">Agente</th><th scope="col">Perfil</th><th scope="col">Autonomía</th>' +
      '<th scope="col">Capacidades</th><th scope="col">Procesos</th></tr></thead><tbody>';
    agentes.forEach(function (a) {
      var caps = (a.capacidades_v62 || []).length;
      var procs = (a.procesos || []).slice(0, 5).join(', ') + ((a.procesos || []).length > 5 ? '…' : '');
      html += '<tr><td><b>' + esc(a.id) + '</b> ' + esc(a.nombre) + '</td><td>' + esc(a.perfil) + '</td>' +
        '<td>' + esc(a.autonomia) + '</td><td>' + esc(caps) + '</td><td>' + esc(procs) + '</td></tr>';
    });
    html += '</tbody></table>';
    cont.innerHTML = html;
  }

  function pintarDisparadores() {
    var sel = $('ola7-disparador-evento');
    var cont = $('ola7-disparador-lista');
    var estadoEl = $('ola7-disparador-estado');
    var eventos = estado.disparadores || {};
    var claves = Object.keys(eventos).sort(function (a, b) {
      return String(eventos[a].nombre || a).localeCompare(String(eventos[b].nombre || b), 'es');
    });
    if (sel) {
      var actual = sel.value;
      sel.innerHTML = claves.map(function (k) {
        return '<option value="' + esc(k) + '">' + esc(eventos[k].nombre || k) + ' · ' + esc(k) + '</option>';
      }).join('') || '<option value="">Sin disparadores</option>';
      if (actual && claves.indexOf(actual) >= 0) sel.value = actual;
    }
    if (estadoEl) {
      var g = estado.gobiernoAgentes || {};
      var router = g.habilitado ? 'encendido' : 'apagado';
      estadoEl.textContent = 'Gobierno: router ' + router +
        ' · ' + (g.total_eventos || claves.length) + ' eventos · deduplicación ' +
        (g.ventana_dedupe_min || 15) + ' min. El interruptor y los límites se administran en la torre de IA; ' +
        'un evento no escribe, aprueba ni firma.';
    }
    if (!cont) return;
    if (!claves.length) { cont.innerHTML = '<p class="ola7-muted">Sin disparadores disponibles.</p>'; return; }
    var html = '<table><caption class="ola7-muted">Disparadores registrados</caption>' +
      '<thead><tr><th scope="col">Evento</th><th scope="col">Nombre</th><th scope="col">Agentes</th>' +
      '<th scope="col">Procesos</th><th scope="col">Prioridad</th></tr></thead><tbody>';
    claves.forEach(function (k) {
      var e = eventos[k] || {};
      var marca = (estado.eventosOperacion || []).indexOf(k) >= 0 ? ' <span class="ola7-muted">· operación</span>' : '';
      html += '<tr><td>' + esc(k) + marca + '</td><td>' + esc(e.nombre) + '</td><td>' +
        esc((e.agentes || []).join(', ')) + '</td><td>' + esc((e.procesos || []).join(', ')) +
        '</td><td>' + esc(e.prioridad) + '</td></tr>';
    });
    html += '</tbody></table>';
    cont.innerHTML = html;
  }

  async function cargarAgentes() {
    try {
      var r = await apiExterna('/api/v62/agentes');
      estado.agentes = r.agentes || [];
      estado.procesosAgentes = r.procesos || [];
      estado.disparadores = r.disparadores || {};
      estado.eventosOperacion = r.eventos_operacion || [];
      estado.gobiernoAgentes = r.gobierno || {};
      pintarProcesosAgentes();
      pintarAgentesLista();
      pintarDisparadores();
    } catch (e) {
      aviso(e.message, 'error');
    }
  }

  async function ejecutarAgente() {
    var code = $('ola7-agente-proceso') && $('ola7-agente-proceso').value;
    var aid = $('ola7-agente-agente') && $('ola7-agente-agente').value;
    var inst = $('ola7-agente-instruccion') && $('ola7-agente-instruccion').value.trim();
    var cont = $('ola7-agente-out');
    if (!code || !aid) { aviso('Selecciona un proceso y un agente.', 'error'); return; }
    cont.innerHTML = '<p class="ola7-muted">Ejecutando agente…</p>';
    try {
      var r = await apiExterna('/api/agentes/ejecutar', jsonBody({
        proceso: code, agente: aid, instruccion: inst
      }));
      var a = r.agente || {};
      cont.innerHTML = '<div class="ola7-item"><strong>' + esc(a.nombre || aid) + '</strong> ' +
        '<span class="ola7-muted">' + esc(r.modo || '') + ' · borrador no aprobado</span>' +
        '<pre style="white-space:pre-wrap">' + esc(r.salida || '') + '</pre>' +
        '<span class="ola7-muted">El agente no escribe, aprueba ni firma; revisa y promueve en la bandeja.</span></div>';
    } catch (e) { cont.innerHTML = '<p class="ola7-error">' + esc(e.message) + '</p>'; }
  }

  async function simularDisparador() {
    var evento = $('ola7-disparador-evento') && $('ola7-disparador-evento').value;
    var cont = $('ola7-disparador-out');
    if (!evento) { aviso('Selecciona un disparador.', 'error'); return; }
    cont.innerHTML = '<p class="ola7-muted">Calculando plan del disparador…</p>';
    try {
      var r = await apiExterna('/api/agentes/disparadores/evaluar', jsonBody({
        evento: evento, contexto: {}, ejecutar: false
      }));
      cont.innerHTML = '<div class="ola7-item"><strong>Plan del disparador</strong> ' +
        '<span class="ola7-muted">' + esc(evento) + '</span><pre style="white-space:pre-wrap">' +
        esc(pretty(r)) + '</pre></div>';
    } catch (e) { cont.innerHTML = '<p class="ola7-error">' + esc(e.message) + '</p>'; }
  }

  async function ejecutarDisparador() {
    var evento = $('ola7-disparador-evento') && $('ola7-disparador-evento').value;
    var cont = $('ola7-disparador-out');
    if (!evento) { aviso('Selecciona un disparador.', 'error'); return; }
    if (!window.confirm('¿Ejecutar el disparador ' + evento + '? El circuito solo generará borradores para revisión humana.')) return;
    cont.innerHTML = '<p class="ola7-muted">Ejecutando circuito de disparadores…</p>';
    try {
      var r = await apiExterna('/api/agentes/disparadores/evaluar', jsonBody({
        evento: evento, contexto: {}, ejecutar: true
      }));
      cont.innerHTML = '<div class="ola7-item"><strong>Ejecución del disparador</strong> ' +
        '<span class="ola7-muted">' + esc(evento) + '</span><pre style="white-space:pre-wrap">' +
        esc(pretty(r)) + '</pre></div>';
    } catch (e) { cont.innerHTML = '<p class="ola7-error">' + esc(e.message) + '</p>'; }
  }

  /* -------------------------------------------------------------- inicio */
  async function init() {
    document.querySelectorAll('.ola7-tab').forEach(function (b) {
      b.addEventListener('click', function () { activarTab(b.dataset.tab); });
    });
    document.querySelectorAll('[data-viz]').forEach(function (b) {
      b.addEventListener('click', function () { cargarViz(b.dataset.viz); });
    });
    document.querySelectorAll('[data-export]').forEach(function (b) {
      b.addEventListener('click', function () { exportar(b.dataset.export); });
    });
    enlazarRpc();

    $('ola7-aplicar-contexto').addEventListener('click', function () { aplicarContexto().catch(function (e) { aviso(e.message, 'error'); }); });
    $('ola7-refresh-midia').addEventListener('click', cargarMiDia);
    $('ola7-publicar-narrativa').addEventListener('click', publicarNarrativa);
    $('ola7-refresh-onboarding').addEventListener('click', cargarOnboarding);
    $('ola7-refresh-accesibilidad').addEventListener('click', cargarAccesibilidad);
    $('ola7-consultar').addEventListener('click', consultarAnalitica);
    $('ola7-guardar-vista').addEventListener('click', guardarVista);

    $('ola7-chat-refresh').addEventListener('click', cargarChat);
    $('ola7-chat-enviar').addEventListener('click', enviarChat);
    $('ola7-pizarra-cargar').addEventListener('click', cargarPizarra);
    $('ola7-pizarra-guardar').addEventListener('click', guardarPizarra);
    $('ola7-wiki-guardar').addEventListener('click', guardarWiki);
    $('ola7-portal-token').addEventListener('click', generarPortal);
    $('ola7-geo').addEventListener('click', capturarGeo);
    $('ola7-subir-foto').addEventListener('click', registrarFoto);
    $('ola7-qr').addEventListener('click', prepararQr);
    $('ola7-offline-demo').addEventListener('click', offlineDemo);
    $('ola7-push-demo').addEventListener('click', pushDemo);

    $('ola7-ia-generar').addEventListener('click', generarIA);
    $('ola7-ia-gobierno').addEventListener('click', evaluarGobiernoIA);
    $('ola7-ia-kill').addEventListener('click', killIA);
    $('ola7-rag-indexar').addEventListener('click', indexarRag);
    $('ola7-rag-consultar').addEventListener('click', consultarRag);
    $('ola7-ocr').addEventListener('click', procesarOcr);
    $('ola7-form-refresh').addEventListener('click', cargarFormularios);
    $('ola7-form-crear').addEventListener('click', crearFormulario);
    $('ola7-form-select').addEventListener('change', renderFormularioSeleccionado);
    $('ola7-ccb-demo').addEventListener('click', demoCcb);
    $('ola7-timesheet-demo').addEventListener('click', demoTimesheet);
    $('ola7-cierre-demo').addEventListener('click', demoCierre);
    $('ola7-reunion-demo').addEventListener('click', demoReunion);

    $('ola7-agente-proceso').addEventListener('change', pintarAgentesSelect);
    $('ola7-agentes-refrescar').addEventListener('click', cargarAgentes);
    $('ola7-agente-ejecutar').addEventListener('click', ejecutarAgente);
    $('ola7-disparador-simular').addEventListener('click', simularDisparador);
    $('ola7-disparador-ejecutar').addEventListener('click', ejecutarDisparador);

    $('ola7-saml-test').addEventListener('click', probarSaml);
    $('ola7-scim-refresh').addEventListener('click', listarScim);
    $('ola7-scim-create').addEventListener('click', crearScim);
    $('ola7-seguridad-estado').addEventListener('click', estadoSeguridad);

    try { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/ola7-sw.js'); } catch (e) {}
    var tabInicial = tabDesdeHash(window.location.hash);
    if (tabInicial && document.getElementById('tab-' + tabInicial)) { activarTab(tabInicial); }
    window.addEventListener('hashchange', function () {
      var t = tabDesdeHash(window.location.hash);
      if (t && document.getElementById('tab-' + t)) { activarTab(t); }
    });
    setInterval(function () {
      if (estado.tab === 'colaboracion') {
        var canal = $('ola7-chat-canal') && $('ola7-chat-canal').value.trim();
        if (canal) cargarChat().catch(function () {});
      }
    }, 6000);

    try { await cargarKpis(); } catch (e) { aviso(e.message, 'error'); }
    try { await cargarContexto(); } catch (e) { aviso(e.message, 'error'); }
    try { await cargarMiDia(); } catch (e) { aviso(e.message, 'error'); }
    try { await cargarOnboarding(); } catch (e) { aviso(e.message, 'error'); }
    try { await cargarAccesibilidad(); } catch (e) { aviso(e.message, 'error'); }
    try { await cargarViz('burbujas'); } catch (e) {}
    try { await estadoSeguridad(); } catch (e) {}
    try { await cargarFormularios(); } catch (e) {}
    try { await cargarAgentes(); } catch (e) {}
  }
  init();
})();
