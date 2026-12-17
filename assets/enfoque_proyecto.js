/* Enfoque de entrega del proyecto (cascada, ágil o híbrido).
   El enfoque es un atributo versionado: gobierna compuertas, artefactos y
   métricas. Se declara aquí y queda registrado con su historial de cambios. */
(function () {
  'use strict';
  var panel = document.getElementById('enfoque-panel');
  if (!panel) { return; }

  var ETIQUETAS = { cascada: 'Cascada', agil: 'Ágil', hibrido: 'Híbrido' };
  var COLORES = { cascada: '#00529B', agil: '#0F766E', hibrido: '#B45309' };
  var ESTADO = { proyecto: '', catalogo: [], actual: null, politica: null, error: '' };

  function esc(t) {
    return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function proyectoDesdeUrl() {
    var qs = new URLSearchParams(location.search);
    var id = qs.get('id') || qs.get('proyecto') || qs.get('codigo');
    if (id) { return id; }
    var m = location.pathname.match(/\/proyecto\/([A-Za-z]{2,4}-\d+)/);
    if (m) { return m[1]; }
    try {
      var guardado = window.localStorage.getItem('gestion.proyecto');
      if (guardado) {
        if (/^[A-Za-z]{2,4}-\d+$/.test(guardado)) { return guardado; }
        var datos = JSON.parse(guardado);
        if (datos && (datos.codigo || datos.id)) { return datos.codigo || datos.id; }
      }
    } catch (e) { /* sin almacenamiento */ }
    if (window.APP_PROYECTO && (window.APP_PROYECTO.codigo || window.APP_PROYECTO.id)) {
      return window.APP_PROYECTO.codigo || window.APP_PROYECTO.id;
    }
    return '';
  }

  function getJson(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (r.status === 401) { throw new Error('sesion'); }
      if (!r.ok) { throw new Error('HTTP ' + r.status); }
      return r.json();
    });
  }

  function actual() {
    if (!ESTADO.actual) { return null; }
    return ESTADO.actual.enfoque || 'cascada';
  }

  function patrones() {
    var hibrido = ESTADO.catalogo.filter(function (e) { return e.codigo === 'hibrido'; })[0];
    return (hibrido && hibrido.patrones) || [];
  }

  function pintar() {
    if (!ESTADO.proyecto) {
      panel.innerHTML = '<p style="margin:0;color:#5b6b80;font-size:12.5px">Seleccione un proyecto ' +
        'en la barra superior para declarar su enfoque de entrega.</p>';
      return;
    }
    var enfoque = actual();
    var politicas = ESTADO.politica || {};
    var exigibles = (politicas.exigibles || []).join(' · ') || 'según catálogo';
    var light = politicas.gate_light
      ? 'Gate light en ' + ((politicas.gate_light_en || []).join(', ') || 'G3 y G4')
      : 'Todas las compuertas exigibles';
    var botones = ['cascada', 'agil', 'hibrido'].map(function (cod) {
      var activo = cod === enfoque;
      return '<button type="button" data-enfoque="' + cod + '" style="cursor:pointer;' +
        'font-family:inherit;font-size:12.5px;font-weight:700;padding:9px 16px;border-radius:9px;' +
        'border:1px solid ' + (activo ? COLORES[cod] : '#e2e8f0') + ';' +
        'background:' + (activo ? COLORES[cod] : '#fff') + ';color:' + (activo ? '#fff' : '#0f172a') +
        '">' + ETIQUETAS[cod] + '</button>';
    }).join(' ');
    var patronesHtml = '';
    if (enfoque === 'hibrido') {
      var opciones = patrones().map(function (p) {
        var sel = (ESTADO.actual.config && ESTADO.actual.config.patron) === p.codigo ? ' selected' : '';
        return '<option value="' + esc(p.codigo) + '"' + sel + '>' + esc(p.codigo + ' · ' + p.nombre) + '</option>';
      }).join('');
      patronesHtml = '<div style="margin-top:12px"><label style="display:block;font-size:11px;' +
        'font-weight:700;color:#003A70;margin-bottom:4px">Patrón híbrido</label>' +
        '<select id="enfoque-patron" style="padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;' +
        'font-family:inherit;font-size:12.5px;min-width:320px">' + opciones + '</select></div>';
    }
    var historial = (ESTADO.actual.historial || []).slice(-3).reverse().map(function (h) {
      return '<li style="margin-bottom:3px">' + esc(h.de) + ' → <b>' + esc(h.a) + '</b> · ' +
        esc(h.momento || '') + (h.actor ? ' · ' + esc(h.actor) : '') +
        (h.motivo ? ' · ' + esc(h.motivo) : '') + '</li>';
    }).join('');
    panel.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start">' +
      '<div style="flex:1 1 340px;min-width:280px">' +
      '<div style="font-size:11.5px;color:#5b6b80;margin-bottom:8px">Modelo de trabajo declarado</div>' +
      '<div>' + botones + '</div>' + patronesHtml +
      '<div style="margin-top:12px;font-size:12px;color:#475569">' +
      '<div><b>Compuertas:</b> ' + esc(exigibles) + '</div>' +
      '<div><b>Política:</b> ' + esc(light) + '</div>' +
      '<div><b>Cadencia:</b> ' + esc((ESTADO.actual.config && ESTADO.actual.config.cadencia) ||
        (politicas.politica || '')) + '</div></div>' +
      '<div style="margin-top:14px"><label style="display:block;font-size:11px;font-weight:700;' +
      'color:#003A70;margin-bottom:4px">Motivo del cambio (obligatorio si cambia de modelo)</label>' +
      '<input id="enfoque-motivo" type="text" placeholder="Acta o decisión que respalda el cambio" ' +
      'style="width:100%;max-width:420px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;' +
      'font-family:inherit;font-size:12.5px"></div>' +
      '<div style="margin-top:12px;display:flex;gap:10px;align-items:center">' +
      '<button id="enfoque-guardar" type="button" style="cursor:pointer;font-family:inherit;font-size:12.5px;' +
      'font-weight:700;padding:9px 16px;border-radius:9px;border:1px solid #00529B;background:#00529B;' +
      'color:#fff">Guardar enfoque</button>' +
      '<span id="enfoque-msg" style="font-size:12px;color:#5b6b80"></span></div>' +
      (historial ? '<div style="margin-top:14px;font-size:11.5px;color:#5b6b80"><b>Historial reciente</b>' +
        '<ul style="margin:6px 0 0 18px;padding:0">' + historial + '</ul></div>' : '') +
      '</div>' +
      '<aside style="flex:0 1 300px;min-width:250px;background:#f8fafc;border:1px solid #e2e8f0;' +
      'border-radius:10px;padding:12px 14px;font-size:12px;color:#334155">' +
      '<b style="color:#003A70">Qué cambia con el enfoque</b>' +
      '<ul style="margin:8px 0 0 18px;padding:0">' +
      '<li>Cascada: compuertas G0–G6 y métricas EVM (CPI/SPI).</li>' +
      '<li>Ágil: gate light (G1, G5, G6), backlog e iteraciones.</li>' +
      '<li>Híbrido: fases con sprints internos y doble semáforo.</li>' +
      '</ul><div style="margin-top:8px;color:#64748b">El registro de formatos del proyecto no se ' +
      'borra al cambiar de enfoque.</div></aside></div>';
    Array.prototype.forEach.call(panel.querySelectorAll('[data-enfoque]'), function (b) {
      b.onclick = function () { elegir(b.getAttribute('data-enfoque')); };
    });
    var guardar = document.getElementById('enfoque-guardar');
    if (guardar) { guardar.onclick = guardarEnfoque; }
  }

  function elegir(codigo) {
    ESTADO.actual.enfoque = codigo;
    if (!ESTADO.actual.config) { ESTADO.actual.config = {}; }
    if (codigo === 'hibrido' && !ESTADO.actual.config.patron) { ESTADO.actual.config.patron = 'H1'; }
    pintar();
  }

  function guardarEnfoque() {
    var mensaje = document.getElementById('enfoque-msg');
    var motivo = (document.getElementById('enfoque-motivo') || {}).value || '';
    var config = ESTADO.actual.config || {};
    var patron = document.getElementById('enfoque-patron');
    if (patron) { config.patron = patron.value; }
    if (mensaje) { mensaje.textContent = 'Guardando…'; mensaje.style.color = '#5b6b80'; }
    fetch('/api/proyectos/' + encodeURIComponent(ESTADO.proyecto) + '/enfoque', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enfoque: actual(), config: config, motivo: motivo })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) {
        if (mensaje) { mensaje.style.color = '#b91c1c'; mensaje.textContent = d.error || 'No se pudo guardar.'; }
        return;
      }
      ESTADO.actual = {
        proyecto: ESTADO.proyecto, enfoque: d.enfoque, config: d.config,
        historial: d.historial || []
      };
      return getJson('/api/proyectos/' + encodeURIComponent(ESTADO.proyecto) + '/politica-compuertas')
        .then(function (p) {
          ESTADO.politica = p.politica || {};
          pintar();
          var aviso = document.getElementById('enfoque-msg');
          if (aviso) {
            aviso.style.color = '#065f46';
            aviso.textContent = 'Enfoque guardado: ' + ETIQUETAS[actual()] + '.';
          }
        });
    }).catch(function () {
      if (mensaje) { mensaje.style.color = '#b91c1c'; mensaje.textContent = 'No se pudo contactar al servidor.'; }
    });
  }

  function cargar() {
    ESTADO.proyecto = proyectoDesdeUrl();
    if (!ESTADO.proyecto) { pintar(); return; }
    Promise.all([
      getJson('/api/enfoques').catch(function () { return { enfoques: [] }; }),
      getJson('/api/proyectos/' + encodeURIComponent(ESTADO.proyecto) + '/enfoque'),
      getJson('/api/proyectos/' + encodeURIComponent(ESTADO.proyecto) + '/politica-compuertas')
        .catch(function () { return { politica: {} }; })
    ]).then(function (datos) {
      ESTADO.catalogo = datos[0].enfoques || [];
      ESTADO.actual = datos[1].proyecto || { enfoque: 'cascada', config: {}, historial: [] };
      ESTADO.politica = datos[2].politica || {};
      pintar();
    }).catch(function (e) {
      if (String(e.message) === 'sesion') { return; }
      panel.innerHTML = '<p style="margin:0;color:#b91c1c;font-size:12.5px">No se pudo cargar el ' +
        'enfoque del proyecto (' + esc(e.message || e) + ').</p>';
    });
  }

  cargar();
})();
