/* V6.1 · ARQ-07: extraído de gestion_costos (bloque inline) */

/* =====================================================================
   A3 v2 · configuración de umbrales 5 % / 15 %, exportación TCO y
   conciliación, y detalle de asientos en partida doble.

   Vive en la propia página para no tocar los assets compartidos: sigue
   consumiendo /api/rentabilidad y /api/rentabilidad/<id> (A3 v1) y añade
   las rutas A3 v2 que registra backend/rentabilidad_data.py (registrar).
   Si esas rutas no están activas, degrada sin romper la página: muestra los
   umbrales en solo lectura y exporta con los datos ya cargados del A3 v1.
   ===================================================================== */
(function () {
  'use strict';

  var A3V2 = {
    umbrales: { verde_pct: 5, rojo_pct: 15 },
    servidor: null,
    ultimo: null,
    asientos: [],
    cuadre: null
  };

  function $(id) { return document.getElementById(id); }
  function estado() { return (window.A3Finanzas && window.A3Finanzas.estado) || {}; }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function esc(v) { return window.esc(v); }
  function n2(v) {
    if (window.UX42 && UX42.fmtNum) { return UX42.fmtNum(num(v), 2); }
    return num(v).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function mm(v) {
    if (window.UX42 && UX42.fmtMM) { return UX42.fmtMM(num(v)); }
    return 'RD$ ' + (num(v) / 1000000).toFixed(2) + ' MM';
  }
  function pct(v) { return num(v).toFixed(1) + ' %'; }
  function fecha(v) {
    if (!v) { return '—'; }
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
    return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(v).slice(0, 10);
  }
  function fechaHora(v) {
    if (!v) { return ''; }
    var m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(v));
    return m ? (m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5]) : fecha(v);
  }
  function toast(texto, tipo) {
    if (window.UX42 && UX42.toast) {
      UX42.toast(texto, tipo || 'ok', { titulo: 'A3 · Exportación' });
    } else {
      console.log('[A3 v2] ' + texto);
    }
  }

  /* ------------------------ exportaciones (CSV/JSON) ------------------------ */
  function celda(v) {
    var t = (v == null) ? '' : String(v);
    if (/[;"\r\n]/.test(t)) { return '"' + t.replace(/"/g, '""') + '"'; }
    return t;
  }
  function csvLinea(valores) { return valores.map(celda).join(';'); }
  function csvDoc(lineas) { return '\ufeff' + lineas.join('\r\n') + '\r\n'; }
  function descargar(nombre, contenido, mime) {
    descargarBlob(nombre, new Blob([contenido], { type: mime || 'text/csv; charset=utf-8' }));
  }
  function descargarBlob(nombre, blob) {
    var url = URL.createObjectURL(blob);
    var enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.style.display = 'none';
    document.body.appendChild(enlace);
    enlace.click();
    setTimeout(function () {
      document.body.removeChild(enlace);
      URL.revokeObjectURL(url);
    }, 800);
  }
  function nombreDeCabecera(respuesta, respaldo) {
    var cabecera = respuesta.headers.get('Content-Disposition') || '';
    var m = /filename="?([^";]+)"?/i.exec(cabecera);
    return (m && m[1]) ? m[1] : respaldo;
  }
  function exportarServidor(ruta, respaldo, fallback) {
    return fetch(ruta, { credentials: 'same-origin', headers: { 'Accept': '*/*' } })
      .then(function (r) {
        if (!r.ok) { throw new Error('HTTP ' + r.status); }
        var nombre = nombreDeCabecera(r, respaldo);
        var mime = r.headers.get('Content-Type') || 'text/csv; charset=utf-8';
        // Se descarga el binario tal cual lo envía el servidor: así el CSV
        // conserva el BOM UTF-8 (fetch().text() lo eliminaría al decodificar).
        return r.arrayBuffer().then(function (buffer) {
          descargarBlob(nombre, new Blob([buffer], { type: mime }));
          return nombre;
        });
      })
      .catch(function (e) {
        var generado = fallback ? fallback() : null;
        if (!generado) { throw e; }
        descargar(generado.nombre, generado.contenido, generado.mime);
        return generado.nombre;
      });
  }

  /* --- respaldo en el navegador: usa los datos A3 v1 ya cargados --- */
  function fallbackTco(pid, formato) {
    var st = estado();
    var d = st.detalle;
    if (!d || !d.tco || !d.capex_opex || !d.capex_opex.anios) { return null; }
    var tco = d.tco, co = d.capex_opex;
    var nombre = 'a3_tco_' + (pid || 'portafolio') + '.' + formato;
    if (formato === 'json') {
      return {
        nombre: nombre, mime: 'application/json; charset=utf-8',
        contenido: JSON.stringify({
          tipo: 'tco', version: 'A3-2.0', no_produccion: true,
          proyecto: { id: d.id, nombre: d.nombre }, tco: tco, capex_opex: co
        }, null, 2)
      };
    }
    var L = [];
    L.push(csvLinea(['A3 - COSTO TOTAL DE PROPIEDAD (TCO) - A3-2.0 (respaldo navegador)']));
    L.push(csvLinea(['AVISO', 'Piloto de desarrollo: no es produccion.']));
    L.push(csvLinea(['proyecto', d.id + ' · ' + (d.nombre || '')]));
    L.push(csvLinea(['moneda', tco.moneda || 'DOP']));
    L.push(csvLinea([]));
    L.push(csvLinea(['SERIE ANUAL']));
    L.push(csvLinea(['anio', 'fase', 'capex', 'opex', 'total', 'total_descontado']));
    co.anios.forEach(function (x) {
      L.push(csvLinea([x.anio, x.fase, x.capex, x.opex, x.total, x.total_descontado]));
    });
    L.push(csvLinea(['TOTAL', '', co.totales.capex, co.totales.opex,
                     co.totales.total, co.totales.total_descontado]));
    L.push(csvLinea([]));
    L.push(csvLinea(['TCO nominal', tco.tco_nominal]));
    L.push(csvLinea(['TCO descontado', tco.tco_descontado]));
    (tco.supuestos || co.supuestos || []).forEach(function (s, i) {
      L.push(csvLinea(['supuesto ' + (i + 1), s]));
    });
    return { nombre: nombre, mime: 'text/csv; charset=utf-8', contenido: csvDoc(L) };
  }

  function fallbackConciliacion(pid, formato) {
    var st = estado();
    var r = st.resumen || {};
    var resumen = r.conciliacion_erp || {};
    var partidas = r.conciliacion_por_partida || [];
    var umbrales = r.umbrales_conciliacion || A3V2.umbrales;
    if (!r.conciliacion_erp) { return null; }
    var nombre = 'a3_conciliacion_' + (pid || 'portafolio') + '.' + formato;
    if (formato === 'json') {
      return {
        nombre: nombre, mime: 'application/json; charset=utf-8',
        contenido: JSON.stringify({
          tipo: 'conciliacion', version: 'A3-2.0', no_produccion: true,
          alcance: pid ? 'proyecto' : 'portafolio', umbrales: umbrales,
          resumen: resumen, por_partida: partidas,
          detalle: (pid && st.detalle) ? st.detalle.conciliacion_erp : null
        }, null, 2)
      };
    }
    var L = [];
    L.push(csvLinea(['A3 - CONCILIACION LOCAL FRENTE A ERP (SIMULADA) - A3-2.0 (respaldo navegador)']));
    L.push(csvLinea(['AVISO', 'Piloto de desarrollo: no es produccion.']));
    L.push(csvLinea(['umbral_verde_pct', umbrales.verde_pct]));
    L.push(csvLinea(['umbral_rojo_pct', umbrales.rojo_pct]));
    L.push(csvLinea([]));
    L.push(csvLinea(['RESUMEN DEL PORTAFOLIO']));
    Object.keys(resumen).forEach(function (k) { L.push(csvLinea([k, resumen[k]])); });
    L.push(csvLinea([]));
    L.push(csvLinea(['POR PARTIDA']));
    L.push(csvLinea(['partida', 'local', 'erp', 'diferencia', 'desvio_pct', 'estado']));
    partidas.forEach(function (x) {
      L.push(csvLinea([x.partida, x.local, x.erp, x.diferencia, x.desvio_pct, x.estado]));
    });
    L.push(csvLinea([]));
    L.push(csvLinea(['PROYECTOS CON MOVIMIENTO']));
    L.push(csvLinea(['proyecto', 'nombre', 'local', 'erp', 'diferencia', 'desvio_pct', 'estado']));
    (st.proyectos || []).filter(function (p) { return p.conciliacion && p.conciliacion.movimiento; })
      .forEach(function (p) {
        var c = p.conciliacion;
        L.push(csvLinea([p.id, p.nombre, c.local, c.erp, c.diferencia, c.desvio_pct, c.estado]));
      });
    return { nombre: nombre, mime: 'text/csv; charset=utf-8', contenido: csvDoc(L) };
  }

  function fallbackAsientos(formato) {
    if (!A3V2.asientos.length) { return null; }
    var st = estado();
    var pid = A3V2.ultimo || (st.detalle || {}).id || 'proyecto';
    var nombre = 'a3_asientos_' + pid + '.' + formato;
    if (formato === 'json') {
      return {
        nombre: nombre, mime: 'application/json; charset=utf-8',
        contenido: JSON.stringify({
          tipo: 'asientos', version: 'A3-2.0', no_produccion: true,
          proyecto: pid, asientos: A3V2.asientos, cuadre: A3V2.cuadre
        }, null, 2)
      };
    }
    var L = [];
    L.push(csvLinea(['A3 - ASIENTOS SIMULADOS EN PARTIDA DOBLE - A3-2.0 (respaldo navegador)']));
    L.push(csvLinea(['proyecto', pid]));
    L.push(csvLinea(['id', 'fecha', 'cuenta', 'descripcion', 'partida', 'tipo', 'debito', 'haber']));
    A3V2.asientos.forEach(function (a) {
      L.push(csvLinea([a.id, a.fecha, a.cuenta, a.descripcion, a.partida, a.tipo, a.debito, a.haber]));
    });
    return { nombre: nombre, mime: 'text/csv; charset=utf-8', contenido: csvDoc(L) };
  }

  /* --------------------------- umbrales 5 % / 15 % --------------------------- */
  function mensajeUmbrales(texto, clase) {
    var caja = $('a3-umbrales-msg');
    if (!caja) { return; }
    caja.textContent = texto || '';
    caja.className = 'a3-msg ' + (clase || 'neutro');
  }
  function habilitarGuardado(activo) {
    ['a3-b-guardar-umbrales', 'a3-b-restablecer-umbrales'].forEach(function (id) {
      var b = $(id);
      if (!b) { return; }
      b.disabled = !activo;
      b.title = activo ? '' : 'Las rutas A3 v2 no están activas en este servidor';
    });
    ['a3-umbral-verde', 'a3-umbral-rojo'].forEach(function (id) {
      var i = $(id);
      if (i) { i.disabled = !activo; }
    });
  }
  function pintarPreview() {
    var caja = $('a3-umbrales-preview');
    if (!caja) { return; }
    var v = num(A3V2.umbrales.verde_pct), r = num(A3V2.umbrales.rojo_pct);
    caja.innerHTML = ''
      + '<span class="a3-umbral-chip ok">&lt; ' + pct(v) + ' conciliado</span>'
      + '<span class="a3-umbral-chip warn">' + pct(v) + '–' + pct(r) + ' a revisar</span>'
      + '<span class="a3-umbral-chip bad">≥ ' + pct(r) + ' crítico</span>';
  }
  function pintarUmbrales(u) {
    if (!u) { return; }
    A3V2.umbrales = { verde_pct: num(u.verde_pct), rojo_pct: num(u.rojo_pct) };
    var verde = $('a3-umbral-verde');
    var rojo = $('a3-umbral-rojo');
    if (verde && document.activeElement !== verde) { verde.value = A3V2.umbrales.verde_pct; }
    if (rojo && document.activeElement !== rojo) { rojo.value = A3V2.umbrales.rojo_pct; }
    var origen = $('a3-umbrales-origen');
    if (origen) {
      origen.textContent = (u.origen === 'configurado'
        ? 'Configurados en el servidor'
        : 'Por defecto 5 % / 15 %')
        + (u.actualizado ? ' · ' + fechaHora(u.actualizado) : '');
    }
    pintarPreview();
  }
  function leerFormulario() {
    var v = Number(($('a3-umbral-verde') || {}).value);
    var r = Number(($('a3-umbral-rojo') || {}).value);
    if (!isFinite(v) || !isFinite(r)) { return null; }
    return { verde_pct: v, rojo_pct: r };
  }
  function validar(u) {
    if (!u) { return 'Los umbrales deben ser numéricos.'; }
    if (!(u.verde_pct > 0)) { return 'El umbral verde debe ser mayor que 0.'; }
    if (!(u.rojo_pct > u.verde_pct)) { return 'El umbral rojo debe ser mayor que el verde.'; }
    if (!(u.rojo_pct <= 100)) { return 'El umbral rojo no puede superar 100 %.'; }
    return null;
  }
  function api(ruta, opciones) {
    return fetch(ruta, Object.assign({
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    }, opciones || {})).then(function (r) {
      if (!r.ok) { throw new Error('HTTP ' + r.status); }
      return r.json();
    });
  }
  /* El arranque publica a3_v2/a3_rutas dentro de /api/rentabilidad (ruta A3 v1
     ya existente). Si no están, las rutas A3 v2 no fueron registradas: se evita
     llamarlas para no generar 404 y la página degrada a solo lectura. */
  function servidorV2Activo() {
    var resumen = estado().resumen || {};
    return !!(resumen.a3_v2 || (resumen.a3_rutas && resumen.a3_rutas.length));
  }
  function exportarConRespaldo(ruta, respaldo, fallback) {
    if (servidorV2Activo()) {
      return exportarServidor(ruta, respaldo, fallback);
    }
    var generado = fallback ? fallback() : null;
    if (!generado) {
      return Promise.reject(new Error('las rutas A3 v2 no están activas y no hay datos cargados'));
    }
    descargar(generado.nombre, generado.contenido, generado.mime);
    return Promise.resolve(generado.nombre);
  }
  function cargarUmbrales(intentos) {
    intentos = intentos || 0;
    var st = estado();
    if ((!st.resumen || !st.resumen.proyectos) && intentos < 20) {
      // La sección A3 v1 aún está cargando /api/rentabilidad.
      setTimeout(function () { cargarUmbrales(intentos + 1); }, 400);
      return;
    }
    if (!servidorV2Activo()) {
      A3V2.servidor = false;
      habilitarGuardado(false);
      pintarUmbrales((st.resumen || {}).umbrales_conciliacion
        || { verde_pct: 5, rojo_pct: 15, origen: 'defecto' });
      mensajeUmbrales('Las rutas A3 v2 no están activas en este servidor: se '
        + 'muestran los umbrales vigentes en solo lectura. Para configurarlos, '
        + 'activar rentabilidad_data.registrar en el arranque del aplicativo '
        + '(decisión del Lead).', 'error');
      return;
    }
    api('/api/rentabilidad/conciliacion/umbrales').then(function (d) {
      A3V2.servidor = true;
      habilitarGuardado(true);
      pintarUmbrales(d.umbrales || {});
      mensajeUmbrales('Umbrales cargados del servidor. ' + (d.reglas || ''), 'ok');
    }).catch(function (e) {
      A3V2.servidor = false;
      habilitarGuardado(false);
      pintarUmbrales((st.resumen || {}).umbrales_conciliacion
        || { verde_pct: 5, rojo_pct: 15, origen: 'defecto' });
      mensajeUmbrales('No se pudieron leer los umbrales del servidor ('
        + e.message + '): se muestran los vigentes en solo lectura.', 'error');
    });
  }
  function guardarUmbrales(restablecer) {
    var cuerpo = null;
    if (restablecer) {
      cuerpo = { restablecer: true, motivo: 'restablecer 5/15 desde la UI' };
    } else {
      var u = leerFormulario();
      var error = validar(u);
      if (error) { mensajeUmbrales(error, 'error'); return; }
      cuerpo = { verde_pct: u.verde_pct, rojo_pct: u.rojo_pct, motivo: 'configuración desde la UI' };
    }
    var boton = $(restablecer ? 'a3-b-restablecer-umbrales' : 'a3-b-guardar-umbrales');
    if (boton) { boton.disabled = true; }
    mensajeUmbrales('Guardando umbrales en el servidor…', 'neutro');
    api('/api/rentabilidad/conciliacion/umbrales', {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo)
    }).then(function (d) {
      if (d && d.umbrales) { pintarUmbrales(d.umbrales); }
      mensajeUmbrales((d && d.mensaje) ? d.mensaje : 'Umbrales guardados.', 'ok');
      toast('Umbrales guardados: ' + pct(A3V2.umbrales.verde_pct) + ' / '
        + pct(A3V2.umbrales.rojo_pct));
      if (window.A3Finanzas && window.A3Finanzas.cargar) { window.A3Finanzas.cargar(); }
    }).catch(function (e) {
      mensajeUmbrales('No se pudieron guardar los umbrales (' + e.message
        + '). Compruebe que las rutas A3 v2 están activas y que vuelve a '
        + 'iniciar sesión si la sesión caducó.', 'error');
    }).then(function () {
      habilitarGuardado(A3V2.servidor !== false);
    });
  }

  /* --------------------------- detalle de asientos --------------------------- */
  function mensajeAsientos(texto, clase) {
    var caja = $('a3-asientos-msg');
    if (!caja) { return; }
    caja.textContent = texto || '';
    caja.className = 'a3-msg ' + (clase || 'neutro');
  }
  function pintarAsientos(d) {
    d = d || {};
    A3V2.asientos = d.asientos || [];
    A3V2.cuadre = d.cuadre || null;
    var tbody = document.querySelector('#a3-tabla-asientos-detalle tbody');
    var tfoot = document.querySelector('#a3-tabla-asientos-detalle tfoot');
    var info = $('a3-asientos-info');
    var cuadre = $('a3-asientos-cuadre');
    if (!tbody) { return; }
    var proyecto = d.proyecto || {};
    if (!A3V2.asientos.length) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="ux-empty">'
        + 'Sin asientos simulados para este proyecto.</div></td></tr>';
      if (tfoot) { tfoot.innerHTML = ''; }
      if (cuadre) { cuadre.innerHTML = ''; }
      if (info) { info.textContent = ''; }
      return;
    }
    var debe = 0, haber = 0;
    tbody.innerHTML = A3V2.asientos.map(function (a) {
      debe += num(a.debito);
      haber += num(a.haber);
      return '<tr' + (a.tipo === 'Abono' ? ' class="a3-abono"' : '') + '>'
        + '<td><strong>' + esc(a.id) + '</strong></td>'
        + '<td>' + esc(fecha(a.fecha)) + '</td>'
        + '<td><strong>' + esc(a.cuenta) + '</strong></td>'
        + '<td>' + esc(a.descripcion) + '</td>'
        + '<td>' + esc(a.partida) + '</td>'
        + '<td><span class="badge b-' + (a.tipo === 'Abono' ? 'warn' : 'ok') + '">'
        + esc(a.tipo) + '</span></td>'
        + '<td class="num">' + (num(a.debito) ? esc(mm(a.debito)) : '—') + '</td>'
        + '<td class="num">' + (num(a.haber) ? esc(mm(a.haber)) : '—') + '</td></tr>';
    }).join('');
    if (tfoot) {
      tfoot.innerHTML = '<tr><td colspan="6"><strong>Totales del proyecto</strong></td>'
        + '<td class="num a3-num-tot">' + esc(mm(debe)) + '</td>'
        + '<td class="num a3-num-tot">' + esc(mm(haber)) + '</td></tr>';
    }
    if (cuadre) {
      var c = A3V2.cuadre;
      if (c) {
        cuadre.innerHTML = (c.cuadra
          ? '<span class="badge b-ok">Cuadra</span>'
          : '<span class="badge b-bad">No cuadra · diferencia ' + esc(mm(c.diferencia)) + '</span>')
          + '<span class="ux-small ux-muted">debe ' + esc(mm(c.debe))
          + ' = haber ' + esc(mm(c.haber)) + ' · ' + num(c.asientos)
          + ' asientos (' + num(c.cargos) + ' cargos / ' + num(c.abonos)
          + ' abonos) · ' + num(c.cuentas) + ' cuentas · fecha ERP '
          + esc(fecha(c.fecha)) + '</span>';
      } else {
        cuadre.innerHTML = '<span class="badge b-neutro">Cuadre no disponible</span>'
          + '<span class="ux-small ux-muted">Requiere las rutas A3 v2.</span>';
      }
    }
    if (info) {
      info.textContent = (proyecto.id ? proyecto.id + ' · ' + (proyecto.nombre || '') + ' · ' : '')
        + A3V2.asientos.length + ' asientos · modo '
        + (d.modo || 'simulado') + ' · ' + pct(A3V2.umbrales.verde_pct) + ' / '
        + pct(A3V2.umbrales.rojo_pct);
    }
  }
  function respaldoAsientos(pid, error) {
    var st = estado();
    var detalle = st.detalle || {};
    var conc = (detalle.id === pid && detalle.conciliacion_erp) ? detalle.conciliacion_erp : null;
    if (!conc || !conc.asientos || !conc.asientos.length) {
      mensajeAsientos('No se pudo cargar el detalle de asientos (' + error.message + ').', 'error');
      return;
    }
    A3V2.asientos = conc.asientos.map(function (a) {
      return { id: a.id, fecha: a.fecha, cuenta: a.cuenta, descripcion: a.descripcion,
               partida: a.partida, tipo: 'Cargo', debito: a.debito, haber: 0 };
    });
    A3V2.cuadre = null;
    pintarAsientos({ proyecto: { id: pid, nombre: detalle.nombre }, asientos: A3V2.asientos,
                     cuadre: null, modo: conc.modo, generado: conc.generado });
    mensajeAsientos('Rutas A3 v2 no activas en este servidor: se muestran los '
      + 'cargos disponibles (sin contrapartidas ni cuadre).', 'neutro');
  }
  function cargarAsientos(pid) {
    if (!pid) { return; }
    if (!servidorV2Activo()) {
      respaldoAsientos(pid, new Error('las rutas A3 v2 no están activas'));
      return;
    }
    mensajeAsientos('Cargando detalle de asientos…', 'neutro');
    api('/api/rentabilidad/' + encodeURIComponent(pid) + '/asientos').then(function (d) {
      pintarAsientos(d);
      mensajeAsientos('', 'neutro');
    }).catch(function (e) {
      respaldoAsientos(pid, e);
    });
  }
  function sincronizarSeleccion() {
    var st = estado();
    var pid = st.sel || (st.detalle && st.detalle.id);
    if (!pid || A3V2.ultimo === pid) { return; }
    A3V2.ultimo = pid;
    cargarAsientos(pid);
  }

  /* --------------------------------- eventos -------------------------------- */
  function conectar() {
    var guardar = $('a3-b-guardar-umbrales');
    if (guardar) { guardar.addEventListener('click', function () { guardarUmbrales(false); }); }
    var restablecer = $('a3-b-restablecer-umbrales');
    if (restablecer) { restablecer.addEventListener('click', function () { guardarUmbrales(true); }); }
    ['a3-umbral-verde', 'a3-umbral-rojo'].forEach(function (id) {
      var campo = $(id);
      if (!campo) { return; }
      campo.addEventListener('input', function () {
        var u = leerFormulario();
        if (u) { A3V2.umbrales = u; pintarPreview(); }
      });
    });
    var expTcoCsv = $('a3-b-exp-tco-csv');
    if (expTcoCsv) {
      expTcoCsv.addEventListener('click', function () {
        var st = estado();
        var pid = st.sel || '';
        exportarConRespaldo('/api/rentabilidad/tco/export?formato=csv'
          + (pid ? '&proyecto=' + encodeURIComponent(pid) : ''),
          'a3_tco_' + (pid || 'portafolio') + '.csv',
          function () { return fallbackTco(pid, 'csv'); })
          .then(function (n) { toast('TCO descargado: ' + n); })
          .catch(function (e) { toast('No se pudo exportar el TCO: ' + e.message, 'error'); });
      });
    }
    var expTcoJson = $('a3-b-exp-tco-json');
    if (expTcoJson) {
      expTcoJson.addEventListener('click', function () {
        var st = estado();
        var pid = st.sel || '';
        exportarConRespaldo('/api/rentabilidad/tco/export?formato=json'
          + (pid ? '&proyecto=' + encodeURIComponent(pid) : ''),
          'a3_tco_' + (pid || 'portafolio') + '.json',
          function () { return fallbackTco(pid, 'json'); })
          .then(function (n) { toast('TCO descargado: ' + n); })
          .catch(function (e) { toast('No se pudo exportar el TCO: ' + e.message, 'error'); });
      });
    }
    var expErpCsv = $('a3-b-exp-erp-csv');
    if (expErpCsv) {
      expErpCsv.addEventListener('click', function () {
        var st = estado();
        var pid = st.sel || '';
        exportarConRespaldo('/api/rentabilidad/conciliacion/export?formato=csv'
          + (pid ? '&proyecto=' + encodeURIComponent(pid) : ''),
          'a3_conciliacion_' + (pid || 'portafolio') + '.csv',
          function () { return fallbackConciliacion(pid, 'csv'); })
          .then(function (n) { toast('Conciliación descargada: ' + n); })
          .catch(function (e) { toast('No se pudo exportar la conciliación: ' + e.message, 'error'); });
      });
    }
    var expErpJson = $('a3-b-exp-erp-json');
    if (expErpJson) {
      expErpJson.addEventListener('click', function () {
        var st = estado();
        var pid = st.sel || '';
        exportarConRespaldo('/api/rentabilidad/conciliacion/export?formato=json'
          + (pid ? '&proyecto=' + encodeURIComponent(pid) : ''),
          'a3_conciliacion_' + (pid || 'portafolio') + '.json',
          function () { return fallbackConciliacion(pid, 'json'); })
          .then(function (n) { toast('Conciliación descargada: ' + n); })
          .catch(function (e) { toast('No se pudo exportar la conciliación: ' + e.message, 'error'); });
      });
    }
    var expAsientosCsv = $('a3-b-exp-asientos-csv');
    if (expAsientosCsv) {
      expAsientosCsv.addEventListener('click', function () {
        var st = estado();
        var pid = A3V2.ultimo || st.sel || (st.detalle || {}).id || '';
        exportarConRespaldo('/api/rentabilidad/' + encodeURIComponent(pid)
          + '/asientos?formato=csv',
          'a3_asientos_' + (pid || 'proyecto') + '.csv',
          function () { return fallbackAsientos('csv'); })
          .then(function (n) { toast('Asientos descargados: ' + n); })
          .catch(function (e) { toast('No se pudo exportar los asientos: ' + e.message, 'error'); });
      });
    }
    var expAsientosJson = $('a3-b-exp-asientos-json');
    if (expAsientosJson) {
      expAsientosJson.addEventListener('click', function () {
        var st = estado();
        var pid = A3V2.ultimo || st.sel || (st.detalle || {}).id || '';
        exportarConRespaldo('/api/rentabilidad/' + encodeURIComponent(pid)
          + '/asientos?formato=json',
          'a3_asientos_' + (pid || 'proyecto') + '.json',
          function () { return fallbackAsientos('json'); })
          .then(function (n) { toast('Asientos descargados: ' + n); })
          .catch(function (e) { toast('No se pudo exportar los asientos: ' + e.message, 'error'); });
      });
    }
    var selector = $('a3-sel-proyecto');
    if (selector) {
      selector.addEventListener('change', function () {
        // El asset A3 v1 recarga el detalle; se sincroniza tras su respuesta.
        setTimeout(sincronizarSeleccion, 700);
      });
    }
    var nombreDetalle = $('a3-detalle-nombre');
    if (nombreDetalle && window.MutationObserver) {
      var observador = new MutationObserver(function () { sincronizarSeleccion(); });
      observador.observe(nombreDetalle, { childList: true, characterData: true, subtree: true });
    }
  }

  function iniciar() {
    if (!$('a3-card-umbrales')) { return; }
    conectar();
    cargarUmbrales();
    setTimeout(sincronizarSeleccion, 1500);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  window.A3V2Finanzas = {
    estado: A3V2,
    cargarUmbrales: cargarUmbrales,
    cargarAsientos: cargarAsientos,
    guardarUmbrales: guardarUmbrales
  };
})();
