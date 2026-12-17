/* V6.1 · ARQ-07: extraído de gestion_estrategia (bloque inline) */

(function () {
  'use strict';
  var API = '/api/estrategia';
  var S = { datos: null, periodo: null, reporte: null, seleccion: [], vistaSens: 'presupuesto',
            mapa: null };
  var $ = function (id) { return document.getElementById(id); };

  function esc(v) { return window.esc(v); }
  function num(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return n.toLocaleString('es-DO', {minimumFractionDigits: d || 0, maximumFractionDigits: d || 0});
  }
  function pct(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return n.toLocaleString('es-DO', {minimumFractionDigits: d == null ? 1 : d,
      maximumFractionDigits: d == null ? 1 : d}) + ' %';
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
  function valor(v, unidad) {
    if (v == null) return '—';
    if (unidad === 'RD$' || unidad === 'RD$/año') return dinero(v);
    if (unidad === '%') return pct(v);
    return num(v, 1);
  }
  function aviso(texto, tipo, fijo) {
    var caja = $('b2-aviso');
    if (!texto) { caja.hidden = true; caja.textContent = ''; return; }
    caja.hidden = false;
    caja.className = 'b2-aviso' + (tipo ? ' ' + tipo : '');
    caja.textContent = texto;
    clearTimeout(aviso._t);
    if (!fijo) aviso._t = setTimeout(function () { aviso(''); }, 8000);
  }
  function chip(etiqueta, valor) {
    return '<span class="b2-chip">' + esc(etiqueta) + ' <b>' + esc(valor) + '</b></span>';
  }
  function pill(estado) {
    var mapa = {cumplido: 'p-ok', parcial: 'p-warn', pendiente: 'p-bad',
      completo: 'p-ok', sin_kpi: 'p-warn', sin_proyecto: 'p-bad'};
    return '<span class="b2-pill ' + (mapa[estado] || 'p-info') + '">' + esc(estado || '—') + '</span>';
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
          location.href = '/login.html?next=gestion%2Festrategia';
          throw new Error('sin_sesion');
        }
        return {estado: r.status, datos: d};
      });
    });
  }

  /* --------------------------------------------------------------- pestañas */
  function activarTab(clave) {
    var botones = document.querySelectorAll('.b2-tab');
    for (var i = 0; i < botones.length; i++) {
      var b = botones[i];
      var on = b.getAttribute('data-tab') === clave;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      var panel = $(b.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    }
    if (clave === 'reporte' && !S.reporte) { /* espera al botón */ }
    if (clave === 'mio' && !S.mio) cargarMio();
  }
  document.querySelector('.b2-tabs').addEventListener('click', function (ev) {
    var b = ev.target.closest('.b2-tab');
    if (b) activarTab(b.getAttribute('data-tab'));
  });
  document.querySelector('.b2-tabs').addEventListener('keydown', function (ev) {
    var actual = ev.target.closest('.b2-tab');
    if (!actual) return;
    var botones = Array.prototype.slice.call(document.querySelectorAll('.b2-tab'));
    var indice = botones.indexOf(actual);
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      ev.preventDefault();
      var siguiente = (indice + (ev.key === 'ArrowRight' ? 1 : -1) + botones.length) % botones.length;
      botones[siguiente].focus();
      activarTab(botones[siguiente].getAttribute('data-tab'));
    } else if (ev.key === 'Home' || ev.key === 'End') {
      ev.preventDefault();
      var destino = ev.key === 'Home' ? 0 : botones.length - 1;
      botones[destino].focus();
      activarTab(botones[destino].getAttribute('data-tab'));
    }
  });

  /* ------------------------------------------------------------- carga base */
  function cargarEstrategia(periodo) {
    var ruta = API + (periodo ? '?periodo=' + encodeURIComponent(periodo) : '');
    return api(ruta).then(function (r) {
      if (r.estado !== 200 || !r.datos.ok) {
        aviso('No se pudo cargar el plan estratégico: ' +
              (r.datos.mensaje || r.datos.error || r.estado), true, true);
        return;
      }
      S.datos = r.datos;
      S.periodo = r.datos.periodo;
      pintarPeriodos();
      pintarCabecera();
      pintarKpis();
      pintarRequisitos();
      pintarTrazabilidad();
      pintarAlineacion();
      pintarProyeccion();
      pintarEscenarios();
      if (window.APP_MAPA) APP_MAPA.render(S.datos);
      aviso('');
    });
  }

  function pintarPeriodos() {
    var sel = $('b2-periodo');
    var periodos = S.datos.periodos || [];
    sel.innerHTML = periodos.map(function (p) {
      return '<option value="' + esc(p.periodo) + '"' +
        (p.periodo === S.periodo ? ' selected' : '') + '>' + esc(p.periodo) +
        ' · ' + esc(p.nombre || '') + '</option>';
    }).join('');
  }

  function pintarCabecera() {
    var resumen = S.datos.resumen || {};
    $('b2-estado').textContent = 'Periodo ' + (S.periodo || '—') +
      ' · ' + (resumen.version_vigente ? ('versión ' + resumen.version_vigente) : 'borrador');
    $('b2-sub').innerHTML = 'Periodo <b>' + esc(S.periodo || '—') + '</b> · ' +
      (S.datos.plan && S.datos.plan.nombre ? esc(S.datos.plan.nombre) : '') +
      '. Los requisitos del plan, la trazabilidad objetivo→proyecto, la alineación, la ' +
      'proyección, los escenarios y el reporte. ';
  }

  function pintarKpis() {
    var r = S.datos.resumen || {};
    var req = ((S.datos.b2 || {}).requisitos || {});
    var traza = (((S.datos.b2 || {}).trazabilidad || {}).resumen || {});
    var escenariosB2 = ((S.datos.b2 || {}).escenarios || {});
    var version = r.version_vigente ? 'vigente' : 'sin versión';
    var kpis = [
      {v: num(req.cumplidos, 0) + '/' + num(req.total, 0), l: 'Requisitos cumplidos',
       d: num(req.parciales, 0) + ' parciales · ' + num(req.pendientes, 0) + ' pendientes'},
      {v: pct(traza.cobertura_pct, 1), l: 'Cobertura de trazabilidad',
       d: num(traza.proyectos_vinculados, 0) + ' de ' + num(traza.proyectos_totales, 0) +
          ' proyectos vinculados'},
      {v: num(traza.objetivos, 0), l: 'Objetivos estratégicos',
       d: num(traza.objetivos_con_proyectos, 0) + ' con proyectos'},
      {v: num(traza.cadenas, 0), l: 'Vínculos objetivo–proyecto',
       d: (r.requiere_vinculo_sin_vinculo ? num(r.requiere_vinculo_sin_vinculo, 0) +
          ' brecha(s) RF-10' : 'vínculo obligatorio cumplido')},
      {v: num(escenariosB2.total, 0), l: 'Escenarios estratégicos',
       d: 'sensibilidad de ' + num((((S.datos.b2 || {}).sensibilidad || {}).resumen || {}).filas, 0) + ' filas'},
      {v: escenariosB2.vigentes ? num(escenariosB2.vigentes, 0) : version, l: 'Versión del plan',
       d: version === 'vigente' ? 'aprobada y trazada' : 'sin versión promovida'}
    ];
    $('b2-kpis').innerHTML = kpis.map(function (k) {
      return '<div class="b2-kpi"><div class="v">' + esc(k.v) + '</div>' +
        '<div class="l">' + esc(k.l) + '</div><div class="d">' + esc(k.d) + '</div></div>';
    }).join('');
  }

  function pintarRequisitos() {
    var req = ((S.datos.b2 || {}).requisitos || {});
    var filas = req.filas || [];
    $('b2-req-resumen').innerHTML = chip('Total', req.total || 36) +
      chip('Cumplidos', req.cumplidos) + chip('Parciales', req.parciales) +
      chip('Pendientes', req.pendientes) + chip('Cobertura ponderada', pct(req.cobertura_pct, 1));
    $('b2-req-criterio').textContent = req.criterio || '';
    pintarRequisitosFiltrados();
    $('b2-req-filtro').onchange = pintarRequisitosFiltrados;
  }
  function pintarRequisitosFiltrados() {
    var req = ((S.datos.b2 || {}).requisitos || {});
    var filtro = $('b2-req-filtro').value;
    var filas = (req.filas || []).filter(function (f) { return !filtro || f.estado === filtro; });
    $('b2-req-tabla').querySelector('tbody').innerHTML = filas.map(function (f) {
      return '<tr><td class="cod">' + esc(f.id) + '</td><td>' + esc(f.requisito) + '</td>' +
        '<td>' + pill(f.estado) + '</td><td>' + esc(f.hallazgo || '—') + '</td>' +
        '<td>' + esc(f.evidencia) + '</td></tr>';
    }).join('') || '<tr><td colspan="5" class="b2-vacio">Sin requisitos con ese estado.</td></tr>';
  }

  function pintarTrazabilidad() {
    var b2 = S.datos.b2 || {};
    var traza = b2.trazabilidad || {};
    var resumen = traza.resumen || {};
    $('b2-traza-criterio').textContent = traza.criterio || '';
    $('b2-traza-resumen').innerHTML =
      chip('Objetivos con proyectos', num(resumen.objetivos_con_proyectos, 0) + '/' +
           num(resumen.objetivos, 0)) +
      chip('Vínculos', resumen.cadenas) +
      chip('Proyectos vinculados', num(resumen.proyectos_vinculados, 0) + '/' +
           num(resumen.proyectos_totales, 0)) +
      chip('Presupuesto vinculado', dinero(resumen.presupuesto_vinculado)) +
      chip('FTE-mes', num(resumen.fte_mes_vinculado, 1)) +
      chip('RF-10', resumen.cumple_vinculo_obligatorio ? 'cumple' : 'brecha');
    $('b2-traza-tabla').querySelector('tbody').innerHTML = (traza.filas || []).map(function (f) {
      return '<tr><td><span class="cod">' + esc(f.codigo) + '</span><br>' +
        esc(f.nombre) + '</td><td>' + esc(f.tipo) + '</td><td>' + esc(f.perspectiva) + '</td>' +
        '<td>' + esc(f.estado) + '</td>' +
        '<td>' + pill(f.estado_vinculo) + '</td><td class="num">' + num(f.kpis, 0) + '</td>' +
        '<td class="num">' + num(f.num_proyectos, 0) + '</td>' +
        '<td class="num">' + dinero(f.presupuesto) + '</td>' +
        '<td class="num">' + num(f.fte_mes, 1) + '</td>' +
        '<td class="num">' + num(f.score, 2) + '</td>' +
        '<td class="num">' + dinero(f.aporte_esperado) + '</td>' +
        '<td>' + esc(f.dueno || '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="12" class="b2-vacio">Sin objetivos en el periodo.</td></tr>';
    $('b2-cadenas').querySelector('tbody').innerHTML = (traza.cadenas || []).map(function (c) {
      return '<tr><td class="cod">' + esc(c.objetivo) + '</td>' +
        '<td class="cod">' + esc(c.proyecto) + '</td><td>' + esc(c.proyecto_nombre) + '</td>' +
        '<td>' + esc(c.rol) + '</td><td class="num">' + num(c.peso_alineacion, 2) + '</td>' +
        '<td class="num">' + dinero(c.aporte_esperado) + '</td>' +
        '<td class="num">' + dinero(c.presupuesto) + '</td>' +
        '<td class="num">' + num(c.fte_mes, 1) + '</td><td>' + esc(c.banda || '—') + '</td>' +
        '<td>' + esc(c.decision || '—') + '</td><td class="num">' + num(c.score, 2) + '</td></tr>';
    }).join('') || '<tr><td colspan="11" class="b2-vacio">Sin vínculos objetivo–proyecto.</td></tr>';
    var sinVinculo = traza.sin_vinculo || [];
    if (!sinVinculo.length) {
      $('b2-sin-vinculo').innerHTML = '<div class="b2-vacio">Todos los proyectos del maestro ' +
        'tienen al menos un objetivo vinculado en este periodo.</div>';
    } else {
      $('b2-sin-vinculo').innerHTML = '<div class="b2-scroll" tabindex="0"><table class="b2-tabla">' +
        '<thead><tr><th>Proyecto</th><th>Nombre</th><th>Categoría</th><th>Banda</th>' +
        '<th>Decisión</th><th>¿Exige vínculo?</th><th class="num">Presupuesto</th></tr></thead><tbody>' +
        sinVinculo.map(function (p) {
          return '<tr><td class="cod">' + esc(p.proyecto) + '</td><td>' + esc(p.nombre) + '</td>' +
            '<td>' + esc(p.categoria) + '</td><td>' + esc(p.banda) + '</td>' +
            '<td>' + esc(p.decision) + '</td>' +
            '<td>' + (p.requiere_vinculo ? pill('pendiente') : pill('parcial')) + '</td>' +
            '<td class="num">' + dinero(p.presupuesto) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
  }

  function pintarAlineacion() {
    var tablero = ((S.datos.b2 || {}).tablero || {});
    var totales = tablero.totales || {};
    $('b2-tablero-totales').innerHTML =
      chip('Objetivos', num(totales.objetivos, 0)) + chip('KPI', num(totales.kpis, 0)) +
      chip('Proyectos', num(totales.proyectos, 0)) +
      chip('Presupuesto', dinero(totales.presupuesto)) +
      chip('FTE-mes', num(totales.fte_mes, 1)) +
      chip('Score promedio', num(totales.score, 2)) +
      chip('Beneficios', num(totales.beneficios, 0)) +
      chip('Riesgos', num(totales.riesgos, 0));
    $('b2-persp').querySelector('tbody').innerHTML =
      (tablero.por_perspectiva || []).map(function (p) {
        return '<tr><td class="cod">' + esc(p.clave) + '<br>' + esc(p.nombre) + '</td>' +
          '<td class="num">' + num(p.peso, 3) + '</td><td class="num">' + num(p.objetivos, 0) + '</td>' +
          '<td class="num">' + num(p.kpis, 0) + '</td><td class="num">' + num(p.proyectos, 0) + '</td>' +
          '<td class="num">' + dinero(p.presupuesto) + '</td>' +
          '<td class="num">' + num(p.fte_mes, 1) + '</td>' +
          '<td class="num">' + num(p.score, 2) + '</td>' +
          '<td class="num">' + pct(p.avance, 1) + '</td>' +
          '<td class="num">' + pct(p.cobertura_pct, 1) + '</td></tr>';
      }).join('') || '<tr><td colspan="10" class="b2-vacio">Sin perspectivas.</td></tr>';
    $('b2-categoria').querySelector('tbody').innerHTML =
      (tablero.por_categoria || []).map(function (c) {
        return '<tr><td>' + esc(c.categoria) + '</td><td class="num">' + num(c.proyectos, 0) + '</td>' +
          '<td class="num">' + num(c.objetivos, 0) + '</td>' +
          '<td class="num">' + dinero(c.presupuesto) + '</td>' +
          '<td class="num">' + num(c.fte_mes, 1) + '</td>' +
          '<td class="num">' + num(c.score, 2) + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="b2-vacio">Sin categorías.</td></tr>';
  }

  function pintarProyeccion() {
    var proy = ((S.datos.b2 || {}).proyeccion || {});
    var resumen = proy.resumen || {};
    $('b2-proy-criterio').textContent = proy.criterio || '';
    $('b2-proy-resumen').innerHTML =
      chip('KPI', resumen.kpis) + chip('Con serie', resumen.con_serie) +
      chip('Mejoran', resumen.mejoran) + chip('Empeoran', resumen.empeoran) +
      chip('Estables', resumen.estables) + chip('Leading', resumen.leading) +
      chip('Lagging', resumen.lagging);
    $('b2-proy-tabla').querySelector('tbody').innerHTML = (proy.kpis || []).map(function (k) {
      var p = k.proyeccion || {};
      var tendencia = p.tendencia === 'mejora' ? pill('completo') :
        (p.tendencia === 'empeora' ? pill('pendiente') : pill('parcial'));
      var confianza = p.confianza === 'alta' ? pill('completo') :
        (p.confianza === 'media' ? pill('parcial') : pill('sin_proyecto'));
      return '<tr><td><span class="cod">' + esc(k.codigo) + '</span><br>' + esc(k.nombre) + '</td>' +
        '<td class="cod">' + esc(k.objetivo) + '</td><td>' + esc(k.tipo_indicador) + '</td>' +
        '<td class="num">' + valor(k.linea_base, k.unidad) + '</td>' +
        '<td class="num">' + valor(k.meta, k.unidad) + '</td>' +
        '<td class="num">' + valor(k.actual, k.unidad) + '</td>' +
        '<td class="num">' + (p.disponible ? valor(p.proyectado, k.unidad) : '—') + '</td>' +
        '<td class="num">' + (p.disponible ? pct(p.pct_proyectado, 1) : '—') + '</td>' +
        '<td>' + tendencia + '</td><td>' + confianza + '</td>' +
        '<td class="num">' + num(k.serie, 0) + '</td>' +
        '<td>' + esc(p.mes_corte || k.fecha_corte || '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="12" class="b2-vacio">Sin KPI.</td></tr>';
  }

  function pintarEscenarios() {
    var escenarios = ((S.datos.b2 || {}).escenarios || {});
    var filas = escenarios.filas || [];
    $('b2-esc-resumen').innerHTML = chip('Escenarios persistidos', escenarios.total || 0) +
      chip('Vigentes', escenarios.vigentes || 0) +
      chip('Criterio', 'simulación no vinculante');
    if (!filas.length) {
      $('b2-esc-listado').innerHTML = '<div class="b2-vacio">No hay escenarios estratégicos ' +
        'persistidos en este periodo. La capacidad de alta y comparación está disponible en la ' +
        '<a href="escenarios.html">página de escenarios comparables</a>; los escenarios creados ' +
        'aparecerán aquí sin modificar el plan.</div>';
    } else {
      $('b2-esc-listado').innerHTML = '<div class="b2-scroll" tabindex="0"><table class="b2-tabla">' +
        '<thead><tr><th>Sel.</th><th>Código</th><th>Escenario</th><th>Estado</th>' +
        '<th class="num">Recorte</th><th class="num">Presupuesto escenario</th>' +
        '<th class="num">Aporte perdido</th><th>Versión</th><th>Comentario</th></tr></thead><tbody>' +
        filas.map(function (e) {
          var ind = e.indicadores || {};
          return '<tr><td><input type="checkbox" data-esc-id="' + esc(e.id) +
            '" aria-label="Seleccionar escenario ' + esc(e.nombre) + '"></td>' +
            '<td class="cod">' + esc(e.codigo) + '</td><td>' + esc(e.nombre) + '</td>' +
            '<td>' + esc(e.estado) + '</td><td class="num">' + pct(ind.recorte_pct, 1) + '</td>' +
            '<td class="num">' + dinero(ind.presupuesto_escenario) + '</td>' +
            '<td class="num">' + dinero(ind.aporte_perdido) + '</td>' +
            '<td>' + esc(e.version_estado || '—') + '</td>' +
            '<td>' + esc(e.comentario || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      var checks = document.querySelectorAll('#b2-esc-listado input[data-esc-id]');
      for (var i = 0; i < checks.length; i++) {
        checks[i].addEventListener('change', actualizarSeleccionEscenarios);
      }
    }
    pintarSensibilidad();
    actualizarSeleccionEscenarios();
    $('b2-sens-vista').onchange = function () {
      S.vistaSens = $('b2-sens-vista').value;
      pintarSensibilidad();
    };
    $('b2-esc-comparar').onclick = compararEscenarios;
    $('b2-esc-comparar').disabled = true;
  }

  function actualizarSeleccionEscenarios() {
    var checks = document.querySelectorAll('#b2-esc-listado input[data-esc-id]:checked');
    S.seleccion = Array.prototype.slice.call(checks).map(function (c) {
      return Number(c.getAttribute('data-esc-id'));
    });
    if (S.seleccion.length > 3) {
      checks[3].checked = false;
      S.seleccion = S.seleccion.slice(0, 3);
      aviso('Solo se pueden comparar 3 escenarios a la vez.', false);
    }
    var boton = $('b2-esc-comparar');
    boton.disabled = S.seleccion.length === 0;
    boton.textContent = 'Comparar seleccionados (' + S.seleccion.length + ')';
  }

  function compararEscenarios() {
    if (!S.seleccion.length) return;
    api(API + '/escenarios/comparar?ids=' + S.seleccion.join(','))
      .then(function (r) {
        if (!r.datos.ok) { aviso('No se pudo comparar: ' + (r.datos.mensaje || ''), true); return; }
        S.comparacion = r.datos;
        pintarComparacionEscenarios();
      });
  }

  function pintarComparacionEscenarios() {
    var d = S.comparacion || {};
    var ind = d.indicadores || {};
    var filas = ind.indicadores || [];
    if (!filas.length) {
      $('b2-esc-comparacion').innerHTML = '<div class="b2-vacio">La comparación no devolvió ' +
        'indicadores.</div>';
      return;
    }
    var cab = '<tr><th>Indicador</th><th>Dirección</th>' + (ind.escenarios || []).map(function (e) {
      return '<th class="num">' + esc(e.codigo) + '</th>';
    }).join('') + '<th>Mejor valor</th></tr>';
    var cuerpo = filas.map(function (f) {
      return '<tr><td>' + esc(f.etiqueta) + '</td><td>' + esc(f.direccion) + '</td>' +
        (f.valores || []).map(function (v) {
          return '<td class="num">' + valor(v.valor, f.unidad) + '</td>';
        }).join('') +
        '<td>' + esc((f.mejor || {}).nombre || '—') + '</td></tr>';
    }).join('');
    var actividades = (d.actividades || {}).resumen || {};
    $('b2-esc-comparacion').innerHTML =
      '<div class="b2-seccion-titulo">Comparación por indicador</div>' +
      '<div class="b2-scroll" tabindex="0"><table class="b2-tabla"><thead>' + cab +
      '</thead><tbody>' + cuerpo + '</tbody></table></div>' +
      '<div class="b2-chips" style="margin-top:10px">' +
      chip('Actividades comparadas', actividades.actividades || 0) +
      chip('Afectadas', actividades.afectadas || 0) +
      chip('Aporte no cubierto', dinero(actividades.aporte_perdido)) + '</div>' +
      '<p class="b2-nota">' + esc(d.criterio || '') + '</p>';
  }

  function pintarSensibilidad() {
    var sens = ((S.datos.b2 || {}).sensibilidad || {});
    var filas = sens.filas || [];
    var vista = S.vistaSens || 'presupuesto';
    var recortes = [], focos = [];
    filas.forEach(function (f) {
      if (recortes.indexOf(f.recorte_pct) === -1) recortes.push(f.recorte_pct);
      if (focos.indexOf(f.foco) === -1) focos.push(f.foco);
    });
    recortes.sort(function (a, b) { return a - b; });
    var nombres = {};
    filas.forEach(function (f) { nombres[f.foco] = f.foco_nombre; });
    var cab = '<tr><th>Recorte</th>' + focos.map(function (foco) {
      return '<th class="num">' + esc(foco ? ('Foco ' + foco) : 'Sin foco') + '</th>';
    }).join('') + '</tr>';
    var cuerpo = recortes.map(function (recorte) {
      return '<tr><td class="cod">' + pct(recorte, 0) + '</td>' + focos.map(function (foco) {
        var fila = filas.filter(function (f) {
          return f.recorte_pct === recorte && f.foco === foco;
        })[0];
        if (!fila) return '<td class="num">—</td>';
        var texto = vista === 'cobertura_objetivos_pct' ? pct(fila[vista], 1) :
          (vista === 'aporte_perdido' ? dinero(fila[vista]) : dinero(fila[vista]));
        return '<td class="num">' + texto + '</td>';
      }).join('') + '</tr>';
    }).join('');
    var tabla = $('b2-sens-tabla');
    tabla.querySelector('thead').innerHTML = cab;
    tabla.querySelector('tbody').innerHTML = cuerpo ||
      '<tr><td colspan="' + (focos.length + 1) + '" class="b2-vacio">Sin sensibilidad.</td></tr>';
    $('b2-sens-criterio').textContent = sens.criterio || '';
  }

  /* ----------------------------------------------------------- mi objetivo */
  function cargarMio() {
    api(API + '/mis-objetivos' + (S.periodo ? '?periodo=' + encodeURIComponent(S.periodo) : ''))
      .then(function (r) {
        if (!r.datos.ok) {
          $('b2-mio-tabla').innerHTML = '<div class="b2-vacio">No se pudo cargar la vista: ' +
            esc(r.datos.mensaje || r.datos.error || '') + '</div>';
          return;
        }
        S.mio = r.datos;
        var resumen = r.datos.resumen || {};
        $('b2-mio-sub').innerHTML = 'Usuario <b>' + esc(r.datos.usuario) + '</b>: objetivos cuyo ' +
          'dueño-usuario es el de la sesión (RF-24).';
        $('b2-mio-resumen').innerHTML = chip('Objetivos', resumen.objetivos || 0) +
          chip('Con KPI', resumen.con_kpi || 0) + chip('Con proyectos', resumen.con_proyectos || 0) +
          chip('Con alertas', resumen.con_alertas || 0) +
          chip('Avance promedio', pct(resumen.avance_promedio, 1));
        var filas = r.datos.objetivos || [];
        if (!filas.length) {
          $('b2-mio-tabla').innerHTML = '<div class="b2-vacio">No tiene objetivos asignados en ' +
            'este periodo. La asignación se hace con el campo «dueño-usuario» del objetivo.</div>';
          return;
        }
        $('b2-mio-tabla').innerHTML = '<div class="b2-scroll" tabindex="0"><table class="b2-tabla">' +
          '<thead><tr><th>Objetivo</th><th>Perspectiva</th><th>Estado</th>' +
          '<th class="num">Avance</th><th class="num">KPI</th><th class="num">Proyectos</th>' +
          '<th class="num">Proyectados</th><th>Alertas</th></tr></thead><tbody>' +
          filas.map(function (o) {
            var proy = o.proyeccion_resumen || {};
            var alertas = (o.alertas || []).map(function (a) { return a.mensaje; });
            return '<tr><td><span class="cod">' + esc(o.codigo) + '</span><br>' + esc(o.nombre) +
              '</td><td>' + esc(o.perspectiva) + '</td><td>' + esc(o.estado) + '</td>' +
              '<td class="num">' + pct(o.avance, 1) + '</td>' +
              '<td class="num">' + num((o.kpis || []).length, 0) + '</td>' +
              '<td class="num">' + num((o.iniciativas || []).length, 0) + '</td>' +
              '<td class="num">' + num(proy.proyectados, 0) + '</td>' +
              '<td>' + esc(alertas.join(' | ') || 'sin alertas') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      });
  }

  /* --------------------------------------------------------------- reporte */
  function generarReporte() {
    var boton = $('b2-rep-generar');
    boton.disabled = true;
    boton.textContent = 'Generando…';
    api(API + '/reporte' + (S.periodo ? '?periodo=' + encodeURIComponent(S.periodo) : ''))
      .then(function (r) {
        boton.disabled = false;
        boton.textContent = 'Regenerar reporte';
        if (!r.datos.ok) {
          aviso('No se pudo generar el reporte: ' + (r.datos.mensaje || ''), true, true);
          return;
        }
        S.reporte = r.datos;
        pintarReporte(r.datos);
      }, function (e) {
        boton.disabled = false;
        boton.textContent = 'Generar reporte';
        aviso('No se pudo generar el reporte: ' + e.message, true);
      });
  }

  function pintarReporte(d) {
    var ev = d.evidencia || {};
    var resumen = d.resumen || {};
    var tablero = d.tablero || {};
    var traza = (d.trazabilidad || {}).resumen || {};
    var explicaciones = (d.explicaciones || {}).explicaciones || [];
    var req = d.requisitos || {};
    var html = '<div class="b2-reporte-meta">' +
      '<b>Periodo:</b> ' + esc(d.periodo) +
      ' · <b>Fecha de corte:</b> ' + esc(d.fecha_corte || '—') +
      ' · <b>Generado:</b> ' + esc(d.generado) +
      ' · <b>Actor:</b> ' + esc(d.actor) +
      ' · <b>Versión vigente:</b> ' + esc(d.version_vigente || 'sin versión') +
      ' · <b>Firma/WORM:</b> ' + (d.version_firmada ? 'firmada (adaptador)' : 'sin firmar') + '<br>' +
      '<b>Evidencia SHA-256:</b> <span class="b2-hash" id="b2-rep-evidencia">' +
      esc(ev.sha256 || '') + '</span></div>';
    html += '<div class="b2-chips">' +
      chip('Requisitos', (req.cumplidos || 0) + '/' + (req.total || 36) + ' cumplidos') +
      chip('Parciales', req.parciales || 0) + chip('Pendientes', req.pendientes || 0) +
      chip('Trazabilidad', pct(traza.cobertura_pct, 1)) +
      chip('Proyectos sin vínculo', traza.proyectos_sin_vinculo || 0) +
      chip('Avance del plan', pct(resumen.avance, 1)) +
      chip('Alertas', resumen.alertas || 0) + '</div>';
    html += '<div class="b2-seccion-titulo">Resumen del plan</div><div class="b2-chips">' +
      chip('Objetivos', resumen.objetivos || 0) + chip('KPI', resumen.kpis || 0) +
      chip('Iniciativas', resumen.iniciativas || 0) + chip('Proyectos', resumen.proyectos || 0) +
      chip('Presupuesto', dinero(resumen.presupuesto)) +
      chip('Aporte esperado', dinero(resumen.aporte_esperado)) +
      chip('Alineación', num(resumen.alineacion, 2) + '/5') + '</div>';
    html += '<div class="b2-seccion-titulo">Alineación por perspectiva</div>' +
      '<div class="b2-scroll" tabindex="0"><table class="b2-tabla"><thead><tr><th>Perspectiva</th>' +
      '<th class="num">Objetivos</th><th class="num">Proyectos</th><th class="num">Presupuesto</th>' +
      '<th class="num">FTE-mes</th><th class="num">Score</th><th class="num">Avance</th></tr></thead><tbody>' +
      (tablero.por_perspectiva || []).map(function (p) {
        return '<tr><td>' + esc(p.clave) + ' · ' + esc(p.nombre) + '</td>' +
          '<td class="num">' + num(p.objetivos, 0) + '</td>' +
          '<td class="num">' + num(p.proyectos, 0) + '</td>' +
          '<td class="num">' + dinero(p.presupuesto) + '</td>' +
          '<td class="num">' + num(p.fte_mes, 1) + '</td>' +
          '<td class="num">' + num(p.score, 2) + '</td>' +
          '<td class="num">' + pct(p.avance, 1) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    html += '<div class="b2-seccion-titulo">Desviaciones explicadas</div>' +
      (explicaciones.length ? '<div class="b2-scroll" tabindex="0"><table class="b2-tabla"><thead><tr>' +
        '<th>Referencia</th><th>Objetivo</th><th>Severidad</th><th>Causa</th><th>Recomendación</th>' +
        '</tr></thead><tbody>' + explicaciones.map(function (e) {
          return '<tr><td class="cod">' + esc(e.referencia) + '</td><td>' + esc(e.objetivo) +
            '</td><td>' + esc(e.severidad) + '</td><td>' + esc(e.causa) + '</td>' +
            '<td>' + esc(e.recomendacion) + '</td></tr>';
        }).join('') + '</tbody></table></div>' :
        '<div class="b2-vacio">Sin desviaciones que explicar.</div>');
    html += '<p class="b2-nota">' + esc(d.criterio || '') + '</p>';
    $('b2-rep-contenido').innerHTML = html;
    var csv = 'data:text/csv;charset=utf-8,' + encodeURIComponent(d.csv || '');
    var json = 'data:application/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(d, null, 2));
    var enlaceCsv = $('b2-rep-csv');
    enlaceCsv.href = csv;
    enlaceCsv.download = d.csv_nombre || 'reporte_estrategia.csv';
    enlaceCsv.hidden = false;
    var enlaceJson = $('b2-rep-json');
    enlaceJson.href = json;
    enlaceJson.download = (d.csv_nombre || 'reporte_estrategia.json').replace('.csv', '.json');
    enlaceJson.hidden = false;
    $('b2-rep-imprimir').hidden = false;
  }

  function imprimirReporte() {
    if (!S.reporte) return;
    var contenedor = $('b2-rep-contenido');
    var w = window.open('', '_blank');
    if (!w) { aviso('El navegador bloqueó la ventana de impresión.', true); return; }
    w.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8">' +
      '<title>Reporte ejecutivo · ' + esc(S.periodo) + '</title>' +
      '<style>body{font-family:"Segoe UI",Arial,sans-serif;margin:26px;color:#0f172a}' +
      'h2{color:#003A70;font-size:16px}table{border-collapse:collapse;width:100%;font-size:11px}' +
      'th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#eff6ff}' +
      '.b2-chip{display:inline-block;border:1px solid #cbd5e1;border-radius:999px;padding:2px 8px;' +
      'margin:2px;font-size:11px}.b2-scroll{max-height:none;overflow:visible}' +
      '.b2-seccion-titulo{font-weight:800;color:#003A70;margin:16px 0 6px;font-size:13px}' +
      '.b2-vacio{color:#5b6b80}</style></head><body>' +
      '<h2>Reporte ejecutivo de alineación estratégica · ' + esc(S.periodo) + '</h2>' +
      contenedor.innerHTML + '<p style="font-size:10px;color:#5b6b80">Documento generado desde ' +
      'PostgreSQL. </p>' +
      '<button onclick="window.print()">Imprimir / Guardar PDF</button>  <script src="/assets/csrf.js" defer><\/script>' +
      '</body></html>');
    w.document.close();
  }

  /* ----------------------------------------------------------------- inicio */
  function iniciar() {
    $('b2-periodo').addEventListener('change', function () {
      aviso('Cargando periodo ' + this.value + '…');
      cargarEstrategia(this.value).then(function () {
        S.mio = null; S.reporte = null; S.seleccion = []; S.comparacion = null;
        $('b2-rep-contenido').innerHTML = '<div class="b2-vacio">Pulse «Generar reporte» para ' +
          'construir el reporte ejecutivo con evidencia y exportación.</div>';
        $('b2-rep-csv').hidden = true; $('b2-rep-json').hidden = true;
        $('b2-rep-imprimir').hidden = true;
      });
    });
    $('b2-recargar').addEventListener('click', function () {
      aviso('Recargando el plan…');
      S.mio = null; S.reporte = null; S.comparacion = null;
      cargarEstrategia(S.periodo);
    });
    $('b2-rep-generar').addEventListener('click', generarReporte);
    $('b2-rep-imprimir').addEventListener('click', imprimirReporte);
    activarTab('requisitos');
    cargarEstrategia();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
