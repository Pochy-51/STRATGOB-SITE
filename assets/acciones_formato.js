/* Acciones comunes de formato: imprimir, enviar y guardar en el PC.
   Se carga en todas las interfaces de formato (motor de formatos y pantallas
   dedicadas). El código del formato se toma de <body data-formato="Fxx">;
   una página puede afinar el comportamiento publicando window.AF. */
(function () {
  'use strict';
  var cuerpo = document.body;
  var codigo = String(cuerpo.getAttribute('data-formato') || '').toUpperCase();

  function motor() {
    return (window.AF && window.AF.codigo) ? window.AF : null;
  }

  /* ---------------- Guardar en el PC (instantánea de la interfaz) -------- */
  function descargar(nombre, contenido, tipo) {
    var blob = new Blob([contenido], { type: tipo || 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 400);
  }

  function instantaneaHtml() {
    var main = document.querySelector('main') || document.body;
    var titulo = (document.querySelector('header h1') || {}).textContent || (codigo || 'formato');
    var hoy = new Date();
    var sello = hoy.getFullYear() + String(hoy.getMonth() + 1).padStart(2, '0') +
      String(hoy.getDate()).padStart(2, '0');
    var estilos = '' +
      '<style>body{font-family:"Segoe UI",Arial,sans-serif;color:#0f172a;margin:24px}' +
      'header{border-bottom:3px solid #003A70;padding-bottom:8px;margin-bottom:16px}' +
      'h1{color:#003A70;font-size:18pt;margin:0}' +
      'h2{color:#00529B;font-size:13pt;margin:18px 0 6px}' +
      '.card,.tarjeta{border:1px solid #e2e8f0;border-radius:8px;padding:10px 14px;margin-bottom:12px}' +
      'table{border-collapse:collapse;width:100%;font-size:10.5pt}th,td{border:1px solid #e2e8f0;padding:6px 8px;text-align:left}' +
      'input,select,textarea{border:1px solid #cbd5e1;border-radius:6px;padding:4px 6px;font-family:inherit}' +
      'button,[role="button"],.btn,a.btn{display:none!important}' +
      '.fd-toolbar,header .nav,.us-nav,.shell-nav{display:none!important}</style>';
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' +
      (codigo ? codigo + ' · ' : '') + String(titulo).trim() + '</title>' + estilos +
      '</head><body><header><div style="color:#00529B;font-weight:700;font-size:9pt">' +
      'PLATAFORMA DE GESTIÓN ESTRATÉGICA</div><h1>' + String(titulo).trim() +
      '</h1><div style="color:#5b6b80;font-size:9pt">Guardado el ' +
      new Date().toLocaleString('es-DO') + '</div></header>' + main.innerHTML +
      '</body></html>';
  }

  function guardar() {
    var m = motor();
    if (m && typeof m.guardar === 'function') { m.guardar(); return; }
    var hoy = new Date();
    var sello = hoy.getFullYear() + String(hoy.getMonth() + 1).padStart(2, '0') +
      String(hoy.getDate()).padStart(2, '0') + '-' +
      String(hoy.getHours()).padStart(2, '0') + String(hoy.getMinutes()).padStart(2, '0');
    descargar('formato-' + (codigo || 'PGE') + '-' + sello + '.html', instantaneaHtml());
  }

  /* ---------------- Imprimir --------------------------------------------- */
  function imprimir() {
    var m = motor();
    if (m && typeof m.imprimir === 'function') { m.imprimir(); return; }
    window.print();
  }

  /* ---------------- Enviar (SMTP del producto o correo local) ------------ */
  function modalEnvio() {
    if (document.getElementById('af-modal')) { return document.getElementById('af-modal'); }
    if (!codigo) { return null; }
    var capa = document.createElement('div');
    capa.id = 'af-modal';
    capa.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;' +
      'align-items:center;justify-content:center;z-index:9999';
    capa.innerHTML =
      '<div style="background:#fff;border-radius:12px;max-width:460px;width:92%;padding:18px 20px;' +
      'font-family:Segoe UI,Arial,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.25)">' +
      '<h3 style="margin:0 0 12px;color:#003A70;font-size:16px">Enviar ' + codigo + '</h3>' +
      '<label style="display:block;font-size:11.5px;font-weight:700;color:#003A70;margin-bottom:4px">Correo destino *</label>' +
      '<input id="af-destino" type="email" placeholder="nombre@banreservas.com" ' +
      'style="width:100%;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;font-family:inherit;margin-bottom:10px">' +
      '<label style="display:block;font-size:11.5px;font-weight:700;color:#003A70;margin-bottom:4px">Mensaje</label>' +
      '<textarea id="af-mensaje" style="width:100%;min-height:74px;padding:8px 10px;border:1px solid #e2e8f0;' +
      'border-radius:8px;font-family:inherit;margin-bottom:12px"></textarea>' +
      '<div style="display:flex;gap:10px;justify-content:flex-end">' +
      '<button type="button" id="af-cancelar" style="padding:8px 14px;border-radius:8px;border:1px solid #e2e8f0;' +
      'background:#fff;cursor:pointer;font-family:inherit;font-weight:700">Cancelar</button>' +
      '<button type="button" id="af-enviar" style="padding:8px 14px;border-radius:8px;border:1px solid #00529B;' +
      'background:#00529B;color:#fff;cursor:pointer;font-family:inherit;font-weight:700">Enviar</button></div>' +
      '<div id="af-estado" style="margin-top:10px;font-size:11.5px;color:#5b6b80"></div></div>';
    document.body.appendChild(capa);
    capa.querySelector('#af-cancelar').onclick = function () { capa.remove(); };
    capa.addEventListener('click', function (ev) { if (ev.target === capa) { capa.remove(); } });
    capa.querySelector('#af-enviar').onclick = function () {
      var destino = (capa.querySelector('#af-destino').value || '').trim();
      var mensaje = (capa.querySelector('#af-mensaje').value || '').trim();
      var estado = capa.querySelector('#af-estado');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(destino)) {
        estado.style.color = '#b91c1c';
        estado.textContent = 'Indique un correo válido.';
        return;
      }
      estado.style.color = '#5b6b80';
      estado.textContent = 'Enviando…';
      fetch('/api/formatos/' + encodeURIComponent(codigo) + '/enviar', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destino: destino,
          mensaje: mensaje,
          asunto: codigo + ' · ' + (document.title || 'Formato'),
          url: window.location.href
        })
      }).then(function (r) {
        return r.json().then(function (d) { return { status: r.status, datos: d }; });
      }).then(function (res) {
        var d = res.datos || {};
        if (d.enviado) {
          estado.style.color = '#065f46';
          estado.textContent = 'Enviado a ' + destino + '.';
          setTimeout(function () { capa.remove(); }, 1400);
          return;
        }
        estado.style.color = '#92400e';
        estado.textContent = (d.mensaje || 'No se pudo enviar con el servidor.') +
          ' Se abrirá su cliente de correo.';
        var asunto = encodeURIComponent(d.asunto || (codigo + ' · Formato'));
        var cuerpo = encodeURIComponent((mensaje ? mensaje + '\n\n' : '') + window.location.href);
        window.location.href = 'mailto:' + destino + '?subject=' + asunto + '&body=' + cuerpo;
      }).catch(function () {
        estado.style.color = '#b91c1c';
        estado.textContent = 'No se pudo contactar al servidor de envío.';
      });
    };
    return capa;
  }

  function enviar() {
    var m = motor();
    if (m && typeof m.enviar === 'function') { m.enviar(); return; }
    modalEnvio();
  }

  /* ---------------- Enganche de la barra ---------------------------------- */
  function barraFlotante() {
    if (document.getElementById('af-barra')) { return; }
    if (!codigo) { return; }
    var estilo = document.createElement('style');
    estilo.textContent = '#af-barra{position:fixed;right:18px;bottom:18px;z-index:9000;display:flex;' +
      'gap:8px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:8px;' +
      'box-shadow:0 10px 28px rgba(15,23,42,.18)}' +
      '#af-barra button{font-family:"Segoe UI",Arial,sans-serif;font-size:12px;font-weight:700;' +
      'border:1px solid #e2e8f0;background:#fff;color:#003A70;border-radius:8px;padding:8px 12px;' +
      'cursor:pointer}#af-barra button:hover{border-color:#0A7ABF}' +
      '#af-barra button.principal{background:#00529B;border-color:#00529B;color:#fff}' +
      '@media print{#af-barra{display:none!important}}';
    document.head.appendChild(estilo);
    var barra = document.createElement('div');
    barra.id = 'af-barra';
    barra.setAttribute('role', 'toolbar');
    barra.setAttribute('aria-label', 'Acciones del formato ' + codigo);
    barra.innerHTML = '<button type="button" id="af-b-imprimir">🖨 Imprimir</button>' +
      '<button type="button" id="af-b-enviar">✉ Enviar</button>' +
      '<button type="button" id="af-b-guardar" class="principal">⤓ Guardar en el PC</button>';
    document.body.appendChild(barra);
    barra.querySelector('#af-b-imprimir').onclick = imprimir;
    barra.querySelector('#af-b-enviar').onclick = enviar;
    barra.querySelector('#af-b-guardar').onclick = guardar;
  }

  function enlazar() {
    var bImprimir = document.getElementById('fm-print');
    var bEnviar = document.getElementById('fm-send');
    var bGuardar = document.getElementById('fm-save');
    if (bImprimir) { bImprimir.onclick = imprimir; }
    if (bEnviar) { bEnviar.onclick = enviar; }
    if (bGuardar) { bGuardar.onclick = guardar; }
    if (!bImprimir && !bEnviar && !bGuardar) { barraFlotante(); }
  }

  window.AF_ACCIONES = { imprimir: imprimir, guardar: guardar, enviar: enviar,
    descargar: descargar, instantanea: instantaneaHtml, codigo: codigo };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enlazar);
  } else {
    enlazar();
  }
})();
