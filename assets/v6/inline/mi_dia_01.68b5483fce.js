/* V6.1 · ARQ-07: extraído de mi_dia (bloque inline) */

(function () {
  'use strict';

  var FUENTES = [
    { clave: 'gob', url: '/api/gobernanza' },
    { clave: 'rie', url: '/api/riesgos' },
    { clave: 'iss', url: '/api/issues' },
    { clave: 'ben', url: '/api/beneficios' },
    { clave: 'dep', url: '/api/dependencias' },
    { clave: 'ses', url: '/api/sesion' },
    { clave: 'usu', url: '/api/usuarios' },
    { clave: 'mis', url: '/api/estrategia/mis-objetivos' },
    { clave: 'est', url: '/api/estrategia' },
    { clave: 'not', url: '/api/mi-dia/notificaciones' },
    { clave: 'reg', url: 'assets/registro_roles.json' }
  ];

  function esc(t) { return window.esc(t); }
  function n(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function leer(o, ruta, defecto) {
    try {
      var p = ruta.split('.'), v = o;
      for (var i = 0; i < p.length; i++) { if (v == null) { return defecto; } v = v[p[i]]; }
      return v == null ? defecto : v;
    } catch (e) { return defecto; }
  }
  function unidadBase(u) { return String(u || '').replace(/\s*\([^)]*\)\s*$/, '').trim(); }
  function unidadCodigo(u) { var m = String(u || '').match(/\(([A-Za-z0-9]+)\)/); return m ? m[1] : ''; }
  function coincideUnidad(txt, base, codigo) {
    var s = String(txt || '').toLowerCase();
    if (!s) { return false; }
    if (codigo && s.indexOf(codigo.toLowerCase()) >= 0) { return true; }
    var b = base.toLowerCase();
    return b.length > 2 && s.indexOf(b) >= 0;
  }

  function cargar() {
    return Promise.all(FUENTES.map(function (f) {
      return fetch(f.url, { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { return { clave: f.clave, datos: d }; })
        .catch(function () { return { clave: f.clave, datos: null }; });
    }));
  }

  /* ---------------- tira de correo sin clasificar ---------------- */
  /* Lee el campo sin_clasificar de la bandeja. Si la API falla o no hay
     pendientes, la tira se queda oculta y no deja hueco. */
  function pintarCorreoSinClasificar() {
    var tira = document.getElementById('md-correo');
    if (!tira) { return; }
    fetch('/api/comunicaciones/bandeja?sin_clasificar=1&limite=1',
          { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var total = Math.floor(n(leer(d, 'sin_clasificar', 0)));
        if (!total) { tira.hidden = true; return; }
        document.getElementById('md-correo-n').textContent = total;
        var detalle = document.getElementById('md-correo-d');
        if (detalle) {
          detalle.textContent = total === 1 ? 'mensaje esperando clasificación'
                                            : 'mensajes esperando clasificación';
        }
        tira.hidden = false;
      })
      .catch(function () { tira.hidden = true; });
  }

  /* ---------------- notificaciones que requieren acción ---------------- */
  function pintarNotificaciones(not) {
    var caja = document.getElementById('md-notif-caja');
    var lista = document.getElementById('md-notif');
    if (!caja || !lista) { return; }
    var items = (not && not.items) || [];
    if (!items.length) { caja.hidden = true; return; }
    caja.hidden = false;
    var contador = document.getElementById('md-notif-n');
    if (contador) { contador.textContent = n(not.no_leidas); }
    lista.innerHTML = items.slice(0, 8).map(function (i) {
      var sev = i.severidad === 'critica' ? 'crit' : 'warn';
      var url = i.accion_url || '#';
      return '<a class="obj ' + sev + '" href="' + esc(url) + '" data-notif="' + esc(i.id) + '">' +
        '<div class="c">' + esc(i.severidad || 'info') + ' · ' + esc(i.ts || '') + '</div>' +
        '<h3>' + esc(i.titulo || 'Notificación') + '</h3>' +
        '<div class="m"><span>' + esc(i.mensaje || '') + '</span>' +
        (i.accion_url ? '<span>Abrir ›</span>' : '') + '</div></a>';
    }).join('');
    Array.prototype.forEach.call(lista.querySelectorAll('[data-notif]'), function (a) {
      a.addEventListener('click', function () {
        var id = a.getAttribute('data-notif');
        if (!id) { return; }
        fetch('/api/mi-dia/notificaciones/' + encodeURIComponent(id) + '/leida',
              { method: 'POST', credentials: 'same-origin' }).catch(function () {});
        a.classList.remove('crit', 'warn');
        if (contador) {
          var restantes = Math.max(0, n(contador.textContent) - 1);
          contador.textContent = restantes;
        }
      });
    });
  }

  /* ---------------- perfil ---------------- */
  function resolverPerfil(reg, usuario, usuarios, mis) {
    var forzada = (new URLSearchParams(location.search)).get('vista');
    var perfiles = (reg && reg.perfiles) || [];
    function porId(id) {
      var p = perfiles.filter(function (x) { return x.id === id; })[0];
      return p || null;
    }
    if (forzada && porId(forzada)) { return porId(forzada); }

    var ficha = (usuarios || []).filter(function (u) { return u.usuario === usuario; })[0] || {};
    var cargo = String(ficha.cargo || '');
    var unidad = String(ficha.unidad || '');
    var propios = ((mis || {}).objetivos || []).length;

    if (propios > 0 && porId('objetivo')) { return porId('objetivo'); }
    if (porId('riesgo') && /riesgo|cumplim|auditor/i.test(unidad)) { return porId('riesgo'); }
    if (porId('proyecto') && /gerente de proyecto/i.test(cargo)) { return porId('proyecto'); }
    if (porId('gestion') && /director|comit[eé]/i.test(cargo)) { return porId('gestion'); }
    return porId((reg && reg.por_defecto) || 'general') || porId('general');
  }

  function construir(res) {
    var src = {};
    res.forEach(function (x) { src[x.clave] = x.datos || {}; });
    var gob = src.gob, rie = src.rie, iss = src.iss, ben = src.ben, dep = src.dep;
    var sesion = src.ses || {}, usuarios = (src.usu || {}).usuarios || [];
    var mis = src.mis || {}, est = src.est || {};
    var not = src.not || {};
    var reg = src.reg || {};
    var usuario = sesion.usuario || '';
    var ficha = usuarios.filter(function (u) { return u.usuario === usuario; })[0] || {};
    var perfil = resolverPerfil(reg, usuario, usuarios, mis);

    /* cabecera con identidad y perfil */
    var nombre = ficha.nombre || usuario || 'usuario';
    var cargo = ficha.cargo || '';
    document.getElementById('md-titulo').textContent = 'Mi día · ' + nombre;
    var perfilCaja = document.getElementById('md-perfil');
    var esTodo = perfil && perfil.id === 'todo';
    perfilCaja.innerHTML =
      '<span class="etq">Vista</span>' +
      '<span class="chip" title="' + esc((perfil || {}).descripcion || '') + '">' +
      esc((perfil || {}).etiqueta || 'General') + '</span>' +
      (esTodo ? '<a href="/mi_dia.html">Volver a mi vista</a>'
              : '<a href="/mi_dia.html?vista=todo">Ver todo el portafolio</a>');

    pintarNotificaciones(not);

    var objetivos = (mis.objetivos || []);
    var setObj = {};
    objetivos.forEach(function (o) { setObj[o.codigo] = true; });
    var filtra = perfil && perfil.filtro;
    var base = unidadBase(ficha.unidad), cod = unidadCodigo(ficha.unidad);
    var notaFiltro = '';

    /* cartera de objetivos propios: solo en el perfil que filtra por objetivos */
    if (perfil && perfil.filtro === 'mis-objetivos' && objetivos.length) {
      var caja = document.getElementById('md-cartera');
      caja.hidden = false;
      document.getElementById('md-n-obj').textContent = objetivos.length;
      document.getElementById('md-objetivos').innerHTML = objetivos.map(function (o) {
        var av = n(o.avance);
        return '<a class="obj" href="/objeto.html?tipo=objetivo&clave=' +
          encodeURIComponent(o.codigo) + '"><div class="c">' + esc(o.codigo) + '</div>' +
          '<h3>' + esc(o.nombre || o.descripcion || '') + '</h3>' +
          '<div class="m"><span class="pista"><i style="width:' +
          Math.max(0, Math.min(100, av)) + '%"></i></span><b>' + av.toFixed(0) + ' %</b></div>' +
          '<div class="m"><span>' + (o.beneficios || []).length + ' beneficios · ' +
          ((o.hijos || []).length) + ' subobjetivos</span><span>Abrir ›</span></div></a>';
      }).join('');
    }

    /* señales */
    var sGob = n(leer(gob, 'resumen.decisiones_pendientes', 0));
    var sDep = n(leer(dep, 'kpis.bloqueantes', 0));
    var sBen = n(leer(ben, 'kpis.en_riesgo', 0));
    var sRie = n(leer(rie, 'resumen.criticos', 0));
    var sIss = n(leer(iss, 'kpis.vencidos', 0));
    var sRiesgoCambio = sRie + sIss;
    var total = sGob + sDep + sBen + sRiesgoCambio;
    document.getElementById('md-senales').innerHTML =
      tarjeta('Decisiones de compuerta', sGob, 'Gobierno', '/gestion/gobernanza.html') +
      tarjeta('Dependencias bloqueantes', sDep, 'Portafolio', '/dependencias.html') +
      tarjeta('Riesgos críticos + issues vencidos', sRiesgoCambio, 'Riesgo y cambio', '/riesgos.html') +
      tarjeta('Beneficios en riesgo', sBen, 'Finanzas', '/beneficios.html') +
      '<a class="sen total" href="#"><div class="l">Señales abiertas</div>' +
      '<div class="v">' + total + '</div><div class="d">en toda la plataforma</div></a>';

    /* asuntos */
    var dec = [];
    (leer(gob, 'resumen.gates_con_bloqueos', []) || []).slice(0, 6).forEach(function (g) {
      dec.push({
        sev: n(g.bloqueantes) > 1 ? 'crit' : 'warn',
        ori: 'Compuerta ' + (g.compuerta || '') + ' · ' + (g.umbral || ''),
        tit: (g.proyecto_nombre || g.proyecto || 'Proyecto') + ' — ' + (g.compuerta_nombre || 'compuerta'),
        meta: n(g.bloqueantes) + ' bloqueante(s) · ' + String(g.causas || '').replace(/_/g, ' '),
        link: '/gestion/gobernanza.html'
      });
    });
    (leer(iss, 'issues', []) || []).filter(function (i) { return n(i.dias_habiles_restantes) < 0; })
      .slice(0, 4).forEach(function (i) {
        dec.push({
          sev: 'crit', ori: 'Issue vencido · ' + (i.prioridad || ''),
          tit: i.titulo || i.id,
          meta: (i.proyecto_nombre || '') + ' · responsable: ' + (i.responsable || 'sin asignar') +
                ' · ' + n(i.dias_habiles_restantes) + ' días hábiles',
          link: '/issues.html'
        });
      });

    var vig = [];
    var riesgosFuente = (leer(rie, 'riesgos', []) || []);
    var riesgosEst = (leer(est, 'riesgos', []) || []);
    riesgosFuente.filter(function (r) {
      return String(r.nivel || '') === 'Critico' || String(r.color || '') === 'rojo';
    }).slice(0, 4).forEach(function (r) {
      vig.push({
        sev: 'crit', ori: 'Riesgo ' + (r.nivel || '') + ' · ' + (r.categoria || ''),
        tit: (r.codigo ? r.codigo + ' · ' : '') + (r.proyecto_nombre || r.dominio || ''),
        meta: 'Dueño: ' + (r.dueno || 'sin asignar') + ' · severidad ' + n(r.severidad) +
              ' · ' + String(r.estado || ''),
        link: '/riesgos.html'
      });
    });
    (leer(ben, 'beneficios', []) || []).filter(function (b) {
      return b.pct_realizacion != null && n(b.pct_realizacion) < 50;
    }).slice(0, 4).forEach(function (b) {
      vig.push({
        sev: 'warn', ori: 'Beneficio · ' + (b.tipo || ''),
        tit: b.nombre_metrica || b.id,
        meta: (b.proyecto_nombre || '') + ' · realización ' + n(b.pct_realizacion).toFixed(0) +
              ' % · dueño: ' + (b.dueno_beneficio || 'sin asignar'),
        link: '/beneficios.html'
      });
    });
    (leer(dep, 'bloqueantes', []) || []).slice(0, 4).forEach(function (d) {
      vig.push({
        sev: d.critica ? 'crit' : 'warn', ori: 'Dependencia · afecta ' + (d.afecta_compuerta || ''),
        tit: (d.criterio_aceptacion || 'Dependencia bloqueante'),
        meta: 'Proveedor: ' + (d.dominio_proveedor || '—') + ' · dueño: ' + (d.dueno || 'sin asignar'),
        link: '/dependencias.html'
      });
    });

    /* filtros reales por perfil, con reserva si el filtro deja la columna vacía */
    if (filtra === 'mis-objetivos') {
      dec = dec.filter(function (x) {
        return (leer(gob, 'resumen.gates_con_bloqueos', []) || []).some(function (g) {
          return g.proyecto && objetivos.some(function (o) {
            return (o.iniciativas || []).some(function (i) { return i.proyecto === g.proyecto; });
          });
        });
      });
      var vigPersonal = [];
      objetivos.forEach(function (o) {
        (o.beneficios || []).forEach(function (b) {
          if (b.pct_realizacion != null && n(b.pct_realizacion) < 100) {
            vigPersonal.push({
              sev: n(b.pct_realizacion) < 50 ? 'warn' : 'warn',
              ori: 'Mi objetivo · ' + o.codigo,
              tit: b.nombre_metrica || b.codigo,
              meta: 'realización ' + n(b.pct_realizacion).toFixed(0) + ' % · ' +
                    (b.estado || 'sin estado'),
              link: '/objeto.html?tipo=objetivo&clave=' + encodeURIComponent(o.codigo)
            });
          }
        });
        riesgosEst.filter(function (r) { return r.objetivo_codigo === o.codigo; })
          .forEach(function (r) {
            vigPersonal.push({
              sev: String(r.severidad) === 'Alta' ? 'crit' : 'warn',
              ori: 'Riesgo de mi objetivo · ' + o.codigo,
              tit: r.evento || r.codigo,
              meta: 'severidad ' + (r.severidad || '—') + ' · ' + (r.estado || ''),
              link: '/objeto.html?tipo=objetivo&clave=' + encodeURIComponent(o.codigo)
            });
          });
      });
      if (vigPersonal.length) { vig = vigPersonal.slice(0, 12); }
      else { notaFiltro = 'sin asuntos personales todavía; se muestra la vigilancia global'; }
      if (!dec.length) { notaFiltro = notaFiltro || 'sin compuertas de tus objetivos; se muestra el total'; 
        dec = decGlobal(gob, iss); }
    } else if (filtra === 'mi-unidad' && (base || cod)) {
      var rieUni = vig.filter(function (x) { return x.ori.indexOf('Riesgo') === 0; })
        .filter(function (x) { return coincideUnidad(x.meta, base, cod); });
      var issUni = dec.filter(function (x) { return x.ori.indexOf('Issue') === 0; })
        .filter(function (x) { return coincideUnidad(x.meta, base, cod); });
      if (rieUni.length || issUni.length) {
        vig = rieUni.length ? rieUni : vig;
        dec = issUni.length ? issUni : dec;
      } else {
        notaFiltro = 'sin asuntos de tu unidad; se muestra el total';
      }
    }

    pintar('md-dec', 'md-c1', dec, 'Sin decisiones pendientes.');
    pintar('md-vig', 'md-c2', vig, 'Nada en vigilancia.');

    /* el orden de las columnas sigue al perfil */
    var orden = (perfil && perfil.orden) || [];
    var cols = document.getElementById('md-cols');
    cols.style.gridTemplateColumns = orden[0] === 'vigilancia' ? '1fr 1fr' : '1fr 1fr';
    var colDec = document.getElementById('col-decision');
    var colVig = document.getElementById('col-vigilancia');
    if (orden[0] === 'vigilancia') {
      colVig.style.order = '1'; colDec.style.order = '2';
    } else {
      colDec.style.order = '1'; colVig.style.order = '2';
    }

    var hoy = new Date();
    var f = hoy.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    document.getElementById('md-sub').innerHTML =
      esc(f.charAt(0).toUpperCase() + f.slice(1)) +
      (cargo ? ' · ' + esc(cargo) : '') +
      ' · <b>' + total + ' señales abiertas</b>' +
      (notaFiltro ? ' · ' + esc(notaFiltro) : '') +
      ' · construido con los datos vigentes del portafolio';
    document.getElementById('md-pie').innerHTML =
      'Fuentes: gobernanza, riesgos, issues, beneficios, dependencias, estrategia y notificaciones. ' +
      'Perfil aplicado: <b>' + esc((perfil || {}).etiqueta || 'General') + '</b>. ' +
      'Cada asunto enlaza a la pantalla donde se resuelve.';
    var main = document.querySelector('main');
    if (main) { main.setAttribute('data-gestion-fecha', hoy.toLocaleDateString('es-DO')); }
  }

  function decGlobal(gob, iss) {
    var out = [];
    (leer(gob, 'resumen.gates_con_bloqueos', []) || []).slice(0, 6).forEach(function (g) {
      out.push({ sev: n(g.bloqueantes) > 1 ? 'crit' : 'warn',
        ori: 'Compuerta ' + (g.compuerta || ''),
        tit: (g.proyecto_nombre || g.proyecto || 'Proyecto') + ' — ' + (g.compuerta_nombre || ''),
        meta: n(g.bloqueantes) + ' bloqueante(s) · ' + String(g.causas || '').replace(/_/g, ' '),
        link: '/gestion/gobernanza.html' });
    });
    return out;
  }

  function tarjeta(etiqueta, valor, grupo, enlace) {
    return '<a class="sen" href="' + enlace + '"><div class="l">' + esc(grupo) + '</div>' +
      '<div class="v' + (valor > 0 ? ' bad' : '') + '">' + valor + '</div>' +
      '<div class="d">' + esc(etiqueta) + '</div></a>';
  }

  function pintar(idCont, idCuenta, items, vacio) {
    var cont = document.getElementById(idCont);
    document.getElementById(idCuenta).textContent = items.length;
    if (!items.length) {
      cont.innerHTML = '<div class="vacio">' + esc(vacio) + '</div>';
      return;
    }
    cont.innerHTML = items.map(function (x) {
      return '<a class="it ' + x.sev + '" href="' + x.link + '">' +
        '<div class="cuerpo"><div class="ori">' + esc(x.ori) + '</div>' +
        '<h3>' + esc(x.tit) + '</h3><div class="meta">' + esc(x.meta) + '</div></div>' +
        '<span class="go">Abrir ›</span></a>';
    }).join('');
  }

  pintarCorreoSinClasificar();
  cargar().then(construir).catch(function () {
    document.getElementById('md-sub').textContent = 'No se pudo cargar el estado del portafolio.';
  });
})();
