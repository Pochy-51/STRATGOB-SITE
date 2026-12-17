/* Firma digital y WORM — V6.1 Fase 3. */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  function esc(v) { return window.esc(v); }
  function aviso(texto, error) {
    var caja = $('#fw-aviso');
    caja.textContent = texto || '';
    caja.className = 'asi-aviso' + (error ? ' fw-error' : '') + (texto ? '' : ' asi-oculto');
  }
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

  function cargandoBoton(boton, texto) {
    if (!boton) { return; }
    if (window.UIA) { window.UIA.marcarCargando(boton, texto); } else { boton.disabled = true; }
  }
  function liberarBoton(boton) {
    if (!boton) { return; }
    if (window.UIA) { window.UIA.liberarBoton(boton); } else { boton.disabled = false; }
  }

  function cargar() {
    api('/api/admin/firma').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=admin_firma_worm.html'; return; }
      if (r.estado === 403) { aviso('Esta sección requiere un perfil administrador.', true); return; }
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo cargar.', true); return; }
      var e = r.datos.estado || {};
      var f = e.firma || {}, w = e.worm || {}, a = e.auditoria || {};
      var badge = $('#fw-badge');
      badge.textContent = f.configurado ? 'Firma real configurada' : 'Firma simulada';
      badge.className = 'asi-badge ' + (f.configurado ? 'verde' : 'ambar');
      $('#fw-estado').innerHTML = ''
        + '<div class="fw-card"><h3>Firma digital</h3><div class="v">' +
          (f.configurado ? 'Proveedor configurado' : 'Modo simulado') + '</div><div class="l">' +
          esc(f.url || 'Sin APP_FIRMA_URL') + ' · token ' + (f.token_definido ? 'definido' : 'pendiente') +
          '</div></div>'
        + '<div class="fw-card"><h3>WORM</h3><div class="v">' + (w.configurado ? 'Destino configurado' : 'Simulado') +
          '</div><div class="l">' + esc(w.destino || 'Sin APP_WORM_DESTINO') + '</div></div>'
        + '<div class="fw-card"><h3>Cadena de auditoría</h3><div class="v">' +
          (a.ok ? 'Válida' : 'Revisar') + '</div><div class="l">' + (a.total || 0) + ' registro(s) · ' +
          (a.invalidos && a.invalidos.length ? a.invalidos.length + ' inválido(s)' : 'sin inválidos') + '</div></div>';
      pintarEvidencias(e.evidencias || []);
      aviso('', false);
    }).catch(function () { aviso('No se pudo contactar al servidor.', true); });
  }

  function pintarEvidencias(lista) {
    if (!lista.length) {
      $('#fw-evidencias').innerHTML = '<div class="uia-vacio">' +
        '<div class="uia-vacio-icono" aria-hidden="true">◇</div>' +
        '<div class="uia-vacio-titulo">Sin evidencias registradas</div>' +
        '<div class="uia-vacio-detalle">Calcule el SHA-256 de un documento y use «Firmar / sellar» para abrir la primera evidencia.</div></div>';
      return;
    }
    $('#fw-evidencias').innerHTML = lista.map(function (e) {
      return '<div class="fw-evi"><strong>' + esc(e.id) + '</strong> · ' + esc(e.fecha) +
        ' · modo ' + esc(e.modo) + ' · WORM ' + esc((e.worm || {}).modo || '—') +
        '<div class="fw-nota"><code>' + esc(e.hash) + '</code></div>' +
        '<div class="fw-nota">' + esc(JSON.stringify(e.metadatos || {})) + '</div></div>';
    }).join('');
  }

  function calcular() {
    var texto = $('#fw-texto').value;
    if (!texto) { aviso('Escriba el texto o pegue el hash directamente.', true); return; }
    if (!window.crypto || !window.crypto.subtle) {
      aviso('El navegador no permite calcular SHA-256 en este contexto.', true);
      return;
    }
    window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)).then(function (buf) {
      var hex = Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
      $('#fw-hash').value = hex;
      aviso('SHA-256 calculado en el navegador.', false);
    }).catch(function () { aviso('No se pudo calcular el hash.', true); });
  }

  function metadatos() {
    try { return JSON.parse($('#fw-metadatos').value || '{}'); }
    catch (e) { aviso('Metadatos JSON inválidos.', true); return null; }
  }

  function firmar() {
    var hash = $('#fw-hash').value.trim();
    var meta = metadatos();
    if (!hash || !meta) return;
    var modalidad = 'simulada (sin proveedor configurado)';
    if (!window.confirm('¿Firmar y sellar la evidencia con el hash indicado?\n\n' +
        'La evidencia queda encadenada en la bitácora inmutable y no se puede editar ni borrar. ' +
        'Si no hay proveedor configurado, la firma será ' + modalidad + '.')) {
      return;
    }
    var boton = $('#fw-firmar');
    cargandoBoton(boton, 'Firmando…');
    api('/api/admin/firma/firmar', {method: 'POST', body: {hash: hash, metadatos: meta}})
      .then(function (r) {
        liberarBoton(boton);
        if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo firmar.', true); return; }
        aviso(r.datos.mensaje || 'Evidencia registrada.', false);
        cargar();
      }).catch(function () { liberarBoton(boton); aviso('No se pudo contactar al servidor.', true); });
  }

  function verificar() {
    var boton = $('#fw-verificar');
    cargandoBoton(boton, 'Verificando…');
    api('/api/admin/firma/auditoria').then(function (r) {
      liberarBoton(boton);
      var a = (r.datos && r.datos.auditoria) || {};
      aviso(a.ok ? ('Auditoría válida: ' + (a.total || 0) + ' registros.')
                 : ('Auditoría con problemas: ' + (a.mensaje || '')), !a.ok);
    }).catch(function () { liberarBoton(boton); aviso('No se pudo contactar al servidor.', true); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('#fw-calcular').addEventListener('click', calcular);
    $('#fw-firmar').addEventListener('click', firmar);
    $('#fw-verificar').addEventListener('click', verificar);
    cargar();
  });
})();
