/* V6.1 · ARQ-07: extraído de gestion_timesheets (bloque inline) */

/* A10 v2 · panel de capacidad de la página de timesheets.
   Consume /api/capacidad/resumen (misma sesión del portal) para mostrar el
   forecast de capacidad, la utilización real vs planificada y los datos HCM;
   además habilita la aprobación de los borradores visibles y sincroniza el
   panel cuando la lista de registros cambia (captura o aprobación). */
(function () {
  'use strict';
  var API = '/api/capacidad/resumen';
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var ETIQUETAS = {
    holgura: 'Holgura', ajustado: 'Ajustado', riesgo: 'Riesgo', critico: 'Crítico',
    sin_demanda: 'Sin demanda', subutilizado: 'Subutilizado', adecuado: 'Adecuado',
    alto: 'Alto', sobrecarga: 'Sobrecarga', sin_datos: 'Sin datos'
  };
  var estado = { datos: null, cargando: false, temporizador: 0, lote: 0 };

  function $(id) { return document.getElementById(id); }

  function esc(valor) { return window.esc(valor); }

  function num(valor) {
    if (valor === null || valor === undefined || valor === '') return null;
    var n = Number(valor);
    return isFinite(n) ? n : null;
  }

  function fmt(valor, decimales) {
    var n = num(valor);
    if (n === null) return '—';
    try {
      return n.toLocaleString('es-DO', { minimumFractionDigits: 0,
        maximumFractionDigits: decimales == null ? 0 : decimales });
    } catch (e) { return String(n); }
  }

  function pct(valor) {
    var n = num(valor);
    return n === null ? '—' : fmt(n, 1) + ' %';
  }

  function horas(valor) { return fmt(valor, 1); }

  function mesTxt(mes, actual) {
    var partes = /^(\d{4})-(\d{2})$/.exec(String(mes || ''));
    if (!partes) return esc(mes || '—');
    var texto = MESES[Number(partes[2]) - 1] + ' ' + partes[1];
    return esc(texto) + (actual ? ' · actual' : '');
  }

  function horaActual() {
    try { return new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }

  function aviso(texto, tipo) {
    var caja = $('ts-cap-aviso');
    if (!caja) return;
    caja.textContent = texto || '';
    caja.className = 'ts-aviso' + (tipo === 'error' ? ' error' : (tipo === 'ok' ? ' ok' : '')) +
      (texto ? '' : ' ts-oculto');
  }

  function insignia(valor) {
    var clave = String(valor || 'sin_datos').toLowerCase();
    return '<span class="ts-badge b-' + esc(clave) + '">' +
      esc(ETIQUETAS[clave] || valor || '—') + '</span>';
  }

  /* ------------------------------------------------------------- pintado */
  function marcarKpi(id, clase) {
    var valor = $(id);
    if (valor && valor.parentNode) {
      valor.parentNode.className = 'ts-kpi' + (clase ? ' ' + clase : '');
    }
  }

  function pintarKpis(datos) {
    var forecast = (datos && datos.forecast) || {};
    var utilizacion = (datos && datos.utilizacion) || {};
    var hcm = (datos && datos.hcm) || {};
    var resumen = forecast.resumen || {};
    var totales = utilizacion.totales || {};
    var fte = hcm.fte || {};
    if ($('ts-cap-kpi-fte')) $('ts-cap-kpi-fte').textContent = fmt(fte.actual, 1) + ' FTE';
    if ($('ts-cap-kpi-meta')) $('ts-cap-kpi-meta').textContent = fmt(fte.meta, 0) + ' FTE';
    if ($('ts-cap-kpi-cobertura')) $('ts-cap-kpi-cobertura').textContent = pct(resumen.cobertura_pct);
    if ($('ts-cap-kpi-plan')) $('ts-cap-kpi-plan').textContent = pct(totales.utilizacion_plan_pct);
    if ($('ts-cap-kpi-real')) {
      $('ts-cap-kpi-real').textContent = utilizacion.datos_reales
        ? pct(totales.utilizacion_real_pct) : 'sin registros';
    }
    if ($('ts-cap-kpi-brecha')) $('ts-cap-kpi-brecha').textContent = horas(resumen.brecha_total) + ' h';
    /* Color coherente con el valor: cobertura y uso planificado/real. */
    var cobertura = num(resumen.cobertura_pct);
    marcarKpi('ts-cap-kpi-cobertura',
      cobertura === null ? '' : cobertura < 90 ? 'bad' : cobertura < 110 ? 'warn' : 'ok');
    var plan = num(totales.utilizacion_plan_pct);
    marcarKpi('ts-cap-kpi-plan',
      plan === null ? '' : plan > 105 ? 'bad' : plan < 60 ? 'warn' : 'ok');
    if (utilizacion.datos_reales) {
      var real = num(totales.utilizacion_real_pct);
      marcarKpi('ts-cap-kpi-real',
        real === null ? '' : real > 105 ? 'bad' : real < 60 ? 'warn' : 'ok');
    }
    var brecha = num(resumen.brecha_total);
    marcarKpi('ts-cap-kpi-brecha', brecha !== null && brecha < 0 ? 'bad' : 'ok');
  }

  function pintarForecast(forecast) {
    var cuerpo = $('ts-cap-forecast-body');
    if (!cuerpo) return;
    var filas = (forecast && forecast.totales) || [];
    var hoy = new Date();
    var mesActual = hoy.getFullYear() + '-' + (hoy.getMonth() < 9 ? '0' : '') + (hoy.getMonth() + 1);
    if (!filas.length) {
      cuerpo.innerHTML = '<tr><td colspan="7" class="ts-vacio">Sin datos de forecast.</td></tr>';
    } else {
      cuerpo.innerHTML = filas.map(function (fila) {
        var brecha = num(fila.brecha);
        return '<tr data-mes="' + esc(fila.mes) + '">' +
          '<td>' + mesTxt(fila.mes, fila.mes === mesActual) + '</td>' +
          '<td class="num">' + horas(fila.oferta) + '</td>' +
          '<td class="num">' + horas(fila.plan) + '</td>' +
          '<td class="num">' + horas(fila.forecast) + '</td>' +
          '<td class="num"' + (brecha !== null && brecha < 0 ? ' style="color:var(--bad);font-weight:700"' : '') + '>' +
          horas(fila.brecha) + '</td>' +
          '<td class="num">' + pct(fila.cobertura_pct) + '</td>' +
          '<td class="ts-cap-semaforo">' + insignia(fila.semaforo) + '</td>' +
          '</tr>';
      }).join('');
    }
    var nota = $('ts-cap-forecast-nota');
    if (nota) {
      var adopcion = (forecast && forecast.adopcion) || {};
      var supuestos = (forecast && forecast.supuestos) || {};
      var fuente = (forecast && forecast.fuente_real) || {};
      var resumen = (forecast && forecast.resumen) || {};
      nota.textContent = 'Factor de adopción ' + fmt(forecast.factor_adopcion, 3) +
        ' (' + (adopcion.motivo || '—') + '). Fuente real: ' +
        (fuente.disponible ? 'gestion_app.timesheet (' + fmt(fuente.registros, 0) + ' registros)'
          : 'sin horas reales') +
        '. Meses bajo cobertura: ' + fmt(resumen.meses_en_riesgo, 0) + ' de ' +
        fmt(filas.length, 0) + '. Horizonte: ' + fmt(supuestos.horizonte_meses, 0) + ' meses.';
    }
  }

  function pintarUtilizacion(utilizacion) {
    var cuerpo = $('ts-cap-util-body');
    if (!cuerpo) return;
    var filas = (utilizacion && utilizacion.filas) || [];
    if (!filas.length) {
      cuerpo.innerHTML = '<tr><td colspan="8" class="ts-vacio">Sin datos de utilización.</td></tr>';
    } else {
      cuerpo.innerHTML = filas.map(function (fila) {
        var desviacion = num(fila.desviacion);
        return '<tr data-mes="' + esc(fila.mes) + '">' +
          '<td>' + mesTxt(fila.mes, fila.estado === 'actual') + '</td>' +
          '<td class="num">' + horas(fila.capacidad) + '</td>' +
          '<td class="num">' + horas(fila.plan) + '</td>' +
          '<td class="num"' + (num(fila.registros) ? '' : ' style="color:var(--muted)"') + '>' +
          horas(fila.real) + '</td>' +
          '<td class="num">' + pct(fila.utilizacion_plan_pct) + '</td>' +
          '<td class="num">' + pct(fila.utilizacion_real_pct) + '</td>' +
          '<td class="num"' + (desviacion !== null && desviacion < 0 ? ' style="color:var(--bad)"' : '') + '>' +
          horas(fila.desviacion) + '</td>' +
          '<td class="num">' + pct(fila.cumplimiento_pct) + '</td>' +
          '</tr>';
      }).join('');
    }
    var nota = $('ts-cap-util-nota');
    if (nota) {
      var totales = (utilizacion && utilizacion.totales) || {};
      var activos = (utilizacion && utilizacion.meses_con_actividad) || [];
      var partes = [
        'Real: ' + horas(totales.real) + ' h' +
          (utilizacion && utilizacion.datos_reales ? ' capturadas' : ' (sin registros)'),
        'Plan: ' + horas(totales.plan) + ' h',
        'Capacidad: ' + horas(totales.capacidad) + ' h en ' + fmt(activos.length, 0) +
          ' mes(es) con actividad',
        (utilizacion && utilizacion.semaforo
          ? 'semáforo: ' + (ETIQUETAS[utilizacion.semaforo] || utilizacion.semaforo) : '')
      ];
      if (utilizacion && utilizacion.disponible === false) {
        partes.push('aviso: ' + (utilizacion.error || 'base de datos no disponible'));
      }
      nota.textContent = partes.filter(Boolean).join(' · ');
    }
  }

  function pintarHcm(hcm) {
    var caja = $('ts-cap-hcm');
    if (!caja) return;
    if (!hcm || !hcm.fte) {
      caja.innerHTML = '<div class="ts-vacio">Sin datos HCM.</div>';
      return;
    }
    var fte = hcm.fte;
    var conector = hcm.hcm || {};
    var empleados = hcm.empleados || {};
    function tarjeta(valor, etiqueta, clase) {
      return '<div class="ts-kpi' + (clase ? ' ' + clase : '') + '"><div class="v">' +
        esc(valor) + '</div><div class="l">' + esc(etiqueta) + '</div></div>';
    }
    var faltante = num(fte.faltante);
    caja.innerHTML = [
      tarjeta(fmt(fte.actual, 1) + ' FTE', 'Capacidad actual'),
      tarjeta(fmt(fte.meta, 0) + ' FTE', 'Meta A10'),
      tarjeta((faltante !== null && faltante > 0 ? fmt(faltante, 1) : '0') + ' FTE',
        'Brecha frente a la meta', faltante !== null && faltante > 0 ? 'bad' : 'ok'),
      tarjeta(pct(fte.cobertura_pct), 'Cobertura de la meta', 'warn'),
      tarjeta(conector.modo === 'http' ? 'HCM HTTP' : 'Simulado', 'Modo HCM'),
      tarjeta(fmt(empleados.catalogo, 0), 'Empleados del catálogo'),
      tarjeta(fmt(conector.importados, 0), 'Recursos HCM importados'),
      tarjeta(fmt(hcm.horas_mes, 0) + ' h', 'Capacidad por persona/mes')
    ].join('');
    var nota = $('ts-cap-hcm-nota');
    if (nota) {
      var partes = [
        'Origen de la capacidad: ' + (fte.origen || '—'),
        'Capacidad calculada: ' + horas(fte.capacidad_horas) + ' h/mes',
        conector.configurado ? 'conector HCM configurado' : 'sin APP_HCM_URL: modo simulado',
        'la meta del brief A10 no se declara alcanzada'
      ];
      if (conector.error) partes.push('aviso: ' + conector.error);
      if (num(conector.costo_hora_promedio) !== null) {
        partes.push('costo/hora promedio: ' + fmt(conector.costo_hora_promedio, 2));
      }
      nota.textContent = partes.join(' · ');
    }
  }

  function proyectoActual() {
    var formulario = $('ts-form-proyecto');
    var filtro = $('ts-filtro-proyecto');
    return String((formulario && formulario.value) || (filtro && filtro.value) || '');
  }

  function actualizarPlan() {
    var caja = $('ts-form-plan');
    if (!caja) return;
    var utilizacion = (estado.datos && estado.datos.utilizacion) || {};
    var proyecto = proyectoActual();
    if (!proyecto) {
      caja.textContent = 'Selecciona un proyecto para ver su plan del mes y la utilización real.';
      return;
    }
    var fila = null;
    var lista = utilizacion.por_proyecto || [];
    for (var i = 0; i < lista.length; i++) {
      if (String(lista[i].proyecto_id) === proyecto) { fila = lista[i]; break; }
    }
    if (!fila) {
      caja.textContent = 'Proyecto ' + proyecto +
        ': sin demanda planificada ni horas registradas en la ventana de utilización.';
      return;
    }
    var totales = utilizacion.totales || {};
    var activos = utilizacion.meses_con_actividad || [];
    var cumplimiento = num(fila.cumplimiento_pct);
    var barra = cumplimiento === null ? '' : '<span class="ts-bar" aria-hidden="true"><span style="width:' +
      Math.max(0, Math.min(100, cumplimiento)) + '%"></span></span>';
    caja.innerHTML = 'Proyecto <b>' + esc(proyecto) + '</b> · plan en la ventana: <b>' +
      horas(fila.plan) + ' h</b> · real capturado: <b>' + horas(fila.real) +
      ' h</b> · cumplimiento: <b>' + pct(fila.cumplimiento_pct) +
      '</b> · capacidad org.: <b>' + horas(totales.capacidad) + ' h</b> en ' +
      fmt(activos.length, 0) + ' mes(es) con actividad.' + barra;
  }

  function pintar(datos) {
    pintarKpis(datos);
    pintarForecast(datos.forecast || {});
    pintarUtilizacion(datos.utilizacion || {});
    pintarHcm(datos.hcm || {});
    actualizarPlan();
  }

  /* ------------------------------------------------------------- carga */
  function cargar(manual) {
    if (estado.cargando) return Promise.resolve();
    estado.cargando = true;
    var sub = $('ts-cap-sub');
    if (sub && !estado.datos) sub.textContent = 'Cargando forecast, utilización y datos HCM…';
    if (manual) aviso('');
    return fetch(API, { headers: { 'Accept': 'application/json' }, credentials: 'same-origin' })
      .then(function (respuesta) {
        if (respuesta.status === 401) {
          throw new Error('la sesión no es válida o expiró; inicia sesión en el portal');
        }
        if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
        return respuesta.json();
      })
      .then(function (datos) {
        var resumen = (datos && datos.resumen) || datos;
        if (!resumen || (!resumen.forecast && !resumen.utilizacion && !resumen.hcm)) {
          throw new Error('la respuesta no trae los bloques A10');
        }
        estado.datos = resumen;
        pintar(resumen);
        if (sub) {
          var meta = resumen.hcm && resumen.hcm.fte ? fmt(resumen.hcm.fte.meta, 0) + ' FTE' : 'sin meta';
          sub.textContent = 'Capacidad, utilización real vs planificada y HCM · meta A10 ' + meta +
            ' · actualizado ' + horaActual();
        }
      })
      .catch(function (error) {
        if (sub) sub.textContent = 'No se pudo cargar la capacidad: ' + error.message;
        aviso('Capacidad A10: ' + error.message, 'error');
      })
      .then(function () { estado.cargando = false; });
  }

  function programarCarga(ms) {
    clearTimeout(estado.temporizador);
    estado.temporizador = setTimeout(function () { cargar(false); }, ms == null ? 700 : ms);
  }

  /* ------------------------------------------------- aprobación por lote */
  function filasLista() {
    var filas = document.querySelectorAll('#ts-lista-body tr[data-id]');
    var salida = [];
    for (var i = 0; i < filas.length; i++) salida.push(filas[i]);
    return salida;
  }

  function idsBorrador() {
    return filasLista().filter(function (fila) {
      var insigniaEl = fila.querySelector('.ts-badge');
      if (!insigniaEl || !/borrador/i.test(insigniaEl.textContent || '')) return false;
      var boton = fila.querySelector('button[data-accion="aprobar"]');
      return !(boton && boton.disabled);
    }).map(function (fila) { return fila.getAttribute('data-id'); });
  }

  function actualizarLote() {
    var boton = $('ts-aprobar-lote');
    if (!boton || estado.lote) return;
    var ids = idsBorrador();
    boton.textContent = 'Aprobar borradores visibles (' + ids.length + ')';
    boton.disabled = ids.length === 0;
  }

  function aprobarLote(intento) {
    var boton = $('ts-aprobar-lote');
    var ids = idsBorrador();
    if (!ids.length) {
      /* La lista pudo entrar en recarga justo al pulsar (p. ej. al salir del
         filtro de usuario); se reintenta una vez antes de rendirse. */
      if (!intento) setTimeout(function () { aprobarLote(1); }, 500);
      else aviso('No hay borradores visibles que aprobar con los filtros actuales.');
      return;
    }
    if (typeof window.confirm === 'function' &&
        !window.confirm('¿Aprobar ' + ids.length + ' registro(s) de horas en borrador con los filtros actuales?')) {
      return;
    }
    estado.lote = ids.length;
    if (boton) boton.disabled = true;
    var pendientes = ids.slice();
    var aprobados = 0;
    var fallos = [];
    function siguiente() {
      if (!pendientes.length) {
        estado.lote = 0;
        aviso('Aprobación por lote: ' + aprobados + ' de ' + ids.length + ' registro(s) aprobados.' +
          (fallos.length ? ' Con error: ' + fallos.join(', ') + '.' : ''),
          fallos.length ? 'error' : 'ok');
        var refrescar = $('ts-refrescar');
        if (refrescar) refrescar.click();
        else { actualizarLote(); programarCarga(500); }
        return;
      }
      var id = pendientes.shift();
      if (boton) boton.textContent = 'Aprobando ' + (ids.length - pendientes.length) + ' de ' + ids.length + '…';
      fetch('/api/timesheets/' + encodeURIComponent(id) + '/aprobar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: '{}',
        credentials: 'same-origin'
      }).then(function (respuesta) {
        if (respuesta.ok || respuesta.status === 409) { aprobados += 1; return null; }
        if (respuesta.status === 403) throw new Error('#' + id + ' sin permiso');
        throw new Error('#' + id + ' HTTP ' + respuesta.status);
      }).catch(function (error) {
        fallos.push(error && error.message ? error.message : ('#' + id));
      }).then(siguiente);
    }
    siguiente();
  }

  /* --------------------------------------------------------------- inicio */
  function observarLista() {
    var cuerpo = $('ts-lista-body');
    if (!cuerpo || typeof MutationObserver !== 'function') return;
    var observador = new MutationObserver(function () {
      actualizarLote();
      programarCarga(700);
    });
    observador.observe(cuerpo, { childList: true, subtree: true });
  }

  function observarProyectos() {
    /* ``timesheets.js`` llena los selectores de proyecto de forma asíncrona.
       Cuando eso ocurre se recalcula el hint del plan del formulario. */
    if (typeof MutationObserver !== 'function') return;
    var observador = new MutationObserver(function () { actualizarPlan(); });
    ['ts-form-proyecto', 'ts-filtro-proyecto'].forEach(function (id) {
      var select = $(id);
      if (select) observador.observe(select, { childList: true });
    });
  }

  function conectar() {
    var refrescar = $('ts-cap-refrescar');
    if (refrescar) refrescar.addEventListener('click', function () {
      aviso('Actualizando capacidad, utilización y datos HCM…');
      cargar(true);
    });
    var lote = $('ts-aprobar-lote');
    if (lote) lote.addEventListener('click', function () { aprobarLote(0); });
    ['ts-form-proyecto', 'ts-filtro-proyecto'].forEach(function (id) {
      var select = $(id);
      if (select) select.addEventListener('change', actualizarPlan);
    });
    var formulario = $('ts-form');
    if (formulario) formulario.addEventListener('submit', function () { programarCarga(1400); });
    observarLista();
    observarProyectos();
    actualizarLote();
  }

  function iniciar() {
    conectar();
    cargar(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
