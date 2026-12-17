/* V6.1 · ARQ-07: extraído de gestion_progreso (bloque inline) */

(function () {
  'use strict';

  var API = '/api/cronograma';
  var estado = { proyecto: null, tareas: [], progreso: null, cambios: {} };

  function el(id) { return document.getElementById(id); }
  function esc(s) { return window.esc(s); }
  function n1(v) {
    var x = Number(v);
    if (isNaN(x)) return '—';
    return (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
  }
  function fdate(v) { return v ? String(v).slice(0, 10) : ''; }

  function aviso(txt, tipo) {
    var a = el('sg-aviso');
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 6000);
  }

  function usuario() {
    try {
      if (window.APP_CFG && APP_CFG.estado && APP_CFG.estado().usuario) return APP_CFG.estado().usuario;
    } catch (e) {}
    return 'Usuario demo';
  }

  function jsonFetch(url, opciones) {
    return fetch(url, opciones).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, datos: d }; });
    });
  }

  function post(url, cuerpo) {
    return jsonFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {})
    });
  }

  // ---------------------------------------------------------------- KPIs
  function pintarKpis() {
    var k = (estado.proyecto && estado.proyecto.kpis) || {};
    var evm = (estado.proyecto && estado.proyecto.evm) || {};
    var p = estado.progreso || {};
    var prog = p.resumen || {};
    var html = '';
    function kpi(lbl, val, pie, alerta) {
      html += '<div class="sg-kpi' + (alerta ? ' alerta' : '') + '">' +
        '<div class="lbl">' + esc(lbl) + '</div>' +
        '<div class="val">' + val + '</div>' +
        '<div class="pie">' + esc(pie || '') + '</div></div>';
    }
    kpi('Avance físico', n1(k.avance_pct) + ' %', 'Ponderado por costo · ' + (k.completadas || 0) + ' de ' + (k.tareas || 0) + ' terminadas');
    kpi('Fecha de estado', prog.fecha_estado ? fdate(prog.fecha_estado) : '—', prog.actualizado ? 'Actualizado ' + String(prog.actualizado).replace('T', ' ') : 'Sin registrar');
    kpi('Tareas con avance', String(prog.registradas || 0), (prog.con_avance || 0) + ' con avance > 0 %');
    kpi('SPI', n1(evm.spi) + (evm.spi ? '' : ''), 'Índice de plazo (EV/PV)', (evm.spi && evm.spi < 1));
    kpi('CPI', n1(evm.cpi), 'Índice de costo (EV/AC)', (evm.cpi && evm.cpi < 1));
    kpi('Días de retraso', String(k.dias_retraso || 0), 'Según SPI', (k.dias_retraso > 0));
    kpi('Críticas', String(k.criticas || 0), 'Holgura ' + n1(k.holgura_media) + ' d');
    el('sg-kpis').innerHTML = html;
  }

  // ------------------------------------------------------------ Historial
  function pintarHistorial() {
    var h = (estado.progreso && estado.progreso.historial) || [];
    var cont = el('sg-hist');
    el('sg-hist-cuenta').textContent = h.length ? h.length + ' movimientos recientes' : '';
    if (!h.length) { cont.innerHTML = '<div class="vacio">Sin cambios registrados.</div>'; return; }
    cont.innerHTML = h.map(function (x) {
      var antes = x.antes === null || x.antes === undefined || x.antes === '' ? '—' : x.antes;
      var des = x.despues === null || x.despues === undefined || x.despues === '' ? '—' : x.despues;
      return '<div class="h"><span class="f">' + esc(String(x.fecha || '').replace('T', ' ')) + '</span>' +
        '<span class="u">' + esc(x.usuario || '') + '</span>' +
        '<span class="d"><b>' + esc(x.tarea) + '</b> · ' + esc(x.campo) + ': ' +
        esc(antes) + ' → <b>' + esc(des) + '</b></span></div>';
    }).join('');
  }

  // --------------------------------------------------------------- Tabla
  function visibles() {
    var q = (el('sg-buscar').value || '').toLowerCase().trim();
    var f = el('sg-filtro').value;
    var hoy = (estado.progreso && estado.progreso.fecha_estado) || (estado.proyecto && estado.proyecto.proyecto && estado.proyecto.proyecto.corte) || '';
    return estado.tareas.filter(function (t) {
      if (t.tipo !== 'tarea') return false;
      if (q && (t.nombre + ' ' + t.wbs).toLowerCase().indexOf(q) === -1) return false;
      if (f === 'curso') return t.avance > 0 && t.avance < 100;
      if (f === 'vencidas') return t.avance < 100 && t.fin && hoy && t.fin < hoy;
      if (f === 'registradas') return !!t.tiene_avance;
      if (f === 'criticas') return !!t.es_critica;
      return true;
    });
  }

  function chipEstado(t) {
    var hoy = (estado.progreso && estado.progreso.fecha_estado) || '';
    if (t.avance >= 100) return '<span class="chip ok">Terminada</span>';
    if (t.tiene_avance && t.fin_real) return '<span class="chip ok">Cerrada</span>';
    if (hoy && t.fin && t.fin < hoy) return '<span class="chip risk">Vencida</span>';
    if (t.avance > 0) return '<span class="chip warn">En curso</span>';
    return '<span class="chip gris">No iniciada</span>';
  }

  function pintarTabla() {
    var cuerpo = el('sg-cuerpo');
    var filas = visibles();
    if (!filas.length) {
      cuerpo.innerHTML = '<tr><td colspan="14" class="vacio">No hay actividades que cumplan el filtro.</td></tr>';
      return;
    }
    var html = filas.map(function (t) {
      var c = estado.cambios[t.id] || {};
      var val = function (campo, actual) {
        return c[campo] !== undefined ? c[campo] : (actual === null || actual === undefined ? '' : actual);
      };
      var sucio = function (campo) { return c[campo] !== undefined ? ' sucio' : ''; };
      var reg = !!t.tiene_avance;
      return '<tr class="n3" data-id="' + esc(t.id) + '">' +
        '<td class="wbs">' + esc(t.wbs) + '</td>' +
        '<td class="nom" title="' + esc(t.nombre) + '">' + esc(t.nombre) +
          (t.es_critica ? ' <span class="chip risk" title="Ruta crítica">C</span>' : '') +
          (reg ? ' <span class="chip reg" title="Con avance registrado">R</span>' : '') + '</td>' +
        '<td>' + esc(t.recurso || '—') + '</td>' +
        '<td style="text-align:right">' + esc(t.duracion) + ' d</td>' +
        '<td>' + esc(fdate(t.inicio)) + '</td>' +
        '<td>' + esc(fdate(t.fin)) + '</td>' +
        '<td><div style="display:flex;align-items:center;gap:6px">' +
          '<div class="barra plan"><i style="width:' + Math.min(100, t.avance) + '%"></i></div>' +
          '<span class="sg-pct">' + n1(t.avance) + ' %</span></div></td>' +
        '<td><input class="num' + sucio('avance') + '" type="number" min="0" max="100" step="1" ' +
          'data-id="' + esc(t.id) + '" data-campo="avance" value="' + esc(val('avance', t.avance)) + '"></td>' +
        '<td><input class="fecha' + sucio('inicio_real') + '" type="date" ' +
          'data-id="' + esc(t.id) + '" data-campo="inicio_real" value="' + esc(fdate(val('inicio_real', t.inicio_real))) + '"></td>' +
        '<td><input class="fecha' + sucio('fin_real') + '" type="date" ' +
          'data-id="' + esc(t.id) + '" data-campo="fin_real" value="' + esc(fdate(val('fin_real', t.fin_real))) + '"></td>' +
        '<td><input class="num' + sucio('trabajo_real') + '" type="number" min="0" step="0.5" ' +
          'data-id="' + esc(t.id) + '" data-campo="trabajo_real" value="' + esc(val('trabajo_real', t.trabajo_real)) + '"></td>' +
        '<td><input class="num' + sucio('duracion_restante') + '" type="number" min="0" step="1" ' +
          'data-id="' + esc(t.id) + '" data-campo="duracion_restante" value="' + esc(val('duracion_restante', t.duracion_restante)) + '"></td>' +
        '<td>' + chipEstado(t) + '</td>' +
        '<td><button class="btn mini" data-guardar="' + esc(t.id) + '">Guardar</button></td>' +
        '</tr>';
    }).join('');
    cuerpo.innerHTML = html;
    marcarDirty();
  }

  function marcarDirty() {
    var n = Object.keys(estado.cambios).length;
    var b = el('sg-guardar-todo');
    b.disabled = n === 0;
    b.textContent = n ? 'Guardar cambios pendientes (' + n + ')' : 'Guardar cambios pendientes';
  }

  // ----------------------------------------------------------- Interacción
  document.addEventListener('change', function (ev) {
    var inp = ev.target;
    if (!inp.getAttribute || !inp.getAttribute('data-campo')) return;
    var tid = inp.getAttribute('data-id');
    var campo = inp.getAttribute('data-campo');
    var grupo = estado.cambios[tid] || (estado.cambios[tid] = {});
    grupo[campo] = inp.value;
    inp.classList.add('sucio');
    marcarDirty();
  });

  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-guardar]') : null;
    if (btn) {
      var tid = btn.getAttribute('data-guardar');
      var campos = estado.cambios[tid] || {};
      guardarUno(tid, campos, btn);
    }
  });

  function guardarUno(tid, campos, btn) {
    if (!Object.keys(campos).length) { aviso('No hay cambios en esa fila.', 'err'); return; }
    btn.disabled = true;
    post(API + '/progreso', { tarea_id: tid, campos: campos, usuario: usuario() })
      .then(function (r) {
        btn.disabled = false;
        if (!r.ok || !r.datos.ok) { aviso(r.datos.error || 'No se pudo guardar.', 'err'); return; }
        delete estado.cambios[tid];
        aviso('Avance guardado en ' + tid + '.');
        cargar();
      });
  }

  el('sg-guardar-todo').addEventListener('click', function () {
    var lote = Object.keys(estado.cambios).map(function (tid) {
      return { tarea_id: tid, campos: estado.cambios[tid] };
    });
    if (!lote.length) return;
    var b = el('sg-guardar-todo');
    b.disabled = true;
    post(API + '/progreso/lote', { tareas: lote, usuario: usuario() })
      .then(function (r) {
        if (!r.ok || !r.datos.ok) {
          b.disabled = false;
          aviso(r.datos.error || 'No se pudo guardar el lote.', 'err');
          return;
        }
        estado.cambios = {};
        aviso('Guardadas ' + (r.datos.cambios || 0) + ' modificaciones.');
        cargar();
      });
  });

  el('sg-aplicar').addEventListener('click', function () {
    var f = el('sg-fecha').value;
    if (!f) { aviso('Elige una fecha de estado.', 'err'); return; }
    var b = el('sg-aplicar');
    b.disabled = true;
    post(API + '/progreso/fecha-estado', {
      fecha: f, reprogramar: el('sg-reprog').checked, usuario: usuario()
    }).then(function (r) {
      b.disabled = false;
      if (!r.ok || !r.datos.ok) { aviso(r.datos.error || 'No se pudo aplicar.', 'err'); return; }
      aviso('Fecha de estado aplicada: ' + f +
        (el('sg-reprog').checked ? ' · pendientes reprogramadas.' : '.'));
      cargar();
    });
  });

  el('sg-deshacer').addEventListener('click', function () {
    post(API + '/progreso/deshacer', { usuario: usuario() }).then(function (r) {
      if (!r.ok || !r.datos.ok) { aviso(r.datos.error || 'Nada que deshacer.', 'err'); return; }
      aviso('Revertidos ' + (r.datos.revertidos || 0) + ' cambios.');
      cargar();
    });
  });

  el('sg-rehacer').addEventListener('click', function () {
    post(API + '/progreso/rehacer', { usuario: usuario() }).then(function (r) {
      if (!r.ok || !r.datos.ok) { aviso(r.datos.error || 'Nada que rehacer.', 'err'); return; }
      aviso('Reaplicados ' + (r.datos.reaplicados || 0) + ' cambios.');
      cargar();
    });
  });

  el('sg-buscar').addEventListener('input', pintarTabla);
  el('sg-filtro').addEventListener('change', pintarTabla);

  // ----------------------------------------------------------------- Carga
  function cargar() {
    Promise.all([jsonFetch(API), jsonFetch(API + '/progreso')]).then(function (res) {
      var cron = res[0].datos || {};
      var prog = res[1].datos || {};
      if (!cron.ok) { aviso('No se pudo cargar el cronograma.', 'err'); return; }
      estado.proyecto = cron;
      estado.tareas = cron.tareas || [];
      estado.progreso = prog;
      var fecha = prog.fecha_estado || (cron.proyecto && cron.proyecto.corte) || '';
      el('sg-fecha').value = fdate(fecha);
      el('sg-reprog').checked = !!prog.reprogramar;
      pintarKpis();
      pintarTabla();
      pintarHistorial();
      marcarDirty();
    }).catch(function (e) {
      aviso('Error de conexión con la API: ' + e.message, 'err');
    });
  }

  cargar();
})();
