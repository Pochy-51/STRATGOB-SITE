/* Integraciones del ecosistema — V6.1. */
(function () {
  'use strict';

  function $(s) { return document.querySelector(s); }
  function esc(v) { return window.esc(v); }

  var CAMPOS = {
    jira: [
      {k: 'url', l: 'URL de Jira', ph: 'https://CLIENTE.atlassian.net'},
      {k: 'usuario', l: 'Usuario / correo', ph: 'gestion@cliente.com.do'},
      {k: 'secreto', l: 'Token de API', ph: 'Dejar vacío para conservar', tipo: 'password'},
      {k: 'proyecto', l: 'Proyecto (opcional)', ph: 'PLATAFORMA'}
    ],
    azure_devops: [
      {k: 'url', l: 'URL de la organización', ph: 'https://dev.azure.com/cliente'},
      {k: 'secreto', l: 'PAT', ph: 'Dejar vacío para conservar', tipo: 'password'},
      {k: 'proyecto', l: 'Proyecto (opcional)', ph: 'PLATAFORMA'},
      {k: 'organizacion', l: 'Organización (opcional)', ph: 'cliente'}
    ],
    erp: [
      {k: 'url', l: 'URL base del ERP', ph: 'https://erp.cliente.local'},
      {k: 'ruta', l: 'Ruta de salud/consulta', ph: '/api/health'},
      {k: 'usuario', l: 'Usuario', ph: 'servicio_gestion'},
      {k: 'clave', l: 'Clave', ph: 'Dejar vacío para conservar', tipo: 'password'}
    ],
    hr: [
      {k: 'url', l: 'URL base de HR', ph: 'https://hr.cliente.local'},
      {k: 'ruta', l: 'Ruta de personas', ph: '/api/personas'},
      {k: 'usuario', l: 'Usuario', ph: 'servicio_gestion'},
      {k: 'clave', l: 'Clave', ph: 'Dejar vacío para conservar', tipo: 'password'}
    ],
    bi: [
      {k: 'url', l: 'URL base de BI', ph: 'https://api.powerbi.com'},
      {k: 'ruta', l: 'Ruta de consulta', ph: '/v1.0/myorg/groups'},
      {k: 'secreto', l: 'Token', ph: 'Dejar vacío para conservar', tipo: 'password'}
    ],
    ldap: [
      {k: 'url', l: 'URL LDAP', ph: 'ldaps://ad.cliente.local:636'},
      {k: 'base_dn', l: 'Base DN', ph: 'DC=cliente,DC=local'},
      {k: 'usuario', l: 'Usuario de servicio', ph: 'CN=svc_gestion,OU=Servicios,...'},
      {k: 'clave', l: 'Clave', ph: 'Dejar vacío para conservar', tipo: 'password'},
      {k: 'verificar', l: 'Verificar certificado TLS', tipo: 'checkbox'}
    ]
  };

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

  function aviso(texto, tipo) {
    var caja = $('#eco-aviso');
    caja.textContent = texto || '';
    caja.className = 'asi-aviso' + (tipo ? ' ' + tipo : '') + (texto ? '' : ' asi-oculto');
  }

  function valorCampo(clave, campo, datos) {
    if (datos && Object.prototype.hasOwnProperty.call(datos, campo)) return datos[campo];
    return '';
  }

  function tarjeta(c) {
    var campos = CAMPOS[c.clave] || [];
    var html = '<article class="eco-card" data-clave="' + esc(c.clave) + '">';
    html += '<div class="eco-estado ' + (c.configurado ? 'real' : '') + '">' +
      (c.configurado ? 'Configurado' : 'Sin configurar') + '</div>';
    html += '<h3>' + esc(c.nombre) + '</h3><div class="eco-sub">' +
      (c.faltantes && c.faltantes.length ? 'Falta: ' + esc(c.faltantes.join(', ')) : 'Listo para probar') +
      '</div>';
    campos.forEach(function (campo) {
      var valor = valorCampo(c.clave, campo.k, c);
      if (campo.tipo === 'checkbox') {
        html += '<label><input type="checkbox" data-campo="' + campo.k + '"' +
          (valor === false || valor === '0' ? '' : ' checked') + '> ' + esc(campo.l) + '</label>';
      } else if (campo.tipo === 'password') {
        var configurado = c[campo.k + '_configurado'];
        html += '<label>' + esc(campo.l) + '<input type="password" data-campo="' + campo.k +
          '" placeholder="' + esc(configurado ? 'Configurado (' + (c[campo.k + '_preview'] || '****') + ')' : campo.ph) + '"></label>';
      } else {
        html += '<label>' + esc(campo.l) + '<input type="text" data-campo="' + campo.k +
          '" value="' + esc(valor) + '" placeholder="' + esc(campo.ph || '') + '"></label>';
      }
    });
    html += '<div class="eco-acciones">' +
      '<button type="button" class="asi-boton secundario eco-probar">Probar</button>' +
      '<button type="button" class="asi-boton secundario eco-sincronizar">Sincronizar</button>' +
      '<button type="button" class="asi-boton eco-guardar">Guardar</button></div>';
    html += '<div class="eco-resultado"></div></article>';
    return html;
  }

  function datosTarjeta(tarjeta) {
    var datos = {};
    tarjeta.querySelectorAll('[data-campo]').forEach(function (campo) {
      var nombre = campo.getAttribute('data-campo');
      if (campo.type === 'checkbox') datos[nombre] = campo.checked ? '1' : '0';
      else if (campo.value.trim()) datos[nombre] = campo.value.trim();
    });
    return datos;
  }

  function mostrarResultado(tarjeta, texto, ok) {
    var caja = tarjeta.querySelector('.eco-resultado');
    caja.textContent = texto;
    caja.className = 'eco-resultado ' + (ok ? 'ok' : 'error');
  }

  function ocupar(boton, texto) {
    if (!boton) { return; }
    if (window.UIA) { window.UIA.marcarCargando(boton, texto); } else { boton.disabled = true; }
  }
  function liberar(boton) {
    if (!boton) { return; }
    if (window.UIA) { window.UIA.liberarBoton(boton); } else { boton.disabled = false; }
  }

  function cargar() {
    api('/api/admin/ecosistema').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=admin_integraciones.html'; return; }
      if (r.estado === 403) {
        aviso('Esta sección requiere un perfil administrador.', 'error');
        return;
      }
      var ecosistema = r.datos.ecosistema || {};
      var tarjetas = ecosistema.conectores || [];
      var caja = $('#eco-cards');
      caja.setAttribute('aria-busy', 'false');
      if (!tarjetas.length) {
        caja.innerHTML = '<div class="uia-vacio" style="grid-column:1/-1">' +
          '<div class="uia-vacio-icono" aria-hidden="true">◇</div>' +
          '<div class="uia-vacio-titulo">Sin conectores publicados</div>' +
          '<div class="uia-vacio-detalle">El ecosistema no devolvió conectores. Revise el backend o recargue la página.</div></div>';
      } else {
        caja.innerHTML = tarjetas.map(tarjeta).join('');
        enlazar();
      }
      var resumen = ecosistema.resumen || {};
      var badge = $('#eco-badge');
      badge.textContent = (resumen.configurados || 0) + ' de ' + (resumen.total || 0) + ' configurados';
      badge.className = 'asi-badge ' + ((resumen.configurados || 0) === (resumen.total || 0) ? 'verde' : 'ambar');
    }).catch(function () { aviso('No se pudo cargar el estado de integraciones.', 'error'); });
  }

  function enlazar() {
    var rejilla = document.getElementById('eco-cards');
    if (!rejilla) { return; }
    rejilla.querySelectorAll('.eco-card').forEach(function (tarjeta) {
      var clave = tarjeta.getAttribute('data-clave');
      var bProbar = tarjeta.querySelector('.eco-probar');
      var bSincronizar = tarjeta.querySelector('.eco-sincronizar');
      var bGuardar = tarjeta.querySelector('.eco-guardar');
      if (bProbar) bProbar.addEventListener('click', function () {
        var boton = this;
        mostrarResultado(tarjeta, 'Probando conexión…', true);
        ocupar(boton, 'Probando…');
        api('/api/admin/ecosistema/' + clave + '/probar', {method: 'POST', body: datosTarjeta(tarjeta)})
          .then(function (r) {
            var d = r.datos || {};
            mostrarResultado(tarjeta, (d.mensaje || d.error || 'Sin respuesta') +
              (d.ms != null ? ' (' + d.ms + ' ms)' : ''), !!d.ok);
            liberar(boton);
          }).catch(function () { mostrarResultado(tarjeta, 'No se pudo contactar al servidor.', false); liberar(boton); });
      });
      if (bSincronizar) bSincronizar.addEventListener('click', function () {
        var boton = this;
        mostrarResultado(tarjeta, 'Leyendo muestra…', true);
        ocupar(boton, 'Leyendo…');
        api('/api/admin/ecosistema/' + clave + '/sincronizar', {method: 'POST', body: {}})
          .then(function (r) {
            var d = r.datos || {};
            mostrarResultado(tarjeta, (d.mensaje || d.error || 'Sin respuesta') +
              (d.ms != null ? ' (' + d.ms + ' ms)' : ''), !!d.ok);
            liberar(boton);
          }).catch(function () { mostrarResultado(tarjeta, 'No se pudo contactar al servidor.', false); liberar(boton); });
      });
      if (bGuardar) bGuardar.addEventListener('click', function () {
        var boton = this;
        mostrarResultado(tarjeta, 'Guardando…', true);
        ocupar(boton, 'Guardando…');
        api('/api/admin/ecosistema/' + clave, {method: 'POST', body: datosTarjeta(tarjeta)})
          .then(function (r) {
            var d = r.datos || {};
            mostrarResultado(tarjeta, d.ok ? ('Guardado. ' + (d.nota || '')) : (d.error || 'No se pudo guardar'), !!d.ok);
            liberar(boton);
            if (d.ok) setTimeout(cargar, 300);
          }).catch(function () { mostrarResultado(tarjeta, 'No se pudo contactar al servidor.', false); liberar(boton); });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', cargar);
})();
