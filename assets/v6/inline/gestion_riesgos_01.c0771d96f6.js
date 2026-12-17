/* V6.1 · ARQ-07: extraído de gestion_riesgos (bloque inline) */

(function () {
  'use strict';

  /* ======================================================================
     A2 · Riesgo cuantitativo de cartera.
     Consume la API cableada del aplicativo `GET /api/riesgo-cuantitativo`
     (contrato {ok, informe}); si no responde, calcula en el navegador el
     MISMO modelo (espejo de backend/riesgo_cuantitativo.py) con el catálogo
     de `/api/portafolio`. También consulta el registro F05 (`/api/riesgos`)
     solo para mostrar su conteo. La página se sirve por la ruta limpia
     /gestion/riesgos (el .html es alias) del catch-all estático.
     ====================================================================== */

  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return window.esc(v); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function mm(v) {
    var n = num(v);
    if (Math.abs(n) >= 1000000) { return 'RD$ ' + (n / 1000000).toLocaleString('es-DO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MM'; }
    return 'RD$ ' + n.toLocaleString('es-DO', { maximumFractionDigits: 0 });
  }
  function pct(v) {
    return num(v).toLocaleString('es-DO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
  }
  function pct0(v) { return num(v).toLocaleString('es-DO', { maximumFractionDigits: 0 }) + ' %'; }
  function n0(v) { return num(v).toLocaleString('es-DO', { maximumFractionDigits: 0 }); }
  function umbralClase(valor) {
    if (valor >= 15) { return 'rc-rojo'; }
    if (valor >= 8) { return 'rc-naranja'; }
    if (valor >= 3) { return 'rc-amarillo'; }
    return 'rc-verde';
  }
  function badgeNivel(nivel) {
    var mapa = { Bajo: 'rc-verde', Medio: 'rc-amarillo', Alto: 'rc-naranja', Critico: 'rc-rojo', Crítico: 'rc-rojo' };
    return '<span class="rc-badge ' + (mapa[nivel] || 'rc-neutro') + '">' + esc(nivel) + '</span>';
  }
  function aviso(texto, clase) {
    var caja = $('rc-aviso');
    caja.innerHTML = texto || '';
    caja.className = 'rc-aviso' + (clase ? ' ' + clase : '');
    caja.style.display = texto ? 'block' : 'none';
  }

  /* ======================================================================
     Modelo espejo del backend (mismas escalas y fórmulas)
     ====================================================================== */
  var VERSION = 'A2-1';
  var MONEDA = 'DOP';
  var HORIZONTE = 3;
  var SEMILLA = 20260220;
  var ITER_UI = 2000;
  var PROB_MAT = { Bajo: 0.25, Medio: 0.45, Alto: 0.65 };
  var FACTOR_COSTO = { Bajo: 0.06, Medio: 0.12, Alto: 0.20 };
  var FACTOR_BENEFICIO = { Bajo: 0.06, Medio: 0.14, Alto: 0.24 };
  var PROB_REALIZACION = { Bajo: 0.92, Medio: 0.82, Alto: 0.68 };
  var SIGMA_COSTO = 0.40;
  var SIGMA_BENEFICIO = 0.45;
  var CORR_EXPLICADA = 0.65;
  var SENS_TORNADO = 0.20;
  var DRIVERS = [
    { id: 'Costo', nombre: 'Costo (sobrecosto)' },
    { id: 'Cronograma', nombre: 'Cronograma (retraso)' },
    { id: 'Beneficio', nombre: 'Beneficio (realización)' },
    { id: 'Regulatorio', nombre: 'Cumplimiento regulatorio' },
    { id: 'Terceros', nombre: 'Terceros y proveedores' },
    { id: 'Tecnologia', nombre: 'Ejecución tecnológica' }
  ];
  var FACTORES = ['Ejecución tecnológica', 'Demanda y negocio', 'Cumplimiento y terceros'];
  var CARGAS = {
    Costo: { F1: 0.55, F2: 0.20, F3: 0.25 },
    Cronograma: { F1: 0.60, F2: 0.15, F3: 0.20 },
    Beneficio: { F1: 0.25, F2: 0.65, F3: 0.10 },
    Regulatorio: { F1: 0.20, F2: 0.10, F3: 0.70 },
    Terceros: { F1: 0.45, F2: 0.15, F3: 0.55 },
    Tecnologia: { F1: 0.75, F2: 0.20, F3: 0.15 }
  };
  var PESOS_DOMINIO = {
    'Tecnología': { Costo: 0.20, Cronograma: 0.25, Beneficio: 0.05, Regulatorio: 0.05, Terceros: 0.15, Tecnologia: 0.30 },
    'Operaciones': { Costo: 0.25, Cronograma: 0.25, Beneficio: 0.20, Regulatorio: 0.05, Terceros: 0.15, Tecnologia: 0.10 },
    'Negocio': { Costo: 0.20, Cronograma: 0.15, Beneficio: 0.45, Regulatorio: 0.05, Terceros: 0.10, Tecnologia: 0.05 },
    'Datos': { Costo: 0.20, Cronograma: 0.20, Beneficio: 0.20, Regulatorio: 0.05, Terceros: 0.10, Tecnologia: 0.25 },
    'Cumplimiento': { Costo: 0.15, Cronograma: 0.15, Beneficio: 0.05, Regulatorio: 0.40, Terceros: 0.20, Tecnologia: 0.05 }
  };
  var NIVELES = [
    { nivel: 'Bajo', hasta: 3.0, color: 'verde' },
    { nivel: 'Medio', hasta: 8.0, color: 'amarillo' },
    { nivel: 'Alto', hasta: 15.0, color: 'naranja' },
    { nivel: 'Critico', hasta: 100.0, color: 'rojo' }
  ];
  var SUPUESTOS = [
    'Modelo de demostración, no una predicción contable: las cifras dependen de los supuestos de calibración y deben validarse con el cliente.',
    'Probabilidad de materialización del costo: Bajo 25 %, Medio 45 %, Alto 65 %.',
    'Exposición de costo base sobre presupuesto: Bajo 6 %, Medio 12 %, Alto 20 %, ajustada por complejidad.',
    'Beneficio en riesgo sobre 3 años de beneficio anual, con factor de exposición Bajo 6 %, Medio 14 %, Alto 24 %.',
    'Probabilidad de realización del beneficio: Bajo 92 %, Medio 82 %, Alto 68 %, ajustada por complejidad y mandatoriedad.',
    'VAN ajustado = VAN del catálogo − pérdida esperada (costo no realizado + beneficio no realizado).',
    'Correlaciones: modelo de 3 factores latentes con cargas documentadas; el cliente debe reemplazarlo por su matriz histórica.',
    'Monte Carlo con multiplicadores lognormales que preservan la media y variables normales correlacionadas por Cholesky; semilla fija.'
  ];

  function texto(v) {
    return String(v == null ? '' : v).toLowerCase()
      .replace(/á/g, 'a').replace(/é/g, 'e').replace(/í/g, 'i')
      .replace(/ó/g, 'o').replace(/ú/g, 'u').replace(/ü/g, 'u');
  }
  function nivelRiesgoProyecto(p) {
    var s = texto(p && p.riesgo);
    if (s.indexOf('alt') === 0 || s.indexOf('alto') >= 0 || s.indexOf('crit') >= 0) { return 'Alto'; }
    if (s.indexOf('med') === 0 || s.indexOf('medio') >= 0) { return 'Medio'; }
    return 'Bajo';
  }
  function complejidadProyecto(p) {
    var c = Math.round(num(p && p.complejidad) || 3);
    return Math.max(1, Math.min(5, c));
  }
  function pesosDominio(p) {
    var pesos = PESOS_DOMINIO[(p && p.dominio) || 'Operaciones'];
    if (!pesos) {
      pesos = {};
      DRIVERS.forEach(function (d) { pesos[d.id] = 1 / DRIVERS.length; });
    }
    var total = 0;
    DRIVERS.forEach(function (d) { total += num(pesos[d.id]); });
    var salida = {};
    DRIVERS.forEach(function (d) { salida[d.id] = total ? num(pesos[d.id]) / total : 0; });
    return salida;
  }
  function nivelCuantitativo(indice) {
    for (var i = 0; i < NIVELES.length; i++) {
      if (indice < NIVELES[i].hasta || i === NIVELES.length - 1) {
        return { nivel: NIVELES[i].nivel, color: NIVELES[i].color };
      }
    }
    return NIVELES[NIVELES.length - 1];
  }
  function modelo(p) {
    var nivel = nivelRiesgoProyecto(p);
    var complejidad = complejidadProyecto(p);
    var presupuesto = Math.max(0, num(p.presupuesto));
    var beneficioAnual = Math.max(0, num(p.beneficio_anual));
    var van = num(p.van);
    var probabilidad = PROB_MAT[nivel];
    var factorCosto = FACTOR_COSTO[nivel] * (0.80 + 0.06 * complejidad);
    var factorBeneficio = FACTOR_BENEFICIO[nivel] * (0.90 + 0.04 * complejidad);
    var exposicion = presupuesto * factorCosto;
    var beneficioRiesgo = beneficioAnual * HORIZONTE * factorBeneficio;
    var realizacion = PROB_REALIZACION[nivel] - 0.02 * (complejidad - 1);
    if (String(p.mandatorio || '').trim().toUpperCase() === 'S') { realizacion += 0.03; }
    realizacion = Math.max(0.50, Math.min(0.98, realizacion));
    var perdidaCosto = exposicion * probabilidad;
    var beneficioNoRealizado = beneficioRiesgo * (1 - realizacion);
    var perdida = perdidaCosto + beneficioNoRealizado;
    var vanAjustado = van - perdida;
    var indice = presupuesto > 0 ? (100 * perdida / presupuesto) : 0;
    var clasificacion = nivelCuantitativo(indice);
    return {
      id: p.id, nombre: p.nombre, dominio: p.dominio, unidad: p.unidad,
      estado: p.estado, tipo: p.tipo, mandatorio: p.mandatorio,
      riesgo: nivel, complejidad: complejidad,
      presupuesto: presupuesto, beneficio_anual: beneficioAnual, van: van,
      tir: num(p.tir),
      probabilidad_materializacion: Math.round(probabilidad * 1000) / 10,
      exposicion_costo: Math.round(exposicion * 100) / 100,
      perdida_esperada_costo: Math.round(perdidaCosto * 100) / 100,
      beneficio_en_riesgo: Math.round(beneficioRiesgo * 100) / 100,
      probabilidad_realizacion: Math.round(realizacion * 1000) / 10,
      beneficio_no_realizado: Math.round(beneficioNoRealizado * 100) / 100,
      perdida_esperada: Math.round(perdida * 100) / 100,
      van_ajustado: Math.round(vanAjustado * 100) / 100,
      indice_riesgo_pct: Math.round(indice * 100) / 100,
      nivel_cuantitativo: clasificacion.nivel,
      color_cuantitativo: clasificacion.color,
      moneda: MONEDA
    };
  }

  function carteraLocal(proyectos, filtros) {
    var f = filtros || {};
    var t = texto(f.texto);
    var filas = [];
    proyectos.forEach(function (p) {
      if (f.dominio && texto(p.dominio) !== texto(f.dominio)) { return; }
      if (f.estado && texto(p.estado) !== texto(f.estado)) { return; }
      if (t) {
        var campos = texto([p.id, p.nombre, p.dominio, p.unidad].join(' '));
        if (campos.indexOf(t) < 0) { return; }
      }
      var fila = modelo(p);
      if (f.nivel && fila.nivel_cuantitativo !== f.nivel) { return; }
      filas.push(fila);
    });
    var orden = f.orden || 'perdida_esperada';
    filas.sort(function (a, b) {
      var va = num(a[orden]), vb = num(b[orden]);
      return vb - va;
    });
    return filas;
  }

  function resumenLocal(filas) {
    var acc = {
      presupuesto: 0, beneficio_anual: 0, van: 0, exposicion: 0,
      beneficio_riesgo: 0, perdida_costo: 0, beneficio_no_realizado: 0, perdida: 0
    };
    var porDominio = {}, porNivel = {};
    var beneficioPonderado = 0;
    filas.forEach(function (r) {
      acc.presupuesto += r.presupuesto; acc.beneficio_anual += r.beneficio_anual;
      acc.van += r.van; acc.exposicion += r.exposicion_costo;
      acc.beneficio_riesgo += r.beneficio_en_riesgo;
      acc.perdida_costo += r.perdida_esperada_costo;
      acc.beneficio_no_realizado += r.beneficio_no_realizado;
      acc.perdida += r.perdida_esperada;
      beneficioPonderado += r.probabilidad_realizacion * r.beneficio_en_riesgo;
      var d = porDominio[r.dominio || 'Sin dominio'];
      if (!d) { d = porDominio[r.dominio || 'Sin dominio'] = { dominio: r.dominio || 'Sin dominio', proyectos: 0, presupuesto: 0, exposicion_costo: 0, beneficio_en_riesgo: 0, perdida_esperada: 0 }; }
      d.proyectos += 1; d.presupuesto += r.presupuesto; d.exposicion_costo += r.exposicion_costo;
      d.beneficio_en_riesgo += r.beneficio_en_riesgo; d.perdida_esperada += r.perdida_esperada;
      var n = porNivel[r.nivel_cuantitativo];
      if (!n) { n = porNivel[r.nivel_cuantitativo] = { nivel: r.nivel_cuantitativo, proyectos: 0, perdida_esperada: 0, presupuesto: 0, color: r.color_cuantitativo }; }
      n.proyectos += 1; n.perdida_esperada += r.perdida_esperada; n.presupuesto += r.presupuesto;
    });
    var ordenadas = filas.slice().sort(function (a, b) { return b.perdida_esperada - a.perdida_esperada; });
    var perdidaTop5 = 0;
    ordenadas.slice(0, 5).forEach(function (r) { perdidaTop5 += r.perdida_esperada; });
    var dominios = [];
    for (var k in porDominio) {
      if (Object.prototype.hasOwnProperty.call(porDominio, k)) {
        var d2 = porDominio[k];
        d2.perdida_pct = acc.perdida ? Math.round(1000 * d2.perdida_esperada / acc.perdida) / 10 : 0;
        dominios.push(d2);
      }
    }
    dominios.sort(function (a, b) { return b.perdida_esperada - a.perdida_esperada; });
    var niveles = [];
    NIVELES.forEach(function (nn) {
      if (porNivel[nn.nivel]) { niveles.push(porNivel[nn.nivel]); }
    });
    return {
      ok: true, moneda: MONEDA, proyectos: filas.length,
      presupuesto_total: acc.presupuesto, beneficio_anual_total: acc.beneficio_anual,
      van_total: acc.van,
      exposicion_costo_total: acc.exposicion,
      beneficio_en_riesgo_total: acc.beneficio_riesgo,
      valor_en_riesgo_total: acc.exposicion + acc.beneficio_riesgo,
      perdida_esperada_costo: acc.perdida_costo,
      beneficio_no_realizado: acc.beneficio_no_realizado,
      perdida_esperada_total: acc.perdida,
      perdida_esperada_pct_presupuesto: acc.presupuesto ? Math.round(1000 * acc.perdida / acc.presupuesto) / 10 : 0,
      van_ajustado_total: acc.van - acc.perdida,
      van_ajustado_pct: acc.van ? Math.round(1000 * (acc.van - acc.perdida) / acc.van) / 10 : 0,
      realizacion_media_pct: acc.beneficio_riesgo ? Math.round(1000 * beneficioPonderado / acc.beneficio_riesgo) / 10 : 0,
      concentracion_top5_pct: acc.perdida ? Math.round(1000 * perdidaTop5 / acc.perdida) / 10 : 0,
      top5_perdida: perdidaTop5,
      por_nivel_cuantitativo: niveles,
      por_dominio: dominios,
      top: ordenadas.slice(0, 10),
      supuestos: SUPUESTOS
    };
  }

  /* ---------- Correlaciones ---------- */
  function matrizCorrelacion() {
    var ids = DRIVERS.map(function (d) { return d.id; });
    return ids.map(function (a, i) {
      return ids.map(function (b, j) {
        if (i === j) { return 1.0; }
        var suma = 0;
        ['F1', 'F2', 'F3'].forEach(function (f) { suma += CARGAS[a][f] * CARGAS[b][f]; });
        return Math.round(suma * 10000) / 10000;
      });
    });
  }
  function cholesky(m) {
    var n = m.length, bajo = [], i, j, k, suma;
    for (i = 0; i < n; i++) { bajo.push(new Array(n)); for (j = 0; j < n; j++) { bajo[i][j] = 0; } }
    for (i = 0; i < n; i++) {
      for (j = 0; j <= i; j++) {
        suma = 0;
        for (k = 0; k < j; k++) { suma += bajo[i][k] * bajo[j][k]; }
        if (i === j) { bajo[i][j] = Math.sqrt(Math.max(m[i][i] - suma, 1e-12)); }
        else { bajo[i][j] = (m[i][j] - suma) / bajo[j][j]; }
      }
    }
    return bajo;
  }
  function correlacionesLocal() {
    var ids = DRIVERS.map(function (d) { return d.id; });
    var matriz = matrizCorrelacion();
    var pares = [];
    for (var i = 0; i < ids.length; i++) {
      for (var j = i + 1; j < ids.length; j++) {
        var r = matriz[i][j];
        var lectura = 'Correlación ' + (Math.abs(r) >= 0.6 ? 'fuerte' : Math.abs(r) >= 0.35 ? 'moderada' : Math.abs(r) >= 0.15 ? 'baja' : 'muy baja') +
          (r >= 0 ? ' positiva' : ' negativa') + ' (r = ' + r.toFixed(2) + ').';
        pares.push({ a: ids[i], b: ids[j], r: Math.round(r * 1000) / 1000, abs: Math.abs(r), lectura: lectura });
      }
    }
    pares.sort(function (a, b) { return b.abs - a.abs || (a.a < b.a ? -1 : 1); });
    var sumaAbs = 0, cuenta = 0;
    for (var p = 0; p < ids.length; p++) {
      for (var q = p + 1; q < ids.length; q++) { sumaAbs += Math.abs(matriz[p][q]); cuenta += 1; }
    }
    return {
      ok: true,
      drivers: DRIVERS.map(function (d) { return { id: d.id, nombre: d.nombre }; }),
      factores: FACTORES.map(function (f) { return { nombre: f }; }),
      cargas: CARGAS,
      matriz: matriz,
      pares_destacados: pares.slice(0, 5),
      promedio_abs: Math.round(1000 * sumaAbs / cuenta) / 1000,
      lectura: 'Correlaciones moderadas: mitigar un driver reduce el riesgo de los drivers con los que comparte factor. El par más acoplado de la matriz es ' +
        pares[0].a + '–' + pares[0].b + ' (r = ' + pares[0].r.toFixed(2) + ').'
    };
  }

  /* ---------- Tornado ---------- */
  function perdidaConDriver(driver, factor, proyectos) {
    var total = 0, logFactor = Math.log(Math.max(factor, 1e-9));
    proyectos.forEach(function (p) {
      var base = modelo(p);
      var peso = pesosDominio(p)[driver];
      if (!peso) { total += base.perdida_esperada; return; }
      var escala = Math.exp(logFactor * peso);
      var probabilidad = Math.min(1, PROB_MAT[base.riesgo] * escala);
      var realizacion = Math.max(0, Math.min(0.98, (base.probabilidad_realizacion / 100) / escala));
      total += base.exposicion_costo * probabilidad + base.beneficio_en_riesgo * (1 - realizacion);
    });
    return total;
  }
  function tornadoLocal(proyectos) {
    var base = 0;
    proyectos.forEach(function (p) { base += modelo(p).perdida_esperada; });
    var filas = DRIVERS.map(function (d) {
      var favorable = perdidaConDriver(d.id, 1 - SENS_TORNADO, proyectos);
      var adverso = perdidaConDriver(d.id, 1 + SENS_TORNADO, proyectos);
      return {
        driver: d.id, nombre: d.nombre,
        favorable: favorable, base: base, adverso: adverso,
        swing: adverso - favorable,
        swing_pct: base ? Math.round(1000 * (adverso - favorable) / base) / 10 : 0,
        delta_favorable: favorable - base, delta_adverso: adverso - base
      };
    });
    filas.sort(function (a, b) { return b.swing - a.swing; });
    filas.forEach(function (f, i) { f.orden = i + 1; });
    return {
      ok: true, moneda: MONEDA, base: base, filas: filas,
      sensibilidad_pct: SENS_TORNADO * 100,
      metodo: 'Sensibilidad uno-a-uno: se mejora o empeora cada driver un ' + (SENS_TORNADO * 100) + ' % y se recalcula la pérdida esperada de la cartera.',
      supuestos: SUPUESTOS
    };
  }

  /* ---------- Monte Carlo espejo ---------- */
  function Generador(semilla) {
    var M = 4294967296, A = 1664525, C = 1013904223;
    var s = Math.round(num(semilla) || SEMILLA);
    var estado = (s * 2654435761 + C) % M;
    if (estado === 0) { estado = 2463534242; }
    var cache = null;
    this.siguiente = function () { estado = (A * estado + C) % M; return estado; };
    this.uniforme = function () { return this.siguiente() / M; };
    this.normal = function () {
      if (cache !== null) { var v = cache; cache = null; return v; }
      var u1 = this.uniforme(); var u2 = this.uniforme();
      if (u1 <= 0) { u1 = 1e-12; }
      var radio = Math.sqrt(-2 * Math.log(u1)), angulo = 2 * Math.PI * u2;
      cache = radio * Math.sin(angulo);
      return radio * Math.cos(angulo);
    };
  }
  function percentil(ordenados, p) {
    var n = ordenados.length;
    if (!n) { return null; }
    if (p <= 0) { return ordenados[0]; }
    if (p >= 100) { return ordenados[n - 1]; }
    var k = Math.ceil(p / 100 * n) - 1;
    return ordenados[Math.max(0, Math.min(n - 1, k))];
  }
  function redondear(v) { return Math.round(num(v) * 100) / 100; }
  function resumenDist(valores) {
    var n = valores.length;
    if (!n) { return { n: 0, media: null, desviacion: null, minimo: null, maximo: null, p10: null, p50: null, p90: null }; }
    var ordenados = valores.slice().sort(function (a, b) { return a - b; });
    var suma = 0;
    ordenados.forEach(function (v) { suma += v; });
    var media = suma / n, varianza = 0;
    ordenados.forEach(function (v) { varianza += (v - media) * (v - media); });
    return {
      n: n, media: redondear(media), desviacion: redondear(Math.sqrt(varianza / n)),
      minimo: redondear(ordenados[0]), maximo: redondear(ordenados[n - 1]),
      p10: redondear(percentil(ordenados, 10)), p50: redondear(percentil(ordenados, 50)),
      p90: redondear(percentil(ordenados, 90))
    };
  }
  function histograma(valores, bins) {
    bins = bins || 12;
    if (!valores.length) { return []; }
    var minimo = Math.min.apply(null, valores), maximo = Math.max.apply(null, valores);
    if (maximo === minimo) { return [{ desde: redondear(minimo), hasta: redondear(maximo), n: valores.length }]; }
    var ancho = (maximo - minimo) / bins, conteos = new Array(bins);
    for (var b = 0; b < bins; b++) { conteos[b] = 0; }
    valores.forEach(function (v) {
      var i = Math.floor((v - minimo) / ancho);
      if (i >= bins) { i = bins - 1; }
      conteos[i] += 1;
    });
    return conteos.map(function (n, i) {
      return { desde: redondear(minimo + i * ancho), hasta: redondear(minimo + (i + 1) * ancho), n: n };
    });
  }
  function bloqueDist(valores) {
    var r = resumenDist(valores);
    r.histograma = histograma(valores, 12);
    return r;
  }
  function simularLocal(proyectos, iteraciones, semilla) {
    var total = Math.max(200, Math.min(20000, Math.round(num(iteraciones) || ITER_UI)));
    var s = Math.round(num(semilla) || SEMILLA);
    var matriz = matrizCorrelacion();
    var bajo = cholesky(matriz);
    var ids = DRIVERS.map(function (d) { return d.id; });
    var preparados = proyectos.map(function (p) {
      var base = modelo(p);
      var pesos = pesosDominio(p);
      var vector = ids.map(function (id) { return pesos[id]; });
      var varianza = 0;
      for (var i = 0; i < ids.length; i++) {
        for (var j = 0; j < ids.length; j++) {
          varianza += vector[i] * matriz[i][j] * vector[j];
        }
      }
      var raiz = Math.sqrt(varianza) || 1;
      return {
        base: base,
        pesos: vector.map(function (v) { return v / raiz; }),
        ruido: Math.sqrt(Math.max(0, 1 - CORR_EXPLICADA))
      };
    });
    var vanTotal = 0, presupuestoTotal = 0, beneficioRiesgoTotal = 0;
    preparados.forEach(function (prep) {
      vanTotal += prep.base.van;
      presupuestoTotal += prep.base.presupuesto;
      beneficioRiesgoTotal += prep.base.beneficio_en_riesgo;
    });
    var generador = new Generador(s);
    var perdidas = [], vans = [], costos = [], beneficios = [];
    for (var it = 0; it < total; it++) {
      var e = bajo.map(function () { return generador.normal(); });
      var normales = bajo.map(function (fila) {
        var suma = 0;
        for (var j = 0; j < fila.length; j++) { suma += fila[j] * e[j]; }
        return suma;
      });
      var costo = 0, beneficio = 0;
      preparados.forEach(function (prep) {
        var comun = 0;
        for (var k = 0; k < prep.pesos.length; k++) { comun += prep.pesos[k] * normales[k]; }
        var shock = Math.sqrt(CORR_EXPLICADA) * comun + prep.ruido * generador.normal();
        var probabilidad = PROB_MAT[prep.base.riesgo];
        var factorCosto = probabilidad * Math.exp(SIGMA_COSTO * shock - 0.5 * SIGMA_COSTO * SIGMA_COSTO);
        costo += prep.base.exposicion_costo * Math.min(1, Math.max(0, factorCosto));
        var noRealizado = 1 - prep.base.probabilidad_realizacion / 100;
        var factorBeneficio = noRealizado * Math.exp(SIGMA_BENEFICIO * shock - 0.5 * SIGMA_BENEFICIO * SIGMA_BENEFICIO);
        beneficio += prep.base.beneficio_en_riesgo * Math.min(1, Math.max(0, factorBeneficio));
      });
      var perdida = costo + beneficio;
      costos.push(costo); beneficios.push(beneficio); perdidas.push(perdida);
      vans.push(vanTotal - perdida);
    }
    function probabilidad(cond) {
      var cuenta = 0;
      cond.forEach(function (v) { if (v) { cuenta += 1; } });
      return Math.round(1000 * cuenta / total) / 10;
    }
    var contribuyentes = preparados.slice().sort(function (a, b) {
      return b.base.perdida_esperada - a.base.perdida_esperada;
    }).slice(0, 10).map(function (prep) {
      return {
        id: prep.base.id, nombre: prep.base.nombre, dominio: prep.base.dominio,
        nivel_cuantitativo: prep.base.nivel_cuantitativo,
        perdida_esperada: prep.base.perdida_esperada,
        participacion_pct: 0
      };
    });
    var perdidaBase = 0;
    preparados.forEach(function (prep) { perdidaBase += prep.base.perdida_esperada; });
    contribuyentes.forEach(function (c) {
      c.participacion_pct = perdidaBase ? Math.round(1000 * c.perdida_esperada / perdidaBase) / 10 : 0;
    });
    return {
      ok: true, iteraciones: total, semilla: s, moneda: MONEDA,
      horizonte_beneficio: HORIZONTE,
      van_total: vanTotal, presupuesto_total: presupuestoTotal,
      perdida: bloqueDist(perdidas),
      costo_extra: bloqueDist(costos),
      beneficio_no_realizado: bloqueDist(beneficios),
      van_ajustado: bloqueDist(vans),
      probabilidades: {
        van_ajustado_negativo_pct: probabilidad(vans.map(function (v) { return v < 0; })),
        perdida_sobre_5pct_presupuesto_pct: probabilidad(perdidas.map(function (v) { return v > 0.05 * presupuestoTotal; })),
        perdida_sobre_10pct_presupuesto_pct: probabilidad(perdidas.map(function (v) { return v > 0.10 * presupuestoTotal; })),
        perdida_sobre_15pct_presupuesto_pct: probabilidad(perdidas.map(function (v) { return v > 0.15 * presupuestoTotal; })),
        beneficio_realizado_80pct_pct: probabilidad(beneficios.map(function (v) { return v <= 0.20 * beneficioRiesgoTotal; })),
        costo_extra_sobre_10pct_presupuesto_pct: probabilidad(costos.map(function (v) { return v > 0.10 * presupuestoTotal; }))
      },
      contribuyentes: contribuyentes,
      correlacion_explicada_pct: Math.round(CORR_EXPLICADA * 1000) / 10,
      sigma_costo_pct: SIGMA_COSTO * 100,
      sigma_beneficio_pct: SIGMA_BENEFICIO * 100,
      supuestos: SUPUESTOS
    };
  }

  function construirInformeLocal(proyectos, iteraciones, semilla) {
    var filas = carteraLocal(proyectos, {});
    return {
      ok: true, version: VERSION, moneda: MONEDA,
      catalogos: {
        version: VERSION, moneda: MONEDA, horizonte_beneficio: HORIZONTE,
        drivers: DRIVERS, factores: FACTORES, cargas: CARGAS,
        pesos_dominio: PESOS_DOMINIO, niveles_cuantitativos: NIVELES,
        semilla_defecto: SEMILLA, supuestos: SUPUESTOS
      },
      resumen: resumenLocal(filas),
      cartera: filas,
      correlaciones: correlacionesLocal(),
      tornado: tornadoLocal(proyectos),
      simulacion: simularLocal(proyectos, iteraciones, semilla),
      supuestos: SUPUESTOS
    };
  }

  /* ======================================================================
     Estado y renderizado
     ====================================================================== */
  var ESTADO = { proyectos: [], filas: [], informe: null, modo: '', sel: null, graficos: {} };

  var COLORES_NIVEL = { Bajo: 'rc-verde', Medio: 'rc-amarillo', Alto: 'rc-naranja', Critico: 'rc-rojo' };

  function renderKpis(info) {
    var r = info.resumen;
    var kpis = [
      { lab: 'Presupuesto de la cartera', val: mm(r.presupuesto_total), sub: r.proyectos + ' proyectos · ' + MONEDA, clase: '' },
      { lab: 'Valor en riesgo', val: mm(r.valor_en_riesgo_total), sub: 'Costo expuesto + beneficio en riesgo', clase: '' },
      { lab: 'Pérdida esperada', val: mm(r.perdida_esperada_total), sub: pct(r.perdida_esperada_pct_presupuesto) + ' del presupuesto', clase: 'warn' },
      { lab: 'VAN ajustado esperado', val: mm(r.van_ajustado_total), sub: pct(r.van_ajustado_pct) + ' del VAN del catálogo', clase: r.van_ajustado_total >= 0 ? 'ok' : 'bad' },
      { lab: 'Realización media del beneficio', val: pct(r.realizacion_media_pct), sub: 'Ponderada por beneficio en riesgo', clase: r.realizacion_media_pct >= 80 ? 'ok' : 'warn' },
      { lab: 'Concentración top 5', val: pct(r.concentracion_top5_pct), sub: 'De la pérdida esperada total', clase: r.concentracion_top5_pct >= 60 ? 'bad' : 'warn' }
    ];
    $('rc-kpis').innerHTML = kpis.map(function (k) {
      return '<div class="rc-kpi ' + k.clase + '"><div class="lab">' + esc(k.lab) + '</div>' +
        '<div class="val">' + esc(k.val) + '</div><div class="sub2">' + esc(k.sub) + '</div></div>';
    }).join('');
  }

  function llenarFiltros(filas) {
    var dominios = {}, niveles = {};
    filas.forEach(function (f) {
      dominios[f.dominio || 'Sin dominio'] = 1;
      niveles[f.nivel_cuantitativo] = 1;
    });
    var selDominio = $('rc-f-dominio');
    var actualDominio = selDominio.value;
    selDominio.innerHTML = '<option value="">Todos los dominios</option>' +
      Object.keys(dominios).sort().map(function (d) { return '<option value="' + esc(d) + '">' + esc(d) + '</option>'; }).join('');
    selDominio.value = actualDominio;
    var selNivel = $('rc-f-nivel');
    var actualNivel = selNivel.value;
    selNivel.innerHTML = '<option value="">Todos los niveles</option>' +
      ['Bajo', 'Medio', 'Alto', 'Critico'].filter(function (n) { return niveles[n]; })
        .map(function (n) { return '<option value="' + n + '">' + n + '</option>'; }).join('');
    selNivel.value = actualNivel;
  }

  function filasFiltradas() {
    var filtros = {
      texto: $('rc-f-texto').value,
      dominio: $('rc-f-dominio').value,
      nivel: $('rc-f-nivel').value,
      orden: $('rc-f-orden').value
    };
    var t = texto(filtros.texto);
    var filas = ESTADO.filas.filter(function (f) {
      if (filtros.dominio && texto(f.dominio) !== texto(filtros.dominio)) { return false; }
      if (filtros.nivel && f.nivel_cuantitativo !== filtros.nivel) { return false; }
      if (t) {
        var campos = texto([f.id, f.nombre, f.dominio, f.unidad].join(' '));
        if (campos.indexOf(t) < 0) { return false; }
      }
      return true;
    });
    var orden = filtros.orden;
    filas.sort(function (a, b) { return num(b[orden]) - num(a[orden]); });
    return filas;
  }

  function renderCartera() {
    var filas = filasFiltradas();
    var totalPerdida = 0;
    filas.forEach(function (f) { totalPerdida += f.perdida_esperada; });
    $('rc-cartera-resumen').textContent = filas.length + ' de ' + ESTADO.filas.length +
      ' proyectos · pérdida esperada filtrada ' + mm(totalPerdida);
    var tbody = $('rc-tabla-cartera').getElementsByTagName('tbody')[0];
    if (!filas.length) {
      tbody.innerHTML = '<tr><td colspan="11"><div class="rc-vacio">Ningún proyecto coincide con los filtros.</div></td></tr>';
      return;
    }
    tbody.innerHTML = filas.map(function (f) {
      var claseSel = (ESTADO.sel && ESTADO.sel.id === f.id) ? ' class="sel"' : '';
      var claseNivel = COLORES_NIVEL[f.nivel_cuantitativo] || 'rc-neutro';
      var vanClase = f.van_ajustado >= 0 ? '' : ' style="color:#b91c1c;font-weight:700"';
      return '<tr data-id="' + esc(f.id) + '"' + claseSel + '>' +
        '<td class="rc-id"><button type="button" class="rc-fila-btn" data-fila="' + esc(f.id) + '"' +
        ' aria-label="Ver el detalle de riesgo cuantitativo del proyecto ' + esc(f.id) + '">' + esc(f.id) + '</button></td>' +
        '<td class="rc-proy">' + esc(f.nombre) + '<small>' + esc(f.unidad || '') + ' · ' + esc(f.estado || '') + '</small></td>' +
        '<td>' + esc(f.dominio || '—') + '</td>' +
        '<td><span class="rc-badge ' + (f.riesgo === 'Alto' ? 'rc-rojo' : f.riesgo === 'Medio' ? 'rc-amarillo' : 'rc-verde') + '">' + esc(f.riesgo) + '</span></td>' +
        '<td class="num">' + esc(mm(f.presupuesto)) + '</td>' +
        '<td class="num">' + esc(mm(f.exposicion_costo)) + '</td>' +
        '<td class="num">' + esc(mm(f.perdida_esperada)) + '</td>' +
        '<td class="num">' + esc(mm(f.beneficio_en_riesgo)) + '</td>' +
        '<td class="num">' + esc(pct(f.probabilidad_realizacion)) + '</td>' +
        '<td class="num"' + vanClase + '>' + esc(mm(f.van_ajustado)) + '</td>' +
        '<td><span class="rc-badge ' + claseNivel + '">' + esc(f.nivel_cuantitativo) + '</span>' +
        '<div style="font-size:10px;color:#5b6b80;margin-top:2px">índice ' + esc(f.indice_riesgo_pct.toFixed(1)) + ' %</div></td>' +
        '</tr>';
    }).join('');
    var filasDom = tbody.getElementsByTagName('tr');
    for (var i = 0; i < filasDom.length; i++) {
      filasDom[i].addEventListener('click', function () { seleccionar(this.getAttribute('data-id')); });
    }
  }

  function seleccionar(id) {
    var fila = null;
    ESTADO.filas.forEach(function (f) { if (f.id === id) { fila = f; } });
    if (!fila) { return; }
    ESTADO.sel = fila;
    renderDetalle(fila);
    renderCartera();
  }

  function renderDetalle(fila) {
    var pesos = pesosDominio({ dominio: fila.dominio });
    var reparto = DRIVERS.map(function (d) {
      return { nombre: d.nombre, peso: num(pesos[d.id]), atribuida: fila.perdida_esperada * num(pesos[d.id]) };
    }).sort(function (a, b) { return b.peso - a.peso; });
    var claseNivel = COLORES_NIVEL[fila.nivel_cuantitativo] || 'rc-neutro';
    var html = '<div class="rc-detalle-head"><h3>' + esc(fila.id) + ' · ' + esc(fila.nombre) + '</h3>' +
      '<div>' + badgeNivel(fila.nivel_cuantitativo) + ' <span class="rc-badge rc-neutro">riesgo ' + esc(fila.riesgo) + '</span> ' +
      '<span class="rc-badge ' + claseNivel + '">índice ' + esc(fila.indice_riesgo_pct.toFixed(1)) + ' %</span></div></div>' +
      '<div class="rc-det-grid">' +
      '<div class="rc-det-item"><div class="lab">Presupuesto</div><div class="val">' + esc(mm(fila.presupuesto)) + '</div></div>' +
      '<div class="rc-det-item"><div class="lab">Exposición de costo</div><div class="val">' + esc(mm(fila.exposicion_costo)) + '</div></div>' +
      '<div class="rc-det-item"><div class="lab">Pérdida esperada</div><div class="val">' + esc(mm(fila.perdida_esperada)) + '</div></div>' +
      '<div class="rc-det-item"><div class="lab">VAN ajustado</div><div class="val">' + esc(mm(fila.van_ajustado)) + '</div></div>' +
      '<div class="rc-det-item"><div class="lab">Prob. materialización costo</div><div class="val">' + esc(pct(fila.probabilidad_materializacion)) + '</div></div>' +
      '<div class="rc-det-item"><div class="lab">Beneficio en riesgo (3 años)</div><div class="val">' + esc(mm(fila.beneficio_en_riesgo)) + '</div></div>' +
      '<div class="rc-det-item"><div class="lab">Prob. realización beneficio</div><div class="val">' + esc(pct(fila.probabilidad_realizacion)) + '</div></div>' +
      '<div class="rc-det-item"><div class="lab">Complejidad</div><div class="val">' + esc(fila.complejidad) + ' / 5</div></div>' +
      '</div>' +
      '<table><caption class="sr-only">Reparto de la pérdida esperada del proyecto ' + esc(fila.id) + ' entre los seis drivers de riesgo.</caption><thead><tr><th scope="col">Driver</th><th scope="col" class="num">Peso</th><th scope="col" class="num">Pérdida atribuida</th></tr></thead><tbody>' +
      reparto.map(function (r) {
        return '<tr><td>' + esc(r.nombre) + '</td><td class="num">' + esc(pct(r.peso * 100)) +
          '</td><td class="num">' + esc(mm(r.atribuida)) + '</td></tr>';
      }).join('') + '</tbody></table>';
    $('rc-detalle').innerHTML = html;
  }

  /* Colores opacos (no rgba): el corrector de contraste de accesibilidad.js
     calcula el contraste sobre fondos planos; con alfa podía elegir texto
     blanco sobre un fondo claro. Todos los fondos llevan texto oscuro #0f172a. */
  function colorCorrelacion(r) {
    var v = Math.abs(r);
    if (v >= 0.6) { return '#fecaca'; }
    if (v >= 0.35) { return '#fde68a'; }
    if (v >= 0.15) { return '#bfdbfe'; }
    return '#e2e8f0';
  }
  function renderCorrelaciones(c) {
    var n = c.drivers.length;
    var celdas = '<div role="row"><div role="columnheader" class="rc-mh" aria-label="Driver"></div>';
    for (var h = 0; h < n; h++) { celdas += '<div role="columnheader" class="rc-mh" title="' + esc(c.drivers[h].nombre) + '">' + esc(c.drivers[h].id) + '</div>'; }
    celdas += '</div>';
    for (var i = 0; i < n; i++) {
      celdas += '<div role="row"><div role="rowheader" class="rc-mv" title="' + esc(c.drivers[i].nombre) + '">' + esc(c.drivers[i].id) + '</div>';
      for (var j = 0; j < n; j++) {
        var r = c.matriz[i][j];
        var estilo = 'background:' + colorCorrelacion(r);
        if (i === j) { estilo = 'background:#dbe7f1'; }
        celdas += '<div role="cell" class="rc-celda' + (i === j ? ' rc-diag' : '') + '" style="' + estilo + '" title="' +
          esc(c.drivers[i].id + ' · ' + c.drivers[j].id + ': r = ' + r.toFixed(2)) + '">' + esc(r.toFixed(2)) + '</div>';
      }
      celdas += '</div>';
    }
    $('rc-matriz-correlacion').innerHTML = celdas;
    $('rc-matriz-correlacion').style.gridTemplateColumns = '84px repeat(' + n + ', minmax(44px, 1fr))';
    $('rc-pares').innerHTML = c.pares_destacados.map(function (p) {
      return '<li><b>' + esc(p.a) + ' ↔ ' + esc(p.b) + '</b> · ' + esc(p.lectura) + '</li>';
    }).join('');
    $('rc-corr-lectura').textContent = c.lectura + ' Promedio |r| = ' + c.promedio_abs + '.';
  }

  function renderTornado(t) {
    $('rc-tornado-nota').textContent = t.metodo;
    var tbody = $('rc-tabla-tornado');
    var maximo = 0;
    t.filas.forEach(function (f) { maximo = Math.max(maximo, Math.abs(f.delta_favorable), Math.abs(f.delta_adverso)); });
    tbody.innerHTML = t.filas.map(function (f) {
      var favorable = Math.abs(f.delta_favorable), adverso = Math.abs(f.delta_adverso);
      var anchoF = maximo ? Math.round(100 * favorable / maximo) : 0;
      var anchoA = maximo ? Math.round(100 * adverso / maximo) : 0;
      return '<tr><td>' + esc(f.orden) + '</td><td>' + esc(f.nombre) + '</td>' +
        '<td class="num">' + esc(mm(f.favorable)) + '</td>' +
        '<td class="num">' + esc(mm(f.base)) + '</td>' +
        '<td class="num">' + esc(mm(f.adverso)) + '</td>' +
        '<td class="num"><div class="rc-barra"><span class="rel" style="width:' + anchoF + '%;background:#22c55e"></span>' +
        '<span class="rel adverso" style="width:' + anchoA + '%"></span><b>' + esc(mm(f.swing)) + '</b></div></td></tr>';
    }).join('');
    dibujarTornado(t);
  }

  function dibujarTornado(t) {
    var lienzo = $('rc-chart-tornado');
    if (typeof Chart === 'undefined') { return; }
    if (ESTADO.graficos.tornado) { ESTADO.graficos.tornado.destroy(); }
    ESTADO.graficos.tornado = new Chart(lienzo, {
      type: 'bar',
      data: {
        labels: t.filas.map(function (f) { return f.driver; }),
        datasets: [
          { label: 'Mejora 20 %', data: t.filas.map(function (f) { return f.delta_favorable / 1000000; }), backgroundColor: 'rgba(34,197,94,.75)' },
          { label: 'Empeora 20 %', data: t.filas.map(function (f) { return f.delta_adverso / 1000000; }), backgroundColor: 'rgba(239,68,68,.75)' }
        ]
      },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { callbacks: { label: function (ctx) { return ctx.dataset.label + ': ' + ctx.parsed.x.toLocaleString('es-DO', { maximumFractionDigits: 1 }) + ' MM DOP'; } } }
        },
        scales: {
          x: { title: { display: true, text: 'Δ pérdida esperada (millones DOP)' }, grid: { color: '#eef2f7' } },
          y: { grid: { display: false } }
        }
      }
    });
  }

  function renderSimulacion(s) {
    var chips = [
      '<span class="rc-chip">Iteraciones <b>' + esc(n0(s.iteraciones)) + '</b></span>',
      '<span class="rc-chip">Semilla <b>' + esc(s.semilla) + '</b></span>',
      '<span class="rc-chip">Pérdida P10–P90 <b>' + esc(mm(s.perdida.p10)) + ' – ' + esc(mm(s.perdida.p90)) + '</b></span>',
      '<span class="rc-chip">VAN ajustado P10–P90 <b>' + esc(mm(s.van_ajustado.p10)) + ' – ' + esc(mm(s.van_ajustado.p90)) + '</b></span>',
      '<span class="rc-chip">Correlación explicada <b>' + esc(pct(s.correlacion_explicada_pct)) + '</b></span>'
    ];
    $('rc-sim-chips').innerHTML = chips.join('');

    var probs = [
      { lab: 'Probabilidad de VAN ajustado negativo', val: s.probabilidades.van_ajustado_negativo_pct, malo: true },
      { lab: 'Probabilidad de pérdida > 5 % del presupuesto', val: s.probabilidades.perdida_sobre_5pct_presupuesto_pct },
      { lab: 'Probabilidad de pérdida > 10 % del presupuesto', val: s.probabilidades.perdida_sobre_10pct_presupuesto_pct, malo: true },
      { lab: 'Probabilidad de pérdida > 15 % del presupuesto', val: s.probabilidades.perdida_sobre_15pct_presupuesto_pct, malo: true },
      { lab: 'Probabilidad de realizar ≥ 80 % del beneficio en riesgo', val: s.probabilidades.beneficio_realizado_80pct_pct, bueno: true },
      { lab: 'Probabilidad de sobrecosto > 10 % del presupuesto', val: s.probabilidades.costo_extra_sobre_10pct_presupuesto_pct, malo: true }
    ];
    $('rc-probabilidades').innerHTML = probs.map(function (p) {
      return '<div class="rc-prob ' + (p.malo ? 'bad' : '') + '"><div class="p-lab">' + esc(p.lab) + '</div><div class="p-val">' + esc(pct(p.val)) + '</div></div>';
    }).join('');

    $('rc-histograma-nota').textContent = 'Distribución del VAN ajustado de la cartera (' + n0(s.iteraciones) +
      ' iteraciones, semilla ' + s.semilla + '). P50 = ' + mm(s.van_ajustado.p50) + '.';
    dibujarHistograma(s);

    var tbody = $('rc-contribuyentes');
    tbody.innerHTML = s.contribuyentes.map(function (c, i) {
      return '<tr><td>' + (i + 1) + '</td><td class="rc-proy">' + esc(c.nombre) + '<small>' + esc(c.id) + '</small></td>' +
        '<td>' + esc(c.dominio || '—') + '</td>' +
        '<td class="num">' + esc(mm(c.perdida_esperada)) + '</td>' +
        '<td class="num">' + esc(pct(c.participacion_pct)) + '</td>' +
        '<td>' + badgeNivel(c.nivel_cuantitativo) + '</td></tr>';
    }).join('');
  }

  function dibujarHistograma(s) {
    var lienzo = $('rc-histograma');
    if (typeof Chart === 'undefined') { return; }
    if (ESTADO.graficos.histograma) { ESTADO.graficos.histograma.destroy(); }
    var hist = s.van_ajustado.histograma;
    ESTADO.graficos.histograma = new Chart(lienzo, {
      type: 'bar',
      data: {
        labels: hist.map(function (b) { return (Math.round(b.desde / 10000) / 100).toLocaleString('es-DO') + '–' + (Math.round(b.hasta / 10000) / 100).toLocaleString('es-DO'); }),
        datasets: [{ label: 'Iteraciones', data: hist.map(function (b) { return b.n; }), backgroundColor: 'rgba(10,122,191,.72)' }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (ctx) { return ctx.parsed.y + ' iteraciones · VAN ajustado ' + ctx.label + ' MM DOP'; } } } },
        scales: {
          x: { title: { display: true, text: 'VAN ajustado (millones DOP)' }, ticks: { maxRotation: 40, minRotation: 0, font: { size: 9 } }, grid: { display: false } },
          y: { title: { display: true, text: 'Iteraciones' }, grid: { color: '#eef2f7' } }
        }
      }
    });
  }

  function renderMetodologia(info) {
    var supuestos = (info.catalogos && info.catalogos.supuestos) || info.supuestos || SUPUESTOS;
    $('rc-supuestos').innerHTML = supuestos.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
  }

  function renderInfo(info, modo) {
    ESTADO.informe = info;
    ESTADO.filas = info.cartera;
    renderKpis(info);
    llenarFiltros(info.cartera);
    renderCartera();
    renderCorrelaciones(info.correlaciones);
    renderTornado(info.tornado);
    renderSimulacion(info.simulacion);
    renderMetodologia(info);
    if (ESTADO.sel) {
      var actual = null;
      info.cartera.forEach(function (f) { if (ESTADO.sel && f.id === ESTADO.sel.id) { actual = f; } });
      if (actual) { ESTADO.sel = actual; renderDetalle(actual); }
    }
    $('rc-carga').style.display = 'none';
    $('rc-contenido').classList.remove('ux-hidden');
    $('rc-contenido').style.display = 'block';
    ESTADO.modo = modo;
    ESTADO.cargado = true;
    try { document.body.setAttribute('data-rc-modo', modo); } catch (e) {}
  }

  /* ======================================================================
     Carga de datos
     ====================================================================== */
  function leerIteraciones() { return Math.round(num($('rc-sim-iter').value) || ITER_UI); }
  function leerSemilla() { return Math.round(num($('rc-sim-semilla').value) || SEMILLA); }

  function cargarDesdeApi(iteraciones, semilla) {
    return fetch('/api/riesgo-cuantitativo?iteraciones=' + encodeURIComponent(iteraciones) +
      '&semilla=' + encodeURIComponent(semilla), { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) { throw new Error('HTTP ' + r.status); }
        return r.json();
      })
      .then(function (d) {
        /* Contrato cableado en main.py: {ok, informe:{...}}. Se acepta también
           el payload plano del módulo para no romper otras builds/servidores. */
        var info = (d && d.informe) ? d.informe : d;
        if (!d || d.ok === false || !info || info.ok === false ||
            !info.resumen || !info.cartera || !info.simulacion) {
          throw new Error('payload_incompleto');
        }
        return info;
      });
  }

  function proyectosDelCatalogo() {
    return fetch('/api/portafolio', { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) { throw new Error('HTTP ' + r.status); }
        return r.json();
      })
      .then(function (d) {
        var proyectos = (d && d.proyectos) || [];
        if (!proyectos.length) { throw new Error('portafolio_vacio'); }
        ESTADO.proyectos = proyectos;
        return proyectos;
      });
  }

  function contarRiesgosF05() {
    return fetch('/api/riesgos', { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); })
      .then(function (d) {
        var total = (d && (d.total || (d.kpis && d.kpis.total) || (d.riesgos && d.riesgos.length))) || 0;
        var nota = $('rc-f05-nota');
        if (nota) {
          nota.textContent = 'Registro F05 consultado (/api/riesgos): ' + total +
            ' riesgos vigentes. El riesgo cuantitativo de esta página es independiente del registro y se calcula sobre el catálogo del portafolio.';
        }
      })
      .catch(function () { /* el registro F05 es informativo: no bloquea la página */ });
  }

  function cargar(iteraciones, semilla) {
    aviso('<b>Calculando…</b> riesgo cuantitativo de la cartera.', 'ok');
    cargarDesdeApi(iteraciones, semilla)
      .then(function (d) {
        aviso('Datos de la <b>API A2 cableada</b> <code>/api/riesgo-cuantitativo</code> · ' +
          n0(d.simulacion.iteraciones) + ' iteraciones · semilla ' + d.simulacion.semilla +
          '. Página integrada en la navegación del aplicativo. Modelo de demostración, no producción.', 'ok');
        renderInfo(d, 'servidor');
        contarRiesgosF05();
      })
      .catch(function (errorApi) {
        proyectosDelCatalogo()
          .then(function (proyectos) {
            var info = construirInformeLocal(proyectos, iteraciones, semilla);
            aviso('La API A2 no está disponible en este servidor (<code>/api/riesgo-cuantitativo</code>: ' +
              esc(errorApi.message) + '). Se muestra el <b>modelo espejo</b> calculado en el navegador con el catálogo de ' +
              '<code>/api/portafolio</code>: mismas escalas y fórmulas de <code>riesgo_cuantitativo.py</code>. ' +
              'Cifras de demostración, no producción.', '');
            renderInfo(info, 'local');
            contarRiesgosF05();
          })
          .catch(function (error) {
            aviso('No se pudo cargar el catálogo del portafolio (' + esc(error.message) +
              '). Verifique la sesión y que el servidor esté en ejecución.', 'error');
            $('rc-carga').style.display = 'none';
          });
      });
  }

  function simular() {
    var boton = $('rc-b-simular');
    boton.disabled = true;
    var original = boton.textContent;
    boton.textContent = 'Simulando…';
    var iteraciones = leerIteraciones(), semilla = leerSemilla();
    var fin = function () { boton.disabled = false; boton.textContent = original; };
    if (ESTADO.modo === 'servidor') {
      cargarDesdeApi(iteraciones, semilla).then(function (d) {
        ESTADO.informe = d;
        ESTADO.filas = d.cartera;
        renderSimulacion(d.simulacion);
        renderKpis(d);
        aviso('Simulación recalculada desde la API A2 · ' + n0(d.simulacion.iteraciones) +
          ' iteraciones · semilla ' + d.simulacion.semilla + '.', 'ok');
        fin();
      }).catch(function (error) {
        aviso('No se pudo simular en el servidor (' + esc(error.message) + ').', 'error');
        fin();
      });
    } else {
      var simulacion = simularLocal(ESTADO.proyectos, iteraciones, semilla);
      if (ESTADO.informe) { ESTADO.informe.simulacion = simulacion; }
      renderSimulacion(simulacion);
      fin();
    }
  }

  function descargarCsv() {
    var filas = filasFiltradas();
    var cabecera = ['ID', 'Proyecto', 'Dominio', 'Unidad', 'Estado', 'Riesgo', 'Complejidad',
      'Presupuesto', 'Exposicion_costo', 'Perdida_esperada_costo', 'Beneficio_en_riesgo',
      'Prob_materializacion_pct', 'Prob_realizacion_pct', 'Beneficio_no_realizado',
      'Perdida_esperada', 'VAN_ajustado', 'Indice_riesgo_pct', 'Nivel_cuantitativo'];
    var lineas = [cabecera.join(';')];
    filas.forEach(function (f) {
      lineas.push([f.id, f.nombre, f.dominio, f.unidad, f.estado, f.riesgo, f.complejidad,
        f.presupuesto, f.exposicion_costo, f.perdida_esperada_costo, f.beneficio_en_riesgo,
        f.probabilidad_materializacion, f.probabilidad_realizacion, f.beneficio_no_realizado,
        f.perdida_esperada, f.van_ajustado, f.indice_riesgo_pct, f.nivel_cuantitativo].join(';'));
    });
    var csv = '\ufeff' + lineas.join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'riesgo_cuantitativo_cartera.csv';
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  }

  function limpiarFiltros() {
    $('rc-f-texto').value = '';
    $('rc-f-dominio').value = '';
    $('rc-f-nivel').value = '';
    $('rc-f-orden').value = 'perdida_esperada';
    renderCartera();
  }

  function iniciar() {
    if (window.UX42 && UX42.inyectarToggleTema) { UX42.inyectarToggleTema(); }
    $('rc-f-texto').addEventListener('input', renderCartera);
    $('rc-f-dominio').addEventListener('change', renderCartera);
    $('rc-f-nivel').addEventListener('change', renderCartera);
    $('rc-f-orden').addEventListener('change', renderCartera);
    $('rc-b-limpiar').addEventListener('click', limpiarFiltros);
    $('rc-b-csv').addEventListener('click', descargarCsv);
    $('rc-b-recargar').addEventListener('click', function () { cargar(leerIteraciones(), leerSemilla()); });
    $('rc-b-simular').addEventListener('click', simular);
    cargar(leerIteraciones(), leerSemilla());
  }

  /* A2 integración: gancho estable para las pruebas de interfaz y para otras
     vistas que quieran consultar el modo de datos vigente (servidor/espejo). */
  window.APP_A2 = {
    estado: ESTADO,
    modo: function () { return ESTADO.modo; },
    informe: function () { return ESTADO.informe; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
