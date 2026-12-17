/* ============================================================================
   Catálogo editable de procesos — Plataforma PGE V6.1
   ----------------------------------------------------------------------------
   Consume la API aditiva del catálogo:
     GET    /api/catalogo/procesos?activos=&familia=
     GET    /api/catalogo/procesos/<codigo>
     POST   /api/catalogo/procesos
     PATCH  /api/catalogo/procesos/<codigo>
     POST   /api/catalogo/procesos/<codigo>/activo   {activo, motivo}
     GET    /api/catalogo/procesos/<codigo>/impacto
     GET    /api/catalogo/eventos?ambito=proceso

   Pestaña «Unidades» (misma shell, misma capa de datos):
     GET    /api/catalogo/unidades?activas=
     GET    /api/catalogo/unidades/<codigo>
     POST   /api/catalogo/unidades
     PATCH  /api/catalogo/unidades/<codigo>
     POST   /api/catalogo/unidades/<codigo>/activo   {activo, motivo}
     GET    /api/catalogo/unidades/<codigo>/impacto
     GET    /api/catalogo/eventos?ambito=unidad

   El desplegable «Unidad dueña» del editor de procesos se carga de
   /api/catalogo/unidades?activas=true (solo activas) con respaldo local U01–U08.
   Las respuestas se normalizan de forma defensiva para tolerar alias de campo.

   Sigue el patrón del diseñador de compuertas (assets/compuertas.js):
   fetch con el error del cuerpo, toasts UX42, aviso en línea, modal
   accesible con foco contenido y confirmación con motivo auditado.
   ========================================================================== */
