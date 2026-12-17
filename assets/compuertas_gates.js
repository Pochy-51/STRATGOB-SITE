/* ============================================================================
   compuertas_gates.js — Tira de compuertas (componente compartido) · V6.1
   ----------------------------------------------------------------------------
   Reproduce la tira de pasos del diseñador de compuertas
   (`gestion/compuertas.html` + `assets/compuertas.js`) para que la página de
   estrategia pinte sus compuertas C0–C6 con exactamente el mismo componente
   que las de proyecto G0–G6.

   API mínima (global `window.APP_GATES`):
     · APP_GATES.pintar(contenedor, etapas, opciones)
         contenedor: elemento o id donde se dibuja la tira.
         etapas:     array normalizado (ver desdeProyecto / desdeEstrategia)
                     o array con la forma cruda de cualquiera de las dos APIs.
         opciones:   {mostrarEstado, accion, onSeleccionar, etiqueta,
                      vacio, claseEstado}
       Devuelve el array de tarjetas `.a4-paso` dibujadas.
     · APP_GATES.estado(etapa)
         Normaliza el estado de una compuerta:
         {clave, etiqueta, clase, exigible, sinExigir}.
     · APP_GATES.desdeProyecto(pasos)   · adapta /api/compuertas/diseno
     · APP_GATES.desdeEstrategia(compuertas) · adapta /api/estrategia/compuertas
     · APP_GATES.hueco(contenedor, texto)  estado vacío del componente
     · APP_GATES.fallo(contenedor, texto)  estado de error del componente

   Sin dependencias. No toca lógica de negocio ni endpoints. El marcado y las
   clases son los del diseñador (`.a4-flujo`, `.a4-paso`, `.cod`, `.nom`,
   `.meta`, `.a4-badge`, `.a4-flecha`); la paleta de estado son las clases
   `.b-ok/.b-warn/.b-bad/.b-info/.b-gris` que ya usa el diseñador.
   ========================================================================== */
