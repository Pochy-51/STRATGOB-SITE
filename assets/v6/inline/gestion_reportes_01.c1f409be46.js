/* V6.1 · ARQ-07: extraído de gestion_reportes (bloque inline) */

/* ============================================================================
   A15 · Paquetes ejecutivos — capa de interfaz
   Consume /api/reportes/paquetes/informe-mensual y /board-pack. Todo el
   cálculo y los controles viven en el backend; la página solo pinta.
   ============================================================================ */
(function (window, document) {
  'use strict';
  if (window.APP_A15) { return; }

  var API = '/api/reportes/paquetes';
  var estado = { periodo: '2026-10', informe: null, board: null };
  var $ = function (id) { return document.getElementById(id); };

  function esc(v) { return window.esc(v); }

  function aviso(texto, tipo) {
    var caja = $('a15-err');
    caja.className = 'a15-aviso show ' + (tipo || 'ok');
    caja.textContent = texto;
  }
  function limpiarAviso() { $('a15-err').className = 'a15-aviso'; }

  function json(ruta) {
    return fetch(API + ruta, { credentials: 'same-origin' }).then(function (r) {
      return r.json().then(function (datos) {
        if (!r.ok || !datos || datos.ok === false) {
          throw new Error((datos && datos.error) || ('HTTP ' + r.status));
        }
        return datos;
      });
    });
  }

  /* ---------------- controles ---------------- */
  function pintarControles(informe, board) {
    var todos = (informe.controles || []).concat(board.controles || []);
    var fallos = todos.filter(function (c) { return c.estado === 'fallo'; }).length;
    var avisos = todos.filter(function (c) { return c.estado === 'aviso'; }).length;
    var caja = $('a15-controles');
    caja.innerHTML = todos.map(function (c) {
      return '<div class="a15-control ' + esc(c.estado) + '" data-control="' + esc(c.id) + '">' +
        '<div class="cab"><span>' + esc(c.control) + '</span>' +
        '<span class="a15-badge ' + esc(c.estado) + '">' + esc(c.estado) + '</span></div>' +
        '<div class="desc">' + esc(c.descripcion) + '</div>' +
        '<div class="ev">' + esc(c.evidencia) + '</div></div>';
    }).join('');
    var badge = $('a15-controles-badge');
    badge.className = 'a15-badge ' + (fallos ? 'fallo' : (avisos ? 'aviso' : 'ok'));
    badge.textContent = fallos ? (fallos + ' fallo(s)') : (avisos ? (avisos + ' aviso(s)') : (todos.length + ' en verde'));
    $('a15-controles-sub').textContent = todos.length + ' controles del informe y del board pack · ' +
      (fallos ? fallos + ' en fallo' : 'ninguno en fallo');
  }

  /* ---------------- bloques del documento ---------------- */
  function esNumero(texto) {
    return /^[-+]?[\d.,]+(%|\s*%)?$/.test(String(texto || '').trim());
  }

  function tabla(bloque) {
    var columnas = bloque.columnas || [];
    var filas = bloque.filas || [];
    var cab = '<tr>' + columnas.map(function (c) {
      return '<th scope="col">' + esc(c) + '</th>';
    }).join('') + '</tr>';
    var cuerpo = filas.map(function (fila) {
      return '<tr>' + (Array.isArray(fila) ? fila : Object.keys(fila).map(function (k) { return fila[k]; }))
        .map(function (celda) {
          var num = esNumero(celda) ? ' class="num"' : '';
          return '<td' + num + '>' + esc(celda) + '</td>';
        }).join('') + '</tr>';
    }).join('') || '<tr><td colspan="' + Math.max(1, columnas.length) + '">Sin filas.</td></tr>';
    var fuente = bloque.fuente ? '<div class="a15-fuente">Fuente: <b>' + esc(bloque.fuente) +
      '</b> · Fecha: ' + esc(bloque.fecha) + (bloque.nota ? ' · ' + esc(bloque.nota) : '') + '</div>' : '';
    return '<div class="a15-tabla-wrap"><table class="a15-tabla">' +
      '<caption>' + esc(bloque.titulo || 'Tabla del paquete') + '</caption>' +
      '<thead>' + cab + '</thead><tbody>' + cuerpo + '</tbody></table></div>' + fuente;
  }

  function cifra(c) {
    return '<div class="a15-cifra" data-fuente="' + esc(c.fuente) + '" data-fecha="' + esc(c.fecha) + '">' +
      '<div class="v">' + esc(c.valor) + '</div>' +
      '<div class="l">' + esc(c.etiqueta) + '</div>' +
      '<div class="f"><b>Fuente:</b> ' + esc(c.fuente) + '<br><b>Fecha:</b> ' + esc(c.fecha) + '</div></div>';
  }

  function bloque(b) {
    var titulo = b.titulo ? '<h3>' + esc(b.titulo) + '</h3>' : '';
    var contenido = '';
    if (b.tipo === 'texto') {
      contenido = '<p>' + esc(b.texto) + '</p>';
    } else if (b.tipo === 'kpis') {
      contenido = '<div class="a15-kpis">' + (b.items || []).map(cifra).join('') + '</div>';
    } else if (b.tipo === 'tabla') {
      contenido = tabla(b);
    } else if (b.tipo === 'lista') {
      contenido = '<ul class="a15-lista">' + (b.items || []).map(function (it) {
        return '<li>' + esc(it.texto || it) + '</li>';
      }).join('') + '</ul>';
    }
    var fuente = (b.tipo !== 'tabla' && b.fuente) ?
      '<div class="a15-fuente">Fuente: <b>' + esc(b.fuente) + '</b> · Fecha: ' + esc(b.fecha) + '</div>' : '';
    return '<div class="a15-bloque a15-bloque-' + esc(b.tipo) + '">' + titulo + contenido + fuente + '</div>';
  }

  /* ---------------- informe de 8 páginas ---------------- */
  function pintarInforme(doc) {
    var total = doc.total_paginas || (doc.paginas || []).length;
    $('a15-informe').innerHTML = (doc.paginas || []).map(function (pagina) {
      var cuerpo = (pagina.bloques || []).map(bloque).join('');
      return '<article class="a15-pagina" data-pagina="' + pagina.numero + '">' +
        '<div class="a15-pagina-cab">' +
          '<div><h2>' + esc(pagina.titulo) + '</h2>' +
          '<div class="a15-psub">' + esc(pagina.subtitulo) + '</div></div>' +
          '<span class="a15-num">Página ' + pagina.numero + ' de ' + total + '</span>' +
        '</div>' +
        '<div class="a15-pagina-cuerpo">' + cuerpo + '</div>' +
        '<div class="a15-pagina-pie">Fuente: ' + esc(pagina.fuente) +
          ' · Fecha de datos: ' + esc(pagina.fecha) + ' · Versión ' + esc(doc.version) +
          ' · Documento piloto, no producción.</div>' +
      '</article>';
    }).join('');
    $('a15-informe-sub').textContent = 'Informe mensual ' + doc.periodo.periodo +
      ' · ' + total + ' páginas · corte de datos ' + doc.fecha_corte +
      ' · publicación estimada ' + doc.periodo.publicacion_estimada;
    $('a15-informe-pie').textContent = 'Periodo ' + doc.periodo.periodo +
      ' · ' + total + ' páginas · no producción';
  }

  /* ---------------- board pack de 12 láminas ---------------- */
  function pintarLamina(lamina, total) {
    var cuerpo = (lamina.bloques || []).map(bloque).join('');
    var notas = (lamina.notas_presentador || []).map(function (n) {
      return '<li>' + esc(n) + '</li>';
    }).join('');
    return '<article class="a15-lamina" data-lamina="' + lamina.numero + '">' +
      '<div class="a15-lamina-cab"><h4>' + esc(lamina.titulo) + '</h4>' +
      '<span class="n">Lámina ' + lamina.numero + ' / ' + total + '</span></div>' +
      '<p class="a15-lsub">' + esc(lamina.subtitulo) + '</p>' +
      '<div class="a15-lamina-cuerpo">' + cuerpo + '</div>' +
      '<div class="a15-notas"><b>Notas del presentador</b><ul>' + notas + '</ul></div>' +
      '<div class="pie">Fuente: ' + esc(lamina.fuente) + ' · Fecha: ' + esc(lamina.fecha) + '</div>' +
    '</article>';
  }

  function pintarBoard(doc) {
    var total = doc.total_laminas || (doc.laminas || []).length;
    $('a15-board').innerHTML = (doc.laminas || []).map(function (lamina) {
      return pintarLamina(lamina, total);
    }).join('');
    $('a15-board-sub').textContent = 'Board pack ' + doc.periodo.periodo + ' · ' + total +
      ' láminas · ' + doc.fecha_corte + ' · PPTX generado en el backend sin dependencias';
    $('a15-board-pie').textContent = total + ' láminas · versión ' + doc.version;
    $('a15-pptx').href = API + '/board-pack.pptx?periodo=' + encodeURIComponent(estado.periodo);
  }

  /* ---------------- flujo ---------------- */
  function cargar(periodo) {
    estado.periodo = periodo || estado.periodo || '2026-10';
    limpiarAviso();
    $('a15-estado').textContent = 'Generando el paquete ' + estado.periodo + '…';
    $('a15-pptx').href = API + '/board-pack.pptx?periodo=' + encodeURIComponent(estado.periodo);
    var consulta = '?periodo=' + encodeURIComponent(estado.periodo);
    return Promise.all([json('/informe-mensual' + consulta), json('/board-pack' + consulta)])
      .then(function (resultados) {
        estado.informe = resultados[0];
        estado.board = resultados[1];
        pintarControles(estado.informe, estado.board);
        pintarInforme(estado.informe);
        pintarBoard(estado.board);
        var fallos = (estado.informe.controles || []).concat(estado.board.controles || [])
          .filter(function (c) { return c.estado === 'fallo'; }).length;
        $('a15-estado').textContent = 'Informe y board pack generados · Periodo ' +
          estado.informe.periodo.periodo + ' · corte ' + estado.informe.fecha_corte +
          (fallos ? ' · ' + fallos + ' control(es) en fallo' : ' · controles en verde');
        if (fallos) {
          aviso('El paquete se generó con ' + fallos + ' control(es) en fallo: revise la sección de controles.', 'error');
        }
        document.documentElement.setAttribute('data-a15-periodo', estado.informe.periodo.periodo);
        return estado;
      })
      .catch(function (error) {
        $('a15-estado').textContent = 'No se pudo generar el paquete';
        aviso('No se pudo generar el paquete ejecutivo: ' + error.message, 'error');
        throw error;
      });
  }

  function iniciar() {
    $('a15-generar').addEventListener('click', function () {
      cargar($('a15-periodo').value).catch(function () { /* ya se avisó */ });
    });
    $('a15-periodo').addEventListener('change', function () {
      cargar($('a15-periodo').value).catch(function () { /* ya se avisó */ });
    });
    $('a15-imprimir').addEventListener('click', function () { window.print(); });
    cargar($('a15-periodo').value).catch(function () { /* ya se avisó */ });
  }

  window.APP_A15 = {
    cargar: cargar,
    estado: function () { return estado; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})(window, document);
