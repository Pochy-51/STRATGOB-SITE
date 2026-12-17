/* V6.1 · ARQ-07: extraído de gestion_edt (bloque inline) */

(function () {
  'use strict';

  /* Alias local de la librería compartida (assets/interfaz.js se carga antes). */
  var UX42 = window.UX42 || null;

  var API = '/api/cronograma';
  var estado = {
    datos: null,
    proyecto: {},
    fases: [],
    grupos: 0,
    actividades: 0,
    costo: 0,
    avance: 0,
    texto: '',
    hitosSuelos: [],
    recursosPorId: {}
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

  /* Símbolo de la moneda del proyecto: si coincide con la configurada se usa
     UX42.fmtRD tal cual; si el proyecto está en otra moneda se conserva su
     símbolo (la Configuración puede estar en DOP y el proyecto en USD). */
  var SIMBOLOS = { DOP: 'RD$', USD: 'US$', EUR: '€', MXN: 'MX$', COP: 'COL$',
    PEN: 'S/', ARS: 'AR$', CLP: 'CL$' };

  function prefijo() {
    var mon = String((estado.proyecto && estado.proyecto.moneda) || '').toUpperCase();
    var cfg = (UX42 && typeof UX42.simboloMoneda === 'function') ? UX42.simboloMoneda() : 'RD$';
    if (!mon) return (UX42 && typeof UX42.prefijoMoneda === 'function') ? UX42.prefijoMoneda() : 'RD$';
    var sim = SIMBOLOS[mon] || mon;
    if (sim === cfg && UX42 && typeof UX42.prefijoMoneda === 'function') {
      try { return UX42.prefijoMoneda(); } catch (e) { /* respaldo abajo */ }
    }
    return sim === 'RD$' ? 'RD$' : sim + ' ';
  }

  function moneda(v) {
    var mon = String((estado.proyecto && estado.proyecto.moneda) || '').toUpperCase();
    var cfg = (UX42 && typeof UX42.simboloMoneda === 'function') ? UX42.simboloMoneda() : 'RD$';
    if ((!mon || (SIMBOLOS[mon] || mon) === cfg) && UX42 && typeof UX42.fmtRD === 'function') {
      try { return UX42.fmtRD(v, 0); } catch (e) { /* respaldo abajo */ }
    }
    return prefijo() + num(v, 0);
  }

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

  function norm(s) {
    var t = String(s == null ? '' : s).toLowerCase();
    try { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { return t; }
  }

  function aviso(txt, tipo) {
    var a = el('edt-aviso');
    if (!a) return;
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 6000);
  }

  function kpiHtml(lbl, val, pie, alerta) {
    return '<div class="edt-kpi' + (alerta ? ' alerta' : '') + '">' +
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

  function padreWbs(wbs) {
    var p = String(wbs == null ? '' : wbs).split('.');
    p.pop();
    return p.join('.');
  }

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

  /* -----------------------------------------------------------------------
     Construcción del árbol: fase (nivel 1) → grupo (nivel 2) → actividad (3)
     ----------------------------------------------------------------------- */
  function construir(d) {
    var tareas = Array.isArray(d.tareas) ? d.tareas : [];
    var proyecto = d.proyecto || {};
    var fases = [];
    var hitosSuelos = [];

    var nivel1 = tareas.filter(function (t) {
      return String(t.tipo) === 'resumen' && Number(t.nivel) === 1;
    }).slice().sort(function (a, b) { return cmpWbs(a.wbs, b.wbs); });

    var nivel2 = tareas.filter(function (t) { return Number(t.nivel) === 2; });
    var nivel3 = tareas.filter(function (t) {
      return String(t.tipo) === 'tarea' || Number(t.nivel) === 3;
    });

    function crearFase(nombre, wbs) {
      var f = {
        nombre: nombre || 'Sin fase',
        wbs: String(wbs == null ? '' : wbs),
        grupos: [],
        hitos: [],
        resumen: null
      };
      fases.push(f);
      return f;
    }

    function buscarFase(nombre, wbs) {
      var n = String(nombre == null ? '' : nombre);
      var w = String(wbs == null ? '' : wbs);
      var i;
      for (i = 0; i < fases.length; i++) {
        if (n && String(fases[i].nombre) === n) return fases[i];
      }
      if (w) {
        for (i = 0; i < fases.length; i++) {
          if (String(fases[i].wbs) === raizWbs(w)) return fases[i];
        }
      }
      return null;
    }

    function crearGrupo(fase, nombre, wbs) {
      var g = { nombre: nombre || 'Actividades', wbs: String(wbs == null ? '' : wbs), actividades: [] };
      fase.grupos.push(g);
      return g;
    }

    function buscarGrupo(fase, wbs) {
      var w = String(wbs == null ? '' : wbs);
      if (!w) return null;
      var i;
      for (i = 0; i < fase.grupos.length; i++) {
        if (String(fase.grupos[i].wbs) === w) return fase.grupos[i];
      }
      /* Prefijo más largo (por si el WBS de la actividad salta un nivel) */
      var mejor = null;
      for (i = 0; i < fase.grupos.length; i++) {
        var gw = String(fase.grupos[i].wbs);
        if (gw && w.indexOf(gw + '.') === 0) {
          if (!mejor || gw.length > String(mejor.wbs).length) mejor = fase.grupos[i];
        }
      }
      return mejor;
    }

    nivel1.forEach(function (t) {
      var f = crearFase(t.nombre, t.wbs);
      f.resumen = t;
    });

    /* Un nivel 1 puede no venir y la fase existir sólo en resumen_fases. */
    var resumen = Array.isArray(d.resumen_fases) ? d.resumen_fases : [];
    resumen.forEach(function (r) {
      if (!r || !r.fase) return;
      if (!buscarFase(r.fase, '')) crearFase(r.fase, '');
    });

    nivel2.forEach(function (t) {
      if (String(t.tipo) === 'hito') return;
      var f = buscarFase(t.fase, t.wbs) || crearFase(t.fase || 'Sin fase', raizWbs(t.wbs));
      var g = crearGrupo(f, t.nombre, t.wbs);
      g.resumen = t;
    });

    nivel2.forEach(function (t) {
      if (String(t.tipo) !== 'hito') return;
      var f = buscarFase(t.fase, t.wbs) || crearFase(t.fase || 'Sin fase', raizWbs(t.wbs));
      f.hitos.push({
        nombre: t.nombre || 'Hito',
        fecha: t.fin || t.inicio || null,
        cumplido: Number(t.avance) >= 100
      });
    });

    nivel3.forEach(function (a) {
      var f = buscarFase(a.fase, a.wbs) || crearFase(a.fase || 'Sin fase', raizWbs(a.wbs));
      var g = buscarGrupo(f, padreWbs(a.wbs));
      if (!g) g = crearGrupo(f, 'Actividades', padreWbs(a.wbs) || raizWbs(a.wbs));
      g.actividades.push(a);
    });

    /* Cálculo de contadores, avance y criticidad en cada nivel */
    var totalActs = 0;
    var totalGrupos = 0;
    var totalCosto = 0;
    var todas = [];

    fases.forEach(function (f) {
      f.grupos = f.grupos.filter(function (g) { return g.actividades.length > 0; });
      f.grupos.sort(function (a, b) { return cmpWbs(a.wbs, b.wbs); });

      var actsFase = [];
      var costoFase = 0;
      var durFase = 0;
      var criticaFase = !!(f.resumen && f.resumen.es_critica);

      f.grupos.forEach(function (g) {
        g.actividades.sort(function (a, b) { return cmpWbs(a.wbs, b.wbs); });
        var costo = 0;
        var dur = 0;
        var critica = !!(g.resumen && g.resumen.es_critica);
        g.actividades.forEach(function (a) {
          var c = Number(a.costo);
          var du = Number(a.duracion);
          if (!isFinite(c) || c < 0) c = 0;
          if (!isFinite(du) || du < 0) du = 0;
          costo += c;
          dur += du;
          if (a.es_critica) critica = true;
          actsFase.push(a);
        });
        g.n = g.actividades.length;
        g.duracion = dur;
        g.costo = costo;
        g.critica = critica;
        g.avance = avancePonderado(g.actividades);
        if (!f.inicio && g.actividades.length) {
          var conIni = g.actividades.slice().sort(function (a, b) {
            return String(a.inicio || '') < String(b.inicio || '') ? -1 : 1;
          })[0];
          f.inicio = conIni.inicio || null;
        }
        if (g.actividades.length) {
          g.actividades.forEach(function (a) {
            if (a.inicio && (!f.inicio || String(a.inicio) < String(f.inicio))) f.inicio = a.inicio;
            if (a.fin && (!f.fin || String(a.fin) > String(f.fin))) f.fin = a.fin;
          });
        }
        costoFase += costo;
        durFase += dur;
        if (critica) criticaFase = true;
      });

      f.n = actsFase.length;
      f.gruposCount = f.grupos.length;
      f.duracion = durFase;
      f.costo = costoFase;
      f.critica = criticaFase;
      f.avance = avancePonderado(actsFase);
      if (f.resumen) {
        if (f.resumen.inicio) f.inicio = f.resumen.inicio;
        if (f.resumen.fin) f.fin = f.resumen.fin;
      }

      totalActs += f.n;
      totalGrupos += f.gruposCount;
      totalCosto += costoFase;
      todas = todas.concat(actsFase);
    });

    /* Hitos que no cuelgan de ninguna fase: se muestran aparte. */
    hitosSuelos = tareas.filter(function (t) {
      return String(t.tipo) === 'hito' && !buscarFase(t.fase, t.wbs);
    }).map(function (t) {
      return { nombre: t.nombre, fecha: t.fin || t.inicio, cumplido: Number(t.avance) >= 100 };
    });

    estado.datos = d;
    estado.proyecto = proyecto;
    estado.fases = fases;
    estado.grupos = totalGrupos;
    estado.actividades = totalActs;
    estado.costo = totalCosto;
    estado.avance = avancePonderado(todas);
    estado.hitosSuelos = hitosSuelos;

    /* Catálogo de recursos para mostrar el nombre y no el id. */
    var porId = {};
    (Array.isArray(d.recursos) ? d.recursos : []).forEach(function (r) {
      if (r && r.id !== undefined && r.id !== null) porId[String(r.id)] = r;
    });
    estado.recursosPorId = porId;
  }

  function recursoNombre(id) {
    var r = estado.recursosPorId ? estado.recursosPorId[String(id == null ? '' : id)] : null;
    return r ? String(r.nombre || r.id) : String(id == null ? '' : id);
  }

  /* -----------------------------------------------------------------------
     Contadores por nodo y barra de avance
     ----------------------------------------------------------------------- */
  function barra(avance, extra) {
    var av = Number(avance);
    if (!isFinite(av)) av = 0;
    av = Math.max(0, Math.min(100, av));
    return '<span class="barra' + (extra ? ' ' + extra : '') + '"><i style="width:' + av + '%"></i></span>' +
      '<span class="pct">' + esc(num(av, 1)) + ' %</span>';
  }

  function contadores(n, dur, costo) {
    return '<span class="edt-cnt"><b>' + esc(num(n)) + '</b> act.</span>' +
      '<span class="edt-cnt"><b>' + esc(num(dur)) + '</b> d</span>' +
      '<span class="edt-cnt">Costo <b>' + esc(moneda(costo)) + '</b></span>';
  }

  /* -----------------------------------------------------------------------
     HTML del árbol
     ----------------------------------------------------------------------- */
  function htmlArbol() {
    var fases = estado.fases;
    var out = fases.map(function (f, fi) {
      var idCuerpo = 'edt-cuerpo-f' + fi;
      var html = '<section class="edt-fase' + (f.critica ? ' crit' : '') + '"' +
        ' aria-label="' + esc('Fase ' + (f.wbs || (fi + 1)) + ': ' + f.nombre) + '">';

      html += '<div class="edt-fase-cab">';
      html += '<button type="button" class="edt-toggle" data-toggle="' + esc(idCuerpo) +
        '" aria-expanded="true" aria-controls="' + esc(idCuerpo) + '">' +
        '<span class="edt-chev" aria-hidden="true">▾</span>' +
        '<span class="edt-wbs">' + esc(f.wbs || (fi + 1)) + '</span>' +
        '<span class="edt-nom" title="' + esc(f.nombre) + '">' + esc(f.nombre) + '</span></button>';
      html += '<span class="edt-meta">' +
        (f.inicio || f.fin ? esc(fecha(f.inicio) + ' → ' + fecha(f.fin)) : 'Sin fechas') + '</span>';
      html += contadores(f.n, f.duracion, f.costo);
      if (f.critica) html += '<span class="chip risk">Crítica</span>';
      html += '<span class="edt-av">' + barra(f.avance) + '</span>';
      html += '</div>';

      html += '<div class="edt-cuerpo" id="' + esc(idCuerpo) + '">';
      if (!f.grupos.length) {
        html += '<div class="edt-sin">Esta fase no tiene actividades registradas en el cronograma.</div>';
      }
      f.grupos.forEach(function (g, gi) {
        html += htmlGrupo(g, fi, gi);
      });
      if (f.hitos.length) html += '<div class="edt-hitos">' + htmlHitos(f.hitos) + '</div>';
      html += '</div></section>';
      return html;
    }).join('');

    if (estado.hitosSuelos && estado.hitosSuelos.length) {
      out += '<div class="edt-hitos">' + htmlHitos(estado.hitosSuelos, true) + '</div>';
    }
    return out;
  }

  function htmlGrupo(g, fi, gi) {
    var idActs = 'edt-acts-g' + fi + '-' + gi;
    var html = '<div class="edt-grupo' + (g.critica ? ' crit' : '') + '">';
    html += '<div class="edt-grupo-cab">';
    html += '<button type="button" class="edt-toggle" data-toggle="' + esc(idActs) +
      '" aria-expanded="true" aria-controls="' + esc(idActs) + '">' +
      '<span class="edt-chev" aria-hidden="true">▾</span>' +
      '<span class="edt-gnum">' + esc(g.wbs || '') + '</span>' +
      '<span class="edt-nom" title="' + esc(g.nombre) + '">' + esc(g.nombre) + '</span></button>';
    html += contadores(g.n, g.duracion, g.costo);
    html += '<span class="edt-av">' + barra(g.avance) + '</span>';
    html += '</div>';

    html += '<ul class="edt-acts" id="' + esc(idActs) + '">';
    g.actividades.forEach(function (a) {
      var rec = a.recurso ? recursoNombre(a.recurso) : '';
      var heno = norm(String(a.nombre || '') + ' ' + String(a.wbs || '') + ' ' +
        String(a.recurso || '') + ' ' + rec + ' ' + String(a.fase || ''));
      var av = Number(a.avance);
      if (!isFinite(av)) av = 0;
      av = Math.max(0, Math.min(100, av));
      var meta = [];
      if (a.duracion !== undefined && a.duracion !== null) meta.push(num(a.duracion) + ' d');
      if (rec) meta.push(rec);
      if (a.inicio) meta.push(fecha(a.inicio) + ' → ' + fecha(a.fin));
      if (Number(a.costo) > 0) meta.push(moneda(a.costo));
      if (a.es_critica) meta.push('ruta crítica');

      html += '<li class="edt-act' + (a.es_critica ? ' crit' : '') + '"' +
        ' data-busca="' + esc(heno) + '"' +
        ' title="' + esc((a.nombre || '') + ' · ' + meta.join(' · ')) + '">' +
        '<span class="edt-act-wbs">' + esc(a.wbs || '') + '</span>' +
        '<span class="edt-act-nom">' + esc(a.nombre || '(sin nombre)') + '</span>' +
        '<span class="edt-act-meta">' + esc(meta.join(' · ')) + '</span>' +
        '<span class="edt-act-av">' + barra(av) + '</span>' +
        '</li>';
    });
    html += '</ul></div>';
    return html;
  }

  function htmlHitos(hitos, suelto) {
    var html = (suelto ? '<span class="edt-cnt"><b>Hitos del proyecto</b></span>' : '');
    hitos.forEach(function (h) {
      var ok = !!h.cumplido;
      html += '<span class="edt-hito' + (ok ? ' ok' : '') + '" title="' +
        esc((h.nombre || 'Hito') + ' · ' + fecha(h.fecha) + ' · ' + (ok ? 'cumplido' : 'pendiente')) + '">' +
        '<span class="di" aria-hidden="true"></span>' + esc(h.nombre || 'Hito') +
        '<b>' + esc(fecha(h.fecha)) + '</b></span>';
    });
    return html;
  }

  /* -----------------------------------------------------------------------
     Pintado general
     ----------------------------------------------------------------------- */
  function pintar() {
    if (!estado.datos) return;
    pintarCabecera();
    pintarKpis();
    pintarArbol();
    pintarContador(0);
  }

  function pintarCabecera() {
    var p = estado.proyecto || {};
    var proy = el('edt-proyecto');
    if (proy) {
      proy.textContent = (p.nombre || 'Proyecto activo') +
        (p.codigo ? ' · ' + p.codigo : '') +
        (p.estado ? ' · ' + p.estado : '');
    }
    var sub = el('edt-sub');
    if (sub) {
      sub.textContent = 'Estructura de desglose · ' + num(estado.fases.length) + ' fases · ' +
        num(estado.grupos) + ' grupos · ' + num(estado.actividades) + ' actividades';
    }
    var nota = el('edt-kpi-nota');
    if (nota) nota.textContent = p.nombre ? 'Proyecto ' + p.nombre : 'Cifras del proyecto activo';
    var dato = el('edt-leyenda-dato');
    if (dato) {
      dato.textContent = 'Niveles 1 a 3 · ' + (p.moneda ? 'moneda ' + p.moneda : 'moneda del proyecto');
    }
    var rango = el('edt-rango');
    if (rango) {
      var ini = null;
      var fin = null;
      estado.fases.forEach(function (f) {
        if (f.inicio && (!ini || String(f.inicio) < String(ini))) ini = f.inicio;
        if (f.fin && (!fin || String(f.fin) > String(fin))) fin = f.fin;
      });
      rango.textContent = (p.inicio && p.fin)
        ? 'Del ' + fecha(p.inicio) + ' al ' + fecha(p.fin) + (p.corte ? ' · corte ' + fecha(p.corte) : '')
        : (ini && fin ? 'Del ' + fecha(ini) + ' al ' + fecha(fin) : 'Sin fechas en el cronograma');
    }
  }

  function pintarKpis() {
    var p = estado.proyecto || {};
    var criticas = 0;
    estado.fases.forEach(function (f) {
      f.grupos.forEach(function (g) {
        g.actividades.forEach(function (a) { if (a.es_critica) criticas++; });
      });
    });
    var html = '';
    html += kpiHtml('Fases', num(estado.fases.length), 'Nivel 1 del EDT');
    html += kpiHtml('Grupos', num(estado.grupos), 'Nivel 2 · resúmenes intermedios');
    html += kpiHtml('Actividades', num(estado.actividades),
      criticas ? num(criticas) + ' en ruta crítica' : 'Sin actividades críticas');
    html += kpiHtml('Costo total', moneda(estado.costo),
      (p.moneda ? 'Moneda ' + p.moneda + ' · ' : '') + 'suma de las actividades');
    html += kpiHtml('Avance físico', pct(estado.avance),
      'Ponderado por costo · ' + (p.corte ? 'corte ' + fecha(p.corte) : 'fecha de hoy'));
    var cont = el('edt-kpis');
    if (cont) cont.innerHTML = html;
  }

  function pintarArbol() {
    var cont = el('edt-arbol');
    if (!cont) return;
    if (!estado.fases.length) {
      cont.innerHTML = '<div class="ux-empty">El cronograma del proyecto no tiene una estructura ' +
        'de desglose (fases, grupos y actividades) para dibujar.</div>';
      return;
    }
    try {
      cont.innerHTML = htmlArbol();
    } catch (e) {
      cont.innerHTML = '<div class="ux-empty">No se pudo dibujar la EDT: ' +
        esc(e && e.message ? e.message : 'error inesperado') + '.</div>';
    }
  }

  /* -----------------------------------------------------------------------
     Buscador: resalta coincidencias y atenúa el resto
     ----------------------------------------------------------------------- */
  function pintarContador(coincidencias) {
    var c = el('edt-contador');
    if (!c) return;
    if (!estado.actividades) {
      c.textContent = '0 actividades';
      return;
    }
    if (!estado.texto) {
      c.textContent = num(estado.actividades) + ' actividades';
      return;
    }
    if (coincidencias > 0) {
      c.textContent = num(coincidencias) + ' de ' + num(estado.actividades) + ' coinciden';
    } else {
      c.textContent = 'Sin coincidencias para la búsqueda';
    }
  }

  function buscar() {
    var arbol = el('edt-arbol');
    var q = norm(estado.texto).trim();
    if (!arbol) return;
    var lista = arbol.querySelectorAll ? arbol.querySelectorAll('.edt-act') : [];
    if (q) expandirTodo(true);
    var hay = !!q;
    arbol.classList.toggle('buscando', hay);
    var n = 0;
    var i;
    for (i = 0; i < lista.length; i++) {
      var li = lista[i];
      var heno = String(li.getAttribute ? (li.getAttribute('data-busca') || '') : '');
      var acierto = hay && heno.indexOf(q) !== -1;
      if (li.classList) {
        li.classList.toggle('hit', acierto);
        li.classList.toggle('dim', hay && !acierto);
      }
      if (acierto) n++;
    }
    pintarContador(n);
  }

  /* -----------------------------------------------------------------------
     Plegar / desplegar
     ----------------------------------------------------------------------- */
  function fijarNodo(id, visible, boton) {
    var nodo = document.getElementById(id);
    if (!nodo) return;
    nodo.hidden = !visible;
    var b = boton || null;
    if (!b) {
      var lista = document.querySelectorAll ? document.querySelectorAll('[data-toggle]') : [];
      var i;
      for (i = 0; i < lista.length; i++) {
        if (lista[i].getAttribute && lista[i].getAttribute('data-toggle') === id) {
          b = lista[i];
          break;
        }
      }
    }
    if (b) {
      b.setAttribute('aria-expanded', visible ? 'true' : 'false');
      var ch = b.querySelector ? b.querySelector('.edt-chev') : null;
      if (ch) ch.textContent = visible ? '▾' : '▸';
    }
  }

  function expandirTodo(sinAviso) {
    var lista = document.querySelectorAll ? document.querySelectorAll('[data-toggle]') : [];
    var i;
    for (i = 0; i < lista.length; i++) {
      fijarNodo(lista[i].getAttribute('data-toggle'), true, lista[i]);
    }
    if (!sinAviso && estado.datos) aviso('Árbol expandido: se muestran todas las actividades.');
  }

  function contraerTodo() {
    var lista = document.querySelectorAll ? document.querySelectorAll('[data-toggle]') : [];
    var i;
    for (i = 0; i < lista.length; i++) {
      fijarNodo(lista[i].getAttribute('data-toggle'), false, lista[i]);
    }
    if (estado.datos) aviso('Árbol contraído: pulsa una fase para volver a abrirla.');
  }

  /* -----------------------------------------------------------------------
     Carga
     ----------------------------------------------------------------------- */
  function cargar() {
    var cont = el('edt-arbol');
    if (cont && UX42 && typeof UX42.cargando === 'function') {
      UX42.cargando(cont, 'Cargando la estructura de desglose del trabajo…');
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
        construir(d);
        pintar();
      })
      .catch(function (e) {
        var msg = (e && e.message) ? e.message : 'error de conexión con la API';
        aviso('No se pudo cargar la estructura: ' + msg, 'err');
        if (!cont) return;
        if (UX42 && typeof UX42.error === 'function') {
          UX42.error(cont, 'No se pudo cargar la EDT',
            'Esta vista necesita GET /api/cronograma. Detalle: ' + msg + '.',
            [{ texto: 'Cronograma (Gantt)', href: 'cronograma.html' }]);
        } else {
          cont.innerHTML = '<div class="ux-empty">No se pudo cargar la estructura. ' +
            esc(msg) + '</div>';
        }
      });
  }

  /* -----------------------------------------------------------------------
     Eventos
     ----------------------------------------------------------------------- */
  function iniciar() {
    var buscarInput = el('edt-buscar');
    if (buscarInput) {
      buscarInput.addEventListener('input', function () {
        estado.texto = buscarInput.value || '';
        if (estado.datos) buscar();
      });
    }
    var expandir = el('edt-expandir');
    if (expandir) {
      expandir.addEventListener('click', function () {
        if (!estado.datos) return;
        expandirTodo(false);
        buscar();
      });
    }
    var contraer = el('edt-contraer');
    if (contraer) {
      contraer.addEventListener('click', function () {
        if (!estado.datos) return;
        contraerTodo();
      });
    }

    document.addEventListener('click', function (ev) {
      var objetivo = ev.target;
      var boton = (objetivo && objetivo.closest) ? objetivo.closest('[data-toggle]') : null;
      if (!boton) return;
      var id = boton.getAttribute('data-toggle');
      var nodo = document.getElementById(id);
      if (!nodo) return;
      fijarNodo(id, !!nodo.hidden, boton);
    });

    cargar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
