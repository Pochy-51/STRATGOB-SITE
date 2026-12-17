/* V6.1 · ARQ-07: extraído de gestion_lookahead (bloque inline) */

(function () {
  'use strict';

  var L = { datos: null, origen: 'api', chartPPC: null };
  var $ = function (id) { return document.getElementById(id); };

  /* ------------------------------------------------------------------
     DATOS DE EJEMPLO — mismo esquema que GET /api/cronograma.
     ------------------------------------------------------------------ */
  function ejemplo() {
    return {
      proyecto: { nombre: 'Modernización del core bancario', codigo: 'PRY-003', moneda: 'RD$' },
      evm: { corte: '2026-11-15' },
      lookahead: {
        semanas: ['S1', 'S2', 'S3'],
        ppc: 68,
        compromisos: [
          { tarea: 'Migrar histórico de cuentas', recurso: 'L. Fernández', estado: 'Cumplido', causa: '' },
          { tarea: 'Configurar entorno de pruebas', recurso: 'M. Rodríguez', estado: 'Cumplido', causa: '' },
          { tarea: 'Validar reglas de fraude', recurso: 'A. Peña', estado: 'No cumplido', causa: 'Prerrequisito pendiente' },
          { tarea: 'Pruebas de regresión oleada 1', recurso: 'C. Jiménez', estado: 'Cumplido', causa: '' },
          { tarea: 'Ajustar integración con core', recurso: 'D. Núñez', estado: 'No cumplido', causa: 'Cambio de alcance' },
          { tarea: 'Documentar interfaz de servicios', recurso: 'S. Ramírez', estado: 'Cumplido', causa: '' },
          { tarea: 'Capacitar usuarios piloto', recurso: 'E. Vargas', estado: 'No cumplido', causa: 'Recurso no disponible' },
          { tarea: 'Cerrar hallazgos de seguridad', recurso: 'P. Gómez', estado: 'Cumplido', causa: '' },
          { tarea: 'Preparar plan de corte', recurso: 'A. Peña', estado: 'No cumplido', causa: 'Prerrequisito pendiente' },
          { tarea: 'Revisar arquitectura de datos', recurso: 'L. Fernández', estado: 'Cumplido', causa: '' }
        ]
      },
      /* Tareas para el Kanban: el contrato las deriva de `avance`. */
      tareas: [
        { wbs: '1.1', nombre: 'Charter aprobado', responsable: 'A. Peña', avance: 100 },
        { wbs: '1.2', nombre: 'Plan integrado', responsable: 'M. Rodríguez', avance: 100 },
        { wbs: '1.3', nombre: 'Matriz de riesgos', responsable: 'A. Peña', avance: 100 },
        { wbs: '2.1', nombre: 'Arquitectura objetivo', responsable: 'L. Fernández', avance: 100 },
        { wbs: '2.2', nombre: 'Diseño de integración', responsable: 'D. Núñez', avance: 100 },
        { wbs: '3.1', nombre: 'Migración de histórico', responsable: 'C. Jiménez', avance: 72 },
        { wbs: '3.2', nombre: 'Motor de reglas de fraude', responsable: 'A. Peña', avance: 45 },
        { wbs: '3.3', nombre: 'Interfaces de canales', responsable: 'S. Ramírez', avance: 90 },
        { wbs: '3.4', nombre: 'Pruebas de regresión', responsable: 'C. Jiménez', avance: 30 },
        { wbs: '4.1', nombre: 'Capacitación piloto', responsable: 'E. Vargas', avance: 0 },
        { wbs: '4.2', nombre: 'Plan de corte', responsable: 'A. Peña', avance: 0 },
        { wbs: '4.3', nombre: 'Validación regulatoria', responsable: 'Y. Ortiz', avance: 0 },
        { wbs: '4.4', nombre: 'Go-live oleada 1', responsable: 'M. Rodríguez', avance: 0 }
      ]
    };
  }

  /* ------------------------------------------------------------------ */
  function clasePPC(v) {
    var n = UX42.num(v);
    if (n >= 80) return 'ok';
    if (n >= 60) return 'warn';
    return 'bad';
  }
  function colorPPC(c) {
    return { ok: '#22c55e', warn: '#f59e0b', bad: '#E30613' }[c] || '#cbd5e1';
  }
  function estadoDeCumplido(c) {
    var s = String(c.estado || '').toLowerCase();
    if (s.indexOf('no') === 0 || s.indexOf('incumpl') === 0) return 'bad';
    if (s.indexOf('cumpl') >= 0) return 'ok';
    if (s.indexOf('parcial') >= 0) return 'warn';
    return 'neutro';
  }
  /* Kanban a partir de avance: 0 = Pendiente · 1–99 = En curso · 100 = Hecho */
  function columnaDeAvance(a) {
    var n = UX42.num(a);
    if (n >= 100) return 'Hecho';
    if (n > 0) return 'En curso';
    return 'Pendiente';
  }

  function cargar() {
    $('lk-contenido').classList.add('ux-hidden');
    $('lk-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('lk-carga'), cargar);

    UX42.fetchJSON('/api/cronograma' + (function () {
    /* : la vista de tres semanas admite más semanas y navegación */
    var p = new URLSearchParams(location.search);
    var par = [];
    var sem = p.get('semanas');
    var off = p.get('offset');
    if (sem) par.push('semanas_lookahead=' + encodeURIComponent(sem));
    if (off) par.push('offset_lookahead=' + encodeURIComponent(off));
    return par.length ? ('?' + par.join('&')) : '';
  })()).then(function (d) {
      L.datos = d || {};
      L.origen = 'api';
      mostrar();
    }).catch(function (e) {
      console.warn('[lookahead] /api/cronograma no disponible; se usan datos de ejemplo.', e);
      L.datos = ejemplo();
      L.origen = 'ejemplo';
      mostrar();
      UX42.toast('El servicio /api/cronograma aún no responde. Se muestran datos de ejemplo con el mismo esquema.', 'warn', { titulo: 'Datos de ejemplo' });
    });
  }

  function mostrar() {
    var d = L.datos || {};
    $('lk-carga').classList.add('ux-hidden');
    $('lk-contenido').classList.remove('ux-hidden');

    var p = d.proyecto || {};
    $('lk-proyecto').textContent = (p.nombre || 'Proyecto') + (p.codigo ? ' · ' + p.codigo : '');
    $('lk-corte').textContent = (d.evm && d.evm.corte) ? 'Corte: ' + UX42.fmtFecha(d.evm.corte) : '';
    $('lk-subtitulo').textContent = 'Look-ahead de 3 semanas · PPC · Kanban'
      + (L.origen === 'ejemplo' ? ' · datos de ejemplo' : '');

    var la = d.lookahead || {};
    pintarPPC(UX42.num(la.ppc), la.compromisos || []);
    pintarSemanas(la);
    pintarKanban(d.tareas || tareasDesdeCompromisos(la.compromisos || []), d);
    pintarCausas(la.compromisos || []);
  }

  /* Si el contrato no trae `tareas`, se derivan de los compromisos del look-ahead. */
  function tareasDesdeCompromisos(comps) {
    return comps.map(function (c, i) {
      return {
        wbs: 'LA.' + (i + 1),
        nombre: c.tarea,
        responsable: c.recurso,
        avance: (estadoDeCumplido(c) === 'ok') ? 100 : 0
      };
    });
  }

  /* 2. PPC como anillo */
  function pintarPPC(ppc, comps) {
    var c = clasePPC(ppc);
    $('lk-ppc-num').textContent = UX42.num(ppc).toFixed(0);
    $('lk-ppc-num').style.color = colorPPC(c);

    var cumplidos = comps.filter(function (x) { return estadoDeCumplido(x) === 'ok'; }).length;
    var banda = $('lk-ppc-banda');
    banda.className = 'lk-banda ' + c;
    banda.innerHTML = '<strong>PPC ' + UX42.num(ppc).toFixed(0) + ' %</strong> — '
      + (c === 'ok' ? 'por encima del objetivo (≥ 80 %).'
        : c === 'warn' ? 'en la banda de atención (60–80 %).'
        : 'por debajo del mínimo (60 %). Requiere plan de acción.')
      + '<br>' + cumplidos + ' de ' + comps.length + ' compromisos cumplidos.';

    if (typeof Chart === 'undefined') return;
    if (L.chartPPC) L.chartPPC.destroy();
    var resto = Math.max(0, 100 - Math.min(100, UX42.num(ppc)));
    L.chartPPC = new Chart($('lk-ppc-anillo'), {
      type: 'doughnut',
      data: {
        labels: ['Cumplido', 'Pendiente'],
        datasets: [{
          data: [Math.min(100, UX42.num(ppc)), resto],
          backgroundColor: [colorPPC(c), 'rgba(148,163,184,.28)'],
          borderWidth: 0,
          cutout: '74%'
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: true, animation: { duration: 600 },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function (ctx) { return ctx.label + ': ' + UX42.num(ctx.parsed).toFixed(0) + '%'; } } }
        }
      }
    });
  }

  /* 1. Look-ahead de 3 semanas */
  function pintarSemanas(la) {
    var semanas = la.semanas || [];
    var comps = la.compromisos || [];
    $('lk-info-la').textContent = semanas.length + ' semanas · ' + comps.length + ' compromisos';

    if (!semanas.length) {
      $('lk-semanas').innerHTML = '<div class="lk-vacio">El servicio no devolvió semanas de look-ahead.</div>';
      return;
    }
    /* Reparto: por bloque; si el contrato trae `semana` se respeta. */
    var porSemana = {};
    semanas.forEach(function (s) { porSemana[s] = []; });
    var conSemana = comps.some(function (c) { return c.semana !== undefined && c.semana !== null; });
    if (conSemana) {
      comps.forEach(function (c) {
        var k = String(c.semana);
        if (porSemana[k]) porSemana[k].push(c);
        else porSemana[semanas[0]].push(c);
      });
    } else {
      var base = Math.floor(comps.length / semanas.length);
      var sobra = comps.length % semanas.length;
      var pos = 0;
      semanas.forEach(function (s, i) {
        var n = base + (i < sobra ? 1 : 0);
        porSemana[s] = comps.slice(pos, pos + n);
        pos += n;
      });
    }

    $('lk-semanas').innerHTML = semanas.map(function (s) {
      var lista = porSemana[s] || [];
      var hechos = lista.filter(function (x) { return estadoDeCumplido(x) === 'ok'; }).length;
      var cuerpo = lista.length
        ? lista.map(function (c) {
            var st = estadoDeCumplido(c);
            return '<div class="lk-comp ' + (st === 'bad' ? 'bad' : st === 'ok' ? 'ok' : st === 'warn' ? 'warn' : '') + '">'
              + '<div class="lk-tarea">' + UX42.escape(c.tarea || '—') + '</div>'
              + '<div class="lk-rec">👤 ' + UX42.escape(c.recurso || '—')
              + ' <span class="badge ' + (st === 'ok' ? 'b-ok' : st === 'bad' ? 'b-bad' : st === 'warn' ? 'b-warn' : 'b-neutro') + '">'
              + UX42.escape(c.estado || '—') + '</span></div>'
              + (c.causa ? '<div class="lk-causa">⚠ ' + UX42.escape(c.causa) + '</div>' : '')
              + '</div>';
          }).join('')
        : '<div class="lk-vacio">Sin compromisos esta semana.</div>';
      return '<div class="lk-sem">'
        + '<div class="lk-sem-h"><strong>' + UX42.escape(s) + '</strong>'
        + '<span class="badge ' + (hechos === lista.length && lista.length ? 'b-ok' : 'b-neutro') + '">'
        + hechos + '/' + lista.length + ' cumplidos</span></div>'
        + '<div class="lk-sem-b">' + cuerpo + '</div></div>';
    }).join('');
  }

  /* 3. Kanban */
  function pintarKanban(tareas, d) {
    var cols = { 'Pendiente': [], 'En curso': [], 'Hecho': [] };
    tareas.forEach(function (t) { cols[columnaDeAvance(t.avance)].push(t); });

    Object.keys(cols).forEach(function (k) {
      var ul = UX42.qs('[data-lista="' + k + '"]');
      var cont = UX42.qs('[data-cont="' + k + '"]');
      if (cont) cont.textContent = cols[k].length;
      if (!ul) return;
      ul.innerHTML = cols[k].length
        ? cols[k].map(function (t) {
            return '<li class="kanban-t" draggable="true" data-wbs="' + UX42.escape(t.wbs || '') + '" data-avance="' + UX42.num(t.avance) + '">'
              + '<div class="kt-wbs">' + UX42.escape(t.wbs || '—') + '</div>'
              + '<div class="kt-nom">' + UX42.escape(t.nombre || '—') + '</div>'
              + '<div class="kt-pie"><span class="kt-resp">👤 ' + UX42.escape(t.responsable || '—') + '</span>'
              + '<span>' + UX42.num(t.avance) + '%</span></div>'
              + '</li>';
          }).join('')
        : '<li class="lk-vacio">Sin tareas</li>';
    });

    var total = tareas.length;
    var suma = cols['Pendiente'].length + cols['En curso'].length + cols['Hecho'].length;
    $('lk-info-kb').textContent = total + ' tareas en el plan';
    $('lk-kb-nota').textContent = 'Reparto: Pendiente ' + cols['Pendiente'].length
      + ' · En curso ' + cols['En curso'].length
      + ' · Hecho ' + cols['Hecho'].length
      + ' — suma ' + suma + ' de ' + total + '.'
      + ' Regla: avance 0 % = Pendiente, 1–99 % = En curso, 100 % = Hecho.'
      + (d.tareas ? '' : ' (Tareas derivadas del look-ahead: el endpoint no traía la colección `tareas`.)');

    activarDragDrop();
  }

  /* Drag & drop: solo mueve visualmente entre columnas (no persiste). */
  function activarDragDrop() {
    var arrastrado = null;
    UX42.qsa('.kanban-t').forEach(function (t) {
      t.addEventListener('dragstart', function (e) {
        arrastrado = t;
        t.classList.add('dragging');
        try { e.dataTransfer.setData('text/plain', t.getAttribute('data-wbs')); } catch (err) {}
      });
      t.addEventListener('dragend', function () {
        t.classList.remove('dragging');
        UX42.qsa('.kanban-col').forEach(function (c) { c.classList.remove('over'); });
        arrastrado = null;
      });
    });
    UX42.qsa('.kanban-col').forEach(function (col) {
      var ul = UX42.qs('.kanban-b', col);
      col.addEventListener('dragover', function (e) {
        e.preventDefault();
        col.classList.add('over');
      });
      col.addEventListener('dragleave', function () { col.classList.remove('over'); });
      col.addEventListener('drop', function (e) {
        e.preventDefault();
        col.classList.remove('over');
        if (!arrastrado || !ul) return;
        ul.appendChild(arrastrado);
        actualizarContadores();
        var nombre = arrastrado.getAttribute('data-wbs');
        UX42.toast('Tarea ' + nombre + ' movida a "' + col.getAttribute('data-estado') + '" (solo en esta vista).', 'info', { titulo: 'Kanban' });
      });
    });
  }
  function actualizarContadores() {
    UX42.qsa('.kanban-col').forEach(function (col) {
      var k = col.getAttribute('data-estado');
      var cont = UX42.qs('[data-cont="' + k + '"]', col);
      if (cont) cont.textContent = UX42.qsa('.kanban-t', col).length;
    });
  }

  /* 4. Causas de incumplimiento */
  function pintarCausas(comps) {
    var malos = comps.filter(function (c) { return estadoDeCumplido(c) === 'bad'; });
    var cuenta = {};
    malos.forEach(function (c) {
      var k = (c.causa || '').trim() || 'Sin causa registrada';
      cuenta[k] = (cuenta[k] || 0) + 1;
    });
    var lista = Object.keys(cuenta).map(function (k) { return { causa: k, n: cuenta[k] }; })
      .sort(function (a, b) { return b.n - a.n; });
    var max = lista.length ? lista[0].n : 0;
    var tb = UX42.qs('#lk-tabla-causas tbody');
    $('lk-info-causas').textContent = malos.length + ' incumplidos de ' + comps.length;
    if (!lista.length) {
      tb.innerHTML = '<tr><td colspan="3"><div class="ux-empty">No hay incumplimientos registrados.</div></td></tr>';
      return;
    }
    tb.innerHTML = lista.map(function (x) {
      var pct = max ? Math.round((x.n / max) * 100) : 0;
      return '<tr><td data-label="Causa"><strong>' + UX42.escape(x.causa) + '</strong></td>'
        + '<td data-label="Compromisos" class="num">' + x.n + '</td>'
        + '<td data-label="Distribución"><div class="lk-barra"><div class="pista"><i class="relleno" style="width:' + pct + '%"></i></div><span>' + pct + '%</span></div></td></tr>';
    }).join('');
  }

  /* ------------------------------------------------------------------ */
  $('lk-b-recargar').addEventListener('click', function () { cargar(); });
  $('lk-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('lookahead_causas', '#lk-tabla-causas'); });

  function iniciar() {
    UX42.inyectarToggleTema();
    cargar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
