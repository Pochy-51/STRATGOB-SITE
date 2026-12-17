/* Permisos de demostración — V6.1.
 *
 * El aplicativo no tiene autenticación real (está fuera de alcance). Este módulo
 * guarda el usuario y el rol con el que se quiere probar la aplicación para
 * que las funciones administrativas —como ocultar plantillas de cronograma—
 * se puedan demostrar sin backend de sesiones: por defecto el usuario es
 * «Administrador», igual que la cabecera del aplicativo.
 */
(function () {
  'use strict';
  var CLAVE_U = 'gestion.usuario';
  var CLAVE_R = 'gestion.rol';
  var ROLES_ADMIN = ['admin', 'administrador', 'administrator', 'gestion-admin'];

  function leer(clave, defecto) {
    try {
      var v = localStorage.getItem(clave);
      return v === null || v === '' ? defecto : v;
    } catch (e) {
      return defecto;
    }
  }

  function guardar(clave, valor) {
    try { localStorage.setItem(clave, valor); } catch (e) {}
  }

  window.APP_PERMISOS = {
    actual: function () {
      return {
        usuario: leer(CLAVE_U, 'Administrador'),
        rol: leer(CLAVE_R, 'admin')
      };
    },
    esAdmin: function () {
      var rol = String(this.actual().rol || '').toLowerCase();
      return ROLES_ADMIN.indexOf(rol) !== -1;
    },
    fijar: function (usuario, rol) {
      if (usuario) guardar(CLAVE_U, String(usuario));
      if (rol) guardar(CLAVE_R, String(rol));
      return this.actual();
    },
    restablecer: function () {
      guardar(CLAVE_U, 'Administrador');
      guardar(CLAVE_R, 'admin');
      return this.actual();
    },
    ROLES_ADMIN: ROLES_ADMIN
  };
})();
