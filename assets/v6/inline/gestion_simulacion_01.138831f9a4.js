/* V6.1 · ARQ-07: extraído de gestion_simulacion (bloque inline) */

(function () {
  'use strict';
  var API = '/api';
  function pid() {
    return (window.APP_PROYECTO && APP_PROYECTO.actual && APP_PROYECTO.actual()) || '';
  }
  function q() { var p = pid(); return p ? '?proyecto=' + encodeURIComponent(p) : ''; }
  function el(id) { return document.getElementById(id); }
  function esc(s) { return window.esc(s); }
  function num(v, d) {
    if (window.UX42 && UX42.fmtNum) { try { return UX42.fmtNum(v, d); } catch (e) {} }
    var n = Number(v); return isNaN(n) ? '—' : n.toLocaleString('es-DO');
  }

  /* Porcentaje con los decimales de Configuración (UX42.pct). */
  function pct(v) {
    if (window.UX42 && typeof UX42.pct === 'function') { try { return UX42.pct(v); } catch (e) {} }
    return pct(v);
  }
  function aviso(txt, tipo) {
    var a = el('si-aviso');
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 7000);
  }
  function kpi(l, v, p) {
    return '<div class="kpi"><div class="l">' + esc(l) + '</div><div class="v">' + esc(v) +
      '</div><div class="p">' + esc(p || '') + '</div></div>';
  }

  el('si-xml').href = API + '/exportar/msproject.xml' + q();
  el('si-csv').href = API + '/exportar/csv' + q();
  el('si-plantilla').href = API + '/exportar/plantilla';

  function correr() {
    var b = el('si-correr');
    b.disabled = true;
    b.textContent = 'Calculando…';
    fetch(API + '/simulacion/montecarlo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        proyecto: pid(),
        iteraciones: Number(el('si-iter').value) || 2000,
        semilla: Number(el('si-sem').value) || 12345
      })
    }).then(function (r) { return r.json(); }).then(function (d) {
      b.disabled = false;
      b.textContent = 'Ejecutar simulación';
      if (!d.ok) { aviso(d.error || 'La simulación falló.', 'err'); return; }
      el('si-kpis').innerHTML =
        kpi('P50', num(d.duracion_p50) + ' d', 'Fin ' + (d.fin_p50 || '—')) +
        kpi('P80', num(d.duracion_p80) + ' d', 'Fin ' + (d.fin_p80 || '—')) +
        kpi('P90', num(d.duracion_p90) + ' d', 'Fin ' + (d.fin_p90 || '—')) +
        kpi('Media', num(d.media, 1) + ' d', 'σ ' + num(d.desviacion, 1) + ' d') +
        kpi('Iteraciones', num(d.iteraciones), 'Semilla ' + d.semilla);
      var h = d.histograma || [];
      var max = h.reduce(function (m, x) { return Math.max(m, x.n || 0); }, 1);
      el('si-hist').innerHTML = h.length ? h.map(function (x) {
        var alto = Math.max(2, Math.round((x.n / max) * 130));
        return '<div class="bar" style="height:' + alto + 'px" title="' +
          (x.desde || '') + '–' + (x.hasta || '') + ': ' + x.n + '">' +
          '<span>' + (x.desde || '') + '</span></div>';
      }).join('') : '<div class="vacio" style="margin:auto">Sin histograma</div>';
      var probs = d.probabilidad_terminar_antes_de || {};
      var claves = Object.keys(probs).slice(0, 6);
      el('si-probs').textContent = claves.length
        ? 'Probabilidad de terminar antes de: ' +
          claves.map(function (k) { return k + ' → ' + num(probs[k], 0) + ' %'; }).join(' · ')
        : '';
      aviso('Simulación lista: P50 ' + num(d.duracion_p50) + ' días, P90 ' +
            num(d.duracion_p90) + ' días.');
    }).catch(function (e) {
      b.disabled = false;
      b.textContent = 'Ejecutar simulación';
      aviso('Error: ' + e.message, 'err');
    });
  }
  el('si-correr').addEventListener('click', correr);

  el('si-atras').addEventListener('click', function () {
    var fin = el('si-fin').value;
    if (!fin) { aviso('Indica la fecha de fin objetivo.', 'err'); return; }
    var b = el('si-atras');
    b.disabled = true; b.textContent = 'Calculando…';
    fetch(API + '/cronograma/hacia-atras', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proyecto: pid(), fin_objetivo: fin })
    }).then(function (r) { return r.json(); }).then(function (d) {
      b.disabled = false; b.textContent = 'Calcular plan hacia atrás';
      if (!d.ok) { aviso(d.error || 'No se pudo calcular.', 'err'); return; }
      var desplaz = Number(d.desplazamiento_dias || 0);
      el('si-atras-kpis').innerHTML =
        kpi('Inicio resultante', d.inicio || '—', 'Con el fin objetivo') +
        kpi('Fin', d.fin || '—', 'Fecha anclada') +
        kpi('Duración', num(d.duracion_dias) + ' d', 'No cambia') +
        kpi('Desplazamiento', (desplaz > 0 ? '+' : '') + num(desplaz) + ' d',
            desplaz < 0 ? 'Hay que adelantar el proyecto' : 'Hay holgura de plazo');
      aviso(desplaz < 0
        ? 'Para terminar el ' + fin + ' hay que adelantar el inicio ' + Math.abs(desplaz) + ' días laborables.'
        : 'El plan termina el ' + fin + ' con ' + desplaz + ' días de holgura.');
    }).catch(function (e) {
      b.disabled = false; b.textContent = 'Calcular plan hacia atrás';
      aviso('Error: ' + e.message, 'err');
    });
  });

  /* ------------------------------------------------ importación: análisis y carga */
  var sinCronograma = [];

  function cargarListaProyectos() {
    return fetch(API + '/proyectos/sin-cronograma')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        sinCronograma = (d && d.proyectos) || [];
        var sel = el('si-proyecto');
        var actual = sel.value;
        sel.innerHTML = '<option value="">— Crear proyecto nuevo —</option>' +
          sinCronograma.map(function (p) {
            return '<option value="' + esc(p.proyecto) + '">' + esc(p.proyecto) +
              ' · ' + esc(p.nombre || '') + '</option>';
          }).join('');
        if (actual && sinCronograma.some(function (p) { return p.proyecto === actual; })) {
          sel.value = actual;
        }
        actualizarDestino();
      })
      .catch(function () { /* la lista es informativa; la importación sigue funcionando */ });
  }

  function actualizarDestino() {
    var nuevo = !el('si-proyecto').value;
    el('si-nuevo').style.display = nuevo ? '' : 'none';
    var modo = el('si-modo').value;
    el('si-nota-modo').textContent = (modo === 'carga')
      ? 'Modo carga: el plan queda guardado como cronograma del proyecto. Si el proyecto ya tiene uno, se pedirá confirmación para reemplazarlo.'
      : 'Modo análisis: se lee y se muestra el plan, sin escribir en la base.';
  }

  el('si-modo').addEventListener('change', actualizarDestino);
  el('si-proyecto').addEventListener('change', actualizarDestino);

  function formatoDe(texto, nombre) {
    var n = String(nombre || '').toLowerCase();
    if (/\.xer$/.test(n)) { return 'xer'; }
    if (/\.xml$/.test(n) || texto.trim().charAt(0) === '<') { return 'xml'; }
    if (/^%T\t/.test(texto.slice(0, 3))) { return 'xer'; }
    return 'csv';
  }

  function pintarTareas(tareas) {
    var tb = el('si-tabla');
    tb.style.display = '';
    tb.querySelector('tbody').innerHTML = tareas.slice(0, 60).map(function (t) {
      return '<tr><td>' + esc(t.wbs || '') + '</td><td>' + esc(t.nombre) + '</td>' +
        '<td>' + esc(t.tipo || 'tarea') + '</td><td>' + num(t.duracion) + ' d</td>' +
        '<td>' + ((t.predecesoras || []).map(function (x) {
          return esc(x.id) + ' ' + esc(x.tipo || 'FS');
        }).join(', ') || '—') + '</td></tr>';
    }).join('');
  }

  function pedirConfirmacionActualizacion(d, alConfirmar) {
    var caja = el('si-import');
    caja.textContent = '';
    var avisoBox = document.createElement('div');
    avisoBox.className = 'nota';
    avisoBox.textContent = d.mensaje ||
      'El proyecto ya tiene cronograma. Si continúa, se actualizará el cronograma existente.';
    avisoBox.style.background = '#FEF3C7';
    avisoBox.style.border = '1px solid #F59E0B';
    avisoBox.style.padding = '10px 12px';
    avisoBox.style.marginBottom = '10px';
    var fila = document.createElement('div');
    fila.className = 'fila';
    var si = document.createElement('button');
    si.id = 'si-confirmar-actualizar';
    si.className = 'btn pri';
    si.textContent = 'Sí, actualizar el cronograma';
    var no = document.createElement('button');
    no.id = 'si-cancelar-actualizar';
    no.className = 'btn';
    no.textContent = 'Cancelar';
    si.addEventListener('click', function () {
      caja.textContent = '';
      alConfirmar();
    });
    no.addEventListener('click', function () {
      caja.textContent = 'Se canceló: el proyecto conserva su cronograma actual.';
    });
    fila.appendChild(si);
    fila.appendChild(no);
    caja.appendChild(avisoBox);
    caja.appendChild(fila);
  }

  function enviarImportacion(formato, texto, reemplazar) {
    var modo = el('si-modo').value;
    var cuerpo = { modo: modo };
    if (formato === 'xml') { cuerpo.xml = texto; }
    else if (formato === 'csv') { cuerpo.csv = texto; }
    else { cuerpo.xer = texto; }
    var destino = el('si-proyecto').value;
    if (destino) {
      cuerpo.proyecto = destino;
    } else if (modo === 'carga') {
      cuerpo.crear_proyecto = {
        nombre: el('si-nombre').value.trim(),
        portafolio: el('si-portafolio').value.trim() || 'General',
        responsable: el('si-responsable').value.trim(),
        inicio: el('si-inicio').value || null
      };
      if (!cuerpo.crear_proyecto.nombre) {
        aviso('Indica el nombre del proyecto nuevo.', 'err');
        return Promise.resolve();
      }
    }
    if (reemplazar) { cuerpo.reemplazar = true; }
    var url = API + '/importar/' + (formato === 'xml' ? 'msproject' : formato);
    return fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo)
    }).then(function (r) {
      return r.json().then(function (d) { return { estado: r.status, datos: d }; });
    }).then(function (res) {
      var d = res.datos || {};
      if (res.estado === 409 && !reemplazar) {
        pedirConfirmacionActualizacion(d, function () {
          return enviarImportacion(formato, texto, true);
        });
        return;
      }
      if (!d.ok) {
        aviso(d.error || (d.errores || []).join('; ') || 'No se pudo importar.', 'err');
        return;
      }
      if (d.persistido) {
        el('si-import').textContent = 'Cronograma cargado en ' + esc(d.proyecto) +
          ' · ' + (d.resumen ? d.resumen.tareas : '') + ' tareas · revisión ' + d.revision +
          (d.creado ? ' · proyecto creado con código ' + esc(d.creado.codigo || d.creado.id) : '');
        aviso('Cronograma cargado correctamente.');
        cargarListaProyectos();
      } else {
        var tareas = d.tareas || [];
        var p = d.proyecto || {};
        el('si-import').textContent = 'Archivo leído: ' + tareas.length + ' tareas' +
          (p.nombre ? ' · ' + p.nombre : '') +
          ((d.avisos || []).length ? ' · avisos: ' + d.avisos.slice(0, 3).join('; ') : '');
        aviso('Archivo analizado correctamente.');
      }
      pintarTareas(d.tareas || (d.resumen && d.resumen.tareas ? [] : []));
    }).catch(function (e) { aviso('Error al importar: ' + e.message, 'err'); });
  }

  el('si-crear').addEventListener('click', function () {
    var datos = {
      nombre: el('si-nombre').value.trim(),
      portafolio: el('si-portafolio').value.trim() || 'General',
      responsable: el('si-responsable').value.trim(),
      inicio: el('si-inicio').value || null
    };
    if (!datos.nombre) { aviso('Indica el nombre del proyecto nuevo.', 'err'); return; }
    fetch(API + '/proyectos/sin-cronograma', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo crear el proyecto.', 'err'); return; }
      var pid = d.proyecto && d.proyecto.id;
      el('si-import').textContent = 'Proyecto ' +
        ((d.proyecto && (d.proyecto.codigo || d.proyecto.id)) || '') +
        ' creado' + (pid ? ' con el código ' + pid : '') +
        '. Ya aparece en la lista para cargar su cronograma.';
      aviso('Proyecto creado sin cronograma.');
      cargarListaProyectos().then(function () {
        if (pid) {
          el('si-proyecto').value = pid;
          actualizarDestino();
        }
      });
    }).catch(function (e) { aviso('Error al crear el proyecto: ' + e.message, 'err'); });
  });

  el('si-importar').addEventListener('click', function () {
    var f = el('si-file').files && el('si-file').files[0];
    if (!f) { aviso('Selecciona un archivo XML, CSV o XER.', 'err'); return; }
    var lector = new FileReader();
    lector.onload = function () {
      var texto = String(lector.result || '');
      return enviarImportacion(formatoDe(texto, f.name), texto, false);
    };
    lector.readAsText(f, 'utf-8');
  });

  function iniciar() {
    cargarListaProyectos();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
