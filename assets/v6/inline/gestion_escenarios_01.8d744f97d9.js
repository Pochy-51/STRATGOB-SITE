/* V6.1 · ARQ-07: extraído de gestion_escenarios (bloque inline) */

(function () {
  'use strict';
  var API = '/api';
  var S = {
    tab: 'portafolio',
    periodo: null,
    objetivos: [],
    estrategia: [],
    selEstrategia: [],
    pf: {proyectos: [], baseline: null, guardados: [], resultado: null},
    selPortafolio: [],
    proyectos: [],
    comparacionEstrategia: null,
    comparacionPortafolio: null,
    proyectosCargados: false
  };

  function el(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function num(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return n.toLocaleString('es-DO', {minimumFractionDigits: d || 0, maximumFractionDigits: d || 0});
  }
  function mm(v) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return (n / 1000000).toLocaleString('es-DO', {maximumFractionDigits: 1}) + ' MM';
  }
  function dinero(v) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    if (Math.abs(n) >= 1000000) return 'RD$' + mm(n);
    return 'RD$' + num(n, 0);
  }
  function pct(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return n.toLocaleString('es-DO', {minimumFractionDigits: d == null ? 1 : d,
      maximumFractionDigits: d == null ? 1 : d}) + ' %';
  }
  function valor(v, unidad) {
    if (v == null) return '—';
    if (unidad === 'RD$' || unidad === 'RD$/año') return dinero(v);
    if (unidad === '%') return pct(v);
    return num(v, 0);
  }
  function delta(v, unidad, invertir) {
    var n = Number(v);
    if (!isFinite(n) || n === 0) return '<span class="es-nota">= 0</span>';
    var negativoBueno = invertir === true;
    var bueno = negativoBueno ? n < 0 : n > 0;
    var texto = (unidad === 'RD$' || unidad === 'RD$/año') ? dinero(Math.abs(n))
      : (unidad === '%' ? pct(Math.abs(n)) : num(Math.abs(n)));
    return '<span class="' + (bueno ? 'b-ok' : 'b-bad') + '" style="padding:1px 6px;border-radius:6px">' +
      (n > 0 ? '+' : '−') + texto + '</span>';
  }
  function aviso(texto, tipo, fijo) {
    var caja = el('es-aviso');
    if (!texto) { caja.hidden = true; caja.textContent = ''; return; }
    caja.hidden = false;
    caja.className = 'es-aviso' + (tipo ? ' ' + tipo : '');
    caja.textContent = texto;
    clearTimeout(aviso._t);
    if (!fijo) aviso._t = setTimeout(function () { aviso(''); }, 7000);
  }
  function estadoBadge(estado) {
    var mapa = {borrador: 'b-warn', aprobado: 'b-info', autorizado: 'b-info',
      promovido: 'b-ok', descartado: 'b-bad'};
    return '<span class="es-badge ' + (mapa[estado] || 'b-warn') + '">' + esc(estado || '—') + '</span>';
  }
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
        if (r.status === 401) {
          location.href = '/login.html?next=gestion%2Fescenarios';
          throw new Error('sin_sesion');
        }
        return {estado: r.status, datos: d};
      });
    });
  }

  /* ------------------------------------------------------------- diálogo */
  var DIALOGO = {resolver: null};
  function abrirDialogo(opciones) {
    return new Promise(function (resolve) {
      DIALOGO.resolver = resolve;
      el('dlg-titulo').textContent = opciones.titulo || 'Confirmar';
      el('dlg-sub').textContent = opciones.sub || '';
      var campos = (opciones.campos || []).map(function (c) {
        var id = 'dlg-c-' + c.id;
        var control;
        if (c.tipo === 'textarea') {
          control = '<textarea id="' + id + '" data-campo="' + esc(c.id) + '" placeholder="' +
            esc(c.placeholder || '') + '">' + esc(c.valor || '') + '</textarea>';
        } else if (c.tipo === 'select') {
          control = '<select id="' + id + '" data-campo="' + esc(c.id) + '">' +
            (c.opciones || []).map(function (o) {
              return '<option value="' + esc(o.valor) + '"' +
                (o.valor === c.valor ? ' selected' : '') + '>' + esc(o.etiqueta) + '</option>';
            }).join('') + '</select>';
        } else {
          control = '<input id="' + id + '" data-campo="' + esc(c.id) + '" type="text" value="' +
            esc(c.valor || '') + '" placeholder="' + esc(c.placeholder || '') + '">';
        }
        return '<label for="' + id + '">' + esc(c.etiqueta || c.id) + '</label>' + control;
      }).join('');
      el('dlg-campos').innerHTML = campos;
      el('dlg-aceptar').textContent = opciones.boton || 'Aceptar';
      el('dlg-cancelar').textContent = opciones.cancelar || 'Cancelar';
      var dlg = el('es-dlg');
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      var primero = el('dlg-campos').querySelector('textarea,input,select');
      if (primero) primero.focus();
    });
  }
  function cerrarDialogo(valor) {
    var dlg = el('es-dlg');
    try { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); } catch (e) { /* noop */ }
    var resolver = DIALOGO.resolver;
    DIALOGO.resolver = null;
    if (resolver) resolver(valor);
  }
  function valoresDialogo() {
    var salida = {};
    Array.prototype.forEach.call(el('dlg-campos').querySelectorAll('[data-campo]'),
      function (control) { salida[control.getAttribute('data-campo')] = control.value.trim(); });
    return salida;
  }
  function pedirComentario(titulo, sub, extra) {
    return abrirDialogo({titulo: titulo, sub: sub,
      campos: (extra || []).concat([{id: 'comentario', tipo: 'textarea',
        etiqueta: 'Comentario (obligatorio)', placeholder: 'Fundamento y cierre'}])});
  }
  function pedirConfirmacion(titulo, sub) {
    return abrirDialogo({titulo: titulo, sub: sub, campos: [], boton: 'Confirmar'});
  }

  /* ------------------------------------------------------------- pestañas */
  var TABS = ['estrategia', 'portafolio', 'proyectos'];
  function mostrarTab(tab) {
    if (TABS.indexOf(tab) < 0) tab = 'portafolio';
    S.tab = tab;
    TABS.forEach(function (id) {
      var boton = el('tb-' + id), panel = el('pn-' + id);
      var activo = (id === tab);
      boton.setAttribute('aria-selected', activo ? 'true' : 'false');
      boton.tabIndex = activo ? 0 : -1;
      panel.hidden = !activo;
    });
    if (tab === 'estrategia' && !S.periodo) cargarPlanEstrategico();
    if (tab === 'proyectos' && !S.proyectosCargados) cargarProyectos();
    var boton = el('tb-' + tab);
    if (boton) boton.focus();
  }
  function initTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('[role="tab"]'), function (boton) {
      boton.addEventListener('click', function () { mostrarTab(boton.getAttribute('data-tab')); });
      boton.addEventListener('keydown', function (ev) {
        var indice = TABS.indexOf(boton.getAttribute('data-tab'));
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
          ev.preventDefault();
          var paso = ev.key === 'ArrowRight' ? 1 : -1;
          mostrarTab(TABS[(indice + paso + TABS.length) % TABS.length]);
        }
      });
    });
    el('dlg-cancelar').addEventListener('click', function () { cerrarDialogo(null); });
    el('dlg-aceptar').addEventListener('click', function () { cerrarDialogo(valoresDialogo()); });
    el('es-dlg').addEventListener('cancel', function (ev) { ev.preventDefault(); cerrarDialogo(null); });
  }

  /* ------------------------------------------------ estrategia: carga plan */
  function cargarPlanEstrategico() {
    el('et-periodo').textContent = 'Cargando plan estratégico…';
    api(API + '/estrategia').then(function (r) {
      if (!r.datos.ok) {
        el('et-periodo').textContent = 'Plan estratégico no disponible.';
        return;
      }
      S.periodo = r.datos.periodo;
      S.objetivos = (r.datos.objetivos || []).map(function (o) {
        return {codigo: o.codigo, nombre: o.nombre, tipo: o.tipo};
      });
      el('et-foco').innerHTML = '<option value="">Sin foco</option>' +
        S.objetivos.map(function (o) {
          return '<option value="' + esc(o.codigo) + '">' + esc(o.codigo) + ' · ' +
            esc(o.nombre) + '</option>';
        }).join('');
      el('et-periodo').textContent = 'Periodo ' + S.periodo + ' · ' +
        S.objetivos.length + ' objetivos · presupuesto base ' +
        dinero((r.datos.resumen || {}).presupuesto);
    }).catch(function () {
      el('et-periodo').textContent = 'No se pudo cargar el plan estratégico.';
    });
  }

  /* --------------------------------------------- estrategia: lista y carga */
  function cargarEscenariosEstrategia() {
    return api(API + '/estrategia/escenarios').then(function (r) {
      S.estrategia = r.datos.escenarios || [];
      S.selEstrategia = S.selEstrategia.filter(function (id) {
        return S.estrategia.some(function (e) { return e.id === id; });
      });
      pintarEstrategia();
    }).catch(function () {
      S.estrategia = [];
      pintarEstrategia();
    });
  }
  function pintarEstrategia() {
    var cuerpo = el('et-tabla').querySelector('tbody');
    if (!S.estrategia.length) {
      cuerpo.innerHTML = '<tr><td colspan="9" class="es-vacio">Sin escenarios. Cree uno para ' +
        'simular un recorte o un foco estratégico.</td></tr>';
    } else {
      cuerpo.innerHTML = S.estrategia.map(function (e) {
        var m = e.metricas || {};
        var sel = S.selEstrategia.indexOf(e.id) >= 0;
        var acciones = [];
        if (e.estado === 'borrador') acciones.push(['aprobar', 'Aprobar']);
        if (e.estado === 'aprobado') acciones.push(['autorizar', 'Autorizar']);
        if (e.estado === 'autorizado') acciones.push(['promover', 'Promover']);
        if (e.estado !== 'promovido' && e.estado !== 'descartado') acciones.push(['descartar', 'Descartar']);
        var botones = acciones.map(function (a) {
          return '<button class="es-btn sm" data-et-id="' + esc(e.id) + '" data-et-accion="' +
            esc(a[0]) + '" type="button">' + esc(a[1]) + '</button>';
        }).join(' ');
        return '<tr><td><input type="checkbox" data-et-check="' + esc(e.id) + '"' +
          (sel ? ' checked' : '') + ' aria-label="Seleccionar ' + esc(e.codigo) + '"></td>' +
          '<td class="col-id">' + esc(e.codigo) + '</td>' +
          '<td><b>' + esc(e.nombre) + '</b>' +
          (e.comentario ? '<div class="es-nota">' + esc(e.comentario) + '</div>' : '') + '</td>' +
          '<td>' + estadoBadge(e.estado) + '</td>' +
          '<td class="num">' + num((e.supuestos || {}).recorte_presupuesto_pct, 1) + ' %</td>' +
          '<td class="num">' + dinero(m.presupuesto_base) + '</td>' +
          '<td class="num">' + dinero(m.presupuesto_escenario) + '</td>' +
          '<td>' + (e.version_generada ? esc(e.version_generada) :
            (e.version_vigente ? '<span class="es-badge b-ok">vigente</span>' : '—')) + '</td>' +
          '<td>' + (botones || '—') + '</td></tr>';
      }).join('');
    }
    actualizarSeleccionEstrategia();
  }
  function actualizarSeleccionEstrategia() {
    el('et-seleccion').textContent = S.selEstrategia.length + ' seleccionados';
    el('et-comparar').disabled = S.selEstrategia.length < 1;
  }

  function crearEscenarioEstrategia() {
    var nombre = el('et-nombre').value.trim();
    if (!nombre) { aviso('Escriba el nombre del escenario.', 'err', true); return; }
    var boton = el('et-crear');
    boton.disabled = true;
    api(API + '/estrategia/escenarios', {method: 'POST', body: {
      periodo: S.periodo || undefined,
      nombre: nombre,
      recorte_presupuesto_pct: Number(el('et-recorte').value) || 0,
      objetivo_foco: el('et-foco').value || null,
      nota: el('et-nota').value.trim() || null,
      comentario: el('et-nota').value.trim() || null
    }}).then(function (r) {
      boton.disabled = false;
      if (!r.datos.ok) { aviso(r.datos.error || r.datos.mensaje || 'No se pudo crear.', 'err', true); return; }
      aviso('Escenario ' + (r.datos.escenario || {}).codigo + ' creado en borrador.', 'ok');
      el('et-nombre').value = '';
      el('et-nota').value = '';
      cargarEscenariosEstrategia();
    }).catch(function () {
      boton.disabled = false;
      aviso('No se pudo contactar al servidor.', 'err', true);
    });
  }

  function accionEscenarioEstrategia(id, accion) {
    var peticion;
    if (accion === 'promover') {
      peticion = pedirComentario('Promover escenario', 'La promoción crea una versión ' +
        'estratégica y queda auditada.');
    } else if (accion === 'autorizar' || accion === 'descartar' || accion === 'aprobar') {
      peticion = pedirComentario('Confirmar ' + accion, 'El comentario queda en la bitácora.');
    } else {
      peticion = Promise.resolve({comentario: ''});
    }
    peticion.then(function (valores) {
      if (valores === null) return;
      if (!valores.comentario) {
        aviso('El comentario es obligatorio para esta acción.', 'err', true);
        return;
      }
      api(API + '/estrategia/escenarios/' + encodeURIComponent(id) + '/estado',
        {method: 'POST', body: {accion: accion, comentario: valores.comentario}})
        .then(function (r) {
          if (!r.datos.ok) { aviso(r.datos.error || r.datos.mensaje || 'No se pudo completar.', 'err', true); return; }
          aviso('Acción «' + accion + '» registrada.', 'ok');
          cargarEscenariosEstrategia();
        }).catch(function () { aviso('No se pudo contactar al servidor.', 'err', true); });
    });
  }

  /* ------------------------------------- estrategia: comparación por indicador */
  function compararEstrategia() {
    if (!S.selEstrategia.length) { aviso('Seleccione al menos un escenario.', 'err', true); return; }
    var ids = S.selEstrategia.slice(0, 3).join(',');
    api(API + '/estrategia/escenarios/comparar?ids=' + encodeURIComponent(ids)).then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo comparar.', 'err', true); return; }
      S.comparacionEstrategia = r.datos;
      pintarComparacionEstrategia();
    }).catch(function () { aviso('No se pudo contactar al servidor.', 'err', true); });
  }
  function pintarComparacionEstrategia() {
    var d = S.comparacionEstrategia;
    if (!d) return;
    var ind = (d.indicadores || {});
    var columnas = ind.escenarios || [];
    var filas = ind.indicadores || [];
    var html = '<thead><tr><th scope="col">Indicador</th>' + columnas.map(function (c, i) {
      return '<th scope="col" class="num">' + esc(c.nombre || c.codigo || ('Escenario ' + (i + 1))) +
        (i === 0 ? ' <span class="es-badge b-info">base</span>' : '') + '</th>';
    }).join('') + '<th scope="col">Mejor valor</th></tr></thead><tbody>' +
      filas.map(function (f) {
        var invertir = f.direccion === 'menor_mejor';
        return '<tr><td>' + esc(f.etiqueta) +
          '<div class="es-nota">' + esc(f.direccion || 'neutral') + ' · ' + esc(f.unidad) + '</div></td>' +
          (f.valores || []).map(function (v, i) {
            return '<td class="num">' + valor(v.valor, f.unidad) +
              (i > 0 && v.delta_vs_base != null && v.delta_vs_base !== 0 ?
                '<div>' + delta(v.delta_vs_base, f.unidad, invertir) + '</div>' : '') + '</td>';
          }).join('') +
          '<td>' + (f.mejor ? esc(f.mejor.nombre || f.mejor.codigo) : '—') + '</td></tr>';
      }).join('') + '</tbody>';
    el('et-indicadores').innerHTML = html;
    el('et-res-sub').textContent = filas.length + ' indicadores · base ' +
      (ind.base || '—') + ' · los deltas se leen contra la base.';
    el('et-resultado').hidden = false;
    pintarActividadesEstrategia();
    pintarTrazabilidadEstrategia();
  }
  function pintarActividadesEstrategia() {
    var d = S.comparacionEstrategia;
    var act = d.actividades || {filas: [], resumen: {}};
    var solo = el('et-solo-afectadas').checked;
    var filas = (act.filas || []).filter(function (f) { return !solo || f.afectada; });
    var columnas = (d.indicadores || {}).escenarios || [];
    var html = '<thead><tr><th scope="col">Proyecto / actividad</th><th scope="col">Objetivo</th><th scope="col" class="num">Aporte base</th>' +
      columnas.map(function (c) {
        return '<th scope="col" class="num">' + esc(c.nombre || c.codigo) + '</th>';
      }).join('') + '<th scope="col">Estado</th></tr></thead><tbody>' +
      filas.slice(0, 80).map(function (f) {
        return '<tr><td><b>' + esc(f.proyecto_nombre || f.proyecto || '—') + '</b>' +
          '<div class="es-nota">' + esc(f.proyecto || '') + ' · ' + esc(f.rol || '') + '</div></td>' +
          '<td class="col-id">' + esc(f.objetivo_codigo || '—') + '</td>' +
          '<td class="num">' + dinero(f.aporte_base) + '</td>' +
          (f.valores || []).map(function (v, i) {
            return '<td class="num">' + (v.valor == null ? '—' : dinero(v.valor)) +
              (i > 0 && v.delta_vs_base ? '<div>' + delta(v.delta_vs_base, 'RD$', true) + '</div>' : '') +
              '</td>';
          }).join('') +
          '<td>' + (f.afectada ? '<span class="es-badge b-warn">Afectada</span>' :
            '<span class="es-badge b-ok">Conservada</span>') + '</td></tr>';
      }).join('') + '</tbody>';
    el('et-actividades').innerHTML = html;
    var res = act.resumen || {};
    el('et-act-sub').textContent = (res.actividades || 0) + ' actividades · ' +
      (res.afectadas || 0) + ' con diferencia · aporte no cubierto ' + dinero(res.aporte_perdido);
    el('et-resultado-act').hidden = false;
  }
  function pintarTrazabilidadEstrategia() {
    var d = S.comparacionEstrategia;
    var traz = d.trazabilidad || [];
    el('et-trazabilidad').innerHTML = traz.map(function (t) {
      var historial = (t.historial || []);
      return '<div class="tarjeta"><h4>' + esc(t.codigo) + ' · ' + esc(t.nombre) + '</h4>' +
        '<div class="es-nota">' + estadoBadge(t.estado) + ' · autor ' + esc(t.autor || '—') +
        ' · versión ' + esc(t.version_generada || '—') +
        (t.version_vigente ? ' <span class="es-badge b-ok">vigente</span>' : '') + '</div>' +
        (t.comentario ? '<div class="es-nota"><b>Comentario:</b> ' + esc(t.comentario) + '</div>' : '') +
        '<div class="es-nota">Supuestos: recorte ' +
        num(((t.supuestos || {}).recorte_presupuesto_pct), 1) + ' %' +
        (((t.supuestos || {}).objetivo_foco) ? ' · foco ' + esc(t.supuestos.objetivo_foco) : '') +
        '</div>' +
        '<div class="es-nota">Aprobado por ' + esc(t.aprobado_por || '—') +
        ' · autorizado por ' + esc(t.autorizado_por || '—') +
        ' · promovido por ' + esc(t.promovido_por || '—') + '</div>' +
        (historial.length ? '<ol>' + historial.slice(-6).map(function (h) {
          return '<li>' + esc(h.momento || '') + ' · <b>' + esc(h.accion || h.evento || '') +
            '</b> · ' + esc(h.actor || '') +
            (h.comentario ? ': ' + esc(h.comentario) : '') + '</li>';
        }).join('') + '</ol>' : '<div class="es-nota">Sin eventos de auditoría.</div>') +
        '<div class="es-nota">' + (t.eventos || 0) + ' eventos · último ' +
        esc(t.ultimo_evento || '—') + '</div></div>';
    }).join('') || '<div class="es-vacio">Sin trazabilidad disponible.</div>';
    el('et-resultado-traz').hidden = false;
  }

  /* --------------------------------------------------- portafolio: carga */
  function cargarPortafolio() {
    el('pf-sub').textContent = 'Cargando portafolio…';
    return api(API + '/portafolio/escenarios').then(function (r) {
      if (!r.datos.ok) {
        el('pf-sub').textContent = r.datos.error || 'No se pudo cargar el portafolio.';
        return;
      }
      S.pf.proyectos = r.datos.proyectos || [];
      S.pf.baseline = r.datos.baseline;
      S.pf.guardados = r.datos.escenarios || [];
      var asunciones = (S.pf.baseline || {}).asunciones || {};
      el('pf-presupuesto').value = asunciones.presupuesto_max || 4000000000;
      el('pf-capacidad').value = Math.round(asunciones.capacidad_max || 2500);
      el('pf-sub').textContent = S.pf.proyectos.length + ' proyectos · línea base ' +
        dinero(((S.pf.baseline || {}).metricas || {}).presupuesto) + ' · ' +
        dinero(((S.pf.baseline || {}).metricas || {}).beneficio_anual) + '/año';
      S.selPortafolio = S.selPortafolio.filter(function (id) {
        return S.pf.guardados.some(function (e) { return e.id === id; });
      });
      pintarGuardados();
      simularPortafolio();
    }).catch(function () {
      el('pf-sub').textContent = 'No se pudo contactar al servidor.';
    });
  }
  function cuerpoPortafolio() {
    return {
      presupuesto_max: Number(el('pf-presupuesto').value) || 0,
      capacidad_max: Number(el('pf-capacidad').value) || 0,
      proteger_ejecucion: el('pf-proteger').checked,
      incluir_mandatorios: el('pf-mandatorios').checked
    };
  }
  function simularPortafolio() {
    api(API + '/portafolio/escenarios/comparar', {method: 'POST', body: cuerpoPortafolio()})
      .then(function (r) {
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo simular.', 'err', true); return; }
        S.pf.resultado = r.datos;
        pintarKpisPortafolio();
      }).catch(function () { aviso('No se pudo contactar al servidor.', 'err', true); });
  }
  function pintarKpisPortafolio() {
    var r = S.pf.resultado;
    if (!r) return;
    var m = r.escenario.metricas, b = r.baseline.metricas, d = r.deltas || {};
    var tarjetas = [
      ['Proyectos financiados', num(m.proyectos, 0), delta(d.proyectos), false],
      ['Presupuesto', dinero(m.presupuesto), delta(d.presupuesto, 'RD$', true), false],
      ['Beneficio anual', dinero(m.beneficio_anual), delta(d.beneficio_anual, 'RD$/año'), false],
      ['VAN', dinero(m.van), delta(d.van, 'RD$'), false],
      ['Capacidad (FTE-mes)', num(m.fte_mes, 1), delta(d.fte_mes, 'n', true), false],
      ['Riesgo alto', num(m.riesgo_alto, 0), delta(d.riesgo_alto, 'n', true), false]
    ];
    el('pf-kpis').innerHTML = tarjetas.map(function (t) {
      return '<div class="es-kpi"><div class="v">' + esc(t[1]) + '</div>' +
        '<div class="l">' + esc(t[0]) + '</div><div class="d">' + t[2] + '</div></div>';
    }).join('');
    el('pf-sub').textContent = m.proyectos + ' proyectos financiados · ' +
      dinero(m.presupuesto) + ' · ' + dinero(m.beneficio_anual) + '/año · base ' +
      b.proyectos + ' proyectos';
  }
  function pintarGuardados() {
    var caja = el('pf-guardados');
    if (!S.pf.guardados.length) {
      caja.innerHTML = '<div class="es-vacio">Todavía no hay escenarios guardados. ' +
        'Simule y guarde un escenario con sus supuestos.</div>';
      actualizarSeleccionPortafolio();
      return;
    }
    caja.innerHTML = S.pf.guardados.map(function (e) {
      var m = e.metricas || {};
      var sel = S.selPortafolio.indexOf(e.id) >= 0;
      var acciones = '';
      if (e.estado === 'borrador') {
        acciones += '<button class="es-btn sm" data-pf-accion="aprobar" data-pf-id="' + esc(e.id) + '">Aprobar</button>';
      }
      if (e.estado === 'aprobado') {
        acciones += '<button class="es-btn sm" data-pf-accion="autorizar" data-pf-id="' + esc(e.id) + '">Autorizar</button>';
      }
      if (e.estado === 'autorizado') {
        acciones += '<button class="es-btn sm" data-pf-accion="promover" data-pf-id="' + esc(e.id) + '">Promover</button>';
      }
      acciones += '<button class="es-btn sm" data-pf-accion="cargar" data-pf-id="' + esc(e.id) + '">Cargar supuestos</button>';
      if (e.estado !== 'promovido') {
        acciones += '<button class="es-btn sm danger" data-pf-accion="eliminar" data-pf-id="' + esc(e.id) + '">Eliminar</button>';
      }
      var historial = e.historial || [];
      return '<article class="es-esc">' +
        '<h4><input type="checkbox" data-pf-check="' + esc(e.id) + '"' + (sel ? ' checked' : '') +
        ' aria-label="Seleccionar ' + esc(e.id) + '"> ' + esc(e.nombre) + ' ' +
        estadoBadge(e.estado) + '</h4>' +
        '<div class="meta">' + esc(e.id) + ' · ' + esc(e.creado || '') +
        (e.version ? ' · versión ' + esc(e.version) : '') +
        (e.promovido_por ? ' · por ' + esc(e.promovido_por) : '') + '</div>' +
        '<div class="es-nota">' + num(m.proyectos, 0) + ' proyectos · ' + dinero(m.presupuesto) +
        ' · ' + dinero(m.beneficio_anual) + '/año · VAN ' + dinero(m.van) + '</div>' +
        (e.comentario ? '<div class="es-nota"><b>Comentario:</b> ' + esc(e.comentario) + '</div>' : '') +
        (historial.length ? '<div class="es-nota"><b>Historial:</b> ' +
          historial.map(function (h) {
            return esc((h.evento || '') + ' ' + (h.fecha || '') + ' ' + (h.actor || ''));
          }).join(' · ') + '</div>' : '') +
        '<div class="acciones">' + acciones + '</div></article>';
    }).join('');
    actualizarSeleccionPortafolio();
  }
  function actualizarSeleccionPortafolio() {
    el('pf-seleccion').textContent = S.selPortafolio.length + ' seleccionados';
    el('pf-comparar').disabled = S.selPortafolio.length < 1;
  }
  function guardarPortafolio() {
    var nombre = el('pf-nombre').value.trim();
    if (!nombre) { aviso('Escriba un nombre para el escenario.', 'err', true); return; }
    var datos = cuerpoPortafolio();
    datos.nombre = nombre;
    datos.comentario = el('pf-comentario').value.trim() || null;
    datos.supuestos = {presupuesto_max: datos.presupuesto_max, capacidad_max: datos.capacidad_max,
      proteger_ejecucion: datos.proteger_ejecucion, incluir_mandatorios: datos.incluir_mandatorios};
    api(API + '/portafolio/escenarios', {method: 'POST', body: datos}).then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo guardar.', 'err', true); return; }
      aviso('Escenario guardado: ' + (r.datos.escenario || {}).id, 'ok');
      el('pf-nombre').value = '';
      el('pf-comentario').value = '';
      cargarPortafolio();
    }).catch(function () { aviso('No se pudo contactar al servidor.', 'err', true); });
  }
  function accionPortafolio(id, accion) {
    if (accion === 'cargar') { cargarSupuestos(id); return; }
    if (accion === 'eliminar') {
      pedirConfirmacion('Eliminar escenario', 'El escenario ' + id + ' saldrá de la lista. ' +
        'La auditoría conserva el registro.').then(function (valores) {
        if (valores === null) return;
        api(API + '/portafolio/escenarios/' + encodeURIComponent(id), {method: 'DELETE'})
          .then(function (r) {
            if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo eliminar.', 'err', true); return; }
            aviso('Escenario eliminado.', 'ok');
            cargarPortafolio();
          }).catch(function () { aviso('No se pudo contactar al servidor.', 'err', true); });
      });
      return;
    }
    var campos = [];
    if (accion === 'autorizar') {
      campos.push({id: 'rol', tipo: 'select', etiqueta: 'Rol que autoriza', valor: 'CPO',
        opciones: [{valor: 'CPO', etiqueta: 'CPO'},
          {valor: 'Comité de Portafolio', etiqueta: 'Comité de Portafolio'},
          {valor: 'Director PLATAFORMA', etiqueta: 'Director PLATAFORMA'}]});
    }
    var titulo = accion === 'promover' ? 'Promover a definitivo' :
      (accion === 'autorizar' ? 'Autorizar escenario' : 'Aprobar escenario');
    var sub = accion === 'promover' ?
      'Crea una versión definitiva del portafolio. Requiere confirmación y comentario.' :
      'La acción queda en el historial y en la cadena de auditoría.';
    pedirComentario(titulo, sub, campos).then(function (valores) {
      if (valores === null) return;
      if (!valores.comentario) { aviso('El comentario es obligatorio.', 'err', true); return; }
      var cuerpo = {comentario: valores.comentario};
      if (accion === 'autorizar') cuerpo.rol = valores.rol;
      if (accion === 'promover') cuerpo.confirmar = true;
      api(API + '/portafolio/escenarios/' + encodeURIComponent(id) + '/' + accion,
        {method: 'POST', body: cuerpo}).then(function (r) {
          if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo completar.', 'err', true); return; }
          aviso('Acción «' + accion + '» registrada' +
            (r.datos.version ? ' · versión ' + r.datos.version : '') + '.', 'ok');
          cargarPortafolio();
        }).catch(function () { aviso('No se pudo contactar al servidor.', 'err', true); });
    });
  }
  function cargarSupuestos(id) {
    var e = null;
    S.pf.guardados.forEach(function (x) { if (x.id === id) e = x; });
    if (!e) return;
    var a = e.asunciones || {};
    el('pf-presupuesto').value = a.presupuesto_max || 4000000000;
    el('pf-capacidad').value = Math.round(a.capacidad_max || 2500);
    el('pf-proteger').checked = a.proteger_ejecucion !== false;
    el('pf-mandatorios').checked = a.incluir_mandatorios !== false;
    el('pf-nombre').value = e.nombre || '';
    el('pf-comentario').value = e.comentario || '';
    simularPortafolio();
    aviso('Supuestos de ' + e.id + ' cargados en el formulario.', 'ok');
  }
  function compararPortafolio() {
    if (!S.selPortafolio.length) { aviso('Seleccione al menos un escenario guardado.', 'err', true); return; }
    api(API + '/portafolio/escenarios/comparar', {method: 'POST',
      body: {escenarios: S.selPortafolio.slice(0, 5)}}).then(function (r) {
      if (!r.datos.ok || !(r.datos.guardados || {}).ok) {
        aviso((r.datos.guardados || {}).error || r.datos.error || 'No se pudo comparar.', 'err', true);
        return;
      }
      S.comparacionPortafolio = r.datos.guardados;
      pintarComparacionPortafolio();
    }).catch(function () { aviso('No se pudo contactar al servidor.', 'err', true); });
  }
  function pintarComparacionPortafolio() {
    var d = S.comparacionPortafolio;
    if (!d) return;
    var ind = d.indicadores || {};
    var columnas = ind.escenarios || [];
    var filas = ind.indicadores || [];
    el('pf-indicadores').innerHTML = '<thead><tr><th scope="col">Indicador</th>' +
      columnas.map(function (c, i) {
        return '<th scope="col" class="num">' + esc(c.nombre || c.id) +
          (i === 0 ? ' <span class="es-badge b-info">base</span>' : '') + '</th>';
      }).join('') + '<th scope="col">Mejor valor</th></tr></thead><tbody>' +
      filas.map(function (f) {
        var invertir = f.direccion === 'menor_mejor';
        return '<tr><td>' + esc(f.etiqueta) +
          '<div class="es-nota">' + esc(f.direccion) + ' · ' + esc(f.unidad) + '</div></td>' +
          (f.valores || []).map(function (v, i) {
            return '<td class="num">' + valor(v.valor, f.unidad) +
              (i > 0 && v.delta_vs_base != null && v.delta_vs_base !== 0 ?
                '<div>' + delta(v.delta_vs_base, f.unidad, invertir) + '</div>' : '') + '</td>';
          }).join('') + '<td>' + (f.mejor ? esc(f.mejor.nombre || f.mejor.id) : '—') + '</td></tr>';
      }).join('') + '</tbody>';
    el('pf-ind-sub').textContent = filas.length + ' indicadores · base ' + (ind.base || '—') +
      ' · deltas contra la base.';

    var proy = d.proyectos || {afectados: [], resumen: {}};
    var afectados = proy.afectados || [];
    el('pf-afectados').innerHTML = '<thead><tr><th scope="col">Proyecto</th><th scope="col" class="num">Presupuesto</th>' +
      columnas.map(function (c) { return '<th scope="col">' + esc(c.nombre || c.id) + '</th>'; }).join('') +
      '<th scope="col">Movimiento</th></tr></thead><tbody>' +
      (afectados.length ? afectados.slice(0, 60).map(function (f) {
        return '<tr><td><b>' + esc(f.nombre || f.id) + '</b>' +
          '<div class="es-nota">' + esc(f.id) + ' · ' + esc(f.estado || '') + '</div></td>' +
          '<td class="num">' + dinero(f.presupuesto) + '</td>' +
          (f.valores || []).map(function (v) {
            return '<td>' + (v.financiado ?
              '<span class="es-punto ok"></span>Financiado' :
              '<span class="es-punto bad"></span>No financiado') +
              (v.motivo ? '<div class="es-nota">' + esc(v.motivo) + '</div>' : '') + '</td>';
          }).join('') +
          '<td>' + (f.sale ? '<span class="es-badge b-bad">Sale</span>' :
            (f.entra ? '<span class="es-badge b-warn">Entra</span>' : '—')) + '</td></tr>';
      }).join('') : '<tr><td colspan="' + (columnas.length + 3) + '" class="es-vacio">' +
        'Ningún proyecto cambia de decisión entre los escenarios seleccionados.</td></tr>') +
      '</tbody>';
    el('pf-afectados-sub').textContent = (proy.resumen || {}).afectados + ' proyectos afectados · ' +
      (proy.resumen || {}).entran + ' entran · ' + (proy.resumen || {}).salen + ' salen';
    el('pf-afectados-card').hidden = false;

    el('pf-trazabilidad').innerHTML = (d.escenarios || []).map(function (e) {
      var t = e.trazabilidad || {};
      return '<div class="tarjeta"><h4>' + esc(e.id) + ' · ' + esc(e.nombre) + '</h4>' +
        '<div class="es-nota">' + estadoBadge(e.estado) + ' · creado ' + esc(e.creado || '') +
        ' · versión ' + esc(t.version || '—') + '</div>' +
        '<div class="es-nota">Supuestos: presupuesto ' +
        dinero(((e.asunciones || {}).presupuesto_max)) + ' · capacidad ' +
        num(((e.asunciones || {}).capacidad_max), 0) + ' FTE-mes</div>' +
        (e.comentario ? '<div class="es-nota"><b>Comentario:</b> ' + esc(e.comentario) + '</div>' : '') +
        ((t.historial || []).length ? '<ol>' + t.historial.map(function (h) {
          return '<li>' + esc(h.fecha || '') + ' · <b>' + esc(h.evento || '') + '</b> · ' +
            esc(h.actor || '') + (h.comentario ? ': ' + esc(h.comentario) : '') + '</li>';
        }).join('') + '</ol>' : '<div class="es-nota">Sin historial.</div>') +
        '</div>';
    }).join('');
    el('pf-traz-card').hidden = false;
  }

  /* --------------------------------------------------- proyectos/actividad */
  function cargarProyectos() {
    return api(API + '/proyectos').then(function (r) {
      S.proyectosCargados = true;
      S.proyectos = (r.datos.proyectos || []);
      var opciones = S.proyectos.map(function (p) {
        return '<option value="' + esc(p.id) + '">' +
          esc(p.codigo ? p.codigo + ' · ' : '') + esc(p.nombre) + '</option>';
      }).join('');
      el('py-a').innerHTML = opciones;
      el('py-b').innerHTML = opciones;
      if (r.datos.activo) el('py-a').value = r.datos.activo;
      var otro = S.proyectos.filter(function (p) { return p.id !== (r.datos.activo); })[0];
      if (otro) el('py-b').value = otro.id;
    }).catch(function () { aviso('No se pudo leer el registro de proyectos.', 'err', true); });
  }
  function compararProyectos() {
    var a = el('py-a').value, b = el('py-b').value;
    if (!a || !b) { aviso('Elija los dos proyectos.', 'err', true); return; }
    if (a === b) { aviso('Elija dos proyectos distintos.', 'err', true); return; }
    var boton = el('py-comparar');
    boton.disabled = true;
    boton.textContent = 'Comparando…';
    api(API + '/proyectos/' + encodeURIComponent(a) + '/comparar/' + encodeURIComponent(b))
      .then(function (r) {
        boton.disabled = false;
        boton.textContent = 'Comparar';
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo comparar.', 'err', true); return; }
        pintarComparacionProyectos(r.datos);
      }).catch(function () {
        boton.disabled = false;
        boton.textContent = 'Comparar';
        aviso('No se pudo contactar al servidor.', 'err', true);
      });
  }
  function pintarComparacionProyectos(d) {
    var a = d.a || {}, b = d.b || {}, del = d.deltas || {};
    var filas = [
      ['Fin del proyecto', a.fin, b.fin, del.fin_dias, 'd', true],
      ['Duración (días)', num(a.duracion_dias, 0), num(b.duracion_dias, 0), del.duracion_dias, 'd', true],
      ['Costo total', dinero(a.costo_total), dinero(b.costo_total), del.costo_total, 'RD$', true],
      ['Actividades', num(a.tareas, 0), num(b.tareas, 0), del.tareas, 'n', false],
      ['Actividades críticas', num(a.criticas, 0), num(b.criticas, 0), del.criticas, 'n', true],
      ['Holgura media (d)', num(a.holgura_media, 1), num(b.holgura_media, 1), del.holgura_media, 'd', false],
      ['Recursos sobreasignados', num(a.recursos_sobreasignados, 0), num(b.recursos_sobreasignados, 0),
        del.recursos_sobreasignados, 'n', true],
      ['SPI', num(a.spi, 2), num(b.spi, 2), del.spi, 'n', false],
      ['CPI', num(a.cpi, 2), num(b.cpi, 2), del.cpi, 'n', false],
      ['EAC', dinero(a.eac), dinero(b.eac), (Number(b.eac) || 0) - (Number(a.eac) || 0), 'RD$', true]
    ];
    el('py-indicadores').innerHTML = '<thead><tr><th scope="col">Indicador</th><th scope="col">' +
      esc(a.codigo || 'Base') + '</th><th scope="col">' + esc(b.codigo || 'Alternativa') +
      '</th><th scope="col">Diferencia</th></tr></thead><tbody>' + filas.map(function (f) {
        return '<tr><td>' + esc(f[0]) + '</td><td>' + esc(f[1]) + '</td><td><b>' + esc(f[2]) +
          '</b></td><td>' + delta(f[3], f[4], f[5]) + '</td></tr>';
      }).join('') + '</tbody>';
    var res = d.resumen || {};
    el('py-titulo').textContent = (a.nombre || 'Base') + '  vs  ' + (b.nombre || 'Alternativa');
    el('py-resumen').textContent = num(res.tareas_comunes, 0) + ' actividades comparables · ' +
      num(res.tareas_distintas, 0) + ' con diferencias · ' + num(res.retrasa, 0) +
      ' se retrasan · ' + num(res.adelanta, 0) + ' se adelantan.';
    el('py-resultado').hidden = false;

    var tareas = d.tareas || [];
    el('py-actividades').innerHTML = '<thead><tr><th scope="col">EDT</th><th scope="col">Actividad</th>' +
      '<th scope="col">Inicio base</th><th scope="col">Inicio alt.</th><th scope="col">Δ inicio</th><th scope="col">Fin base</th>' +
      '<th scope="col">Fin alt.</th><th scope="col">Δ fin</th><th scope="col" class="num">Δ costo</th></tr></thead><tbody>' +
      (tareas.length ? tareas.slice(0, 120).map(function (t) {
        return '<tr><td class="col-id">' + esc(t.wbs) + '</td><td>' + esc(t.nombre) + '</td>' +
          '<td>' + esc(t.inicio_a) + '</td><td>' + esc(t.inicio_b) + '</td>' +
          '<td>' + delta(t.delta_inicio, 'd', true) + '</td>' +
          '<td>' + esc(t.fin_a) + '</td><td>' + esc(t.fin_b) + '</td>' +
          '<td>' + delta(t.delta_fin, 'd', true) + '</td>' +
          '<td class="num">' + delta(t.delta_costo, 'RD$', true) + '</td></tr>';
      }).join('') : '<tr><td colspan="9" class="es-vacio">Sin diferencias por actividad.</td></tr>') +
      '</tbody>';
    el('py-act-sub').textContent = tareas.length + ' actividades con diferencias' +
      (tareas.length > 120 ? ' (se muestran 120)' : '');
    el('py-resultado-act').hidden = false;
  }

  /* ------------------------------------------------------------ arranque */
  function iniciar() {
    initTabs();
    el('et-crear').addEventListener('click', crearEscenarioEstrategia);
    el('et-comparar').addEventListener('click', compararEstrategia);
    el('et-solo-afectadas').addEventListener('change', pintarActividadesEstrategia);
    el('pf-simular').addEventListener('click', simularPortafolio);
    el('pf-guardar').addEventListener('click', guardarPortafolio);
    el('pf-comparar').addEventListener('click', compararPortafolio);
    el('py-comparar').addEventListener('click', compararProyectos);
    document.addEventListener('change', function (ev) {
      var objetivo = ev.target;
      if (objetivo.hasAttribute && objetivo.hasAttribute('data-et-check')) {
        var id = Number(objetivo.getAttribute('data-et-check'));
        if (objetivo.checked) {
          if (S.selEstrategia.length >= 3) {
            objetivo.checked = false;
            aviso('Puede comparar hasta 3 escenarios estratégicos.', 'err', true);
            return;
          }
          if (S.selEstrategia.indexOf(id) < 0) S.selEstrategia.push(id);
        } else {
          S.selEstrategia = S.selEstrategia.filter(function (x) { return x !== id; });
        }
        actualizarSeleccionEstrategia();
      }
      if (objetivo.hasAttribute && objetivo.hasAttribute('data-pf-check')) {
        var pid = objetivo.getAttribute('data-pf-check');
        if (objetivo.checked) {
          if (S.selPortafolio.length >= 5) {
            objetivo.checked = false;
            aviso('Puede comparar hasta 5 escenarios de portafolio.', 'err', true);
            return;
          }
          if (S.selPortafolio.indexOf(pid) < 0) S.selPortafolio.push(pid);
        } else {
          S.selPortafolio = S.selPortafolio.filter(function (x) { return x !== pid; });
        }
        actualizarSeleccionPortafolio();
      }
    });
    document.addEventListener('click', function (ev) {
      var boton = ev.target.closest('button[data-et-id],button[data-et-accion],' +
        'button[data-pf-accion],button[data-pf-id]');
      if (!boton) return;
      if (boton.hasAttribute('data-et-id')) {
        accionEscenarioEstrategia(Number(boton.getAttribute('data-et-id')),
          boton.getAttribute('data-et-accion'));
      } else if (boton.hasAttribute('data-pf-id')) {
        accionPortafolio(boton.getAttribute('data-pf-id'),
          boton.getAttribute('data-pf-accion'));
      }
    });
    cargarPortafolio();
    cargarEscenariosEstrategia();
    cargarProyectos();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
