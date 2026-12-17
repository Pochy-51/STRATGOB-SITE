/* V6.1 · SEG-12: interceptor CSRF (doble envío cookie + encabezado/campo).
   Se carga en todas las páginas del producto. No altera la lógica de negocio. */
(function () {
  "use strict";
  function token() {
    var m = document.cookie.match(/(?:^|;\s*)gestion_csrf=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function mismoOrigen(url) {
    try {
      var u = new URL(url, window.location.href);
      return u.origin === window.location.origin;
    } catch (e) { return true; }
  }
  var METODOS = { POST: 1, PUT: 1, PATCH: 1, DELETE: 1 };

  if (window.fetch) {
    var fetchOriginal = window.fetch;
    window.fetch = function (entrada, opciones) {
      var url = (typeof entrada === "string") ? entrada : (entrada && entrada.url) || "";
      var metodo = ((opciones && opciones.method) || (entrada && entrada.method) || "GET").toUpperCase();
      if (METODOS[metodo] && mismoOrigen(url)) {
        opciones = opciones || {};
        var cabeceras = new Headers(opciones.headers || (entrada && entrada.headers) || {});
        cabeceras.set("X-CSRF-Token", token());
        opciones.headers = cabeceras;
      }
      return fetchOriginal.call(this, entrada, opciones);
    };
  }

  var abrirOriginal = XMLHttpRequest.prototype.open;
  var enviarOriginal = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (metodo, url) {
    this._gestionMetodo = String(metodo || "GET").toUpperCase();
    this._gestionUrl = url;
    return abrirOriginal.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    if (METODOS[this._gestionMetodo] && mismoOrigen(this._gestionUrl)) {
      try { this.setRequestHeader("X-CSRF-Token", token()); } catch (e) {}
    }
    return enviarOriginal.apply(this, arguments);
  };

  document.addEventListener("submit", function (evento) {
    var formulario = evento.target;
    if (!formulario || formulario.method.toUpperCase() === "GET") { return; }
    if (formulario.querySelector('input[name="csrf_token"]')) { return; }
    var campo = document.createElement("input");
    campo.type = "hidden";
    campo.name = "csrf_token";
    campo.value = token();
    formulario.appendChild(campo);
  }, true);
})();
