/* V6.1 · ARQ-07: extraído de gestion_configuracion_cronograma (bloque inline) */

(function () {
  'use strict';
  var API = '/api';
  var E = { asig: null, cal: null, tar: null, res: null, pid: null };

  function pid() {
    return (window.APP_PROYECTO && APP_PROYECTO.actual && APP_PROYECTO.actual()) || E.pid || '';
  }
  function q(extra) {
    var p = pid();
    return (p ? ('?proyecto=' + encodeURIComponent(p)) : '') + (extra || '');
  }
  function el(id) { return document.getElementById(id); }
  function esc(s) { return window.esc(s); }
  /* Compatibilidad con Configuración (moneda y decimales) */
  function num(v, d) {
    if (window.UX42 && UX42.fmtNum) { try { return UX42.fmtNum(v, d); } catch (e) {} }
    var n = Number(v); return isNaN(n) ? '—' : n.toLocaleString('es-DO');
  }

  /* Porcentaje con los decimales de Configuración (UX42.pct). */
  function pct(v) {
    if (window.UX42 && typeof UX42.pct === 'function') { try { return UX42.pct(v); } catch (e) {} }
    return pct(v);
  }
  function dinero(v) {
    if (window.UX42 && UX42.fmtRD) { try { return UX42.fmtRD(v, 0); } catch (e) {} }
    return 'RD$' + num(v, 0);
  }
  function aviso(txt, tipo) {
    var a = el('av-aviso');
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 6000);
  }
  function get(url) { return fetch(url).then(function (r) { return r.json(); }); }
  function enviar(url, metodo, cuerpo) {
    return fetch(url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {})
    }).then(function (r) { return r.json(); });
  }

  /* ---------------- pestañas ---------------- */
  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.tabs button').forEach(function (x) { x.classList.remove('on'); });
      document.querySelectorAll('.panel').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      el('p-' + b.getAttribute('data-tab')).classList.add('on');
    });
  });

  /* ---------------- ASIGNACIONES ---------------- */
  function cargarAsignaciones() {
    return get(API + '/asignaciones' + q()).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudieron cargar las asignaciones.', 'err'); return; }
      E.asig = d;
      el('a-tarea').innerHTML = (d.tareas || []).map(function (t) {
        return '<option value="' + esc(t.id) + '">' + esc(t.wbs || '') + ' · ' + esc(t.nombre) + '</option>';
      }).join('');
      el('a-recurso').innerHTML = (d.recursos || []).map(function (r) {
        return '<option value="' + esc(r.id) + '">' + esc(r.nombre) + '</option>';
      }).join('');
      var lista = d.asignaciones || [];
      el('asig-cuenta').textContent = lista.length + ' asignación(es)';
      el('asig-tabla').querySelector('tbody').innerHTML = lista.length ? lista.map(function (a) {
        var t = (d.tareas || []).filter(function (x) { return x.id === a.tarea; })[0] || {};
        var r = (d.recursos || []).filter(function (x) { return x.id === a.recurso; })[0] || {};
        return '<tr><td>' + esc(t.wbs || a.tarea) + ' · ' + esc(t.nombre || '') + '</td>' +
          '<td>' + esc(r.nombre || a.recurso) + '</td>' +
          '<td>' + num(a.unidades, 0) + ' %</td>' +
          '<td><span class="chip gris">' + esc(a.perfil || 'plano') + '</span></td>' +
          '<td>' + num(a.trabajo, 1) + ' d</td>' +
          '<td><button class="btn mini peligro" data-quitar="' + esc(a.tarea) +
          '" data-recurso="' + esc(a.recurso) + '">Quitar</button></td></tr>';
      }).join('') : '<tr><td colspan="6" class="vacio">Sin asignaciones: cada tarea usa su recurso por defecto.</td></tr>';

      var sobre = d.sobreasignados || [];
      el('asig-recursos').querySelector('tbody').innerHTML = (d.por_recurso || []).length
        ? (d.por_recurso || []).map(function (r) {
            var s = sobre.filter(function (x) { return x.recurso === r.recurso; })[0];
            var rec = (d.recursos || []).filter(function (x) { return x.id === r.recurso; })[0] || {};
            return '<tr><td>' + esc(rec.nombre || r.recurso) + '</td>' +
              '<td>' + num(r.asignaciones) + '</td>' +
              '<td>' + num(r.unidades_totales, 0) + ' %</td>' +
              '<td>' + num(r.trabajo, 1) + ' d</td>' +
              '<td>' + (s ? '<span class="chip bad">Pico ' + num(s.pico, 0) + ' %</span>'
                          : '<span class="chip ok">Dentro de capacidad</span>') + '</td></tr>';
          }).join('')
        : '<tr><td colspan="5" class="vacio">Aún no hay asignaciones explícitas.</td></tr>';

      el('asig-kpis').innerHTML =
        kpi('Actividades con recursos', num((d.tareas || []).length), 'En el plan del proyecto') +
        kpi('Asignaciones', num(lista.length), 'Explícitas por actividad') +
        kpi('Recursos sobreasignados', num(sobre.length), sobre.length ? 'Revisa los picos' : 'Sin picos') +
        kpi('Recursos del proyecto', num((d.recursos || []).length), 'Disponibles para asignar');
    });
  }
  function kpi(l, v, p) {
    return '<div class="kpi"><div class="l">' + esc(l) + '</div><div class="v">' + esc(v) +
      '</div><div class="p">' + esc(p || '') + '</div></div>';
  }

  el('asig-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    enviar(API + '/asignaciones', 'POST', {
      proyecto: pid(), tarea_id: el('a-tarea').value, recurso: el('a-recurso').value,
      unidades: Number(el('a-unidades').value), perfil: el('a-perfil').value
    }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo asignar.', 'err'); return; }
      aviso('Recurso asignado.');
      cargarAsignaciones();
    });
  });

  el('a-perfil').addEventListener('change', function () {
    get(API + '/asignaciones/contorno?perfil=' + encodeURIComponent(el('a-perfil').value) + '&dias=10')
      .then(function (d) {
        if (!d.ok) return;
        var c = d.contorno || [];
        el('a-contorno').textContent = 'Curva del perfil «' + d.perfil + '» en 10 días: ' +
          c.map(function (x) { return num(x * 100, 0) + '%'; }).join(' · ');
      });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-quitar]') : null;
    if (!b) return;
    enviar(API + '/asignaciones?proyecto=' + encodeURIComponent(pid()) +
      '&tarea_id=' + encodeURIComponent(b.getAttribute('data-quitar')) +
      '&recurso=' + encodeURIComponent(b.getAttribute('data-recurso')), 'DELETE')
      .then(function (d) {
        if (!d.ok) { aviso(d.error || 'No se pudo quitar.', 'err'); return; }
        aviso('Asignación eliminada.');
        cargarAsignaciones();
      });
  });

  /* ---------------- CALENDARIOS ---------------- */
  var DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  function cargarCalendarios() {
    return get(API + '/calendarios' + q()).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudieron cargar los calendarios.', 'err'); return; }
      E.cal = d;
      var cp = d.calendario_proyecto || {};
      el('c-nombre').value = cp.nombre || 'Calendario del proyecto';
      var activos = cp.dias_semana || [0, 1, 2, 3, 4];
      el('c-dias').innerHTML = DIAS.map(function (n, i) {
        return '<label><input type="checkbox" value="' + i + '"' +
          (activos.indexOf(i) !== -1 ? ' checked' : '') + '>' + n + '</label>';
      }).join('');
      el('c-feriados').value = (cp.feriados_extra || []).join('\n');

      var recs = d.recursos || [];
      el('cal-tabla').querySelector('tbody').innerHTML = recs.length ? recs.map(function (r) {
        var dias = r.dias_semana || [0, 1, 2, 3, 4];
        return '<tr><td>' + esc(r.nombre || r.recurso) + '</td>' +
          '<td>' + dias.map(function (i) { return DIAS[i]; }).join(' ') + '</td>' +
          '<td>' + ((r.feriados_propios || []).length ? esc((r.feriados_propios || []).join(', ')) : '—') + '</td>' +
          '<td><button class="btn mini" data-cal-recurso="' + esc(r.recurso) + '">Editar</button></td></tr>';
      }).join('') : '<tr><td colspan="4" class="vacio">Sin calendarios de recurso: todos siguen el del proyecto.</td></tr>';
    });
  }

  el('cal-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var dias = [];
    el('c-dias').querySelectorAll('input:checked').forEach(function (c) { dias.push(Number(c.value)); });
    var feriados = (el('c-feriados').value || '').split('\n')
      .map(function (x) { return x.trim(); }).filter(Boolean);
    enviar(API + '/calendarios/proyecto', 'POST', {
      proyecto: pid(), nombre: el('c-nombre').value, dias_semana: dias,
      feriados_extra: feriados
    }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo guardar el calendario.', 'err'); return; }
      aviso('Calendario del proyecto actualizado.');
      cargarCalendarios();
    });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-cal-recurso]') : null;
    if (!b) return;
    var rec = b.getAttribute('data-cal-recurso');
    var r = (E.cal.recursos || []).filter(function (x) { return x.recurso === rec; })[0] || {};
    var txt = prompt('Días laborables para ' + rec + ' (0=L … 6=D, separados por coma):',
                     (r.dias_semana || [0, 1, 2, 3, 4]).join(','));
    if (txt === null) return;
    var dias = txt.split(',').map(function (x) { return Number(x.trim()); })
      .filter(function (x) { return x >= 0 && x <= 6; });
    enviar(API + '/calendarios/recurso', 'POST', {
      proyecto: pid(), recurso: rec, dias_semana: dias
    }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo guardar.', 'err'); return; }
      aviso('Calendario del recurso actualizado.');
      cargarCalendarios();
    });
  });

  /* ---------------- TARIFAS ---------------- */
  function cargarTarifas() {
    return get(API + '/tarifas' + q()).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudieron cargar las tarifas.', 'err'); return; }
      E.tar = d;
      var tablas = d.tablas || [];
      el('tar-tabla').querySelector('tbody').innerHTML = tablas.length ? tablas.map(function (t) {
        return '<tr><td><b>' + esc(t.nombre) + '</b></td><td>' + esc(t.desde || '—') + '</td>' +
          '<td>' + esc(t.hasta || 'abierta') + '</td>' +
          '<td>' + Object.keys(t.tarifas || {}).length + '</td>' +
          '<td>' + ((d.vigente || {}).id === t.id
            ? '<span class="chip ok">Vigente</span>'
            : '<span class="chip gris">No vigente</span>') + '</td>' +
          '<td><button class="btn mini peligro" data-tar-borrar="' + esc(t.id) + '">Borrar</button></td></tr>';
      }).join('') : '<tr><td colspan="6" class="vacio">Sin tablas: se usan las tarifas estándar de los recursos.</td></tr>';

      el('tar-kpis').innerHTML =
        kpi('Tablas de tarifas', num(tablas.length), 'Con vigencia por fecha') +
        kpi('Tabla vigente', (d.vigente || {}).nombre || 'Estándar',
            (d.vigente || {}).desde ? 'Desde ' + (d.vigente || {}).desde : 'Tarifas del catálogo') +
        kpi('Recursos tarifados', num(((d.vigente || {}).tarifas
            ? Object.keys((d.vigente || {}).tarifas).length : 0)), 'En la tabla vigente') +
        kpi('Moneda', d.moneda || 'DOP', 'Del proyecto');
    });
  }

  el('tar-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var tarifas = {};
    (E.tar.recursos || []).forEach(function (r) {
      tarifas[r.id] = { normal: Number(r.tarifa) || 0, extra: Number(r.tarifa) || 0 };
    });
    enviar(API + '/tarifas', 'POST', {
      proyecto: pid(), nombre: el('t-nombre').value || 'Tarifas ' + new Date().getFullYear(),
      desde: el('t-desde').value || new Date().toISOString().slice(0, 10),
      hasta: el('t-hasta').value || None_(), tarifas: tarifas
    }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo crear la tabla.', 'err'); return; }
      aviso('Tabla de tarifas creada con las tarifas estándar del proyecto.');
      cargarTarifas();
    });
  });
  function None_() { return null; }

  el('t-costear').addEventListener('click', function () {
    enviar(API + '/tarifas/costear', 'POST', { proyecto: pid() }).then(function (d) {
      if (!d.ok) {
        el('t-costeo').textContent = d.error || 'No se pudo costear el proyecto.';
        aviso(d.error || 'No se pudo costear.', 'err');
        return;
      }
      el('t-costeo').textContent = 'Costo con la tabla ' + (d.tabla || 'estándar') + ': ' +
        dinero(d.total) + ' (' + (d.tareas || []).length + ' actividades)' +
        ((d.sin_tarifa || []).length ? ' · ' + d.sin_tarifa.length + ' sin tarifa propia' : '');
    });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-tar-borrar]') : null;
    if (!b) return;
    if (!confirm('¿Borrar esta tabla de tarifas?')) return;
    enviar(API + '/tarifas/' + encodeURIComponent(b.getAttribute('data-tar-borrar')) +
      '?proyecto=' + encodeURIComponent(pid()), 'DELETE').then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo borrar.', 'err'); return; }
      aviso('Tabla eliminada.');
      cargarTarifas();
    });
  });

  /* ---------------- RESERVAS ---------------- */
  function cargarReservas() {
    return get(API + '/reservas' + q()).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudieron cargar las reservas.', 'err'); return; }
      E.res = d;
      var lista = d.reservas || [];
      el('res-tabla').querySelector('tbody').innerHTML = lista.length ? lista.map(function (r) {
        return '<tr><td><span class="chip ' + (r.tipo === 'contingencia' ? 'warn' : 'gris') + '">' +
          esc(r.tipo) + '</span></td><td>' + esc(r.nombre) + '</td>' +
          '<td>' + esc(r.criterio) + '</td><td>' + esc(r.base) + '</td>' +
          '<td>' + (r.criterio === 'porcentaje' ? pct(r.valor) : dinero(r.valor)) + '</td>' +
          '<td><button class="btn mini peligro" data-res-borrar="' + esc(r.id) + '">Borrar</button></td></tr>';
      }).join('') : '<tr><td colspan="6" class="vacio">Sin reservas registradas.</td></tr>';

      var p = d.presupuesto || {};
      el('res-kpis').innerHTML =
        kpi('BAC', dinero(d.bac), 'Costo del plan') +
        kpi('Contingencia', dinero(p.contingencia), 'Riesgos conocidos') +
        kpi('Gestión', dinero(p.gestion), 'Imprevistos') +
        kpi('Presupuesto total', dinero(p.presupuesto_total),
            num(p.pct_sobre_bac, 1) + ' % sobre el BAC');
    });
  }

  el('res-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    enviar(API + '/reservas', 'POST', {
      proyecto: pid(), tipo: el('r-tipo').value, nombre: el('r-nombre').value,
      criterio: el('r-criterio').value, valor: Number(el('r-valor').value),
      base: el('r-base').value
    }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo agregar la reserva.', 'err'); return; }
      aviso('Reserva agregada.');
      cargarReservas();
    });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-res-borrar]') : null;
    if (!b) return;
    enviar(API + '/reservas/' + encodeURIComponent(b.getAttribute('data-res-borrar')) +
      '?proyecto=' + encodeURIComponent(pid()), 'DELETE').then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo borrar.', 'err'); return; }
      aviso('Reserva eliminada.');
      cargarReservas();
    });
  });

  /* ---------------- arranque ---------------- */
  function iniciar() {
    E.pid = pid();
    cargarAsignaciones();
    cargarCalendarios();
    cargarTarifas();
    cargarReservas();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
