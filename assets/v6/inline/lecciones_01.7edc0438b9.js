/* V6.1 · ARQ-07: extraído de lecciones (bloque inline) */

(function () {
  'use strict';

  var L = { kpis: {}, lecciones: [], filtros: { texto: '', categoria: '', aplicacion: '', fase: '', proyecto: '' } };
  var $ = function (id) { return document.getElementById(id); };

  function aplicaciones(x) {
    var v = x.aplicable_a || x.aplicacion;
    if (!v) return [];
    if (Array.isArray(v)) return v;
    if (typeof v === 'string') return v.split(/[,;\/]/).map(function (s) { return s.trim(); }).filter(Boolean);
    return [String(v)];
  }

  function cargar() {
    $('lc-contenido').classList.add('ux-hidden');
    $('lc-carga').classList.remove('ux-hidden');
    UX42.onReintentar($('lc-carga'), cargar);

    UX42.fetchJSON('/api/lecciones').then(function (d) {
      d = d || {};
      L.lecciones = (d.lecciones || d.registros || d.items || []).map(function (x, i) { x.__i = i; return x; });
      L.kpis = d.kpis || {};
      $('lc-carga').classList.add('ux-hidden');
      $('lc-contenido').classList.remove('ux-hidden');
      pintarKPIs();
      poblarSelectores();
      aplicarFiltrosURL();
      render();
      UX42.toast(L.lecciones.length + ' lecciones disponibles en la base de conocimiento.', 'ok', { titulo: 'Lecciones aprendidas' });
    }).catch(function (e) {
      console.error(e);
      $('lc-carga').classList.add('ux-hidden');
      $('lc-contenido').classList.add('ux-hidden');
      UX42.error($('lc-carga'), 'No se pudo cargar la base de lecciones',
        'El servicio /api/lecciones no respondió (' + (e.status || e.message) + '). Verifique que el servidor del aplicativo esté en ejecución.',
        [{ texto: 'Ver beneficios', href: 'beneficios' }, { texto: 'Volver al portafolio', href: 'portafolio' }]);
      $('lc-carga').classList.remove('ux-hidden');
      UX42.toast('No se pudo conectar con /api/lecciones.', 'error');
    });
  }

  function pintarKPIs() {
    var k = L.kpis || {};
    var cats = {}, aplicables = {};
    L.lecciones.forEach(function (x) {
      if (x.categoria) cats[x.categoria] = 1;
      aplicaciones(x).forEach(function (a) { aplicables[a] = 1; });
    });
    var items = [
      [k.total !== undefined ? k.total : L.lecciones.length, 'Lecciones registradas'],
      [k.categorias !== undefined ? k.categorias : Object.keys(cats).length, 'Categorías'],
      [Object.keys(aplicables).length, 'Dominios de aplicación'],
      [k.aplicables_metodologia !== undefined ? k.aplicables_metodologia : L.lecciones.filter(function (x) { return x.validada; }).length, 'Validadas / metodológicas']
    ];
    $('lc-kpis').innerHTML = items.map(function (it) {
      return '<div class="kpi"><div class="v">' + UX42.fmtNum(it[0]) + '</div><div class="l">' + it[1] + '</div></div>';
    }).join('');
  }

  function poblarSelectores() {
    var cats = {}, apps = {}, fases = {}, proys = {};
    L.lecciones.forEach(function (x) {
      if (x.categoria) cats[x.categoria] = 1;
      aplicaciones(x).forEach(function (a) { apps[a] = 1; });
      if (x.fase) fases[x.fase] = 1;
      if (x.proyecto) proys[x.proyecto] = x.proyecto_nombre || x.proyecto;
    });
    $('lc-f-categoria').innerHTML = '<option value="">Todas las categorías</option>' + Object.keys(cats).sort().map(function (c) {
      return '<option value="' + UX42.escape(c) + '">' + UX42.escape(c) + '</option>';
    }).join('');
    $('lc-f-aplicacion').innerHTML = '<option value="">Cualquier aplicación</option>' + Object.keys(apps).sort().map(function (a) {
      return '<option value="' + UX42.escape(a) + '">' + UX42.escape(a) + '</option>';
    }).join('');
    $('lc-f-fase').innerHTML = '<option value="">Todas las fases</option>' + Object.keys(fases).sort().map(function (f) {
      return '<option value="' + UX42.escape(f) + '">' + UX42.escape(f) + '</option>';
    }).join('');
    $('lc-f-proyecto').innerHTML = '<option value="">Todos los proyectos</option>' + Object.keys(proys).sort().map(function (p) {
      return '<option value="' + UX42.escape(p) + '">' + UX42.escape(proys[p]) + '</option>';
    }).join('');
  }

  var DEFS = [
    { key: 'q', etiqueta: 'Texto' },
    { key: 'categoria', etiqueta: 'Categoría' },
    { key: 'aplicacion', etiqueta: 'Aplicación' },
    { key: 'fase', etiqueta: 'Fase' },
    { key: 'proyecto', etiqueta: 'Proyecto' }
  ];

  function aplicarFiltrosURL() {
    L.filtros.texto = UX42.getFiltro('q', '');
    L.filtros.categoria = UX42.getFiltro('categoria', '');
    L.filtros.aplicacion = UX42.getFiltro('aplicacion', '');
    L.filtros.fase = UX42.getFiltro('fase', '');
    L.filtros.proyecto = UX42.getFiltro('proyecto', '');
    $('lc-f-texto').value = L.filtros.texto;
    $('lc-f-categoria').value = L.filtros.categoria;
    $('lc-f-aplicacion').value = L.filtros.aplicacion;
    $('lc-f-fase').value = L.filtros.fase;
    $('lc-f-proyecto').value = L.filtros.proyecto;
  }
  function sincronizarURL() {
    UX42.setFiltros({
      q: L.filtros.texto, categoria: L.filtros.categoria, aplicacion: L.filtros.aplicacion,
      fase: L.filtros.fase, proyecto: L.filtros.proyecto
    }, { reemplazar: true, notificar: false });
  }

  function filtrados() {
    var f = L.filtros, txt = (f.texto || '').toLowerCase();
    return L.lecciones.filter(function (x) {
      if (f.categoria && String(x.categoria) !== f.categoria) return false;
      if (f.fase && String(x.fase) !== f.fase) return false;
      if (f.proyecto && String(x.proyecto) !== f.proyecto) return false;
      if (f.aplicacion && aplicaciones(x).map(function (a) { return a.toLowerCase(); }).indexOf(f.aplicacion.toLowerCase()) === -1) return false;
      if (txt) {
        var blob = [x.id, x.proyecto_nombre, x.proyecto, x.categoria, x.fase, x.que_funciono, x.que_no_funciono, x.causa_raiz, x.recomendacion, x.autor].join(' ').toLowerCase();
        if (blob.indexOf(txt) === -1) return false;
      }
      return true;
    });
  }

  /* Resalta el término buscado dentro de un texto ya escapado */
  function resaltar(texto, termino) {
    var s = UX42.escape(texto || '—');
    if (!termino) return s;
    var t = UX42.escape(termino);
    var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    return s.replace(re, '<mark>$1</mark>');
  }

  function render() {
    var list = filtrados();
    var termino = L.filtros.texto;
    var cont = $('lc-tarjetas');

    if (!list.length) {
      cont.innerHTML = '<div class="card" style="grid-column:1/-1"><div class="ux-empty">No hay lecciones que coincidan con la búsqueda.</div></div>';
    } else {
      cont.innerHTML = list.map(function (x) {
        var apps = aplicaciones(x);
        return '<article class="lec">'
          + '<div class="lec-head"><div>'
          + '<div class="lec-proy">' + resaltar(x.proyecto_nombre || x.proyecto || 'Portafolio', termino) + '</div>'
          + '<div class="lec-badges">'
          + (x.categoria ? '<span class="badge b-cat">' + UX42.escape(x.categoria) + '</span>' : '')
          + (x.fase ? '<span class="badge b-fase">' + UX42.escape(x.fase) + '</span>' : '')
          + apps.map(function (a) { return '<span class="badge b-app">' + UX42.escape(a) + '</span>'; }).join('')
          + (x.validada ? '<span class="badge b-val">Validada</span>' : '')
          + '</div></div>'
          + '<div class="lec-id">' + UX42.escape(x.id || '') + '</div>'
          + '</div>'
          + '<div class="lec-body">'
          + (x.contexto ? '<div class="lec-sec"><div class="lec-lab">Contexto</div><div class="lec-txt">' + resaltar(x.contexto, termino) + '</div></div>' : '')
          + '<div class="lec-sec ok"><div class="lec-lab">✔ Qué funcionó</div><div class="lec-txt">' + resaltar(x.que_funciono, termino) + '</div></div>'
          + '<div class="lec-sec ko"><div class="lec-lab">✖ Qué no funcionó</div><div class="lec-txt">' + resaltar(x.que_no_funciono, termino) + '</div></div>'
          + (x.causa_raiz ? '<div class="lec-sec"><div class="lec-lab">Causa raíz</div><div class="lec-txt">' + resaltar(x.causa_raiz, termino) + '</div></div>' : '')
          + '<div class="lec-sec rec"><div class="lec-lab">→ Recomendación</div><div class="lec-txt"><strong>' + resaltar(x.recomendacion, termino) + '</strong></div></div>'
          + '</div>'
          + '<div class="lec-foot"><span><strong>Autor:</strong> ' + UX42.escape(x.autor || x.responsable || '—') + '</span>'
          + '<span>' + UX42.fmtFecha(x.fecha) + '</span></div>'
          + '</article>';
      }).join('');
    }

    $('lc-contador').textContent = list.length + ' de ' + L.lecciones.length + ' lecciones'
      + (termino ? ' · búsqueda: “' + termino + '”' : '');

    /* Tabla oculta para exportación CSV respetando los filtros aplicados */
    UX42.qs('#lc-tabla-oculta tbody').innerHTML = list.map(function (x) {
      return '<tr><td>' + UX42.escape(x.id) + '</td><td>' + UX42.escape(x.proyecto_nombre || x.proyecto) + '</td>'
        + '<td>' + UX42.escape(x.categoria) + '</td><td>' + UX42.escape(x.fase) + '</td>'
        + '<td>' + UX42.escape(x.que_funciono) + '</td><td>' + UX42.escape(x.que_no_funciono) + '</td>'
        + '<td>' + UX42.escape(x.causa_raiz) + '</td><td>' + UX42.escape(x.recomendacion) + '</td>'
        + '<td>' + UX42.escape(aplicaciones(x).join(', ')) + '</td><td>' + UX42.escape(x.autor || x.responsable) + '</td>'
        + '<td>' + UX42.fmtFecha(x.fecha) + '</td></tr>';
    }).join('');

    UX42.actualizarChips('lc-chips', DEFS, function () { aplicarFiltrosURL(); render(); });
    sincronizarURL();
  }

  var tDebounce = null;
  $('lc-f-texto').addEventListener('input', function () {
    var v = this.value;
    clearTimeout(tDebounce);
    tDebounce = setTimeout(function () { L.filtros.texto = v.trim(); render(); }, 160);
  });
  $('lc-f-categoria').addEventListener('change', function () { L.filtros.categoria = this.value; render(); });
  $('lc-f-aplicacion').addEventListener('change', function () { L.filtros.aplicacion = this.value; render(); });
  $('lc-f-fase').addEventListener('change', function () { L.filtros.fase = this.value; render(); });
  $('lc-f-proyecto').addEventListener('change', function () { L.filtros.proyecto = this.value; render(); });
  $('lc-b-limpiar').addEventListener('click', function () {
    L.filtros = { texto: '', categoria: '', aplicacion: '', fase: '', proyecto: '' };
    aplicarFiltrosURL(); render(); UX42.limpiarFiltros({ notificar: false }); UX42.toast('Búsqueda y filtros restablecidos.', 'info');
  });
  $('lc-b-csv').addEventListener('click', function () { UX42.exportarTablaACSV('lecciones_aprendidas_f15', '#lc-tabla-oculta'); });

  UX42.aplicarFiltrosDesdeURL(function () { aplicarFiltrosURL(); render(); });


  /* ============================================================
     v4.4 · Alta de lección — modal con validación y POST real
     El guardado NUNCA se simula: si el endpoint falla (404/405/400/
     red), el error real se muestra dentro del modal y este no se cierra.
     ============================================================ */
  var ALT = { ov: $('lc-ov-alta'), enviando: false, previo: null };

  function enfocablesAlta() {
    return UX42.qsa('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href]', ALT.ov)
      .filter(function (el) { return el.offsetParent !== null; });
  }
  function limpiarAlta() {
    var f = $('lc-form');
    if (f) f.reset();
    var msg = $('lc-form-msg');
    if (msg) { msg.className = 'frm-msg'; msg.innerHTML = ''; }
    UX42.qsa('#lc-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    /* fecha de hoy por defecto en los campos marcados con data-hoy */
    var h = new Date();
    var iso = h.getFullYear() + '-' + ('0' + (h.getMonth() + 1)).slice(-2) + '-' + ('0' + h.getDate()).slice(-2);
    UX42.qsa('#lc-form input[type=date][data-hoy]').forEach(function (i) { if (!i.value) i.value = iso; });
  }
  function abrirAlta() {
    limpiarAlta();
    ALT.previo = document.activeElement;
    ALT.ov.classList.add('show');
    document.documentElement.style.overflow = 'hidden';
    if (window.FormSel) {
      FormSel.rellenar($('lc-a-proyecto'), 'proyecto', { placeholder: '— Proyecto o evento (opcional) —' });
      FormSel.rellenar($('lc-a-responsable'), 'empleado', { placeholder: '— Seleccione persona —' });
    }
    setTimeout(function () {
      var f = document.querySelector('#lc-form input:not([type=hidden]):not([disabled]), #lc-form select:not([disabled]), #lc-form textarea:not([disabled])') || enfocablesAlta()[0];
      if (f) { try { f.focus(); } catch (e) {} }
    }, 40);
  }
  function cerrarAlta() {
    if (!ALT.ov) return;
    ALT.ov.classList.remove('show');
    ALT.enviando = false;
    document.documentElement.style.overflow = '';
    var btn = $('lc-b-guardar');
    if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
    if (ALT.previo && ALT.previo.focus) { try { ALT.previo.focus(); } catch (e) {} }
    ALT.previo = null;
  }
  function marcarFalla(campo, msg) {
    if (!campo) return;
    var cont = campo.closest ? campo.closest('.campo-frm') : null;
    if (!cont) return;
    cont.classList.add('falla');
    var e = cont.querySelector('.err');
    if (e) e.textContent = msg;
  }
  function mostrarErrorAlta(err) {
    var msg = $('lc-form-msg');
    var lista = [];
    if (err && err.datos && err.datos.errores) {
      var e = err.datos.errores;
      if (Array.isArray(e)) lista = e.map(String);
      else if (typeof e === 'object') Object.keys(e).forEach(function (k) { lista.push(k + ': ' + e[k]); });
      else lista = [String(e)];
    }
    if (!lista.length) {
      lista = [err && err.status
        ? 'El servidor respondió HTTP ' + err.status + ' y no confirmó el registro (no se guardó nada).'
        : 'No se pudo conectar con el servidor; el registro no se guardó.'];
    }
    msg.className = 'frm-msg bad';
    msg.innerHTML = '<strong>No se pudo registrar la lección.</strong><ul>'
      + lista.map(function (x) { return '<li>' + UX42.escape(x) + '</li>'; }).join('') + '</ul>';
    try { msg.scrollIntoView({ block: 'nearest' }); } catch (e2) {}
  }
  function postJSON(url, payload) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
        if (!r.ok) {
          var err = new Error('HTTP ' + r.status);
          err.status = r.status;
          err.datos = data;
          throw err;
        }
        return data || {};
      });
    });
  }
  function enviarAlta(ev) {
    if (ev) ev.preventDefault();
    if (ALT.enviando) return;
    UX42.qsa('#lc-form .campo-frm').forEach(function (c) { c.classList.remove('falla'); });
    var msg = $('lc-form-msg');
    msg.className = 'frm-msg'; msg.innerHTML = '';
    var payload = recolectarAlta();
    var errs = validarAlta(payload);
    if (errs.length) {
      errs.forEach(function (x) { marcarFalla(x.campo, x.msg); });
      try { errs[0].campo.focus(); } catch (e) {}
      return;
    }
    payload.actor = 'BRRD';
    var btn = $('lc-b-guardar');
    ALT.enviando = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Registrando…'; }
    postJSON('/api/lecciones', payload).then(function (d) {
      var reg = d['leccion'] || d.registro || d.data || null;
      var folio = reg && (reg.id || reg.folio) ? (reg.id || reg.folio) : '';
      ALT.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
      cerrarAlta();
      UX42.toast('Lección registrada' + (folio ? ' con folio ' + folio : '') + '.', 'ok',
        { titulo: 'Lecciones aprendidas F15' });
      if (Array.isArray(d.advertencias) && d.advertencias.length) {
        UX42.toast(d.advertencias.join(' '), 'info', { titulo: 'Observaciones del backend' });
      }
      cargar();
    }, function (err) {
      ALT.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Registrar'; }
      mostrarErrorAlta(err);   /* el modal se queda abierto con el error real */
    });
  }

  $('lc-b-alta').addEventListener('click', abrirAlta);
  $('lc-b-cancelar').addEventListener('click', cerrarAlta);
  $('lc-b-cerrar-alta').addEventListener('click', cerrarAlta);
  $('lc-form').addEventListener('submit', enviarAlta);
  ALT.ov.addEventListener('click', function (e) { if (e.target === ALT.ov) cerrarAlta(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ALT.ov.classList.contains('show')) { e.preventDefault(); cerrarAlta(); }
  });


  /* ---------- lectura del formulario ---------- */
  function val(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }
  function empNombre(id) {
    var el = $(id); if (!el) return '';
    var op = (el.options && el.selectedIndex >= 0) ? el.options[el.selectedIndex] : null;
    if (op) {
      if (String(op.value || '') === '') return '';           /* opción vacía (placeholder) */
      return String(op.textContent).split(' — ')[0].trim();
    }
    return String(el.value || '').trim();
  }
  function numONull(v) { return v === '' ? null : Number(String(v).replace(',', '.')); }

  var MAPA_CAT = { 'Estimación': 'Estimacion', 'Alcance': 'Alcance', 'Gobierno': 'Gobierno', 'Proveedores': 'Proveedores', 'Tecnología': 'Tecnologia', 'Datos': 'Datos', 'Cambio': 'Cambio', 'Personas': 'Personas' };
  function recolectarAlta() {
    var aplicable = val('lc-a-aplicable').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    return {
      proyecto: val('lc-a-proyecto'),
      categoria: MAPA_CAT[val('lc-a-categoria')] || val('lc-a-categoria'),
      contexto: val('lc-a-contexto'),
      que_funciono: val('lc-a-funciono'),
      que_no_funciono: val('lc-a-no-funciono'),
      causa_raiz: val('lc-a-causa'),
      recomendacion: val('lc-a-recomendacion'),
      aplicable_a: aplicable,
      responsable: empNombre('lc-a-responsable'),
      responsable_id: val('lc-a-responsable'),
      fase: 'Entrega',
      estado: 'En validacion'
    };
  }
  function validarAlta(p) {
    var out = [];
    if (!p.categoria) out.push({ campo: $('lc-a-categoria'), msg: 'Seleccione la categoría.' });
    if (p.contexto.length < 150 || p.contexto.length > 800) out.push({ campo: $('lc-a-contexto'), msg: 'El contexto debe tener entre 150 y 800 caracteres (actual: ' + p.contexto.length + ').' });
    if (!p.que_funciono) out.push({ campo: $('lc-a-funciono'), msg: 'Indique qué funcionó.' });
    if (!p.que_no_funciono) out.push({ campo: $('lc-a-no-funciono'), msg: 'Indique qué no funcionó.' });
    if (!p.causa_raiz) out.push({ campo: $('lc-a-causa'), msg: 'Regla (b): indique la causa raíz.' });
    if (p.recomendacion.length < 30) out.push({ campo: $('lc-a-recomendacion'), msg: 'La recomendación debe ser concreta y verificable (mínimo 30 caracteres).' });
    if (!p.aplicable_a.length) out.push({ campo: $('lc-a-aplicable'), msg: 'Indique a qué aplica (dominio, tipo o proceso).' });
    if (!p.responsable) out.push({ campo: $('lc-a-responsable'), msg: 'Seleccione el responsable de incorporarla.' });
    return out;
  }

  function iniciar() { cargar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
