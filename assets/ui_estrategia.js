/* ============================================================================
   PLATAFORMA Híbrida BR V6.1 · Mejora progresiva UI del grupo Estrategia / Agilidad
   ----------------------------------------------------------------------------
   Archivo propio de las páginas de task-77. Se apoya en ui_estrategia.css y
   NO requiere CSP especial: es un recurso externo servido por el propio
   aplicativo (script-src 'self'), usa createElement y no evalúa texto.

   Qué hace (todo aditivo, nunca destructivo):
     · Clasificación semántica de la interfaz existente en componentes `ui-*`
       (tarjetas, cabeceras, botones, píldoras, KPIs, barras de filtro).
     · Barra de búsqueda + filtro por estado + contador en tablas de datos,
       con ordenación accesible por columna (aria-sort) y reaplicado cuando la
       página vuelve a pintar las filas (MutationObserver).
     · Navegación de pestañas con teclado (flechas, Home, End) y aria-controls.
     · Estados de interfaz: carga (aria-busy), vacío y aviso efímero (toast).
     · Densidad compacta persistida, botón «volver arriba», diálogo de atajos
       (tecla ?), Alt+F / Alt+T para buscar o saltar a la primera tabla.
     · Accesibilidad: encabezados de tabla con scope, foco visible, respeto de
       prefers-reduced-motion y descripción de los controles inyectados.

   Convive con los scripts de cada página: no toca sus funciones, no reescribe
   tbody/HTML de negocio, no altera los datos y se puede desactivar con
   data-ui-sin-mejoras en <body>.
   ========================================================================= */
