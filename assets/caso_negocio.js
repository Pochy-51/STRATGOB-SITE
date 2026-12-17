/* Casos de negocio — V6.1. Las fórmulas se ejecutan en el servidor. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var estado = { caso: null, calculado: null };

  function api(ruta, opciones) {
    var cfg = Object.assign({ credentials: 'same-origin', headers: {} }, opciones || {});
    if (cfg.body && !(cfg.body instanceof FormData)) {
      cfg.headers['Content-Type'] = 'application/json';
      cfg.body = JSON.stringify(cfg.body);
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { estado: r.status, datos: d };
      });
    });
  }

  function num(id) { var n = parseFloat($(id).value); return isNaN(n) ? 0 : n; }
  function texto(id) { return ($(id).value || '').trim(); }
  function fmt(n, d) {
    if (n === null || n === undefined || n === '') return '—';
    return Number(n).toLocaleString('es-DO', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
  }
  function pct(n) { return n === null || n === undefined ? '—' : fmt(n * 100, 2) + '%'; }
  function msg(id, tipo, texto) { var c = $(id); c.className = 'cn-msg ' + tipo; c.textContent = texto; }
  function limpiarMsg(id) { var c = $(id); c.className = 'cn-msg'; c.textContent = ''; }
  function cargando(on, boton) {
    var kpis = $('cn-kpis');
    if (kpis) kpis.setAttribute('aria-busy', on ? 'true' : 'false');
    if (boton) {
      boton.disabled = !!on;
      boton.setAttribute('aria-busy', on ? 'true' : 'false');
      boton.classList.toggle('fin-busy', !!on);
    }
  }
  function vacio() {
    var k = $('cn-kpis');
    if (k) k.innerHTML = '<div class="fin-vacio" style="grid-column:1/-1"><span class="fin-vacio-icono" aria-hidden="true">◇</span>' +
      '<b>Sin cálculo aún</b><span>Complete los supuestos y use «Calcular y previsualizar» para ver VAN, TIR y payback.</span></div>';
    var p = $('cn-proyeccion');
    if (p) p.innerHTML = '<div class="fin-vacio"><b>Sin proyección</b><span>La proyección anual aparece después de calcular el caso.</span></div>';
    var d = $('cn-decision');
    if (d) d.textContent = '';
  }

  function leerFormulario() {
    return {
      codigo: texto('cn-codigo').toUpperCase(),
      nombre: texto('cn-nombre'),
      proyecto: texto('cn-proyecto'),
      unidad: texto('cn-unidad'),
      patrocinador: texto('cn-patrocinador'),
      dominio: texto('cn-dominio'),
      tipo: texto('cn-tipo'),
      categoria: $('cn-categoria').value,
      supuestos: {
        inversion_inicial: num('cn-inversion'),
        beneficio_anual_base: num('cn-beneficio'),
        costo_operativo_anual: num('cn-costo'),
        crecimiento_beneficios: num('cn-crec-b'),
        crecimiento_costos: num('cn-crec-c'),
        tasa_descuento: num('cn-tasa'),
        anio_inicio: num('cn-anio'),
        horizonte: num('cn-horizonte')
      }
    };
  }

  function llenarFormulario(c) {
    estado.caso = c;
    $('cn-codigo').value = c.codigo || '';
    $('cn-nombre').value = c.nombre || '';
    $('cn-proyecto').value = c.proyecto || '';
    $('cn-unidad').value = c.unidad || '';
    $('cn-patrocinador').value = c.patrocinador || '';
    $('cn-dominio').value = c.dominio || '';
    $('cn-tipo').value = c.tipo || '';
    $('cn-categoria').value = c.categoria || 'Run';
    var s = c.supuestos || {};
    $('cn-inversion').value = s.inversion_inicial != null ? s.inversion_inicial : 0;
    $('cn-beneficio').value = s.beneficio_anual_base != null ? s.beneficio_anual_base : 0;
    $('cn-costo').value = s.costo_operativo_anual != null ? s.costo_operativo_anual : 0;
    $('cn-crec-b').value = s.crecimiento_beneficios != null ? s.crecimiento_beneficios : 0;
    $('cn-crec-c').value = s.crecimiento_costos != null ? s.crecimiento_costos : 0;
    $('cn-tasa').value = s.tasa_descuento != null ? s.tasa_descuento : 0.12;
    $('cn-anio').value = s.anio_inicio != null ? s.anio_inicio : 2027;
    $('cn-horizonte').value = s.horizonte != null ? s.horizonte : 5;
    if (c.indicadores) pintar(c);
  }

  function pintar(c) {
    var i = c.indicadores || {};
    $('cn-kpis').innerHTML =
      '<div class="cn-kpi"><div class="v">' + fmt(i.van, 2) + '</div><div class="l">VAN</div></div>' +
      '<div class="cn-kpi"><div class="v">' + pct(i.tir) + '</div><div class="l">TIR</div></div>' +
      '<div class="cn-kpi"><div class="v">' + (i.payback == null ? '—' : fmt(i.payback, 2)) + '</div><div class="l">Payback (meses)</div></div>' +
      '<div class="cn-kpi"><div class="v">' + pct(i.roi) + '</div><div class="l">ROI</div></div>' +
      '<div class="cn-kpi"><div class="v">' + fmt(i.relacion_beneficio_costo, 2) + '</div><div class="l">Beneficio / costo</div></div>' +
      '<div class="cn-kpi"><div class="v">' + fmt(i.beneficio_neto, 2) + '</div><div class="l">Beneficio neto</div></div>';
    $('cn-decision').textContent = i.decision ? 'Decisión sugerida: ' + i.decision : '';
    var filas = c.proyeccion || [];
    var html = '<table class="cn-tabla"><thead><tr><th scope="col">Concepto</th>';
    if (filas[0] && filas[0].valores) filas[0].valores.forEach(function () { html += '<th scope="col">Año</th>'; });
    html += '</tr></thead><tbody>';
    filas.forEach(function (f) {
      html += '<tr><td>' + f.concepto + '</td>';
      (f.valores || []).forEach(function (v) { html += '<td>' + (typeof v === 'number' ? fmt(v, 2) : v) + '</td>'; });
      html += '</tr>';
    });
    html += '</tbody></table>';
    $('cn-proyeccion').innerHTML = html;
  }

  function calcular() {
    limpiarMsg('cn-msg');
    var payload = leerFormulario();
    if (!payload.codigo) { msg('cn-msg', 'err', 'Indique el código del caso.'); return; }
    var boton = $('cn-calcular');
    cargando(true, boton);
    api('/api/casos-negocio/calcular', { method: 'POST', body: payload }).then(function (r) {
      cargando(false, boton);
      if (!r.datos.ok) { msg('cn-msg', 'err', r.datos.error || 'No se pudo calcular.'); return; }
      estado.calculado = r.datos.caso;
      pintar(r.datos.caso);
      msg('cn-msg', 'info', 'Cálculo actualizado. Guarde el caso para persistirlo.');
    }).catch(function () { cargando(false, boton); msg('cn-msg', 'err', 'No se pudo contactar al servidor.'); });
  }

  function guardar() {
    limpiarMsg('cn-msg');
    var payload = leerFormulario();
    if (!payload.codigo) { msg('cn-msg', 'err', 'Indique el código del caso.'); return; }
    api('/api/casos-negocio', { method: 'POST', body: payload }).then(function (r) {
      if (!r.datos.ok) { msg('cn-msg', 'err', r.datos.error || 'No se pudo guardar.'); return; }
      estado.calculado = r.datos.caso;
      pintar(r.datos.caso);
      msg('cn-msg', 'ok', 'Caso guardado y recalculado.');
      cargarLista();
    }).catch(function () { msg('cn-msg', 'err', 'No se pudo contactar al servidor.'); });
  }

  function cargarLista() {
    api('/api/casos-negocio').then(function (r) {
      var casos = (r.datos.casos || []);
      if (!casos.length) {
        $('cn-lista').innerHTML = '<div class="fin-vacio"><span class="fin-vacio-icono" aria-hidden="true">◇</span>' +
          '<b>Sin casos guardados</b><span>Calcule un caso y use «Guardar caso» para que aparezca aquí.</span></div>';
        return;
      }
      $('cn-lista').innerHTML = casos.map(function (c) {
        return '<button data-codigo="' + c.codigo + '"><b>' + c.codigo + ' · ' + (c.nombre || '') + '</b>' +
          '<small>' + (c.proyecto || 'Sin proyecto') + ' · VAN ' + fmt(c.indicadores && c.indicadores.van, 2) +
          ' · ' + (c.indicadores && c.indicadores.decision || '') + '</small></button>';
      }).join('');
      Array.prototype.forEach.call($('cn-lista').querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () { abrir(b.getAttribute('data-codigo')); });
      });
    });
  }

  function abrir(codigo) {
    api('/api/casos-negocio/' + encodeURIComponent(codigo)).then(function (r) {
      if (!r.datos.ok) { msg('cn-msg', 'err', r.datos.error || 'No encontrado.'); return; }
      llenarFormulario(r.datos.caso);
      msg('cn-msg', 'info', 'Caso cargado. Puede editar los supuestos y recalcular.');
    });
  }

  function nuevo() {
    estado.caso = null; estado.calculado = null;
    ['cn-codigo','cn-nombre','cn-proyecto','cn-unidad','cn-patrocinador','cn-dominio','cn-tipo'].forEach(function (id) { $(id).value = ''; });
    $('cn-inversion').value = 35000000; $('cn-beneficio').value = 14000000; $('cn-costo').value = 2500000;
    $('cn-crec-b').value = 0.04; $('cn-crec-c').value = 0.03; $('cn-tasa').value = 0.12;
    $('cn-anio').value = 2027; $('cn-horizonte').value = 5;
    $('cn-kpis').innerHTML = ''; $('cn-proyeccion').innerHTML = ''; $('cn-decision').textContent = '';
    limpiarMsg('cn-msg');
  }

  function importar() {
    var archivo = $('cn-archivo').files[0];
    if (!archivo) { msg('cn-import-msg', 'err', 'Seleccione un archivo.'); return; }
    var fd = new FormData();
    fd.append('archivo', archivo);
    fd.append('confirmar', $('cn-confirmar').checked ? '1' : '0');
    api('/api/casos-negocio/importar', { method: 'POST', body: fd }).then(function (r) {
      var d = r.datos || {};
      if (!d.ok) { msg('cn-import-msg', 'err', d.error || 'No se pudo importar.'); return; }
      var resumen = 'Casos leídos: ' + (d.casos || []).length + '. Guardados: ' + (d.guardados || []).length + '.';
      if (d.errores && d.errores.length) resumen += ' Errores: ' + d.errores.slice(0, 5).join(' | ');
      msg('cn-import-msg', d.errores && d.errores.length ? 'info' : 'ok', resumen);
      if ((d.casos || []).length) { llenarFormulario(d.casos[0]); pintar(d.casos[0]); }
      if (d.confirmado) cargarLista();
    }).catch(function () { msg('cn-import-msg', 'err', 'No se pudo contactar al servidor.'); });
  }

  $('cn-calcular').addEventListener('click', calcular);
  $('cn-guardar').addEventListener('click', guardar);
  $('cn-nuevo').addEventListener('click', nuevo);
  $('cn-importar').addEventListener('click', importar);
  cargarLista();
  vacio();
})();
