/* Centro de administración de la capa de agentes IA. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var ESTADO = { datos: null };
  var SUCIO = false;

  function actualizarChip() {
    var chip = $('ia-estado-guardado');
    if (!chip) { return; }
    if (SUCIO) {
      chip.className = 'uia-chip uia-chip--aviso';
      chip.textContent = '● Cambios sin guardar';
    } else {
      chip.className = 'uia-chip uia-chip--ok';
      chip.textContent = '✓ Sincronizado';
    }
    ['ia-cambios-asistente', 'ia-cambios-orquestador', 'ia-cambios-politicas', 'ia-cambios-disparadores'].forEach(function (id) {
      var marca = $(id);
      if (marca) { marca.classList.toggle('visible', SUCIO); }
    });
  }
  function marcarSucio() {
    if (SUCIO) { return; }
    SUCIO = true;
    actualizarChip();
  }
  function limpiarSucio() {
    SUCIO = false;
    actualizarChip();
  }

  function api(ruta, opciones) {
    var cfg = Object.assign({ credentials: 'same-origin', headers: {} }, opciones || {});
    if (cfg.body && typeof cfg.body !== 'string') {
      cfg.headers['Content-Type'] = 'application/json';
      cfg.body = JSON.stringify(cfg.body);
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { estado: r.status, datos: d };
      });
    });
  }
  function esc(v) { return window.esc(v); }
  function msg(tipo, texto) { var m = $('ia-msg'); m.className = 'ia-msg ' + tipo; m.textContent = texto || ''; }
  function limpiar() { $('ia-msg').className = 'ia-msg'; $('ia-msg').textContent = ''; }
  function num(v, d) { var n = parseFloat(v); return isNaN(n) ? d : n; }

  function cargar() {
    api('/api/admin/ia').then(function (r) {
      if (!r.datos.ok) {
        msg('err', r.datos.error || 'No se pudo cargar la configuración.');
        actualizarChip();
        return;
      }
      ESTADO.datos = r.datos;
      pintarAgentes(r.datos.agentes || [], r.datos.config || {});
      pintarAg23(((r.datos.config || {}).agente_23) || r.datos.agente_23 || {});
      pintarAsistente((r.datos.config || {}).asistente || {});
      pintarOrquestador((r.datos.config || {}).orquestador || {});
      var catalogoDisparadores = r.datos.disparadores || (ESTADO.datos || {}).disparadores || {};
      var gobiernoDisparadores = r.datos.disparadores_auto || (ESTADO.datos || {}).disparadores_auto || {};
      pintarDisparadores(catalogoDisparadores, (r.datos.config || {}).disparadores || {}, gobiernoDisparadores);
      pintarEventosDisparador(((r.datos.disparadores_eventos || {}).eventos) || [],
                              r.datos.disparadores_eventos || {});
      pintarPoliticas(r.datos.config || {});
      pintarEventos(r.datos.eventos || []);
      pintarProcesos(r.datos.procesos || []);
      limpiarSucio();
      var kpis = $('ia-kpis');
      if (kpis) { kpis.setAttribute('aria-busy', 'false'); }
      msg('info', 'Configuración cargada. Los cambios se guardan con el botón Guardar.');
    }).catch(function () {
      msg('err', 'No se pudo contactar al servidor.');
      var kpis = $('ia-kpis');
      if (kpis) { kpis.setAttribute('aria-busy', 'false'); }
    });
  }

  function pintarAgentes(agentes, config) {
    var cfgAgentes = (config.agentes) || {};
    $('ia-kpis').innerHTML =
      '<div class="ia-kpi"><b>' + agentes.length + '</b><span>Agentes</span></div>' +
      '<div class="ia-kpi"><b>' + agentes.filter(function (a) { return (cfgAgentes[a.id] || {}).habilitado !== false; }).length + '</b><span>Habilitados</span></div>' +
      '<div class="ia-kpi"><b>' + (config.politicas && config.politicas.limite_hora || '—') + '</b><span>Límite/hora</span></div>' +
      '<div class="ia-kpi"><b>' + (config.politicas && config.politicas.requiere_aprobacion ? 'Sí' : 'No') + '</b><span>Aprobación humana</span></div>';
    $('ia-agentes').innerHTML = agentes.map(function (a) {
      var c = cfgAgentes[a.id] || {};
      return '<tr data-agente="' + esc(a.id) + '">' +
        '<td><div class="uia-celda-id"><div class="uia-codigo">' + esc(a.id) + '</div>' +
        '<div class="uia-nombre">' + esc(a.nombre) + '</div>' +
        '<div class="uia-detalle">' + esc(a.perfil || '') + '</div></div></td>' +
        '<td><label class="ia-check"><input type="checkbox" data-campo="habilitado"' + (c.habilitado !== false ? ' checked' : '') + '> activo</label></td>' +
        '<td><input class="ia-input-mini" data-campo="modelo" value="' + esc(c.modelo || '') + '" placeholder="modelo global" aria-label="Modelo de ' + esc(a.id) + '"></td>' +
        '<td><input class="ia-input-mini" data-campo="temperatura" type="number" min="0" max="2" step="0.1" value="' + (c.temperatura == null ? '' : c.temperatura) + '" aria-label="Temperatura de ' + esc(a.id) + '"></td>' +
        '<td><input class="ia-input-mini" data-campo="max_tokens" type="number" min="64" max="8192" step="1" value="' + (c.max_tokens == null ? '' : c.max_tokens) + '" aria-label="Máximo de tokens de ' + esc(a.id) + '"></td>' +
        '<td><textarea class="ia-prompt" data-campo="prompt" placeholder="Instrucción específica (opcional)" aria-label="Instrucción específica de ' + esc(a.id) + '">' + esc(c.prompt || '') + '</textarea></td>' +
        '</tr>';
    }).join('') || '<tr><td colspan="6"><div class="uia-vacio"><div class="uia-vacio-icono" aria-hidden="true">◇</div>' +
      '<div class="uia-vacio-titulo">Sin agentes publicados</div>' +
      '<div class="uia-vacio-detalle">El catálogo de agentes no devolvió registros. Recargue o revise el catálogo de procesos.</div></div></td></tr>';
    actualizarChip();
    if (window.UIA && window.UIA.refiltrar) { window.UIA.refiltrar(); }
  }

  function pintarAsistente(a) {
    $('ia-as-nombre').value = a.nombre || 'Asistente';
    $('ia-as-tono').value = a.tono || 'directo';
    $('ia-as-idioma').value = a.idioma || 'es';
    $('ia-as-formato').value = a.formato || 'tabla';
    $('ia-as-detalle').value = a.detalle || 'medio';
    $('ia-as-pagina').value = a.pagina_inicial || 'inicio.html';
    $('ia-as-bienvenida').value = a.mensaje_bienvenida || '';
    $('ia-as-habilitado').checked = a.habilitado !== false;
    $('ia-as-citar').checked = a.citar !== false;
    $('ia-as-sugerencias').checked = a.sugerencias !== false;
    $('ia-as-voz').checked = a.voz !== false;
    $('ia-as-contexto').checked = a.contexto_pagina !== false;
    $('ia-as-ayuda').checked = a.ayuda_contextual !== false;
    $('ia-as-streaming').checked = a.streaming !== false;
    $('ia-as-memoria').checked = a.memoria !== false;
    $('ia-as-pregunta').value = a.pregunta_max || 1000;
    $('ia-as-consultas').value = a.consultas_hora || 60;
    $('ia-as-memorias').value = a.memorias_contexto == null ? 5 : a.memorias_contexto;
    $('ia-as-retencion').value = a.retencion_dias || 180;
  }

  function pintarOrquestador(o) {
    $('ia-orq-habilitado').checked = o.habilitado !== false;
    $('ia-orq-modo').value = o.modo || 'supervisado';
    $('ia-orq-aprobacion').checked = o.requiere_aprobacion !== false;
    $('ia-orq-max-agentes').value = o.max_agentes || 4;
    $('ia-orq-max-pasos').value = o.max_pasos || 6;
  }

  function pintarPoliticas(config) {
    var p = config.politicas || {};
    $('ia-habilitado').checked = p.habilitado !== false;
    $('ia-aprobacion').checked = p.requiere_aprobacion !== false;
    $('ia-escritura').checked = !!p.permitir_escritura;
    $('ia-max-instruccion').value = p.max_instruccion || 3000;
    $('ia-limite').value = p.limite_hora || 100;
    $('ia-prompt').value = p.prompt_global || '';
  }

  function recolectar() {
    var agentes = {};
    Array.prototype.forEach.call(document.querySelectorAll('#ia-agentes tr[data-agente]'), function (tr) {
      var id = tr.getAttribute('data-agente');
      var c = {};
      c.habilitado = tr.querySelector('[data-campo=habilitado]').checked;
      c.modelo = tr.querySelector('[data-campo=modelo]').value.trim();
      var t = tr.querySelector('[data-campo=temperatura]').value;
      var m = tr.querySelector('[data-campo=max_tokens]').value;
      c.temperatura = t === '' ? null : num(t, 0.2);
      c.max_tokens = m === '' ? null : Math.round(num(m, 700));
      c.prompt = tr.querySelector('[data-campo=prompt]').value.trim();
      agentes[id] = c;
    });
    return {
      politicas: {
        habilitado: $('ia-habilitado').checked,
        requiere_aprobacion: $('ia-aprobacion').checked,
        permitir_escritura: $('ia-escritura').checked,
        max_instruccion: Math.round(num($('ia-max-instruccion').value, 3000)),
        limite_hora: Math.round(num($('ia-limite').value, 100)),
        prompt_global: $('ia-prompt').value.trim()
      },
      asistente: {
        habilitado: $('ia-as-habilitado').checked,
        nombre: $('ia-as-nombre').value.trim(),
        mensaje_bienvenida: $('ia-as-bienvenida').value.trim(),
        tono: $('ia-as-tono').value,
        idioma: $('ia-as-idioma').value,
        formato: $('ia-as-formato').value,
        detalle: $('ia-as-detalle').value,
        pagina_inicial: $('ia-as-pagina').value.trim(),
        citar: $('ia-as-citar').checked,
        sugerencias: $('ia-as-sugerencias').checked,
        voz: $('ia-as-voz').checked,
        contexto_pagina: $('ia-as-contexto').checked,
        ayuda_contextual: $('ia-as-ayuda').checked,
        streaming: $('ia-as-streaming').checked,
        memoria: $('ia-as-memoria').checked,
        pregunta_max: Math.round(num($('ia-as-pregunta').value, 1000)),
        consultas_hora: Math.round(num($('ia-as-consultas').value, 60)),
        memorias_contexto: Math.round(num($('ia-as-memorias').value, 5)),
        retencion_dias: Math.round(num($('ia-as-retencion').value, 180))
      },
      orquestador: {
        habilitado: $('ia-orq-habilitado').checked,
        modo: $('ia-orq-modo').value,
        requiere_aprobacion: $('ia-orq-aprobacion').checked,
        max_agentes: Math.round(num($('ia-orq-max-agentes').value, 4)),
        max_pasos: Math.round(num($('ia-orq-max-pasos').value, 6))
      },
      disparadores: (function () {
        var reglas = {};
        Array.prototype.forEach.call(document.querySelectorAll('#ia-disparadores tr[data-evento]'), function (tr) {
          var clave = tr.getAttribute('data-evento');
          var lista = function (campo) {
            return (tr.querySelector('[data-dis=' + campo + ']').value || '').split(',')
              .map(function (x) { return x.trim().toUpperCase(); }).filter(Boolean);
          };
          reglas[clave] = {
            habilitado: tr.querySelector('[data-dis=habilitado]').checked,
            agentes: lista('agentes'), procesos: lista('procesos'),
            requiere_confirmacion: tr.querySelector('[data-dis=requiere_confirmacion]').checked,
            umbral: num(tr.querySelector('[data-dis=umbral]').value, 0)
          };
        });
        return {habilitado: $('ia-dis-habilitado').checked, modo: $('ia-dis-modo').value,
                max_por_hora: Math.round(num($('ia-dis-max-hora').value, 20)),
                max_agentes: Math.round(num($('ia-dis-max-agentes').value, 3)), reglas: reglas};
      })(),
      agentes: agentes,
      agente_23: (function () {
        var campos = {};
        try { campos = JSON.parse($('ia-ag23-campos').value || '{}'); } catch (e) {}
        return {
          habilitado: $('ia-ag23-habilitado').checked,
          modo: $('ia-ag23-modo').value,
          max_registros: Math.round(num($('ia-ag23-max').value, 10)),
          requiere_aprobacion: $('ia-ag23-aprobacion').checked,
          permitir_escritura: $('ia-ag23-escritura').checked,
          sistemas: ($('ia-ag23-sistemas').value || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean),
          entidades: ($('ia-ag23-entidades').value || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean),
          campos: campos
        };
      })()
    };
  }

  function guardar() {
    limpiar();
    var botones = ['ia-guardar', 'ia-guardar-asistente', 'ia-guardar-orquestador', 'ia-guardar-disparadores', 'ia-guardar-politicas'];
    botones.forEach(function (id) {
      var boton = $(id);
      if (!boton) { return; }
      if (window.UIA) { window.UIA.marcarCargando(boton, 'Guardando…'); } else { boton.disabled = true; }
    });
    function liberar() {
      botones.forEach(function (id) {
        var boton = $(id);
        if (!boton) { return; }
        if (window.UIA) { window.UIA.liberarBoton(boton); } else { boton.disabled = false; }
      });
    }
    api('/api/admin/ia', { method: 'POST', body: recolectar() }).then(function (r) {
      if (!r.datos.ok) {
        msg('err', (r.datos.errores || [r.datos.error || 'No se pudo guardar.']).join(' '));
        liberar();
        return;
      }
      ESTADO.datos = ESTADO.datos || {};
      ESTADO.datos.config = r.datos.config;
      msg('ok', 'Configuración guardada. Se aplica a las próximas ejecuciones.');
      pintarAgentes(ESTADO.datos.agentes || [], r.datos.config || {});
      pintarAg23(((r.datos.config || {}).agente_23) || r.datos.agente_23 || {});
      pintarAsistente((r.datos.config || {}).asistente || {});
      pintarOrquestador((r.datos.config || {}).orquestador || {});
      pintarPoliticas(r.datos.config || {});
      limpiarSucio();
      liberar();
    }).catch(function () {
      msg('err', 'No se pudo contactar al servidor.');
      liberar();
    });
  }

  function pintarEventos(eventos) {
    $('ia-eventos-nota').textContent = eventos.length + ' evento(s) recientes.';
    $('ia-eventos').innerHTML = eventos.map(function (e) {
      var meta = e.metadata || {};
      return '<tr><td>' + esc(e.momento) + '</td><td>' + esc(e.usuario) + '</td><td>' + esc(e.tipo) +
        (meta.proceso ? '<div class="ia-sub">' + esc(meta.proceso) + ' · ' + esc(meta.agente || '') + '</div>' : '') +
        '</td><td>' + esc(e.modelo || '—') + '</td><td>' + esc((e.tokens_entrada || 0) + ' / ' + (e.tokens_salida || 0)) +
        '</td><td>' + esc(e.duracion_ms == null ? '—' : e.duracion_ms + ' ms') + '</td><td>' + (e.ok ? 'Sí' : 'No') + '</td></tr>';
    }).join('') || '<tr><td colspan="7" class="ia-aviso">Sin eventos.</td></tr>';
  }

  function cargarEventos() {
    api('/api/admin/ia/eventos?limite=50').then(function (r) {
      if (!r.datos.ok) { $('ia-eventos-nota').textContent = r.datos.error || 'No se pudo cargar.'; return; }
      pintarEventos(r.datos.eventos || []);
    });
  }

  function pintarProcesos(procesos) {
    $('ia-proceso').innerHTML = '<option value="">Seleccione proceso</option>' + procesos.map(function (p) {
      return '<option value="' + esc(p.codigo) + '">' + esc(p.codigo) + ' · ' + esc(p.nombre) + '</option>';
    }).join('');
    $('ia-proceso').addEventListener('change', function () {
      var p = procesos.filter(function (x) { return x.codigo === this.value; }.bind(this))[0];
      var ids = p ? p.agentes : [];
      var agentes = (ESTADO.datos.agentes || []).filter(function (a) { return ids.indexOf(a.id) !== -1; });
      $('ia-agente-prueba').innerHTML = agentes.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.id) + ' · ' + esc(a.nombre) + '</option>'; }).join('');
    });
  }

  function ejecutar() {
    var proceso = $('ia-proceso').value, agente = $('ia-agente-prueba').value;
    if (!proceso || !agente) { $('ia-prueba-nota').textContent = 'Seleccione proceso y agente.'; return; }
    $('ia-prueba-nota').textContent = 'Ejecutando…';
    $('ia-salida').textContent = '';
    api('/api/agentes/ejecutar', { method: 'POST', body: { proceso: proceso, agente: agente, instruccion: $('ia-instruccion').value } }).then(function (r) {
      if (!r.datos.ok) { $('ia-prueba-nota').textContent = r.datos.error || 'Error de ejecución.'; return; }
      $('ia-prueba-nota').textContent = 'Modo: ' + (r.datos.modo || '—') + ' · ' + (r.datos.duracion_ms || '—') + ' ms';
      $('ia-salida').textContent = r.datos.respuesta || JSON.stringify(r.datos, null, 2);
    }).catch(function () { $('ia-prueba-nota').textContent = 'No se pudo contactar al servidor.'; });
  }

  function pintarAg23(a) {
    a = a || {};
    $('ia-ag23-habilitado').checked = !!a.habilitado;
    $('ia-ag23-modo').value = a.modo || 'propuesta';
    $('ia-ag23-max').value = a.max_registros || 10;
    $('ia-ag23-aprobacion').checked = a.requiere_aprobacion !== false;
    $('ia-ag23-escritura').checked = !!a.permitir_escritura;
    $('ia-ag23-sistemas').value = (a.sistemas || []).join(',');
    $('ia-ag23-entidades').value = (a.entidades || []).join(',');
    $('ia-ag23-campos').value = JSON.stringify(a.campos || {}, null, 2);
  }

  function pintarGobiernoDisparadores(gobierno, eventos, cfg) {
    var aviso = $('ia-dis-gobierno');
    var texto = $('ia-dis-gobierno-texto');
    if (!aviso || !texto) { return; }
    var gob = gobierno || {};
    ESTADO.gobierno = gob;
    var tieneGobierno = (typeof gob.habilitado === 'boolean') ||
                        (typeof gob.total_eventos === 'number');
    var total = parseInt(gob.total_eventos, 10);
    if (isNaN(total) || total < 0) { total = Object.keys(eventos || {}).length; }
    var ventana = parseInt(gob.ventana_dedupe_min, 10) || 15;
    var routerOn = (typeof gob.router_habilitado === 'boolean')
      ? gob.router_habilitado
      : !!(cfg && cfg.habilitado);
    var efectivo = tieneGobierno ? !!gob.habilitado : routerOn;
    var politicaOn = gob.politica_habilitada !== false;
    var partes = [total + ' evento(s) bajo el mismo gobierno (los 30 del catálogo)',
                  '«IA habilitada» ' + (politicaOn ? 'encendida' : 'APAGADA') +
                  ' · «Router habilitado» ' + (routerOn ? 'encendido' : 'APAGADO')];
    if (!politicaOn || !routerOn) {
      partes.push('con cualquiera de los dos apagado ningún disparador genera borrador');
    } else {
      partes.push('los dos encendidos: todos generan borrador automático, deduplican ' +
                  ventana + ' min, notifican al autorizador y quedan marcados');
    }
    texto.textContent = partes.join(' · ') + '.';
    aviso.className = 'uia-aviso ' + (efectivo ? 'uia-aviso--ok' : 'uia-aviso--aviso');
    var icono = aviso.querySelector('.uia-aviso-icono');
    if (icono) { icono.textContent = efectivo ? '✓' : '◎'; }
  }

  function pintarDisparadores(catalogo, cfg, gobierno) {
    var eventos = (catalogo && catalogo.eventos) || {};
    var reglas = (cfg && cfg.reglas) || {};
    $('ia-dis-habilitado').checked = !!cfg.habilitado;
    $('ia-dis-modo').value = cfg.modo || 'supervisado';
    $('ia-dis-max-hora').value = cfg.max_por_hora || 20;
    $('ia-dis-max-agentes').value = cfg.max_agentes || 3;
    pintarGobiernoDisparadores(gobierno, eventos, cfg);
    var claves = Object.keys(eventos);
    $('ia-disparadores').innerHTML = claves.map(function (clave) {
      var ev = eventos[clave] || {}, r = reglas[clave] || {};
      return '<tr data-evento="' + esc(clave) + '">' +
        '<td><div class="uia-codigo">' + esc(clave) + '</div><b>' + esc(ev.nombre || clave) + '</b><div class="ia-sub">' + esc(ev.descripcion || '') + '</div></td>' +
        '<td><label class="ia-check"><input type="checkbox" data-dis="habilitado"' + (r.habilitado !== false ? ' checked' : '') + '> activo</label></td>' +
        '<td><input class="ia-input-mini" data-dis="agentes" value="' + esc((r.agentes || ev.agentes || []).join(',')) + '" aria-label="Agentes de ' + esc(clave) + '"></td>' +
        '<td><input class="ia-input-mini" data-dis="procesos" value="' + esc((r.procesos || ev.procesos || []).join(',')) + '" aria-label="Procesos de ' + esc(clave) + '"></td>' +
        '<td><input type="checkbox" data-dis="requiere_confirmacion"' + (r.requiere_confirmacion !== false ? ' checked' : '') + ' aria-label="Confirmación de ' + esc(clave) + '"></td>' +
        '<td><input class="ia-input-mini" data-dis="umbral" type="number" step="0.1" value="' + esc(r.umbral == null ? 0 : r.umbral) + '" aria-label="Umbral de ' + esc(clave) + '"></td></tr>';
    }).join('') || '<tr><td colspan="6" class="ia-aviso">Sin eventos configurados.</td></tr>';
    $('ia-dis-evento').innerHTML = claves.map(function (clave) {
      return '<option value="' + esc(clave) + '">' + esc((eventos[clave] || {}).nombre || clave) + '</option>';
    }).join('');
  }

  var ETIQUETAS_ESTADO_DISPARADOR = {
    pendiente: 'Pendiente',
    ejecutado_auto: 'Borrador automático',
    ejecutado: 'Ejecutado',
    confirmado_sin_ejecutar: 'Confirmado sin ejecutar',
    descartado: 'Descartado'
  };

  function etiquetaEstadoDisparador(estado) {
    var clave = String(estado || 'pendiente');
    return ETIQUETAS_ESTADO_DISPARADOR[clave] || clave;
  }

  function pintarEventosDisparador(eventos, resumen) {
    eventos = Array.isArray(eventos) ? eventos : [];
    var pendientes = eventos.filter(function (e) {
      return (e.estado || 'pendiente') === 'pendiente';
    }).length;
    var nota = $('ia-dis-eventos-resumen');
    if (nota) {
      var total = (resumen && typeof resumen.total === 'number') ? resumen.total : eventos.length;
      nota.innerHTML = 'Eventos recientes: <b>' + esc(total) + '</b> · pendientes: <b>' +
        esc(pendientes) + '</b>. Un evento <b>pendiente</b> es un hecho cuyo borrador no se pudo generar y ' +
        'espera confirmación o descarte humano (confirmar ejecuta los agentes; descartar no ejecuta nada). ' +
        'Los <b>ejecutado_auto</b> se muestran como «Borrador automático»: ya generaron su propuesta y no se ' +
        'vuelven a ejecutar.';
    }
    $('ia-eventos-disparador').innerHTML = eventos.map(function (e) {
      var agentes = ((e.plan || {}).pasos || []).map(function (x) { return x.agente; }).join(', ');
      var estado = e.estado || 'pendiente';
      var acciones;
      if (estado === 'pendiente') {
        acciones = '<button class="ia-btn sec" data-confirmar-evento="' + esc(e.id) +
          '">Confirmar</button> <button class="ia-btn sec" data-descartar-evento="' + esc(e.id) +
          '">Descartar</button>';
      } else {
        acciones = '<span class="uia-chip uia-chip--' + (estado === 'ejecutado_auto' ? 'ok' : 'aviso') +
          '">' + esc(etiquetaEstadoDisparador(estado)) + '</span>';
        var borradores = ((e.resultado_auto || {}).borradores) || [];
        var ids = borradores.map(function (b) { return b && b.borrador; }).filter(Boolean);
        acciones += '<div class="ia-sub">' + esc(ids.length ? ('borrador #' + ids.join(', ')) : '—') + '</div>';
      }
      return '<tr><td>' + esc(e.id) + '</td><td><b>' + esc(e.nombre || e.evento) + '</b><div class="ia-sub">' +
        esc(e.evento) + '</div></td>' + '<td>' + esc(e.origen || '—') + '</td><td>' +
        esc(agentes || '—') + '</td><td>' + esc(e.creado) + '</td><td>' + acciones + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="ia-aviso">Sin eventos recientes del router.</td></tr>';
    $('ia-eventos-disparador').querySelectorAll('[data-confirmar-evento]').forEach(function (b) {
      b.addEventListener('click', function () { confirmarEventoDisparador(b.getAttribute('data-confirmar-evento')); });
    });
    $('ia-eventos-disparador').querySelectorAll('[data-descartar-evento]').forEach(function (b) {
      b.addEventListener('click', function () { descartarEventoDisparador(b.getAttribute('data-descartar-evento')); });
    });
  }

  function confirmarEventoDisparador(id) {
    if (!window.confirm('Se ejecutarán los agentes del evento ' + id + ' y se devolverán borradores. ¿Continuar?')) return;
    api('/api/admin/ia', { method: 'POST', body: { accion: 'confirmar_disparador_evento', id: id, ejecutar: true } })
      .then(function (r) {
        if (!r.datos.ok) { msg('err', r.datos.error || 'No se pudo confirmar.'); return; }
        msg('ok', 'Evento ' + id + ' procesado: ' + ((r.datos.evento || {}).estado || ''));
        cargar();
      });
  }

  function descartarEventoDisparador(id) {
    if (!window.confirm('¿Descartar el evento ' + id + ' sin ejecutar agentes?')) return;
    api('/api/admin/ia', { method: 'POST', body: { accion: 'descartar_disparador_evento', id: id } })
      .then(function (r) {
        if (!r.datos.ok) { msg('err', r.datos.error || 'No se pudo descartar.'); return; }
        msg('ok', 'Evento ' + id + ' descartado.');
        cargar();
      });
  }

  function simularDisparador(ejecutar) {
    var evento = $('ia-dis-evento').value;
    if (!evento) { $('ia-dis-estado').textContent = 'Seleccione un evento.'; return; }
    var contexto = {};
    var crudo = $('ia-dis-contexto').value.trim();
    if (crudo) {
      try { contexto = JSON.parse(crudo); }
      catch (e) { $('ia-dis-estado').textContent = 'El contexto no es JSON válido.'; return; }
    }
    if (ejecutar && !window.confirm('Se ejecutará el circuito real del router: evento, deduplicación de 15 minutos, borrador, aviso al autorizador y marcado del evento. No se aprueba ni se escribe. ¿Continuar?')) return;
    $('ia-dis-estado').textContent = ejecutar
      ? 'Ejecutando el circuito del router (evento + borrador + aviso + marcado)…'
      : 'Calculando el plan del evento (no ejecuta ni escribe)…';
    $('ia-dis-resultado').textContent = '';
    api('/api/admin/ia', { method: 'POST', body: { accion: ejecutar ? 'ejecutar_disparador' : 'simular_disparador', evento: evento, contexto: contexto, confirmar: !!ejecutar } })
      .then(function (r) {
        var d = r.datos || {};
        if (!d.ok) { $('ia-dis-estado').textContent = d.error || 'No se pudo evaluar.'; return; }
        $('ia-dis-estado').textContent = d.disponible === false ? (d.motivo || 'Disparador no disponible.') : '';
        var lineas = [];
        if (d.disponible === false) lineas.push('Evento: ' + evento + ' · ' + (d.motivo || 'deshabilitado') + ' · no se ejecutó nada');
        else {
          lineas.push('Evento: ' + (d.nombre || evento) + ' · modo ' + (d.modo || '—') + (d.requiere_confirmacion ? ' · requiere confirmación' : ''));
          (d.pasos || []).forEach(function (x) { lineas.push('• ' + x.agente + ' (' + x.nombre + ') en ' + x.proceso); });
          if (d.resultados) lineas.push('Resultados: ' + d.resultados.length + ' agente(s); ciclo=' + (d.ciclo || '—'));
        }
        $('ia-dis-resultado').textContent = lineas.join('\n');
      }).catch(function () { $('ia-dis-estado').textContent = 'No se pudo contactar al servidor.'; });
  }

  function tabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.ia-tab'), function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.ia-tab').forEach(function (x) { x.classList.remove('activo'); });
        document.querySelectorAll('.ia-panel').forEach(function (x) { x.classList.remove('activo'); });
        b.classList.add('activo');
        $('ia-panel-' + b.getAttribute('data-tab')).classList.add('activo');
        if (b.getAttribute('data-tab') === 'consumo') cargarEventos();
      });
    });
  }

  /* A6 integración: la navegación general enlaza a /admin_ia.html#torre. El
     ancla abre la pestaña correspondiente y responde a cambios de hash. */
  function tabDesdeHash() {
    var destino = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (!/^[a-z0-9_-]+$/.test(destino)) return;
    var boton = document.querySelector('.ia-tab[data-tab="' + destino + '"]');
    if (boton && !boton.classList.contains('activo')) boton.click();
  }

  $('ia-guardar').addEventListener('click', guardar);
  $('ia-guardar-politicas').addEventListener('click', guardar);
  $('ia-guardar-asistente').addEventListener('click', guardar);
  $('ia-guardar-orquestador').addEventListener('click', guardar);
  $('ia-guardar-disparadores').addEventListener('click', guardar);
  $('ia-dis-simular').addEventListener('click', function () { simularDisparador(false); });
  $('ia-dis-ejecutar').addEventListener('click', function () { simularDisparador(true); });
  var interruptorGobierno = $('ia-dis-habilitado');
  if (interruptorGobierno) {
    interruptorGobierno.addEventListener('change', function () {
      var gob = Object.assign({}, ESTADO.gobierno || {}, {
        router_habilitado: this.checked,
        habilitado: this.checked && (ESTADO.gobierno || {}).politica_habilitada !== false
      });
      pintarGobiernoDisparadores(gob, {}, null);
    });
  }
  $('ia-recargar').addEventListener('click', cargar);
  $('ia-refrescar-eventos').addEventListener('click', cargarEventos);
  $('ia-ejecutar').addEventListener('click', ejecutar);
  ['ia-panel-agentes', 'ia-panel-asistente', 'ia-panel-orquestador', 'ia-panel-disparadores', 'ia-panel-politicas'].forEach(function (id) {
    var panel = $(id);
    if (!panel) { return; }
    panel.addEventListener('input', marcarSucio);
    panel.addEventListener('change', marcarSucio);
  });
  window.addEventListener('beforeunload', function (e) {
    if (!SUCIO) { return; }
    e.preventDefault();
    e.returnValue = '';
  });
  actualizarChip();
  tabs();
  tabDesdeHash();
  window.addEventListener('hashchange', tabDesdeHash);
  cargar();
})();
