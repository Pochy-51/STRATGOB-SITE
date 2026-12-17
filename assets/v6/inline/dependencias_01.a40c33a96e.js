/* V6.1 · ARQ-07: extraído de dependencias (bloque inline) */

(function () {
  'use strict';

  var D = { nodos: [], aristas: [], ruta: [], resumen: {}, bloqueantes: [], filtroTexto: '', dominio: '', sel: null };
  var $ = function (id) { return document.getElementById(id); };

  function nombreDe(id) {
    var n = D.nodos.filter(function (x) { return x.id === id; })[0];
    return n ? n.nombre : id;
  }
  function esBloq(a) { return a.bloqueante === true || a.bloqueante === 'S' || a.bloqueante === 1; }
  function esCritica(a) { return a.critica === true || a.critica === 'S' || a.critica === 1; }

  /* ---------------- carga ---------------- */
  function cargar() {
    $('dp-contenido').classList.add('ux-hidden');
    $('dp-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('dp-carga'), cargar);

    UX42.fetchJSON('/api/dependencias').then(function (d) {
      d = d || {};
      D.aristas = (d.aristas || d.dependencias || []).map(function (a, i) { a.__i = i; return a; });
      D.nodos = d.nodos || deducirNodos(D.aristas);
      D.ruta = d.ruta_critica || (d.ruta_critica_detalle || []).map(function (x) { return x.id; }) || [];
      D.bloqueantes = d.bloqueantes || D.aristas.filter(esBloq);
      D.resumen = d.resumen || {};
      if (!D.ruta.length && d.ruta_critica_detalle) D.ruta = d.ruta_critica_detalle.map(function (x) { return x.id; });

      $('dp-carga').classList.add('ux-hidden');
      $('dp-contenido').classList.remove('ux-hidden');
      pintarKPIs();
      poblarSelectores();
      pintarGrafo();
      pintarRuta();
      pintarTablas(); if (window.APP_SHELL) APP_SHELL.refrescar();
      UX42.toast(D.aristas.length + ' dependencias analizadas en ' + D.nodos.length + ' proyectos.', 'ok', { titulo: 'Grafo de dependencias' });
    }).catch(function (e) {
      console.error(e);
      $('dp-carga').classList.add('ux-hidden');
      $('dp-contenido').classList.add('ux-hidden');
      UX42.error($('dp-carga'), 'No se pudo cargar el grafo de dependencias',
        'El servicio /api/dependencias no respondió (' + (e.status || e.message) + '). Verifique que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Control EVM', href: 'evm' }, { texto: 'Volver al portafolio', href: 'portafolio' }]);
      $('dp-carga').classList.remove('ux-hidden');
      UX42.toast('No se pudo conectar con /api/dependencias.', 'error');
    });
  }

  function deducirNodos(aristas) {
    var ids = {};
    aristas.forEach(function (a) { if (a.origen) ids[a.origen] = 1; if (a.depende_de) ids[a.depende_de] = 1; });
    return Object.keys(ids).map(function (id) { return { id: id, nombre: id }; });
  }

  function pintarKPIs() {
    var r = D.resumen;
    var items = [
      { v: (r.nodos !== undefined ? r.nodos : D.nodos.length), l: 'Proyectos en el grafo', c: '' },
      { v: (r.aristas !== undefined ? r.aristas : D.aristas.length), l: 'Dependencias', c: '' },
      { v: (r.bloqueantes !== undefined ? r.bloqueantes : D.bloqueantes.length), l: 'Bloqueantes', c: D.bloqueantes.length ? 'k-bad' : 'k-ok' },
      { v: D.ruta.length, l: 'Nodos en ruta crítica', c: 'k-warn' },
      { v: (r.en_riesgo !== undefined ? r.en_riesgo : D.bloqueantes.filter(function (a) { return a.estado && String(a.estado).toLowerCase().indexOf('riesgo') > -1; }).length), l: 'En riesgo', c: 'k-warn' }
    ];
    $('dp-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi ' + it.c + '"><div class="v">' + UX42.fmtNum(it.v) + '</div><div class="l">' + it.l + '</div></div>';
    }).join('');
  }

  function poblarSelectores() {
    var dominios = {};
    D.nodos.forEach(function (n) { if (n.dominio) dominios[n.dominio] = 1; });
    $('dp-f-dominio').innerHTML = '<option value="">Todos los dominios</option>' + Object.keys(dominios).sort().map(function (x) {
      return '<option value="' + UX42.escape(x) + '">' + UX42.escape(x) + '</option>';
    }).join('');
    var ordenados = D.nodos.slice().sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); });
    $('dp-sim-proyecto').innerHTML = ordenados.map(function (n) {
      return '<option value="' + UX42.escape(n.id) + '">' + UX42.escape(n.id + ' · ' + (n.nombre || '')) + '</option>';
    }).join('');
  }

  /* ---------------- grafo SVG (layout por capas) ---------------- */
  function calcularCapas(nodos, aristas) {
    var ids = nodos.map(function (n) { return n.id; });
    var deps = {};
    ids.forEach(function (id) { deps[id] = []; });
    aristas.forEach(function (a) {
      if (deps[a.origen] && a.depende_de) deps[a.origen].push(a.depende_de);
    });
    var nivel = {}, visitando = {};
    function prof(id) {
      if (nivel[id] !== undefined) return nivel[id];
      if (visitando[id]) return 0; /* ciclo: se corta */
      visitando[id] = 1;
      var n = 0;
      (deps[id] || []).forEach(function (d) { n = Math.max(n, prof(d) + 1); });
      visitando[id] = 0;
      nivel[id] = n;
      return n;
    }
    ids.forEach(prof);
    /* nivel 0 = sin dependencias; se invierte para dibujar de izquierda a derecha */
    var max = 0;
    ids.forEach(function (id) { max = Math.max(max, nivel[id]); });
    return { deps: deps, nivel: nivel, max: max };
  }

  function pintarGrafo() {
    var svg = $('dp-svg');
    var filtro = (D.filtroTexto || '').toLowerCase();
    var dom = D.dominio;

    var visibles = D.nodos.filter(function (n) {
      if (dom && n.dominio !== dom) return false;
      if (filtro && ([n.id, n.nombre] .join(' ').toLowerCase().indexOf(filtro) === -1)) return false;
      return true;
    });
    if (!visibles.length) visibles = D.nodos;

    var info = calcularCapas(D.nodos, D.aristas);
    var visIds = {};
    visibles.forEach(function (n) { visIds[n.id] = 1; });

    var porCapa = {};
    visibles.forEach(function (n) {
      var c = (info.max - (info.nivel[n.id] || 0));
      if (!porCapa[c]) porCapa[c] = [];
      porCapa[c].push(n);
    });
    var capas = Object.keys(porCapa).map(Number).sort(function (a, b) { return a - b; });

    var NW = 108, NH = 34, GX = 78, GY = 44, PAD = 26;
    var maxFilas = 1;
    capas.forEach(function (c) { maxFilas = Math.max(maxFilas, porCapa[c].length); });

    var W = PAD * 2 + capas.length * NW + (capas.length - 1) * GX;
    var H = PAD * 2 + maxFilas * NH + (maxFilas - 1) * GY;
    var pos = {};
    capas.forEach(function (c, ci) {
      var fila = porCapa[c].slice().sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); });
      var totalH = fila.length * NH + (fila.length - 1) * GY;
      var y0 = PAD + (H - PAD * 2 - totalH) / 2;
      fila.forEach(function (n, ri) {
        pos[n.id] = { x: PAD + ci * (NW + GX), y: y0 + ri * (NH + GY) };
      });
    });

    var rutaSet = {};
    D.ruta.forEach(function (id) { rutaSet[id] = 1; });
    var afectados = window.__dpAfectados || {};
    var critAristas = {};
    for (var i = 0; i < D.ruta.length - 1; i++) critAristas[D.ruta[i] + '>' + D.ruta[i + 1]] = 1;
    for (var j = 0; j < D.ruta.length - 1; j++) critAristas[D.ruta[j + 1] + '>' + D.ruta[j]] = 1;

    var defs = '<defs>'
      + '<marker id="dp-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#cbd5e1"/></marker>'
      + '<marker id="dp-arrow-bloq" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#f59e0b"/></marker>'
      + '<marker id="dp-arrow-crit" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#E30613"/></marker>'
      + '</defs>';

    var aristasHtml = '';
    D.aristas.forEach(function (a) {
      var p1 = pos[a.origen], p2 = pos[a.depende_de];
      if (!p1 || !p2) return;
      var x1 = p1.x + (p2.x >= p1.x ? NW : 0);
      var x2 = p2.x + (p2.x >= p1.x ? 0 : NW);
      var y1 = p1.y + NH / 2, y2 = p2.y + NH / 2;
      var cx = (x1 + x2) / 2;
      var d = 'M ' + x1 + ' ' + y1 + ' C ' + cx + ' ' + y1 + ' ' + cx + ' ' + y2 + ' ' + x2 + ' ' + y2;
      var clase = 'arista';
      if (critAristas[a.origen + '>' + a.depende_de]) clase += ' critica';
      else if (esBloq(a)) clase += ' bloqueante';
      var activa = (D.sel && (a.origen === D.sel || a.depende_de === D.sel));
      aristasHtml += '<path class="' + clase + '" d="' + d + '"' + (activa ? ' style="opacity:1"' : '') + '/>';
    });

    var nodosHtml = '';
    visibles.forEach(function (n) {
      var p = pos[n.id];
      if (!p) return;
      var clase = 'nodo';
      if (rutaSet[n.id]) clase += ' critica';
      if (afectados[n.id]) clase += ' afectado';
      if (D.sel === n.id) clase += ' seleccionado';
      var nombre = (n.nombre || '').length > 18 ? (n.nombre || '').slice(0, 17) + '…' : (n.nombre || '');
      nodosHtml += '<g class="' + clase + '" data-id="' + UX42.escape(n.id) + '" transform="translate(' + p.x + ',' + p.y + ')">'
        + '<rect width="' + NW + '" height="' + NH + '" rx="8"></rect>'
        + '<text class="cod" x="8" y="14">' + UX42.escape(n.id) + '</text>'
        + '<text x="8" y="27">' + UX42.escape(nombre) + '</text>'
        + '</g>';
    });

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.innerHTML = defs + aristasHtml + nodosHtml;

    UX42.qsa('#dp-svg .nodo').forEach(function (g) {
      g.addEventListener('click', function () {
        var id = g.getAttribute('data-id');
        D.sel = (D.sel === id) ? null : id;
        $('dp-sim-proyecto').value = id;
        pintarGrafo();
        pintarTablas(); if (window.APP_SHELL) APP_SHELL.refrescar();
        if (D.sel) {
          var n = D.nodos.filter(function (x) { return x.id === id; })[0] || {};
          UX42.toast(id + ' · ' + (n.nombre || '') + ' — ajuste los días y simule el impacto.', 'info', { titulo: 'Proyecto seleccionado' });
        }
      });
    });
  }

  function pintarRuta() {
    var n = $('dp-ruta');
    if (!D.ruta.length) {
      n.innerHTML = '<span class="ux-muted ux-small">El servicio no reportó una ruta crítica para el portafolio actual.</span>';
      $('dp-ruta-info').textContent = '';
      return;
    }
    $('dp-ruta-info').textContent = D.ruta.length + ' proyectos en secuencia crítica';
    n.innerHTML = D.ruta.map(function (id, i) {
      return (i ? '<span style="color:var(--ban-4);font-weight:800">→</span>' : '')
        + '<span class="badge b-crit" style="font-size:11px;padding:4px 10px" title="' + UX42.escape(nombreDe(id)) + '">'
        + UX42.escape(id) + '</span>';
    }).join('');
  }

  function pintarTablas() {
    /* bloqueantes */
    var bloq = D.aristas.filter(esBloq);
    var tb = UX42.qs('#dp-tabla-bloq tbody');
    $('dp-n-bloq').textContent = bloq.length + ' de ' + D.aristas.length + ' dependencias';
    if (!bloq.length) {
      tb.innerHTML = '<tr><td colspan="5"><div class="ux-empty" style="padding:16px">No hay dependencias marcadas como bloqueantes.</div></td></tr>';
    } else {
      tb.innerHTML = bloq.map(function (a) {
        var crit = esCritica(a) || (D.ruta.indexOf(a.origen) > -1 && D.ruta.indexOf(a.depende_de) > -1);
        return '<tr class="bloq">'
          + '<td><strong>' + UX42.escape(a.origen) + '</strong><br><span class="ux-small ux-muted">' + UX42.escape(nombreDe(a.origen)) + '</span></td>'
          + '<td><strong>' + UX42.escape(a.depende_de || '—') + '</strong><br><span class="ux-small ux-muted">' + UX42.escape(nombreDe(a.depende_de)) + '</span></td>'
          + '<td><span class="badge b-tipo">' + UX42.escape(a.tipo || '—') + '</span></td>'
          + '<td>' + UX42.escape(a.estado || '—') + '</td>'
          + '<td>' + (crit ? '<span class="badge b-crit">Sí</span>' : '<span class="ux-muted">No</span>') + '</td>'
          + '</tr>';
      }).join('');
    }

    /* todas las aristas */
    var txt = (D.filtroTexto || '').toLowerCase();
    var lista = D.aristas.filter(function (a) {
      if (!txt) return true;
      return [a.origen, a.depende_de, nombreDe(a.origen), nombreDe(a.depende_de), a.tipo].join(' ').toLowerCase().indexOf(txt) > -1;
    });
    var tb2 = UX42.qs('#dp-tabla-aristas tbody');
    if (!lista.length) {
      tb2.innerHTML = '<tr><td colspan="6"><div class="ux-empty" style="padding:16px">Sin aristas que coincidan.</div></td></tr>';
    } else {
      tb2.innerHTML = lista.map(function (a) {
        var crit = (D.ruta.indexOf(a.origen) > -1 && D.ruta.indexOf(a.depende_de) > -1);
        return '<tr class="' + (esBloq(a) ? 'bloq' : (crit ? 'crit' : '')) + '">'
          + '<td><strong>' + UX42.escape(a.origen) + '</strong><br><span class="ux-small ux-muted">' + UX42.escape(nombreDe(a.origen)) + '</span></td>'
          + '<td>' + UX42.escape(a.depende_de || '—') + '<br><span class="ux-small ux-muted">' + UX42.escape(nombreDe(a.depende_de)) + '</span></td>'
          + '<td>' + UX42.escape(a.tipo || '—') + '</td>'
          + '<td>' + (esBloq(a) ? '<span class="badge b-bloq">Sí</span>' : '<span class="badge b-neutral">No</span>') + '</td>'
          + '<td>' + (crit ? '<span class="badge b-crit">Sí</span>' : '<span class="badge b-neutral">No</span>') + '</td>'
          + '<td>' + UX42.escape(a.estado || '—') + '</td>'
          + '</tr>';
      }).join('');
    }
  }

  /* ---------------- simulador de impacto ---------------- */
  function simular() {
    var proyecto = $('dp-sim-proyecto').value;
    var dias = Math.max(1, Math.min(365, UX42.num($('dp-sim-dias').value) || 1));
    var cont = $('dp-sim-res');
    if (!proyecto) {
      UX42.toast('Seleccione un proyecto para simular.', 'warn');
      return;
    }
    var btn = $('dp-b-simular');
    btn.disabled = true;
    cont.innerHTML = '<div class="ux42-loading" style="padding:16px"><div class="ux42-spinner" style="width:20px;height:20px"></div>Calculando impacto…</div>';

    var url = '/api/dependencias/impacto?proyecto=' + encodeURIComponent(proyecto) + '&dias=' + dias;
    UX42.fetchJSON(url).then(function (d) {
      d = d || {};
      var afectados = d.afectados || d.proyectos_afectados || [];
      window.__dpAfectados = {};
      afectados.forEach(function (a) { window.__dpAfectados[a.id] = 1; });
      D.sel = proyecto;

      var html = '<div class="ux-row" style="margin-bottom:10px">'
        + '<span class="badge b-crit">' + UX42.escape(d.proyecto || proyecto) + ' +' + dias + ' días</span>'
        + '<span class="ux-small ux-muted">' + UX42.fmtNum(d.total_afectados !== undefined ? d.total_afectados : afectados.length) + ' proyecto(s) afectado(s) en cascada</span>'
        + '</div>';

      if (!afectados.length) {
        html += '<div class="ux-empty" style="padding:14px">Este retraso no arrastra a ningún otro proyecto del portafolio.</div>';
      } else {
        var orden = afectados.slice().sort(function (a, b) { return UX42.num(b.dias_retraso) - UX42.num(a.dias_retraso); });
        html += orden.map(function (a) {
          return '<div class="sim-afect">'
            + '<div class="hd"><span class="nm">' + UX42.escape(a.id) + ' · ' + UX42.escape(a.nombre || nombreDe(a.id)) + '</span>'
            + '<span class="dias-ret">+' + UX42.num(a.dias_retraso) + ' d</span></div>'
            + '<div class="ux-small ux-muted">Nivel ' + (UX42.num(a.profundidad) + 1) + ' de propagación'
            + (a.relacion ? ' · ' + UX42.escape(a.relacion) : '') + '</div></div>';
        }).join('');
      }
      if (d.ruta && d.ruta.length) {
        html += '<div class="ux-small ux-muted" style="margin-top:8px">Cadena de propagación: '
          + d.ruta.map(function (x) { return '<strong>' + UX42.escape(x) + '</strong>'; }).join(' → ') + '</div>';
      }
      cont.innerHTML = html;
      pintarGrafo();
      UX42.toast('Simulación calculada: ' + afectados.length + ' proyecto(s) afectado(s).', 'ok', { titulo: 'Simulador de impacto' });
    }).catch(function (e) {
      console.error(e);
      window.__dpAfectados = {};
      cont.innerHTML = '<div class="ux42-error" style="padding:16px"><div class="ux42-error-title">No se pudo simular el impacto</div>'
        + '<div class="ux42-error-msg">El servicio /api/dependencias/impacto no respondió (' + UX42.escape(e.status || e.message) + ').</div>'
        + '<div class="ux42-error-actions"><a href="portafolio">Volver al portafolio</a></div></div>';
      UX42.toast('No se pudo conectar con el simulador de impacto.', 'error');
    }).then(function () {
      btn.disabled = false;
    });
  }

  /* ---------------- eventos ---------------- */
  $('dp-b-simular').addEventListener('click', simular);
  $('dp-sim-dias').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') simular(); });
  $('dp-f-dominio').addEventListener('change', function () { D.dominio = this.value; pintarGrafo(); });
  $('dp-f-texto').addEventListener('input', function () { D.filtroTexto = this.value.trim(); pintarTablas(); if (window.APP_SHELL) APP_SHELL.refrescar(); });
  $('dp-b-reset').addEventListener('click', function () {
    D.dominio = ''; D.filtroTexto = ''; D.sel = null; window.__dpAfectados = {};
    $('dp-f-dominio').value = ''; $('dp-f-texto').value = '';
    pintarGrafo(); pintarTablas(); if (window.APP_SHELL) APP_SHELL.refrescar();
  });
  $('dp-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('dependencias_f18', '#dp-tabla-aristas'); });


  /* ============================================================
     v4.4 · Alta de dependencia — modal con validación y POST real
     El guardado NUNCA se simula: si el endpoint falla (404/405/400/
     red), el error real se muestra dentro del modal y este no se cierra.
     ============================================================ */
  var ALT = { ov: $('dp-ov-alta'), enviando: false, previo: null };

  function enfocablesAlta() {
    return UX42.qsa('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href]', ALT.ov)
      .filter(function (el) { return el.offsetParent !== null; });
  }
  function limpiarAlta() {
    var f = $('dp-form');
    if (f) f.reset();
    var msg = $('dp-form-msg');
    if (msg) { msg.className = 'frm-msg'; msg.innerHTML = ''; }
    UX42.qsa('#dp-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    /* fecha de hoy por defecto en los campos marcados con data-hoy */
    var h = new Date();
    var iso = h.getFullYear() + '-' + ('0' + (h.getMonth() + 1)).slice(-2) + '-' + ('0' + h.getDate()).slice(-2);
    UX42.qsa('#dp-form input[type=date][data-hoy]').forEach(function (i) { if (!i.value) i.value = iso; });
  }
  function abrirAlta() {
    limpiarAlta();
    ALT.previo = document.activeElement;
    ALT.ov.classList.add('show');
    document.documentElement.style.overflow = 'hidden';
    if (window.FormSel) {
      FormSel.rellenar($('dp-a-origen'), 'proyecto', { placeholder: '— Seleccione proyecto —' });
      FormSel.rellenar($('dp-a-destino'), 'proyecto', { placeholder: '— Seleccione proyecto —' });

    }
    setTimeout(function () {
      var f = document.querySelector('#dp-form input:not([type=hidden]):not([disabled]), #dp-form select:not([disabled]), #dp-form textarea:not([disabled])') || enfocablesAlta()[0];
      if (f) { try { f.focus(); } catch (e) {} }
    }, 40);
  }
  function cerrarAlta() {
    if (!ALT.ov) return;
    ALT.ov.classList.remove('show');
    ALT.enviando = false;
    document.documentElement.style.overflow = '';
    var btn = $('dp-b-guardar');
    if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
    if (ALT.previo && ALT.previo.focus) { try { ALT.previo.focus(); } catch (e) {} }
    ALT.previo = null;
  }
  function marcarFalla(campo, msg) {
    if (!campo) return;
    var cont = campo.closest ? campo.closest('.campo-frm') : null;
    if (!cont) return;
    cont.classList.add('falla');
    var e = cont.querySelector('.err');
    if (e) e.textContent = msg;
  }
  function mostrarErrorAlta(err) {
    var msg = $('dp-form-msg');
    var lista = [];
    if (err && err.datos && err.datos.errores) {
      var e = err.datos.errores;
      if (Array.isArray(e)) lista = e.map(String);
      else if (typeof e === 'object') Object.keys(e).forEach(function (k) { lista.push(k + ': ' + e[k]); });
      else lista = [String(e)];
    }
    if (!lista.length) {
      lista = [err && err.status
        ? 'El servidor respondió HTTP ' + err.status + ' y no confirmó el registro (no se guardó nada).'
        : 'No se pudo conectar con el servidor; el registro no se guardó.'];
    }
    msg.className = 'frm-msg bad';
    msg.innerHTML = '<strong>No se pudo registrar la dependencia.</strong><ul>'
      + lista.map(function (x) { return '<li>' + UX42.escape(x) + '</li>'; }).join('') + '</ul>';
    try { msg.scrollIntoView({ block: 'nearest' }); } catch (e2) {}
  }
  function postJSON(url, payload) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
        if (!r.ok) {
          var err = new Error('HTTP ' + r.status);
          err.status = r.status;
          err.datos = data;
          throw err;
        }
        return data || {};
      });
    });
  }
  function enviarAlta(ev) {
    if (ev) ev.preventDefault();
    if (ALT.enviando) return;
    UX42.qsa('#dp-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    var msg = $('dp-form-msg');
    msg.className = 'frm-msg'; msg.innerHTML = '';
    var payload = recolectarAlta();
    var errs = validarAlta(payload);
    if (errs.length) {
      errs.forEach(function (x) { marcarFalla(x.campo, x.msg); });
      try { errs[0].campo.focus(); } catch (e) {}
      return;
    }
    payload.actor = 'BRRD';
    var btn = $('dp-b-guardar');
    ALT.enviando = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Registrando…'; }
    postJSON('/api/dependencias', payload).then(function (d) {
      var reg = d['dependencia'] || d.registro || d.data || null;
      var folio = reg && (reg.id || reg.folio) ? (reg.id || reg.folio) : '';
      ALT.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
      cerrarAlta();
      UX42.toast('Dependencia registrada' + (folio ? ' con folio ' + folio : '') + '.', 'ok',
        { titulo: 'Grafo de dependencias F18' });
      if (Array.isArray(d.advertencias) && d.advertencias.length) {
        UX42.toast(d.advertencias.join(' '), 'info', { titulo: 'Observaciones del backend' });
      }
      cargar();
    }, function (err) {
      ALT.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
      mostrarErrorAlta(err);   /* el modal se queda abierto con el error real */
    });
  }

  $('dp-b-alta').addEventListener('click', abrirAlta);
  $('dp-b-cancelar').addEventListener('click', cerrarAlta);
  $('dp-b-cerrar-alta').addEventListener('click', cerrarAlta);
  $('dp-form').addEventListener('submit', enviarAlta);
  ALT.ov.addEventListener('click', function (e) { if (e.target === ALT.ov) cerrarAlta(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ALT.ov.classList.contains('show')) { e.preventDefault(); cerrarAlta(); }
  });


  /* ---------- lectura del formulario ---------- */
  function val(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }
  function empNombre(id) {
    var el = $(id); if (!el) return '';
    var op = (el.options && el.selectedIndex >= 0) ? el.options[el.selectedIndex] : null;
    if (op) {
      if (String(op.value || '') === '') return '';           /* opción vacía (placeholder) */
      return String(op.textContent).split(' — ')[0].trim();
    }
    return String(el.value || '').trim();
  }
  function numONull(v) { return v === '' ? null : Number(String(v).replace(',', '.')); }

  function recolectarAlta() {
    var origen = val('dp-a-origen'), destino = val('dp-a-destino'), crit = val('dp-a-criticidad');
    return {
      origen: origen,
      depende_de: destino,
      proyecto_origen: origen,
      proyecto_destino: destino,
      tipo: val('dp-a-tipo'),
      criticidad: crit,
      critica: crit === 'Alta',
      bloqueante: crit === 'Alta',
      descripcion: val('dp-a-descripcion'),
      estado: 'Identificada'
    };
  }
  function validarAlta(p) {
    var out = [];
    if (!p.origen) out.push({ campo: $('dp-a-origen'), msg: 'Seleccione el proyecto origen.' });
    if (!p.depende_de) out.push({ campo: $('dp-a-destino'), msg: 'Seleccione el proyecto destino.' });
    if (p.origen && p.depende_de && p.origen === p.depende_de) out.push({ campo: $('dp-a-destino'), msg: 'El proyecto destino debe ser distinto del origen.' });
    if (!p.tipo) out.push({ campo: $('dp-a-tipo'), msg: 'Seleccione el tipo.' });
    if (!p.descripcion) out.push({ campo: $('dp-a-descripcion'), msg: 'Indique la descripción de la dependencia.' });
    return out;
  }

  function iniciar() { cargar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
