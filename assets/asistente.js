/* Asistente · chat, citas, memoria sugerida y feedback. */
(function () {
  'use strict';

  var estado = null;
  var estadoVoz = null;
  var enviando = false;
  var grabando = null;
  var modoConversacion = false;
  var historial = [];
  var consentimientoVoz = false;
  var planOrquestacion = null;

  /* task-85 · Nombre personal del asistente por usuario (default Kairos). */
  var NOMBRE_POR_DEFECTO = 'Kairos';
  var LARGO_NOMBRE = 40;

  function $(id) { return document.getElementById(id); }

  function api(ruta, opciones) {
    var config = opciones || {};
    config.credentials = 'same-origin';
    config.headers = config.headers || {};
    var esFormulario = !!(window.FormData && config.body instanceof FormData);
    if (config.body && typeof config.body !== 'string' && !esFormulario) {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(config.body);
    }
    return fetch(ruta, config).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { estado: r.status, datos: d };
      });
    });
  }

  function aviso(texto, tipo) {
    var caja = $('asi-aviso');
    if (!caja) return;
    caja.textContent = texto || '';
    caja.className = 'asi-aviso' + (tipo ? ' ' + tipo : '') + (texto ? '' : ' asi-oculto');
  }

  function escapar(texto) {
    var d = document.createElement('div');
    d.textContent = texto == null ? '' : String(texto);
    return d.innerHTML;
  }

  // ------------------------------------------------------------------
  // task-85 · Nombre personal del asistente (perfil · default Kairos)
  // ------------------------------------------------------------------
  function limpiarNombre(valor) {
    var texto = String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim();
    return texto.slice(0, LARGO_NOMBRE);
  }

  function nombreAsistente() {
    var perfil = (estado && estado.perfil) || {};
    var panel = perfil._panel || {};
    var nombre = limpiarNombre(perfil.nombre_asistente || panel.nombre_asistente);
    return nombre || NOMBRE_POR_DEFECTO;
  }

  function actualizarSaludo() {
    var saludo = $('asi-saludo');
    if (!saludo) return;
    var identidad = (estado && estado.perfil && estado.perfil.identidad) || {};
    var nombre = identidad.nombre || (estado && estado.usuario) || 'usuario';
    var cargo = identidad.cargo ? ' · ' + identidad.cargo : '';
    saludo.textContent = 'Hola, ' + nombre + cargo + '. Soy ' + nombreAsistente() +
      ', tu asistente.';
  }

  function pintarNombreAsistente() {
    var nombre = nombreAsistente();
    var subtitulo = $('asi-subtitulo');
    if (subtitulo) subtitulo.textContent = nombre + ' · tu asistente personal';
    var panel = $('asi-nombre-panel');
    if (panel) panel.textContent = nombre;
    var inicial = $('asi-mensaje-inicial');
    if (inicial) {
      inicial.textContent = 'Hola. Soy ' + nombre + ', tu asistente. Puedo consultar el ' +
        'portafolio, los proyectos, los riesgos, los cambios, los issues, los beneficios, ' +
        'los documentos del aplicativo (con citas) y la ayuda del aplicativo. Si me pides un ' +
        'cambio, preparo un borrador y tú decides: no ejecuto acciones. ¿Qué necesitas?';
    }
    var campo = $('asi-nombre-asistente');
    if (campo && document.activeElement !== campo && !campo.dataset.sucio) {
      campo.value = nombre;
    }
  }

  /* PUT /api/asistente/perfil con el perfil completo para no perder el resto
     de la configuración (identidad, preferencias, privacidad, voz, autonomía). */
  function perfilParaGuardar(cambios) {
    var perfil = (estado && estado.perfil) || {};
    var cuerpo = {
      identidad: perfil.identidad || {},
      preferencias: perfil.preferencias || {},
      privacidad: perfil.privacidad || {},
      voz: perfil.voz || {},
      autonomia: perfil.autonomia || 'consultar',
      nombre_asistente: nombreAsistente()
    };
    Object.keys(cambios || {}).forEach(function (clave) {
      cuerpo[clave] = cambios[clave];
    });
    return cuerpo;
  }

  function guardarNombreAsistente(ev) {
    if (ev) ev.preventDefault();
    var campo = $('asi-nombre-asistente');
    var nombre = limpiarNombre(campo && campo.value);
    if (!nombre) {
      aviso('Escribe un nombre para el asistente.', 'error');
      if (campo) campo.focus();
      return;
    }
    if (!estado) {
      aviso('Tu perfil todavía se está cargando. Intenta de nuevo en un momento.', 'error');
      return;
    }
    var boton = document.querySelector('#asi-form-nombre button[type="submit"]');
    if (boton) boton.disabled = true;
    aviso('Guardando el nombre del asistente…');
    api('/api/asistente/perfil', {
      method: 'PUT', body: perfilParaGuardar({ nombre_asistente: nombre })
    }).then(function (r) {
      if (boton) boton.disabled = false;
      if (r.estado === 401) { location.href = '/login.html?next=asistente.html'; return; }
      if (!r.datos || !r.datos.ok) {
        aviso('No se pudo guardar el nombre del asistente. Intenta de nuevo.', 'error');
        return;
      }
      var perfil = r.datos.perfil || {};
      if (estado) {
        estado.perfil = estado.perfil || {};
        estado.perfil.nombre_asistente = limpiarNombre(perfil.nombre_asistente) || nombre;
      }
      if (campo) {
        campo.value = nombreAsistente();
        delete campo.dataset.sucio;
      }
      actualizarSaludo();
      pintarNombreAsistente();
      aviso('Nombre del asistente guardado: «' + nombreAsistente() + '».', 'ok');
    }).catch(function () {
      if (boton) boton.disabled = false;
      aviso('No se pudo contactar al servidor para guardar el nombre.', 'error');
    });
  }

  // ------------------------------------------------------------------
  // B5 · citas documentales (RAG) y control humano
  // ------------------------------------------------------------------
  function etiquetaControl(autonomia) {
    var etiquetas = {
      consultar: 'Control humano · solo lectura',
      proponer: 'Control humano · propone, tú apruebas',
      confirmar: 'Control humano · confirmación reforzada'
    };
    return etiquetas[autonomia] || 'Control humano';
  }

  function pintarAutonomia(autonomia) {
    var selector = $('asi-autonomia');
    if (selector && autonomia) selector.value = autonomia;
    var badge = $('asi-control');
    if (badge) badge.textContent = etiquetaControl(autonomia);
    var meta = $('asi-control-meta');
    if (meta) {
      meta.textContent = autonomia === 'consultar'
        ? 'Solo lectura: no prepara borradores de cambio.'
        : 'Prepara borradores; ninguna escritura se ejecuta sin tu aprobación.';
    }
  }

  function pintarRag(rag) {
    var caja = $('asi-rag-estado');
    if (!caja || !rag) return;
    var documentos = rag.documentos != null ? rag.documentos : (rag.documentos_indexados || 0);
    var fragmentos = rag.fragmentos != null ? rag.fragmentos : 0;
    var texto = documentos + ' documentos · ' + fragmentos + ' fragmentos indexados';
    if (rag.motor) texto += ' · ' + rag.motor;
    caja.textContent = texto;
  }

  function pintarFuentes(burbuja, citas) {
    if (!citas || !citas.length) return;
    var caja = document.createElement('div');
    caja.className = 'asi-fuentes';
    caja.setAttribute('aria-label', 'Fuentes citadas');
    citas.forEach(function (cita) {
      var esDocumento = cita.tipo === 'documento_gestion' || cita.tipo === 'documento' ||
        cita.tipo === 'glosario';
      if (esDocumento && (cita.fragmento || cita.seccion)) {
        var detalle = document.createElement('details');
        detalle.className = 'asi-chip';
        detalle.style.display = 'block';
        detalle.style.marginTop = '4px';
        detalle.style.cursor = 'pointer';
        var resumen = document.createElement('summary');
        resumen.textContent = (cita.tipo || 'documento') + ': ' + (cita.id || '') +
          (cita.titulo ? ' · ' + cita.titulo : '') +
          (cita.seccion ? ' · ' + cita.seccion : '');
        var cuerpo = document.createElement('div');
        cuerpo.className = 'asi-meta';
        cuerpo.style.marginTop = '4px';
        cuerpo.textContent = cita.fragmento || 'Sección citada: ' + (cita.seccion || '');
        detalle.appendChild(resumen);
        detalle.appendChild(cuerpo);
        caja.appendChild(detalle);
      } else {
        var chip = document.createElement('span');
        chip.className = 'asi-chip';
        chip.textContent = (cita.tipo || 'dato') + ': ' + (cita.id || cita.titulo || '');
        if (cita.seccion) chip.title = cita.seccion;
        if (cita.fragmento) chip.title = String(cita.fragmento).slice(0, 240);
        caja.appendChild(chip);
      }
    });
    burbuja.appendChild(caja);
  }

  function botonesPropuesta(propuesta) {
    var fila = document.createElement('div');
    fila.className = 'asi-acciones';
    fila.style.marginTop = '6px';
    var aprobar = document.createElement('button');
    aprobar.type = 'button';
    aprobar.className = 'asi-boton pequeno';
    aprobar.textContent = 'Aprobar';
    aprobar.addEventListener('click', function () {
      decidirPropuesta(propuesta.codigo, 'aprobar', fila);
    });
    var rechazar = document.createElement('button');
    rechazar.type = 'button';
    rechazar.className = 'asi-boton secundario pequeno';
    rechazar.textContent = 'Rechazar';
    rechazar.addEventListener('click', function () {
      decidirPropuesta(propuesta.codigo, 'rechazar', fila);
    });
    fila.appendChild(aprobar);
    fila.appendChild(rechazar);
    return fila;
  }

  function pintarPropuestaEnMensaje(burbuja, propuesta) {
    if (!propuesta || !propuesta.codigo) return;
    var caja = document.createElement('div');
    caja.className = 'asi-aviso';
    caja.style.marginTop = '8px';
    caja.style.border = '1px solid #fcd34d';
    caja.style.background = '#fffbeb';
    var titulo = document.createElement('strong');
    titulo.textContent = 'Borrador ' + propuesta.codigo + ' · ' +
      (propuesta.accion || '') + ' ' + (propuesta.objeto || '');
    caja.appendChild(titulo);
    var nota = document.createElement('div');
    nota.className = 'asi-meta';
    nota.textContent = propuesta.nota ||
      'Requiere aprobación humana; el asistente no ejecuta la acción.';
    caja.appendChild(nota);
    caja.appendChild(botonesPropuesta(propuesta));
    burbuja.appendChild(caja);
  }

  function pintarPropuestas(lista) {
    var caja = $('asi-propuestas');
    if (!caja) return;
    caja.innerHTML = '';
    lista = lista || [];
    var meta = $('asi-propuestas-meta');
    if (meta) {
      meta.textContent = lista.length
        ? lista.length + ' borrador(es) pendiente(s) de aprobación humana.'
        : 'Sin borradores por revisar.';
    }
    lista.forEach(function (propuesta) {
      var item = document.createElement('div');
      item.className = 'asi-aviso';
      item.style.marginTop = '6px';
      var titulo = document.createElement('div');
      titulo.style.fontWeight = '600';
      titulo.textContent = propuesta.codigo + ' · ' + (propuesta.accion || '') + ' ' +
        (propuesta.objeto || '');
      item.appendChild(titulo);
      var nota = document.createElement('div');
      nota.className = 'asi-meta';
      nota.textContent = 'Pendiente de aprobación humana.';
      item.appendChild(nota);
      item.appendChild(botonesPropuesta(propuesta));
      caja.appendChild(item);
    });
  }

  function actualizarPanel(datos) {
    if (!datos) return;
    if (datos.autonomia) pintarAutonomia(datos.autonomia);
    if (datos.control_humano && datos.control_humano.autonomia) {
      pintarAutonomia(datos.control_humano.autonomia);
    }
    if (datos.propuestas_pendientes) pintarPropuestas(datos.propuestas_pendientes);
    if (datos.usados_hora) {
      var uso = $('asi-uso');
      if (uso) uso.textContent = datos.usados_hora + ' consultas';
    }
  }

  function decidirPropuesta(codigo, decision, contenedor) {
    if (!codigo) return;
    if (contenedor) {
      Array.prototype.forEach.call(contenedor.querySelectorAll('button'), function (b) {
        b.disabled = true;
      });
    }
    var verbo = decision === 'rechazar' ? 'Rechazo' : 'Apruebo';
    aviso('Registrando tu decisión humana sobre ' + codigo + '…');
    enviar(verbo + ' la propuesta ' + codigo);
  }

  function cambiarAutonomia() {
    var selector = $('asi-autonomia');
    if (!selector) return;
    var valor = selector.value;
    var perfil = (estado && estado.perfil) || {};
    if (!estado) {
      aviso('Tu perfil todavía se está cargando. Intenta de nuevo en un momento.', 'error');
      return;
    }
    api('/api/asistente/perfil', {
      method: 'PUT', body: perfilParaGuardar({ autonomia: valor })
    }).then(function (r) {
      if (!r.datos || !r.datos.ok) {
        aviso('No se pudo guardar la autonomía. Intenta de nuevo.', 'error');
        pintarAutonomia((perfil && perfil.autonomia) || 'consultar');
        return;
      }
      if (estado) {
        estado.perfil = r.datos.perfil || estado.perfil;
        estado.perfil.autonomia = valor;
      }
      pintarAutonomia(valor);
      pintarNombreAsistente();
      aviso('Autonomía actualizada a «' + valor + '». El asistente no ejecuta cambios: ' +
        'solo prepara borradores para tu aprobación.', 'ok');
    }).catch(function () {
      aviso('No se pudo contactar al servidor para guardar la autonomía.', 'error');
    });
  }

  function buscarEnDocumentos(ev) {
    if (ev) ev.preventDefault();
    var caja = $('asi-buscar-docs');
    var consulta = (caja && caja.value || '').trim();
    if (!consulta) {
      aviso('Escribe qué quieres buscar en los documentos indexados.', 'error');
      return;
    }
    if (caja) caja.value = '';
    enviar('¿Qué dicen los documentos sobre ' + consulta + '?');
  }

  function pintarCabecera() {
    if (!estado) return;
    actualizarSaludo();
    pintarNombreAsistente();
    var esReal = estado.modo === 'real';
    var motivo = estado.motivo_modo || '';
    var modo = esReal ? 'Motor conectado'
      : (estado.degradado ? 'IA simulada (respaldo)' :
         (estado.manual ? 'IA simulada (manual)' : 'IA simulada'));
    $('asi-modo').textContent = modo;
    $('asi-modo').className = 'asi-badge ' + (esReal ? 'verde' : 'ambar');
    $('asi-modo').title = motivo;
    $('asi-modelo').textContent = 'Motor: ' +
      (estado.proveedor_configurado || estado.proveedor || 'simulado') +
      (estado.modelo ? ' / ' + estado.modelo : '');
    var badgeMotor = $('asi-motor-badge');
    if (badgeMotor) {
      badgeMotor.textContent = esReal ? 'Conectado'
        : (estado.degradado ? 'Simulado · respaldo' : 'Simulado');
      badgeMotor.className = 'asi-badge ' + (esReal ? 'verde' : 'ambar');
    }
    var textoMotor = $('asi-motor-estado');
    if (textoMotor) {
      textoMotor.textContent = esReal
        ? 'Motor ' + (estado.proveedor || '') + ' / ' + (estado.modelo || '') +
          ' · sonda OK'
        : 'IA simulada: ' + (motivo || 'motor real no configurado o no disponible');
    }
    $('asi-pendientes').textContent = estado.pendientes ?
      estado.pendientes + ' memoria(s) por revisar' : 'Memoria al día';
    $('asi-uso').textContent = (estado.uso ? estado.uso.consultas : 0) + ' consultas';
    var panel = (estado.perfil && estado.perfil._panel) || {};
    pintarAutonomia(panel.autonomia ||
      (estado.perfil && estado.perfil.autonomia) || 'consultar');
    pintarRag(panel.rag || estado.rag);
    pintarPropuestas(panel.propuestas_pendientes || []);
  }

  function pintarSugerencias(lista) {
    var caja = $('asi-sugerencias');
    if (!caja) return;
    caja.innerHTML = '';
    (lista || []).forEach(function (texto) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = texto;
      b.addEventListener('click', function () { enviar(texto); });
      caja.appendChild(b);
    });
  }

  function perfilVoz() {
    return (estado && estado.perfil && estado.perfil.voz) || {};
  }

  function vocesNavegador() {
    if (!window.speechSynthesis) return [];
    return window.speechSynthesis.getVoices() || [];
  }

  function hablar(texto) {
    var voz = perfilVoz();
    if (!texto || voz.tts === 'ninguno') return Promise.resolve();
    if (voz.tts === 'sapi' || voz.tts === 'piper') {
      return fetch('/api/asistente/voz/hablar', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texto: texto, voz: perfilVoz().voz || '' })
      }).then(function (respuesta) {
        var tipo = respuesta.headers.get('Content-Type') || '';
        if (tipo.indexOf('application/json') >= 0) {
          return respuesta.json().then(function (d) {
            if (d && d.modo === 'navegador') return hablarNavegador(texto);
            return null;
          });
        }
        return respuesta.blob().then(function (blob) {
          return new Promise(function (resolver) {
            var audio = new Audio(URL.createObjectURL(blob));
            audio.onended = resolver; audio.onerror = resolver;
            audio.play().catch(resolver);
          });
        });
      }).catch(function () { return hablarNavegador(texto); });
    }
    return hablarNavegador(texto);
  }

  function hablarNavegador(texto) {
    return new Promise(function (resolver) {
      if (!window.speechSynthesis) {
        aviso('Este navegador no soporta salida de voz.', 'error');
        resolver(); return;
      }
      try {
        window.speechSynthesis.cancel();
        var voz = perfilVoz();
        var frase = new SpeechSynthesisUtterance(texto);
        frase.lang = (voz.idioma || 'es') === 'en' ? 'en-US' : 'es-ES';
        frase.rate = Math.max(0.5, Math.min(2, parseFloat(voz.velocidad) || 1));
        var voces = vocesNavegador();
        var elegida = null;
        if (voz.voz) {
          elegida = voces.filter(function (v) { return v.name === voz.voz; })[0] || null;
        }
        if (!elegida) {
          elegida = voces.filter(function (v) { return (v.lang || '').indexOf(frase.lang.slice(0, 2)) === 0; })[0] || null;
        }
        if (elegida) frase.voice = elegida;
        frase.onend = resolver;
        frase.onerror = resolver;
        window.speechSynthesis.speak(frase);
      } catch (e) { aviso('No se pudo iniciar la voz.', 'error'); resolver(); }
    });
  }

  function cargarVoz() {
    api('/api/asistente/voz/estado').then(function (r) {
      if (!r.datos || !r.datos.ok) return;
      estadoVoz = r.datos;
      var caja = $('asi-voz-estado');
      if (caja) {
        var stt = r.datos.stt || {};
        var tts = r.datos.tts || {};
        caja.textContent = 'Salida: ' + (tts.proveedor || '?') +
          ' · Entrada: ' + (stt.proveedor || '?') +
          (stt.disponible ? ' (lista)' : ' (no disponible)');
      }
      var mic = $('asi-mic');
      if (mic && (!r.datos.stt || !r.datos.stt.disponible)) {
        mic.disabled = true;
        mic.title = 'La entrada de voz no está configurada en el servidor';
      }
    });
  }

  function agregarMensaje(tipo, texto, datos) {
    var chat = $('asi-chat');
    var burbuja = document.createElement('div');
    burbuja.className = 'asi-mensaje ' + tipo;
    burbuja.textContent = texto || '';
    if (tipo === 'asistente' && texto && texto !== 'Consultando…') {
      var barraVoz = document.createElement('div');
      barraVoz.className = 'asi-acciones';
      var escuchar = document.createElement('button');
      escuchar.type = 'button'; escuchar.className = 'asi-mini'; escuchar.textContent = '🔊 Escuchar';
      escuchar.addEventListener('click', function () { hablar(texto); });
      barraVoz.appendChild(escuchar);
      burbuja.appendChild(barraVoz);
    }
    if (datos && datos.archivo_contexto && datos.archivo_contexto.nombre) {
      var metaArchivo = document.createElement('div');
      metaArchivo.className = 'asi-meta';
      metaArchivo.style.marginTop = '6px';
      var contexto = datos.archivo_contexto;
      metaArchivo.textContent = 'Archivo en contexto: ' + contexto.nombre +
        (contexto.extraido === false
          ? ' (sin texto extraíble; se citan solo sus metadatos)'
          : (contexto.longitud ? ' · ' + contexto.longitud + ' caracteres leídos' : ''));
      burbuja.appendChild(metaArchivo);
    }
    if (datos && datos.citas && datos.citas.length) {
      pintarFuentes(burbuja, datos.citas);
    }
    if (datos && datos.rag && datos.rag.consulta) {
      var metaRag = document.createElement('div');
      metaRag.className = 'asi-meta';
      metaRag.textContent = 'Búsqueda documental: ' + (datos.rag.fragmentos || 0) +
        ' fragmento(s) citado(s) · cobertura ' +
        Math.round((datos.rag.cobertura || 0) * 100) + '%';
      burbuja.appendChild(metaRag);
    }
    if (datos && datos.evento_id) {
      var acciones = document.createElement('div');
      acciones.className = 'asi-acciones';
      var util = document.createElement('button');
      util.type = 'button'; util.className = 'asi-mini'; util.textContent = 'Útil';
      util.addEventListener('click', function () { darFeedback(datos.evento_id, 1, util); });
      var noUtil = document.createElement('button');
      noUtil.type = 'button'; noUtil.className = 'asi-mini'; noUtil.textContent = 'No útil';
      noUtil.addEventListener('click', function () { darFeedback(datos.evento_id, -1, noUtil); });
      acciones.appendChild(util); acciones.appendChild(noUtil);
      burbuja.appendChild(acciones);
    }
    if (datos && datos.memorias_sugeridas && datos.memorias_sugeridas.length) {
      var memoria = document.createElement('div');
      memoria.className = 'asi-aviso';
      memoria.style.marginTop = '8px';
      memoria.textContent = '¿Quieres que recuerde esto? ' +
        datos.memorias_sugeridas.map(function (m) { return m.valor; }).join(' · ');
      var guardar = document.createElement('button');
      guardar.type = 'button'; guardar.className = 'asi-mini'; guardar.textContent = 'Guardar';
      guardar.addEventListener('click', function () {
        var pendientes = datos.memorias_sugeridas.slice();
        var guardadas = 0;
        pendientes.forEach(function (m) {
          api('/api/asistente/memoria', { method: 'POST', body: {
            tipo: m.tipo || 'preferencia', valor: m.valor, estado: 'activa'
          }}).then(function (r) {
            if (r.datos && r.datos.ok) guardadas += 1;
            if (guardadas === pendientes.length) {
              memoria.textContent = 'Memoria guardada. Puedes editarla en Mi Asistente.';
            }
          });
        });
      });
      var descartar = document.createElement('button');
      descartar.type = 'button'; descartar.className = 'asi-mini'; descartar.textContent = 'Ahora no';
      descartar.addEventListener('click', function () { memoria.remove(); });
      var fila = document.createElement('div');
      fila.className = 'asi-acciones';
      fila.appendChild(guardar); fila.appendChild(descartar);
      memoria.appendChild(fila);
      burbuja.appendChild(memoria);
    }
    if (datos && datos.propuesta_nueva) {
      pintarPropuestaEnMensaje(burbuja, datos.propuesta_nueva);
    }
    if (datos) actualizarPanel(datos);
    chat.appendChild(burbuja);
    chat.scrollTop = chat.scrollHeight;
    return burbuja;
  }

  function darFeedback(eventoId, valor, boton) {
    api('/api/asistente/feedback', { method: 'POST', body: { evento_id: eventoId, valor: valor } })
      .then(function (r) {
        if (r.datos && r.datos.ok) {
          boton.textContent = valor === 1 ? 'Gracias ✓' : 'Registrado';
          boton.disabled = true;
        }
      });
  }

  function mostrarPlanOrquestacion(datos) {
    planOrquestacion = datos;
    var caja = $('asi-orq');
    if (!caja) return;
    var pasos = (datos.pasos || []).map(function (p) {
      return '<li><b>' + escapar(p.agente) + '</b> · ' + escapar(p.nombre) +
        ' <span class="asi-meta">(' + escapar(p.proceso) + ')</span></li>';
    }).join('');
    $('asi-orq-resumen').innerHTML =
      '<b>Plan de AG-01</b> <span class="asi-meta">' + escapar(datos.orquestacion_id || '') + '</span>' +
      '<div style="margin-top:6px">' + escapar(datos.objetivo || '') + '</div>' +
      '<ul style="margin:8px 0 0 18px;padding:0">' + pasos + '</ul>' +
      '<div class="asi-meta" style="margin-top:6px">' + escapar(datos.politica || '') + '</div>';
    caja.hidden = false;
  }

  function orquestar() {
    var objetivo = ($('asi-pregunta').value || '').trim();
    if (!objetivo) { aviso('Escriba primero la necesidad que desea orquestar.', 'error'); return; }
    aviso('AG-01 está preparando el plan…');
    api('/api/asistente/orquestar/planificar', { method: 'POST', body: {
      objetivo: objetivo, contexto: { pagina: location.pathname }
    } }).then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo planificar.', 'error'); return; }
      mostrarPlanOrquestacion(r.datos);
      aviso('Plan listo. Revíselo y pulse Ejecutar plan para confirmar.', 'ok');
    }).catch(function () { aviso('No se pudo contactar al orquestador.', 'error'); });
  }

  function ejecutarPlanOrquestacion() {
    if (!planOrquestacion) return;
    var boton = $('asi-orq-ejecutar');
    if (boton) boton.disabled = true;
    aviso('AG-01 está ejecutando el plan con los agentes seleccionados…');
    api('/api/asistente/orquestar/ejecutar', { method: 'POST', body: {
      objetivo: planOrquestacion.objetivo,
      plan: planOrquestacion,
      contexto: { pagina: location.pathname }
    } }).then(function (r) {
      if (boton) boton.disabled = false;
      if (!r.datos.ok) { aviso(r.datos.error || 'No se pudo ejecutar el plan.', 'error'); return; }
      $('asi-orq').hidden = true;
      planOrquestacion = null;
      agregarMensaje('asistente', r.datos.resumen || 'Orquestación completada.');
      aviso('Informe recibido de AG-01. Revise los hallazgos y decida el siguiente paso.', 'ok');
    }).catch(function () {
      if (boton) boton.disabled = false;
      aviso('No se pudo ejecutar la orquestación.', 'error');
    });
  }

  function enviar(pregunta, extras) {
    pregunta = (pregunta || '').trim();
    if (!pregunta || enviando) return;
    extras = extras || {};
    enviando = true;
    $('asi-enviar').disabled = true;
    aviso('');
    agregarMensaje('usuario', pregunta);
    $('asi-pregunta').value = '';
    var burbuja = agregarMensaje('asistente', '');
    var acumulado = '';
    var finales = null;
    var habladoHasta = 0;
    var debeHablar = perfilVoz().auto_leer || modoConversacion;

    function procesarBloque(bloque) {
      bloque.split('\n').forEach(function (linea) {
        if (linea.indexOf('data:') !== 0) return;
        var evento;
        try { evento = JSON.parse(linea.slice(5).trim()); } catch (e) { return; }
        if (evento.delta) {
          acumulado += evento.delta;
          burbuja.textContent = acumulado;
          var chat = $('asi-chat'); chat.scrollTop = chat.scrollHeight;
          if (debeHablar) {
            var pendiente = acumulado.slice(habladoHasta);
            var corte = pendiente.search(/[.!?]\s/);
            if (corte >= 0) {
              var frase = pendiente.slice(0, corte + 1).trim();
              if (frase) hablar(frase);
              habladoHasta += corte + 1;
            }
          }
        }
        if (evento.error) {
          burbuja.textContent = evento.error;
          aviso(evento.error, 'error');
        }
        if (evento.fin) finales = evento;
      });
    }

    function terminar() {
      burbuja.remove();
      enviando = false;
      $('asi-enviar').disabled = false;
      if (!finales) {
        agregarMensaje('asistente', 'No pude obtener respuesta. Intenta de nuevo.');
        return;
      }
      if (finales.error) {
        agregarMensaje('asistente', finales.error);
        aviso(finales.error, 'error');
        return;
      }
      agregarMensaje('asistente', finales.respuesta, finales);
      if (finales.sugerencias) pintarSugerencias(finales.sugerencias);
      historial.push({ rol: 'user', contenido: pregunta });
      historial.push({ rol: 'assistant', contenido: finales.respuesta });
      historial = historial.slice(-8);
      var resto = acumulado.slice(habladoHasta).trim();
      if (debeHablar) {
        var terminarVoz = function () {
          if (modoConversacion) iniciarTurnoVoz();
        };
        if (resto) hablar(resto).then(terminarVoz);
        else terminarVoz();
      } else if (modoConversacion) {
        iniciarTurnoVoz();
      }
      $('asi-pregunta').focus();
    }

    var cuerpoChat = {
      pregunta: pregunta,
      pagina: location.pathname,
      historial: historial.slice(-8),
      conversacional: modoConversacion ||
        ((estado && estado.perfil && estado.perfil.preferencias &&
          estado.perfil.preferencias.estilo) !== 'formal')
    };
    Object.keys(extras).forEach(function (clave) {
      if (extras[clave] !== undefined && extras[clave] !== null) cuerpoChat[clave] = extras[clave];
    });

    fetch('/api/asistente/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(cuerpoChat)
    }).then(function (respuesta) {
      if (respuesta.status === 401) { location.href = '/login.html?next=asistente.html'; return null; }
      if (!respuesta.ok || !respuesta.body) throw new Error('stream no disponible');
      var lector = respuesta.body.getReader();
      var decodificador = new TextDecoder();
      var buffer = '';
      function leer() {
        return lector.read().then(function (parte) {
          if (parte.done) return;
          buffer += decodificador.decode(parte.value, { stream: true });
          var bloques = buffer.split('\n\n');
          buffer = bloques.pop();
          bloques.forEach(procesarBloque);
          return leer();
        });
      }
      return leer();
    }).then(terminar).catch(function () {
      enviarJson(pregunta, burbuja, extras);
    });
  }

  function enviarJson(pregunta, burbuja, extras) {
    if (burbuja) burbuja.remove();
    var espera = agregarMensaje('asistente', 'Consultando…');
    var cuerpoChat = { pregunta: pregunta, pagina: location.pathname };
    Object.keys(extras || {}).forEach(function (clave) {
      if (extras[clave] !== undefined && extras[clave] !== null) cuerpoChat[clave] = extras[clave];
    });
    api('/api/asistente/chat', { method: 'POST', body: cuerpoChat })
      .then(function (r) {
        espera.remove();
        if (!r.datos || !r.datos.ok) {
          agregarMensaje('asistente', (r.datos && r.datos.error) || 'No pude responder.');
          return;
        }
        agregarMensaje('asistente', r.datos.respuesta, r.datos);
        historial.push({ rol: 'user', contenido: pregunta });
        historial.push({ rol: 'assistant', contenido: r.datos.respuesta });
        historial = historial.slice(-8);
        if (perfilVoz().auto_leer || modoConversacion) {
          hablar(r.datos.respuesta).then(function () {
            if (modoConversacion) iniciarTurnoVoz();
          });
        } else if (modoConversacion) {
          iniciarTurnoVoz();
        }
      })
      .catch(function () { espera.remove(); agregarMensaje('asistente', 'No pude contactar al servidor.'); })
      .then(function () { enviando = false; $('asi-enviar').disabled = false; });
  }

  function codificarWav(muestras, tasa) {
    var buffer = new ArrayBuffer(44 + muestras.length * 2);
    var vista = new DataView(buffer);
    function escribirTexto(pos, texto) {
      for (var i = 0; i < texto.length; i++) vista.setUint8(pos + i, texto.charCodeAt(i));
    }
    escribirTexto(0, 'RIFF');
    vista.setUint32(4, 36 + muestras.length * 2, true);
    escribirTexto(8, 'WAVE');
    escribirTexto(12, 'fmt ');
    vista.setUint32(16, 16, true); vista.setUint16(20, 1, true);
    vista.setUint16(22, 1, true); vista.setUint32(24, tasa, true);
    vista.setUint32(28, tasa * 2, true); vista.setUint16(32, 2, true);
    vista.setUint16(34, 16, true); escribirTexto(36, 'data');
    vista.setUint32(40, muestras.length * 2, true);
    var pos = 44;
    for (var j = 0; j < muestras.length; j++) {
      var s = Math.max(-1, Math.min(1, muestras[j]));
      vista.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      pos += 2;
    }
    return new Blob([vista], { type: 'audio/wav' });
  }

  function remuestrear(muestras, origen, destino) {
    if (origen === destino) return muestras;
    var factor = origen / destino;
    var largo = Math.floor(muestras.length / factor);
    var salida = new Float32Array(largo);
    for (var i = 0; i < largo; i++) {
      var pos = i * factor, base = Math.floor(pos), resto = pos - base;
      var a = muestras[base] || 0, b = muestras[base + 1] || a;
      salida[i] = a + (b - a) * resto;
    }
    return salida;
  }

  function enviarAudio(blob) {
    var datos = new FormData();
    datos.append('audio', blob, 'voz.wav');
    aviso('Transcribiendo audio en el servidor…');
    api('/api/asistente/voz/transcribir', { method: 'POST', body: datos })
      .then(function (r) {
        if (r.datos && r.datos.ok && (r.datos.texto || '').trim()) {
          aviso('Audio transcrito.', 'ok');
          $('asi-pregunta').value = r.datos.texto;
          enviar(r.datos.texto);
          return;
        }
        var error = (r.datos && r.datos.error) || 'No se reconoció voz. Intenta de nuevo.';
        aviso(error, 'error');
        if (modoConversacion) setTimeout(iniciarTurnoVoz, 1200);
      }).catch(function () {
        aviso('No se pudo enviar el audio.', 'error');
        if (modoConversacion) setTimeout(iniciarTurnoVoz, 1500);
      });
  }

  function detenerGrabacion() {
    var g = grabando;
    grabando = null;
    var boton = $('asi-mic');
    if (boton) { boton.classList.remove('grabando'); boton.innerHTML = '&#127908;'; boton.title = 'Hablar al asistente'; }
    if (!g) return;
    clearTimeout(g.limite);
    try { g.proc.disconnect(); g.fuente.disconnect(); } catch (e) { }
    try { g.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
    var total = g.trozos.reduce(function (n, t) { return n + t.length; }, 0);
    var muestras = new Float32Array(total);
    var pos = 0;
    g.trozos.forEach(function (trozo) { muestras.set(trozo, pos); pos += trozo.length; });
    var tasa = g.tasa;
    try { g.contexto.close(); } catch (e) { }
    if (!total) { aviso('No se grabó audio.', 'error'); if (g.auto) setTimeout(iniciarTurnoVoz, 1000); return; }
    if (g.auto && g.estado && !g.estado.hablado) {
      aviso('No se detectó voz. Habla más cerca del micrófono.', 'error');
      setTimeout(iniciarTurnoVoz, 1200);
      return;
    }
    var wav = codificarWav(remuestrear(muestras, tasa, 16000), 16000);
    enviarAudio(wav);
  }

  function iniciarGrabacion(auto) {
    if (grabando) { detenerGrabacion(); return; }
    var voz = perfilVoz();
    if (voz.stt === 'ninguno') { aviso('La entrada de voz está desactivada.', 'error'); return; }
    if (!voz.consentimiento && !consentimientoVoz && !window.confirm(
        '¿Autorizas el uso del micrófono? El audio se procesa localmente y no se guarda.')) {
      return;
    }
    consentimientoVoz = true;
    if (voz.stt === 'navegador') {
      var Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Reconocimiento) { aviso('El navegador no soporta reconocimiento de voz.', 'error'); return; }
      var rec = new Reconocimiento();
      rec.lang = (voz.idioma || 'es') === 'en' ? 'en-US' : 'es-ES';
      rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onresult = function (ev) {
        var texto = ev.results[0][0].transcript;
        $('asi-pregunta').value = texto; enviar(texto);
      };
      rec.onerror = function () { aviso('No se pudo reconocer la voz.', 'error'); };
      rec.start(); aviso('Escuchando…');
      return;
    }
    if (!estadoVoz || !estadoVoz.stt || !estadoVoz.stt.disponible) {
      aviso('La entrada de voz no está disponible en el servidor.', 'error');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      aviso('Este navegador no permite grabar audio.', 'error'); return;
    }
    navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    }).then(function (stream) {
      var Contexto = window.AudioContext || window.webkitAudioContext;
      var contexto = new Contexto();
      var fuente = contexto.createMediaStreamSource(stream);
      var procesador = contexto.createScriptProcessor(4096, 1, 1);
      var trozos = [];
      var estado = { hablado: false, silencio: 0, ultimo: Date.now() };
      procesador.onaudioprocess = function (ev) {
        var datos = ev.inputBuffer.getChannelData(0);
        trozos.push(new Float32Array(datos));
        if (!auto) return;
        var suma = 0;
        for (var i = 0; i < datos.length; i += 8) suma += datos[i] * datos[i];
        var rms = Math.sqrt(suma / (datos.length / 8));
        var ahora = Date.now();
        if (rms > 0.01) {
          estado.hablado = true; estado.silencio = 0; estado.ultimo = ahora;
        } else if (estado.hablado) {
          if (!estado.silencio) estado.silencio = ahora;
          else if (ahora - estado.silencio > 1500) detenerGrabacion();
        }
      };
      fuente.connect(procesador); procesador.connect(contexto.destination);
      grabando = { stream: stream, contexto: contexto, fuente: fuente,
        procesador: procesador, trozos: trozos, tasa: contexto.sampleRate,
        auto: !!auto, inicio: Date.now(), estado: estado };
      var boton = $('asi-mic');
      boton.classList.add('grabando'); boton.innerHTML = '&#9632;'; boton.title = 'Detener grabación';
      aviso(auto ? 'Escuchando… habla ahora.' : 'Grabando… pulsa de nuevo para enviar.');
      grabando.limite = setTimeout(detenerGrabacion, auto ? 20000 : 60000);
    }).catch(function () {
      aviso('No se pudo acceder al micrófono. Revisa los permisos del navegador.', 'error');
    });
  }

  function iniciarTurnoVoz() {
    if (!modoConversacion || grabando || enviando) return;
    setTimeout(function () {
      if (modoConversacion && !grabando && !enviando) iniciarGrabacion(true);
    }, 250);
  }

  function estadoConversacion(activo) {
    var boton = $('asi-conversacion');
    if (boton) {
      boton.textContent = activo ? 'Detener conversación' : 'Iniciar conversación';
      boton.classList.toggle('activa', activo);
    }
  }

  function alternarConversacion() {
    modoConversacion = !modoConversacion;
    estadoConversacion(modoConversacion);
    if (!modoConversacion) {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      if (grabando) detenerGrabacion();
      aviso('Modo conversación detenido.', '');
      return;
    }
    if (!estadoVoz || !estadoVoz.stt || !estadoVoz.stt.disponible) {
      modoConversacion = false; estadoConversacion(false);
      aviso('La entrada de voz no está disponible; configura el micrófono.', 'error');
      return;
    }
    aviso('Modo conversación: habla y el asistente responderá en voz alta.', 'ok');
    iniciarTurnoVoz();
  }

  // ------------------------------------------------------------------
  // task-81 · Archivos del asistente: carga, lectura e importación
  // task-83 · Límites paramétricos (50 MB normal / 500 MB autorizable) y
  //           autorización de archivos grandes: solicitud 202, solicitudes
  //           propias y bandeja de aprobación del autorizador.
  // Contrato: /api/asistente/archivos (GET/POST/DELETE),
  //           /api/asistente/archivos/<id>/texto|preview|importar,
  //           /api/asistente/archivos/autorizaciones (GET) y
  //           /api/asistente/archivos/autorizaciones/<id>/decidir (POST), y
  //           chat con archivo_id. Si el backend aún no responde (404/501)
  //           la zona se degrada con aviso claro y el chat sigue intacto.
  // ------------------------------------------------------------------
  var ARCHIVOS = {
    disponible: false,
    archivos: [],
    tipos: {},
    tiposPermitidos: [],
    capacidades: {},
    limiteMb: 50,
    limiteMbAutorizado: 500,
    maxArchivos: 50,
    seleccionado: null,
    preview: null,
    previewImportable: false,
    requiereReemplazo: false,
    proyectosCargados: false,
    subiendo: false,
    // task-83 · autorización de archivos grandes
    autorizacionDisponible: false,
    autorizacionComprobada: false,
    puedoAutorizar: false,
    propias: [],
    pendientes: [],
    cargandoAutorizaciones: false,
    decidiendo: null,
    mensajeCarga: null,
    mensajeDecision: null
  };
  var TIPOS_LECTURA = ['txt', 'md', 'markdown', 'csv', 'json', 'docx', 'xlsx', 'pdf', 'pptx'];
  var TIPOS_IMPORTACION = ['csv', 'xer', 'mpp', 'mpt', 'xml', 'mpx'];
  var ETIQUETAS_CAPACIDAD = {
    lectura: 'Lectura', analisis: 'Análisis', importacion: 'Importación', adjunto: 'Adjunto'
  };

  function archivoEl(id) { return document.getElementById(id); }

  function normalizarExtension(valor) {
    return String(valor == null ? '' : valor).replace(/^\./, '').toLowerCase();
  }

  function extensionArchivo(nombre) {
    var limpio = String(nombre || '').split(/[?#]/)[0];
    var punto = limpio.lastIndexOf('.');
    return punto >= 0 ? limpio.slice(punto + 1).toLowerCase() : '';
  }

  function extensionMeta(meta) {
    var ext = normalizarExtension(meta && (meta.extension || meta.ext));
    return ext || extensionArchivo(meta && (meta.nombre_original || meta.nombre));
  }

  function textoExtensiones(lista) {
    return (lista || []).map(function (e) { return String(e).toUpperCase(); }).join(', ');
  }

  function capacidadesArchivo(meta) {
    var caps = [];
    if (meta && meta.capacidades) {
      if (Array.isArray(meta.capacidades)) caps = meta.capacidades.slice();
      else if (typeof meta.capacidades === 'object') {
        caps = Object.keys(meta.capacidades).filter(function (k) { return meta.capacidades[k]; });
      } else caps = String(meta.capacidades).split(/[,;\s]+/);
    } else if (meta && meta.capacidad) {
      caps = [meta.capacidad];
    }
    if (!caps.length) {
      var ext = extensionMeta(meta);
      if (TIPOS_LECTURA.indexOf(ext) >= 0) caps.push('lectura');
      if (TIPOS_IMPORTACION.indexOf(ext) >= 0) caps.push('importacion');
      if (!caps.length) caps.push('adjunto');
    }
    return caps.map(function (c) { return String(c).toLowerCase(); });
  }

  function esExtraible(meta) {
    if (!meta) return false;
    if (meta.extraible === true) return true;
    if (meta.extraible === false) return false;
    var caps = capacidadesArchivo(meta);
    return caps.indexOf('lectura') >= 0 || caps.indexOf('analisis') >= 0;
  }

  function esImportable(meta) {
    if (!meta) return false;
    if (meta.importable === true) return true;
    if (meta.importable === false) return false;
    return capacidadesArchivo(meta).indexOf('importacion') >= 0;
  }

  function extensionesLectura() {
    var tipos = ARCHIVOS.tipos || {};
    var salida = [];
    Object.keys(tipos).forEach(function (ext) {
      if ((tipos[ext] || {}).extraccion) salida.push(ext);
    });
    return salida.length ? salida : TIPOS_LECTURA.slice();
  }

  function extensionesImportacion() {
    var tipos = ARCHIVOS.tipos || {};
    var salida = [];
    Object.keys(tipos).forEach(function (ext) {
      if ((tipos[ext] || {}).importacion) salida.push(ext);
    });
    return salida.length ? salida : TIPOS_IMPORTACION.slice();
  }

  function extensionesPermitidas() {
    var lista = ARCHIVOS.tiposPermitidos;
    if (Array.isArray(lista) && lista.length) {
      return lista.map(normalizarExtension).filter(Boolean);
    }
    var unicas = TIPOS_LECTURA.concat(TIPOS_IMPORTACION);
    return unicas.filter(function (ext, i) { return unicas.indexOf(ext) === i; });
  }

  function limiteMbAutorizado() {
    var normal = Number(ARCHIVOS.limiteMb) || 50;
    var autorizado = Number(ARCHIVOS.limiteMbAutorizado) || 500;
    return autorizado > normal ? autorizado : normal;
  }

  function numeroMb(valor, porDefecto) {
    var n = Number(valor);
    if (!isFinite(n) || n <= 0) return porDefecto;
    return Math.round(n * 10) / 10;
  }

  /** Pinta los textos de límites de forma paramétrica (50 MB / 500 MB). */
  function pintarLimitesArchivos() {
    var normal = numeroMb(ARCHIVOS.limiteMb, 50);
    var autorizado = numeroMb(limiteMbAutorizado(), 500);
    var limite = archivoEl('asi-archivos-limite');
    if (limite) {
      limite.textContent = 'Límite: ' + normal + ' MB por archivo · hasta ' +
        autorizado + ' MB con autorización · ' + ARCHIVOS.maxArchivos + ' archivos';
    }
    var notaLimite = archivoEl('asi-archivos-nota-limite');
    if (notaLimite) {
      notaLimite.textContent = 'Hasta ' + normal + ' MB por archivo y ' +
        ARCHIVOS.maxArchivos + ' archivos por usuario. Los archivos de más de ' +
        normal + ' MB (hasta ' + autorizado + ' MB) requieren autorización de otra persona.';
    }
    var normalEl = archivoEl('asi-archivos-limite-normal');
    if (normalEl) normalEl.textContent = normal + ' MB';
    var autorizadoEl = archivoEl('asi-archivos-limite-autorizado');
    if (autorizadoEl) {
      autorizadoEl.textContent = 'Hasta ' + autorizado + ' MB con autorización.';
    }
    var authNormal = archivoEl('asi-autorizaciones-limite-normal');
    if (authNormal) authNormal.textContent = normal + ' MB';
    var authAutorizado = archivoEl('asi-autorizaciones-limite-autorizado');
    if (authAutorizado) authAutorizado.textContent = autorizado + ' MB';
  }

  function pintarTiposArchivos() {
    var lectura = archivoEl('asi-archivos-lectura');
    if (lectura) lectura.textContent = textoExtensiones(extensionesLectura()) + '.';
    var importacion = archivoEl('asi-archivos-importacion');
    if (importacion) importacion.textContent = textoExtensiones(extensionesImportacion()) + '.';
    var permitidas = extensionesPermitidas();
    var nota = archivoEl('asi-archivos-nota-formatos');
    if (nota) nota.textContent = 'Formatos admitidos: ' + textoExtensiones(permitidas) + '.';
    var input = archivoEl('asi-archivo-input');
    if (input) input.accept = permitidas.map(function (ext) { return '.' + ext; }).join(',');
    pintarLimitesArchivos();
  }

  function estadoArchivos(texto, tipo, conCargando) {
    var caja = archivoEl('asi-archivos-estado');
    if (!caja) return;
    caja.className = 'asi-archivos-estado' + (tipo ? ' ' + tipo : '') +
      (texto ? '' : ' asi-oculto');
    caja.innerHTML = '';
    if (conCargando) {
      var giro = document.createElement('span');
      giro.className = 'asi-cargando';
      giro.setAttribute('aria-hidden', 'true');
      caja.appendChild(giro);
    }
    if (texto) caja.appendChild(document.createTextNode(texto));
  }

  function badgeArchivos(texto, tipo) {
    var badge = archivoEl('asi-archivos-badge');
    if (!badge) return;
    badge.textContent = texto;
    badge.className = 'asi-badge' + (tipo ? ' ' + tipo : '');
  }

  function desplazarSuave(elemento) {
    if (!elemento || !elemento.scrollIntoView) return;
    var reducir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      elemento.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'center' });
    } catch (e) { elemento.scrollIntoView(); }
  }

  function formatearBytes(valor) {
    var n = Number(valor) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace('.', ',') + ' KB';
    return (n / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
  }

  function fechaArchivo(valor) {
    if (!valor) return '';
    try {
      var fecha = new Date(valor);
      if (isNaN(fecha.getTime())) return String(valor);
      return fecha.toLocaleString('es-DO', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (e) { return String(valor); }
  }

  function degradarArchivos(motivo, detalle) {
    ARCHIVOS.disponible = false;
    ARCHIVOS.subiendo = false;
    var drop = archivoEl('asi-drop');
    if (drop) {
      drop.classList.add('asi-drop-degradado');
      drop.classList.remove('asi-drop-activo');
      drop.setAttribute('data-degradado', '1');
      drop.setAttribute('aria-disabled', 'true');
    }
    var input = archivoEl('asi-archivo-input');
    if (input) input.disabled = true;
    var reintentar = archivoEl('asi-archivos-reintentar');
    if (reintentar) reintentar.hidden = false;
    badgeArchivos('No disponible', 'ambar');
    if (detalle) estadoArchivos(motivo + ' ' + detalle, 'error');
    else estadoArchivos(motivo, 'error');
    var vacio = archivoEl('asi-archivos-vacio');
    if (vacio) {
      vacio.hidden = false;
      vacio.textContent = motivo;
    }
    var tabla = document.querySelector('.asi-archivos-tabla');
    if (tabla) tabla.hidden = true;
    var total = archivoEl('asi-archivos-total');
    if (total) total.textContent = '';
    var cuerpo = archivoEl('asi-archivos-lista');
    if (cuerpo) cuerpo.innerHTML = '';
    ARCHIVOS.seleccionado = null;
    actualizarAccionesArchivo();
  }

  function habilitarArchivos() {
    ARCHIVOS.disponible = true;
    var drop = archivoEl('asi-drop');
    if (drop) {
      drop.classList.remove('asi-drop-degradado');
      drop.removeAttribute('data-degradado');
      drop.removeAttribute('aria-disabled');
    }
    var input = archivoEl('asi-archivo-input');
    if (input) input.disabled = false;
    var reintentar = archivoEl('asi-archivos-reintentar');
    if (reintentar) reintentar.hidden = true;
    badgeArchivos('Disponible', 'verde');
  }

  function cargarArchivos() {
    if (!archivoEl('asi-archivos')) return;
    badgeArchivos('Comprobando…', '');
    estadoArchivos('Cargando la lista de archivos…', 'cargando', true);
    api('/api/asistente/archivos').then(function (r) {
      var datos = r.datos || {};
      if (r.estado === 401) {
        degradarArchivos('No se pudo validar tu sesión para cargar archivos.',
          'Vuelve a iniciar sesión para subir archivos; el chat sigue disponible.');
        return;
      }
      if (r.estado === 404 || r.estado === 405 || r.estado === 501) {
        degradarArchivos(
          'La carga de archivos todavía no está disponible en este servidor (backend de archivos pendiente).',
          'Puedes seguir usando el chat; la zona de archivos se activará en cuanto el servidor la publique.');
        return;
      }
      if (!datos.ok) {
        degradarArchivos('No se pudo cargar la lista de archivos.',
          datos.error || ('El servidor respondió ' + r.estado + '.'));
        return;
      }
      habilitarArchivos();
      ARCHIVOS.archivos = datos.archivos || datos.files || [];
      ARCHIVOS.total = datos.total != null ? datos.total : ARCHIVOS.archivos.length;
      ARCHIVOS.limiteMb = numeroMb(datos.limite_mb || datos.limiteMb ||
        (datos.limites && datos.limites.mb), ARCHIVOS.limiteMb);
      ARCHIVOS.maxArchivos = Number(datos.max_archivos || datos.maxArchivos ||
        (datos.limites && datos.limites.archivos) || ARCHIVOS.maxArchivos) || 50;
      var autorizado = datos.limite_mb_autorizado;
      if (autorizado == null) autorizado = datos.limite_mb_autorizado_mb;
      if (autorizado == null) autorizado = datos.maximo_autorizable_mb;
      if (autorizado == null) autorizado = datos.limite_autorizado_mb;
      if (autorizado == null && datos.autorizacion &&
          typeof datos.autorizacion === 'object') {
        autorizado = datos.autorizacion.limite_mb_autorizado != null
          ? datos.autorizacion.limite_mb_autorizado
          : datos.autorizacion.limite_mb;
      }
      if (autorizado != null) {
        ARCHIVOS.limiteMbAutorizado = numeroMb(autorizado, limiteMbAutorizado());
      }
      if (datos.puede_autorizar != null) ARCHIVOS.puedoAutorizar = !!datos.puede_autorizar;
      if (datos.autorizacion_disponible != null) {
        ARCHIVOS.autorizacionDisponible = !!datos.autorizacion_disponible;
      }
      if (Array.isArray(datos.tipos_permitidos)) ARCHIVOS.tiposPermitidos = datos.tipos_permitidos;
      if (datos.tipos && typeof datos.tipos === 'object') ARCHIVOS.tipos = datos.tipos;
      if (datos.capacidades && typeof datos.capacidades === 'object') {
        ARCHIVOS.capacidades = datos.capacidades;
      }
      pintarTiposArchivos();
      pintarListaArchivos();
      var mensajeFijo = ARCHIVOS.mensajeCarga;
      if (mensajeFijo && Date.now() < mensajeFijo.hasta) {
        estadoArchivos(mensajeFijo.texto, mensajeFijo.tipo);
      } else {
        ARCHIVOS.mensajeCarga = null;
        estadoArchivos(ARCHIVOS.archivos.length
          ? ARCHIVOS.archivos.length + ' archivo(s) disponible(s) para el asistente.'
          : 'Lista de archivos vacía. Sube el primero cuando quieras.', '');
      }
      cargarAutorizaciones();
    }).catch(function () {
      degradarArchivos('No se pudo contactar con el servidor para cargar la lista de archivos.',
        'Revisa la conexión y usa «Reintentar conexión». El chat sigue funcionando.');
    });
  }

  function pintarListaArchivos() {
    var cuerpo = archivoEl('asi-archivos-lista');
    if (!cuerpo) return;
    cuerpo.innerHTML = '';
    var archivos = ARCHIVOS.archivos || [];
    var tabla = document.querySelector('.asi-archivos-tabla');
    var vacio = archivoEl('asi-archivos-vacio');
    var total = archivoEl('asi-archivos-total');
    if (total) total.textContent = archivos.length ? '(' + archivos.length + ')' : '';
    if (vacio) {
      vacio.hidden = archivos.length > 0;
      if (!archivos.length && ARCHIVOS.disponible) {
        vacio.textContent = 'Todavía no hay archivos. Arrastra uno o usa «Elegir archivos…».';
      }
    }
    if (tabla) tabla.hidden = archivos.length === 0;
    var previo = ARCHIVOS.seleccionado;
    var seleccionadoId = previo && previo.id ? previo.id : null;
    ARCHIVOS.seleccionado = null;
    actualizarAccionesArchivo();
    archivos.forEach(function (meta) {
      cuerpo.appendChild(filaArchivo(meta, seleccionadoId));
    });
    if (seleccionadoId) {
      var conservado = null;
      archivos.forEach(function (meta) {
        if (meta.id === seleccionadoId) conservado = meta;
      });
      if (conservado) seleccionarArchivo(conservado);
    }
  }

  function celdaArchivo() {
    var td = document.createElement('td');
    return td;
  }

  function filaArchivo(meta, seleccionadoId) {
    var fila = document.createElement('tr');
    fila.setAttribute('data-archivo-id', meta.id || '');
    var nombre = meta.nombre || meta.nombre_original || 'archivo';
    var ext = extensionMeta(meta);

    var tdSeleccion = celdaArchivo();
    var etiqueta = document.createElement('label');
    etiqueta.className = 'asi-archivo-seleccion';
    var radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'asi-archivo-seleccionado';
    radio.value = meta.id || '';
    radio.checked = !!seleccionadoId && seleccionadoId === meta.id;
    radio.setAttribute('aria-label', 'Seleccionar ' + nombre);
    radio.addEventListener('change', function () { seleccionarArchivo(meta); });
    etiqueta.appendChild(radio);
    tdSeleccion.appendChild(etiqueta);
    fila.appendChild(tdSeleccion);

    var tdNombre = celdaArchivo();
    var cajaNombre = document.createElement('div');
    cajaNombre.className = 'asi-archivo-nombre';
    cajaNombre.textContent = nombre;
    tdNombre.appendChild(cajaNombre);
    var metaNombre = document.createElement('div');
    metaNombre.className = 'asi-archivo-meta';
    metaNombre.textContent = (meta.subido_en ? 'Subido el ' + fechaArchivo(meta.subido_en) : 'Disponible') +
      (meta.mime ? ' · ' + meta.mime : '');
    tdNombre.appendChild(metaNombre);
    fila.appendChild(tdNombre);

    var tdTipo = celdaArchivo();
    tdTipo.textContent = ext ? ext.toUpperCase() : (meta.tipo || '—');
    fila.appendChild(tdTipo);

    var tdTamano = celdaArchivo();
    tdTamano.textContent = formatearBytes(meta.tamaño_bytes != null ? meta.tamaño_bytes : meta.tamano_bytes);
    fila.appendChild(tdTamano);

    var tdCapacidades = celdaArchivo();
    var chips = document.createElement('div');
    chips.className = 'asi-archivo-chips';
    capacidadesArchivo(meta).forEach(function (capacidad) {
      var chip = document.createElement('span');
      chip.className = 'asi-badge' +
        (capacidad === 'importacion' ? ' ambar' : (capacidad === 'lectura' ? ' verde' : ''));
      chip.textContent = ETIQUETAS_CAPACIDAD[capacidad] || capacidad;
      chips.appendChild(chip);
    });
    tdCapacidades.appendChild(chips);
    fila.appendChild(tdCapacidades);

    var tdEstado = celdaArchivo();
    var estadoFila = document.createElement('span');
    var estadoMeta = String(meta.estado || 'disponible');
    estadoFila.className = 'asi-badge' + (estadoMeta === 'disponible' ? ' verde' : ' ambar');
    estadoFila.textContent = estadoMeta.charAt(0).toUpperCase() + estadoMeta.slice(1);
    tdEstado.appendChild(estadoFila);
    fila.appendChild(tdEstado);

    var tdAcciones = celdaArchivo();
    var eliminar = document.createElement('button');
    eliminar.type = 'button';
    eliminar.className = 'asi-mini';
    eliminar.setAttribute('data-accion', 'eliminar');
    eliminar.textContent = 'Eliminar';
    eliminar.setAttribute('aria-label', 'Eliminar ' + nombre);
    eliminar.addEventListener('click', function (ev) {
      ev.stopPropagation();
      eliminarArchivo(meta, eliminar);
    });
    tdAcciones.appendChild(eliminar);
    fila.appendChild(tdAcciones);

    fila.addEventListener('click', function (ev) {
      if (ev.target && (ev.target.tagName === 'BUTTON')) return;
      radio.checked = true;
      seleccionarArchivo(meta);
    });
    return fila;
  }

  function seleccionarArchivo(meta) {
    ARCHIVOS.seleccionado = meta || null;
    actualizarAccionesArchivo();
    var ayuda = archivoEl('asi-archivos-seleccion-ayuda');
    if (!ayuda) return;
    if (!meta) {
      ayuda.textContent = 'Selecciona un archivo de la lista para habilitar las acciones.';
      return;
    }
    var nombre = meta.nombre || meta.nombre_original || 'archivo';
    var capacidades = capacidadesArchivo(meta).map(function (c) {
      return ETIQUETAS_CAPACIDAD[c] || c;
    }).join(', ');
    ayuda.textContent = 'Seleccionado: ' + nombre + ' · ' +
      (capacidades || 'sin capacidades declaradas') + '.';
  }

  function actualizarAccionesArchivo() {
    var meta = ARCHIVOS.seleccionado;
    var disponible = ARCHIVOS.disponible && !!meta;
    var analizar = archivoEl('asi-accion-analizar');
    if (analizar) {
      analizar.disabled = !(disponible && esExtraible(meta));
      analizar.title = !meta ? 'Selecciona un archivo de la lista'
        : (esExtraible(meta) ? '' : 'Este tipo de archivo no permite extraer texto');
    }
    var previsualizar = archivoEl('asi-accion-previsualizar');
    if (previsualizar) {
      previsualizar.disabled = !(disponible && esImportable(meta));
      previsualizar.title = !meta ? 'Selecciona un archivo de la lista'
        : (esImportable(meta) ? '' : 'Este formato no es de importación de cronograma');
    }
    var importar = archivoEl('asi-accion-importar');
    if (importar) {
      importar.disabled = !(disponible && esImportable(meta));
      importar.title = !meta ? 'Selecciona un archivo de la lista'
        : (esImportable(meta) ? '' : 'Este formato no es de importación de cronograma');
    }
  }

  function mensajeErrorArchivo(r, nombre) {
    var datos = r.datos || {};
    var codigo = datos.codigo || '';
    var prefijo = nombre ? '«' + nombre + '»: ' : '';
    var catalogo = {
      sin_archivo: 'no se recibió ningún archivo.',
      tipo_no_permitido: 'formato no permitido.',
      nombre_invalido: 'el nombre del archivo no es válido.',
      contenido_invalido: 'el contenido del archivo no es válido.',
      carga_demasiado_grande: 'supera el tamaño máximo permitido (' +
        (datos.limite_mb_autorizado || datos.limite_mb || ARCHIVOS.limiteMb) + ' MB).',
      supera_maximo_autorizable: 'supera el máximo autorizable (' +
        (datos.limite_mb_autorizado || datos.maximo_autorizable_mb ||
          ARCHIVOS.limiteMbAutorizado) + ' MB); no se puede autorizar.',
      limite_archivos: 'alcanzaste el máximo de archivos permitidos (' +
        (datos.limite || ARCHIVOS.maxArchivos) + ').',
      autorizacion_requerida: 'el archivo requiere autorización de otra persona para cargarse.',
      autorizacion_no_disponible: 'la autorización de archivos no está disponible en este servidor.',
      no_encontrado: 'el archivo o la solicitud ya no existe en el servidor; actualiza la lista.',
      solicitud_no_encontrada: 'la solicitud de autorización ya no existe; actualiza la bandeja.',
      ya_decidida: 'esta solicitud ya fue decidida; actualiza la bandeja.',
      decision_invalida: 'la decisión enviada no es válida (aprobar o rechazar).',
      sin_permiso: 'no tienes permiso para decidir esta solicitud.',
      comentario_requerido: 'indica un comentario para justificar la decisión.',
      cuerpo_demasiado_grande: 'la carga supera el tamaño máximo que admite el servidor ' +
        'en esta configuración.',
      archivo_no_disponible: 'el contenido del archivo ya no está disponible; ' +
        'vuelve a solicitar la autorización.',
      sin_extraccion: 'este tipo de archivo no permite extraer texto.',
      confirmacion_requerida: 'debes confirmar la importación de forma explícita.',
      importacion_no_disponible: 'la importación todavía no está disponible en este servidor.',
      motor_mpp_no_disponible: 'no hay motor para leer MPP/MPT en este servidor.',
      destino_requerido: 'selecciona el proyecto destino.',
      formato_no_detectado: 'no se reconoció el formato del cronograma.',
      formato_no_soportado: 'el formato del cronograma no está soportado.',
      archivo_vacio: 'el archivo está vacío.',
      limite_bytes: 'el archivo supera el límite de tamaño.',
      limite_tareas: 'el cronograma supera el máximo de tareas permitido.',
      sin_tareas: 'no se encontraron tareas en el archivo.',
      validacion_fallida: 'la validación del cronograma falló.'
    };
    var texto = catalogo[codigo] || datos.error || datos.mensaje ||
      ('el servidor respondió ' + r.estado + '.');
    if (prefijo) return prefijo + texto;
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  function subirArchivos(lista) {
    if (!ARCHIVOS.disponible) {
      estadoArchivos('La carga de archivos no está disponible en este servidor.', 'error');
      return;
    }
    if (ARCHIVOS.subiendo) {
      estadoArchivos('Espera a que termine la carga anterior antes de subir más archivos.', 'cargando');
      return;
    }
    var archivos = Array.prototype.slice.call(lista || []);
    if (!archivos.length) return;
    var permitidas = extensionesPermitidas();
    var errores = [];
    var validos = [];
    var cupo = ARCHIVOS.maxArchivos - ARCHIVOS.archivos.length;
    var limiteNormal = numeroMb(ARCHIVOS.limiteMb, 50);
    var limiteMaximo = numeroMb(limiteMbAutorizado(), 500);
    archivos.forEach(function (archivo) {
      var ext = extensionArchivo(archivo.name);
      if (permitidas.length && permitidas.indexOf(ext) < 0) {
        errores.push('«' + archivo.name + '»: formato .' + ext + ' no permitido.');
        return;
      }
      if (archivo.size > limiteMaximo * 1024 * 1024) {
        errores.push('«' + archivo.name + '»: supera el máximo autorizable de ' +
          limiteMaximo + ' MB, así que no se puede autorizar.');
        return;
      }
      if (validos.length >= cupo) {
        errores.push('«' + archivo.name + '»: alcanzaste el máximo de ' +
          ARCHIVOS.maxArchivos + ' archivos.');
        return;
      }
      validos.push(archivo);
    });
    if (errores.length) estadoArchivos(errores.join(' '), 'error');
    if (!validos.length) return;
    ARCHIVOS.subiendo = true;
    ARCHIVOS.mensajeCarga = null;
    var indice = 0;
    var solicitudesEnviadas = 0;

    function siguiente() {
      if (indice >= validos.length) {
        ARCHIVOS.subiendo = false;
        if (solicitudesEnviadas > 0) {
          var textoFinal = solicitudesEnviadas +
            ' solicitud(es) de autorización enviada(s). Un autorizador debe aprobarlas; ' +
            'mientras tanto los archivos quedan en cuarentena y no están disponibles para el chat.';
          ARCHIVOS.mensajeCarga = { texto: textoFinal, tipo: 'aviso',
            hasta: Date.now() + 8000 };
          estadoArchivos(textoFinal, 'aviso');
        } else {
          estadoArchivos('Carga terminada. Actualizando la lista…', 'cargando', true);
        }
        cargarArchivos();
        cargarAutorizaciones();
        return;
      }
      var archivo = validos[indice++];
      var superaNormal = archivo.size > limiteNormal * 1024 * 1024;
      estadoArchivos((superaNormal ? 'Enviando solicitud de autorización para «' : 'Subiendo «') +
        archivo.name + '»' + (superaNormal ? ' (' + formatearBytes(archivo.size) + ', más de ' +
          limiteNormal + ' MB)…' : '…'), 'cargando', true);
      var formulario = new FormData();
      formulario.append('archivo', archivo, archivo.name);
      api('/api/asistente/archivos', { method: 'POST', body: formulario }).then(function (r) {
        var datos = r.datos || {};
        if (r.estado === 401) {
          ARCHIVOS.subiendo = false;
          estadoArchivos('Tu sesión no es válida para subir archivos.', 'error');
          return;
        }
        if (r.estado === 404 || r.estado === 405 || r.estado === 501) {
          degradarArchivos('El servidor todavía no acepta cargas de archivos.',
            'La zona de archivos se activará cuando el backend esté publicado. El chat sigue funcionando.');
          return;
        }
        if (r.estado === 202 || datos.pendiente_autorizacion) {
          solicitudesEnviadas += 1;
          ARCHIVOS.autorizacionDisponible = true;
          var solicitud = datos.autorizacion || datos.solicitud || {};
          var numero = solicitud.id != null ? solicitud.id
            : (solicitud.solicitud_id != null ? solicitud.solicitud_id : '');
          estadoArchivos('Solicitud de autorización enviada para «' + archivo.name + '»' +
            (numero !== '' ? ' (nº ' + numero + ')' : '') +
            ': supera el límite normal de ' + limiteNormal + ' MB y queda en cuarentena ' +
            'hasta que un autorizador la apruebe.', 'aviso');
          setTimeout(siguiente, 200);
          return;
        }
        if (!datos.ok) {
          estadoArchivos(mensajeErrorArchivo(r, archivo.name), 'error');
          setTimeout(siguiente, 250);
          return;
        }
        estadoArchivos(datos.duplicado
          ? '«' + archivo.name + '» ya estaba cargado; se reutiliza el archivo existente.'
          : '«' + archivo.name + '» se cargó correctamente.', 'ok');
        setTimeout(siguiente, 200);
      }).catch(function () {
        ARCHIVOS.subiendo = false;
        estadoArchivos('No se pudo subir «' + archivo.name + '». Revisa la conexión y vuelve a intentarlo.', 'error');
      });
    }
    siguiente();
  }

  // ------------------------------------------------------------------
  // task-83 · Autorización de archivos grandes
  // GET  /api/asistente/archivos/autorizaciones  → propias + pendientes
  // POST /api/asistente/archivos/autorizaciones/<id>/decidir
  //      {decision:'aprobar'|'rechazar', comentario}
  // Si el endpoint no está publicado (404/405/501) la sección se degrada
  // sin afectar a la carga de archivos ni al chat.
  // ------------------------------------------------------------------
  var ETIQUETAS_ESTADO_SOLICITUD = {
    pendiente: { texto: 'Pendiente', clase: 'ambar' },
    aprobada: { texto: 'Aprobada', clase: 'verde' },
    rechazada: { texto: 'Rechazada', clase: 'rojo' },
    cancelada: { texto: 'Cancelada', clase: '' }
  };

  function textoPersona(valor) {
    if (valor == null) return '';
    if (typeof valor === 'string') return valor;
    if (typeof valor === 'object') {
      return String(valor.nombre || valor.usuario || valor.usuario_id ||
        valor.email || valor.codigo || '');
    }
    return String(valor);
  }

  function primerValor(datos, claves) {
    for (var i = 0; i < claves.length; i++) {
      var valor = datos[claves[i]];
      if (valor != null && valor !== '') return valor;
    }
    return null;
  }

  function normalizarSolicitud(item) {
    if (!item || typeof item !== 'object') return null;
    var archivo = item.archivo && typeof item.archivo === 'object' ? item.archivo : {};
    var nombre = archivo.nombre_original || archivo.nombre ||
      (typeof item.archivo === 'string' ? item.archivo : '') ||
      primerValor(item, ['nombre_archivo', 'archivo_nombre', 'nombre', 'filename']) || 'archivo';
    var tamano = primerValor(archivo, ['tamaño_bytes', 'tamano_bytes', 'size_bytes', 'bytes']);
    if (tamano == null) {
      tamano = primerValor(item, ['tamaño_bytes', 'tamano_bytes', 'size_bytes', 'bytes']);
    }
    var estado = String(primerValor(item, ['estado', 'status', 'situacion']) || 'pendiente').toLowerCase();
    var id = primerValor(item, ['id', 'solicitud_id', 'autorizacion_id', 'codigo']);
    return {
      id: id != null ? String(id) : '',
      nombre: String(nombre),
      tamano: tamano,
      solicitante: textoPersona(primerValor(item, ['solicitante', 'usuario', 'solicitante_usuario',
        'creado_por', 'usuario_solicitante'])),
      estado: estado,
      creadaEn: primerValor(item, ['creada_en', 'creado_en', 'solicitado_en', 'fecha_solicitud',
        'fecha_creacion']),
      decididaEn: primerValor(item, ['decidida_en', 'decidido_en', 'fecha_decision']),
      decididaPor: textoPersona(primerValor(item, ['decidida_por', 'decidido_por', 'autorizador',
        'aprobador'])),
      comentario: primerValor(item, ['comentario', 'comentario_decision', 'decision_comentario',
        'comentario_solicitud', 'motivo', 'motivo_rechazo']) || '',
      limiteMb: primerValor(item, ['limite_mb_autorizado', 'limite_autorizado_mb', 'limite_mb']),
      puedoDecidir: item.puedo_decidir,
      motivoNoDecidir: item.motivo_no_decidir || ''
    };
  }

  function estadoAutorizaciones(texto, tipo, conCargando) {
    var caja = archivoEl('asi-autorizaciones-estado');
    if (!caja) return;
    caja.className = 'asi-archivos-estado' + (tipo ? ' ' + tipo : '') +
      (texto ? '' : ' asi-oculto');
    caja.innerHTML = '';
    if (conCargando) {
      var giro = document.createElement('span');
      giro.className = 'asi-cargando';
      giro.setAttribute('aria-hidden', 'true');
      caja.appendChild(giro);
    }
    if (texto) caja.appendChild(document.createTextNode(texto));
  }

  function badgeAutorizaciones(texto, tipo) {
    var badge = archivoEl('asi-autorizaciones-badge');
    if (!badge) return;
    badge.textContent = texto;
    badge.className = 'asi-badge' + (tipo ? ' ' + tipo : '');
  }

  function celdaSolicitud(clase) {
    var td = document.createElement('td');
    if (clase) td.className = clase;
    return td;
  }

  function etiquetaEstadoSolicitud(estado) {
    var def = ETIQUETAS_ESTADO_SOLICITUD[estado] ||
      { texto: estado ? estado.charAt(0).toUpperCase() + estado.slice(1) : 'Pendiente', clase: '' };
    var chip = document.createElement('span');
    chip.className = 'asi-badge' + (def.clase ? ' ' + def.clase : '');
    chip.textContent = def.texto;
    return chip;
  }

  function textoDecisionSolicitud(solicitud) {
    if (solicitud.estado === 'pendiente') {
      return 'En espera de la decisión de un autorizador.';
    }
    var partes = [];
    if (solicitud.decididaPor) partes.push('Por ' + solicitud.decididaPor);
    if (solicitud.decididaEn) partes.push('el ' + fechaArchivo(solicitud.decididaEn));
    if (solicitud.estado === 'aprobada') partes.unshift('Aprobada');
    else if (solicitud.estado === 'rechazada') partes.unshift('Rechazada');
    var texto = partes.join(' ') || 'Sin detalle de la decisión.';
    if (solicitud.comentario) texto += ' · «' + solicitud.comentario + '»';
    return texto;
  }

  function pintarSolicitudesPropias() {
    var cuerpo = archivoEl('asi-autorizaciones-propias');
    if (!cuerpo) return;
    cuerpo.innerHTML = '';
    var tabla = document.querySelector('.asi-autorizaciones-tabla-propias');
    var vacio = archivoEl('asi-autorizaciones-propias-vacio');
    var meta = archivoEl('asi-autorizaciones-propias-meta');
    var propias = ARCHIVOS.propias || [];
    if (meta) meta.textContent = propias.length ? '(' + propias.length + ')' : '';
    if (vacio) {
      vacio.hidden = propias.length > 0;
      if (!propias.length) {
        vacio.textContent = ARCHIVOS.autorizacionComprobada
          ? 'No tienes solicitudes de autorización. Los archivos de hasta ' +
            numeroMb(ARCHIVOS.limiteMb, 50) + ' MB se cargan directamente.'
          : 'Cargando tus solicitudes de autorización…';
      }
    }
    if (tabla) tabla.hidden = propias.length === 0;
    propias.forEach(function (solicitud) {
      var fila = document.createElement('tr');
      fila.setAttribute('data-solicitud-id', solicitud.id);

      var tdNombre = celdaSolicitud();
      var nombre = document.createElement('div');
      nombre.className = 'asi-archivo-nombre';
      nombre.textContent = solicitud.nombre;
      tdNombre.appendChild(nombre);
      var metaNombre = document.createElement('div');
      metaNombre.className = 'asi-archivo-meta';
      metaNombre.textContent = 'Solicitud' + (solicitud.id ? ' nº ' + solicitud.id : '');
      tdNombre.appendChild(metaNombre);
      fila.appendChild(tdNombre);

      var tdTamano = celdaSolicitud();
      tdTamano.textContent = solicitud.tamano != null ? formatearBytes(solicitud.tamano) : '—';
      fila.appendChild(tdTamano);

      var tdCreada = celdaSolicitud();
      tdCreada.textContent = fechaArchivo(solicitud.creadaEn) || '—';
      fila.appendChild(tdCreada);

      var tdEstado = celdaSolicitud();
      tdEstado.appendChild(etiquetaEstadoSolicitud(solicitud.estado));
      fila.appendChild(tdEstado);

      var tdDecision = celdaSolicitud();
      tdDecision.textContent = textoDecisionSolicitud(solicitud);
      fila.appendChild(tdDecision);

      cuerpo.appendChild(fila);
    });
  }

  function botonDecisionSolicitud(solicitud, decision, entradaComentario, botones) {
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'asi-boton pequeno' +
      (decision === 'rechazar' ? ' peligro' : '');
    boton.textContent = decision === 'aprobar' ? 'Aprobar' : 'Rechazar';
    boton.setAttribute('aria-label', (decision === 'aprobar' ? 'Aprobar' : 'Rechazar') +
      ' la solicitud de «' + solicitud.nombre + '»' +
      (solicitud.solicitante ? ' de ' + solicitud.solicitante : ''));
    boton.addEventListener('click', function () {
      decidirAutorizacion(solicitud, decision,
        entradaComentario ? entradaComentario.value : '', botones, entradaComentario);
    });
    return boton;
  }

  function pintarBandejaAutorizacion() {
    var bandeja = archivoEl('asi-autorizaciones-bandeja');
    if (!bandeja) return;
    var cuerpo = archivoEl('asi-autorizaciones-pendientes');
    if (!cuerpo) return;
    cuerpo.innerHTML = '';
    var tabla = bandeja.querySelector('.asi-autorizaciones-tabla');
    var vacio = archivoEl('asi-autorizaciones-pendientes-vacio');
    var meta = archivoEl('asi-autorizaciones-pendientes-meta');
    var pendientes = ARCHIVOS.pendientes || [];
    bandeja.hidden = !ARCHIVOS.puedoAutorizar && !pendientes.length;
    if (bandeja.hidden) return;
    if (meta) {
      meta.textContent = pendientes.length
        ? '(' + pendientes.length + ' pendiente(s))'
        : '(sin pendientes)';
    }
    if (vacio) vacio.hidden = pendientes.length > 0;
    if (tabla) tabla.hidden = pendientes.length === 0;
    pendientes.forEach(function (solicitud) {
      var fila = document.createElement('tr');
      fila.setAttribute('data-solicitud-id', solicitud.id);

      var tdSolicitante = celdaSolicitud();
      tdSolicitante.textContent = solicitud.solicitante || '—';
      fila.appendChild(tdSolicitante);

      var tdNombre = celdaSolicitud();
      var nombre = document.createElement('div');
      nombre.className = 'asi-archivo-nombre';
      nombre.textContent = solicitud.nombre;
      tdNombre.appendChild(nombre);
      var metaNombre = document.createElement('div');
      metaNombre.className = 'asi-archivo-meta';
      metaNombre.textContent = 'Solicitud' + (solicitud.id ? ' nº ' + solicitud.id : '') +
        (solicitud.limiteMb != null ? ' · hasta ' + solicitud.limiteMb + ' MB' : '');
      tdNombre.appendChild(metaNombre);
      fila.appendChild(tdNombre);

      var tdTamano = celdaSolicitud();
      tdTamano.textContent = solicitud.tamano != null ? formatearBytes(solicitud.tamano) : '—';
      fila.appendChild(tdTamano);

      var tdCreada = celdaSolicitud();
      tdCreada.textContent = fechaArchivo(solicitud.creadaEn) || '—';
      fila.appendChild(tdCreada);

      var tdComentario = celdaSolicitud();
      var entrada = document.createElement('input');
      entrada.type = 'text';
      entrada.className = 'asi-autorizacion-comentario';
      entrada.maxLength = 280;
      entrada.placeholder = 'Comentario (obligatorio al rechazar)';
      entrada.setAttribute('aria-label', 'Comentario para la solicitud de «' +
        solicitud.nombre + '»' + (solicitud.solicitante ? ' de ' + solicitud.solicitante : ''));
      entrada.addEventListener('input', function () {
        entrada.removeAttribute('aria-invalid');
      });
      tdComentario.appendChild(entrada);
      fila.appendChild(tdComentario);

      var tdDecision = celdaSolicitud();
      var acciones = document.createElement('div');
      acciones.className = 'asi-autorizacion-acciones';
      var botones = [];
      var aprobar = botonDecisionSolicitud(solicitud, 'aprobar', entrada, botones);
      var rechazar = botonDecisionSolicitud(solicitud, 'rechazar', entrada, botones);
      botones.push(aprobar);
      botones.push(rechazar);
      if (solicitud.puedoDecidir === false) {
        aprobar.disabled = true;
        rechazar.disabled = true;
        acciones.title = 'No puedes decidir esta solicitud (' +
          (solicitud.motivoNoDecidir || 'sin permiso') + ').';
      }
      if (ARCHIVOS.decidiendo === solicitud.id) {
        aprobar.disabled = true;
        rechazar.disabled = true;
      }
      acciones.appendChild(aprobar);
      acciones.appendChild(rechazar);
      tdDecision.appendChild(acciones);
      fila.appendChild(tdDecision);

      cuerpo.appendChild(fila);
    });
  }

  function degradarAutorizaciones(motivo, tipo, detalle) {
    ARCHIVOS.autorizacionDisponible = false;
    ARCHIVOS.autorizacionComprobada = true;
    ARCHIVOS.puedoAutorizar = false;
    ARCHIVOS.propias = [];
    ARCHIVOS.pendientes = [];
    badgeAutorizaciones('No disponible', 'ambar');
    estadoAutorizaciones(motivo + (detalle ? ' ' + detalle : ''), tipo || 'error');
    var bandeja = archivoEl('asi-autorizaciones-bandeja');
    if (bandeja) bandeja.hidden = true;
    var cuerpo = archivoEl('asi-autorizaciones-pendientes');
    if (cuerpo) cuerpo.innerHTML = '';
    var tablaPropias = document.querySelector('.asi-autorizaciones-tabla-propias');
    if (tablaPropias) tablaPropias.hidden = true;
    var cuerpoPropias = archivoEl('asi-autorizaciones-propias');
    if (cuerpoPropias) cuerpoPropias.innerHTML = '';
    var vacio = archivoEl('asi-autorizaciones-propias-vacio');
    if (vacio) {
      vacio.hidden = false;
      vacio.textContent = motivo;
    }
    var meta = archivoEl('asi-autorizaciones-propias-meta');
    if (meta) meta.textContent = '';
  }

  function cargarAutorizaciones() {
    if (!archivoEl('asi-autorizaciones')) return;
    if (ARCHIVOS.cargandoAutorizaciones) return;
    ARCHIVOS.cargandoAutorizaciones = true;
    badgeAutorizaciones('Comprobando…', '');
    estadoAutorizaciones('Cargando solicitudes de autorización…', 'cargando', true);
    api('/api/asistente/archivos/autorizaciones').then(function (r) {
      ARCHIVOS.cargandoAutorizaciones = false;
      var datos = r.datos || {};
      if (r.estado === 401) {
        degradarAutorizaciones('No se pudo validar tu sesión para consultar las ' +
          'solicitudes de autorización.', 'error',
          'Vuelve a iniciar sesión; la carga de archivos y el chat siguen disponibles.');
        return;
      }
      if (r.estado === 404 || r.estado === 405 || r.estado === 501) {
        degradarAutorizaciones('La autorización de archivos todavía no está disponible ' +
          'en este servidor.', '',
          'Los archivos de hasta ' + numeroMb(ARCHIVOS.limiteMb, 50) +
          ' MB se cargan con normalidad; el chat sigue funcionando.');
        return;
      }
      if (!datos.ok) {
        degradarAutorizaciones('No se pudieron cargar las solicitudes de autorización.',
          'error', datos.error || ('El servidor respondió ' + r.estado + '.'));
        return;
      }
      ARCHIVOS.autorizacionDisponible = true;
      ARCHIVOS.autorizacionComprobada = true;
      var propias = datos.propias || datos.solicitudes || datos.mias ||
        datos.propias_pendientes || [];
      var pendientes = datos.pendientes || datos.bandeja || datos.por_decidir || [];
      ARCHIVOS.propias = (Array.isArray(propias) ? propias : [])
        .map(normalizarSolicitud).filter(function (s) { return !!s; });
      ARCHIVOS.pendientes = (Array.isArray(pendientes) ? pendientes : [])
        .map(normalizarSolicitud).filter(function (s) { return !!s; });
      var puedo = datos.puedo_autorizar;
      if (puedo == null) puedo = datos.es_autorizador;
      if (puedo == null) puedo = datos.autorizador;
      ARCHIVOS.puedoAutorizar = puedo == null
        ? ARCHIVOS.pendientes.length > 0 : !!puedo;
      pintarSolicitudesPropias();
      pintarBandejaAutorizacion();
      var total = ARCHIVOS.pendientes.length;
      var propiasPendientes = ARCHIVOS.propias.filter(function (s) {
        return s.estado === 'pendiente';
      }).length;
      if (total) {
        badgeAutorizaciones(total + ' pendiente(s)', 'ambar');
      } else if (propiasPendientes) {
        badgeAutorizaciones(propiasPendientes + ' en espera', 'ambar');
      } else {
        badgeAutorizaciones('Al día', 'verde');
      }
      var mensajeFijo = ARCHIVOS.mensajeDecision;
      if (mensajeFijo && Date.now() < mensajeFijo.hasta) {
        estadoAutorizaciones(mensajeFijo.texto, mensajeFijo.tipo);
        return;
      }
      ARCHIVOS.mensajeDecision = null;
      if (ARCHIVOS.puedoAutorizar && total) {
        estadoAutorizaciones(total + ' solicitud(es) pendiente(s) de tu decisión. ' +
          'Aprobar incorpora el archivo; rechazar impide la carga.', 'aviso');
      } else if (propiasPendientes) {
        estadoAutorizaciones('Tienes ' + propiasPendientes +
          ' solicitud(es) en espera de autorización. El archivo quedará disponible ' +
          'para el asistente cuando se apruebe.', 'aviso');
      } else if (ARCHIVOS.propias.length) {
        estadoAutorizaciones('No hay solicitudes pendientes de tu decisión. ' +
          'Tus solicitudes aparecen abajo.', '');
      } else {
        estadoAutorizaciones('No hay solicitudes de autorización. Los archivos de hasta ' +
          numeroMb(ARCHIVOS.limiteMb, 50) + ' MB se cargan directamente; los mayores ' +
          'requieren autorización.', '');
      }
    }).catch(function () {
      ARCHIVOS.cargandoAutorizaciones = false;
      degradarAutorizaciones('No se pudo contactar con el servidor para consultar las ' +
        'solicitudes de autorización.', 'error',
        'Revisa la conexión y pulsa «Actualizar solicitudes»; la carga de archivos y el chat ' +
        'siguen funcionando.');
    });
  }

  function decidirAutorizacion(solicitud, decision, comentario, botones, entrada) {
    if (!solicitud || !solicitud.id) {
      estadoAutorizaciones('La solicitud no tiene un identificador válido; actualiza la bandeja.',
        'error');
      return;
    }
    var textoComentario = String(comentario || '').trim();
    if (decision === 'rechazar' && !textoComentario) {
      estadoAutorizaciones('Para rechazar la solicitud indica un comentario que justifique ' +
        'la decisión.', 'error');
      if (entrada) {
        entrada.setAttribute('aria-invalid', 'true');
        entrada.focus();
      }
      return;
    }
    if (ARCHIVOS.decidiendo) {
      estadoAutorizaciones('Espera a que termine la decisión anterior antes de continuar.',
        'cargando');
      return;
    }
    ARCHIVOS.decidiendo = solicitud.id;
    (botones || []).forEach(function (boton) { boton.disabled = true; });
    var verbo = decision === 'aprobar' ? 'Aprobando' : 'Rechazando';
    estadoAutorizaciones(verbo + ' la solicitud de «' + solicitud.nombre + '»…',
      'cargando', true);
    api('/api/asistente/archivos/autorizaciones/' + encodeURIComponent(solicitud.id) +
      '/decidir', {
      method: 'POST',
      body: { decision: decision, comentario: textoComentario }
    }).then(function (r) {
      ARCHIVOS.decidiendo = null;
      var datos = r.datos || {};
      if (r.estado === 401) {
        estadoAutorizaciones('Tu sesión no es válida para decidir la solicitud.', 'error');
        (botones || []).forEach(function (boton) { boton.disabled = false; });
        return;
      }
      if (r.estado === 404 || r.estado === 405 || r.estado === 501) {
        degradarAutorizaciones('La decisión de solicitudes todavía no está disponible ' +
          'en este servidor.', '',
          'No se modificó ninguna solicitud.');
        return;
      }
      if (!datos.ok) {
        estadoAutorizaciones(mensajeErrorArchivo(r), 'error');
        (botones || []).forEach(function (boton) { boton.disabled = false; });
        if (datos.codigo === 'comentario_requerido' && entrada) {
          entrada.setAttribute('aria-invalid', 'true');
          entrada.focus();
        }
        if (r.estado === 409 || datos.codigo === 'ya_decidida' ||
            datos.codigo === 'solicitud_no_encontrada' || r.estado === 404) {
          cargarAutorizaciones();
        }
        return;
      }
      var mensaje = datos.mensaje ||
        (decision === 'aprobar'
          ? 'Solicitud aprobada: el archivo pasa a la lista de su dueño.'
          : 'Solicitud rechazada: el archivo no se cargará.');
      ARCHIVOS.mensajeDecision = { texto: mensaje, tipo: 'ok',
        hasta: Date.now() + 8000 };
      estadoAutorizaciones(mensaje, 'ok');
      cargarArchivos();
      cargarAutorizaciones();
    }).catch(function () {
      ARCHIVOS.decidiendo = null;
      estadoAutorizaciones('No se pudo contactar con el servidor para registrar la ' +
        'decisión. No se modificó la solicitud; vuelve a intentarlo.', 'error');
      (botones || []).forEach(function (boton) { boton.disabled = false; });
    });
  }

  function analizarConAsistente() {
    var meta = ARCHIVOS.seleccionado;
    if (!meta) {
      estadoArchivos('Selecciona primero un archivo de la lista.', 'error');
      return;
    }
    if (!esExtraible(meta)) {
      estadoArchivos('Este archivo no se puede leer como texto. Prueba con ' +
        textoExtensiones(extensionesLectura()) + '.', 'error');
      return;
    }
    if (enviando) {
      estadoArchivos('El asistente está respondiendo; espera a que termine y vuelve a intentarlo.', 'cargando');
      return;
    }
    var nombre = meta.nombre || meta.nombre_original || 'el archivo';
    estadoArchivos('Enviando «' + nombre + '» al asistente…', 'cargando', true);
    enviar('Analiza el archivo «' + nombre +
      '» y dame un resumen con los puntos principales y las citas del documento.',
      { archivo_id: meta.id });
    desplazarSuave(archivoEl('asi-chat'));
  }

  function limpiarVistaPrevia() {
    ARCHIVOS.preview = null;
    ARCHIVOS.previewImportable = false;
    ARCHIVOS.requiereReemplazo = false;
    var resumen = archivoEl('asi-importacion-resumen');
    if (resumen) resumen.textContent = '';
    var validacion = archivoEl('asi-importacion-validacion');
    if (validacion) validacion.innerHTML = '';
    var tabla = archivoEl('asi-importacion-tabla');
    if (tabla) tabla.innerHTML = '';
    var resultado = archivoEl('asi-importacion-resultado');
    if (resultado) { resultado.className = 'asi-importacion-resultado'; resultado.textContent = ''; }
    var check = archivoEl('asi-importacion-check');
    if (check) check.checked = false;
    var reemplazar = archivoEl('asi-importacion-reemplazar');
    if (reemplazar) {
      reemplazar.checked = false;
      var etiqueta = reemplazar.parentNode;
      if (etiqueta && etiqueta.tagName === 'LABEL') etiqueta.hidden = true;
    }
    var boton = archivoEl('asi-importacion-importar');
    if (boton) boton.disabled = true;
  }

  function mostrarImportacionNoDisponible(motivo) {
    var panel = archivoEl('asi-importacion');
    if (panel) panel.hidden = false;
    limpiarVistaPrevia();
    var resumen = archivoEl('asi-importacion-resumen');
    if (resumen) resumen.textContent = motivo;
    estadoArchivos(motivo, 'error');
  }

  function textoResumenPreview(datos) {
    var partes = [];
    var formato = datos.formato_nombre || datos.formato;
    if (formato) partes.push('Formato: ' + formato + '.');
    var resumen = datos.resumen_texto || datos.resumen;
    if (typeof resumen === 'string' && resumen.trim()) {
      partes.push(resumen.trim());
    } else if (resumen && typeof resumen === 'object') {
      var etiquetas = {
        tareas: 'tareas', resumenes: 'resúmenes', hitos: 'hitos',
        dependencias: 'dependencias', duracion: 'duración', costo: 'costo', avance: 'avance'
      };
      var trozos = [];
      Object.keys(resumen).forEach(function (clave) {
        var valor = resumen[clave];
        if (valor == null || valor === '') return;
        trozos.push((etiquetas[clave] || clave) + ': ' + valor);
      });
      if (trozos.length) partes.push(trozos.join(' · ') + '.');
    }
    if (typeof datos.tareas === 'number') partes.push('Tareas: ' + datos.tareas + '.');
    if (typeof datos.filas === 'number') partes.push('Filas: ' + datos.filas + '.');
    if (Array.isArray(datos.columnas) && datos.columnas.length) {
      var columnas = datos.columnas.map(function (col) {
        if (typeof col === 'string') return col;
        return col && (col.etiqueta || col.clave) ? (col.etiqueta || col.clave) : '';
      }).filter(Boolean);
      if (columnas.length) partes.push('Columnas: ' + columnas.join(', ') + '.');
    }
    var paginacion = datos.paginacion;
    if (paginacion && paginacion.paginas > 1) {
      partes.push('Página ' + (paginacion.pagina || 1) + ' de ' + paginacion.paginas +
        ' (' + (paginacion.total != null ? paginacion.total : '?') + ' filas).');
    }
    if (datos.no_escribe === true || datos.vista_previa === true) {
      partes.push('La vista previa no escribe datos.');
    }
    if (datos.calidad && datos.calidad.puntaje != null) {
      partes.push('Calidad del archivo: ' + datos.calidad.puntaje + '.');
    }
    return partes.join(' ') || 'Vista previa generada.';
  }

  function textosLista(lista) {
    if (!Array.isArray(lista)) return [];
    return lista.map(function (item) {
      if (item == null) return '';
      if (typeof item === 'string') return item;
      return item.mensaje || item.error || item.descripcion || item.codigo || '';
    }).filter(Boolean);
  }

  function normalizarValidacionPreview(datos) {
    var validacion = datos.validacion || datos.validation || {};
    var errores = textosLista(validacion.errores || validacion.errors ||
      datos.errores || datos.errors || []);
    var avisos = textosLista(validacion.avisos || validacion.warnings ||
      datos.avisos || datos.warnings || []);
    return {
      ok: validacion.ok !== false && errores.length === 0,
      errores: errores,
      avisos: avisos
    };
  }

  function pintarValidacionPreview(validacion) {
    var caja = archivoEl('asi-importacion-validacion');
    if (!caja) return;
    caja.innerHTML = '';
    if (!validacion.errores.length && !validacion.avisos.length) {
      var sinProblemas = document.createElement('p');
      sinProblemas.className = 'asi-meta';
      sinProblemas.textContent = 'La validación no encontró problemas.';
      caja.appendChild(sinProblemas);
      return;
    }
    function listaValidacion(titulo, items, clase) {
      var encabezado = document.createElement('p');
      encabezado.className = 'asi-meta';
      var fuerte = document.createElement('b');
      fuerte.textContent = titulo;
      encabezado.appendChild(fuerte);
      caja.appendChild(encabezado);
      var ul = document.createElement('ul');
      ul.className = 'asi-lista-validacion ' + clase;
      items.forEach(function (texto) {
        var li = document.createElement('li');
        li.textContent = texto;
        ul.appendChild(li);
      });
      caja.appendChild(ul);
    }
    if (validacion.errores.length) {
      listaValidacion('Errores (' + validacion.errores.length + ')', validacion.errores, 'error');
    }
    if (validacion.avisos.length) {
      listaValidacion('Avisos (' + validacion.avisos.length + ')', validacion.avisos, 'aviso');
    }
  }

  function columnasPreview(columnas, muestra) {
    if (Array.isArray(columnas) && columnas.length) {
      return columnas.map(function (col, i) {
        if (col == null) return { clave: String(i), etiqueta: 'Columna ' + (i + 1) };
        if (typeof col === 'string') return { clave: col, etiqueta: col };
        var clave = col.clave != null ? col.clave
          : (col.campo != null ? col.campo
            : (col.id != null ? col.id : (col.name != null ? col.name : i)));
        return {
          clave: String(clave),
          etiqueta: String(col.etiqueta || col.nombre || col.label || clave)
        };
      });
    }
    var primero = (muestra || [])[0];
    if (Array.isArray(primero)) {
      var maximo = 0;
      (muestra || []).forEach(function (fila) {
        if (Array.isArray(fila) && fila.length > maximo) maximo = fila.length;
      });
      var salida = [];
      for (var i = 0; i < maximo; i++) {
        salida.push({ clave: String(i), etiqueta: 'Columna ' + (i + 1) });
      }
      return salida;
    }
    if (primero && typeof primero === 'object') {
      return Object.keys(primero).map(function (clave) {
        return { clave: clave, etiqueta: clave };
      });
    }
    return [{ clave: '0', etiqueta: 'Valor' }];
  }

  function valorCeldaPreview(registro, clave) {
    if (registro == null) return '';
    if (Array.isArray(registro)) {
      var valor = registro[Number(clave)];
      return valor == null ? '' : String(valor);
    }
    var dato = registro[clave];
    if (dato == null) return '';
    if (typeof dato === 'object') return JSON.stringify(dato).slice(0, 120);
    return String(dato);
  }

  function pintarTablaPreview(datos) {
    var caja = archivoEl('asi-importacion-tabla');
    if (!caja) return;
    caja.innerHTML = '';
    var muestra = [];
    if (Array.isArray(datos.muestra)) muestra = datos.muestra;
    else if (Array.isArray(datos.tareas)) muestra = datos.tareas;
    else if (Array.isArray(datos.filas)) muestra = datos.filas;
    else if (datos.detalle && Array.isArray(datos.detalle.muestra)) {
      muestra = datos.detalle.muestra;
    }
    if (!muestra.length) return;
    var columnas = columnasPreview(datos.columnas, muestra);
    var limite = Math.min(muestra.length, 40);
    var tabla = document.createElement('table');
    tabla.className = 'asi-tabla';
    var caption = document.createElement('caption');
    caption.className = 'asi-importacion-caption';
    var total = (datos.paginacion && datos.paginacion.total != null)
      ? datos.paginacion.total
      : (typeof datos.filas === 'number' ? datos.filas : muestra.length);
    caption.textContent = 'Muestra de la vista previa · ' + limite + ' de ' + total + ' fila(s)';
    tabla.appendChild(caption);
    var thead = document.createElement('thead');
    var filaCabecera = document.createElement('tr');
    columnas.forEach(function (col) {
      var th = document.createElement('th');
      th.scope = 'col';
      th.textContent = col.etiqueta;
      filaCabecera.appendChild(th);
    });
    thead.appendChild(filaCabecera);
    tabla.appendChild(thead);
    var tbody = document.createElement('tbody');
    for (var i = 0; i < limite; i++) {
      var fila = document.createElement('tr');
      columnas.forEach(function (col) {
        var td = document.createElement('td');
        td.textContent = valorCeldaPreview(muestra[i], col.clave);
        fila.appendChild(td);
      });
      tbody.appendChild(fila);
    }
    tabla.appendChild(tbody);
    var contenedor = document.createElement('div');
    contenedor.className = 'asi-archivos-tabla-caja';
    contenedor.tabIndex = 0;
    contenedor.setAttribute('role', 'region');
    contenedor.setAttribute('aria-label',
      'Muestra de la vista previa de importación (tabla desplazable)');
    contenedor.appendChild(tabla);
    caja.appendChild(contenedor);
    if (muestra.length > limite) {
      var nota = document.createElement('p');
      nota.className = 'asi-importacion-caption';
      nota.textContent = 'Se muestran las primeras ' + limite +
        ' filas; la vista previa completa está paginada en el servidor.';
      caja.appendChild(nota);
    }
  }

  function actualizarBotonImportar() {
    var boton = archivoEl('asi-importacion-importar');
    if (!boton) return;
    var check = archivoEl('asi-importacion-check');
    var proyecto = archivoEl('asi-importacion-proyecto');
    var reemplazar = archivoEl('asi-importacion-reemplazar');
    var listo = !!(ARCHIVOS.preview && ARCHIVOS.previewImportable);
    var confirmado = !!(check && check.checked);
    var destino = !!(proyecto && String(proyecto.value || '').trim());
    var reemplazoOk = !ARCHIVOS.requiereReemplazo || !!(reemplazar && reemplazar.checked);
    boton.disabled = !(listo && confirmado && destino && reemplazoOk);
  }

  function pintarPreview(datos, meta) {
    ARCHIVOS.preview = { archivo: meta, datos: datos };
    var resumen = archivoEl('asi-importacion-resumen');
    if (resumen) resumen.textContent = textoResumenPreview(datos);
    var validacion = normalizarValidacionPreview(datos);
    pintarValidacionPreview(validacion);
    pintarTablaPreview(datos);
    var disponible = datos.importacion_disponible !== false && datos.origen !== 'degradado';
    var bloqueado = validacion.errores.length > 0;
    ARCHIVOS.previewImportable = disponible && !bloqueado;
    ARCHIVOS.requiereReemplazo = false;
    var reemplazar = archivoEl('asi-importacion-reemplazar');
    if (reemplazar) {
      reemplazar.checked = false;
      var etiqueta = reemplazar.parentNode;
      if (etiqueta && etiqueta.tagName === 'LABEL') etiqueta.hidden = true;
    }
    var check = archivoEl('asi-importacion-check');
    if (check) check.checked = false;
    actualizarBotonImportar();
    if (!disponible) {
      estadoArchivos('Vista previa disponible, pero la importación todavía no está ' +
        'conectada en este servidor. No se escribirá nada.', '');
    } else if (bloqueado) {
      estadoArchivos('La vista previa reporta errores que bloquean la importación. ' +
        'Corrige el archivo y vuelve a subirlo.', 'error');
    } else {
      estadoArchivos('Vista previa lista («' +
        (datos.formato_nombre || datos.formato || extensionMeta(meta).toUpperCase()) +
        '»). Revisa el resumen, elige el proyecto y confirma.', 'ok');
    }
  }

  function previsualizarImportacion() {
    var meta = ARCHIVOS.seleccionado;
    if (!meta) {
      estadoArchivos('Selecciona primero un archivo de la lista.', 'error');
      return;
    }
    if (!esImportable(meta)) {
      estadoArchivos('Este formato no es de importación. Los cronogramas aceptados son: ' +
        textoExtensiones(extensionesImportacion()) + '.', 'error');
      return;
    }
    var nombre = meta.nombre || meta.nombre_original || 'el archivo';
    var panel = archivoEl('asi-importacion');
    if (panel) panel.hidden = false;
    var titulo = archivoEl('asi-importacion-archivo');
    if (titulo) {
      titulo.textContent = 'Archivo: ' + nombre + ' · ' + extensionMeta(meta).toUpperCase();
    }
    limpiarVistaPrevia();
    var resumen = archivoEl('asi-importacion-resumen');
    if (resumen) {
      var giro = document.createElement('span');
      giro.className = 'asi-cargando';
      giro.setAttribute('aria-hidden', 'true');
      resumen.appendChild(giro);
      resumen.appendChild(document.createTextNode('Generando vista previa sin escribir nada…'));
    }
    cargarProyectos();
    estadoArchivos('Generando la vista previa de importación de «' + nombre + '»…',
      'cargando', true);
    api('/api/asistente/archivos/' + encodeURIComponent(meta.id) + '/preview',
      { method: 'POST', body: {} }).then(function (r) {
      var datos = r.datos || {};
      if (r.estado === 404 && datos.codigo === 'no_encontrado') {
        estadoArchivos('El archivo ya no existe; actualiza la lista.', 'error');
        mostrarImportacionNoDisponible('El archivo ya no está disponible en el servidor.');
        cargarArchivos();
        return;
      }
      if (r.estado === 404 || r.estado === 405 || r.estado === 501) {
        mostrarImportacionNoDisponible(
          'La previsualización de importación todavía no está publicada en este servidor ' +
          '(backend de importación pendiente). El chat sigue funcionando.');
        return;
      }
      if (r.estado === 415 || datos.codigo === 'sin_importacion' ||
          datos.codigo === 'tipo_no_importable') {
        mostrarImportacionNoDisponible('«' + nombre + '» no es un formato de importación. Usa ' +
          textoExtensiones(extensionesImportacion()) + '.');
        return;
      }
      if (!datos.ok) {
        estadoArchivos(mensajeErrorArchivo(r), 'error');
        mostrarImportacionNoDisponible(datos.mensaje || datos.error ||
          'No se pudo generar la vista previa de importación.');
        return;
      }
      pintarPreview(datos, meta);
    }).catch(function () {
      mostrarImportacionNoDisponible(
        'No se pudo contactar con el servidor para generar la vista previa. El chat sigue funcionando.');
    });
  }

  function cargarProyectos() {
    if (ARCHIVOS.proyectosCargados) return;
    ARCHIVOS.proyectosCargados = true;
    var lista = archivoEl('asi-importacion-proyectos');
    if (!lista) return;
    api('/api/proyectos').then(function (r) {
      var datos = r.datos || {};
      if (!datos.ok || !Array.isArray(datos.proyectos)) return;
      datos.proyectos.slice(0, 200).forEach(function (proyecto) {
        var codigo = proyecto.codigo || proyecto.id;
        if (!codigo) return;
        var opcion = document.createElement('option');
        opcion.value = String(codigo);
        opcion.label = String(codigo) +
          (proyecto.nombre || proyecto.titulo ? ' · ' + (proyecto.nombre || proyecto.titulo) : '');
        lista.appendChild(opcion);
      });
    }).catch(function () { /* el campo admite escritura manual */ });
  }

  function importarConConfirmacion() {
    var preview = ARCHIVOS.preview;
    if (!preview) {
      estadoArchivos('Genera primero la vista previa de importación.', 'error');
      return;
    }
    if (!ARCHIVOS.previewImportable) {
      estadoArchivos('La importación no está habilitada para esta vista previa.', 'error');
      return;
    }
    var check = archivoEl('asi-importacion-check');
    if (!check || !check.checked) {
      estadoArchivos('Marca la casilla «Confirmo que revisé la vista previa…» para importar.', 'error');
      if (check) check.focus();
      return;
    }
    var proyecto = archivoEl('asi-importacion-proyecto');
    var destino = String((proyecto && proyecto.value) || '').trim();
    if (!destino) {
      estadoArchivos('Indica el proyecto destino para importar el cronograma.', 'error');
      if (proyecto) proyecto.focus();
      return;
    }
    var reemplazar = archivoEl('asi-importacion-reemplazar');
    if (ARCHIVOS.requiereReemplazo && !(reemplazar && reemplazar.checked)) {
      estadoArchivos('El proyecto ya tiene cronograma: marca la casilla de reemplazo para continuar.', 'error');
      if (reemplazar) reemplazar.focus();
      return;
    }
    var boton = archivoEl('asi-importacion-importar');
    if (boton) boton.disabled = true;
    var cuerpo = { confirmar: true, proyecto: destino };
    if (preview.datos.formato) cuerpo.formato = preview.datos.formato;
    if (preview.datos.huella) cuerpo.huella = preview.datos.huella;
    if (ARCHIVOS.requiereReemplazo) cuerpo.reemplazar = true;
    var resultado = archivoEl('asi-importacion-resultado');
    if (resultado) {
      resultado.className = 'asi-importacion-resultado';
      resultado.textContent = 'Importando y validando el cronograma…';
    }
    estadoArchivos('Importando el cronograma en el proyecto «' + destino + '»…',
      'cargando', true);
    api('/api/asistente/archivos/' + encodeURIComponent(preview.archivo.id) + '/importar',
      { method: 'POST', body: cuerpo }).then(function (r) {
      var datos = r.datos || {};
      if (r.estado === 404 || r.estado === 405 || r.estado === 501) {
        if (resultado) {
          resultado.className = 'asi-importacion-resultado error';
          resultado.textContent = 'La importación todavía no está publicada en este servidor ' +
            '(backend pendiente).';
        }
        estadoArchivos('La importación todavía no está disponible en este servidor. ' +
          'No se escribió nada.', 'error');
        actualizarBotonImportar();
        return;
      }
      var codigos = Array.isArray(datos.errores) ? datos.errores.map(function (e) {
        return e && e.codigo ? e.codigo : '';
      }) : [];
      if (!datos.ok) {
        if (datos.conflicto ||
            (datos.requiere_confirmacion && (datos.revision_actual != null || datos.mensaje))) {
          ARCHIVOS.requiereReemplazo = true;
          var etiquetaReemplazo = reemplazar && reemplazar.parentNode;
          if (etiquetaReemplazo && etiquetaReemplazo.tagName === 'LABEL') {
            etiquetaReemplazo.hidden = false;
          }
          if (resultado) {
            resultado.className = 'asi-importacion-resultado error';
            resultado.textContent = datos.mensaje ||
              ('El proyecto ya tiene cronograma (revisión ' +
                (datos.revision_actual != null ? datos.revision_actual : '?') +
                '). Marca la casilla de reemplazo y vuelve a confirmar.');
          }
          estadoArchivos('El proyecto destino ya tiene cronograma. Autoriza el reemplazo para continuar.',
            'error');
          actualizarBotonImportar();
          return;
        }
        if (datos.codigo === 'destino_requerido' || datos.requiere_destino) {
          if (proyecto) proyecto.focus();
          if (resultado) {
            resultado.className = 'asi-importacion-resultado error';
            resultado.textContent = 'Selecciona un proyecto destino válido.';
          }
          estadoArchivos('Selecciona un proyecto destino válido para importar.', 'error');
          actualizarBotonImportar();
          return;
        }
        if (datos.codigo === 'motor_mpp_no_disponible' ||
            codigos.indexOf('motor_mpp_no_disponible') >= 0) {
          if (resultado) {
            resultado.className = 'asi-importacion-resultado error';
            resultado.textContent = 'No hay motor para leer MPP/MPT en este servidor. ' +
              'Prueba con CSV, XER o XML.';
          }
          estadoArchivos('El formato MPP/MPT necesita un motor que no está disponible en este servidor.',
            'error');
          actualizarBotonImportar();
          return;
        }
        if (datos.codigo === 'confirmacion_requerida' || datos.requiere_confirmacion) {
          if (check) check.checked = false;
          if (resultado) {
            resultado.className = 'asi-importacion-resultado error';
            resultado.textContent = 'Falta la confirmación explícita.';
          }
          estadoArchivos('La importación exige una confirmación explícita.', 'error');
          actualizarBotonImportar();
          return;
        }
        if (resultado) {
          resultado.className = 'asi-importacion-resultado error';
          resultado.textContent = mensajeErrorArchivo(r);
        }
        estadoArchivos(mensajeErrorArchivo(r), 'error');
        actualizarBotonImportar();
        return;
      }
      ARCHIVOS.previewImportable = false;
      ARCHIVOS.requiereReemplazo = false;
      if (reemplazar) {
        reemplazar.checked = false;
        var etiquetaOculta = reemplazar.parentNode;
        if (etiquetaOculta && etiquetaOculta.tagName === 'LABEL') etiquetaOculta.hidden = true;
      }
      if (check) check.checked = false;
      var texto = datos.resumen_texto ||
        (typeof datos.resumen === 'string' ? datos.resumen : '') || 'Importación completada.';
      if (datos.creados != null) texto += ' Tareas creadas: ' + datos.creados + '.';
      if (datos.actualizados != null) texto += ' Tareas actualizadas: ' + datos.actualizados + '.';
      if (datos.revision != null) texto += ' Revisión: ' + datos.revision + '.';
      var erroresFinales = textosLista(datos.errores || []);
      if (erroresFinales.length) texto += ' Incidencias: ' + erroresFinales.join('; ') + '.';
      if (resultado) {
        resultado.className = 'asi-importacion-resultado ok';
        resultado.textContent = texto;
      }
      estadoArchivos('Importación completada con tu confirmación.', 'ok');
      if (boton) boton.disabled = true;
      cargarArchivos();
    }).catch(function () {
      if (resultado) {
        resultado.className = 'asi-importacion-resultado error';
        resultado.textContent = 'No se pudo contactar con el servidor para importar.';
      }
      estadoArchivos('No se pudo contactar con el servidor para importar. ' +
        'No se confirmó ningún cambio.', 'error');
      actualizarBotonImportar();
    });
  }

  function cerrarImportacion() {
    var panel = archivoEl('asi-importacion');
    if (panel) panel.hidden = true;
    var titulo = archivoEl('asi-importacion-archivo');
    if (titulo) titulo.textContent = '';
    limpiarVistaPrevia();
    estadoArchivos('Vista previa cerrada. No se importó nada.', '');
  }

  function eliminarArchivo(meta, boton) {
    var nombre = meta.nombre || meta.nombre_original || 'el archivo';
    if (!window.confirm('¿Eliminar «' + nombre + '»? El asistente ya no podrá usarlo.')) return;
    if (boton) boton.disabled = true;
    estadoArchivos('Eliminando «' + nombre + '»…', 'cargando', true);
    api('/api/asistente/archivos/' + encodeURIComponent(meta.id), { method: 'DELETE' })
      .then(function (r) {
        var datos = r.datos || {};
        if (r.estado === 404 || r.estado === 405 || r.estado === 501) {
          estadoArchivos('No se pudo eliminar: el servidor todavía no expone esa operación.',
            'error');
          if (boton) boton.disabled = false;
          return;
        }
        if (!datos.ok) {
          estadoArchivos(mensajeErrorArchivo(r, nombre), 'error');
          if (boton) boton.disabled = false;
          return;
        }
        if (ARCHIVOS.seleccionado && ARCHIVOS.seleccionado.id === meta.id) {
          ARCHIVOS.seleccionado = null;
          actualizarAccionesArchivo();
        }
        if (ARCHIVOS.preview && ARCHIVOS.preview.archivo &&
            ARCHIVOS.preview.archivo.id === meta.id) {
          cerrarImportacion();
        }
        estadoArchivos('Archivo «' + nombre + '» eliminado.', 'ok');
        cargarArchivos();
      }).catch(function () {
        estadoArchivos('No se pudo contactar con el servidor para eliminar el archivo.', 'error');
        if (boton) boton.disabled = false;
      });
  }

  function abrirImportacion() {
    var meta = ARCHIVOS.seleccionado;
    if (ARCHIVOS.preview && meta && ARCHIVOS.preview.archivo &&
        ARCHIVOS.preview.archivo.id === meta.id) {
      var panel = archivoEl('asi-importacion');
      if (panel) panel.hidden = false;
      desplazarSuave(panel);
      var check = archivoEl('asi-importacion-check');
      if (check && !check.disabled) check.focus();
      estadoArchivos(ARCHIVOS.previewImportable
        ? 'Revisa la vista previa y marca la confirmación para importar.'
        : 'La vista previa no permite importar todavía.', ARCHIVOS.previewImportable ? 'ok' : 'error');
      return;
    }
    previsualizarImportacion();
  }

  function iniciarArchivos() {
    if (!archivoEl('asi-archivos')) return;
    var input = archivoEl('asi-archivo-input');
    if (input) {
      input.addEventListener('change', function () {
        var elegidos = input.files;
        subirArchivos(elegidos);
        setTimeout(function () { input.value = ''; }, 0);
      });
    }
    var drop = archivoEl('asi-drop');
    if (drop) {
      ['dragenter', 'dragover'].forEach(function (evento) {
        drop.addEventListener(evento, function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          if (!ARCHIVOS.disponible) return;
          drop.classList.add('asi-drop-activo');
        });
      });
      ['dragleave', 'dragend'].forEach(function (evento) {
        drop.addEventListener(evento, function (ev) {
          ev.preventDefault();
          drop.classList.remove('asi-drop-activo');
        });
      });
      drop.addEventListener('drop', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        drop.classList.remove('asi-drop-activo');
        if (!ARCHIVOS.disponible) {
          estadoArchivos('La carga de archivos no está disponible en este servidor.', 'error');
          return;
        }
        if (ev.dataTransfer && ev.dataTransfer.files) subirArchivos(ev.dataTransfer.files);
      });
      drop.addEventListener('click', function (ev) {
        if (!ARCHIVOS.disponible) return;
        if (ev.target && ev.target.closest && ev.target.closest('label, input')) return;
        if (input) input.click();
      });
    }
    var actualizar = archivoEl('asi-archivos-actualizar');
    if (actualizar) actualizar.addEventListener('click', function () { cargarArchivos(); });
    var reintentar = archivoEl('asi-archivos-reintentar');
    if (reintentar) reintentar.addEventListener('click', function () { cargarArchivos(); });
    var actualizarAutorizaciones = archivoEl('asi-autorizaciones-actualizar');
    if (actualizarAutorizaciones) {
      actualizarAutorizaciones.addEventListener('click', function () { cargarAutorizaciones(); });
    }
    var analizar = archivoEl('asi-accion-analizar');
    if (analizar) analizar.addEventListener('click', analizarConAsistente);
    var previsualizar = archivoEl('asi-accion-previsualizar');
    if (previsualizar) previsualizar.addEventListener('click', previsualizarImportacion);
    var importar = archivoEl('asi-accion-importar');
    if (importar) importar.addEventListener('click', abrirImportacion);
    var botonImportar = archivoEl('asi-importacion-importar');
    if (botonImportar) botonImportar.addEventListener('click', importarConConfirmacion);
    var cerrar = archivoEl('asi-importacion-cerrar');
    if (cerrar) cerrar.addEventListener('click', cerrarImportacion);
    var cancelar = archivoEl('asi-importacion-cancelar');
    if (cancelar) cancelar.addEventListener('click', cerrarImportacion);
    var check = archivoEl('asi-importacion-check');
    if (check) check.addEventListener('change', actualizarBotonImportar);
    var reemplazar = archivoEl('asi-importacion-reemplazar');
    if (reemplazar) reemplazar.addEventListener('change', actualizarBotonImportar);
    var proyecto = archivoEl('asi-importacion-proyecto');
    if (proyecto) proyecto.addEventListener('input', actualizarBotonImportar);
    pintarTiposArchivos();
    cargarArchivos();
    cargarAutorizaciones();
  }

  function iniciar() {
    iniciarArchivos();
    api('/api/asistente/estado').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=asistente.html'; return; }
      if (!r.datos || !r.datos.ok) {
        aviso('El asistente no está disponible.', 'error');
        return;
      }
      estado = r.datos;
      pintarCabecera();
      cargarVoz();
      var conv = $('asi-conversacion');
      if (conv) conv.addEventListener('click', alternarConversacion);
      var mic = $('asi-mic');
      if (mic) mic.addEventListener('click', iniciarGrabacion);
      pintarSugerencias(r.datos.sugerencias || ['Resumen del portafolio', 'Riesgos críticos',
        '¿Qué dicen los documentos sobre compuertas?', 'Lecciones aprendidas',
        'Proyectos sin cronograma', '¿Cómo importo un cronograma?']);
      if (r.datos.modo !== 'real') {
        aviso('Modo local: el asistente responde con los datos del aplicativo. ' +
              'Cuando el cliente configure el motor de IA, usará el modelo conectado.', '');
      }
    }).catch(function () {
      aviso('No se pudo inicializar el asistente.', 'error');
    });
    $('asi-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      enviar($('asi-pregunta').value);
    });
    if ($('asi-orquestar')) $('asi-orquestar').addEventListener('click', orquestar);
    if ($('asi-orq-ejecutar')) $('asi-orq-ejecutar').addEventListener('click', ejecutarPlanOrquestacion);
    if ($('asi-orq-cancelar')) $('asi-orq-cancelar').addEventListener('click', function () {
      planOrquestacion = null;
      $('asi-orq').hidden = true;
      aviso('Plan cancelado.', '');
    });
    $('asi-pregunta').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); enviar($('asi-pregunta').value); }
    });
    var selectorAutonomia = $('asi-autonomia');
    if (selectorAutonomia) selectorAutonomia.addEventListener('change', cambiarAutonomia);
    var formNombre = $('asi-form-nombre');
    if (formNombre) formNombre.addEventListener('submit', guardarNombreAsistente);
    var campoNombre = $('asi-nombre-asistente');
    if (campoNombre) {
      campoNombre.addEventListener('input', function () {
        campoNombre.dataset.sucio = '1';
      });
    }
    var formDocs = $('asi-form-docs');
    if (formDocs) formDocs.addEventListener('submit', buscarEnDocumentos);
    var verPropuestas = $('asi-ver-propuestas');
    if (verPropuestas) verPropuestas.addEventListener('click', function () {
      enviar('propuestas pendientes');
    });
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
