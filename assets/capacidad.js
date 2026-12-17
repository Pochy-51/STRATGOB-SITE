/* Capacidad y habilidades — V6.1 Fase 1. */
(function () {
  'use strict';

  function $(sel) { return document.querySelector(sel); }
  function esc(v) { return window.esc(v); }
  function fmt(v) {
    var n = Number(v);
    return isFinite(n) ? n.toLocaleString('es-DO', {maximumFractionDigits: 0}) : '—';
  }
  function pct(v) {
    var n = Number(v);
    return isFinite(n) ? Math.round(n) + '%' : '—';
  }
  function aviso(texto, tipo) {
    var caja = $('#cp-aviso');
    caja.textContent = texto || '';
    caja.className = 'cp-aviso' + (tipo === 'error' ? ' cp-error' : '') + (texto ? '' : ' cp-oculto');
    if (texto) {
      clearTimeout(aviso._t);
      aviso._t = setTimeout(function () { caja.classList.add('cp-oculto'); }, 5000);
    }
  }

  var estado = {
    catalogo: null,
    heatmap: null,
    resumen: null,
    panel: 'capacidad'
  };

  function api(ruta, opciones) {
    return UX42.fetchJSON(ruta, opciones).then(function (d) {
      if (d && d.ok === false) throw new Error(d.error || 'operación rechazada');
      return d;
    });
  }

  function cargar() {
    return Promise.all([
      api('/api/capacidad/catalogo'),
      api('/api/capacidad/heatmap?meses=6')
    ]).then(function (respuestas) {
      estado.catalogo = respuestas[0];
      estado.heatmap = respuestas[1].heatmap;
      estado.resumen = respuestas[1].resumen || respuestas[0].resumen || {};
      pintarTodo();
    }).catch(function (error) {
      aviso('No se pudo cargar capacidad: ' + (error.message || error), 'error');
    });
  }

  function pintarTodo() {
    pintarKpis();
    pintarHeatmap();
    pintarMatriz();
    pintarDemanda();
    var sub = $('#cp-sub');
    if (sub) {
      sub.textContent = (estado.resumen.habilidades || 0) + ' habilidades · ' +
        (estado.resumen.personas_con_habilidades || 0) + ' de ' +
        (estado.resumen.personas || 0) + ' personas con habilidades · ' +
        'horizonte de ' + (estado.heatmap.meses || []).length + ' meses';
    }
    var horas = $('#cp-horas');
    if (horas && estado.catalogo) horas.value = estado.catalogo.horas_mes || 160;
  }

  function pintarKpis() {
    var r = estado.resumen || {};
    var html = ''
      + '<div class="cp-kpi"><div class="v">' + (r.habilidades || 0) + '</div><div class="l">Habilidades</div></div>'
      + '<div class="cp-kpi"><div class="v">' + pct(r.cobertura_personas) + '</div><div class="l">Personas con habilidades</div></div>'
      + '<div class="cp-kpi"><div class="v">' + fmt(r.demanda_total) + '</div><div class="l">Demanda (horas)</div></div>'
      + '<div class="cp-kpi"><div class="v">' + fmt(r.oferta_total) + '</div><div class="l">Oferta (horas)</div></div>'
      + '<div class="cp-kpi ' + ((r.brecha_total || 0) < 0 ? 'bad' : '') + '"><div class="v">' +
        fmt(r.brecha_total) + '</div><div class="l">Brecha total</div></div>';
    $('#cp-kpis').innerHTML = html;
  }

  function claseCelda(celda) {
    if (Object.prototype.hasOwnProperty.call(celda, 'brecha')) {
      if (celda.brecha < 0) return 'cp-deficit';
      if (celda.pct >= 85) return 'cp-tight';
      return 'cp-holgado';
    }
    return '';
  }

  function pintarHeatmap() {
    var mapa = estado.heatmap;
    if (!mapa) return;
    var meses = mapa.meses || [];
    var cabecera = '<th>Habilidad</th><th class="num">Personas</th>';
    meses.forEach(function (mes) { cabecera += '<th class="num">' + esc(mes) + '</th>'; });
    $('#cp-heatmap-head').innerHTML = cabecera;

    var filas = mapa.filas || [];
    var cuerpo = filas.map(function (fila) {
      var celdas = fila.meses.map(function (celda) {
        return '<td class="cp-cell ' + claseCelda(celda) + '">' +
          '<strong>' + fmt(celda.demanda) + '</strong> <small>de ' + fmt(celda.oferta) +
          ' · ' + pct(celda.pct) + '</small></td>';
      }).join('');
      return '<tr><td><strong>' + esc(fila.nombre) + '</strong>' +
        (fila.critica ? ' <span class="cp-badge b-bad">crítica</span>' : '') +
        '<div class="cp-nota">' + esc(fila.familia || '') + '</div></td>' +
        '<td class="num">' + (fila.personas || 0) + '</td>' + celdas + '</tr>';
    }).join('');
    if (!filas.length) {
      cuerpo = '<tr><td colspan="' + (meses.length + 2) + '" class="cp-nota">Sin habilidades registradas.</td></tr>';
    }
    $('#cp-heatmap-body').innerHTML = cuerpo;

    var totales = mapa.totales || [];
    var pie = '<tr><th>Total</th><th></th>';
    totales.forEach(function (t) {
      pie += '<th class="num ' + (t.brecha < 0 ? 'cp-deficit' : '') + '">Demanda ' + fmt(t.demanda) +
        '<br><small>Oferta ' + fmt(t.oferta) + ' · ' + fmt(t.brecha) + '</small></th>';
    });
    pie += '</tr>';
    $('#cp-heatmap-foot').innerHTML = pie;
  }

  function nivelSelect(empleadoId, habilidadId, nivelActual) {
    var opciones = (estado.catalogo.niveles || []).map(function (n) {
      return '<option value="' + n.valor + '"' + (Number(nivelActual) === Number(n.valor) ? ' selected' : '') +
        '>' + esc(n.etiqueta) + '</option>';
    }).join('');
    return '<select class="cp-select cp-nivel" data-empleado="' + esc(empleadoId) +
      '" data-habilidad="' + esc(habilidadId) + '" aria-label="Nivel de habilidad">' +
      opciones + '</select>';
  }

  function pintarMatriz() {
    var datos = estado.catalogo;
    if (!datos) return;
    var habilidades = datos.habilidades || [];
    var empleados = datos.empleados || [];
    var cabecera = '<th>Persona</th><th>Cargo</th>';
    habilidades.forEach(function (h) {
      cabecera += '<th title="' + esc(h.familia || '') + '">' + esc(h.nombre) +
        (h.critica ? ' *' : '') + '</th>';
    });
    $('#cp-matriz-head').innerHTML = cabecera;

    var indice = {};
    (datos.asignaciones || []).forEach(function (a) {
      indice[a.empleado_id + '|' + a.habilidad_id] = a.nivel;
    });
    var cuerpo = empleados.map(function (emp) {
      var celdas = habilidades.map(function (h) {
        var nivel = indice[emp.id + '|' + h.id];
        return '<td>' + nivelSelect(emp.id, h.id, nivel == null ? 0 : nivel) + '</td>';
      }).join('');
      return '<tr><td><strong>' + esc(emp.nombre) + '</strong></td><td>' + esc(emp.cargo || '') +
        '</td>' + celdas + '</tr>';
    }).join('');
    if (!empleados.length) {
      cuerpo = '<tr><td colspan="' + (habilidades.length + 2) + '" class="cp-nota">Sin empleados.</td></tr>';
    }
    $('#cp-matriz-body').innerHTML = cuerpo;
  }

  function pintarDemanda() {
    var datos = estado.catalogo;
    if (!datos) return;
    var proyecto = $('#cp-demanda-proyecto');
    var habilidad = $('#cp-demanda-habilidad');
    proyecto.innerHTML = (datos.proyectos || []).map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + '</option>';
    }).join('');
    habilidad.innerHTML = (datos.habilidades || []).map(function (h) {
      return '<option value="' + esc(h.id) + '">' + esc(h.nombre) + '</option>';
    }).join('');

    var nombreProyecto = {};
    (datos.proyectos || []).forEach(function (p) { nombreProyecto[p.id] = p.nombre; });
    var nombreHabilidad = {};
    (datos.habilidades || []).forEach(function (h) { nombreHabilidad[h.id] = h.nombre; });

    var filas = (datos.demanda || []).slice().sort(function (a, b) {
      return String(a.mes + a.proyecto_id + a.habilidad_id).localeCompare(
        String(b.mes + b.proyecto_id + b.habilidad_id));
    }).map(function (d) {
      return '<tr><td>' + esc(nombreProyecto[d.proyecto_id] || d.proyecto_id) + '</td>' +
        '<td>' + esc(nombreHabilidad[d.habilidad_id] || d.habilidad_id) + '</td>' +
        '<td>' + esc(d.mes) + '</td><td class="num">' +
        '<input class="cp-grid-input cp-grid-demanda" type="number" min="0" max="1000" step="10" value="' +
        esc(d.horas) + '" data-proyecto="' + esc(d.proyecto_id) + '" data-habilidad="' +
        esc(d.habilidad_id) + '" data-mes="' + esc(d.mes) + '" aria-label="Horas de demanda">' +
        '</td>' +
        '<td><button class="cp-btn peligro cp-borrar-demanda" type="button" data-proyecto="' +
        esc(d.proyecto_id) + '" data-habilidad="' + esc(d.habilidad_id) + '" data-mes="' +
        esc(d.mes) + '">Eliminar</button></td></tr>';
    }).join('');
    if (!filas) filas = '<tr><td colspan="5" class="cp-nota">Sin demanda registrada.</td></tr>';
    $('#cp-demanda-tabla tbody').innerHTML = filas;
  }

  function guardarNivel(select) {
    var empleado = select.getAttribute('data-empleado');
    var habilidad = select.getAttribute('data-habilidad');
    api('/api/capacidad/asignaciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ empleado_id: empleado, habilidad_id: habilidad,
                             nivel: Number(select.value) })
    }).then(function () {
      aviso('Nivel actualizado.', 'ok');
      return cargar();
    }).catch(function (e) { aviso(e.message || 'No se pudo guardar', 'error'); });
  }

  function guardarDemanda(evento) {
    evento.preventDefault();
    var datos = {
      proyecto_id: $('#cp-demanda-proyecto').value,
      habilidad_id: $('#cp-demanda-habilidad').value,
      mes: $('#cp-demanda-mes').value,
      horas: Number($('#cp-demanda-horas').value)
    };
    if (!datos.mes) { aviso('Indique el mes.', 'error'); return; }
    api('/api/capacidad/demanda', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    }).then(function () {
      aviso('Demanda guardada.', 'ok');
      return cargar();
    }).catch(function (e) { aviso(e.message || 'No se pudo guardar la demanda', 'error'); });
  }

  function borrarDemanda(boton) {
    var datos = {
      proyecto_id: boton.getAttribute('data-proyecto'),
      habilidad_id: boton.getAttribute('data-habilidad'),
      mes: boton.getAttribute('data-mes')
    };
    api('/api/capacidad/demanda', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    }).then(function () {
      aviso('Demanda eliminada.', 'ok');
      return cargar();
    }).catch(function (e) { aviso(e.message || 'No se pudo eliminar', 'error'); });
  }

  function guardarCeldaDemanda(input) {
    var horas = Number(input.value);
    if (!isFinite(horas) || horas < 0 || horas > 1000) {
      aviso('Las horas deben estar entre 0 y 1000.', 'error');
      return;
    }
    input.classList.add('guardando');
    api('/api/capacidad/demanda', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        proyecto_id: input.getAttribute('data-proyecto'),
        habilidad_id: input.getAttribute('data-habilidad'),
        mes: input.getAttribute('data-mes'),
        horas: horas
      })
    }).then(function () {
      input.classList.remove('guardando');
      input.classList.add('guardado');
      setTimeout(function () { input.classList.remove('guardado'); }, 1200);
      aviso('Demanda actualizada.', 'ok');
      return cargar();
    }).catch(function (e) {
      input.classList.remove('guardando');
      aviso(e.message || 'No se pudo guardar la celda', 'error');
    });
  }

  function derivarDemanda() {
    var proyecto = $('#cp-demanda-proyecto').value;
    if (!proyecto) { aviso('Seleccione un proyecto.', 'error'); return; }
    aviso('Derivando demanda del cronograma…', '');
    api('/api/capacidad/derivar', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ proyecto_id: proyecto, horizonte: 18, reemplazar: true })
    }).then(function (d) {
      aviso('Derivada: ' + (d.filas || 0) + ' fila(s), ' + fmt(d.horas_total) +
        ' horas, ' + (d.tareas_con_demanda || 0) + ' tarea(s) con recurso.', 'ok');
      return cargar();
    }).catch(function (e) {
      aviso(e.message || 'No se pudo derivar la demanda', 'error');
    });
  }

  function crearHabilidad(evento) {
    evento.preventDefault();
    var nombre = $('#cp-nueva-habilidad').value.trim();
    if (!nombre) return;
    api('/api/capacidad/habilidades', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: nombre, familia: $('#cp-nueva-familia').value.trim(),
                             critica: $('#cp-nueva-critica').checked })
    }).then(function () {
      $('#cp-nueva-habilidad').value = '';
      aviso('Habilidad agregada.', 'ok');
      return cargar();
    }).catch(function (e) { aviso(e.message || 'No se pudo agregar', 'error'); });
  }

  function guardarHoras() {
    var valor = Number($('#cp-horas').value);
    api('/api/capacidad/horas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ horas_mes: valor })
    }).then(function () {
      aviso('Horas por mes actualizadas.', 'ok');
      return cargar();
    }).catch(function (e) { aviso(e.message || 'No se pudo guardar', 'error'); });
  }

  function activarPanel(panel) {
    estado.panel = panel;
    document.querySelectorAll('.cp-tab').forEach(function (tab) {
      tab.setAttribute('aria-selected', String(tab.getAttribute('data-panel') === panel));
    });
    document.querySelectorAll('.cp-panel').forEach(function (seccion) {
      seccion.hidden = seccion.id !== 'cp-panel-' + panel;
    });
  }

  function iniciar() {
    document.querySelectorAll('.cp-tab').forEach(function (tab) {
      tab.addEventListener('click', function () { activarPanel(tab.getAttribute('data-panel')); });
    });
    $('#cp-refrescar').addEventListener('click', cargar);
    $('#cp-guardar-horas').addEventListener('click', guardarHoras);
    $('#cp-derivar').addEventListener('click', derivarDemanda);
    $('#cp-form-habilidad').addEventListener('submit', crearHabilidad);
    $('#cp-form-demanda').addEventListener('submit', guardarDemanda);
    document.addEventListener('change', function (evento) {
      if (evento.target && evento.target.classList.contains('cp-nivel')) {
        guardarNivel(evento.target);
      }
      if (evento.target && evento.target.classList.contains('cp-grid-demanda')) {
        guardarCeldaDemanda(evento.target);
      }
    });
    document.addEventListener('keydown', function (evento) {
      if (evento.target && evento.target.classList.contains('cp-grid-demanda') &&
          evento.key === 'Enter') {
        evento.preventDefault(); evento.target.blur();
      }
    });
    document.addEventListener('click', function (evento) {
      if (evento.target && evento.target.classList.contains('cp-borrar-demanda')) {
        borrarDemanda(evento.target);
      }
    });
    cargar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
