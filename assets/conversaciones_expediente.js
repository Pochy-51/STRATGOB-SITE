/* Conversaciones dentro del expediente — Plataforma PGE V6.1.
 *
 * Tarjeta compartida por /proyecto.html y /objeto.html para que las
 * conversaciones vinculadas se vean DENTRO del expediente y no solo en la
 * pantalla /comunicaciones.html.
 *
 * Contrato del backend:
 *   GET /api/comunicaciones/objeto/proyecto/<pid>
 *   GET /api/comunicaciones/objeto/objetivo/<clave>
 *   -> { ok, total, conversaciones: [{ id, asunto, remitente, fecha,
 *        alcance, vinculo_rol, simulado }] }
 *
 * Reglas de la casa que respeta este archivo:
 *   1. Degradación silenciosa: si la API falla, la tarjeta no se muestra y la
 *      página sigue funcionando como si la función no existiera. No se escribe
 *      ningún mensaje de error en el expediente.
 *   2. Nada de HTML interpolado con datos del servidor: todo se construye con
 *      createElement/textContent (un asunto de correo es texto, no marcado).
 *   3. Sin onclick en línea: los manejadores se registran con addEventListener.
 *   4. Impresión limpia: el contenido se imprime, las acciones no.
 *
 * Auto-montaje: cualquier host con `data-conv-expediente="proyecto|objetivo"`
 * se rellena al cargar. La clave sale de la URL (id= para proyecto, clave=
 * para objetivo), igual que la lee la propia página. El flag
 * `data-conv-vinculos="1"` cambia el texto del conteo y de la nota: en el
 * objetivo son vínculos (enlaces), no copias del mensaje.
 */
