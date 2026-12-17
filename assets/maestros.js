/* Maestros y catálogos — CRUD declarativo V6.1 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var estado = { catalogo: null, recurso: null, campos: [], pk: [], filas: [], seleccion: null };

  function api(ruta, opciones) {
    var cfg = Object.assign({ credentials: 'same-origin', headers: {} }, opciones || {});
    if (cfg.body && typeof FormData !== 'undefined' && cfg.body instanceof FormData) {
      /* multipart */
    } else if (cfg.body && typeof cfg.body !== 'string') {
      cfg.headers['Content-Type'] = 'application/json';
      cfg.body = JSON.stringify(cfg.body);
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { estado: r.status, datos: d };
      });
    });
  }

  function msg(tipo, texto) {
    var c = $('mz-msg'); c.className = 'mz-msg ' + tipo; c.textContent = texto || '';
  }
  function limpiarMsg() { msg('', ''); }
  function esc(v) { return window.esc(v); }

  function cargarCatalogo() {
    api('/api/maestros').then(function (r) {
      if (!r.datos.ok) { $('mz-recursos').innerHTML = '<p class="mz-aviso">' + esc(r.datos.error || 'No se pudo cargar.') + '</p>'; return; }
      estado.catalogo = r.datos.recursos || [];
      var grupo = '', html = '';
      estado.catalogo.forEach(function (rec) {
        if (rec.grupo !== grupo) {
          grupo = rec.grupo;
          html += '<div class="mz-grupo">' + esc(grupo) + '</div>';
        }
        html += '<button class="mz-recurso" data-recurso="' + rec.id + '">' + esc(rec.titulo) + '</button>';
      });
      $('mz-recursos').innerHTML = html;
      Array.prototype.forEach.call(document.querySelectorAll('.mz-recurso'), function (b) {
        b.addEventListener('click', function () { seleccionar(b.getAttribute('data-recurso')); });
      });
      if (estado.catalogo.length) {
        var pedido = '';
        try { pedido = new URLSearchParams(location.search).get('recurso') || ''; } catch (e) {}
        var inicial = estado.catalogo.filter(function (x) { return x.id === pedido; })[0] || estado.catalogo[0];
        seleccionar(inicial.id);
      }
      verificarMapeo();
    });
  }

  function verificarMapeo() {
    api('/api/maestros/esquema').then(function (r) {
      var el = $('mz-mapeo');
      if (!el) return;
      if (r.datos.ok) { el.className = 'ok'; el.textContent = 'Mapeo verificado · ' + (r.datos.recursos || []).length + ' recursos'; }
      else { el.className = 'err'; el.textContent = 'Mapeo con errores · ' + ((r.datos.errores || [])[0] || ''); }
    }).catch(function () { var el = $('mz-mapeo'); if (el) { el.className = 'err'; el.textContent = 'Mapeo no verificable'; } });
  }

  function seleccionar(recurso) {
    estado.recurso = recurso;
    estado.seleccion = null;
    Array.prototype.forEach.call(document.querySelectorAll('.mz-recurso'), function (b) {
      b.classList.toggle('activo', b.getAttribute('data-recurso') === recurso);
    });
    api('/api/maestros/' + encodeURIComponent(recurso)).then(function (r) {
      if (!r.datos.ok) { msg('err', r.datos.error || 'No se pudo cargar.'); return; }
      estado.campos = r.datos.campos || [];
      estado.pk = (estado.catalogo.filter(function (x) { return x.id === recurso; })[0] || {}).pk || [];
      estado.filas = r.datos.filas || [];
      $('mz-titulo').textContent = (estado.catalogo.filter(function (x) { return x.id === recurso; })[0] || {}).titulo || recurso;
      pintarTabla();
      pintarFormulario();
      limpiarMsg();
    });
  }

  function pintarTabla() {
    var cols = estado.campos.map(function (c) { return c.label; });
    var html = '<table class="mz-tabla"><thead><tr>';
    cols.forEach(function (c) { html += '<th>' + esc(c) + '</th>'; });
    html += '</tr></thead><tbody>';
    estado.filas.forEach(function (fila, idx) {
      html += '<tr data-idx="' + idx + '">';
      estado.campos.forEach(function (c) {
        var v = fila[c.name];
        if (c.type === 'bool') v = v ? 'Sí' : 'No';
        html += '<td>' + esc(v) + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
    if (!estado.filas.length) html = '<p class="mz-aviso">Sin registros.</p>';
    $('mz-tabla').innerHTML = html;
    Array.prototype.forEach.call($('mz-tabla').querySelectorAll('tr[data-idx]'), function (tr) {
      tr.addEventListener('click', function () {
        estado.seleccion = estado.filas[parseInt(tr.getAttribute('data-idx'), 10)];
        llenarFormulario(estado.seleccion);
        msg('info', 'Registro seleccionado. Edite y guarde.');
      });
    });
  }

  function pintarFormulario() {
    var html = '';
    estado.campos.forEach(function (c) {
      var clase = c.type === 'textarea' ? ' mz-campo ancho' : ' mz-campo';
      html += '<div class="' + clase + '"><label for="mz-campo-' + c.name + '">' + esc(c.label) + (c.required ? ' *' : '') + '</label>';
      if (c.type === 'bool') {
        html += '<select id="mz-campo-' + c.name + '"><option value="false">No</option><option value="true">Sí</option></select>';
      } else if (c.type === 'select') {
        html += '<select id="mz-campo-' + c.name + '"><option value="">Seleccione…</option>';
        (c.opciones || []).forEach(function (o) {
          html += '<option value="' + esc(o.valor) + '">' + esc(o.etiqueta) + '</option>';
        });
        html += '</select>';
      } else if (c.type === 'textarea') {
        html += '<textarea id="mz-campo-' + c.name + '"></textarea>';
      } else if (c.type === 'date') {
        html += '<input id="mz-campo-' + c.name + '" type="date">';
      } else if (c.type === 'number') {
        html += '<input id="mz-campo-' + c.name + '" type="number" step="any">';
      } else {
        html += '<input id="mz-campo-' + c.name + '" type="text">';
      }
      html += '</div>';
    });
    $('mz-form').innerHTML = html;
  }

  function llenarFormulario(fila) {
    estado.campos.forEach(function (c) {
      var el = $('mz-campo-' + c.name);
      if (!el) return;
      if (c.type === 'bool') el.value = fila[c.name] ? 'true' : 'false';
      else el.value = fila[c.name] == null ? '' : fila[c.name];
    });
  }

  function leerFormulario() {
    var out = {};
    estado.campos.forEach(function (c) {
      var el = $('mz-campo-' + c.name);
      if (!el) return;
      if (c.type === 'bool') out[c.name] = el.value === 'true';
      else out[c.name] = el.value;
    });
    return out;
  }

  function limpiarFormulario() {
    estado.seleccion = null;
    estado.campos.forEach(function (c) {
      var el = $('mz-campo-' + c.name);
      if (!el) return;
      if (c.type === 'bool') el.value = 'false';
      else el.value = '';
    });
    limpiarMsg();
  }

  function guardar() {
    if (!estado.recurso) { msg('err', 'Seleccione un recurso.'); return; }
    var datos = leerFormulario();
    api('/api/maestros/' + encodeURIComponent(estado.recurso), { method: 'POST', body: datos }).then(function (r) {
      if (!r.datos.ok) { msg('err', r.datos.error || 'No se pudo guardar.'); return; }
      msg('ok', 'Registro guardado.');
      seleccionar(estado.recurso);
    }).catch(function () { msg('err', 'No se pudo contactar al servidor.'); });
  }

  function eliminar() {
    if (!estado.recurso || !estado.seleccion) { msg('err', 'Seleccione un registro.'); return; }
    if (!confirm('¿Eliminar el registro seleccionado?')) return;
    var claves = {};
    estado.pk.forEach(function (k) { claves[k] = estado.seleccion[k]; });
    api('/api/maestros/' + encodeURIComponent(estado.recurso), { method: 'DELETE', body: claves }).then(function (r) {
      if (!r.datos.ok) { msg('err', r.datos.error || 'No se pudo eliminar.'); return; }
      msg('ok', 'Registro eliminado.');
      seleccionar(estado.recurso);
    }).catch(function () { msg('err', 'No se pudo contactar al servidor.'); });
  }

  $('mz-guardar').addEventListener('click', guardar);
  $('mz-nuevo').addEventListener('click', limpiarFormulario);
  $('mz-limpiar').addEventListener('click', limpiarFormulario);
  $('mz-eliminar').addEventListener('click', eliminar);
  cargarCatalogo();
})();
