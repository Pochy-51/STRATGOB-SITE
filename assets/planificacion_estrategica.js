/* Planificación Estratégica V6.1 — workspace del plan.
 *
 * Remediación UI/UX (docs/57):
 *  - P0-03: «Registrar medición» abre un selector obligatorio de KPI; el
 *    título del modal muestra el indicador elegido y no se guarda sin él.
 *  - P1-01: errores en español y skeletons de carga (sin «Failed to fetch»).
 *  - P1-03: focus trap en los 5 modales y retorno de foco al disparador.
 *  - P1-04: botones «Medir» con aria-label y tarjetas del mapa teclables.
 *  - P1-07: tabla de objetivos con columnas prioritarias + fila de detalle.
 *  - P1-11/P1-12: textos traducibles y formatos desde APP_CFG.
 *  - P1-13: plantilla CSV descargable y resultado con aria-live.
 *  - P1-14: peso en % y dueño desde catálogo.
 *  - P1-15: 429 con aviso y cuenta atrás.
 *  - P1-18: versionado con resumen, confirmación y validación en cliente.
 *  - P1-20/P1-21/P2-04/P2-05/P2-06/P2-07/P2-08/P2-13: resto de hallazgos.
 */
(function (window, document) {
  'use strict';
  if (window.APP_ESTRATEGIA) return;

  var API = '/api/estrategia';
  var DATOS = null;
  var MODO = null;
  var MODO_VALIDA = null;
  var ESCENARIOS = [];
  var COMPARACION = [];
  var FILTROS = { perspectiva: '', estado: '', texto: '' };
  var MIS_IDS = null;
  var ESTADO = 'cargando';
  var ULTIMO_ERROR = '';
  var $ = function (id) { return document.getElementById(id); };

  /* ------------------------------------------------------------- utilidades */
  function esc(v) { return window.esc(v); }

  /* Traduce una cadena de interfaz con el diccionario de i18n-dom.
     En español (o si no hay traducción) devuelve la cadena original. */
  function T(s) {
    try {
      if (window.APP_I18N && typeof APP_I18N.traducir === 'function') {
        var r = APP_I18N.traducir(s);
        if (r) return r;
      }
    } catch (e) {}
    return s;
  }

  function cfg() { return window.APP_CFG || null; }

  function n(v, d) {
    var x = Number(v);
    return isFinite(x) ? x : (d == null ? 0 : d);
  }

  function numero(v, d) {
    var c = cfg();
    if (c && typeof c.numero === 'function') return c.numero(v, d);
    var x = Number(v);
    if (!isFinite(x)) return '—';
    try { return x.toLocaleString('es-DO', { maximumFractionDigits: d == null ? 1 : d }); }
    catch (e) { return String(x); }
  }

  function money(v) {
    var c = cfg();
    if (c && typeof c.moneda === 'function') return c.moneda(v, 0);
    try {
      return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP',
        maximumFractionDigits: 0 }).format(n(v));
    } catch (e) { return 'RD$ ' + Math.round(n(v)).toLocaleString('es-DO'); }
  }

  /* Importe compacto para tarjetas KPI estrechas (el detalle completo queda en
     el atributo title de la tarjeta). */
  function millones(v) {
    var c = cfg();
    if (c && typeof c.millones === 'function') {
      try { return c.millones(v, 1); } catch (e) {}
    }
    return money(n(v) / 1000000) + ' MM';
  }

  function fecha(v, conHora) {
    if (!v) return '—';
    var c = cfg();
    if (c && typeof c.fecha === 'function') {
      var f = c.fecha(v, conHora ? { hora: true } : null);
      if (f) return f;
    }
    try {
      var d = new Date(v);
      if (isNaN(d.getTime())) return String(v);
      return d.toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' }) +
        (conHora ? ' ' + d.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }) : '');
    } catch (e) { return String(v); }
  }

  function localizado() {
    var c = cfg();
    return (c && typeof c.locale === 'function') ? c.locale() : 'es-DO';
  }

  function sinMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) { return false; }
  }

  function scrollA(el) {
    if (!el || !el.scrollIntoView) return;
    el.scrollIntoView({ behavior: sinMotion() ? 'auto' : 'smooth', block: 'center' });
  }

  var ESTADOS = {
    propuesto: 'Propuesto', aprobado: 'Aprobado', vigente: 'Vigente',
    cumplido: 'Cumplido', cancelado: 'Cancelado', borrador: 'Borrador',
    cerrado: 'Cerrado', historica: 'Histórica', promovido: 'Promovido',
    descartado: 'Descartado', autorizado: 'Autorizado'
  };

  function estado(v) {
    var e = String(v == null ? '' : v).toLowerCase();
    return T(ESTADOS[e] || (e ? e.charAt(0).toUpperCase() + e.slice(1) : '—'));
  }

  function badge(v) {
    var e = String(v || '').toLowerCase();
    var cls = (e === 'vigente' || e === 'aprobado' || e === 'cumplido' || e === 'promovido' ||
      e === 'autorizado') ? 'p-ok'
      : (e === 'cancelado' || e === 'descartado' ? 'p-bad'
        : (e === 'propuesto' || e === 'borrador' ? 'p-warn' : 'p-info'));
    return '<span class="ep-pill ' + cls + '">' + esc(estado(v)) + '</span>';
  }

  /* Semáforo de KPI: estado real (En meta / Cerca / Rezagado). */
  function semaforo(v) {
    if (v === 'sin_dato') {
      return '<span class="ep-pill p-info">' + esc(T('Sin dato')) + '</span>';
    }
    var clase = v === 'verde' ? 'p-ok' : (v === 'ambar' ? 'p-warn' : 'p-bad');
    var txt = v === 'verde' ? 'En meta' : (v === 'ambar' ? 'Cerca' : 'Rezagado');
    return '<span class="ep-pill ' + clase + '">' + esc(T(txt)) + '</span>';
  }

  /* Severidad real de una alerta (Alta / Media / Baja), separada del estado. */
  function severidadAlerta(a) {
    var s = String((a && a.severidad) || '').toLowerCase();
    var nivel = (s === 'alta' || s === 'critica' || s === 'crítica' || s === 'critico')
      ? 'Alta' : (s === 'baja' ? 'Baja' : 'Media');
    var clase = nivel === 'Alta' ? 'p-bad' : (nivel === 'Media' ? 'p-warn' : 'p-info');
    var ico = nivel === 'Alta' ? '▲' : (nivel === 'Media' ? '◆' : '▼');
    return '<span class="ep-pill ' + clase + '"><span aria-hidden="true">' + ico + '</span> ' +
      esc(T(nivel)) + '</span>';
  }

  function barra(v, sem) {
    return '<div class="ep-barra ' + esc(sem || '') + '"><i style="width:' +
      Math.max(0, Math.min(120, n(v))) + '%"></i></div>';
  }

  function aviso(msg, error) {
    var el = $('ep-aviso');
    if (!el) return;
    el.textContent = msg;
    el.className = 'ep-aviso' + (error ? ' error' : '');
    el.hidden = false;
  }

  function toast(msg, tipo) {
    if (window.UX42 && typeof UX42.toast === 'function') {
      try { UX42.toast(msg, tipo || 'ok', { titulo: 'Planificación Estratégica' }); return; } catch (e) {}
    }
    aviso(msg, tipo === 'error');
  }

  /* ------------------------------------------------------- peticiones + 429 */
  var _limiteTimer = null;

  function mostrarLimite(segundos) {
    var el = $('ep-aviso');
    if (!el) return;
    el.hidden = false;
    el.className = 'ep-aviso error';
    el.setAttribute('role', 'alert');
    var resto = Math.max(1, parseInt(segundos, 10) || 15);
    function pintar() {
      el.innerHTML = T('Demasiadas peticiones seguidas.') +
        ' ' + T('Espere') + ' ' + resto + ' s. ' +
        '<button class="ep-btn" id="ep-reintentar" type="button">' + T('Reintentar') + '</button>';
      var b = $('ep-reintentar');
      if (b) b.addEventListener('click', function () { cargar(DATOS && DATOS.periodo); });
    }
    pintar();
    if (_limiteTimer) clearInterval(_limiteTimer);
    _limiteTimer = setInterval(function () {
      resto -= 1;
      if (resto <= 0) { clearInterval(_limiteTimer); _limiteTimer = null; return; }
      pintar();
    }, 1000);
  }

  function api(url, opciones) {
    opciones = opciones || {};
    opciones.credentials = 'same-origin';
    opciones.headers = Object.assign({ 'Accept': 'application/json' }, opciones.headers || {});
    if (opciones.body && typeof opciones.body !== 'string') {
      opciones.headers['Content-Type'] = 'application/json';
      opciones.body = JSON.stringify(opciones.body);
    }
    return fetch(url, opciones).then(function (r) {
      if (r.status === 429) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          mostrarLimite(d.reintente_en_segundos || r.headers.get('Retry-After') || 15);
          throw new Error(T('Demasiadas peticiones seguidas. Espere unos segundos y reintente.'));
        });
      }
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok || d.ok === false) {
          throw new Error(d.mensaje || d.error || ('HTTP ' + r.status));
        }
        return d;
      });
    });
  }

  function apiForm(url, datos) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', body: datos })
      .then(function (r) {
        if (r.status === 429) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            mostrarLimite(d.reintente_en_segundos || 15);
            throw new Error(T('Demasiadas peticiones seguidas. Espere unos segundos y reintente.'));
          });
        }
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok || d.ok === false) throw new Error(d.mensaje || d.error || ('HTTP ' + r.status));
          return d;
        });
      });
  }

  /* ------------------------------------------------------------- importación */
  function descargarPlantilla() {
    var cab = ['tipo', 'codigo', 'nombre', 'perspectiva', 'padre_codigo',
      'objetivo_codigo', 'meta', 'unidad', 'sentido', 'proyecto', 'rol', 'peso_alineacion'];
    var filas = [
      cab,
      ['objetivo', 'OBJ-FIN-99', 'Objetivo de ejemplo', 'FIN', '', '', '', '', '', '', '', ''],
      ['resultado_clave', 'KR-FIN-99', 'Resultado clave de ejemplo', 'FIN', 'OBJ-FIN-99', '', '', '', '', '', '', ''],
      ['kpi', 'KPI-FIN-99', 'KPI de ejemplo', 'FIN', '', 'OBJ-FIN-99', '100', '%', 'ascendente', '', '', ''],
      ['iniciativa', 'INI-FIN-99', 'Iniciativa de ejemplo', 'FIN', '', 'OBJ-FIN-99', '', '', '', 'PRY-001', 'contribuye', '0.5']
    ];
    var csv = filas.map(function (f) {
      return f.map(function (v) {
        var t = v == null ? '' : String(v);
        return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
      }).join(';');
    }).join('\r\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'plantilla_plan_estrategico.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast(T('Plantilla CSV descargada.'), 'ok');
  }

  function renderImportacion(d) {
    var caja = $('ep-importar-resultado');
    if (!d) { caja.innerHTML = ''; return; }
    var imp = d.importacion || {};
    var errores = d.errores || [];
    var filas = d.filas || [];
    var totalFilas = d.total_filas || (imp.totales && imp.totales.filas) || filas.length;
    var totalErrores = d.total_errores || errores.length;
    var html = '<div class="ep-aviso" style="margin-bottom:8px">' + T('Referencia') + ' <b>' +
      esc(imp.referencia || '') + '</b> · ' + T('borrador de importación') + ' · ' +
      numero(totalFilas, 0) + ' ' + T('filas') + ' · ' + numero(totalErrores, 0) + ' ' +
      (totalErrores === 1 ? T('error') : T('errores')) + '.</div>';
    if (errores.length) {
      html += '<div class="ep-error" style="margin-bottom:8px">' + esc(errores.slice(0, 8).map(function (e) {
        return T('Fila') + ' ' + e.fila + ': ' + e.mensaje;
      }).join(' · ')) + (errores.length > 8 ? ' …' : '') + '</div>';
    }
    if (filas.length) {
      html += '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
        esc(T('Vista previa de la importación')) + '</caption>' +
        '<thead><tr><th scope="col">' + T('Fila') + '</th><th scope="col">' + T('Tipo') +
        '</th><th scope="col">' + T('Código') + '</th><th scope="col">' + T('Nombre') +
        '</th><th scope="col">' + T('Perspectiva / objetivo') + '</th><th scope="col">' +
        T('Meta / proyecto') + '</th></tr></thead><tbody>' +
        filas.slice(0, 20).map(function (f) {
          return '<tr><td>' + esc(f.fila) + '</td><td>' + esc(f.tipo) + '</td><td class="cod">' +
            esc(f.codigo || '—') + '</td><td>' + esc(f.nombre || '—') + '</td><td>' +
            esc(f.perspectiva || f.objetivo_codigo || '—') + '</td><td>' +
            esc(f.meta != null ? f.meta : (f.proyecto || '—')) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (imp.referencia && !errores.length) {
      html += '<div style="margin-top:10px"><button class="ep-btn primary" data-importar-aplicar="' +
        esc(imp.referencia) + '" type="button">' + T('Aplicar importación') +
        '</button> <span class="ep-nota">' + T('La aplicación es definitiva.') + '</span></div>';
    }
    caja.innerHTML = html;
  }

  function subirImportacion() {
    var input = $('ep-importar-archivo');
    if (!input || !input.files || !input.files[0]) {
      $('ep-importar-resultado').innerHTML = '<div class="ep-error">' +
        T('Seleccione un archivo .csv.') + '</div>';
      return;
    }
    var fd = new FormData();
    fd.append('archivo', input.files[0]);
    fd.append('periodo', (DATOS && DATOS.periodo) || '2027');
    aviso(T('Validando archivo CSV en borrador de importación…'), false);
    apiForm(API + '/importar', fd).then(function (d) {
      renderImportacion(d);
      aviso(T('Vista previa lista. Revise los errores antes de aplicar.'), false);
    }).catch(function (e) {
      $('ep-importar-resultado').innerHTML = '<div class="ep-error">' + esc(e.message) + '</div>';
      aviso(T('No se pudo validar el archivo:') + ' ' + e.message, true);
    });
  }

  function aplicarImportacion(ref) {
    if (!window.confirm(T('¿Aplicar la importación') + ' ' + ref +
        '? ' + T('Esta acción escribe los datos validados.'))) return;
    api(API + '/importar/' + encodeURIComponent(ref) + '/aplicar',
        { method: 'POST', body: { confirmar: true } })
      .then(function (d) {
        $('ep-importar-resultado').innerHTML = '<div class="ep-aviso">' +
          T('Importación aplicada:') + ' ' + esc(d.referencia || ref) + ' · ' +
          numero(d.filas || 0, 0) + ' ' + T('filas') + '.</div>';
        return cargar(DATOS && DATOS.periodo);
      }).catch(function (e) {
        $('ep-importar-resultado').innerHTML = '<div class="ep-error">' + esc(e.message) + '</div>';
        aviso(T('No se pudo aplicar:') + ' ' + e.message, true);
      });
  }

  function firmarVersion(version) {
    if (!window.confirm(T('¿Firmar y sellar la versión') + ' ' + version + '?')) return;
    api(API + '/version/' + encodeURIComponent(version) + '/firmar', { method: 'POST', body: {} })
      .then(function (d) {
        toast(d.mensaje || (T('Versión') + ' ' + version + ' ' + T('firmada.')), 'ok');
        return cargar(DATOS && DATOS.periodo);
      }).catch(function (e) {
        aviso(T('No se pudo firmar:') + ' ' + e.message, true);
      });
  }

  /* ------------------------------------------------------------- filtros */
  function cargarFiltros() {
    try {
      var guardado = JSON.parse(localStorage.getItem('gestion_estrategia_filtros') || '{}');
      FILTROS = {
        perspectiva: guardado.perspectiva || '',
        estado: guardado.estado || '',
        texto: guardado.texto || ''
      };
    } catch (e) { FILTROS = { perspectiva: '', estado: '', texto: '' }; }
  }

  function prepararFiltros(d) {
    var sp = $('ep-f-perspectiva'), se = $('ep-f-estado'), st = $('ep-f-texto');
    if (!sp || !se || !st) return;
    sp.innerHTML = '<option value="">' + T('Todas las perspectivas') + '</option>' +
      (d.perspectivas || []).map(function (p) {
        return '<option value="' + esc(p.codigo) + '">' + esc(p.codigo + ' · ' + p.nombre) + '</option>';
      }).join('');
    var estados = [];
    (d.objetivos || []).forEach(function (o) {
      if (o.estado && estados.indexOf(o.estado) === -1) estados.push(o.estado);
    });
    se.innerHTML = '<option value="">' + T('Todos los estados') + '</option>' +
      estados.map(function (e) {
        return '<option value="' + esc(e) + '">' + esc(estado(e)) + '</option>';
      }).join('');
    sp.value = FILTROS.perspectiva;
    se.value = FILTROS.estado;
    st.value = FILTROS.texto;
  }

  function aplicarFiltros(desde) {
    if (desde === 'perspectiva') FILTROS.perspectiva = $('ep-f-perspectiva').value;
    if (desde === 'estado') FILTROS.estado = $('ep-f-estado').value;
    if (desde === 'texto') FILTROS.texto = $('ep-f-texto').value;
    try { localStorage.setItem('gestion_estrategia_filtros', JSON.stringify(FILTROS)); } catch (e) {}
    if (DATOS) render(DATOS);
  }

  /* ------------------------------------------------------------- secciones */
  function limpiarLetras(s) {
    /* P2-06: quita numeración de cuestionario («(c)», «c)», «a. ») del texto
       de la decisión aprobada; no toca el contenido de la respuesta. */
    return String(s == null ? '' : s)
      .replace(/^\s*[\(\[]?[a-zA-Z0-9]{1,2}[\)\].\-:]\s+/, '')
      .replace(/\s*\([a-zA-Z]\)\s*/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function renderDecisiones(decisiones) {
    decisiones = decisiones || [];
    $('ep-decisiones-resumen').textContent = decisiones.length + ' ' + T('decisiones aprobadas');
    $('ep-decisiones').innerHTML = decisiones.length ?
      '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
      esc(T('Decisiones aprobadas del plan')) + '</caption><thead><tr>' +
      '<th scope="col">ID</th><th scope="col">' + T('Decisión') + '</th>' +
      '<th scope="col">' + T('Respuesta aprobada') + '</th>' +
      '<th scope="col">' + T('Dueño') + '</th><th scope="col">' + T('Estado') + '</th></tr></thead><tbody>' +
      decisiones.map(function (d) {
        var pregunta = String(d.pregunta || '');
        var respuesta = limpiarLetras(d.respuesta) || '—';
        return '<tr><td class="cod">' + esc(d.codigo) + '</td><td>' +
          '<details class="ep-acordeon"><summary>' + esc(T('Ver pregunta')) + '</summary>' +
          '<div class="ep-nota">' + esc(pregunta) + '</div></details></td>' +
          '<td>' + esc(respuesta) + '</td><td>' + esc(d.dueno || '—') + '</td>' +
          '<td>' + badge(d.estado) + '</td></tr>';
      }).join('') + '</tbody></table></div>' :
      '<div class="ep-vacio">' + T('Sin decisiones registradas.') + '</div>';
  }

  function renderConciliacion(datos) {
    var filas = (datos && datos.proyectos) || [];
    if ($('ep-conciliacion-resumen')) {
      $('ep-conciliacion-resumen').textContent = filas.length + ' proyectos';
    }
    if (!$('ep-conciliacion')) return;
    $('ep-conciliacion').innerHTML = filas.length ?
      '<table class="ep-tab"><thead><tr><th>Proyecto</th><th>Nombre</th><th>¿En modelo?</th><th>Decisión</th><th>Motivo</th><th>Acta</th></tr></thead><tbody>' +
      filas.map(function (c) {
        return '<tr><td class="cod">' + esc(c.proyecto) + '</td><td>' + esc(c.nombre || '—') + '</td>' +
          '<td>' + (c.en_modelo ? 'Sí' : 'No') + '</td>' +
          '<td>' + badge(c.decision) + '</td><td>' + esc(c.motivo || '—') + '</td>' +
          '<td class="cod">' + esc(c.acta || '—') + '</td></tr>';
      }).join('') + '</tbody></table>' :
      '<div class="ep-vacio">Sin conciliación cargada.</div>';
  }

  function renderProgramas(programas) {
    programas = programas || [];
    var totalProg = programas.reduce(function (a, p) {
      return a + n(p.presupuesto_calculado || p.presupuesto);
    }, 0);
    $('ep-programas-resumen').textContent = programas.length + ' ' + T('programas') +
      ' · ' + money(totalProg);
    $('ep-programas').innerHTML = programas.length ?
      '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
      esc(T('Programas del plan')) + '</caption><thead><tr><th scope="col">' + T('Código') +
      '</th><th scope="col">' + T('Programa') + '</th><th scope="col">' + T('Objetivo') +
      '</th><th scope="col">' + T('Iniciativas') + '</th><th scope="col">' + T('Proyectos') +
      '</th><th scope="col">' + T('Presupuesto derivado') + '</th><th scope="col">' +
      T('Avance') + '</th><th scope="col">' + T('Estado') + '</th></tr></thead><tbody>' +
      programas.map(function (p) {
        return '<tr><td class="cod">' + esc(p.codigo) + '</td><td><b>' + esc(p.nombre) + '</b></td>' +
          '<td class="cod">' + esc(p.objetivo_codigo) + '</td>' +
          '<td class="num">' + numero(p.iniciativas, 0) + '</td>' +
          '<td class="num">' + numero(p.proyectos, 0) + '</td>' +
          '<td class="num">' + money(p.presupuesto_calculado || p.presupuesto) + '</td>' +
          '<td>' + barra(p.avance, p.avance >= 70 ? 'verde' : (p.avance >= 40 ? 'ambar' : 'rojo')) +
          '<div class="ep-nota">' + numero(p.avance, 1) + '%</div></td>' +
          '<td>' + badge(p.estado) + '</td></tr>';
      }).join('') + '</tbody></table></div>' :
      '<div class="ep-vacio">' + T('Sin programas configurados.') + '</div>';
  }

  function enlaceOrigen(ref) {
    var r = String(ref || '');
    if (/^RSG|^RIESGO/i.test(r)) return '/riesgos.html';
    if (/^KPI/i.test(r)) return '#seguimiento';
    if (/^PROY|^PRY/i.test(r)) return '/portafolio.html';
    return '';
  }

  function renderAlertas(alertas) {
    alertas = alertas || [];
    $('ep-alertas-resumen').textContent = alertas.length + ' ' + T('alertas');
    $('ep-alertas').innerHTML = alertas.length ?
      '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
      esc(T('Alertas y seguimiento del plan')) + '</caption><thead><tr>' +
      '<th scope="col">' + T('Severidad') + '</th><th scope="col">' + T('Tipo') +
      '</th><th scope="col">' + T('Objetivo') + '</th><th scope="col">' + T('Origen') +
      '</th><th scope="col">' + T('Mensaje') + '</th></tr></thead><tbody>' +
      alertas.map(function (a) {
        var ref = a.referencia || '';
        var url = enlaceOrigen(ref);
        var origen = url
          ? '<a href="' + esc(url) + '">' + esc(ref) + '</a>'
          : '<span class="cod">' + esc(ref || '—') + '</span>';
        return '<tr><td>' + severidadAlerta(a) + '</td>' +
          '<td>' + esc(T(String(a.tipo || ''))) + '</td>' +
          '<td class="cod">' + esc(a.objetivo || '—') + '</td>' +
          '<td>' + origen + '</td><td>' + esc(a.mensaje) + '</td></tr>';
      }).join('') + '</tbody></table></div>' :
      '<div class="ep-vacio">' + T('Sin alertas: el plan está dentro de los umbrales.') + '</div>';
  }

  function detalleObjetivo(o) {
    var chips = [
      [T('Tipo'), o.tipo === 'resultado_clave' ? T('Resultado clave') : (o.tipo === 'meta' ? T('Meta') : T('Objetivo'))],
      [T('KPI'), numero(o.num_kpis || 0, 0)],
      [T('Iniciativas'), numero(o.num_iniciativas || 0, 0)],
      [T('Beneficios'), numero((o.beneficios || []).length, 0)],
      [T('Riesgos'), numero((o.riesgos || []).length, 0)],
      [T('Check-in'), o.checkin ? (o.checkin.confianza + '/5') : '—']
    ];
    /* Unidad de negocio dueña: el objetivo se asigna al catálogo estratégico
       (D-08/D-09) sin modificar el plan; queda auditado por el servidor. */
    var idUnidad = 'ep-unidad-' + String(o.codigo).replace(/[^A-Za-z0-9_-]/g, '');
    var bloqueUnidad = (UNIDADES.lista || []).length ?
      '<div class="ep-detalle-unidad">' +
      '<label for="' + idUnidad + '" style="display:block;font-size:11.5px;font-weight:800;' +
      'color:#475569;margin:0 0 3px">' + T('Unidad de negocio dueña') + '</label>' +
      '<div class="ep-detalle-grid">' +
      '<select id="' + idUnidad + '" style="font:12.5px &quot;Segoe UI&quot;,Arial,sans-serif;' +
      'padding:6px 8px;border:1px solid #e2e8f0;border-radius:7px;background:#fff;' +
      'min-width:230px;max-width:100%">' + opcionesUnidad('') + '</select>' +
      '<button class="ep-btn ep-detalle-btn" type="button" data-asignar-unidad="' +
      esc(o.codigo) + '">' + T('Asignar unidad') + '</button>' +
      '<span class="ep-nota" id="' + idUnidad + '-estado" role="status" aria-live="polite" ' +
      'style="margin:0"></span>' +
      '</div></div>' :
      '<div class="ep-nota">' + (UNIDADES.fallo
        ? T('No se pudo cargar el catálogo de unidades de negocio; recargue la página para asignar unidad.')
        : T('Sin unidades de negocio en el catálogo: no es posible asignar unidad.')) +
      '</div>';
    return '<div class="ep-detalle-grid">' + chips.map(function (c) {
      return '<span class="ep-detalle-chip"><b>' + esc(c[0]) + '</b> ' + esc(c[1]) + '</span>';
    }).join('') + (o.descripcion ? '<div class="ep-nota">' + esc(o.descripcion) + '</div>' : '') +
      '</div>' + bloqueUnidad;
  }

  function renderObjetivos(visibles) {
    var contador = $('ep-obj-contador');
    if (contador) {
      contador.textContent = visibles.length + ' ' + T('objetivos visibles');
    }
    $('ep-objetivos').innerHTML = visibles.length ?
      '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
      esc(T('Objetivos y resultados clave')) + '</caption><thead><tr>' +
      '<th scope="col">' + T('Código') + '</th><th scope="col">' + T('Objetivo / resultado clave') +
      '</th><th scope="col">' + T('Perspectiva') + '</th><th scope="col">' + T('Dueño') +
      '</th><th scope="col">' + T('Peso') + '</th><th scope="col">' + T('Avance') +
      '</th><th scope="col">' + T('Estado') + '</th><th scope="col">' + T('Acciones') +
      '</th></tr></thead><tbody>' +
      visibles.map(function (o) {
        var sangria = 'padding-left:' + (7 + (o._nivel || 0) * 18) + 'px';
        var detId = 'ep-det-' + String(o.codigo).replace(/[^A-Za-z0-9_-]/g, '');
        return '<tr data-obj-row="' + esc(o.codigo) + '">' +
          '<td class="cod">' + esc(o.codigo) + '</td>' +
          '<td style="' + sangria + '"><b>' + esc(o.nombre) + '</b></td>' +
          '<td>' + esc(o.perspectiva) + '</td><td>' + esc(o.dueno || '—') + '</td>' +
          '<td class="num">' + Math.round(n(o.peso) * 100) + '%</td>' +
          '<td style="min-width:110px">' + barra(o.avance, o.semaforo) +
          '<div class="ep-nota">' + numero(o.avance, 1) + '%</div></td>' +
          '<td>' + badge(o.estado) + '</td>' +
          '<td><button class="ep-btn ep-detalle-btn" type="button" data-detalle="' + esc(o.codigo) +
          '" aria-expanded="false" aria-controls="' + detId + '">' + T('Detalle') + '</button></td></tr>' +
          '<tr class="ep-detalle-fila" id="' + detId + '" hidden><td colspan="8">' +
          detalleObjetivo(o) + '</td></tr>';
      }).join('') + '</tbody></table></div>' :
      '<div class="ep-vacio">' + T('Sin objetivos con este filtro. Ajuste los filtros o cree el primero.') + '</div>';
  }

  /* ------------------------------------------------------------- render */
  function render(d) {
    DATOS = d;
    ESTADO = 'ok';
    prepararFiltros(d);
    var r = d.resumen || {};
    var planNombre = (d.plan && d.plan.nombre) ? d.plan.nombre : T('Plan estratégico');
    /* P2-12: sin repetir el periodo si ya está en el nombre del plan y con el
       corte en fecha localizada (antes «corte 2026-12-31»). */
    var partesSub = [planNombre];
    var periodoVisible = String(d.periodo || '');
    if (periodoVisible && String(planNombre).indexOf(periodoVisible) === -1) {
      partesSub.push(periodoVisible);
    }
    partesSub.push(estado(d.plan && d.plan.estado));
    if (d.plan && d.plan.datos && d.plan.datos.fecha_corte) {
      partesSub.push(T('Corte') + ' ' + fecha(d.plan.datos.fecha_corte));
    }
    $('ep-sub').textContent = partesSub.filter(function (x) { return x; }).join(' · ');
    $('ep-sub').title = T('Nombre del plan, periodo, estado del plan y fecha de corte de los datos.');
    $('ep-plan-nombre').textContent = planNombre;
    $('ep-estado').textContent = estado(d.plan && d.plan.estado);
    $('ep-cobertura').textContent = T('Cobertura de objetivos:') + ' ' + numero(r.cobertura, 1) + '%' +
      ' · ' + T('Rojos') + ' ' + numero(r.nodos_rojos, 0) +
      ' · ' + T('Sin dato') + ' ' + numero(r.nodos_sin_dato, 0);
    $('ep-version-badge').textContent = r.version_vigente
      ? (T('Vigente:') + ' ' + r.version_vigente) : T('Sin versión vigente');
    $('ep-vision').innerHTML = '<b>' + T('Visión:') + '</b> ' + esc(d.vision || '—') +
      '<br><b>' + T('Misión:') + '</b> ' + esc(d.mision || '—');
    $('ep-ini-resumen').textContent = (r.iniciativas || 0) + ' ' + T('vínculos') + ' · ' +
      money(r.presupuesto || 0);

    var permisos = d.permisos || {};
    $('ep-versionar').style.display = permisos.aprobar === false ? 'none' : '';
    $('ep-importar-subir').style.display = permisos.editar === false ? 'none' : '';

    var kpis = [
      [T('Objetivos'), numero(r.objetivos, 0)],
      [T('KPI'), numero(r.kpis, 0)],
      [T('Iniciativas'), numero(r.iniciativas, 0)],
      [T('Avance ponderado'), numero(r.avance, 1) + '%'],
      [T('Avance simple'), numero(r.avance_simple, 1) + '%'],
      [T('Rojos / sin dato'), numero(r.nodos_rojos, 0) + ' / ' + numero(r.nodos_sin_dato, 0)],
      [T('KPI en meta'), numero(r.kpis_en_meta, 0) + '/' + numero(r.kpis, 0)],
      [T('Alineación portafolio'), numero(r.alineacion, 2) + '/5'],
      [T('Presupuesto vinculado'), millones(r.presupuesto || 0)]
    ];
    $('ep-kpis').innerHTML = kpis.map(function (k) {
      return '<div class="ep-kpi" title="' + esc(k[0] + ': ' + k[1]) + '">' +
        '<div class="v">' + esc(k[1]) + '</div><div class="l">' +
        esc(k[0]) + '</div></div>';
    }).join('');

    /* Selector de periodo */
    var sel = $('ep-periodo');
    sel.innerHTML = (d.periodos || []).map(function (p) {
      return '<option value="' + esc(p.periodo) + '"' + (p.periodo === d.periodo ? ' selected' : '') + '>' +
        esc(p.periodo + ' · ' + p.nombre) + '</option>';
    }).join('');

    /* Mapa: componente compartido grafo/descriptiva (misma vista que estrategia.html). */
    var pers = d.perspectivas || [];
    var objs = d.objetivos || [];
    var raices = d.arbol || objs;
    var planos = [];
    (function aplanar(lista, nivel) {
      (lista || []).forEach(function (o) {
        o._nivel = nivel;
        planos.push(o);
        aplanar(o.hijos || [], nivel + 1);
      });
    })(raices, 0);
    var visibles = planos.filter(function (o) {
      if (MIS_IDS && MIS_IDS.indexOf(o.codigo) === -1) return false;
      if (FILTROS.perspectiva && o.perspectiva !== FILTROS.perspectiva) return false;
      if (FILTROS.estado && o.estado !== FILTROS.estado) return false;
      if (FILTROS.texto && (o.nombre + ' ' + o.codigo).toLowerCase()
          .indexOf(FILTROS.texto.toLowerCase()) === -1) return false;
      return true;
    });
    if (window.APP_MAPA) {
      window.APP_MAPA.montar('ep-mapa', d, {
        filtros: FILTROS,
        onObjetivo: function (codigo) {
          var fila = document.querySelector('[data-obj-row="' + codigo + '"]');
          if (fila && fila.scrollIntoView) {
            fila.scrollIntoView({behavior: 'smooth', block: 'center'});
          }
        }
      });
    }

    /* Objetivos y resultados clave: columnas prioritarias + detalle */
    renderObjetivos(visibles);

    /* Iniciativas */
    var ini = d.iniciativas || [];
    $('ep-iniciativas').innerHTML = ini.length ?
      '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
      esc(T('Iniciativas vinculadas al portafolio')) + '</caption><thead><tr>' +
      '<th scope="col">' + T('Objetivo') + '</th><th scope="col">' + T('Proyecto') +
      '</th><th scope="col">' + T('Nombre') + '</th><th scope="col">' + T('Rol') +
      '</th><th scope="col">' + T('Peso') + '</th><th scope="col">' + T('Score') +
      '</th><th scope="col">' + T('Alineación') + '</th><th scope="col">' + T('Presupuesto') +
      '</th><th scope="col">' + T('Avance') + '</th><th scope="col">' + T('Estado') +
      '</th></tr></thead><tbody>' +
      ini.map(function (i) {
        return '<tr><td class="cod">' + esc(i.objetivo_codigo) + '</td><td class="cod">' +
          esc(i.proyecto) + '</td><td>' + esc(i.proyecto_nombre || '—') + '</td><td>' +
          esc(i.rol) + '</td><td class="num">' + Math.round(n(i.peso_alineacion) * 100) + '%</td>' +
          '<td class="num">' + (i.score ? numero(i.score, 2) : '—') + '</td>' +
          '<td class="num">' + (i.dim_alineacion != null ? i.dim_alineacion + '/5' : '—') + '</td>' +
          '<td class="num">' + money(i.presupuesto) + '</td>' +
          '<td class="num">' + numero(i.avance, 1) + '%</td><td>' + badge(i.proyecto_estado) + '</td></tr>';
      }).join('') + '</tbody></table></div>' :
      '<div class="ep-vacio">' + T('Sin iniciativas vinculadas.') + '</div>';

    renderProgramas(d.programas);
    renderAlertas(d.alertas);
    renderDecisiones(d.decisiones);
    api(API + '/conciliacion').then(renderConciliacion).catch(function () {});

    /* KPI: 17 filas con «Medir» accesible */
    var kp = d.kpis || [];
    $('ep-kpis-tabla').innerHTML = kp.length ?
      '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
      esc(T('Seguimiento de KPI')) + '</caption><thead><tr><th scope="col">' + T('Código') +
      '</th><th scope="col">' + T('KPI') + '</th><th scope="col">' + T('Objetivo') +
      '</th><th scope="col">' + T('Tipo') + '</th><th scope="col">' + T('Fuente') +
      '</th><th scope="col">' + T('Meta') + '</th><th scope="col">' + T('Actual') +
      '</th><th scope="col">' + T('Último mes') + '</th><th scope="col">' + T('Avance') +
      '</th><th scope="col">' + T('Semáforo') + '</th><th scope="col">' + T('Acciones') +
      '</th></tr></thead><tbody>' +
      kp.map(function (k) {
        var fuente = k.origen_actual === 'modelo_kpi'
          ? '<span class="ep-pill p-info">' + T('modelo portafolio') + '</span>'
          : '<span class="ep-pill p-warn">' + esc(T(k.fuente || 'manual')) + '</span>';
        var tipo = k.tipo_indicador === 'leading'
          ? '<span class="ep-pill p-info">Leading</span>'
          : '<span class="ep-pill p-ok">Lagging</span>';
        var etiqueta = T('Medir') + ' ' + (k.codigo || '');
        return '<tr><td class="cod">' + esc(k.codigo) + '</td><td><b>' + esc(k.nombre) + '</b>' +
          (k.modelo_indicador ? '<div class="ep-nota">' + esc(k.modelo_indicador) + '</div>' : '') + '</td>' +
          '<td class="cod">' + esc(k.objetivo_codigo) + '</td><td>' + tipo + '</td>' +
          '<td>' + fuente + '</td>' +
          '<td class="num">' + numero(k.meta, 2) + ' ' + esc(k.unidad || '') + '</td>' +
          '<td class="num">' + numero(k.actual, 2) + '</td><td>' +
          esc(k.mes_actual || (k.origen_actual === 'modelo_kpi' ? T('modelo') : '—')) + '</td>' +
          '<td style="min-width:110px">' + barra((k.progreso || 0) * 100, k.semaforo) +
          '<div class="ep-nota">' + numero((k.progreso || 0) * 100, 1) + '%</div></td>' +
          '<td>' + semaforo(k.semaforo) + '</td>' +
          '<td><button class="ep-btn" data-medir="' + esc(k.codigo) + '" type="button"' +
          ' aria-label="' + esc(etiqueta) + '" title="' + esc(etiqueta) + '">' + T('Medir') + '</button></td></tr>';
      }).join('') + '</tbody></table></div>' :
      '<div class="ep-vacio">' + T('Sin KPI configurados.') + '</div>';

    /* Versiones */
    var vv = d.versiones || [];
    $('ep-versiones').innerHTML = vv.length ?
      '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
      esc(T('Versiones del plan')) + '</caption><thead><tr><th scope="col">' + T('Versión') +
      '</th><th scope="col">' + T('Estado') + '</th><th scope="col">' + T('Materialidad') +
      '</th><th scope="col">' + T('Aprobador') + '</th><th scope="col">' + T('Actor') +
      '</th><th scope="col">' + T('Fecha') + '</th><th scope="col">' + T('Comentario') +
      '</th><th scope="col">' + T('Evidencia') + '</th><th scope="col">' + T('Acciones') +
      '</th></tr></thead><tbody>' +
      vv.map(function (v) {
        var ev = v.evidencia && v.evidencia.firmado
          ? '<span class="ep-pill p-ok">' + T('Firmada') + '</span>'
          : '<span class="ep-pill p-warn">' + T('Sin firma') + '</span>';
        var accion = (v.estado === 'vigente' && !(v.evidencia && v.evidencia.firmado))
          ? '<button class="ep-btn" data-firmar="' + esc(v.version) + '" type="button">' +
            T('Firmar') + '</button>'
          : '';
        return '<tr><td class="cod">' + esc(v.version) + '</td><td>' + badge(v.estado) + '</td>' +
          '<td>' + esc(T(v.materialidad || 'menor')) + '</td><td>' +
          esc(T(v.rol_aprobador || 'CPO')) + '</td>' +
          '<td>' + esc(v.actor || '—') + '</td><td>' + fecha(v.fecha, true) + '</td><td>' +
          esc(v.comentario || '—') + '</td><td>' + ev + '</td><td>' + accion + '</td></tr>';
      }).join('') + '</tbody></table></div>' :
      '<div class="ep-vacio">' + T('Aún no hay versiones. Use «Aprobar y versionar» cuando el plan esté revisado.') + '</div>';

    /* Escenarios: comparar deshabilitado si no hay ninguno (P2-08) */
    actualizarBotonComparar();
  }

  function renderEscenarios(lista) {
    ESCENARIOS = lista || [];
    var caja = $('ep-escenarios');
    actualizarBotonComparar();
    if (!ESCENARIOS.length) {
      caja.innerHTML = '<div class="ep-vacio">' +
        T('Sin escenarios. Cree uno para simular un recorte o un foco estratégico.') + '</div>';
      return;
    }
    caja.innerHTML = '<div class="ep-tabla-scroll"><table class="ep-tab"><caption class="sr-only">' +
      esc(T('Escenarios estratégicos')) + '</caption><thead><tr><th scope="col">' +
      T('Seleccionar') + '</th><th scope="col">' + T('Código') + '</th><th scope="col">' +
      T('Escenario') + '</th><th scope="col">' + T('Estado') + '</th><th scope="col">' +
      T('Recorte') + '</th><th scope="col">' + T('Presupuesto base') + '</th><th scope="col">' +
      T('Presupuesto escenario') + '</th><th scope="col">' + T('Versión base') +
      '</th><th scope="col">' + T('Acciones') + '</th></tr></thead><tbody>' +
      ESCENARIOS.map(function (e) {
        var acciones = [];
        if (e.estado === 'borrador') acciones.push(['aprobar', T('Aprobar')]);
        if (e.estado === 'aprobado') acciones.push(['autorizar', T('Autorizar')]);
        if (e.estado === 'autorizado') acciones.push(['promover', T('Promover')]);
        if (e.estado !== 'promovido' && e.estado !== 'descartado') acciones.push(['descartar', T('Descartar')]);
        var botones = acciones.map(function (a) {
          return '<button class="ep-btn" data-esc-id="' + e.id + '" data-esc-accion="' + a[0] +
            '" type="button">' + a[1] + '</button>';
        }).join(' ');
        return '<tr><td><input type="checkbox" data-esc-check="' + e.id + '" aria-label="' +
          esc(T('Seleccionar') + ' ' + (e.codigo || '')) + '"></td><td class="cod">' +
          esc(e.codigo) + '</td><td><b>' + esc(e.nombre) + '</b>' +
          (e.descripcion ? '<div class="ep-nota">' + esc(e.descripcion) + '</div>' : '') + '</td>' +
          '<td>' + badge(e.estado) + '</td><td class="num">' +
          numero((e.supuestos || {}).recorte_presupuesto_pct, 1) + '%</td>' +
          '<td class="num">' + money((e.metricas || {}).presupuesto_base) + '</td>' +
          '<td class="num">' + money((e.metricas || {}).presupuesto_escenario) + '</td>' +
          '<td>' + esc(e.version_base || '—') + '</td><td>' + (botones || '—') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function actualizarBotonComparar() {
    var b = $('ep-comparar');
    if (!b) return;
    var hay = ESCENARIOS.length > 0;
    b.disabled = !hay;
    b.title = hay ? T('Seleccione escenarios y compare')
      : T('Cree un escenario para poder comparar');
    b.setAttribute('aria-disabled', hay ? 'false' : 'true');
  }

  function cargarEscenarios(periodo) {
    return api(API + '/escenarios' + (periodo ? '?periodo=' + encodeURIComponent(periodo) : ''))
      .then(function (d) { renderEscenarios(d.escenarios || []); })
      .catch(function () { renderEscenarios([]); });
  }

  /* ------------------------------------------------------------- modales */
  var _focoModal = null;

  function focusables(raiz) {
    return Array.prototype.slice.call(raiz.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    )).filter(function (el) {
      return el.offsetParent !== null || el === document.activeElement;
    });
  }

  function abrirModal(titulo, sub, campos, guardar, opts) {
    opts = opts || {};
    MODO = guardar;
    MODO_VALIDA = opts.validar || null;
    _focoModal = document.activeElement;
    $('ep-modal-titulo').textContent = titulo;
    $('ep-modal-sub').textContent = sub || '';
    $('ep-modal-campos').innerHTML = campos;
    $('ep-modal-error').textContent = '';
    $('ep-modal-guardar').textContent = opts.boton || T('Guardar');
    $('ep-modal').classList.add('on');
    $('ep-modal').removeAttribute('hidden');
    var main = document.querySelector('main');
    if (main) main.setAttribute('inert', '');
    try { $('ep-modal').setAttribute('aria-modal', 'true'); } catch (e) {}
    if (typeof opts.alAbrir === 'function') {
      try { opts.alAbrir($('ep-modal')); } catch (e) {}
    }
    var primero = $('ep-modal-campos').querySelector('input,select,textarea,button');
    setTimeout(function () {
      if (primero && typeof primero.focus === 'function') primero.focus();
      else $('ep-modal-cancelar').focus();
    }, 30);
  }

  function cerrarModal() {
    $('ep-modal').classList.remove('on');
    var main = document.querySelector('main');
    if (main) main.removeAttribute('inert');
    MODO = null;
    MODO_VALIDA = null;
    try {
      if (_focoModal && _focoModal.focus && document.contains(_focoModal)) _focoModal.focus();
      else {
        var b = $('ep-medir');
        if (b) b.focus();
      }
    } catch (e) {}
    _focoModal = null;
  }

  function valor(id) {
    var el = $(id);
    return el ? String(el.value || '').trim() : '';
  }

  function opciones(items, seleccion) {
    return items.map(function (i) {
      var v = i[0], t = i[1];
      return '<option value="' + esc(v) + '"' + (v === seleccion ? ' selected' : '') + '>' +
        esc(t) + '</option>';
    }).join('');
  }

  /* ------------------------------------------------- unidades de negocio */
  /* Catálogo de unidades dueñas de los objetivos estratégicos (D-08/D-09).
     GET /api/estrategia/unidades y POST /api/estrategia/objetivos/<codigo>/unidad. */
  var UNIDADES = { lista: null, cargando: null, fallo: false };

  function cargarUnidades() {
    if (UNIDADES.lista) return Promise.resolve(UNIDADES.lista);
    if (UNIDADES.cargando) return UNIDADES.cargando;
    UNIDADES.cargando = api(API + '/unidades').then(function (d) {
      UNIDADES.lista = d.unidades || [];
      UNIDADES.fallo = false;
      return UNIDADES.lista;
    }).catch(function (e) {
      UNIDADES.cargando = null;
      UNIDADES.fallo = true;
      throw e;
    });
    return UNIDADES.cargando;
  }

  function opcionesUnidad(seleccion) {
    return '<option value="">' + T('— Sin unidad asignada —') + '</option>' +
      (UNIDADES.lista || []).map(function (u) {
        return '<option value="' + esc(u.codigo) + '"' +
          (u.codigo === seleccion ? ' selected' : '') + '>' +
          esc((u.codigo || '') + ' · ' + (u.nombre || '') +
            (u.tipo ? ' (' + u.tipo + ')' : '')) + '</option>';
      }).join('');
  }

  function nombreUnidad(codigo) {
    var lista = UNIDADES.lista || [];
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].codigo === codigo) return lista[i].nombre || '';
    }
    return '';
  }

  function prepararSelectUnidades(id) {
    var sel = $(id);
    if (!sel) return;
    function pintar() {
      sel.innerHTML = opcionesUnidad('');
      sel.disabled = !(UNIDADES.lista || []).length;
    }
    if (UNIDADES.lista) { pintar(); return; }
    cargarUnidades().then(pintar).catch(function () {
      sel.innerHTML = '<option value="">' + T('Sin unidades de negocio disponibles') + '</option>';
      sel.disabled = true;
    });
  }

  function asignarUnidadObjetivo(codigo, boton) {
    var id = 'ep-unidad-' + String(codigo).replace(/[^A-Za-z0-9_-]/g, '');
    var sel = $(id);
    var estadoEl = $(id + '-estado');
    var unidad = sel ? String(sel.value || '').trim() : '';
    if (!unidad) {
      if (estadoEl) estadoEl.textContent = T('Seleccione una unidad de negocio.');
      if (sel) sel.focus();
      return;
    }
    if (boton) boton.disabled = true;
    if (estadoEl) estadoEl.textContent = T('Asignando…');
    api(API + '/objetivos/' + encodeURIComponent(codigo) + '/unidad', {
      method: 'POST',
      body: { periodo: (DATOS && DATOS.periodo) || '', unidad: unidad }
    }).then(function () {
      var nombre = nombreUnidad(unidad);
      if (estadoEl) {
        estadoEl.textContent = T('Unidad asignada:') + ' ' + unidad +
          (nombre ? ' · ' + nombre : '');
      }
      aviso(T('Objetivo') + ' ' + codigo + ' ' + T('asignado a la unidad') + ' ' + unidad +
        (nombre ? ' · ' + nombre : '') + '.', false);
    }).catch(function (e) {
      if (estadoEl) estadoEl.textContent = T('No se pudo asignar:') + ' ' + e.message;
    }).finally(function () {
      if (boton) boton.disabled = false;
    });
  }

  var DUENOS_CATALOGO = [
    'Dirección de Estrategia', 'CPO', 'PLATAFORMA', 'Finanzas', 'Riesgos',
    'Tecnología', 'Operaciones', 'Comercial', 'Talento Humano', 'Auditoría'
  ];

  function modalCheckin() {
    if (!DATOS) return;
    var raices = (DATOS.arbol || DATOS.objetivos || []).filter(function (o) {
      return o.tipo === 'objetivo';
    });
    var lista = raices.map(function (o) { return [o.codigo, o.codigo + ' · ' + o.nombre]; });
    abrirModal(T('Registrar check-in'),
      T('Nivel de confianza 1–5 y comentario del dueño. Una confianza baja (1–2) genera alerta de seguimiento.'),
      '<div class="ep-campo"><label for="ep-chk-objetivo">' + T('Objetivo') + '</label>' +
      '<select id="ep-chk-objetivo">' + opciones(lista) + '</select></div>' +
      '<div class="ep-campo"><label for="ep-chk-mes">' + T('Mes') + '</label>' +
      '<input id="ep-chk-mes" type="month" value="' + esc((DATOS.periodo || '2027') + '-01') + '"></div>' +
      '<div class="ep-campo"><label for="ep-chk-confianza">' + T('Confianza (1–5)') + '</label>' +
      '<select id="ep-chk-confianza"><option value="1">1 · ' + T('Muy baja') + '</option>' +
      '<option value="2">2 · ' + T('Baja') + '</option>' +
      '<option value="3" selected>3 · ' + T('Media') + '</option>' +
      '<option value="4">4 · ' + T('Alta') + '</option>' +
      '<option value="5">5 · ' + T('Muy alta') + '</option></select></div>' +
      '<div class="ep-campo"><label for="ep-chk-comentario">' + T('Comentario') + '</label>' +
      '<textarea id="ep-chk-comentario" placeholder="' + esc(T('Avance, riesgos y acciones')) + '"></textarea></div>',
      function () {
        return api(API + '/checkins', { method: 'POST', body: {
          periodo: DATOS.periodo, objetivo_codigo: valor('ep-chk-objetivo'),
          mes: valor('ep-chk-mes'), confianza: Number(valor('ep-chk-confianza')),
          comentario: valor('ep-chk-comentario')
        } });
      }, { boton: T('Registrar check-in') });
  }

  function alternarMisObjetivos() {
    if (MIS_IDS) {
      MIS_IDS = null;
      if (DATOS) render(DATOS);
      return;
    }
    api(API + '/mis-objetivos').then(function (d) {
      MIS_IDS = (d.objetivos || []).map(function (o) { return o.codigo; });
      aviso('Mostrando ' + MIS_IDS.length + ' objetivo(s) de mi responsabilidad.', false);
      if (DATOS) render(DATOS);
    }).catch(function (e) { aviso('No se pudo cargar “mis objetivos”: ' + e.message, true); });
  }

  function modalEscenario() {
    if (!DATOS) return;
    var raices = DATOS.arbol || DATOS.objetivos || [];
    var opcionesObj = [['', '— ' + T('Sin foco específico') + ' —']].concat(raices.map(function (o) {
      return [o.codigo, o.codigo + ' · ' + o.nombre];
    }));
    abrirModal(T('Nuevo escenario estratégico'),
      T('La simulación no modifica el plan vigente. El escenario queda en borrador.'),
      '<div class="ep-campo"><label for="ep-esc-nombre">' + T('Nombre') + '</label>' +
      '<input id="ep-esc-nombre" placeholder="' + esc(T('Ej. Escenario de recorte 10%')) + '"></div>' +
      '<div class="ep-campo"><label for="ep-esc-desc">' + T('Descripción') + '</label>' +
      '<textarea id="ep-esc-desc" placeholder="' + esc(T('Supuestos y objetivo del escenario')) + '"></textarea></div>' +
      '<div class="ep-campo"><label for="ep-esc-recorte">' + T('Recorte de presupuesto (%)') + '</label>' +
      '<input id="ep-esc-recorte" type="number" min="0" max="50" step="1" value="10"></div>' +
      '<div class="ep-campo"><label for="ep-esc-objetivo">' + T('Objetivo foco') + '</label>' +
      '<select id="ep-esc-objetivo">' + opciones(opcionesObj) + '</select></div>',
      function () {
        return api(API + '/escenarios', { method: 'POST', body: {
          periodo: DATOS.periodo, nombre: valor('ep-esc-nombre'),
          descripcion: valor('ep-esc-desc'),
          recorte_presupuesto_pct: Number(valor('ep-esc-recorte') || 0),
          objetivo_foco: valor('ep-esc-objetivo') || null
        } }).then(function (d) { renderEscenarios(d.escenarios || []); return d; });
      }, {
        boton: T('Crear escenario'),
        validar: function () {
          if (!valor('ep-esc-nombre')) {
            $('ep-modal-error').textContent = T('El nombre del escenario es obligatorio.');
            return false;
          }
          return true;
        }
      });
  }

  function accionEscenario(id, accion) {
    if (!window.confirm(T('¿' + accion + ' el escenario seleccionado?'))) return;
    var comentario = accion === 'promover'
      ? (window.prompt(T('Comentario de promoción del escenario:')) || '')
      : '';
    api(API + '/escenarios/' + encodeURIComponent(id) + '/estado',
        { method: 'POST', body: { accion: accion, comentario: comentario } })
      .then(function (d) {
        renderEscenarios(d.escenarios || []);
        aviso(T('Escenario actualizado:') + ' ' + accion + '.', false);
      }).catch(function (e) { aviso(T('No se pudo actualizar el escenario:') + ' ' + e.message, true); });
  }

  function compararEscenarios() {
    if (!ESCENARIOS.length) {
      $('ep-comparacion').innerHTML = '<div class="ep-vacio">' +
        T('Cree un escenario para poder comparar.') + '</div>';
      return;
    }
    var ids = [];
    document.querySelectorAll('[data-esc-check]:checked').forEach(function (c) {
      ids.push(c.getAttribute('data-esc-check'));
    });
    if (!ids.length) {
      $('ep-comparacion').innerHTML = '<div class="ep-error">' +
        T('Seleccione al menos un escenario.') + '</div>';
      return;
    }
    if (ids.length > 3) {
      $('ep-comparacion').innerHTML = '<div class="ep-error">' +
        T('Seleccione como máximo 3 escenarios.') + '</div>';
      return;
    }
    api(API + '/escenarios/comparar?ids=' + encodeURIComponent(ids.join(',')))
      .then(function (d) {
        var filas = d.escenarios || [];
        COMPARACION = filas;
        $('ep-comparacion').innerHTML = '<h3 class="ep-comp-titulo">' +
          T('Comparación de escenarios') + ' · ' + T('base') + ' ' + esc(d.base || '') +
          ' <button class="ep-btn" id="ep-exportar-comparacion" type="button">' +
          T('Exportar CSV') + '</button></h3><div class="ep-tabla-scroll"><table class="ep-tab">' +
          '<caption class="sr-only">' + esc(T('Comparación de escenarios')) + '</caption>' +
          '<thead><tr><th scope="col">' + T('Escenario') + '</th><th scope="col">' + T('Estado') +
          '</th><th scope="col">' + T('Presupuesto base') + '</th><th scope="col">' +
          T('Presupuesto escenario') + '</th><th scope="col">' + T('Recorte') +
          '</th><th scope="col">' + T('Aporte esperado') + '</th><th scope="col">' +
          T('Proyectos') + '</th><th scope="col">' + T('Δ presupuesto') + '</th><th scope="col">' +
          T('Δ aporte') + '</th></tr></thead><tbody>' +
          filas.map(function (e) {
            var m = e.metricas || {}, dlt = e.deltas || {};
            return '<tr><td class="cod">' + esc(e.codigo) + ' · ' + esc(e.nombre) + '</td><td>' +
              badge(e.estado) + '</td><td class="num">' + money(m.presupuesto_base) +
              '</td><td class="num">' + money(m.presupuesto_escenario) + '</td>' +
              '<td class="num">' + numero(m.recorte_valor, 0) + '</td><td class="num">' +
              money(m.aporte_esperado_escenario) + '</td><td class="num">' +
              numero(m.proyectos, 0) + '</td><td class="num">' +
              money(dlt.presupuesto_escenario) + '</td><td class="num">' +
              money(dlt.aporte_esperado_escenario) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }).catch(function (e) {
        $('ep-comparacion').innerHTML = '<div class="ep-error">' + esc(e.message) + '</div>';
      });
  }

  function exportarComparacion() {
    if (!COMPARACION.length) return;
    var filas = [['codigo', 'nombre', 'estado', 'presupuesto_base',
                  'presupuesto_escenario', 'recorte', 'aporte_esperado',
                  'proyectos', 'delta_presupuesto', 'delta_aporte']];
    COMPARACION.forEach(function (e) {
      var m = e.metricas || {}, d = e.deltas || {};
      filas.push([e.codigo, e.nombre, e.estado, m.presupuesto_base,
                  m.presupuesto_escenario, m.recorte_valor, m.aporte_esperado_escenario,
                  m.proyectos, d.presupuesto_escenario, d.aporte_esperado_escenario]);
    });
    var csv = filas.map(function (f) {
      return f.map(function (v) {
        var t = v == null ? '' : String(v);
        return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
      }).join(';');
    }).join('\r\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'comparacion_escenarios_estrategicos.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ------------------------------------------------------------- reporte */
  function abrirReporte() {
    api(API + '/reporte' + (DATOS && DATOS.periodo ? '?periodo=' + encodeURIComponent(DATOS.periodo) : ''))
      .then(function (d) {
        var r = d.resumen || {};
        var filas = (d.objetivos || []).map(function (o) {
          return '<tr><td>' + esc(o.codigo) + '</td><td>' + esc(o.nombre) + '</td><td>' +
            esc(o.dueno || '—') + '</td><td>' + numero(o.avance, 1) + '%</td><td>' +
            esc(estado(o.estado)) + '</td></tr>';
        }).join('');
        var alertas = (d.alertas || []).map(function (a) {
          return '<li>' + esc(a.mensaje) + '</li>';
        }).join('');
        var w = window.open('', '_blank');
        if (!w) { aviso(T('El navegador bloqueó la ventana del reporte.'), true); return; }
        var logo = location.origin + '/assets/marca/isotipo.png';
        var generado = fecha(d.generado, true) || fecha(new Date(), true);
        var mensajes = '<ul>' +
          '<li>' + T('Plan') + ' ' + esc(d.periodo || '') + ' ' + T('con') + ' ' +
          numero(r.objetivos, 0) + ' ' + T('objetivos y') + ' ' + numero(r.kpis, 0) + ' KPI.</li>' +
          '<li>' + T('Avance del plan') + ': ' + numero(r.avance, 1) + '%. ' +
          T('KPI en meta') + ': ' + numero(r.kpis_en_meta, 0) + '/' + numero(r.kpis, 0) + '.</li>' +
          '<li>' + T('Alertas activas') + ': ' + numero(r.alertas, 0) + '. ' +
          T('Alineación con portafolio') + ': ' + numero(r.alineacion, 2) + '/5.</li></ul>';
        w.document.write('<!doctype html><html lang="' + (document.documentElement.lang || 'es') +
          '"><head><meta charset="utf-8">' +
          '<title>' + esc(T('Reporte ejecutivo')) + ' — ' + esc(d.periodo || '') + '</title>' +
          '<style>body{font-family:Segoe UI,Arial,sans-serif;margin:28px;color:#0f172a}' +
          'header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #003A70;padding-bottom:12px}' +
          'header img{height:44px;width:auto}' +
          'header .t{font-size:20px;font-weight:800;color:#003A70}' +
          'header .s{font-size:11px;color:#475569}' +
          'h1{color:#003A70;font-size:18px;margin:18px 0 6px}' +
          'h2{color:#00529B;margin-top:22px;font-size:14px}' +
          'table{border-collapse:collapse;width:100%;font-size:11px}' +
          'th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#eff6ff}' +
          'li{margin:4px 0} .meta{font-size:11px;color:#334155;margin-top:6px}' +
          '@media print{.no-print{display:none}}' +
          '@media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}' +
          '</style></head><body>' +
          '<header><img src="' + esc(logo) + '" alt="PLATAFORMA · Nombre Cliente"><div>' +
          '<div class="t">' + esc(T('Reporte ejecutivo')) + '</div>' +
          '<div class="s">Plataforma PGE · ' + esc(T('Planificación Estratégica')) + '</div></div></header>' +
          '<h1>' + esc(T('Plan estratégico')) + ' ' + esc(d.periodo || '') + '</h1>' +
          '<p class="meta"><b>' + T('Periodo') + ':</b> ' + esc(d.periodo || '') +
          ' · <b>' + T('Generado') + ':</b> ' + esc(generado) +
          ' · <b>' + T('Actor') + ':</b> ' + esc(d.actor || '') + '</p>' +
          '<h2>' + T('Mensajes clave') + '</h2>' + mensajes +
          '<h2>' + T('Resumen') + '</h2><p>' + T('Objetivos') + ': ' + numero(r.objetivos, 0) +
          ' · KPI: ' + numero(r.kpis, 0) + ' · ' + T('Iniciativas') + ': ' + numero(r.iniciativas, 0) +
          ' · ' + T('Avance') + ': ' + numero(r.avance, 1) + '% · ' +
          T('Alineación') + ': ' + numero(r.alineacion, 2) + '/5 · ' +
          T('Alertas') + ': ' + numero(r.alertas, 0) + '</p>' +
          '<h2>' + T('Objetivos') + '</h2><table><caption style="caption-side:top;text-align:left;' +
          'font-weight:700;padding-bottom:4px">' + esc(T('Objetivos del plan')) + '</caption>' +
          '<thead><tr><th scope="col">' + T('Código') + '</th><th scope="col">' + T('Objetivo') +
          '</th><th scope="col">' + T('Dueño') + '</th><th scope="col">' + T('Avance') +
          '</th><th scope="col">' + T('Estado') + '</th></tr></thead><tbody>' + filas + '</tbody></table>' +
          '<h2>' + T('Alertas') + '</h2><ul>' + (alertas || '<li>' + T('Sin alertas.') + '</li>') + '</ul>' +
          '<p class="meta">' + T('Documento generado desde PostgreSQL. No incluye datos personales ni credenciales.') + '</p>' +
          '<button id="ep-print" class="no-print">' + T('Imprimir / Guardar PDF') + '</button></body></html>');
        w.document.close();
        try {
          var pb = w.document.getElementById('ep-print');
          if (pb) pb.addEventListener('click', function () { w.print(); });
        } catch (e) {}
      }).catch(function (e) { aviso(T('No se pudo generar el reporte:') + ' ' + e.message, true); });
  }

  /* ------------------------------------------------------------- carga */
  function esqueleto() {
    $('ep-kpis').innerHTML = new Array(7).fill(0).map(function () {
      return '<div class="ep-kpi ep-skel"><div class="skel-v"></div><div class="skel-l"></div></div>';
    }).join('');
    ['ep-objetivos', 'ep-iniciativas', 'ep-kpis-tabla', 'ep-programas', 'ep-alertas',
      'ep-versiones'].forEach(function (id) {
        var el = $(id);
        if (el) el.innerHTML = '<div class="ep-skel-bloque" aria-hidden="true"></div>' +
          '<span class="sr-only">' + T('Cargando…') + '</span>';
      });
  }

  function cargar(periodo) {
    ESTADO = 'cargando';
    ULTIMO_ERROR = '';
    aviso(T('Cargando plan estratégico desde PostgreSQL…'), false);
    $('ep-sub').textContent = T('Cargando plan estratégico…');
    esqueleto();
    var q = periodo ? ('?periodo=' + encodeURIComponent(periodo)) : '';
    return api(API + q).then(function (d) {
      render(d);
      cargarEscenarios(d.periodo);
      var msg = T('Plan cargado:') + ' ' + ((d.plan && d.plan.nombre) ? d.plan.nombre : d.periodo) +
        ' · ' + ((d.resumen && d.resumen.objetivos) || 0) + ' ' + T('objetivos');
      /* P2-13: el aviso de carga deja de ocupar una franja permanente */
      var el = $('ep-aviso');
      if (el) el.hidden = true;
      toast(msg, 'ok');
    }).catch(function (e) {
      ESTADO = 'error';
      var tecnico = String(e && e.message || '');
      var esRed = /failed to fetch|networkerror|load failed|fetch/i.test(tecnico);
      ULTIMO_ERROR = esRed
        ? T('No pudimos cargar el plan. Verifique la conexión e intente de nuevo.')
        : tecnico;
      $('ep-sub').textContent = T('No se pudo cargar el plan estratégico.');
      var el = $('ep-aviso');
      if (el) {
        el.hidden = false;
        el.className = 'ep-aviso error';
        el.setAttribute('role', 'alert');
        el.innerHTML = '<b>' + esc(T('No pudimos cargar el plan.')) + '</b> ' +
          'Verifique la conexión e intente de nuevo. ' +
          '<button class="ep-btn" id="ep-reintentar" type="button">' + T('Reintentar') + '</button>';
      }
      /* Nunca renderizar ceros si la carga falló (P0-04 aplicado también aquí) */
      $('ep-kpis').innerHTML = new Array(7).fill(0).map(function () {
        return '<div class="ep-kpi ep-kpi-error"><div class="v">—</div><div class="l">' +
          T('No disponible') + '</div></div>';
      }).join('');
      ['ep-objetivos', 'ep-iniciativas', 'ep-kpis-tabla', 'ep-programas', 'ep-alertas',
        'ep-versiones', 'ep-decisiones', 'ep-mapa'].forEach(function (id) {
          var caja = $(id);
          if (caja) caja.innerHTML = '<div class="ep-vacio">' +
            T('No se pudo cargar esta sección. Use «Reintentar».') + '</div>';
        });
    });
  }

  /* ------------------------------------------------------- modales de alta */
  function modalObjetivo() {
    if (!DATOS) return;
    var pers = (DATOS.perspectivas || []).map(function (p) { return [p.codigo, p.codigo + ' · ' + p.nombre]; });
    var raices = DATOS.arbol || DATOS.objetivos || [];
    var padres = [['', '— ' + T('Sin padre (objetivo raíz)') + ' —']].concat(raices.map(function (o) {
      return [o.codigo, o.codigo + ' · ' + o.nombre];
    }));
    var duenos = {};
    DUENOS_CATALOGO.forEach(function (x) { duenos[x] = 1; });
    (DATOS.objetivos || []).forEach(function (o) {
      if (o.dueno) duenos[o.dueno] = 1;
    });
    var listaDuenos = Object.keys(duenos).map(function (x) {
      return '<option value="' + esc(x) + '"></option>';
    }).join('');
    abrirModal(T('Nuevo objetivo estratégico'),
      T('Se agrega al periodo activo como propuesto. El peso se expresa en porcentaje (0–100).'),
      '<div class="ep-campo"><label for="ep-f-codigo">' + T('Código (opcional)') + '</label>' +
      '<input id="ep-f-codigo" placeholder="OBJ-FIN-03"></div>' +
      '<div class="ep-campo"><label for="ep-f-nombre">' + T('Nombre') + '</label>' +
      '<input id="ep-f-nombre" placeholder="' + esc(T('Nombre del objetivo')) + '"></div>' +
      '<div class="ep-campo"><label for="ep-f-tipo">' + T('Tipo') + '</label><select id="ep-f-tipo">' +
      '<option value="objetivo">' + T('Objetivo') + '</option>' +
      '<option value="resultado_clave">' + T('Resultado clave') + '</option>' +
      '<option value="meta">' + T('Meta') + '</option></select></div>' +
      '<div class="ep-campo"><label for="ep-f-padre">' + T('Padre (opcional)') + '</label>' +
      '<select id="ep-f-padre">' + opciones(padres) + '</select></div>' +
      '<div class="ep-campo"><label for="ep-f-perspectiva">' + T('Perspectiva') + '</label>' +
      '<select id="ep-f-perspectiva">' + opciones(pers) + '</select></div>' +
      '<div class="ep-campo"><label for="ep-f-dueno">' + T('Dueño (catálogo)') + '</label>' +
      '<input id="ep-f-dueno" list="ep-lista-duenos" placeholder="' + esc(T('Dirección / responsable')) + '">' +
      '<datalist id="ep-lista-duenos">' + listaDuenos + '</datalist></div>' +
      '<div class="ep-campo"><label for="ep-f-unidad">' + T('Unidad de negocio dueña (opcional)') + '</label>' +
      '<select id="ep-f-unidad" aria-describedby="ep-f-unidad-ayuda">' +
      '<option value="">' + T('Cargando unidades de negocio…') + '</option></select>' +
      '<div class="ep-nota" id="ep-f-unidad-ayuda">' + T('Catálogo de unidades de negocio de la estrategia; la asignación se guarda al crear el objetivo.') + '</div></div>' +
      '<div class="ep-campo"><label for="ep-f-peso">' + T('Peso (%) 0–100') + '</label>' +
      '<input id="ep-f-peso" type="number" min="0" max="100" step="1" value="20"></div>',
      function () {
        var peso = Number(valor('ep-f-peso') || 0);
        var unidad = valor('ep-f-unidad');
        return api(API + '/objetivos', { method: 'POST', body: {
          periodo: DATOS.periodo, codigo: valor('ep-f-codigo'), nombre: valor('ep-f-nombre'),
          perspectiva: valor('ep-f-perspectiva'), dueno: valor('ep-f-dueno'),
          tipo: valor('ep-f-tipo') || 'objetivo',
          padre_codigo: valor('ep-f-padre') || null,
          peso: Math.max(0, Math.min(1, peso / 100))
        } }).then(function (d) {
          /* El objetivo ya existe: se asigna la unidad dueña con el endpoint
             dedicado, sin alterar el resto del plan. */
          if (!unidad || !d || !d.codigo) return d;
          return api(API + '/objetivos/' + encodeURIComponent(d.codigo) + '/unidad', {
            method: 'POST',
            body: { periodo: DATOS.periodo, unidad: unidad }
          }).then(function () {
            var nombre = nombreUnidad(unidad);
            aviso(T('Objetivo') + ' ' + d.codigo + ' ' + T('asignado a la unidad') + ' ' +
              unidad + (nombre ? ' · ' + nombre : '') + '.', false);
            return d;
          }, function (e) {
            aviso(T('El objetivo se creó, pero no se pudo asignar la unidad:') + ' ' + e.message, true);
            return d;
          });
        });
      }, {
        boton: T('Crear objetivo'),
        alAbrir: function () {
          prepararSelectUnidades('ep-f-unidad');
        },
        validar: function () {
          if (!valor('ep-f-nombre')) {
            $('ep-modal-error').textContent = T('El nombre del objetivo es obligatorio.');
            return false;
          }
          return true;
        }
      });
  }

  /* P0-03: medición SIEMPRE con KPI elegido por el usuario. */
  function modalMedicion(kpi) {
    if (!DATOS) return;
    var kpis = DATOS.kpis || [];
    if (!kpis.length) {
      aviso(T('No hay KPI configurados para registrar una medición.'), true);
      return;
    }
    var elegido = String(kpi || '');
    var lista = [['', '— ' + T('Seleccione un KPI') + ' —']].concat(kpis.map(function (k) {
      return [k.codigo, (k.codigo || '') + ' · ' + (k.nombre || '') +
        (k.unidad ? ' (' + k.unidad + ')' : '')];
    }));
    var campos = '<div class="ep-campo"><label for="ep-f-kpi">' +
      T('KPI (obligatorio)') + ' <span aria-hidden="true">*</span></label>' +
      '<select id="ep-f-kpi" required aria-required="true" aria-describedby="ep-f-kpi-ayuda">' +
      opciones(lista, elegido) + '</select>' +
      '<div class="ep-nota" id="ep-f-kpi-ayuda">' + T('El título del modal muestra el indicador elegido.') + '</div></div>' +
      '<div class="ep-campo"><label for="ep-f-mes">' + T('Mes') + '</label>' +
      '<input id="ep-f-mes" type="month" value="' + esc((DATOS.periodo || '2027') + '-01') + '"></div>' +
      '<div class="ep-campo"><label for="ep-f-valor">' + T('Valor medido') + ' <span aria-hidden="true">*</span></label>' +
      '<input id="ep-f-valor" type="number" step="0.01" placeholder="' + esc(T('Valor medido')) + '"></div>' +
      '<div class="ep-campo"><label for="ep-f-fuente">' + T('Fuente') + '</label>' +
      '<input id="ep-f-fuente" value="manual"></div>';

    function kpiActual() {
      var cod = valor('ep-f-kpi');
      return kpis.filter(function (x) { return x.codigo === cod; })[0] || null;
    }
    function sincronizar() {
      var k = kpiActual();
      $('ep-modal-titulo').textContent = k
        ? T('Registrar medición') + ' · ' + k.codigo
        : T('Registrar medición') + ' · ' + T('elija un KPI');
      $('ep-modal-sub').textContent = k
        ? (k.nombre || '') + ' · ' + T('meta') + ' ' + numero(k.meta, 2) + ' ' + (k.unidad || '') +
          (k.mes_actual ? ' · ' + T('último mes') + ' ' + k.mes_actual : '')
        : T('Paso 1: seleccione el indicador. Paso 2: valor y mes.');
    }
    abrirModal(T('Registrar medición'), '', campos, function () {
      var cod = valor('ep-f-kpi');
      if (!cod) return Promise.reject(new Error(T('Seleccione un KPI antes de guardar.')));
      var v = valor('ep-f-valor');
      if (v === '') return Promise.reject(new Error(T('Escriba el valor medido.')));
      return api(API + '/mediciones', { method: 'POST', body: {
        periodo: DATOS.periodo, kpi_codigo: cod, mes: valor('ep-f-mes'),
        valor: Number(v), fuente: valor('ep-f-fuente') || 'manual'
      } });
    }, {
      boton: T('Registrar medición'),
      alAbrir: function () {
        var sel = $('ep-f-kpi');
        if (sel) {
          sel.addEventListener('change', sincronizar);
          if (!sel.value) sel.value = '';
        }
        sincronizar();
      },
      validar: function () {
        if (!valor('ep-f-kpi')) {
          $('ep-modal-error').textContent = T('Seleccione un KPI: el campo es obligatorio.');
          var s = $('ep-f-kpi');
          if (s) s.focus();
          return false;
        }
        if (valor('ep-f-valor') === '') {
          $('ep-modal-error').textContent = T('Escriba el valor medido.');
          var v = $('ep-f-valor');
          if (v) v.focus();
          return false;
        }
        return true;
      }
    });
  }

  function modalVersion() {
    if (!DATOS) return;
    var r = DATOS.resumen || {};
    var vigente = r.version_vigente || T('Sin versión vigente');
    var resumen = '<div class="ep-resumen-version" role="note">' +
      '<div><b>' + T('Periodo') + ':</b> ' + esc(DATOS.periodo || '') + '</div>' +
      '<div><b>' + T('Objetivos') + ':</b> ' + numero(r.objetivos, 0) +
      ' · <b>KPI:</b> ' + numero(r.kpis, 0) + '</div>' +
      '<div><b>' + T('Versión vigente') + ':</b> ' + esc(vigente) + '</div>' +
      '<div><b>' + T('Alcance') + ':</b> ' + T('snapshot inmutable del plan aprobado') + '</div></div>';
    abrirModal(T('Aprobar y versionar el plan'),
      T('Revise el resumen. La acción crea un snapshot inmutable y marca la versión como vigente.'),
      resumen +
      '<div class="ep-campo"><label for="ep-f-materialidad">' + T('Materialidad') + '</label>' +
      '<select id="ep-f-materialidad">' +
      '<option value="menor">' + T('Menor · CPO') + '</option>' +
      '<option value="relevante">' + T('Relevante · CPO o Consejo') + '</option>' +
      '<option value="institucional">' + T('Institucional · Consejo') + '</option></select></div>' +
      '<div class="ep-campo"><label for="ep-f-rol">' + T('Rol aprobador') + '</label>' +
      '<select id="ep-f-rol"><option value="CPO">CPO</option><option value="Consejo">' +
      T('Consejo') + '</option></select></div>' +
      '<div class="ep-campo"><label for="ep-f-comentario">' + T('Comentario de cierre') +
      ' <span aria-hidden="true">*</span> (' + T('mínimo 10 caracteres') + ')</label>' +
      '<textarea id="ep-f-comentario" placeholder="' + esc(T('Ej. Plan aprobado por el CPO en sesión del comité...')) + '"></textarea></div>' +
      '<div class="ep-campo"><label for="ep-f-confirmar" class="ep-check-label">' +
      '<input id="ep-f-confirmar" type="checkbox"> ' +
      T('Confirmo la aprobación y creación de la versión') + '</label></div>',
      function () {
        return api(API + '/version', { method: 'POST', body: {
          periodo: DATOS.periodo, confirmar: $('ep-f-confirmar').checked,
          comentario: valor('ep-f-comentario'),
          materialidad: valor('ep-f-materialidad') || 'menor',
          rol_aprobador: valor('ep-f-rol') || 'CPO'
        } });
      }, {
        boton: T('Aprobar y versionar'),
        alAbrir: function () {
          var chk = $('ep-f-confirmar');
          var txt = $('ep-f-comentario');
          var boton = $('ep-modal-guardar');
          function revisar() {
            var ok = !!(chk && chk.checked) && valor('ep-f-comentario').length >= 10;
            if (boton) boton.disabled = !ok;
            if (!ok) {
              $('ep-modal-error').textContent = T('Marque la confirmación y escriba un comentario de al menos 10 caracteres.');
            } else {
              $('ep-modal-error').textContent = '';
            }
          }
          if (chk) chk.addEventListener('change', revisar);
          if (txt) txt.addEventListener('input', revisar);
          revisar();
        },
        validar: function () {
          if (!$('ep-f-confirmar').checked) {
            $('ep-modal-error').textContent = T('Debe marcar la confirmación para versionar.');
            return false;
          }
          if (valor('ep-f-comentario').length < 10) {
            $('ep-modal-error').textContent = T('Escriba un comentario de cierre de al menos 10 caracteres.');
            return false;
          }
          return true;
        }
      });
  }

  function guardarModal() {
    if (!MODO) return;
    $('ep-modal-error').textContent = '';
    if (MODO_VALIDA && !MODO_VALIDA()) return;
    var boton = $('ep-modal-guardar');
    boton.disabled = true;
    MODO().then(function (d) {
      cerrarModal();
      if (d && d.datos) render(d.datos);
      else return cargar(DATOS && DATOS.periodo);
    }).catch(function (e) {
      $('ep-modal-error').textContent = e.message;
      boton.disabled = false;
    }).finally(function () { boton.disabled = false; });
  }

  /* ------------------------------------------------------------- eventos */
  function init() {
    $('ep-periodo').addEventListener('change', function () { cargar(this.value); });
    $('ep-nuevo-objetivo').addEventListener('click', modalObjetivo);
    $('ep-checkin').addEventListener('click', modalCheckin);
    $('ep-mis-objetivos').addEventListener('click', alternarMisObjetivos);
    $('ep-nuevo-escenario').addEventListener('click', modalEscenario);
    $('ep-comparar').addEventListener('click', compararEscenarios);
    $('ep-medir').addEventListener('click', function () { modalMedicion(''); });
    $('ep-versionar').addEventListener('click', modalVersion);
    $('ep-reporte').addEventListener('click', abrirReporte);
    $('ep-importar-subir').addEventListener('click', subirImportacion);
    var plantilla = $('ep-plantilla');
    if (plantilla) plantilla.addEventListener('click', descargarPlantilla);
    $('ep-modal-cancelar').addEventListener('click', cerrarModal);
    $('ep-modal-guardar').addEventListener('click', guardarModal);
    $('ep-modal').addEventListener('click', function (e) {
      if (e.target === $('ep-modal')) cerrarModal();
    });
    /* focus trap + Escape */
    document.addEventListener('keydown', function (e) {
      var modal = $('ep-modal');
      if (!modal.classList.contains('on')) return;
      if (e.key === 'Escape') { e.preventDefault(); cerrarModal(); return; }
      if (e.key !== 'Tab') return;
      var focos = focusables(modal);
      if (!focos.length) return;
      var primero = focos[0], ultimo = focos[focos.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault(); ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault(); primero.focus();
      }
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-medir]') : null;
      if (b) { modalMedicion(b.getAttribute('data-medir')); return; }
      var det = e.target.closest ? e.target.closest('[data-detalle]') : null;
      if (det) {
        var cod = det.getAttribute('data-detalle');
        var fila = document.getElementById('ep-det-' + String(cod).replace(/[^A-Za-z0-9_-]/g, ''));
        if (fila) {
          var oculto = fila.hasAttribute('hidden');
          if (oculto) fila.removeAttribute('hidden');
          else fila.setAttribute('hidden', '');
          det.setAttribute('aria-expanded', oculto ? 'true' : 'false');
          det.textContent = oculto ? T('Ocultar detalle') : T('Detalle');
        }
        return;
      }
      var au = e.target.closest ? e.target.closest('[data-asignar-unidad]') : null;
      if (au) { asignarUnidadObjetivo(au.getAttribute('data-asignar-unidad'), au); return; }
      var ap = e.target.closest ? e.target.closest('[data-importar-aplicar]') : null;
      if (ap) { aplicarImportacion(ap.getAttribute('data-importar-aplicar')); return; }
      var fi = e.target.closest ? e.target.closest('[data-firmar]') : null;
      if (fi) { firmarVersion(fi.getAttribute('data-firmar')); return; }
      var es = e.target.closest ? e.target.closest('[data-esc-accion]') : null;
      if (es) { accionEscenario(es.getAttribute('data-esc-id'), es.getAttribute('data-esc-accion')); return; }
      if (e.target.closest && e.target.closest('#ep-reintentar')) { cargar(DATOS && DATOS.periodo); return; }
      if (e.target.closest && e.target.closest('#ep-exportar-comparacion')) { exportarComparacion(); return; }
      var mapa = e.target.closest ? e.target.closest('[data-objetivo]') : null;
      if (mapa) {
        var filaObj = document.querySelector('[data-obj-row="' + mapa.getAttribute('data-objetivo') + '"]');
        if (filaObj) {
          scrollA(filaObj);
          filaObj.classList.add('ep-fila-destacada');
          setTimeout(function () { filaObj.classList.remove('ep-fila-destacada'); }, 1800);
        }
      }
    });
    /* anclas del raíl: scroll respetando reduced-motion (P2-04) */
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('.gestion-rail-nav a[href^="#"]') : null;
      if (!a) return;
      var id = a.getAttribute('href').slice(1);
      var destino = document.getElementById(id);
      if (destino) {
        setTimeout(function () {
          destino.scrollIntoView({ behavior: sinMotion() ? 'auto' : 'smooth', block: 'start' });
        }, 20);
      }
    });
    var fp = $('ep-f-perspectiva'), fe = $('ep-f-estado'), ft = $('ep-f-texto');
    if (fp) fp.addEventListener('change', function () { aplicarFiltros('perspectiva'); });
    if (fe) fe.addEventListener('change', function () { aplicarFiltros('estado'); });
    if (ft) ft.addEventListener('input', function () { aplicarFiltros('texto'); });
    /* cambio de idioma/tema: se vuelve a pintar para recalcular formatos */
    document.addEventListener('gestion:config', function () {
      try { if (DATOS) render(DATOS); } catch (e) {}
    });
    cargarFiltros();
    /* Catálogo de unidades de negocio: se carga antes del plan para que el
       detalle de cada objetivo pueda asignar su unidad dueña. */
    cargarUnidades().catch(function () { /* se reintenta al abrir el modal */ }).then(function () {
      cargar();
    });
  }

  window.APP_ESTRATEGIA = {
    version: '6.1.0',
    cargar: cargar,
    datos: function () { return DATOS; },
    estado: function () { return ESTADO; },
    abrirMedicion: modalMedicion,
    modalObjetivo: modalObjetivo,
    modalMedicion: modalMedicion,
    modalVersion: modalVersion
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window, document);
