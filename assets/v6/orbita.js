/* ============================================================================
   V6.0 · Tríada — capa 3: órbita del objeto
   ---------------------------------------------------------------------------
   Añade, sobre las pantallas que ya existen, la barra de órbita del objeto en
   el que se está. No modifica la página: inserta una banda al principio de
   <main> y resuelve el objeto padre.

   Hoy actúa sobre el expediente de proyecto (/proyecto.html?pid=…):
     Resumen · Decisión · Ejecución · Plan   +   «pertenece al objetivo X»

   El objetivo tiene su propia página (/objeto.html) y desde ella baja a sus
   proyectos, así que la navegación cruzada queda cerrada en los dos sentidos.
   ============================================================================ */
(function () {
  'use strict';
  if (window.APP_ORBITA) { return; }

  var ruta = (location.pathname || '').toLowerCase();
  var qs = new URLSearchParams(location.search);
  /* El expediente de proyecto usa ?id=; otras vistas usan ?pid= o ?proyecto=.
     Se aceptan los tres para que el enlace del objeto funcione siempre. */
  var pid = (qs.get('id') || qs.get('pid') || qs.get('proyecto') || '').toUpperCase();
  var esProyecto = /\/proyecto\.html$/.test(ruta) && pid;

  if (!esProyecto) {
    window.APP_ORBITA = { activa: false };
    return;
  }

  function esc(t) { return window.esc(t); }

  /* Sólo pestañas que abren ESTE proyecto. /evm.html evalúa el proyecto activo
     y no acepta identificador: meterla aquí mostraría datos de otro proyecto,
     así que queda fuera de la órbita (es una vista transversal). */
  var PESTANAS = [
    { id: 'resumen', titulo: 'Resumen', url: '/proyecto.html?id=' + encodeURIComponent(pid) },
    { id: 'decision', titulo: 'Decisión', url: '/proyecto.html?id=' + encodeURIComponent(pid) + '#gates' },
    { id: 'plan', titulo: 'Plan', url: '/gestion/cronograma.html?proyecto=' + encodeURIComponent(pid) }
  ];

  function barra() {
    var main = document.querySelector('main') || document.body;
    var caja = document.createElement('nav');
    caja.className = 'gestion-orbita';
    caja.setAttribute('aria-label', 'Órbita del proyecto');

    var etq = document.createElement('span');
    etq.className = 'gestion-orbita-etq';
    etq.textContent = 'Órbita';
    caja.appendChild(etq);

    PESTANAS.forEach(function (p, i) {
      var a = document.createElement('a');
      a.href = p.url;
      a.textContent = p.titulo;
      if (i === 0) {
        a.className = 'on';
        a.setAttribute('aria-current', 'page');
      }
      caja.appendChild(a);
    });

    var sube = document.createElement('span');
    sube.className = 'gestion-orbita-up';
    sube.id = 'gestionOrbitaObjetivo';
    sube.textContent = '—';
    caja.appendChild(sube);

    main.insertBefore(caja, main.firstChild);
    return caja;
  }

  function resolverObjetivo() {
    return fetch('/api/estrategia', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) { return null; }
        var ini = (d.iniciativas || []).filter(function (x) { return x.proyecto === pid; })[0];
        if (!ini) { return null; }
        var obj = (d.objetivos || []).filter(function (o) { return o.codigo === ini.objetivo_codigo; })[0];
        var prog = (d.programas || []).filter(function (p) { return p.codigo === ini.programa_codigo; })[0];
        return {
          objetivo: ini.objetivo_codigo ? {
            codigo: ini.objetivo_codigo,
            nombre: (obj && (obj.nombre || obj.descripcion)) || ini.objetivo_codigo
          } : null,
          programa: ini.programa_codigo ? {
            codigo: ini.programa_codigo,
            nombre: (prog && prog.nombre) || ini.programa_codigo
          } : null
        };
      })
      .catch(function () { return null; });
  }

  function arrancar() {
    if (document.getElementById('gestionOrbitaObjetivo')) { return; }
    barra();
    var hueco = document.getElementById('gestionOrbitaObjetivo');
    resolverObjetivo().then(function (r) {
      if (!r || (!r.objetivo && !r.programa)) {
        hueco.innerHTML = '<span class="gestion-orbita-sin">Sin objetivo asignado</span>';
        hueco.title = 'Este proyecto no aparece en ninguna iniciativa de un objetivo';
        return;
      }
      var partes = [];
      if (r.objetivo) {
        partes.push('<a href="/objeto.html?tipo=objetivo&clave=' +
          encodeURIComponent(r.objetivo.codigo) + '" title="Sube al objetivo">↑ ' +
          esc(r.objetivo.codigo) + '</a>');
      }
      if (r.programa) {
        partes.push('<a href="/objeto.html?tipo=programa&clave=' +
          encodeURIComponent(r.programa.codigo) + '" title="Ver el programa">' +
          esc(r.programa.codigo) + ' · ' + esc(r.programa.nombre) + '</a>');
      }
      hueco.innerHTML = partes.join(' <span class="gestion-orbita-sep">·</span> ');
    });
  }

  window.APP_ORBITA = { activa: true, arrancar: arrancar, pid: pid };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }
})();
