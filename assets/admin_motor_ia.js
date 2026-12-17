/* Administración del motor de IA. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  function api(ruta, opciones) {
    var config = opciones || {};
    config.credentials = 'same-origin';
    config.headers = config.headers || {};
    if (config.body && typeof config.body !== 'string') {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(config.body);
    }
    return fetch(ruta, config).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { estado: r.status, datos: d };
      });
    });
  }

  function aviso(texto, tipo) {
    var caja = $('ami-aviso');
    caja.textContent = texto || '';
    caja.className = 'asi-aviso' + (tipo ? ' ' + tipo : '') + (texto ? '' : ' asi-oculto');
  }

  function resultado(texto, tipo) {
    var caja = $('ami-resultado');
    caja.textContent = texto || '';
    caja.className = 'asi-aviso' + (tipo ? ' ' + tipo : '');
    caja.style.display = texto ? 'block' : 'none';
  }

  function datosFormulario() {
    return {
      proveedor: $('ami-proveedor').value,
      url: $('ami-url').value.trim(),
      modelo: $('ami-modelo').value,
      clave: $('ami-clave').value,
      timeout: $('ami-timeout').value,
      temperatura: $('ami-temperatura').value,
      max_tokens: $('ami-max-tokens').value,
      asistente: $('ami-asistente').checked ? '1' : '0'
    };
  }

  function pintarModelos(modelos, actual, mensaje, error) {
    var select = $('ami-modelo');
    var nota = $('ami-modelos-nota');
    select.innerHTML = '';
    var lista = (modelos || []).slice();
    if (actual && lista.indexOf(actual) === -1) lista.unshift(actual);
    if (!lista.length && actual) lista.push(actual);
    if (!lista.length) {
      var vacio = document.createElement('option');
      vacio.value = ''; vacio.textContent = '(sin modelos)';
      select.appendChild(vacio);
    } else {
      lista.forEach(function (m) {
        var opcion = document.createElement('option');
        opcion.value = m; opcion.textContent = m;
        select.appendChild(opcion);
      });
      select.value = actual && lista.indexOf(actual) >= 0 ? actual : lista[0];
    }
    if (nota) {
      nota.textContent = error ? ('No se pudieron listar: ' + error)
        : (mensaje || (lista.length + ' modelo(s) disponible(s).'));
      nota.style.color = error ? '#9a3412' : '';
    }
  }

  function cargarModelos() {
    var datos = datosFormulario();
    var actual = datos.modelo;
    if (datos.proveedor === 'simulado') {
      pintarModelos([], actual, 'Modo simulado: no requiere modelo.', null);
      return Promise.resolve();
    }
    if (!datos.url) {
      pintarModelos([], actual, null, 'indica la URL para listar los modelos');
      return Promise.resolve();
    }
    var nota = $('ami-modelos-nota');
    if (nota) nota.textContent = 'Consultando modelos disponibles…';
    return api('/api/admin/motor-ia/modelos', { method: 'POST', body: datos })
      .then(function (r) {
        var d = r.datos || {};
        if (d.ok) pintarModelos(d.modelos, actual, d.mensaje, null);
        else pintarModelos([], actual, null, d.error || 'error de conexión');
      }).catch(function () {
        pintarModelos([], actual, null, 'no se pudo contactar al servidor');
      });
  }

  function kpi(id, valor) {
    var nodo = $(id);
    if (nodo) { nodo.textContent = valor == null || valor === '' ? '—' : valor; }
  }

  function cargarBoton(boton, texto) {
    if (!boton) { return; }
    if (window.UIA) { window.UIA.marcarCargando(boton, texto); return; }
    boton.disabled = true;
  }
  function liberarBoton(boton) {
    if (!boton) { return; }
    if (window.UIA) { window.UIA.liberarBoton(boton); return; }
    boton.disabled = false;
  }

  function pintar(config, estado) {
    $('ami-proveedor').value = config.proveedor || 'compatible';
    $('ami-url').value = config.url || '';
    $('ami-clave').value = '';
    $('ami-clave-estado').textContent = config.clave_configurada
      ? 'Clave configurada (' + (config.clave_preview || '****') + '). Déjala vacía para conservarla.'
      : 'Sin clave configurada.';
    $('ami-timeout').value = config.timeout || 45;
    $('ami-temperatura').value = config.temperatura || 0.2;
    $('ami-max-tokens').value = config.max_tokens || 700;
    $('ami-asistente').checked = String(config.asistente) !== '0';
    var modo = (estado && estado.modo) || 'desconocido';
    var badge = $('ami-estado');
    badge.textContent = modo === 'real' ? 'Motor conectado' : 'Modo local';
    badge.className = 'asi-badge ' + (modo === 'real' ? 'verde' : 'ambar');
    $('ami-resumen').textContent = 'Proveedor: ' + (config.proveedor || '?') +
      ' · Modelo: ' + (config.modelo || '?') +
      ' · Modo: ' + modo +
      ' · Archivo: ' + (config.archivo || '.env');
    kpi('ami-kpi-proveedor', config.proveedor);
    kpi('ami-kpi-modelo', config.modelo);
    kpi('ami-kpi-modo', modo);
    kpi('ami-kpi-archivo', config.archivo || '.env');
    pintarModelos([], config.modelo || '', 'Cargando modelos disponibles…', null);
    cargarModelos();
  }

  function cargar() {
    api('/api/admin/motor-ia').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=admin_motor_ia.html'; return; }
      if (r.estado === 403) {
        aviso('Esta sección requiere un perfil administrador.', 'error');
        $('ami-form').querySelectorAll('input,select,button').forEach(function (c) { c.disabled = true; });
        return;
      }
      if (r.datos && r.datos.ok) pintar(r.datos.config, r.datos.estado);
      else aviso((r.datos && r.datos.error) || 'No se pudo cargar la configuración.', 'error');
    }).catch(function () { aviso('No se pudo contactar al servidor.', 'error'); });
  }

  function probar() {
    resultado('Probando conexión…', '');
    var boton = $('ami-probar');
    cargarBoton(boton, 'Probando…');
    api('/api/admin/motor-ia/probar', { method: 'POST', body: datosFormulario() })
      .then(function (r) {
        var d = r.datos || {};
        if (d.ok) {
          var modelos = d.modelos || [];
          resultado((d.mensaje || 'Conexión correcta.') +
            ' Tiempo: ' + (d.ms || 0) + ' ms.' +
            (modelos.length ? ' Modelos: ' + modelos.join(', ') : ''), 'ok');
          pintarModelos(modelos, $('ami-modelo').value, d.mensaje, null);
        } else {
          resultado(d.error || 'No se pudo conectar.', 'error');
        }
        liberarBoton(boton);
      }).catch(function () { resultado('No se pudo contactar al servidor.', 'error'); liberarBoton(boton); });
  }

  function guardar(ev) {
    ev.preventDefault();
    resultado('Guardando…', '');
    var boton = $('ami-guardar');
    cargarBoton(boton, 'Guardando…');
    api('/api/admin/motor-ia', { method: 'POST', body: datosFormulario() })
      .then(function (r) {
        var d = r.datos || {};
        if (d.ok) {
          resultado('Guardado. ' + (d.nota || ''), 'ok');
          pintar(d.config, { modo: 'desconocido' });
          cargar();
        } else {
          resultado(d.error || 'No se pudo guardar.', 'error');
        }
        liberarBoton(boton);
      }).catch(function () { resultado('No se pudo contactar al servidor.', 'error'); liberarBoton(boton); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('ami-probar').addEventListener('click', probar);
    $('ami-refrescar-modelos').addEventListener('click', cargarModelos);
    $('ami-url').addEventListener('change', cargarModelos);
    $('ami-proveedor').addEventListener('change', cargarModelos);
    $('ami-form').addEventListener('submit', guardar);
    cargar();
  });
})();
