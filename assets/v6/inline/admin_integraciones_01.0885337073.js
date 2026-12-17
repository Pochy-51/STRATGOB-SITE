/* V6.1 · ARQ-07: extraído de admin_integraciones (bloque inline) */

/* A12 · Federación OIDC/TOTP y escritura bidireccional controlada. */
(function () {
  'use strict';
  var API = '/api/admin/conectores';
  var datos = {catalogo: null, contrato: null, federacion: null, propuestas: [], origen: ''};

  function $(id) { return document.getElementById(id); }
  function esc(valor) { return window.esc(valor); }
  function pedir(ruta, opciones) {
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
  function resultado(caja, texto, ok, hallazgos) {
    var el = $(caja);
    if (!el) return;
    var html = esc(texto);
    if (hallazgos && hallazgos.length) {
      html += '<ul>' + hallazgos.map(function (h) {
        return '<li><strong>' + esc(h.nivel) + '</strong>: ' + esc(h.mensaje) + '</li>';
      }).join('') + '</ul>';
    }
    el.innerHTML = html;
    el.className = 'a12-resultado ' + (ok ? 'ok' : 'error');
  }
  function chip(el, texto, tono) {
    var nodo = $(el);
    if (!nodo) return;
    nodo.textContent = texto;
    nodo.className = 'a12-chip ' + (tono || '');
  }
  function lista(id, pares) {
    var nodo = $(id);
    if (!nodo) return;
    nodo.innerHTML = pares.map(function (par) {
      return '<dt>' + esc(par[0]) + '</dt><dd>' + esc(par[1]) + '</dd>';
    }).join('');
  }

  function pintarFederacion(federacion) {
    if (!federacion) {
      resultado('a12-federacion-resultado', 'El backend no devolvió el estado de federación.', false);
      return;
    }
    var oidc = federacion.oidc || {};
    var totp = federacion.totp || {};
    chip('a12-oidc-badge', oidc.configurado ? 'Configurado' : 'Sin configurar',
         oidc.configurado ? 'azul' : 'ambar');
    var modoOidc = $('a12-oidc-modo');
    if (modoOidc) modoOidc.textContent = 'Modo: ' + (oidc.modo || 'no_configurado') +
      ' · SSO operativo: no';
    lista('a12-oidc-detalle', [
      ['Emisor', oidc.issuer_host || 'sin definir'],
      ['Tenant', oidc.tenant || 'no entregado'],
      ['PKCE', oidc.pkce ? oidc.pkce.metodo + (oidc.pkce.cliente_publico ? ' (cliente público)' : '') : '—'],
      ['Scopes', (oidc.scopes || []).join(' ') || '—'],
      ['Reglas de mapeo', String(oidc.reglas_mapeo == null ? 0 : oidc.reglas_mapeo)],
      ['Logout', oidc.logout_configurado ? 'end_session_endpoint' : 'sin configurar'],
      ['Faltantes', (oidc.faltantes || []).join(', ') || 'ninguna']
    ]);
    chip('a12-totp-badge', totp.preparado ? 'Preparado' : 'No disponible',
         totp.preparado ? 'verde' : 'rojo');
    var modoTotp = $('a12-totp-modo');
    if (modoTotp) modoTotp.textContent = 'Modo: ' + (totp.modo || '—') +
      ' · operativo con el IdP: no';
    lista('a12-totp-detalle', [
      ['Estándar', 'RFC 6238 (TOTP)'],
      ['Parámetros', (totp.algoritmo || 'SHA1') + ' · ' + (totp.digitos || 6) + ' dígitos · ' +
        (totp.periodo_s || 30) + ' s · ventana ±' + (totp.ventana == null ? 1 : totp.ventana)],
      ['Recuperación', (totp.codigos_recuperacion || 8) + ' códigos · ' + (totp.recuperacion_hasheada || 'SHA-256')],
      ['Autoprueba RFC', (totp.autoprueba && totp.autoprueba.vector_rfc6238)
        ? (totp.autoprueba.ok ? 'vector válido' : 'vector con desviación') : '—'],
      ['Proveedor del cliente', totp.proveedor_banco || 'no configurado']
    ]);
    chip('a12-sso-badge', federacion.operativo ? 'Sí' : 'No', federacion.operativo ? 'verde' : 'ambar');
    var bloqueos = $('a12-bloqueos');
    if (bloqueos) {
      bloqueos.innerHTML = (federacion.contrato && federacion.contrato.bloqueos || [])
        .map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('');
    }
    var pasos = $('a12-activacion');
    if (pasos) {
      pasos.innerHTML = (federacion.contrato && federacion.contrato.activacion || [])
        .map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    }
  }

  function pintarBidireccional(estado, propuestas) {
    var e = estado || {};
    var p = e.propuestas || {};
    var porEstado = p.por_estado || {};
    chip('a12-bid-modo', 'escritura: ' + (e.modo_escritura || 'simulado') +
         ' · real: no', 'gris');
    chip('a12-bid-total', 'propuestas: ' + (p.total || 0), 'azul');
    chip('a12-bid-pendientes', 'pendientes: ' + (porEstado.pendiente || 0), 'ambar');
    chip('a12-bid-ejecutadas', 'ejecutadas: ' + (porEstado.ejecutada || 0), 'verde');
    chip('a12-bid-revertidas', 'revertidas: ' + (porEstado.revertida || 0), 'gris');
    var cuerpo = $('a12-propuestas');
    if (!cuerpo) return;
    var filas = propuestas || [];
    if (!filas.length) {
      cuerpo.innerHTML = '<tr><td colspan="6">Sin propuestas todavía. Cree una arriba; ' +
        'requiere justificación y aprobador distinto del solicitante.</td></tr>';
      return;
    }
    cuerpo.innerHTML = filas.map(function (pr) {
      var acciones = '';
      if (pr.estado === 'pendiente') {
        acciones += '<button type="button" class="a12-bot" data-accion="aprobar" data-id="' +
          esc(pr.id) + '">Aprobar</button>';
        acciones += '<button type="button" class="a12-bot" data-accion="rechazar" data-id="' +
          esc(pr.id) + '">Rechazar</button>';
      } else if (pr.estado === 'aprobada') {
        acciones += '<button type="button" class="a12-bot" data-accion="ejecutar" data-id="' +
          esc(pr.id) + '">Ejecutar</button>';
        acciones += '<button type="button" class="a12-bot" data-accion="rechazar" data-id="' +
          esc(pr.id) + '">Rechazar</button>';
      } else if (pr.estado === 'ejecutada') {
        acciones += '<button type="button" class="a12-bot" data-accion="revertir" data-id="' +
          esc(pr.id) + '">Revertir</button>';
      }
      var tono = {pendiente: 'ambar', aprobada: 'azul', rechazada: 'rojo',
                  ejecutada: 'verde', revertida: 'gris'}[pr.estado] || 'gris';
      return '<tr data-propuesta="' + esc(pr.id) + '">' +
        '<td><strong>' + esc(pr.id) + '</strong><br><span class="asi-ayuda">' + esc(pr.solicitante) + '</span></td>' +
        '<td>' + esc(pr.conector) + ' · ' + esc(pr.operacion) + '</td>' +
        '<td>' + esc(pr.recurso) + '</td>' +
        '<td>' + esc((pr.registros || []).length) + '</td>' +
        '<td><span class="a12-chip ' + tono + '">' + esc(pr.estado) + '</span></td>' +
        '<td>' + acciones + '</td></tr>';
    }).join('');
    Array.prototype.forEach.call(cuerpo.querySelectorAll('[data-accion]'), function (boton) {
      boton.addEventListener('click', function () {
        accionPropuesta(boton.getAttribute('data-accion'), boton.getAttribute('data-id'));
      });
    });
  }

  function accionPropuesta(accion, id) {
    var cuerpo = {};
    if (accion === 'aprobar') {
      cuerpo = {aprobador: ($('a12-prop-aprobador') || {}).value || '',
                comentario: 'Aprobada desde la consola de integraciones'};
    } else if (accion === 'rechazar') {
      cuerpo = {motivo: ($('a12-rechazo-motivo') || {}).value || ''};
    }
    resultado('a12-bid-resultado', 'Ejecutando ' + accion + ' de ' + id + '…', true);
    pedir(API + '/propuestas/' + encodeURIComponent(id) + '/' + accion, {
      method: 'POST', body: cuerpo
    }).then(function (r) {
      var d = r.datos || {};
      if (r.estado === 404 || r.estado === 405) {
        resultado('a12-bid-resultado',
          'Las rutas A12 no están montadas en esta instancia. Activación: ver docs/96 §11.', false);
        return;
      }
      resultado('a12-bid-resultado', d.ok ? (accion + ': ' + id + ' correcto') :
        (d.error || 'No se pudo completar la acción'), !!d.ok);
      cargar(API);
    }).catch(function () {
      resultado('a12-bid-resultado', 'No se pudo contactar al servidor.', false);
    });
  }

  function aplicar(respuesta) {
    var d = respuesta || {};
    var catalogo = d.catalogo || {};
    datos.catalogo = catalogo;
    datos.contrato = d.contrato || catalogo.contrato || null;
    datos.federacion = d.federacion || catalogo.federacion || null;
    datos.origen = d.respaldo ? 'estado vía /api/admin/ecosistema (rutas A12 sin montar)' : 'rutas A12';
    var origen = $('a12-origen-estado');
    if (origen) origen.textContent = 'Origen: ' + datos.origen;
    pintarFederacion(datos.federacion);
    if (d.estado) pintarBidireccional(d.estado, d.propuestas);
    else if (catalogo.a12) {
      pintarBidireccional({
        modo_escritura: catalogo.a12.modo_escritura,
        propuestas: {total: 0, por_estado: {}},
        conectores: catalogo.a12.conectores
      }, []);
    }
    if (datos.contrato) {
      var resumen = $('a12-contrato-estado');
      if (resumen) {
        resumen.textContent = (datos.contrato.conectores ? Object.keys(datos.contrato.conectores).length : 0) +
          ' conectores · escritura real: no · federación operativa: no';
      }
    }
  }

  function cargar() {
    Promise.all([pedir(API), pedir(API + '/bidireccional')]).then(function (res) {
      var base = res[0];
      var bid = res[1];
      if (base.estado === 401) {
        location.href = '/login.html?next=admin_integraciones.html';
        return;
      }
      if (base.estado === 403) {
        resultado('a12-federacion-resultado',
          'Esta sección requiere perfil administrador.', false);
        return;
      }
      if (base.estado === 404 || base.estado === 405) {
        pedir('/api/admin/ecosistema').then(function (respaldo) {
          if (respaldo.estado !== 200) {
            resultado('a12-federacion-resultado',
              'Federación no disponible en esta instancia.', false);
            return;
          }
          var dd = respaldo.datos || {};
          aplicar({catalogo: dd.catalogo || {}, contrato: (dd.catalogo || {}).contrato,
                   federacion: (dd.catalogo || {}).federacion, respaldo: true});
        });
        return;
      }
      var datosBase = base.datos || {};
      if (bid.estado === 200) {
        var estadoBid = (bid.datos || {}).estado;
        var propuestasBid = (bid.datos || {}).propuestas;
        if (estadoBid) datosBase.estado = estadoBid;
        if (propuestasBid) datosBase.propuestas = propuestasBid;
      }
      aplicar(datosBase);
    }).catch(function () {
      resultado('a12-federacion-resultado', 'No se pudo cargar el estado A12.', false);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    cargar();
    var verificar = $('a12-verificar-oidc');
    if (verificar) verificar.addEventListener('click', function () {
      resultado('a12-federacion-resultado', 'Verificando configuración OIDC (sin red)…', true);
      pedir(API + '/federacion/verificar', {method: 'POST', body: {}}).then(function (r) {
        if (r.estado === 404 || r.estado === 405) {
          resultado('a12-federacion-resultado',
            'Ruta de verificación A12 no montada. Activación: ver docs/96 §11.', false);
          return;
        }
        var d = r.datos || {};
        resultado('a12-federacion-resultado',
          'OIDC ' + (d.ok ? 'válido para configurar' : 'con hallazgos') +
          ' · modo ' + (d.modo || '—') + ' · verificado con IdP: no',
          !!d.ok, d.hallazgos || []);
        if (d.estado) pintarFederacion({oidc: d.estado, totp: (datos.federacion || {}).totp,
                                       operativo: false,
                                       contrato: (datos.federacion || {}).contrato || {}});
      }).catch(function () {
        resultado('a12-federacion-resultado', 'No se pudo verificar la configuración.', false);
      });
    });
    var probar = $('a12-probar-totp');
    if (probar) probar.addEventListener('click', function () {
      resultado('a12-federacion-resultado', 'Ejecutando autoprueba TOTP (RFC 6238)…', true);
      pedir(API + '/mfa/probar', {method: 'POST', body: {}}).then(function (r) {
        if (r.estado === 404 || r.estado === 405) {
          resultado('a12-federacion-resultado',
            'Ruta de autoprueba A12 no montada. Activación: ver docs/96 §11.', false);
          return;
        }
        var t = (r.datos || {}).totp || {};
        resultado('a12-federacion-resultado',
          t.ok ? 'TOTP válido: vector RFC 6238 correcto, enrolamiento y recuperación OK.'
               : ('TOTP con desviación: ' + (t.error || 'revise el módulo totp')),
          !!t.ok);
      }).catch(function () {
        resultado('a12-federacion-resultado', 'No se pudo ejecutar la autoprueba.', false);
      });
    });
    var form = $('a12-prop-form');
    if (form) form.addEventListener('submit', function (evento) {
      evento.preventDefault();
      var registros;
      try {
        registros = JSON.parse(($('a12-prop-registros') || {}).value || '[]');
      } catch (e) {
        resultado('a12-bid-resultado', 'Los registros no son JSON válido.', false);
        return;
      }
      var cuerpo = {
        conector: ($('a12-prop-conector') || {}).value,
        operacion: ($('a12-prop-operacion') || {}).value,
        recurso: ($('a12-prop-recurso') || {}).value,
        registros: registros,
        justificacion: ($('a12-prop-motivo') || {}).value
      };
      resultado('a12-bid-resultado', 'Creando propuesta…', true);
      pedir(API + '/propuestas', {method: 'POST', body: cuerpo}).then(function (r) {
        if (r.estado === 404 || r.estado === 405) {
          resultado('a12-bid-resultado',
            'Las rutas A12 no están montadas en esta instancia. Activación: ver docs/96 §11.', false);
          return;
        }
        var d = r.datos || {};
        resultado('a12-bid-resultado', d.ok ?
          ('Propuesta ' + ((d.propuesta || {}).id || '') + ' creada en estado pendiente.') :
          (d.error || 'No se pudo crear la propuesta'), !!d.ok);
        cargar();
      }).catch(function () {
        resultado('a12-bid-resultado', 'No se pudo contactar al servidor.', false);
      });
    });
    var ver = $('a12-contrato-ver');
    if (ver) ver.addEventListener('click', function () {
      var bloque = $('a12-contrato-json');
      if (!bloque) return;
      var visible = !bloque.hidden;
      bloque.hidden = visible;
      ver.setAttribute('aria-expanded', visible ? 'false' : 'true');
      ver.textContent = visible ? 'Mostrar contrato' : 'Ocultar contrato';
      if (!visible) {
        bloque.textContent = JSON.stringify(datos.contrato || {}, null, 2);
      }
    });
  });
})();
  