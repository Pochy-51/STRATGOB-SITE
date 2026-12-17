/* Configuración de Mi Asistente: perfil, preferencias, memoria y uso. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* task-85 · Nombre personal del asistente (default Kairos). */
  var NOMBRE_POR_DEFECTO = 'Kairos';

  function limpiarNombre(valor) {
    return String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  function nombreAsistente(perfil) {
    perfil = perfil || {};
    var panel = perfil._panel || {};
    return limpiarNombre(perfil.nombre_asistente || panel.nombre_asistente) ||
      NOMBRE_POR_DEFECTO;
  }

  function pintarNombreAsistente(perfil) {
    var nombre = nombreAsistente(perfil);
    var campo = $('asi-nombre-asistente');
    if (campo) campo.value = limpiarNombre((perfil || {}).nombre_asistente) || nombre;
    var cabecera = $('asi-nombre-asistente-cabecera');
    if (cabecera) cabecera.textContent = nombre;
  }

  function api(ruta, opciones) {
    var config = opciones || {};
    config.credentials = 'same-origin';
    config.headers = config.headers || {};
    if (config.body && typeof config.body !== 'string') {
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

  function perfilActual() {
    return {
      nombre_asistente: limpiarNombre($('asi-nombre-asistente').value) || NOMBRE_POR_DEFECTO,
      identidad: {
        nombre: $('asi-nombre').value,
        cargo: $('asi-cargo').value,
        unidad: $('asi-unidad').value,
        reporta_a: $('asi-reporta').value,
        proyectos: $('asi-proyectos').value.split(',').map(function (p) {
          return p.trim();
        }).filter(function (p) { return p; })
      },
      preferencias: {
        idioma: $('asi-idioma').value,
        tono: $('asi-tono').value,
        formato: $('asi-formato').value,
        detalle: $('asi-detalle').value,
        unidades: $('asi-unidades').value,
        citar: $('asi-citar').checked,
        estilo: $('asi-estilo').value
      },
      autonomia: $('asi-autonomia').value,
      privacidad: {
        memoria: $('asi-memoria').checked,
        auto_guardar: $('asi-auto').checked,
        retencion_dias: parseInt($('asi-retencion').value, 10) || 180
      },
      voz: {
        tts: $('asi-voz-tts').value,
        stt: $('asi-voz-stt').value,
        auto_leer: $('asi-voz-auto').checked,
        voz: $('asi-voz-nombre').value,
        velocidad: parseFloat($('asi-voz-velocidad').value) || 1,
        idioma: $('asi-voz-idioma').value,
        consentimiento: $('asi-voz-consent').checked
      }
    };
  }

  function guardar(etiqueta) {
    api('/api/asistente/perfil', { method: 'PUT', body: perfilActual() })
      .then(function (r) {
        if (r.estado === 401) { location.href = '/login.html?next=mi_asistente.html'; return; }
        if (r.datos && r.datos.ok) {
          aviso(etiqueta + ' guardado.', 'ok');
          cargarEstado();
        } else {
          aviso((r.datos && r.datos.error) || 'No se pudo guardar.', 'error');
        }
      })
      .catch(function () { aviso('No se pudo contactar al servidor.', 'error'); });
  }

  function pintarPerfil(perfil) {
    var identidad = perfil.identidad || {};
    var pref = perfil.preferencias || {};
    pintarNombreAsistente(perfil);
    $('asi-nombre').value = identidad.nombre || '';
    $('asi-cargo').value = identidad.cargo || '';
    $('asi-unidad').value = identidad.unidad || '';
    $('asi-reporta').value = identidad.reporta_a || '';
    $('asi-proyectos').value = (identidad.proyectos || []).join(', ');
    $('asi-idioma').value = pref.idioma || 'es';
    $('asi-tono').value = pref.tono || 'directo';
    $('asi-formato').value = pref.formato || 'tabla';
    $('asi-detalle').value = pref.detalle || 'medio';
    $('asi-unidades').value = pref.unidades || 'DOP';
    $('asi-estilo').value = pref.estilo || 'conversacional';
    $('asi-citar').checked = pref.citar !== false;
    $('asi-autonomia').value = perfil.autonomia || 'consultar';
    var priv = perfil.privacidad || {};
    $('asi-memoria').checked = priv.memoria !== false;
    $('asi-auto').checked = !!priv.auto_guardar;
    $('asi-retencion').value = priv.retencion_dias || 180;
    var voz = perfil.voz || {};
    $('asi-voz-tts').value = voz.tts || 'navegador';
    $('asi-voz-stt').value = voz.stt || 'whisper';
    $('asi-voz-auto').checked = !!voz.auto_leer;
    $('asi-voz-nombre').value = voz.voz || '';
    $('asi-voz-velocidad').value = voz.velocidad || 1;
    $('asi-voz-idioma').value = voz.idioma || 'es';
    $('asi-voz-consent').checked = !!voz.consentimiento;
  }

  function pintarEstado(estado) {
    var badge = $('asi-estado-motor');
    badge.textContent = estado.modo === 'real' ? 'Motor conectado' :
      'Modo local (' + (estado.proveedor || 'simulado') + ')';
    badge.className = 'asi-badge ' + (estado.modo === 'real' ? 'verde' : 'ambar');
    var uso = estado.uso || {};
    $('asi-uso-panel').textContent = (uso.consultas || 0) + ' consultas · ' +
      (uso.tokens_entrada || 0) + ' tokens de entrada · ' +
      (uso.tokens_salida || 0) + ' de salida · promedio ' +
      (uso.promedio_ms || 0) + ' ms · límite ' + (estado.limites ?
        estado.limites.consultas_hora : '') + '/hora';
  }

  function cargarEstado() {
    return api('/api/asistente/estado').then(function (r) {
      if (r.estado === 401) { location.href = '/login.html?next=mi_asistente.html'; return; }
      if (r.datos && r.datos.ok) {
        pintarPerfil(r.datos.perfil || {});
        pintarEstado(r.datos);
        cargarMemoria();
        cargarVoz();
      } else {
        aviso('No se pudo cargar la configuración.', 'error');
      }
    }).catch(function () { aviso('No se pudo contactar al servidor.', 'error'); });
  }

  function accionMemoria(id, accion, evento) {
    if (evento) evento.preventDefault();
    var ruta = '/api/asistente/memoria/' + id;
    var opciones;
    if (accion === 'borrar') {
      opciones = { method: 'DELETE' };
    } else {
      opciones = { method: 'PUT', body: { estado: accion } };
    }
    api(ruta, opciones).then(function (r) {
      if (r.datos && r.datos.ok) { cargarMemoria(); aviso('Memoria actualizada.', 'ok'); }
      else { aviso((r.datos && r.datos.error) || 'No se pudo actualizar.', 'error'); }
    });
  }

  function cargarMemoria() {
    api('/api/asistente/memoria').then(function (r) {
      var lista = $('asi-memoria-lista');
      if (!lista) return;
      var memorias = (r.datos && r.datos.memorias) || [];
      if (!memorias.length) {
        lista.innerHTML = '<tr><td colspan="5" class="asi-vacio">Todavía no hay memoria. ' +
          'Agrega una o conversa con el asistente.</td></tr>';
        return;
      }
      lista.innerHTML = '';
      memorias.forEach(function (m) {
        var fila = document.createElement('tr');
        var c1 = document.createElement('td'); c1.textContent = m.valor || '';
        var c2 = document.createElement('td'); c2.textContent = m.tipo || '';
        var c3 = document.createElement('td'); c3.textContent = (m.fuente || '') +
          (m.confianza ? ' (' + Math.round(m.confianza * 100) + '%)' : '');
        var c4 = document.createElement('td'); c4.textContent = m.estado || '';
        var c5 = document.createElement('td');
        var acciones = [
          ['Activar', 'activa'], ['Archivar', 'archivada']
        ];
        acciones.forEach(function (par) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'asi-mini'; b.textContent = par[0];
          b.addEventListener('click', function (ev) { accionMemoria(m.id, par[1], ev); });
          c5.appendChild(b);
        });
        var borrar = document.createElement('button');
        borrar.type = 'button'; borrar.className = 'asi-mini'; borrar.textContent = 'Borrar';
        borrar.addEventListener('click', function (ev) { accionMemoria(m.id, 'borrar', ev); });
        c5.appendChild(borrar);
        fila.appendChild(c1); fila.appendChild(c2); fila.appendChild(c3);
        fila.appendChild(c4); fila.appendChild(c5);
        lista.appendChild(fila);
      });
    });
  }

  function llenarVoces(estadoVoz) {
    var select = $('asi-voz-nombre');
    if (!select) return;
    var actual = select.value;
    select.innerHTML = '<option value="">Voz por defecto del servidor</option>';
    var tts = (estadoVoz && estadoVoz.tts) || {};
    (tts.voces || []).forEach(function (voz) {
      var opcion = document.createElement('option');
      opcion.value = voz.id; opcion.textContent = voz.etiqueta || voz.id;
      select.appendChild(opcion);
    });
    if (window.speechSynthesis && window.speechSynthesis.getVoices) {
      var grupo = document.createElement('optgroup');
      grupo.label = 'Voces del navegador';
      (window.speechSynthesis.getVoices() || []).forEach(function (voz) {
        if (!voz.name) return;
        var opcion = document.createElement('option');
        opcion.value = voz.name; opcion.textContent = voz.name + ' (' + (voz.lang || '') + ')';
        grupo.appendChild(opcion);
      });
      if (grupo.children.length) select.appendChild(grupo);
    }
    if (actual) select.value = actual;
  }

  function cargarVoz() {
    api('/api/asistente/voz/estado').then(function (r) {
      var caja = $('asi-voz-motor');
      if (!caja || !r.datos || !r.datos.ok) return;
      var tts = r.datos.tts || {};
      var stt = r.datos.stt || {};
      llenarVoces(r.datos);
      var perfilVoz = r.datos.perfil || {};
      var vozSeleccionada = typeof perfilVoz.voz === 'string'
        ? perfilVoz.voz : ((perfilVoz.voz && perfilVoz.voz.voz) || '');
      $('asi-voz-nombre').value = vozSeleccionada;
      setTimeout(function () {
        var selector = $('asi-voz-nombre');
        if (selector && vozSeleccionada) selector.value = vozSeleccionada;
      }, 250);
      caja.textContent = 'Salida: ' + (tts.proveedor || '?') +
        (tts.disponible ? ' (disponible)' : ' (no disponible)') +
        ' · Entrada: ' + (stt.proveedor || '?') + ' · modelo ' +
        (stt.modelo || '') + (stt.disponible ? ' (disponible)' : ' (no disponible)') +
        ' · audio no se guarda.';
    });
  }

  function iniciar() {
    $('asi-form-perfil').addEventListener('submit', function (ev) {
      ev.preventDefault(); guardar('Identidad');
    });
    $('asi-form-preferencias').addEventListener('submit', function (ev) {
      ev.preventDefault(); guardar('Preferencias');
    });
    $('asi-form-privacidad').addEventListener('submit', function (ev) {
      ev.preventDefault(); guardar('Privacidad');
    });
    $('asi-form-voz').addEventListener('submit', function (ev) {
      ev.preventDefault(); guardar('Voz');
    });
    $('asi-form-memoria').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var valor = $('asi-memoria-valor').value.trim();
      if (!valor) return;
      api('/api/asistente/memoria', { method: 'POST', body: {
        tipo: 'preferencia', valor: valor, estado: 'activa'
      }}).then(function (r) {
        if (r.datos && r.datos.ok) {
          $('asi-memoria-valor').value = '';
          aviso('Memoria agregada.', 'ok');
          cargarMemoria();
        } else {
          aviso((r.datos && r.datos.error) || 'No se pudo agregar.', 'error');
        }
      });
    });
    $('asi-borrar-todo').addEventListener('click', function () {
      if (!window.confirm('¿Borrar toda tu memoria del asistente? Esta acción no se puede deshacer.')) return;
      api('/api/asistente/memoria', { method: 'DELETE' }).then(function (r) {
        if (r.datos && r.datos.ok) { cargarMemoria(); aviso('Memoria borrada.', 'ok'); }
      });
    });
    cargarEstado();
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
