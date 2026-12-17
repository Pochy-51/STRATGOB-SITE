/* V6.1 · ARQ-07: extraído de gestion_administracion_cronograma (bloque inline) */

(function () {
  'use strict';
  var API = '/api';
  var E = { tareas: [], sub: null, per: null, col: null, revision: null };

  function el(id) { return document.getElementById(id); }
  function pid() {
    return (window.APP_PROYECTO && APP_PROYECTO.actual && APP_PROYECTO.actual()) || '';
  }
  function q() { var p = pid(); return p ? ('?proyecto=' + encodeURIComponent(p)) : ''; }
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
  function dinero(v) {
    if (window.UX42 && UX42.fmtRD) { try { return UX42.fmtRD(v, 0); } catch (e) {} }
    return 'RD$' + num(v, 0);
  }
  function aviso(txt, tipo) {
    var a = el('ad-aviso');
    a.className = 'aviso show ' + (tipo || 'ok');
    a.textContent = txt;
    clearTimeout(aviso._t);
    aviso._t = setTimeout(function () { a.className = 'aviso'; }, 6000);
  }
  function usuario() {
    try { if (window.APP_PERMISOS && APP_PERMISOS.actual) return APP_PERMISOS.actual().usuario; } catch (e) {}
    return 'Usuario demo';
  }
  function rol() {
    try { if (window.APP_PERMISOS && APP_PERMISOS.actual) return APP_PERMISOS.actual().rol; } catch (e) {}
    return 'admin';
  }
  function kpi(l, v, p) {
    return '<div class="kpi"><div class="l">' + esc(l) + '</div><div class="v">' + esc(v) +
      '</div><div class="p">' + esc(p || '') + '</div></div>';
  }
  function api(url, opciones) {
    return fetch(url, opciones).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, d: d }; });
    });
  }
  function post(url, cuerpo) {
    return api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(cuerpo || {}) });
  }

  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.tabs button').forEach(function (x) { x.classList.remove('on'); });
      document.querySelectorAll('.panel').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      el('p-' + b.getAttribute('data-tab')).classList.add('on');
    });
  });

  /* ---------------- tareas del proyecto ---------------- */
  function cargarTareas() {
    return fetch(API + '/cronograma' + q()).then(function (r) { return r.json(); })
      .then(function (d) {
        E.tareas = (d.tareas || []).filter(function (t) { return t.tipo === 'tarea'; });
        var opciones = E.tareas.map(function (t) {
          return '<option value="' + esc(t.id) + '">' + esc(t.wbs || '') + ' · ' + esc(t.nombre) + '</option>';
        }).join('');
        el('v-tarea').innerHTML = opciones;
      }).catch(function () {});
  }

  /* ---------------- SUBCONTRATOS ---------------- */
  function cargarSub() {
    return fetch(API + '/subcontratos' + q()).then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { aviso(d.error || 'Módulo de subcontratos no disponible.', 'warn'); return; }
        E.sub = d;
        var r = d.resumen || {};
        el('sub-kpis').innerHTML =
          kpi('Subcontratos', num(r.subcontratos), 'En el proyecto') +
          kpi('Contratado', dinero(r.monto_contratado), 'Monto total') +
          kpi('Valorizado', dinero(r.valorizado_bruto), 'Bruto acumulado') +
          kpi('Retenido', dinero(r.retenido), 'Garantía retenida') +
          kpi('Neto pagado', dinero(r.neto_pagado), 'Después de retención y anticipo') +
          kpi('Por valorizar', dinero(r.pendiente_por_valorizar), 'Saldo del contrato');
        el('sub-cuenta').textContent = (d.subcontratos || []).length + ' subcontrato(s)';
        el('sub-tabla').querySelector('tbody').innerHTML = (d.subcontratos || []).length
          ? d.subcontratos.map(function (s) {
              return '<tr><td>' + esc(s.codigo) + '</td><td>' + esc(s.nombre) + '</td>' +
                '<td>' + esc(s.proveedor || '') + '</td>' +
                '<td class="num">' + dinero(s.monto) + '</td>' +
                '<td class="num">' + num(s.retencion_pct, 1) + ' %</td>' +
                '<td class="num">' + num(s.anticipo_pct, 1) + ' %</td>' +
                '<td class="num">' + dinero(s.valorizado || 0) + '</td>' +
                '<td class="num">' + dinero(s.neto_pagado || 0) + '</td>' +
                '<td><button class="btn mini pri" data-valorizar="' + esc(s.id) + '">Valorizar</button> ' +
                '<button class="btn mini peligro" data-sub-borrar="' + esc(s.id) + '">Borrar</button></td></tr>';
            }).join('')
          : '<tr><td colspan="9" class="vacio">Sin subcontratos: crea el primero arriba.</td></tr>';
        var vals = d.valorizaciones || [];
        el('val-tabla').querySelector('tbody').innerHTML = vals.length
          ? vals.map(function (v) {
              return '<tr><td>' + esc(v.numero) + '</td><td>' + esc(v.subcontrato) + '</td>' +
                '<td>' + esc(v.periodo || '') + '</td>' +
                '<td class="num">' + dinero(v.monto_bruto) + '</td>' +
                '<td class="num">' + dinero(v.retencion) + '</td>' +
                '<td class="num">' + dinero(v.amortizacion_anticipo) + '</td>' +
                '<td class="num"><b>' + dinero(v.monto_neto) + '</b></td></tr>';
            }).join('')
          : '<tr><td colspan="7" class="vacio">Sin valorizaciones.</td></tr>';
      }).catch(function () {});
  }

  el('s-crear').addEventListener('click', function () {
    var monto = Number(el('s-monto').value) || 0;
    var datos = {
      proyecto: pid(), codigo: el('s-codigo').value.trim(),
      nombre: el('s-nombre').value.trim(), proveedor: el('s-prov').value.trim(),
      monto: monto, retencion_pct: Number(el('s-ret').value) || 0,
      anticipo_pct: Number(el('s-ant').value) || 0,
      desde: el('s-desde').value || null, hasta: el('s-hasta').value || null,
      partidas: [{ codigo: 'P1', descripcion: el('s-nombre').value.trim() || 'Partida única',
                   unidad: 'glb', cantidad: 1, precio_unitario: monto }]
    };
    if (!datos.nombre) { aviso('Escribe el nombre del subcontrato.', 'err'); return; }
    post(API + '/subcontratos', datos).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo crear.', 'err'); return; }
      aviso('Subcontrato creado.');
      cargarSub();
    });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('button') : null;
    if (!b) return;
    var val = b.getAttribute('data-valorizar');
    var del = b.getAttribute('data-sub-borrar');
    if (val) valorizar(val);
    if (del) {
      if (!confirm('¿Borrar el subcontrato y sus valorizaciones?')) return;
      fetch(API + '/subcontratos/' + encodeURIComponent(del) + q(), { method: 'DELETE' })
        .then(function (r) { return r.json(); }).then(function (d) {
          if (!d.ok) { aviso(d.error || 'No se pudo borrar.', 'err'); return; }
          aviso('Subcontrato eliminado.'); cargarSub();
        });
    }
  });

  function valorizar(subId) {
    var periodos = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
                    '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
    var periodo = prompt('Periodo a valorizar (porcentaje de avance del contrato, 0-100):', '25');
    if (periodo === null) return;
    var pct = Number(periodo);
    if (!isFinite(pct) || pct <= 0) { aviso('Indica un porcentaje válido.', 'err'); return; }
    var s = (E.sub.subcontratos || []).filter(function (x) { return x.id === subId; })[0];
    if (!s) return;
    var cantidad = (s.partidas && s.partidas[0]) ? s.partidas[0].cantidad : 1;
    var ya = (E.sub.valorizaciones || []).filter(function (v) { return v.subcontrato === subId; })
      .reduce(function (a, v) { return a + Number(v.cantidad_actual || 0); }, 0);
    var pedazo = cantidad * pct / 100;
    var acumulado = ya + pedazo;
    if (acumulado > cantidad) { aviso('Con ese porcentaje se supera la cantidad contratada.', 'err'); return; }
    var sel = prompt('Periodo (AAAA-MM):', periodos[new Date().getMonth()]);
    post(API + '/subcontratos/' + encodeURIComponent(subId) + '/valorizar', {
      proyecto: pid(), periodo: sel || periodos[0],
      lineas: [{ partida: (s.partidas && s.partidas[0] ? s.partidas[0].codigo : 'P1'),
                 cantidad_anterior: Number(ya.toFixed(3)),
                 cantidad_actual: Number(acumulado.toFixed(3)) }]
    }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo valorizar.', 'err'); return; }
      var v = r.d.valorizacion || {};
      aviso('Valorización ' + (v.numero || '') + ': neto ' + dinero(v.monto_neto));
      cargarSub();
    });
  }

  /* ---------------- VÍNCULOS ---------------- */
  function cargarVinculos() {
    return fetch(API + '/vinculos' + q()).then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { aviso(d.error || 'No se pudieron cargar los vínculos.', 'err'); return; }
        var r = d.resumen || {};
        var porTipo = r.por_tipo || {};
        el('vin-kpis').innerHTML =
          kpi('Vínculos', num(r.vinculos), 'Con otros módulos') +
          kpi('En ruta crítica', num(r.en_ruta_critica), 'Afectan el plazo') +
          kpi('Con impacto', num(r.con_impacto), 'Plazo, costo o alcance') +
          kpi('Riesgos', num(porTipo.riesgo || 0), 'Vinculados') +
          kpi('Cambios', num(porTipo.cambio || 0), 'RFC vinculados') +
          kpi('Compras', num((porTipo.compra || 0)), 'Entregables');
        el('vin-tabla').querySelector('tbody').innerHTML = (d.filas || []).length
          ? d.filas.map(function (f) {
              var chip = f.critica ? '<span class="chip bad">Sí</span>' : '<span class="chip gris">No</span>';
              return '<tr><td><span class="chip info">' + esc(f.tipo) + '</span></td>' +
                '<td>' + esc(f.referencia) + (f.titulo ? ' · ' + esc(f.titulo) : '') + '</td>' +
                '<td>' + esc(f.tarea_nombre || f.tarea || '—') + '</td>' +
                '<td>' + esc(f.inicio || '') + ' → ' + esc(f.fin || '') + '</td>' +
                '<td><span class="chip ' + (f.impacto === 'informativo' ? 'gris' : 'warn') + '">' +
                esc(f.impacto) + '</span></td><td>' + chip + '</td>' +
                '<td><button class="btn mini peligro" data-vin-borrar="' + esc(f.vinculo) + '">Quitar</button></td></tr>';
            }).join('')
          : '<tr><td colspan="7" class="vacio">Sin vínculos: agrega el primero arriba.</td></tr>';
      }).catch(function () {});
  }

  el('v-crear').addEventListener('click', function () {
    var datos = {
      proyecto: pid(), tipo: el('v-tipo').value, ref: el('v-ref').value.trim(),
      tarea: el('v-tarea').value, impacto: el('v-impacto').value, nota: el('v-nota').value.trim()
    };
    if (!datos.ref) { aviso('Escribe el identificador del elemento.', 'err'); return; }
    post(API + '/vinculos', datos).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo vincular.', 'err'); return; }
      aviso('Vínculo creado.');
      el('v-ref').value = '';
      cargarVinculos();
    });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-vin-borrar]') : null;
    if (!b) return;
    fetch(API + '/vinculos/' + encodeURIComponent(b.getAttribute('data-vin-borrar')) + q(),
          { method: 'DELETE' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo quitar.', 'err'); return; }
      aviso('Vínculo eliminado.'); cargarVinculos();
    });
  });

  /* ---------------- PERMISOS ---------------- */
  function cargarPermisos() {
    return fetch(API + '/permisos' + q()).then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { aviso(d.error || 'No se pudieron cargar los permisos.', 'err'); return; }
        E.per = d;
        var acciones = d.acciones_disponibles || [];
        var campos = d.campos_disponibles || [];
        var roles = d.roles_disponibles || [];
        var html = '<div class="cab">Rol</div>' + acciones.map(function (a) {
          return '<div class="cab">' + esc(a) + '</div>';
        }).join('');
        roles.forEach(function (r) {
          var conf = (d.roles || {})[r] || { acciones: [], campos: [] };
          html += '<div class="rol">' + esc(r) + '</div>' + acciones.map(function (a) {
            var on = (conf.acciones || []).indexOf(a) !== -1;
            var bloqueado = (r === 'admin');
            return '<label><input type="checkbox" data-rol="' + esc(r) + '" data-accion="' + esc(a) + '"' +
              (on ? ' checked' : '') + (bloqueado ? ' disabled' : '') + '></label>';
          }).join('');
        });
        el('per-acciones').innerHTML = html;
        // campos (sólo los 4 más sensibles)
        var sensibles = ['fechas', 'costo', 'recurso', 'avance'];
        var h2 = '<div class="cab">Rol</div>' + sensibles.map(function (c) {
          return '<div class="cab">' + esc(c) + '</div>';
        }).join('');
        roles.forEach(function (r) {
          var conf = (d.roles || {})[r] || { campos: [] };
          h2 += '<div class="rol">' + esc(r) + '</div>' + sensibles.map(function (c) {
            var on = (conf.campos || []).indexOf(c) !== -1;
            return '<label><input type="checkbox" data-rolc="' + esc(r) + '" data-campo="' + esc(c) + '"' +
              (on ? ' checked' : '') + (r === 'admin' ? ' disabled' : '') + '></label>';
          }).join('');
        });
        el('per-campos').innerHTML = h2;
        el('pv-rol').innerHTML = roles.map(function (r) {
          return '<option value="' + esc(r) + '">' + esc(r) + '</option>';
        }).join('');
        el('pv-accion').innerHTML = acciones.map(function (a) {
          return '<option value="' + esc(a) + '">' + esc(a) + '</option>';
        }).join('');
        el('pv-campo').innerHTML = '<option value="">(ninguno)</option>' + campos.map(function (c) {
          return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
        }).join('');
      }).catch(function () {});
  }

  el('per-guardar').addEventListener('click', function () {
    var roles = {};
    document.querySelectorAll('#per-acciones input[data-accion]').forEach(function (inp) {
      var r = inp.getAttribute('data-rol');
      roles[r] = roles[r] || { acciones: [], campos: [] };
      if (inp.checked) roles[r].acciones.push(inp.getAttribute('data-accion'));
    });
    document.querySelectorAll('#per-campos input[data-campo]').forEach(function (inp) {
      var r = inp.getAttribute('data-rolc');
      roles[r] = roles[r] || { acciones: [], campos: [] };
      if (inp.checked) roles[r].campos.push(inp.getAttribute('data-campo'));
    });
    // se completan los campos no mostrados con la matriz actual
    Object.keys(roles).forEach(function (r) {
      var prev = (E.per.roles || {})[r] || { campos: [] };
      var ocultos = (prev.campos || []).filter(function (c) {
        return ['fechas', 'costo', 'recurso', 'avance'].indexOf(c) === -1;
      });
      roles[r].campos = (roles[r].campos || []).concat(ocultos);
    });
    post(API + '/permisos', { proyecto: pid(), roles: roles }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo guardar.', 'err'); return; }
      aviso('Matriz de permisos guardada.');
      cargarPermisos();
    });
  });

  el('per-restablecer').addEventListener('click', function () {
    post(API + '/permisos/restablecer', { proyecto: pid() }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo restablecer.', 'err'); return; }
      aviso('Matriz restablecida a los valores por defecto.');
      cargarPermisos();
    });
  });

  el('pv-probar').addEventListener('click', function () {
    var url = API + '/permisos/verificar?proyecto=' + encodeURIComponent(pid()) +
      '&rol=' + encodeURIComponent(el('pv-rol').value) +
      '&accion=' + encodeURIComponent(el('pv-accion').value);
    var campo = el('pv-campo').value;
    if (campo) url += '&campo=' + encodeURIComponent(campo);
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      el('pv-res').innerHTML = d.permitido
        ? '<span class="chip ok">Permitido</span> ' + esc(d.rol) + ' puede «' + esc(d.accion) +
          '»' + (d.campo ? ' sobre ' + esc(d.campo) : '')
        : '<span class="chip bad">Denegado</span> ' + esc(d.motivo || '');
    }).catch(function () {});
  });

  /* ---------------- COLABORACIÓN ---------------- */
  function cargarColaboracion() {
    return fetch(API + '/colaboracion' + q()).then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { aviso(d.error || 'Módulo de colaboración no disponible.', 'warn'); return; }
        E.col = d;
        E.revision = d.revision;
        el('col-kpis').innerHTML =
          kpi('Revisión', num(d.revision), 'Sube con cada cambio') +
          kpi('Presentes', num((d.presencia || []).length), 'Trabajando ahora') +
          kpi('Comentarios abiertos', num(d.comentarios_abiertos), 'Pendientes de resolver') +
          kpi('Cambios', num((d.cambios || []).length), 'Últimos registrados');
        el('col-presencia').innerHTML = (d.presencia || []).length
          ? d.presencia.map(function (p) {
              return '<span class="p"><b>' + esc(p.usuario) + '</b> · ' + esc(p.rol || '') +
                (p.entidad ? ' · ' + esc(p.entidad) : '') + '</span>';
            }).join('')
          : '<span class="p">Nadie más está trabajando en este proyecto.</span>';
        el('col-cambios').querySelector('tbody').innerHTML = (d.cambios || []).length
          ? d.cambios.map(function (c) {
              return '<tr><td>' + esc(c.rev) + '</td><td>' + esc(c.fecha || '') + '</td>' +
                '<td>' + esc(c.usuario || '') + '</td><td>' + esc(c.entidad || '') + '</td>' +
                '<td>' + esc(c.campo || '') + '</td><td>' + esc(c.antes == null ? '' : c.antes) +
                '</td><td>' + esc(c.despues == null ? '' : c.despues) + '</td></tr>';
            }).join('')
          : '<tr><td colspan="7" class="vacio">Sin cambios registrados.</td></tr>';
        cargarComentarios();
      }).catch(function () {});
  }

  function cargarComentarios() {
    fetch(API + '/colaboracion/comentarios' + q()).then(function (r) { return r.json(); })
      .then(function (d) {
        var lista = d.comentarios || [];
        el('col-comentarios').innerHTML = lista.length ? lista.map(function (c) {
          return '<div class="comentario' + (c.resuelto ? ' resuelto' : '') + '">' +
            '<div class="meta">' + esc(c.autor || '') + ' · ' + esc(c.fecha || '') +
            ' · ' + esc(c.entidad || '') + (c.entidad_id ? ' ' + esc(c.entidad_id) : '') + '</div>' +
            '<div>' + esc(c.texto) + '</div>' +
            (c.resuelto ? '<span class="chip ok">Resuelto</span>'
              : '<button class="btn mini" data-resolver="' + esc(c.id) + '">Resolver</button>') +
            '</div>';
        }).join('') : '<div class="vacio">Sin comentarios.</div>';
      }).catch(function () {});
  }

  el('c-comentar').addEventListener('click', function () {
    var texto = el('c-texto').value.trim();
    if (!texto) { aviso('Escribe un comentario.', 'err'); return; }
    post(API + '/colaboracion/comentarios', {
      proyecto: pid(), entidad: el('c-entidad').value,
      entidad_id: el('c-ref').value.trim() || null, texto: texto, usuario: usuario()
    }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo comentar.', 'err'); return; }
      el('c-texto').value = '';
      aviso('Comentario publicado.');
      cargarColaboracion();
    });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-resolver]') : null;
    if (!b) return;
    post(API + '/colaboracion/comentarios/' + encodeURIComponent(b.getAttribute('data-resolver')) + '/resolver',
         { usuario: usuario() }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo resolver.', 'err'); return; }
      aviso('Comentario resuelto.');
      cargarColaboracion();
    });
  });

  el('col-latido').addEventListener('click', function () {
    post(API + '/colaboracion/latido', { proyecto: pid(), usuario: usuario(), rol: rol() })
      .then(function (r) {
        if (!r.d.ok) { aviso(r.d.error || 'No se pudo registrar la presencia.', 'err'); return; }
        aviso('Presencia registrada.');
        cargarColaboracion();
      });
  });

  el('col-conflicto').addEventListener('click', function () {
    var rev = E.revision;
    if (!rev) { aviso('Primero carga el estado de colaboración.', 'err'); return; }
    post(API + '/colaboracion/confirmar', {
      proyecto: pid(), usuario: 'Otro gestor',
      revision_esperada: rev - 1,
      cambios: [{ entidad: 'tarea', entidad_id: 'T010', campo: 'duracion', antes: 10, despues: 12 }]
    }).then(function (r) {
      if (r.d.conflicto) {
        aviso('Conflicto detectado: revisión esperada ' + r.d.revision_esperada +
              ', actual ' + r.d.revision_actual + '.', 'warn');
      } else if (r.d.ok) {
        aviso('Cambio confirmado. Revisión ' + (r.d.revision || ''));
        cargarColaboracion();
      } else {
        aviso(r.d.error || 'No se pudo confirmar.', 'err');
      }
    });
  });

  /* ---------------- arranque ---------------- */

  /* ---------------- SEGURIDAD (D7) ---------------- */
  function cargarSeguridad() {
    fetch(API + '/seguridad').then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { aviso(d.error || 'No se pudo leer la seguridad.', 'warn'); return; }
      var integ = d.integridad || {};
      el('seg-kpis').innerHTML =
        kpi('Archivos de datos', num(d.archivos), 'En el almacén local') +
        kpi('Respaldos', num((d.respaldos || []).length), 'Copias disponibles') +
        kpi('Eventos auditados', num((d.auditoria || {}).eventos), 'Últimos registrados') +
        kpi('Integridad', integ.ok ? 'Correcta' : 'Revisar', integ.ok ? 'Todos los JSON se leen' : 'Hay archivos dañados');
      el('seg-tabla').querySelector('tbody').innerHTML = (d.respaldos || []).length
        ? d.respaldos.map(function (r) {
            return '<tr><td>' + esc(r.archivo) + '</td><td>' + esc(r.fecha) + '</td>' +
              '<td class="num">' + num(r.tamano_kb, 1) + ' KB</td>' +
              '<td><button class="btn mini" data-restaurar="' + esc(r.archivo) + '">Restaurar</button></td></tr>';
          }).join('')
        : '<tr><td colspan="4" class="vacio">Sin respaldos: crea el primero arriba.</td></tr>';
      el('seg-integridad').textContent = integ.ok
        ? 'Los ' + num(integ.sanos) + ' archivos de datos se leen correctamente.'
        : 'Archivos con problemas: ' + (integ.danados || []).join(', ');
      cargarAuditoria();
    }).catch(function () {});
  }

  function cargarAuditoria() {
    fetch(API + '/seguridad/auditoria').then(function (r) { return r.json(); })
      .then(function (d) {
        var ev = d.eventos || [];
        el('seg-auditoria').querySelector('tbody').innerHTML = ev.length
          ? ev.map(function (e) {
              return '<tr><td>' + esc(e.fecha) + '</td><td>' + esc(e.usuario) + '</td>' +
                '<td>' + esc(e.accion) + '</td><td>' +
                esc(typeof e.detalle === 'string' ? e.detalle : JSON.stringify(e.detalle)) + '</td></tr>';
            }).join('')
          : '<tr><td colspan="4" class="vacio">Sin eventos.</td></tr>';
      }).catch(function () {});
  }

  el('seg-respaldar').addEventListener('click', function () {
    post(API + '/seguridad/respaldo', { etiqueta: 'manual', usuario: usuario() })
      .then(function (r) {
        if (!r.d.ok) { aviso(r.d.error || 'No se pudo respaldar.', 'err'); return; }
        aviso('Respaldo creado: ' + r.d.archivo + ' (' + num(r.d.archivos) + ' archivos).');
        cargarSeguridad();
      });
  });

  el('seg-cifrar').addEventListener('click', function () {
    var texto = el('seg-texto').value;
    var pass = el('seg-pass').value;
    if (!texto || !pass) { aviso('Escribe el texto y la contraseña.', 'err'); return; }
    post(API + '/seguridad/cifrar', { texto: texto, password: pass }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo cifrar.', 'err'); return; }
      el('seg-texto').value = r.d.contenido;
      el('seg-resultado').textContent = 'Contenido cifrado. Pulsa Descifrar para comprobarlo.';
      aviso('Texto cifrado.');
    });
  });

  el('seg-descifrar').addEventListener('click', function () {
    var contenido = el('seg-texto').value;
    var pass = el('seg-pass').value;
    if (!contenido || !pass) { aviso('Escribe el contenido y la contraseña.', 'err'); return; }
    post(API + '/seguridad/cifrar', { contenido: contenido, password: pass }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo descifrar.', 'err'); return; }
      el('seg-texto').value = r.d.texto;
      el('seg-resultado').textContent = 'Descifrado correcto.';
      aviso('Texto descifrado.');
    });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-restaurar]') : null;
    if (!b) return;
    if (!confirm('¿Restaurar este respaldo? Se guardará antes una copia del estado actual.')) return;
    post(API + '/seguridad/restaurar',
         { archivo: b.getAttribute('data-restaurar'), usuario: usuario() }).then(function (r) {
      if (!r.d.ok) { aviso(r.d.error || 'No se pudo restaurar.', 'err'); return; }
      aviso('Respaldo restaurado (' + num(r.d.archivos) + ' archivos).');
      cargarSeguridad();
    });
  });

  function iniciar() {
    cargarTareas();
    cargarSub();
    cargarVinculos();
    cargarPermisos();
    cargarColaboracion();
    cargarSeguridad();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
