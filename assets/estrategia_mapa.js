/* Componente compartido del mapa estratégico.
   Genera el grafo dinámico y la vista descriptiva; no conoce la página que lo hospeda. */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function num(v, d) {
    if (v == null || isNaN(v)) return "—";
    return Number(v).toLocaleString("es-DO", {minimumFractionDigits: d || 0,
      maximumFractionDigits: d || 0});
  }
  function pct(v, d) { return v == null ? "—" : num(v, d) + "%"; }
  function dinero(v) {
    if (v == null) return "—";
    return "RD$" + Number(v).toLocaleString("es-DO", {maximumFractionDigits: 0});
  }
  function chip(etiqueta, valor) {
    return '<span class="b2-chip">' + esc(etiqueta) + ' <b>' + esc(valor) + '</b></span>';
  }
  var GRAFO = {nodos: [], aristas: [], svg: null, capaAristas: null, capaNodos: null,
    raf: 0, frame: 0, seleccion: null, arrastre: null, modo: 'grafo',
    mostrarTodos: false, datos: {}, opciones: {}, conectado: false};
  window.APP_GRAFO = GRAFO;

  function svgNodo(tag, attrs) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }

  function textoCorto(t, n) {
    t = String(t || '');
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  }

  function nodoPorCodigo(codigo) {
    for (var i = 0; i < GRAFO.nodos.length; i++) {
      if (GRAFO.nodos[i].codigo === codigo) return GRAFO.nodos[i];
    }
    return null;
  }

  function relacionVecinos(codigo) {
    var vecinos = {};
    GRAFO.aristas.forEach(function (r) {
      if (r.desde === codigo) vecinos[r.hacia] = true;
      if (r.hacia === codigo) vecinos[r.desde] = true;
    });
    return vecinos;
  }

  function grafoVisibilidad() {
    var sel = GRAFO.seleccion ? nodoPorCodigo(GRAFO.seleccion) : null;
    var visibles = {};
    if (GRAFO.mostrarTodos) {
      GRAFO.nodos.forEach(function (n) { visibles[n.codigo] = true; });
    } else if (sel && sel.tipo === 'proyecto') {
      visibles[sel.codigo] = true;
      visibles[sel.objetivo] = true;
    } else if (sel && sel.tipo === 'objetivo') {
      visibles[sel.codigo] = true;
      var vecinos = relacionVecinos(sel.codigo);
      Object.keys(vecinos).forEach(function (c) { visibles[c] = true; });
      GRAFO.nodos.forEach(function (n) {
        if (n.tipo === 'proyecto' && n.objetivo === sel.codigo) visibles[n.codigo] = true;
      });
    } else {
      GRAFO.nodos.forEach(function (n) { visibles[n.codigo] = true; });
    }
    GRAFO.nodos.forEach(function (n) {
      if (!n.g) return;
      n.g.style.display = visibles[n.codigo] ? '' : 'none';
      if (n.tipo === 'proyecto') {
        var esFoco = sel && sel.tipo === 'objetivo' && n.objetivo === sel.codigo;
        n.g.classList.toggle('punto', !GRAFO.mostrarTodos && !esFoco);
      }
    });
    GRAFO.aristas.forEach(function (r) {
      if (r.linea) r.linea.style.display =
        (visibles[r.desde] && visibles[r.hacia]) ? '' : 'none';
    });
    var estado = $('b2-grafo-estado');
    if (estado) {
      var nObj = GRAFO.nodos.filter(function (n) { return n.tipo === 'objetivo'; }).length;
      var nProy = GRAFO.nodos.filter(function (n) { return n.tipo === 'proyecto'; }).length;
      var visProy = Object.keys(visibles).filter(function (c) {
        var n = nodoPorCodigo(c); return n && n.tipo === 'proyecto';
      }).length;
      estado.textContent = nObj + ' objetivos · ' + (GRAFO.mostrarTodos ? nProy : visProy) +
        ' proyectos visibles · ' + GRAFO.aristas.filter(function (r) {
          return visibles[r.desde] && visibles[r.hacia];
        }).length + ' relaciones';
    }
  }

  function grafoCargar(mapa) {
    var svg = $('b2-grafo-svg');
    if (!svg) return;
    if (GRAFO.raf) cancelAnimationFrame(GRAFO.raf);
    GRAFO.svg = svg;
    svg.innerHTML = '';
    GRAFO.capaAristas = svgNodo('g', {'class': 'caparistas'});
    GRAFO.capaNodos = svgNodo('g', {'class': 'capanodos'});
    svg.appendChild(GRAFO.capaAristas);
    svg.appendChild(GRAFO.capaNodos);
    var nodosMapa = (mapa && mapa.nodos) || [];
    var objetivos = nodosMapa.filter(function (n) { return n.tipo !== 'proyecto'; });
    var proyectos = nodosMapa.filter(function (n) { return n.tipo === 'proyecto'; });
    var perspectivas = (GRAFO.datos.perspectivas || []).map(function (p) { return p.codigo; });
    GRAFO.nodos = nodosMapa.map(function (n, i) {
      var esProyecto = n.tipo === 'proyecto';
      var idx = esProyecto ? proyectos.indexOf(n) : objetivos.indexOf(n);
      var pIdx = Math.max(0, perspectivas.indexOf(n.perspectiva));
      var x = esProyecto ? 180 + (idx % 4) * 210 + (pIdx * 18) : 150 + (pIdx % 4) * 250;
      var y = esProyecto ? 130 + Math.floor(idx / 4) * 92 : 120 + (idx % 3) * 170;
      return {
        codigo: n.codigo, nombre: n.nombre || n.codigo, tipo: esProyecto ? 'proyecto' : 'objetivo',
        perspectiva: n.perspectiva || '', estado: n.estado || '', semaforo: n.semaforo || '',
        categoria: n.categoria || '', banda: n.banda || '', decision: n.decision || '',
        presupuesto: n.presupuesto, avance: n.avance, score: n.score,
        programa: n.programa || '', objetivo: n.objetivo || '',
        x: x, y: y, vx: 0, vy: 0, w: esProyecto ? 128 : 152, h: 44
      };
    });
    var porCodigo = {};
    var idxObjetivo = 0;
    GRAFO.nodos.forEach(function (n) {
      if (n.tipo === 'objetivo') {
        n.x = 105 + (idxObjetivo % 5) * 230;
        n.y = 105 + Math.floor(idxObjetivo / 5) * 165;
        n.fijo = true;
        idxObjetivo += 1;
      }
      porCodigo[n.codigo] = n;
    });
    var proyectosPorObjetivo = {};
    GRAFO.nodos.forEach(function (n) {
      if (n.tipo === 'proyecto') {
        (proyectosPorObjetivo[n.objetivo] = proyectosPorObjetivo[n.objetivo] || []).push(n);
      }
    });
    Object.keys(proyectosPorObjetivo).forEach(function (objetivo) {
      var base = porCodigo[objetivo];
      if (!base) return;
      var lista = proyectosPorObjetivo[objetivo];
      lista.forEach(function (p, i) {
        var ang = (i / Math.max(1, lista.length)) * Math.PI * 2;
        var radio = 78 + (i % 3) * 24;
        p.x = base.x + Math.cos(ang) * radio;
        p.y = base.y + Math.sin(ang) * 62;
        p.vx = 0; p.vy = 0; p.fijo = true; p.visiblePunto = true;
      });
    });
    GRAFO.aristas = ((mapa && mapa.relaciones) || []).filter(function (r) {
      return porCodigo[r.desde] && porCodigo[r.hacia] && r.desde !== r.hacia;
    }).map(function (r, i) {
      return {desde: r.desde, hacia: r.hacia, tipo: r.tipo || 'causa', idx: i,
              linea: null};
    });
    GRAFO.aristas.forEach(function (r) {
      var linea = svgNodo('line', {'class': 'arista' + (r.tipo === 'proyecto' ? ' proyecto' : ''),
        'x1': 0, 'y1': 0, 'x2': 0, 'y2': 0});
      GRAFO.capaAristas.appendChild(linea);
      r.linea = linea;
    });
    GRAFO.nodos.forEach(function (n) {
      var g = svgNodo('g', {'class': 'nodo' + (n.tipo === 'proyecto' ? ' proyecto punto' : ''),
        'tabindex': '0', 'role': 'button',
        'aria-label': (n.tipo === 'proyecto' ? 'Proyecto ' : 'Objetivo ') + n.codigo});
      var rect = svgNodo('rect', {'x': -n.w / 2, 'y': -n.h / 2, 'width': n.w, 'height': n.h,
        'rx': 9});
      var dot = svgNodo('circle', {'class': 'dot', 'r': 9, 'cx': 0, 'cy': 0});
      var cod = svgNodo('text', {'class': 'cod', 'x': -n.w / 2 + 8, 'y': -n.h / 2 + 14});
      cod.textContent = (n.tipo === 'proyecto' ? 'Proyecto · ' : 'Objetivo · ') + n.codigo;
      var nom = svgNodo('text', {'x': -n.w / 2 + 8, 'y': -n.h / 2 + 29});
      nom.textContent = textoCorto(n.nombre, n.tipo === 'proyecto' ? 19 : 22);
      var titulo = svgNodo('title');
      titulo.textContent = n.codigo + ' · ' + n.nombre;
      g.appendChild(rect); g.appendChild(dot); g.appendChild(cod); g.appendChild(nom); g.appendChild(titulo);
      g._nodo = n;
      g.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (GRAFO.arrastreMovido) {
          GRAFO.arrastreMovido = false;
          return;
        }
        grafoSeleccionar(n.codigo, true);
      });
      g.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          grafoSeleccionar(n.codigo, true);
        }
      });
      g.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0) return;
        GRAFO.arrastre = {nodo: n, dx: 0, dy: 0, movido: false,
          x0: n.x, y0: n.y};
        n.fijo = true;
        try {
          var pt = GRAFO.svg.createSVGPoint();
          pt.x = ev.clientX; pt.y = ev.clientY;
          var local = pt.matrixTransform(GRAFO.svg.getScreenCTM().inverse());
          GRAFO.arrastre.dx = local.x - n.x;
          GRAFO.arrastre.dy = local.y - n.y;
        } catch (e) { /* sin matriz, se mueve relativo */ }
      });
      GRAFO.capaNodos.appendChild(g);
      n.g = g;
    });
    GRAFO.svg.addEventListener('pointermove', function (ev) {
      if (!GRAFO.arrastre) return;
      var n = GRAFO.arrastre.nodo;
      try {
        var pt = GRAFO.svg.createSVGPoint();
        pt.x = ev.clientX; pt.y = ev.clientY;
        var local = pt.matrixTransform(GRAFO.svg.getScreenCTM().inverse());
        n.x = Math.max(70, Math.min(1130, local.x - GRAFO.arrastre.dx));
        n.y = Math.max(45, Math.min(635, local.y - GRAFO.arrastre.dy));
        n.vx = 0; n.vy = 0;
        if (Math.abs(n.x - GRAFO.arrastre.x0) > 2 ||
            Math.abs(n.y - GRAFO.arrastre.y0) > 2) {
          GRAFO.arrastre.movido = true;
        }
        grafoPintarPosiciones();
      } catch (e) { /* sin coordenadas, se ignora */ }
    });
    function terminarArrastre() {
      if (!GRAFO.arrastre) return;
      GRAFO.arrastreMovido = GRAFO.arrastre.movido;
      GRAFO.arrastre = null;
    }
    GRAFO.svg.addEventListener('pointerup', terminarArrastre);
    GRAFO.svg.addEventListener('pointercancel', terminarArrastre);
    window.addEventListener('pointerup', terminarArrastre);
    GRAFO.frame = 0;
    GRAFO.seleccion = null;
    grafoVisibilidad();
    grafoPaso();
  }

  function grafoPintarPosiciones() {
    GRAFO.nodos.forEach(function (n) {
      if (n.g) n.g.setAttribute('transform', 'translate(' + n.x + ',' + n.y + ')');
    });
    GRAFO.aristas.forEach(function (r) {
      var a = nodoPorCodigo(r.desde), b = nodoPorCodigo(r.hacia);
      if (!a || !b || !r.linea) return;
      r.linea.setAttribute('x1', a.x); r.linea.setAttribute('y1', a.y);
      r.linea.setAttribute('x2', b.x); r.linea.setAttribute('y2', b.y);
    });
  }

  function grafoPaso() {
    var n = GRAFO.nodos;
    if (!n.length) return;
    var i, j, a, b, dx, dy, dist, fuerza;
    for (i = 0; i < n.length; i++) {
      a = n[i];
      for (j = i + 1; j < n.length; j++) {
        b = n[j];
        dx = a.x - b.x; dy = a.y - b.y;
        dist = Math.max(18, Math.sqrt(dx * dx + dy * dy));
        if (dist < 230) {
          fuerza = 620 / (dist * dist);
          a.vx += (dx / dist) * fuerza; a.vy += (dy / dist) * fuerza;
          b.vx -= (dx / dist) * fuerza; b.vy -= (dy / dist) * fuerza;
        }
      }
    }
    GRAFO.aristas.forEach(function (r) {
      var desde = nodoPorCodigo(r.desde), hacia = nodoPorCodigo(r.hacia);
      if (!desde || !hacia) return;
      dx = hacia.x - desde.x; dy = hacia.y - desde.y;
      dist = Math.max(24, Math.sqrt(dx * dx + dy * dy));
      var objetivo = r.tipo === 'proyecto' ? 112 : 165;
      fuerza = (dist - objetivo) * 0.008;
      desde.vx += (dx / dist) * fuerza; desde.vy += (dy / dist) * fuerza;
      hacia.vx -= (dx / dist) * fuerza; hacia.vy -= (dy / dist) * fuerza;
    });
    n.forEach(function (nodo) {
      if (GRAFO.arrastre && GRAFO.arrastre.nodo === nodo) return;
      if (nodo.fijo) { nodo.vx = 0; nodo.vy = 0; return; }
      nodo.vx += (600 - nodo.x) * 0.00035;
      nodo.vy += (330 - nodo.y) * 0.00055;
      nodo.vx *= 0.86; nodo.vy *= 0.86;
      nodo.x = Math.max(85, Math.min(1115, nodo.x + nodo.vx));
      nodo.y = Math.max(55, Math.min(620, nodo.y + nodo.vy));
    });
    grafoPintarPosiciones();
    GRAFO.frame += 1;
    if (GRAFO.frame < 420) {
      GRAFO.raf = requestAnimationFrame(grafoPaso);
    } else {
      GRAFO.raf = 0;
    }
  }

  function grafoDisponerSeleccion(codigo) {
    var base = nodoPorCodigo(codigo);
    if (!base || base.tipo === 'proyecto') return;
    var proyectos = GRAFO.nodos.filter(function (n) {
      return n.tipo === 'proyecto' && n.objetivo === base.codigo;
    });
    if (!proyectos.length) return;
    var filas = Math.ceil(proyectos.length / 2);
    var alto = filas * 69;
    var inicioY = Math.max(60, Math.min(620 - alto, base.y - alto / 2));
    var ladoDerecho = (base.x + 370) < 1120;
    proyectos.forEach(function (p, i) {
      var col = i % 2;
      var fila = Math.floor(i / 2);
      p.x = base.x + (ladoDerecho ? (205 + col * 155) : -(205 + col * 155));
      p.y = inicioY + fila * 69;
      p.vx = 0; p.vy = 0; p.fijo = true;
    });
    GRAFO.frame = 0;
    grafoPintarPosiciones();
    if (!GRAFO.raf) grafoPaso();
  }

  function grafoSeleccionar(codigo, abrir) {
    GRAFO.seleccion = codigo;
    grafoVisibilidad();
    grafoDisponerSeleccion(codigo);
    var vecinos = relacionVecinos(codigo);
    GRAFO.nodos.forEach(function (n) {
      if (!n.g) return;
      n.g.classList.toggle('seleccionado', n.codigo === codigo);
      n.g.classList.toggle('vecino', !!vecinos[n.codigo] && n.codigo !== codigo);
      n.g.classList.toggle('atenuado', !!codigo && n.codigo !== codigo && !vecinos[n.codigo]);
    });
    GRAFO.aristas.forEach(function (r) {
      if (!r.linea) return;
      r.linea.classList.toggle('resaltada', r.desde === codigo || r.hacia === codigo);
    });
    if (abrir) abrirDetalleNodo(codigo);
  }

  function abrirDetalleNodo(codigo) {
    var n = nodoPorCodigo(codigo);
    if (!n) return;
    var modal = $('b2-nodo-modal');
    var titulo = $('b2-nodo-titulo');
    var sub = $('b2-nodo-sub');
    var cuerpo = $('b2-nodo-cuerpo');
    titulo.textContent = n.codigo + ' · ' + n.nombre;
    sub.textContent = (n.tipo === 'proyecto' ? 'Proyecto del portafolio' : 'Objetivo estratégico') +
      (n.perspectiva ? ' · Perspectiva ' + n.perspectiva : '');
    var datos = [];
    if (n.tipo === 'proyecto') {
      datos.push(['Categoría', n.categoria || '—']);
      datos.push(['Banda', n.banda || '—']);
      datos.push(['Decisión', n.decision || '—']);
      datos.push(['Presupuesto', n.presupuesto != null ? dinero(n.presupuesto) : '—']);
      datos.push(['Avance', n.avance != null ? pct(n.avance, 1) : '—']);
      datos.push(['Score', n.score != null ? num(n.score, 2) : '—']);
      if (n.programa) datos.push(['Programa', n.programa]);
    } else {
      datos.push(['Perspectiva', n.perspectiva || '—']);
      datos.push(['Estado', n.estado || '—']);
      datos.push(['Semáforo', n.semaforo || '—']);
      datos.push(['Tipo', n.tipo || 'objetivo']);
    }
    var relacionados = {};
    GRAFO.aristas.forEach(function (r) {
      if (r.desde === codigo) relacionados[r.hacia] = true;
      if (r.hacia === codigo) relacionados[r.desde] = true;
    });
    var entrantes = [], salientes = [], proyectosVinculados = [];
    GRAFO.aristas.forEach(function (r) {
      if (r.hacia === codigo) {
        entrantes.push(nombreDe(r.desde));
        if (r.tipo === 'proyecto') proyectosVinculados.push(nombreDe(r.desde));
      }
      if (r.desde === codigo) {
        salientes.push(nombreDe(r.hacia));
        if (r.tipo === 'proyecto') proyectosVinculados.push(nombreDe(r.hacia));
      }
    });
    function nombreDe(c) {
      var x = nodoPorCodigo(c);
      return x ? (x.tipo === 'proyecto' ? 'Proyecto ' : 'Objetivo ') + x.codigo + ' · ' + x.nombre : c;
    }
    function lista(items, vacio) {
      if (!items.length) return '<span style="font-size:11px;color:#5b6b80">' + vacio + '</span>';
      return '<ul class="b2-nodo-lista">' + items.map(function (t) {
        return '<li>' + esc(t) + '</li>';
      }).join('') + '</ul>';
    }
    var filasRel = GRAFO.aristas.filter(function (r) {
      return r.desde === codigo || r.hacia === codigo;
    }).map(function (r) {
      var dir = r.desde === codigo ? 'saliente' : 'entrante';
      return '<tr><td class="cod">' + esc(r.desde) + '</td><td>' + esc(r.tipo) +
        '</td><td class="cod">' + esc(r.hacia) + '</td><td>' + esc(dir) + '</td></tr>';
    }).join('');
    cuerpo.innerHTML = '<div class="b2-nodo-grid">' + datos.map(function (d) {
      return '<div class="b2-nodo-dato"><span>' + esc(d[0]) + '</span><b>' + esc(d[1]) + '</b></div>';
    }).join('') + '</div>' +
      '<div class="b2-seccion-titulo">Dependencias (entrantes)</div>' +
      lista(entrantes, 'Sin dependencias registradas.') +
      '<div class="b2-seccion-titulo">Dependientes / efectos (salientes)</div>' +
      lista(salientes, 'Sin dependientes registrados.') +
      (proyectosVinculados.length ? '<div class="b2-seccion-titulo">Proyectos vinculados</div>' +
        lista(proyectosVinculados, '') : '') +
      '<div class="b2-seccion-titulo">Relaciones registradas (' + GRAFO.aristas.filter(function (r) {
        return r.desde === codigo || r.hacia === codigo;
      }).length + ')</div>' +
      (filasRel ? '<div class="b2-scroll" tabindex="0"><table class="b2-tabla"><thead><tr>' +
        '<th>Desde</th><th>Tipo</th><th>Hacia</th><th>Dirección</th></tr></thead><tbody>' +
        filasRel + '</tbody></table></div>' :
        '<div class="b2-vacio">Sin relaciones registradas para este nodo.</div>');
    modal.hidden = false;
    setTimeout(function () { $('b2-nodo-cerrar').focus(); }, 30);
  }

  function cerrarDetalleNodo() {
    var modal = $('b2-nodo-modal');
    if (modal) modal.hidden = true;
  }

  function mapaModo(descriptivo) {
    GRAFO.modo = descriptivo ? 'descriptivo' : 'grafo';
    var g = $('b2-vista-grafo'), d = $('b2-vista-descriptiva');
    var bg = $('b2-modo-grafo'), bd = $('b2-modo-descriptivo');
    if (g) g.hidden = descriptivo;
    if (d) d.hidden = !descriptivo;
    if (bg) { bg.classList.toggle('activo', !descriptivo); bg.setAttribute('aria-pressed', String(!descriptivo)); }
    if (bd) { bd.classList.toggle('activo', descriptivo); bd.setAttribute('aria-pressed', String(descriptivo)); }
    if (!descriptivo) grafoCargar((GRAFO.datos.b2 || {}).mapa || {});
    else pintarMapaDescriptiva();
  }

  function pintarMapaDescriptiva() {
    var mapa = ((GRAFO.datos.b2 || {}).mapa || {});
    var filtros = GRAFO.opciones.filtros || {};
    var nodos = (mapa.nodos || []).filter(function (n) {
      if (n.tipo === 'proyecto') return false;
      if (filtros.perspectiva && n.perspectiva !== filtros.perspectiva) return false;
      if (filtros.estado && n.estado !== filtros.estado) return false;
      if (filtros.texto && (String(n.nombre) + ' ' + String(n.codigo)).toLowerCase()
          .indexOf(String(filtros.texto).toLowerCase()) === -1) return false;
      return true;
    });
    var relaciones = (mapa.relaciones || []).filter(function (r) { return r.tipo !== 'proyecto'; });
    var perspectivas = GRAFO.datos.perspectivas || [];
    var porPersp = {};
    nodos.forEach(function (n) {
      (porPersp[n.perspectiva] = porPersp[n.perspectiva] || []).push(n);
    });
    $('b2-mapa-resumen').innerHTML = chip('Objetivos', nodos.length) +
      chip('Relaciones causa-efecto', relaciones.length);
    $('b2-mapa').innerHTML = perspectivas.map(function (p) {
      var lista = porPersp[p.codigo] || [];
      if (!lista.length) return '';
      return '<div class="b2-mapa-persp"><h3>' + esc(p.codigo) + ' · ' + esc(p.nombre) + '</h3>' +
        '<div class="peso">Peso ' + num(p.peso, 3) + '</div>' +
        lista.map(function (n) {
          return '<button type="button" class="b2-mapa-obj" data-nodo="' + esc(n.codigo) + '">' +
            '<b>' + esc(n.codigo) + ' · ' + esc(n.nombre) + '</b>' +
            '<span>' + esc(n.estado) + ' · ' + esc(n.semaforo || 'sin_dato') +
            (n.avance != null ? ' · ' + pct(n.avance, 1) : '') +
            (n.num_kpis != null ? ' · ' + num(n.num_kpis, 0) + ' KPI' : '') +
            ((n.hijos || []).length ? ' · ' + n.hijos.length + ' KR' : '') +
            '</span></button>';
        }).join('') + '</div>';
    }).join('') || '<div class="b2-vacio">Sin objetivos en el mapa.</div>';
    $('b2-mapa-relaciones').innerHTML = relaciones.length ?
      '<div class="b2-scroll" tabindex="0"><table class="b2-tabla"><thead><tr>' +
      '<th>Desde</th><th>Tipo</th><th>Hacia</th><th>Perspectiva</th></tr></thead><tbody>' +
      relaciones.map(function (r) {
        return '<tr><td class="cod">' + esc(r.desde) + '</td><td>' + esc(r.tipo) + '</td>' +
          '<td class="cod">' + esc(r.hacia) + '</td><td>' + esc(r.perspectiva) + '</td></tr>';
      }).join('') + '</tbody></table></div>' :
      '<div class="b2-vacio">Aún no hay relaciones causa-efecto declaradas en este periodo. ' +
      'Se guardan en el objetivo (campos causas/efectos) y aparecen aquí al recargar.</div>';
    var botones = document.querySelectorAll('#b2-mapa .b2-mapa-obj');
    for (var i = 0; i < botones.length; i++) {
      botones[i].addEventListener('click', function (ev) {
        resaltarNodo(ev);
        if (typeof GRAFO.opciones.onObjetivo === 'function') {
          GRAFO.opciones.onObjetivo(ev.currentTarget.getAttribute('data-nodo'));
        }
      });
    }
  }

  function pintarMapa() {
    var mapa = ((GRAFO.datos.b2 || {}).mapa || {});
    var objs = (GRAFO.datos.objetivos || []).reduce(function (acc, o) {
      acc[o.codigo] = o; return acc;
    }, {});
    (mapa.nodos || []).forEach(function (n) {
      var o = objs[n.codigo];
      if (o) {
        n.avance = o.avance;
        n.num_kpis = o.num_kpis;
        n.hijos = o.hijos || [];
      }
    });
    pintarMapaDescriptiva();
    grafoCargar(mapa);
  }

  function resaltarNodo(ev) {
    var codigo = ev.currentTarget.getAttribute('data-nodo');
    var relaciones = (((GRAFO.datos.b2 || {}).mapa || {}).relaciones) || [];
    var relacionados = {};
    relaciones.forEach(function (r) {
      if (r.desde === codigo) relacionados[r.hacia] = true;
      if (r.hacia === codigo) relacionados[r.desde] = true;
    });
    var botones = document.querySelectorAll('#b2-mapa .b2-mapa-obj');
    for (var i = 0; i < botones.length; i++) {
      var b = botones[i];
      var c = b.getAttribute('data-nodo');
      b.classList.toggle('seleccionado', c === codigo);
      b.classList.toggle('relacionado', !!relacionados[c]);
    }
    var detalle = Object.keys(relacionados);
    $('b2-mapa-resumen').innerHTML = chip('Seleccionado', codigo) +
      chip('Relaciones', detalle.length ? detalle.join(', ') : 'sin relaciones');
  }

  function conectarMapa() {
    var bg = $('b2-modo-grafo'), bd = $('b2-modo-descriptivo');
    if (bg) bg.addEventListener('click', function () { mapaModo(false); });
    if (bd) bd.addEventListener('click', function () { mapaModo(true); });
    var bp = $('b2-grafo-proyectos');
    if (bp) bp.addEventListener('click', function () {
      GRAFO.mostrarTodos = !GRAFO.mostrarTodos;
      bp.textContent = GRAFO.mostrarTodos ? 'Proyectos: todos' : 'Proyectos: al seleccionar';
      bp.classList.toggle('activo', GRAFO.mostrarTodos);
      bp.setAttribute('aria-pressed', String(GRAFO.mostrarTodos));
      GRAFO.nodos.forEach(function (n) { if (n.tipo === 'proyecto') n.fijo = false; });
      grafoVisibilidad();
      GRAFO.frame = 0;
      if (!GRAFO.raf) grafoPaso();
    });
    var cerrar = $('b2-nodo-cerrar');
    if (cerrar) cerrar.addEventListener('click', cerrarDetalleNodo);
    var modal = $('b2-nodo-modal');
    if (modal) modal.addEventListener('click', function (ev) {
      if (ev.target === modal) cerrarDetalleNodo();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') cerrarDetalleNodo();
    });
  }


  function render(datos, opciones) {
    GRAFO.datos = datos || {};
    GRAFO.opciones = opciones || {};
    if (!GRAFO.conectado) { conectarMapa(); GRAFO.conectado = true; }
    pintarMapa();
  }
  function montar(contenedorId, datos, opciones) {
    var c = $(contenedorId);
    if (!c) return false;
    if (!document.getElementById("b2-mapa-grafo")) {
      c.innerHTML = htmlMapa();
    }
    render(datos, opciones);
    return true;
  }
  function htmlMapa() {
    return '<div class="b2-grafo-barra">' +
      '<button class="b2-btn primary activo" id="b2-modo-grafo" type="button" aria-pressed="true">Grafo dinámico</button>' +
      '<button class="b2-btn" id="b2-modo-descriptivo" type="button" aria-pressed="false">Vista descriptiva</button>' +
      '<button class="b2-btn" id="b2-grafo-proyectos" type="button" aria-pressed="false">Proyectos: al seleccionar</button>' +
      '<span class="b2-grafo-estado" id="b2-grafo-estado" role="status" aria-live="polite">Cargando grafo…</span></div>' +
      '<div id="b2-vista-grafo"><div class="b2-grafo" id="b2-mapa-grafo" aria-label="Grafo dinámico de objetivos y proyectos">' +
      '<svg id="b2-grafo-svg" viewBox="0 0 1200 680" role="img" aria-label="Dependencias y dependientes entre objetivos y proyectos"></svg>' +
      '<div class="b2-grafo-leyenda" aria-hidden="true"><span><i style="background:#00529B"></i>Objetivo</span>' +
      '<span><i style="background:#0A7ABF"></i>Proyecto</span><span><i style="background:#dc2626"></i>Seleccionado</span>' +
      '<span><i style="background:#f59e0b"></i>Dependencia / dependiente</span></div></div>' +
      '<p class="b2-nota">Arrastre un nodo. Pulse un objetivo o proyecto para resaltar sus dependencias y abrir su detalle.</p></div>' +
      '<div id="b2-vista-descriptiva" hidden><div class="b2-chips" id="b2-mapa-resumen"></div>' +
      '<div class="b2-mapa" id="b2-mapa"></div><div class="b2-seccion-titulo">Relaciones registradas</div>' +
      '<div id="b2-mapa-relaciones"></div></div>' +
      '<div class="b2-nodo-modal" id="b2-nodo-modal" hidden role="dialog" aria-modal="true" aria-labelledby="b2-nodo-titulo">' +
      '<div class="b2-nodo-caja"><button class="b2-nodo-cerrar" id="b2-nodo-cerrar" type="button" aria-label="Cerrar detalle">×</button>' +
      '<h3 id="b2-nodo-titulo">Detalle</h3><div class="sub" id="b2-nodo-sub"></div><div id="b2-nodo-cuerpo"></div></div></div>';
  }
  window.APP_MAPA = {render: render, montar: montar, html: htmlMapa};
})();
