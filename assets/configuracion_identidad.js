/* Editor único de identidad visual: nombre, logo, logotipo, eslogan,
   textos de acceso y paleta. */
(function () {
  'use strict';
  var CAMPOS = [
    ['nombre', 'cf-id-nombre'], ['logotipo', 'cf-id-logotipo'],
    ['eslogan', 'cf-id-eslogan'], ['login_lead', 'cf-id-lead'],
    ['login_piloto', 'cf-id-piloto']
  ];
  var COLORES = ['primario', 'secundario', 'acento', 'alerta', 'fondo', 'texto', 'muted'];
  var TIPOGRAFIA = [['familia', 'cf-id-tipografia-familia'],
                    ['titulo', 'cf-id-tipografia-titulo'],
                    ['texto', 'cf-id-tipografia-texto'],
                    ['etiqueta', 'cf-id-tipografia-etiqueta']];
  var logo = '';

  function $(id) { return document.getElementById(id); }
  function estado(txt, ok) {
    var el = $('cf-id-estado');
    if (!el) return;
    el.textContent = txt || '';
    el.style.color = ok ? '#166534' : '#b91c1c';
  }
  function pintarPreview(src) {
    var img = $('cf-id-logo-preview');
    if (img) img.src = src || '/assets/marca/isotipo.png';
  }
  function llenar(d) {
    var ident = (d && d.identidad) || {};
    for (var i = 0; i < CAMPOS.length; i++) {
      var el = $(CAMPOS[i][1]);
      if (el) el.value = ident[CAMPOS[i][0]] || '';
    }
    var paleta = ident.paleta || {};
    for (var j = 0; j < COLORES.length; j++) {
      var c = $('cf-id-' + COLORES[j]);
      if (c && paleta[COLORES[j]]) c.value = paleta[COLORES[j]];
    }
    var tip = ident.tipografia || {};
    for (var t = 0; t < TIPOGRAFIA.length; t++) {
      var ti = $(TIPOGRAFIA[t][1]);
      if (ti && tip[TIPOGRAFIA[t][0]] !== undefined) ti.value = tip[TIPOGRAFIA[t][0]];
    }
    logo = ident.logo || '';
    pintarPreview(logo);
  }
  function cargar() {
    fetch('/api/configuracion/identidad', {credentials: 'same-origin'})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.ok) llenar(d); })
      .catch(function () { estado('No se pudo cargar la identidad.', false); });
  }
  function guardar() {
    var datos = {paleta: {}};
    for (var i = 0; i < CAMPOS.length; i++) {
      var el = $(CAMPOS[i][1]);
      datos[CAMPOS[i][0]] = el ? el.value : '';
    }
    for (var j = 0; j < COLORES.length; j++) {
      var c = $('cf-id-' + COLORES[j]);
      if (c) datos.paleta[COLORES[j]] = c.value;
    }
    datos.tipografia = {};
    for (var t = 0; t < TIPOGRAFIA.length; t++) {
      var ti = $(TIPOGRAFIA[t][1]);
      if (ti) datos.tipografia[TIPOGRAFIA[t][0]] = ti.value;
    }
    datos.logo = logo;
    var btn = $('cf-id-guardar');
    if (btn) btn.disabled = true;
    fetch('/api/configuracion/identidad', {
      method: 'POST', credentials: 'same-origin',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(datos)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return {estado: r.status, datos: d};
      });
    }).then(function (res) {
      if (btn) btn.disabled = false;
      if (res.estado !== 200 || !res.datos.ok) {
        estado(res.datos.error || 'No se pudo guardar la identidad.', false);
        return;
      }
      llenar(res.datos);
      if (window.APP_IDENTIDAD_APLICAR) window.APP_IDENTIDAD_APLICAR(res.datos.identidad);
      estado('Identidad guardada y aplicada.', true);
    }).catch(function () {
      if (btn) btn.disabled = false;
      estado('No se pudo contactar al servidor.', false);
    });
  }
  document.addEventListener('DOMContentLoaded', function () {
    cargar();
    var file = $('cf-id-logo-file');
    if (file) file.addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      if (f.size > 2500000) { estado('La imagen supera 2,5 MB.', false); return; }
      var lector = new FileReader();
      lector.onload = function () { logo = String(lector.result || ''); pintarPreview(logo); };
      lector.readAsDataURL(f);
    });
    var quitar = $('cf-id-logo-quitar');
    if (quitar) quitar.addEventListener('click', function () { logo = ''; pintarPreview(''); });
    var btn = $('cf-id-guardar');
    if (btn) btn.addEventListener('click', guardar);
    var reset = $('cf-id-restablecer');
    if (reset) reset.addEventListener('click', cargar);
  });
})();
