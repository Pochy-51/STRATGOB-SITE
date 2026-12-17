/**
 * Panel reutilizable de sugerencia de IA para el ciclo estratégico (plan 202).
 *
 * Muestra el estado del agente, permite pedir un borrador, enseña la respuesta y
 * los datos consultados, y ofrece guardarlo como borrador para revisión. Nunca
 * aplica ni aprueba nada: el agente propone y la persona decide.
 *
 * Uso en una página:
 *
 *   <section id="ia-checklist"></section>
 *   <script src="../assets/ia_sugerencia.js" defer></script>
 *   <script>
 *     document.addEventListener('DOMContentLoaded', function () {
 *       IAsugerencia.montar({
 *         contenedor: '#ia-checklist',
 *         proceso: 'N02', agente: 'AG-19',
 *         titulo: 'Pre-auditoría del checklist',
 *         contexto: {compuerta: 'C2', periodo: '2027'},
 *         url: '/gestion/compuertas.html'
 *       });
 *     });
 *   </script>
 *
 * Todo POST usa el CSRF de doble envío (cookie gestion_csrf + X-CSRF-Token).
 */
(function () {
  'use strict';

  function tokenCsrf() {
    var hallado = document.cookie.match(/(?:^|;\s*)gestion_csrf=([^;]+)/);
    return hallado ? decodeURIComponent(hallado[1]) : '';
  }

  function pedir(ruta, opciones) {
    var inicio = opciones || {};
    inicio.headers = inicio.headers || {};
    inicio.credentials = 'same-origin';
    if (inicio.body && typeof inicio.body !== 'string') {
      inicio.body = JSON.stringify(inicio.body);
      inicio.headers['Content-Type'] = 'application/json';
    }
    if (inicio.method && inicio.method !== 'GET') {
      inicio.headers['X-CSRF-Token'] = tokenCsrf();
    }
    return fetch(ruta, inicio).then(function (respuesta) {
      return respuesta.json().catch(function () { return {}; })
        .then(function (datos) {
          if (!respuesta.ok) {
            datos = datos || {};
            datos.__http = respuesta.status;
          }
          return datos;
        });
    });
  }

  function crear(etiqueta, clase, texto) {
    var nodo = document.createElement(etiqueta);
    if (clase) { nodo.className = clase; }
    if (texto !== undefined && texto !== null) { nodo.textContent = String(texto); }
    return nodo;
  }

  function linea(etiqueta, valor) {
    var p = crear('p', 'ia-sugerencia-linea');
    p.appendChild(crear('strong', '', etiqueta + ': '));
    p.appendChild(document.createTextNode(valor || '—'));
    return p;
  }

  function pintarDatosConsultados(destino, resultado) {
    // ``/api/agentes/ejecutar`` devuelve ``datos_consultados`` con la forma
    // ``[{herramienta}]``; se acepta también ``herramientas`` por compatibilidad.
    var herramientas = (resultado &&
      (resultado.datos_consultados || resultado.herramientas)) || [];
    if (!herramientas.length) { return; }
    var titulo = crear('h4', '', 'Datos consultados');
    destino.appendChild(titulo);
    var lista = crear('ul', 'ia-sugerencia-datos');
    herramientas.forEach(function (h) {
      var nombre = (h && (h.herramienta || h.nombre)) || 'herramienta';
      lista.appendChild(crear('li', '', nombre));
    });
    destino.appendChild(lista);
  }

  function pintarCitas(destino, resultado) {
    // El agente devuelve sus citas en ``fuentes``; ``citas`` se conserva por
    // compatibilidad. Cada fuente puede traer ``herramienta`` y ``detalle``.
    var citas = (resultado && (resultado.fuentes || resultado.citas)) || [];
    if (!citas.length) { return; }
    var titulo = crear('h4', '', 'Citas');
    destino.appendChild(titulo);
    var lista = crear('ul', 'ia-sugerencia-citas');
    citas.slice(0, 12).forEach(function (cita) {
      if (typeof cita !== 'object' || cita === null) { return; }
      var partes = [cita.fuente || cita.herramienta || cita.tabla || 'dato'];
      if (cita.campo) { partes.push('campo ' + cita.campo); }
      if (cita.detalle) { partes.push(cita.detalle); }
      if (cita.criterio) { partes.push('criterio ' + cita.criterio); }
      if (cita.periodo) { partes.push('periodo ' + cita.periodo); }
      if (cita.estado) { partes.push('estado ' + cita.estado); }
      lista.appendChild(crear('li', '', partes.join(' · ')));
    });
    destino.appendChild(lista);
  }

  function asegurarEstilos() {
    // El panel es autónomo: no depende de la hoja de estilos de la página. Este
    // mínimo asegura el objetivo táctil de 24x24 px de WCAG 2.2 AA (2.5.8) que
    // axe marca sobre el <select> y los botones cuando el navegador los dibuja
    // con su alto por defecto.
    if (document.getElementById('ia-sugerencia-estilos')) { return; }
    var estilo = document.createElement('style');
    estilo.id = 'ia-sugerencia-estilos';
    estilo.textContent =
      '.ia-sugerencia .ia-sugerencia-campo,' +
      '.ia-sugerencia .ia-sugerencia-generar,' +
      '.ia-sugerencia .ia-sugerencia-guardar { min-height: 24px; }';
    (document.head || document.documentElement).appendChild(estilo);
  }

  function montar(opciones) {
    var cfg = opciones || {};
    var contenedor = cfg.contenedor || '#ia-sugerencia';
    // El automontaje pasa el propio nodo; una llamada manual puede pasar un
    // selector. ``querySelector`` sólo acepta texto: con un elemento lanzaba
    // «'[object HTMLElement]' is not a valid selector» y rompía el resto de la
    // página.
    var raiz = (contenedor && contenedor.nodeType === 1)
      ? contenedor
      : document.querySelector(contenedor);
    if (!raiz || raiz.dataset.iaMontado === '1') { return null; }
    raiz.dataset.iaMontado = '1';
    raiz.classList.add('ia-sugerencia');
    asegurarEstilos();

    var cabecera = crear('div', 'ia-sugerencia-cabecera');
    cabecera.appendChild(crear('h3', '', cfg.titulo || 'Sugerencia de IA'));
    var estado = crear('p', 'ia-sugerencia-estado');
    estado.setAttribute('role', 'status');
    estado.setAttribute('aria-live', 'polite');
    estado.textContent = 'Consultando el estado del agente…';
    cabecera.appendChild(estado);
    raiz.appendChild(cabecera);

    var campos = (cfg.campos || []).slice(0, 3);
    var valores = {};
    if (campos.length) {
      var filaCampos = crear('div', 'ia-sugerencia-campos');
      campos.forEach(function (campo) {
        var etiqueta = crear('label', '', campo === 'compuerta'
          ? 'Compuerta ' : (campo === 'desviacion' ? 'ID de desviación ' : campo + ' '));
        var entrada;
        if (campo === 'compuerta') {
          entrada = crear('select', 'ia-sugerencia-campo');
          ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6'].forEach(function (codigo) {
            var opcion = crear('option', '', codigo);
            opcion.value = codigo;
            entrada.appendChild(opcion);
          });
        } else {
          entrada = crear('input', 'ia-sugerencia-campo');
          entrada.type = 'number';
          entrada.min = '1';
        }
        etiqueta.appendChild(entrada);
        filaCampos.appendChild(etiqueta);
        valores[campo] = entrada;
      });
      raiz.appendChild(filaCampos);
    }

    var controles = crear('div', 'ia-sugerencia-controles');
    var instruccion = crear('textarea', 'ia-sugerencia-instruccion');
    instruccion.rows = 2;
    instruccion.maxLength = 3000;
    instruccion.placeholder = 'Instrucción opcional para el agente (máx. 3.000 caracteres)';
    instruccion.setAttribute('aria-label', 'Instrucción para el agente');
    controles.appendChild(instruccion);
    var boton = crear('button', 'ia-sugerencia-generar', 'Generar borrador');
    boton.type = 'button';
    controles.appendChild(boton);
    raiz.appendChild(controles);

    var salida = crear('div', 'ia-sugerencia-salida');
    raiz.appendChild(salida);

    var ultimoResultado = null;

    pedir('/api/agentes/estado', { method: 'GET' }).then(function (datos) {
      var motor = (datos && datos.motor) || {};
      var modo = motor.modo || 'simulado';
      estado.textContent = 'Agente ' + (cfg.agente || '—') + ' · proceso ' +
        (cfg.proceso || '—') + ' · motor: ' + modo +
        ' · propone el agente, decide la persona';
    }).catch(function () {
      estado.textContent = 'Estado del agente no disponible.';
    });

    function mostrarResultado(datos) {
      salida.textContent = '';
      if (!datos || !datos.ok) {
        var error = (datos && (datos.mensaje || datos.error)) || 'sin respuesta';
        salida.appendChild(linea('No se pudo generar', String(error)));
        return;
      }
      ultimoResultado = datos;
      // La respuesta del agente llega en ``salida``; ``respuesta``/``texto`` se
      // mantienen como respaldo de otros motores.
      var respuesta = datos.salida || datos.respuesta || datos.texto || '';
      var bloque = crear('pre', 'ia-sugerencia-respuesta', respuesta || '(sin texto)');
      salida.appendChild(bloque);
      salida.appendChild(linea('Modo', datos.modo || 'simulado'));
      // ``agente`` es un objeto con la ficha del agente, no un texto: sin
      // desenvolverlo el panel mostraba «[object Object]».
      var agente = datos.agente;
      if (agente && typeof agente === 'object') {
        agente = agente.nombre || agente.id || '';
      }
      salida.appendChild(linea('Agente', agente || cfg.agente));
      pintarDatosConsultados(salida, datos);
      pintarCitas(salida, datos);

      var guardar = crear('button', 'ia-sugerencia-guardar', 'Usar como borrador');
      guardar.type = 'button';
      guardar.addEventListener('click', function () {
        guardar.disabled = true;
        pedir('/api/agentes/borradores', {
          method: 'POST',
          body: {
            resultado: ultimoResultado,
            proceso: cfg.proceso,
            agente: cfg.agente,
            periodo: (cfg.contexto || {}).periodo || cfg.periodo,
            titulo: (cfg.titulo || 'Sugerencia') + ' · ' + (cfg.proceso || '')
          }
        }).then(function (guardado) {
          guardar.disabled = false;
          if (guardado && guardado.ok) {
            var aviso = crear('p', 'ia-sugerencia-aviso',
              'Borrador guardado para revisión: ' +
              ((guardado.borrador || {}).codigo || 'pendiente') +
              '. Revíselo en la bandeja de borradores de IA.');
            salida.appendChild(aviso);
          } else {
            salida.appendChild(linea('No se pudo guardar',
              (guardado && (guardado.mensaje || guardado.error)) || 'error'));
          }
        });
      });
      salida.appendChild(guardar);
    }

    function contextoEfectivo() {
      var contexto = Object.assign({}, cfg.contexto || {});
      Object.keys(valores).forEach(function (campo) {
        var valor = String(valores[campo].value || '').trim();
        if (valor) { contexto[campo] = campo === 'desviacion' ? Number(valor) : valor; }
      });
      return contexto;
    }

    boton.addEventListener('click', function () {
      boton.disabled = true;
      estado.textContent = 'Generando borrador con ' + (cfg.agente || 'el agente') + '…';
      pedir('/api/agentes/ejecutar', {
        method: 'POST',
        body: {
          proceso: cfg.proceso,
          agente: cfg.agente,
          instruccion: (instruccion.value || '').trim(),
          contexto: contextoEfectivo(),
          periodo: (cfg.contexto || {}).periodo || cfg.periodo
        }
      }).then(function (datos) {
        boton.disabled = false;
        // El aviso no debe afirmar que hay borrador si el agente respondió
        // error (límite por hora, permiso, etc.).
        estado.textContent = (datos && datos.ok)
          ? 'Borrador generado. La decisión es humana.'
          : 'No se pudo generar el borrador.';
        mostrarResultado(datos);
      }).catch(function () {
        boton.disabled = false;
        estado.textContent = 'No se pudo ejecutar el agente.';
      });
    });

    return { raiz: raiz };
  }

  function autoMontar() {
    var nodos = document.querySelectorAll('[data-ia-sugerencia]');
    Array.prototype.forEach.call(nodos, function (nodo) {
      var campos = (nodo.getAttribute('data-campos') || '')
        .split(',').map(function (c) { return c.trim(); })
        .filter(Boolean);
      var contexto = {};
      try {
        contexto = JSON.parse(nodo.getAttribute('data-contexto') || '{}') || {};
      } catch (error) {
        contexto = {};
      }
      montar({
        contenedor: nodo,
        proceso: nodo.getAttribute('data-proceso') || '',
        agente: nodo.getAttribute('data-agente') || '',
        titulo: nodo.getAttribute('data-titulo') || 'Sugerencia de IA',
        periodo: nodo.getAttribute('data-periodo') || (contexto.periodo || ''),
        contexto: contexto,
        campos: campos
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMontar);
  } else {
    autoMontar();
  }

  window.IAsugerencia = { montar: montar };
}());
