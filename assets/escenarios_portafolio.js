/* Escenarios de portafolio — V6.1 Fase 2. */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  function esc(v) { return window.esc(v); }
  function mm(v) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return (n / 1000000).toLocaleString('es-DO', {maximumFractionDigits: 0}) + ' MM';
  }
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n.toLocaleString('es-DO', {maximumFractionDigits: 1}) : '—';
  }
  function delta(v, invertido) {
    var n = Number(v);
    if (!isFinite(n) || n === 0) return '<div class="d">= sin cambio</div>';
    var bueno = invertido ? n < 0 : n > 0;
    return '<div class="d ' + (bueno ? 'pos' : 'neg') + '">' +
      (n > 0 ? '+' : '') + num(n) + '</div>';
  }

  var estado = {proyectos: [], baseline: null, resultado: null, guardados: []};

  function api(ruta, opciones) {
    var cfg = opciones || {};
    cfg.credentials = 'same-origin';
    cfg.headers = cfg.headers || {};
    if (cfg.body && typeof cfg.body !== 'string') {
      cfg.headers['Content-Type'] = 'application/json';
      cfg.body = JSON.stringify(cfg.body);
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return {estado: r.status, datos: d};
      });
    });
  }

  function aviso(texto, error) {
    var caja = $('#ep-aviso');
    caja.textContent = texto || '';
    caja.className = 'ep-aviso' + (error ? ' ep-error' : '');
    caja.style.display = texto ? 'block' : 'none';
  }

  function cargar() {
    api('/api/portafolio/escenarios').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=escenarios_portafolio'; return; }
      if (!r.datos.ok) {
        aviso(r.datos.error || 'No se pudo cargar.', true);
        var kpis = $('#ep-kpis');
        if (kpis) { kpis.setAttribute('aria-busy', 'false'); kpis.innerHTML = ''; }
        var lista = $('#ep-lista');
        if (lista) lista.innerHTML = '<div class="fin-vacio"><b>Sin escenarios disponibles</b>' +
          '<span>No se pudo leer el portafolio. Recargue la línea base o revise la conexión.</span></div>';
        return;
      }
      estado.proyectos = r.datos.proyectos || [];
      estado.baseline = r.datos.baseline;
      estado.guardados = r.datos.escenarios || [];
      var a = (estado.baseline && estado.baseline.asunciones) || {};
      $('#ep-presupuesto').value = a.presupuesto_max || 4000000000;
      $('#ep-capacidad').value = a.capacidad_max || 2500;
      aviso('Portafolio cargado: ' + estado.proyectos.length + ' proyectos.', false);
      pintarEscenarios();
      simular();
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function cuerpo() {
    return {
      presupuesto_max: Number($('#ep-presupuesto').value) || 0,
      capacidad_max: Number($('#ep-capacidad').value) || 0,
      proteger_ejecucion: $('#ep-proteger').checked,
      incluir_mandatorios: $('#ep-mandatorios').checked
    };
  }

  function simular() {
    aviso('Simulando escenario…', false);
    var kpis = $('#ep-kpis');
    var marca = $('#ep-estado');
    if (kpis) kpis.setAttribute('aria-busy', 'true');
    if (marca) { marca.textContent = 'Calculando escenario…'; marca.className = 'fin-loading'; }
    api('/api/portafolio/escenarios/comparar', {method: 'POST', body: cuerpo()})
      .then(function (r) {
        if (marca) { marca.textContent = ''; marca.className = ''; }
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo simular.', true); return; }
        estado.resultado = r.datos;
        pintarKpis();
        pintarTabla();
        var m = r.datos.escenario.metricas;
        $('#ep-sub-resultado').textContent =
          m.proyectos + ' proyectos financiados · ' + mm(m.presupuesto) +
          ' · ' + mm(m.beneficio_anual) + '/año · ' + num(m.fte_mes) + ' FTE-mes' +
          (m.excedido_presupuesto ? ' · excede presupuesto' : '') +
          (m.excedido_capacidad ? ' · excede capacidad' : '');
        aviso('Escenario calculado.', false);
        setTimeout(function () { aviso('', false); }, 400);
      }).catch(function () {
        if (marca) { marca.textContent = ''; marca.className = ''; }
        aviso('No se pudo contactar al servidor.', true);
      });
  }

  function pintarKpis() {
    var r = estado.resultado;
    if (!r) return;
    var m = r.escenario.metricas;
    var b = r.baseline.metricas;
    var d = r.deltas;
    var html = ''
      + '<div class="ep-kpi"><div class="v">' + m.proyectos + '</div><div class="l">Proyectos financiados</div>' + delta(d.proyectos) + '</div>'
      + '<div class="ep-kpi"><div class="v">' + mm(m.presupuesto) + '</div><div class="l">Presupuesto</div>' + delta(d.presupuesto, true) + '</div>'
      + '<div class="ep-kpi"><div class="v">' + mm(m.beneficio_anual) + '</div><div class="l">Beneficio anual</div>' + delta(d.beneficio_anual) + '</div>'
      + '<div class="ep-kpi"><div class="v">' + mm(m.van) + '</div><div class="l">VAN</div>' + delta(d.van) + '</div>'
      + '<div class="ep-kpi"><div class="v">' + num(m.fte_mes) + '</div><div class="l">FTE-mes</div>' + delta(d.fte_mes, true) + '</div>'
      + '<div class="ep-kpi"><div class="v">' + m.riesgo_alto + '</div><div class="l">Riesgo alto financiado</div>' + delta(d.riesgo_alto, true) + '</div>';
    $('#ep-kpis').innerHTML = html;
    $('#ep-kpis').setAttribute('aria-busy', 'false');
    var guardados = $('#ep-cuenta-guardados');
    if (guardados) {
      guardados.textContent = estado.guardados.length + (estado.guardados.length === 1 ?
        ' escenario' : ' escenarios');
    }
  }

  function pintarTabla() {
    var r = estado.resultado;
    if (!r) return;
    var solo = $('#ep-solo-financiados').checked;
    var filas = (r.escenario.filas || []).filter(function (f) {
      return !solo || f.financiado;
    }).sort(function (a, b) {
      if (a.financiado !== b.financiado) return a.financiado ? -1 : 1;
      return (a.pos || 999) - (b.pos || 999);
    });
    var html = filas.map(function (f) {
      return '<tr class="' + (f.financiado ? '' : 'ep-fila-no') + '">' +
        '<td><strong>' + esc(f.nombre) + '</strong><div class="ep-nota">' + esc(f.id) + ' · ' + esc(f.categoria || '') + '</div></td>' +
        '<td>' + esc(f.dominio || '—') + '</td>' +
        '<td>' + esc(f.estado || '—') + '</td>' +
        '<td class="num">' + mm(f.presupuesto) + '</td>' +
        '<td class="num">' + mm(f.beneficio_anual) + '</td>' +
        '<td class="num">' + mm(f.van) + '</td>' +
        '<td class="num">' + num(f.score) + '</td>' +
        '<td class="num">' + num(f.fte_mes) + '</td>' +
        '<td><span class="ep-badge ' + (f.financiado ? 'b-ok' : 'b-bad') + '">' +
        (f.financiado ? 'Financiado' : 'No financiado') + '</span>' +
        '<div class="ep-nota">' + esc(f.motivo || '') + '</div></td></tr>';
    }).join('');
    if (!html) html = '<tr><td colspan="9" class="ep-nota">Sin proyectos para mostrar.</td></tr>';
    $('#ep-tabla tbody').innerHTML = html;
  }

  function pintarEscenarios() {
    var caja = $('#ep-lista');
    var guardados = $('#ep-cuenta-guardados');
    if (guardados) {
      guardados.textContent = estado.guardados.length + (estado.guardados.length === 1 ?
        ' escenario' : ' escenarios');
    }
    if (!estado.guardados.length) {
      caja.innerHTML = '<div class="fin-vacio"><span class="fin-vacio-icono" aria-hidden="true">◇</span>' +
        '<b>Todavía no hay escenarios guardados</b><span>Ajuste los topes, simule y use «Guardar escenario» para dejar evidencia para el comité.</span></div>';
      return;
    }
    caja.innerHTML = estado.guardados.map(function (e) {
      var m = e.metricas || {};
      var estadoTxt = (e.estado || 'borrador');
      var acciones = '<button class="ep-btn" data-ver="' + esc(e.id) + '">Cargar supuestos</button>';
      if (estadoTxt === 'borrador' || estadoTxt === 'aprobado') {
        acciones += '<button class="ep-btn primary" data-aprobar="' + esc(e.id) + '">Aprobar y aplicar</button>';
      }
      if (estadoTxt === 'aprobado' || estadoTxt === 'autorizado') {
        acciones += '<button class="ep-btn" data-impacto="' + esc(e.id) + '">Análisis de impacto</button>';
      }
      if (estadoTxt === 'aprobado') {
        acciones += '<button class="ep-btn primary" data-autorizar="' + esc(e.id) + '">Autorizar</button>';
      }
      if (estadoTxt === 'autorizado') {
        acciones += '<button class="ep-btn primary" data-promover="' + esc(e.id) + '">Promover a definitivo</button>';
      }
      if (estadoTxt !== 'promovido') {
        acciones += '<button class="ep-btn danger" data-borrar="' + esc(e.id) + '">Eliminar</button>';
      }
      return '<article class="ep-esc">' +
        '<h4>' + esc(e.nombre) + ' <span class="ep-badge ' + (estadoTxt === 'promovido' ? 'b-ok' : (estadoTxt === 'autorizado' ? 'b-ok' : 'b-warn')) + '">' + esc(estadoTxt) + '</span></h4>' +
        '<div class="meta">' + esc(e.id) + ' · ' + esc(e.creado || '') + (e.version ? ' · versión ' + esc(e.version) : '') + '</div>' +
        '<div class="ep-nota">' + (m.proyectos || 0) + ' proyectos · ' + mm(m.presupuesto) +
        ' · ' + mm(m.beneficio_anual) + '/año · VAN ' + mm(m.van) + '</div>' +
        '<div class="acciones">' + acciones + '</div></article>';
    }).join('');
  }

  function abrirProceso(titulo, html) {
    $('#ep-proceso-card').style.display = 'block';
    $('#ep-proceso-titulo').textContent = titulo;
    $('#ep-proceso').innerHTML = html;
    $('#ep-proceso-card').scrollIntoView({behavior: 'smooth', block: 'nearest'});
  }

  function verImpacto(id) {
    api('/api/portafolio/escenarios/' + encodeURIComponent(id) + '/impacto').then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo analizar.', true); return; }
      var d = r.datos;
      function lista(items, vacio) {
        if (!items || !items.length) return '<div class="ep-nota">' + vacio + '</div>';
        return items.map(function (x) {
          return '<div class="ep-nota">' + esc(x.nombre || x.id) + ' · ' + mm(x.presupuesto) + '</div>';
        }).join('');
      }
      var html = '<div class="ep-nota"><strong>Actual:</strong> ' + d.actual.proyectos + ' proyectos · ' +
        mm(d.actual.presupuesto) + ' · ' + mm(d.actual.beneficio_anual) + '/año · VAN ' + mm(d.actual.van) + '</div>' +
        '<div class="ep-nota"><strong>Propuesto:</strong> ' + d.propuesto.proyectos + ' proyectos · ' +
        mm(d.propuesto.presupuesto) + ' · ' + mm(d.propuesto.beneficio_anual) + '/año · VAN ' + mm(d.propuesto.van) + '</div>' +
        '<div class="ep-kpis" style="grid-template-columns:repeat(3,1fr);margin-top:10px">' +
        '<div class="ep-kpi"><div class="v">' + (d.deltas.proyectos > 0 ? '+' : '') + d.deltas.proyectos + '</div><div class="l">Proyectos</div></div>' +
        '<div class="ep-kpi"><div class="v">' + mm(d.deltas.presupuesto) + '</div><div class="l">Presupuesto</div></div>' +
        '<div class="ep-kpi"><div class="v">' + mm(d.deltas.van) + '</div><div class="l">VAN</div></div></div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px">' +
        '<div><h4 style="font-size:12px">Entran (' + d.entran.length + ')</h4>' + lista(d.detalle_entran, 'Ninguno') + '</div>' +
        '<div><h4 style="font-size:12px">Salen (' + d.salen.length + ')</h4>' + lista(d.detalle_salen, 'Ninguno') + '</div></div>' +
        '<p class="ep-nota">Requisito actual: ' + esc(d.requiere) + '. La promoción exige autorización y confirmación explícita.</p>';
      abrirProceso('Análisis de impacto · ' + d.escenario.nombre, html);
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  /* Aprobación humana: confirma, comenta y APLICA el escenario al portafolio
     definitivo. Sin confirmación y comentario el servidor rechaza (400). */
  function verAprobacion(id) {
    var e = null;
    estado.guardados.forEach(function (x) { if (x.id === id) e = x; });
    abrirProceso('Aprobar y aplicar · ' + ((e && e.nombre) || id),
      '<p class="ep-nota" style="border-left:3px solid #991b1b;padding-left:8px">' +
        '<b>Esto cambia el portafolio definitivo.</b> Al confirmar, el escenario se aplica: ' +
        'se crea la versión vigente, la anterior queda histórica, se marca qué proyectos quedan ' +
        'financiados y todo queda auditado. No se puede deshacer desde la interfaz.</p>' +
      '<div id="ep-apro-impacto" class="ep-nota">Calculando impacto sobre el portafolio…</div>' +
      '<label class="ep-check" style="margin-top:10px"><input type="checkbox" id="ep-apro-confirmar"> ' +
        'Confirmo que revisé el impacto y que apruebo <b>aplicar</b> este escenario al portafolio definitivo.</label>' +
      '<textarea id="ep-apro-comentario" class="ep-nota" style="width:100%;min-height:70px;margin-top:8px" ' +
        'placeholder="Comentario obligatorio: fundamento de la aprobación (queda en la auditoría)"></textarea>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
        '<button class="ep-btn primary" id="ep-apro-ejecutar" type="button">Aprobar y aplicar al portafolio</button>' +
        '<button class="ep-btn" id="ep-apro-solo" type="button">Solo aprobar (no aplica)</button>' +
      '</div><div id="ep-apro-resultado" class="ep-nota"></div>');

    api('/api/portafolio/escenarios/' + encodeURIComponent(id) + '/impacto').then(function (r) {
      var caja = $('#ep-apro-impacto');
      if (!caja) return;
      if (!r.datos.ok) {
        caja.textContent = 'No se pudo calcular el impacto: ' + (r.datos.error || 'sin detalle');
        return;
      }
      var d = r.datos;
      caja.innerHTML = '<b>Impacto sobre el portafolio definitivo:</b> ' +
        d.actual.proyectos + ' → ' + d.propuesto.proyectos + ' proyectos · ' +
        mm(d.actual.presupuesto) + ' → ' + mm(d.propuesto.presupuesto) + ' · ' +
        'VAN ' + mm(d.actual.van) + ' → ' + mm(d.propuesto.van) + ' · entran ' +
        d.entran.length + ', salen ' + d.salen.length + '.';
    }).catch(function () {
      var caja = $('#ep-apro-impacto');
      if (caja) caja.textContent = 'No se pudo calcular el impacto.';
    });

    $('#ep-apro-ejecutar').addEventListener('click', function () {
      var boton = this;
      var confirmar = $('#ep-apro-confirmar').checked;
      var comentario = $('#ep-apro-comentario').value.trim();
      if (!confirmar) {
        aviso('Marque la confirmación expresa: la aprobación aplica el portafolio definitivo.', true);
        return;
      }
      if (!comentario) {
        aviso('Escriba el comentario de aprobación: es obligatorio y queda auditado.', true);
        return;
      }
      boton.disabled = true;
      api('/api/portafolio/escenarios/' + encodeURIComponent(id) + '/aprobar',
          {method: 'POST', body: {confirmar: true, comentario: comentario, aplicar: true}})
        .then(function (r) {
          boton.disabled = false;
          var d = r.datos || {};
          var caja = $('#ep-apro-resultado');
          if (d.ok && d.aplicado) {
            var version = d.version || '';
            var vigente = (d.version_vigente || {}).version || version;
            var m = d.metricas || {};
            aviso('Escenario aplicado al portafolio definitivo. Versión ' + version + ' vigente.', false);
            if (caja) {
              caja.innerHTML = '<b>Aplicado.</b> Versión <b>' + esc(version) + '</b>' +
                (vigente && vigente !== version ? ' · vigente ' + esc(vigente) : '') +
                ' · ' + (m.proyectos || 0) + ' proyectos financiados · VAN ' + mm(m.van) +
                ' · ' + mm(m.presupuesto) + ' presupuesto' +
                (d.advertencia ? '<br>' + esc(d.advertencia) : '');
            }
            cargar();
            setTimeout(function () {
              aviso('Escenario aplicado. Versión ' + version + ' vigente en el portafolio.', false);
            }, 1200);
            return;
          }
          if (d.codigo === 'ya_aplicado') {
            aviso(d.error || 'El escenario ya estaba aplicado; no se volvió a aplicar.', true);
            if (caja) caja.innerHTML = '<b>Sin cambios.</b> ' + esc(d.error || 'ya aplicado');
            cargar();
            return;
          }
          aviso(d.error || 'No se pudo aprobar y aplicar el escenario.', true);
          if (caja) caja.innerHTML = '<b style="color:#991b1b">No aplicado.</b> ' +
            esc(d.error || 'La aprobación no se completó.');
        }).catch(function () {
          boton.disabled = false;
          aviso('No se pudo contactar al servidor.', true);
        });
    });

    /* Compatibilidad: registra la aprobación sin aplicar el portafolio
       (parámetro ``aplicar=False`` del servidor). No cambia el portafolio. */
    $('#ep-apro-solo').addEventListener('click', function () {
      var comentario = $('#ep-apro-comentario').value.trim();
      api('/api/portafolio/escenarios/' + encodeURIComponent(id) + '/aprobar',
          {method: 'POST', body: {aplicar: false, comentario: comentario}})
        .then(function (r) {
          if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo aprobar.', true); return; }
          aviso('Aprobación registrada sin aplicar el portafolio (comportamiento histórico).', false);
          $('#ep-proceso-card').style.display = 'none';
          cargar();
        }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
    });
  }

  function verAutorizacion(id) {
    abrirProceso('Autorización del escenario',
      '<p class="ep-nota">La autorización debe emitirla el rol competente. No cambia el portafolio.</p>' +
      '<label class="ep-nota">Rol<select id="ep-aut-rol" style="margin-left:8px"><option>CPO</option><option>Comité de Portafolio</option><option>Director PLATAFORMA</option></select></label>' +
      '<textarea id="ep-aut-comentario" class="ep-nota" style="width:100%;min-height:70px;margin-top:8px" placeholder="Comentario y fundamento de la autorización"></textarea>' +
      '<button class="ep-btn primary" id="ep-aut-confirmar" type="button">Registrar autorización</button>');
    $('#ep-aut-confirmar').addEventListener('click', function () {
      var comentario = $('#ep-aut-comentario').value.trim();
      var rol = $('#ep-aut-rol').value;
      if (!comentario) { aviso('Escriba el comentario de autorización.', true); return; }
      api('/api/portafolio/escenarios/' + encodeURIComponent(id) + '/autorizar',
          {method: 'POST', body: {comentario: comentario, rol: rol}}).then(function (r) {
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo autorizar.', true); return; }
        aviso('Escenario autorizado. Ya puede promoverse con confirmación explícita.', false);
        $('#ep-proceso-card').style.display = 'none';
        cargar();
      }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
    });
  }

  function verPromocion(id) {
    abrirProceso('Promover escenario a definitivo',
      '<p class="ep-nota" style="border-left:3px solid #991b1b;padding-left:8px">Esta acción crea una versión definitiva y actualiza el portafolio. Es irreversible desde la interfaz; queda auditada.</p>' +
      '<label class="ep-nota"><input type="checkbox" id="ep-prom-confirmar"> Confirmo que el escenario fue aprobado, autorizado y revisado contra el impacto.</label>' +
      '<textarea id="ep-prom-comentario" class="ep-nota" style="width:100%;min-height:70px;margin-top:8px" placeholder="Comentario de cierre de la promoción"></textarea>' +
      '<button class="ep-btn primary" id="ep-prom-ejecutar" type="button">Crear versión definitiva</button>');
    $('#ep-prom-ejecutar').addEventListener('click', function () {
      var confirmar = $('#ep-prom-confirmar').checked;
      var comentario = $('#ep-prom-comentario').value.trim();
      if (!confirmar) { aviso('Marque la confirmación expresa para promover.', true); return; }
      if (!comentario) { aviso('Escriba el comentario de cierre.', true); return; }
      api('/api/portafolio/escenarios/' + encodeURIComponent(id) + '/promover',
          {method: 'POST', body: {confirmar: true, comentario: comentario}}).then(function (r) {
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo promover.', true); return; }
        aviso('Promovido a definitivo en la versión ' + r.datos.version + '.', false);
        $('#ep-proceso-card').style.display = 'none';
        cargar();
      }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
    });
  }

  function guardar() {
    var nombre = $('#ep-nombre').value.trim();
    if (!nombre) { aviso('Escriba un nombre para el escenario.', true); return; }
    var datos = cuerpo();
    datos.nombre = nombre;
    api('/api/portafolio/escenarios', {method: 'POST', body: datos}).then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo guardar.', true); return; }
      aviso('Escenario guardado: ' + r.datos.escenario.id, false);
      $('#ep-nombre').value = '';
      cargar();
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function accionEscenario(id, accion) {
    var ruta = '/api/portafolio/escenarios/' + encodeURIComponent(id);
    var opciones = {method: accion === 'borrar' ? 'DELETE' : 'POST'};
    api(ruta, opciones).then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo completar.', true); return; }
      cargar();
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function verEscenario(id) {
    var e = null;
    estado.guardados.forEach(function (x) { if (x.id === id) e = x; });
    if (!e) return;
    var a = e.asunciones || {};
    $('#ep-presupuesto').value = a.presupuesto_max || 4000000000;
    $('#ep-capacidad').value = a.capacidad_max || 2500;
    $('#ep-proteger').checked = a.proteger_ejecucion !== false;
    $('#ep-mandatorios').checked = a.incluir_mandatorios !== false;
    $('#ep-nombre').value = e.nombre || '';
    simular();
  }

  function iniciar() {
    $('#ep-simular').addEventListener('click', simular);
    $('#ep-guardar').addEventListener('click', guardar);
    $('#ep-solo-financiados').addEventListener('change', pintarTabla);
    $('#ep-proceso-cerrar').addEventListener('click', function () {
      $('#ep-proceso-card').style.display = 'none';
    });
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-ver],button[data-aprobar],button[data-borrar],button[data-impacto],button[data-autorizar],button[data-promover]');
      if (!b) return;
      if (b.hasAttribute('data-ver')) verEscenario(b.getAttribute('data-ver'));
      else if (b.hasAttribute('data-aprobar')) verAprobacion(b.getAttribute('data-aprobar'));
      else if (b.hasAttribute('data-impacto')) verImpacto(b.getAttribute('data-impacto'));
      else if (b.hasAttribute('data-autorizar')) verAutorizacion(b.getAttribute('data-autorizar'));
      else if (b.hasAttribute('data-promover')) verPromocion(b.getAttribute('data-promover'));
      else accionEscenario(b.getAttribute('data-borrar'), 'borrar');
    });
    cargar();
  }

  window.EP_RECARGAR = cargar;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
