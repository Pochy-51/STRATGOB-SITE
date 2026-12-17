/* Ampliación funcional 2026 — controlador compartido de las 7 páginas.
   Sin dependencias. Cada página declara <body data-page="...">. */
(function () {
  'use strict';
  var A = {
    q: function (s, r) { return (r || document).querySelector(s); },
    qa: function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); },
    esc: function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    num: function (v) { var n = Number(v); return isFinite(n) ? n : 0; },
    mm: function (v) { return 'RD$' + (A.num(v) / 1e6).toLocaleString('es-DO', { maximumFractionDigits: 1 }) + ' MM'; },
    pct: function (v, d) { return A.num(v).toFixed(d == null ? 1 : d) + '%'; },
    badge: function (t, cls) { return '<span class="amp-badge ' + (cls || 'b-neu') + '">' + A.esc(t) + '</span>'; },
    msg: function (el, texto, tipo) {
      var n = A.q(el); if (!n) return;
      n.textContent = texto; n.className = 'amp-msg on ' + (tipo || 'ok');
      setTimeout(function () { n.className = 'amp-msg'; }, 4000);
    },
    api: function (url, opts) {
      opts = opts || {};
      opts.credentials = 'same-origin';
      opts.headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
      if (opts.body && typeof opts.body !== 'string') {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(opts.body);
      }
      return fetch(url, opts).then(function (r) {
        return r.text().then(function (t) {
          var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { d = null; }
          if (!r.ok) { throw new Error((d && (d.error || d.detalle)) || ('HTTP ' + r.status)); }
          return d;
        });
      });
    },
    tabla: function (tbody, filas, vacio) {
      var n = A.q(tbody); if (!n) return;
      if (!filas.length) { n.innerHTML = '<tr><td colspan="12" class="amp-note">' + A.esc(vacio || 'Sin datos') + '</td></tr>'; return; }
      n.innerHTML = filas.join('');
    }
  };
  window.AMP = A;

  function finanzas() {
    var run = function () {
      var qs = '?anios=' + A.q('#fin-anios').value + '&tasa_descuento=' + A.q('#fin-tasa').value +
               '&escenario=' + encodeURIComponent(A.q('#fin-escenario').value);
      A.api('/api/finanzas/plan' + qs).then(function (d) {
        var k = d.consolidado || {}, pl = d.pl_anual || [];
        A.q('#fin-kpis').innerHTML = [
          ['VAN', A.mm(d.van), A.num(d.van) >= 0 ? 'ok' : 'bad'],
          ['TIR', d.tir == null ? '—' : d.tir + '%', A.num(d.tir) >= 10 ? 'ok' : 'warn'],
          ['Payback', d.payback_anios ? d.payback_anios + ' años' : '—', ''],
          ['Ingresos (20 a)', A.mm((pl || []).reduce(function (a, x) { return a + A.num(x.ingresos); }, 0)), ''],
          ['EBITDA total', A.mm((pl || []).reduce(function (a, x) { return a + A.num(x.ebitda); }, 0)), ''],
          ['Eliminaciones', A.mm(k.eliminaciones), '']
        ].map(function (x) {
          return '<div class="amp-kpi ' + x[2] + '"><div class="v">' + x[1] + '</div><div class="l">' + x[0] + '</div></div>';
        }).join('');
        A.tabla('#fin-pl', pl.map(function (x) {
          return '<tr><td>' + x.anio + '</td><td class="num">' + A.mm(x.ingresos) + '</td><td class="num">' + A.mm(x.capex) +
            '</td><td class="num">' + A.mm(x.opex) + '</td><td class="num">' + A.mm(x.opex_operacion) +
            '</td><td class="num">' + A.mm(x.ebitda) + '</td><td class="num">' + A.pct(x.margen_pct) + '</td></tr>';
        }));
        A.tabla('#fin-dom', (d.por_dominio || []).map(function (x) {
          return '<tr><td>' + A.esc(x.dominio) + '</td><td class="num">' + x.proyectos + '</td><td class="num">' + A.mm(x.presupuesto) +
            '</td><td class="num">' + A.mm(x.beneficio_anual) + '</td><td class="num">' + A.mm(x.van) + '</td><td class="num">' + A.pct(x.margen_anual_pct) + '</td></tr>';
        }));
        A.tabla('#fin-control', (d.control_presupuestario || []).slice(0, 15).map(function (x) {
          var cls = x.estado === 'sobreconsumo' ? 'b-bad' : 'b-ok';
          return '<tr><td>' + A.esc(x.id) + '</td><td>' + A.esc(x.nombre) + '</td><td class="num">' + A.mm(x.presupuesto) +
            '</td><td class="num">' + A.mm(x.gasto_real) + '</td><td class="num">' + A.pct(x.consumo_pct) +
            '</td><td class="num">' + A.pct(x.avance_pct) + '</td><td>' + A.badge(x.estado, cls) + '</td></tr>';
        }));
        A.q('#fin-sup').innerHTML = (d.supuestos || []).map(function (s) { return '• ' + A.esc(s); }).join('<br>') +
          '<br><b>Límites:</b> ' + (d.limites || []).map(A.esc).join(' · ');
      }).catch(function (e) { A.msg('#fin-msg', 'No se pudo calcular: ' + e.message, 'err'); });
      A.api('/api/finanzas/escenarios').then(function (d) {
        var filas = Object.keys(d.escenarios || {}).map(function (n) {
          var x = d.escenarios[n];
          return '<tr><td>' + A.esc(n) + '</td><td class="num">' + A.mm(x.van) + '</td><td class="num">' +
            (x.tir == null ? '—' : x.tir + '%') + '</td><td class="num">' + A.mm(x.ebitda_total) +
            '</td><td class="num">' + A.mm(x.delta_van_vs_base) + '</td></tr>';
        });
        A.tabla('#fin-esc', filas);
      });
    };
    A.q('#fin-run').addEventListener('click', run);
    run();
  }

  function optimizador() {
    var run = function () {
      var qs = '?presupuesto_max=' + (A.num(A.q('#opt-presupuesto').value) * 1e6) +
        '&capacidad_max=' + A.q('#opt-capacidad').value + '&objetivo=' + A.q('#opt-objetivo').value +
        '&puntos_frontera=10';
      A.api('/api/optimizador/exacto' + qs).then(function (d) {
        var s = d.seleccion || {}, h = d.heuristica || {};
        A.q('#opt-kpis').innerHTML = [
          ['Proyectos', s.proyectos, ''], ['Costo', A.mm(s.costo), ''],
          ['Valor', A.mm(s.valor), 'ok'], ['Óptimo demostrado', s.optimo_global ? 'Sí' : 'No (límite)', s.optimo_global ? 'ok' : 'warn'],
          ['Nodos B&B', s.nodos, ''], ['Brecha vs heurístico', h.brecha_vs_exacto == null ? '—' : A.mm(h.brecha_vs_exacto), '']
        ].map(function (x) {
          return '<div class="amp-kpi ' + x[2] + '"><div class="v">' + x[1] + '</div><div class="l">' + x[0] + '</div></div>';
        }).join('');
        A.tabla('#opt-sel', (s.filas || []).map(function (f) {
          return '<tr><td>' + A.esc(f.id) + (f.mandatorio ? ' ' + A.badge('M', 'b-warn') : '') + '</td><td>' + A.esc(f.nombre) +
            '</td><td class="num">' + A.mm(f.costo) + '</td><td class="num">' + A.num(f.capacidad).toFixed(1) +
            '</td><td class="num">' + A.mm(f.valor) + '</td></tr>';
        }));
        A.tabla('#opt-front', (d.frontera || []).map(function (p) {
          return '<tr><td class="num">' + A.mm(p.presupuesto_tope) + '</td><td class="num">' + A.mm(p.costo) +
            '</td><td class="num">' + A.mm(p.valor) + '</td><td class="num">' + p.proyectos +
            '</td><td>' + (p.optimo_global ? A.badge('Óptimo', 'b-ok') : A.badge('Cota', 'b-warn')) + '</td></tr>';
        }));
        A.q('#opt-metodo').textContent = d.metodo || '';
      }).catch(function (e) { A.msg('#opt-msg', 'No se pudo optimizar: ' + e.message, 'err'); });
    };
    A.q('#opt-run').addEventListener('click', run);
    run();
  }

  function safe() {
    var board = function () {
      var pi = A.q('#safe-pi').value;
      A.api('/api/safe/program-board?pi=' + encodeURIComponent(pi)).then(function (d) {
        var iters = (d.pi && d.pi.iteraciones) || 5;
        var head = '<tr><th>Equipo</th><th class="num">Cap.</th>';
        for (var i = 1; i <= iters; i++) head += '<th>Iteración ' + i + '</th>';
        head += '</tr>';
        var filas = (d.filas || []).map(function (f) {
          var celdas = f.celdas.map(function (c) {
            return '<td>' + c.objetivos.map(function (o) { return '<div>• ' + A.esc(o.titulo) + '</div>'; }).join('') + '</td>';
          }).join('');
          return '<tr><td><b>' + A.esc(f.nombre) + '</b><div class="amp-note">' + A.esc(f.equipo) + '</div></td>' +
            '<td class="num">' + f.capacidad + '</td>' + celdas + '</tr>';
        });
        A.q('#safe-board').innerHTML = '<thead>' + head + '</thead><tbody>' + filas.join('') + '</tbody>';
        A.tabla('#safe-deps', (d.dependencias || []).map(function (x) {
          var cls = x.estado === 'resuelta' ? 'b-ok' : (x.estado === 'en riesgo' ? 'b-bad' : 'b-warn');
          return '<tr><td>' + A.esc(x.id) + '</td><td>' + A.esc(x.origen) + ' → ' + A.esc(x.destino) + '</td><td>' +
            A.esc(x.descripcion) + '</td><td>' + A.badge(x.estado, cls) + '</td><td>' +
            '<button class="amp-btn sec sm" data-dep="' + A.esc(x.id) + '" data-estado="resuelta">Resolver</button> ' +
            '<button class="amp-btn sec sm" data-dep="' + A.esc(x.id) + '" data-estado="en riesgo">Riesgo</button></td></tr>';
        }));
        A.qa('#safe-deps [data-dep]').forEach(function (b) {
          b.addEventListener('click', function () {
            A.api('/api/safe/dependencia/' + encodeURIComponent(b.getAttribute('data-dep')) + '/estado',
              { method: 'POST', body: { estado: b.getAttribute('data-estado') } })
              .then(function () { board(); }).catch(function (e) { A.msg('#safe-msg', e.message, 'err'); });
          });
        });
        A.q('#safe-resumen').innerHTML = Object.keys(d.resumen || {}).map(function (k) {
          return A.badge(k + ': ' + d.resumen[k], 'b-neu');
        }).join(' ');
      });
    };
    A.api('/api/safe').then(function (d) {
      A.q('#safe-pi').innerHTML = (d.pis || []).map(function (p) {
        return '<option value="' + A.esc(p.id) + '">' + A.esc(p.nombre) + ' (' + A.esc(p.estado) + ')</option>';
      }).join('');
      A.tabla('#safe-teams', (d.equipos || []).map(function (e) {
        return '<tr><td>' + A.esc(e.id) + '</td><td>' + A.esc(e.nombre) + '</td><td>' + A.esc(e.art) +
          '</td><td>' + A.esc(e.habilidad) + '</td><td class="num">' + e.miembros + '</td></tr>';
      }));
      A.q('#safe-obj-equipo').innerHTML = (d.equipos || []).map(function (e) {
        return '<option value="' + A.esc(e.id) + '">' + A.esc(e.nombre) + '</option>';
      }).join('');
      A.q('#safe-obj-pi').innerHTML = (d.pis || []).map(function (p) {
        return '<option value="' + A.esc(p.id) + '">' + A.esc(p.nombre) + '</option>';
      }).join('');
      board();
    }).catch(function (e) { A.msg('#safe-msg', 'No se pudo cargar SAFe: ' + e.message, 'err'); });
    A.q('#safe-pi').addEventListener('change', board);
    A.q('#safe-obj-add').addEventListener('click', function () {
      A.api('/api/safe/objetivo', { method: 'POST', body: {
        pi: A.q('#safe-obj-pi').value, equipo: A.q('#safe-obj-equipo').value,
        titulo: A.q('#safe-obj-titulo').value, valor_negocio: A.q('#safe-obj-valor').value,
        iteracion: A.q('#safe-obj-iter').value
      } }).then(function (d) { A.msg('#safe-msg', 'Objetivo creado: ' + d.objetivo.id, 'ok'); board(); })
        .catch(function (e) { A.msg('#safe-msg', e.message, 'err'); });
    });
    A.q('#safe-cerrar').addEventListener('click', function () {
      var pi = A.q('#safe-pi').value;
      var voto = prompt('Confianza del equipo (1-5) para cerrar ' + pi + ':', '4');
      if (voto === null) return;
      A.api('/api/safe/pi/' + encodeURIComponent(pi) + '/cerrar', { method: 'POST', body: { votos: { T01: A.num(voto) } } })
        .then(function (d) { A.msg('#safe-msg', 'PI cerrado. Confianza media: ' + d.confianza_media, 'ok'); })
        .catch(function (e) { A.msg('#safe-msg', e.message, 'err'); });
    });
  }

  function roadmap() {
    A.api('/api/roadmap').then(function (d) {
      var t = d.trimestres || [], n = t.length || 1;
      var head = '<div class="rm-head" style="grid-column:1">Carril</div>' + t.map(function (x) {
        return '<div class="rm-head">' + A.esc(x) + '</div>';
      }).join('');
      var filas = (d.carriles || []).map(function (c) {
        var bars = (c.items || []).map(function (it) {
          var left = (it.col_inicio / n) * 100, width = ((it.col_fin - it.col_inicio + 1) / n) * 100;
          var cls = it.avance_pct >= 80 ? 'ok' : (it.avance_pct >= 40 ? 'warn' : (it.estado && it.estado.indexOf('riesgo') >= 0 ? 'bad' : 'plan'));
          return '<div class="rm-bar ' + cls + '" title="' + A.esc(it.nombre + ' · ' + it.inicio + ' → ' + it.fin + ' · ' + it.avance_pct + '%') +
            '" style="left:' + left + '%;width:' + Math.max(2, width) + '%">' + A.esc(it.id) + '</div>';
        }).join('');
        return '<div class="rm-lane">' + A.esc(c.dominio) + '<div class="amp-note">' + c.proyectos + ' proy. · ' + A.mm(c.presupuesto) + '</div></div>' +
          '<div class="rm-cell" style="grid-column:2 / -1"><div class="rm-track" style="position:relative;height:30px">' + bars + '</div></div>';
      }).join('');
      A.q('#rm-grid').style.gridTemplateColumns = '180px repeat(' + n + ', minmax(60px,1fr))';
      A.q('#rm-grid').innerHTML = head + filas;
      A.tabla('#rm-hitos', (d.hitos || []).slice(0, 30).map(function (h) {
        return '<tr><td>' + A.esc(h.tipo) + '</td><td>' + A.esc(h.proyecto) + '</td><td>' + A.esc(h.nombre) +
          '</td><td>' + A.esc(h.fecha) + '</td></tr>';
      }));
      A.q('#rm-resumen').textContent = 'Proyectos: ' + d.resumen.proyectos + ' · Carriles: ' + d.resumen.carriles +
        ' · Ventana: ' + d.resumen.desde + ' → ' + d.resumen.hasta + ' · Presupuesto: ' + A.mm(d.resumen.presupuesto);
    }).catch(function (e) { A.msg('#rm-msg', 'No se pudo cargar el roadmap: ' + e.message, 'err'); });
  }

  function capacidad() {
    var run = function () {
      var qs = '?fte_total=' + A.q('#cap-fte').value + '&meses=' + A.q('#cap-meses').value;
      A.api('/api/capacidad/nivelacion' + qs).then(function (d) {
        A.q('#cap-kpis').innerHTML = [
          ['Pico antes', A.num(d.pico_demanda_antes_fte).toFixed(1) + ' FTE', 'bad'],
          ['Pico después', A.num(d.pico_demanda_despues_fte).toFixed(1) + ' FTE', 'ok'],
          ['Reducción', A.pct(d.reduccion_pico_pct), 'ok'],
          ['Retrasados', d.proyectos_retrasados + ' / ' + d.proyectos, 'warn'],
          ['Retraso medio', A.num(d.retraso_promedio_meses).toFixed(1) + ' meses', ''],
          ['Demanda total', A.num(d.demanda_total_fte_mes).toFixed(1) + ' FTE-mes', '']
        ].map(function (x) {
          return '<div class="amp-kpi ' + x[2] + '"><div class="v">' + x[1] + '</div><div class="l">' + x[0] + '</div></div>';
        }).join('');
        A.tabla('#cap-util', (d.utilizacion || []).map(function (u) {
          return '<tr><td class="num">' + u.mes + '</td><td class="num">' + u.capacidad_fte + '</td><td class="num">' +
            u.asignado_fte + '</td><td class="num">' + A.pct(u.utilizacion_pct) + '</td><td class="num">' + u.backlog_fte + '</td></tr>';
        }));
        A.tabla('#cap-retrasos', (d.retrasos || []).slice(0, 20).map(function (x) {
          return '<tr><td>' + A.esc(x.proyecto) + '</td><td class="num">' + x.meses_desplazados + '</td><td>' +
            (x.sin_cupo_en_horizonte ? A.badge('sin cupo', 'b-bad') : A.badge('desplazado', 'b-warn')) + '</td></tr>';
        }));
      }).catch(function (e) { A.msg('#cap-msg', 'No se pudo nivelar: ' + e.message, 'err'); });
      A.api('/api/capacidad/simulacion' + qs).then(function (d) {
        A.tabla('#cap-sim', (d.escenarios || []).map(function (x) {
          if (!x.valido) return '<tr><td>' + A.esc(x.nombre) + '</td><td colspan="5">' + A.esc(x.error) + '</td></tr>';
          return '<tr><td>' + A.esc(x.nombre) + '</td><td>' + A.esc(x.detalle) + '</td><td class="num">' + A.mm(x.costo) +
            '</td><td class="num">' + A.pct(x.cobertura_pct) + '</td><td class="num">' + A.mm(x.beneficio_evitado) +
            '</td><td class="num"><b>' + A.mm(x.neto) + '</b></td></tr>';
        }));
      });
    };
    A.q('#cap-run').addEventListener('click', run);
    run();
  }

  function gantt() {
    var plan = null;
    var pintar = function (d) {
      plan = d.plan;
      var tareas = plan.tareas || [];
      var maxFin = null, minIni = null;
      tareas.forEach(function (t) {
        if (t.inicio && (!minIni || t.inicio < minIni)) minIni = t.inicio;
        if (t.fin && (!maxFin || t.fin > maxFin)) maxFin = t.fin;
      });
      var totalDias = 1;
      if (minIni && maxFin) totalDias = Math.max(1, (new Date(maxFin) - new Date(minIni)) / 86400000 + 1);
      A.tabla('#gantt-tabla', tareas.map(function (t) {
        var left = 0, width = 0;
        if (minIni && t.inicio && t.fin) {
          left = ((new Date(t.inicio) - new Date(minIni)) / 86400000) / totalDias * 100;
          width = ((new Date(t.fin) - new Date(t.inicio)) / 86400000 + 1) / totalDias * 100;
        }
        var cls = t.es_resumen ? 'sum' : (t.avance >= 1 ? 'done' : '');
        var pad = 'padding-left:' + (Math.max(0, A.num(t.nivel) - 1) * 14) + 'px';
        return '<tr><td class="num">' + A.esc(t.wbs) + '</td><td style="' + pad + '">' + A.esc(t.nombre) +
          (t.es_resumen ? ' ' + A.badge('resumen', 'b-neu') : '') + '</td><td>' + A.esc(t.recurso) +
          '</td><td class="num">' + A.pct(t.avance * 100, 0) + '</td><td><div style="background:#eef2f7;border-radius:4px;height:12px;position:relative">' +
          '<div class="gantt-bar ' + cls + '" style="position:absolute;left:' + left + '%;width:' + Math.max(1.5, width) + '%"></div></div></td>' +
          '<td><div class="gantt-acts"><button data-op="indentar" data-id="' + A.esc(t.id) + '">→</button>' +
          '<button data-op="desindentar" data-id="' + A.esc(t.id) + '">←</button>' +
          '<button data-op="mover" data-id="' + A.esc(t.id) + '" data-dias="3">+3d</button>' +
          '<button data-op="redimensionar" data-id="' + A.esc(t.id) + '" data-dias="' + Math.max(1, A.num(t.duracion) + 3) + '">↔</button>' +
          '<button data-op="eliminar" data-id="' + A.esc(t.id) + '">✕</button></div></td></tr>';
      }));
      A.qa('#gantt-tabla [data-op]').forEach(function (b) {
        b.addEventListener('click', function () {
          var body = { operacion: b.getAttribute('data-op'), id: b.getAttribute('data-id'),
            plan: plan, proyecto: plan.proyecto, dias: b.getAttribute('data-dias') };
          A.api('/api/gantt/operacion', { method: 'POST', body: body }).then(function (r) {
            if (!r.ok) throw new Error(r.error || 'operación rechazada');
            A.msg('#gantt-msg', r.mensaje || 'Operación aplicada', 'ok');
            pintar({ plan: r.plan });
          }).catch(function (e) { A.msg('#gantt-msg', e.message, 'err'); });
        });
      });
      A.q('#gantt-info').textContent = 'Proyecto ' + (plan.proyecto || '—') + ' · ' + tareas.length + ' tareas · origen: ' + (d.origen || '—');
    };
    A.api('/api/gantt/plan').then(pintar).catch(function (e) { A.msg('#gantt-msg', e.message, 'err'); });
    A.q('#gantt-baseline').addEventListener('click', function () {
      A.api('/api/gantt/operacion', { method: 'POST', body: { operacion: 'baseline', plan: plan, proyecto: plan && plan.proyecto } })
        .then(function () { A.msg('#gantt-msg', 'Línea base guardada', 'ok'); })
        .catch(function (e) { A.msg('#gantt-msg', e.message, 'err'); });
    });
    A.api('/api/gantt/maestro').then(function (d) {
      A.tabla('#gantt-maestro', (d.maestros || []).map(function (m) {
        return '<tr><td>' + A.esc(m.master) + '</td><td>' + A.esc(m.nombre) + '</td><td>' + A.esc(m.inicio) + ' → ' + A.esc(m.fin) +
          '</td><td class="num">' + m.proyectos + '</td><td class="num">' + A.mm(m.presupuesto) + '</td><td class="num">' + A.pct(m.avance_pct) + '</td></tr>';
      }));
      A.q('#gantt-maestro-nota').textContent = 'Origen de la relación maestro/subproyecto: ' + d.origen;
    });
  }

  function colaboracion() {
    var pintarEventos = function (e) {
      var feed = A.q('#col-feed'); if (!feed) return;
      var div = document.createElement('div'); div.className = 'e';
      div.innerHTML = '<b>' + A.esc(e.tipo) + '</b> · ' + A.esc(e.actor || 'sistema') + ' · ' + A.esc(e.ts || '') +
        '<div class="amp-note">' + A.esc(JSON.stringify(e.payload || {}).substring(0, 220)) + '</div>';
      feed.insertBefore(div, feed.firstChild);
      if (e.tipo === 'notificacion' && window.Notification && Notification.permission === 'granted') {
        try {
          var p = e.payload || {};
          new Notification(p.titulo || 'Aviso PLATAFORMA', { body: p.mensaje || '', tag: 'gestion-' + (p.id || '') });
        } catch (err) {}
      }
    };
    var cargar = function () {
      A.api('/api/colaboracion').then(function (d) {
        A.q('#col-pres').innerHTML = (d.presencia || []).map(function (p) {
          return '<span class="u">' + A.esc(p.usuario) + ' · ' + p.hace_seg + 's</span>';
        }).join('') || '<span class="amp-note">Sin presencia registrada</span>';
        A.tabla('#col-comentarios', (d.comentarios || []).slice().reverse().map(function (c) {
          return '<tr><td>' + A.esc(c.ts) + '</td><td>' + A.esc(c.entidad) + '</td><td>' + A.esc(c.autor) + '</td><td>' + A.esc(c.texto) + '</td></tr>';
        }));
        var feed = A.q('#col-feed');
        if (feed && !feed.getAttribute('data-init')) {
          feed.setAttribute('data-init', '1');
          (d.eventos_recientes || []).slice().reverse().forEach(pintarEventos);
        }
      });
      A.api('/api/notificaciones').then(function (d) {
        A.q('#col-notif').innerHTML = (d.items || []).map(function (n) {
          return '<div class="notif ' + A.esc(n.severidad) + '"><span class="dot"></span><div><div class="t">' +
            A.esc(n.titulo) + ' ' + A.badge(n.severidad, n.severidad === 'critica' ? 'b-bad' : (n.severidad === 'advertencia' ? 'b-warn' : 'b-neu')) +
            '</div><div class="m">' + A.esc(n.mensaje) + ' · ' + A.esc(n.ts) + '</div></div></div>';
        }).join('') || '<div class="amp-note">Sin notificaciones.</div>';
        A.q('#col-email').textContent = 'Correos: ' + d.resumen.emails_pendientes + ' pendientes · ' +
          (d.email_cola && d.email_cola[0] ? (d.email_cola[0].requiere_smtp_banco ? 'requiere SMTP del cliente' : 'SMTP configurado') : 'sin cola');
      });
    };
    A.q('#col-presencia').addEventListener('click', function () {
      A.api('/api/colaboracion/presencia', { method: 'POST', body: {} })
        .then(function () { A.msg('#col-msg', 'Presencia registrada', 'ok'); cargar(); })
        .catch(function (e) { A.msg('#col-msg', e.message, 'err'); });
    });
    A.q('#col-comentar').addEventListener('click', function () {
      A.api('/api/colaboracion/comentarios', { method: 'POST', body: {
        entidad: A.q('#col-entidad').value, texto: A.q('#col-texto').value
      } }).then(function () { A.msg('#col-msg', 'Comentario publicado', 'ok'); A.q('#col-texto').value = ''; cargar(); })
        .catch(function (e) { A.msg('#col-msg', e.message, 'err'); });
    });
    A.q('#col-escalar').addEventListener('click', function () {
      A.api('/api/notificaciones/escalar', { method: 'POST', body: { dias_horizonte: 120 } })
        .then(function (d) { A.msg('#col-msg', 'Escalamiento: ' + d.total_generadas + ' avisos', 'ok'); cargar(); })
        .catch(function (e) { A.msg('#col-msg', e.message, 'err'); });
    });
    var pintarDistribuida = function (d) {
      var chk = A.q('#col-dist');
      if (chk) chk.checked = !!d.activa;
      var est = A.q('#col-dist-estado');
      if (est) est.textContent = d.activa
        ? 'Encendida · backend ' + d.backend + ' · ' + d.eventos + ' eventos'
        : 'Apagada por defecto · bus en memoria';
    };
    A.api('/api/colaboracion/distribuida').then(pintarDistribuida).catch(function () {});
    var chkDist = A.q('#col-dist');
    if (chkDist) chkDist.addEventListener('change', function () {
      A.api('/api/colaboracion/distribuida', { method: 'POST', body: { activa: chkDist.checked } })
        .then(function (d) {
          if (!d.ok) throw new Error(d.error || 'no se pudo cambiar');
          pintarDistribuida(d);
          A.msg('#col-msg', d.activa ? 'Colaboración distribuida encendida' : 'Colaboración distribuida apagada', 'ok');
          setTimeout(function () { location.reload(); }, 700);
        }).catch(function (e) {
          chkDist.checked = !chkDist.checked;
          A.msg('#col-msg', e.message, 'err');
        });
    });
    var btnNotif = A.q('#col-notif-perm');
    if (btnNotif) btnNotif.addEventListener('click', function () {
      if (!window.Notification) { A.msg('#col-msg', 'El navegador no soporta avisos de escritorio', 'err'); return; }
      Notification.requestPermission().then(function (p) {
        A.msg('#col-msg', p === 'granted' ? 'Avisos de escritorio activados' : 'Permiso de avisos: ' + p, 'ok');
      });
    });
    cargar();
    try {
      var es = new EventSource('/api/colaboracion/eventos?max_segundos=45');
      ['comentario', 'notificacion', 'presencia'].forEach(function (nombre) {
        es.addEventListener(nombre, function (ev) {
          try { pintarEventos(JSON.parse(ev.data)); } catch (e) {}
        });
      });
      es.addEventListener('error', function () { es.close(); });
    } catch (e) {}
  }

  function contabilidad() {
    var run = function () {
      A.api('/api/contabilidad/plan?anios=' + A.q('#ct-anios').value).then(function (d) {
        var res = d.estado_resultados || [];
        var ultimo = (d.balance_general || []).slice(-1)[0] || {};
        A.q('#ct-kpis').innerHTML = [
          ['Cuadra', d.cuadra ? 'Sí' : 'No', d.cuadra ? 'ok' : 'bad'],
          ['Asientos', d.total_asientos, ''],
          ['Utilidad total', A.mm((res || []).reduce(function (a, x) { return a + A.num(x.utilidad_neta); }, 0)), ''],
          ['Activo (último año)', A.mm((ultimo.activo || {}).total), ''],
          ['Pasivo (último año)', A.mm((ultimo.pasivo || {}).total), ''],
          ['Descuadres', d.descuadres, d.descuadres ? 'bad' : 'ok']
        ].map(function (x) {
          return '<div class="amp-kpi ' + x[2] + '"><div class="v">' + x[1] + '</div><div class="l">' + x[0] + '</div></div>';
        }).join('');
        A.tabla('#ct-balance', (d.balance_comprobacion || []).map(function (x) {
          return '<tr><td>' + A.esc(x.cuenta) + '</td><td>' + A.esc(x.nombre) + '</td><td>' + A.esc(x.tipo) +
            '</td><td class="num">' + A.mm(x.debe) + '</td><td class="num">' + A.mm(x.haber) +
            '</td><td class="num">' + A.mm(x.saldo) + '</td></tr>';
        }));
        A.tabla('#ct-resultados', (res || []).map(function (x) {
          return '<tr><td>' + x.anio + '</td><td class="num">' + A.mm(x.ingresos) + '</td><td class="num">' + A.mm(x.opex) +
            '</td><td class="num">' + A.mm(x.depreciacion) + '</td><td class="num">' + A.mm(x.isr) +
            '</td><td class="num">' + A.mm(x.utilidad_neta) + '</td><td class="num">' + A.pct(x.margen_pct) + '</td></tr>';
        }));
        A.tabla('#ct-balance-general', (d.balance_general || []).map(function (x) {
          return '<tr><td>' + x.anio + '</td><td class="num">' + A.mm(x.activo.total) + '</td><td class="num">' +
            A.mm(x.pasivo.total) + '</td><td class="num">' + A.mm(x.patrimonio.total) + '</td><td>' +
            A.badge(x.cuadra ? 'Sí' : 'No', x.cuadra ? 'b-ok' : 'b-bad') + '</td></tr>';
        }));
        A.tabla('#ct-monedas', (d.por_moneda || []).map(function (x) {
          return '<tr><td>' + A.esc(x.moneda) + '</td><td class="num">' + A.pct(x.participacion_pct) +
            '</td><td class="num">' + x.tasa_a_dop + '</td><td class="num">' + A.mm(x.capex_dop) +
            '</td><td class="num">' + A.mm(x.opex_dop) + '</td><td class="num">' + A.mm(x.beneficio_dop) + '</td></tr>';
        }));
        var c = d.consolidado || {};
        A.q('#ct-consolidado').innerHTML = 'Consolidado: ingresos ' + A.mm(c.ingresos) + ' · utilidad ' +
          A.mm(c.utilidad_neta) + ' · eliminaciones ' + A.mm(c.eliminaciones);
        A.q('#ct-notas').innerHTML = (d.supuestos || []).map(function (s) { return '• ' + A.esc(s); }).join('<br>') +
          '<br><b>Límites:</b> ' + (d.limites || []).map(A.esc).join(' · ');
      }).catch(function (e) { A.msg('#ct-msg', 'No se pudo generar: ' + e.message, 'err'); });
    };
    A.q('#ct-run').addEventListener('click', run);
    run();
  }

  function multiproyecto() {
    var run = function () {
      A.api('/api/multiproyecto/cpm?proyectos=' + A.q('#mp-proyectos').value +
        '&capacidad_recurso=' + A.q('#mp-capacidad').value).then(function (d) {
        A.q('#mp-kpis').innerHTML = [
          ['Fin de programa', d.resumen.fin_programa || '—', ''],
          ['Proyectos', d.resumen.proyectos, ''],
          ['Tareas', d.resumen.tareas, ''],
          ['Críticas', d.resumen.tareas_criticas, 'warn'],
          ['Dependencias cruzadas', d.resumen.dependencias_cruzadas, ''],
          ['Sobreasignaciones', d.resumen.sobreasignaciones, d.resumen.sobreasignaciones ? 'bad' : 'ok']
        ].map(function (x) {
          return '<div class="amp-kpi ' + x[2] + '"><div class="v">' + x[1] + '</div><div class="l">' + x[0] + '</div></div>';
        }).join('');
        A.tabla('#mp-proyectos-tabla', (d.por_proyecto || []).map(function (x) {
          return '<tr><td>' + A.esc(x.proyecto) + '</td><td>' + A.esc(x.nombre) + '</td><td class="num">' + x.tareas +
            '</td><td>' + A.esc(x.inicio) + '</td><td>' + A.esc(x.fin) + '</td><td class="num">' + x.holgura_min +
            '</td><td class="num">' + x.criticas + '</td></tr>';
        }));
        A.tabla('#mp-cruzadas', (d.dependencias_cruzadas || []).map(function (x) {
          return '<tr><td>' + A.esc(x.origen) + '</td><td>' + A.esc(x.destino) + '</td><td>' + A.esc(x.tipo) + '</td></tr>';
        }));
        A.tabla('#mp-sobre', (d.recursos.sobreasignaciones || []).map(function (x) {
          return '<tr><td>' + A.esc(x.mes) + '</td><td>' + A.esc(x.recurso) + '</td><td class="num">' + x.asignadas +
            '</td><td class="num">' + x.capacidad + '</td></tr>';
        }));
        A.tabla('#mp-tareas', (d.tareas || []).map(function (t) {
          return '<tr><td>' + A.esc(t.id) + '</td><td>' + A.esc(t.proyecto) + '</td><td>' + A.esc(t.nombre) +
            '</td><td>' + A.esc(t.recurso) + '</td><td>' + A.esc(t.inicio_calc) + '</td><td>' + A.esc(t.fin_calc) +
            '</td><td class="num">' + t.duracion + '</td><td class="num">' + t.holgura + '</td><td>' +
            (t.critica ? A.badge('crítica', 'b-bad') : A.badge('—', 'b-neu')) + '</td></tr>';
        }));
        var cals = [d.calendarios.estandar].concat(d.calendarios.proyectos || []);
        A.tabla('#mp-calendarios', cals.map(function (c) {
          return '<tr><td>' + A.esc(c.id) + '</td><td>' + A.esc(c.nombre) + '</td><td>' +
            (c.dias_laborables || []).join(',') + '</td><td>' + (c.festivos || []).slice(0, 6).join(', ') + '…</td></tr>';
        }));
        A.q('#mp-notas').textContent = d.metodo + ' ' + (d.limites || []).join(' · ');
      }).catch(function (e) { A.msg('#mp-msg', 'No se pudo calcular: ' + e.message, 'err'); });
    };
    A.q('#mp-run').addEventListener('click', run);
    run();
  }

  function agile() {
    var cargar = function () {
      var sprint = A.q('#ag-sprint').value;
      A.api('/api/agile/backlog' + (sprint ? '?sprint=' + encodeURIComponent(sprint) : '')).then(function (d) {
        var colores = { backlog: 'b-neu', por_hacer: 'b-warn', en_curso: 'b-bad', hecho: 'b-ok' };
        var etiquetas = { backlog: 'Backlog', por_hacer: 'Por hacer', en_curso: 'En curso', hecho: 'Hecho' };
        A.q('#ag-board').innerHTML = Object.keys(d.columnas).map(function (col) {
          var tarjetas = d.columnas[col].map(function (h) {
            return '<div class="amp-card" style="margin:6px 0"><div class="body" style="padding:8px">' +
              '<div style="font-size:11px;font-weight:700">' + A.esc(h.titulo) + '</div>' +
              '<div class="amp-note">' + A.esc(h.id) + ' · ' + h.puntos + ' pts · ' + A.esc(h.sprint || 'sin sprint') + '</div>' +
              '<button class="amp-btn sec sm" data-hu="' + A.esc(h.id) + '" data-next="' + siguiente(col) + '">Mover →</button></div></div>';
          }).join('') || '<div class="amp-note">Vacío</div>';
          return '<div style="flex:1;min-width:160px"><div style="font-size:11px;font-weight:800;margin-bottom:4px">' +
            A.esc(etiquetas[col]) + ' ' + A.badge(d.columnas[col].length, colores[col]) + '</div>' + tarjetas + '</div>';
        }).join('');
        A.q('#ag-board').style.display = 'flex';
        A.q('#ag-board').style.gap = '8px';
        A.q('#ag-board').style.flexWrap = 'wrap';
        A.qa('#ag-board [data-hu]').forEach(function (b) {
          b.addEventListener('click', function () {
            A.api('/api/agile/historia/' + encodeURIComponent(b.getAttribute('data-hu')) + '/estado',
              { method: 'POST', body: { estado: b.getAttribute('data-next') } })
              .then(function () { A.msg('#ag-msg', 'Historia movida', 'ok'); cargar(); })
              .catch(function (e) { A.msg('#ag-msg', e.message, 'err'); });
          });
        });
        A.q('#ag-epica').innerHTML = (d.epicas || []).map(function (e) {
          return '<option value="' + A.esc(e.id) + '">' + A.esc(e.titulo) + '</option>';
        }).join('');
        A.q('#ag-sprint-nuevo').innerHTML = '<option value="">Backlog</option>' + (d.sprints || []).map(function (s) {
          return '<option value="' + A.esc(s.id) + '">' + A.esc(s.nombre) + '</option>';
        }).join('');
        var sel = A.q('#ag-sprint');
        if (sel.options.length <= 1) {
          sel.innerHTML = '<option value="">Todos</option>' + (d.sprints || []).map(function (s) {
            return '<option value="' + A.esc(s.id) + '">' + A.esc(s.nombre) + ' (' + A.esc(s.estado) + ')</option>';
          }).join('');
        }
        A.q('#ag-kpis').innerHTML = [
          ['Historias', d.resumen.historias, ''], ['Puntos', d.resumen.puntos, ''],
          ['Hechas', d.resumen.hechas, 'ok'], ['WIP excedido', (d.wip_excedido || []).length, (d.wip_excedido || []).length ? 'bad' : 'ok']
        ].map(function (x) {
          return '<div class="amp-kpi ' + x[2] + '"><div class="v">' + x[1] + '</div><div class="l">' + x[0] + '</div></div>';
        }).join('');
      }).catch(function (e) { A.msg('#ag-msg', 'No se pudo cargar el backlog: ' + e.message, 'err'); });
      A.api('/api/agile/metricas').then(function (m) {
        if (!m) return;
        A.q('#ag-kpis').insertAdjacentHTML('beforeend',
          '<div class="amp-kpi ok"><div class="v">' + m.velocidad_promedio + '</div><div class="l">Velocidad</div></div>' +
          '<div class="amp-kpi"><div class="v">' + A.pct(m.predictibilidad_pct) + '</div><div class="l">Predictibilidad</div></div>');
        A.tabla('#ag-burndown', (m.burndown || []).map(function (x) {
          return '<tr><td>' + A.esc(x.dia) + '</td><td class="num">' + x.ideal + '</td><td class="num">' + x.real + '</td></tr>';
        }));
        var sinc = m.sincronizacion || {};
        A.q('#ag-sync').textContent = 'Sincronización: ' + (sinc.modo || 'no disponible') + ' · ' + (sinc.nota || '');
      }).catch(function () {});
    };
    function siguiente(col) {
      return { backlog: 'por_hacer', por_hacer: 'en_curso', en_curso: 'hecho', hecho: 'hecho' }[col] || 'backlog';
    }
    A.q('#ag-run').addEventListener('click', cargar);
    A.q('#ag-sprint').addEventListener('change', cargar);
    A.q('#ag-crear').addEventListener('click', function () {
      A.api('/api/agile/historia', { method: 'POST', body: {
        titulo: A.q('#ag-titulo').value, epica: A.q('#ag-epica').value,
        puntos: A.q('#ag-puntos').value, sprint: A.q('#ag-sprint-nuevo').value
      } }).then(function () { A.msg('#ag-msg', 'Historia creada', 'ok'); A.q('#ag-titulo').value = ''; cargar(); })
        .catch(function (e) { A.msg('#ag-msg', e.message, 'err'); });
    });
    A.q('#ag-cerrar').addEventListener('click', function () {
      var s = A.q('#ag-sprint').value;
      if (!s) { A.msg('#ag-msg', 'Seleccione un sprint', 'err'); return; }
      A.api('/api/agile/sprint/' + encodeURIComponent(s) + '/cerrar', { method: 'POST', body: {} })
        .then(function (d) { A.msg('#ag-msg', 'Sprint cerrado: ' + d.sprint.puntos_completados + ' pts', 'ok'); cargar(); })
        .catch(function (e) { A.msg('#ag-msg', e.message, 'err'); });
    });
    cargar();
  }

  function optimizadorMulti() {
    var run = function () {
      var qs = '?presupuesto_max=' + (A.num(A.q('#om-presupuesto').value) * 1e6) +
        '&capacidad_max=' + A.q('#om-capacidad').value +
        '&riesgo_max_pct=' + A.q('#om-riesgo').value +
        '&max_proyectos=' + A.q('#om-max').value +
        '&min_alineacion=' + A.q('#om-alineacion').value +
        '&puntos_frontera=8';
      A.api('/api/optimizador/multiobjetivo' + qs).then(function (d) {
        var s = d.seleccion || {};
        A.q('#om-kpis').innerHTML = [
          ['Proyectos', s.proyectos, ''], ['Costo', A.mm(s.costo), ''],
          ['Riesgo %', A.pct(s.riesgo_pct), A.num(s.riesgo_pct) <= A.num(d.restricciones.riesgo_max_pct) ? 'ok' : 'bad'],
          ['Valor', A.mm(s.valor), 'ok'], ['Óptimo', s.optimo ? 'Sí' : 'No', s.optimo ? 'ok' : 'warn'],
          ['Nodos', s.nodos, '']
        ].map(function (x) {
          return '<div class="amp-kpi ' + x[2] + '"><div class="v">' + x[1] + '</div><div class="l">' + x[0] + '</div></div>';
        }).join('');
        A.tabla('#om-sel', (s.filas || []).map(function (f) {
          return '<tr><td>' + A.esc(f.id) + '</td><td>' + A.esc(f.nombre) + '</td><td class="num">' + A.mm(f.costo) +
            '</td><td>' + A.esc(f.riesgo) + '</td><td class="num">' + f.alineacion + '</td><td class="num">' + A.mm(f.valor) + '</td></tr>';
        }));
        A.tabla('#om-front', (d.frontera || []).map(function (p) {
          return '<tr><td class="num">' + A.mm(p.riesgo_tope) + '</td><td class="num">' + A.pct(p.riesgo_pct) +
            '</td><td class="num">' + A.mm(p.valor) + '</td><td class="num">' + A.mm(p.costo) +
            '</td><td class="num">' + p.proyectos + '</td></tr>';
        }));
        A.q('#om-metodo').textContent = d.metodo + ' ' + (d.limites || []).join(' · ');
      }).catch(function (e) { A.msg('#om-msg', 'No se pudo optimizar: ' + e.message, 'err'); });
    };
    A.q('#om-run').addEventListener('click', run);
    run();
  }

  var paginas = { finanzas: finanzas, optimizador: optimizador, safe: safe, roadmap: roadmap,
    capacidad: capacidad, gantt: gantt, colaboracion: colaboracion, contabilidad: contabilidad,
    multiproyecto: multiproyecto, agile: agile, 'optimizador-multi': optimizadorMulti };
  document.addEventListener('DOMContentLoaded', function () {
    /* Las vistas de ampliación usan el shell (sin cabecera local): se asegura
       un h1 real para lectores de pantalla y para la jerarquía del documento. */
    if (document.body.classList.contains('amp') && !document.querySelector('h1')) {
      var main = document.querySelector('main');
      if (main) {
        var h1 = document.createElement('h1');
        h1.className = 'amp-h1';
        h1.textContent = (document.title || 'Plataforma PGE').split('—')[0].trim();
        main.insertBefore(h1, main.firstChild);
      }
    }
    var p = document.body.getAttribute('data-page');
    if (paginas[p]) { try { paginas[p](); } catch (e) { console.error(e); } }
  });
})();
