/* V6.1 · ARQ-07: extraído de gestion_analitica (bloque inline) */

/* ============================================================================
   A14 · Analítica predictiva — capa de interfaz
   Consume /api/analitica (panel), /api/analitica/proyecto/<id> y
   /api/analitica/validacion. Todo el cálculo vive en el backend.
   ============================================================================ */
(function (window, document) {
  'use strict';
  if (window.APP_A14) { return; }

  var API = '/api/analitica';
  var estado = { datos: null, horizonte: 6, dominio: '', validacion: null };
  var $ = function (id) { return document.getElementById(id); };

  function esc(v) { return window.esc(v); }
  function num(n, dec) {
    if (n == null || isNaN(n)) { return '—'; }
    var d = (dec == null) ? 0 : dec;
    var fijo = Number(n).toFixed(d);
    var partes = fijo.split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return partes.join(',');
  }
  function pct(n, dec) { return (n == null) ? '—' : num(n, dec == null ? 1 : dec) + ' %'; }
  function dop(monto) {
    if (monto == null || isNaN(monto)) { return '—'; }
    var a = Math.abs(monto);
    if (a >= 1e9) { return 'RD$ ' + num(monto / 1e9, 2) + ' MM'; }
    if (a >= 1e6) { return 'RD$ ' + num(monto / 1e6, 1) + ' MM'; }
    return 'RD$ ' + num(monto, 0);
  }
  function banda(sev) {
    var s = esc(sev || 'dentro');
    return '<span class="a14-banda ' + s + '">' + s + '</span>';
  }
  function ponerEstado(texto, tipo) {
    var caja = $('a14-estado');
    caja.className = 'a14-aviso' + (tipo ? ' ' + tipo : '');
    caja.textContent = texto;
  }
  function textoError(e) {
    return 'No se pudo cargar la analítica: ' + (e && e.message ? e.message : e) +
           '. Verifique que el módulo analitica_predictiva esté registrado en el servidor.';
  }

  function filasRetraso() {
    var filas = (estado.datos && estado.datos.retrasos) || [];
    if (!estado.dominio) { return filas; }
    return filas.filter(function (f) { return f.dominio === estado.dominio; });
  }
  function filasSobrecosto() {
    var filas = (estado.datos && estado.datos.sobrecostos) || [];
    if (!estado.dominio) { return filas; }
    return filas.filter(function (f) { return f.dominio === estado.dominio; });
  }

  function pintarCabecera(d) {
    $('a14-corte').textContent = d.corte || '—';
    $('a14-version').textContent = d.version_modelo || '—';
    $('a14-version-2').textContent = d.version_modelo || 'A14';
    var k = d.kpis || {};
    $('a14-kpi-proyectos').textContent = num(k.proyectos_evaluados);
    $('a14-kpi-retraso').textContent = num(k.retraso_promedio_dias) + ' d';
    $('a14-kpi-retraso-d').textContent =
      num(k.con_retraso_proyectado) + ' con alerta · máx ' +
      num(k.retraso_max_dias) + ' d';
    $('a14-kpi-sobrecosto').textContent = dop(k.sobrecosto_total);
    $('a14-kpi-sobrecosto-d').textContent =
      num(k.con_sobrecosto_proyectado) + ' con alerta · ' +
      pct(k.sobrecosto_pct_promedio) + ' promedio';
    $('a14-kpi-zombis').textContent = num(k.proyectos_zombi);
    $('a14-kpi-zombis-d').textContent =
      'en vigilancia: ' + num(k.proyectos_vigilancia);
    $('a14-kpi-senales').textContent = num(k.senales_criticas) + ' / ' +
      num(k.senales_advertencias);
    $('a14-kpi-senales-d').textContent =
      num(k.senales_total) + ' señales en total';
    $('a14-kpi-demanda').textContent = num(k.demanda_fte_pico, 1) + ' FTE';
    $('a14-kpi-demanda-d').textContent = 'mes ' + (k.demanda_mes_pico || '—');
  }

  function pintarDominios(d) {
    var select = $('a14-dominio');
    var vistos = {};
    (d.retrasos || []).concat(d.sobrecostos || []).forEach(function (f) {
      if (f.dominio) { vistos[f.dominio] = 1; }
    });
    var actual = select.value;
    while (select.options.length > 1) { select.remove(1); }
    Object.keys(vistos).sort().forEach(function (dom) {
      var op = document.createElement('option');
      op.value = dom;
      op.textContent = dom;
      select.appendChild(op);
    });
    if (actual && vistos[actual]) { select.value = actual; }
  }

  function pintarSenales(d) {
    var lista = (d.senales || []);
    var caja = $('a14-senales');
    if (!lista.length) {
      caja.innerHTML = '<p class="a14-nota">No hay señales tempranas para el ' +
        'filtro seleccionado.</p>';
      $('a14-senales-total').textContent = '0 señales';
      return;
    }
    caja.innerHTML = lista.map(function (s) {
      return '<article class="a14-senal ' + esc(s.severidad) + '">' +
        '<div class="t">' + banda(s.severidad) + ' ' + esc(s.titulo) +
        (s.proyecto ? ' <span class="a14-chip">' + esc(s.proyecto) + '</span>' : '') +
        '</div>' +
        '<div class="d">' + esc(s.detalle) + '</div>' +
        (s.accion ? '<div class="a">Acción: ' + esc(s.accion) + '</div>' : '') +
        '</article>';
    }).join('');
    $('a14-senales-total').textContent = num(d.senales_total) +
      ' señales · ' + num((d.kpis || {}).senales_criticas) + ' críticas';
  }

  function pintarRetraso(d) {
    var filas = filasRetraso().slice().sort(function (a, b) {
      return b.retraso_dias - a.retraso_dias;
    });
    var cuerpo = $('a14-tabla-retraso-body');
    if (!filas.length) {
      cuerpo.innerHTML = '<tr><td colspan="9" class="a14-nota">Sin ' +
        'proyectos para el filtro seleccionado.</td></tr>';
    } else {
      cuerpo.innerHTML = filas.map(function (f) {
        return '<tr data-pid="' + esc(f.proyecto) + '" tabindex="0">' +
          '<td>' + esc(f.nombre) + '</td>' +
          '<td>' + esc(f.dominio) + '</td>' +
          '<td class="num">' + num(f.spi, 3) + '</td>' +
          '<td class="num">' + pct(f.avance_pct) + '</td>' +
          '<td>' + esc(f.fin_plan) + '</td>' +
          '<td>' + esc(f.fecha_fin_estimada) + '</td>' +
          '<td class="num"><b>' + num(f.retraso_dias) + ' d</b></td>' +
          '<td>' + banda(f.severidad) + '</td>' +
          '<td>' + esc(f.confianza) + '</td>' +
          '</tr>';
      }).join('');
    }
    var alerta = filas.filter(function (f) {
      return f.severidad === 'critica';
    }).length;
    $('a14-retraso-badge').textContent = num(filas.length) + ' proyectos · ' +
      num(alerta) + ' críticos';
    $('a14-retraso-sub').textContent = 'Ordenado por retraso proyectado · ' +
      'corte ' + (d.corte || '—');
  }

  function pintarSobrecosto(d) {
    var filas = filasSobrecosto().slice().sort(function (a, b) {
      return b.sobrecosto_pct - a.sobrecosto_pct;
    });
    var cuerpo = $('a14-tabla-sobrecosto-body');
    if (!filas.length) {
      cuerpo.innerHTML = '<tr><td colspan="9" class="a14-nota">Sin ' +
        'proyectos para el filtro seleccionado.</td></tr>';
    } else {
      cuerpo.innerHTML = filas.map(function (f) {
        return '<tr data-pid="' + esc(f.proyecto) + '" tabindex="0">' +
          '<td>' + esc(f.nombre) + '</td>' +
          '<td>' + esc(f.dominio) + '</td>' +
          '<td class="num">' + num(f.cpi, 3) + '</td>' +
          '<td class="num">' + dop(f.bac) + '</td>' +
          '<td class="num">' + dop(f.eac_proyectado) + '</td>' +
          '<td class="num">' + dop(f.sobrecosto) + '</td>' +
          '<td class="num"><b>' + pct(f.sobrecosto_pct) + '</b></td>' +
          '<td>' + banda(f.severidad) + '</td>' +
          '<td>' + esc(f.confianza) + '</td>' +
          '</tr>';
      }).join('');
    }
    var criticos = filas.filter(function (f) {
      return f.severidad === 'critica';
    }).length;
    $('a14-sobrecosto-badge').textContent = num(filas.length) + ' proyectos · ' +
      num(criticos) + ' críticos';
    $('a14-sobrecosto-sub').textContent = 'Ordenado por % de sobrecosto · ' +
      'corte ' + (d.corte || '—');
  }

  function pintarZombis(d) {
    var bloque = d.zombis || {};
    var zombis = bloque.zombis || [];
    var vigilancia = bloque.vigilancia || [];
    var caja = $('a14-zombis');
    var html = '';
    if (!zombis.length && !vigilancia.length) {
      html = '<p class="a14-nota">No se detectaron proyectos zombi ni en ' +
        'vigilancia con la evidencia disponible.</p>';
    }
    zombis.forEach(function (z) {
      html += tarjetaZombi(z, true);
    });
    vigilancia.forEach(function (z) {
      html += tarjetaZombi(z, false);
    });
    caja.innerHTML = html;
    $('a14-zombis-sub').textContent = num(zombis.length) + ' zombi · ' +
      num(vigilancia.length) + ' en vigilancia · umbral ' +
      num(bloque.umbral_zombi || 45);
  }

  function tarjetaZombi(z, esZombi) {
    var chips = (z.senales || []).map(function (s) {
      return '<span class="a14-chip ' + (s.peso >= 15 ? 'bad' : 'warn') +
        '" title="' + esc(s.evidencia) + '">' + esc(s.titulo) + '</span>';
    }).join('');
    return '<article class="a14-zombi" data-pid="' + esc(z.proyecto) + '">' +
      '<div class="t"><span>' + esc(z.nombre) +
      ' <span class="a14-chip">' + esc(z.proyecto) + '</span></span>' +
      '<span class="score" title="Puntaje de riesgo zombi">' +
      num(z.puntaje) + '</span></div>' +
      '<div class="a14-sub">' + (esZombi ? 'Zombi' : 'En vigilancia') +
      ' · ' + esc(z.dominio) + ' · SPI ' + num(z.spi, 3) + ' · CPI ' +
      num(z.cpi, 3) + '</div>' +
      '<div class="chips">' + chips + '</div>' +
      '<div class="acc">' + esc(z.accion_recomendada) + '</div>' +
      '</article>';
  }

  function pintarDemanda(d) {
    var dem = d.demanda || {};
    var serie = dem.serie || [];
    var barras = $('a14-demanda-barras');
    var maximo = 0;
    serie.forEach(function (p) { maximo = Math.max(maximo, p.demanda_fte || 0); });
    if (!serie.length) {
      barras.innerHTML = '';
    } else {
      barras.innerHTML = serie.map(function (p) {
        var alto = maximo ? Math.max(4, Math.round((p.demanda_fte / maximo) * 150)) : 4;
        return '<div class="a14-barra">' +
          '<span class="val">' + num(p.demanda_fte, 1) + '</span>' +
          '<span class="barra" style="height:' + alto + 'px"></span>' +
          '<span class="lbl">' + esc(p.mes) + '</span></div>';
      }).join('');
    }
    var cuerpo = $('a14-tabla-demanda-body');
    cuerpo.innerHTML = serie.map(function (p) {
      return '<tr data-mes="' + esc(p.mes) + '">' +
        '<td>' + esc(p.mes) + '</td>' +
        '<td class="num">' + num(p.demanda_fte, 1) + '</td>' +
        '<td class="num">' + dop(p.demanda_dinero) + '</td>' +
        '<td class="num">' + num(p.proyectos_activos) + '</td></tr>';
    }).join('') || '<tr><td colspan="4" class="a14-nota">Sin datos.</td></tr>';

    $('a14-demanda-sub').textContent = 'Horizonte ' +
      num(dem.horizonte_meses) + ' meses · pico ' +
      num(dem.fte_pico, 1) + ' FTE en ' + (dem.mes_pico || '—');
    $('a14-demanda-tendencia').textContent = 'Tendencia ' +
      (dem.tendencia || '—') + ' (' + pct(dem.variacion_pct) + ')';

    var talento = dem.talento_en_riesgo || [];
    $('a14-talento').innerHTML = talento.length ? talento.map(function (t) {
      return '<div class="a14-senal advertencia"><div class="t">' +
        esc(t.nombre) + ' <span class="a14-chip">' + esc(t.habilidad) +
        '</span></div><div class="d">' + esc(t.motivo) + '</div>' +
        '<div class="a">' + esc(t.accion) + '</div></div>';
    }).join('') : '<p class="a14-nota">Sin habilidades por encima del 115 % ' +
      'de ocupación proyectada.</p>';

    var pipeline = dem.pipeline || [];
    $('a14-pipeline').innerHTML = pipeline.length ? pipeline.map(function (p) {
      return '<div class="a14-chip" style="display:block;margin-bottom:5px;' +
        'border-radius:8px">' + esc(p.mes_entrada) + ' · ' + esc(p.nombre) +
        ' · ' + num(p.fte_mes, 1) + ' FTE/mes · ' + dop(p.presupuesto) +
        '</div>';
    }).join('') : '<p class="a14-nota">Sin proyectos aprobados pendientes ' +
      'de inicio en el horizonte.</p>';
  }

  function pintarCronograma(d) {
    var cro = d.cronograma || {};
    if (!cro.disponible) {
      $('a14-cronograma-senales').innerHTML =
        '<p class="a14-nota">Cronograma no disponible: ' +
        esc(cro.error || 'sin datos') + '</p>';
      $('a14-cronograma-kpis').innerHTML = '';
      $('a14-cronograma-id').textContent = '—';
      return;
    }
    var proyecto = cro.proyecto || {};
    $('a14-cronograma-id').textContent = (proyecto.id || '') + ' · ' +
      (proyecto.nombre || '');
    $('a14-cronograma-sub').textContent = 'Corte del cronograma: ' +
      (proyecto.corte || '—') + ' · PPC ' + num(cro.ppc) + ' %';
    var senales = cro.senales || [];
    $('a14-cronograma-senales').innerHTML = senales.length ? senales.map(
      function (s) {
        return '<article class="a14-senal ' + esc(s.severidad) + '">' +
          '<div class="t">' + banda(s.severidad) + ' ' + esc(s.titulo) +
          '</div><div class="d">' + esc(s.detalle) + '</div>' +
          '<div class="a">Acción: ' + esc(s.accion) + '</div></article>';
      }).join('') : '<p class="a14-nota">Sin señales en el cronograma.</p>';
    var kpis = cro.kpis || {};
    var recursos = cro.recursos_sobreasignados || [];
    $('a14-cronograma-kpis').innerHTML =
      '<div class="a14-escenario"><b>' + num(kpis.dias_retraso) + ' d</b>' +
      '<span>retraso actual</span></div>' +
      '<div class="a14-escenario"><b>' + num(kpis.avance_pct, 1) + ' %</b>' +
      '<span>avance del cronograma</span></div>' +
      '<div class="a14-escenario"><b>' + num(recursos.length) + '</b>' +
      '<span>recursos sobreasignados</span></div>';
  }

  function pintarModelos(d) {
    var bloque = d.modelos || {};
    var modelos = bloque.modelos || [];
    $('a14-modelos').innerHTML = modelos.map(function (m) {
      return '<article class="a14-modelo">' +
        '<h3>' + esc(m.nombre) +
        '<span class="a14-pildora">' + esc(m.version) + '</span></h3>' +
        '<div class="a14-sub">' + esc(m.pregunta) + '</div>' +
        '<div class="f">' + (m.formulas || []).map(esc).join('\n') + '</div>' +
        '<ul>' +
        (m.umbrales && Object.keys(m.umbrales).length ?
          '<li>Umbrales: ' + Object.keys(m.umbrales).map(function (k) {
            return esc(k) + '=' + esc(m.umbrales[k]);
          }).join(' · ') + '</li>' : '') +
        (m.confianza ? '<li>Confianza: ' + esc(m.confianza) + '</li>' : '') +
        (m.acotacion ? '<li>Acotación: ' + esc(m.acotacion) + '</li>' : '') +
        '</ul></article>';
    }).join('') || '<p class="a14-nota">Sin fichas de modelo.</p>';
    var lim = bloque.limitaciones || [];
    $('a14-limitaciones').innerHTML = lim.length ?
      '<div class="a14-aviso error"><b>Limitaciones:</b><ul style="margin:6px 0 0 16px;padding:0">' +
      lim.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') +
      '</ul></div>' : '';
  }

  function pintarValidacion(v) {
    if (!v || !v.proyectos_evaluados) { return; }
    $('a14-validacion').textContent = 'Backtesting: MAPE ' +
      pct(v.mape_pct, 2) + ' en ' + num(v.proyectos_evaluados) +
      ' proyectos y ' + num(v.periodos_evaluados) + ' periodos';
    var aviso = $('a14-modelos-aviso');
    aviso.innerHTML = esc(v.advertencia || v.limitacion || '') +
      ' <span class="a14-sub">(' + esc(v.metodo || '') + ')</span>';
  }

  function pintarDetalle(datos) {
    var caja = $('a14-detalle');
    if (!datos || datos.ok === false) {
      caja.innerHTML = '<p class="a14-nota">No se pudo cargar la explicación: ' +
        esc(datos && datos.error ? datos.error : 'proyecto no disponible') +
        '.</p>';
      caja.classList.add('visible');
      return;
    }
    $('a14-detalle-sub').textContent = (datos.proyecto || '') + ' · ' +
      (datos.nombre || '');
    if (!datos.evaluable) {
      caja.innerHTML = '<p class="a14-nota">' + esc(datos.motivo) + '</p>';
      caja.classList.add('visible');
      return;
    }
    var r = datos.retraso || {};
    var s = datos.sobrecosto || {};
    var z = datos.zombi || {};
    var filasFactor = (r.factores || []).map(function (f) {
      return '<tr><td>' + esc(f.nombre) + '</td><td class="num">' +
        esc(f.valor) + '</td><td class="num">' + esc(f.peso) + '</td>' +
        '<td class="num">' + esc(f.aporte_dias) + ' d</td><td>' +
        esc(f.detalle) + '</td></tr>';
    }).join('');
    var escenarios = r.escenarios || {};
    var factorSobrecosto = (s.factores || []).map(function (f) {
      return '<tr><td>' + esc(f.nombre) + '</td><td class="num">' +
        esc(f.valor) + '</td><td class="num">' + esc(f.peso) + '</td>' +
        '<td class="num">' + dop(f.aporte_monto) + '</td><td>' +
        esc(f.detalle) + '</td></tr>';
    }).join('');
    var chips = (z.senales || []).map(function (x) {
      return '<span class="a14-chip ' + (x.peso >= 15 ? 'bad' : 'warn') +
        '">' + esc(x.titulo) + ' (+' + esc(x.peso) + ')</span>';
    }).join('');
    caja.innerHTML =
      '<div class="a14-aviso">Proyecto <b>' + esc(datos.proyecto) + '</b> · ' +
      'corte ' + esc(datos.corte) + ' · modelo ' + esc(datos.version_modelo) +
      ' · estado zombi: <b>' + esc(z.nivel || 'normal') + '</b> (puntaje ' +
      esc(z.puntaje) + ')</div>' +
      '<h3 style="margin:10px 0 4px;font-size:13px;color:var(--a14-azul2)">' +
      'Retraso proyectado: ' + num(r.retraso_dias) + ' días ' +
      banda(r.severidad) + '</h3>' +
      '<div class="a14-sub">Fin estimado <b>' + esc(r.fecha_fin_estimada) +
      '</b> frente al plan <b>' + esc(r.fin_plan) + '</b> · SPI ' +
      num(r.spi, 3) + ' · confianza ' + esc(r.confianza) + '</div>' +
      '<table class="a14-factores"><caption class="a14-visually-hidden">' +
      'Factores del modelo de retraso</caption><thead><tr><th>Factor</th>' +
      '<th>Valor</th><th>Peso</th><th>Aporte</th><th>Detalle</th></tr>' +
      '</thead><tbody>' + filasFactor + '</tbody></table>' +
      '<div class="a14-escenarios">' +
      ['optimista', 'base', 'pesimista'].map(function (k) {
        var e = escenarios[k] || {};
        return '<div class="a14-escenario"><b>' + num(e.retraso_dias) +
          ' d</b><span>' + k + ' · ' + esc(e.supuesto) + '</span></div>';
      }).join('') + '</div>' +
      '<h3 style="margin:16px 0 4px;font-size:13px;color:var(--a14-azul2)">' +
      'Sobrecosto proyectado: ' + dop(s.sobrecosto) + ' (' +
      pct(s.sobrecosto_pct) + ') ' + banda(s.severidad) + '</h3>' +
      '<div class="a14-sub">EAC ' + dop(s.eac_proyectado) + ' frente a BAC ' +
      dop(s.bac) + ' · CPI ' + num(s.cpi, 3) + ' · TCPI ' +
      num(s.tcpi, 3) + ' · confianza ' + esc(s.confianza) + '</div>' +
      '<table class="a14-factores"><caption class="a14-visually-hidden">' +
      'Factores del modelo de sobrecosto</caption><thead><tr><th>Factor</th>' +
      '<th>Valor</th><th>Peso</th><th>Aporte</th><th>Detalle</th></tr>' +
      '</thead><tbody>' + factorSobrecosto + '</tbody></table>' +
      '<h3 style="margin:16px 0 4px;font-size:13px;color:var(--a14-azul2)">' +
      'Señales de zombi</h3><div class="chips">' + (chips ||
      '<span class="a14-chip">Sin señales</span>') + '</div>' +
      '<p class="a14-nota">Acción: ' + esc(z.accion_recomendada || '—') +
      '</p>';
    caja.classList.add('visible');
    caja.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function pedirJSON(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) {
        throw new Error('HTTP ' + r.status);
      }
      return r.json();
    });
  }

  function cargar() {
    ponerEstado('Calculando proyecciones…', '');
    var url = API + '?horizonte=' + encodeURIComponent(estado.horizonte);
    return pedirJSON(url).then(function (d) {
      if (!d || d.ok === false) {
        throw new Error(d && d.error ? d.error : 'respuesta inválida');
      }
      estado.datos = d;
      pintarCabecera(d);
      pintarDominios(d);
      pintarSenales(d);
      pintarRetraso(d);
      pintarSobrecosto(d);
      pintarZombis(d);
      pintarDemanda(d);
      pintarCronograma(d);
      pintarModelos(d);
      ponerEstado('Panel actualizado con el corte ' + d.corte + '. ' +
        num(d.kpis && d.kpis.senales_total) + ' señales, ' +
        num(d.kpis && d.kpis.proyectos_zombi) + ' proyectos zombi.', 'ok');
      return pedirJSON(API + '/validacion').then(function (v) {
        estado.validacion = v;
        pintarValidacion(v);
      }).catch(function () { /* el backtesting es informativo */ });
    }).catch(function (e) {
      ponerEstado(textoError(e), 'error');
      throw e;
    });
  }

  function abrirDetalle(pid) {
    $('a14-detalle').innerHTML = '<p class="a14-nota">Cargando explicación de ' +
      esc(pid) + '…</p>';
    $('a14-detalle').classList.add('visible');
    pedirJSON(API + '/proyecto/' + encodeURIComponent(pid)).then(function (d) {
      pintarDetalle(d);
    }).catch(function (e) {
      pintarDetalle({ ok: false, error: e.message });
    });
  }

  function alClicTabla(ev) {
    var fila = ev.target.closest ? ev.target.closest('tr[data-pid]') : null;
    if (!fila) { return; }
    abrirDetalle(fila.getAttribute('data-pid'));
  }
  function alTeclado(ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') { return; }
    var fila = ev.target.closest ? ev.target.closest('tr[data-pid]') : null;
    if (!fila) { return; }
    ev.preventDefault();
    abrirDetalle(fila.getAttribute('data-pid'));
  }

  function iniciar() {
    $('a14-refrescar').addEventListener('click', function () { cargar(); });
    $('a14-horizonte').addEventListener('change', function (ev) {
      estado.horizonte = parseInt(ev.target.value, 10) || 6;
      $('a14-export-csv').href = API + '/export?formato=csv';
      cargar();
    });
    $('a14-dominio').addEventListener('change', function (ev) {
      estado.dominio = ev.target.value || '';
      if (estado.datos) {
        pintarRetraso(estado.datos);
        pintarSobrecosto(estado.datos);
      }
    });
    $('a14-detalle-cerrar').addEventListener('click', function () {
      $('a14-detalle').classList.remove('visible');
    });
    var tablas = [$('a14-tabla-retraso'), $('a14-tabla-sobrecosto')];
    tablas.forEach(function (tabla) {
      if (!tabla) { return; }
      tabla.addEventListener('click', alClicTabla);
      tabla.addEventListener('keydown', alTeclado);
    });
    cargar().catch(function () { /* el estado ya muestra el error */ });
  }

  window.APP_A14 = {
    cargar: cargar,
    abrirDetalle: abrirDetalle,
    estado: function () { return estado; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})(window, document);
