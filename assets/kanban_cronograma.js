/* Vista Kanban del cronograma (V6.1).
   Se activa con el botón «Vista en Kanban» de la barra del cronograma.
   Convierte las actividades del cronograma en tarjetas, permite moverlas
   (y con ello actualizar el avance del cronograma) y sincronizar con el
   backlog nativo y con Jira. */
(function () {
  'use strict';

  var COLUMNAS = [
    { codigo: 'backlog', nombre: 'Backlog' },
    { codigo: 'por_hacer', nombre: 'Por hacer' },
    { codigo: 'en_curso', nombre: 'En curso' },
    { codigo: 'bloqueado', nombre: 'Bloqueado' },
    { codigo: 'hecho', nombre: 'Hecho' }
  ];
  var ESTADO = { proyecto: '', tablero: null, jira: null, filtros: {}, cargado: false, visible: false };
  var el = {};

  function esc(t) {
    return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function $(id) { return document.getElementById(id); }

  function getJson(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (r.status === 401) { throw new Error('sesion'); }
      if (!r.ok) { throw new Error('HTTP ' + r.status); }
      return r.json();
    });
  }

  function postJson(url, cuerpo) {
    return fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {})
    }).then(function (r) {
      return r.json().then(function (d) { return { status: r.status, datos: d }; });
    });
  }

  function proyectoActual() {
    try {
      var qs = new URLSearchParams(location.search);
      var id = qs.get('proyecto') || qs.get('id');
      if (id) { return id; }
      var guardado = window.localStorage.getItem('gestion.proyecto');
      if (guardado) {
        if (/^[A-Za-z]{2,4}-\d+$/.test(guardado)) { return guardado; }
        var datos = JSON.parse(guardado);
        if (datos && (datos.codigo || datos.id)) { return datos.codigo || datos.id; }
      }
      if (window.APP_PROYECTO && (window.APP_PROYECTO.codigo || window.APP_PROYECTO.id)) {
        return window.APP_PROYECTO.codigo || window.APP_PROYECTO.id;
      }
      var select = document.getElementById('cg-proyecto');
      if (select && select.value) { return select.value; }
      var codigo = document.getElementById('cg-codigo');
      if (codigo && /^[A-Za-z]{2,4}-\d+/.test((codigo.textContent || '').trim())) {
        return (codigo.textContent || '').trim().toUpperCase();
      }
    } catch (e) { /* sin almacenamiento */ }
    return '';
  }

  function aviso(tipo, html) {
    if (!el.msg) { return; }
    el.msg.className = 'kb-msg show ' + tipo;
    el.msg.innerHTML = html;
  }

  function limpiarAviso() { if (el.msg) { el.msg.className = 'kb-msg'; el.msg.innerHTML = ''; } }

  /* ---------------- Render ---------------- */
  function tarjeta(card) {
    var clases = ['kb-card'];
    var tags = '';
    if (card.prioridad) { tags += '<span class="kb-tag ' + esc(card.prioridad.toLowerCase()) + '">' + esc(card.prioridad) + '</span>'; }
    if (card.es_critica) { tags += '<span class="kb-tag crit" title="Ruta crítica">crítica</span>'; }
    if (card.tipo === 'hito') { tags += '<span class="kb-tag">hito</span>'; }
    if (card.bloqueado) { tags += '<span class="kb-tag bloq">bloqueada</span>'; }
    if (card.jira_key) { tags += '<span class="kb-tag jira">' + esc(card.jira_key) + '</span>'; }
    return '<article class="' + clases.join(' ') + '" draggable="true" data-tarea="' + esc(card.id) + '"' +
      ' data-columna="' + esc(card.columna) + '" title="' + esc(card.nombre) + '">' +
      '<div class="wbs">' + esc(card.wbs || card.id) + '</div>' +
      '<div class="nombre">' + esc(card.nombre) + '</div>' +
      '<div class="fase">' + esc(card.fase) + (card.responsable ? ' · ' + esc(card.responsable) : '') + '</div>' +
      (tags ? '<div class="meta">' + tags + '</div>' : '') +
      '<div class="fechas"><span>' + esc(card.inicio || '—') + '</span><span>' + esc(card.fin || '—') + '</span></div>' +
      '<div class="kb-bar"><i style="width:' + Math.max(0, Math.min(100, Number(card.avance) || 0)) + '%"></i></div>' +
      '</article>';
  }

  function columna(col) {
    var wip = '';
    if (col.limite) {
      wip = '<span class="wip' + (col.excedido ? ' excedido' : '') + '" title="Límite WIP">' +
        col.total + '/' + col.limite + '</span>';
    }
    var cuerpo = (col.tarjetas || []).length
      ? col.tarjetas.map(tarjeta).join('')
      : '<div class="kb-vacio">Sin actividades</div>';
    return '<section class="kb-col" data-columna="' + esc(col.codigo) + '">' +
      '<header class="kb-col-h"><span class="n">' + col.total + '</span>' +
      '<span class="t">' + esc(col.nombre) + '</span>' + wip + '</header>' +
      '<div class="kb-cards">' + cuerpo + '</div></section>';
  }

  function kpis(resumen) {
    var datos = [
      ['Total', resumen.total], ['Críticas', resumen.criticas],
      ['Bloqueadas', resumen.bloqueadas], ['Hitos', resumen.hitos],
      ['Avance', (resumen.avance_promedio || 0) + '%']
    ];
    return datos.map(function (d) {
      return '<div class="kb-kpi"><b>' + esc(d[1]) + '</b><span>' + esc(d[0]) + '</span></div>';
    }).join('');
  }

  function opcionesFases(tablero) {
    var fases = {};
    (tablero.columnas || []).forEach(function (col) {
      (col.tarjetas || []).forEach(function (c) { fases[c.fase] = 1; });
    });
    var actual = (el.fase && el.fase.value) || '';
    return '<option value="">Todas las fases</option>' +
      Object.keys(fases).sort().map(function (f) {
        return '<option value="' + esc(f) + '"' + (f === actual ? ' selected' : '') + '>' + esc(f) + '</option>';
      }).join('');
  }

  function pintar() {
    var t = ESTADO.tablero;
    if (!t || !t.ok) {
      el.board.innerHTML = '<div class="kb-vacio" style="flex:1">No se pudo cargar el tablero.</div>';
      return;
    }
    el.board.innerHTML = t.columnas.map(columna).join('');
    el.kpis.innerHTML = kpis(t.resumen);
    if (el.fase) { el.fase.innerHTML = opcionesFases(t); }
    if (el.resumen) {
      el.resumen.textContent = t.resumen.total + ' actividades · ' +
        t.resumen.por_columna.hecho + ' hechas · ' + t.resumen.por_columna.en_curso + ' en curso';
    }
    conectarArrastre();
  }

  /* ---------------- Arrastrar y soltar ---------------- */
  var ARRASTRE = { tarea: '', desde: '' };

  function conectarArrastre() {
    Array.prototype.forEach.call(el.board.querySelectorAll('.kb-card'), function (nodo) {
      nodo.addEventListener('dragstart', function (ev) {
        ARRASTRE.tarea = nodo.getAttribute('data-tarea');
        ARRASTRE.desde = nodo.getAttribute('data-columna');
        nodo.classList.add('dragging');
        try { ev.dataTransfer.setData('text/plain', ARRASTRE.tarea); } catch (e) {}
      });
      nodo.addEventListener('dragend', function () { nodo.classList.remove('dragging'); });
    });
    Array.prototype.forEach.call(el.board.querySelectorAll('.kb-col'), function (col) {
      col.addEventListener('dragover', function (ev) { ev.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', function () { col.classList.remove('over'); });
      col.addEventListener('drop', function (ev) {
        ev.preventDefault();
        col.classList.remove('over');
        var destino = col.getAttribute('data-columna');
        if (!ARRASTRE.tarea || destino === ARRASTRE.desde) { return; }
        mover(ARRASTRE.tarea, destino);
      });
    });
  }

  function mover(tarea, columna) {
    limpiarAviso();
    postJson('/api/kanban/tarjeta/' + encodeURIComponent(tarea) + '/mover',
      { proyecto: ESTADO.proyecto, columna: columna }).then(function (res) {
      var d = res.datos || {};
      if (!d.ok) {
        aviso('err', 'No se pudo mover la tarjeta: ' + esc(d.error || res.status));
        return;
      }
      if (d.modo === 'tablero') {
        aviso('warn', 'Tarjeta movida a <b>' + esc(columna) + '</b>. Esta actividad no está en la base del ' +
          'cronograma (modo demostración): el estado se guarda en el tablero.');
      } else {
        aviso('ok', 'Tarjeta movida a <b>' + esc(columna) + '</b> y avance del cronograma actualizado a ' +
          d.avance + '%.');
      }
      cargar();
    }).catch(function () { aviso('err', 'No se pudo contactar al servidor.'); });
  }

  /* ---------------- Conversiones e importación ---------------- */
  function convertir(url, etiqueta) {
    limpiarAviso();
    aviso('warn', etiqueta + '…');
    postJson(url, { proyecto: ESTADO.proyecto }).then(function (res) {
      var d = res.datos || {};
      if (!d.ok) {
        aviso('err', etiqueta + ' falló: ' + esc(d.error || d.detalle || res.status));
        return;
      }
      var partes = [];
      if (d.creadas !== undefined) { partes.push(d.creadas + ' creadas'); }
      if (d.actualizadas !== undefined) { partes.push(d.actualizadas + ' actualizadas'); }
      if (d.omitidas !== undefined) { partes.push(d.omitidas + ' omitidas'); }
      if (d.errores) { partes.push(d.errores + ' con error'); }
      aviso('ok', etiqueta + ': ' + (partes.join(' · ') || 'sin cambios') + '.');
      cargar();
    }).catch(function () { aviso('err', 'No se pudo contactar al servidor.'); });
  }

  function abrirJira() {
    if (!el.dialogo) { return; }
    if (el.jiraEstado) {
      el.jiraEstado.innerHTML = ESTADO.jira && ESTADO.jira.jira && ESTADO.jira.jira.configurado
        ? 'Jira configurado en <b>' + esc(ESTADO.jira.jira.url) + '</b>.'
        : 'Jira no está configurado. Configure <code>APP_JIRA_URL</code>, <code>APP_JIRA_USUARIO</code> ' +
          'y <code>APP_JIRA_TOKEN</code> en el entorno del aplicativo para importar.';
    }
    if (el.dialogo.showModal) { el.dialogo.showModal(); } else { el.dialogo.setAttribute('open', 'open'); }
  }

  function importarJira() {
    var jql = (el.jql && el.jql.value || '').trim();
    var destino = el.destino ? el.destino.value : 'ambos';
    var limite = el.limite ? Number(el.limite.value) || 100 : 100;
    limpiarAviso();
    aviso('warn', 'Importando de Jira…');
    postJson('/api/kanban/jira/importar', {
      proyecto: ESTADO.proyecto, jql: jql, destino: destino, limite: limite
    }).then(function (res) {
      var d = res.datos || {};
      if (!d.ok) {
        aviso('err', 'No se pudo importar: ' + esc(d.detalle || d.error || res.status));
        return;
      }
      if (el.dialogo) { el.dialogo.close ? el.dialogo.close() : el.dialogo.removeAttribute('open'); }
      aviso('ok', 'Jira: ' + d.leidos + ' leídas · ' + d.creadas_kanban + ' tarjetas Kanban · ' +
        d.creadas_cronograma + ' tareas del cronograma · ' + d.omitidas + ' omitidas.');
      cargar();
    }).catch(function () { aviso('err', 'No se pudo contactar al servidor.'); });
  }

  /* ---------------- Carga ---------------- */
  function cargar(reintento) {
    reintento = reintento || 0;
    ESTADO.proyecto = proyectoActual() || ESTADO.proyecto;
    if (!ESTADO.proyecto) {
      el.board.innerHTML = '<div class="kb-vacio" style="flex:1">Cargando el proyecto del cronograma…</div>';
      if (reintento < 12) {
        setTimeout(function () { cargar(reintento + 1); }, 1200);
        return;
      }
      fetch('/api/proyectos/activo', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var activo = d && (d.activo || (d.proyecto && (d.proyecto.codigo || d.proyecto.id)));
          if (activo) { ESTADO.proyecto = activo; cargar(99); }
          else {
            el.board.innerHTML = '<div class="kb-vacio" style="flex:1">Seleccione un proyecto ' +
              'en la barra superior para ver su tablero.</div>';
          }
        })
        .catch(function () {
          el.board.innerHTML = '<div class="kb-vacio" style="flex:1">Seleccione un proyecto ' +
            'para ver su tablero.</div>';
        });
      return;
    }
    var qs = ['proyecto=' + encodeURIComponent(ESTADO.proyecto)];
    if (el.fase && el.fase.value) { qs.push('fase=' + encodeURIComponent(el.fase.value)); }
    if (el.responsable && el.responsable.value) { qs.push('responsable=' + encodeURIComponent(el.responsable.value)); }
    if (el.texto && el.texto.value) { qs.push('texto=' + encodeURIComponent(el.texto.value)); }
    if (el.criticas && el.criticas.checked) { qs.push('solo_criticas=1'); }
    Promise.all([
      getJson('/api/kanban/tablero?' + qs.join('&')),
      getJson('/api/kanban/estado?proyecto=' + encodeURIComponent(ESTADO.proyecto))
        .catch(function () { return null; })
    ]).then(function (datos) {
      ESTADO.tablero = datos[0];
      ESTADO.jira = datos[1];
      pintar();
      if (ESTADO.jira && ESTADO.jira.jira) {
        el.chipJira.className = 'kb-chip ' + (ESTADO.jira.jira.configurado ? 'ok' : 'warn');
        el.chipJira.textContent = ESTADO.jira.jira.configurado
          ? 'Jira: ' + (ESTADO.jira.jira.proyecto_jira || 'conectado')
          : 'Jira: sin configurar';
      }
    }).catch(function (e) {
      if (String(e.message) === 'sesion') { return; }
      el.board.innerHTML = '<div class="kb-vacio" style="flex:1">No se pudo cargar el tablero (' +
        esc(e.message) + ').</div>';
    });
  }

  function alternar(mostrar) {
    var panel = $('cg-kanban');
    var app = $('cg-app');
    var tools = document.querySelector('.cg-tools');
    if (!panel) { return; }
    var activo = mostrar === undefined ? panel.hidden : mostrar;
    panel.hidden = !activo;
    ESTADO.visible = activo;
    if (app) {
      if (activo) { app.classList.add('ux-hidden'); app.style.display = 'none'; }
      else { app.classList.remove('ux-hidden'); app.style.display = ''; }
    }
    if (tools) { tools.style.display = activo ? 'none' : ''; }
    var main = document.querySelector('main.cg-main');
    if (main) {
      Array.prototype.forEach.call(main.children, function (hijo) {
        if (hijo === panel) { return; }
        if (activo) {
          if (hijo.dataset.kbDisplay === undefined) {
            hijo.dataset.kbDisplay = hijo.style.display || '';
          }
          hijo.style.display = 'none';
        } else if (hijo.dataset.kbDisplay !== undefined) {
          hijo.style.display = hijo.dataset.kbDisplay;
          delete hijo.dataset.kbDisplay;
        }
      });
    }
    if (el.boton) {
      el.boton.textContent = activo ? '🗂 Volver al cronograma' : '🗂 Vista en Kanban';
      el.boton.setAttribute('aria-pressed', activo ? 'true' : 'false');
    }
    try {
      if (activo) { history.replaceState(null, '', '#kanban'); }
      else if (location.hash === '#kanban') { history.replaceState(null, '', location.pathname + location.search); }
    } catch (e) { /* historial no disponible */ }
    if (activo && !ESTADO.cargado) {
      ESTADO.cargado = true;
      cargar();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    el.boton = $('cg-b-kanban');
    el.panel = $('cg-kanban');
    if (!el.boton || !el.panel) { return; }
    el.board = $('kb-board');
    el.kpis = $('kb-kpis');
    el.msg = $('kb-msg');
    el.fase = $('kb-fase');
    el.responsable = $('kb-responsable');
    el.texto = $('kb-texto');
    el.criticas = $('kb-criticas');
    el.resumen = $('kb-resumen');
    el.chipJira = $('kb-chip-jira');
    el.dialogo = $('kb-dialogo-jira');
    el.jql = $('kb-jql');
    el.destino = $('kb-destino');
    el.limite = $('kb-limite');
    el.jiraEstado = $('kb-jira-estado');

    el.boton.onclick = function () { alternar(el.panel.hidden); };
    var recargar = $('kb-recargar'); if (recargar) { recargar.onclick = cargar; }
    var filtrar = $('kb-filtrar'); if (filtrar) { filtrar.onclick = cargar; }
    if (el.texto) { el.texto.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { cargar(); } }); }
    var nativo = $('kb-b-nativo');
    if (nativo) { nativo.onclick = function () { convertir('/api/kanban/a-nativo', 'Conversión al backlog Kanban'); }; }
    var crono = $('kb-b-cronograma');
    if (crono) { crono.onclick = function () { convertir('/api/kanban/a-cronograma', 'Conversión al cronograma'); }; }
    var jira = $('kb-b-jira'); if (jira) { jira.onclick = abrirJira; }
    var confirmar = $('kb-jira-confirmar'); if (confirmar) { confirmar.onclick = importarJira; }
    if (location.hash === '#kanban') { alternar(true); }
    var selector = document.getElementById('cg-proyecto');
    if (selector) {
      selector.addEventListener('change', function () {
        ESTADO.proyecto = selector.value || '';
        if (ESTADO.visible) { cargar(); }
      });
    }
    var cancelar = $('kb-jira-cancelar');
    if (cancelar) {
      cancelar.onclick = function () {
        el.dialogo.close ? el.dialogo.close() : el.dialogo.removeAttribute('open');
      };
    }
  });

  window.KANBAN_CRONOGRAMA = { cargar: cargar, alternar: alternar, estado: ESTADO };
})();