(function (window, document) {
  'use strict';

  if (window.APP_CONV_EXP) { return; }

  var MAX_VISIBLES = 6;
  var CSS_ID = 'conv-exp-css';

  var CSS = [
    '.conv-exp{background:var(--card,#fff);border:1px solid var(--border,#e2e8f0);',
    'border-radius:12px;box-shadow:var(--shadow,0 2px 8px rgba(0,0,0,.06));',
    'margin-bottom:16px;overflow:hidden;font-family:"Segoe UI",Arial,sans-serif}',
    '.conv-exp[hidden]{display:none!important}',
    '.conv-exp .conv-exp-h{display:flex;align-items:center;justify-content:space-between;',
    'gap:10px;flex-wrap:wrap;padding:13px 16px;border-bottom:1px solid var(--border,#e2e8f0);',
    'background:#fafbfc}',
    '.conv-exp .conv-exp-h h2{margin:0;font-size:14px;font-weight:700;color:var(--ban-2,#003A70)}',
    '.conv-exp .conv-exp-cuenta{font-size:11px;font-weight:800;background:#eff6ff;',
    'color:#00529B;border:1px solid #bfdbfe;border-radius:999px;padding:2px 9px;white-space:nowrap}',
    '.conv-exp .conv-exp-lista{list-style:none;margin:0;padding:0}',
    '.conv-exp .conv-exp-item{display:flex;align-items:flex-start;gap:10px;',
    'padding:10px 16px;border-bottom:1px solid #f1f5f9}',
    '.conv-exp .conv-exp-item:last-child{border-bottom:0}',
    '.conv-exp .conv-exp-texto{flex:1 1 auto;min-width:0}',
    '.conv-exp .conv-exp-asunto{display:inline-block;font-size:12.5px;font-weight:700;',
    'color:#0f172a;text-decoration:none;overflow-wrap:anywhere}',
    '.conv-exp .conv-exp-asunto:hover{text-decoration:underline}',
    '.conv-exp .conv-exp-asunto:focus-visible,.conv-exp .conv-exp-accion:focus-visible{',
    'outline:2px solid #0A7ABF;outline-offset:2px;border-radius:4px}',
    '.conv-exp .conv-exp-meta{display:block;font-size:10.5px;color:#5b6b80;margin-top:2px}',
    '.conv-exp .conv-exp-chip{flex:0 0 auto;font-size:9.5px;font-weight:800;padding:2px 8px;',
    'border-radius:999px;white-space:nowrap;border:1px solid}',
    '.conv-exp .conv-exp-chip.privado{background:#f1f5f9;color:#475569;border-color:#cbd5e1}',
    '.conv-exp .conv-exp-chip.equipo{background:#f0fdf4;color:#166534;border-color:#bbf7d0}',
    '.conv-exp .conv-exp-chip.enlace{background:#fffbeb;color:#92400e;border-color:#fde68a}',
    '.conv-exp .conv-exp-vacio{margin:0;padding:20px 16px;color:#5b6b80;font-size:12px}',
    '.conv-exp .conv-exp-pie{display:flex;align-items:center;justify-content:space-between;',
    'gap:10px;flex-wrap:wrap;padding:10px 16px;background:#fafbfc;',
    'border-top:1px solid var(--border,#e2e8f0);font-size:11px;color:#5b6b80}',
    '.conv-exp .conv-exp-accion{color:#00529B;font-weight:700;text-decoration:none;white-space:nowrap}',
    '.conv-exp .conv-exp-accion:hover{text-decoration:underline}',
    '@media print{.conv-exp{break-inside:avoid;box-shadow:none}',
    '.conv-exp .conv-exp-accion,.conv-exp .conv-exp-pie{display:none!important}',
    '.conv-exp .conv-exp-item{break-inside:avoid}',
    '.conv-exp[data-vacio="1"]{display:none!important}',
    '.conv-exp .conv-exp-chip{border:1px solid #7a7a7a}}'
  ].join('');

  function inyectarCSS() {
    if (document.getElementById(CSS_ID)) { return; }
    var estilo = document.createElement('style');
    estilo.id = CSS_ID;
    estilo.textContent = CSS;
    (document.head || document.documentElement).appendChild(estilo);
  }

  function crear(etiqueta, clase, texto) {
    var nodo = document.createElement(etiqueta);
    if (clase) { nodo.className = clase; }
    if (texto != null) { nodo.textContent = texto; }
    return nodo;
  }

  function fechaLegible(valor) {
    var crudo = String(valor || '').trim();
    if (!crudo) { return 'sin fecha'; }
    var fecha = new Date(crudo);
    if (isNaN(fecha.getTime())) { return crudo.slice(0, 10); }
    try {
      return fecha.toLocaleDateString('es-DO', {
        day: '2-digit', month: '2-digit', year: 'numeric'
      });
    } catch (e) {
      return crudo.slice(0, 10);
    }
  }

  function alcanceChip(alcance) {
    var valor = String(alcance || 'privado').toLowerCase();
    if (valor === 'equipo') {
      return { etiqueta: 'Compartida', clase: 'equipo',
               titulo: 'Compartida: la conversación está adjunta al expediente' };
    }
    if (valor === 'vinculo_ciego') {
      return { etiqueta: 'Solo enlace', clase: 'enlace',
               titulo: 'Solo enlace: se referencia la conversación, no se copia el contenido' };
    }
    return { etiqueta: 'Privada', clase: 'privado',
             titulo: 'Privada: solo la ve su propietario' };
  }

  function rolLegible(rol) {
    var valor = String(rol || '').toLowerCase();
    if (valor === 'principal') { return 'vínculo principal'; }
    if (valor === 'referencia') { return 'vínculo de referencia'; }
    return '';
  }

  function construir(tipo, vinculos) {
    var esObjetivo = tipo === 'objetivo';
    var tarjeta = crear('section', 'conv-exp');
    tarjeta.id = 'conv-expediente';
    tarjeta.hidden = true;
    tarjeta.setAttribute('data-tipo', tipo);
    tarjeta.setAttribute('aria-labelledby', 'conv-exp-titulo');

    var cabecera = crear('div', 'conv-exp-h');
    var titulo = crear('h2', null, esObjetivo
      ? 'Conversaciones vinculadas'
      : 'Conversaciones del expediente');
    titulo.id = 'conv-exp-titulo';
    var cuenta = crear('span', 'conv-exp-cuenta',
                       esObjetivo ? '0 vínculos' : '0 conversaciones');
    cuenta.id = 'conv-exp-cuenta';
    cuenta.setAttribute('aria-live', 'polite');
    cuenta.setAttribute('aria-atomic', 'true');
    cabecera.appendChild(titulo);
    cabecera.appendChild(cuenta);

    var lista = crear('ul', 'conv-exp-lista');
    lista.id = 'conv-exp-lista';
    var vacio = crear('p', 'conv-exp-vacio', esObjetivo
      ? 'Todavía no hay conversaciones vinculadas a este objetivo.'
      : 'Todavía no hay conversaciones vinculadas a este proyecto.');
    vacio.id = 'conv-exp-vacio';
    vacio.hidden = true;

    var pie = crear('div', 'conv-exp-pie');
    var nota = crear('span', 'conv-exp-nota', esObjetivo
      ? 'Vínculos: cada conversación enlaza el objetivo, no copia su contenido.'
      : 'Correo, Teams y calendario vinculados a este expediente.');
    nota.id = 'conv-exp-nota';
    var accion = crear('a', 'conv-exp-accion', 'Ver en Conversaciones →');
    accion.href = '/comunicaciones.html';
    accion.setAttribute('aria-label', 'Abrir el expediente de conversaciones');
    accion.title = 'Abrir /comunicaciones.html';
    pie.appendChild(nota);
    pie.appendChild(accion);

    tarjeta.appendChild(cabecera);
    tarjeta.appendChild(lista);
    tarjeta.appendChild(vacio);
    tarjeta.appendChild(pie);
    return tarjeta;
  }

  function pintarConversaciones(tarjeta, tipo, total, filas) {
    var esObjetivo = tipo === 'objetivo';
    var lista = tarjeta.querySelector('.conv-exp-lista');
    var vacio = tarjeta.querySelector('.conv-exp-vacio');
    var cuenta = tarjeta.querySelector('.conv-exp-cuenta');
    var nota = tarjeta.querySelector('.conv-exp-nota');
    lista.textContent = '';
    var visibles = filas.slice(0, MAX_VISIBLES);
    visibles.forEach(function (fila) {
      var item = crear('li', 'conv-exp-item');
      var texto = crear('div', 'conv-exp-texto');
      var asunto = String(fila.asunto || '').trim() || '(sin asunto)';
      var remitente = String(fila.remitente || '').trim() || 'remitente desconocido';
      var enlace = crear('a', 'conv-exp-asunto', asunto);
      enlace.href = '/comunicaciones.html';
      enlace.setAttribute('aria-label',
        'Abrir la conversación «' + asunto + '» en el expediente de conversaciones');
      var meta = 'fecha: ' + fechaLegible(fila.fecha) + ' · ' + remitente;
      var rol = esObjetivo ? rolLegible(fila.vinculo_rol) : '';
      if (rol) { meta += ' · ' + rol; }
      var detalle = crear('span', 'conv-exp-meta', meta);
      texto.appendChild(enlace);
      texto.appendChild(detalle);
      var chip = alcanceChip(fila.alcance);
      var chipNodo = crear('span', 'conv-exp-chip ' + chip.clase, chip.etiqueta);
      chipNodo.title = chip.titulo;
      item.appendChild(texto);
      item.appendChild(chipNodo);
      lista.appendChild(item);
    });
    var numero = Number(total);
    if (!isFinite(numero) || numero < 0) { numero = visibles.length; }
    cuenta.textContent = esObjetivo
      ? (numero === 1 ? '1 vínculo' : numero + ' vínculos')
      : (numero === 1 ? '1 conversación' : numero + ' conversaciones');
    if (numero > visibles.length) {
      nota.textContent = (esObjetivo
        ? 'Vínculos: cada conversación enlaza el objetivo, no copia su contenido. '
        : 'Correo, Teams y calendario vinculados a este expediente. ') +
        'Se muestran las ' + visibles.length + ' más recientes de ' + numero + '.';
    }
    vacio.hidden = numero !== 0;
    lista.hidden = numero === 0;
    tarjeta.setAttribute('data-vacio', numero === 0 ? '1' : '0');
    tarjeta.hidden = false;
  }

  function cargar(tarjeta, tipo, clave) {
    var ruta = '/api/comunicaciones/objeto/' + encodeURIComponent(tipo) + '/' +
      encodeURIComponent(clave);
    fetch(ruta, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (respuesta) {
        if (!respuesta || !respuesta.ok) { throw new Error('HTTP no disponible'); }
        return respuesta.json();
      })
      .then(function (datos) {
        if (!datos || datos.ok !== true) { throw new Error('respuesta no válida'); }
        var filas = datos.conversaciones;
        if (!Array.isArray(filas)) { filas = []; }
        var total = (datos.total == null) ? filas.length : Number(datos.total);
        if (!isFinite(total) || total < 0) { total = filas.length; }
        /* Sin conversaciones la tarjeta se muestra con su estado vacío, que
           en papel se omite: el expediente no inventa actividad. */
        pintarConversaciones(tarjeta, tipo, total, filas);
      })
      .catch(function () {
        /* Degradación silenciosa: la tarjeta nunca se muestra y no se escribe
           nada en consola ni en la página. */
        if (tarjeta.parentNode) { tarjeta.parentNode.removeChild(tarjeta); }
      });
  }

  function montar(opciones) {
    var opts = opciones || {};
    var host = opts.contenedor;
    if (typeof host === 'string') { host = document.querySelector(host); }
    if (!host || host.nodeType !== 1) { return null; }
    var tipo = String(opts.tipo || '').toLowerCase();
    if (tipo !== 'proyecto' && tipo !== 'objetivo') { return null; }
    var clave = String(opts.clave || '').trim().toUpperCase();
    if (!clave) { return null; }
    inyectarCSS();
    var tarjeta = construir(tipo, opts.vinculos === true);
    host.appendChild(tarjeta);
    cargar(tarjeta, tipo, clave);
    return tarjeta;
  }

  function claveDeUrl(tipo) {
    var qs = new URLSearchParams(window.location.search);
    if (tipo === 'objetivo') {
      var clase = String(qs.get('tipo') || 'objetivo').toLowerCase();
      if (clase !== 'objetivo') { return ''; }
      return qs.get('clave') || '';
    }
    return qs.get('id') || 'PRY-001';
  }

  function autoMontar() {
    var hosts = document.querySelectorAll('[data-conv-expediente]');
    Array.prototype.forEach.call(hosts, function (host) {
      var tipo = String(host.getAttribute('data-conv-expediente') || '').toLowerCase();
      if (tipo !== 'proyecto' && tipo !== 'objetivo') { return; }
      var clave = '';
      try { clave = claveDeUrl(tipo); } catch (e) { return; }
      montar({
        contenedor: host,
        tipo: tipo,
        clave: clave,
        vinculos: host.getAttribute('data-conv-vinculos') === '1'
      });
    });
  }

  window.APP_CONV_EXP = {
    montar: montar,
    auto: autoMontar
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMontar);
  } else {
    autoMontar();
  }
})(window, document);
