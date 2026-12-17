/* V6.1 · ARQ-07: extraído de gestion_lineasbase (bloque inline) */

(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var E = { lineas: [], sel: null, chart: null };

  function esc(s) { return window.esc(s); }
  function fmt(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    var dec = (d === undefined) ? 0 : d;
    var s = n.toFixed(dec), p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (dec > 0 ? p[0] + ',' + p[1] : p[0]);
  }
  function miles(n) {
    var sym = 'RD$';
    if (window.APP_CFG) { try { sym = APP_CFG.get().moneda || 'RD$'; } catch (e) {} }
    return sym + ' ' + fmt(Math.abs(n), 0);
  }
  function fecha(v) {
    if (window.APP_CFG) { try { return APP_CFG.fecha(v); } catch (e) {} }
    return String(v || '');
  }
  function aviso(tipo, txt) {
    var m = $('msg'); m.className = 'msg on ' + tipo; m.textContent = txt;
    setTimeout(function () { m.className = 'msg'; }, 5000);
  }

  function pintarLista() {
    var cat = E.catalogo || {};
    $('contador').textContent = '· ' + (E.lineas.length) + ' de ' + (cat.maximo || 11);
    $('b-guardar').disabled = E.lineas.length >= (cat.maximo || 11);
    $('nota-alta').textContent = E.lineas.length >= (cat.maximo || 11)
      ? 'Máximo alcanzado: borre una línea base para guardar otra.'
      : 'La línea base guarda fechas, duración y costo de las actividades del plan actual.';
    if (!E.lineas.length) {
      $('lista').innerHTML = '<li class="vacio" style="border:none;cursor:default">'
        + 'Todavía no hay líneas base guardadas.</li>';
      return;
    }
    $('lista').innerHTML = E.lineas.map(function (l) {
      return '<li data-id="' + l.id + '" class="' + (l.id === E.sel ? 'on' : '') + '">'
        + '<span class="del" data-del="' + l.id + '" title="Borrar">✕</span>'
        + '<div class="n">' + esc(l.nombre) + (l.es_actual ? ' · actual' : '') + '</div>'
        + '<div class="m">' + esc(l.id) + ' · ' + esc(l.fecha || '') + '</div>'
        + '<div class="m">' + esc(fecha(l.inicio)) + ' → ' + esc(fecha(l.fin))
        + ' · ' + (l.tareas || 0) + ' actividades · ' + miles(l.costo) + '</div></li>';
    }).join('');

    Array.prototype.forEach.call($('lista').querySelectorAll('li[data-id]'), function (li) {
      li.addEventListener('click', function (ev) {
        if (ev.target.getAttribute('data-del')) return;
        E.sel = li.getAttribute('data-id');
        pintarLista();
        comparar(E.sel);
      });
    });
    Array.prototype.forEach.call($('lista').querySelectorAll('[data-del]'), function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        borrar(b.getAttribute('data-del'));
      });
    });
  }

  function pintarComparacion(d) {
    var r = d.resumen || {}, lb = d.linea_base || {};
    $('titulo-cmp').textContent = 'Comparación contra ' + (lb.nombre || '') + ' (' + (lb.id || '') + ')';
    var items = [
      { l: 'Actividades', v: r.tareas, d: 'comparadas' },
      { l: 'Con retraso', v: r.con_retraso, d: 'actividades', c: (r.con_retraso ? 'bad' : 'ok') },
      { l: 'Adelantadas', v: r.adelantadas, d: 'actividades' },
      { l: 'En plazo', v: r.en_plazo, d: 'actividades', c: 'ok' },
      { l: 'Retraso máximo', v: (r.retraso_maximo_dias || 0) + ' d', d: 'en fin de tarea', c: (r.retraso_maximo_dias > 0 ? 'bad' : 'ok') },
      { l: 'Desviación de costo', v: miles(r.desv_costo), d: (r.desv_costo_pct > 0 ? '+' : '') + fmt(r.desv_costo_pct, 1) + ' %', c: (r.desv_costo > 0 ? 'bad' : 'ok') }
    ];
    $('kpis').innerHTML = items.map(function (i) {
      return '<div class="kpi ' + (i.c || '') + '"><div class="l">' + esc(i.l) + '</div>'
        + '<div class="v">' + esc(i.v) + '</div><div class="l" style="margin-top:4px">'
        + esc(i.d) + '</div></div>';
    }).join('');

    var filas = (d.filas || []).filter(function (f) {
      return (f.desv_fin || 0) !== 0 || (f.desv_inicio || 0) !== 0 || (f.desv_costo || 0) !== 0;
    });
    var lista = filas.length ? filas : (d.filas || []).slice(0, 40);
    $('tb').innerHTML = lista.map(function (f) {
      function d(v) {
        if (v === null || v === undefined) return '<td class="num">—</td>';
        var c = v > 0 ? 'pos' : (v < 0 ? 'neg' : '');
        return '<td class="num ' + c + '">' + (v > 0 ? '+' : '') + fmt(v, 0) + '</td>';
      }
      return '<tr><td>' + esc(f.wbs) + '</td><td>' + esc(f.nombre) + '</td>'
        + '<td>' + esc(fecha(f.base_inicio)) + '</td><td>' + esc(fecha(f.act_inicio)) + '</td>'
        + d(f.desv_inicio)
        + '<td>' + esc(fecha(f.base_fin)) + '</td><td>' + esc(fecha(f.act_fin)) + '</td>'
        + d(f.desv_fin)
        + '<td class="num ' + ((f.desv_costo || 0) > 0 ? 'pos' : ((f.desv_costo || 0) < 0 ? 'neg' : '')) + '">'
        + miles(f.desv_costo) + '</td></tr>';
    }).join('') || '<tr><td colspan="9" class="vacio">Sin variaciones: el plan coincide con la línea base.</td></tr>';

    // gráfico: retraso en días por actividad (las 15 mayores desviaciones)
    var top = (d.filas || []).slice().sort(function (a, b) {
      return Math.abs(b.desv_fin || 0) - Math.abs(a.desv_fin || 0);
    }).slice(0, 15);
    if (E.chart) E.chart.destroy();
    E.chart = new Chart($('chDesv'), {
      type: 'bar',
      data: {
        labels: top.map(function (f) { return f.wbs || f.id; }),
        datasets: [{
          label: 'Δ fin (días)',
          data: top.map(function (f) { return f.desv_fin || 0; }),
          backgroundColor: top.map(function (f) {
            return (f.desv_fin || 0) > 0 ? '#E30613' : ((f.desv_fin || 0) < 0 ? '#15803d' : '#5b6b80');
          }),
          borderRadius: 3
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false },
                   tooltip: { callbacks: { afterLabel: function (c) {
                     var f = top[c.dataIndex];
                     return f ? (f.nombre || '') : ''; } } } },
        scales: {
          y: { ticks: { font: { size: 10 } }, title: { display: true, text: 'Días', font: { size: 10 } } },
          x: { ticks: { font: { size: 9 }, maxRotation: 60 } }
        }
      }
    });
  }

  function cargar() {
    fetch('/api/cronograma/lineas-base', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        E.lineas = d.lineas || [];
        E.catalogo = d.catalogo || {};
        pintarLista();
        if (E.lineas.length) {
          E.sel = E.sel || E.lineas[E.lineas.length - 1].id;
          pintarLista();
          comparar(E.sel);
        }
      })
      .catch(function (e) { aviso('err', 'No se pudieron cargar las líneas base: ' + e.message); });
  }

  function comparar(id) {
    fetch('/api/cronograma/lineas-base/' + encodeURIComponent(id) + '/comparar',
          { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { aviso('err', (d.errores || ['No se pudo comparar'])[0]); return; }
        pintarComparacion(d);
      })
      .catch(function (e) { aviso('err', 'Error al comparar: ' + e.message); });
  }

  function guardar() {
    var nombre = window.prompt('Nombre de la línea base:',
      'Línea base ' + (E.lineas.length + 1) + ' — ' + new Date().toLocaleDateString('es-DO'));
    if (nombre === null) return;
    fetch('/api/cronograma/lineas-base', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: nombre })
    }).then(function (r) { return r.json().then(function (d) { return { c: r.status, d: d }; }); })
      .then(function (x) {
        if (!x.d.ok) { aviso('err', (x.d.errores || ['No se pudo guardar']).join(' · ')); return; }
        aviso('ok', 'Línea base ' + x.d.linea_base.id + ' guardada: ' + x.d.linea_base.nombre);
        if ((x.d.advertencias || []).length) aviso('err', x.d.advertencias[0]);
        E.sel = x.d.linea_base.id;
        cargar();
      })
      .catch(function (e) { aviso('err', 'Error al guardar: ' + e.message); });
  }

  function borrar(id) {
    if (!window.confirm('¿Borrar la línea base ' + id + '?')) return;
    fetch('/api/cronograma/lineas-base/' + encodeURIComponent(id), { method: 'DELETE' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { aviso('err', (d.errores || ['No se pudo borrar'])[0]); return; }
        if (E.sel === id) E.sel = null;
        aviso('ok', 'Línea base ' + id + ' borrada.');
        cargar();
      })
      .catch(function (e) { aviso('err', 'Error al borrar: ' + e.message); });
  }

  $('b-guardar').addEventListener('click', guardar);
  cargar();
})();
