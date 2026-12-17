/* ==========================================================================
   Finanzas y Contabilidad · capa de interacción 2026
   --------------------------------------------------------------------------
   Mejoras progresivas, sin dependencias y compatibles con CSP estricta:
   - Filtros, orden por columna y exportación CSV en las tablas del módulo.
   - Estados de carga, vacío y error homogéneos.
   - Accesibilidad: anuncios aria-live, foco visible, atajos de teclado.
   - Ajustes concretos de las páginas del módulo (presets, refresco, resumen).
   Si algo falla, se degrada en silencio y la página sigue funcionando.
   ========================================================================== */
(function () {
  'use strict';

  var F = {};
  var TABLAS_SELECTOR = 'table.amp-table, table.mp-tab, table.ep-tab, table.rt-tab, table.cn-tabla';
  var ultimaPropia = 0;
  var pendiente = null;

  /* ------------------------------------------------------------ utilidades */
  function q(s, r) { return (r || document).querySelector(s); }
  function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) { return window.esc(v); }
  function texto(el) { return (el && el.textContent || '').replace(/\s+/g, ' ').trim(); }
  function normaliza(s) {
    return String(s || '').toLowerCase()
      .normalize ? String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      : String(s || '').toLowerCase();
  }
  function aNumero(txt) {
    var t = String(txt || '').replace(/[^\d.,\-]/g, '');
    if (!t || t === '-') return null;
    var tienePunto = t.indexOf('.') >= 0, tieneComa = t.indexOf(',') >= 0;
    if (tienePunto && tieneComa) {
      if (t.lastIndexOf(',') > t.lastIndexOf('.')) t = t.replace(/\./g, '').replace(',', '.');
      else t = t.replace(/,/g, '');
    } else if (tieneComa) {
      var partes = t.split(',');
      t = (partes.length === 2 && partes[1].length !== 3) ? partes.join('.') : partes.join('');
    } else if (tienePunto) {
      var p2 = t.split('.');
      if (p2.length > 2 || (p2.length === 2 && p2[1].length === 3 && p2[0].length > 0 && p2[0].length < 4)) {
        t = p2.join('');
      }
    }
    var n = Number(t);
    return isFinite(n) ? n : null;
  }
  function anunciar(msg) {
    var caja = document.getElementById('fin-live');
    if (!caja) {
      caja = document.createElement('div');
      caja.id = 'fin-live';
      caja.className = 'fin-oculto-visual';
      caja.setAttribute('role', 'status');
      caja.setAttribute('aria-live', 'polite');
      caja.setAttribute('aria-atomic', 'true');
      document.body.appendChild(caja);
    }
    caja.textContent = '';
    window.setTimeout(function () { caja.textContent = String(msg || ''); }, 30);
  }
  F.anunciar = anunciar;
  F.esc = esc;
  F.texto = texto;

  /* --------------------------------------------------------------- estados */
  F.soloCargando = function (host, filas, columnas) {
    if (!host) return;
    var html = '';
    for (var i = 0; i < (filas || 4); i++) {
      html += '<tr height="30"><td colspan="' + (columnas || 6) + '" style="border:0;padding:3px 0">' +
        '<div class="fin-skel"></div></td></tr>';
    }
    host.innerHTML = html;
  };
  F.vacio = function (host, mensaje, detalle) {
    if (!host) return;
    var fila = host.tagName === 'TBODY' ? document.createElement('tr') : null;
    if (fila) {
      fila.className = 'fin-tr-vacio';
      fila.innerHTML = '<td colspan="' + (host.closest('table') ?
        host.closest('table').tHead.rows[0].cells.length : 8) + '">' +
        '<div class="fin-vacio"><span class="fin-vacio-icono" aria-hidden="true">◇</span>' +
        '<b>' + esc(mensaje || 'Sin datos') + '</b><span>' + esc(detalle || '') + '</span></div></td>';
      host.innerHTML = '';
      host.appendChild(fila);
    } else {
      host.innerHTML = '<div class="fin-vacio"><span class="fin-vacio-icono" aria-hidden="true">◇</span>' +
        '<b>' + esc(mensaje || 'Sin datos') + '</b><span>' + esc(detalle || '') + '</span></div>';
    }
  };
  F.error = function (host, mensaje) {
    if (!host) return;
    host.innerHTML = '<div class="fin-error" role="alert"><span aria-hidden="true">!</span><span>' +
      esc(mensaje || 'No se pudo cargar la información.') + '</span></div>';
  };

  /* ---------------------------------------------------------------- tabla */
  function filasDe(tabla) {
    var cuerpo = tabla.tBodies && tabla.tBodies[0];
    return cuerpo ? Array.prototype.slice.call(cuerpo.rows) : [];
  }
  function esFilaVacia(tr) {
    if (!tr) return true;
    if (tr.className && tr.className.indexOf('fin-tr-vacio') >= 0) return true;
    var tds = tr.cells;
    if (!tds || tds.length === 0) return true;
    if (tds.length === 1 && tds[0].hasAttribute('colspan')) return true;
    return false;
  }
  function celdas(tabla) {
    var ths = tabla.tHead ? Array.prototype.slice.call(tabla.tHead.rows[0].cells) : [];
    return ths;
  }
  function filaTieneControles(tr) {
    return !!(tr && tr.querySelector('input, select, textarea, button'));
  }
  function tablaConControles(tabla) {
    var filas = filasDe(tabla);
    for (var i = 0; i < Math.min(filas.length, 3); i++) {
      if (filaTieneControles(filas[i])) return true;
    }
    return false;
  }

  function mejorTabla(tabla, opciones) {
    if (!tabla || tabla.getAttribute('data-fin-listo') === '1') return;
    if (tabla.closest('#mp-detalle')) return;
    if (tabla.getAttribute('data-fin-omitir') === '1') return;
    opciones = opciones || {};
    var ths = celdas(tabla);
    if (!ths.length) return;
    var cabecera = ths.map(function (th) { return (th.textContent || '').trim(); });
    if (!cabecera.join('').trim()) return;

    var filasTotales = filasDe(tabla);
    if (!filasTotales.length) return;
    var soloPlaceholder = filasTotales.length === 1 && esFilaVacia(filasTotales[0]) &&
      /cargando|sin datos|sin proyectos|cargando…/i.test(texto(filasTotales[0]));
    if (soloPlaceholder) return;
    var filas = filasTotales.filter(function (tr) { return !esFilaVacia(tr); });
    if (!filas.length) return;
    var conControles = tablaConControles(tabla) || opciones.sinOrden;

    /* --- orden por columna ------------------------------------------- */
    ths.forEach(function (th, idx) {
      if (th.querySelector('button, input, select')) return;
      if (th.getAttribute('data-fin-orden') === 'no') return;
      if (conControles) return;
      th.classList.add('fin-th-sort');
      th.setAttribute('aria-sort', 'none');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fin-th';
      btn.setAttribute('data-col', String(idx));
      btn.setAttribute('aria-label', 'Ordenar por ' + (cabecera[idx] || ('columna ' + (idx + 1))));
      while (th.firstChild) btn.appendChild(th.firstChild);
      th.appendChild(btn);
    });
    if (!conControles) {
      tabla.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('.fin-th') : null;
        if (!btn || !tabla.contains(btn)) return;
        var idx = Number(btn.getAttribute('data-col'));
        var th = ths[idx];
        var dir = th.getAttribute('aria-sort') === 'ascending' ? 'desc' : 'asc';
        ths.forEach(function (t) { if (t !== th) t.setAttribute('aria-sort', 'none'); });
        th.setAttribute('aria-sort', dir === 'asc' ? 'ascending' : 'descending');
        ordenarPor(tabla, idx, dir);
        anunciar('Ordenado por ' + (cabecera[idx] || 'columna') + ' ' + (dir === 'asc' ? 'ascendente' : 'descendente'));
      });
    }

    /* --- barra de herramientas --------------------------------------- */
    var tarjeta = tabla.closest('.mp-card, .fin-card, .ep-card, .rt-card, .amp-card, .cn-card, section');
    var yaFiltra = !!(tarjeta && tarjeta.querySelector('input[type="search"]'));
    var sinFiltro = tabla.hasAttribute('data-fin-sinfiltro') || yaFiltra;
    var necesitaHerramientas = filas.length >= 3;
    if (necesitaHerramientas) {
      var destino = tabla.parentNode;
      var caja = document.createElement('div');
      caja.className = 'fin-tabla-tools';
      var nombre = tabla.getAttribute('data-fin-nombre') || (cabecera[0] || 'tabla');
      var idBuscar = 'fin-buscar-' + Math.random().toString(36).slice(2, 8);
      var input = '';
      if (!sinFiltro) {
        input = '<label class="fin-oculto-visual" for="' + idBuscar + '">Filtrar ' + esc(nombre) + '</label>' +
          '<input type="search" id="' + idBuscar + '" placeholder="Filtrar ' + esc(nombre) + '…" autocomplete="off">';
      }
      caja.innerHTML = input +
        '<span class="fin-tabla-cuenta" aria-live="polite"><b>' + filas.length + '</b> de ' + filas.length + ' filas</span>' +
        '<span class="fin-spacer"></span>' +
        '<button type="button" class="fin-btn sm" data-fin-csv="1">Exportar CSV</button>';
      destino.insertBefore(caja, tabla);
      var buscar = caja.querySelector('input[type="search"]');
      var cuenta = caja.querySelector('.fin-tabla-cuenta');
      if (buscar) {
        var aplicar = function () {
          var f = normaliza(buscar.value);
          var visibles = 0;
          filasDe(tabla).forEach(function (tr) {
            if (esFilaVacia(tr)) return;
            var coincide = !f || normaliza(texto(tr)).indexOf(f) >= 0;
            tr.hidden = !coincide;
            if (coincide) visibles += 1;
          });
          cuenta.innerHTML = '<b>' + visibles + '</b> de ' + filas.length + ' filas';
          var foco = tabla.querySelector('.fin-filtrada');
          if (visibles === 0) {
            if (!foco) {
              foco = document.createElement('caption');
              foco.className = 'fin-filtrada';
              tabla.insertBefore(foco, tabla.firstChild);
            }
            foco.textContent = 'Ninguna fila coincide con «' + buscar.value + '».';
          } else if (foco) {
            foco.remove();
          }
        };
        buscar.addEventListener('input', aplicar);
        buscar.addEventListener('keydown', function (ev) {
          if (ev.key === 'Escape') { this.value = ''; aplicar(); }
        });
      }
      caja.querySelector('[data-fin-csv]').addEventListener('click', function () {
        exportarCSV(tabla, nombre);
      });
    }

    tabla.setAttribute('data-fin-listo', '1');
    tabla.classList.add('fin-tabla');
    var envoltorio = tabla.parentNode;
    if (envoltorio && /(^|\s)(mp|ep|rt|amp|cn)-(scroll|scrolltabla)(\s|$)/.test(envoltorio.className || '')) {
      envoltorio.classList.add('fin-tablewrap');
    }
    ultimaPropia = Date.now();
  }

  function ordenarPor(tabla, idx, dir) {
    var cuerpo = tabla.tBodies && tabla.tBodies[0];
    if (!cuerpo) return;
    var filas = filasDe(tabla);
    var datos = [];
    var vacias = [];
    filas.forEach(function (tr) {
      if (esFilaVacia(tr)) { vacias.push(tr); return; }
      var celda = tr.cells[idx];
      var txt = texto(celda);
      var num = null;
      if ((celda && (celda.classList.contains('num') || celda.classList.contains('fin-num'))) ||
        (tabla.tHead && tabla.tHead.rows[0].cells[idx] &&
          tabla.tHead.rows[0].cells[idx].classList.contains('num'))) {
        num = aNumero(txt);
      }
      if (num === null) num = aNumero(txt);
      datos.push({ tr: tr, txt: txt, num: num });
    });
    datos.sort(function (a, b) {
      var va = a.num, vb = b.num;
      if (va !== null && vb !== null) return dir === 'asc' ? va - vb : vb - va;
      if (va === null && vb !== null) return 1;
      if (va !== null && vb === null) return -1;
      return dir === 'asc' ? a.txt.localeCompare(b.txt, 'es') : b.txt.localeCompare(a.txt, 'es');
    });
    datos.forEach(function (d) { cuerpo.appendChild(d.tr); });
    vacias.forEach(function (tr) { cuerpo.appendChild(tr); });
  }

  function exportarCSV(tabla, nombre) {
    try {
      var ths = celdas(tabla);
      var lineas = [];
      lineas.push(ths.map(function (th) { return '"' + texto(th).replace(/"/g, '""') + '"'; }).join(';'));
      filasDe(tabla).forEach(function (tr) {
        if (esFilaVacia(tr) || tr.hidden) return;
        var celdasFila = Array.prototype.slice.call(tr.cells).map(function (td) {
          var t = texto(td);
          if (td.querySelector('input, select')) {
            var c = td.querySelector('input, select');
            t = c.value || t;
          }
          return '"' + t.replace(/"/g, '""') + '"';
        });
        lineas.push(celdasFila.join(';'));
      });
      var contenido = '\ufeff' + lineas.join('\r\n');
      var blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = (nombre || 'portafolio-finanzas').toString()
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.csv';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 600);
      anunciar('Exportación CSV generada: ' + a.download);
    } catch (e) {
      anunciar('No se pudo exportar la tabla.');
    }
  }
  F.exportarCSV = exportarCSV;

  /* ------------------------------------------------------- auto-mejora DOM */
  function asegurarAlcance(raiz) {
    qa('table th', raiz || document).forEach(function (th) {
      if (!th.hasAttribute('scope')) th.setAttribute('scope', 'col');
    });
  }
  function mejorarTodo(raiz) {
    asegurarAlcance(raiz);
    var tablas = qa(TABLAS_SELECTOR, raiz || document);
    tablas.forEach(function (t) {
      try { mejorTabla(t, { filtro: true }); } catch (e) { /* degradar */ }
    });
    qa('table[data-fin-tabla]', raiz || document).forEach(function (t) {
      try { mejorTabla(t, { filtro: true }); } catch (e) { /* degradar */ }
    });
  }
  function observar() {
    var raiz = q('main') || document.body;
    if (!raiz || typeof MutationObserver === 'undefined') return;
    var obs = new MutationObserver(function () {
      if (Date.now() - ultimaPropia < 250) return;
      if (pendiente) window.clearTimeout(pendiente);
      pendiente = window.setTimeout(function () { mejorarTodo(raiz); }, 140);
    });
    obs.observe(raiz, { childList: true, subtree: true });
  }

  /* --------------------------------------------------------------- atajos */
  function atajos() {
    document.addEventListener('keydown', function (ev) {
      var enCampo = /^(input|textarea|select)$/i.test((ev.target && ev.target.tagName) || '');
      if (ev.key === '/' && !enCampo && !ev.ctrlKey && !ev.metaKey) {
        var buscar = q('.fin-tabla-tools input[type="search"]');
        if (buscar) { ev.preventDefault(); buscar.focus(); }
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        var b2 = q('.fin-tabla-tools input[type="search"]');
        if (b2) { ev.preventDefault(); b2.focus(); }
      }
    });
  }

  /* ------------------------------------------- ajustes por página/tablero */
  function chipsPreset() {
    qa('[data-fin-preset]').forEach(function (chip) {
      if (chip.getAttribute('data-fin-unido') === '1') return;
      chip.setAttribute('data-fin-unido', '1');
      chip.addEventListener('click', function () {
        var grupo = chip.parentNode;
        qa('[data-fin-preset]', grupo).forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        chip.setAttribute('aria-pressed', 'true');
        var valores;
        try { valores = JSON.parse(chip.getAttribute('data-fin-preset')); } catch (e) { valores = {}; }
        Object.keys(valores || {}).forEach(function (sel) {
          var campo = q(sel);
          if (!campo) return;
          campo.value = valores[sel];
          campo.dispatchEvent(new Event('input', { bubbles: true }));
          campo.dispatchEvent(new Event('change', { bubbles: true }));
        });
        anunciar('Parámetros aplicados: ' + (chip.textContent || '').trim());
      });
    });
  }

  function refrescar() {
    qa('[data-fin-accion]').forEach(function (btn) {
      if (btn.getAttribute('data-fin-unido') === '1') return;
      btn.setAttribute('data-fin-unido', '1');
      btn.addEventListener('click', function () {
        var accion = btn.getAttribute('data-fin-accion');
        if (accion === 'imprimir') { window.print(); return; }
        if (accion === 'recargar') {
          var recarga = window.PFIN_RECARGAR || window.MP_MODELO_RECARGAR ||
            window.EP_RECARGAR || window.FIN_RECARGAR;
          var boton = q('#opt-run, #om-run, #fin-run, #ct-run, #rt-cargar, [data-fin-run]');
          btn.classList.add('fin-busy');
          window.setTimeout(function () { btn.classList.remove('fin-busy'); }, 2200);
          if (typeof recarga === 'function') { recarga(); anunciar('Datos actualizados.'); return; }
          if (boton) { boton.click(); anunciar('Datos actualizados.'); return; }
          location.reload();
          return;
        }
      });
    });
  }

  /* Estado de ejecución de botones que lanzan cálculos asíncronos. */
  function ejecucion() {
    qa('[data-fin-run]').forEach(function (btn) {
      if (btn.getAttribute('data-fin-unido') === '1') return;
      btn.setAttribute('data-fin-unido', '1');
      btn.addEventListener('click', function () {
        var destino = q(btn.getAttribute('data-fin-run'));
        var estado = q(btn.getAttribute('data-fin-estado'));
        var limpiar = function () {
          btn.removeAttribute('aria-busy');
          btn.classList.remove('fin-busy');
          if (estado && estado.getAttribute('data-fin-fin') !== '1') {
            estado.textContent = '';
            estado.className = '';
          }
        };
        btn.setAttribute('aria-busy', 'true');
        btn.classList.add('fin-busy');
        if (estado) { estado.textContent = 'Calculando…'; estado.className = 'fin-loading'; }
        window.setTimeout(limpiar, 15000);
        if (destino && typeof MutationObserver !== 'undefined') {
          var obs = new MutationObserver(function () {
            limpiar();
            obs.disconnect();
            anunciar('Resultados actualizados.');
          });
          obs.observe(destino, { childList: true, subtree: true });
          window.setTimeout(function () { obs.disconnect(); }, 15000);
        }
      });
    });
  }

  /* Resumen en lenguaje natural para los optimizadores. */
  function resumenOptimizador(prefijo) {
    var kpis = q('#' + prefijo + '-kpis');
    if (!kpis) return;
    var resumen = q('#' + prefijo + '-resumen');
    if (!resumen) {
      resumen = document.createElement('div');
      resumen.id = prefijo + '-resumen';
      resumen.className = 'fin-aviso';
      resumen.setAttribute('role', 'status');
      resumen.setAttribute('aria-live', 'polite');
      kpis.parentNode.insertBefore(resumen, kpis.nextSibling);
    }
    var pintar = function () {
      var cajas = qa('.amp-kpi', kpis);
      if (!cajas.length) return;
      var mapa = {};
      cajas.forEach(function (c) {
        var et = texto(c.querySelector('.l'));
        var val = texto(c.querySelector('.v'));
        if (et) mapa[normaliza(et)] = val;
      });
      var proyectos = mapa.proyectos || '';
      var costo = mapa.costo || '';
      var valor = mapa.valor || '';
      var optimo = mapa['optimo demostrado'] || '';
      if (!proyectos) return;
      var frase = 'La recomendación financia ' + proyectos + ' proyecto(s) con ' + costo +
        ' de costo y ' + valor + ' de valor. ';
      if (optimo) {
        frase += /^s/i.test(optimo) ?
          'El óptimo está demostrado (sin brecha conocida). ' :
          'El óptimo no pudo demostrarse dentro del límite de cómputo; se informa la mejor solución encontrada. ';
      }
      frase += 'Los mandatorios se conservan siempre; el resultado es una recomendación no vinculante.';
      resumen.textContent = frase;
    };
    pintar();
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(pintar).observe(kpis, { childList: true, subtree: true });
    }
  }

  function modeloPortafolio() {
    var contenido = q('#mp-contenido');
    if (!contenido) return;
    /* Estado de carga accesible de la primera pintura. */
    var aviso = q('#mp-aviso');
    if (aviso && !q('#mp-contenido .mp-card')) {
      var skel = document.createElement('div');
      skel.className = 'fin-skel-kpis';
      skel.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 6; i++) {
        var s = document.createElement('div');
        s.className = 'fin-skel fin-skel-kpi';
        skel.appendChild(s);
      }
      contenido.parentNode.insertBefore(skel, contenido);
      var quitar = function () {
        if (q('#mp-contenido .mp-card')) { skel.remove(); }
        else { window.setTimeout(quitar, 200); }
      };
      window.setTimeout(quitar, 150);
    }
    /* Fila de la tabla de catálogo: accesible por teclado. */
    document.addEventListener('keydown', function (ev) {
      var fila = ev.target && ev.target.closest ? ev.target.closest('tr[data-pid]') : null;
      if (!fila) return;
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        fila.click();
      }
    });
    var obs = new MutationObserver(function () {
      qa('tr[data-pid]', contenido).forEach(function (tr) {
        if (tr.getAttribute('data-fin-foco') === '1') return;
        tr.setAttribute('data-fin-foco', '1');
        tr.setAttribute('tabindex', '0');
        tr.setAttribute('role', 'button');
        tr.setAttribute('aria-label', 'Abrir detalle del proyecto ' + (tr.cells[0] ? texto(tr.cells[0]) : ''));
      });
    });
    if (typeof MutationObserver !== 'undefined') {
      obs.observe(contenido, { childList: true, subtree: true });
    }
  }

  function portafolioInicio() {
    qa('[data-fin-accion]').forEach(function (btn) {
      if (btn.getAttribute('data-fin-accion') === 'recargar' && !window.PFIN_RECARGAR) {
        /* se resuelve cuando portafolio_inicio.js expone el recargador */
      }
    });
    var kpiFila = q('#pfin-prioridades');
    if (kpiFila) {
      var obs = new MutationObserver(function () {
        qa('.pfin-prio-fila', kpiFila).forEach(function (fila) {
          if (fila.getAttribute('data-fin-et') === '1') return;
          fila.setAttribute('data-fin-et', '1');
          fila.setAttribute('role', 'listitem');
        });
        kpiFila.setAttribute('role', 'list');
      });
      if (typeof MutationObserver !== 'undefined') {
        obs.observe(kpiFila, { childList: true, subtree: true });
      }
    }
  }

  function contabilidad() {
    qa('[data-fin-preset]').forEach(function () { /* chips genéricos */ });
  }

  /* --------------------------------------------------------------- arranque */
  function iniciar() {
    try {
      document.body.classList.add('fin-page');
      chipsPreset();
      refrescar();
      ejecucion();
      mejorarTodo(document);
      observar();
      atajos();

      if (document.getElementById('opt-kpis')) { resumenOptimizador('opt'); }
      if (document.getElementById('om-kpis')) { resumenOptimizador('om'); }
      if (document.getElementById('mp-contenido')) { modeloPortafolio(); }
      if (document.getElementById('pfin-titulo')) { portafolioInicio(); }
      if (document.getElementById('ct-balance')) { contabilidad(); }

      /* Primer anuncio de disponibilidad para lectores de pantalla. */
      var principal = q('main');
      if (principal) { principal.setAttribute('data-fin-mejorado', '1'); }
    } catch (e) { /* la página sigue operativa */ }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
  window.FinUI = F;
})();
