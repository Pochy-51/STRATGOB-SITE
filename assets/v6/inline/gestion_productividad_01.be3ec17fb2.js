/* V6.1 · ARQ-07: extraído de gestion_productividad (bloque inline) */

(function () {
  'use strict';
  var API = '/api';
  var E = { apus: [], tareas: [], recursos: [], metrajes: [], resumen: null, clima: null };
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  function el(id) { return document.getElementById(id); }
  function pid() {
    return (window.APP_PROYECTO && APP_PROYECTO.actual && APP_PROYECTO.actual()) || '';
  }
  function q() { var p = pid(); return p ? ('?proyecto=' + encodeURIComponent(p)) : ''; }
  function esc(s) { return window.esc(s); }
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
    var a = el('pd-aviso');
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 6000);
  }
  function kpi(l, v, p) {
    return '<div class="kpi"><div class="l">' + esc(l) + '</div><div class="v">' + esc(v) +
      '</div><div class="p">' + esc(p || '') + '</div></div>';
  }

  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.tabs button').forEach(function (x) { x.classList.remove('on'); });
      document.querySelectorAll('.panel').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      el('p-' + b.getAttribute('data-tab')).classList.add('on');
    });
  });

  /* ---------------------------- APU ---------------------------- */
  function cargarApu() {
    return fetch(API + '/apu' + q()).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo cargar el APU.', 'err'); return; }
      E.apus = d.apus || [];
      E.tareas = d.tareas || [];
      E.recursos = d.recursos || [];
      E.metrajes = d.metrajes || [];
      E.resumen = d.resumen || {};
      el('ap-unidad').innerHTML = (d.unidades || []).map(function (u) {
        return '<option>' + esc(u) + '</option>';
      }).join('');
      el('me-tarea').innerHTML = E.tareas.map(function (t) {
        return '<option value="' + esc(t.id) + '">' + esc(t.wbs || '') + ' · ' + esc(t.nombre) + '</option>';
      }).join('');
      el('me-apu').innerHTML = E.apus.map(function (a) {
        return '<option value="' + esc(a.id) + '">' + esc(a.codigo) + ' · ' + esc(a.nombre) + '</option>';
      }).join('');
      pintarApu();
      cargarCosteo();
    }).catch(function (e) { aviso('Error: ' + e.message, 'err'); });
  }

  function pintarApu() {
    var r = E.resumen || {};
    el('ap-kpis').innerHTML =
      kpi('Partidas (APU)', num(r.apus), 'Catálogo del proyecto') +
      kpi('Actividades con metraje', num(r.metrajes), 'De ' + num(E.tareas.length) + ' actividades') +
      kpi('Costo por metraje', dinero(r.costo_metraje), 'Metraje × costo unitario') +
      kpi('Ejecutado', dinero(r.costo_ejecutado), 'Valor de lo ejecutado') +
      kpi('Avance por metraje', pct(r.avance_pct), 'Ponderado por costo');
    el('ap-cuenta').textContent = E.apus.length + ' partida(s)';
    el('ap-tabla').querySelector('tbody').innerHTML = E.apus.length ? E.apus.map(function (a) {
      var insumos = [].concat(a.mano_obra || [], a.materiales || [], a.equipo || []);
      return '<tr><td>' + esc(a.codigo) + '</td><td>' + esc(a.nombre) + '</td>' +
        '<td>' + esc(a.unidad) + '</td><td class="num">' + num(a.rendimiento, 2) + '</td>' +
        '<td class="num">' + dinero(a.costo_unitario) + '</td>' +
        '<td>' + insumos.length + '</td>' +
        '<td><button class="btn mini peligro" data-apu-borrar="' + esc(a.id) + '">Borrar</button></td></tr>';
    }).join('') : '<tr><td colspan="7" class="vacio">Sin partidas: crea la primera arriba.</td></tr>';
  }

  function parseInsumos(txt) {
    return String(txt || '').split(';').map(function (p) {
      var partes = p.split(':');
      if (partes.length < 2) return null;
      var rec = partes[0].trim();
      var cant = Number(String(partes[1]).replace(',', '.'));
      if (!rec || !isFinite(cant)) return null;
      var tarifa = 0;
      E.recursos.forEach(function (r) { if (r.id === rec) tarifa = Number(r.tarifa) || 0; });
      return { recurso: rec, cantidad: cant, precio: tarifa };
    }).filter(Boolean);
  }

  el('ap-crear').addEventListener('click', function () {
    var datos = {
      proyecto: pid(),
      codigo: el('ap-codigo').value.trim(),
      nombre: el('ap-nombre').value.trim(),
      unidad: el('ap-unidad').value,
      rendimiento: Number(el('ap-rend').value) || 1,
      mano_obra: parseInsumos(el('ap-mo').value),
      materiales: parseInsumos(el('ap-mat').value),
      equipo: parseInsumos(el('ap-eq').value)
    };
    if (!datos.nombre) { aviso('Escribe el nombre de la partida.', 'err'); return; }
    var b = el('ap-crear'); b.disabled = true;
    fetch(API + '/apu', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos) }).then(function (r) { return r.json(); }).then(function (d) {
      b.disabled = false;
      if (!d.ok) { aviso(d.error || 'No se pudo crear la partida.', 'err'); return; }
      aviso('Partida creada: costo unitario ' + dinero((d.apu || {}).costo_unitario));
      el('ap-nombre').value = ''; el('ap-codigo').value = '';
      el('ap-mo').value = ''; el('ap-mat').value = ''; el('ap-eq').value = '';
      cargarApu();
    }).catch(function (e) { b.disabled = false; aviso('Error: ' + e.message, 'err'); });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-apu-borrar]') : null;
    if (!b) return;
    if (!confirm('¿Borrar la partida y sus metrajes?')) return;
    fetch(API + '/apu/' + encodeURIComponent(b.getAttribute('data-apu-borrar')) + q(),
          { method: 'DELETE' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo borrar.', 'err'); return; }
      aviso('Partida eliminada.');
      cargarApu();
    });
  });

  el('me-asignar').addEventListener('click', function () {
    var datos = {
      proyecto: pid(), tarea: el('me-tarea').value, apu: el('me-apu').value,
      cantidad: Number(el('me-cant').value) || 0, ejecutado: Number(el('me-ejec').value) || 0
    };
    if (!datos.apu) { aviso('Primero crea una partida.', 'err'); return; }
    fetch(API + '/metrajes', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos) }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo asignar el metraje.', 'err'); return; }
      aviso('Metraje asignado.');
      cargarApu();
    });
  });

  function cargarCosteo() {
    fetch(API + '/metrajes/costeo' + q()).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) return;
      var filas = d.filas || [];
      el('me-res').textContent = filas.length
        ? filas.length + ' actividades con metraje · total ' + dinero(d.total) +
          ' · avance por metraje ' + pct((d.avance || {}).avance_pct)
        : 'Sin metrajes registrados';
      el('me-tabla').querySelector('tbody').innerHTML = filas.length ? filas.map(function (f) {
        return '<tr><td>' + esc(f.wbs) + '</td><td>' + esc(f.nombre) + '</td>' +
          '<td>' + esc(f.partida) + '</td>' +
          '<td class="num">' + num(f.cantidad, 2) + ' ' + esc(f.unidad) + '</td>' +
          '<td class="num">' + num(f.ejecutado, 2) + '</td>' +
          '<td><span class="barra"><i style="width:' + Math.min(100, f.avance_metraje_pct) + '%"></i></span> ' +
          num(f.avance_metraje_pct, 1) + ' %</td>' +
          '<td class="num">' + num(f.avance_declarado_pct, 1) + ' %</td>' +
          '<td class="num">' + dinero(f.costo) + '</td>' +
          '<td><button class="btn mini peligro" data-met-borrar="' + esc(f.tarea) + '">Quitar</button></td></tr>';
      }).join('') : '<tr><td colspan="9" class="vacio">Sin metrajes registrados.</td></tr>';
    }).catch(function () {});
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-met-borrar]') : null;
    if (!b) return;
    fetch(API + '/metrajes?proyecto=' + encodeURIComponent(pid()) +
          '&tarea=' + encodeURIComponent(b.getAttribute('data-met-borrar')),
          { method: 'DELETE' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo quitar.', 'err'); return; }
      aviso('Metraje eliminado.');
      cargarApu();
    });
  });

  /* ---------------------------- CLIMA ---------------------------- */
  function cargarClima() {
    return fetch(API + '/clima' + q()).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo cargar el clima.', 'err'); return; }
      E.clima = d;
      var cfg = d.config || {};
      el('cl-activo').checked = !!cfg.activo;
      var meses = cfg.meses || {};
      el('cl-meses').innerHTML = MESES.map(function (m, i) {
        var n = meses[String(i + 1)] != null ? meses[String(i + 1)] : '';
        return '<label class="mes"><span>' + m + '</span>' +
          '<input type="number" min="0" max="20" step="1" data-mes="' + (i + 1) + '" value="' + esc(n) + '"></label>';
      }).join('');
      el('cl-kpis').innerHTML =
        kpi('Días improductivos', num(d.dias_improductivos), 'En el rango del proyecto') +
        kpi('Días laborables', num(d.dias_laborables), 'Del rango') +
        kpi('Factor clima', pct(d.factor_pct), 'Pérdida de plazo') +
        kpi('Aplicado al calendario', cfg.activo ? 'Sí' : 'No', 'Motor CPM');
      el('cl-dias').textContent = (d.dias || []).length
        ? 'Días del año: ' + (d.dias || []).slice(0, 30).join(', ') +
          ((d.dias || []).length > 30 ? ' …' : '')
        : 'Sin días improductivos configurados.';
    }).catch(function (e) { aviso('Error: ' + e.message, 'err'); });
  }

  el('cl-guardar').addEventListener('click', function () {
    var meses = {};
    document.querySelectorAll('#cl-meses input[data-mes]').forEach(function (inp) {
      var v = Number(inp.value);
      if (isFinite(v) && v > 0) meses[inp.getAttribute('data-mes')] = v;
    });
    fetch(API + '/clima', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: pid(), meses: meses, activo: el('cl-activo').checked })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo guardar.', 'err'); return; }
      aviso('Configuración de clima guardada.');
      cargarClima();
    });
  });

  function accionClima(url, mensaje) {
    fetch(API + '/clima/' + url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: pid() }) }).then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { aviso(d.error || 'No se pudo aplicar.', 'err'); return; }
        aviso(mensaje);
        cargarClima();
        cargarApu();
      }).catch(function (e) { aviso('Error: ' + e.message, 'err'); });
  }
  el('cl-aplicar').addEventListener('click', function () {
    accionClima('aplicar', 'Días de clima añadidos al calendario del proyecto.');
  });
  el('cl-quitar').addEventListener('click', function () {
    accionClima('quitar', 'Días de clima retirados del calendario.');
  });

  function iniciar() { cargarApu(); cargarClima(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
