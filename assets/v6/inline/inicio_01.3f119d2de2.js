/* V6.1 · ARQ-07: extraído de inicio (bloque inline) */

(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function T(clave, respaldo) {
    return window.APP_INICIO_T ? window.APP_INICIO_T(clave, respaldo) : respaldo;
  }

  function num(v) { var n = Number(v); return isNaN(n) ? 0 : n; }
  function fmt(n, d) {
    /* Delegado en UX42 cuando existe: así el formato de número y los
       decimales elegidos en Configuración se aplican también en el inicio.
       Sin UX42 se mantiene el comportamiento histórico. */
    if (window.UX42 && typeof UX42.fmtNum === 'function') {
      return UX42.fmtNum(num(n), d);
    }
    return num(n).toLocaleString('es-DO', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }

  /* Prefijo monetario según la moneda configurada (por defecto RD$). */
  function prefijoMoneda() {
    if (window.UX42 && typeof UX42.prefijoMoneda === 'function') {
      try { return UX42.prefijoMoneda(); } catch (e) {}
    }
    if (window.APP_CFG) {
      var m = APP_CFG.get().moneda || 'RD$';
      return (m === 'RD$') ? 'RD$' : m;
    }
    return 'RD$';
  }

  /* Importe en millones respetando moneda y decimales. */
  function mm(valor, decimales) {
    if (window.UX42 && typeof UX42.fmtMMCorto === 'function') {
      try { return UX42.fmtMMCorto(valor, decimales); } catch (e) {}
    }
    var dec = (decimales === undefined || decimales === null) ? 1 : decimales;
    return prefijoMoneda() + fmt(num(valor) / 1000000, dec) + ' MM';
  }
  /* Fecha según el formato elegido en Configuración. */
  function fecha(v) {
    if (window.UX42 && typeof UX42.fmtFecha === 'function') {
      try { return UX42.fmtFecha(v); } catch (e) {}
    }
    if (window.APP_CFG && typeof APP_CFG.fecha === 'function') {
      try { return APP_CFG.fecha(v); } catch (e) {}
    }
    var d = new Date(v);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-DO');
  }

  function esc(s) { return window.esc(s); }
  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  /* ---------------- Sparkline SVG ---------------- */
  function sparkline(valores, color, opciones) {
    opciones = opciones || {};
    var w = 72, h = 26, pad = 2;
    var n = valores.length;
    if (n < 2) return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '"></svg>';
    var min = Math.min.apply(null, valores);
    var max = Math.max.apply(null, valores);
    var rango = (max - min) || 1;
    var pts = valores.map(function (v, i) {
      var x = pad + (i / (n - 1)) * (w - pad * 2);
      var y = h - pad - ((v - min) / rango) * (h - pad * 2);
      return [x, y];
    });
    var d = pts.map(function (p, i) {
      return (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }).join(' ');
    var area = d + ' L' + pts[n - 1][0].toFixed(1) + ' ' + h + ' L' + pts[0][0].toFixed(1) + ' ' + h + ' Z';
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">'
      + '<path class="area" d="' + area + '" fill="' + color + '"></path>'
      + '<path class="line" d="' + d + '" stroke="' + color + '"></path></svg>';
  }

  /* ---------------- KPI card con tendencia de ciclos ----------------
     Tarjeta con gráfico de 45 días (3 ciclos de 15) y animación: una
     bolita recorre la línea de lo más antiguo a lo más actual.            */
  var MS_RECORRIDO = 10000;  /* duración del recorrido completo */
  var MS_ESPERA = 5000;      /* tiempo que el valor final queda resaltado */

  /* P4: control manual de la animación */
  var ANIM_TERMINADA = false;
  var ANIM_PAUSADA = false;
  var tPausa = 0;

  function fmtCiclo(v, dec) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return n.toLocaleString('es-DO', {
      minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0
    });
  }

  /* SVG del gráfico de 45 puntos con los ciclos separados y la bolita. */
  function graficoCiclos(datos, porCiclo, color, unidad, dec, clave) {
    var n = datos.length;
    var w = 200, h = 42, pad = 3;
    var min = Math.min.apply(null, datos);
    var max = Math.max.apply(null, datos);
    var rango = (max - min) || 1;
    var paso = (w - pad * 2) / (n - 1);
    var pts = datos.map(function (v, i) {
      var x = pad + i * paso;
      var y = pad + (h - pad * 2) * (1 - (v - min) / rango);
      return [x, y];
    });
    var d = pts.map(function (p, i) {
      return (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }).join(' ');
    var area = d + ' L' + pts[n - 1][0].toFixed(1) + ' ' + h
             + ' L' + pts[0][0].toFixed(1) + ' ' + h + ' Z';
    var gid = 'grad' + clave;

    /* preserveAspectRatio por defecto: así la bolita es un círculo real */
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" '
      + 'role="img" aria-label="Tendencia de los últimos 3 ciclos">'
      + '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0%" stop-color="' + color + '" stop-opacity=".28"/>'
      + '<stop offset="100%" stop-color="' + color + '" stop-opacity="0"/>'
      + '</linearGradient></defs>';

    for (var c = 1; c < (porCiclo || []).length; c++) {
      var xc = pad + c * 15 * paso;
      svg += '<line class="cicloSep" x1="' + xc.toFixed(1) + '" y1="0" x2="'
           + xc.toFixed(1) + '" y2="' + h + '"/>';
    }

    svg += '<path class="area" d="' + area + '" fill="url(#' + gid + ')"/>';
    svg += '<path class="linea" d="' + d + '" stroke="' + color
         + '" data-linea="' + clave + '"/>';

    for (var k = 0; k < (porCiclo || []).length; k++) {
      var idx = Math.min((k + 1) * 15 - 1, n - 1);
      svg += '<circle class="puntoCiclo" cx="' + pts[idx][0].toFixed(1)
           + '" cy="' + pts[idx][1].toFixed(1) + '" r="2.2" stroke="' + color + '"/>';
    }

    /* La bolita arranca en el punto más antiguo */
    svg += '<circle class="bola-halo" data-halo="' + clave + '" cx="'
         + pts[0][0].toFixed(1) + '" cy="' + pts[0][1].toFixed(1) + '" r="6.5"/>';
    svg += '<circle class="bola" data-bola="' + clave + '" cx="'
         + pts[0][0].toFixed(1) + '" cy="' + pts[0][1].toFixed(1) + '" r="3.1"/>';
    svg += '</svg>';
    return svg;
  }

  function kpiCiclo(serie, cfg) {
    if (!serie) return '';
    var dec = (serie.unidad === '%') ? 1 : 0;
    var clave = cfg.k;
    var etiquetas = ['C1', 'C2', 'C3'];
    var ciclosHtml = (serie.por_ciclo || []).map(function (v, i) {
      return '<span><b>' + (etiquetas[i] || ('C' + (i + 1))) + '</b>'
        + '<em>' + fmtCiclo(v, dec) + (serie.unidad || '') + '</em></span>';
    }).join('');

    /* El valor arranca en el punto más antiguo: la animación lo lleva al
       valor actual y deja el delta medido contra ese mismo punto. */
    var inicial = serie.datos[0];

    return '<a class="kpi kpi-ciclo" href="' + esc(cfg.url) + '" data-kpi="' + clave + '"'
      + ' data-unidad="' + esc(serie.unidad || '') + '" data-dec="' + dec + '"'
      + ' data-mejor="' + esc(serie.mejor || 'up') + '"'
      + ' title="' + esc(cfg.titulo || serie.titulo) + '">'
      + '<div class="top"><span class="lab">' + esc(cfg.lab || serie.titulo) + '</span>'
      + '<span class="ico" aria-hidden="true">' + cfg.ico + '</span></div>'
      + '<div class="val" data-val>' + fmtCiclo(inicial, dec)
      + (serie.unidad ? '<small>' + esc(serie.unidad) + '</small>' : '') + '</div>'
      + '<div class="trend neutra" data-trend><span data-flecha>●</span> '
      + '<span data-delta>sin variación</span>'
      + ' <span class="vs">vs inicio del período</span></div>'
      + '<div class="grafico">'
      + graficoCiclos(serie.datos, serie.por_ciclo || [0, 0, 0], cfg.color,
                      serie.unidad, dec, clave)
      + '</div>'
      + '<div class="ciclos">' + ciclosHtml + '</div>'
      + '</a>';
  }

  /* ============================================================
     Motor de animación de las tarjetas
     ============================================================ */
  var KPIS_ANIM = [];
  var RAfKPI = null;
  var t0KPI = null;

  function prepararAnimacion(series, defs) {
    KPIS_ANIM = [];
    defs.forEach(function (d) {
      var serie = series[d.k];
      var card = document.querySelector('[data-kpi="' + d.k + '"]');
      if (!serie || !card) return;
      var linea = card.querySelector('.linea');
      var bola = card.querySelector('[data-bola]');
      var halo = card.querySelector('[data-halo]');
      if (!linea || !bola) return;
      var L = 0;
      try { L = linea.getTotalLength(); } catch (e) { L = 0; }
      KPIS_ANIM.push({
        clave: d.k,
        serie: serie,
        card: card,
        linea: linea,
        bola: bola,
        halo: halo,
        largo: L,
        datos: serie.datos,
        dec: (serie.unidad === '%') ? 1 : 0,
        unidad: serie.unidad || '',
        mejor: serie.mejor || 'up',
        inicial: serie.datos[0],
        valEl: card.querySelector('[data-val]'),
        trendEl: card.querySelector('[data-trend]'),
        deltaEl: card.querySelector('[data-delta]'),
        flechaEl: card.querySelector('[data-flecha]'),
        ultimoTxt: ''
      });
    });
    return KPIS_ANIM.length;
  }

  function pintarEstado(k, valor, esFinal) {
    var txt = fmtCiclo(valor, k.dec);
    if (txt !== k.ultimoTxt) {
      k.ultimoTxt = txt;
      k.valEl.innerHTML = txt + (k.unidad ? '<small>' + esc(k.unidad) + '</small>' : '');
    }
    k.valEl.classList.toggle('final', !!esFinal);

    var delta = valor - k.inicial;
    var umbral = k.dec ? 0.05 : 0.5;
    var clase = 'neutra';
    var flecha = '●';
    var texto;
    if (Math.abs(delta) < umbral) {
      texto = 'sin variación';
    } else {
      var sube = delta > 0;
      flecha = sube ? '▲' : '▼';
      clase = (sube === (k.mejor === 'up')) ? 'buena' : 'mala';
      texto = (sube ? '+' : '−') + fmtCiclo(Math.abs(delta), k.dec)
            + (k.unidad === '%' ? ' pp' : '');
    }
    k.trendEl.className = 'trend ' + clase;
    if (k.flechaEl) k.flechaEl.textContent = flecha;
    k.deltaEl.textContent = texto;
  }

  function moverBola(k, progreso) {
    if (!k.largo) return;
    var pt = null;
    try { pt = k.linea.getPointAtLength(k.largo * progreso); } catch (e) { return; }
    if (!pt) return;
    k.bola.setAttribute('cx', pt.x.toFixed(2));
    k.bola.setAttribute('cy', pt.y.toFixed(2));
    if (k.halo) {
      k.halo.setAttribute('cx', pt.x.toFixed(2));
      k.halo.setAttribute('cy', pt.y.toFixed(2));
    }
    /* valor interpolado en la posición exacta de la bolita */
    var n = k.datos.length;
    var idx = progreso * (n - 1);
    var i0 = Math.floor(idx);
    var frac = idx - i0;
    var v0 = k.datos[i0];
    var v1 = k.datos[Math.min(i0 + 1, n - 1)];
    pintarEstado(k, v0 + (v1 - v0) * frac, progreso >= 1);
  }

  function animarKPIs(ts) {
    if (t0KPI === null) t0KPI = ts;
    var t = ts - t0KPI;
    var cicloTotal = MS_RECORRIDO + MS_ESPERA;
    /* P4: la animación se ejecuta UNA vez por carga o actualización. Antes
       se repetía en bucle y las cifras cambiaban cada 15 s, de modo que el
       usuario nunca veía una cifra estable para decidir. */
    var fase = Math.min(t, cicloTotal);

    if (fase <= MS_RECORRIDO) {
      var p = fase / MS_RECORRIDO;
      KPIS_ANIM.forEach(function (k) { moverBola(k, p); });
    } else {
      /* reposo: valor de la fecha actual, en negro negrita */
      KPIS_ANIM.forEach(function (k) {
        var pt = null;
        try { pt = k.linea.getPointAtLength(k.largo); } catch (e) {}
        if (pt) {
          k.bola.setAttribute('cx', pt.x.toFixed(2));
          k.bola.setAttribute('cy', pt.y.toFixed(2));
          if (k.halo) {
            k.halo.setAttribute('cx', pt.x.toFixed(2));
            k.halo.setAttribute('cy', pt.y.toFixed(2));
          }
        }
        pintarEstado(k, k.serie.valor, true);
      });
    }
    if (t < cicloTotal) {
      RAfKPI = requestAnimationFrame(animarKPIs);
    } else {
      /* fin de la animación: la cifra final queda fija */
      RAfKPI = null;
      ANIM_TERMINADA = true;
      pintarBotonPausa();
    }
  }

  /* P4: botón de pausa / reanudar / repetir */
  function pintarBotonPausa() {
    var b = document.getElementById('kpi-pausa');
    if (!b) return;
    if (ANIM_PAUSADA) {
      b.innerHTML = '▶ Reanudar';
      b.setAttribute('aria-label', 'Reanudar la animación de los indicadores');
      b.title = 'Reanudar la animación';
    } else if (ANIM_TERMINADA) {
      b.innerHTML = '↻ Repetir';
      b.setAttribute('aria-label', 'Repetir la animación de los indicadores');
      b.title = 'Repetir la animación';
    } else {
      b.innerHTML = '❚❚ Pausar';
      b.setAttribute('aria-label', 'Pausar la animación de los indicadores');
      b.title = 'Pausar la animación';
    }
  }

  function alternarPausa() {
    if (ANIM_TERMINADA) {
      /* repetir desde el inicio */
      arrancarAnimacion();
      return;
    }
    ANIM_PAUSADA = !ANIM_PAUSADA;
    tPausa = performance.now();
    if (ANIM_PAUSADA) {
      if (RAfKPI) cancelAnimationFrame(RAfKPI);
      RAfKPI = null;
    } else {
      /* se descuenta el tiempo en pausa para no saltar la fase */
      if (t0KPI !== null) t0KPI += (performance.now() - tPausa);
      RAfKPI = requestAnimationFrame(animarKPIs);
    }
    pintarBotonPausa();
  }

  /* exponer al scope global: el botón se conecta desde otra etiqueta <script> */
  window.__gestionAlternarPausa = alternarPausa;

  function arrancarAnimacion() {
    if (!KPIS_ANIM.length) return;
    var reducido = false;
    try {
      reducido = window.matchMedia &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {}
    if (reducido) {
      /* sin animación: se muestra el valor actual directamente */
      KPIS_ANIM.forEach(function (k) {
        var pt = null;
        try { pt = k.linea.getPointAtLength(k.largo); } catch (e) {}
        if (pt) {
          k.bola.setAttribute('cx', pt.x.toFixed(2));
          k.bola.setAttribute('cy', pt.y.toFixed(2));
          if (k.halo) {
            k.halo.setAttribute('cx', pt.x.toFixed(2));
            k.halo.setAttribute('cy', pt.y.toFixed(2));
          }
        }
        pintarEstado(k, k.serie.valor, true);
      });
      return;
    }
    if (RAfKPI) cancelAnimationFrame(RAfKPI);
    t0KPI = null;
    ANIM_TERMINADA = false;
    ANIM_PAUSADA = false;
    pintarBotonPausa();
    RAfKPI = requestAnimationFrame(animarKPIs);
    /* el botón aparece solo si hay animación que controlar */
    var b = document.getElementById('kpi-pausa');
    if (b) b.hidden = false;
  }

  /* ---------------- Datos ---------------- */
  var D = {};
  var CLAVE_ULTIMO_OK = 'gestion.ultimo_dato_ok';

  /* P0-04: cada endpoint se sigue individualmente. Si alguno falla, la vista
     entra en estado de error y NO pinta ceros: antes, los catch devolvían {}
     y Promise.all siempre resolvía, mostrando 0 % / 0 como si fueran datos. */
  function getJSONSeguro(url, nombre) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).catch(function () {
      FALLOS.push(nombre || url);
      return { __error: true };
    });
  }

  var FALLOS = [];

  function cargarDatos() {
    FALLOS = [];
    return Promise.all([
      getJSONSeguro('/api/gobernanza', 'gobernanza'),
      getJSONSeguro('/api/riesgos', 'riesgos'),
      getJSONSeguro('/api/beneficios', 'beneficios'),
      getJSONSeguro('/api/portafolio', 'portafolio'),
      getJSONSeguro('/api/evm', 'evm'),
      getJSONSeguro('/api/issues', 'issues'),
      getJSONSeguro('/api/history', 'history'),
      getJSONSeguro('/api/snapshot', 'snapshot'),
      getJSONSeguro('/api/dependencias', 'dependencias'),
      getJSONSeguro('/api/kpis/ciclos', 'kpis_ciclos')
    ]).then(function (r) {
      if (FALLOS.length) {
        estadoErrorInicio(FALLOS);
        return;
      }
      D.gob = r[0] || {}; D.rg = r[1] || {}; D.bn = r[2] || {}; D.pf = r[3] || {};
      D.evm = r[4] || {}; D.is = r[5] || {}; D.hist = r[6] || {}; D.snap = r[7] || {};
      D.dep = r[8] || {};
      D.ciclos = r[9] || {};
      ocultarErrorInicio();
      try { localStorage.setItem(CLAVE_ULTIMO_OK, new Date().toISOString()); } catch (e) {}
      pintar();
    });
  }

  function fechaUltimoOk() {
    try {
      var iso = localStorage.getItem(CLAVE_ULTIMO_OK);
      if (!iso) return '';
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      if (window.APP_CFG && typeof APP_CFG.fecha === 'function') {
        return APP_CFG.fecha(d, { hora: true });
      }
      return d.toLocaleString('es-DO');
    } catch (e) { return ''; }
  }

  function estadoErrorInicio(fallos) {
    var banner = document.getElementById('gestionErrorBanner');
    var detalle = document.getElementById('gestionErrorDetalle');
    var ultimo = fechaUltimoOk();
    if (detalle) {
      detalle.textContent = 'No se pudo consultar: ' + fallos.join(', ') + '. ' +
        (ultimo ? 'Última actualización correcta: ' + ultimo + '.'
                : 'No hay una actualización correcta previa registrada en este navegador.');
    }
    if (banner) banner.hidden = false;
    var sub = document.getElementById('subHero');
    if (sub) sub.innerHTML = '<span style="color:#b91c1c">' +
      esc(T('inicio.error_actualizar', 'No se pudo actualizar el tablero. Los indicadores no están disponibles; use «Reintentar».')) +
      '</span>';
    /* Valores imposibles de confundir con datos reales */
    var kpis = document.getElementById('kpis');
    if (kpis) {
      kpis.innerHTML = [
        [T('inicio.kpi.sin_bloqueo', 'Iniciativas sin bloqueo'), '📁'], [T('inicio.kpi.bloqueos', 'Bloqueos de compuerta'), '🚦'],
        [T('inicio.kpi.riesgos', 'Riesgos críticos'), '🛡️'], [T('inicio.kpi.beneficios', 'Realización de beneficios'), '💎']
      ].map(function (d) {
        return '<div class="kpi kpi-error" role="group" aria-label="' + d[0] + ': sin datos">' +
          '<div class="top"><span class="lab">' + esc(d[0]) + '</span>' +
          '<span class="ico" aria-hidden="true">' + d[1] + '</span></div>' +
          '<div class="val">—</div><div class="trend mala">' + esc(T("inicio.no_disponible", "No disponible")) + '</div></div>';
      }).join('');
    }
    var bloque = '<div class="empty error" role="status">' + esc(T('inicio.error_seccion', 'No se pudo cargar esta sección.')) + ' ' +
      '<button type="button" class="gestion-error-retry-inline">' + esc(T('inicio.reintentar', 'Reintentar')) + '</button></div>';
    ['alertas', 'dominios', 'compuertas', 'actividad'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = bloque;
    });
    var cnt = document.getElementById('alCnt');
    if (cnt) cnt.textContent = '—';
    var pausa = document.getElementById('kpi-pausa');
    if (pausa) pausa.hidden = true;
    document.querySelectorAll('.gestion-error-retry-inline').forEach(function (b) {
      b.addEventListener('click', function () { reintentarInicio(); });
    });
  }

  function ocultarErrorInicio() {
    var banner = document.getElementById('gestionErrorBanner');
    if (banner) banner.hidden = true;
    var sub = document.getElementById('subHero');
    if (sub && /No se pudo/.test(sub.textContent || '')) sub.textContent = T('inicio.actualizando', 'Actualizando…');
  }

  function reintentarInicio() {
    var banner = document.getElementById('gestionErrorBanner');
    if (banner) banner.hidden = true;
    var sub = document.getElementById('subHero');
    if (sub) sub.textContent = T('inicio.subiendo', 'Cargando estado del portafolio…');
    var kpis = document.getElementById('kpis');
    if (kpis) {
      kpis.innerHTML = [0, 1, 2, 3].map(function () {
        return '<div class="kpi"><div class="skel" style="width:60%"></div>' +
          '<div class="skel" style="width:40%;height:26px;margin-top:8px"></div></div>';
      }).join('');
    }
    ['alertas', 'dominios', 'compuertas', 'actividad'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = '<div class="load">' + esc(T('inicio.cargando_seccion', 'Cargando…')) + '</div>';
    });
    cargarDatos().catch(function () { /* el estado de error ya se muestra */ });
  }

  var retryBtn = document.getElementById('gestionErrorRetry');
  if (retryBtn) retryBtn.addEventListener('click', reintentarInicio);
  var ocultarBtn = document.getElementById('gestionErrorOcultar');
  if (ocultarBtn) ocultarBtn.addEventListener('click', function () {
    var b = document.getElementById('gestionErrorBanner');
    if (b) b.hidden = true;
  });

  cargarDatos().catch(function (e) {
    estadoErrorInicio(['tablero']);
  });

  function pintar() {
    var s = null;
    try { s = JSON.parse(sessionStorage.getItem('gestion_sesion') || 'null'); } catch (e) {}
    var nombre = (s && (s.nombre || s.usuario)) || 'BRRD';
    var hora = new Date().getHours();
    var saludo = hora < 12 ? T('inicio.saludo.manana', 'Buenos días') : (hora < 19 ? T('inicio.saludo.tarde', 'Buenas tardes') : T('inicio.saludo.noche', 'Buenas noches'));
    $('saludo').innerHTML = saludo + ', <span>' + esc(nombre.split(' ')[0]) + '</span>';

    var fecha = new Date().toLocaleDateString('es-DO',
      { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    /* --- salud del portafolio --- */
    var gobRes = D.gob.resumen || {};
    var salud = D.gob.salud || {};
    var bloqueadas = num(gobRes.total_bloqueantes);
    var proys = num((D.pf.kpis || {}).proyectos) || num(gobRes.proyectos);
    var pctBueno = proys ? Math.round(((proys - num(gobRes.proyectos_con_bloqueos)) / proys) * 100) : 0;

    /* --- riesgos (claves reales del API: pct_criticos, riesgos_activos) --- */
    var rk = D.rg.kpis || {};
    var activos = num(rk.riesgos_activos);
    var criticos = Math.round(activos * num(rk.pct_criticos) / 100);
    if (!criticos) {
      criticos = (D.rg.riesgos || []).filter(function (r) {
        return String(r.nivel || '').toLowerCase().indexOf('crit') === 0;
      }).length;
    }
    var sinPlan = (D.rg.riesgos || []).filter(function (r) {
      return !(r.plan_accion || r.plan_mitigacion);
    }).length;

    /* --- beneficios --- */
    var bk = D.bn.kpis || {};
    var realiz = num(bk.realizacion_pct);

    /* --- tendencia real de SLA desde /api/history --- */
    var slaSerie = [];
    var slaCumpl = [];
    try {
      var hp = D.hist.sla_promedio || {};
      var fam = Object.keys(hp)[0];
      if (fam) slaSerie = (hp[fam] || []).slice(-30);
      var hc = D.hist.sla_cumplimiento || {};
      var fam2 = Object.keys(hc)[0];
      if (fam2) slaCumpl = (hc[fam2] || []).slice(-30);
    } catch (e) {}

    /* Brecha real contra la meta (dato del API, sin fabricar tendencia) */
    var brechaBen = num((D.bn.kpis || {}).brecha_pct);
    var enRiesgoBen = num((D.bn.kpis || {}).en_riesgo);

    /* --- Serie REAL de realizacion de beneficios ---
     Se construye con las mediciones que trae el registro (F11): para cada
     beneficio se calcula el % de avance hacia su meta y se promedia por
     fecha de medicion. Es una serie temporal verificable, no simulada. */
    function serieBeneficios() {
      var porFecha = {};
      (D.bn.beneficios || []).forEach(function (b) {
        var lb = Number(b.linea_base);
        var meta = Number(b.meta);
        if (!isFinite(lb) || !isFinite(meta) || meta === lb) return;
        (b.mediciones || []).forEach(function (m) {
          var f = m && m.fecha;
          var v = Number(m && m.valor);
          if (!f || !isFinite(v)) return;
          var pct = ((v - lb) / (meta - lb)) * 100;
          if (!isFinite(pct)) return;
          if (!porFecha[f]) porFecha[f] = [];
          porFecha[f].push(pct);
        });
      });
      var fechas = Object.keys(porFecha).sort();
      var serie = fechas.map(function (f) {
        var arr = porFecha[f];
        var suma = arr.reduce(function (a, b) { return a + b; }, 0);
        return suma / arr.length;
      });
      return { fechas: fechas, serie: serie };
    }
    var benSerie = serieBeneficios();

    /* Delta real de beneficios: ultima medicion vs la anterior */
    var deltaBen = null;
    if (benSerie.serie.length >= 2) {
      var ult = benSerie.serie[benSerie.serie.length - 1];
      var pen = benSerie.serie[benSerie.serie.length - 2];
      deltaBen = Math.round((ult - pen) * 10) / 10;
    }

    /* Delta real de SLA: ultimo punto vs el PRIMER punto con dato real.
       La serie arranca en 0 mientras la simulacion calienta; comparar
       contra ese cero daba un "+100 pp" enganoso. */
    function primerConDato(serie) {
      for (var k = 0; k < serie.length; k++) {
        if (Number(serie[k]) !== 0) return Number(serie[k]);
      }
      return serie.length ? Number(serie[0]) : null;
    }
    var deltaSLAPct = null;
    if (slaCumpl.length >= 2) {
      var baseSLA = primerConDato(slaCumpl);
      if (baseSLA !== null) {
        deltaSLAPct = Math.round((slaCumpl[slaCumpl.length - 1] - baseSLA) * 10) / 10;
      }
    }
    /* --- KPIs --- */
    /* --- KPIs con tendencia de 3 ciclos de 15 días ---
       Los valores reales siguen saliendo de los mismos endpoints; la serie
       de 45 días viene de /api/kpis/ciclos (simulada, anclada al valor real
       en el último punto). */
    var series = (D.ciclos && D.ciclos.series) || {};
    var defsKpi = [
      { k: 'iniciativas_sin_bloqueo', ico: '📁', lab: T('inicio.kpi.sin_bloqueo', 'Iniciativas sin bloqueo'),
        color: '#00529B', url: 'portafolio',
        titulo: T('inicio.kpi.sin_bloqueo_titulo', 'Iniciativas del portafolio sin bloqueos de compuerta. Tendencia de los últimos 3 ciclos de 15 días (último punto = valor real).') },
      { k: 'bloqueos_compuerta', ico: '🚦', lab: T('inicio.kpi.bloqueos', 'Bloqueos de compuerta'),
        color: '#E30613', url: 'gobernanza',
        titulo: T('inicio.kpi.bloqueos_titulo', 'Entregables ausentes y condiciones abiertas que impiden el Go. Tendencia de los últimos 3 ciclos de 15 días.') },
      { k: 'riesgos_criticos', ico: '🛡️', lab: T('inicio.kpi.riesgos', 'Riesgos críticos'),
        color: '#D97706', url: 'riesgos',
        titulo: T('inicio.kpi.riesgos_titulo', 'Riesgos en nivel Crítico (severidad 16–25). Tendencia de los últimos 3 ciclos de 15 días.') },
      { k: 'realizacion_beneficios', ico: '💎', lab: T('inicio.kpi.beneficios', 'Realización de beneficios'),
        color: '#0A7ABF', url: 'beneficios',
        titulo: T('inicio.kpi.beneficios_titulo', 'Beneficios prometidos efectivamente realizados. Tendencia de los últimos 3 ciclos de 15 días.') }
    ];

    var htmlKpis = defsKpi.map(function (d) {
      var serie = series[d.k];
      if (!serie) {
        /* Respaldo: si el endpoint de ciclos falla, se muestra el valor
           actual sin gráfico, nunca una tarjeta vacía. */
        var reales = {
          iniciativas_sin_bloqueo: [pctBueno, '%'], bloqueos_compuerta: [bloqueadas, ''],
          riesgos_criticos: [criticos, ''], realizacion_beneficios: [realiz, '%']
        }[d.k];
        var dec = reales[1] === '%' ? 1 : 0;
        return '<a class="kpi inactivo" href="' + esc(d.url) + '">'
          + '<div class="top"><span class="lab">' + esc(d.lab) + '</span>'
          + '<span class="ico" aria-hidden="true">' + d.ico + '</span></div>'
          + '<div class="val">' + fmtCiclo(reales[0], dec)
          + (reales[1] ? '<small>' + reales[1] + '</small>' : '') + '</div>'
          + '<div class="trend neutra">sin serie de ciclos</div></a>';
      }
      return kpiCiclo(serie, d);
    }).join('');

    $('kpis').innerHTML = htmlKpis;

    /* Arranca la animación: la bolita institucional recorre cada línea y
       los números avanzan en sincronía. El trazo de la línea lo dibuja CSS
       al cargar; el recorrido de la bolita lo mueve requestAnimationFrame. */
    prepararAnimacion(series, defsKpi);
    arrancarAnimacion();

    /* --- subtítulo --- */
    var partes = [esc(fecha),
                  '<b>' + fmt(proys) + '</b> iniciativas',
                  '<b>' + fmt(bloqueadas) + '</b> bloqueos activos'];
    if (deltaSLAPct !== null) {
      /* Sin variación no se dibuja un «=» (parece errata): se dice «estable» */
      if (Math.abs(deltaSLAPct) < 0.05) {
        partes.push('SLA estable en la serie');
      } else {
        partes.push('SLA ' + (deltaSLAPct > 0 ? '▲ +' : '▼ ')
                    + fmt(Math.abs(deltaSLAPct), 1) + ' pp en la serie');
      }
    }
    $('subHero').innerHTML = partes.join(' · ');

    /* --- alertas de atención --- */
    var als = [];

    /* 1. Gates con bloqueos */
    (gobRes.gates_con_bloqueos || []).slice(0, 4).forEach(function (g) {
      als.push({
        sev: 'crit', ico: '🚦',
        t: g.proyecto + ' bloqueada en ' + g.compuerta,
        d: (g.proyecto_nombre || '') + ' · ' + g.bloqueantes + ' bloqueante(s)',
        url: 'gobernanza?proyecto=' + encodeURIComponent(g.proyecto) + '#checklist',
        tag: g.compuerta
      });
    });

    /* 2. Riesgos críticos sin plan */
    var critSinPlan = (D.rg.riesgos || []).filter(function (r) {
      return String(r.nivel || '').toLowerCase().indexOf('crit') === 0 && !(r.plan_accion || r.plan_mitigacion);
    }).slice(0, 3);
    critSinPlan.forEach(function (r) {
      als.push({
        sev: 'crit', ico: '🛡️',
        t: r.id + ' crítico sin plan',
        d: (r.proyecto_nombre || r.proyecto) + ' · ' + (r.categoria || ''),
        url: 'riesgos', tag: 'RSG'
      });
    });

    /* 3. Issues vencidos */
    (D.is.vencidos || []).slice(0, 2).forEach(function (i) {
      als.push({
        sev: 'warn', ico: '🚧',
        t: i.id + ' vencido',
        d: (i.titulo || '') + ' · ' + (i.responsable || ''),
        url: 'issues', tag: i.prioridad || ''
      });
    });

    /* 4. Dependencias bloqueantes */
    (D.dep.bloqueantes || []).slice(0, 2).forEach(function (d) {
      als.push({
        sev: 'warn', ico: '🔗',
        t: 'Dependencia bloqueante',
        d: (d.proyecto || '') + ' → ' + (d.depende_de || ''),
        url: 'dependencias', tag: 'F18'
      });
    });

    /* 5. EVM en alerta */
    (D.evm.alertas || []).slice(0, 2).forEach(function (a) {
      als.push({
        sev: a.nivel === 'critico' || a.nivel === 'rojo' ? 'crit' : 'warn', ico: '📈',
        t: (a.proyecto || '') + ' · ' + (a.tipo || 'EVM'),
        d: a.mensaje || '',
        url: 'evm', tag: 'EVM'
      });
    });

    $('alCnt').textContent = als.length ? als.length + ' pendientes' : 'Sin pendientes';
    if (!als.length) {
      $('alertas').innerHTML = '<div class="empty">✅ Nada requiere atención inmediata.</div>';
    } else {
      $('alertas').innerHTML = als.slice(0, 9).map(function (a) {
        return '<a class="al ' + a.sev + '" href="' + esc(a.url) + '">'
          + '<span class="ai" aria-hidden="true">' + a.ico + '</span>'
          + '<span class="ab"><span class="at">' + esc(a.t) + '</span>'
          + '<span class="ad">' + esc(a.d) + '</span></span>'
          + (a.tag ? '<span class="ago">' + esc(a.tag) + '</span>' : '')
          + '</a>';
      }).join('');
    }

    /* --- salud por dominio --- */
    var domData = {};
    (D.pf.proyectos || []).forEach(function (p) {
      var d = p.dominio || 'Otros';
      if (!domData[d]) domData[d] = { n: 0, avance: 0, riesgo: 0 };
      domData[d].n++;
      domData[d].avance += num(p.avance);
      if (String(p.riesgo || '').toLowerCase() === 'alto') domData[d].riesgo++;
    });
    var colores = {
      'Tecnología': '#00529B', 'Operaciones': '#0A7ABF', 'Negocio': '#16a34a',
      'Datos': '#7c3aed', 'Cumplimiento': '#d97706'
    };
    var domHtml = Object.keys(domData).sort().map(function (d) {
      var v = domData[d];
      var pct = v.n ? Math.round((v.avance / v.n) * 100) : 0;
      var col = colores[d] || '#5b6b80';
      return '<div class="dom-row">'
        + '<div class="dh"><span class="n">' + esc(d) + '</span>'
        + '<span class="v">' + pct + '% · ' + v.n + ' proy.</span></div>'
        + '<div class="bar"><i style="width:' + pct + '%;background:' + col + '"></i></div>'
        + '</div>';
    }).join('');
    $('dominios').innerHTML = domHtml || '<div class="empty">' + esc(T('inicio.sin_datos_dominio', 'Sin datos de dominio.')) + '</div>';

    /* --- compuertas --- */
    var porC = gobRes.por_compuerta || {};
    var nombres = gobRes.por_compuerta_nombre || {};
    var orden = ['G0', 'G1', 'G2', 'G3', 'G4', 'G5', 'G6'];
    var maxC = Math.max.apply(null, orden.map(function (g) { return num(porC[g]); }).concat([1]));
    $('compuertas').innerHTML = orden.map(function (g) {
      var n = num(porC[g]);
      var hot = n === maxC && n > 0;
      return '<a class="gate' + (hot ? ' hot' : '') + (n === 0 ? ' zero' : '') + '"'
        + ' href="gobernanza" title="' + n + ' iniciativas en ' + g + '">'
        + '<div class="gc">' + g + '</div>'
        + '<div class="gn">' + n + '</div>'
        + '<div class="gl">' + esc(nombres[g] || '') + '</div></a>';
    }).join('');

    /* --- gráfica SLA --- */
    pintarChartSLA();

    /* --- actividad --- */
    var evs = (D.snap.eventos || []).slice(-14).reverse();
    if (!evs.length) {
      $('actividad').innerHTML = '<div class="empty">Sin eventos recientes.</div>';
    } else {
      $('actividad').innerHTML = evs.map(function (e) {
        var t = e.ts ? new Date(e.ts * 1000).toLocaleTimeString('es-DO',
          { hour: '2-digit', minute: '2-digit' }) : '—';
        return '<div class="act-row">'
          + '<span class="t">' + esc(t) + '</span>'
          + '<span class="g">' + esc(e.agente || '') + '</span>'
          + '<span class="p">' + esc(e.accion || '') + ' · ' + esc(e.proceso || '') + '</span>'
          + '</div>';
      }).join('');
    }
  }

  var chartSLA = null;
  function pintarChartSLA() {
    if (typeof Chart === 'undefined') return;
    var cv = document.getElementById('chartSLA');
    if (!cv) return;
    var hp = D.hist.sla_promedio || {};
    var fams = Object.keys(hp);
    if (!fams.length) return;

    var colores = ['#00529B', '#7c3aed', '#0A7ABF', '#16a34a'];
    var labels = [];
    var len = Math.max.apply(null, fams.map(function (f) { return (hp[f] || []).length; }));
    for (var i = 0; i < len; i++) labels.push(i + 1);

    var datasets = fams.map(function (f, ix) {
      return {
        label: f,
        data: (hp[f] || []).map(function (v) { return num(v); }),
        borderColor: colores[ix % colores.length],
        backgroundColor: colores[ix % colores.length] + '22',
        borderWidth: 1.5, tension: 0.35, pointRadius: 0, fill: false
      };
    });

    if (chartSLA) { chartSLA.destroy(); }
    chartSLA = new Chart(cv, {
      type: 'line',
      data: { labels: labels, datasets: datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 8, boxHeight: 8, font: { size: 9.5 }, usePointStyle: true }
          },
          tooltip: {
            callbacks: {
              label: function (c) {
                return c.dataset.label + ': ' + fmt(c.parsed.y, 1) + ' min';
              }
            }
          }
        },
        scales: {
          x: { display: false },
          y: {
            /* 8.2 — Unidades coherentes: MINUTOS en el eje, igual que el
               tooltip. Decimales adaptativos para no mostrar "0,1 mm".
               beginAtZero desactivado: si el eje arranca en cero con series
               de 0,8–1,3 min, la variación real se aplasta y la línea
               parece plana. */
            beginAtZero: false,
            min: 0,            /* un tiempo de atencion no puede ser negativo */
            grace: '8%',
            title: {
              display: true,
              text: 'Tiempo medio de atención (minutos)',
              color: '#5b6b80',
              font: { size: 9.5, weight: '600' }
            },
            grid: { color: '#eef2f6' },
            ticks: {
              font: { size: 9 },
              maxTicksLimit: 5,
              /* Decimales segun el rango real de la serie: con rangos
                 pequenos 1 decimal producia etiquetas repetidas. */
              callback: function (v) {
                var n = Number(v);
                var rango = 1;
                try {
                  if (chartSLA && chartSLA.scales && chartSLA.scales.y) {
                    rango = chartSLA.scales.y.max - chartSLA.scales.y.min;
                  }
                } catch (e) {}
                var dec = rango >= 20 ? 0 : (rango >= 2 ? 1 : 2);
                var txt = n.toFixed(dec).replace('.', ',');
                return txt + ' min';
              }
            }
          }
        }
      }
    });
  }
})();
