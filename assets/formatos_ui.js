/* Catálogo de formatos F01–F20 agrupado por uso.
   Consume /api/formatos/catalogo-integrado y enlaza cada formato con su
   interfaz propia (motor de formatos o pantalla dedicada). */
(function () {
  'use strict';
  var grupos = [];
  var contenedor = document.getElementById('fm-grupos');
  var contador = document.getElementById('fm-cnt');
  var error = document.getElementById('fm-error');
  var buscador = document.getElementById('fm-q');

  function esc(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fallo(mensaje) {
    if (error) { error.style.display = 'block'; error.textContent = mensaje; }
    if (contenedor) { contenedor.innerHTML = ''; }
    if (contador) { contador.textContent = 'Sin datos'; }
  }

  function chips(f) {
    var html = '';
    (f.generan || []).slice(0, 3).forEach(function (p) {
      html += '<span class="fm-chip gen" title="Proceso que genera el formato">' + esc(p) + ' genera</span>';
    });
    (f.valida || []).slice(0, 2).forEach(function (p) {
      html += '<span class="fm-chip val" title="Proceso que lo aprueba o comprueba">' + esc(p) + ' valida</span>';
    });
    (f.consumen || []).slice(0, 3).forEach(function (p) {
      html += '<span class="fm-chip con" title="Proceso que lo usa como entrada">' + esc(p) + '</span>';
    });
    if (f.compuerta) {
      html += '<span class="fm-chip gate" title="Compuerta donde se exige">' + esc(f.compuerta) + '</span>';
    }
    return html;
  }

  function tarjeta(f) {
    var enlace = f.interfaz_ruta || ('/formato/' + f.codigo);
    var alterna = f.interfaz_alterna
      ? '<span class="alt">también: <a href="' + esc(f.interfaz_alterna) + '">' + esc(f.interfaz_alterna) + '</a></span>'
      : '';
    return '<article class="fm-card" data-texto="' +
      esc((f.codigo + ' ' + f.nombre + ' ' + (f.proposito || '') + ' ' +
        (f.generan || []).join(' ') + ' ' + (f.consumen || []).join(' ')).toLowerCase()) + '">' +
      '<div class="cod">' + esc(f.codigo) + '</div>' +
      '<div class="nom">' + esc(f.nombre) + '</div>' +
      '<div class="pro">' + esc(f.proposito) + '</div>' +
      '<div class="fm-chips">' + chips(f) + '</div>' +
      '<div class="fm-foot"><a href="' + esc(enlace) + '">Abrir formato →</a>' + alterna + '</div>' +
      '</article>';
  }

  function pintar() {
    if (!contenedor) { return; }
    var filtro = (buscador && buscador.value ? buscador.value : '').trim().toLowerCase();
    var total = 0;
    var html = '';
    grupos.forEach(function (grupo) {
      var visibles = (grupo.formatos || []).filter(function (f) {
        if (!filtro) { return true; }
        var texto = (f.codigo + ' ' + f.nombre + ' ' + (f.proposito || '') + ' ' +
          (f.generan || []).join(' ') + ' ' + (f.valida || []).join(' ') + ' ' +
          (f.consumen || []).join(' ')).toLowerCase();
        return texto.indexOf(filtro) >= 0;
      });
      if (!visibles.length) { return; }
      total += visibles.length;
      html += '<section class="fm-uso"><h2>' + esc(grupo.uso) + ' <span class="n">' +
        visibles.length + '</span></h2><div class="desc">' + esc(grupo.descripcion || '') +
        '</div><div class="fm-grid">' + visibles.map(tarjeta).join('') + '</div></section>';
    });
    if (!total) {
      html = '<div class="fm-vacio">Ningún formato coincide con la búsqueda.</div>';
    }
    contenedor.innerHTML = html;
    if (contador) { contador.textContent = total + ' de 20 formatos'; }
  }

  async function cargar() {
    try {
      var respuesta = await fetch('/api/formatos/catalogo-integrado', { credentials: 'same-origin' });
      if (respuesta.status === 401) { window.location.href = '/login.html'; return; }
      if (!respuesta.ok) { throw new Error('HTTP ' + respuesta.status); }
      var datos = await respuesta.json();
      grupos = datos.grupos || [];
      pintar();
    } catch (e) {
      fallo('No se pudo cargar el catálogo de formatos (' + (e.message || e) + ').');
    }
  }

  if (buscador) { buscador.addEventListener('input', pintar); }
  cargar();
})();
