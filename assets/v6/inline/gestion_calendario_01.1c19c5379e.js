/* V6.1 · ARQ-07: extraído de gestion_calendario (bloque inline) */

(function () {
  'use strict';

  /* Alias local de la librería compartida (assets/interfaz.js se carga antes). */
  var UX42 = window.UX42 || null;

  var API = '/api/cronograma';
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  var DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  var CHIPS_MAX = 4;
  var SIMBOLOS = { DOP: 'RD$', USD: 'US$', EUR: '€', MXN: 'MX$', COP: 'COL$', PEN: 'S/', ARS: 'AR$', CLP: 'CL$' };

  var estado = {
    datos: null,
    proyecto: null,
    tareas: [],
    recursos: [],
    recursosPorId: {},
    hitos: [],
    feriados: {},
    anioCal: null,
    jornada: '',
    modo: 'mes',
    ancla: null,
    texto: '',
    recurso: '',
    indice: null
  };

  var focoPrevio = null;

  /* -----------------------------------------------------------------------
     Utilidades
     ----------------------------------------------------------------------- */
  function el(id) { return document.getElementById(id); }

  function esc(v) { return window.esc(v); }

  function fmtNum(v, dec) {
    if (UX42 && typeof UX42.fmtNum === 'function') {
      try { return UX42.fmtNum(v, dec); } catch (e) { /* respaldo abajo */ }
    }
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return (dec === undefined || dec === 0) ? String(Math.round(n)) : n.toFixed(dec).replace('.', ',');
  }

  function fmtFecha(v) {
    if (!v) return '—';
    /* APP_CFG.fecha interpreta «aaaa-mm-dd» como fecha local y respeta el
       formato elegido en Configuración; UX42.fmtFecha usa new Date(v), que en
       zonas al oeste de UTC desplaza el día (05/11 por 06/11). */
    var cfg = window.APP_CFG;
    if (cfg && typeof cfg.fecha === 'function') {
      try {
        var texto = cfg.fecha(v);
        if (texto) return texto;
      } catch (e) { /* respaldo abajo */ }
    }
    var p = String(v).slice(0, 10).split('-');
    if (p.length === 3 && p[0].length === 4) return p[2] + '/' + p[1] + '/' + p[0];
    return String(v).slice(0, 10);
  }

  function norm(s) {
    var t = String(s == null ? '' : s).toLowerCase();
    try { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { return t; }
  }

  function dosDig(n) { return (n < 10 ? '0' : '') + n; }
  function isoDe(d) { return d.getFullYear() + '-' + dosDig(d.getMonth() + 1) + '-' + dosDig(d.getDate()); }

  function fechaDeIso(v) {
    if (!v) return null;
    var p = String(v).slice(0, 10).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return null;
    d.setHours(12, 0, 0, 0);
    return d;
  }

  function sumarDias(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
    x.setDate(x.getDate() + n);
    return x;
  }

  function inicioSemana(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
    var w = (x.getDay() + 6) % 7; /* lunes = 0 */
    return sumarDias(x, -w);
  }

  function diaFinde(d) { var g = d.getDay(); return g === 0 || g === 6; }
  function esFeriado(d) { return !!estado.feriados[isoDe(d)]; }
  function esLaborable(d) { return !diaFinde(d) && !esFeriado(d); }

  function fmtFechaCorta(d) { return d.getDate() + ' ' + MESES_CORTOS[d.getMonth()]; }
  function fmtFechaLarga(d) { return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }

  function prefijoMoneda() {
    var mon = String((estado.proyecto && estado.proyecto.moneda) || '').toUpperCase();
    var cfgSim = (UX42 && typeof UX42.simboloMoneda === 'function') ? UX42.simboloMoneda() : 'RD$';
    if (!mon) return cfgSim === 'RD$' ? 'RD$' : cfgSim + ' ';
    var sim = SIMBOLOS[mon] || mon;
    if (sim === cfgSim && UX42 && typeof UX42.prefijoMoneda === 'function') {
      try { return UX42.prefijoMoneda(); } catch (e) { /* respaldo abajo */ }
    }
    return sim === 'RD$' ? 'RD$' : sim + ' ';
  }

  function fmtMoneda(v) { return prefijoMoneda() + fmtNum(v, 0); }

  function aviso(txt, tipo) {
    var a = el('cal-aviso');
    if (!a) return;
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 6000);
  }

  function nombreRecurso(id) {
    var r = estado.recursosPorId[String(id || '')];
    return r ? String(r.nombre || r.id) : '';
  }

  /* -----------------------------------------------------------------------
     Rango visible
     ----------------------------------------------------------------------- */
  function fechaInicial() {
    var p = estado.proyecto || {};
    var hoy = new Date();
    hoy.setHours(12, 0, 0, 0);
    var ini = fechaDeIso(p.inicio);
    var fin = fechaDeIso(p.fin);
    var corte = fechaDeIso(p.corte);
    if (ini && fin) {
      if (hoy.getTime() >= ini.getTime() && hoy.getTime() <= fin.getTime()) return hoy;
      if (corte && corte.getTime() >= ini.getTime() && corte.getTime() <= fin.getTime()) return corte;
      return ini;
    }
    return corte || hoy;
  }

  function rangoVisible() {
    var ancla = estado.ancla || fechaInicial();
    if (estado.modo === 'semana') {
      var ini = inicioSemana(ancla);
      return { ini: ini, fin: sumarDias(ini, 6), n: 7 };
    }
    var primero = new Date(ancla.getFullYear(), ancla.getMonth(), 1, 12, 0, 0, 0);
    var inicio = inicioSemana(primero);
    return { ini: inicio, fin: sumarDias(inicio, 41), n: 42 };
  }

  function textoRango(idx) {
    if (estado.modo === 'semana') {
      var a = idx.rango.ini;
      var b = idx.rango.fin;
      if (a.getMonth() === b.getMonth()) {
        return 'Semana del ' + a.getDate() + ' al ' + b.getDate() + ' de ' +
          MESES[a.getMonth()] + ' de ' + b.getFullYear();
      }
      return 'Semana del ' + fmtFechaCorta(a) + ' al ' + fmtFechaCorta(b) + ' de ' + b.getFullYear();
    }
    var ancla = estado.ancla || fechaInicial();
    var ultimo = new Date(ancla.getFullYear(), ancla.getMonth() + 1, 0);
    return 'Mes de ' + MESES[ancla.getMonth()] + ' de ' + ancla.getFullYear() +
      ' · del 1 al ' + ultimo.getDate() + ' · cuadrícula de 6 × 7';
  }

  /* -----------------------------------------------------------------------
     Índice del rango: días, tareas por día, críticas e hitos
     ----------------------------------------------------------------------- */
  function ordenTarea(a, b) {
    var pa = prioridad(a);
    var pb = prioridad(b);
    if (pa !== pb) return pa - pb;
    var ia = String(a.inicio || '');
    var ib = String(b.inicio || '');
    if (ia !== ib) return ia < ib ? -1 : 1;
    return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es');
  }

  function prioridad(t) {
    if (String(t.tipo || '') === 'hito') return 0;
    if (t.es_critica) return 1;
    if (String(t.tipo || '') === 'resumen') return 2;
    return 3;
  }

  function hitosEnRango(isoIni, isoFin) {
    var lista = estado.hitos.length ? estado.hitos : estado.tareas.filter(function (t) {
      return String(t.tipo || '') === 'hito';
    }).map(function (t) {
      return { nombre: t.nombre, fecha: t.fin, cumplido: Number(t.avance) >= 100 };
    });
    return lista.filter(function (h) {
      var f = String((h && h.fecha) || '').slice(0, 10);
      return !!f && f >= isoIni && f <= isoFin;
    }).sort(function (a, b) {
      var fa = String(a.fecha || '');
      var fb = String(b.fecha || '');
      if (fa === fb) return 0;
      return fa < fb ? -1 : 1;
    });
  }

  function calcularIndice() {
    var r = rangoVisible();
    var isoIni = isoDe(r.ini);
    var isoFin = isoDe(r.fin);
    var dias = [];
    var porDia = {};
    var i;

    for (i = 0; i < r.n; i++) {
      var f = sumarDias(r.ini, i);
      var clave = isoDe(f);
      var finde = diaFinde(f);
      var feriado = esFeriado(f);
      dias.push({ fecha: f, clave: clave, finde: finde, feriado: feriado, laborable: !finde && !feriado });
      porDia[clave] = [];
    }

    var tareasRango = [];
    var criticasRango = [];

    estado.tareas.forEach(function (t) {
      var ini = fechaDeIso(t.inicio);
      if (!ini) return;
      var fin = fechaDeIso(t.fin) || ini;
      if (fin.getTime() < ini.getTime()) fin = ini;

      var esHito = String(t.tipo || 'tarea') === 'hito';
      var desde = esHito ? fin : ini;
      var desdeIso = isoDe(desde);
      var hastaIso = isoDe(fin);

      /* Recorte al rango visible */
      if (hastaIso < isoIni || desdeIso > isoFin) return;
      tareasRango.push(t);
      if (t.es_critica) criticasRango.push(t);

      /* El hito es un punto: se marca el día de su fecha */
      if (esHito) {
        if (porDia[hastaIso]) porDia[hastaIso].push(t);
        return;
      }

      var cursor = desdeIso < isoIni ? new Date(r.ini.getTime()) : desde;
      var tope = hastaIso > isoFin ? new Date(r.fin.getTime()) : fin;
      var vueltas = 0;
      while (cursor.getTime() <= tope.getTime() && vueltas < 400) {
        var k = isoDe(cursor);
        if (porDia[k] && esLaborable(cursor)) porDia[k].push(t);
        cursor = sumarDias(cursor, 1);
        vueltas++;
      }
    });

    Object.keys(porDia).forEach(function (k) { porDia[k].sort(ordenTarea); });

    estado.indice = {
      rango: r,
      dias: dias,
      porDia: porDia,
      tareasRango: tareasRango,
      criticasRango: criticasRango,
      hitosRango: hitosEnRango(isoIni, isoFin),
      isoIni: isoIni,
      isoFin: isoFin
    };
    return estado.indice;
  }

  /* -----------------------------------------------------------------------
     Filtros
     ----------------------------------------------------------------------- */
  function pasaFiltros(t) {
    if (estado.recurso && String(t.recurso || '') !== estado.recurso) return false;
    if (!estado.texto) return true;
    var heno = norm(String(t.nombre || '') + ' ' + String(t.wbs || '') + ' ' +
      String(t.fase || '') + ' ' + String(t.recurso || '') + ' ' + nombreRecurso(t.recurso));
    return heno.indexOf(estado.texto) !== -1;
  }

  function visiblesEnRango(idx) { return idx.tareasRango.filter(pasaFiltros); }

  /* -----------------------------------------------------------------------
     Pintado: cabecera, KPIs, vista e hitos
     ----------------------------------------------------------------------- */
  function pintar() {
    if (!estado.datos) return;
    var idx = calcularIndice();
    pintarCabecera(idx);
    pintarKpis(idx);
    pintarVista(idx);
    pintarHitos(idx);
    pintarFeriados(idx);
  }

  function pintarCabecera(idx) {
    var p = estado.proyecto || {};
    var visibles = visiblesEnRango(idx);
    el('cal-proyecto').textContent = (p.nombre || 'Proyecto activo') +
      (p.codigo ? ' · ' + p.codigo : '') +
      (p.corte ? ' · corte ' + fmtFecha(p.corte) : '');
    el('cal-rango').textContent = textoRango(idx);
    el('cal-jornada').textContent = estado.jornada
      ? 'Jornada ' + estado.jornada + (estado.anioCal ? ' · calendario ' + estado.anioCal : '')
      : 'Calendario laborable L–V';
    el('cal-sub').textContent = textoRango(idx) + ' · ' + fmtNum(visibles.length) + ' tareas visibles';
    el('cal-contador').textContent = fmtNum(visibles.length) + ' tareas visibles';
  }

  function pintarKpis(idx) {
    var p = estado.proyecto || {};
    var visibles = visiblesEnRango(idx);
    var criticasVis = visibles.filter(function (t) { return !!t.es_critica; }).length;
    var cumplidos = idx.hitosRango.filter(function (h) { return !!h.cumplido; }).length;
    var dur = duracionProyecto();
    var html = '';

    function kpi(lbl, val, pie, alerta) {
      html += '<div class="cal-kpi' + (alerta ? ' alerta' : '') + '">' +
        '<div class="lbl">' + esc(lbl) + '</div>' +
        '<div class="val">' + esc(val) + '</div>' +
        '<div class="pie">' + esc(pie || '') + '</div></div>';
    }

    kpi('Tareas en el rango', fmtNum(idx.tareasRango.length),
      'Sin filtros · ' + fmtNum(estado.tareas.length) + ' en el proyecto');
    kpi('Hitos del rango', fmtNum(idx.hitosRango.length),
      fmtNum(cumplidos) + ' cumplido(s) · ' + fmtNum(idx.hitosRango.length - cumplidos) + ' pendiente(s)');
    kpi('Críticas visibles', fmtNum(criticasVis),
      'De ' + fmtNum(idx.criticasRango.length) + ' críticas en el rango', criticasVis > 0);
    kpi('Duración del proyecto', fmtNum(dur) + ' días',
      (p.inicio && p.fin) ? 'Del ' + fmtFecha(p.inicio) + ' al ' + fmtFecha(p.fin) : 'Según el cronograma');

    el('cal-kpis').innerHTML = html;
  }

  function duracionProyecto() {
    var d = estado.datos || {};
    var programada = Number(d.duracion_dias);
    if (isFinite(programada) && programada > 0) return programada;
    var p = estado.proyecto || {};
    var a = fechaDeIso(p.inicio);
    var b = fechaDeIso(p.fin);
    if (!a || !b) return 0;
    return Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
  }

  function pintarVista(idx) {
    var cont = el('cal-vista');
    if (!cont) return;
    if (!estado.tareas.length) {
      cont.innerHTML = '<div class="ux-empty">El cronograma del proyecto no tiene tareas para mostrar.</div>';
      return;
    }
    var visibles = visiblesEnRango(idx);
    var avisoFiltro = '';
    if (!visibles.length) {
      avisoFiltro = '<div class="cal-aviso-filtro">Ninguna tarea coincide con los filtros actuales. ' +
        'Limpia la búsqueda o elige «Todos los recursos».</div>';
    }
    cont.innerHTML = avisoFiltro + (estado.modo === 'semana' ? htmlSemana(idx) : htmlMes(idx));
  }

  /* ------------------------------- MES ----------------------------------- */
  function htmlMes(idx) {
    var ancla = estado.ancla || fechaInicial();
    var mes = ancla.getMonth();
    var anio = ancla.getFullYear();
    var hoyIso = isoDe(new Date());
    var html = '<table class="cal-mes" aria-label="' +
      esc('Calendario de ' + MESES[mes] + ' de ' + anio) + '">' +
      '<caption class="cal-sr">' + esc('Calendario mensual de tareas · ' + MESES[mes] + ' de ' + anio) + '</caption>' +
      '<thead><tr>';
    var c;
    for (c = 0; c < 7; c++) {
      html += '<th scope="col"' + (c > 4 ? ' class="finde"' : '') + '>' +
        '<abbr title="' + esc(DIAS[c]) + '">' + esc(DIAS_CORTOS[c]) + '</abbr></th>';
    }
    html += '</tr></thead><tbody>';
    var s;
    var d;
    for (s = 0; s < 6; s++) {
      html += '<tr>';
      for (d = 0; d < 7; d++) html += celdaMes(idx.dias[s * 7 + d], mes, hoyIso);
      html += '</tr>';
    }
    html += '</tbody></table>';
    return html;
  }

  function celdaMes(dia, mes, hoyIso) {
    if (!dia) return '<td class="cal-dia"></td>';
    var vis = (estado.indice.porDia[dia.clave] || []).filter(pasaFiltros);
    var clases = ['cal-dia'];
    if (dia.fecha.getMonth() !== mes) clases.push('fuera');
    if (!dia.laborable) clases.push('no-lab');
    if (dia.clave === hoyIso) clases.push('hoy');

    var etiqueta = fmtFechaLarga(dia.fecha) +
      (dia.feriado ? ' · feriado' : dia.finde ? ' · fin de semana' : '') +
      ' · ' + fmtNum(vis.length) + ' tarea(s)';

    var html = '<td class="' + clases.join(' ') + '" data-fecha="' + dia.clave + '" aria-label="' + esc(etiqueta) + '">';
    html += '<div class="cal-dcab"><span class="cal-dnum">' + dia.fecha.getDate() + '</span>';
    if (dia.clave === hoyIso) html += '<span class="cal-hoy">hoy</span>';
    else if (dia.feriado) html += '<span class="cal-tag">feriado</span>';
    else if (dia.finde) html += '<span class="cal-tag">no laborable</span>';
    html += '</div>';

    if (!dia.laborable) {
      html += '<div class="cal-vacio-dia">' + (dia.feriado ? 'Feriado' : 'Fin de semana') + '</div>';
    } else if (!vis.length) {
      html += '<div class="cal-vacio-dia">Sin tareas</div>';
    } else {
      html += chipsDia(dia, vis);
    }
    return html + '</td>';
  }

  /* ------------------------------ SEMANA --------------------------------- */
  function htmlSemana(idx) {
    var hoyIso = isoDe(new Date());
    var html = '<table class="cal-sem" aria-label="' +
      esc('Calendario semanal · ' + textoRango(idx)) + '">' +
      '<caption class="cal-sr">' + esc(textoRango(idx)) + '</caption>' +
      '<thead><tr>';
    idx.dias.forEach(function (dia, i) {
      var cls = [];
      if (dia.finde) cls.push('finde');
      if (dia.clave === hoyIso) cls.push('hoy');
      var marca = '';
      if (dia.clave === hoyIso) marca = '<span class="cal-sth-hoy">hoy</span>';
      else if (dia.feriado) marca = '<span class="cal-sth-tag">feriado</span>';
      else if (dia.finde) marca = '<span class="cal-sth-tag">no laborable</span>';
      html += '<th scope="col"' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + '>' +
        '<span class="cal-sth-dia">' + esc(DIAS_CORTOS[i]) + '</span>' +
        '<span class="cal-sth-num">' + dia.fecha.getDate() + '</span>' +
        '<span class="cal-sth-mes">' + esc(MESES_CORTOS[dia.fecha.getMonth()]) + '</span>' +
        marca + '</th>';
    });
    html += '</tr></thead><tbody><tr>';
    idx.dias.forEach(function (dia) { html += celdaSemana(dia, hoyIso); });
    html += '</tr></tbody></table>';
    return html;
  }

  function celdaSemana(dia, hoyIso) {
    var vis = (estado.indice.porDia[dia.clave] || []).filter(pasaFiltros);
    var clases = ['cal-sdia'];
    if (!dia.laborable) clases.push('no-lab');
    if (dia.clave === hoyIso) clases.push('hoy');

    var etiqueta = DIAS[(dia.fecha.getDay() + 6) % 7] + ' ' + fmtFechaLarga(dia.fecha) +
      (dia.feriado ? ' · feriado' : dia.finde ? ' · fin de semana' : '') +
      ' · ' + fmtNum(vis.length) + ' tarea(s)';

    var html = '<td class="' + clases.join(' ') + '" data-fecha="' + dia.clave + '" aria-label="' + esc(etiqueta) + '">';
    if (!dia.laborable) {
      html += '<div class="cal-vacio-dia">' + (dia.feriado ? 'Feriado' : 'Fin de semana') + '</div>';
    } else if (!vis.length) {
      html += '<div class="cal-vacio-dia">Sin tareas</div>';
    } else {
      html += chipsDia(dia, vis);
    }
    return html + '</td>';
  }

  /* ------------------------------- Chips --------------------------------- */
  function chipsDia(dia, vis) {
    var lista = vis.slice(0, CHIPS_MAX);
    var html = '<div class="cal-chips">' + lista.map(chipTarea).join('') + '</div>';
    var resto = vis.length - lista.length;
    if (resto > 0) {
      html += '<button type="button" class="cal-mas" data-dia="' + dia.clave + '" aria-label="' +
        esc('Ver las ' + vis.length + ' tareas del ' + fmtFechaLarga(dia.fecha)) + '">+' +
        fmtNum(resto) + ' más</button>';
    }
    return html;
  }

  function chipTarea(t) {
    var tipo = String(t.tipo || 'tarea');
    var cls = tipo === 'hito' ? 'hito' : tipo === 'resumen' ? 'resumen' : (t.es_critica ? 'critica' : 'tarea');
    var nombre = String(t.nombre || '(sin nombre)');
    var corto = nombre.length > 36 ? nombre.slice(0, 34) + '…' : nombre;
    var partes = [nombre];
    if (t.wbs) partes.push('EDT ' + t.wbs);
    partes.push(tipo === 'hito' ? 'hito' : tipo === 'resumen' ? 'fase' : 'actividad');
    if (t.inicio || t.fin) partes.push(fmtFecha(t.inicio) + ' → ' + fmtFecha(t.fin));
    if (t.duracion !== undefined && t.duracion !== null) partes.push(fmtNum(t.duracion) + ' d');
    if (t.es_critica) partes.push('ruta crítica');
    var rec = nombreRecurso(t.recurso);
    if (rec) partes.push(rec);
    if (t.avance !== undefined && t.avance !== null) partes.push('avance ' + fmtNum(t.avance, 0) + ' %');
    var marca = tipo === 'hito' ? '<span class="cal-di" aria-hidden="true"></span>' : '';
    return '<span class="cal-chip ' + cls + '" title="' + esc(partes.join(' · ')) + '">' +
      marca + '<span class="cal-chip-t">' + esc(corto) + '</span></span>';
  }

  function pintarHitos(idx) {
    var cont = el('cal-hitos');
    var nota = el('cal-hitos-nota');
    if (!idx.hitosRango.length) {
      cont.innerHTML = '<div class="cal-hitos-vacio">Sin hitos en el rango visible.</div>';
      nota.textContent = '';
      return;
    }
    cont.innerHTML = idx.hitosRango.map(function (h) {
      var cumplido = !!h.cumplido;
      return '<div class="cal-hito-it">' +
        '<i class="cal-di" aria-hidden="true"></i>' +
        '<span class="cal-hito-nom" title="' + esc(h.nombre || 'Hito') + '">' + esc(h.nombre || 'Hito') + '</span>' +
        '<span class="cal-hito-fec">' + esc(fmtFecha(h.fecha)) + '</span>' +
        '<span class="cal-estado' + (cumplido ? ' ok' : '') + '">' + (cumplido ? 'Cumplido' : 'Pendiente') + '</span>' +
        '</div>';
    }).join('');
    nota.textContent = fmtNum(idx.hitosRango.length) + ' hito(s) en el rango';
  }

  function pintarFeriados(idx) {
    var cont = el('cal-feriados');
    if (!cont) return;
    var lista = Object.keys(estado.feriados).filter(function (f) {
      return f >= idx.isoIni && f <= idx.isoFin;
    }).sort();
    if (!lista.length) {
      cont.textContent = 'Sin feriados del calendario en el rango visible.';
      return;
    }
    cont.innerHTML = '<b>Feriados en el rango:</b> ' + lista.map(function (f) {
      return esc(fmtFecha(f));
    }).join(' · ');
  }

  /* -----------------------------------------------------------------------
     Modal de día
     ----------------------------------------------------------------------- */
  function abrirModal(titulo, cuerpo) {
    var m = el('cal-modal');
    if (!m) return;
    focoPrevio = document.activeElement;
    el('cal-modal-tit').textContent = titulo;
    el('cal-modal-body').innerHTML = cuerpo;
    m.hidden = false;
    setTimeout(function () {
      var b = el('cal-modal-cerrar');
      if (b) b.focus();
    }, 20);
  }

  function cerrarModal() {
    var m = el('cal-modal');
    if (!m || m.hidden) return;
    m.hidden = true;
    if (focoPrevio && typeof focoPrevio.focus === 'function') {
      try { focoPrevio.focus(); } catch (e) { /* sin foco disponible */ }
    }
    focoPrevio = null;
  }

  function abrirDia(clave) {
    var idx = estado.indice;
    if (!idx) return;
    var dia = null;
    var i;
    for (i = 0; i < idx.dias.length; i++) {
      if (idx.dias[i].clave === clave) { dia = idx.dias[i]; break; }
    }
    if (!dia) return;

    var tareas = (idx.porDia[clave] || []).filter(pasaFiltros);
    var html = '<p class="cal-modal-sub">' + esc(fmtFechaLarga(dia.fecha)) +
      (dia.feriado ? ' · feriado' : dia.finde ? ' · fin de semana' : ' · día laborable') +
      ' · ' + fmtNum(tareas.length) + ' tarea(s) visibles</p>';
    if (!tareas.length) {
      html += '<p class="cal-modal-vacio">No hay tareas que coincidan con los filtros en este día.</p>';
    } else {
      html += '<ul class="cal-lista">' + tareas.map(filaTarea).join('') + '</ul>';
    }
    abrirModal('Tareas del ' + fmtFechaLarga(dia.fecha), html);
  }

  function filaTarea(t) {
    var tipo = String(t.tipo || 'tarea');
    var crit = !!t.es_critica;
    var meta = [];
    if (t.wbs) meta.push('EDT ' + t.wbs);
    var rec = nombreRecurso(t.recurso);
    if (rec) meta.push(rec);
    else if (t.recurso) meta.push(String(t.recurso));
    if (t.inicio || t.fin) meta.push(fmtFecha(t.inicio) + ' → ' + fmtFecha(t.fin));
    if (t.duracion !== undefined && t.duracion !== null) meta.push(fmtNum(t.duracion) + ' d');
    if (t.avance !== undefined && t.avance !== null) meta.push('avance ' + fmtNum(t.avance, 0) + ' %');
    if (Number(t.costo) > 0) meta.push('costo ' + fmtMoneda(t.costo));
    if (t.holgura !== undefined && t.holgura !== null) meta.push('holgura ' + fmtNum(t.holgura) + ' d');

    var etiqueta = tipo === 'resumen' ? 'Fase' : tipo === 'hito' ? 'Hito' : (crit ? 'Crítica' : 'Actividad');
    var cls = crit ? 'crit' : tipo === 'resumen' ? 'sum' : tipo === 'hito' ? 'hit' : '';
    return '<li class="cal-li' + (cls ? ' ' + cls : '') + '">' +
      '<span class="cal-li-tipo">' + esc(etiqueta) + '</span>' +
      '<div class="cal-li-cuerpo">' +
      '<div class="cal-li-nom">' + esc(t.nombre || '(sin nombre)') + '</div>' +
      '<div class="cal-li-meta">' + esc(meta.join(' · ')) + '</div>' +
      '</div></li>';
  }

  /* -----------------------------------------------------------------------
     Recursos, modo y navegación
     ----------------------------------------------------------------------- */
  function pintarRecursos() {
    var sel = el('cal-recurso');
    if (!sel) return;
    var previo = estado.recurso;
    var html = '<option value="">Todos los recursos</option>';
    estado.recursos.forEach(function (r) {
      if (!r || r.id === undefined || r.id === null) return;
      html += '<option value="' + esc(r.id) + '">' + esc(r.nombre || r.id) + '</option>';
    });
    sel.innerHTML = html;
    sel.value = (previo && estado.recursosPorId[previo]) ? previo : '';
    estado.recurso = sel.value;
  }

  function mover(dir) {
    if (!estado.ancla) estado.ancla = fechaInicial();
    if (estado.modo === 'semana') {
      estado.ancla = sumarDias(estado.ancla, 7 * dir);
    } else {
      estado.ancla = new Date(estado.ancla.getFullYear(), estado.ancla.getMonth() + dir, 1, 12, 0, 0, 0);
    }
    if (estado.datos) pintar();
  }

  function cambiarModo(m) {
    if (m !== 'mes' && m !== 'semana') return;
    if (estado.modo === m) return;
    estado.modo = m;
    var bMes = el('cal-modo-mes');
    var bSem = el('cal-modo-semana');
    bMes.setAttribute('aria-pressed', m === 'mes' ? 'true' : 'false');
    bSem.setAttribute('aria-pressed', m === 'semana' ? 'true' : 'false');
    bMes.classList.toggle('on', m === 'mes');
    bSem.classList.toggle('on', m === 'semana');
    if (estado.datos) pintar();
  }

  /* -----------------------------------------------------------------------
     Carga desde la API (con manejo de error y reintento)
     ----------------------------------------------------------------------- */
  function aplicarDatos(d) {
    estado.datos = d;
    estado.proyecto = d.proyecto || {};
    estado.tareas = Array.isArray(d.tareas) ? d.tareas : [];
    estado.recursos = Array.isArray(d.recursos) ? d.recursos : [];
    estado.recursosPorId = {};
    estado.recursos.forEach(function (r) {
      if (r && r.id !== undefined && r.id !== null) estado.recursosPorId[String(r.id)] = r;
    });
    estado.hitos = Array.isArray(d.hitos) ? d.hitos.slice() : [];

    var cal = d.calendario || {};
    estado.feriados = {};
    (Array.isArray(cal.feriados) ? cal.feriados : []).forEach(function (f) {
      var crudo = (f && typeof f === 'object') ? f.fecha : f;
      var k = String(crudo || '').slice(0, 10);
      if (k) estado.feriados[k] = true;
    });
    estado.anioCal = cal.anio || null;
    if (cal.jornada && cal.jornada.inicio && cal.jornada.fin) {
      estado.jornada = String(cal.jornada.inicio) + '–' + String(cal.jornada.fin);
    } else {
      estado.jornada = '';
    }

    if (!estado.ancla) estado.ancla = fechaInicial();
    pintarRecursos();
    pintar();
  }

  function cargar() {
    var cont = el('cal-vista');
    if (!cont) return;
    if (UX42 && typeof UX42.onReintentar === 'function') UX42.onReintentar(cont, cargar);
    if (UX42 && typeof UX42.cargando === 'function') {
      UX42.cargando(cont, 'Cargando el cronograma del proyecto…');
    }
    if (!UX42 || typeof UX42.fetchJSON !== 'function') {
      cont.innerHTML = '<div class="ux-empty">No se pudo cargar la librería de la interfaz (interfaz.js).</div>';
      return;
    }
    UX42.fetchJSON(API).then(function (d) {
      if (!d || d.ok === false) {
        throw new Error((d && d.error) ? String(d.error) : 'El servicio devolvió una respuesta no válida.');
      }
      aplicarDatos(d);
    }).catch(function (e) {
      var msg = (e && e.message) ? e.message : 'error de conexión con la API';
      aviso('No se pudo cargar el cronograma: ' + msg, 'err');
      if (UX42 && typeof UX42.error === 'function') {
        UX42.error(cont, 'No se pudo cargar el cronograma',
          'Esta vista necesita GET /api/cronograma. Detalle: ' + msg + '.',
          [{ texto: 'Cronograma (Gantt)', href: 'cronograma.html' }]);
      } else {
        cont.innerHTML = '<div class="ux-empty">No se pudo cargar el cronograma. ' + esc(msg) + '</div>';
      }
    });
  }

  /* -----------------------------------------------------------------------
     Eventos
     ----------------------------------------------------------------------- */
  el('cal-prev').addEventListener('click', function () { mover(-1); });
  el('cal-next').addEventListener('click', function () { mover(1); });
  el('cal-hoy').addEventListener('click', function () {
    estado.ancla = fechaInicial();
    if (estado.datos) pintar();
  });
  el('cal-modo-mes').addEventListener('click', function () { cambiarModo('mes'); });
  el('cal-modo-semana').addEventListener('click', function () { cambiarModo('semana'); });

  el('cal-buscar').addEventListener('input', function () {
    estado.texto = norm(el('cal-buscar').value).trim();
    if (estado.datos) pintar();
  });

  el('cal-recurso').addEventListener('change', function () {
    estado.recurso = el('cal-recurso').value;
    if (estado.datos) pintar();
  });

  el('cal-vista').addEventListener('click', function (ev) {
    var boton = (ev.target && ev.target.closest) ? ev.target.closest('[data-dia]') : null;
    if (boton) abrirDia(boton.getAttribute('data-dia'));
  });

  el('cal-modal-cerrar').addEventListener('click', cerrarModal);
  el('cal-modal').addEventListener('click', function (ev) {
    if (ev.target === el('cal-modal')) cerrarModal();
  });

  document.addEventListener('keydown', function (ev) {
    var m = el('cal-modal');
    var abierto = m && !m.hidden;

    if (ev.key === 'Escape' && abierto) {
      ev.preventDefault();
      cerrarModal();
      return;
    }

    if (ev.key === 'Tab' && abierto) {
      var focos = m.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!focos.length) return;
      var primero = focos[0];
      var ultimo = focos[focos.length - 1];
      if (ev.shiftKey && document.activeElement === primero) {
        ev.preventDefault();
        ultimo.focus();
      } else if (!ev.shiftKey && document.activeElement === ultimo) {
        ev.preventDefault();
        primero.focus();
      }
      return;
    }

    if (abierto) return;
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var tag = String((ev.target && ev.target.tagName) || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    ev.preventDefault();
    mover(ev.key === 'ArrowLeft' ? -1 : 1);
  });

  /* Arranque */
  cargar();
})();
