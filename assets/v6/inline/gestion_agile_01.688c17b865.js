/* V6.1 · ARQ-07: extraído de gestion_agile (bloque inline) */

/* B7 · métricas ágiles — tendencia, comparación y pronóstico ().
   Script en línea: el perímetro autoriza este bloque por huella SHA-256. */
(function (window, document) {
  'use strict';
  var API = '/api/agile/panel';
  var estado = {datos: null, equipo: '', ventana: 6, horizonte: 3, cargado: false};

  function $(sel) { return document.querySelector(sel); }
  function esc(valor) { return window.esc(valor); }
  function num(valor, decimales) {
    var n = Number(valor);
    return isFinite(n) ? n.toLocaleString('es-DO', {maximumFractionDigits: decimales == null ? 1 : decimales}) : '—';
  }
  function pc(valor) {
    var n = Number(valor);
    return isFinite(n) ? Math.round(n) + '%' : '—';
  }
  function chip(valor) {
    var clase = /^(mejora|estable|deterioro|alta|media|baja)$/.test(String(valor)) ? String(valor) : '';
    return '<span class="b7-chip ' + clase + '">' + esc(valor) + '</span>';
  }
  function api(ruta) {
    return fetch(ruta, {credentials: 'same-origin', cache: 'no-store'}).then(function (respuesta) {
      return respuesta.json().catch(function () { return {}; }).then(function (datos) {
        return {estado: respuesta.status, datos: datos || {}};
      });
    });
  }

  function aviso(texto, error) {
    var caja = $('#b7-aviso');
    if (!caja) { return; }
    caja.textContent = texto || '';
    caja.className = 'b7-aviso' + (error ? ' b7-error' : '');
    caja.style.display = texto ? 'block' : 'none';
  }

  function equipoActual() {
    if (!estado.datos) { return null; }
    var equipos = estado.datos.equipos || [];
    if (!equipos.length) { return null; }
    var nombre = estado.equipo || equipos[0];
    var filas = (estado.datos.tendencia || {}).equipos || [];
    for (var i = 0; i < filas.length; i += 1) {
      if (filas[i].equipo === nombre) { return filas[i]; }
    }
    return filas[0] || null;
  }

  function filaComparacion(nombre) {
    var filas = ((estado.datos || {}).comparacion || {}).equipos || [];
    for (var i = 0; i < filas.length; i += 1) {
      if (filas[i].equipo === nombre) { return filas[i]; }
    }
    return null;
  }

  function filaPronostico(nombre) {
    var filas = ((estado.datos || {}).pronostico || {}).equipos || [];
    for (var i = 0; i < filas.length; i += 1) {
      if (filas[i].equipo === nombre) { return filas[i]; }
    }
    return null;
  }

  function sprintsEquipo(nombre) {
    var sprints = (estado.datos || {}).sprints || [];
    if (!nombre) { return sprints.slice(); }
    return sprints.filter(function (s) { return s.equipo === nombre; });
  }

  function poblarEquipos() {
    var select = $('#b7-equipo');
    var equipos = (estado.datos || {}).equipos || [];
    if (!estado.equipo && equipos.length) {
      /* Por defecto se muestra el equipo con más sprints en la ventana. */
      var filas = (estado.datos.tendencia || {}).equipos || [];
      var elegido = filas[0];
      for (var i = 1; i < filas.length; i += 1) {
        if ((filas[i].puntos || 0) > ((elegido || {}).puntos || 0)) { elegido = filas[i]; }
      }
      estado.equipo = (elegido || {}).equipo || equipos[0];
    }
    select.innerHTML = equipos.map(function (nombre) {
      return '<option value="' + esc(nombre) + '"' +
        (nombre === estado.equipo ? ' selected' : '') + '>' + esc(nombre) + '</option>';
    }).join('') || '<option value="">Sin equipos</option>';
  }

  function pintarEstado() {
    if (!estado.datos) { return; }
    var texto = 'Panel actualizado · fuente ' + estado.datos.fuente +
      ' · equipo ' + (equipoActual() || {}).equipo +
      ' · ventana ' + estado.datos.ventana + ' sprints' +
      ' · horizonte ' + estado.datos.horizonte +
      ' · corte ' + estado.datos.actualizado + ' · uso interno';
    $('#b7-estado').textContent = texto;
    $('#b7-badge-fuente').textContent = 'fuente: ' + estado.datos.fuente;
    $('#b7-badge-no-prod').textContent = 'Uso interno';
  }

  function pintarKpis() {
    var tendencia = equipoActual();
    var comparada = tendencia ? filaComparacion(tendencia.equipo) : null;
    var pronostico = tendencia ? filaPronostico(tendencia.equipo) : null;
    var proximos = (pronostico || {}).proximos || [];
    var siguiente = proximos[0] || {};
    var tarjetas = [
      ['velocidad', num((tendencia || {}).media_velocidad), 'Velocidad media (puntos/sprint)'],
      ['throughput', num((tendencia || {}).throughput_medio), 'Throughput (issues/sprint)'],
      ['predictibilidad', pc((tendencia || {}).predictibilidad_media), 'Predictibilidad media'],
      ['lead', num((comparada || {}).lead_time_medio) + ' d', 'Lead time medio'],
      ['cycle', num((comparada || {}).cycle_time_medio) + ' d', 'Cycle time medio'],
      ['pronostico', num(siguiente.velocidad_estimada), 'Pronóstico próxima iteración']
    ];
    $('#b7-kpis').innerHTML = tarjetas.map(function (t) {
      return '<div class="b7-kpi" data-kpi="' + t[0] + '"><div class="v">' + t[1] +
        '</div><div class="l">' + esc(t[2]) + '</div></div>';
    }).join('');
  }

  function pintarTendencia() {
    var fila = equipoActual();
    var caja = $('#b7-tendencia-barras');
    var meta = $('#b7-tendencia-meta');
    if (!fila) {
      caja.innerHTML = '<p class="b7-nota">Sin sprints para el equipo seleccionado.</p>';
      meta.textContent = '—';
      $('#b7-tendencia-sub').textContent = 'Sin datos';
      return;
    }
    var serie = fila.serie || [];
    var predichos = fila.predichos || [];
    var ancho = Math.max(560, serie.length * 96);
    var alto = 230;
    var margenX = 34;
    var margenY = 26;
    var valores = serie.map(function (s) { return Number(s.completado) || 0; })
      .concat(serie.map(function (s) { return Number(s.comprometido) || 0; }))
      .concat(predichos.map(Number));
    var maximo = Math.max.apply(null, valores.concat([1])) * 1.12;
    function x(i) { return margenX + (i + 0.5) * ((ancho - 2 * margenX) / serie.length); }
    function y(valor) { return alto - margenY - (Number(valor) / maximo) * (alto - 2 * margenY); }
    var anchoBarra = Math.min(26, Math.max(10, (ancho - 2 * margenX) / serie.length / 3));
    var barras = serie.map(function (sprint, indice) {
      var cx = x(indice);
      return '<g data-sprint="' + esc(sprint.sprint) + '">' +
        '<title>' + esc(sprint.sprint) + ' · completado ' + num(sprint.completado) + ' de ' + num(sprint.comprometido) + '</title>' +
        '<rect class="b7-barra-comprometido" x="' + (cx - anchoBarra) + '" y="' + y(sprint.comprometido) +
        '" width="' + anchoBarra + '" height="' + Math.max(1, alto - margenY - y(sprint.comprometido)) +
        '" rx="3" fill="#93c5fd" opacity=".85"></rect>' +
        '<rect class="b7-barra" data-sprint="' + esc(sprint.sprint) + '" x="' + (cx + 2) + '" y="' + y(sprint.completado) +
        '" width="' + anchoBarra + '" height="' + Math.max(1, alto - margenY - y(sprint.completado)) +
        '" rx="3" fill="#00529B"></rect>' +
        '<text x="' + cx + '" y="' + (alto - 8) + '" font-size="9" fill="#5b6b80" text-anchor="middle">' +
        esc(String(sprint.sprint).replace(/Sprint /, 'S')) + '</text></g>';
    }).join('');
    var puntos = predichos.map(function (valor, indice) { return x(indice) + ',' + y(valor); }).join(' ');
    var linea = '<polyline id="b7-tendencia-linea" points="' + puntos +
      '" fill="none" stroke="#0A7ABF" stroke-width="2" stroke-dasharray="6 4"></polyline>';
    var promedio = Number(fila.media_velocidad) || 0;
    var lineaPromedio = '<line id="b7-tendencia-promedio" x1="' + margenX + '" x2="' + (ancho - margenX) +
      '" y1="' + y(promedio) + '" y2="' + y(promedio) +
      '" stroke="#5b6b80" stroke-width="1" stroke-dasharray="2 4"></line>' +
      '<text x="' + (ancho - margenX - 2) + '" y="' + (y(promedio) - 4) +
      '" font-size="9" fill="#5b6b80" text-anchor="end">media ' + num(promedio) + '</text>';
    caja.innerHTML = '<svg class="b7-svg" viewBox="0 0 ' + ancho + ' ' + alto +
      '" width="' + ancho + '" height="' + alto + '" role="img" aria-label="Velocidad por sprint del equipo ' +
      esc(fila.equipo) + '">' + barras + lineaPromedio + linea + '</svg>';
    $('#b7-tendencia-sub').textContent = fila.equipo + ' · ' + serie.length +
      ' sprint(s) · ' + (fila.direccion || '—');
    meta.textContent = 'Pendiente ' + num(fila.pendiente, 2) + ' puntos/sprint (' +
      num(fila.pendiente_pct) + ' %), R² ' + num(fila.r2, 2) + ', dirección ' +
      (fila.direccion || '—') + '. La línea punteada es el ajuste lineal; la discontinua gris, la media.';
    var filas = ((estado.datos.tendencia || {}).equipos || []);
    $('#b7-tendencia-tabla tbody').innerHTML = filas.map(function (item) {
      var clase = item.direccion === 'mejora' ? 'mejora' : (item.direccion === 'deterioro' ? 'deterioro' : 'estable');
      return '<tr data-equipo="' + esc(item.equipo) + '">' +
        '<td>' + esc(item.equipo) + '</td>' +
        '<td class="num">' + num(item.puntos, 0) + '</td>' +
        '<td class="num">' + num(item.media_velocidad) + '</td>' +
        '<td class="num">' + num(item.pendiente, 2) + '</td>' +
        '<td class="num">' + num(item.r2, 2) + '</td>' +
        '<td><span class="b7-chip ' + clase + '">' + esc(item.direccion) + '</span></td>' +
        '<td class="num">' + num(item.racha, 0) + '</td>' +
        '<td class="num">' + pc(item.predictibilidad_media) + '</td></tr>';
    }).join('') || '<tr><td colspan="8" class="b7-nota">Sin equipos.</td></tr>';
  }

  function pintarComparacion() {
    var bloque = (estado.datos || {}).comparacion || {};
    var filas = (bloque.equipos || []).slice().sort(function (a, b) { return a.posicion - b.posicion; });
    var referencia = bloque.referencia || {};
    $('#b7-comparacion-sub').textContent = filas.length + ' equipo(s) · referencia ' +
      num(referencia.velocidad_media) + ' puntos/sprint · ventana ' +
      (estado.datos || {}).ventana + ' sprints';
    $('#b7-lider').textContent = 'lider: ' + ((bloque.lider || {}).equipo || '—');
    $('#b7-estable').textContent = 'más estable: ' + ((bloque.mas_estable || {}).equipo || '—');
    $('#b7-comparacion-tabla tbody').innerHTML = filas.map(function (item) {
      var clase = item.direccion === 'mejora' ? 'mejora' : (item.direccion === 'deterioro' ? 'deterioro' : 'estable');
      var avance = Math.max(0, Math.min(100, item.estabilidad));
      return '<tr data-equipo="' + esc(item.equipo) + '">' +
        '<td class="num">' + num(item.posicion, 0) + '</td>' +
        '<td>' + esc(item.equipo) + '</td>' +
        '<td class="num">' + num(item.velocidad_media) + '</td>' +
        '<td class="num">' + (item.delta_velocidad_pct >= 0 ? '+' : '') + num(item.delta_velocidad_pct) + '%</td>' +
        '<td class="num">' + pc(item.predictibilidad_media) + '</td>' +
        '<td class="num">' + num(item.lead_time_medio) + ' d</td>' +
        '<td class="num">' + num(item.cycle_time_medio) + ' d</td>' +
        '<td><div class="b7-barra"><i class="' + (avance >= 85 ? 'ok' : (avance < 70 ? 'bad' : '')) +
        '" style="width:' + avance + '%"></i></div><div class="b7-nota">' + pc(item.estabilidad) + '</div></td>' +
        '<td><span class="b7-chip ' + clase + '">' + esc(item.direccion) + '</span></td></tr>';
    }).join('') || '<tr><td colspan="9" class="b7-nota">Sin comparación.</td></tr>';
    $('#b7-comparacion-nota').textContent = bloque.criterio || '—';
  }

  function pintarPronostico() {
    var equipo = equipoActual();
    var fila = equipo ? filaPronostico(equipo.equipo) : null;
    var bloque = (estado.datos || {}).pronostico || {};
    var caja = $('#b7-pronostico');
    if (!fila) {
      caja.innerHTML = '<p class="b7-nota">Sin pronóstico para el equipo seleccionado.</p>';
      $('#b7-pronostico-sub').textContent = 'Sin datos';
    } else {
      var proximos = fila.proximos || [];
      var maximo = Math.max.apply(null, proximos.map(function (p) { return p.banda_superior; }).concat([1]));
      caja.innerHTML = proximos.map(function (proximo) {
        var altura = Math.max(4, Math.round((proximo.velocidad_estimada / maximo) * 100));
        return '<article class="b7-proy" data-iteracion="' + num(proximo.iteracion, 0) + '">' +
          '<h3>' + esc(proximo.sprint) + '</h3>' +
          '<div class="b7-proy-dato">' + num(proximo.velocidad_estimada) + ' pts</div>' +
          '<div class="b7-proy-barra"><i style="width:' + altura + '%"></i></div>' +
          '<div class="b7-proy-banda">banda ' + num(proximo.banda_inferior) + ' – ' +
          num(proximo.banda_superior) + ' · confianza ' + esc(fila.confianza) + '</div>' +
          '</article>';
      }).join('');
      $('#b7-pronostico-sub').textContent = fila.equipo + ' · ' + proximos.length +
        ' iteración(es) · base ' + num(fila.base_velocidad) + ' pts';
      $('#b7-probabilidad').textContent = 'probabilidad de cumplir: ' +
        pc(fila.probabilidad_cumplir) + ' (' + fila.cumplimiento + ')';
    }
    var filas = bloque.equipos || [];
    $('#b7-pronostico-tabla tbody').innerHTML = filas.map(function (item) {
      var proyeccion = (item.proximos || []).map(function (p) {
        return num(p.velocidad_estimada);
      }).join(' · ');
      return '<tr data-equipo="' + esc(item.equipo) + '">' +
        '<td>' + esc(item.equipo) + '</td>' +
        '<td class="num">' + num(item.base_velocidad) + '</td>' +
        '<td class="num">' + num(item.compromiso_medio) + '</td>' +
        '<td class="num">' + pc(item.probabilidad_cumplir) + '</td>' +
        '<td>' + chip(item.cumplimiento) + '</td>' +
        '<td>' + chip(item.confianza) + '</td>' +
        '<td>' + esc(proyeccion) + '</td></tr>';
    }).join('') || '<tr><td colspan="7" class="b7-nota">Sin pronóstico.</td></tr>';
    $('#b7-pronostico-metodo').textContent = bloque.metodo || '—';
  }

  function pintarSprints() {
    var equipo = equipoActual();
    var sprints = sprintsEquipo(equipo ? equipo.equipo : '');
    $('#b7-sprints-sub').textContent = (equipo ? equipo.equipo : '—') + ' · ' +
      sprints.length + ' sprint(s) · fuente ' + ((estado.datos || {}).fuente || '—');
    $('#b7-tabla-sprints tbody').innerHTML = sprints.slice().reverse().map(function (sprint) {
      var predictibilidad = Number(sprint.completado) / Math.max(1, Number(sprint.comprometido)) * 100;
      return '<tr data-sprint="' + esc(sprint.sprint) + '">' +
        '<td>' + esc(sprint.sprint) + '</td>' +
        '<td class="num">' + num(sprint.comprometido) + '</td>' +
        '<td class="num">' + num(sprint.completado) + '</td>' +
        '<td><div class="b7-barra"><i class="' + (predictibilidad >= 85 ? 'ok' : (predictibilidad < 70 ? 'bad' : '')) +
        '" style="width:' + Math.max(0, Math.min(100, predictibilidad)) + '%"></i></div>' +
        '<div class="b7-nota">' + pc(predictibilidad) + '</div></td>' +
        '<td class="num">' + num(sprint.issues, 0) + '</td>' +
        '<td class="num">' + num(sprint.lead_time) + ' d</td>' +
        '<td class="num">' + num(sprint.cycle_time) + ' d</td></tr>';
    }).join('') || '<tr><td colspan="7" class="b7-nota">Sin sprints.</td></tr>';
  }

  function pintarSupuestos() {
    var datos = estado.datos || {};
    var items = (datos.supuestos || []).concat(datos.limitaciones || []);
    $('#b7-supuestos').innerHTML = items.map(function (texto) {
      return '<li>' + esc(texto) + '</li>';
    }).join('');
  }

  function pintarTodo() {
    var actual = estado.datos || {};
    poblarEquipos();
    pintarEstado();
    pintarKpis();
    pintarTendencia();
    pintarComparacion();
    pintarPronostico();
    pintarSprints();
    pintarSupuestos();
    var consulta = '?ventana=' + estado.ventana + '&horizonte=' + estado.horizonte;
    /* B7 integración: la exportación respeta el filtro de equipo vigente. */
    if (estado.equipo) {
      consulta += '&equipo=' + encodeURIComponent(estado.equipo);
    }
    $('#b7-export-csv').setAttribute('href', '/api/agile/export' + consulta + '&formato=csv');
    $('#b7-export-json').setAttribute('href', '/api/agile/export' + consulta + '&formato=json');
    window.APP_B7 = {
      version: actual.version_modelo || '',
      panel: actual,
      estado: estado,
      cargado: true
    };
  }

  function cargar() {
    estado.ventana = Number($('#b7-ventana').value) || 6;
    estado.horizonte = Number($('#b7-horizonte').value) || 3;
    aviso('Cargando panel ágil…', false);
    api(API + '?ventana=' + estado.ventana + '&horizonte=' + estado.horizonte).then(function (r) {
      if (r.estado === 401) { window.location.href = '/login.html?next=agile'; return; }
      if (!r.datos || r.datos.ok !== true) {
        aviso((r.datos || {}).error || 'No se pudo cargar el panel ágil.', true);
        $('#b7-estado').textContent = 'No se pudo cargar el panel ágil.';
        return;
      }
      estado.datos = r.datos;
      if (estado.equipo && (r.datos.equipos || []).indexOf(estado.equipo) < 0) {
        estado.equipo = '';
      }
      aviso(r.datos.aviso || 'Panel cargado desde la fuente declarada.', false);
      pintarTodo();
    }).catch(function () {
      aviso('No se pudo contactar al servidor del panel ágil.', true);
      $('#b7-estado').textContent = 'No se pudo contactar al servidor.';
    });
  }

  function iniciar() {
    $('#b7-actualizar').addEventListener('click', cargar);
    $('#b7-ventana').addEventListener('change', cargar);
    $('#b7-horizonte').addEventListener('change', cargar);
    $('#b7-equipo').addEventListener('change', function () {
      estado.equipo = this.value;
      if (estado.datos) {
        estado.cargado = true;
        pintarTodo();
        aviso('Vista del equipo ' + estado.equipo + '.', false);
      }
    });
    cargar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})(window, document);
