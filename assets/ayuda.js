/* ============================================================================
   Ayuda Contextual — Plataforma PGE v6.1
   Ventana flotante con buscador sobre el Documento Maestro de Definiciones.
   Se sobrepone a la pagina sin recargarla.
   Expone window.AYUDA con: abrir(), cerrar(), alternar(), buscar(q)
   - Se abre con el boton "? Ayuda" inyectado o con la tecla F1 / Ctrl+Alt+A
   - Permite recibir un contexto: AYUDA.abrir('riesgo') muestra ese termino
   - Los resultados muestran definicion, quien construye, fuente, quien carga
     y quien es responsable por procedimiento.
   ============================================================================ */
(function () {
  'use strict';
  if (window.AYUDA) return;

  /* Desde la versión 5.0 el Maestro de Definiciones vive en PostgreSQL y se
     sirve por /api/ayuda/indice con el mismo formato JSON de antes. La ruta es
     absoluta, así que funciona igual en la raíz y en /gestion/. */
  var RUTA_INDICE = '/api/ayuda/indice';  /* en la copia portable se usa window.AYUDA_INDICE */
  var INDEX = null;          // indice cargado
  var cargando = false;
  var seleccion = 0;         // indice del resultado activo (teclado)
  var resultados = [];

  /* ---------- utilidades ---------- */
  function esc(s) {
  if (typeof window.esc === 'function') return window.esc(s);
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
  function norm(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function $(id) { return document.getElementById(id); }

  /* ---------- estilos (inyectados una sola vez) ---------- */
  var CSS = ''
    + '#ayudaOv{position:fixed;inset:0;background:rgba(15,23,42,.42);z-index:9998;'
    + 'display:none;backdrop-filter:blur(2px)}'
    + '#ayudaOv.on{display:block}'
    + '#ayudaWin{position:fixed;z-index:9999;top:6vh;left:50%;transform:translateX(-50%);'
    + 'width:min(880px,94vw);max-height:84vh;background:#fff;border-radius:16px;'
    + 'box-shadow:0 28px 80px rgba(0,20,50,.45);display:none;flex-direction:column;'
    + 'overflow:hidden;font-family:"Segoe UI",Arial,sans-serif}'
    + '#ayudaWin.on{display:flex}'
    + '.ay-head{background:linear-gradient(90deg,#003A70,#00529B 65%,#0A7ABF);color:#fff;'
    + 'padding:14px 18px;display:flex;align-items:center;gap:12px;flex-shrink:0}'
    + '.ay-head .ay-t{font-size:15px;font-weight:800;line-height:1.2}'
    + '.ay-head .ay-s{font-size:10px;opacity:.85;letter-spacing:.4px;text-transform:uppercase;margin-top:2px}'
    + '.ay-x{margin-left:auto;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);'
    + 'color:#fff;width:30px;height:30px;border-radius:8px;font-size:17px;cursor:pointer;line-height:1;'
    + 'font-family:inherit;flex-shrink:0}'
    + '.ay-x:hover{background:rgba(255,255,255,.3)}'
    + '.ay-buscar{padding:12px 16px;border-bottom:1px solid #e2e8f0;background:#f8fafc;flex-shrink:0;'
    + 'display:flex;gap:9px;align-items:center}'
    + '.ay-buscar .ic{font-size:15px;opacity:.45}'
    + '#ayudaQ{flex:1;padding:10px 13px;border:1.5px solid #e2e8f0;border-radius:10px;'
    + 'font-size:13.5px;font-family:inherit;background:#fff;transition:border-color .15s,box-shadow .15s}'
    + '#ayudaQ:focus{outline:none;border-color:#0A7ABF;box-shadow:0 0 0 3px rgba(10,122,191,.14)}'
    + '.ay-cont{display:flex;flex:1;min-height:0}'
    + '.ay-list{width:300px;border-right:1px solid #e2e8f0;overflow-y:auto;flex-shrink:0;background:#fbfcfe}'
    + '.ay-item{padding:9px 13px;cursor:pointer;border-left:3px solid transparent;'
    + 'border-bottom:1px solid #f1f5f9;transition:background .12s}'
    + '.ay-item:hover{background:#eff6ff}'
    + '.ay-item.sel{background:#e0edfa;border-left-color:#00529B}'
    + '.ay-item .tt{font-size:12px;font-weight:700;color:#0f172a;line-height:1.3}'
    + '.ay-item .ss{font-size:9.5px;color:#5b6b80;margin-top:2px;white-space:nowrap;'
    + 'overflow:hidden;text-overflow:ellipsis}'
    + '.ay-item .hh{display:inline-block;background:#eef2ff;color:#3730a3;font-size:8.5px;'
    + 'font-weight:700;padding:1px 6px;border-radius:999px;margin-top:4px}'
    + '.ay-detail{flex:1;overflow-y:auto;padding:16px 18px;min-width:0}'
    + '.ay-detail h4{margin:0 0 3px;font-size:16px;font-weight:800;color:#003A70}'
    + '.ay-detail .sec{font-size:9.5px;text-transform:uppercase;letter-spacing:.5px;'
    + 'color:#5b6b80;font-weight:700;margin-bottom:11px}'
    + '.ay-def{background:#f8fafc;border-left:4px solid #00529B;border-radius:9px;'
    + 'padding:11px 13px;font-size:13px;line-height:1.55;color:#0f172a;margin-bottom:14px}'
    + '.ay-grid{display:grid;gap:9px}'
    + '.ay-row{display:grid;grid-template-columns:150px 1fr;gap:10px;align-items:start;'
    + 'padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:12px}'
    + '.ay-row:last-child{border-bottom:none}'
    + '.ay-row .k{color:#003A70;font-weight:800;font-size:9.5px;text-transform:uppercase;'
    + 'letter-spacing:.4px;padding-top:2px}'
    + '.ay-row .v{color:#0f172a;line-height:1.5;word-break:break-word}'
    + '.ay-row .v.vacio{color:#cbd5e1;font-style:italic}'
    + '.ay-vacio{padding:34px 20px;text-align:center;color:#5b6b80;font-size:12.5px}'
    + '.ay-foot{padding:9px 16px;border-top:1px solid #e2e8f0;background:#f8fafc;'
    + 'font-size:10px;color:#5b6b80;display:flex;gap:14px;flex-wrap:wrap;flex-shrink:0}'
    + '.ay-foot b{color:#00529B;font-weight:700}'
    + '.ay-btn{position:fixed;bottom:20px;right:20px;z-index:9990;background:linear-gradient(90deg,#003A70,#0A7ABF);'
    + 'color:#fff;border:none;border-radius:999px;padding:11px 17px;font-size:12.5px;font-weight:800;'
    + 'cursor:pointer;box-shadow:0 8px 22px rgba(0,82,155,.42);font-family:inherit;'
    + 'display:flex;align-items:center;gap:7px;transition:transform .13s,box-shadow .13s}'
    + '.ay-btn:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(0,82,155,.55)}'
    + '.ay-btn:active{transform:translateY(0)}'
    /* Modo oscuro */
    + 'body.dark #ayudaWin{background:#111a2b}'
    + 'body.dark .ay-buscar{background:#0b1220;border-bottom-color:#1e293b}'
    + 'body.dark #ayudaQ{background:#0b1220;color:#e2e8f0;border-color:#1e293b}'
    + 'body.dark .ay-list{background:#0b1220;border-right-color:#1e293b}'
    + 'body.dark .ay-item{border-bottom-color:#1e293b}'
    + 'body.dark .ay-item:hover{background:#16233a}'
    + 'body.dark .ay-item.sel{background:#16294a;border-left-color:#0A7ABF}'
    + 'body.dark .ay-item .tt{color:#e2e8f0}'
    + 'body.dark .ay-detail h4{color:#93c5fd}'
    + 'body.dark .ay-def{background:#0b1220;border-left-color:#0A7ABF;color:#e2e8f0}'
    + 'body.dark .ay-row{border-bottom-color:#1e293b}'
    + 'body.dark .ay-row .k{color:#93c5fd}'
    + 'body.dark .ay-row .v{color:#cbd5e1}'
    + 'body.dark .ay-foot{background:#0b1220;border-top-color:#1e293b}'
    + '@media (max-width:700px){.ay-cont{flex-direction:column}'
    + '.ay-list{width:100%;max-height:34vh;border-right:none;border-bottom:1px solid #e2e8f0}'
    + '#ayudaWin{width:96vw;top:3vh;max-height:92vh}'
    + '.ay-row{grid-template-columns:1fr;gap:2px}}';

  function inyectarCSS() {
    if (document.getElementById('ayudaCSS')) return;
    var st = document.createElement('style');
    st.id = 'ayudaCSS';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* ---------- construccion del DOM ---------- */
  function construir() {
    if (document.getElementById('ayudaWin')) return;
    var ov = document.createElement('div');
    ov.id = 'ayudaOv';
    ov.addEventListener('click', cerrar);

    var win = document.createElement('div');
    win.id = 'ayudaWin';
    win.setAttribute('role', 'dialog');
    win.setAttribute('aria-modal', 'true');
    win.setAttribute('aria-label', 'Ayuda y definiciones');
    win.innerHTML = ''
      + '<div class="ay-head">'
      + '  <div><div class="ay-t">Ayuda y definiciones</div>'
      + '  <div class="ay-s">Maestro de Definiciones</div></div>'
      + '  <button class="ay-x" id="ayudaX" aria-label="Cerrar ayuda">×</button>'
      + '</div>'
      + '<div class="ay-buscar">'
      + '  <span class="ic">🔍</span>'
      + '  <input id="ayudaQ" type="search" autocomplete="off" spellcheck="false" '
      + '    placeholder="Buscar un término, formato (F05), rol (U08), agente (AG-09)…">'
      + '</div>'
      + '<div class="ay-cont">'
      + '  <div class="ay-list" id="ayudaList"></div>'
      + '  <div class="ay-detail" id="ayudaDetail"></div>'
      + '</div>'
      + '<div class="ay-foot">'
      + '  <span><b>↑ ↓</b> navegar</span><span><b>Enter</b> abrir</span>'
      + '  <span><b>Esc</b> cerrar</span><span><b>F1</b> o <b>Ctrl+Alt+A</b> abrir</span>'
      + '</div>';

    document.body.appendChild(ov);
    document.body.appendChild(win);

    document.getElementById('ayudaX').addEventListener('click', cerrar);
    var q = document.getElementById('ayudaQ');
    q.addEventListener('input', function () { filtrar(this.value); });
    q.addEventListener('keydown', navegarTeclado);
    win.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.stopPropagation(); cerrar(); }
    });
  }

  /* ---------- carga del indice ---------- */
  function cargarIndice(cb) {
    if (INDEX) { cb(); return; }
    if (window.AYUDA_INDICE) { INDEX = window.AYUDA_INDICE; cb(); return; }
    if (cargando) return;
    cargando = true;
    fetch(RUTA_INDICE).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      INDEX = d;
      cargando = false;
      cb();
    }).catch(function (e) {
      cargando = false;
      document.getElementById('ayudaList').innerHTML =
        '<div class="ay-vacio">No se pudo cargar el maestro de definiciones.<br>'
        + esc(e.message) + '</div>';
    });
  }

  /* ---------- indice plano de busqueda ---------- */
  function aplanar() {
    var out = [];
    if (!INDEX || !INDEX.secciones) return out;
    INDEX.secciones.forEach(function (s) {
      (s.terminos || []).forEach(function (t) {
        out.push({
          t: t.t, def: t.def, construye: t.construye, fuente: t.fuente,
          carga: t.carga, responsable: t.responsable, formato: t.formato,
          sin: t.sinonimos || [], sec: s.titulo,
          bus: norm([t.t, t.def, t.construye, t.fuente, t.carga,
                     t.responsable, t.formato, (t.sinonimos || []).join(' '),
                     s.titulo].join(' '))
        });
      });
    });
    return out;
  }

  var PLANO = null;

  function filtrar(q) {
    if (!PLANO) PLANO = aplanar();
    q = norm(q.trim());
    if (!q) {
      // Sin consulta: mostrar los primeros terminos y el contexto de la pagina
      resultados = contextoPagina().concat(PLANO.slice(0, 60));
      // evitar duplicados
      var vistos = {};
      resultados = resultados.filter(function (r) {
        if (vistos[r.t]) return false;
        vistos[r.t] = 1; return true;
      });
    } else {
      var tokens = q.split(/\s+/).filter(Boolean);
      resultados = PLANO.filter(function (r) {
        return tokens.every(function (tk) { return r.bus.indexOf(tk) > -1; });
      });
      // Priorizar los que empiezan por el termino buscado
      resultados.sort(function (a, b) {
        var na = norm(a.t), nb = norm(b.t);
        var pa = na.indexOf(q) === 0 ? 0 : (na.indexOf(q) > -1 ? 1 : 2);
        var pb = nb.indexOf(q) === 0 ? 0 : (nb.indexOf(q) > -1 ? 1 : 2);
        return pa - pb;
      });
    }
    pintarLista(q);
  }

  /* Terminos relacionados con la pagina actual */
  function contextoPagina() {
    if (!PLANO) PLANO = aplanar();
    var path = (location.pathname || '').toLowerCase();
    var mapa = {
      'asistente': ['portafolio', 'riesgo', 'proyecto', 'cronograma', 'indicador'],
      'agentes_ia': ['agente', 'proceso', 'consola'],
      'admin_ia': ['agente', 'política', 'modelo', 'auditoría'],
      'riesgos': ['riesgo', 'matriz', 'severidad', 'nivel', 'f05'],
      'raid': ['riesgo', 'dependencia', 'issue', 'f05', 'f06', 'f18'],
      'issues': ['issue', 'prioridad', 'f06'],
      'cambios': ['rfc', 'ccb', 'cambio', 'f07'],
      'beneficios': ['beneficio', 'linea base', 'meta', 'f11'],
      'lecciones': ['lecciones', 'f15'],
      'evm': ['evm', 'cpi', 'spi', 'eac', 'vac', 'curva'],
      'dependencias': ['dependencia', 'ruta', 'wip', 'f18'],
      'gobernanza': ['compuerta', 'go', 'checklist', 'entregable', 'f12'],
      'reportes': ['informe', 'f08', 'salud'],
      'stakeholders': ['stakeholder', 'raci', 'comunicaciones'],
      'portafolio': ['portafolio', 'score', 'banda', 'van'],
      'intake': ['idea', 'f01', 'deduplicacion', 'folio'],
      'proyecto': ['proyecto', 'iniciativa', 'charter'],
      'proceso_detail': ['proceso', 'familia', 'agente'],
      'process_detail': ['proceso', 'familia', 'agente', 'flujo'],
      'solicitud_detail': ['solicitud', 'proceso'],
      'idea_detail': ['idea', 'folio'],
      'admin_usuarios': ['usuario', 'perfil', 'permiso'],
      'admin_perfiles': ['perfil', 'permiso'],
      'admin_organizaciones': ['organizacion', 'filial', 'multiorganizacion',
                               'aislamiento', 'proveedor de identidad'],
      'portal': ['portal', 'seccion', 'perfil'],
      'dashboard': ['dashboard', 'tablero', 'kpi', 'sla'],
      'login': ['autenticacion', 'usuario'],
      'mi_trabajo': ['mi trabajo', 'tarea', 'asignacion', 'avance'],
      'index_v6': ['portal', 'iniciativa', 'dashboard'],
      'fuente': ['trazabilidad', 'fuente', 'dato'],
      'registro_formato': ['formato', 'registro', 'f01'],
    'formatos': ['formato', 'formatos', 'f01'],
      /* --- modulo de gestion de cronogramas (v6.1) --- */
      'cronograma': ['edt', 'gantt', 'ruta critica', 'holgura', 'cpm', 'hito'],
      'gantt': ['gantt', 'barra', 'linea de tiempo', 'ruta critica'],
      'edt': ['edt', 'wbs', 'tarea resumen', 'tarea hoja', 'sangrar'],
      'red': ['red', 'pert', 'predecesora', 'sucesora', 'dependencia'],
      'recursos': ['recurso', 'perfil', 'capacidad', 'tarifa', 'sobreasignacion'],
  'timesheets': ['cronograma', 'recurso', 'proyecto', 'horas', 'capacidad'],
        'capacidad': ['capacidad', 'demanda', 'brecha'],
        'admin_motor_ia': ['proveedor', 'capacidad'],
        'admin_integraciones': ['capacidad'],
        'admin_sincronizacion': ['capacidad'],
        'admin_firma_worm': ['capacidad'],
      'nivelacion': ['nivelacion', 'sobreasignacion', 'holgura', 'recurso'],
      'costos': ['costo', 'tarifa', 'presupuesto', 'apu', 'moneda'],
      'lineasbase': ['linea base', 'varianza', 'desvio', 'baseline'],
      'lookahead': ['look-ahead', 'ppc', 'plan cumplido', 'ventana'],
      'progreso': ['avance', 'avance fisico', 'registro de avance'],
      'plantillas': ['plantilla', 'catalogo', 'tarea tipo'],
      'calendario': ['calendario', 'feriado', 'jornada', 'dia laborable'],
      'escenarios': ['escenario', 'monte carlo', 'simulacion', 'what if'],
        'escenarios_portafolio': ['escenario', 'monte carlo', 'simulacion', 'what if', 'promoción de escenario a definitivo', 'análisis de impacto del escenario'],
        'rentabilidad': ['costo', 'presupuesto', 'beneficio', 'van'],
        'metricas_agiles': ['indicador', 'kpi'],
        'modelo_portafolio': ['portafolio', 'score de priorización', 'wip'],
        'caso_negocio': ['caso de negocio', 'van', 'tir', 'payback', 'roi'],
        'maestros': ['maestro', 'catalogo', 'configuracion'],
      /* V6.1 · catálogo editable de procesos (alta, familia, dueño y activación). */
      'catalogo_procesos': ['proceso', 'catalogo', 'familia', 'dueño', 'unidad', 'sla',
                            'agente', 'activacion'],
        'importar_mpp': ['importación de microsoft project', 'mpxj', 'cronograma'],
        'planificacion_estrategica': ['planificación estratégica', 'mapa estratégico',
                                      'objetivo estratégico', 'kpi estratégico',
                                      'iniciativa estratégica', 'versión del plan',
                                      'proceso estratégico', 'ruta estratégica',
                                      'portafolio', 'kpi'],
      'simulacion': ['monte carlo', 'simulacion', 'percentil', 'p80'],
      'informes': ['informe', 'reporte', 'f08'],
      'uso': ['uso', 'utilizacion', 'productividad', 'capacidad'],
      'productividad': ['productividad', 'rendimiento', 'indicador'],
      'administracion_cronograma': ['administracion', 'usuario', 'permiso', 'cronograma'],
      'configuracion_cronograma': ['configuracion', 'parametro', 'moneda', 'calendario'],
      'plantillas_admin': ['plantilla', 'catalogo', 'version'],
      'lineal': ['lineal', 'curva s', 'avance programado'],
      'proyectos': ['proyecto', 'programa', 'portafolio', 'registro'],
      'inicio': ['inicio', 'portal', 'seccion', 'perfil'],
      'ayuda': ['ayuda contextual', 'definicion', 'glosario'],
      'configuracion': ['parametro', 'configuracion', 'idioma', 'moneda'],
      /* --- datos reales y captura (v6.1) --- */
      'v5_datos': ['base de datos', 'esquema', 'captura', 'migracion'],
      'v5': ['base de datos', 'esquema', 'captura', 'migracion'],
      /* --- expediente de comunicaciones, mi día y ficha de objeto (6.1) --- */
      'comunicaciones': ['comunicación', 'comunicaciones', 'acta', 'reunión',
                         'comité', 'vínculo', 'stakeholder', 'decisión'],
      'mi_dia': ['tarea', 'hito', 'aprobación', 'acta', 'decisión'],
      'objeto': ['proyecto', 'iniciativa', 'riesgo', 'beneficio', 'kpi',
                 'trazabilidad'],
      /* --- cumplimiento regulatorio (C1) --- */
      'cumplimiento': ['cumplimiento', 'regulatorio', 'auditor', 'riesgo',
                       'control'],
      /* --- paginas nuevas de las olas 2-5 (v6.1): contexto propio --- */
      'colaboracion': ['proyecto', 'usuario', 'permiso', 'aviso', 'bloqueo'],
      'compuertas': ['compuerta', 'quorum', 'gate', 'aprobacion', 'escalamiento'],
      'estrategia': ['objetivo', 'mapa estrat', 'trazabilidad', 'kpi', 'escenario', 'meta'],
      'agile': ['agil', 'historia', 'requisito', 'kpi'],
      /* --- requerimientos de Jira (B7 bidireccional, pantalla V6.1) --- */
      'requerimientos': ['requisito', 'historia', 'vinculo', 'proyecto'],
      /* --- pantallas de gobierno y estrategia aparecidas después (V6.1) --- */
      'admin_autorizacion': ['autorización', 'aprobación', 'permiso', 'solicitud'],
      'formato_detalle': ['formato', 'registro', 'folio'],
      'apetito_riesgo': ['riesgo', 'apetito', 'tolerancia'],
      'centinelas_prospectiva': ['riesgo', 'objetivo', 'decisión'],
      'cierre_estrategico': ['cierre', 'compuerta', 'acta'],
      'diagnostico_estrategico': ['objetivo', 'capacidad', 'riesgo'],
      'hipotesis_estrategica': ['supuesto', 'objetivo', 'riesgo'],
      'madurez_estrategica': ['capacidad', 'objetivo', 'kpi'],
      'okr_tablero': ['okr', 'objetivo', 'kpi'],
      'opciones_reales': ['opción', 'decisión', 'riesgo'],
      'analitica': ['analitica', 'predictiva', 'riesgo', 'demanda'],
      /* --- ampliación funcional 2026 --- */
      'plan_financiero': ['presupuesto', 'costo', 'van', 'indicador'],
      'optimizador_exacto': ['portafolio', 'priorizacion', 'escenario', 'van'],
      'safe_pi': ['agil', 'historia', 'requisito', 'dependencia'],
      'roadmap': ['portafolio', 'proyecto', 'hito', 'cronograma'],
      'capacidad_nivelacion': ['capacidad', 'recurso', 'habilidad', 'utilizacion'],
      'gantt_maestro': ['cronograma', 'tarea', 'linea base', 'ruta critica'],
      'colaboracion_notificaciones': ['usuario', 'permiso', 'aviso', 'bloqueo', 'comentario'],
      'optimizador_multiobjetivo': ['portafolio', 'priorizacion', 'riesgo', 'escenario'],
      'contabilidad': ['presupuesto', 'costo', 'impuesto', 'ingreso', 'balance'],
      'multiproyecto': ['cronograma', 'tarea', 'ruta critica', 'recurso', 'calendario'],
      'agile_backlog': ['agil', 'historia', 'requisito', 'sprint', 'velocidad'],
      'portafolio_inicio': ['portafolio', 'priorizacion', 'presupuesto', 'beneficio'],
      'finanzas_inicio': ['finanzas', 'contabilidad', 'presupuesto', 'beneficio'],
    };
    var claves = [];
    Object.keys(mapa).forEach(function (k) {
      if (path.indexOf(k) > -1) claves = claves.concat(mapa[k]);
    });
    if (!claves.length) return [];
    var sel = [];
    claves.forEach(function (k) {
      var nk = norm(k);
      PLANO.forEach(function (r) {
        if (sel.length < 12 && norm(r.t).indexOf(nk) > -1 && sel.indexOf(r) === -1) {
          sel.push(r);
        }
      });
    });
    return sel;
  }

  function pintarLista(q) {
    var list = document.getElementById('ayudaList');
    if (!resultados.length) {
      list.innerHTML = '<div class="ay-vacio">Sin resultados para «' + esc(q) + '».<br>'
        + 'Prueba con: riesgo, compuerta, CPI, perfil, F05, U08…</div>';
      document.getElementById('ayudaDetail').innerHTML = '';
      return;
    }
    seleccion = 0;
    var ctx = contextoPagina();
    list.innerHTML = resultados.map(function (r, i) {
      var esCtx = ctx.indexOf(r) > -1 && !q;
      return '<div class="ay-item' + (i === 0 ? ' sel' : '') + '" data-i="' + i + '">'
        + '<div class="tt">' + esc(r.t) + '</div>'
        + '<div class="ss">' + esc(r.sec) + '</div>'
        + (esCtx ? '<span class="hh">de esta pantalla</span>' : '')
        + '</div>';
    }).join('');
    Array.prototype.forEach.call(list.querySelectorAll('.ay-item'), function (el) {
      el.addEventListener('click', function () {
        seleccion = Number(el.getAttribute('data-i'));
        marcarSel();
      });
      el.addEventListener('dblclick', function () { cerrar(); });
    });
    pintarDetalle(0);
  }

  function marcarSel() {
    var items = document.querySelectorAll('.ay-item');
    Array.prototype.forEach.call(items, function (el, i) {
      el.classList.toggle('sel', i === seleccion);
    });
    pintarDetalle(seleccion);
    var act = items[seleccion];
    if (act) act.scrollIntoView({ block: 'nearest' });
  }

  function campo(k, v) {
    var vacio = !v || !String(v).trim() || v === '—';
    return '<div class="ay-row"><div class="k">' + esc(k) + '</div>'
      + '<div class="v' + (vacio ? ' vacio' : '') + '">'
      + (vacio ? 'No aplica / no definido' : esc(v)) + '</div></div>';
  }

  function pintarDetalle(i) {
    var r = resultados[i];
    var det = document.getElementById('ayudaDetail');
    if (!r) { det.innerHTML = ''; return; }
    det.innerHTML = ''
      + '<h4>' + esc(r.t) + '</h4>'
      + '<div class="sec">' + esc(r.sec) + (r.formato ? ' · ' + esc(r.formato) : '') + '</div>'
      + '<div class="ay-def">' + esc(r.def) + '</div>'
      + '<div class="ay-grid">'
      + campo('Quién la construye', r.construye)
      + campo('De dónde se extrae', r.fuente)
      + campo('Quién la carga', r.carga)
      + campo('Responsable', r.responsable)
      + campo('Formato asociado', r.formato)
      + (r.sin && r.sin.length ? campo('También conocido como', r.sin.join(' · ')) : '')
      + '</div>';
  }

  function navegarTeclado(ev) {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (seleccion < resultados.length - 1) { seleccion++; marcarSel(); }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (seleccion > 0) { seleccion--; marcarSel(); }
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      cerrar();
    } else if (ev.key === 'Escape') {
      cerrar();
    }
  }

  /* ---------- abrir / cerrar ---------- */
  function abrir(consulta) {
    inyectarCSS();
    construir();
    document.getElementById('ayudaOv').classList.add('on');
    document.getElementById('ayudaWin').classList.add('on');
    var q = document.getElementById('ayudaQ');
    var mostrar = function () {
      if (typeof consulta === 'string' && consulta.trim()) {
        q.value = consulta;
        filtrar(consulta);
      } else {
        q.value = '';
        filtrar('');
      }
      q.focus();
      q.select && q.select();
    };
    cargarIndice(mostrar);
  }

  function cerrar() {
    var ov = document.getElementById('ayudaOv');
    var win = document.getElementById('ayudaWin');
    if (ov) ov.classList.remove('on');
    if (win) win.classList.remove('on');
  }

  function alternar() {
    var win = document.getElementById('ayudaWin');
    if (win && win.classList.contains('on')) cerrar(); else abrir();
  }

  /* ---------- boton flotante ---------- */
  function boton() {
    if (document.getElementById('ayudaBtn')) return;
    /* Con shell, la Ayuda vive en la topbar (botón nativo #gestionAyudaBtn).
       Dibujar además el flotante duplicaría el acceso y taparía contenido. */
    if (window.APP_SHELL || document.querySelector('.gestion-top')) return;
    var b = document.createElement('button');
    b.id = 'ayudaBtn';
    b.className = 'ay-btn';
    b.type = 'button';
    b.title = 'Ayuda y definiciones (F1)';
    b.innerHTML = '<span>?</span><span>Ayuda</span>';
    b.addEventListener('click', function () { abrir(); });
    document.body.appendChild(b);
  }

  /* ---------- atajos de teclado ---------- */
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'F1') { ev.preventDefault(); alternar(); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.altKey && (ev.key === 'a' || ev.key === 'A')) {
      ev.preventDefault(); alternar();
    }
  });

  /* ---------- inicializacion ---------- */
  function init() {
    inyectarCSS();
    boton();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.AYUDA = {
    abrir: abrir, cerrar: cerrar, alternar: alternar,
    buscar: function (q) { abrir(q); },
    version: '6.1.0'
  };
})();
