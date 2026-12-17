/* GridEditable — componente común para editar celdas en tablas.
 *
 * Uso:
 *   GridEditable.conectar(contenedor, {
 *     guardar: function (id, campo, valor, input) { return Promise; },
 *     validar: function (id, campo, valor) { return true | "mensaje"; }
 *   });
 *
 * La tabla solo necesita celdas con:
 *   data-grid-id="..."  data-grid-campo="..."  data-grid-tipo="numero|fecha|texto"
 * El componente guarda al cambiar, restaura el valor si falla y permite Enter.
 */
(function (global) {
  'use strict';

  function conectar(raiz, opciones) {
    if (!raiz || !opciones || typeof opciones.guardar !== 'function') return;
    var previos = {};

    raiz.addEventListener('focusin', function (evento) {
      var campo = evento.target.closest ? evento.target.closest('[data-grid-campo]') : null;
      if (campo) previos[campo.getAttribute('data-grid-id') + '|' +
                         campo.getAttribute('data-grid-campo')] = campo.value;
    });

    raiz.addEventListener('keydown', function (evento) {
      var campo = evento.target.closest ? evento.target.closest('[data-grid-campo]') : null;
      if (campo && evento.key === 'Enter') {
        evento.preventDefault();
        campo.blur();
      }
    });

    raiz.addEventListener('change', function (evento) {
      var campo = evento.target.closest ? evento.target.closest('[data-grid-campo]') : null;
      if (!campo || !raiz.contains(campo) || campo.disabled || campo.readOnly) return;
      var id = campo.getAttribute('data-grid-id');
      var nombre = campo.getAttribute('data-grid-campo');
      var tipo = campo.getAttribute('data-grid-tipo') || 'texto';
      var valor = campo.value;
      if (tipo === 'numero') {
        var numero = Number(valor);
        if (!isFinite(numero)) {
          campo.value = previos[id + '|' + nombre] || '';
          if (global.UX42 && UX42.toast) UX42.toast('Valor numérico inválido.', 'error');
          return;
        }
        valor = numero;
      }
      if (opciones.validar) {
        var valido = opciones.validar(id, nombre, valor);
        if (valido !== true) {
          campo.value = previos[id + '|' + nombre] || '';
          if (valido && global.UX42 && UX42.toast) UX42.toast(String(valido), 'error');
          return;
        }
      }
      campo.classList.add('ge-guardando');
      Promise.resolve(opciones.guardar(id, nombre, valor, campo))
        .then(function () {
          campo.classList.remove('ge-guardando');
          campo.classList.add('ge-guardado');
          setTimeout(function () { campo.classList.remove('ge-guardado'); }, 1100);
        })
        .catch(function (error) {
          campo.classList.remove('ge-guardando');
          campo.value = previos[id + '|' + nombre] || '';
          if (global.UX42 && UX42.toast) {
            UX42.toast((error && error.message) || 'No se pudo guardar la celda.', 'error');
          }
        });
    });
  }

  global.GridEditable = {conectar: conectar};
})(window);
