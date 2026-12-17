/* Expediente de conversaciones — correo, Teams y calendario.
 *
 * Reglas de interfaz:
 *  - Nunca se envía un correo sin mostrar antes el texto exacto y su huella.
 *  - Si el conector está simulado, se dice en la cabecera y en cada fila.
 *  - Todo lo que se pinta se escapa: el contenido viene de correo externo.
 */
(function () {
  'use strict';

  var estado = { panel: null, bandeja: [], filtro: 'todas', detalle: null };

  function esc(t) { return window.esc(t); }

  function $(id) { return document.getElementById(id); }

  function api(url, opciones) {
    opciones = opciones || {};
    opciones.credentials = 'same-origin';
    opciones.cache = 'no-store';
    if (opciones.cuerpo !== undefined) {
      opciones.method = opciones.method || 'POST';
      opciones.headers = { 'Content-Type': 'application/json' };
      opciones.body = JSON.stringify(opciones.cuerpo);
      delete opciones.cuerpo;
    }
    return fetch(url, opciones).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'respuesta no JSON' }; })
        .then(function (d) { d._http = r.status; return d; });
    });
  }

  function aviso(texto, tipo) {
    var caja = $('com-aviso');
    if (!caja) { return; }
    caja.textContent = texto || '';
    caja.className = 'aviso' + (tipo ? ' ' + tipo : '');
    caja.hidden = !texto;
    if (texto) {
      clearTimeout(aviso._t);
      aviso._t = setTimeout(function () { caja.hidden = true; }, 7000);
    }
  }

  function fecha(valor) {
    if (!valor) { return ''; }
    var d = new Date(valor);
    if (isNaN(d.getTime())) { return String(valor).slice(0, 16); }
    return d.toLocaleString('es-DO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function chip(texto, clase) {
    return '<span class="chip ' + (clase || '') + '">' + esc(texto) + '</span>';
  }

  /* ------------------------------------------------------------------ panel */
  function pintarPanel(d) {
    estado.panel = d;
    var simulado = [];
    ['grafico', 'correo', 'calendario'].forEach(function (k) {
      var m = d[k] || {};
      if (m.modo === 'simulado') { simulado.push(k); }
    });
    var correo = d.correo || {}, cal = d.calendario || {}, conv = d.conversaciones || {};
    var ing = d.ingesta || {}, cls = d.clasificador || {}, gr = d.graph || {};

    $('com-usuario').textContent = d.usuario || 'sin sesión';
    $('com-modo').innerHTML =
      chip(gr.modo === 'real' ? 'Microsoft conectado' : 'Microsoft sin autorizar',
        gr.modo === 'real' ? 'ok' : 'warn') +
      chip(conv.almacen === 'postgres' ? 'almacén PostgreSQL' : 'almacén de documentos', '') +
      chip('clasificación: ' + (cls.motor || '—'), '');

    $('com-banner').hidden = !simulado.length;
    if (simulado.length) {
      $('com-banner').innerHTML = '<b>Modo simulado.</b> ' +
        'Los datos de ejemplo están marcados. No se ha leído ni enviado nada real. ' +
        'Para habilitarlo: <code>APP_GRAPH_MODO=real</code> + autorización del CLIENTE y de Microsoft.';
    }

    $('kpi-conv').textContent = conv.conversaciones || 0;
    $('kpi-vinc').textContent = conv.vinculadas || 0;
    $('kpi-sin').textContent = conv.sin_clasificar || 0;
    $('kpi-comp').textContent = conv.compromisos_propuestos || 0;

    var filas = [];
    (gr.permisos || []).forEach(function (p) {
      filas.push('<tr><td><code>' + esc(p.permiso) + '</code></td><td>' + esc(p.para) +
        '</td><td>' + esc(p.consiente) + '</td><td><span class="sem ' +
        esc(p.semaforo) + '">' + esc(p.semaforo) + '</span></td></tr>');
    });
    $('com-permisos').innerHTML = filas.join('') ||
      '<tr><td colspan="4">Sin permisos declarados.</td></tr>';

    $('com-conexion').innerHTML =
      '<dl class="datos">' +
      '<dt>Graph</dt><dd>' + esc(gr.modo || '—') +
      ' · tenant ' + (gr.tenant_definido ? 'definido' : 'sin definir') +
      ' · cifrado ' + (gr.cifrado_disponible ? 'disponible' : 'sin clave') + '</dd>' +
      '<dt>Correo</dt><dd>' + esc(correo.modo || '—') + ' · canal ' +
      esc(correo.canal_envio || '—') + ' · ' + esc(correo.maximo || 0) + ' por lote</dd>' +
      '<dt>Calendario</dt><dd>' + esc(cal.modo || '—') + ' · chat ' +
      esc(cal.chat_modo || '—') + '</dd>' +
      '<dt>Ingesta</dt><dd>' + esc(ing.despliegue || '—') + ' · cada ' +
      esc(ing.intervalo || 0) + ' s · ' + (ing.activa ? 'activa' : 'detenida') +
      ' · ' + esc(ing.pendientes || 0) + ' pendientes</dd>' +
      '<dt>Usuarios conectados</dt><dd>' + esc(gr.usuarios_conectados || 0) + '</dd>' +
      '</dl>' +
      '<p class="nota">' + esc((gr.nota || '')) + '</p>';
  }

  function cargarPanel() {
    return api('/api/comunicaciones').then(function (d) {
      if (!d.ok) { aviso(d.error || 'no se pudo cargar el panel', 'error'); return; }
      pintarPanel(d);
    }).catch(function () { aviso('sin conexión con el servidor', 'error'); });
  }

  /* ---------------------------------------------------------------- bandeja */
  function cargarBandeja() {
    var url = '/api/comunicaciones/bandeja?limite=60';
    if (estado.filtro === 'sin') { url += '&sin_clasificar=1'; }
    if (estado.filtro === 'correo') { url += '&origen=correo'; }
    if (estado.filtro === 'chat') { url += '&origen=chat_reunion'; }
    if (estado.filtro === 'acta') { url += '&origen=transcripcion'; }
    return api(url).then(function (d) {
      if (!d.ok) { aviso(d.error || 'no se pudo cargar la bandeja', 'error'); return; }
      estado.bandeja = d.conversaciones || [];
      pintarBandeja();
      var n = $('com-sin'); if (n) { n.textContent = d.sin_clasificar || 0; }
    }).catch(function () { aviso('sin conexión con el servidor', 'error'); });
  }

  function pintarBandeja() {
    var caja = $('com-lista');
    if (!estado.bandeja.length) {
      caja.innerHTML = '<div class="vacio">No hay conversaciones. Use «Sincronizar» para traer ' +
        'el buzón, o «Sembrar ingesta» en la pestaña Conexión.</div>';
      return;
    }
    caja.innerHTML = estado.bandeja.map(function (c) {
      var cls = c.clasificacion || {};
      var destino = cls.elegido ? chip(cls.elegido, 'ok') :
        (c.origen === 'transcripcion' ? chip('acta', '') : chip('sin clasificar', 'warn'));
      return '<button class="conv" data-id="' + esc(c.id) + '" type="button">' +
        '<div class="conv-h"><span class="ori">' + esc(c.origen) + '</span>' +
        '<span class="fec">' + esc(fecha(c.fecha)) + '</span></div>' +
        '<div class="conv-a">' + esc(c.asunto) + '</div>' +
        '<div class="conv-m">' + esc(c.remitente || 'sin remitente') + '</div>' +
        '<div class="conv-t">' + destino +
        (c.simulado ? chip('simulado', 'warn') : '') +
        (c.alcance === 'equipo' ? chip('adjuntada', 'ok') : '') +
        (c.alcance === 'privado' ? chip('privada', '') : '') + '</div>' +
        '</button>';
    }).join('');
    Array.prototype.forEach.call(caja.querySelectorAll('.conv'), function (b) {
      b.addEventListener('click', function () { abrirDetalle(b.getAttribute('data-id')); });
    });
  }

  /* ----------------------------------------------------------------- detalle */
  function abrirDetalle(id) {
    api('/api/comunicaciones/' + encodeURIComponent(id)).then(function (d) {
      if (!d.ok) { aviso(d.error || 'no se pudo abrir', 'error'); return; }
      estado.detalle = d;
      pintarDetalle();
      $('com-detalle').hidden = false;
      $('com-detalle').scrollIntoView({ block: 'nearest' });
      var c = d.conversacion || {};
      aviso('conversación abierta · ' + (c.asunto || 'sin asunto'), 'ok');
    });
  }

  function pintarDetalle() {
    var d = estado.detalle || {};
    var c = d.conversacion || {};
    var cls = c.clasificacion || {};
    var candidatos = cls.candidatos || [];
    var vinc = d.vinculos || [];

    $('det-titulo').textContent = c.asunto || '(sin asunto)';
    $('det-meta').innerHTML =
      '<div><b>De:</b> ' + esc(c.remitente || '—') +
      (c.remitente_correo ? ' &lt;' + esc(c.remitente_correo) + '&gt;' : '') + '</div>' +
      '<div><b>Fecha:</b> ' + esc(fecha(c.fecha)) + ' · <b>Origen:</b> ' + esc(c.origen) +
      ' · <b>Alcance:</b> ' + esc(c.alcance) + '</div>' +
      (c.etiqueta_confidencialidad ?
        '<div><b>Confidencialidad:</b> ' + esc(c.etiqueta_confidencialidad) + '</div>' : '') +
      '<div class="nota">' + esc(c.resumen || '') + '</div>';

    $('det-clasif').innerHTML =
      '<div><b>Propuesta:</b> ' + esc(cls.elegido || 'sin propuesta') +
      ' · confianza ' + (cls.confianza != null ? esc(cls.confianza) : '—') +
      ' · motor ' + esc(cls.motor || '—') + '</div>' +
      '<div class="nota">' + esc(cls.motivo || 'sin motivo registrado') + '</div>' +
      (candidatos.length ? '<ul class="cand">' + candidatos.map(function (x) {
        return '<li><b>' + esc(x.clave_objeto) + '</b> · ' + esc(x.nombre || '') +
          ' · ' + esc(x.puntaje) + ' — ' + esc((x.motivos || []).join('; ')) + '</li>';
      }).join('') + '</ul>' : '');

    $('det-vinculos').innerHTML = vinc.length ? vinc.map(function (v) {
      return '<li>' + esc(v.tipo_objeto) + ' <b>' + esc(v.clave_objeto) + '</b> · ' +
        esc(v.rol) + ' · ' + esc(v.origen_regla) +
        ' <button type="button" class="min" data-desv="' + esc(v.tipo_objeto) + '|' +
        esc(v.clave_objeto) + '" aria-label="Quitar vínculo con ' + esc(v.tipo_objeto) +
        ' ' + esc(v.clave_objeto) + '">quitar</button></li>';
    }).join('') : '<li class="nota">Sin vínculos.</li>';

    $('det-cuerpo').textContent = c.cuerpo || '';
    $('det-cuerpo-caja').hidden = !c.cuerpo;
    $('det-sin-cuerpo').hidden = !!c.cuerpo;

    Array.prototype.forEach.call($('det-vinculos').querySelectorAll('[data-desv]'), function (b) {
      b.addEventListener('click', function () {
        var partes = b.getAttribute('data-desv').split('|');
        api('/api/comunicaciones/' + encodeURIComponent(c.id) + '/desvincular',
          { cuerpo: { tipo_objeto: partes[0], clave_objeto: partes[1] } })
          .then(function (r) {
            aviso(r.ok ? 'vínculo retirado' : (r.error || 'no se pudo'), r.ok ? 'ok' : 'error');
            abrirDetalle(c.id); cargarPanel(); cargarBandeja();
          });
      });
    });
  }

  /* ------------------------------------------------------------------ acciones */
  // Un error técnico (HTTP 403, modo_simulado, nombres de variables) no ayuda a
  // nadie: se traduce a qué puede hacer la persona.
  function mensajeHumano(d) {
    var motivo = String((d && (d.motivo || d.reason)) || '');
    var texto = String((d && d.error) || '');
    if (/sin_sesion|sin_identidad/.test(motivo) || /sesi[oó]n/i.test(texto)) {
      return 'Tu sesión ha caducado: vuelve a entrar y repite la acción.';
    }
    if (/hilo_no_autorizado/.test(motivo)) {
      return 'Ese chat no pertenece a una reunión de tu agenda: no se puede leer.';
    }
    if (/huella_no_coincide/.test(motivo)) {
      return 'El borrador cambió después de aprobarlo. Prepáralo otra vez y revísalo antes de enviar.';
    }
    if (/sin_cifrado/.test(motivo)) {
      return 'Falta la clave de cifrado del conector: pide a soporte que la configure.';
    }
    if (/state_no_coincide|sesion_distinta/.test(motivo)) {
      return 'La autorización de Microsoft no corresponde a esta sesión. Empieza otra vez desde esta pantalla.';
    }
    if (/no_configurado/.test(motivo)) {
      return 'Microsoft todavía no está configurado en este entorno: el producto sigue en modo simulado.';
    }
    if (/sin_reunion/.test(motivo)) {
      return 'Este evento no es una reunión de Teams con transcripción: no hay acta que leer.';
    }
    if (/sin_texto/.test(motivo)) {
      return 'Ese mensaje no tiene texto que guardar.';
    }
    if (/HTTP \d+/.test(texto)) {
      return 'El servicio no respondió como se esperaba. Inténtalo de nuevo en un minuto.';
    }
    return texto || 'No se pudo completar la acción.';
  }

  function accion(url, cuerpo, mensaje) {
    return api(url, cuerpo === undefined ? { method: 'POST' } : { cuerpo: cuerpo })
      .then(function (d) {
        if (d.ok) { aviso(mensaje || 'hecho', 'ok'); }
        else { aviso(mensajeHumano(d), 'error'); }
        return d;
      });
  }

  function idDetalle() {
    var d = estado.detalle || {};
    return (d.conversacion || {}).id;
  }

  /* ---------------------------------------------------------------- correo */
  function prepararBorrador() {
    var para = ($('mail-para').value || '').trim();
    var asunto = ($('mail-asunto').value || '').trim();
    var cuerpo = ($('mail-cuerpo').value || '').trim();
    api('/api/comunicaciones/correo/borrador', {
      cuerpo: { para: para, asunto: asunto, cuerpo: cuerpo, conversacion_id: idDetalle() || null }
    }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'no se pudo preparar', 'error'); return; }
      var b = d.borrador || {};
      $('mail-huella').value = d.huella || '';
      $('mail-preview').hidden = false;
      /* Solo se reescribe el texto del borrador. Los controles
         (#mail-confirmar, #mail-enviar) son estáticos: si se regeneraran con
         innerHTML se perderían sus listeners y la referencia al botón. */
      $('mail-preview-texto').innerHTML =
        '<div class="prev-h">Texto exacto que se enviará</div>' +
        '<div class="prev-m"><b>Para:</b> ' + esc(b.para) + '<br><b>Asunto:</b> ' +
        esc(b.asunto) + '</div><pre class="prev-c">' + esc(b.cuerpo) + '</pre>' +
        '<div class="nota">Huella ' + esc((d.huella || '').slice(0, 12)) + '… · ' +
        esc(b.simulado ? 'envío simulado' : 'envío real') + '</div>' +
        '<p class="nota">' + esc(d.aviso || '') + '</p>';
      $('mail-confirmar').checked = false;
      $('mail-enviar').hidden = false;
      $('mail-enviar').disabled = true;   /* se habilita al marcar la confirmación */
      aviso('borrador preparado: léalo y confirme', 'ok');
      $('mail-preview').scrollIntoView({ block: 'nearest' });
    });
  }

  function enviarBorrador() {
    if (!$('mail-confirmar').checked) {
      aviso('marque la confirmación después de leer el texto', 'error');
      return;
    }
    var huella = $('mail-huella').value;
    if (!huella) { aviso('no hay borrador preparado', 'error'); return; }
    accion('/api/comunicaciones/correo/enviar', { huella: huella })
      .then(function (d) {
        if (!d.ok) { return; }
        $('mail-preview').hidden = true;
        $('mail-preview-texto').innerHTML = '';
        $('mail-enviar').hidden = true;
        $('mail-enviar').disabled = true;
        $('mail-confirmar').checked = false;
        $('mail-huella').value = '';
        $('mail-cuerpo').value = '';
        $('mail-asunto').value = '';
        aviso(d.simulado ? 'envío registrado en modo simulado (no se entregó)'
                         : 'correo enviado por ' + (d.canal || 'graph'), 'ok');
        $('mail-preparar').focus();
        cargarPanel();
      });
  }

  /* --------------------------------------------------------------- calendario */
  function cargarCalendario() {
    api('/api/comunicaciones/calendario').then(function (d) {
      if (!d.ok) { aviso(d.error || 'no se pudo cargar la agenda', 'error'); return; }
      var eventos = d.eventos || [];
      $('cal-lista').innerHTML = eventos.length ? eventos.map(function (e) {
        return '<div class="evento">' +
          '<div class="ev-h"><b>' + esc(fecha(e.inicio)) + '</b>' +
          (e.simulado ? chip('simulado', 'warn') : '') +
          (e.chat_thread_id ? chip('con chat', '') : '') +
          (e.tiene_transcripcion ? chip('con transcripción', 'ok') : '') + '</div>' +
          '<div class="ev-t">' + esc(e.titulo) + '</div>' +
          '<div class="ev-m">' + esc(e.proyecto || 'sin proyecto') +
          ' · ' + esc((e.asistentes || []).length) + ' asistentes</div>' +
          '<div class="ev-a">' +
          '<button type="button" class="min" data-acta="' + esc(e.id) + '">Guardar acta</button> ' +
          (e.chat_thread_id ? '<button type="button" class="min" data-chat="' +
            esc(e.chat_thread_id) + '">Leer chat de la reunión</button>' : '') +
          '</div></div>';
      }).join('') : '<div class="vacio">Agenda vacía. Pulse «Sincronizar agenda».</div>';

      Array.prototype.forEach.call($('cal-lista').querySelectorAll('[data-acta]'), function (b) {
        b.addEventListener('click', function () {
          // El acta adjunta la transcripción y la comparte con toda la
          // organización: se avisa antes, no después.
          if (!window.confirm('Se guardará el acta y su texto quedará visible para los ' +
            'usuarios de la organización, vinculado al proyecto del evento. ¿Continuar?')) {
            return;
          }
          accion('/api/comunicaciones/calendario/' + b.getAttribute('data-acta') + '/acta', {})
            .then(function (d) {
              if (d.ok) {
                aviso('acta guardada y compartida con la organización · ' +
                  (d.compromisos_propuestos || 0) + ' compromisos propuestos', 'ok');
                cargarCompromisos(); cargarBandeja(); cargarPanel();
              }
            });
        });
      });
      Array.prototype.forEach.call($('cal-lista').querySelectorAll('[data-chat]'), function (b) {
        b.addEventListener('click', function () {
          accion('/api/comunicaciones/chat/' + encodeURIComponent(b.getAttribute('data-chat')),
            {}).then(function (d) {
            if (d.ok) {
              aviso('chat leído · ' + (d.ingeridas || 0) + ' mensajes nuevos', 'ok');
              cargarBandeja(); cargarPanel();
            }
          });
        });
      });
    }).catch(function () { aviso('sin conexión con el servidor', 'error'); });
  }

  /* -------------------------------------------------------------- compromisos */
  function cargarCompromisos() {
    api('/api/comunicaciones/compromisos?limite=80').then(function (d) {
      if (!d.ok) {
        aviso(d.error || 'no se pudieron cargar los compromisos', 'error');
        return;
      }
      var filas = d.compromisos || [];
      $('comp-lista').innerHTML = filas.length ? filas.map(function (c) {
        return '<li class="comp ' + esc(c.estado) + '">' +
          '<div class="comp-t">' + esc(c.texto) + '</div>' +
          '<div class="comp-m">' + esc(c.responsable || 'sin responsable') +
          (c.fecha ? ' · ' + esc(c.fecha) : '') + ' · ' + esc(c.estado) +
          ' · ' + esc(c.origen) + '</div>' +
          '<div class="comp-a">' +
          (c.estado === 'propuesto' ?
            '<button type="button" class="min" data-conf="' + esc(c.id) + '">Confirmar</button> ' +
            '<button type="button" class="min" data-desc="' + esc(c.id) + '">Descartar</button>' : '') +
          '</div></li>';
      }).join('') : '<li class="vacio">Sin compromisos.</li>';

      Array.prototype.forEach.call($('comp-lista').querySelectorAll('[data-conf]'), function (b) {
        b.addEventListener('click', function () {
          accion('/api/comunicaciones/compromisos/' + b.getAttribute('data-conf') + '/confirmado', {})
            .then(function () { cargarCompromisos(); cargarPanel(); });
        });
      });
      Array.prototype.forEach.call($('comp-lista').querySelectorAll('[data-desc]'), function (b) {
        b.addEventListener('click', function () {
          accion('/api/comunicaciones/compromisos/' + b.getAttribute('data-desc') + '/descartado', {})
            .then(function () { cargarCompromisos(); cargarPanel(); });
        });
      });
    }).catch(function () { aviso('sin conexión con el servidor', 'error'); });
  }

  /* -------------------------------------------------------------------- pestañas */
  var PESTANAS = ['bandeja', 'calendario', 'compromisos', 'conexion'];

  function activar(nombre, enfocar) {
    PESTANAS.forEach(function (t) {
      var panel = $('panel-' + t), boton = $('tab-' + t);
      if (!panel || !boton) { return; }
      var activo = t === nombre;
      panel.hidden = !activo;
      boton.setAttribute('aria-selected', activo ? 'true' : 'false');
      /* foco itinerante: solo la pestaña activa entra en el orden de tabulación */
      boton.setAttribute('tabindex', activo ? '0' : '-1');
      boton.className = 'tab' + (activo ? ' on' : '');
    });
    if (nombre === 'calendario') { cargarCalendario(); }
    if (nombre === 'compromisos') { cargarCompromisos(); }
    if (nombre === 'conexion') { cargarPanel(); }
    if (enfocar) {
      var destino = $('tab-' + nombre);
      if (destino) { destino.focus(); }
    }
  }

  /* Patrón ARIA de pestañas: clic + flechas izquierda/derecha + Home/End.
     La activación es automática (el panel visible acompaña al foco). */
  function iniciarPestanas() {
    var botones = PESTANAS.map(function (t) { return $('tab-' + t); })
      .filter(function (b) { return !!b; });
    botones.forEach(function (boton) {
      boton.addEventListener('click', function () {
        activar(boton.getAttribute('data-tab'));
      });
      boton.addEventListener('keydown', function (ev) {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) { return; }
        var i = botones.indexOf(boton);
        var j = -1;
        if (ev.key === 'ArrowRight') { j = (i + 1) % botones.length; }
        else if (ev.key === 'ArrowLeft') { j = (i - 1 + botones.length) % botones.length; }
        else if (ev.key === 'Home') { j = 0; }
        else if (ev.key === 'End') { j = botones.length - 1; }
        if (j < 0) { return; }
        ev.preventDefault();
        activar(botones[j].getAttribute('data-tab'), true);
      });
    });
  }

  /* Encabezado de papel: impresion.css lo dibuja con main::before a partir de
     data-gestion-proyecto / data-gestion-fecha (mismo criterio que mi_dia.html). */
  function sellarFechaPapel() {
    var main = document.querySelector('main');
    if (!main) { return; }
    try {
      main.setAttribute('data-gestion-fecha', new Date().toLocaleDateString('es-DO'));
    } catch (e) { /* sin reloj utilizable: se imprime el encabezado de respaldo */ }
  }

  /* --------------------------------------------------------------------- inicio */
  function arrancar() {
    sellarFechaPapel();
    iniciarPestanas();

    Array.prototype.forEach.call(document.querySelectorAll('[data-filtro]'), function (b) {
      b.addEventListener('click', function () {
        estado.filtro = b.getAttribute('data-filtro');
        Array.prototype.forEach.call(document.querySelectorAll('[data-filtro]'), function (o) {
          var activo = o === b;
          o.className = 'filtro' + (activo ? ' on' : '');
          o.setAttribute('aria-pressed', activo ? 'true' : 'false');
        });
        cargarBandeja();
      });
    });

    $('btn-sincronizar').addEventListener('click', function () {
      accion('/api/comunicaciones/sincronizar', {}).then(function (d) {
        if (!d.ok) { return; }
        var origen = d.origen_datos === 'graph' ? 'del buzón' : 'de ejemplo';
        var texto = 'Sincronizado ' + origen + ' · ' + (d.ingeridas || 0) + ' nuevos, ' +
          (d.repetidas || 0) + ' ya estaban';
        if (d.simulado || d.origen_datos === 'simulado') {
          texto += ' · contenido simulado';
        }
        texto += '. Clasifique cada conversación cuando quiera que la IA proponga.';
        aviso(texto, 'ok');
        cargarBandeja(); cargarPanel();
      });
    });
    $('btn-agenda').addEventListener('click', function () {
      accion('/api/comunicaciones/calendario/sincronizar', {}).then(function (d) {
        if (d.ok) { aviso('agenda sincronizada · ' + (d.guardados || 0) + ' eventos', 'ok'); cargarCalendario(); }
      });
    });
    $('btn-sembrar').addEventListener('click', function () {
      accion('/api/comunicaciones/ingesta/sembrar', {}).then(function (d) {
        if (d.ok) { aviso('cola sembrada para ' + d.usuario, 'ok'); cargarPanel(); }
      });
    });
    $('btn-ejecutar').addEventListener('click', function () {
      accion('/api/comunicaciones/ingesta/ejecutar', {}).then(function (d) {
        if (d.ok) { aviso('cola ejecutada · ' + d.hechos + ' hechos, ' + d.fallidos + ' fallidos', 'ok');
          cargarBandeja(); cargarPanel(); }
      });
    });
    $('btn-autorizar').addEventListener('click', function () {
      accion('/api/comunicaciones/graph/autorizar', {}).then(function (d) {
        if (d.ok && d.url) { window.location.href = d.url; return; }
        if (d.motivo === 'no_configurado') {
          aviso('Microsoft todavía no está configurado en este entorno: la aplicación ' +
            'sigue en modo simulado y no se ha pedido ningún permiso.', 'error');
        }
      });
    });
    $('btn-revocar').addEventListener('click', function () {
      if (!window.confirm('¿Revocar el acceso a Microsoft de este usuario? Se borran los ' +
        'tokens guardados aquí; el consentimiento en Microsoft lo retira el CLIENTE.')) { return; }
      accion('/api/comunicaciones/graph/revocar', {}).then(function (d) {
        if (d.ok) { aviso('acceso revocado en la aplicación', 'ok'); }
        cargarPanel();
      });
    });

    $('btn-clasificar').addEventListener('click', function () {
      var id = idDetalle();
      if (!id) { aviso('abra una conversación antes de clasificarla', 'error'); return; }
      accion('/api/comunicaciones/' + encodeURIComponent(id) + '/clasificar', {})
        .then(function (d) {
          if (d.ok) {
            // El backend distingue tres desenlaces; se dice cuál pasó.
            var accion = String(d.accion || '');
            if (/sin clasificar/.test(accion)) {
              aviso('la IA no encontró un destino con confianza suficiente: escriba el ' +
                'código del proyecto y confirme el vínculo.', 'error');
            } else if (/autom/.test(accion)) {
              aviso('clasificada y vinculada por la regla del código de proyecto', 'ok');
            } else {
              aviso('propuesta preparada: revísala y confírmela abajo', 'ok');
            }
          }
          abrirDetalle(id); cargarPanel(); cargarBandeja();
        });
    });
    $('btn-adjuntar').addEventListener('click', function () {
      var id = idDetalle();
      if (!id) { aviso('abra una conversación antes de adjuntarla', 'error'); return; }
      accion('/api/comunicaciones/' + encodeURIComponent(id) + '/adjuntar', { compartir: true })
        .then(function (d) {
          if (d.ok) { aviso(d.aviso || 'adjuntada', 'ok'); abrirDetalle(id); cargarPanel(); }
        });
    });
    $('btn-confirmar').addEventListener('click', function () {
      var clave = ($('det-clave').value || '').trim();
      if (!clave) { aviso('indique el código del proyecto u objetivo', 'error'); return; }
      var id = idDetalle();
      if (!id) { aviso('abra una conversación antes de confirmar el vínculo', 'error'); return; }
      var esObjetivo = /^OBJ-/i.test(clave);
      var url = esObjetivo ? '/api/comunicaciones/' + encodeURIComponent(id) + '/vincular'
        : '/api/comunicaciones/' + encodeURIComponent(id) + '/confirmar';
      var cuerpo = esObjetivo ?
        { tipo_objeto: 'objetivo', clave_objeto: clave, rol: 'referencia' } :
        { tipo_objeto: 'proyecto', clave_objeto: clave };
      accion(url, cuerpo).then(function (d) {
        if (d.ok) { abrirDetalle(id); cargarPanel(); cargarBandeja(); }
      });
    });

    /* El botón de envío solo se habilita con la confirmación marcada: el envío
       nunca depende de un clic accidental y el lector de pantalla anuncia el
       cambio de estado del botón. */
    $('mail-confirmar').addEventListener('change', function () {
      $('mail-enviar').disabled = !$('mail-confirmar').checked;
    });
    $('mail-preparar').addEventListener('click', prepararBorrador);
    $('mail-enviar').addEventListener('click', enviarBorrador);

    cargarPanel();
    cargarBandeja();
  }

  document.addEventListener('DOMContentLoaded', arrancar);
})();
