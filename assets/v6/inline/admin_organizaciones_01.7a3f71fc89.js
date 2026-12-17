/* V6.1 · ARQ-07: extraído de admin_organizaciones (bloque inline) */

(function () {
  'use strict';
  var API = function (u) { return u; };
  var EDITANDO = null;

  function $(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function vacio(titulo, detalle, accion) {
    return '<div class="uia-vacio"><div class="uia-vacio-icono" aria-hidden="true">◇</div>' +
      '<div class="uia-vacio-titulo">' + esc(titulo) + '</div>' +
      '<div class="uia-vacio-detalle">' + detalle + '</div>' +
      (accion ? '<div class="uia-vacio-acciones">' + accion + '</div>' : '') + '</div>';
  }
  function msg(txt, tipo) {
    var el = $('formMsg');
    el.textContent = txt || '';
    el.className = 'msg ' + (tipo || '') + (txt ? ' show' : '');
  }
  function pedir(url, opciones) {
    return fetch(API(url), Object.assign({headers: {'Content-Type': 'application/json'}}, opciones || {}))
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) { throw new Error(d.mensaje || ('Error ' + r.status)); }
          return d;
        });
      });
  }

  function orgConsulta() {
    try { return (localStorage.getItem('gestion.organizacion.consulta') || '').trim().toUpperCase(); }
    catch (e) { return ''; }
  }

  function pintarVista(orgs) {
    var sel = $('orgVista');
    if (!sel) return;
    var actual = orgConsulta();
    sel.innerHTML = '<option value="">Mi organización</option>' +
      (orgs || []).map(function (o) {
        return '<option value="' + esc(o.codigo) + '">' + esc(o.codigo + ' · ' + (o.nombre || '')) + '</option>';
      }).join('');
    var existe = (orgs || []).some(function (o) { return o.codigo === actual; });
    if (actual && !existe) {
      try { localStorage.removeItem('gestion.organizacion.consulta'); } catch (e) {}
      actual = '';
    }
    sel.value = actual;
  }

  function pintarPrincipal(orgs, principal) {
    var sel = $('orgPrincipal');
    if (!sel) return;
    sel.innerHTML = (orgs || []).map(function (o) {
      return '<option value="' + esc(o.codigo) + '">' + esc(o.codigo + ' · ' + (o.nombre || '')) + '</option>';
    }).join('');
    if (principal) sel.value = principal;
  }

  function pintarEstado(activa) {
    var t = $('swTrack');
    t.classList.toggle('on', !!activa);
    t.setAttribute('aria-checked', activa ? 'true' : 'false');
    $('swTitulo').textContent = activa ? 'Multiorganización activa' : 'Una sola organización';
    $('swDetalle').textContent = activa
      ? 'Cada filial ve y edita solo sus datos. Los catálogos institucionales siguen compartidos.'
      : 'Los datos se comparten entre todas las unidades. Al activarlo, cada filial ve solo lo suyo.';
    var pill = $('estadoPill');
    pill.className = 'pill ' + (activa ? 'on' : 'off');
    pill.textContent = activa ? 'Activa' : 'Inactiva';
    $('avisoEstado').className = 'aviso ' + (activa ? 'ok' : '');
    $('avisoEstado').innerHTML = activa
      ? 'El aislamiento está <strong>encendido</strong>: las consultas y el estado de cada módulo se filtran por la organización de la sesión. Al desactivarlo, los datos vuelven a verse en conjunto sin borrar nada.'
      : 'El aislamiento está <strong>apagado</strong>: todos los usuarios trabajan sobre los mismos datos, como hasta ahora. Puede activarlo cuando defina las filiales y asigne cada usuario a la suya.';
  }

  function fila(o, puedeBorrar) {
    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="cod">' + esc(o.codigo) + '</td>' +
      '<td>' + esc(o.nombre) + '</td>' +
      '<td><span class="pill tipo">' + esc(o.tipo) + '</span></td>' +
      '<td>' + esc(o.padre || '—') + '</td>' +
      '<td style="text-align:right">' + (o.proyectos == null ? '—' : esc(o.proyectos)) + '</td>' +
      '<td style="text-align:right">' + (o.usuarios == null ? '—' : esc(o.usuarios)) + '</td>' +
      '<td><span class="pill ' + (o.activo === false ? 'off' : 'on') + '">' +
        (o.activo === false ? 'Inactiva' : 'Activa') + '</span></td>' +
      '<td></td>';
    var celda = tr.lastChild;
    var b1 = document.createElement('button');
    b1.className = 'btn gris mini'; b1.textContent = 'Editar';
    b1.setAttribute('aria-label', 'Editar organización ' + (o.codigo || ''));
    b1.onclick = function () { abrirForm(o); };
    celda.appendChild(b1);
    if (puedeBorrar) {
      var b2 = document.createElement('button');
      b2.className = 'btn rojo mini'; b2.textContent = 'Eliminar';
      b2.setAttribute('aria-label', 'Eliminar organización ' + (o.codigo || ''));
      b2.style.marginLeft = '6px';
      b2.onclick = function () { borrar(o.codigo); };
      celda.appendChild(b2);
    }
    return tr;
  }

  function cargar() {
    var cuerpo = $('cuerpo');
    cuerpo.setAttribute('aria-busy', 'true');
    pedir('/api/organizaciones').then(function (d) {
      pintarEstado(d.activada);
      cuerpo.innerHTML = '';
      var orgs = d.organizaciones || [];
      pintarVista(orgs);
      pintarPrincipal(orgs, d.principal);
      if (!orgs.length) {
        cuerpo.innerHTML = '<tr><td colspan="8">' + vacio('Sin organizaciones registradas',
          'Cree la primera organización con «Nueva organización». La organización por defecto se crea con el aplicativo.',
          '<button class="btn mini" id="btnNuevaVacio">+ Nueva organización</button>') + '</td></tr>';
        var bv = $('btnNuevaVacio');
        if (bv) { bv.onclick = function () { abrirForm(null); }; }
      } else {
        orgs.forEach(function (o) {
          cuerpo.appendChild(fila(o, o.codigo !== d.defecto));
        });
      }
      var contador = $('orgContador');
      if (contador) { contador.textContent = orgs.length + ' organización(es)'; }
      var padre = $('fPadre');
      padre.innerHTML = '<option value="">— Sin padre —</option>';
      orgs.forEach(function (o) {
        var opt = document.createElement('option');
        opt.value = o.codigo; opt.textContent = o.codigo + ' · ' + o.nombre;
        padre.appendChild(opt);
      });
      cuerpo.setAttribute('aria-busy', 'false');
      if (window.UIA && window.UIA.refiltrar) { window.UIA.refiltrar(); }
    }).catch(function (e) {
      cuerpo.innerHTML = '<tr><td colspan="8">' + vacio('No se pudieron cargar las organizaciones',
        esc(e.message) + ' <button class="btn gris mini" id="btnReintentar">Reintentar</button>') + '</td></tr>';
      var br = $('btnReintentar');
      if (br) { br.onclick = cargar; }
      cuerpo.setAttribute('aria-busy', 'false');
    });
  }

  function abrirForm(o) {
    EDITANDO = o ? o.codigo : null;
    $('cardForm').style.display = '';
    $('formTitulo').textContent = o ? ('Editar ' + o.codigo) : 'Nueva organización';
    $('fCodigo').value = o ? o.codigo : '';
    $('fCodigo').disabled = !!o;
    $('fNombre').value = o ? o.nombre : '';
    $('fTipo').value = o ? (o.tipo || 'filial') : 'filial';
    $('fPadre').value = o ? (o.padre || '') : '';
    $('fMoneda').value = o ? (o.moneda || 'BOB') : 'BOB';
    $('fZona').value = o ? (o.zona_horaria || 'America/La_Paz') : 'America/La_Paz';
    msg('');
    $('cardForm').scrollIntoView({behavior: 'smooth', block: 'center'});
  }

  function guardar() {
    var datos = {
      codigo: $('fCodigo').value.trim().toUpperCase(),
      nombre: $('fNombre').value.trim(),
      tipo: $('fTipo').value,
      padre: $('fPadre').value || null,
      moneda: $('fMoneda').value.trim().toUpperCase(),
      zona_horaria: $('fZona').value.trim()
    };
    if (!datos.codigo || !datos.nombre) { msg('Código y nombre son obligatorios.', 'err'); return; }
    if (datos.moneda && !/^[A-Z]{3}$/.test(datos.moneda)) { msg('La moneda debe ser un código ISO de tres letras (p. ej. BOB).', 'err'); return; }
    var boton = $('btnGuardar');
    if (window.UIA) { window.UIA.marcarCargando(boton, 'Guardando…'); } else { boton.disabled = true; }
    function liberar() { if (window.UIA) { window.UIA.liberarBoton(boton); } else { boton.disabled = false; } }
    var url = EDITANDO ? '/api/organizaciones/' + encodeURIComponent(EDITANDO) : '/api/organizaciones';
    pedir(url, {method: EDITANDO ? 'PATCH' : 'POST', body: JSON.stringify(datos)})
      .then(function () {
        liberar();
        $('cardForm').style.display = 'none';
        cargar();
      })
      .catch(function (e) { liberar(); msg(e.message, 'err'); });
  }

  function borrar(codigo) {
    if (!confirm('¿Eliminar la organización ' + codigo + '? Solo es posible si no tiene datos.')) return;
    pedir('/api/organizaciones/' + encodeURIComponent(codigo), {method: 'DELETE'})
      .then(cargar)
      .catch(function (e) { alert(e.message); });
  }

  function alternar() {
    var activa = $('swTrack').classList.contains('on');
    var nuevo = activa ? '0' : '1';
    if (nuevo === '1' && !confirm('Al activar la multiorganización, cada filial verá solo sus datos. ¿Continuar?')) return;
    pedir('/api/parametros/multiorganizacion', {method: 'PUT', body: JSON.stringify({valor: nuevo})})
      .then(function (d) { pintarEstado(d.activada); cargar(); })
      .catch(function (e) { alert(e.message); });
  }

  var selVista = $('orgVista');
  if (selVista) {
    selVista.onchange = function () {
      var valor = selVista.value || '';
      try {
        if (valor) localStorage.setItem('gestion.organizacion.consulta', valor);
        else localStorage.removeItem('gestion.organizacion.consulta');
      } catch (e) {}
      window.location.reload();
    };
  }
  var guardarPrincipal = $('orgPrincipalGuardar');
  if (guardarPrincipal) {
    guardarPrincipal.onclick = function () {
      var valor = $('orgPrincipal').value || '';
      if (!valor) return;
      pedir('/api/parametros/organizacion_principal', {
        method: 'PUT', body: JSON.stringify({valor: valor})
      }).then(function () {
        window.location.reload();
      }).catch(function (e) { alert(e.message); });
    };
  }
  var limpiarVista = $('orgVistaLimpiar');
  if (limpiarVista) {
    limpiarVista.onclick = function () {
      try { localStorage.removeItem('gestion.organizacion.consulta'); } catch (e) {}
      window.location.reload();
    };
  }
  $('swTrack').onclick = alternar;
  $('swTrack').onkeydown = function (ev) {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(); }
  };
  $('btnNueva').onclick = function () { abrirForm(null); };
  $('btnCancelar').onclick = function () { $('cardForm').style.display = 'none'; };
  $('btnGuardar').onclick = guardar;
  $('btnRefrescar').onclick = cargar;

  cargar();
})();