(function (window, document) {
  'use strict';
  if (window.APP_GATES) return;

  /* Estados de gestion_app.estrategia_compuerta.estado con el chip del diseñador.
     La paleta no se inventa: es la misma que usa compuertas.js (`b-*`). */
  var ESTADOS = {
    pendiente: { etiqueta: 'Pendiente', clase: 'b-gris' },
    en_curso: { etiqueta: 'En curso', clase: 'b-warn' },
    cumplida: { etiqueta: 'Cumplida', clase: 'b-ok' },
    no_cumplida: { etiqueta: 'No cumplida', clase: 'b-bad' },
    reprogramada: { etiqueta: 'Reprogramada', clase: 'b-info' },
    /* Estados del ciclo de gobernanza, por si el componente se reutiliza. */
    completada: { etiqueta: 'Completada', clase: 'b-ok' },
    actual: { etiqueta: 'Compuerta actual', clase: 'b-warn' },
    no_exigible: { etiqueta: 'No exigible', clase: 'b-gris' }
  };

  /* Tipos del catálogo gestion_cfg.compuerta.tipo (ámbito estrategia). */
  var TIPOS = {
    construccion: { etiqueta: 'Construcción', clase: 'b-info' },
    control: { etiqueta: 'Control', clase: 'b-warn' },
    cambio: { etiqueta: 'Cambio', clase: 'b-bad' },
    cierre: { etiqueta: 'Cierre', clase: 'b-ok' }
  };

  function esc(v) { return window.esc(v); }

  function texto(v) {
    return v == null ? '' : String(v).trim();
  }

  function claveEstado(valor) {
    return texto(valor).toLowerCase().replace(/-/g, '_');
  }

  /* Fecha ISO (AAAA-MM-DD o ISO completo) a dd/mm/aaaa; si no se puede, el
     texto tal cual. Devuelve '—' cuando falta el dato. */
  function fechaCorta(valor) {
    var t = texto(valor);
    if (!t) return '—';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
    if (!m) return t;
    return m[3] + '/' + m[2] + '/' + m[1];
  }

  function tipoInfo(tipo) {
    var clave = claveEstado(tipo);
    return TIPOS[clave] || { etiqueta: texto(tipo) || '—', clase: 'b-info' };
  }

  /* ------------------------------------------------------------ estado() */
  /* Normaliza el estado y la exigibilidad. Regla del componente:
     · exigible === true                 -> se muestra como el diseñador.
     · exigible === false                -> clase `no-exigible` + chip b-noex.
     · exigible ausente (undefined/null) -> respaldo conservador de este
       componente genérico: se aplica el tratamiento «No exigible». Los
       adaptadores entregan siempre el booleano: `desdeProyecto` publica true
       por defecto y `assets/compuertas_estrategia.js` normaliza la respuesta
       de /api/estrategia/compuertas (que ya publica `exigible` desde
       gestion_cfg.compuerta) para no marcar «No exigible» cuando falta el campo. */
  function estado(etapa) {
    var e = etapa || {};
    var clave = claveEstado(e.estado);
    var info = ESTADOS[clave] || null;
    var exigible;
    if (e.exigible === true || e.exigible === 'true' || e.exigible === 1 || e.exigible === '1') {
      exigible = true;
    } else if (e.exigible === false || e.exigible === 'false' || e.exigible === 0 ||
               e.exigible === '0' || e.exigible === 'no') {
      exigible = false;
    } else {
      exigible = null;
    }
    var sinExigir = (exigible === null || exigible === false || clave === 'no_exigible');
    /* Un paso de proyecto sin campo `estado` no es «no exigible»: la tira de
       G0–G6 no publica estado por periodo, sólo la exigibilidad. */
    if (e.ambito === 'proyecto' && exigible === null) {
      sinExigir = clave === 'no_exigible';
    }
    return {
      clave: info ? clave : (clave || ''),
      etiqueta: info ? info.etiqueta : (texto(e.estado) || '—'),
      clase: info ? info.clase : 'b-gris',
      exigible: exigible,
      sinExigir: sinExigir
    };
  }

  /* --------------------------------------------------- adaptadores de datos */
  function desdeProyecto(pasos) {
    return (pasos || []).map(function (p) {
      var est = estado({
        estado: p.estado,
        exigible: (p.exigible === undefined || p.exigible === null)
          ? true : p.exigible,
        ambito: 'proyecto'
      });
      return {
        ambito: 'proyecto',
        codigo: texto(p.codigo),
        nombre: texto(p.nombre),
        activa: p.activa !== false,
        adicional: !!p.adicional,
        exigible: est.exigible,
        sinExigir: est.sinExigir,
        estado: null,
        tipo: '',
        tipoEtiqueta: '',
        aprueba: p.aprueba,
        sla_dias: p.sla_dias,
        quorum: p.quorum || {},
        fecha: null,
        decision: null
      };
    });
  }

  function desdeEstrategia(compuertas) {
    return (compuertas || []).map(function (c) {
      var est = estado({ estado: c.estado, exigible: c.exigible, ambito: 'estrategia' });
      var tipo = tipoInfo(c.tipo);
      return {
        ambito: 'estrategia',
        codigo: texto(c.codigo),
        nombre: texto(c.nombre),
        activa: true,
        adicional: false,
        exigible: est.exigible,
        sinExigir: est.sinExigir,
        /* Clave del estado: ficha() vuelve a normalizarla con estado(). */
        estado: est.clave,
        tipo: texto(c.tipo),
        tipoEtiqueta: tipo.etiqueta,
        tipoClase: tipo.clase,
        aprueba: c.aprueba,
        sla_dias: c.sla_dias,
        quorum: {},
        fecha: c.fecha,
        decision: c.decision,
        observaciones: c.observaciones,
        requiereActa: !!c.requiere_acta
      };
    });
  }

  /* -------------------------------------------------------------- marcado */
  function ariaEtiqueta(e, op, sinExigir) {
    var accion = texto(op.accion) || 'Configurar etapa';
    return accion + ' ' + texto(e.codigo) + (sinExigir ? ' (no exigible)' : '');
  }

  function metaProyecto(e) {
    var q = e.quorum || {};
    return esc(e.aprueba || '—') + '<br>SLA ' + esc(e.sla_dias) + ' d · quórum ' +
      esc(q.valor) + (q.modo === 'porcentaje' ? '%' : ' votos');
  }

  /* Estrategia: mismos dos renglones que el paso de proyecto. El primero usa
     el mismo prefijo «SLA … d» y añade el tipo; el segundo publica la fecha y
     la decisión registrada (campos de /api/estrategia/compuertas). */
  function metaEstrategia(e) {
    var tipo = texto(e.tipoEtiqueta) || '—';
    var sla = (e.sla_dias == null || e.sla_dias === '') ? '—' : (esc(e.sla_dias) + ' d');
    var decision = texto(e.decision) || '—';
    return 'SLA ' + sla + ' · ' + esc(tipo) + '<br>' +
      esc(fechaCorta(e.fecha)) + ' · ' + esc(decision);
  }

  function metaPrincipal(e) {
    return e.ambito === 'estrategia' ? metaEstrategia(e) : metaProyecto(e);
  }

  function ficha(e, indice, total, op) {
    var est = estado(e);
    var sinExigir = e.sinExigir === true || est.sinExigir;
    var clases = 'a4-paso';
    if (e.activa === false) clases += ' inactiva';
    if (e.adicional) clases += ' adicional';
    if (sinExigir) clases += ' no-exigible';

    var cod = esc(e.codigo);
    if (e.activa === false) cod += ' · inactiva';
    if (sinExigir) cod += ' · no exigible';
    if (op.mostrarEstado && est.clave) {
      cod += ' <span class="a4-badge ' + esc(est.clase) + '">' + esc(est.etiqueta) + '</span>';
    }

    var html = '<div class="' + clases + '" data-etapa="' + esc(e.codigo) + '" ' +
      'role="button" tabindex="0" aria-label="' + esc(ariaEtiqueta(e, op, sinExigir)) + '">' +
      '<div class="cod">' + cod + '</div>' +
      '<div class="nom">' + esc(e.nombre || '—') + '</div>';
    if (sinExigir) {
      html += '<div class="meta"><span class="a4-badge b-noex">No exigible</span></div>';
    }
    html += '<div class="meta">' + metaPrincipal(e) + '</div></div>';
    if (indice < total - 1) {
      html += '<span class="a4-flecha" aria-hidden="true">→</span>';
    }
    return html;
  }

  /* --------------------------------------------------------------- pintar */
  function resolverContenedor(contenedor) {
    if (!contenedor) return null;
    if (typeof contenedor === 'string') return document.getElementById(contenedor);
    return contenedor;
  }

  function conectar(contenedor, op) {
    var tarjetas = Array.prototype.slice.call(contenedor.querySelectorAll('.a4-paso'));
    if (typeof op.onSeleccionar !== 'function') return tarjetas;
    tarjetas.forEach(function (el) {
      function activar(ev) {
        if (ev) ev.preventDefault();
        var codigo = el.getAttribute('data-etapa');
        op.onSeleccionar(codigo, el);
      }
      el.addEventListener('click', activar);
      el.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
          activar(ev);
        }
      });
    });
    return tarjetas;
  }

  function pintar(contenedor, etapas, opciones) {
    var caja = resolverContenedor(contenedor);
    var op = opciones || {};
    var lista = etapas || [];
    if (!caja) return [];
    if (op.etiqueta) {
      caja.setAttribute('aria-label', op.etiqueta);
      caja.setAttribute('role', 'group');
    }
    if (!lista.length) {
      hueco(caja, op.vacio || 'Sin etapas configuradas.');
      return [];
    }
    caja.innerHTML = lista.map(function (e, i) {
      return ficha(e, i, lista.length, op);
    }).join('');
    return conectar(caja, op);
  }

  function hueco(contenedor, mensaje) {
    var caja = resolverContenedor(contenedor);
    if (!caja) return;
    caja.innerHTML = '<div class="gestion-gates-hueco">' + esc(mensaje) + '</div>';
  }

  function fallo(contenedor, mensaje) {
    var caja = resolverContenedor(contenedor);
    if (!caja) return;
    caja.innerHTML = '<div class="gestion-gates-fallo" role="alert">' + esc(mensaje) + '</div>';
  }

  window.APP_GATES = {
    version: '6.1.0',
    estados: ESTADOS,
    tipos: TIPOS,
    estado: estado,
    fechaCorta: fechaCorta,
    desdeProyecto: desdeProyecto,
    desdeEstrategia: desdeEstrategia,
    pintar: pintar,
    hueco: hueco,
    fallo: fallo
  };
}(window, document));