(function () {
  'use strict';

  var API = {
    procesos: '/api/catalogo/procesos',
    eventos: '/api/catalogo/eventos',
    unidades: '/api/catalogo/unidades'
  };

  /*: Familias del catálogo (backend: process_catalog.FAMILIAS_CATALOGO). */
  var FAMILIAS = [
    'Estrategicos',
    'Entrega predictiva',
    'Agiles y digitales',
    'Operacionales',
    'Administracion'
  ];

  /*: Tipos de unidad de la spec; el catálogo abierto admite otros valores. */
  var TIPOS_UNIDAD = ['PLATAFORMA', 'Negocio'];

  /*: Respaldo local de unidades (U01–U08) si el endpoint de unidades falla. */
  var UNIDADES = {
    U01: 'Dirección y Gobierno',
    U02: 'Portafolio y Valor',
    U03: 'Demanda y Valor',
    U04: 'Métodos, Calidad y Conocimiento',
    U05: 'Entrega de Proyectos y Programas',
    U06: 'Datos, Automatización y Agentes',
    U07: 'Cambio, Adopción y Experiencia',
    U08: 'Riesgos, Cumplimiento y Finanzas'
  };

  var estado = {
    procesos: [],
    familias: FAMILIAS.slice(),
    seleccion: null,
    base: null,
    guardando: false,
    cargando: false,
    modal: null,
    foco: null,
    /* pestaña activa y resumen de procesos para la subcabecera */
    pestana: 'procesos',
    resumenProcesos: null,
    modoProcesos: null,
    /* unidades */
    unidades: [],
    unidadesCargadas: false,
    unidadesError: null,
    cargandoUnidades: false,
    fuenteUnidades: null,
    totalesUnidades: null,
    duenoUnidades: [],
    seleccionUnidad: null,
    baseUnidad: null,
    guardandoUnidad: false,
    modalUnidad: null,
    focoUnidad: null,
    tiposUnidad: TIPOS_UNIDAD.slice(),
    historialUnidadesListo: false,
    cargandoHistorialUnidades: false
  };

  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(sel));
  }
  function esc(v) { return window.esc(v); }
  function num(v, defecto) {
    var n = Number(v);
    return isFinite(n) ? n : (defecto == null ? 0 : defecto);
  }
  function toast(msg, tipo, titulo) {
    if (window.UX42 && UX42.toast) {
      UX42.toast(msg, tipo || 'ok', { titulo: titulo || 'Catálogo de procesos' });
    }
  }
  function aviso(texto, tipo, selector) {
    var caja = $(selector || '#cp-aviso');
    if (!caja) return;
    caja.textContent = texto || '';
    caja.className = 'cp-aviso' +
      (tipo === 'error' ? ' error' : (tipo === 'ok' ? ' ok' : (tipo === 'warn' ? ' warn' : ''))) +
      (texto ? '' : ' cp-oculto');
    if (texto) {
      clearTimeout(caja._t);
      caja._t = setTimeout(function () { caja.classList.add('cp-oculto'); }, 7000);
    }
  }
  function avisoUnidad(texto, tipo) {
    aviso(texto, tipo, '#cp-u-aviso');
  }
  function filaVacia(columnas, texto) {
    return '<tr><td colspan="' + num(columnas, 1) +
      '"><div class="cp-vacio">' + esc(texto) + '</div></td></tr>';
  }
  function fechaCorta(valor) {
    var texto = String(valor == null ? '' : valor);
    if (!texto) return '—';
    return texto.replace('T', ' ').slice(0, 19);
  }

  /* fetch con el error del cuerpo (no sólo el código HTTP) */
  function api(ruta, opciones) {
    var o = opciones || {};
    var cabeceras = { 'Accept': 'application/json' };
    var cfg = { method: o.method || 'GET', headers: cabeceras, credentials: 'same-origin' };
    if (o.body !== undefined) {
      cfg.body = typeof o.body === 'string' ? o.body : JSON.stringify(o.body);
      cabeceras['Content-Type'] = 'application/json';
    }
    return fetch(ruta, cfg).then(function (r) {
      return r.text().then(function (texto) {
        var datos = null;
        try { datos = texto ? JSON.parse(texto) : null; } catch (e) { datos = { texto: texto }; }
        if (!r.ok) {
          var err = new Error((datos && (datos.error || datos.mensaje)) ||
            ('No se pudo completar la operación (HTTP ' + r.status + ')'));
          err.status = r.status;
          err.datos = datos;
          throw err;
        }
        return datos;
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Normalización defensiva del contrato                               */
  /* ------------------------------------------------------------------ */
  function normalizarProceso(p) {
    p = p || {};
    return {
      codigo: String(p.codigo || p.id || '').toUpperCase(),
      nombre: p.nombre || '',
      familia: p.familia || '',
      descripcion: p.descripcion || '',
      dueno_unidad: p.dueno_unidad || p.dueno || '',
      agente_100: !!(p.agente_100 === true || p.agente_100 === 1 || p.agente_100 === 'true'),
      sla_dias: p.sla_dias == null ? null : num(p.sla_dias, null),
      orden: p.orden == null ? 0 : num(p.orden, 0),
      activo: !(p.activo === false || p.activo === 0 || p.activo === 'false'),
      administrativo: !!(p.administrativo === true || p.administrativo === 1 || p.administrativo === 'true'),
      version: p.version == null ? null : num(p.version, null),
      actualizado_en: p.actualizado_en || '',
      actualizado_por: p.actualizado_por || ''
    };
  }
  function normalizarEventos(datos) {
    if (Array.isArray(datos)) return datos;
    if (!datos || typeof datos !== 'object') return [];
    var lista = datos.eventos || datos.historial || datos.items || [];
    return Array.isArray(lista) ? lista : [];
  }
  function procesoDesdeRespuesta(datos, respaldo) {
    if (!datos || typeof datos !== 'object') return respaldo || null;
    if (datos.proceso && typeof datos.proceso === 'object') return normalizarProceso(datos.proceso);
    if (datos.codigo) return normalizarProceso(datos);
    return respaldo || null;
  }

  /* ------------------------------------------------------------------ */
  /* Unidades: normalización defensiva (tolera alias del contrato)      */
  /* ------------------------------------------------------------------ */
  function normalizarBooleano(valor, defecto) {
    if (valor === undefined || valor === null || valor === '') return defecto;
    if (valor === false || valor === 0) return false;
    if (valor === true || valor === 1) return true;
    var texto = String(valor).trim().toLowerCase();
    if (texto === 'false' || texto === '0' || texto === 'no' || texto === 'inactiva' ||
      texto === 'inactivo') return false;
    if (texto === 'true' || texto === '1' || texto === 'si' || texto === 'sí' ||
      texto === 'activa' || texto === 'activo') return true;
    return defecto;
  }
  function normalizarProcesosUso(valor) {
    var codigos = [];
    var total = 0;
    function nombreItem(x) {
      if (x == null) return '';
      if (typeof x === 'string' || typeof x === 'number') return String(x);
      return String(x.codigo || x.nombre || x.id || '');
    }
    if (Array.isArray(valor)) {
      codigos = valor.map(nombreItem).filter(function (c) { return !!c; });
      total = codigos.length;
    } else if (typeof valor === 'number' && isFinite(valor)) {
      total = num(valor, 0);
    } else if (valor && typeof valor === 'object') {
      var items = Array.isArray(valor.items) ? valor.items
        : (Array.isArray(valor.codigos) ? valor.codigos : []);
      codigos = items.map(nombreItem).filter(function (c) { return !!c; });
      total = valor.total != null ? num(valor.total, codigos.length) : codigos.length;
    }
    return { codigos: codigos, total: Math.max(total, codigos.length) };
  }
  function normalizarUnidad(u) {
    u = u || {};
    var activo = normalizarBooleano(u.activo, null);
    if (activo === null) activo = normalizarBooleano(u.activa, true);
    var varUso = normalizarProcesosUso(
      u.procesos !== undefined ? u.procesos
        : (u.procesos_que_la_usan !== undefined ? u.procesos_que_la_usan : u.procesos_count));
    if (u.procesos_total != null) {
      varUso.total = Math.max(varUso.total, num(u.procesos_total, 0));
    }
    return {
      codigo: String(u.codigo || u.clave || u.id || '').trim().toUpperCase(),
      nombre: u.nombre || u.titulo || '',
      tipo: u.tipo || u.clase || '',
      titular: u.titular || u.responsable || u.dueno || '',
      alcance: u.alcance || u.descripcion || '',
      direccion: u.direccion || u['dirección'] || '',
      orden: u.orden == null ? 0 : num(u.orden, 0),
      activo: activo,
      version: u.version == null ? null : num(u.version, null),
      actualizado_en: u.actualizado_en || u.actualizado || u.modificado_en || '',
      actualizado_por: u.actualizado_por || u.actor || '',
      procesos: varUso.codigos,
      procesosTotal: varUso.total,
      datos: u.datos && typeof u.datos === 'object' ? u.datos : null
    };
  }
  function listaUnidadesDesde(datos) {
    if (Array.isArray(datos)) return datos;
    if (!datos || typeof datos !== 'object') return [];
    var lista = datos.unidades || datos.items || datos.data || datos.registros || [];
    return Array.isArray(lista) ? lista : [];
  }
  function totalesUnidades(datos, lista) {
    var t = (datos && (datos.totales || datos.resumen || datos.totals)) || {};
    var total = t.total != null ? num(t.total, lista.length)
      : (t.n != null ? num(t.n, lista.length) : lista.length);
    var activas = t.activas != null ? num(t.activas, null) : null;
    var inactivas = t.inactivas != null ? num(t.inactivas, null) : null;
    if (activas === null) {
      activas = lista.filter(function (u) { return u.activo; }).length;
    }
    if (inactivas === null) inactivas = Math.max(0, total - activas);
    if (total < activas + inactivas) total = activas + inactivas;
    return { total: total, activas: activas, inactivas: inactivas };
  }
  function unidadDesdeRespuesta(datos, respaldo) {
    if (!datos || typeof datos !== 'object') return respaldo || null;
    if (datos.unidad && typeof datos.unidad === 'object') return normalizarUnidad(datos.unidad);
    if (datos.registro && typeof datos.registro === 'object' && datos.registro.codigo) {
      return normalizarUnidad(datos.registro);
    }
    if (datos.codigo) return normalizarUnidad(datos);
    return respaldo || null;
  }
  function buscarUnidad(codigo) {
    var buscado = String(codigo || '').trim().toUpperCase();
    for (var i = 0; i < estado.unidades.length; i++) {
      if (estado.unidades[i].codigo === buscado) return estado.unidades[i];
    }
    return null;
  }
  function nombreUnidad(codigo) {
    if (!codigo) return '';
    var u = buscarUnidad(codigo);
    if (u && u.nombre) return u.nombre;
    return UNIDADES[codigo] || '';
  }
  /* Las unidades ofrecidas como dueño son solo las activas; si aún no se ha
     cargado el catálogo, se acepta el respaldo local U01–U08. */
  function unidadPermitida(codigo) {
    if (!codigo) return true;
    var lista = estado.duenoUnidades || [];
    if (lista.length) {
      return lista.some(function (u) { return u.codigo === codigo && u.activo; });
    }
    return !!UNIDADES[codigo];
  }

  /* ------------------------------------------------------------------ */
  /* Carga y pintura del listado                                        */
  /* ------------------------------------------------------------------ */
  function cargarProcesos() {
    if (estado.cargando) return Promise.resolve();
    estado.cargando = true;
    var cuerpo = $('#cp-tabla-body');
    pintarKpis();
    if (cuerpo) {
      cuerpo.innerHTML = '<tr><td colspan="8"><div class="cp-vacio">Cargando procesos…</div></td></tr>';
    }
    return api(API.procesos).then(function (datos) {
      var lista = Array.isArray(datos) ? datos
        : ((datos && (datos.procesos || datos.items)) || []);
      estado.procesos = lista.map(normalizarProceso).filter(function (p) { return !!p.codigo; });
      if (datos && Array.isArray(datos.familias) && datos.familias.length) {
        estado.familias = datos.familias.slice();
      }
      pintarCatalogos();
      pintarKpis();
      pintarTabla();
      pintarCabecera(datos);
      if (estado.seleccion) {
        var guardado = buscarProceso(estado.seleccion);
        if (guardado) seleccionar(guardado.codigo, true);
        else estado.seleccion = null;
      }
    }).catch(function (error) {
      var caja = $('#cp-tabla-body');
      if (caja) {
        caja.innerHTML = '<tr><td colspan="8"><div class="cp-vacio">No se pudo cargar el catálogo: ' +
          esc(error.message || error) + '</div></td></tr>';
      }
      var mensaje = error.status === 404
        ? 'El servicio del catálogo de procesos no está publicado en este servidor (HTTP 404).'
        : mensajeError(error, 'No se pudo cargar el catálogo de procesos');
      aviso(mensaje, 'error');
    }).then(function () {
      estado.cargando = false;
    });
  }

  function cargarHistorial() {
    var cuerpo = $('#cp-historial-body');
    if (!cuerpo) return Promise.resolve();
    cuerpo.innerHTML = '<tr><td colspan="5"><div class="cp-vacio">Cargando historial…</div></td></tr>';
    return api(API.eventos + '?ambito=proceso&limite=20').then(function (datos) {
      var lista = normalizarEventos(datos).slice(0, 20);
      if (!lista.length) {
        cuerpo.innerHTML = '<tr><td colspan="5"><div class="cp-vacio">Sin cambios registrados todavía.</div></td></tr>';
        return;
      }
      cuerpo.innerHTML = lista.map(function (h) {
        var antes = h.antes && typeof h.antes === 'object' ? h.antes : null;
        var despues = h.despues && typeof h.despues === 'object' ? h.despues : null;
        var detalle = '';
        if (antes && despues) {
          var cambios = [];
          ['nombre', 'familia', 'activo', 'agente_100', 'sla_dias', 'orden', 'dueno_unidad']
            .forEach(function (campo) {
              if (antes[campo] !== despues[campo] && cambios.length < 3) {
                cambios.push(campo + ': ' + textoValor(antes[campo]) + ' → ' + textoValor(despues[campo]));
              }
            });
          detalle = cambios.join(' · ');
        }
        return '<tr><td>' + esc(fechaCorta(h.fecha || h.creado_en)) + '</td>'
          + '<td><b>' + esc(h.codigo || h.entidad || '—') + '</b></td>'
          + '<td>' + esc(h.actor || '—') + '</td>'
          + '<td>' + esc(h.accion || h.tipo || '—') + '</td>'
          + '<td>' + esc(h.motivo || detalle || '—') + '</td></tr>';
      }).join('');
    }).catch(function (error) {
      cuerpo.innerHTML = '<tr><td colspan="5"><div class="cp-vacio">No se pudo cargar el historial: ' +
        esc(error.message || error) + '</div></td></tr>';
    });
  }

  function textoValor(v) {
    if (v === true) return 'sí';
    if (v === false) return 'no';
    if (v == null || v === '') return '—';
    return String(v);
  }

  function pintarCabecera(datos) {
    var resumen = (datos && datos.resumen) || {};
    var total = resumen.total != null ? resumen.total : estado.procesos.length;
    var activos = resumen.activos != null ? resumen.activos
      : estado.procesos.filter(function (p) { return p.activo; }).length;
    estado.resumenProcesos = { total: total, activos: activos };
    estado.modoProcesos = (datos && (datos.persistencia || datos.fuente)) || 'servidor';
    actualizarSubcabecera();
  }

  /* La subcabecera y el badge de fuente reflejan la pestaña activa. */
  function actualizarSubcabecera() {
    var sub = $('#cp-sub');
    var modo = $('#cp-modo');
    var fuente;
    if (estado.pestana === 'unidades') {
      var t = estado.totalesUnidades || { total: 0, activas: 0, inactivas: 0 };
      if (sub) {
        if (estado.unidadesError) {
          sub.textContent = 'El catálogo de unidades no está disponible en este servidor; ' +
            'el desplegable «Unidad dueña» usa el respaldo local U01–U08.';
        } else if (!estado.unidadesCargadas) {
          sub.textContent = 'Cargando las unidades de la PLATAFORMA…';
        } else {
          sub.textContent = t.total + ' unidades en el catálogo · ' + t.activas + ' activas · ' +
            t.inactivas + ' inactivas · alta y edición con auditoría de motivo';
        }
      }
      fuente = estado.fuenteUnidades ||
        (estado.unidadesCargadas ? 'servidor' : (estado.unidadesError ? 'no disponible' : '—'));
    } else {
      var r = estado.resumenProcesos;
      if (sub && r) {
        sub.textContent = r.total + ' procesos en el catálogo · ' + r.activos +
          ' activos · ' + (r.total - r.activos) +
          ' inactivos · edición con auditoría de motivo';
      }
      fuente = estado.modoProcesos || 'servidor';
    }
    if (modo) {
      modo.textContent = String(fuente) === 'postgresql' ? 'PostgreSQL' : String(fuente);
    }
  }

  function pintarKpis() {
    var cont = $('#cp-kpis');
    if (!cont) return;
    var lista = estado.procesos;
    var activos = lista.filter(function (p) { return p.activo; }).length;
    var agente = lista.filter(function (p) { return p.agente_100; }).length;
    var admin = lista.filter(function (p) { return p.administrativo; }).length;
    var sinDueno = lista.filter(function (p) { return !p.dueno_unidad; }).length;
    var sinSla = lista.filter(function (p) { return p.sla_dias == null; }).length;
    cont.innerHTML =
      kpi(lista.length, 'Procesos') +
      kpi(activos, 'Activos') +
      kpi(lista.length - activos, 'Inactivos', lista.length - activos > 0) +
      kpi(agente, 'Agente 100 %') +
      kpi(admin, 'Administrativos') +
      kpi(sinDueno + sinSla, 'Sin dueño o SLA', sinDueno + sinSla > 0);
  }
  function kpi(valor, etiqueta, malo) {
    return '<div class="cp-kpi' + (malo ? ' bad' : '') + '"><div class="v">' +
      esc(valor) + '</div><div class="l">' + esc(etiqueta) + '</div></div>';
  }

  function pintarCatalogos() {
    var filtro = $('#cp-familia-filtro');
    if (filtro) {
      var valorFiltro = filtro.value;
      filtro.innerHTML = '<option value="">Todas</option>' + estado.familias.map(function (f) {
        return '<option value="' + esc(f) + '">' + esc(f) + '</option>';
      }).join('');
      filtro.value = valorFiltro;
    }
    var form = $('#cp-familia');
    if (form && form.options.length <= 1) {
      form.innerHTML = '<option value="">Seleccione…</option>' + estado.familias.map(function (f) {
        return '<option value="' + esc(f) + '">' + esc(f) + '</option>';
      }).join('');
    }
    pintarDuenos();
  }

  /* Desplegable «Unidad dueña»: solo unidades activas del catálogo; si el
     endpoint falla o no hay datos, respaldo local U01–U08. */
  function pintarDuenos() {
    var select = $('#cp-dueno');
    if (!select) return;
    var activas = (estado.duenoUnidades || []).slice();
    var origen = 'servidor';
    if (!activas.length) {
      activas = Object.keys(UNIDADES).map(function (codigo) {
        return { codigo: codigo, nombre: UNIDADES[codigo], activo: true };
      });
      origen = 'local';
    }
    var valor = select.value;
    select.innerHTML = '<option value="">Sin asignar…</option>' + activas.map(function (u) {
      return '<option value="' + esc(u.codigo) + '">' +
        esc(u.nombre ? u.codigo + ' · ' + u.nombre : u.codigo) + '</option>';
    }).join('');
    if (valor) {
      var existe = activas.some(function (u) { return u.codigo === valor; });
      if (!existe) {
        select.insertAdjacentHTML('beforeend',
          '<option value="' + esc(valor) + '">' +
          esc(valor + ' · no disponible o inactiva') + '</option>');
      }
      select.value = valor;
    }
    select.setAttribute('data-origen', origen);
    select.setAttribute('aria-label', 'Unidad dueña del proceso: ' +
      (origen === 'servidor' ? 'unidades activas del catálogo' : 'unidades locales U01 a U08'));
    var hint = $('#cp-dueno-hint');
    if (hint) {
      hint.textContent = origen === 'servidor'
        ? 'Unidades activas cargadas del catálogo (' + activas.length + '). Las inactivas no se ofrecen.'
        : 'No se pudo leer el catálogo de unidades: respaldo local U01–U08.';
    }
  }

  /* Fija el valor del desplegable aunque la unidad ya no esté en la lista
     (por ejemplo, inactiva), para no perder el dato del proceso guardado. */
  function fijarSelectDueno(codigo) {
    var select = $('#cp-dueno');
    if (!select) return;
    if (!codigo) { select.value = ''; return; }
    var existe = false;
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value === codigo) { existe = true; break; }
    }
    if (!existe) {
      var etiqueta = nombreUnidad(codigo) || codigo;
      select.insertAdjacentHTML('beforeend', '<option value="' + esc(codigo) + '">' +
        esc(codigo + ' · ' + etiqueta + ' (inactiva)') + '</option>');
    }
    select.value = codigo;
  }

  function pedirUnidades(soloActivas) {
    return api(API.unidades + (soloActivas ? '?activas=true' : ''));
  }

  /* Carga las unidades activas para el desplegable del editor de procesos. */
  function cargarUnidadesDueno() {
    return pedirUnidades(true).then(function (datos) {
      var lista = listaUnidadesDesde(datos).map(normalizarUnidad).filter(function (u) {
        return !!u.codigo && u.activo;
      });
      if (!lista.length) throw new Error('sin unidades activas');
      estado.duenoUnidades = lista;
      pintarDuenos();
      return lista;
    }).catch(function () {
      estado.duenoUnidades = [];
      pintarDuenos();
      return [];
    });
  }

  function procesosFiltrados() {
    var texto = ($('#cp-buscar') ? $('#cp-buscar').value : '').trim().toLowerCase();
    var familia = $('#cp-familia-filtro') ? $('#cp-familia-filtro').value : '';
    var activo = $('#cp-estado-filtro') ? $('#cp-estado-filtro').value : '';
    return estado.procesos.filter(function (p) {
      if (familia && p.familia !== familia) return false;
      if (activo === 'activo' && !p.activo) return false;
      if (activo === 'inactivo' && p.activo) return false;
      if (!texto) return true;
      var bolsa = (p.codigo + ' ' + p.nombre + ' ' + p.familia + ' ' + p.dueno_unidad + ' ' +
        nombreUnidad(p.dueno_unidad) + ' ' + p.descripcion).toLowerCase();
      return bolsa.indexOf(texto) !== -1;
    });
  }

  function pintarTabla() {
    var cuerpo = $('#cp-tabla-body');
    if (!cuerpo) return;
    var lista = procesosFiltrados();
    var conteo = $('#cp-conteo');
    if (conteo) conteo.textContent = lista.length + ' de ' + estado.procesos.length;
    var vacio = $('#cp-vacio');
    if (vacio) vacio.classList.toggle('cp-oculto', lista.length > 0);
    if (!lista.length) {
      cuerpo.innerHTML = '<tr><td colspan="8"><div class="cp-vacio">No hay procesos con los filtros actuales.</div></td></tr>';
      return;
    }
    cuerpo.innerHTML = lista.map(function (p) {
      var seleccionado = estado.seleccion === p.codigo;
      var claseFila = [seleccionado ? 'sel' : '', p.activo ? '' : 'inactivo']
        .filter(function (c) { return !!c; }).join(' ');
      var badgeActivo = p.activo
        ? '<span class="cp-badge ok">Activo</span>'
        : '<span class="cp-badge">Inactivo</span>';
      var extras = '';
      if (p.agente_100) extras += ' <span class="cp-badge info">100 % IA</span>';
      if (p.administrativo) extras += ' <span class="cp-badge warn">Admin</span>';
      return '<tr data-codigo="' + esc(p.codigo) + '"' +
        (claseFila ? ' class="' + claseFila + '"' : '') + '>'
        + '<td><b>' + esc(p.codigo) + '</b></td>'
        + '<td>' + esc(p.nombre) + extras + '</td>'
        + '<td>' + esc(p.familia || '—') + '</td>'
        + '<td>' + esc(p.dueno_unidad ? p.dueno_unidad : '—') + '</td>'
        + '<td class="num">' + esc(p.sla_dias == null ? '—' : p.sla_dias) + '</td>'
        + '<td class="num">' + esc(p.orden) + '</td>'
        + '<td>' + badgeActivo + '</td>'
        + '<td><div class="cp-acciones">'
        + '<button class="cp-btn mini" type="button" data-editar="' + esc(p.codigo) + '">Editar</button>'
        + '<button class="cp-btn mini" type="button" data-impacto="' + esc(p.codigo) + '">Impacto</button>'
        + '<button class="cp-btn mini ' + (p.activo ? 'peligro' : '') + '" type="button" data-activo="' +
        esc(p.codigo) + '">' + (p.activo ? 'Desactivar' : 'Activar') + '</button>'
        + '</div></td></tr>';
    }).join('');
    $$('#cp-tabla-body [data-editar]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var codigo = b.getAttribute('data-editar');
        if (seleccionar(codigo) !== 'cancelado') {
          var campo = $('#cp-nombre');
          if (campo) campo.focus();
        }
      });
    });
    $$('#cp-tabla-body [data-impacto]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        verImpacto(b.getAttribute('data-impacto'));
      });
    });
    $$('#cp-tabla-body [data-activo]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var p = buscarProceso(b.getAttribute('data-activo'));
        if (p) abrirModalActivo(p, !p.activo);
      });
    });
    $$('#cp-tabla-body tr[data-codigo]').forEach(function (fila) {
      fila.addEventListener('click', function () {
        seleccionar(fila.getAttribute('data-codigo'));
      });
    });
  }

  function buscarProceso(codigo) {
    for (var i = 0; i < estado.procesos.length; i++) {
      if (estado.procesos[i].codigo === codigo) return estado.procesos[i];
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Editor lateral                                                     */
  /* ------------------------------------------------------------------ */
  function leerFormulario() {
    return {
      codigo: ($('#cp-codigo').value || '').trim().toUpperCase(),
      nombre: ($('#cp-nombre').value || '').trim(),
      familia: $('#cp-familia').value || '',
      descripcion: ($('#cp-descripcion').value || '').trim(),
      dueno_unidad: $('#cp-dueno').value || '',
      agente_100: $('#cp-agente').checked,
      sla_dias: ($('#cp-sla').value === '' ? null : num($('#cp-sla').value, null)),
      orden: num($('#cp-orden').value, 0),
      administrativo: $('#cp-administrativo').checked
    };
  }

  function pintarSwitchActivo(p) {
    var control = $('#cp-activo');
    if (!control) return;
    var activo = !!(p && p.activo);
    control.checked = activo;
    control.disabled = !p;
    control.setAttribute('aria-label', p
      ? 'Proceso ' + p.codigo + ': ' + (activo ? 'activo' : 'inactivo') + '; cambiar exige motivo'
      : 'Proceso activo (guarde el proceso antes de cambiarlo)');
    var texto = $('#cp-activo-txt');
    if (texto) texto.textContent = p ? (activo ? 'Activo' : 'Inactivo') : 'Sin guardar';
  }

  function llenarFormulario(p) {
    var datos = p || {
      codigo: '', nombre: '', familia: '', descripcion: '', dueno_unidad: '',
      agente_100: false, sla_dias: null, orden: 0, administrativo: false
    };
    $('#cp-codigo').value = datos.codigo || '';
    $('#cp-nombre').value = datos.nombre || '';
    $('#cp-familia').value = datos.familia || '';
    $('#cp-descripcion').value = datos.descripcion || '';
    fijarSelectDueno(datos.dueno_unidad);
    $('#cp-agente').checked = !!datos.agente_100;
    $('#cp-sla').value = datos.sla_dias == null ? '' : datos.sla_dias;
    $('#cp-orden').value = datos.orden == null ? 0 : datos.orden;
    $('#cp-administrativo').checked = !!datos.administrativo;
    pintarSwitchActivo(p);
    estado.base = JSON.stringify(leerFormulario());
    limpiarError();
    actualizarSucio();
  }

  function seleccionar(codigo, silencioso) {
    if (!buscarProceso(codigo)) return null;
    if (!silencioso && formularioSucio()) {
      var continuar = window.confirm(
        'Hay cambios sin guardar en el proceso actual. ¿Descartarlos y abrir ' + codigo + '?');
      if (!continuar) return 'cancelado';
    }
    estado.seleccion = codigo;
    var p = buscarProceso(codigo);
    llenarFormulario(p);
    $('#cp-codigo').readOnly = true;
    $('#cp-titulo-editor').textContent = 'Editar proceso · ' + codigo;
    $('#cp-editor-estado').textContent = p.activo ? 'Activo' : 'Inactivo';
    $('#cp-editor-estado').className = 'cp-badge ' + (p.activo ? 'ok' : '');
    var cancelar = $('#cp-cancelar');
    if (cancelar) cancelar.hidden = false;
    pintarTabla();
    return codigo;
  }

  function ponerAlta() {
    estado.seleccion = null;
    llenarFormulario(null);
    $('#cp-codigo').readOnly = false;
    $('#cp-titulo-editor').textContent = 'Alta de proceso';
    $('#cp-editor-estado').textContent = 'Nuevo';
    $('#cp-editor-estado').className = 'cp-badge';
    var cancelar = $('#cp-cancelar');
    if (cancelar) cancelar.hidden = true;
    pintarTabla();
  }

  function nuevoProceso() {
    if (formularioSucio()) {
      var continuar = window.confirm('Hay cambios sin guardar. ¿Descartarlos y crear un proceso nuevo?');
      if (!continuar) return;
    }
    ponerAlta();
    $('#cp-impacto').innerHTML = '<p class="cp-nota">Guarde el proceso antes de consultar su impacto.</p>';
    $('#cp-impacto-codigo').textContent = '—';
    var campo = $('#cp-codigo');
    if (campo) campo.focus();
  }

  function cancelarEdicion() {
    if (estado.seleccion) {
      var p = buscarProceso(estado.seleccion);
      llenarFormulario(p);
      aviso('Edición cancelada: se restauraron los valores guardados de ' + estado.seleccion + '.', 'warn');
    } else {
      nuevoProceso();
    }
  }

  function formularioSucio() {
    if (!estado.base) return false;
    return JSON.stringify(leerFormulario()) !== estado.base;
  }

  function actualizarSucio() {
    var caja = $('#cp-sin-guardar');
    if (!caja) return;
    var sucio = formularioSucio();
    caja.classList.toggle('cp-oculto', !sucio);
    var guardar = $('#cp-guardar');
    if (guardar) guardar.textContent = estado.seleccion ? 'Guardar cambios' : 'Guardar proceso';
  }

  function limpiarError() {
    var caja = $('#cp-form-error');
    if (caja) caja.textContent = '';
    ['cp-codigo', 'cp-nombre', 'cp-familia', 'cp-sla', 'cp-dueno', 'cp-orden'].forEach(function (id) {
      var el = $('#' + id);
      if (el) el.removeAttribute('aria-invalid');
    });
  }
  function marcarError(id, mensaje) {
    var caja = $('#cp-form-error');
    if (caja) caja.textContent = mensaje;
    var el = $('#' + id);
    if (el) {
      el.setAttribute('aria-invalid', 'true');
      el.focus();
    }
    return false;
  }

  function validar(datos) {
    if (!/^[A-Z]{1,2}\d{2}$/.test(datos.codigo)) {
      return marcarError('cp-codigo', 'El código debe tener 1 o 2 letras y dos dígitos (por ejemplo N14).');
    }
    if (datos.nombre.length < 3 || datos.nombre.length > 160) {
      return marcarError('cp-nombre', 'El nombre debe tener entre 3 y 160 caracteres.');
    }
    if (estado.familias.indexOf(datos.familia) === -1) {
      return marcarError('cp-familia', 'Seleccione una familia del catálogo.');
    }
    if (datos.dueno_unidad && !unidadPermitida(datos.dueno_unidad)) {
      return marcarError('cp-dueno',
        'El dueño debe ser una unidad activa del catálogo; las unidades inactivas no se ofrecen.');
    }
    if (datos.sla_dias != null && (datos.sla_dias < 0 || datos.sla_dias > 90)) {
      return marcarError('cp-sla', 'El SLA debe estar entre 0 y 90 días.');
    }
    if (datos.orden < 0) {
      return marcarError('cp-orden', 'El orden no puede ser negativo.');
    }
    return true;
  }

  function guardar(ev) {
    if (ev) ev.preventDefault();
    if (estado.guardando) return;
    var datos = leerFormulario();
    if (!validar(datos)) return;
    estado.guardando = true;
    var boton = $('#cp-guardar');
    if (boton) { boton.disabled = true; boton.textContent = 'Guardando…'; }
    var editando = !!estado.seleccion;
    var ruta = editando ? (API.procesos + '/' + encodeURIComponent(estado.seleccion)) : API.procesos;
    var payload = {
      codigo: datos.codigo,
      nombre: datos.nombre,
      familia: datos.familia,
      descripcion: datos.descripcion,
      dueno_unidad: datos.dueno_unidad,
      agente_100: datos.agente_100,
      sla_dias: datos.sla_dias,
      orden: datos.orden,
      administrativo: datos.administrativo
    };
    api(ruta, { method: editando ? 'PATCH' : 'POST', body: payload }).then(function (r) {
      var guardado = procesoDesdeRespuesta(r, estado.seleccion ? buscarProceso(estado.seleccion) : null);
      var codigo = (guardado && guardado.codigo) || datos.codigo;
      var mensaje = 'Proceso ' + codigo + (editando ? ' actualizado' : ' creado') + '.';
      toast(mensaje, 'ok');
      aviso(mensaje + ' El cambio queda auditado.', 'ok');
      estado.seleccion = codigo;
      return cargarProcesos().then(function () {
        var p = buscarProceso(codigo);
        if (p) seleccionar(codigo, true);
        return cargarHistorial();
      });
    }).catch(function (error) {
      var mensaje = mensajeError(error, 'No se pudo guardar el proceso');
      var caja = $('#cp-form-error');
      if (caja) caja.textContent = mensaje;
      aviso(mensaje, 'error');
      if (error.status === 409) {
        aviso(mensaje + ' Recargue el catálogo antes de reintentar.', 'error');
      }
    }).then(function () {
      estado.guardando = false;
      if (boton) {
        boton.disabled = false;
        boton.textContent = estado.seleccion ? 'Guardar cambios' : 'Guardar proceso';
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Activar / desactivar con motivo (modal accesible)                  */
  /* ------------------------------------------------------------------ */
  function abrirModalActivo(proceso, activo) {
    var modal = $('#cp-modal-activo');
    if (!modal) return;
    estado.modal = { codigo: proceso.codigo, activo: !!activo };
    estado.foco = document.activeElement;
    $('#cp-modal-titulo').textContent = (activo ? 'Activar' : 'Desactivar') +
      ' el proceso ' + proceso.codigo;
    $('#cp-modal-desc').textContent = activo
      ? 'El proceso ' + proceso.codigo + ' (' + proceso.nombre + ') volverá a ofrecerse en el aplicativo. El cambio exige un motivo auditado.'
      : 'El proceso ' + proceso.codigo + ' (' + proceso.nombre + ') dejará de ofrecerse en las pantallas que lo consumen; conserva su historial. Si tiene solicitudes abiertas, el servidor puede bloquear la desactivación (409).';
    $('#cp-modal-motivo').value = '';
    $('#cp-modal-motivo-error').textContent = '';
    var caja = $('#cp-modal-error');
    caja.textContent = '';
    caja.className = 'cp-aviso error cp-oculto';
    var confirmar = $('#cp-modal-confirmar');
    if (confirmar) {
      confirmar.disabled = false;
      confirmar.textContent = activo ? 'Activar proceso' : 'Desactivar proceso';
    }
    modal.hidden = false;
    $('#cp-modal-motivo').focus();
  }

  function cerrarModalActivo() {
    var modal = $('#cp-modal-activo');
    if (modal) modal.hidden = true;
    estado.modal = null;
    /* El interruptor Activo del editor refleja siempre el estado guardado. */
    pintarSwitchActivo(estado.seleccion ? buscarProceso(estado.seleccion) : null);
    var foco = estado.foco;
    estado.foco = null;
    if (foco && foco.focus) {
      try { foco.focus(); } catch (e) {}
    }
  }

  function confirmarActivo() {
    var mod = estado.modal;
    if (!mod) return;
    var motivo = ($('#cp-modal-motivo').value || '').trim();
    if (motivo.length < 10) {
      $('#cp-modal-motivo-error').textContent =
        'El motivo es obligatorio y debe tener al menos 10 caracteres.';
      $('#cp-modal-motivo').focus();
      return;
    }
    $('#cp-modal-motivo-error').textContent = '';
    var confirmar = $('#cp-modal-confirmar');
    if (confirmar) {
      confirmar.disabled = true;
      confirmar.textContent = 'Guardando…';
    }
    api(API.procesos + '/' + encodeURIComponent(mod.codigo) + '/activo', {
      method: 'POST',
      body: { activo: !!mod.activo, motivo: motivo }
    }).then(function () {
      var mensaje = 'Proceso ' + mod.codigo + (mod.activo ? ' activado' : ' desactivado') + '.';
      toast(mensaje, 'ok');
      aviso(mensaje + ' Cambio auditado con motivo.', 'ok');
      var foco = estado.foco;
      estado.foco = null;
      estado.modal = null;
      $('#cp-modal-activo').hidden = true;
      return cargarProcesos().then(function () {
        if (estado.seleccion === mod.codigo) seleccionar(mod.codigo, true);
        return cargarHistorial();
      }).then(function () {
        pintarSwitchActivo(estado.seleccion ? buscarProceso(estado.seleccion) : null);
        if (foco && foco.focus) { try { foco.focus(); } catch (e) {} }
      });
    }).catch(function (error) {
      var mensaje = mensajeError(error, 'No se pudo cambiar el estado del proceso');
      var caja = $('#cp-modal-error');
      if (caja) {
        caja.textContent = mensaje +
          (error.status === 409 ? ' El proceso tiene solicitudes abiertas: atiéndalas antes de desactivarlo.' : '');
        caja.className = 'cp-aviso error';
      }
      if (confirmar) {
        confirmar.disabled = false;
        confirmar.textContent = mod.activo ? 'Activar proceso' : 'Desactivar proceso';
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Impacto del cambio                                                 */
  /* ------------------------------------------------------------------ */
  function verImpacto(codigo) {
    var p = buscarProceso(codigo || estado.seleccion);
    if (!p) {
      aviso('Seleccione un proceso guardado para consultar su impacto.', 'warn');
      return Promise.resolve();
    }
    var cont = $('#cp-impacto');
    var etiqueta = $('#cp-impacto-codigo');
    if (etiqueta) etiqueta.textContent = p.codigo + ' · ' + p.nombre;
    if (cont) cont.innerHTML = '<p class="cp-nota">Consultando impacto de ' + esc(p.codigo) + '…</p>';
    return api(API.procesos + '/' + encodeURIComponent(p.codigo) + '/impacto').then(function (datos) {
      var d = (datos && (datos.impacto || datos)) || {};
      var solicitudes = d.solicitudes_abiertas != null ? d.solicitudes_abiertas : d.solicitudes;
      var proyectos = d.proyectos != null ? d.proyectos : d.proyectos_vinculados;
      var decisiones = d.decisiones;
      var entregables = d.entregables;
      var compuertas = d.compuertas || d.compuertas_afectadas;
      function lista(v) {
        if (Array.isArray(v)) return v;
        if (v && typeof v === 'object' && Array.isArray(v.items)) return v.items;
        return [];
      }
      function cantidad(v) {
        if (Array.isArray(v)) return v.length;
        if (typeof v === 'number' && isFinite(v)) return v;
        if (v && typeof v === 'object') {
          if (Array.isArray(v.items)) return v.items.length;
          if (typeof v.total === 'number') return v.total;
        }
        return 0;
      }
      function nombre(v) {
        if (v == null) return '';
        if (typeof v === 'string' || typeof v === 'number') return String(v);
        return v.nombre || v.titulo || v.codigo || v.id || v.proyecto || '';
      }
      function bloque(titulo, valor, critico) {
        var items = lista(valor);
        var n = cantidad(valor);
        var chips = items.slice(0, 8).map(function (x) {
          return '<span class="chip">' + esc(nombre(x)) + '</span>';
        }).join('');
        return '<li>' + esc(titulo) + ': <b class="' + (critico && n ? 'malo' : '') + '">' + n + '</b>'
          + (chips ? '<div>' + chips + '</div>' : '') + '</li>';
      }
      var html = '<h3>Impacto de ' + esc(p.codigo) + ' · ' + esc(p.nombre) + '</h3>'
        + '<ul>'
        + bloque('Solicitudes abiertas', solicitudes, true)
        + bloque('Proyectos vinculados', proyectos, false)
        + bloque('Decisiones de compuerta', decisiones, false)
        + bloque('Entregables asociados', entregables, false)
        + bloque('Compuertas afectadas', compuertas, false)
        + '</ul>'
        + '<p class="cp-nota">' + (p.activo
          ? 'Desactivar el proceso dejará de ofrecerlo a las pantallas que lo consumen; la desactivación se bloquea si hay solicitudes abiertas.'
          : 'Al activarlo, el proceso vuelve a ofrecerse a las pantallas que lo consumen.') + '</p>';
      if (cont) cont.innerHTML = html;
      var titulo = $('#cp-titulo-impacto');
      if (titulo) {
        titulo.setAttribute('tabindex', '-1');
        try { titulo.focus(); } catch (e) {}
      }
    }).catch(function (error) {
      if (cont) {
        cont.innerHTML = '<p class="cp-nota">No se pudo consultar el impacto de ' + esc(p.codigo) +
          ': ' + esc(error.message || error) + '.</p>';
      }
      aviso(mensajeError(error, 'No se pudo consultar el impacto'), 'error');
    });
  }

  /* ================================================================== */
  /* Pestaña «Unidades»: pestañas, datos, lista, editor, activación      */
  /* ================================================================== */
  function panelDesdeHash() {
    var bruto = String(location.hash || '').replace(/^#/, '').trim().toLowerCase();
    if (bruto === 'unidades' || bruto === 'unidad') return 'unidades';
    if (bruto === 'procesos' || bruto === 'proceso') return 'procesos';
    try {
      var parametro = (new URLSearchParams(location.search)).get('panel');
      if (parametro && String(parametro).trim().toLowerCase() === 'unidades') return 'unidades';
    } catch (e) { /* navegador sin URLSearchParams: se usa el hash */ }
    return 'procesos';
  }

  /* Cambia de pestaña conservando el estado de la página. La pestaña de
     procesos sigue siendo la primera y por omisión. */
  function activarPestana(panel, opciones) {
    var o = opciones || {};
    var destino = panel === 'unidades' ? 'unidades' : 'procesos';
    estado.pestana = destino;
    $$('.cp-tab').forEach(function (tab) {
      var activa = tab.getAttribute('data-panel') === destino;
      tab.setAttribute('aria-selected', String(activa));
      tab.setAttribute('tabindex', activa ? '0' : '-1');
    });
    var procesos = $('#cp-panel-procesos');
    var unidades = $('#cp-panel-unidades');
    if (procesos) procesos.hidden = destino !== 'procesos';
    if (unidades) unidades.hidden = destino !== 'unidades';
    var nuevo = $('#cp-nuevo');
    if (nuevo) {
      nuevo.textContent = destino === 'unidades' ? '＋ Nueva unidad' : '＋ Nuevo proceso';
    }
    actualizarSubcabecera();
    if (destino === 'unidades') {
      if (!estado.unidadesCargadas && !estado.cargandoUnidades) cargarUnidades();
      if (!estado.historialUnidadesListo && !estado.cargandoHistorialUnidades) {
        cargarHistorialUnidades();
      }
    }
    if (o.escribirHash) {
      var hash = destino === 'unidades' ? '#unidades' : '#procesos';
      if (location.hash !== hash) {
        try { history.replaceState(null, '', hash); } catch (e) { location.hash = hash; }
      }
    }
  }

  function cargarUnidades(opciones) {
    var o = opciones || {};
    if (estado.cargandoUnidades) return Promise.resolve();
    estado.cargandoUnidades = true;
    var cuerpo = $('#cp-u-tabla-body');
    var scroll = $('#cp-u-tabla-scroll');
    if (cuerpo && !estado.unidadesCargadas) {
      cuerpo.innerHTML = filaVacia(7, 'Cargando unidades…');
    }
    if (scroll) scroll.setAttribute('aria-busy', 'true');
    pintarKpisUnidades();
    return api(API.unidades).then(function (datos) {
      var lista = listaUnidadesDesde(datos).map(normalizarUnidad)
        .filter(function (u) { return !!u.codigo; })
        .sort(function (a, b) {
          return (a.orden - b.orden) || String(a.codigo).localeCompare(String(b.codigo));
        });
      estado.unidades = lista;
      estado.unidadesCargadas = true;
      estado.unidadesError = null;
      estado.fuenteUnidades = (datos && (datos.persistencia || datos.fuente)) || 'servidor';
      estado.totalesUnidades = totalesUnidades(datos, lista);
      if (datos && Array.isArray(datos.tipos)) {
        datos.tipos.forEach(function (t) {
          if (t && estado.tiposUnidad.indexOf(t) === -1) estado.tiposUnidad.push(t);
        });
      }
      pintarTiposUnidad();
      pintarKpisUnidades();
      pintarTablaUnidades();
      actualizarSubcabecera();
      if (estado.seleccionUnidad) {
        var actual = buscarUnidad(estado.seleccionUnidad);
        if (actual) {
          if (!formularioUnidadSucio()) llenarFormularioUnidad(actual);
        } else {
          estado.seleccionUnidad = null;
          ponerAltaUnidad();
        }
      }
      if (scroll) scroll.removeAttribute('aria-busy');
      return lista;
    }).catch(function (error) {
      estado.unidades = [];
      estado.unidadesCargadas = false;
      estado.unidadesError = error;
      estado.fuenteUnidades = null;
      estado.totalesUnidades = { total: 0, activas: 0, inactivas: 0 };
      pintarKpisUnidades();
      pintarTablaUnidades();
      actualizarSubcabecera();
      if (scroll) scroll.removeAttribute('aria-busy');
      if (!o.silencioso) {
        avisoUnidad(mensajeErrorUnidad(error, 'No se pudo cargar el catálogo de unidades'), 'error');
      }
      return [];
    }).then(function (resultado) {
      estado.cargandoUnidades = false;
      return resultado;
    });
  }

  function pintarKpisUnidades() {
    var cont = $('#cp-u-kpis');
    if (!cont) return;
    var t = estado.totalesUnidades;
    if (!estado.unidadesCargadas && !estado.unidadesError) {
      cont.innerHTML = kpi('—', 'Unidades') + kpi('—', 'Activas') + kpi('—', 'Inactivas');
      return;
    }
    if (!t) t = { total: 0, activas: 0, inactivas: 0 };
    cont.innerHTML = kpi(t.total, 'Unidades') +
      kpi(t.activas, 'Activas') +
      kpi(t.inactivas, 'Inactivas', t.inactivas > 0);
  }

  function pintarTiposUnidad() {
    var select = $('#cp-u-tipo');
    if (!select) return;
    var valor = select.value;
    var tipos = estado.tiposUnidad.slice();
    estado.unidades.forEach(function (u) {
      if (u.tipo && tipos.indexOf(u.tipo) === -1) tipos.push(u.tipo);
    });
    select.innerHTML = '<option value="">Seleccione…</option>' + tipos.map(function (t) {
      return '<option value="' + esc(t) + '">' + esc(t) + '</option>';
    }).join('');
    if (valor) select.value = valor;
  }

  function unidadesFiltradas() {
    var texto = ($('#cp-u-buscar') ? $('#cp-u-buscar').value : '').trim().toLowerCase();
    var filtro = $('#cp-u-estado-filtro') ? $('#cp-u-estado-filtro').value : '';
    return estado.unidades.filter(function (u) {
      if (filtro === 'activa' && !u.activo) return false;
      if (filtro === 'inactiva' && u.activo) return false;
      if (!texto) return true;
      var bolsa = (u.codigo + ' ' + u.nombre + ' ' + u.tipo + ' ' + u.titular + ' ' +
        u.alcance + ' ' + u.direccion + ' ' + (u.procesos || []).join(' ')).toLowerCase();
      return bolsa.indexOf(texto) !== -1;
    });
  }

  /* Texto corto con los procesos que usan la unidad (máximo tres códigos). */
  function resumenProcesosUso(unidad) {
    var codigos = (unidad && unidad.procesos) || [];
    if (!codigos.length) return '';
    var visibles = codigos.slice(0, 3).join(', ');
    return visibles + (codigos.length > 3 ? '…' : '');
  }

  function pintarTablaUnidades() {
    var cuerpo = $('#cp-u-tabla-body');
    if (!cuerpo) return;
    var conteo = $('#cp-u-conteo');
    if (!estado.unidadesCargadas) {
      if (estado.unidadesError) {
        cuerpo.innerHTML = filaVacia(7, 'No se pudo cargar el catálogo de unidades: ' +
          mensajeErrorUnidad(estado.unidadesError, 'servicio no disponible') + '.');
      } else {
        cuerpo.innerHTML = filaVacia(7, 'Cargando unidades…');
      }
      if (conteo) conteo.textContent = '—';
      return;
    }
    var lista = unidadesFiltradas();
    if (conteo) conteo.textContent = lista.length + ' de ' + estado.unidades.length;
    if (!lista.length) {
      cuerpo.innerHTML = filaVacia(7, estado.unidades.length
        ? 'No hay unidades con los filtros actuales.'
        : 'El catálogo de unidades está vacío.');
      return;
    }
    cuerpo.innerHTML = lista.map(function (u) {
      var seleccionada = estado.seleccionUnidad === u.codigo;
      var clase = [seleccionada ? 'sel' : '', u.activo ? '' : 'inactivo']
        .filter(function (c) { return !!c; }).join(' ');
      var badge = u.activo
        ? '<span class="cp-badge ok">Activa</span>'
        : '<span class="cp-badge">Inactiva</span>';
      var uso;
      if (u.procesosTotal > 0) {
        uso = '<span class="cp-badge info">' + esc(u.procesosTotal) + '</span> ' +
          esc(resumenProcesosUso(u));
      } else {
        uso = '<span class="cp-badge">0</span>';
      }
      return '<tr data-codigo-u="' + esc(u.codigo) + '" tabindex="0"' +
        (clase ? ' class="' + clase + '"' : '') + '>'
        + '<td><b>' + esc(u.codigo) + '</b></td>'
        + '<td>' + esc(u.nombre || '—') + '</td>'
        + '<td>' + esc(u.tipo || '—') + '</td>'
        + '<td>' + esc(u.titular || '—') + '</td>'
        + '<td class="cp-celda-procesos" title="' +
        esc((u.procesos || []).join(', ') || 'Sin procesos asociados') + '">' + uso + '</td>'
        + '<td>' + badge + '</td>'
        + '<td><div class="cp-acciones">'
        + '<button class="cp-btn mini" type="button" data-u-editar="' + esc(u.codigo) +
        '" aria-label="Editar la unidad ' + esc(u.codigo) + '">Editar</button>'
        + '<button class="cp-btn mini" type="button" data-u-impacto="' + esc(u.codigo) +
        '" aria-label="Ver el impacto de la unidad ' + esc(u.codigo) + '">Impacto</button>'
        + '<button class="cp-btn mini ' + (u.activo ? 'peligro' : '') +
        '" type="button" data-u-activo="' + esc(u.codigo) + '">' +
        (u.activo ? 'Desactivar' : 'Activar') + '</button>'
        + '</div></td></tr>';
    }).join('');
    $$('#cp-u-tabla-body [data-u-editar]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (seleccionarUnidad(b.getAttribute('data-u-editar')) !== 'cancelado') {
          var campo = $('#cp-u-nombre');
          if (campo) campo.focus();
        }
      });
    });
    $$('#cp-u-tabla-body [data-u-impacto]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        verImpactoUnidad(b.getAttribute('data-u-impacto'));
      });
    });
    $$('#cp-u-tabla-body [data-u-activo]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var u = buscarUnidad(b.getAttribute('data-u-activo'));
        if (u) abrirModalActivoUnidad(u, !u.activo);
      });
    });
    $$('#cp-u-tabla-body tr[data-codigo-u]').forEach(function (fila) {
      fila.addEventListener('click', function () {
        seleccionarUnidad(fila.getAttribute('data-codigo-u'));
      });
      fila.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        ev.preventDefault();
        seleccionarUnidad(fila.getAttribute('data-codigo-u'));
      });
    });
  }

  /* -------------------------------- Editor lateral de unidades -------- */
  function leerFormularioUnidad() {
    return {
      codigo: ($('#cp-u-codigo').value || '').trim().toUpperCase(),
      nombre: ($('#cp-u-nombre').value || '').trim(),
      tipo: $('#cp-u-tipo').value || '',
      titular: ($('#cp-u-titular').value || '').trim(),
      alcance: ($('#cp-u-alcance').value || '').trim(),
      direccion: ($('#cp-u-direccion').value || '').trim(),
      orden: ($('#cp-u-orden').value === '' ? 0 : num($('#cp-u-orden').value, 0))
    };
  }

  function pintarSwitchActivoUnidad(u) {
    var control = $('#cp-u-activo');
    if (!control) return;
    var activa = !!(u && u.activo);
    control.checked = activa;
    control.disabled = !u;
    control.setAttribute('aria-label', u
      ? 'Unidad ' + u.codigo + ': ' + (activa ? 'activa' : 'inactiva') + '; cambiar exige motivo'
      : 'Unidad activa (guarde la unidad antes de cambiarla)');
    var texto = $('#cp-u-activo-txt');
    if (texto) texto.textContent = u ? (activa ? 'Activa' : 'Inactiva') : 'Sin guardar';
  }

  function llenarFormularioUnidad(u) {
    var datos = u || {
      codigo: '', nombre: '', tipo: '', titular: '', alcance: '',
      direccion: '', orden: 0
    };
    var codigo = $('#cp-u-codigo');
    var nombre = $('#cp-u-nombre');
    var tipo = $('#cp-u-tipo');
    var titular = $('#cp-u-titular');
    var alcance = $('#cp-u-alcance');
    var direccion = $('#cp-u-direccion');
    var orden = $('#cp-u-orden');
    if (codigo) codigo.value = datos.codigo || '';
    if (nombre) nombre.value = datos.nombre || '';
    if (tipo) {
      tipo.value = datos.tipo || '';
      if (tipo.value !== (datos.tipo || '')) {
        tipo.insertAdjacentHTML('beforeend', '<option value="' + esc(datos.tipo || '') + '">' +
          esc(datos.tipo || '') + '</option>');
        tipo.value = datos.tipo || '';
      }
    }
    if (titular) titular.value = datos.titular || '';
    if (alcance) alcance.value = datos.alcance || '';
    if (direccion) direccion.value = datos.direccion || '';
    if (orden) orden.value = datos.orden == null ? 0 : datos.orden;
    pintarSwitchActivoUnidad(u);
    estado.baseUnidad = JSON.stringify(leerFormularioUnidad());
    limpiarErrorUnidad();
    actualizarSucioUnidad();
  }

  function seleccionarUnidad(codigo, silencioso) {
    var u = buscarUnidad(codigo);
    if (!u) return null;
    if (!silencioso && formularioUnidadSucio()) {
      var continuar = window.confirm(
        'Hay cambios sin guardar en la unidad actual. ¿Descartarlos y abrir ' + codigo + '?');
      if (!continuar) return 'cancelado';
    }
    estado.seleccionUnidad = u.codigo;
    llenarFormularioUnidad(u);
    var campo = $('#cp-u-codigo');
    if (campo) campo.readOnly = true;
    var titulo = $('#cp-u-titulo-editor');
    if (titulo) titulo.textContent = 'Editar unidad · ' + u.codigo;
    var badge = $('#cp-u-editor-estado');
    if (badge) {
      badge.textContent = u.activo ? 'Activa' : 'Inactiva';
      badge.className = 'cp-badge ' + (u.activo ? 'ok' : '');
    }
    var cancelar = $('#cp-u-cancelar');
    if (cancelar) cancelar.hidden = false;
    pintarTablaUnidades();
    return u.codigo;
  }

  function ponerAltaUnidad() {
    estado.seleccionUnidad = null;
    llenarFormularioUnidad(null);
    var campo = $('#cp-u-codigo');
    if (campo) campo.readOnly = false;
    var titulo = $('#cp-u-titulo-editor');
    if (titulo) titulo.textContent = 'Alta de unidad';
    var badge = $('#cp-u-editor-estado');
    if (badge) {
      badge.textContent = 'Nueva';
      badge.className = 'cp-badge';
    }
    var cancelar = $('#cp-u-cancelar');
    if (cancelar) cancelar.hidden = true;
    pintarTablaUnidades();
  }

  function nuevaUnidad() {
    if (formularioUnidadSucio()) {
      var continuar = window.confirm(
        'Hay cambios sin guardar. ¿Descartarlos y crear una unidad nueva?');
      if (!continuar) return;
    }
    ponerAltaUnidad();
    var impacto = $('#cp-u-impacto');
    if (impacto) {
      impacto.innerHTML = '<p class="cp-nota">Guarde la unidad antes de consultar su impacto.</p>';
    }
    var etiqueta = $('#cp-u-impacto-codigo');
    if (etiqueta) etiqueta.textContent = '—';
    var campo = $('#cp-u-codigo');
    if (campo) campo.focus();
  }

  function cancelarEdicionUnidad() {
    if (estado.seleccionUnidad) {
      var u = buscarUnidad(estado.seleccionUnidad);
      llenarFormularioUnidad(u);
      avisoUnidad('Edición cancelada: se restauraron los valores guardados de ' +
        estado.seleccionUnidad + '.', 'warn');
    } else {
      nuevaUnidad();
    }
  }

  function formularioUnidadSucio() {
    if (!estado.baseUnidad) return false;
    return JSON.stringify(leerFormularioUnidad()) !== estado.baseUnidad;
  }

  function actualizarSucioUnidad() {
    var caja = $('#cp-u-sin-guardar');
    if (!caja) return;
    caja.classList.toggle('cp-oculto', !formularioUnidadSucio());
    var guardar = $('#cp-u-guardar');
    if (guardar) {
      guardar.textContent = estado.seleccionUnidad ? 'Guardar cambios' : 'Guardar unidad';
    }
  }

  function limpiarErrorUnidad() {
    var caja = $('#cp-u-form-error');
    if (caja) caja.textContent = '';
    ['cp-u-codigo', 'cp-u-nombre', 'cp-u-tipo', 'cp-u-orden', 'cp-u-titular',
      'cp-u-alcance', 'cp-u-direccion'].forEach(function (id) {
      var el = $('#' + id);
      if (el) el.removeAttribute('aria-invalid');
    });
  }

  function marcarErrorUnidad(id, mensaje) {
    var caja = $('#cp-u-form-error');
    if (caja) caja.textContent = mensaje;
    var el = $('#' + id);
    if (el) {
      el.setAttribute('aria-invalid', 'true');
      el.focus();
    }
    return false;
  }

  function validarUnidad(datos) {
    if (!estado.seleccionUnidad && !/^[A-Z][A-Z0-9]{1,7}$/.test(datos.codigo)) {
      return marcarErrorUnidad('cp-u-codigo',
        'El código debe empezar por una letra y tener entre 2 y 8 letras o dígitos (por ejemplo U09).');
    }
    if (datos.nombre.length < 3 || datos.nombre.length > 120) {
      return marcarErrorUnidad('cp-u-nombre', 'El nombre debe tener entre 3 y 120 caracteres.');
    }
    if (!datos.tipo) {
      return marcarErrorUnidad('cp-u-tipo', 'Seleccione el tipo de unidad (PLATAFORMA o Negocio).');
    }
    if (!isFinite(datos.orden) || datos.orden < 0 || Math.floor(datos.orden) !== datos.orden) {
      return marcarErrorUnidad('cp-u-orden', 'El orden debe ser un entero mayor o igual que cero.');
    }
    var nombreBuscado = datos.nombre.toLowerCase();
    if (estado.unidades.some(function (u) {
      return u.codigo !== estado.seleccionUnidad && u.nombre.toLowerCase() === nombreBuscado;
    })) {
      return marcarErrorUnidad('cp-u-nombre', 'Ya existe una unidad con ese nombre.');
    }
    if (!estado.seleccionUnidad && estado.unidades.some(function (u) {
      return u.codigo === datos.codigo;
    })) {
      return marcarErrorUnidad('cp-u-codigo', 'Ya existe una unidad con ese código.');
    }
    return true;
  }

  function guardarUnidad(ev) {
    if (ev) ev.preventDefault();
    if (estado.guardandoUnidad) return;
    var datos = leerFormularioUnidad();
    if (!validarUnidad(datos)) return;
    if (estado.seleccionUnidad && !formularioUnidadSucio()) {
      avisoUnidad('No hay cambios que guardar en la unidad ' + estado.seleccionUnidad + '.', 'warn');
      return;
    }
    estado.guardandoUnidad = true;
    var boton = $('#cp-u-guardar');
    if (boton) { boton.disabled = true; boton.textContent = 'Guardando…'; }
    var editando = !!estado.seleccionUnidad;
    var anterior = editando ? buscarUnidad(estado.seleccionUnidad) : null;
    var ruta = editando
      ? (API.unidades + '/' + encodeURIComponent(estado.seleccionUnidad))
      : API.unidades;
    var payload = {
      codigo: datos.codigo,
      nombre: datos.nombre,
      tipo: datos.tipo,
      titular: datos.titular,
      alcance: datos.alcance,
      direccion: datos.direccion,
      orden: datos.orden
    };
    if (editando && anterior && anterior.version != null) payload.version = anterior.version;
    api(ruta, { method: editando ? 'PATCH' : 'POST', body: payload }).then(function (r) {
      var guardada = unidadDesdeRespuesta(r, anterior);
      var codigo = (guardada && guardada.codigo) || datos.codigo;
      var mensaje = 'Unidad ' + codigo + (editando ? ' actualizada' : ' creada') + '.';
      toast(mensaje, 'ok', 'Catálogo de unidades');
      avisoUnidad(mensaje + ' El cambio queda auditado.', 'ok');
      estado.seleccionUnidad = codigo;
      return cargarUnidades().then(function () {
        if (buscarUnidad(codigo)) seleccionarUnidad(codigo, true);
        return Promise.all([cargarUnidadesDueno(), cargarHistorialUnidades()]);
      });
    }).catch(function (error) {
      var mensaje = mensajeErrorUnidad(error, 'No se pudo guardar la unidad');
      if (error.status === 409) {
        var versionActual = error.datos && error.datos.version_actual;
        mensaje += versionActual != null
          ? ' La unidad cambió a la versión ' + versionActual +
            '; recargue el catálogo antes de reintentar.'
          : ' La unidad fue modificada por otra sesión; recargue el catálogo antes de reintentar.';
      }
      var caja = $('#cp-u-form-error');
      if (caja) caja.textContent = mensaje;
      avisoUnidad(mensaje, 'error');
    }).then(function () {
      estado.guardandoUnidad = false;
      if (boton) {
        boton.disabled = false;
        boton.textContent = estado.seleccionUnidad ? 'Guardar cambios' : 'Guardar unidad';
      }
    });
  }

  /* ---------------------- Activar / desactivar con motivo ------------ */
  function abrirModalActivoUnidad(unidad, activo) {
    var modal = $('#cp-u-modal-activo');
    if (!modal || !unidad) return;
    estado.modalUnidad = { codigo: unidad.codigo, activo: !!activo };
    estado.focoUnidad = document.activeElement;
    var titulo = $('#cp-u-modal-titulo');
    if (titulo) {
      titulo.textContent = (activo ? 'Activar' : 'Desactivar') + ' la unidad ' + unidad.codigo;
    }
    var desc = $('#cp-u-modal-desc');
    if (desc) {
      desc.textContent = activo
        ? 'La unidad ' + unidad.codigo + ' (' + (unidad.nombre || 'sin nombre') +
          ') volverá a ofrecerse en el desplegable «Unidad dueña» de los procesos. ' +
          'El cambio exige un motivo auditado.'
        : 'La unidad ' + unidad.codigo + ' (' + (unidad.nombre || 'sin nombre') +
          ') dejará de ofrecerse como dueña en el editor de procesos y conservará su historial. ' +
          'Si tiene procesos activos o personas asignadas, el servidor bloqueará la baja (409).';
    }
    var motivo = $('#cp-u-modal-motivo');
    if (motivo) motivo.value = '';
    var errorMotivo = $('#cp-u-modal-motivo-error');
    if (errorMotivo) errorMotivo.textContent = '';
    var cajaError = $('#cp-u-modal-error');
    if (cajaError) {
      cajaError.textContent = '';
      cajaError.className = 'cp-aviso error cp-oculto';
    }
    var confirmar = $('#cp-u-modal-confirmar');
    if (confirmar) {
      confirmar.disabled = false;
      confirmar.textContent = activo ? 'Activar unidad' : 'Desactivar unidad';
    }
    modal.hidden = false;
    if (motivo) motivo.focus();
  }

  function cerrarModalActivoUnidad() {
    var modal = $('#cp-u-modal-activo');
    if (modal) modal.hidden = true;
    estado.modalUnidad = null;
    pintarSwitchActivoUnidad(estado.seleccionUnidad
      ? buscarUnidad(estado.seleccionUnidad) : null);
    var foco = estado.focoUnidad;
    estado.focoUnidad = null;
    if (foco && foco.focus) {
      try { foco.focus(); } catch (e) { /* el elemento ya no está en el DOM */ }
    }
  }

  function confirmarActivoUnidad() {
    var mod = estado.modalUnidad;
    if (!mod) return;
    var motivo = ($('#cp-u-modal-motivo').value || '').trim();
    if (motivo.length < 10) {
      var errorMotivo = $('#cp-u-modal-motivo-error');
      if (errorMotivo) {
        errorMotivo.textContent = 'El motivo es obligatorio y debe tener al menos 10 caracteres.';
      }
      var campo = $('#cp-u-modal-motivo');
      if (campo) campo.focus();
      return;
    }
    var errorMotivo2 = $('#cp-u-modal-motivo-error');
    if (errorMotivo2) errorMotivo2.textContent = '';
    var confirmar = $('#cp-u-modal-confirmar');
    if (confirmar) {
      confirmar.disabled = true;
      confirmar.textContent = 'Guardando…';
    }
    api(API.unidades + '/' + encodeURIComponent(mod.codigo) + '/activo', {
      method: 'POST',
      body: { activo: !!mod.activo, motivo: motivo }
    }).then(function () {
      var mensaje = 'Unidad ' + mod.codigo + (mod.activo ? ' activada' : ' desactivada') + '.';
      toast(mensaje, 'ok', 'Catálogo de unidades');
      avisoUnidad(mensaje + ' Cambio auditado con motivo.', 'ok');
      var foco = estado.focoUnidad;
      estado.focoUnidad = null;
      estado.modalUnidad = null;
      var modal = $('#cp-u-modal-activo');
      if (modal) modal.hidden = true;
      /* Si el proceso en edición tenía esa unidad como dueña y queda inactiva,
         se advierte para que el usuario elija otra unidad activa. */
      var duenoActual = $('#cp-dueno') ? $('#cp-dueno').value : '';
      if (!mod.activo && duenoActual === mod.codigo) {
        aviso('La unidad ' + mod.codigo + ' quedó inactiva y es el dueño actual del proceso: ' +
          'seleccione otra unidad activa antes de guardar.', 'warn');
      }
      return cargarUnidades().then(function () {
        if (estado.seleccionUnidad === mod.codigo) {
          seleccionarUnidad(mod.codigo, true);
        }
        return Promise.all([cargarUnidadesDueno(), cargarHistorialUnidades()]);
      }).then(function () {
        pintarSwitchActivoUnidad(estado.seleccionUnidad
          ? buscarUnidad(estado.seleccionUnidad) : null);
        if (foco && foco.focus) { try { foco.focus(); } catch (e) { /* noop */ } }
      });
    }).catch(function (error) {
      var mensaje = mensajeErrorUnidad(error, 'No se pudo cambiar el estado de la unidad');
      var detalle = error.status === 409 ? detalleConflictoUnidad(error) : '';
      var caja = $('#cp-u-modal-error');
      if (caja) {
        caja.textContent = detalle
          ? mensaje + ' ' + detalle
          : mensaje + (error.status === 409
            ? ' La unidad tiene procesos activos o personas asignadas: resuélvalo antes de desactivarla.'
            : '');
        caja.className = 'cp-aviso error';
      }
      if (confirmar) {
        confirmar.disabled = false;
        confirmar.textContent = mod.activo ? 'Activar unidad' : 'Desactivar unidad';
      }
    });
  }

  function detalleConflictoUnidad(error) {
    var datos = (error && error.datos) || {};
    var partes = [];
    function agregar(valor) {
      if (!valor) return;
      if (Array.isArray(valor)) {
        var nombres = valor.map(function (x) {
          if (x == null) return '';
          if (typeof x === 'string' || typeof x === 'number') return String(x);
          return String(x.codigo || x.nombre || x.id || '');
        }).filter(function (x) { return !!x; });
        if (nombres.length) partes.push(nombres.join(', '));
        return;
      }
      if (typeof valor === 'string' || typeof valor === 'number') {
        partes.push(String(valor));
        return;
      }
      if (typeof valor === 'object') {
        if (valor.detalle) { partes.push(String(valor.detalle)); return; }
        if (Array.isArray(valor.items)) { agregar(valor.items); return; }
        if (valor.total != null) partes.push(String(valor.total));
      }
    }
    agregar(datos.detalle);
    agregar(datos.procesos);
    agregar(datos.personas);
    if (datos.error && typeof datos.error === 'string' &&
      datos.error.indexOf(' ') !== -1 && partes.indexOf(datos.error) === -1) {
      partes.unshift(datos.error);
    }
    return partes.join(' · ');
  }

  /* -------------------------------- Historial (unidad) --------------- */
  function cargarHistorialUnidades(recargar) {
    var cuerpo = $('#cp-u-historial-body');
    if (!cuerpo) return Promise.resolve();
    if (estado.cargandoHistorialUnidades) return Promise.resolve();
    estado.cargandoHistorialUnidades = true;
    if (!estado.historialUnidadesListo || recargar) {
      cuerpo.innerHTML = filaVacia(5, 'Cargando historial de unidades…');
    }
    return api(API.eventos + '?ambito=unidad&limite=20').then(function (datos) {
      var lista = normalizarEventos(datos).slice(0, 20);
      estado.historialUnidadesListo = true;
      if (!lista.length) {
        cuerpo.innerHTML = filaVacia(5, 'Sin cambios de unidades registrados todavía.');
        return;
      }
      cuerpo.innerHTML = lista.map(function (h) {
        var detalle = '';
        var antes = h.antes && typeof h.antes === 'object' ? h.antes : null;
        var despues = h.despues && typeof h.despues === 'object' ? h.despues : null;
        if (antes && despues) {
          var cambios = [];
          ['nombre', 'tipo', 'titular', 'alcance', 'direccion', 'orden', 'activo']
            .forEach(function (campo) {
              if (antes[campo] !== despues[campo] && cambios.length < 3) {
                cambios.push(campo + ': ' + textoValor(antes[campo]) + ' → ' +
                  textoValor(despues[campo]));
              }
            });
          detalle = cambios.join(' · ');
        }
        return '<tr><td>' + esc(fechaCorta(h.fecha || h.creado_en)) + '</td>'
          + '<td><b>' + esc(h.codigo || h.unidad || h.entidad || '—') + '</b></td>'
          + '<td>' + esc(h.actor || '—') + '</td>'
          + '<td>' + esc(h.accion || h.tipo || '—') + '</td>'
          + '<td>' + esc(h.motivo || detalle || '—') + '</td></tr>';
      }).join('');
    }).catch(function (error) {
      var mensaje = error.status === 400
        ? 'El historial de unidades todavía no está publicado en este servidor (HTTP 400).'
        : mensajeErrorUnidad(error, 'No se pudo cargar el historial de unidades');
      cuerpo.innerHTML = filaVacia(5, mensaje);
    }).then(function () {
      estado.cargandoHistorialUnidades = false;
    });
  }

  /* -------------------------------- Impacto (unidad) ----------------- */
  function listaImpacto(valor) {
    if (Array.isArray(valor)) return valor;
    if (valor && typeof valor === 'object') {
      if (Array.isArray(valor.items)) return valor.items;
      if (Array.isArray(valor.lista)) return valor.lista;
    }
    return [];
  }
  function cantidadImpacto(valor) {
    if (Array.isArray(valor)) return valor.length;
    if (typeof valor === 'number' && isFinite(valor)) return valor;
    if (valor && typeof valor === 'object') {
      if (Array.isArray(valor.items)) return valor.items.length;
      if (typeof valor.total === 'number') return valor.total;
    }
    return 0;
  }
  function nombreImpacto(valor) {
    if (valor == null) return '';
    if (typeof valor === 'string' || typeof valor === 'number') return String(valor);
    return valor.codigo || valor.nombre || valor.titulo || valor.id || '';
  }

  function verImpactoUnidad(codigo) {
    var u = buscarUnidad(codigo || estado.seleccionUnidad);
    if (!u) {
      avisoUnidad('Seleccione una unidad guardada para consultar su impacto.', 'warn');
      return Promise.resolve();
    }
    var cont = $('#cp-u-impacto');
    var etiqueta = $('#cp-u-impacto-codigo');
    if (etiqueta) etiqueta.textContent = u.codigo + ' · ' + u.nombre;
    if (cont) {
      cont.innerHTML = '<p class="cp-nota">Consultando impacto de ' + esc(u.codigo) + '…</p>';
    }
    return api(API.unidades + '/' + encodeURIComponent(u.codigo) + '/impacto')
      .then(function (datos) {
        var d = (datos && (datos.impacto || datos)) || {};
        var procesos = listaImpacto((datos && datos.procesos) || d.procesos ||
          d.procesos_que_la_usan || d.procesos_activos);
        var personas = cantidadImpacto(datos && datos.personas !== undefined
          ? datos.personas
          : (d.personas !== undefined ? d.personas : d.personas_asignadas));
        var proyectos = listaImpacto((datos && datos.proyectos) || d.proyectos ||
          d.proyectos_vinculados);
        var chipsProcesos = procesos.slice(0, 8).map(function (x) {
          return '<span class="chip">' + esc(nombreImpacto(x)) + '</span>';
        }).join('');
        var chipsProyectos = proyectos.slice(0, 8).map(function (x) {
          return '<span class="chip">' + esc(nombreImpacto(x)) + '</span>';
        }).join('');
        var html = '<h3>Impacto de ' + esc(u.codigo) + ' · ' + esc(u.nombre || '') + '</h3>'
          + '<ul>'
          + '<li>Procesos que la usan: <b class="' + (procesos.length ? 'malo' : '') + '">' +
          procesos.length + '</b>' + (chipsProcesos ? '<div>' + chipsProcesos + '</div>' : '') + '</li>'
          + '<li>Personas asignadas: <b class="' + (personas ? 'malo' : '') + '">' +
          personas + '</b></li>'
          + '<li>Proyectos vinculados: <b>' + proyectos.length + '</b>' +
          (chipsProyectos ? '<div>' + chipsProyectos + '</div>' : '') + '</li>'
          + '</ul>'
          + '<p class="cp-nota">' + (u.activo
            ? 'Desactivar la unidad la retira del desplegable «Unidad dueña» de los procesos; ' +
              'la baja se bloquea si tiene procesos activos o personas asignadas.'
            : 'Al activarla, la unidad vuelve a ofrecerse como dueña en el editor de procesos.') + '</p>';
        if (cont) cont.innerHTML = html;
        var titulo = $('#cp-u-titulo-impacto');
        if (titulo) {
          titulo.setAttribute('tabindex', '-1');
          try { titulo.focus(); } catch (e) { /* noop */ }
        }
      }).catch(function (error) {
        if (cont) {
          cont.innerHTML = '<p class="cp-nota">No se pudo consultar el impacto de ' +
            esc(u.codigo) + ': ' + esc(mensajeErrorUnidad(error, 'servicio no disponible')) + '.</p>';
        }
        avisoUnidad(mensajeErrorUnidad(error, 'No se pudo consultar el impacto de la unidad'), 'error');
      });
  }

  function mensajeErrorUnidad(error, respaldo) {
    var status = error && error.status;
    if (status === 403) {
      return 'Su perfil no tiene permiso para administrar las unidades del catálogo ' +
        '(sección v52_catalogo_unidades).';
    }
    if (status === 401) return 'La sesión no es válida. Inicie sesión de nuevo.';
    if (status === 404) {
      return 'El servicio de unidades no está publicado en este servidor.';
    }
    return (error && error.message) || respaldo || 'No se pudo completar la operación.';
  }

  /* ------------------------------------------------------------------ */
  /* Errores legibles por código HTTP                                    */
  /* ------------------------------------------------------------------ */
  function mensajeError(error, respaldo) {
    var status = error && error.status;
    if (status === 403) return 'Su perfil no tiene permiso para administrar el catálogo de procesos.';
    if (status === 401) return 'La sesión no es válida. Inicie sesión de nuevo.';
    if (status === 404) return 'El proceso no existe o fue eliminado.';
    return (error && error.message) || respaldo || 'No se pudo completar la operación.';
  }

  /* ------------------------------------------------------------------ */
  /* Eventos                                                            */
  /* ------------------------------------------------------------------ */
  function conectarEventos() {
    var form = $('#cp-form');
    if (form) form.addEventListener('submit', guardar);
    var nuevo = $('#cp-nuevo');
    if (nuevo) nuevo.addEventListener('click', function () {
      if (estado.pestana === 'unidades') nuevaUnidad();
      else nuevoProceso();
    });
    /* Pestañas Procesos | Unidades (foco y teclado, estado de página intacto). */
    $$('.cp-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        activarPestana(tab.getAttribute('data-panel'), { escribirHash: true });
      });
      tab.addEventListener('keydown', function (ev) {
        var tabs = $$('.cp-tab');
        var indice = tabs.indexOf(tab);
        var destino = null;
        if (ev.key === 'ArrowRight') destino = tabs[(indice + 1) % tabs.length];
        else if (ev.key === 'ArrowLeft') destino = tabs[(indice - 1 + tabs.length) % tabs.length];
        else if (ev.key === 'Home') destino = tabs[0];
        else if (ev.key === 'End') destino = tabs[tabs.length - 1];
        if (!destino) return;
        ev.preventDefault();
        activarPestana(destino.getAttribute('data-panel'), { escribirHash: true });
        destino.focus();
      });
    });
    window.addEventListener('hashchange', function () {
      var panel = panelDesdeHash();
      if (panel !== estado.pestana) {
        activarPestana(panel, { escribirHash: false });
      }
    });
    var cancelar = $('#cp-cancelar');
    if (cancelar) cancelar.addEventListener('click', cancelarEdicion);
    var descartar = $('#cp-descartar');
    if (descartar) descartar.addEventListener('click', function () {
      if (estado.seleccion) {
        llenarFormulario(buscarProceso(estado.seleccion));
        aviso('Cambios descartados: se restauraron los valores guardados.', 'warn');
      } else {
        llenarFormulario(null);
        aviso('Formulario de alta vaciado.', 'warn');
      }
    });
    var ver = $('#cp-ver-impacto');
    if (ver) ver.addEventListener('click', function () {
      if (!estado.seleccion) {
        aviso('Guarde el proceso antes de consultar su impacto.', 'warn');
        return;
      }
      verImpacto(estado.seleccion);
    });
    /* Switch Activo del editor: siempre abre el modal con motivo auditado. */
    var switchActivo = $('#cp-activo');
    if (switchActivo) {
      switchActivo.addEventListener('change', function () {
        var p = estado.seleccion ? buscarProceso(estado.seleccion) : null;
        if (!p) {
          pintarSwitchActivo(null);
          aviso('Guarde el proceso antes de cambiar su estado.', 'warn');
          return;
        }
        abrirModalActivo(p, switchActivo.checked);
      });
    }
    var refrescar = $('#cp-refresh');
    if (refrescar) refrescar.addEventListener('click', function () {
      var tareas = [cargarProcesos(), cargarHistorial(), cargarUnidadesDueno()];
      if (estado.pestana === 'unidades' || estado.unidadesCargadas) {
        tareas.push(cargarUnidades());
        tareas.push(cargarHistorialUnidades(true));
      }
      Promise.all(tareas).then(function () {
        toast('Catálogo actualizado.', 'info');
      });
    });
    var hist = $('#cp-historial-refresh');
    if (hist) hist.addEventListener('click', function () {
      cargarHistorial().then(function () { toast('Historial actualizado.', 'info'); });
    });
    ['#cp-buscar', '#cp-familia-filtro', '#cp-estado-filtro'].forEach(function (sel) {
      var el = $(sel);
      if (!el) return;
      el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', function () {
        clearTimeout(el._t);
        el._t = setTimeout(pintarTabla, 140);
      });
    });
    /* Aviso de cambios sin guardar: estado vivo y salida de la página. */
    ['#cp-form input', '#cp-form select', '#cp-form textarea'].forEach(function (sel) {
      $$(sel).forEach(function (el) {
        el.addEventListener('input', actualizarSucio);
        el.addEventListener('change', actualizarSucio);
      });
    });
    var codigo = $('#cp-codigo');
    if (codigo) {
      codigo.addEventListener('input', function () {
        var pos = codigo.selectionStart;
        codigo.value = codigo.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
        try { codigo.setSelectionRange(pos, pos); } catch (e) {}
        actualizarSucio();
      });
    }
    window.addEventListener('beforeunload', function (ev) {
      if (!formularioSucio() && !formularioUnidadSucio()) return undefined;
      ev.preventDefault();
      ev.returnValue = 'Hay cambios sin guardar en el catálogo.';
      return ev.returnValue;
    });

    /* Escape cierra el modal activo abierto, tenga el foco donde tenga. */
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var modalUnidadAbierto = $('#cp-u-modal-activo');
      if (modalUnidadAbierto && !modalUnidadAbierto.hidden) {
        ev.preventDefault();
        cerrarModalActivoUnidad();
        return;
      }
      var modalProcesoAbierto = $('#cp-modal-activo');
      if (modalProcesoAbierto && !modalProcesoAbierto.hidden) {
        ev.preventDefault();
        cerrarModalActivo();
      }
    });

    /* ------------------- Pestaña Unidades: eventos del editor --------- */
    var formUnidad = $('#cp-u-form');
    if (formUnidad) formUnidad.addEventListener('submit', guardarUnidad);
    var cancelarUnidad = $('#cp-u-cancelar');
    if (cancelarUnidad) cancelarUnidad.addEventListener('click', cancelarEdicionUnidad);
    var descartarUnidad = $('#cp-u-descartar');
    if (descartarUnidad) descartarUnidad.addEventListener('click', function () {
      if (estado.seleccionUnidad) {
        llenarFormularioUnidad(buscarUnidad(estado.seleccionUnidad));
        avisoUnidad('Cambios descartados: se restauraron los valores guardados.', 'warn');
      } else {
        llenarFormularioUnidad(null);
        avisoUnidad('Formulario de alta vaciado.', 'warn');
      }
    });
    var verImpactoUnidadBtn = $('#cp-u-ver-impacto');
    if (verImpactoUnidadBtn) verImpactoUnidadBtn.addEventListener('click', function () {
      if (!estado.seleccionUnidad) {
        avisoUnidad('Guarde la unidad antes de consultar su impacto.', 'warn');
        return;
      }
      verImpactoUnidad(estado.seleccionUnidad);
    });
    var switchUnidad = $('#cp-u-activo');
    if (switchUnidad) switchUnidad.addEventListener('change', function () {
      var u = estado.seleccionUnidad ? buscarUnidad(estado.seleccionUnidad) : null;
      if (!u) {
        pintarSwitchActivoUnidad(null);
        avisoUnidad('Guarde la unidad antes de cambiar su estado.', 'warn');
        return;
      }
      abrirModalActivoUnidad(u, switchUnidad.checked);
    });
    var histUnidad = $('#cp-u-historial-refresh');
    if (histUnidad) histUnidad.addEventListener('click', function () {
      cargarHistorialUnidades(true).then(function () {
        toast('Historial de unidades actualizado.', 'info', 'Catálogo de unidades');
      });
    });
    ['#cp-u-buscar', '#cp-u-estado-filtro'].forEach(function (sel) {
      var el = $(sel);
      if (!el) return;
      el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', function () {
        clearTimeout(el._t);
        el._t = setTimeout(pintarTablaUnidades, 140);
      });
    });
    ['#cp-u-form input', '#cp-u-form select', '#cp-u-form textarea'].forEach(function (sel) {
      $$(sel).forEach(function (el) {
        el.addEventListener('input', actualizarSucioUnidad);
        el.addEventListener('change', actualizarSucioUnidad);
      });
    });
    var codigoUnidad = $('#cp-u-codigo');
    if (codigoUnidad) {
      codigoUnidad.addEventListener('input', function () {
        if (codigoUnidad.readOnly) return;
        var pos = codigoUnidad.selectionStart;
        codigoUnidad.value = codigoUnidad.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
        try { codigoUnidad.setSelectionRange(pos, pos); } catch (e) { /* noop */ }
        actualizarSucioUnidad();
      });
    }
    var modalUnidad = $('#cp-u-modal-activo');
    if (modalUnidad) {
      modalUnidad.addEventListener('click', function (ev) {
        if (ev.target === modalUnidad) cerrarModalActivoUnidad();
      });
      modalUnidad.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          cerrarModalActivoUnidad();
          return;
        }
        if (ev.key !== 'Tab') return;
        var enfocables = $$(
          'button:not([hidden]):not([disabled]), textarea:not([hidden]):not([disabled]), ' +
          'input:not([hidden]):not([disabled]), select:not([hidden]):not([disabled]), a[href]',
          modalUnidad);
        if (!enfocables.length) return;
        var primero = enfocables[0];
        var ultimo = enfocables[enfocables.length - 1];
        if (ev.shiftKey && document.activeElement === primero) {
          ev.preventDefault();
          ultimo.focus();
        } else if (!ev.shiftKey && document.activeElement === ultimo) {
          ev.preventDefault();
          primero.focus();
        }
      });
    }
    var cancelarModalUnidad = $('#cp-u-modal-cancelar');
    if (cancelarModalUnidad) cancelarModalUnidad.addEventListener('click', cerrarModalActivoUnidad);
    var confirmarModalUnidad = $('#cp-u-modal-confirmar');
    if (confirmarModalUnidad) confirmarModalUnidad.addEventListener('click', confirmarActivoUnidad);
    var modal = $('#cp-modal-activo');
    if (modal) {
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) cerrarModalActivo();
      });
      modal.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          cerrarModalActivo();
          return;
        }
        if (ev.key !== 'Tab') return;
        var enfocables = $$('button:not([hidden]):not([disabled]), textarea:not([hidden]):not([disabled]), input:not([hidden]):not([disabled]), select:not([hidden]):not([disabled]), a[href]', modal);
        if (!enfocables.length) return;
        var primero = enfocables[0];
        var ultimo = enfocables[enfocables.length - 1];
        if (ev.shiftKey && document.activeElement === primero) {
          ev.preventDefault();
          ultimo.focus();
        } else if (!ev.shiftKey && document.activeElement === ultimo) {
          ev.preventDefault();
          primero.focus();
        }
      });
    }
    var cancelarModal = $('#cp-modal-cancelar');
    if (cancelarModal) cancelarModal.addEventListener('click', cerrarModalActivo);
    var confirmarModal = $('#cp-modal-confirmar');
    if (confirmarModal) confirmarModal.addEventListener('click', confirmarActivo);
  }

  /* ------------------------------------------------------------------ */
  /* Arranque                                                           */
  /* ------------------------------------------------------------------ */
  function arrancar() {
    conectarEventos();
    pintarCatalogos();
    ponerAlta();
    ponerAltaUnidad();
    pintarKpisUnidades();
    activarPestana(panelDesdeHash(), { escribirHash: false });
    cargarProcesos();
    cargarHistorial();
    cargarUnidadesDueno();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }
})();
