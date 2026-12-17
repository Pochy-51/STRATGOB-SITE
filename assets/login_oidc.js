/* ============================================================================
   login_oidc.js — acceso federado («Entrar con el CLIENTE») en la pantalla de
   login del aplicativo.
   ----------------------------------------------------------------------------
   Reglas:
   * Sin OIDC configurado la pantalla queda EXACTAMENTE igual: el bloque
     #oidcAcceso nace con el atributo `hidden` y solo se descubre cuando
     GET /api/auth/oidc/estado responde `disponible: true`. Si la consulta
     falla, no se toca nada.
   * El control es un <a href> real (./login.html), no un botón con JS: la
     navegación no depende de este archivo.
   * ?oidc=<motivo> (lo deja /auth/oidc/callback o /auth/oidc/entrar cuando
     algo falla) se traduce a un aviso legible en la región viva #oidcAviso.
     Nunca se muestran motivos técnicos crudos: lo desconocido cae en un
     mensaje genérico.
   * No se toca el formulario local: usuario, clave, MFA, mensajes y envío
     siguen siendo responsabilidad del script propio de login.html.
   ========================================================================== */
(function () {
  'use strict';

  /* Motivos que puede dejar la URL. Se traducen a texto de persona. */
  var MOTIVOS = {
    /* sesión de autorización */
    'state_no_coincide': 'La sesión de acceso caducó; inténtalo otra vez.',
    'state_desconocido': 'La sesión de acceso caducó; inténtalo otra vez.',
    'state_vencido': 'La sesión de acceso caducó; inténtalo otra vez.',
    /* configuración apagada o incompleta */
    'no_configurado': 'El acceso con el CLIENTE todavía no está habilitado.',
    'no_habilitado': 'El acceso con el CLIENTE todavía no está habilitado.',
    'modulo_no_disponible': 'El acceso con el CLIENTE todavía no está habilitado.',
    'sin_endpoint': 'El acceso con el CLIENTE no está disponible en este momento. Inténtalo más tarde.',
    /* cuenta */
    'usuario_no_admitido': 'Tu cuenta no está dada de alta en el aplicativo.',
    'sin_ficha': 'El CLIENTE no devolvió los datos necesarios de tu cuenta. Avisa a soporte.',
    /* errores del canje o de la sesión */
    'sin_codigo': 'No se pudo completar el acceso con el CLIENTE. Inténtalo otra vez.',
    'error_canje': 'No se pudo completar el acceso con el CLIENTE. Inténtalo otra vez.',
    'canje': 'No se pudo completar el acceso con el CLIENTE. Inténtalo otra vez.',
    'error_preparando': 'No se pudo iniciar el acceso con el CLIENTE. Inténtalo más tarde.',
    'sin_sesion': 'No se pudo abrir la sesión. Inténtalo de nuevo en unos minutos.',
    'error_sesion': 'No se pudo abrir la sesión. Inténtalo de nuevo en unos minutos.',
    /* respuestas estándar del proveedor de identidad (?error=...) */
    'access_denied': 'Has cancelado el acceso con el CLIENTE. Puedes entrar con tu usuario y contraseña.',
    'interaction_required': 'El CLIENTE necesita que inicies sesión otra vez. Inténtalo de nuevo.',
    'login_required': 'El CLIENTE necesita que inicies sesión otra vez. Inténtalo de nuevo.',
    'consent_required': 'Falta autorizar el acceso en el CLIENTE. Avisa a soporte.',
    'invalid_scope': 'El acceso con el CLIENTE está mal configurado. Avisa a soporte.',
    'temporarily_unavailable': 'El CLIENTE no está disponible en este momento. Inténtalo más tarde.',
    'server_error': 'El CLIENTE no está disponible en este momento. Inténtalo más tarde.'
  };
  var MENSAJE_GENERICO = 'No se pudo completar el acceso con el CLIENTE. Inténtalo otra vez.';

  function parametro(nombre) {
    try {
      return new URLSearchParams(window.location.search).get(nombre) || '';
    } catch (e) {
      return '';
    }
  }

  /* Motivo -> texto legible. Lo desconocido nunca se muestra en crudo. */
  function traducirMotivo(motivo) {
    var clave = String(motivo || '').trim().toLowerCase();
    if (!clave) return '';
    if (Object.prototype.hasOwnProperty.call(MOTIVOS, clave)) return MOTIVOS[clave];
    return MENSAJE_GENERICO;
  }

  /* Destino posterior al acceso: ?next= local si es válido; si no, inicio. */
  function destino() {
    var siguiente = parametro('next');
    if (siguiente && /^[a-zA-Z0-9_.\/-]+$/.test(siguiente) && !/^https?:/i.test(siguiente)) {
      return '/' + siguiente.replace(/^\/+/, '');
    }
    return '/inicio.html';
  }

  /* 1) Aviso ?oidc=<motivo>. La región viva ya existe vacía en el HTML. */
  function mostrarAviso() {
    var motivo = parametro('oidc');
    if (!motivo) return;
    var caja = document.getElementById('oidcAviso');
    if (!caja) return;
    var texto = traducirMotivo(motivo);
    if (!texto) return;
    caja.textContent = texto;
  }

  /* 2) «Entrar con el CLIENTE» solo si el login federado está configurado. */
  function mostrarEntradaFederada() {
    var caja = document.getElementById('oidcAcceso');
    var enlace = document.getElementById('btnOidc');
    if (!caja || !enlace) return;
    var url = '/auth/oidc/entrar?destino=' + encodeURIComponent(destino());
    enlace.setAttribute('href', url);
    caja.hidden = false;
    if (caja.hasAttribute('hidden')) caja.removeAttribute('hidden');
  }

  function consultarEstado() {
    var peticion;
    try {
      peticion = window.fetch('/api/auth/oidc/estado', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { 'Accept': 'application/json' }
      });
    } catch (e) {
      return; /* sin fetch no hay nada nuevo que mostrar */
    }
    try {
      peticion
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (datos) {
          if (datos && datos.disponible === true) mostrarEntradaFederada();
        })
        .catch(function () { /* OIDC no disponible: la pantalla no cambia */ });
    } catch (e) { /* respuesta inesperada: la pantalla no cambia */ }
  }

  function iniciar() {
    mostrarAviso();
    consultarEstado();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
