/* V6.1 · ARQ-07: extraído de objeto (bloque inline) */

(function () {
  'use strict';
  var TIPO = (new URLSearchParams(location.search)).get('tipo') || 'objetivo';
  var CLAVE = (new URLSearchParams(location.search)).get('clave') || '';

  function esc(t) { return window.esc(t); }
  function n(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function money(v) {
    if (v == null || v === '') { return '—'; }
    var x = n(v);
    if (Math.abs(x) >= 1e9) { return 'RD$ ' + (x / 1e9).toFixed(2) + ' MM'; }
    if (Math.abs(x) >= 1e6) { return 'RD$ ' + (x / 1e6).toFixed(1) + ' M'; }
    return 'RD$ ' + x.toLocaleString('es-DO');
  }
  function num(v, suf) { return v == null || v === '' ? '—' : (n(v).toLocaleString('es-DO', { maximumFractionDigits: 1 }) + (suf || '')); }
  function txt(v) { return v == null || v === '' ? '—' : String(v); }

  /* --- redirección canónica: el proyecto tiene su propia página (usa ?id=) --- */
  if (TIPO === 'proyecto') {
    location.replace('/proyecto.html?id=' + encodeURIComponent(CLAVE));
    return;
  }

  fetch('assets/registro_objetos.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .catch(function () { return null; })
    .then(function (reg) {
      var tipo = ((reg && reg.tipos) || []).filter(function (t) { return t.tipo === TIPO; })[0];
      if (!tipo) { return Promise.reject(new Error('tipo de objeto no registrado: ' + TIPO)); }
      return cargarDatos(reg, tipo);
    })
    .catch(function (e) {
      document.getElementById('ob-cargando').hidden = true;
      var v = document.getElementById('ob-vacio');
      v.hidden = false;
      v.textContent = 'No se pudo abrir el objeto: ' + (e.message || 'error desconocido');
    });

  function cargarDatos(reg, tipo) {
    return Promise.all([
      fetch(tipo.fuente, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }),
      fetch('/api/riesgos', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; })
    ]).then(function (res) {
      var datos = res[0] || {};
      var riesgos = (res[1] || {}).riesgos || [];
      if (tipo.tipo === 'objetivo') { pintarObjetivo(reg, tipo, datos, riesgos); }
      else if (tipo.tipo === 'programa') { pintarPrograma(reg, tipo, datos); }
    });
  }

  /* ---------------- programa: agrupa iniciativas y sus proyectos ---------------- */
  function pintarPrograma(reg, tipo, datos) {
    var prog = (datos.programas || []).filter(function (p) { return p.codigo === CLAVE; })[0];
    document.getElementById('ob-cargando').hidden = true;
    if (!prog) {
      var v = document.getElementById('ob-vacio');
      v.hidden = false;
      v.textContent = 'No existe un programa con el código «' + CLAVE + '».';
      return;
    }
    var obj = (datos.objetivos || []).filter(function (o) { return o.codigo === prog.objetivo_codigo; })[0];
    var inis = (datos.iniciativas || []).filter(function (i) { return i.programa_codigo === prog.codigo; });
    var vistos = {}, proys = [];
    inis.forEach(function (i) {
      if (i.proyecto && !vistos[i.proyecto]) {
        vistos[i.proyecto] = true;
        proys.push({ pid: i.proyecto, nombre: i.proyecto_nombre || i.proyecto,
                     estado: i.proyecto_estado || '', avance: i.avance,
                     presupuesto: i.presupuesto, van: i.van });
      }
    });

    document.getElementById('ob-contenido').hidden = false;
    document.title = prog.codigo + ' — Programa';

    document.getElementById('ob-eye').textContent = 'Programa · periodo ' + txt(prog.periodo);
    document.getElementById('ob-titulo').textContent = txt(prog.nombre || prog.codigo);
    document.getElementById('ob-desc').textContent =
      inis.length + ' iniciativas y ' + proys.length + ' proyectos bajo el objetivo ' +
      txt(prog.objetivo_codigo) + '.';

    var chips = [chip('Código ' + prog.codigo, 'b')];
    if (prog.estado) { chips.push(chip('Estado: ' + prog.estado, prog.estado === 'activo' ? 'ok' : 'warn')); }
    if (prog.periodo) { chips.push(chip('Periodo ' + prog.periodo)); }
    if (prog.presupuesto) { chips.push(chip('Presupuesto ' + money(prog.presupuesto))); }
    if (prog.objetivo_codigo) {
      chips.push('<a class="chip b" href="/objeto.html?tipo=objetivo&clave=' +
        encodeURIComponent(prog.objetivo_codigo) + '">Sube a ' + esc(prog.objetivo_codigo) +
        (obj ? ' · ' + esc(String(obj.nombre || '').slice(0, 42)) : '') + '</a>');
    }
    document.getElementById('ob-chips').innerHTML = chips.join('');

    var av = n(prog.avance) <= 1 ? n(prog.avance) * 100 : n(prog.avance);
    document.getElementById('ob-barra').style.width = Math.max(0, Math.min(100, av)) + '%';
    document.getElementById('ob-avance').textContent = av.toFixed(1) + ' %';

    var tabs = document.getElementById('ob-tabs');
    var primera = true;
    tipo.pestanas.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.id = 'tab-' + p.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', primera ? 'true' : 'false');
      b.setAttribute('aria-controls', 'p-' + p.id);
      b.textContent = p.titulo;
      b.addEventListener('click', function () { activar(p.id); });
      b.addEventListener('keydown', function (ev) {
        var ids = tipo.pestanas.map(function (x) { return x.id; });
        var i = ids.indexOf(p.id);
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          var j = (i + (ev.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length;
          activar(ids[j]);
          tabs.querySelectorAll('button')[j].focus();
        }
      });
      tabs.appendChild(b);
      primera = false;
    });

    document.getElementById('ob-kpis').innerHTML =
      tarjetaKpi('Avance', av.toFixed(0) + ' %', 'del programa') +
      tarjetaKpi('Iniciativas', String(inis.length), 'en el programa') +
      tarjetaKpi('Proyectos', String(proys.length), 'con iniciativa asociada') +
      tarjetaKpi('Presupuesto', money(prog.presupuesto), 'vigente');

    document.getElementById('ob-ficha').innerHTML = [
      ['Código', txt(prog.codigo)],
      ['Nombre', txt(prog.nombre)],
      ['Objetivo', prog.objetivo_codigo
        ? '<a href="/objeto.html?tipo=objetivo&clave=' + encodeURIComponent(prog.objetivo_codigo) +
          '">' + esc(prog.objetivo_codigo) + '</a>' : '—'],
      ['Periodo', txt(prog.periodo)],
      ['Estado', txt(prog.estado)],
      ['Presupuesto', money(prog.presupuesto)],
      ['Presupuesto calculado', money(prog.presupuesto_calculado)]
    ].map(function (f) {
      return '<tr><td style="width:210px;color:var(--muted);font-weight:700">' + esc(f[0]) +
        '</td><td>' + (f[0] === 'Objetivo' ? f[1] : esc(f[1])) + '</td></tr>';
    }).join('');

    document.getElementById('ob-n-ini').textContent = inis.length;
    document.getElementById('ob-ini').innerHTML = inis.length ? inis.map(function (i) {
      var av2 = n(i.avance);
      var nombre = i.nota || i.nombre || i.proyecto_nombre || ('Iniciativa ' + i.id);
      var proy = i.proyecto
        ? '<a href="/proyecto.html?id=' + encodeURIComponent(i.proyecto) + '">' +
          esc(i.proyecto_nombre || i.proyecto) + '</a><span class="sube">' + esc(i.proyecto) + '</span>'
        : '<span class="sube">sin proyecto asociado</span>';
      return '<tr><td><b>' + esc(nombre) + '</b>' +
        (i.rol ? '<span class="sube">' + esc(i.rol) + '</span>' : '') + '</td>' +
        '<td>' + proy + '</td><td class="n">' + money(i.van) + '</td>' +
        '<td class="n">' + money(i.beneficio_anual) + '</td>' +
        '<td class="n">' + money(i.presupuesto) + '</td>' +
        '<td><div class="barra' + (av2 < 50 ? ' baja' : '') + '"><i style="width:' +
        Math.max(0, Math.min(100, av2)) + '%"></i></div><span class="sube">' +
        av2.toFixed(0) + ' %</span></td></tr>';
    }).join('') : '<tr><td colspan="6" class="vacio">El programa no tiene iniciativas.</td></tr>';

    document.getElementById('ob-n-proy').textContent = proys.length;
    document.getElementById('ob-proy').innerHTML = proys.length ? proys.map(function (p) {
      var av3 = n(p.avance);
      return '<tr><td><a href="/proyecto.html?id=' + encodeURIComponent(p.pid) + '">' +
        esc(p.nombre) + '</a><span class="sube">' + esc(p.pid) + '</span></td>' +
        '<td>' + esc(txt(p.estado)) + '</td>' +
        '<td class="n">' + money(p.van) + '</td>' +
        '<td class="n">' + money(p.presupuesto) + '</td>' +
        '<td><div class="barra' + (av3 < 50 ? ' baja' : '') + '"><i style="width:' +
        Math.max(0, Math.min(100, av3)) + '%"></i></div><span class="sube">' +
        av3.toFixed(0) + ' %</span></td></tr>';
    }).join('') : '<tr><td colspan="5" class="vacio">El programa no tiene proyectos.</td></tr>';

    document.getElementById('ob-pie').innerHTML =
      'Objeto declarado en <b>registro_objetos.json</b> · fuente <code>' + esc(tipo.fuente) +
      '</code> · <a href="/gestion/planificacion_estrategica.html">ver el plan completo</a>';

    var main = document.querySelector('main');
    if (main) {
      main.setAttribute('data-gestion-proyecto', prog.codigo + ' · ' + txt(prog.nombre));
      main.setAttribute('data-gestion-fecha', new Date().toLocaleDateString('es-DO'));
    }
  }

  function pintarObjetivo(reg, tipo, datos, riesgos) {
    var obj = (datos.objetivos || []).filter(function (o) { return o.codigo === CLAVE; })[0];
    document.getElementById('ob-cargando').hidden = true;
    if (!obj) {
      var v = document.getElementById('ob-vacio');
      v.hidden = false;
      v.textContent = 'No existe un objetivo con el código «' + CLAVE + '».';
      return;
    }
    document.getElementById('ob-contenido').hidden = false;
    document.title = obj.codigo + ' — Objetivo estratégico';

    document.getElementById('ob-eye').textContent =
      'Objetivo estratégico · ' + txt(obj.perspectiva) + ' · nivel ' + txt(obj.nivel);
    document.getElementById('ob-titulo').textContent = txt(obj.nombre || obj.codigo);
    document.getElementById('ob-desc').textContent = txt(obj.descripcion);

    var chips = [];
    chips.push(chip('Código ' + obj.codigo, 'b'));
    if (obj.dueno) { chips.push(chip('Dueño: ' + obj.dueno)); }
    if (obj.horizonte) { chips.push(chip('Horizonte ' + obj.horizonte)); }
    if (obj.estado) {
      chips.push(chip('Estado: ' + obj.estado, obj.estado === 'aprobado' ? 'ok' : 'warn'));
    }
    if (obj.presupuesto) { chips.push(chip('Presupuesto ' + money(obj.presupuesto))); }
    if (obj.padre_codigo) {
      chips.push('<a class="chip b" href="/objeto.html?tipo=objetivo&clave=' +
        encodeURIComponent(obj.padre_codigo) + '">Sube a ' + esc(obj.padre_codigo) + '</a>');
    }
    document.getElementById('ob-chips').innerHTML = chips.join('');

    var av = n(obj.avance);
    document.getElementById('ob-barra').style.width = Math.max(0, Math.min(100, av)) + '%';
    document.getElementById('ob-avance').textContent = av.toFixed(1) + ' %';

    /* pestañas declaradas en el registro de objetos */
    var tabs = document.getElementById('ob-tabs');
    var primera = true;
    tipo.pestanas.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.id = 'tab-' + p.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', primera ? 'true' : 'false');
      b.setAttribute('aria-controls', 'p-' + p.id);
      b.textContent = p.titulo;
      b.addEventListener('click', function () { activar(p.id); });
      b.addEventListener('keydown', function (ev) {
        var i = tipo.pestanas.map(function (x) { return x.id; }).indexOf(p.id);
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          var j = (i + (ev.key === 'ArrowRight' ? 1 : -1) + tipo.pestanas.length) % tipo.pestanas.length;
          activar(tipo.pestanas[j].id);
          tabs.querySelectorAll('button')[j].focus();
        }
      });
      tabs.appendChild(b);
      primera = false;
    });

    /* Resumen: KPIs y ficha */
    var kpis = (obj.kpis || []).slice(0, 4);
    document.getElementById('ob-kpis').innerHTML = kpis.length ? kpis.map(function (k) {
      var actual = k.actual != null ? k.actual : k.valor;
      return '<div class="kpi"><div class="l">' + esc(txt(k.nombre || k.codigo)) + '</div>' +
        '<div class="v">' + esc(num(actual, k.unidad ? ' ' + k.unidad : '')) + '</div>' +
        '<div class="d">Meta ' + esc(num(k.meta, k.unidad ? ' ' + k.unidad : '')) +
        (k.fecha_corte ? ' · corte ' + esc(k.fecha_corte) : '') + '</div></div>';
    }).join('') : '<div class="kpi"><div class="l">KPIs</div><div class="v">—</div>' +
      '<div class="d">Este objetivo no declara indicadores</div></div>';

    var progs = (datos.programas || []).filter(function (p) {
      return p.objetivo_codigo === obj.codigo;
    });
    var ficha = [
      ['Código', txt(obj.codigo)],
      ['Perspectiva', txt(obj.perspectiva)],
      ['Horizonte', txt(obj.horizonte)],
      ['Dueño', txt(obj.dueno) + (obj.dueno_usuario ? ' · ' + obj.dueno_usuario : '')],
      ['Estado', txt(obj.estado) + (obj.aprobado_por ? ' · aprobado por ' + obj.aprobado_por : '')],
      ['Peso en el plan', obj.peso != null ? (n(obj.peso) * 100).toFixed(1) + ' %' : '—'],
      ['Iniciativas', obj.num_iniciativas != null ? obj.num_iniciativas : (obj.iniciativas || []).length],
      ['Indicadores', obj.num_kpis != null ? obj.num_kpis : (obj.kpis || []).length],
      ['Programas', progs.length ? progs.map(function (p) {
        return '<a href="/objeto.html?tipo=programa&clave=' + encodeURIComponent(p.codigo) +
          '">' + esc(p.codigo + ' · ' + p.nombre) + '</a>';
      }).join('<br>') : '—', true]
    ];
    document.getElementById('ob-ficha').innerHTML = ficha.map(function (f) {
      return '<tr><td style="width:210px;color:var(--muted);font-weight:700">' + esc(f[0]) +
        '</td><td>' + (f[2] ? f[1] : esc(f[1])) + '</td></tr>';
    }).join('');

    /* Iniciativas → cada una enlaza a su proyecto */
    var inis = obj.iniciativas || [];
    document.getElementById('ob-n-ini').textContent = inis.length;
    document.getElementById('ob-ini').innerHTML = inis.length ? inis.map(function (i) {
      var av2 = n(i.avance);
      var nombre = i.nota || i.nombre || i.proyecto_nombre || ('Iniciativa ' + i.id);
      var proy = i.proyecto
        ? '<a href="/proyecto.html?id=' + encodeURIComponent(i.proyecto) + '">' +
          esc(i.proyecto_nombre || i.proyecto) + '</a><span class="sube">' + esc(i.proyecto) + '</span>'
        : '<span class="sube">sin proyecto asociado</span>';
      return '<tr><td><b>' + esc(nombre) + '</b>' +
        (i.decision ? '<span class="sube">' + esc(i.decision) + '</span>' : '') + '</td>' +
        '<td>' + proy + '</td>' +
        '<td class="n">' + money(i.van) + '</td>' +
        '<td class="n">' + money(i.beneficio_anual) + '</td>' +
        '<td class="n">' + money(i.presupuesto) + '</td>' +
        '<td><div class="barra' + (av2 < 50 ? ' baja' : '') + '"><i style="width:' +
        Math.max(0, Math.min(100, av2)) + '%"></i></div><span class="sube">' +
        av2.toFixed(0) + ' %</span></td></tr>';
    }).join('') : '<tr><td colspan="6" class="vacio">Este objetivo no tiene iniciativas.</td></tr>';

    /* Valor: beneficios con medido vs esperado */
    var bens = obj.beneficios || [];
    document.getElementById('ob-n-ben').textContent = bens.length;
    document.getElementById('ob-ben').innerHTML = bens.length ? bens.map(function (b) {
      var pct = b.pct_realizacion != null ? n(b.pct_realizacion) : null;
      return '<tr><td><b>' + esc(txt(b.nombre_metrica || b.codigo)) + '</b></td>' +
        '<td class="n">' + esc(num(b.meta, b.unidad ? ' ' + b.unidad : '')) + '</td>' +
        '<td class="n">' + esc(num(b.medicion_actual, b.unidad ? ' ' + b.unidad : '')) + '</td>' +
        '<td>' + (pct == null ? '<span class="sube">sin medición</span>' :
          '<div class="barra' + (pct < 50 ? ' baja' : '') + '"><i style="width:' +
          Math.max(0, Math.min(100, pct)) + '%"></i></div><span class="sube">' +
          pct.toFixed(0) + ' %</span>') + '</td>' +
        '<td>' + esc(txt(b.estado)) + '</td></tr>';
    }).join('') : '<tr><td colspan="5" class="vacio">Este objetivo no declara beneficios.</td></tr>';

    /* Riesgos del objetivo */
    var mios = (riesgos || []).filter(function (r) { return r.objetivo_codigo === obj.codigo; });
    document.getElementById('ob-n-rie').textContent = mios.length;
    document.getElementById('ob-rie').innerHTML = mios.length ? mios.map(function (r) {
      return '<tr><td><b>' + esc(txt(r.codigo)) + '</b><span class="sube">' +
        esc(txt(r.evento || r.descripcion).slice(0, 110)) + '</span></td>' +
        '<td>' + esc(txt(r.categoria)) + '</td>' +
        '<td class="n">' + esc(num(r.severidad)) + '</td>' +
        '<td>' + esc(txt(r.dueno)) + '</td>' +
        '<td>' + esc(txt(r.estado)) + '</td></tr>';
    }).join('') : '<tr><td colspan="5" class="vacio">Sin riesgos vinculados a este objetivo.</td></tr>';

    document.getElementById('ob-pie').innerHTML =
      'Objeto declarado en <b>registro_objetos.json</b> · fuente <code>' + esc(tipo.fuente) +
      '</code> y riesgos del objetivo · <a href="/gestion/planificacion_estrategica.html">ver el plan completo</a>';

    var main = document.querySelector('main');
    if (main) {
      main.setAttribute('data-gestion-proyecto', obj.codigo + ' · ' + txt(obj.nombre || ''));
      main.setAttribute('data-gestion-fecha', new Date().toLocaleDateString('es-DO'));
    }
  }

  function chip(texto, clase) {
    return '<span class="chip' + (clase ? ' ' + clase : '') + '">' + esc(texto) + '</span>';
  }

  function tarjetaKpi(etiqueta, valor, detalle) {
    return '<div class="kpi"><div class="l">' + esc(etiqueta) + '</div>' +
      '<div class="v">' + esc(valor) + '</div><div class="d">' + esc(detalle) + '</div></div>';
  }

  function activar(id) {
    var tabs = document.getElementById('ob-tabs').querySelectorAll('button');
    Array.prototype.forEach.call(tabs, function (b) {
      var activo = b.getAttribute('aria-controls') === 'p-' + id;
      b.setAttribute('aria-selected', activo ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[role="tabpanel"]'), function (panel) {
      panel.hidden = (panel.id !== 'p-' + id);
    });
  }
  window.APP_OBJETO = { activar: activar, tipo: TIPO, clave: CLAVE };
})();
