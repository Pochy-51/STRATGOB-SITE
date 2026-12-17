/* Sincronización programada y mapeo — V6.1 Fase 3. */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  function esc(v) { return window.esc(v); }
  var estado = {perfiles: [], staging: {}, editando: null};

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
        return {estado: r.status, datos: d};
      });
    });
  }

  function aviso(texto, error) {
    var caja = $('#sy-aviso');
    caja.textContent = texto || '';
    caja.className = 'asi-aviso' + (error ? ' error' : '') + (texto ? '' : ' asi-oculto');
  }

  function cargar() {
    api('/api/admin/sincronizacion').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=admin_sincronizacion.html'; return; }
      if (r.estado === 403) { aviso('Esta sección requiere un perfil administrador.', true); return; }
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo cargar.', true); return; }
      estado.perfiles = (r.datos.estado && r.datos.estado.perfiles) || [];
      estado.staging = (r.datos.estado && r.datos.estado.staging) || {};
      var b = $('#sy-badge');
      b.textContent = estado.perfiles.length + ' perfil(es) · ' +
        (r.datos.estado.programador ? 'programador activo' : 'programador inactivo');
      b.className = 'asi-badge verde';
      pintarPerfiles();
      pintarStaging();
      ['#sy-perfiles', '#sy-staging'].forEach(function (sel) {
        var nodo = document.querySelector(sel);
        if (nodo) { nodo.setAttribute('aria-busy', 'false'); }
      });
      var contador = $('#sy-perfiles-contador');
      if (contador) { contador.textContent = estado.perfiles.length + ' perfil(es)'; }
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function cargandoBoton(boton, texto) {
    if (!boton) { return; }
    if (window.UIA) { window.UIA.marcarCargando(boton, texto); } else { boton.disabled = true; }
  }
  function liberarBoton(boton) {
    if (!boton) { return; }
    if (window.UIA) { window.UIA.liberarBoton(boton); } else { boton.disabled = false; }
  }

  function mapeoTexto() {
    var texto = $('#sy-mapeo').value.trim();
    try {
      var m = JSON.parse(texto);
      if (!m || typeof m !== 'object' || Array.isArray(m) || !Object.keys(m).length) {
        throw new Error('El mapeo debe ser un objeto no vacío.');
      }
      return m;
    } catch (e) {
      aviso('Mapeo inválido: ' + e.message, true);
      return null;
    }
  }

  function datosFormulario() {
    var mapeo = mapeoTexto();
    if (!mapeo) return null;
    var datos = {
      conector: $('#sy-conector').value,
      nombre: $('#sy-nombre').value.trim(),
      intervalo_min: Number($('#sy-intervalo').value),
      destino: $('#sy-destino').value.trim() || 'staging',
      habilitado: $('#sy-habilitado').checked,
      mapeo: mapeo
    };
    if (estado.editando) datos.id = estado.editando;
    return datos;
  }

  function previsualizar() {
    var datos = datosFormulario();
    if (!datos) return;
    var boton = $('#sy-previsualizar');
    cargandoBoton(boton, 'Leyendo…');
    aviso('Leyendo muestra de ' + datos.conector + '…', false);
    api('/api/admin/sincronizacion/previsualizar', {
      method: 'POST', body: {conector: datos.conector, mapeo: datos.mapeo}
    }).then(function (r) {
      liberarBoton(boton);
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo previsualizar.', true); return; }
      aviso('Vista previa: ' + (r.datos.total || 0) + ' registro(s).', false);
      var filas = r.datos.registros || [];
      var html = filas.map(function (reg) {
        return '<tr><td><code>' + esc(JSON.stringify(reg.origen).slice(0, 260)) + '</code></td>' +
          '<td><code>' + esc(JSON.stringify(reg.mapeado).slice(0, 260)) + '</code></td></tr>';
      }).join('');
      $('#sy-preview tbody').innerHTML = html ||
        '<tr><td colspan="2"><div class="uia-vacio"><div class="uia-vacio-titulo">La fuente no devolvió registros</div>' +
        '<div class="uia-vacio-detalle">Revise las credenciales del conector y el mapeo. No se escribió nada en el núcleo.</div></div></td></tr>';
    }).catch(function () {
      liberarBoton(boton);
      aviso('No se pudo contactar al servidor.', true);
    });
  }

  function guardar() {
    var datos = datosFormulario();
    if (!datos) return;
    if (!datos.nombre) { aviso('Indique el nombre del perfil.', true); return; }
    var boton = $('#sy-guardar');
    cargandoBoton(boton, 'Guardando…');
    api('/api/admin/sincronizacion/perfiles', {method: 'POST', body: datos})
      .then(function (r) {
        liberarBoton(boton);
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo guardar.', true); return; }
        aviso('Perfil guardado: ' + r.datos.perfil.id, false);
        limpiar();
        cargar();
      }).catch(function () {
        liberarBoton(boton);
        aviso('No se pudo contactar al servidor.', true);
      });
  }

  function ejecutar(id, boton) {
    cargandoBoton(boton, 'Sincronizando…');
    aviso('Ejecutando sincronización…', false);
    api('/api/admin/sincronizacion/perfiles/' + encodeURIComponent(id) + '/ejecutar',
        {method: 'POST', body: {}})
      .then(function (r) {
        liberarBoton(boton);
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo ejecutar.', true); return; }
        aviso('Sincronizado: ' + r.datos.total + ' registro(s).', false);
        cargar();
      }).catch(function () {
        liberarBoton(boton);
        aviso('No se pudo contactar al servidor.', true);
      });
  }

  function borrar(id) {
    if (!window.confirm('¿Eliminar el perfil de sincronización ' + id + '? ' +
        'Las corridas ya guardadas en staging no se borran.')) {
      return;
    }
    api('/api/admin/sincronizacion/perfiles/' + encodeURIComponent(id), {method: 'DELETE'})
      .then(function (r) {
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo eliminar.', true); return; }
        aviso('Perfil eliminado: ' + id, false);
        cargar();
      }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function limpiar() {
    estado.editando = null;
    $('#sy-nombre').value = '';
    $('#sy-intervalo').value = 60;
    $('#sy-destino').value = 'staging';
    $('#sy-habilitado').checked = true;
    $('#sy-preview tbody').innerHTML = '<tr><td colspan="2"><div class="uia-vacio">' +
      '<div class="uia-vacio-icono" aria-hidden="true">◇</div>' +
      '<div class="uia-vacio-titulo">Sin previsualizar</div>' +
      '<div class="uia-vacio-detalle">Pulse «Vista previa» para leer una muestra de la fuente.</div></div></td></tr>';
  }

  function editar(id) {
    var p = null;
    estado.perfiles.forEach(function (x) { if (x.id === id) p = x; });
    if (!p) return;
    estado.editando = id;
    $('#sy-nombre').value = p.nombre || '';
    $('#sy-conector').value = p.conector || 'jira';
    $('#sy-intervalo').value = p.intervalo_min || 60;
    $('#sy-destino').value = p.destino || 'staging';
    $('#sy-habilitado').checked = p.habilitado !== false;
    $('#sy-mapeo').value = JSON.stringify(p.mapeo || {}, null, 2);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function pintarPerfiles() {
    if (!estado.perfiles.length) {
      $('#sy-perfiles').innerHTML = '<div class="uia-vacio">' +
        '<div class="uia-vacio-icono" aria-hidden="true">⇄</div>' +
        '<div class="uia-vacio-titulo">Sin perfiles de sincronización</div>' +
        '<div class="uia-vacio-detalle">Cree el primer perfil con el formulario: nombre, conector, mapeo JSON e intervalo. ' +
        'No se escribirá nada en el núcleo hasta que usted lo decida.</div></div>';
      return;
    }
    $('#sy-perfiles').innerHTML = estado.perfiles.map(function (p) {
      var color = p.estado === 'ok' ? 'verde' : (p.estado === 'error' ? 'ambar' : 'ambar');
      return '<article class="sy-perfil">' +
        '<h4>' + esc(p.nombre) + ' <span class="asi-badge ' + color + '">' + esc(p.estado || 'nunca') + '</span></h4>' +
        '<div class="sy-meta">' + esc(p.id) + ' · ' + esc(p.conector) + ' · cada ' + esc(p.intervalo_min) +
        ' min · ' + (p.registros || 0) + ' registros · ' + esc(p.ultima_corrida || 'sin corrida') + '</div>' +
        (p.error ? '<div class="sy-nota" style="color:#991b1b">' + esc(p.error) + '</div>' : '') +
        '<div class="sy-acciones">' +
        '<button class="sy-btn primary" data-ejecutar="' + esc(p.id) + '">Sincronizar ahora</button>' +
        '<button class="sy-btn" data-editar="' + esc(p.id) + '">Editar</button>' +
        '<button class="sy-btn danger" data-borrar="' + esc(p.id) + '">Eliminar</button>' +
        '</div></article>';
    }).join('');
  }

  function pintarStaging() {
    var claves = Object.keys(estado.staging || {});
    if (!claves.length) {
      $('#sy-staging').innerHTML = '<div class="uia-vacio">' +
        '<div class="uia-vacio-icono" aria-hidden="true">◇</div>' +
        '<div class="uia-vacio-titulo">Sin ejecuciones todavía</div>' +
        '<div class="uia-vacio-detalle">Cuando un perfil se ejecute, aquí verá el recuento de registros leídos.</div></div>';
      return;
    }
    var html = claves.map(function (id) {
      var s = estado.staging[id] || {};
      var p = estado.perfiles.filter(function (x) { return x.id === id; })[0] || {};
      return '<div class="sy-nota"><strong>' + esc(p.nombre || id) + '</strong> · ' +
        esc(s.momento || '') + ' · ' + (s.total || 0) + ' registro(s)</div>';
    }).join('');
    $('#sy-staging').innerHTML = html;
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('#sy-previsualizar').addEventListener('click', previsualizar);
    $('#sy-guardar').addEventListener('click', guardar);
    $('#sy-limpiar').addEventListener('click', limpiar);
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-ejecutar],button[data-editar],button[data-borrar]');
      if (!b) return;
      if (b.hasAttribute('data-ejecutar')) ejecutar(b.getAttribute('data-ejecutar'), b);
      else if (b.hasAttribute('data-editar')) editar(b.getAttribute('data-editar'));
      else borrar(b.getAttribute('data-borrar'));
    });
    cargar();
  });
})();
