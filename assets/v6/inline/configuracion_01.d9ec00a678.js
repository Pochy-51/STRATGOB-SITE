/* V6.1 · ARQ-07: extraído de configuracion (bloque inline) */

(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var CFG = window.APP_CFG;
  var borrador = CFG.get();

  /* ---------- pestañas ---------- */
  var tabs = document.querySelectorAll('.ptab');
  Array.prototype.forEach.call(tabs, function (t) {
    t.addEventListener('click', function () {
      Array.prototype.forEach.call(tabs, function (x) {
        var on = (x === t);
        x.classList.toggle('on', on);
        x.setAttribute('aria-selected', on ? 'true' : 'false');
        var panel = $('p-' + x.getAttribute('data-p'));
        if (panel) panel.hidden = !on;
      });
    });
  });

  /* ---------- poblar selectores ---------- */
  (function poblar() {
    var sel = $('cf-idioma');
    sel.innerHTML = CFG.idiomas.map(function (l) {
      return '<option value="' + l.id + '">' + l.bandera + ' · ' + l.nombre + '</option>';
    }).join('');

    $('cf-moneda').innerHTML = CFG.monedas.map(function (m) {
      return '<option value="' + m + '">' + m + '</option>';
    }).join('');

    $('cf-fecha').innerHTML = CFG.formatosFecha.map(function (f) {
      return '<option value="' + f + '">' + f + '</option>';
    }).join('');

    $('cf-numero').innerHTML = CFG.formatosNumero.map(function (f) {
      return '<option value="' + f + '">' + f + '</option>';
    }).join('');
  })();

  /* ---------- cargar valores en el formulario ---------- */
  function cargarFormulario() {
    borrador = CFG.get();
    $('cf-idioma').value = borrador.idioma;
    $('cf-moneda').value = borrador.moneda;
    $('cf-fecha').value = borrador.formatoFecha;
    $('cf-numero').value = borrador.formatoNumero;
    $('cf-decimales').value = String(borrador.decimales);
    $('cf-zona').value = borrador.zonaHoraria;
    $('sw-tema').setAttribute('aria-checked', borrador.tema === 'oscuro' ? 'true' : 'false');
    $('sw-densidad').setAttribute('aria-checked', borrador.densidad === 'compacta' ? 'true' : 'false');
    $('sw-rail').setAttribute('aria-checked', borrador.rail === 'colapsado' ? 'true' : 'false');
    $('sw-toasts').setAttribute('aria-checked', borrador.toasts ? 'true' : 'false');
    $('ab-version').textContent = (window.APP_VERSION_ETIQUETA || '5.1');
    pintarPreview();
  }

  /* ---------- vista previa con los valores del borrador ----------
     Se calcula sin efectos secundarios: no guarda ni dispara aplicar().
     Respeta formato de número, decimales, moneda, idioma y zona horaria. */
  var SEP_NUM = {
    '1.234,56': { miles: '.', dec: ',' },
    '1,234.56': { miles: ',', dec: '.' },
    '1 234,56': { miles: ' ', dec: ',' }
  };
  var MESES = {
    es: ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],
    en: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
    fr: ['janv','févr','mars','avr','mai','juin','juil','août','sept','oct','nov','déc'],
    pt: ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez']
  };
  function dos2(n) { return (Number(n) < 10 ? '0' : '') + Number(n); }
  function fmtNumBorrador(v, dec) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    var d = (dec === undefined || dec === null) ? Number(borrador.decimales) : dec;
    var sep = SEP_NUM[borrador.formatoNumero] || SEP_NUM['1.234,56'];
    var neg = n < 0, abs = Math.abs(n), fijo = abs.toFixed(d), partes = fijo.split('.');
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, sep.miles);
    return (neg ? '-' : '') + partes[0] + (d > 0 && partes[1] ? sep.dec + partes[1] : '');
  }
  function fmtMonedaBorrador(v, dec) {
    return (borrador.moneda || 'RD$') + ' ' + fmtNumBorrador(v, dec);
  }
  function fmtMillonesBorrador(v) {
    return fmtMonedaBorrador(Number(v) / 1000000) + ' MM';
  }
  /* Partes de fecha/hora en la zona horaria del borrador. */
  function partesFecha(d, tz) {
    try {
      var f = new Intl.DateTimeFormat('es-DO', {
        timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      });
      var o = {};
      f.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
      return { a: o.year, m: o.month, d: o.day, h: o.hour === '24' ? '00' : o.hour, mi: o.minute };
    } catch (e) {
      return { a: String(d.getFullYear()), m: dos2(d.getMonth() + 1), d: dos2(d.getDate()),
               h: dos2(d.getHours()), mi: dos2(d.getMinutes()) };
    }
  }
  function aFechaLocal(v) {
    if (typeof v === 'string') {
      var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
      if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    }
    return new Date(v);
  }
  function fmtFechaBorrador(v, conHora) {
    var d = aFechaLocal(v);
    if (isNaN(d.getTime())) return '—';
    var p = partesFecha(d, borrador.zonaHoraria);
    var txt;
    switch (borrador.formatoFecha) {
      case 'aaaa-mm-dd': txt = p.a + '-' + p.m + '-' + p.d; break;
      case 'mm/dd/aaaa': txt = p.m + '/' + p.d + '/' + p.a; break;
      case 'dd-mmm-aaaa':
        txt = p.d + '-' + (MESES[borrador.idioma] || MESES.es)[Number(p.m) - 1] + '-' + p.a; break;
      default: txt = p.d + '/' + p.m + '/' + p.a;
    }
    if (conHora) txt += ' ' + p.h + ':' + p.mi;
    return txt;
  }
  function fmtTextoBorrador(clave) {
    var dic = (CFG.TEXTOS && CFG.TEXTOS[borrador.idioma]) || (CFG.TEXTOS && CFG.TEXTOS.es) || {};
    return dic[clave] || clave;
  }
  function pintarPreview() {
    $('pv-fecha').textContent = fmtFechaBorrador('2026-11-04', false);
    $('pv-fecha-hora').textContent = fmtFechaBorrador(new Date(2026, 10, 4, 14, 35), true);
    $('pv-numero').textContent = fmtNumBorrador(1234567.891, 2);
    $('pv-moneda').textContent = fmtMonedaBorrador(3272219.434);
    $('pv-millones').textContent = fmtMillonesBorrador(4000000000);
    $('pv-texto').textContent = fmtTextoBorrador('nav.compuertas') + ' · ' + fmtTextoBorrador('acc.guardar');
  }

  /* ---------- leer el formulario al borrador ---------- */
  function leerFormulario() {
    borrador.idioma = $('cf-idioma').value;
    borrador.moneda = $('cf-moneda').value;
    borrador.formatoFecha = $('cf-fecha').value;
    borrador.formatoNumero = $('cf-numero').value;
    borrador.decimales = Number($('cf-decimales').value);
    borrador.zonaHoraria = $('cf-zona').value;
    return borrador;
  }

  function aviso(tipo, texto) {
    var m = $('msg');
    m.className = 'msg on ' + tipo;
    m.textContent = texto;
    setTimeout(function () { m.className = 'msg'; }, 4000);
  }

  /* ---------- guardar ---------- */
  function guardarRegion() {
    leerFormulario();
    CFG.guardar(borrador);
    aviso('ok', 'Configuración guardada. Idioma: ' + borrador.idioma.toUpperCase()
      + ' · Fecha: ' + borrador.formatoFecha + ' · Número: ' + borrador.formatoNumero);
    $('cf-estado').textContent = 'Guardado';
    actualizarInterfaz();
  }

  /* ---------- interruptores ---------- */
  function conectarSwitch(id, campo, valorOn, valorOff) {
    $(id).addEventListener('click', function () {
      var on = this.getAttribute('aria-checked') !== 'true';
      this.setAttribute('aria-checked', on ? 'true' : 'false');
      var cambios = {};
      cambios[campo] = on ? valorOn : valorOff;
      CFG.guardar(cambios);
      borrador[campo] = cambios[campo];
    });
  }
  conectarSwitch('sw-tema', 'tema', 'oscuro', 'claro');
  conectarSwitch('sw-densidad', 'densidad', 'compacta', 'comoda');
  conectarSwitch('sw-rail', 'rail', 'colapsado', 'expandido');
  conectarSwitch('sw-toasts', 'toasts', true, false);

  /* ---------- interfaz Tríada (V6.0) ----------
     A diferencia de los demás interruptores, este cambia la estructura de la
     navegación: guarda la preferencia, la refleja en la clave que lee el
     armazón y recarga para aplicar el cambio de golpe. */
  function triadaActiva() {
    try {
      var crudo = window.localStorage.getItem('gestion_config');
      if (crudo) {
        var cfg = JSON.parse(crudo);
        if (cfg && cfg.triada === 'clasica') { return false; }
        if (cfg && cfg.triada === 'triada') { return true; }
      }
      return window.localStorage.getItem('gestion_triada') !== '0';
    } catch (e) { return true; }
  }
  function pintarTriada() {
    var b = $('sw-triada');
    if (b) { b.setAttribute('aria-checked', triadaActiva() ? 'true' : 'false'); }
  }
  (function conectarTriada() {
    var b = $('sw-triada');
    if (!b) { return; }
    pintarTriada();
    b.addEventListener('click', function () {
      var on = this.getAttribute('aria-checked') !== 'true';
      this.setAttribute('aria-checked', on ? 'true' : 'false');
      CFG.guardar({ triada: on ? 'triada' : 'clasica' });
      try { window.localStorage.setItem('gestion_triada', on ? '1' : '0'); } catch (e) {}
      aviso('ok', (on ? 'Interfaz Tríada V6.0 activada' : 'Interfaz clásica activada')
        + '. Recargando la página…');
      setTimeout(function () { location.reload(); }, 700);
    });
  })();

  /* ---------- eventos ---------- */
  ['cf-idioma', 'cf-moneda', 'cf-fecha', 'cf-numero', 'cf-decimales', 'cf-zona']
    .forEach(function (id) {
      $(id).addEventListener('change', function () {
        leerFormulario();
        pintarPreview();
      });
    });

  $('cf-aplicar').addEventListener('click', guardarRegion);
  $('ap-aplicar').addEventListener('click', function () {
    aviso('ok', 'Configuración de apariencia guardada.');
    actualizarInterfaz();
  });
  $('av-aplicar').addEventListener('click', function () {
    aviso('ok', 'Configuración de avisos guardada.');
  });

  function restablecer() {
    CFG.restablecer();
    cargarFormulario();
    pintarTriada();
    aviso('ok', 'Valores restablecidos: español, dd/mm/aaaa, 1.234,56, tema claro.');
    actualizarInterfaz();
  }
  $('cf-restablecer').addEventListener('click', restablecer);
  $('ap-restablecer').addEventListener('click', restablecer);
  $('av-restablecer').addEventListener('click', restablecer);

  /* ---------- datos del aplicativo ---------- */
  function cargarDatos() {
    function pedir(url) {
      return fetch(url).then(function (r) { return r.ok ? r.json() : null; });
    }
    Promise.all([pedir('/api/riesgos'), pedir('/api/cambios'), pedir('/api/demo/altas')])
      .then(function (r) {
        $('dt-riesgos').textContent = ((r[0] || {}).riesgos || []).length;
        $('dt-cambios').textContent = ((r[1] || {}).cambios || []).length;
        $('dt-altas').textContent = ((r[2] || {}).total || 0);
      })
      .catch(function () {});
  }
  $('dt-reset').addEventListener('click', function () {
    if (!window.confirm('¿Reiniciar el aplicativo? Se borrarán las altas guardadas.')) return;
    fetch('/api/demo/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        $('dt-estado').textContent = d && d.ok
          ? 'Reiniciado: ' + d.riesgos + ' riesgos y ' + d.cambios + ' RFC.'
          : 'No se pudo reiniciar.';
        cargarDatos();
      })
      .catch(function () { $('dt-estado').textContent = 'No se pudo reiniciar.'; });
  });

  /* ---------- aplicar al resto de la interfaz ---------- */
  function actualizarInterfaz() {
    CFG.aplicar();
    /* Si el shell ya está montado, se refrescan sus etiquetas traducidas */
    if (window.APP_SHELL && typeof APP_SHELL.refrescar === 'function') {
      try { APP_SHELL.refrescar(); } catch (e) {}
    }
  }

  cargarFormulario();
  cargarDatos();
  actualizarInterfaz();
})();
