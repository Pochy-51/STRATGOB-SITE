/* Recursos B4 — asignaciones múltiples, carga, nivelación y tarifas (V6.1, task-53).
 *
 * Capa adicional de la página «Recursos y carga»: consume el contrato privado
 * del backend B4 de recursos (`/api/recursos/b4/…`, módulo recursos_data.py) y
 * muestra, sin sustituir la vista existente:
 *
 *   · asignaciones múltiples por tarea (B4-RQ-047) con unidades y horas (RQ-048);
 *   · carga diaria por recurso, sobreasignación y utilización (RQ-049);
 *   · nivelación con opciones, plan original y reversión (RQ-050);
 *   · tarifas por rol con vigencia/moneda y validación de vencidas (RQ-051/057).
 *
 * Degradación: si la API B4 no responde (404/sin rutas) o el proyecto todavía no
 * tiene datos, la sección muestra un ejemplo determinista rotulado «Ejemplo (no
 * guardado)»; el resto de la página (KPIs, tabla, histograma y gráficos del
 * cronograma) no se toca. No declara producción.
 *
 * Expone `window.RecursosB4.iniciar(ctx)` y deja un resumen en
 * `window.APP_RECURSOS_B4` (lo usan las pruebas de la tarea).
 */
(function () {
  'use strict';

  var API = '/api/recursos/b4';
  var HOY = (function () {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  })();

  var st = {
    proyecto: '',
    tareas: [],
    calendario: null,
    esPaginaEjemplo: false,
    modo: 'cargando',          /* cargando | api | ejemplo */
    motivo: '',
    estado: null,
    asignaciones: [],
    tarifas: [],
    carga: null,
    vigentes: [],
    validacion: null,
    nivelResult: null,
    fecha: HOY,
    cargaSel: '',
    iniciado: false
  };
  var charts = {carga: null};

  /* ------------------------------------------------------------------ base */
  function $(sel) { return document.querySelector(sel); }
  function esc(v) { return window.esc(v); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function fmt(v) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    try { return n.toLocaleString('es-DO', {maximumFractionDigits: 2}); } catch (e) { return String(n); }
  }
  function pct(v) {
    var n = Number(v);
    return isFinite(n) ? (Math.round(n * 10) / 10).toFixed(1) + ' %' : '—';
  }
  function dinero(v, moneda) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    var pref = '';
    try {
      if (window.UX42 && UX42.prefijoMoneda) pref = UX42.prefijoMoneda();
    } catch (e) { pref = ''; }
    return (moneda ? moneda + ' ' : pref) + fmt(n);
  }
  function fechaCorta(iso) {
    if (!iso) return '—';
    var p = String(iso).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
  }
  function api(ruta, opciones) {
    var o = opciones || {};
    return UX42.fetchJSON(API + ruta, {
      method: o.method || 'GET',
      headers: {'Accept': 'application/json', 'Content-Type': 'application/json'},
      body: o.body
    }).then(function (d) {
      if (d && d.ok === false) {
        var err = new Error(d.error || 'operación rechazada');
        err.datos = d;
        err.status = d.codigo || 400;
        throw err;
      }
      return d;
    });
  }
  function post(ruta, cuerpo) {
    return api(ruta, {method: 'POST', body: JSON.stringify(cuerpo)});
  }
  function aviso(texto, tipo) {
    var caja = $('#rc-b4-msg');
    if (!caja) return;
    caja.textContent = texto || '';
    caja.setAttribute('data-tipo', tipo || 'info');
    caja.classList.toggle('oculto', !texto);
    if (window.UX42 && UX42.toast && texto && (tipo === 'ok' || tipo === 'error')) {
      UX42.toast(texto, tipo === 'ok' ? 'ok' : 'error', {titulo: 'Recursos B4'});
    }
  }

  /* --------------------------------------------------------- datos ejemplo */
  /* Plan determinista de docs/130 §4–5 (T1 y T2 al 100 % sobre R01 de
     capacidad 1): 5 días con exceso y 100 % de exceso; la nivelación dentro de
     holgura mueve T1 dos días y deja 3 días con exceso. */
  function ejemploB4() {
    var dias = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
    function dia(carga, cap, exceso, nativa) {
      return {carga_pct: carga, capacidad_pct: cap, exceso_pct: exceso,
              sobreasignado: exceso > 0.01, demanda_nativa: nativa};
    }
    function diasDe(carga, cap, exceso, nativa) {
      var o = {};
      dias.forEach(function (d) { o[d] = dia(carga, cap, exceso, nativa); });
      return o;
    }
    var recursos = {
      R01: {recurso: 'R01', recurso_nombre: 'Cuadrilla civil', rol: 'Operario',
            tipo: 'Trabajo', unidad: 'frente', capacidad: 1, capacidad_pct: 100,
            dias: diasDe(200, 100, 100, 2)},
      R02: {recurso: 'R02', recurso_nombre: 'Supervisor de obra', rol: 'Supervisor',
            tipo: 'Trabajo', unidad: 'frente', capacidad: 1, capacidad_pct: 100,
            dias: diasDe(50, 100, 0, 0.5)},
      R07: {recurso: 'R07', recurso_nombre: 'Hormigón premezclado (m³)', rol: 'Materiales',
            tipo: 'Material', unidad: 'm³/día', capacidad: 900, capacidad_pct: 100,
            dias: diasDe(11.11, 100, 0, 100)}
    };
    var picos = dias.map(function (d) {
      return {recurso: 'R01', recurso_nombre: 'Cuadrilla civil', rol: 'Operario',
              fecha: d, carga_pct: 200, capacidad_pct: 100, exceso_pct: 100};
    });
    var carga = {
      ok: true, dias: dias, total_dias: dias.length,
      recursos: [recursos.R01, recursos.R02, recursos.R07],
      sobreasignacion: picos,
      utilizacion: [
        {recurso: 'R01', recurso_nombre: 'Cuadrilla civil', rol: 'Operario',
         tipo: 'Trabajo', unidad: 'frente', capacidad_pct: 100, dias_ocupados: 5,
         carga_maxima_pct: 200, utilizacion_pct: 200},
        {recurso: 'R02', recurso_nombre: 'Supervisor de obra', rol: 'Supervisor',
         tipo: 'Trabajo', unidad: 'frente', capacidad_pct: 100, dias_ocupados: 5,
         carga_maxima_pct: 50, utilizacion_pct: 50},
        {recurso: 'R07', recurso_nombre: 'Hormigón premezclado (m³)', rol: 'Materiales',
         tipo: 'Material', unidad: 'm³/día', capacidad_pct: 100, dias_ocupados: 5,
         carga_maxima_pct: 11.11, utilizacion_pct: 11.11}
      ],
      resumen: {recursos: 3, recursos_sobreasignados: 1,
                recursos_con_exceso: ['R01'], dias_con_exceso: 5, picos: 5,
                mayor_exceso_pct: 100, horas_totales: 100}
    };
    var asignaciones = [
      {id: 'ASG-001', tarea: 'T1', recurso: 'R01', recurso_nombre: 'Cuadrilla civil',
       rol: 'Operario', tipo: 'Trabajo', moneda: 'DOP', unidades: 100,
       modo: 'porcentaje', desde: null, hasta: null},
      {id: 'ASG-002', tarea: 'T1', recurso: 'R02', recurso_nombre: 'Supervisor de obra',
       rol: 'Supervisor', tipo: 'Trabajo', moneda: 'DOP', unidades: 50,
       modo: 'porcentaje', desde: null, hasta: null},
      {id: 'ASG-003', tarea: 'T1', recurso: 'R07', recurso_nombre: 'Hormigón premezclado (m³)',
       rol: 'Materiales', tipo: 'Material', moneda: 'DOP', unidades: 100,
       modo: 'cantidad', desde: null, hasta: null},
      {id: 'ASG-004', tarea: 'T2', recurso: 'R01', recurso_nombre: 'Cuadrilla civil',
       rol: 'Operario', tipo: 'Trabajo', moneda: 'DOP', unidades: 100,
       modo: 'porcentaje', desde: null, hasta: null}
    ];
    var tarifas = [
      {id: 'TAR-R01', rol: 'Operario', moneda: 'DOP', base: 'dia',
       valor_dia: 48000, valor_hora: 6000, desde: '2026-01-01', hasta: '2026-06-30'},
      {id: 'TAR-R02', rol: 'Supervisor', moneda: 'DOP', base: 'dia',
       valor_dia: 38000, valor_hora: 4750, desde: '2026-01-01', hasta: null},
      {id: 'TAR-R03', rol: 'Materiales', moneda: 'DOP', base: 'dia',
       valor_dia: 1850, valor_hora: 231.25, desde: '2026-01-01', hasta: null}
    ];
    var huella = 'f2c1d0e9b8a77665544332211ffeeddccbbaa99887766554433221100aabbccd';
    var nivelacion = {
      ok: true,
      permitir_retraso: false,
      movimientos: [{
        tarea: 'T1', nombre: 'Excavación', recursos: ['R01', 'R02', 'R07'],
        inicio_antes: '2026-03-02', inicio_despues: '2026-03-04',
        desplazamiento_dias: 2, holgura_disponible: 2, critica: false
      }],
      plan_original: {
        huella: huella,
        tareas: {T1: {inicio: '2026-03-02', fin: '2026-03-06'},
                 T2: {inicio: '2026-03-02', fin: '2026-03-06'}}
      },
      resumen: {
        pasadas: 2, tareas_movidas: 1,
        dias_con_exceso_antes: 5, dias_con_exceso_despues: 3,
        picos_antes: 5, picos_despues: 3,
        mayor_exceso_pct_antes: 100, mayor_exceso_pct_despues: 100,
        criticas_movidas: 0, retraso_estimado_dias: 0,
        puede_alargar_plazo: false, picos_sin_solucion: 0,
        plan_original_preservado: true, desplazamiento_maximo_dias: 60
      },
      picos_restantes: [{
        recurso: 'R01', recurso_nombre: 'Cuadrilla civil', rol: 'Operario',
        fecha: '2026-03-04', carga_pct: 200, capacidad_pct: 100, exceso_pct: 100
      }]
    };
    return {
      estado: {
        ok: true, proyecto: 'EJEMPLO-B4', recursos: 3, recursos_activos: 3,
        asignaciones: asignaciones.length, tareas_asignadas: 2,
        tareas_con_multiples_recursos: 1, detalle_multiples_recursos: ['T1'],
        tarifas: tarifas.length, roles_con_tarifa: ['Materiales', 'Operario', 'Supervisor'],
        nivelacion: {ok: true, aplicada: false, movimientos: [], total: 0,
                     huella_plan_original: null, resumen: null},
        version: 'B4-REC-1.0 (ejemplo)'
      },
      asignaciones: asignaciones,
      tarifas: tarifas,
      carga: carga,
      nivelacion: nivelacion,
      tareas: [
        {id: 'T1', nombre: 'Excavación', inicio: '2026-03-02', fin: '2026-03-06',
         duracion: 5, holgura: 2, es_critica: false},
        {id: 'T2', nombre: 'Hormigón de fundación', inicio: '2026-03-02',
         fin: '2026-03-06', duracion: 5, holgura: 0, es_critica: true}
      ]
    };
  }

  /* Estado de una tarifa de ejemplo frente a la fecha (misma semántica que el
     backend: vigente / vencida / no_iniciada / sin_tarifa). */
  function estadoTarifaEjemplo(rol, moneda, fecha) {
    var deRol = st.tarifas.filter(function (t) {
      return String(t.rol) === String(rol) && String(t.moneda) === String(moneda);
    });
    if (!deRol.length) return {estado: 'sin_tarifa', tarifa: null};
    var vigente = deRol.filter(function (t) {
      return (!t.desde || t.desde <= fecha) && (!t.hasta || t.hasta >= fecha);
    }).sort(function (a, b) { return String(a.desde) < String(b.desde) ? 1 : -1; })[0];
    if (vigente) return {estado: 'vigente', tarifa: vigente};
    var vencidas = deRol.filter(function (t) { return t.hasta && t.hasta < fecha; })
      .sort(function (a, b) { return String(a.hasta) > String(b.hasta) ? 1 : -1; });
    if (vencidas.length) return {estado: 'vencida', tarifa: vencidas[0]};
    return {estado: 'no_iniciada', tarifa: deRol.sort(function (a, b) {
      return String(a.desde) < String(b.desde) ? -1 : 1;
    })[0]};
  }
  function vigentesEjemplo(fecha) {
    var pares = {};
    st.tarifas.forEach(function (t) { pares[t.rol + '|' + t.moneda] = {rol: t.rol, moneda: t.moneda}; });
    return Object.keys(pares).sort().map(function (k) {
      var p = pares[k];
      var r = estadoTarifaEjemplo(p.rol, p.moneda, fecha);
      return {
        rol: p.rol, moneda: p.moneda, estado: r.estado,
        tarifa_id: r.tarifa ? r.tarifa.id : null,
        base: r.tarifa ? r.tarifa.base : null,
        valor_dia: r.tarifa ? r.tarifa.valor_dia : 0,
        valor_hora: r.tarifa ? r.tarifa.valor_hora : 0,
        desde: r.tarifa ? r.tarifa.desde : null,
        hasta: r.tarifa ? r.tarifa.hasta : null
      };
    });
  }
  function validacionEjemplo(fecha) {
    var roles = {};
    (st.estado.roles_con_tarifa || []).forEach(function (rol) { roles[rol] = true; });
    /* Los recursos del pool de ejemplo, por rol/moneda. */
    roles = {Operario: true, Supervisor: true, Materiales: true};
    var filas = Object.keys(roles).sort().map(function (rol) {
      var r = estadoTarifaEjemplo(rol, 'DOP', fecha);
      return {rol: rol, moneda: 'DOP', estado: r.estado,
              tarifa_id: r.tarifa ? r.tarifa.id : null,
              recursos_afectados: r.estado === 'vigente' ? [] : ['R01']};
    });
    var vencidas = filas.filter(function (f) { return f.estado === 'vencida'; }).length;
    var sin = filas.filter(function (f) { return f.estado === 'sin_tarifa'; }).length;
    var noIni = filas.filter(function (f) { return f.estado === 'no_iniciada'; }).length;
    return {
      ok: true, fecha: fecha, filas: filas,
      resumen: {
        todas_vigentes: vencidas + sin + noIni === 0,
        vigentes: filas.length - vencidas - sin - noIni,
        vencidas: vencidas, sin_tarifa: sin, no_iniciadas: noIni,
        puede_costear: vencidas + sin + noIni === 0,
        costos_bloqueados: vencidas + sin + noIni,
        recursos: 3, recursos_afectados: vencidas ? 1 : 0
      },
      recursos_afectados: vencidas ? ['R01'] : []
    };
  }

  /* ------------------------------------------------------------- carga API */
  function calendarioB4() {
    var cal = st.calendario || {};
    var dias = cal.dias_semana;
    if (!(dias instanceof Array) || !dias.length) dias = [0, 1, 2, 3, 4];
    return {
      dias: dias.map(function (d) { return (Number(d) % 7) + 1; }),
      feriados: (cal.feriados || []).slice()
    };
  }
  function cargarCarga() {
    if (st.modo !== 'api') return Promise.resolve();
    var cuerpo = {proyecto: st.proyecto, tareas: st.tareas};
    if (st.tareas.length) cuerpo.calendario = calendarioB4();
    var cajaAviso = $('#rc-b4-carga-nota');
    return post('/carga', cuerpo).then(function (d) {
      st.carga = d;
      st.cargaSel = st.cargaSel || (d.recursos && d.recursos.length ? d.recursos[0].recurso : '');
      if (cajaAviso) cajaAviso.textContent = 'Carga calculada por el backend B4 para ' +
        (d.total_dias || 0) + ' día(s) laborable(s).';
    }).catch(function (e) {
      st.carga = null;
      if (cajaAviso) cajaAviso.textContent = 'No se pudo calcular la carga: ' + (e.message || e) + '.';
    }).then(function () {
      return Promise.all([cargarVigentes(), cargarValidacion()]);
    });
  }
  function cargarVigentes() {
    if (st.modo !== 'api') return Promise.resolve();
    return api('/tarifas/vigentes?proyecto=' + encodeURIComponent(st.proyecto) +
      '&fecha=' + encodeURIComponent(st.fecha)).then(function (d) {
      st.vigentes = d.vigentes || [];
    }).catch(function () { st.vigentes = []; });
  }
  function cargarValidacion() {
    if (st.modo !== 'api') return Promise.resolve();
    return api('/tarifas/validar?proyecto=' + encodeURIComponent(st.proyecto) +
      '&fecha=' + encodeURIComponent(st.fecha)).then(function (d) {
      st.validacion = d;
    }).catch(function (e) { st.validacion = null; aviso('Validación de tarifas: ' + (e.message || e), 'error'); });
  }

  /* ------------------------------------------------------- carga inicial B4 */
  function cargarTodo() {
    st.modo = 'cargando';
    aviso('');
    pintarCabecera();
    return Promise.all([
      api('/estado?proyecto=' + encodeURIComponent(st.proyecto)),
      api('/asignaciones?proyecto=' + encodeURIComponent(st.proyecto)),
      api('/tarifas?proyecto=' + encodeURIComponent(st.proyecto))
    ]).then(function (r) {
      st.estado = r[0];
      st.asignaciones = (r[1] && r[1].asignaciones) || [];
      st.tarifas = (r[2] && r[2].tarifas) || [];
      var vacio = !num(st.estado.recursos) && !num(st.estado.asignaciones) &&
        !num(st.estado.tarifas) && !num((st.estado.nivelacion || {}).total);
      if (vacio) {
        usarEjemplo('El proyecto todavía no tiene datos B4 guardados; se muestra un ejemplo rotulado.');
        pintarTodo();
        return;
      }
      st.modo = 'api';
      st.motivo = '';
      return cargarCarga().then(function () { pintarTodo(); });
    }).catch(function (e) {
      var motivo = (e && e.status === 404)
        ? 'La API B4 de recursos no está registrada en este servidor.'
        : ('No se pudo consultar la API B4: ' + (e && e.message ? e.message : e) + '.');
      usarEjemplo(motivo);
      pintarTodo();
    });
  }

  function usarEjemplo(motivo) {
    var ej = ejemploB4();
    st.modo = 'ejemplo';
    st.motivo = motivo || '';
    st.estado = ej.estado;
    st.asignaciones = ej.asignaciones;
    st.tarifas = ej.tarifas;
    st.carga = ej.carga;
    st.nivelResult = null;
    st.vigentes = vigentesEjemplo(st.fecha);
    st.validacion = validacionEjemplo(st.fecha);
    if (!st.tareas.length) st.tareas = ej.tareas;
    st.cargaSel = st.cargaSel || 'R01';
  }

  function repintarVigenciaEjemplo() {
    st.vigentes = vigentesEjemplo(st.fecha);
    st.validacion = validacionEjemplo(st.fecha);
  }

  /* ------------------------------------------------------------- cabecera */
  function pintarCabecera() {
    var sub = $('#rc-b4-sub');
    var badge = $('#rc-b4-badge');
    var ej = $('#rc-b4-ejemplo');
    if (badge) {
      if (st.modo === 'api') {
        badge.textContent = 'API B4 conectada';
        badge.className = 'badge b-ok';
      } else if (st.modo === 'ejemplo') {
        badge.textContent = 'Modo ejemplo';
        badge.className = 'badge b-cos';
      } else {
        badge.textContent = 'Cargando…';
        badge.className = 'badge';
      }
    }
    if (ej) ej.hidden = st.modo !== 'ejemplo';
    if (sub) {
      var partes = [];
      if (st.proyecto) partes.push('Proyecto ' + st.proyecto);
      partes.push('Fuente: GET/POST /api/recursos/b4/* (puerto privado, desarrollo)');
      if (st.modo === 'ejemplo') partes.push(st.motivo || 'Datos de ejemplo');
      if (st.modo === 'api' && st.estado) {
        partes.push(num(st.estado.asignaciones) + ' asignaciones · ' +
          num(st.estado.tarifas) + ' tarifas');
      }
      sub.textContent = partes.join(' · ');
    }
  }

  /* ----------------------------------------------------------------- KPIs */
  function pintarKpis() {
    var cont = $('#rc-b4-kpis');
    if (!cont) return;
    var e = st.estado || {};
    var c = st.carga || {};
    var resumen = c.resumen || {};
    var vencidas = 0;
    if (st.validacion && st.validacion.resumen) {
      vencidas = num(st.validacion.resumen.vencidas) + num(st.validacion.resumen.sin_tarifa) +
        num(st.validacion.resumen.no_iniciadas);
    }
    var mult = num(e.tareas_con_multiples_recursos);
    cont.innerHTML = ''
      + kpi('asignaciones', num(e.asignaciones), 'Asignaciones')
      + kpi('multi', mult, 'Tareas multi-recurso')
      + kpi('sobre', num(resumen.recursos_sobreasignados), 'Recursos sobreasignados')
      + kpi('exceso', num(resumen.dias_con_exceso), 'Días con exceso')
      + kpi('vencidas', vencidas, 'Tarifas no vigentes');
  }
  function kpi(clave, valor, texto) {
    return '<div class="rc-b4-kpi" data-kpi="' + clave + '">' +
      '<div class="v">' + esc(valor) + '</div><div class="l">' + esc(texto) + '</div></div>';
  }

  /* ------------------------------------------------------ tablas estándar */
  function sinFilas(colspan, texto) {
    return '<tr><td colspan="' + colspan + '"><div class="rc-vacio">' + esc(texto) + '</div></td></tr>';
  }
  function estadoBadge(estado) {
    var s = String(estado || '').toLowerCase();
    var clase = s === 'vigente' ? 'b-ok' : (s === 'vencida' ? 'b-bad' : 'b-cos');
    var texto = {vigente: 'Vigente', vencida: 'Vencida',
                 no_iniciada: 'No iniciada', sin_tarifa: 'Sin tarifa'}[s] || (estado || '—');
    return '<span class="badge ' + clase + '">' + esc(texto) + '</span>';
  }
  function barraUso(pctUso) {
    var v = num(pctUso);
    var sobre = v > 100;
    var ancho = Math.min(100, Math.max(0, v / Math.max(100, v) * 100));
    return '<div class="uso-celda"><span class="uso"><i class="' + (sobre ? 'exc' : '') +
      '" style="width:' + ancho.toFixed(1) + '%"></i></span>' +
      '<span class="p' + (sobre ? ' exc' : '') + '">' + pct(v) + '</span></div>';
  }

  /* ------------------------------------------------ panel 1: asignaciones */
  function renderAsignaciones() {
    var cuerpo = $('#rc-b4-asig-body');
    var resumen = $('#rc-b4-asig-resumen');
    if (!cuerpo) return;
    var filas = st.asignaciones || [];
    var porTarea = {};
    filas.forEach(function (a) {
      var t = String(a.tarea || '');
      if (!porTarea[t]) porTarea[t] = [];
      porTarea[t].push(a);
    });
    /* Las asignaciones de la API vienen sin el nodo de recurso: se completan
       con el nombre/rol/tipo de la respuesta (listar_asignaciones los trae). */
    var tareasPlan = {};
    (st.tareas || []).forEach(function (t) { tareasPlan[String(t.id)] = (t.nombre || ''); });
    var claves = Object.keys(porTarea).sort();
    var html = '';
    claves.forEach(function (tarea) {
      var grupo = porTarea[tarea];
      var multi = grupo.length > 1;
      var totalPct = 0, totalHoras = 0;
      grupo.forEach(function (a) {
        var modo = a.modo || 'porcentaje';
        if (modo === 'porcentaje') {
          var rec = buscarRecursoCarga(a.recurso);
          totalPct += num(a.unidades);
          totalHoras += rec ? rec.capacidad * (num(a.unidades) / 100) * 8 : 0;
        }
      });
      html += '<tr class="rc-b4-grupo' + (multi ? ' multi' : '') + '" data-tarea="' + esc(tarea) + '">' +
        '<td><strong>' + esc(tarea) + '</strong>' +
        (tareasPlan[tarea] ? '<div class="rc-sub">' + esc(tareasPlan[tarea]) + '</div>' : '') + '</td>' +
        '<td colspan="4"><span class="badge ' + (multi ? 'b-trab' : '') + '">' +
        esc(grupo.length) + ' recurso' + (grupo.length === 1 ? '' : 's') + '</span>' +
        (multi ? ' <span class="badge b-cos">asignación múltiple</span>' : '') + '</td>' +
        '<td class="num">' + (totalPct ? pct(totalPct) : '—') + '</td>' +
        '<td class="num">' + (totalHoras ? fmt(totalHoras) + ' h/día' : '—') + '</td>' +
        '</tr>';
      grupo.forEach(function (a) {
        var rec = buscarRecursoCarga(a.recurso);
        var horas = 0;
        if ((a.modo || 'porcentaje') === 'porcentaje' && rec) {
          horas = rec.capacidad * (num(a.unidades) / 100) * 8;
        }
        var vigencia = (a.desde || a.hasta)
          ? fechaCorta(a.desde || '…') + ' → ' + fechaCorta(a.hasta || 'abierta')
          : 'Toda la tarea';
        html += '<tr class="rc-b4-fila" data-tarea="' + esc(tarea) + '" data-recurso="' + esc(a.recurso) + '">' +
          '<td></td>' +
          '<td><strong>' + esc(a.recurso) + '</strong> ' + esc(a.recurso_nombre || '') + '</td>' +
          '<td>' + esc(a.rol || '—') + '</td>' +
          '<td><span class="badge ' + tipoClase(a.tipo) + '">' + esc(a.tipo || '—') + '</span></td>' +
          '<td class="num">' + esc(fmt(a.unidades)) + (a.modo === 'cantidad' ? ' /día' : ' %') + '</td>' +
          '<td class="num">' + (horas ? fmt(horas) + ' h/día' : '—') + '</td>' +
          '</tr>';
      });
    });
    if (!claves.length) {
      html = sinFilas(7, 'No hay asignaciones B4 guardadas para este proyecto.');
    }
    cuerpo.innerHTML = html;
    if (resumen) {
      resumen.innerHTML = '<span class="rc-sub">' + esc(filas.length) + ' asignación(es) · ' +
        esc(claves.length) + ' tarea(s) · ' +
        esc(num((st.estado || {}).tareas_con_multiples_recursos)) +
        ' tarea(s) con varios recursos</span>';
    }
  }
  function buscarRecursoCarga(id) {
    var lista = (st.carga && st.carga.recursos) || [];
    for (var i = 0; i < lista.length; i++) {
      if (String(lista[i].recurso) === String(id)) return lista[i];
    }
    return null;
  }
  function tipoClase(t) {
    var s = String(t || '').toLowerCase();
    if (s === 'material') return 'b-mat';
    if (s === 'costo') return 'b-cos';
    return 'b-trab';
  }

  /* ------------------------------------------------------ panel 2: carga */
  function renderCarga() {
    var c = st.carga;
    var notas = $('#rc-b4-carga-resumen');
    var util = $('#rc-b4-util-body');
    var picos = $('#rc-b4-picos-body');
    if (!util || !picos) return;
    if (!c) {
      util.innerHTML = sinFilas(7, 'La carga no está disponible. ' +
        ((st.modo === 'api') ? 'Revise que el plan tenga tareas y asignaciones.' : ''));
      picos.innerHTML = sinFilas(5, 'Sin datos de carga.');
      if (notas) notas.textContent = '';
      pintarSelectCarga();
      pintarChartCarga();
      return;
    }
    var resumen = c.resumen || {};
    if (notas) {
      notas.innerHTML = '<span><strong>' + esc(num(resumen.recursos)) + '</strong> recurso(s) · ' +
        '<strong>' + esc(num(resumen.recursos_sobreasignados)) + '</strong> sobreasignado(s) · ' +
        '<strong>' + esc(num(resumen.dias_con_exceso)) + '</strong> día(s) con exceso · mayor exceso ' +
        '<strong>' + pct(resumen.mayor_exceso_pct) + '</strong> · ' +
        esc(fmt(resumen.horas_totales)) + ' h equivalentes</span>';
    }
    var filas = c.utilizacion || [];
    util.innerHTML = filas.length ? filas.map(function (u) {
      var sobre = num(u.utilizacion_pct) > 100;
      return '<tr class="' + (sobre ? 'sobre' : '') + '" data-recurso="' + esc(u.recurso) + '">' +
        '<td><strong>' + esc(u.recurso) + '</strong> ' + esc(u.recurso_nombre || '') +
        '<div class="rc-sub">' + esc(u.rol || '') + '</div></td>' +
        '<td><span class="badge ' + tipoClase(u.tipo) + '">' + esc(u.tipo || '—') + '</span></td>' +
        '<td class="num">' + esc(u.capacidad_pct !== undefined ? pct(u.capacidad_pct) : '—') + '</td>' +
        '<td class="num">' + esc(num(u.dias_ocupados)) + '</td>' +
        '<td class="num">' + pct(u.carga_maxima_pct) + '</td>' +
        '<td>' + barraUso(u.utilizacion_pct) + '</td>' +
        '<td>' + (sobre ? '<span class="badge b-bad">Sobreasignado</span>' :
          '<span class="badge b-ok">En rango</span>') + '</td>' +
        '</tr>';
    }).join('') : sinFilas(7, 'Sin recursos con carga en el horizonte.');
    var listaPicos = (c.sobreasignacion || []).slice(0, 12);
    picos.innerHTML = listaPicos.length ? listaPicos.map(function (p) {
      return '<tr class="sobre">' +
        '<td><strong>' + esc(p.recurso) + '</strong> ' + esc(p.recurso_nombre || '') + '</td>' +
        '<td>' + esc(fechaCorta(p.fecha)) + '</td>' +
        '<td class="num">' + pct(p.carga_pct) + '</td>' +
        '<td class="num">' + pct(p.capacidad_pct) + '</td>' +
        '<td class="num"><strong style="color:var(--ban-4)">' + pct(p.exceso_pct) + '</strong></td>' +
        '</tr>';
    }).join('') : sinFilas(5, 'Ningún recurso supera su capacidad en el horizonte.');
    pintarSelectCarga();
    pintarChartCarga();
    window.REC_ULTIMA_CARGA = c;
  }

  function recursosConCarga() {
    return ((st.carga && st.carga.recursos) || []).filter(function (r) {
      return r.dias && Object.keys(r.dias).length;
    });
  }
  function pintarSelectCarga() {
    var sel = $('#rc-b4-carga-recurso');
    if (!sel) return;
    var lista = recursosConCarga();
    if (!lista.length) { sel.innerHTML = '<option value="">Sin recursos</option>'; return; }
    var actual = st.cargaSel || lista[0].recurso;
    if (!lista.some(function (r) { return String(r.recurso) === String(actual); })) {
      actual = lista[0].recurso;
    }
    st.cargaSel = String(actual);
    sel.innerHTML = lista.map(function (r) {
      return '<option value="' + esc(r.recurso) + '"' +
        (String(r.recurso) === String(actual) ? ' selected' : '') + '>' +
        esc(r.recurso + ' · ' + (r.recurso_nombre || '')) + '</option>';
    }).join('');
  }
  function tema() {
    var d = document.body.classList.contains('dark');
    return {
      texto: d ? '#cbd5e1' : '#475569',
      muted: d ? '#5b6b80' : '#64748b',
      rejilla: d ? 'rgba(148,163,184,.16)' : 'rgba(100,116,139,.12)'
    };
  }
  function pintarChartCarga() {
    var lienzo = $('#rc-b4-carga-lienzo');
    if (!lienzo) return;
    if (charts.carga) { charts.carga.destroy(); charts.carga = null; }
    var dias = (st.carga && st.carga.dias) || [];
    var rec = null;
    recursosConCarga().forEach(function (r) {
      if (String(r.recurso) === String(st.cargaSel)) rec = r;
    });
    if (!rec || !dias.length) {
      lienzo.innerHTML = '<div class="rc-vacio" id="rc-b4-carga-vacio">Sin carga diaria que dibujar.</div>';
      return;
    }
    if (typeof Chart === 'undefined') {
      lienzo.innerHTML = '<div class="rc-vacio">Chart.js no está disponible.</div>';
      return;
    }
    if (!$('#rc-b4-carga')) {
      lienzo.innerHTML = '<canvas id="rc-b4-carga"></canvas>';
    }
    var canvas = $('#rc-b4-carga');
    var t = tema();
    var cargas = dias.map(function (d) { return num((rec.dias[d] || {}).carga_pct); });
    var cap = dias.map(function (d) {
      var v = rec.dias[d] || {};
      return v.capacidad_pct !== undefined ? num(v.capacidad_pct) : num(rec.capacidad_pct);
    });
    var color = cargas.some(function (v, i) { return v > cap[i] + 0.01; }) ? '#E30613' : '#0A7ABF';
    charts.carga = new Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: dias.map(fechaCorta),
        datasets: [{
          label: 'Carga de ' + (rec.recurso_nombre || rec.recurso) + ' (% de un frente)',
          data: cargas, borderColor: color, backgroundColor: 'rgba(10,122,191,.12)',
          borderWidth: 2, fill: true, tension: 0.25, pointRadius: 2, pointHoverRadius: 4
        }, {
          label: 'Capacidad (' + pct(rec.capacidad_pct) + ')',
          data: cap, borderColor: '#E30613', borderWidth: 1.5, borderDash: [6, 4],
          pointRadius: 0, fill: false
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: {mode: 'index', intersect: false},
        color: t.texto,
        plugins: {
          legend: {position: 'bottom', labels: {color: t.texto, boxWidth: 12,
            boxHeight: 12, font: {size: 10}, usePointStyle: true}},
          tooltip: {callbacks: {label: function (c) { return c.dataset.label + ': ' + pct(c.parsed.y); }}}
        },
        scales: {
          x: {grid: {display: false}, ticks: {color: t.muted, font: {size: 10}}},
          y: {beginAtZero: true, title: {display: true, text: '% de la capacidad del recurso',
             color: t.muted, font: {size: 10}},
            ticks: {color: t.muted, font: {size: 10}, callback: function (v) { return v + ' %'; }},
            grid: {color: t.rejilla}}
        }
      }
    });
    var nota = $('#rc-b4-carga-nota');
    if (nota) {
      nota.textContent = 'Serie diaria del recurso seleccionado; el 100 % de la capacidad de trabajo ' +
        'equivale a ' + fmt(num(rec.capacidad)) + ' frente(s) (unidades en %). ' +
        'La línea roja marca la capacidad.';
    }
  }

  /* -------------------------------------------------- panel 3: nivelación */
  function estadoNivelacion() {
    var n = (st.estado && st.estado.nivelacion) || {};
    var caja = $('#rc-b4-nivel-estado');
    if (!caja) return;
    if (n.aplicada) {
      caja.innerHTML = '<span class="badge b-cos">Nivelación aplicada</span> ' +
        esc(num(n.total)) + ' movimiento(s) · plan original con huella <code>' +
        esc(String(n.huella_plan_original || '').slice(0, 12)) + '…</code>';
    } else {
      caja.innerHTML = '<span class="badge b-ok">Plan original intacto</span> ' +
        'No hay una nivelación aplicada en el proyecto.';
    }
  }
  function renderNivelacion(resultado) {
    var cont = $('#rc-b4-nivel-resumen');
    var cuerpo = $('#rc-b4-nivel-body');
    if (!cont || !cuerpo) return;
    estadoNivelacion();
    var r = resultado || st.nivelResult;
    if (!r) {
      cont.innerHTML = '<span class="rc-sub">Aún no se ha ejecutado una nivelación en esta sesión. ' +
        'Marque las opciones y pulse «Nivelar».</span>';
      cuerpo.innerHTML = sinFilas(6, 'Sin movimientos propuestos.');
      return;
    }
    var res = r.resumen || {};
    cont.innerHTML = ''
      + '<div class="rc-b4-resumen-chip"><span>Días con exceso</span><strong>' +
        esc(num(res.dias_con_exceso_antes)) + ' → ' + esc(num(res.dias_con_exceso_despues)) + '</strong></div>'
      + '<div class="rc-b4-resumen-chip"><span>Picos</span><strong>' +
        esc(num(res.picos_antes)) + ' → ' + esc(num(res.picos_despues)) + '</strong></div>'
      + '<div class="rc-b4-resumen-chip"><span>Mayor exceso</span><strong>' +
        pct(res.mayor_exceso_pct_antes) + ' → ' + pct(res.mayor_exceso_pct_despues) + '</strong></div>'
      + '<div class="rc-b4-resumen-chip"><span>Tareas movidas</span><strong>' +
        esc(num(res.tareas_movidas)) + '</strong></div>'
      + '<div class="rc-b4-resumen-chip"><span>Retraso estimado</span><strong>' +
        esc(num(res.retraso_estimado_dias)) + ' día(s)</strong></div>'
      + '<div class="rc-b4-resumen-chip"><span>Plan original</span><strong>' +
        (res.plan_original_preservado !== false ? 'Preservado' : 'No preservado') + '</strong></div>';
    var movs = r.movimientos || [];
    cuerpo.innerHTML = movs.length ? movs.map(function (m) {
      return '<tr class="' + (m.critica ? 'sobre' : '') + '">' +
        '<td><strong>' + esc(m.tarea) + '</strong>' + (m.nombre ? ' · ' + esc(m.nombre) : '') + '</td>' +
        '<td>' + esc(fechaCorta(m.inicio_antes)) + ' → <strong>' + esc(fechaCorta(m.inicio_despues)) + '</strong></td>' +
        '<td class="num">' + esc(num(m.desplazamiento_dias)) + ' día(s)</td>' +
        '<td class="num">' + esc(num(m.holgura_disponible)) + '</td>' +
        '<td>' + esc((m.recursos || []).join(', ')) + '</td>' +
        '<td>' + (m.critica ? '<span class="badge b-bad">Crítica</span>' :
          '<span class="badge b-ok">No crítica</span>') + '</td>' +
        '</tr>';
    }).join('') : sinFilas(6, 'La nivelación no propone movimientos: no hay sobreasignación resoluble con estas opciones.');
    var huella = (r.plan_original || {}).huella || '';
    var nota = $('#rc-b4-nivel-nota');
    if (nota) {
      nota.innerHTML = 'Huella SHA-256 del plan original: <code title="' + esc(huella) + '">' +
        esc(huella ? huella.slice(0, 16) + '…' : '—') + '</code> · ' +
        'la nivelación no modifica el cronograma: solo propone movimientos y el plan original se ' +
        'guarda para revertir.';
    }
  }
  function nivelar() {
    var permitir = !!($('#rc-b4-permitir-retraso') && $('#rc-b4-permitir-retraso').checked);
    if (st.modo === 'ejemplo') {
      st.nivelResult = ejemploB4().nivelacion;
      st.nivelResult.permitir_retraso = permitir;
      renderNivelacion(st.nivelResult);
      aviso('Nivelación de ejemplo calculada en el navegador (no se guarda).', 'ok');
      return;
    }
    var cuerpo = {proyecto: st.proyecto, opciones: {permitir_retraso: permitir}};
    if (st.tareas.length) {
      cuerpo.tareas = st.tareas;
      cuerpo.calendario = calendarioB4();
    }
    aviso('Nivelando…');
    post('/nivelar', cuerpo).then(function (d) {
      st.nivelResult = d.nivelacion || null;
      if (d.estado) st.estado.nivelacion = d.estado;
      renderNivelacion(st.nivelResult);
      estadoNivelacion();
      pintarKpis();
      aviso('Nivelación completada: ' + num((st.nivelResult || {}).resumen &&
        st.nivelResult.resumen.tareas_movidas) + ' tarea(s) movida(s).', 'ok');
      return cargarCarga().then(pintarTodo);
    }).catch(function (e) {
      aviso('No se pudo nivelar: ' + (e.message || e), 'error');
    });
  }
  function revertir() {
    if (st.modo === 'ejemplo') {
      st.nivelResult = null;
      renderNivelacion(null);
      aviso('Reversión de ejemplo: se descarta la propuesta local (no se guarda).', 'ok');
      return;
    }
    aviso('Revirtiendo la nivelación…');
    post('/nivelar/revertir', {proyecto: st.proyecto}).then(function (d) {
      st.nivelResult = null;
      if (d.estado) st.estado.nivelacion = d.estado;
      renderNivelacion(null);
      estadoNivelacion();
      pintarKpis();
      aviso('Plan original restaurado (' + num(d.revertidos) + ' movimiento(s) revertido(s)).', 'ok');
      return cargarCarga().then(pintarTodo);
    }).catch(function (e) {
      aviso('No se pudo revertir: ' + (e.message || e), 'error');
    });
  }

  /* ---------------------------------------------------- panel 4: tarifas */
  function renderTarifas() {
    var cuerpo = $('#rc-b4-tar-body');
    var vigentesBody = $('#rc-b4-tar-vig-body');
    var valid = $('#rc-b4-tar-validacion');
    if (!cuerpo || !vigentesBody) return;
    var indiceVig = {};
    (st.vigentes || []).forEach(function (v) { indiceVig[v.rol + '|' + v.moneda] = v; });
    var filas = (st.tarifas || []).slice().sort(function (a, b) {
      return (String(a.rol) + String(a.moneda) + String(a.desde)) <
        (String(b.rol) + String(b.moneda) + String(b.desde)) ? -1 : 1;
    });
    cuerpo.innerHTML = filas.length ? filas.map(function (t) {
      var v = indiceVig[t.rol + '|' + t.moneda];
      var estado = v ? v.estado : 'sin_tarifa';
      return '<tr data-rol="' + esc(t.rol) + '" data-moneda="' + esc(t.moneda) + '">' +
        '<td><strong>' + esc(t.rol) + '</strong></td>' +
        '<td><span class="badge b-trab">' + esc(t.moneda) + '</span></td>' +
        '<td>' + esc(t.base || '—') + '</td>' +
        '<td class="num">' + dinero(t.valor_dia, t.moneda) + '</td>' +
        '<td class="num">' + dinero(t.valor_hora, t.moneda) + '</td>' +
        '<td>' + esc(fechaCorta(t.desde)) + '</td>' +
        '<td>' + esc(t.hasta ? fechaCorta(t.hasta) : 'abierta') + '</td>' +
        '<td>' + estadoBadge(estado) + '</td>' +
        '</tr>';
    }).join('') : sinFilas(8, 'No hay tarifas B4 registradas para este proyecto.');
    vigentesBody.innerHTML = (st.vigentes || []).length ? st.vigentes.map(function (v) {
      return '<tr data-rol="' + esc(v.rol) + '">' +
        '<td><strong>' + esc(v.rol) + '</strong></td>' +
        '<td>' + esc(v.moneda) + '</td>' +
        '<td>' + estadoBadge(v.estado) + '</td>' +
        '<td>' + esc(v.tarifa_id || '—') + '</td>' +
        '<td class="num">' + dinero(v.valor_dia, v.moneda) + '</td>' +
        '<td>' + esc(v.desde ? fechaCorta(v.desde) : '—') + ' → ' +
        esc(v.hasta ? fechaCorta(v.hasta) : 'abierta') + '</td>' +
        '</tr>';
    }).join('') : sinFilas(6, 'Sin tarifas para evaluar en la fecha elegida.');
    if (valid) {
      var res = (st.validacion && st.validacion.resumen) || {};
      var puede = res.puede_costear !== false && res.todas_vigentes !== false;
      var filasVal = (st.validacion && st.validacion.filas) || [];
      valid.innerHTML = '<div class="rc-b4-resumen-chip"><span>Vigencia al ' +
        esc(fechaCorta(st.fecha)) + '</span><strong>' +
        (puede ? '<span class="badge b-ok">Se puede costear</span>' :
          '<span class="badge b-bad">Costos bloqueados</span>') + '</strong></div>' +
        '<div class="rc-b4-resumen-chip"><span>Tarifas no vigentes</span><strong>' +
        esc(num(res.costos_bloqueados)) + '</strong></div>' +
        '<div class="rc-b4-resumen-chip"><span>Recursos afectados</span><strong>' +
        esc(num(res.recursos_afectados)) + '</strong></div>' +
        (filasVal.length ? '<table class="rc-tab rc-b4-tabvalid"><thead><tr>' +
          '<th>Rol</th><th>Moneda</th><th>Estado</th><th>Recursos afectados</th></tr></thead><tbody>' +
          filasVal.map(function (f) {
            return '<tr><td>' + esc(f.rol) + '</td><td>' + esc(f.moneda) + '</td>' +
              '<td>' + estadoBadge(f.estado) + '</td>' +
              '<td>' + esc((f.recursos_afectados || []).join(', ') || '—') + '</td></tr>';
          }).join('') + '</tbody></table>' : '');
    }
  }
  function cambiarFecha() {
    var input = $('#rc-b4-fecha');
    if (!input) return;
    var valor = input.value || HOY;
    st.fecha = valor;
    if (st.modo === 'ejemplo') {
      repintarVigenciaEjemplo();
      renderTarifas();
      pintarKpis();
      return;
    }
    aviso('Actualizando vigencia al ' + fechaCorta(st.fecha) + '…');
    Promise.all([cargarVigentes(), cargarValidacion()]).then(function () {
      renderTarifas();
      pintarKpis();
      aviso('Vigencia de tarifas actualizada al ' + fechaCorta(st.fecha) + '.', 'ok');
    });
  }

  /* ------------------------------------------------------------ pintar todo */
  function pintarTodo() {
    pintarCabecera();
    pintarKpis();
    renderAsignaciones();
    renderCarga();
    renderNivelacion(st.nivelResult);
    renderTarifas();
    var input = $('#rc-b4-fecha');
    if (input && !input.value) input.value = st.fecha;
    window.APP_RECURSOS_B4 = {
      modo: st.modo,
      motivo: st.motivo,
      proyecto: st.proyecto,
      fecha: st.fecha,
      asignaciones: (st.asignaciones || []).length,
      tareas_multi: num((st.estado || {}).tareas_con_multiples_recursos),
      tarifas: (st.tarifas || []).length,
      sobreasignados: num(((st.carga || {}).resumen || {}).recursos_sobreasignados),
      picos: num(((st.carga || {}).resumen || {}).picos),
      tab: st.tabActiva || 'asig',
      renderizado: true
    };
  }

  /* --------------------------------------------------------------- pestañas */
  function activarTab(clave) {
    st.tabActiva = clave;
    Array.prototype.forEach.call(document.querySelectorAll('.rc-b4-tabbtn'), function (b) {
      var on = b.getAttribute('data-tab') === clave;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on) b.classList.add('on'); else b.classList.remove('on');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.rc-b4-panel'), function (p) {
      p.hidden = p.getAttribute('data-panel') !== clave;
    });
    if (clave === 'carga') pintarChartCarga();
    if (window.APP_RECURSOS_B4) window.APP_RECURSOS_B4.tab = clave;
  }
  function enlazarTabs() {
    var botones = Array.prototype.slice.call(document.querySelectorAll('.rc-b4-tabbtn'));
    botones.forEach(function (b, i) {
      b.addEventListener('click', function () { activarTab(b.getAttribute('data-tab')); });
      b.addEventListener('keydown', function (ev) {
        var destino = null;
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') destino = botones[(i + 1) % botones.length];
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') destino = botones[(i - 1 + botones.length) % botones.length];
        if (ev.key === 'Home') destino = botones[0];
        if (ev.key === 'End') destino = botones[botones.length - 1];
        if (destino) {
          ev.preventDefault();
          activarTab(destino.getAttribute('data-tab'));
          destino.focus();
        }
      });
    });
  }
  function enlazarControles() {
    var refrescar = $('#rc-b4-refrescar');
    if (refrescar) refrescar.addEventListener('click', function () { cargarTodo(); });
    var sel = $('#rc-b4-carga-recurso');
    if (sel) sel.addEventListener('change', function () {
      st.cargaSel = this.value;
      pintarChartCarga();
      if (window.APP_RECURSOS_B4) window.APP_RECURSOS_B4.cargaSel = st.cargaSel;
    });
    var nivelarBtn = $('#rc-b4-btn-nivelar');
    if (nivelarBtn) nivelarBtn.addEventListener('click', nivelar);
    var revertirBtn = $('#rc-b4-btn-revertir');
    if (revertirBtn) revertirBtn.addEventListener('click', revertir);
    var fecha = $('#rc-b4-fecha');
    if (fecha) {
      fecha.value = st.fecha;
      fecha.addEventListener('change', cambiarFecha);
    }
    var actualizar = $('#rc-b4-tar-actualizar');
    if (actualizar) actualizar.addEventListener('click', cambiarFecha);
    /* Recolorear el gráfico cuando el shell cambia de tema (body.dark). */
    if (window.MutationObserver && document.body) {
      var ultimo = document.body.classList.contains('dark');
      new MutationObserver(function () {
        var ahora = document.body.classList.contains('dark');
        if (ahora !== ultimo) { ultimo = ahora; pintarChartCarga(); }
      }).observe(document.body, {attributes: true, attributeFilter: ['class']});
    }
  }

  /* ----------------------------------------------------------------- API */
  function iniciar(ctx) {
    if (st.iniciado) return;
    st.iniciado = true;
    ctx = ctx || {};
    var pidUrl = '';
    try { pidUrl = new URLSearchParams(window.location.search).get('proyecto') || ''; }
    catch (e) { pidUrl = ''; }
    st.proyecto = String(pidUrl || ctx.proyecto || '').trim();
    st.tareas = ctx.tareas || [];
    st.calendario = ctx.calendario || null;
    st.esPaginaEjemplo = !!ctx.esEjemplo;
    enlazarTabs();
    enlazarControles();
    activarTab('asig');
    if (!st.proyecto) {
      usarEjemplo('No se ha identificado el proyecto activo; se muestra un ejemplo rotulado.');
      pintarTodo();
      return;
    }
    cargarTodo();
  }

  window.RecursosB4 = {
    iniciar: iniciar,
    recargar: cargarTodo,
    estado: function () { return st; },
    activarTab: activarTab
  };
})();
