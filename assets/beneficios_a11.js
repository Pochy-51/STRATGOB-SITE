/* Ola 2 / A11 (V6.1) — bloque de beneficios en la página /beneficios.
 *
 * Consume el API existente sin rutas nuevas:
 *   GET  /api/beneficios  -> cartera con "a11" por beneficio y resumen.a11
 *   POST /api/beneficios  -> {"accion": "<accion A11>", ...}
 *
 * Pinta cuatro paneles: medición automática 3/6/12, atribución, reporte
 * separado de lo no verificado y plan de recuperación automático.
 */
(function () {
  'use strict';

  var A = {
    datos: null,
    a11: null,
    beneficios: [],
    tab: 'medicion',
    ocupado: false,
    beneficioVerificar: null,
    beneficioAtribuir: null
  };

  function $(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function num(v, d) { return window.UX42 ? UX42.fmtNum(v, d) : String(v); }
  function fecha(v) { return window.UX42 ? UX42.fmtFecha(v) : String(v || ''); }
  function toast(msg, tipo, opciones) {
    if (window.UX42 && UX42.toast) UX42.toast(msg, tipo || 'info', opciones || {});
  }
  function pct(v) { return (Math.round(Number(v || 0) * 10) / 10) + ' %'; }

  /* ------------------------------------------------------------- carga */
  function cargar() {
    if (A.ocupado) return;
    A.ocupado = true;
    var peticion = window.UX42 && UX42.fetchJSON
      ? UX42.fetchJSON('/api/beneficios')
      : fetch('/api/beneficios', { headers: { Accept: 'application/json' } })
          .then(function (r) { return r.json(); });
    peticion.then(function (d) {
      d = d || {};
      A.datos = d;
      A.a11 = (d.resumen && d.resumen.a11) || {};
      A.beneficios = (d.beneficios || []).map(function (b) { return b || {}; });
      A.ocupado = false;
      pintarTodo();
    }).catch(function (e) {
      A.ocupado = false;
      var detalle = (e && (e.status || e.message)) || 'sin respuesta';
      $('a11-sello').textContent = 'No se pudo cargar el bloque A11 (' + detalle + ').';
      toast('El bloque A11 no pudo leer /api/beneficios.', 'error');
    });
  }

  function postAccion(payload) {
    if (A.ocupado) return Promise.resolve(null);
    A.ocupado = true;
    var cuerpo = JSON.stringify(payload);
    return fetch('/api/beneficios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: cuerpo
    }).then(function (r) {
      return r.text().then(function (txt) {
        var datos = null;
        try { datos = txt ? JSON.parse(txt) : null; } catch (e) { datos = null; }
        if (!r.ok) {
          var err = new Error('HTTP ' + r.status);
          err.status = r.status;
          err.datos = datos;
          throw err;
        }
        return datos || {};
      });
    }).then(function (d) {
      A.ocupado = false;
      var res = d.beneficio || d.resultado || {};
      var mensaje = res.mensaje || 'Acción A11 ejecutada.';
      if (payload.accion === 'medicion_automatica') {
        var r = res.resumen_ejecucion || {};
        mensaje = 'Medición automática: ' + num(r.mediciones_registradas || 0, 0)
          + ' medición(es) registradas de ' + num(r.beneficios_evaluados || 0, 0)
          + ' beneficio(s) evaluados.';
      }
      if (Array.isArray(d.advertencias) && d.advertencias.length) {
        toast(d.advertencias.join(' '), 'info', { titulo: 'A11 · observaciones' });
      }
      toast(mensaje, 'ok', { titulo: 'A11 · beneficios' });
      cargar();
      /* La cartera principal de la página se refresca con el evento. */
      try {
        window.dispatchEvent(new CustomEvent('beneficios:recargar'));
      } catch (e) { /* navegadores antiguos */ }
      return d;
    }).catch(function (e) {
      A.ocupado = false;
      var lista = [];
      if (e && e.datos && Array.isArray(e.datos.errores)) lista = e.datos.errores.map(String);
      if (e && e.datos && e.datos.error) lista = [String(e.datos.error)];
      if (!lista.length) {
        lista = [e && e.status ? 'El servidor respondió HTTP ' + e.status + '.'
          : 'No se pudo conectar con el servidor.'];
      }
      toast(lista.join(' '), 'error', { titulo: 'A11 · no se pudo ejecutar la acción' });
      return null;
    });
  }

  /* ------------------------------------------------------------- pintado */
  function pintarTodo() {
    var med = (A.a11 && A.a11.medicion) || {};
    var ver = (A.a11 && A.a11.verificacion) || {};
    var at = (A.a11 && A.a11.atribucion) || {};
    var rec = (A.a11 && A.a11.recuperacion) || {};
    $('a11-sello').textContent = 'Corte ' + fecha((A.datos && A.datos.resumen
      && A.datos.resumen.fecha_corte) || '')
      + (med.ultima_ejecucion ? ' · conector ejecutado ' + fecha(med.ultima_ejecucion) : '');
    pintarKpis(med, ver, rec);
    pintarMedicion(med);
    pintarAtribucion(at);
    pintarVerificacion(ver);
    pintarRecuperacion(rec);
    mostrarTab(A.tab);
    revelarBloqueSiAncla();
  }

  /* A11 integración: la navegación del producto enlaza las pestañas con
     #a11-medicion / #a11-verificacion / #a11-recuperacion. Esos hashes no son
     ids del documento (la pestaña la resuelve este módulo), así que el
     navegador no desplaza solo: al llegar desde el riel se deja el bloque a
     la vista, y si el hash cambia con la página abierta se cambia de pestaña
     sin recargar. */
  function revelarBloqueSiAncla() {
    if (!/^#a11-/.test(String(window.location.hash || ''))) return;
    var raiz = $('bn-a11');
    if (!raiz || typeof raiz.scrollIntoView !== 'function') return;
    try {
      raiz.scrollIntoView({ block: 'start', behavior: 'auto' });
    } catch (e) { /* navegadores sin opciones de scroll */ }
  }

  function tarjetaKpi(valor, etiqueta, clase) {
    return '<div class="a11-kpi ' + (clase || '') + '"><div class="v">' + esc(valor)
      + '</div><div class="l">' + esc(etiqueta) + '</div></div>';
  }

  function pintarKpis(med, ver, rec) {
    var cobertura = med.cobertura_pct || 0;
    var claseCob = cobertura >= 80 ? 'k-ok' : (cobertura >= 50 ? 'k-warn' : 'k-bad');
    var verificados = (ver.Verificado || {}).beneficios || 0;
    var total = ver.total_beneficios || 0;
    $('a11-kpis').innerHTML =
      tarjetaKpi(pct(cobertura), 'Cobertura de hitos 3/6/12', claseCob)
      + tarjetaKpi(num(med.beneficios_con_hitos_vencidos || 0, 0),
                   'Beneficios con hito vencido', 'k-warn')
      + tarjetaKpi(verificados + ' / ' + total, 'Beneficios verificados',
                   verificados === 0 ? 'k-bad' : 'k-ok')
      + tarjetaKpi(num(rec.planes_activos || 0, 0), 'Planes de recuperación activos',
                   (rec.planes_activos || 0) > 0 ? 'k-warn' : 'k-ok');
  }

  function chipHito(h) {
    var clase = { Medido: 'ok', Vencido: 'bad', Pendiente: 'warn', 'No aplica': 'na' }[h.estado] || 'na';
    var simbolo = { Medido: '✓', Vencido: '!', Pendiente: '·', 'No aplica': '—' }[h.estado] || '·';
    var titulo = h.mes + ' meses · ' + h.estado + ' · ' + fecha(h.fecha_objetivo)
      + (h.valor !== null && h.valor !== undefined ? ' · valor ' + h.valor : '');
    return '<span class="a11-chip ' + clase + '" title="' + esc(titulo)
      + '" data-hito="' + esc(h.mes) + '" data-estado="' + esc(h.estado) + '">'
      + h.mes + 'm ' + simbolo + '</span>';
  }

  function badgeVerificacion(estado) {
    var clase = { Verificado: 'ux-b-ok', 'No verificado': 'ux-b-bad',
      'Pendiente de verificación': 'ux-b-warn', 'Sin medición': 'ux-b-neutral' }[estado]
      || 'ux-b-neutral';
    return '<span class="ux-badge ' + clase + '" data-verificacion="' + esc(estado) + '">'
      + esc(estado) + '</span>';
  }

  function pintarMedicion(med) {
    var filas = A.beneficios.map(function (b) {
      var m = (b.a11 && b.a11.medicion) || {};
      var hitos = m.hitos || [];
      return '<tr data-beneficio="' + esc(b.id) + '">'
        + '<td>' + esc(b.proyecto_nombre || b.proyecto || '—') + '</td>'
        + '<td style="max-width:260px">' + esc(b.nombre_metrica || '—') + '</td>'
        + '<td>' + esc(m.plan_medicion || '—') + '</td>'
        + '<td>' + hitos.map(chipHito).join('') + '</td>'
        + '<td class="num">' + num(m.medidos || 0, 0) + '</td>'
        + '<td class="num">' + num(m.vencidos || 0, 0) + '</td>'
        + '<td>' + badgeVerificacion(((b.a11 || {}).verificacion || {}).estado) + '</td>'
        + '<td><button type="button" class="ux-btn ux-btn-sm" data-a11-medir="'
        + esc(b.id) + '">Medir ahora</button></td></tr>';
    }).join('');
    var porMes = med.hitos_por_mes || {};
    var resumen = ['3', '6', '12'].map(function (mes) {
      var d = porMes[mes] || {};
      return '<span class="a11-chip ' + ((d.vencidos || 0) > 0 ? 'bad' : 'ok') + '">'
        + mes + ' meses: ' + num(d.medidos || 0, 0) + ' medidos / '
        + num(d.vencidos || 0, 0) + ' vencidos</span>';
    }).join(' ');
    $('a11-panel-medicion').innerHTML =
      '<div class="ux-row" style="flex-wrap:wrap;gap:8px;margin-bottom:8px">' + resumen + '</div>'
      + '<div class="scroll" style="max-height:420px"><table class="ux-table" id="a11-tabla-medicion">'
      + '<thead><tr><th>Proyecto</th><th>Beneficio</th><th>Plan</th>'
      + '<th>Hitos 3 / 6 / 12</th><th class="num">Medidos</th><th class="num">Vencidos</th>'
      + '<th>Verificación</th><th>Acción</th></tr></thead><tbody>' + filas + '</tbody></table></div>'
      + '<p class="ux-small ux-muted" style="margin-top:8px">' + esc(med.regla || '') + '</p>';
    UX42.qsa('#a11-panel-medicion [data-a11-medir]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        boton.disabled = true;
        postAccion({ accion: 'medicion_automatica', beneficio_id: boton.getAttribute('data-a11-medir') })
          .then(function () { boton.disabled = false; });
      });
    });
  }

  function colorCategoria(clave) {
    return { proyecto: '#00529B', programa: '#0A7ABF', operacion: '#22c55e', externo: '#f59e0b' }[clave]
      || '#5b6b80';
  }

  function barraReparto(reparto) {
    return '<div class="a11-split" title="Reparto de la atribución">'
      + (reparto || []).map(function (f) {
        return '<i style="width:' + Math.max(0, Math.min(100, Number(f.pct) || 0)) + '%;background:'
          + colorCategoria(f.categoria) + '" title="' + esc(f.etiqueta) + ': ' + esc(f.pct) + ' %"></i>';
      }).join('') + '</div>';
  }

  function pintarAtribucion(at) {
    var categorias = (at.por_categoria || []).map(function (c) {
      return '<div class="a11-kpi"><div class="v">' + pct(c.pct_promedio) + '</div>'
        + '<div class="l">' + esc(c.etiqueta) + '</div>'
        + '<div class="ux-small ux-muted">' + num(c.monto_atribuible_rd || 0, 0) + ' RD$</div></div>';
    }).join('');
    var filas = A.beneficios.map(function (b) {
      var a = (b.a11 && b.a11.atribucion) || {};
      return '<tr data-beneficio="' + esc(b.id) + '">'
        + '<td>' + esc(b.proyecto_nombre || b.proyecto || '—') + '</td>'
        + '<td style="max-width:240px">' + esc(b.nombre_metrica || '—') + '</td>'
        + '<td>' + barraReparto(a.reparto) + '</td>'
        + '<td class="num">' + pct(a.pct_proyecto || 0) + '</td>'
        + '<td class="num">' + num(a.valor_atribuible_proyecto || 0, 1) + ' ' + esc(b.unidad || '') + '</td>'
        + '<td>' + esc(a.estado_conciliacion || '—') + '</td>'
        + '<td><button type="button" class="ux-btn ux-btn-sm" data-a11-atribuir="'
        + esc(b.id) + '">Ajustar</button></td></tr>';
    }).join('');
    $('a11-panel-atribucion').innerHTML =
      '<div class="a11-kpis">' + categorias + '</div>'
      + '<div class="ux-row" style="flex-wrap:wrap;gap:10px;margin:8px 0">'
      + '<span class="a11-chip ' + ((at.pct_conciliado || 0) > 0 ? 'ok' : 'warn') + '">'
      + 'Conciliado: ' + pct(at.pct_conciliado || 0) + '</span>'
      + '<span class="a11-chip ok">Atribuible al proyecto: '
      + num(at.monto_atribuible_proyecto_rd || 0, 0) + ' RD$</span></div>'
      + '<div class="scroll" style="max-height:420px"><table class="ux-table" id="a11-tabla-atribucion">'
      + '<thead><tr><th>Proyecto</th><th>Beneficio</th><th>Reparto</th>'
      + '<th class="num">% proyecto</th><th class="num">Valor atribuible</th>'
      + '<th>Conciliación</th><th>Acción</th></tr></thead><tbody>' + filas + '</tbody></table></div>'
      + '<p class="ux-small ux-muted" style="margin-top:8px">' + esc(at.regla || '') + '</p>';
    UX42.qsa('#a11-panel-atribucion [data-a11-atribuir]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        abrirAtribucion(boton.getAttribute('data-a11-atribuir'));
      });
    });
  }

  function grupoVerificacion(nombre, datos, clase) {
    datos = datos || {};
    return '<div class="a11-kpi ' + clase + '"><div class="v">' + num(datos.beneficios || 0, 0)
      + '</div><div class="l">' + esc(nombre) + '</div>'
      + '<div class="ux-small ux-muted">' + num(datos.monto_realizado_rd || 0, 0)
      + ' RD$ realizados</div>'
      + '<div class="ux-small ux-muted">' + pct(datos.pct_realizacion_promedio || 0)
      + ' de realización promedio</div></div>';
  }

  function pintarVerificacion(ver) {
    var lista = ver.lista_no_verificados || [];
    var filas = lista.map(function (x) {
      return '<tr data-beneficio="' + esc(x.beneficio_id) + '">'
        + '<td>' + esc(x.proyecto_nombre || x.proyecto || '—') + '</td>'
        + '<td style="max-width:230px">' + esc(x.metrica || '—') + '</td>'
        + '<td>' + badgeVerificacion(x.verificacion) + '</td>'
        + '<td class="num">' + pct(x.pct_realizacion || 0) + '</td>'
        + '<td>' + esc(x.motivo || '—') + '</td>'
        + '<td><button type="button" class="ux-btn ux-btn-sm" data-a11-verificar="'
        + esc(x.beneficio_id) + '">Verificar</button></td></tr>';
    }).join('');
    $('a11-panel-verificacion').innerHTML =
      '<div class="a11-kpis">'
      + grupoVerificacion('Verificados', ver.Verificado, 'k-ok')
      + grupoVerificacion('Pendientes de verificar', ver['Pendiente de verificación'], 'k-warn')
      + grupoVerificacion('Rechazados', ver['No verificado'], 'k-bad')
      + grupoVerificacion('Sin medición', ver['Sin medición'], '')
      + '</div>'
      + '<div class="ux-row" style="flex-wrap:wrap;gap:10px;margin:8px 0">'
      + '<span class="a11-chip ok">Cobertura verificada: '
      + pct(ver.cobertura_verificada_pct || 0) + '</span>'
      + '<span class="a11-chip bad">No verificado: '
      + num(ver.no_verificados_total || 0, 0) + ' beneficio(s)</span></div>'
      + '<h4 style="margin:10px 0 6px;font-size:12.5px;color:var(--ban-2)">'
      + 'Reporte separado de lo no verificado</h4>'
      + '<div class="scroll" style="max-height:380px"><table class="ux-table" id="a11-tabla-verificacion">'
      + '<thead><tr><th>Proyecto</th><th>Beneficio</th><th>Verificación</th>'
      + '<th class="num">% realización</th><th>Motivo</th><th>Acción</th></tr></thead>'
      + '<tbody>' + (filas || '<tr><td colspan="6">No hay beneficios sin verificar.</td></tr>')
      + '</tbody></table></div>'
      + '<p class="ux-small ux-muted" style="margin-top:8px">' + esc(ver.regla || '') + '</p>';
    UX42.qsa('#a11-panel-verificacion [data-a11-verificar]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        abrirVerificacion(boton.getAttribute('data-a11-verificar'));
      });
    });
  }

  function pintarRecuperacion(rec) {
    var planes = A.beneficios.map(function (b) {
      return (b.a11 && b.a11.plan_recuperacion) || {};
    }).filter(function (p) { return p && p.aplica; });
    var tarjetas = planes.map(function (p) {
      var gravedad = { Alta: 'bad', Media: 'warn', Baja: 'na' }[p.gravedad] || 'na';
      var acciones = (p.acciones || []).map(function (a) {
        var claseEstado = { Completada: 'ok', 'En curso': 'warn', Pendiente: 'na',
          Cancelada: 'bad' }[a.estado] || 'na';
        return '<div class="a11-acc" data-accion="' + esc(a.id) + '">'
          + '<span class="a11-chip ' + claseEstado + '">' + esc(a.estado) + '</span>'
          + '<span class="a11-chip ' + (a.prioridad === 'Alta' ? 'bad' : 'warn') + '">'
          + esc(a.prioridad) + '</span>'
          + '<span style="flex:1 1 220px">' + esc(a.accion) + '</span>'
          + '<span class="ux-small ux-muted">' + esc(a.responsable) + ' · '
          + esc(fecha(a.fecha_limite)) + '</span>'
          + '<input type="text" class="filter" data-a11-evidencia="' + esc(a.id)
          + '" placeholder="Evidencia…" style="max-width:150px"'
          + ' value="' + esc(a.evidencia || '') + '">'
          + '<button type="button" class="ux-btn ux-btn-sm" data-a11-accion="' + esc(a.id)
          + '" data-estado="En curso">En curso</button>'
          + '<button type="button" class="ux-btn ux-btn-sm ux-btn-primary" data-a11-accion="'
          + esc(a.id) + '" data-estado="Completada">Completar</button></div>';
      }).join('');
      var avance = Number(p.avance_pct || 0);
      return '<div class="a11-plan" data-plan="' + esc(p.beneficio_id) + '">'
        + '<div class="cab"><div><strong>' + esc(p.proyecto_nombre || p.proyecto)
        + '</strong> <span class="ux-small ux-muted">' + esc(p.id_plan) + '</span></div>'
        + '<div class="ux-row"><span class="a11-chip ' + gravedad + '">Gravedad '
        + esc(p.gravedad) + '</span><span class="a11-chip na">' + esc(p.estado_plan)
        + '</span><button type="button" class="ux-btn ux-btn-sm" data-a11-cerrar-plan="'
        + esc(p.beneficio_id) + '">Cerrar plan</button></div></div>'
        + '<div class="ux-small" style="margin-top:5px">' + esc(p.metrica) + '</div>'
        + '<div class="ux-small ux-muted" style="margin-top:4px">' + esc(p.diagnostico) + '</div>'
        + '<div class="ux-small" style="margin-top:4px"><strong>Causa probable:</strong> '
        + esc(p.causa_probable) + '</div>'
        + '<div class="real" style="margin:8px 0"><div class="bar"><i class="'
        + (avance >= 100 ? 'ok' : (avance > 0 ? 'warn' : 'bad')) + '" style="width:'
        + Math.max(0, Math.min(100, avance)) + '%"></i></div><span>'
        + Math.round(avance) + ' %</span></div>'
        + '<div class="ux-small ux-muted">Escalamiento: ' + esc(p.escalamiento || '—')
        + ' · Revisión: ' + esc(fecha(p.fecha_revision)) + '</div>'
        + '<div style="margin-top:6px">' + acciones + '</div></div>';
    }).join('');
    $('a11-panel-recuperacion').innerHTML =
      '<div class="a11-kpis">'
      + tarjetaKpi(num(rec.planes_activos || 0, 0), 'Planes activos', 'k-warn')
      + tarjetaKpi(num(rec.acciones_pendientes || 0, 0), 'Acciones pendientes', '')
      + tarjetaKpi(num(rec.acciones_completadas || 0, 0), 'Acciones completadas', 'k-ok')
      + tarjetaKpi(num(rec.escalados_cpo || 0, 0), 'Escalados al CPO', 'k-bad')
      + '</div>'
      + '<p class="ux-small ux-muted" style="margin:8px 0">' + esc(rec.regla || '') + '</p>'
      + '<div class="scroll" style="max-height:560px">'
      + (tarjetas || '<div class="ux-empty">Ningún beneficio requiere plan de recuperación al corte.</div>')
      + '</div>';
    UX42.qsa('#a11-panel-recuperacion [data-a11-accion]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        var plan = boton.closest('[data-plan]');
        var beneficioId = plan ? plan.getAttribute('data-plan') : '';
        var accionId = boton.getAttribute('data-a11-accion');
        var estado = boton.getAttribute('data-estado');
        var entrada = plan ? plan.querySelector('[data-a11-evidencia="' + accionId + '"]') : null;
        var evidencia = entrada ? String(entrada.value || '').trim() : '';
        if (estado === 'Completada' && !evidencia) {
          toast('Para completar la acción adjunte la evidencia requerida.', 'error',
            { titulo: 'A11 · evidencia obligatoria' });
          if (entrada) { try { entrada.focus(); } catch (e) {} }
          return;
        }
        boton.disabled = true;
        postAccion({ accion: 'avanzar_accion_recuperacion', beneficio_id: beneficioId,
          accion_id: accionId, estado: estado, evidencia: evidencia })
          .then(function () { boton.disabled = false; });
      });
    });
    UX42.qsa('#a11-panel-recuperacion [data-a11-cerrar-plan]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        var beneficioId = boton.getAttribute('data-a11-cerrar-plan');
        postAccion({ accion: 'cerrar_plan_recuperacion', beneficio_id: beneficioId,
          motivo: 'Cierre registrado desde la interfaz de beneficios' });
      });
    });
  }

  /* ------------------------------------------------------------- pestañas */
  var TABS = ['medicion', 'atribucion', 'verificacion', 'recuperacion'];

  function mostrarTab(tab) {
    if (TABS.indexOf(tab) === -1) tab = 'medicion';
    A.tab = tab;
    TABS.forEach(function (nombre) {
      var panel = $('a11-panel-' + nombre);
      var boton = $('a11-tab-' + nombre);
      if (panel) panel.classList.toggle('ux-hidden', nombre !== tab);
      if (boton) {
        var activo = nombre === tab;
        boton.classList.toggle('activo', activo);
        boton.setAttribute('aria-selected', activo ? 'true' : 'false');
        boton.setAttribute('tabindex', activo ? '0' : '-1');
      }
    });
    try {
      if (window.history && history.replaceState) {
        history.replaceState(null, '', '#a11-' + tab);
      }
    } catch (e) { /* sin historial */ }
  }

  function tabDesdeHash() {
    var hash = String(window.location.hash || '').replace(/^#/, '');
    if (hash.indexOf('a11-') === 0) return hash.slice(4);
    return 'medicion';
  }

  /* ------------------------------------------------------------- modales */
  function abrirOverlay(ov) {
    ov.classList.add('show');
    document.documentElement.style.overflow = 'hidden';
    var primero = ov.querySelector('input:not([readonly]),select,textarea,button');
    if (primero) { try { primero.focus(); } catch (e) {} }
  }
  function cerrarOverlay(ov) {
    ov.classList.remove('show');
    document.documentElement.style.overflow = '';
  }

  function cerrarMensaje(id) {
    var caja = $(id);
    if (caja) { caja.className = 'frm-msg'; caja.innerHTML = ''; }
  }
  function mostrarMensaje(id, lista, titulo) {
    var caja = $(id);
    if (!caja) return;
    caja.className = 'frm-msg bad';
    caja.innerHTML = '<strong>' + esc(titulo || 'No se pudo guardar.') + '</strong><ul>'
      + lista.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
  }

  function abrirVerificacion(beneficioId) {
    var b = A.beneficios.filter(function (x) { return x.id === beneficioId; })[0];
    if (!b) return;
    A.beneficioVerificar = beneficioId;
    var ultima = (((b.a11 || {}).verificacion || {}).ultima) || {};
    $('a11-v-beneficio').value = beneficioId + ' · ' + (b.nombre_metrica || '');
    $('a11-v-detalle').textContent = 'Última medición: ' + fecha(ultima.fecha)
      + ' · valor ' + (ultima.valor === null || ultima.valor === undefined ? '—' : ultima.valor)
      + ' ' + (b.unidad || '') + ' · origen ' + (ultima.origen || 'Manual')
      + ' · fuente ' + (ultima.fuente || '—');
    $('a11-v-estado').value = 'Verificado';
    $('a11-v-verificador').value = 'Auditoría Interna';
    $('a11-v-evidencia').value = '';
    cerrarMensaje('a11-verif-msg');
    abrirOverlay($('a11-ov-verificar'));
  }

  function abrirAtribucion(beneficioId) {
    var b = A.beneficios.filter(function (x) { return x.id === beneficioId; })[0];
    if (!b) return;
    A.beneficioAtribuir = beneficioId;
    var reparto = ((b.a11 || {}).atribucion || {}).reparto || [];
    var valores = {};
    reparto.forEach(function (f) { valores[f.categoria] = f.pct; });
    $('a11-a-beneficio').value = beneficioId + ' · ' + (b.nombre_metrica || '');
    ['proyecto', 'programa', 'operacion', 'externo'].forEach(function (clave) {
      var entrada = $('a11-at-' + clave);
      if (entrada) entrada.value = Number(valores[clave] || 0);
    });
    actualizarTotalAtribucion();
    cerrarMensaje('a11-atrib-msg');
    abrirOverlay($('a11-ov-atribuir'));
  }

  function actualizarTotalAtribucion() {
    var total = 0;
    ['proyecto', 'programa', 'operacion', 'externo'].forEach(function (clave) {
      var entrada = $('a11-at-' + clave);
      total += Number(entrada && entrada.value || 0);
    });
    var sello = $('a11-at-total');
    if (sello) {
      sello.textContent = 'Total: ' + (Math.round(total * 100) / 100) + ' %'
        + (Math.abs(total - 100) < 0.05 ? ' ✓' : ' (debe sumar 100 %)');
      sello.className = 'a11-chip ' + (Math.abs(total - 100) < 0.05 ? 'ok' : 'bad');
    }
  }

  function guardarVerificacion(ev) {
    if (ev) ev.preventDefault();
    if (!A.beneficioVerificar) return;
    var payload = {
      accion: 'verificar_medicion',
      beneficio_id: A.beneficioVerificar,
      verificacion: $('a11-v-estado').value,
      verificador: String($('a11-v-verificador').value || '').trim(),
      evidencia: String($('a11-v-evidencia').value || '').trim()
    };
    var faltas = [];
    if (!payload.verificador) faltas.push('Indique quién verifica (verificador).');
    if (!payload.evidencia) faltas.push('La verificación exige evidencia documental.');
    if (faltas.length) { mostrarMensaje('a11-verif-msg', faltas, 'Faltan datos de verificación.'); return; }
    var boton = $('a11-v-guardar');
    if (boton) { boton.disabled = true; boton.textContent = 'Guardando…'; }
    postAccion(payload).then(function (d) {
      if (boton) { boton.disabled = false; boton.textContent = 'Guardar verificación'; }
      if (d) cerrarOverlay($('a11-ov-verificar'));
    }, function () {
      if (boton) { boton.disabled = false; boton.textContent = 'Guardar verificación'; }
    });
  }

  function guardarAtribucion(ev) {
    if (ev) ev.preventDefault();
    if (!A.beneficioAtribuir) return;
    var reparto = {};
    ['proyecto', 'programa', 'operacion', 'externo'].forEach(function (clave) {
      reparto[clave] = Number($('a11-at-' + clave).value || 0);
    });
    var suma = 0;
    Object.keys(reparto).forEach(function (k) { suma += reparto[k]; });
    if (Math.abs(suma - 100) >= 0.05) {
      mostrarMensaje('a11-atrib-msg', ['El reparto debe sumar 100 % (suma actual '
        + (Math.round(suma * 100) / 100) + ' %).'], 'Reparto inválido.');
      return;
    }
    var boton = $('a11-at-guardar');
    if (boton) { boton.disabled = true; boton.textContent = 'Guardando…'; }
    postAccion({ accion: 'atribuir', beneficio_id: A.beneficioAtribuir, reparto: reparto })
      .then(function (d) {
        if (boton) { boton.disabled = false; boton.textContent = 'Guardar atribución'; }
        if (d) cerrarOverlay($('a11-ov-atribuir'));
      }, function () {
        if (boton) { boton.disabled = false; boton.textContent = 'Guardar atribución'; }
      });
  }

  /* ------------------------------------------------------------- cableado */
  function iniciar() {
    var raiz = $('bn-a11');
    if (!raiz) return;
    UX42.qsa('.a11-tab', raiz).forEach(function (boton) {
      boton.addEventListener('click', function () {
        mostrarTab(boton.getAttribute('data-tab'));
      });
      boton.addEventListener('keydown', function (e) {
        var pos = TABS.indexOf(boton.getAttribute('data-tab'));
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          var siguiente = TABS[(pos + 1) % TABS.length];
          mostrarTab(siguiente);
          $('a11-tab-' + siguiente).focus();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          var previo = TABS[(pos - 1 + TABS.length) % TABS.length];
          mostrarTab(previo);
          $('a11-tab-' + previo).focus();
        }
      });
    });
    $('a11-b-ejecutar').addEventListener('click', function () {
      var boton = this;
      boton.disabled = true;
      boton.textContent = 'Ejecutando…';
      postAccion({ accion: 'medicion_automatica' }).then(function () {
        boton.disabled = false;
        boton.textContent = '▶ Ejecutar medición automática';
      }, function () {
        boton.disabled = false;
        boton.textContent = '▶ Ejecutar medición automática';
      });
    });
    $('a11-f-verificar').addEventListener('submit', guardarVerificacion);
    $('a11-f-atribuir').addEventListener('submit', guardarAtribucion);
    UX42.qsa('[data-a11-cerrar]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        var cual = boton.getAttribute('data-a11-cerrar');
        cerrarOverlay($(cual === 'verificar' ? 'a11-ov-verificar' : 'a11-ov-atribuir'));
      });
    });
    ['a11-ov-verificar', 'a11-ov-atribuir'].forEach(function (id) {
      var ov = $(id);
      if (ov) ov.addEventListener('click', function (e) { if (e.target === ov) cerrarOverlay(ov); });
    });
    ['a11-at-proyecto', 'a11-at-programa', 'a11-at-operacion', 'a11-at-externo'].forEach(function (id) {
      var entrada = $(id);
      if (entrada) entrada.addEventListener('input', actualizarTotalAtribucion);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      ['a11-ov-verificar', 'a11-ov-atribuir'].forEach(function (id) {
        var ov = $(id);
        if (ov && ov.classList.contains('show')) cerrarOverlay(ov);
      });
    });
    mostrarTab(tabDesdeHash());
    /* A11 integración: un enlace del riel con el mismo documento solo cambia el
       hash; aquí se abre la pestaña correspondiente sin recargar la página. */
    window.addEventListener('hashchange', function () {
      mostrarTab(tabDesdeHash());
      revelarBloqueSiAncla();
    });
    cargar();
  }

  window.BENEFICIOS_A11 = {
    recargar: cargar,
    mostrarTab: mostrarTab,
    tab: function () { return A.tab; },
    datos: function () { return A.datos; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
