/* Indicador de pulsación para botones y enlaces de acción — V6.1 */
(function () {
    'use strict';
    if (window.__APP_PRESS__) return;
    window.__APP_PRESS__ = true;

    var SELECTOR = 'button, input[type="button"], input[type="submit"], input[type="reset"], ' +
        '[role="button"], a.btn, a.button, a.ep-btn, a.mp-btn, a.rt-btn, a.ag-btn, ' +
        'a.cg-btn, a.sy-btn, a.asi-boton, a.ux42-btn';

    function marcar(el, activo) {
        if (!el) return;
        if (activo) el.classList.add('gestion-pressed');
        else el.classList.remove('gestion-pressed');
    }

    document.addEventListener('pointerdown', function (ev) {
        var el = ev.target && ev.target.closest ? ev.target.closest(SELECTOR) : null;
        if (!el || el.disabled) return;
        marcar(el, true);
    }, { passive: true });

    ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(function (tipo) {
        document.addEventListener(tipo, function (ev) {
            var el = ev.target && ev.target.closest ? ev.target.closest(SELECTOR) : null;
            if (el) setTimeout(function () { marcar(el, false); }, 120);
        }, true);
    });

    document.addEventListener('keydown', function (ev) {
        if (ev.key !== ' ' && ev.key !== 'Enter') return;
        var el = document.activeElement;
        if (el && el.matches && el.matches(SELECTOR)) marcar(el, true);
    });

    document.addEventListener('keyup', function (ev) {
        if (ev.key !== ' ' && ev.key !== 'Enter') return;
        var el = document.activeElement;
        if (el && el.matches && el.matches(SELECTOR)) setTimeout(function () { marcar(el, false); }, 120);
    });
})();
