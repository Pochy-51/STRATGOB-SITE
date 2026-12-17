/* Ayuda — Plataforma PGE V6.1.
 *
 * Página de ayuda navegable (P0-02: el ítem «Ayuda» del raíl devolvía 404).
 * Aporta un filtro en vivo sobre las tarjetas y las preguntas frecuentes.
 * No toca datos: solo muestra contenido estático y enlaces del propio producto.
 */
(function (window, document) {
  'use strict';
  if (window.APP_AYUDA_PAGINA) return;

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  function iniciar() {
    var q = document.getElementById('ay-q');
    var grid = document.getElementById('ay-grid');
    var contador = document.getElementById('ay-contador');
    var resultado = document.getElementById('ay-resultado');
    var secciones = document.querySelectorAll('.ay-seccion');

    if (!q) return;

    var tarjetas = [].slice.call(document.querySelectorAll('[data-ay-bloque]'));

    function aplicar() {
      var t = norm(q.value);
      var visibles = 0;
      tarjetas.forEach(function (el) {
        var texto = norm(el.textContent + ' ' + (el.getAttribute('data-ay-bloque') || ''));
        var coincide = !t || texto.indexOf(t) >= 0;
        el.hidden = !coincide;
        if (coincide) visibles += 1;
      });
      if (contador) {
        contador.textContent = visibles + ' resultado' + (visibles === 1 ? '' : 's');
      }
      if (resultado) {
        resultado.textContent = t
          ? (visibles ? 'Mostrando ' + visibles + ' bloque(s) para «' + q.value.trim() + '».'
                      : 'Sin resultados para «' + q.value.trim() + '». Pruebe con otra palabra o abra el panel F1.')
          : '';
      }
      /* Las secciones fijas (flujos, atajos) permanecen siempre visibles. */
      secciones.forEach(function (s) { s.hidden = false; });
      if (grid) grid.hidden = !visibles;
    }

    q.addEventListener('input', aplicar);
    q.addEventListener('search', aplicar);
    aplicar();
  }

  window.APP_AYUDA_PAGINA = { version: '6.1.0' };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})(window, document);
