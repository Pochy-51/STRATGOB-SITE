/* V6.1 · ARQ-07: extraído de gestion_lineal (bloque inline) */

(function () {
  'use strict';

  /* Alias local de la librería compartida (assets/interfaz.js se carga antes). */
  var UX42 = window.UX42 || null;

  var API = '/api/cronograma';
  var DIA = 86400000;
  var MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  var estado = {
    datos: null,
    proyecto: {},
    fases: [],
    hitos: [],
    recursos: [],
    recursosPorId: {},
    fase: '',
    recurso: '',
    rango: null
  };

  /* -----------------------------------------------------------------------
     Utilidades
     ----------------------------------------------------------------------- */
  function el(id) { return document.getElementById(id); }

  function esc(v) { return window.esc(v); }

  function num(v, dec) {
    if (UX42 && typeof UX42.fmtNum === 'function') {
      try { return UX42.fmtNum(v, dec); } catch (e) { /* respaldo abajo */ }
    }
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return (dec === undefined || dec === 0) ? String(Math.round(n)) : n.toFixed(dec).replace('.', ',');
  }

  /* Porcentaje con los decimales de Configuración (UX42.pct). */
  function pct(v) {
    if (window.UX42 && typeof UX42.pct === 'function') { try { return UX42.pct(v); } catch (e) {} }
    return pct(v);
  }

  function dosDig(n) { return (n < 10 ? '0' : '') + n; }

  function fechaIso(d) {
    return d.getFullYear() + '-' + dosDig(d.getMonth() + 1) + '-' + dosDig(d.getDate());
  }

  /* Interpreta «aaaa-mm-dd» como fecha local a mediodía (sin desplazar el día). */
  function isoADate(v) {
    if (!v) return null;
    var p = String(v).slice(0, 10).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12, 0, 0, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  function isoMs(v) { var d = isoADate(v); return d ? d.getTime() : null; }

  function fecha(v) {
    if (!v) return '—';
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

  function fechaDeMs(ms) {
    if (ms === null || ms === undefined) return '—';
    return fecha(fechaIso(new Date(ms)));
  }

  function diasEntre(msA, msB) {
    if (msA === null || msB === null) return 0;
    return Math.round((msB - msA) / DIA);
  }

  function aviso(txt, tipo) {
    var a = el('lin-aviso');
    if (!a) return;
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 6000);
  }

  function kpiHtml(lbl, val, pie, alerta) {
    return '<div class="lin-kpi' + (alerta ? ' alerta' : '') + '">' +
      '<div class="lbl">' + esc(lbl) + '</div>' +
      '<div class="val">' + esc(val) + '</div>' +
      '<div class="pie">' + esc(pie || '') + '</div></div>';
  }

  function cmpWbs(a, b) {
    var pa = String(a == null ? '' : a).split('.');
    var pb = String(b == null ? '' : b).split('.');
    var n = Math.max(pa.length, pb.length);
    var i;
    for (i = 0; i < n; i++) {
      var va = Number(pa[i]);
      var vb = Number(pb[i]);
      if (isNaN(va) || isNaN(vb)) {
        var sa = String(pa[i] || '');
        var sb = String(pb[i] || '');
        if (sa !== sb) return sa < sb ? -1 : 1;
      } else if (va !== vb) {
        return va - vb;
      }
    }
    return 0;
  }

  function raizWbs(wbs) { return String(wbs == null ? '' : wbs).split('.')[0]; }

  /* Media de avance ponderada por costo (si hay costos); si no, media simple. */
  function avancePonderado(lista) {
    var peso = 0;
    var suma = 0;
    var simple = 0;
    var n = 0;
    (lista || []).forEach(function (t) {
      var c = Number(t.costo);
      var a = Number(t.avance);
      if (!isFinite(a)) a = 0;
      if (!isFinite(c) || c < 0) c = 0;
      simple += a;
      n++;
      if (c > 0) { peso += c; suma += c * a; }
    });
    if (peso > 0) return Math.max(0, Math.min(100, suma / peso));
    if (n > 0) return Math.max(0, Math.min(100, simple / n));
    return 0;
  }

  function recursoNombre(id) {
    var r = estado.recursosPorId[String(id == null ? '' : id)];
    return r ? String(r.nombre || r.id) : String(id == null ? '' : id);
  }

  /* -----------------------------------------------------------------------
     Modelo: fases (tramos) en orden del EDT, actividades y rango de fechas
     ----------------------------------------------------------------------- */
  function construirModelo(d) {
    var proyecto = d.proyecto || {};
    var tareas = Array.isArray(d.tareas) ? d.tareas : [];
    var resumen = Array.isArray(d.resumen_fases) ? d.resumen_fases : [];
    var resumenPor = {};
    resumen.forEach(function (r) {
      if (r && r.fase) resumenPor[String(r.fase)] = r;
    });

    var nivel1 = tareas.filter(function (t) {
      return String(t.tipo) === 'resumen' && Number(t.nivel) === 1;
    }).slice().sort(function (a, b) { return cmpWbs(a.wbs, b.wbs); });

    var actividades = tareas.filter(function (t) {
      return String(t.tipo) === 'tarea' || Number(t.nivel) === 3;
    });

    var fases = [];
    var vistas = {};

    function nuevaFase(nombre, wbs, orden) {
      var r = resumenPor[String(nombre)] || {};
      return {
        nombre: nombre || 'Sin fase',
        wbs: String(wbs == null ? '' : wbs),
        orden: orden,
        inicio: r.inicio || null,
        fin: r.fin || null,
        avance: (r.avance === null || r.avance === undefined) ? null : Number(r.avance),
        critica: !!r.critica,
        actividades: []
      };
    }

    nivel1.forEach(function (t, i) {
      var f = nuevaFase(t.nombre, t.wbs, i);
      vistas[String(f.nombre)] = true;
      fases.push(f);
    });

    actividades.forEach(function (a) {
      var nombre = a.fase ? String(a.fase) : '';
      var f = null;
      var i;
      for (i = 0; i < fases.length; i++) {
        if (String(fases[i].nombre) === nombre) { f = fases[i]; break; }
      }
      if (!f && !nombre && raizWbs(a.wbs)) {
        for (i = 0; i < fases.length; i++) {
          if (String(fases[i].wbs) === raizWbs(a.wbs)) { f = fases[i]; break; }
        }
      }
      if (!f) {
        f = nuevaFase(nombre || 'Sin fase', raizWbs(a.wbs), fases.length);
        vistas[String(f.nombre)] = true;
        fases.push(f);
      }
      f.actividades.push(a);
    });

    /* Fases declaradas en resumen_fases sin tareas nivel 1 ni actividades. */
    resumen.forEach(function (r) {
      if (!r || !r.fase || vistas[String(r.fase)]) return;
      var f = nuevaFase(r.fase, '', fases.length);
      vistas[String(f.nombre)] = true;
      fases.push(f);
    });

    fases.forEach(function (f) {
      f.actividades.sort(function (a, b) {
        var ia = String(a.inicio || '');
        var ib = String(b.inicio || '');
        if (ia !== ib) return ia < ib ? -1 : 1;
        return cmpWbs(a.wbs, b.wbs);
      });

      var ini = isoMs(f.inicio);
      var fin = isoMs(f.fin);
      f.actividades.forEach(function (a) {
        var ai = isoMs(a.inicio);
        var af = isoMs(a.fin);
        if (af === null) af = ai;
        if (ai !== null && (ini === null || ai < ini)) ini = ai;
        if (af !== null && (fin === null || af > fin)) fin = af;
      });
      f.iniMs = ini;
      f.finMs = fin === null ? ini : fin;
      if (f.iniMs !== null && f.finMs < f.iniMs) f.finMs = f.iniMs;

      if (f.avance === null || !isFinite(f.avance)) f.avance = avancePonderado(f.actividades);
      if (!f.critica) {
        f.critica = f.actividades.some(function (a) { return !!a.es_critica; });
      }
      f.avanceCalculado = avancePonderado(f.actividades);
    });

    fases = fases.filter(function (f) { return f.iniMs !== null; });

    var hitos = Array.isArray(d.hitos) ? d.hitos.slice() : [];
    if (!hitos.length) {
      hitos = tareas.filter(function (t) { return String(t.tipo) === 'hito'; })
        .map(function (t) {
          return { nombre: t.nombre, fecha: t.fin, cumplido: Number(t.avance) >= 100 };
        });
    }

    var t0 = null;
    var t1 = null;
    function ver(ms) {
      if (ms === null || ms === undefined || !isFinite(ms)) return;
      if (t0 === null || ms < t0) t0 = ms;
      if (t1 === null || ms > t1) t1 = ms;
    }
    fases.forEach(function (f) { ver(f.iniMs); ver(f.finMs); });
    ver(isoMs(proyecto.inicio));
    ver(isoMs(proyecto.fin));
    ver(isoMs(proyecto.corte));
    hitos.forEach(function (h) { ver(isoMs(h && h.fecha)); });

    if (t0 === null) t0 = new Date().setHours(12, 0, 0, 0);
    if (t1 === null) t1 = t0 + DIA;
    if (t1 <= t0) t1 = t0 + DIA;
    t0 -= DIA;
    t1 += DIA;

    estado.proyecto = proyecto;
    estado.fases = fases;
    estado.hitos = hitos;
    estado.rango = { t0: t0, t1: t1 };

    /* Recursos del catálogo + los que aparezcan sólo en las actividades. */
    var recursos = Array.isArray(d.recursos) ? d.recursos : [];
    var porId = {};
    recursos.forEach(function (r) {
      if (!r || r.id === undefined || r.id === null) return;
      porId[String(r.id)] = r;
    });
    actividades.forEach(function (a) {
      if (a.recurso === undefined || a.recurso === null || a.recurso === '') return;
      var k = String(a.recurso);
      if (!porId[k]) porId[k] = { id: k, nombre: k, tipo: '', capacidad: null, tarifa: null };
    });
    var lista = Object.keys(porId).map(function (k) { return porId[k]; });
    lista.sort(function (a, b) {
      return String(a.nombre || a.id).localeCompare(String(b.nombre || b.id), 'es');
    });
    estado.recursos = lista;
    estado.recursosPorId = porId;
  }

  /* -----------------------------------------------------------------------
     Filtros
     ----------------------------------------------------------------------- */
  function pasaRecurso(t) {
    if (!estado.recurso) return true;
    return String(t.recurso == null ? '' : t.recurso) === estado.recurso;
  }

  function visibles() {
    return estado.fases.filter(function (f) {
      if (estado.fase && String(f.nombre) !== estado.fase) return false;
      return true;
    }).map(function (f) {
      return { fase: f, acts: f.actividades.filter(pasaRecurso) };
    }).filter(function (item) {
      if (estado.recurso) return item.acts.length > 0;
      return true;
    });
  }

  /* -----------------------------------------------------------------------
     Pintado general
     ----------------------------------------------------------------------- */
  function pintar() {
    if (!estado.datos) return;
    var tramos = visibles();
    var todas = 0;
    var vis = 0;
    tramos.forEach(function (t) {
      todas += t.fase.actividades.length;
      vis += t.acts.length;
    });
    pintarCabecera(tramos, vis, todas);
    pintarKpis(tramos, vis, todas);
    pintarLienzo(tramos);
    pintarTramos(tramos);
    pintarContador(vis, todas, tramos.length);
  }

  function pintarCabecera(tramos, vis, todas) {
    var p = estado.proyecto || {};
    var elProy = el('lin-proyecto');
    if (elProy) {
      elProy.textContent = (p.nombre || 'Proyecto activo') +
        (p.codigo ? ' · ' + p.codigo : '') +
        (p.corte ? ' · corte ' + fecha(p.corte) : '');
    }
    var rango = el('lin-rango');
    if (rango) {
      var desde = p.inicio ? fecha(p.inicio) : fechaDeMs(estado.rango.t0);
      var hasta = p.fin ? fecha(p.fin) : fechaDeMs(estado.rango.t1);
      rango.textContent = 'Del ' + desde + ' al ' + hasta + ' · ' +
        num(tramos.length) + ' tramo(s) en la vista';
    }
    var sub = el('lin-sub');
    if (sub) {
      sub.textContent = 'Línea de balance · ' + num(vis) + ' de ' + num(todas) +
        ' actividades visibles';
    }
    var jornada = el('lin-jornada');
    if (jornada) {
      var cal = (estado.datos && estado.datos.calendario) || {};
      var jor = cal.jornada || {};
      jornada.textContent = (jor.inicio && jor.fin)
        ? 'Jornada ' + jor.inicio + '–' + jor.fin
        : 'Jornada laborable L–V';
    }
    var nota = el('lin-kpi-nota');
    if (nota) {
      nota.textContent = p.nombre ? 'Proyecto ' + p.nombre : 'Cifras del proyecto activo';
    }
  }

  function pintarKpis(tramos, vis, todas) {
    var p = estado.proyecto || {};
    var criticas = 0;
    var lista = [];
    tramos.forEach(function (t) {
      t.acts.forEach(function (a) {
        lista.push(a);
        if (a.es_critica) criticas++;
      });
    });
    var dur = Number((estado.datos && estado.datos.duracion_dias) || 0);
    if (!isFinite(dur) || dur <= 0) {
      dur = diasEntre(isoMs(p.inicio), isoMs(p.fin)) + 1;
    }
    var avance = avancePonderado(lista);
    var html = '';
    html += kpiHtml('Fases', num(tramos.length),
      'De ' + num(estado.fases.length) + ' tramos del EDT');
    html += kpiHtml('Actividades', num(vis),
      'De ' + num(todas) + ' en los tramos visibles');
    html += kpiHtml('Duración', num(dur) + ' días',
      (p.inicio && p.fin) ? 'Del ' + fecha(p.inicio) + ' al ' + fecha(p.fin) : 'Según el cronograma');
    html += kpiHtml('Críticas', num(criticas),
      criticas ? 'En la ruta crítica del tramo' : 'Sin actividades críticas visibles', criticas > 0);
    html += kpiHtml('Avance físico', pct(avance),
      'Ponderado por costo · fecha de corte ' + (p.corte ? fecha(p.corte) : 'hoy'));
    var cont = el('lin-kpis');
    if (cont) cont.innerHTML = html;
  }

  function pintarContador(vis, todas, nTramos) {
    var c = el('lin-contador');
    if (!c) return;
    c.textContent = num(vis) + ' de ' + num(todas) + ' actividades · ' + num(nTramos) + ' tramo(s)';
  }

  /* -----------------------------------------------------------------------
     Leyenda y nota del pie
     ----------------------------------------------------------------------- */
  function pintarTramos(tramos) {
    var cuerpo = el('lin-tramos');
    var nota = el('lin-tramos-nota');
    if (!cuerpo) return;
    if (!tramos.length) {
      cuerpo.innerHTML = '<tr><td colspan="9" class="vacio">Ningún tramo coincide con los filtros.</td></tr>';
      if (nota) nota.textContent = '';
      return;
    }
    var html = tramos.map(function (item) {
      var f = item.fase;
      var av = estado.recurso ? avancePonderado(item.acts) : Number(f.avance || 0);
      if (!isFinite(av)) av = 0;
      av = Math.max(0, Math.min(100, av));
      var dias = Math.max(0, diasEntre(f.iniMs, f.finMs));
      var restante = Math.round(dias * (100 - av) / 100);
      var crit = item.acts.filter(function (a) { return !!a.es_critica; }).length;
      return '<tr>' +
        '<td class="wbs">' + esc(f.wbs || '—') + '</td>' +
        '<td class="nom" title="' + esc(f.nombre) + '">' + esc(f.nombre) +
          (f.critica ? ' <span class="chip risk">Crítica</span>' : '') + '</td>' +
        '<td>' + esc(fechaDeMs(f.iniMs)) + '</td>' +
        '<td>' + esc(fechaDeMs(f.finMs)) + '</td>' +
        '<td class="num">' + esc(num(dias)) + '</td>' +
        '<td class="num">' + esc(num(item.acts.length)) + '</td>' +
        '<td><span class="barra"><i style="width:' + av + '%"></i></span> ' +
          '<span class="pct">' + esc(num(av, 1)) + ' %</span></td>' +
        '<td class="num">' + (crit ? '<span class="chip risk">' + esc(num(crit)) + '</span>'
          : '<span class="chip gris">0</span>') + '</td>' +
        '<td class="num">' + esc(num(restante)) + ' d</td>' +
        '</tr>';
    }).join('');
    cuerpo.innerHTML = html;
    if (nota) {
      nota.textContent = num(tramos.length) + ' tramo(s) · ' +
        (estado.recurso ? 'avance recalculado con el recurso filtrado' : 'avance del cronograma');
    }
  }

  /* -----------------------------------------------------------------------
     Reparto de actividades en carriles (para que no se solapen)
     ----------------------------------------------------------------------- */
  function asignarCarriles(acts) {
    var carriles = [];
    acts.forEach(function (a) {
      var ini = isoMs(a.inicio);
      var fin = isoMs(a.fin);
      if (ini === null) ini = 0;
      if (fin === null || fin < ini) fin = ini;
      var puesto = -1;
      var i;
      for (i = 0; i < carriles.length; i++) {
        if (carriles[i] <= ini) {
          carriles[i] = fin;
          puesto = i;
          break;
        }
      }
      if (puesto < 0) {
        carriles.push(fin);
        puesto = carriles.length - 1;
      }
      a.__carril = puesto;
    });
    return Math.max(1, carriles.length);
  }

  /* -----------------------------------------------------------------------
     SVG de la línea de balance
     ----------------------------------------------------------------------- */
  function textoCorto(txt, max) {
    var s = String(txt == null ? '' : txt);
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  function svgLinea(tramos) {
    var ANCHO = 1180;
    var IZQ = 226;
    var DER = 30;
    var ARRIBA = 54;
    var ABAJO = 42;
    var ancho = ANCHO - IZQ - DER;
    var r = estado.rango;
    var total = Math.max(DIA, r.t1 - r.t0);

    function x(ms) { return IZQ + ((ms - r.t0) / total) * ancho; }

    var conHitos = estado.hitos.length > 0;
    var cursor = ARRIBA + (conHitos ? 32 : 0);
    var bandas = [];

    tramos.forEach(function (item) {
      var n = asignarCarriles(item.acts);
      var h = 16 + n * 14;
      bandas.push({ fase: item.fase, acts: item.acts, y: cursor, h: h });
      cursor += h + 5;
    });

    var ALTO = cursor + ABAJO - 5;
    var out = [];

    out.push('<svg class="lin-svg" viewBox="0 0 ' + ANCHO + ' ' + ALTO +
      '" role="img" aria-label="' + esc(etiquetaSvg(tramos)) + '">');
    out.push('<title>' + esc('Línea de balance · ' + (estado.proyecto.nombre || 'proyecto activo')) + '</title>');
    out.push('<desc>' + esc('Tiempo en el eje horizontal y tramos del proyecto en el vertical. ' +
      'Barras: actividades entre su inicio y su fin, con opacidad según su avance. ' +
      'Línea discontinua: plan por tramo. Línea sólida: avance registrado.') + '</desc>');

    /* Rejilla y etiquetas de meses */
    var meses = mesesDelRango(r.t0, r.t1);
    meses.forEach(function (m, i) {
      var xm = Math.max(IZQ, x(m.ms));
      out.push('<line class="lin-grid" x1="' + r2(xm) + '" y1="' + (ARRIBA - 14) +
        '" x2="' + r2(xm) + '" y2="' + (ALTO - ABAJO + 10) + '"/>');
      var etiqueta = MESES_CORTOS[m.mes];
      if (m.mes === 0 || i === 0) etiqueta += ' ' + String(m.anio).slice(2);
      out.push('<text class="lin-mes" x="' + r2(xm + 6) + '" y="' + (ARRIBA - 22) + '">' +
        esc(etiqueta) + '</text>');
    });

    out.push('<line class="lin-eje" x1="' + IZQ + '" y1="' + (ARRIBA - 16) +
      '" x2="' + (ANCHO - DER) + '" y2="' + (ARRIBA - 16) + '"/>');
    out.push('<line class="lin-eje" x1="' + IZQ + '" y1="' + (ARRIBA - 16) +
      '" x2="' + IZQ + '" y2="' + (ALTO - ABAJO + 10) + '"/>');
    out.push('<text class="lin-anio" x="12" y="' + (ARRIBA - 22) +
      '">Tramo / fase</text>');

    /* Hitos */
    if (conHitos) {
      var yh = ARRIBA + 8;
      out.push('<text class="lin-hito-lbl" x="12" y="' + (yh + 4) + '">Hitos</text>');
      out.push('<line class="lin-grid" x1="' + IZQ + '" y1="' + yh + '" x2="' + (ANCHO - DER) +
        '" y2="' + yh + '"/>');
      estado.hitos.forEach(function (h) {
        var ms = isoMs(h && h.fecha);
        if (ms === null || ms < r.t0 || ms > r.t1) return;
        var xh = x(ms);
        var ok = !!h.cumplido;
        var titulo = (h.nombre || 'Hito') + ' · ' + fecha(h.fecha) + ' · ' + (ok ? 'cumplido' : 'pendiente');
        out.push('<g><title>' + esc(titulo) + '</title>' +
          '<rect class="lin-hito' + (ok ? ' ok' : '') + '" x="' + r2(xh - 4.2) + '" y="' +
          (yh - 4.2) + '" width="8.4" height="8.4" transform="rotate(45 ' + r2(xh) + ' ' +
          yh + ')"/></g>');
      });
    }

    /* Bandas por tramo con sus barras */
    bandas.forEach(function (b, i) {
      var f = b.fase;
      var y0 = b.y;
      out.push('<rect class="lin-banda' + (i % 2 ? ' alt' : '') + '" x="0" y="' + y0 +
        '" width="' + (ANCHO - DER) + '" height="' + b.h + '"/>');

      var av = estado.recurso ? avancePonderado(b.acts) : Number(f.avance || 0);
      if (!isFinite(av)) av = 0;
      av = Math.max(0, Math.min(100, av));

      out.push('<g><title>' + esc(f.nombre + ' · ' + num(av, 1) + ' % de avance · ' +
        num(b.acts.length) + ' actividad(es) visible(s)') + '</title>');
      out.push('<text class="lin-fase-txt" x="12" y="' + (y0 + 15) + '">' +
        esc(textoCorto(f.nombre, 28)) + '</text>');
      out.push('<text class="lin-fase-av" x="12" y="' + (y0 + 28) + '">' +
        esc('avance ' + num(av, 1) + ' % · ' + num(b.acts.length) + ' act.') + '</text>');

      /* Guía inclinada del tramo: inicio arriba, fin abajo */
      if (f.iniMs !== null && f.finMs !== null && f.finMs > f.iniMs) {
        out.push('<line class="lin-guia" x1="' + r2(x(f.iniMs)) + '" y1="' + (y0 + 4) +
          '" x2="' + r2(x(f.finMs)) + '" y2="' + (y0 + b.h - 4) + '"/>');
      }

      b.acts.forEach(function (a) {
        var ini = isoMs(a.inicio);
        var fin = isoMs(a.fin);
        if (ini === null) return;
        if (fin === null || fin < ini) fin = ini;
        var x1 = x(ini);
        var x2 = x(fin);
        if (x2 - x1 < 2.5) x2 = x1 + 2.5;
        var carril = Number(a.__carril) || 0;
        var yb = y0 + 8 + carril * 14;
        var avA = Number(a.avance);
        if (!isFinite(avA)) avA = 0;
        avA = Math.max(0, Math.min(100, avA));
        var op = 0.26 + (avA / 100) * 0.66;
        var crit = !!a.es_critica;
        var rec = a.recurso ? recursoNombre(a.recurso) : '';
        var tt = (a.wbs ? a.wbs + ' · ' : '') + (a.nombre || 'Actividad') +
          ' · ' + fecha(a.inicio) + ' → ' + fecha(a.fin) +
          ' · ' + num(a.duracion) + ' d' +
          ' · avance ' + pct(avA) +
          (rec ? ' · ' + rec : '') +
          (crit ? ' · ruta crítica' : '');
        out.push('<g><title>' + esc(tt) + '</title>' +
          '<rect class="lin-bar' + (crit ? ' crit' : '') + '" x="' + r2(x1) + '" y="' + yb +
          '" width="' + r2(x2 - x1) + '" height="9" rx="3" style="opacity:' +
          (Math.round(op * 100) / 100) + '"/></g>');
      });
      out.push('</g>');
    });

    /* Líneas de plan y de avance */
    var pPlan = [];
    var pReal = [];
    bandas.forEach(function (b) {
      var f = b.fase;
      if (f.iniMs === null || f.finMs === null) return;
      var yTop = b.y + 7;
      var yBot = b.y + b.h - 7;
      pPlan.push([x(f.iniMs), yTop]);
      pPlan.push([x(f.finMs), yBot]);
      var av = estado.recurso ? avancePonderado(b.acts) : Number(f.avance || 0);
      if (!isFinite(av)) av = 0;
      av = Math.max(0, Math.min(100, av));
      var xReal = x(f.iniMs + (f.finMs - f.iniMs) * av / 100);
      pReal.push([x(f.iniMs), yTop]);
      pReal.push([xReal, yBot]);
    });

    if (pPlan.length > 1) {
      out.push('<polyline class="lin-plan" points="' + puntos(pPlan) + '"/>');
    }
    if (pReal.length > 1) {
      out.push('<polyline class="lin-real" points="' + puntos(pReal) + '"/>');
      for (var k = 1; k < pReal.length; k += 2) {
        out.push('<circle class="lin-punto" cx="' + r2(pReal[k][0]) + '" cy="' + r2(pReal[k][1]) +
          '" r="2.8"/>');
      }
    }

    /* Línea de corte */
    var corteMs = isoMs(estado.proyecto.corte);
    if (corteMs === null) corteMs = new Date().setHours(12, 0, 0, 0);
    if (corteMs >= r.t0 && corteMs <= r.t1) {
      var xc = x(corteMs);
      out.push('<line class="lin-corte" x1="' + r2(xc) + '" y1="' + (ARRIBA - 14) +
        '" x2="' + r2(xc) + '" y2="' + (ALTO - ABAJO + 10) + '"/>');
      out.push('<text class="lin-corte-t" x="' + r2(xc) + '" y="' + (ALTO - ABAJO + 24) +
        '" text-anchor="middle">' + esc('corte ' + fechaDeMs(corteMs)) + '</text>');
    }

    out.push('</svg>');
    return out.join('');
  }

  function puntos(lista) {
    return lista.map(function (p) { return r2(p[0]) + ',' + r2(p[1]); }).join(' ');
  }

  function r2(v) { return Math.round(Number(v) * 10) / 10; }

  function mesesDelRango(t0, t1) {
    var out = [];
    var d = new Date(t0);
    var y = d.getFullYear();
    var m = d.getMonth();
    var ultimo = new Date(t1);
    var guardia = 0;
    while (guardia < 240) {
      var primero = new Date(y, m, 1, 12, 0, 0, 0);
      if (primero.getTime() > t1) break;
      out.push({ anio: y, mes: m, ms: primero.getTime() });
      m++;
      if (m > 11) { m = 0; y++; }
      guardia++;
    }
    if (!out.length) out.push({ anio: d.getFullYear(), mes: d.getMonth(), ms: t0 });
    return out;
  }

  function etiquetaSvg(tramos) {
    var p = estado.proyecto || {};
    var n = 0;
    tramos.forEach(function (t) { n += t.acts.length; });
    return 'Cronograma lineal de ' + (p.nombre || 'el proyecto activo') +
      ': ' + num(tramos.length) + ' tramos y ' + num(n) + ' actividades visibles, del ' +
      fechaDeMs(estado.rango.t0) + ' al ' + fechaDeMs(estado.rango.t1) + '.';
  }

  function pintarLienzo(tramos) {
    var cont = el('lin-lienzo');
    if (!cont) return;

    if (!estado.fases.length) {
      cont.innerHTML = '<div class="ux-empty">El cronograma del proyecto no tiene fases con fechas ' +
        'para dibujar la línea de balance.</div>';
      return;
    }
    if (!tramos.length) {
      cont.innerHTML = '<div class="ux-empty">Ningún tramo coincide con los filtros actuales. ' +
        'Elige «Todos los tramos» o «Todos los recursos».</div>';
      return;
    }
    var tieneActs = tramos.some(function (t) { return t.acts.length > 0; });
    if (!tieneActs) {
      cont.innerHTML = '<div class="ux-empty">Los tramos visibles no tienen actividades con ese ' +
        'recurso. Cambia el filtro para ver las barras.</div>';
      return;
    }
    try {
      cont.innerHTML = svgLinea(tramos);
    } catch (e) {
      cont.innerHTML = '<div class="ux-empty">No se pudo dibujar la línea de balance: ' +
        esc(e && e.message ? e.message : 'error inesperado') + '.</div>';
    }
  }

  /* -----------------------------------------------------------------------
     Selects
     ----------------------------------------------------------------------- */
  function pintarFases() {
    var sel = el('lin-fase');
    if (!sel) return;
    var html = '<option value="">Todos los tramos</option>';
    estado.fases.forEach(function (f) {
      html += '<option value="' + esc(f.nombre) + '">' +
        esc((f.wbs ? f.wbs + ' · ' : '') + f.nombre) + '</option>';
    });
    sel.innerHTML = html;
    sel.value = estado.fase || '';
  }

  function pintarRecursos() {
    var sel = el('lin-recurso');
    if (!sel) return;
    var html = '<option value="">Todos los recursos</option>';
    estado.recursos.forEach(function (r) {
      var id = String(r.id);
      html += '<option value="' + esc(id) + '">' + esc(r.nombre || id) + '</option>';
    });
    sel.innerHTML = html;
    sel.value = estado.recurso || '';
  }

  /* -----------------------------------------------------------------------
     Carga
     ----------------------------------------------------------------------- */
  function cargar() {
    var cont = el('lin-lienzo');
    if (cont && UX42 && typeof UX42.cargando === 'function') {
      UX42.cargando(cont, 'Cargando la línea de balance del proyecto…');
    }
    if (cont && UX42 && typeof UX42.onReintentar === 'function') UX42.onReintentar(cont, cargar);

    var pid = '';
    try {
      if (window.APP_PROYECTO && typeof APP_PROYECTO.actual === 'function') pid = APP_PROYECTO.actual() || '';
    } catch (e) { pid = ''; }
    var url = API + (pid ? '?proyecto=' + encodeURIComponent(pid) : '');

    fetch(url, { headers: { 'Accept': 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' · ' + API);
        return r.json();
      })
      .then(function (d) {
        if (!d || d.ok === false) {
          throw new Error((d && d.error) ? String(d.error) : 'respuesta no válida del servicio');
        }
        estado.datos = d;
        construirModelo(d);
        pintarFases();
        pintarRecursos();
        pintar();
      })
      .catch(function (e) {
        var msg = (e && e.message) ? e.message : 'error de conexión con la API';
        aviso('No se pudo cargar el cronograma: ' + msg, 'err');
        if (!cont) return;
        if (UX42 && typeof UX42.error === 'function') {
          UX42.error(cont, 'No se pudo cargar el cronograma',
            'Esta vista necesita GET /api/cronograma. Detalle: ' + msg + '.',
            [{ texto: 'Cronograma (Gantt)', href: 'cronograma.html' }]);
        } else {
          cont.innerHTML = '<div class="ux-empty">No se pudo cargar el cronograma. ' +
            esc(msg) + '</div>';
        }
      });
  }

  /* -----------------------------------------------------------------------
     Eventos
     ----------------------------------------------------------------------- */
  function iniciar() {
    var selFase = el('lin-fase');
    if (selFase) {
      selFase.addEventListener('change', function () {
        estado.fase = selFase.value || '';
        if (estado.datos) pintar();
      });
    }
    var selRec = el('lin-recurso');
    if (selRec) {
      selRec.addEventListener('change', function () {
        estado.recurso = selRec.value || '';
        if (estado.datos) pintar();
      });
    }
    var btn = el('lin-reiniciar');
    if (btn) {
      btn.addEventListener('click', function () {
        estado.fase = '';
        estado.recurso = '';
        if (selFase) selFase.value = '';
        if (selRec) selRec.value = '';
        if (estado.datos) {
          pintar();
          aviso('Filtros restablecidos: se muestran todos los tramos.');
        }
      });
    }
    cargar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
