/* ============================================================================
   form-selects.js — Plataforma PGE v4.4
   Componentes de formulario reutilizables:

     1) Selectores de PROYECTO y de EMPLEADO alimentados por el backend
        (GET /api/proyectos/lista  y  GET /api/empleados), con caché en memoria
        para no repetir la petición en la misma página.

     2) Zona de DOCUMENTOS ADJUNTOS por proyecto/iniciativa
        (GET/POST /api/documentos/<proyecto>, DELETE /api/documentos/<doc_id>),
        con validación de extensión y tamaño (10 MB) ANTES de subir.

   Degradación: si un endpoint no responde, el formulario NO se rompe: el
   selector se convierte en un <input type="text"> (o se conserva el que ya
   había) y la zona de adjuntos queda deshabilitada con un aviso claro.

   API pública (window.FormSel):
     FormSel.proyectos()        -> Promise<Array|null>
     FormSel.empleados()        -> Promise<Array|null>
     FormSel.rellenar(el, tipo, opts)  -> Promise<boolean>
     FormSel.etiquetaProyecto(cod)     -> string
     FormSel.etiquetaEmpleado(idONombre) -> string
     FormSel.validarArchivo(file)      -> {ok, errores}
     FormSel.montarAdjuntos(contenedor, opts) -> {recargar, destruir}
     FormSel.MAX_BYTES, FormSel.EXTENSIONES

   Sin dependencias: usa UX42.toast si está disponible, pero funciona sin él.
   ============================================================================ */
