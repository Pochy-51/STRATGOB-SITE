/* Motor de la interfaz de un formato F01–F20.
   Cada formato se dibuja según su propósito (entrada, acta, checklist, informe,
   catálogo) con sus propias secciones y validaciones. */
(function () {
  'use strict';

  var codigo = (window.location.pathname.split('/').filter(Boolean).pop() || '').toUpperCase();
  if (!/^F\d{2}$/.test(codigo)) { codigo = ''; }
  document.body.setAttribute('data-formato', codigo);
  document.title = codigo ? (codigo + ' · Formato — Plataforma PGE') : 'Formato — Plataforma PGE';

  var ESTADO = { meta: null, registros: [], procesos: [], seleccionado: '' };
  var el = {
    titulo: document.getElementById('fd-titulo'),
    sub: document.getElementById('fd-sub'),
    estado: document.getElementById('fd-estado'),
    proposito: document.getElementById('fd-proposito'),
    metaLista: document.getElementById('fd-meta-lista'),
    procesos: document.getElementById('fd-procesos'),
    campos: document.getElementById('fd-campos'),
    form: document.getElementById('fd-form'),
    formTitulo: document.getElementById('fd-form-titulo'),
    msg: document.getElementById('fd-msg'),
    registros: document.getElementById('fd-registros'),
    n: document.getElementById('fd-n'),
    json: document.getElementById('fm-json'),
    csv: document.getElementById('fm-csv'),
    dialogo: document.getElementById('fd-dialogo'),
    destino: document.getElementById('fd-destino'),
    asunto: document.getElementById('fd-asunto'),
    mensaje: document.getElementById('fd-mensaje'),
    confirmar: document.getElementById('fd-confirmar'),
    cancelar: document.getElementById('fd-cancelar')
  };

  function esc(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function aviso(tipo, texto) {
    if (!el.msg) { return; }
    el.msg.className = 'fd-msg show ' + tipo;
    el.msg.innerHTML = texto;
  }

  function limpiarAviso() {
    if (el.msg) { el.msg.className = 'fd-msg'; el.msg.innerHTML = ''; }
  }

  function jsonGet(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (r.status === 401) { window.location.href = '/login.html'; throw new Error('sesion'); }
      if (!r.ok) { throw new Error('HTTP ' + r.status); }
      return r.json();
    });
  }

  /* ---------------- Pintado de la interfaz ------------------------------- */
  function agruparCampos(meta) {
    var secciones = (meta.secciones && meta.secciones.length) ? meta.secciones
      : [{ id: 'general', titulo: 'Datos del formato', ayuda: '' }];
    var mapa = {};
    secciones.forEach(function (s) { mapa[s.id] = { seccion: s, campos: [] }; });
    (meta.campos || []).forEach(function (campo) {
      var clave = campo.seccion || 'general';
      if (!mapa[clave]) { mapa[clave] = { seccion: { id: clave, titulo: clave, ayuda: '' }, campos: [] }; }
      mapa[clave].campos.push(campo);
    });
    return Object.keys(mapa).map(function (k) { return mapa[k]; }).filter(function (g) {
      return g.campos.length;
    });
  }

  function campoHtml(campo, tipo) {
    var id = 'fd-c-' + esc(campo.id);
    var req = campo.obligatorio ? ' <span class="req">*</span>' : '';
    var hint = campo.hint ? '<span class="hint">' + esc(campo.hint) + '</span>' : '';
    var control;
    if (campo.tipo === 'textarea') {
      control = '<textarea id="' + id + '" name="' + esc(campo.id) + '"' +
        (campo.obligatorio ? ' required' : '') + ' placeholder="' + esc(campo.etiqueta) + '"></textarea>';
    } else if (campo.tipo === 'select') {
      var opciones = (campo.opciones || []).map(function (o) {
        return '<option value="' + esc(o) + '">' + esc(o) + '</option>';
      }).join('');
      control = '<select id="' + id + '" name="' + esc(campo.id) + '"' +
        (campo.obligatorio ? ' required' : '') + '><option value="">Seleccione…</option>' +
        opciones + '</select>';
    } else if (campo.tipo === 'fecha') {
      control = '<input type="date" id="' + id + '" name="' + esc(campo.id) + '"' +
        (campo.obligatorio ? ' required' : '') + '>';
    } else if (campo.tipo === 'proyecto' || campo.tipo === 'empleado') {
      var catalogo = campo.tipo === 'proyecto' ? 'proyectos' : 'empleados';
      control = '<select id="' + id + '" name="' + esc(campo.id) + '" data-catalogo="' + catalogo + '"' +
        (campo.obligatorio ? ' required' : '') + '><option value="">Cargando…</option></select>';
    } else if (campo.tipo === 'numero') {
      var extras = '';
      if (campo.min != null) { extras += ' min="' + campo.min + '"'; }
      if (campo.max != null) { extras += ' max="' + campo.max + '"'; }
      control = '<input type="number" step="any" id="' + id + '" name="' + esc(campo.id) + '"' +
        extras + (campo.obligatorio ? ' required' : '') + '>';
    } else {
      control = '<input type="text" id="' + id + '" name="' + esc(campo.id) + '"' +
        (campo.obligatorio ? ' required' : '') + ' placeholder="' + esc(campo.etiqueta) + '">';
    }
    if (tipo === 'checklist') {
      if (campo.tipo === 'textarea') {
        return '<div class="fd-fld full"><label for="' + id + '">' + esc(campo.etiqueta) +
          req + '</label>' + control + '</div>';
      }
      return '<div class="fd-check"><label for="' + id + '">' + esc(campo.etiqueta) + req +
        '</label>' + control.replace('<select', '<select style="width:240px"') + '</div>';
    }
    var ancho = campo.tipo === 'textarea' ? ' full' : '';
    return '<div class="fd-fld' + ancho + '"><label for="' + id + '">' +
      esc(campo.etiqueta) + req + '</label>' + control + hint + '</div>';
  }

  function pintarFormulario() {
    var meta = ESTADO.meta;
    var grupos = agruparCampos(meta);
    var html = grupos.map(function (grupo) {
      var campos = grupo.campos.map(function (campo) {
        return campoHtml(campo, meta.tipo);
      }).join('');
      return '<div class="fd-sec"><h3>' + esc(grupo.seccion.titulo) + '</h3>' +
        (grupo.seccion.ayuda ? '<div class="ayuda">' + esc(grupo.seccion.ayuda) + '</div>' : '') +
        '<div class="fd-campos">' + campos + '</div></div>';
    }).join('');
    el.campos.innerHTML = html;
    cargarCatalogos();
    if (meta.tipo === 'checklist') {
      var estilo = document.createElement('style');
      estilo.textContent = '.fd-campos{grid-template-columns:1fr!important}';
      document.head.appendChild(estilo);
    }
  }

  function cargarCatalogos() {
    var selects = el.campos.querySelectorAll('select[data-catalogo]');
    if (!selects.length) { return; }
    Promise.all([
      jsonGet('/api/proyectos/lista').catch(function () { return { proyectos: [] }; }),
      jsonGet('/api/empleados').catch(function () { return { empleados: [] }; })
    ]).then(function (datos) {
      var proyectos = datos[0].proyectos || [];
      var empleados = datos[1].empleados || [];
      Array.prototype.forEach.call(selects, function (select) {
        var esProyecto = select.getAttribute('data-catalogo') === 'proyectos';
        var lista = esProyecto ? proyectos : empleados;
        var valor = select.value;
        var html = '<option value="">Seleccione…</option>';
        lista.forEach(function (item) {
          var id = item.id || item.codigo || item.usuario || '';
          var nombre = item.nombre || id;
          html += '<option value="' + esc(id) + '">' + esc(id + ' · ' + nombre) + '</option>';
        });
        select.innerHTML = html;
        if (valor) { select.value = valor; }
      });
    });
  }

  function pintarMeta() {
    var meta = ESTADO.meta;
    el.titulo.textContent = meta.codigo + ' · ' + meta.nombre;
    el.sub.textContent = (meta.uso ? 'Uso: ' + meta.uso + ' · ' : '') +
      'Tipo: ' + meta.tipo + ' · Interfaz propia por propósito';
    el.proposito.textContent = meta.proposito || meta.descripcion || '';
    var filas = [
      ['Código', meta.codigo],
      ['Uso', meta.uso],
      ['Compuerta', meta.compuerta || 'continuo'],
      ['Adjuntos', meta.documentos ? 'Permitidos' : 'No lleva']
    ];
    el.metaLista.innerHTML = filas.map(function (f) {
      return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>';
    }).join('');
    el.formTitulo.textContent = meta.titulo_formulario ||
      ('Nuevo registro · ' + meta.codigo);
    el.formTitulo.title = meta.proposito || meta.titulo_formulario || '';
  }

  function pintarProcesos() {
    var roles = { genera: [], valida: [], consume: [], archiva: [] };
    ESTADO.procesos.forEach(function (v) {
      (roles[v.rol] || (roles[v.rol] = [])).push(v.proceso + (v.momento ? ' (' + v.momento + ')' : ''));
    });
    var html = ['genera', 'valida', 'consume', 'archiva'].map(function (rol) {
      if (!roles[rol] || !roles[rol].length) { return ''; }
      return '<div><span class="rol">' + rol + ':</span> ' + esc(roles[rol].join(', ')) + '</div>';
    }).join('');
    el.procesos.innerHTML = html || '<div style="color:#5b6b80">Sin procesos vinculados.</div>';
  }

  function resumen(registro) {
    var meta = ESTADO.meta;
    var partes = [];
    (meta.campos || []).slice(0, 4).forEach(function (campo) {
      var valor = registro[campo.id];
      if (valor !== undefined && valor !== null && String(valor).trim() !== '') {
        partes.push(esc(campo.etiqueta) + ': ' + esc(String(valor).slice(0, 46)));
      }
    });
    return partes.join(' · ');
  }

  function pintarRegistros() {
    var meta = ESTADO.meta;
    if (!ESTADO.registros.length) {
      el.registros.innerHTML = '<div class="fd-vacio">Todavía no hay registros de este formato.</div>';
      el.n.textContent = '(0)';
      return;
    }
    el.n.textContent = '(' + ESTADO.registros.length + ')';
    var html = ESTADO.registros.map(function (registro) {
      var id = registro.id || '';
      return '<div class="fd-reg"><div class="id">' + esc(id) + '</div>' +
        '<div style="color:#475569;margin-top:2px">' + resumen(registro) + '</div>' +
        '<div class="acc">' +
        '<button type="button" data-imprimir="' + esc(id) + '">🖨 Imprimir</button>' +
        '<a href="/api/formatos/' + esc(meta.codigo) + '/exportar?formato=html&id=' +
        encodeURIComponent(id) + '" download>⤓ Guardar</a>' +
        '<a href="/api/formatos/' + esc(meta.codigo) + '/exportar?formato=csv&id=' +
        encodeURIComponent(id) + '" download>CSV</a>' +
        '</div></div>';
    }).join('');
    el.registros.innerHTML = html;
    Array.prototype.forEach.call(el.registros.querySelectorAll('[data-imprimir]'), function (b) {
      b.onclick = function () { imprimir(b.getAttribute('data-imprimir')); };
    });
  }

  function actualizarEnlaces() {
    var id = ESTADO.seleccionado || (ESTADO.registros[0] && ESTADO.registros[0].id) || '';
    var extra = id ? '&id=' + encodeURIComponent(id) : '';
    if (el.json) { el.json.href = '/api/formatos/' + codigo + '/exportar?formato=json' + extra; }
    if (el.csv) { el.csv.href = '/api/formatos/' + codigo + '/exportar?formato=csv' + extra; }
    if (el.estado) {
      el.estado.textContent = ESTADO.registros.length + ' registro(s)' +
        (id ? ' · último ' + id : '');
    }
  }

  /* ---------------- Impresión y guardado (servidor) ---------------------- */
  function imprimir(id) {
    var url = '/api/formatos/' + codigo + '/imprimir' + (id ? '?id=' + encodeURIComponent(id) : '');
    var marco = document.createElement('iframe');
    marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    marco.src = url;
    marco.onload = function () {
      try {
        marco.contentWindow.focus();
        marco.contentWindow.print();
      } catch (e) {
        window.open(url, '_blank');
      }
      setTimeout(function () { marco.remove(); }, 60000);
    };
    document.body.appendChild(marco);
  }

  function guardar() {
    var id = ESTADO.seleccionado;
    var url = '/api/formatos/' + codigo + '/exportar?formato=html' + (id ? '&id=' + encodeURIComponent(id) : '');
    var a = document.createElement('a');
    a.href = url;
    a.download = '';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function enviar() {
    if (!el.dialogo) { return; }
    if (el.asunto) {
      el.asunto.value = codigo + ' · ' + ESTADO.meta.nombre +
        (ESTADO.seleccionado ? ' · ' + ESTADO.seleccionado : '');
    }
    if (typeof el.dialogo.showModal === 'function') {
      el.dialogo.showModal();
    } else {
      el.dialogo.setAttribute('open', 'open');
    }
  }

  window.AF = { codigo: codigo, imprimir: function () { imprimir(ESTADO.seleccionado); },
    guardar: guardar, enviar: enviar };

  /* ---------------- Carga y guardado ------------------------------------- */
  function cargar() {
    if (!codigo) {
      aviso('err', 'Formato no indicado en la dirección. Vuelva al <a href="/formatos">catálogo</a>.');
      return;
    }
    Promise.all([
      jsonGet('/api/formatos/' + codigo),
      jsonGet('/api/formatos/' + codigo + '/procesos').catch(function () { return { vinculos: [] }; })
    ]).then(function (datos) {
      ESTADO.meta = datos[0].formato;
      ESTADO.registros = datos[0].registros || [];
      ESTADO.procesos = datos[1].vinculos || [];
      pintarMeta();
      pintarProcesos();
      pintarFormulario();
      pintarRegistros();
      actualizarEnlaces();
    }).catch(function (e) {
      if (String(e.message) === 'sesion') { return; }
      aviso('err', 'No se pudo cargar la interfaz del formato (' + (e.message || e) + ').');
    });
  }

  function recolectar() {
    var datos = {};
    (ESTADO.meta.campos || []).forEach(function (campo) {
      var nodo = document.getElementById('fd-c-' + campo.id);
      if (nodo) { datos[campo.id] = nodo.value; }
    });
    return datos;
  }

  function alGuardar(ev) {
    ev.preventDefault();
    limpiarAviso();
    var datos = recolectar();
    var faltan = (ESTADO.meta.campos || []).filter(function (campo) {
      return campo.obligatorio && String(datos[campo.id] || '').trim() === '';
    });
    if (faltan.length) {
      aviso('err', 'Complete los campos obligatorios: <b>' +
        faltan.map(function (c) { return esc(c.etiqueta); }).join(', ') + '</b>.');
      return;
    }
    fetch('/api/formatos/' + codigo, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    }).then(function (r) {
      return r.json().then(function (d) { return { status: r.status, datos: d }; });
    }).then(function (res) {
      if (res.status === 201 && res.datos.ok) {
        var registro = res.datos.registro || {};
        ESTADO.registros.unshift(registro);
        ESTADO.seleccionado = registro.id || '';
        pintarRegistros();
        actualizarEnlaces();
        aviso('ok', 'Registro <b>' + esc(registro.id || '') +
          '</b> guardado. Ya puede imprimirlo, enviarlo o guardarlo en el PC.');
        el.form.reset();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      var errores = (res.datos && res.datos.errores) || [res.datos.error || 'Error desconocido'];
      aviso('err', 'No se pudo guardar:<ul style="margin:6px 0 0 18px">' +
        errores.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>');
    }).catch(function () {
      aviso('err', 'No se pudo contactar al servidor para guardar el registro.');
    });
  }

  function alConfirmarEnvio() {
    if (!el.dialogo) { return; }
    var destino = (el.destino && el.destino.value || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(destino)) {
      aviso('warn', 'Indique un correo destino válido.');
      return;
    }
    fetch('/api/formatos/' + codigo + '/enviar', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        destino: destino,
        asunto: (el.asunto && el.asunto.value) || '',
        mensaje: (el.mensaje && el.mensaje.value) || '',
        id: ESTADO.seleccionado
      })
    }).then(function (r) { return r.json(); }).then(function (d) {
      el.dialogo.close ? el.dialogo.close() : el.dialogo.removeAttribute('open');
      if (d.enviado) {
        aviso('ok', 'Formato enviado a <b>' + esc(destino) + '</b>.');
        return;
      }
      var asunto = encodeURIComponent(d.asunto || (codigo + ' · ' + ESTADO.meta.nombre));
      var cuerpo = encodeURIComponent(((el.mensaje && el.mensaje.value) || '') +
        '\n\n' + window.location.href);
      aviso('warn', esc(d.mensaje || 'El servidor no pudo enviar el correo.') +
        ' <a href="mailto:' + destino + '?subject=' + asunto + '&body=' + cuerpo +
        '">Abrir correo</a>');
    }).catch(function () {
      aviso('err', 'No se pudo contactar al servidor de envío.');
    });
  }

  if (el.form) { el.form.addEventListener('submit', alGuardar); }
  if (el.confirmar) { el.confirmar.addEventListener('click', alConfirmarEnvio); }
  if (el.cancelar) {
    el.cancelar.addEventListener('click', function () {
      el.dialogo.close ? el.dialogo.close() : el.dialogo.removeAttribute('open');
    });
  }
  cargar();
})();
