/* V6.1 · ARQ-07: extraído de reportes (bloque inline) */

(function () {
  'use strict';

  var PLANTILLAS = [
    {
      id: 'status',
      cod: 'F08',
      ico: '📅',
      nom: 'Status semanal',
      desc: 'Avance físico y financiero, hitos, riesgos, issues y decisiones requeridas del proyecto.',
      necesitaProyecto: true,
      url: function (pid) { return '/api/reportes/status/' + encodeURIComponent(pid); }
    },
    {
      id: 'portafolio',
      cod: 'Portafolio',
      ico: '📊',
      nom: 'Status ejecutivo de portafolio',
      desc: 'Panorama consolidado de salud, presupuesto, riesgos críticos y decisiones del portafolio.',
      necesitaProyecto: false,
      url: function () { return '/api/reportes/portafolio'; }
    },
    {
      id: 'steering',
      cod: 'Steering',
      ico: '🏛️',
      nom: 'Comité de dirección (Steering)',
      desc: 'Agenda, semáforo por dimensión, decisiones a tomar y preguntas clave del comité.',
      necesitaProyecto: true,
      url: function (pid) { return '/api/reportes/steering/' + encodeURIComponent(pid); }
    },
    {
      id: 'cierre',
      cod: 'F14',
      ico: '✅',
      nom: 'Acta de cierre',
      desc: 'Cumplimiento de alcance, plazo, costo y calidad, beneficios y lecciones del cierre.',
      necesitaProyecto: true,
      url: function (pid) { return '/api/reportes/acta/' + encodeURIComponent(pid); }
    }
  ];

  var R = { plantilla: 'status', proyectos: [], datos: null, sel: null };
  var $ = function (id) { return document.getElementById(id); };

  function plantillaActual() {
    return PLANTILLAS.filter(function (p) { return p.id === R.plantilla; })[0] || PLANTILLAS[0];
  }

  /* ---------------- pintar plantillas ---------------- */
  function pintarPlantillas() {
    $('rp-plantillas').innerHTML = PLANTILLAS.map(function (p) {
      return '<button type="button" class="pl ' + (R.plantilla === p.id ? 'activa' : '') + '" data-pl="' + p.id + '">'
        + '<span class="ico">' + p.ico + '</span>'
        + '<span class="nom">' + UX42.escape(p.nom) + '</span>'
        + '<span class="desc">' + UX42.escape(p.desc) + '</span>'
        + '<span class="cod">' + UX42.escape(p.cod) + '</span>'
        + '</button>';
    }).join('');
    UX42.qsa('#rp-plantillas .pl').forEach(function (b) {
      b.addEventListener('click', function () {
        R.plantilla = b.getAttribute('data-pl');
        pintarPlantillas();
        UX42.setFiltro('tipo', R.plantilla, { reemplazar: true, notificar: false });
        actualizarBoton();
      });
    });
  }

  function actualizarBoton() {
    var necesita = plantillaActual().necesitaProyecto;
    $('rp-sel-proyecto').disabled = !necesita;
    $('rp-sel-proyecto').style.opacity = necesita ? '1' : '.55';
  }

  /* ---------------- carga de catálogo ---------------- */
  /* task-19: la lista de selección de proyecto usa el catálogo estándar
     (GET /api/proyectos/lista: código + nombre) y, si aún no está disponible,
     mantiene el catálogo del portafolio como hasta ahora. */
  function pintarSelectProyectos() {
    $('rp-sel-proyecto').innerHTML = R.proyectos.map(function (p) {
      return '<option value="' + UX42.escape(p.id) + '">' + UX42.escape(p.id + ' · ' + p.nombre) + '</option>';
    }).join('');
  }
  function cargarProyectos() {
    function conPortafolio() {
      return UX42.fetchJSON('/api/portafolio').then(function (d) {
        R.proyectos = (d && d.proyectos) || [];
        pintarSelectProyectos();
        var ini = UX42.getFiltro('proyecto', '') || (R.proyectos[0] ? R.proyectos[0].id : '');
        if (ini) { R.sel = ini; $('rp-sel-proyecto').value = ini; }
      }).catch(function () {
        R.proyectos = [];
        $('rp-sel-proyecto').innerHTML = '<option value="PRY-001">PRY-001</option>';
        R.sel = 'PRY-001';
        UX42.toast('No se pudo cargar el catálogo de proyectos; use ?proyecto=ID en la URL.', 'warn');
      });
    }
    if (window.FormSel) {
      return window.FormSel.proyectos().then(function (lista) {
        if (!lista || !lista.length) return conPortafolio();
        R.proyectos = lista;
        pintarSelectProyectos();
        var ini = UX42.getFiltro('proyecto', '') || (R.proyectos[0] ? R.proyectos[0].id : '');
        if (ini) { R.sel = ini; $('rp-sel-proyecto').value = ini; }
      }).catch(function () { return conPortafolio(); });
    }
    return conPortafolio();
  }

  /* ---------------- generar ---------------- */
  function generar() {
    var pl = plantillaActual();
    var pid = R.sel || (R.proyectos[0] && R.proyectos[0].id) || '';
    if (pl.necesitaProyecto && !pid) {
      UX42.toast('Seleccione un proyecto para generar este reporte.', 'warn');
      return;
    }
    var url = pl.url(pid);

    $('rp-error').classList.add('ux-hidden');
    $('rp-doc-wrap').classList.add('ux-hidden');
    $('rp-carga').classList.remove('ux-hidden');
    $('rp-estado').textContent = '';
    $('rp-b-generar').disabled = true;
    $('rp-b-imprimir').disabled = true;

    UX42.fetchJSON(url).then(function (d) {
      R.datos = d || {};
      $('rp-carga').classList.add('ux-hidden');
      $('rp-b-generar').disabled = false;
      $('rp-doc-wrap').classList.remove('ux-hidden');
      $('rp-b-imprimir').disabled = false;
      $('rp-b-copiar').disabled = false;
      renderDocumento(R.datos, pl, pid);
      $('rp-estado').textContent = 'Generado a las ' + new Date().toLocaleTimeString('es-DO');
      UX42.toast('Reporte "' + pl.nom + '" generado. Puede imprimirlo o guardarlo en PDF.', 'ok', { titulo: 'Reporte listo' });
      setTimeout(function () { $('rp-doc-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120);
    }).catch(function (e) {
      console.error(e);
      $('rp-carga').classList.add('ux-hidden');
      $('rp-b-generar').disabled = false;
      $('rp-error').classList.remove('ux-hidden');
      UX42.error($('rp-error'), 'No se pudo generar el reporte',
        'El servicio ' + url + ' no respondió (' + (e.status || e.message) + '). '
          + 'Verifique que el servidor del aplicativo esté en ejecución y que el proyecto tenga datos suficientes.',
        [{ texto: 'Volver al portafolio', href: 'portafolio' }, { texto: 'Ver gobernanza', href: 'gobernanza' }]);
      UX42.toast('No se pudo generar el reporte.', 'error');
    });
  }

  /* ---------------- render del documento ---------------- */
  function tituloReporte(d, pl, pid) {
    if (d.titulo) return d.titulo;
    var p = d.proyecto || {};
    var mapa = {
      status_semanal: 'Status Semanal de Proyecto',
      status: 'Status Semanal de Proyecto',
      portafolio: 'Status Ejecutivo de Portafolio',
      status_ejecutivo_portafolio: 'Status Ejecutivo de Portafolio',
      steering: 'Reporte de Comité de Dirección (Steering)',
      cierre: 'Acta de Cierre de Proyecto'
    };
    var t = mapa[d.tipo] || mapa[pl.id] || pl.nom;
    if (p.nombre && !d.periodo) return t + ' — ' + p.nombre;
    return t;
  }

  function renderDocumento(d, pl, pid) {
    var p = d.proyecto || {};
    $('rp-titulo').textContent = tituloReporte(d, pl, pid);

    /* metadatos */
    var per = d.periodo || {};
    var meta = [];
    if (per.desde || per.hasta) meta.push('<strong>Periodo:</strong> ' + UX42.fmtFecha(per.desde || '') + ' – ' + UX42.fmtFecha(per.hasta || ''));
    if (per.numero !== undefined) meta.push('<strong>Semana:</strong> ' + UX42.escape(per.numero));
    if (p.id) meta.push('<strong>Proyecto:</strong> ' + UX42.escape(p.id) + (p.nombre ? ' · ' + UX42.escape(p.nombre) : ''));
    if (p.pm) meta.push('<strong>PM:</strong> ' + UX42.escape(p.pm));
    if (p.patrocinador) meta.push('<strong>Patrocinador:</strong> ' + UX42.escape(p.patrocinador));
    if (d.salud && d.salud.rag) meta.push('<strong>Salud:</strong> ' + ragHtml(d.salud.rag));
    $('rp-meta').innerHTML = meta.join('<br>');

    /* cuerpo: secciones genéricas + bloques específicos */
    var html = '';

    /* bloques específicos por tipo (enriquecen cuando existan) */
    if (d.salud) html += bloqueSalud(d.salud);
    if (d.avance) html += bloqueAvance(d.avance);
    if (d.hitos) html += bloqueHitos(d.hitos);
    if (d.semaforo) html += bloqueSemaforo(d.semaforo);
    if (d.agenda) html += bloqueSimple('Agenda del comité', d.agenda, ['punto', 'tiempo_min', 'responsable'], ['Punto', 'Minutos', 'Responsable']);
    if (d.decisiones_a_tomar) html += bloqueDecisionesSteering(d.decisiones_a_tomar);
    if (d.preguntas) html += bloquePreguntas(d.preguntas);
    if (d.decisiones_requeridas) html += bloqueSimple('Decisiones requeridas', d.decisiones_requeridas, ['tema', 'fecha_limite', 'responsable', 'impacto'], ['Tema', 'Fecha límite', 'Responsable', 'Impacto']);
    if (d.riesgos && d.riesgos.length) html += bloqueSimple('Riesgos principales', d.riesgos, ['id', 'categoria', 'nivel', 'severidad', 'descripcion', 'dueno'], ['ID', 'Categoría', 'Nivel', 'Severidad', 'Descripción', 'Dueño']);
    if (d.issues && d.issues.length) html += bloqueSimple('Issues abiertos', d.issues, ['id', 'prioridad', 'titulo', 'fecha_compromiso'], ['ID', 'Prioridad', 'Título', 'Compromiso']);
    if (d.cambios && d.cambios.length) html += bloqueSimple('Cambios (RFC) en curso', d.cambios, ['id', 'impacto_costo', 'impacto_plazo_dias'], ['RFC', 'Impacto costo', 'Impacto plazo (días)']);
    if (d.cumplimiento) html += bloqueCumplimiento(d.cumplimiento);
    if (d.salud_por_dominio) html += bloqueSimple('Salud por dominio', d.salud_por_dominio, ['dominio', 'rag', 'proyectos', 'cpi', 'spi'], ['Dominio', 'RAG', 'Proyectos', 'CPI', 'SPI']);
    if (d.decisiones) html += bloqueSimple('Decisiones del portafolio', d.decisiones, null, null);
    if (d.firmas) html += bloqueSimple('Firmas', d.firmas, ['rol', 'nombre', 'fecha'], ['Rol', 'Nombre', 'Fecha']);
    if (d.entregables) html += bloqueSimple('Entregables del cierre', d.entregables, null, null);
    if (d.lecciones) html += bloqueLecciones(d.lecciones);
    if (d.beneficios) html += bloqueBeneficios(d.beneficios);
    if (d.narrativa) html += '<div class="doc-sec"><h4>Narrativa del PM</h4><p>' + UX42.escape(d.narrativa) + '</p></div>';
    if (d.resumen_ejecutivo) html += '<div class="doc-sec"><h4>Resumen ejecutivo</h4><p>' + UX42.escape(d.resumen_ejecutivo) + '</p></div>';

    /* secciones genéricas (envoltura común de los 4 reportes) */
    if (Array.isArray(d.secciones)) {
      d.secciones.forEach(function (s) { html += bloqueSeccionGenerica(s); });
    }

    if (!html) {
      html = '<div class="doc-sec"><p class="ux-muted">El servicio devolvió el reporte sin secciones para mostrar.</p></div>';
    }

    $('rp-cuerpo').innerHTML = html;
    /* P4: la tabla se pinta luego de cargar; el shell debe reaplicar el modo
       tarjeta (.gestion-cards + data-label) para que el responsive funcione. */
    if (window.APP_SHELL) APP_SHELL.refrescar();
    $('rp-fuente').textContent = 'Fuente: ' + (d.fuente || 'registros de la Plataforma PGE');
    $('rp-generado').textContent = 'Generado el ' + UX42.ahora() + ' · Plataforma PGE v4.4';
  }

  /* ---------------- bloques ---------------- */
  function ragHtml(r) {
    var s = String(r || '').toLowerCase();
    var clase = s.indexOf('verde') === 0 || s === 'green' ? 'verde' : (s.indexOf('ambar') === 0 || s.indexOf('ámbar') === 0 || s === 'amber' ? 'ambar' : (s.indexOf('rojo') === 0 || s === 'red' ? 'rojo' : 'ambar'));
    return '<span class="rag ' + clase + '"><i></i>' + UX42.escape(r) + '</span>';
  }

  function bloqueSalud(s) {
    var html = '<div class="doc-sec"><h4>Evaluación de salud (RAG)</h4><div class="ux-row" style="margin-bottom:8px">' + ragHtml(s.rag) + '</div>';
    var kp = [];
    if (s.cpi !== undefined) kp.push(['CPI', UX42.num(s.cpi).toFixed(2)]);
    if (s.spi !== undefined) kp.push(['SPI', UX42.num(s.spi).toFixed(2)]);
    if (kp.length) html += kpisHtml(kp);
    if (Array.isArray(s.reglas)) {
      html += '<table class="doc-tabla" style="margin-top:9px"><thead><tr><th>Regla evaluada</th><th>Disparada</th></tr></thead><tbody>'
        + s.reglas.map(function (r) {
            return '<tr><td>' + UX42.escape(r.regla) + '</td><td>' + (r.dispara ? '<strong style="color:#991b1b">Sí</strong>' : 'No') + '</td></tr>';
          }).join('') + '</tbody></table>';
    }
    return html + '</div>';
  }

  function bloqueAvance(a) {
    var kp = [];
    if (a.fisico_pct !== undefined) kp.push(['Avance físico', UX42.num(a.fisico_pct).toFixed(1) + '%']);
    if (a.financiero_pct !== undefined) kp.push(['Avance financiero', UX42.num(a.financiero_pct).toFixed(1) + '%']);
    if (a.presupuesto !== undefined) kp.push(['Presupuesto', UX42.fmtMM(a.presupuesto)]);
    if (a.ejecutado !== undefined) kp.push(['Ejecutado', UX42.fmtMM(a.ejecutado)]);
    if (a.comprometido !== undefined) kp.push(['Comprometido', UX42.fmtMM(a.comprometido)]);
    if (!kp.length) return '';
    return '<div class="doc-sec"><h4>Avance del proyecto</h4>' + kpisHtml(kp) + '</div>';
  }

  function bloqueHitos(h) {
    var filas = [];
    ['cumplidos', 'vencidos', 'proximos'].forEach(function (k) {
      (h[k] || []).forEach(function (x) {
        filas.push([k === 'cumplidos' ? 'Cumplido' : (k === 'vencidos' ? 'Vencido' : 'Próximo'),
          x.nombre, UX42.fmtFecha(x.fecha_plan), x.fecha_real ? UX42.fmtFecha(x.fecha_real) : '—',
          x.desviacion_dias !== undefined ? (x.desviacion_dias > 0 ? '+' : '') + x.desviacion_dias : '—']);
      });
    });
    if (!filas.length) return '';
    return tablaHtml('Hitos del periodo', ['Estado', 'Hito', 'Fecha plan', 'Fecha real', 'Desviación (d)'], filas);
  }

  function bloqueSemaforo(s) {
    var filas = Object.keys(s).map(function (k) { return [capital(k), s[k]]; });
    if (!filas.length) return '';
    return tablaHtml('Semáforo por dimensión', ['Dimensión', 'Estado'], filas);
  }

  function bloqueDecisionesSteering(lista) {
    var filas = (lista || []).map(function (d) {
      return [d.tema, Array.isArray(d.opciones) ? d.opciones.join(' / ') : (d.opciones || '—'), d.recomendacion || '—', UX42.fmtFecha(d.fecha_limite)];
    });
    if (!filas.length) return '';
    return tablaHtml('Decisiones a tomar en el comité', ['Tema', 'Opciones', 'Recomendación', 'Fecha límite'], filas);
  }

  function bloquePreguntas(lista) {
    if (!lista || !lista.length) return '';
    return '<div class="doc-sec"><h4>Preguntas previstas del comité</h4>'
      + lista.map(function (q) {
          return '<p><strong>' + UX42.escape(q.pregunta || '') + '</strong><br>'
            + UX42.escape(q.respuesta_sugerida || '—')
            + (q.evidencia ? '<br><em style="font-size:11px;color:#5b6b80">Evidencia: ' + UX42.escape(q.evidencia) + '</em>' : '') + '</p>';
        }).join('') + '</div>';
  }

  function bloqueCumplimiento(c) {
    var filas = [];
    if (c.alcance) filas.push(['Alcance', UX42.escape(c.alcance.pct !== undefined ? c.alcance.pct + '%' : '—'), UX42.escape(c.alcance.desvio || '—')]);
    if (c.plazo) filas.push(['Plazo', UX42.escape(c.plazo.dias !== undefined ? c.plazo.dias + ' días' : '—'), UX42.escape(c.plazo.desvio || '—')]);
    if (c.costo) filas.push(['Costo', UX42.fmtMM(c.costo.eac), 'VAC ' + UX42.fmtMM(c.costo.vac)]);
    if (c.calidad) filas.push(['Calidad', '—', UX42.escape(typeof c.calidad === 'object' ? JSON.stringify(c.calidad) : c.calidad)]);
    if (!filas.length) return '';
    return tablaHtml('Cumplimiento de objetivos', ['Dimensión', 'Valor', 'Desviación'], filas);
  }

  function bloqueLecciones(lista) {
    if (!Array.isArray(lista) || !lista.length) return '';
    return '<div class="doc-sec"><h4>Lecciones aprendidas</h4><ul class="doc-lista">'
      + lista.map(function (l) {
          if (typeof l === 'string') return '<li>' + UX42.escape(l) + '</li>';
          return '<li><strong>' + UX42.escape(l.id || '') + '</strong> ' + UX42.escape(l.recomendacion || l.descripcion || l.titulo || '') + '</li>';
        }).join('') + '</ul></div>';
  }

  function bloqueBeneficios(lista) {
    if (!Array.isArray(lista) || !lista.length) return '';
    var filas = lista.map(function (b) {
      return [b.proyecto_nombre || b.proyecto || b.id || '—', b.nombre_metrica || b.beneficio || '—',
        b.meta !== undefined ? UX42.fmtNum(b.meta) : '—',
        b.medicion_actual !== undefined ? UX42.fmtNum(b.medicion_actual) : '—',
        b.pct_realizacion !== undefined ? UX42.num(b.pct_realizacion).toFixed(1) + '%' : '—',
        b.estado || '—'];
    });
    return tablaHtml('Realización de beneficios', ['Proyecto', 'Métrica', 'Meta', 'Medición', '% realización', 'Estado'], filas);
  }

  function bloqueSimple(titulo, lista, campos, cabeceras) {
    if (!Array.isArray(lista) || !lista.length) return '';
    var filas = lista.map(function (x) {
      if (typeof x !== 'object' || x === null) return [String(x)];
      if (campos) return campos.map(function (c) { return x[c] !== undefined && x[c] !== null ? String(x[c]) : '—'; });
      return Object.keys(x).map(function (k) { return x[k] !== undefined && x[k] !== null ? String(x[k]) : '—'; });
    });
    var cab = cabeceras || (campos ? campos.map(capital) : (lista[0] && typeof lista[0] === 'object' ? Object.keys(lista[0]).map(capital) : ['Valor']));
    return tablaHtml(titulo, cab, filas);
  }

  function bloqueSeccionGenerica(s) {
    var titulo = s.titulo || 'Sección';
    var tipo = s.tipo || (s.texto ? 'texto' : (s.items ? (Array.isArray(s.items[0]) ? 'tabla' : 'kpis') : 'lista'));
    var html = '<div class="doc-sec"><h4>' + UX42.escape(titulo) + '</h4>';
    if (tipo === 'texto') {
      html += '<p>' + UX42.escape(s.texto || '—') + '</p>';
    } else if (tipo === 'kpis') {
      var kp = (s.items || []).map(function (it) {
        if (Array.isArray(it)) return [it[0], it[1]];
        if (it && typeof it === 'object') return [it.label || it.titulo || it.l, it.value !== undefined ? it.value : it.valor];
        return ['—', it];
      });
      html += kpisHtml(kp);
    } else if (tipo === 'tabla') {
      var cols = s.columnas || (s.items && s.items[0] && !Array.isArray(s.items[0]) ? Object.keys(s.items[0]) : null);
      html += tablaHtml(null, cols ? cols.map(capital) : null, s.items || []);
    } else {
      html += '<ul class="doc-lista">' + (s.items || []).map(function (it) {
        return '<li>' + UX42.escape(typeof it === 'string' ? it : JSON.stringify(it)) + '</li>';
      }).join('') + '</ul>';
    }
    return html + '</div>';
  }

  function kpisHtml(pares) {
    if (!pares.length) return '';
    return '<div class="doc-kpis">' + pares.map(function (kv) {
      return '<div class="doc-kpi"><div class="v">' + UX42.escape(kv[1] === undefined || kv[1] === null ? '—' : kv[1]) + '</div>'
        + '<div class="l">' + UX42.escape(kv[0]) + '</div></div>';
    }).join('') + '</div>';
  }

  function tablaHtml(titulo, columnas, filas) {
    if (!filas || !filas.length) return '';
    var cols = columnas;
    if (!cols) {
      if (Array.isArray(filas[0])) cols = filas[0].map(function (_, i) { return 'Col ' + (i + 1); });
      else cols = Object.keys(filas[0] || {}).map(capital);
    }
    var cuerpo = filas.map(function (f) {
      var celdas;
      if (Array.isArray(f)) celdas = f;
      else if (typeof f === 'object' && f !== null) celdas = Object.keys(f).map(function (k) { return f[k]; });
      else celdas = [f];
      return '<tr>' + celdas.map(function (c) {
        return '<td>' + UX42.escape(c === undefined || c === null ? '—' : c) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="doc-sec">' + (titulo ? '<h4>' + UX42.escape(titulo) + '</h4>' : '')
      + '<table class="doc-tabla"><thead><tr>' + cols.map(function (c) { return '<th>' + UX42.escape(c) + '</th>'; }).join('')
      + '</tr></thead><tbody>' + cuerpo + '</tbody></table></div>';
  }

  function capital(s) { return String(s || '').replace(/_/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); }); }

  /* ---------------- eventos ---------------- */
  $('rp-b-generar').addEventListener('click', generar);
  $('rp-b-imprimir').addEventListener('click', function () {
    UX42.toast('Abriendo el diálogo de impresión. Elija "Guardar como PDF" para exportar.', 'info', { titulo: 'Imprimir / PDF' });
    setTimeout(function () { window.print(); }, 220);
  });
  $('rp-b-copiar').addEventListener('click', function () {
    var txt = ($('rp-titulo').textContent || '') + '\n' + document.getElementById('rp-doc').innerText;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        UX42.toast('El reporte se copió al portapapeles.', 'ok');
      }).catch(function () { UX42.toast('El navegador bloqueó el portapapeles.', 'warn'); });
    } else {
      UX42.toast('Su navegador no permite copiar automáticamente.', 'warn');
    }
  });
  $('rp-sel-proyecto').addEventListener('change', function () {
    R.sel = this.value;
    UX42.setFiltro('proyecto', R.sel, { reemplazar: true, notificar: false });
    $('rp-b-imprimir').disabled = true;
  });

  UX42.aplicarFiltrosDesdeURL(function () {
    var t = UX42.getFiltro('tipo', '');
    if (t && PLANTILLAS.some(function (p) { return p.id === t; })) { R.plantilla = t; pintarPlantillas(); actualizarBoton(); }
  });

  function iniciar() {
    var t0 = UX42.getFiltro('tipo', '');
    if (t0 && PLANTILLAS.some(function (p) { return p.id === t0; })) R.plantilla = t0;
    pintarPlantillas();
    actualizarBoton();
    cargarProyectos().then(function () {
      var auto = UX42.getFiltro('auto', '');
      if (auto === '1') generar();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