(function (window, document) {
  'use strict';

  if (window.FormSel) return;

  /* ---------- límites (espejo de backend/documentos_data.py) ---------- */
  var MAX_BYTES = 10 * 1024 * 1024;
  var EXTENSIONES = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
    'png', 'jpg', 'jpeg', 'txt', 'csv'];
  var MIMES_OK = [
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png', 'image/jpeg', 'text/plain', 'text/csv'
  ];

  /* ---------- caché en memoria (una carga por página) ---------- */
  var cache = { proyectos: null, empleados: null, pendientes: {} };
  var proyectoPorId = null;
  var empleadoPorId = null;

  function esc(s) { return window.esc(s); }
  function toast(msg, tipo) {
    try {
      if (window.UX42 && typeof UX42.toast === 'function') UX42.toast(msg, tipo || 'info');
    } catch (e) { /* sin UX42: el aviso queda en la interfaz */ }
  }
  function formatoTamano(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace('.', ',') + ' KB';
    return (n / (1024 * 1024)).toFixed(2).replace('.', ',') + ' MB';
  }
  function getJSON(url) {
    return fetch(url, { headers: { 'Accept': 'application/json' } }).then(function (r) {
      if (!r.ok) {
        var err = new Error('HTTP ' + r.status);
        err.status = r.status;
        throw err;
      }
      return r.json();
    });
  }
  /* Acepta tanto un array como {ok, proyectos|empleados} */
  function listaDe(d, clave) {
    if (Array.isArray(d)) return d;
    if (!d || typeof d !== 'object') return null;
    if (Array.isArray(d[clave])) return d[clave];
    if (Array.isArray(d.items)) return d.items;
    if (Array.isArray(d.datos)) return d.datos;
    return null;
  }

  /* ============================================================
     1) Catálogos
     ============================================================ */
  function cargarProyectos() {
    if (cache.proyectos) return Promise.resolve(cache.proyectos);
    if (cache.pendientes.proyectos) return cache.pendientes.proyectos;
    cache.pendientes.proyectos = getJSON('/api/proyectos/lista').then(function (d) {
      var lista = listaDe(d, 'proyectos') || [];
      lista = lista.filter(function (p) { return p && (p.id || p.codigo); });
      cache.proyectos = lista;
      proyectoPorId = {};
      lista.forEach(function (p) {
        var id = String(p.id || p.codigo);
        proyectoPorId[id.toUpperCase()] = p;
      });
      return lista;
    }).catch(function () {
      cache.proyectos = null;
      return null;
    });
    return cache.pendientes.proyectos;
  }

  function cargarEmpleados() {
    if (cache.empleados) return Promise.resolve(cache.empleados);
    if (cache.pendientes.empleados) return cache.pendientes.empleados;
    cache.pendientes.empleados = getJSON('/api/empleados').then(function (d) {
      var lista = listaDe(d, 'empleados') || [];
      lista = lista.filter(function (e) { return e && (e.id || e.nombre); });
      cache.empleados = lista;
      empleadoPorId = {};
      lista.forEach(function (e) {
        if (e.id) empleadoPorId[String(e.id).toUpperCase()] = e;
        if (e.nombre) empleadoPorId[String(e.nombre).toUpperCase()] = e;
      });
      return lista;
    }).catch(function () {
      cache.empleados = null;
      return null;
    });
    return cache.pendientes.empleados;
  }

  function etiquetaProyecto(cod) {
    var k = String(cod || '').toUpperCase();
    if (proyectoPorId && proyectoPorId[k]) {
      var p = proyectoPorId[k];
      return p.nombre ? (p.id || cod) + ' — ' + p.nombre : String(p.id || cod);
    }
    return String(cod || '');
  }
  function etiquetaEmpleado(idONombre) {
    var k = String(idONombre || '').toUpperCase();
    if (empleadoPorId && empleadoPorId[k]) {
      var e = empleadoPorId[k];
      return (e.nombre || e.id) + (e.cargo ? ' — ' + e.cargo : '');
    }
    return String(idONombre || '');
  }

  /* ============================================================
     2) rellenar(un control, 'proyecto'|'empleado')
     - Si el control es un <input type="text"> lo sustituye por un <select>.
     - Si el endpoint falla, deja/crea un <input type="text"> (degradación).
     ============================================================ */
  function crearSelectDesde(el, atributos) {
    var sel = document.createElement('select');
    if (el.id) sel.id = el.id;
    sel.className = el.className || '';
    sel.setAttribute('data-formsel', atributos);
    var req = el.getAttribute('required');
    if (req !== null) sel.setAttribute('required', req || 'required');
    if (el.getAttribute('aria-required') !== null) sel.setAttribute('aria-required', el.getAttribute('aria-required'));
    if (el.getAttribute('name')) sel.setAttribute('name', el.getAttribute('name'));
    return sel;
  }
  function crearInputDesde(el, placeholder) {
    var inp = document.createElement('input');
    inp.type = 'text';
    if (el.id) inp.id = el.id;
    inp.className = el.className || '';
    inp.setAttribute('maxlength', '200');
    inp.setAttribute('placeholder', placeholder || '');
    inp.setAttribute('data-formsel-fallback', 'texto');
    var req = el.getAttribute('required');
    if (req !== null) inp.setAttribute('required', req || 'required');
    if (el.getAttribute('aria-required') !== null) inp.setAttribute('aria-required', el.getAttribute('aria-required'));
    if (el.getAttribute('name')) inp.setAttribute('name', el.getAttribute('name'));
    return inp;
  }

  function rellenar(el, tipo, opts) {
    opts = opts || {};
    if (!el) return Promise.resolve(false);
    var esEmpleado = tipo === 'empleado';
    var cargar = esEmpleado ? cargarEmpleados : cargarProyectos;
    return cargar().then(function (lista) {
      if (!lista || !lista.length) {
        /* DEGRADACIÓN: el formulario sigue funcionando con texto libre. */
        if (el.tagName === 'SELECT' && el.parentNode) {
          var reemplazo = crearInputDesde(el, opts.placeholderTexto ||
            (esEmpleado ? 'Nombre del empleado' : 'Código del proyecto (ej.: PRY-001)'));
          el.parentNode.replaceChild(reemplazo, el);
          el = reemplazo;
        }
        el.setAttribute('data-formsel-fallback', 'texto');
        return false;
      }
      var anterior = el;
      var valorPrevio = opts.valor !== undefined ? String(opts.valor) : String(el.value || '');
      var sel = el.tagName === 'SELECT' ? el : crearSelectDesde(el, tipo);
      var opciones = [];
      var etiquetaVacia = opts.placeholder === false ? null
        : (opts.placeholder || (esEmpleado ? 'Seleccione el empleado…' : 'Seleccione el proyecto…'));
      if (etiquetaVacia !== null) opciones.push('<option value="">' + esc(etiquetaVacia) + '</option>');
      lista.forEach(function (x) {
        var val = esEmpleado ? (x.id || x.nombre) : (x.id || x.codigo);
        var txt = esEmpleado
          ? ((x.nombre || val) + (x.cargo ? ' — ' + x.cargo : ''))
          : ((x.id || val) + (x.nombre ? ' — ' + x.nombre : ''));
        opciones.push('<option value="' + esc(val) + '"' + (String(val) === valorPrevio ? ' selected' : '') + '>'
          + esc(txt) + '</option>');
      });
      sel.innerHTML = opciones.join('');
      if (anterior.tagName !== 'SELECT' && anterior.parentNode) {
        anterior.parentNode.replaceChild(sel, anterior);
      }
      if (!sel.value && valorPrevio) sel.value = valorPrevio;
      sel.removeAttribute('data-formsel-fallback');
      return true;
    }).catch(function () { return false; });
  }

  /* ============================================================
     3) Validación de archivos (antes de subir)
     ============================================================ */
  function extensionDe(nombre) {
    var m = String(nombre || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }
  function validarArchivo(file) {
    var errores = [];
    var ext = extensionDe(file && file.name);
    if (!ext || EXTENSIONES.indexOf(ext) === -1) {
      errores.push('Extensión no permitida (.' + (ext || 'sin extensión') + '). Permitidas: '
        + EXTENSIONES.join(', ') + '.');
    }
    if (file && file.type && MIMES_OK.indexOf(file.type) === -1 && EXTENSIONES.indexOf(ext) > -1) {
      /* Algunos navegadores no informan type; solo se avisa si es claramente otro */
      if (file.type.indexOf('image/') === 0 || file.type.indexOf('text/') === 0 ||
          file.type.indexOf('application/') === 0) { /* tolerado por extensión */ }
    }
    if (!file || file.size === 0) errores.push('El archivo está vacío.');
    if (file && file.size > MAX_BYTES) {
      errores.push('Supera el límite de 10 MB (tamaño: ' + formatoTamano(file.size) + ').');
    }
    return { ok: errores.length === 0, errores: errores };
  }

  /* ============================================================
     4) Zona de adjuntos
     ============================================================ */
  var estiloInyectado = false;
  function inyectarEstilo() {
    if (estiloInyectado || document.getElementById('fs-adj-estilo')) return;
    estiloInyectado = true;
    var st = document.createElement('style');
    st.id = 'fs-adj-estilo';
    st.textContent = [
      '.fs-adj{margin-top:14px;border:1px solid var(--border,#e2e8f0);border-radius:10px;padding:12px 14px;background:var(--card,#fff)}',
      '.fs-adj-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}',
      '.fs-adj-head h4{margin:0;font-size:12.5px;font-weight:800;color:var(--ban-2,#003A70);text-transform:uppercase;letter-spacing:.4px}',
      '.fs-adj-hint{font-size:11px;color:var(--muted,#5b6b80)}',
      '.fs-adj-msg{display:none;border-radius:8px;padding:8px 10px;font-size:11.5px;line-height:1.45;margin-bottom:8px}',
      '.fs-adj-msg.show{display:block}',
      '.fs-adj-msg.err{background:#fef2f2;color:#991b1b;border-left:4px solid #ef4444}',
      '.fs-adj-msg.warn{background:#fffbeb;color:#92400e;border-left:4px solid #f59e0b}',
      '.fs-adj-msg.ok{background:#f0fdf4;color:#166534;border-left:4px solid #22c55e}',
      '.fs-adj-pick{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}',
      '.fs-adj-file{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px}',
      '.fs-adj-sel{display:flex;flex-direction:column;gap:4px;margin-bottom:8px}',
      '.fs-adj-item{display:flex;align-items:center;gap:8px;font-size:11.5px;padding:3px 0;border-bottom:1px dashed var(--border,#e2e8f0)}',
      '.fs-adj-item:last-child{border-bottom:0}',
      '.fs-adj-item .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.fs-adj-item .sz{color:var(--muted,#5b6b80);font-variant-numeric:tabular-nums}',
      '.fs-adj-item.mal .nm{color:#b91c1c;font-weight:700}',
      '.fs-adj-x{border:0;background:none;cursor:pointer;color:#b91c1c;font-size:13px;line-height:1;padding:2px 4px;border-radius:5px}',
      '.fs-adj-x:disabled{opacity:.4;cursor:not-allowed;color:var(--muted,#5b6b80)}',
      '.fs-adj-list{display:flex;flex-direction:column;gap:2px}',
      '.fs-adj-empty{font-size:11.5px;color:var(--muted,#5b6b80)}',
      '.fs-adj-oculto{display:none}',
      'body.dark .fs-adj{background:#111a2b;border-color:#1f2b3d}',
      'body.dark .fs-adj-head h4{color:#93c5fd}',
      'body.dark .fs-adj-item{border-bottom-color:#1f2b3d}',
      'body.dark .fs-adj-msg.ok{background:#12351f;color:#86efac}',
      'body.dark .fs-adj-msg.err{background:#3b1117;color:#fca5a5}',
      'body.dark .fs-adj-msg.warn{background:#3a2c07;color:#fcd34d}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /**
   * montarAdjuntos(contenedor, opts)
   * opts: {
   *   proyecto: function() -> código del proyecto actual (o ''),
   *   titulo, hint,
   *   usuario: function() -> usuario (opcional),
   *   onCambioLista: function(documentos)
   * }
   * Devuelve {recargar, destruir}.
   */
  function montarAdjuntos(contenedor, opts) {
    opts = opts || {};
    if (!contenedor) return null;
    inyectarEstilo();

    var proyectoDe = typeof opts.proyecto === 'function' ? opts.proyecto : function () { return opts.proyecto || ''; };
    var seleccion = [];
    var documentos = [];
    var ocupado = false;

    contenedor.innerHTML = ''
      + '<div class="fs-adj">'
      + '  <div class="fs-adj-head">'
      + '    <h4>' + esc(opts.titulo || 'Documentos adjuntos') + '</h4>'
      + '    <span class="fs-adj-hint">' + esc(opts.hint || 'PDF, Word, Excel, PowerPoint, imágenes, TXT o CSV · máx. 10 MB') + '</span>'
      + '  </div>'
      + '  <div class="fs-adj-msg" data-fs-msg role="status"></div>'
      + '  <div class="fs-adj-pick">'
      + '    <label class="fs-adj-file">'
      + '      <input type="file" multiple data-fs-file accept=".' + EXTENSIONES.join(',.') + '">'
      + '      <span class="fs-adj-hint" data-fs-proyecto></span>'
      + '    </label>'
      + '    <button type="button" class="ux-btn ux-btn-sm" data-fs-subir disabled>Subir seleccionados</button>'
      + '    <button type="button" class="ux-btn ux-btn-sm" data-fs-recargar title="Recargar la lista de documentos">⟳ Recargar</button>'
      + '  </div>'
      + '  <div class="fs-adj-sel" data-fs-sel></div>'
      + '  <div class="fs-adj-list" data-fs-list></div>'
      + '</div>';

    var $ = function (sel) { return contenedor.querySelector(sel); };
    var msgEl = $('[data-fs-msg]');
    var fileEl = $('[data-fs-file]');
    var subirEl = $('[data-fs-subir]');
    var selEl = $('[data-fs-sel]');
    var listEl = $('[data-fs-list]');
    var proyEl = $('[data-fs-proyecto]');

    function mensaje(tipo, html) {
      msgEl.className = 'fs-adj-msg' + (tipo ? ' show ' + tipo : '');
      msgEl.innerHTML = html || '';
    }
    function usuarioActual() {
      if (typeof opts.usuario === 'function') { try { return opts.usuario() || 'BRRD'; } catch (e) {} }
      try {
        var s = JSON.parse(sessionStorage.getItem('gestion_sesion') || localStorage.getItem('gestion_sesion') || 'null');
        return (s && (s.usuario || s.nombre)) || 'BRRD';
      } catch (e) { return 'BRRD'; }
    }
    function proyectoActual() {
      var p = proyectoDe();
      return String(p || '').trim().toUpperCase();
    }

    function pintarSeleccion() {
      if (!seleccion.length) {
        selEl.innerHTML = '';
        subirEl.disabled = true;
        return;
      }
      var hayMal = false;
      selEl.innerHTML = seleccion.map(function (f, i) {
        var v = validarArchivo(f);
        if (!v.ok) hayMal = true;
        return '<div class="fs-adj-item' + (v.ok ? '' : ' mal') + '" data-i="' + i + '">'
          + '<span class="nm" title="' + esc(f.name) + '">' + esc(f.name) + '</span>'
          + '<span class="sz">' + formatoTamano(f.size) + '</span>'
          + (v.ok ? '' : '<span class="fs-adj-hint">' + esc(v.errores[0]) + '</span>')
          + '<button type="button" class="fs-adj-x" data-fs-quitar="' + i + '" title="Quitar de la selección" aria-label="Quitar ' + esc(f.name) + '">✕</button>'
          + '</div>';
      }).join('');
      if (hayMal) {
        mensaje('err', '<strong>No se puede subir</strong><ul style="margin:4px 0 0 16px;padding:0">'
          + seleccion.map(validarArchivo).filter(function (v) { return !v.ok; })
            .map(function (v) { return '<li>' + esc(v.errores.join(' ')) + '</li>'; }).join('')
          + '</ul>');
      } else {
        mensaje('', '');
      }
      subirEl.disabled = hayMal || ocupado || !proyectoActual();
    }

    function pintarDocumentos() {
      var proy = proyectoActual();
      if (!proy) {
        listEl.innerHTML = '<div class="fs-adj-empty">Seleccione un proyecto para ver y adjuntar documentos.</div>';
        fileEl.disabled = true;
        subirEl.disabled = true;
        return;
      }
      fileEl.disabled = false;
      listEl.innerHTML = documentos.length
        ? documentos.map(function (d) {
            return '<div class="fs-adj-item">'
              + '<span class="nm" title="' + esc(d.nombre) + '">' + esc(d.nombre) + '</span>'
              + '<span class="sz">' + formatoTamano(d.tamano) + '</span>'
              + '<span class="fs-adj-hint">' + esc(d.fecha || '') + (d.usuario ? ' · ' + esc(d.usuario) : '') + '</span>'
              + '<button type="button" class="fs-adj-x" data-fs-borrar="' + esc(d.id) + '" title="Eliminar el documento" aria-label="Eliminar ' + esc(d.nombre) + '">✕</button>'
              + '</div>';
          }).join('')
        : '<div class="fs-adj-empty">Este proyecto todavía no tiene documentos adjuntos.</div>';
      if (typeof opts.onCambioLista === 'function') {
        try { opts.onCambioLista(documentos.slice()); } catch (e) {}
      }
    }

    function recargar() {
      var proy = proyectoActual();
      proyEl.textContent = proy ? ('Proyecto: ' + proy) : 'Sin proyecto seleccionado';
      if (!proy) {
        documentos = [];
        pintarDocumentos();
        mensaje('', '');
        return Promise.resolve([]);
      }
      mensaje('warn', 'Cargando documentos del proyecto ' + esc(proy) + '…');
      return getJSON('/api/documentos/' + encodeURIComponent(proy)).then(function (d) {
        documentos = (listaDe(d, 'documentos') || []).slice();
        mensaje('', '');
        pintarDocumentos();
        return documentos;
      }).catch(function (e) {
        documentos = [];
        pintarDocumentos();
        var st = e && e.status;
        mensaje('warn', st === 404
          ? 'Los adjuntos todavía no están disponibles: el servicio <code>/api/documentos</code> no responde (HTTP 404). Puede registrar el formato sin adjuntos.'
          : 'No se pudieron cargar los documentos de ' + esc(proy) + ' (' + esc(e.message || e) + ').');
        fileEl.disabled = true;
        subirEl.disabled = true;
        return [];
      });
    }

    fileEl.addEventListener('change', function () {
      seleccion = Array.prototype.slice.call(fileEl.files || []);
      pintarSeleccion();
      if (seleccion.length) {
        var invalidos = seleccion.filter(function (f) { return !validarArchivo(f).ok; });
        if (invalidos.length) {
          toast('Hay ' + invalidos.length + ' archivo(s) que no se pueden subir: revise extensión y tamaño (máx. 10 MB).', 'warn');
        }
      }
    });
    selEl.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-fs-quitar]');
      if (!b) return;
      seleccion.splice(Number(b.getAttribute('data-fs-quitar')), 1);
      fileEl.value = '';
      pintarSeleccion();
    });
    listEl.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-fs-borrar]');
      if (!b || ocupado) return;
      var id = b.getAttribute('data-fs-borrar');
      var doc = documentos.filter(function (d) { return String(d.id) === String(id); })[0];
      ocupado = true;
      b.disabled = true;
      fetch('/api/documentos/' + encodeURIComponent(id), {
        method: 'DELETE', headers: { 'Accept': 'application/json' }
      }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (d) {
          if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; e.data = d; throw e; }
          return d;
        });
      }).then(function () {
        mensaje('ok', 'Documento eliminado' + (doc ? ': ' + esc(doc.nombre) : '') + '.');
        toast('Documento eliminado.', 'ok');
        return recargar();
      }).catch(function (e) {
        var st = e && e.status;
        mensaje('err', 'No se pudo eliminar el documento' + (st ? ' (HTTP ' + st + ')' : '') + '.');
        toast('No se pudo eliminar el documento.', 'error');
      }).then(function () { ocupado = false; });
    });
    subirEl.addEventListener('click', function () {
      var proy = proyectoActual();
      if (!proy || ocupado) return;
      var validos = [];
      var errores = [];
      seleccion.forEach(function (f) {
        var v = validarArchivo(f);
        if (v.ok) validos.push(f); else errores = errores.concat(v.errores);
      });
      if (errores.length) {
        mensaje('err', '<strong>No se subió nada</strong><ul style="margin:4px 0 0 16px;padding:0">'
          + errores.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
        toast('Revise los archivos: no se subió nada.', 'error');
        return;
      }
      if (!validos.length) { toast('Seleccione al menos un archivo.', 'warn'); return; }
      ocupado = true;
      subirEl.disabled = true;
      subirEl.textContent = 'Subiendo…';
      var subidos = 0, fallos = [];
      var secuencia = validos.reduce(function (p, f) {
        return p.then(function () {
          var fd = new FormData();
          fd.append('archivo', f, f.name);
          fd.append('usuario', usuarioActual());
          return fetch('/api/documentos/' + encodeURIComponent(proy), {
            method: 'POST', body: fd, headers: { 'Accept': 'application/json' }
          }).then(function (r) {
            return r.json().catch(function () { return null; }).then(function (d) {
              if (!r.ok) {
                var e = new Error('HTTP ' + r.status); e.status = r.status; e.data = d; throw e;
              }
              subidos++;
              return d;
            });
          }).catch(function (e) {
            var detalle = (e.data && e.data.errores) ? e.data.errores.join(' ') : (e.message || 'error');
            fallos.push(f.name + ': ' + detalle);
          });
        });
      }, Promise.resolve());
      secuencia.then(function () {
        ocupado = false;
        subirEl.textContent = 'Subir seleccionados';
        seleccion = [];
        fileEl.value = '';
        pintarSeleccion();
        if (subidos) {
          mensaje('ok', 'Se subió ' + subidos + ' archivo(s) al proyecto ' + esc(proy) + '.');
          toast('Documento(s) adjuntado(s) a ' + proy + '.', 'ok');
        }
        if (fallos.length) {
          mensaje(fallos.length ? 'err' : 'ok', '<strong>Algunos archivos no se subieron</strong><ul style="margin:4px 0 0 16px;padding:0">'
            + fallos.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
          toast('No se pudieron subir ' + fallos.length + ' archivo(s).', 'error');
        }
        recargar();
      });
    });
    $('[data-fs-recargar]').addEventListener('click', function () { recargar(); });

    recargar();
    return { recargar: recargar, destruir: function () { contenedor.innerHTML = ''; } };
  }

  /* ============================================================
     API pública
     ============================================================ */
  window.FormSel = {
    proyectos: cargarProyectos,
    empleados: cargarEmpleados,
    rellenar: rellenar,
    etiquetaProyecto: etiquetaProyecto,
    etiquetaEmpleado: etiquetaEmpleado,
    validarArchivo: validarArchivo,
    montarAdjuntos: montarAdjuntos,
    formatearTamano: formatoTamano,
    MAX_BYTES: MAX_BYTES,
    EXTENSIONES: EXTENSIONES
  };
})(window, document);