(function () {
  'use strict';

  if (window.UIE && window.UIE.__instalado) { return; }

  var VERSION = '1.0';
  var LS_DENSIDAD = 'gestion.uiE.densidad';
  var LS_ATAJOS = 'gestion.uiE.atajosVistos';
  var reBtn = /(^|[-_\s])(btn|boton|button)([-_\s]|$)/i;
  var rePrimary = /(^|[-_\s])(primary|pri|primario|principal)([-_\s]|$)|-primary/i;
  var rePeligro = /(peligro|danger|destructivo|eliminar|borrar|rechazar)/i;
  var reCard = /(^|[-_\s])(card|panel|tarjeta|bloque)([-_\s]|$)/i;
  var reCardHead = /(^|[-_\s])(card|panel)[-_]?(head|header|cab|cabecera|top)([-_\s]|$)/i;
  var reCardBody = /(^|[-_\s])(card|panel)[-_]?(body|cuerpo|contenido)([-_\s]|$)/i;
  var reKpi = /(^|[-_\s])kpi([-_\s]|$)/i;
  var reBadge = /(badge|pill|chip|etiqueta)/i;
  var reToolbar = /(^|[-_\s])(filtros?|tools?|toolbar|barra[-_]?filtros?|controls?|controles)([-_\s]|$)/i;
  var NO_METERTABLAS = '[class*="informe"], [class*="reporte"], [class*="report-"], ' +
    '[class*="board"], [class*="laminas"], [id*="informe"], [id*="reporte"], ' +
    '[id*="board"], [id*="rep-"], [data-ui-sin-tabla]';
  var reEmpty = /(^|[-_\s])(vacio|vacío|empty|sin[-_]?(datos|resultados|registros))([-_\s]|$)/i;
  var reCarga = /(^|[-_\s])(carga|cargando|loading|spinner)([-_\s]|$)/i;
  var HEROES = ['b2-top', 'ep-cabecera', 'a14-head', 'b7-head', 'a4-head',
                'a15-head', 'a9-hero', 'a9-cabecera', 'rc-cabecera', 'ag-head'];
  var MARCOS_MAPA = ['#ep-mapa', '#rc-matriz-correlacion'];
  var TONOS_OK = /(aprobad|cerrad|completad|cumplid|vigente|activo|activa|resuelt|ok\b|verde|bajo\b|baja\b|lograd|entregad|valid)/i;
  var TONOS_BAD = /(rechazad|vencid|critic|crític|error|fallid|cancelad|bloquead|alto\b|alta\b|rojo|peligro|no cumpl|sin plan|sinplan|incumpl)/i;
  var TONOS_WARN = /(pendient|revision|revisión|proceso|parcial|medio\b|media\b|amarillo|alerta|riesgo|advertencia|en curso|negociacion|negociación|mitigand)/i;
  var TONOS_INFO = /(informad|abierto|abierta|monitoreand|seguimiento)/i;
  var RE_TONO_CLASE = {
    ok: /(^|[-_\s])(ok|verde|exito|exito|success|bajo|baja|cerrad|aprobad|resuelt|cumplid)([-_\s]|$)/i,
    bad: /(^|[-_\s])(crit|critic|critico|critica|alto|alta|bad|danger|error|rojo|vencid|sinplan|rechazad|bloquead)([-_\s]|$)/i,
    info: /(^|[-_\s])(info|azul|abierto|abierta|monitoreand)([-_\s]|$)/i,
    warn: /(^|[-_\s])(warn|warning|medio|media|amarill|alerta|pendient|revision|parcial|proceso|mitigand)([-_\s]|$)/i
  };

  var contadorInstancia = 0;
  var tablasRegistradas = [];
  var observer = null;
  var pendiente = null;

  /* ------------------------------------------------------------ utilidades */
  function lista(sel, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(sel));
  }
  function uno(sel, raiz) {
    return (raiz || document).querySelector(sel);
  }
  function crear(tag, opciones) {
    var el = document.createElement(tag);
    opciones = opciones || {};
    if (opciones.clase) { el.className = opciones.clase; }
    if (opciones.texto != null) { el.textContent = String(opciones.texto); }
    if (opciones.atributos) {
      Object.keys(opciones.atributos).forEach(function (k) {
        var v = opciones.atributos[k];
        if (v !== null && v !== undefined) { el.setAttribute(k, String(v)); }
      });
    }
    return el;
  }
  function normalizar(texto) {
    var t = (texto == null ? '' : String(texto));
    try {
      t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (e) { /* navegador sin normalize */ }
    return t.toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function textoDe(el) {
    return (el && el.textContent ? el.textContent : '').replace(/\s+/g, ' ').trim();
  }
  function esBoton(el) {
    if (!el || !el.tagName) { return false; }
    if (el.tagName === 'BUTTON') { return true; }
    if (el.tagName !== 'A') {
      /* Tarjetas, pasos o nodos con role="button" conservan su propio
         marcado: convertirlos en botón rompería su composición. */
      return false;
    }
    var clase = String(el.className || '');
    if (reBtn.test(clase)) { return true; }
    var href = el.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#') { return false; }
    return /descarg|csv|json|pdf|export|imprim|generar|nuevo|crear/i.test(
      clase + ' ' + textoDe(el));
  }
  function esContenedorFiltro(el) {
    if (!el || el.tagName !== 'DIV') { return false; }
    var clase = String(el.className || '');
    if (!reToolbar.test(clase)) { return false; }
    /* No convertimos en barra un contenedor que sólo pinta chips. */
    return !!uno('input, select, button', el);
  }
  function tonoDe(el) {
    var clase = normalizar(String(el.className || ''));
    var texto = normalizar(textoDe(el));
    if (RE_TONO_CLASE.bad.test(clase)) { return 'bad'; }
    if (RE_TONO_CLASE.ok.test(clase)) { return 'ok'; }
    if (RE_TONO_CLASE.info.test(clase)) { return 'info'; }
    if (RE_TONO_CLASE.warn.test(clase)) { return 'warn'; }
    if (TONOS_BAD.test(texto)) { return 'bad'; }
    if (TONOS_OK.test(texto)) { return 'ok'; }
    if (TONOS_INFO.test(texto)) { return 'info'; }
    if (TONOS_WARN.test(texto)) { return 'warn'; }
    return '';
  }
  function guardar(clave, valor) {
    try { window.localStorage.setItem(clave, valor); } catch (e) { /* privado */ }
  }
  function leer(clave) {
    try { return window.localStorage.getItem(clave); } catch (e) { return null; }
  }
  function enCampo(el) {
    if (!el || !el.tagName) { return false; }
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' ||
      el.isContentEditable === true;
  }

  /* ------------------------------------------------- 1. clasificación base */
  function marcarClases(raiz) {
    var ambito = raiz || document;
    var main = uno('main', ambito) || (ambito === document ? document.body : ambito);

    /* Elementos añadidos después del arranque: sólo se procesan una vez. */
    var nodos = lista('*', main.tagName ? main : document);
    if (ambito !== document && ambito.querySelectorAll) {
      nodos = nodos.concat(lista('*', ambito));
    }
    for (var i = 0; i < nodos.length; i++) {
      var el = nodos[i];
      if (!el || el.closest('script, style, svg, template')) { continue; }
      clasificarElemento(el);
    }

    /* Cabeceras «hero» conocidas (una sola por página). */
    if (!uno('.ui-hero', main)) {
      for (var h = 0; h < HEROES.length; h++) {
        var hero = uno('.' + HEROES[h], main);
        if (hero && uno('h1', hero)) {
          hero.classList.add('ui-hero');
          break;
        }
      }
      if (!uno('.ui-hero', main)) {
        var headerMain = uno('main > header', document);
        if (headerMain && uno('h1', headerMain)) { headerMain.classList.add('ui-hero'); }
      }
    }

    /* La cabecera raíz (F05–F15) ya se estiliza por elemento; refuerzo semántico. */
    var headerRaiz = uno('body > header', document);
    if (headerRaiz) { headerRaiz.classList.add('ui-cabecera-raiz'); }

    /* Marcos de mapas y matrices propios (no se toca el componente compartido
       estrategia_mapa: sólo el contenedor que lo aloja). */
    MARCOS_MAPA.forEach(function (sel) {
      lista(sel, main).forEach(function (el) {
        el.classList.add('ui-marco-mapa');
      });
    });
  }

  function clasificarElemento(el) {
    if (el.__uiVisto) { return; }
    el.__uiVisto = true;
    /* Los documentos para imprimir/exportar conservan su composición original
       (informe de 8 páginas, board pack, reporte generado): no se reestilan. */
    if (el.closest && el.closest(NO_METERTABLAS)) { return; }
    var clase = String(el.className && el.className.baseVal == null ? el.className : '');
    if (!clase && el.tagName !== 'TABLE' && el.tagName !== 'INPUT' &&
        el.tagName !== 'SELECT' && el.tagName !== 'TEXTAREA') {
      /* Sin clase: sólo interesan botones y campos. */
      if (el.tagName === 'BUTTON') { el.classList.add('ui-btn'); }
      return;
    }
    /* Botones */
    if (esBoton(el)) {
      if (!el.classList.contains('ui-btn')) {
        el.classList.add('ui-btn');
        if (rePrimary.test(clase)) { el.classList.add('ui-btn--pri'); }
        if (rePeligro.test(clase) && !rePrimary.test(clase)) { el.classList.add('ui-btn--peligro'); }
        if (/sm\b|-sm$|small|mini/i.test(clase)) { el.classList.add('ui-btn--sm'); }
      }
      return;
    }
    /* Tarjetas */
    if (reCard.test(clase)) {
      if (reCardHead.test(clase)) { el.classList.add('ui-card-head'); }
      else if (reCardBody.test(clase)) { el.classList.add('ui-card-body'); }
      else { el.classList.add('ui-card'); }
    }
    if (reCardHead.test(clase)) { el.classList.add('ui-card-head'); }
    if (reCardBody.test(clase)) { el.classList.add('ui-card-body'); }
    /* KPIs */
    if (reKpi.test(clase)) { el.classList.add('ui-kpi'); }
    /* Píldoras / badges / chips (nunca contenedores con hijos de bloque) */
    var esBadge = /(^|[-_\s])(badge|pill|etiqueta)([-_\s]|$)/i.test(clase) ||
      (/chip/i.test(clase) && el.children.length === 0);
    if (esBadge && !el.classList.contains('ui-badge')) {
      el.classList.add('ui-badge');
      var tono = tonoDe(el);
      if (tono) { el.setAttribute('data-ui-tono', tono); }
      var txtBadge = textoDe(el);
      if (/chip/.test(normalizar(clase)) || /^[\d.,%+\-\s]+$/.test(txtBadge)) {
        el.classList.add('ui-badge--sin-punto');
      }
    }
    /* Barra de filtros */
    if (esContenedorFiltro(el)) {
      el.classList.add('ui-toolbar');
      /* Si ya vive dentro de una tarjeta (o de la cabecera hero) no se le
         dibuja otra tarjeta encima. */
      if (el.closest('.ui-card, .ui-hero, .card, [class*="-card"]')) {
        el.classList.add('ui-toolbar--plana');
      }
    }
    /* Estados vacíos */
    if (reEmpty.test(clase)) { el.classList.add('ui-vacio'); }
    /* Cargando */
    if (reCarga.test(clase) && /cargando|loading/i.test(textoDe(el))) {
      el.classList.add('ui-cargando');
      el.setAttribute('aria-busy', 'true');
    }
    /* Campos */
    if (el.tagName === 'SELECT') { el.classList.add('ui-select'); }
    else if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') { el.classList.add('ui-input'); }
    /* Tablas */
    else if (el.tagName === 'TABLE') { prepararTabla(el); }
  }

  /* ------------------------------------------------------- 2. pestañas */
  function prepararPestanas() {
    lista('[role="tablist"]').forEach(function (tablist) {
      if (tablist.getAttribute('data-ui-tabs') === '1') { return; }
      tablist.setAttribute('data-ui-tabs', '1');
      tablist.classList.add('ui-tabs');
      var tabs = lista('[role="tab"]', tablist);
      tabs.forEach(function (tab, indice) {
        tab.classList.add('ui-tab');
        if (!tab.id) { tab.id = 'ui-tab-' + (++contadorInstancia); }
        if (!tab.hasAttribute('tabindex')) {
          tab.setAttribute('tabindex', tab.getAttribute('aria-selected') === 'true' ? '0' : '-1');
        }
        if (!tab.hasAttribute('aria-controls')) {
          var panel = document.getElementById(tab.getAttribute('aria-controls') || '');
          if (panel) { tab.setAttribute('aria-controls', panel.id); }
        }
      });
      lista('[role="tabpanel"]').forEach(function (panel) {
        panel.classList.add('ui-tabpanel');
      });
      tablist.addEventListener('keydown', function (evento) {
        var teclas = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
        if (teclas.indexOf(evento.key) < 0) { return; }
        var actuales = lista('[role="tab"]', tablist).filter(function (t) {
          return t.offsetParent !== null || t.getClientRects().length > 0;
        });
        if (!actuales.length) { return; }
        var activo = document.activeElement;
        var pos = actuales.indexOf(activo);
        if (pos < 0) { pos = 0; }
        var destino = pos;
        if (evento.key === 'ArrowRight') { destino = (pos + 1) % actuales.length; }
        if (evento.key === 'ArrowLeft') { destino = (pos - 1 + actuales.length) % actuales.length; }
        if (evento.key === 'Home') { destino = 0; }
        if (evento.key === 'End') { destino = actuales.length - 1; }
        evento.preventDefault();
        actuales[destino].focus();
        actuales[destino].click();
      });
      tablist.addEventListener('click', function (evento) {
        var tab = evento.target.closest('[role="tab"]');
        if (!tab) { return; }
        lista('[role="tab"]', tablist).forEach(function (t) {
          t.setAttribute('tabindex', t === tab ? '0' : '-1');
        });
      });
    });
  }

  /* -------------------------------------------------------- 3. tablas */
  function prepararTabla(tabla) {
    if (tabla.getAttribute('data-ui-tabla') === '1') { return; }
    if (tabla.closest('[role="dialog"], .ui-dialogo, .modal, [class*="modal"], .b2-nodo-modal')) {
      return;
    }
    /* Los documentos para imprimir/exportar (informe, board pack, reporte
       generado) conservan su composición: no se les inyectan controles. */
    if (tabla.closest(NO_METERTABLAS)) { return; }
    tabla.setAttribute('data-ui-tabla', '1');
    tabla.classList.add('ui-table');
    /* Encabezados con scope para lectores de pantalla. */
    lista('thead th', tabla).forEach(function (th) {
      if (!th.hasAttribute('scope')) { th.setAttribute('scope', 'col'); }
    });
    var padre = tabla.parentElement;
    if (padre) {
      var clasePadre = String(padre.className || '');
      if (/(scroll|overflow|tabla|table)/i.test(clasePadre)) {
        padre.classList.add('ui-table-wrap');
        var alto = window.getComputedStyle(padre).maxHeight;
        if (alto && alto !== 'none') { padre.classList.add('ui-table-wrap--alto'); }
      } else {
        tabla.classList.add('ui-table-suelto');
      }
    }
    tabla.dataset.uiFilas = '';
    registrarTabla(tabla);
  }

  function textoFila(fila) {
    return normalizar(textoDe(fila));
  }

  function registrarTabla(tabla) {
    if (tabla.dataset.uiRegistrada === '1') { return; }
    tabla.dataset.uiRegistrada = '1';
    tablasRegistradas.push(tabla);
  }

  function crearBarraTabla(tabla) {
    if (tabla.getAttribute('data-ui-barra') === '1') { return; }
    var thead = uno('thead', tabla);
    var tbody = uno('tbody', tabla);
    if (!thead || !tbody) { return; }
    var filas = lista('tr', tbody).filter(function (f) { return lista('td', f).length > 0; });
    if (filas.length < 3) { return; }
    if (lista('th', thead).length < 2) { return; }

    var contenedor = tabla.closest('.ui-table-wrap') || tabla;
    var barra = crear('div', {
      clase: 'ui-tabla-barra',
      atributos: { 'data-ui-barra-tabla': '1', role: 'group', 'aria-label': 'Filtros de la tabla' }
    });
    var buscador = crear('div', { clase: 'ui-buscar' });
    var entrada = crear('input', {
      atributos: {
        type: 'search',
        placeholder: 'Buscar en la tabla…',
        'aria-label': 'Buscar filas en esta tabla',
        'data-ui-buscar': '1',
        autocomplete: 'off'
      }
    });
    buscador.appendChild(entrada);
    barra.appendChild(buscador);

    /* Chips de estado a partir de las píldoras visibles en el cuerpo.
       Se descartan valores numéricos (contadores) y etiquetas de una sola
       fila: filtrar por «0» o por un identificador no aporta. */
    var estados = {};
    filas.forEach(function (fila) {
      lista('.ui-badge', fila).forEach(function (b) {
        var t = textoDe(b);
        if (!t || t.length < 3 || t.length > 42) { return; }
        if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s/.()\-]{2,40}$/.test(t)) { return; }
        if (/^(no|sí|si|n\/a|total|todos|todas)$/i.test(t)) { return; }
        estados[t] = (estados[t] || 0) + 1;
      });
    });
    var claves = Object.keys(estados)
      .filter(function (clave) { return estados[clave] >= 2; })
      .sort(function (a, b) { return estados[b] - estados[a]; })
      .slice(0, 6);
    var zonaEstados = null;
    if (claves.length) {
      zonaEstados = crear('div', { clase: 'ui-filtro-estado', atributos: { 'aria-label': 'Filtrar por estado' } });
      claves.forEach(function (clave) {
        var boton = crear('button', {
          texto: clave,
          atributos: { type: 'button', 'aria-pressed': 'false', title: 'Filtrar: ' + clave }
        });
        boton.addEventListener('click', function () {
          var activo = boton.getAttribute('aria-pressed') === 'true';
          lista('button', zonaEstados).forEach(function (b) {
            b.setAttribute('aria-pressed', 'false');
          });
          boton.setAttribute('aria-pressed', activo ? 'false' : 'true');
          aplicarFiltro(tabla);
        });
        zonaEstados.appendChild(boton);
      });
      barra.appendChild(zonaEstados);
    }

    var cuenta = crear('span', {
      clase: 'ui-cuenta',
      atributos: { 'aria-live': 'polite', 'data-ui-cuenta': '1' }
    });
    cuenta.textContent = filas.length + ' filas';
    barra.appendChild(cuenta);
    var limpiar = crear('button', {
      clase: 'ui-btn ui-btn--sm ui-btn--ghost',
      texto: '✕ Limpiar',
      atributos: { type: 'button', 'data-ui-limpiar': '1', title: 'Quitar los filtros de esta tabla' }
    });
    limpiar.addEventListener('click', function () {
      entrada.value = '';
      if (zonaEstados) {
        lista('button', zonaEstados).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
      }
      aplicarFiltro(tabla);
      entrada.focus();
    });
    barra.appendChild(limpiar);
    entrada.addEventListener('input', function () { aplicarFiltro(tabla); });

    contenedor.parentNode.insertBefore(barra, contenedor);
    tabla.setAttribute('data-ui-barra', '1');
    tabla._uiBarra = { barra: barra, entrada: entrada, cuenta: cuenta, estados: zonaEstados };
    prepararOrden(tabla);
    aplicarFiltro(tabla);
  }

  function filaSinResultados(tabla, columnas) {
    var fila = crear('tr', { clase: 'ui-fila-vacia', atributos: { 'aria-hidden': 'false' } });
    var celda = crear('td', {
      texto: 'Sin coincidencias para el filtro aplicado.',
      atributos: { colspan: String(Math.max(1, columnas)) }
    });
    celda.className = 'ui-nota';
    celda.style.textAlign = 'center';
    celda.style.padding = '18px 10px';
    fila.appendChild(celda);
    return fila;
  }

  function aplicarFiltro(tabla) {
    var datos = tabla._uiBarra;
    var tbody = uno('tbody', tabla);
    if (!datos || !tbody) { return; }
    var consulta = normalizar(datos.entrada.value);
    var activos = [];
    if (datos.estados) {
      lista('button[aria-pressed="true"]', datos.estados).forEach(function (b) {
        activos.push(normalizar(textoDe(b)));
      });
    }
    var filas = lista('tr', tbody).filter(function (f) {
      return !f.classList.contains('ui-fila-vacia');
    });
    var visibles = 0;
    filas.forEach(function (fila) {
      var texto = textoFila(fila);
      var coincide = !consulta || texto.indexOf(consulta) >= 0;
      if (coincide && activos.length) {
        coincide = activos.some(function (estado) { return texto.indexOf(estado) >= 0; });
      }
      fila.classList.toggle('ui-fila-oculta', !coincide);
      if (coincide) { visibles++; }
    });
    var vacia = uno('.ui-fila-vacia', tbody);
    if (vacia) { vacia.parentNode.removeChild(vacia); }
    if (!visibles) {
      var columnas = lista('tr', tbody).length ? lista('td', lista('tr', tbody)[0]).length : 1;
      if (consulta || activos.length) { tbody.appendChild(filaSinResultados(tabla, columnas)); }
    }
    datos.cuenta.textContent = visibles + ' de ' + filas.length + ' filas';
    var resumen = consulta || activos.length ? 'Filtro aplicado' : 'Sin filtro';
    datos.barra.setAttribute('aria-label', 'Filtros de la tabla. ' + resumen + '. ' +
      visibles + ' de ' + filas.length + ' filas visibles.');
    tabla.dataset.uiFilas = String(visibles);
  }

  function prepararOrden(tabla) {
    var thead = uno('thead', tabla);
    var tbody = uno('tbody', tabla);
    if (!thead || !tbody || thead.getAttribute('data-ui-orden-listo') === '1') { return; }
    thead.setAttribute('data-ui-orden-listo', '1');
    lista('th', thead).forEach(function (th, indice) {
      if (th.hasAttribute('colspan') || th.hasAttribute('rowspan')) { return; }
      var etiqueta = normalizar(textoDe(th));
      if (!etiqueta || /acciones|operaciones/.test(etiqueta)) { return; }
      th.setAttribute('data-ui-orden', String(indice));
      th.setAttribute('tabindex', '0');
      th.setAttribute('aria-sort', 'none');
      th.title = 'Ordenar por ' + textoDe(th);
      th.addEventListener('click', function () { alternarOrden(tabla, th, indice); });
      th.addEventListener('keydown', function (evento) {
        if (evento.key === 'Enter' || evento.key === ' ') {
          evento.preventDefault();
          alternarOrden(tabla, th, indice);
        }
      });
    });
  }

  function valorOrden(celda) {
    var texto = textoDe(celda);
    var limpio = texto.replace(/[%\s]/g, '').replace(/\./g, '').replace(',', '.');
    var numero = parseFloat(limpio.replace(/[^0-9.\-]/g, ''));
    return { texto: normalizar(texto), numero: isNaN(numero) ? null : numero };
  }

  function alternarOrden(tabla, th, indice) {
    var tbody = uno('tbody', tabla);
    if (!tbody) { return; }
    var filas = lista('tr', tbody).filter(function (f) {
      return !f.classList.contains('ui-fila-vacia') && lista('td', f).length > indice;
    });
    if (filas.length < 2) { return; }
    var previo = th.getAttribute('aria-sort');
    var ascendente = previo !== 'ascending';
    lista('thead th', tabla).forEach(function (otro) {
      if (otro !== th) { otro.setAttribute('aria-sort', 'none'); }
    });
    th.setAttribute('aria-sort', ascendente ? 'ascending' : 'descending');
    filas.sort(function (a, b) {
      var va = valorOrden(lista('td', a)[indice]);
      var vb = valorOrden(lista('td', b)[indice]);
      var resultado;
      if (va.numero !== null && vb.numero !== null) {
        resultado = va.numero - vb.numero;
      } else {
        resultado = va.texto.localeCompare(vb.texto, 'es', { numeric: true, sensitivity: 'base' });
      }
      return ascendente ? resultado : -resultado;
    });
    var ancla = uno('.ui-fila-vacia', tbody);
    filas.forEach(function (fila) {
      if (ancla) { tbody.insertBefore(fila, ancla); } else { tbody.appendChild(fila); }
    });
    aplicarFiltro(tabla);
  }

  /* Pestañas fijas sólo cuando el contenedor es lo bastante alto. */
  function revisarPestanasFijas() {
    lista('.ui-tabs').forEach(function (tabs) {
      var padre = tabs.parentElement;
      if (!padre) { return; }
      var alto = padre.getBoundingClientRect().height;
      tabs.classList.toggle('ui-tabs--fija',
        alto > window.innerHeight * 0.9);
    });
  }

  function revisarTablas() {
    lista('table', document).forEach(function (tabla) {
      if (tabla.closest('[role="dialog"], .ui-dialogo, .modal, [class*="modal"], .b2-nodo-modal')) {
        return;
      }
      if (tabla.getAttribute('data-ui-tabla') !== '1') { prepararTabla(tabla); }
      if (tabla.getAttribute('data-ui-tabla') !== '1') { return; }
      if (tabla._uiBarra) { aplicarFiltro(tabla); }
      else { crearBarraTabla(tabla); }
    });
  }

  /* ------------------------------------- 4. estados de carga / vacío */
  function marcarEstados(raiz) {
    var ambito = raiz || document;
    /* Bloqueos de carga que dicen «Cargando…» sin spinner propio. */
    lista('[class*="carga"], [class*="loading"], .ux42-loading', ambito).forEach(function (el) {
      if (el.closest('table, script')) { return; }
      var texto = normalizar(textoDe(el));
      if (/cargando|calculando|cargando/.test(texto) && !el.classList.contains('ui-cargando')) {
        el.classList.add('ui-cargando');
        el.setAttribute('aria-busy', 'true');
      }
    });
    /* Tablas en espera: fila única con «Cargando…». */
    lista('table tbody', ambito).forEach(function (tbody) {
      var filas = lista('tr', tbody);
      if (filas.length !== 1) { return; }
      var celdas = lista('td', filas[0]);
      if (celdas.length !== 1) { return; }
      if (/cargando|cargando/i.test(normalizar(textoDe(celdas[0])))) {
        tbody.setAttribute('aria-busy', 'true');
      } else if (tbody.getAttribute('aria-busy') === 'true') {
        tbody.removeAttribute('aria-busy');
      }
    });
  }

  /* --------------------------------------- 5. píxeles de la propia capa */
  function prepararHerramientas() {
    if (uno('body > .ui-arriba')) { return; }
    var main = uno('main');
    if (!main) { return; }

    var arriba = crear('button', {
      clase: 'ui-btn ui-arriba',
      texto: '↑',
      atributos: {
        type: 'button', title: 'Volver arriba', 'aria-label': 'Volver al inicio de la página',
        'data-ui-arriba': '1'
      }
    });
    arriba.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      var h1 = uno('h1');
      if (h1) {
        if (!h1.hasAttribute('tabindex')) { h1.setAttribute('tabindex', '-1'); }
        h1.focus({ preventScroll: true });
      }
    });
    document.body.appendChild(arriba);

    var herramientas = crear('div', {
      clase: 'ui-herramientas',
      atributos: { role: 'group', 'aria-label': 'Herramientas de vista' }
    });
    var densidad = crear('button', {
      clase: 'ui-btn',
      texto: '≣',
      atributos: {
        type: 'button', 'aria-pressed': 'false', title: 'Densidad compacta',
        'aria-label': 'Alternar densidad compacta de tablas', 'data-ui-densidad': '1'
      }
    });
    var atajos = crear('button', {
      clase: 'ui-btn',
      texto: '?',
      atributos: {
        type: 'button', title: 'Atajos del módulo',
        'aria-haspopup': 'dialog',
        'aria-label': 'Ver los atajos de teclado del módulo', 'data-ui-atajos': '1'
      }
    });
    herramientas.appendChild(atajos);
    herramientas.appendChild(densidad);
    document.body.appendChild(herramientas);

    function aplicarDensidad(activa) {
      document.body.classList.toggle('ui-compacto', activa);
      densidad.setAttribute('aria-pressed', activa ? 'true' : 'false');
      guardar(LS_DENSIDAD, activa ? '1' : '0');
    }
    if (leer(LS_DENSIDAD) === '1') { aplicarDensidad(true); }
    densidad.addEventListener('click', function () {
      aplicarDensidad(!document.body.classList.contains('ui-compacto'));
    });
    atajos.addEventListener('click', abrirAtajos);

    /* Mostrar «volver arriba» tras el primer scroll y sombra de cabecera. */
    var programado = false;
    window.addEventListener('scroll', function () {
      if (programado) { return; }
      programado = true;
      window.requestAnimationFrame(function () {
        programado = false;
        arriba.classList.toggle('ui-visible', window.scrollY > 420);
      });
    }, { passive: true });
  }

  function abrirAtajos() {
    var existente = uno('body > .ui-dialogo');
    if (existente) { existente.parentNode.removeChild(existente); }
    var dialogo = crear('div', {
      clase: 'ui-dialogo',
      atributos: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ui-atajos-titulo' }
    });
    var caja = crear('div', { clase: 'ui-dialogo-caja' });
    caja.appendChild(crear('h2', { texto: 'Atajos de este módulo', atributos: { id: 'ui-atajos-titulo' } }));
    caja.appendChild(crear('p', {
      clase: 'ui-sub',
      texto: 'Funcionan con el foco dentro de la página; no se activan mientras escribe en un campo. La tecla ? está reservada por la ayuda global.'
    }));
    var dl = crear('dl');
    var atajos = [
      ['Alt+F', 'Ir al buscador de la primera tabla'],
      ['Alt+T', 'Ir a la primera tabla de datos'],
      ['Alt+L', 'Limpiar los filtros de la tabla enfocada'],
      ['Flechas / Inicio / Fin', 'Navegar entre pestañas'],
      ['Esc', 'Cerrar este diálogo']
    ];
    atajos.forEach(function (par) {
      dl.appendChild(crear('dt', { texto: par[0] }));
      dl.appendChild(crear('dd', { texto: par[1] }));
    });
    caja.appendChild(dl);
    var pie = crear('div', { clase: 'ui-dialogo-pie' });
    var cerrar = crear('button', { clase: 'ui-btn ui-btn--pri', texto: 'Entendido', atributos: { type: 'button' } });
    cerrar.addEventListener('click', function () { dialogo.parentNode.removeChild(dialogo); });
    pie.appendChild(cerrar);
    caja.appendChild(pie);
    dialogo.appendChild(caja);
    dialogo.addEventListener('click', function (evento) {
      if (evento.target === dialogo) { dialogo.parentNode.removeChild(dialogo); }
    });
    dialogo.addEventListener('keydown', function (evento) {
      if (evento.key === 'Escape') {
        evento.stopPropagation();
        if (dialogo.parentNode) { dialogo.parentNode.removeChild(dialogo); }
      }
    });
    document.body.appendChild(dialogo);
    cerrar.focus();
  }

  /* ------------------------------------------------------- 6. toasts */
  function avisar(texto, tono, duracion) {
    if (!texto) { return; }
    var previo = uno('body > .ui-toast');
    if (previo) { previo.parentNode.removeChild(previo); }
    var toast = crear('div', {
      clase: 'ui-toast',
      texto: texto,
      atributos: { role: 'status', 'aria-live': 'polite' }
    });
    if (tono) { toast.setAttribute('data-ui-tono', tono); }
    document.body.appendChild(toast);
    window.requestAnimationFrame(function () { toast.classList.add('ui-visible'); });
    window.setTimeout(function () {
      toast.classList.remove('ui-visible');
      window.setTimeout(function () {
        if (toast.parentNode) { toast.parentNode.removeChild(toast); }
      }, 220);
    }, duracion || 3200);
  }

  /* ------------------------------------------------- 7. atajos globales */
  function prepararAtajos() {
    document.addEventListener('keydown', function (evento) {
      if (evento.defaultPrevented) { return; }
      if (enCampo(evento.target) && evento.key !== 'Escape') { return; }
      if (evento.key === 'Escape') {
        var dialogo = uno('body > .ui-dialogo');
        if (dialogo) { dialogo.parentNode.removeChild(dialogo); return; }
      }
      if (!evento.altKey) { return; }
      var tecla = evento.key.toLowerCase();
      if (tecla === 'f') {
        var buscador = uno('.ui-tabla-barra input[type="search"]');
        if (buscador) { evento.preventDefault(); buscador.focus(); buscador.select(); }
        else {
          var filtro = uno('.ui-toolbar input, main input[type="search"]');
          if (filtro) { evento.preventDefault(); filtro.focus(); }
        }
      }
      if (tecla === 't') {
        var primeraTabla = uno('main table.ui-table');
        if (primeraTabla) {
          evento.preventDefault();
          primeraTabla.setAttribute('tabindex', '-1');
          primeraTabla.focus();
          primeraTabla.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      }
      if (tecla === 'l') {
        var tablaFoco = document.activeElement;
        if (tablaFoco && tablaFoco.closest && tablaFoco.closest('table')) {
          var tabla = tablaFoco.closest('table');
          if (tabla._uiBarra) {
            evento.preventDefault();
            tabla._uiBarra.entrada.value = '';
            if (tabla._uiBarra.estados) {
              lista('button', tabla._uiBarra.estados).forEach(function (b) {
                b.setAttribute('aria-pressed', 'false');
              });
            }
            aplicarFiltro(tabla);
            abrirAvisoAtajo('Filtros de la tabla eliminados');
          }
        }
      }
    });
  }
  function abrirAvisoAtajo(texto) { avisar(texto, 'ok', 1800); }

  /* ------------------------------------- 8. observación de contenido */
  function observar() {
    if (!window.MutationObserver || !document.body) { return; }
    var programar = function () {
      if (pendiente) { return; }
      pendiente = window.setTimeout(function () {
        pendiente = null;
        try {
          marcarClases(document);
          prepararPestanas();
          revisarPestanasFijas();
          marcarEstados(document);
          revisarTablas();
          prepararHerramientas();
        } catch (e) { /* la UI de la página nunca debe romperse por la capa */ }
      }, 160);
    };
    observer = new MutationObserver(function (mutaciones) {
      for (var i = 0; i < mutaciones.length; i++) {
        var m = mutaciones[i];
        if (m.type === 'childList' && (m.addedNodes.length || m.removedNodes.length)) {
          programar();
          return;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  /* ------------------------------------------------------- 9. arranque */
  function iniciar() {
    var body = document.body;
    if (!body) { return; }
    if (body.getAttribute('data-ui-sin-mejoras') != null) { return; }
    body.classList.add('ui-e');
    try {
      marcarClases(document);
      prepararPestanas();
      revisarPestanasFijas();
      marcarEstados(document);
      revisarTablas();
      prepararHerramientas();
      prepararAtajos();
      observar();
    } catch (e) {
      /* Degradación silenciosa: la página sigue siendo 100 % funcional. */
      if (window.console && console.warn) {
        console.warn('[uiE] mejora progresiva desactivada:', e);
      }
    }
    body.classList.add('ui-e-listo');
  }

  window.UIE = {
    __instalado: true,
    version: VERSION,
    aplicar: function () { try { marcarClases(document); revisarTablas(); } catch (e) {} },
    avisar: avisar,
    filtrar: function (tabla) { aplicarFiltro(tabla); },
    abrirAtajos: abrirAtajos,
    tablas: function () { return tablasRegistradas.slice(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  } else {
    iniciar();
  }
})();
