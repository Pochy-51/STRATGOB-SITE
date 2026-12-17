/* ============================================================================
   Manual de Usuario · Plataforma de Planificación y Gestión Estratégica
   Interacción y accesibilidad  ·  manual.js
   ----------------------------------------------------------------------------
   Requiere: assets/datos.js (window.MANUAL) cargado antes que este archivo.
   Sin dependencias externas. Funciona también desde file:// (no usa fetch).

   Este archivo es el núcleo: utilidades, tema, rail lateral, migas de pan,
   aviso efímero y arranque. La interacción se completa con los scripts
   compañeros, que se cargan después y completan window.ManualUI:
     · manual_busqueda.js  búsqueda local y lightbox (secciones 5 y 6)
     · manual_extra.js     progreso/TOC, filtros, tablas, atajos y anclas (7-10)
   ========================================================================== */

(function () {
  "use strict";

  var M = window.MANUAL || {};
  var root = document.body.getAttribute("data-root") || "";
  var page = document.body.getAttribute("data-page") || "";
  var qs = new URLSearchParams(window.location.search);

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) { Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); }); }
    if (html != null) { n.innerHTML = html; }
    return n;
  }
  function url(path) { return root + path; }

  /* ----------------------------------------------------------- 1. Utilidades */
  var norm = (function () {
    var cache = {};
    return function (texto) {
      if (texto == null) return "";
      var s = String(texto);
      if (cache[s] != null) return cache[s];
      var r = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
      cache[s] = r;
      return r;
    };
  })();

  function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  var ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.2-3.2"></path></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"></path></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8Z"></path></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"></path><rect x="4" y="9" width="16" height="8" rx="2"></rect><path d="M7 17h10v4H7z"></path></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.5v.4"></path><path d="M12 17h.01"></path></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"></path><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"></path></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m0 0 6-6m-6 6 6 6"></path></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m0 0-6-6m6 6-6 6"></path></svg>',
    arrowUp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m0 0-6 6m6-6 6 6"></path></svg>',
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3H3v6M15 21h6v-6M3 3l7 7M21 21l-7-7"></path></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path><path d="M14 3v5h5"></path></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect></svg>',
    bot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"></rect><path d="M12 5V3M8 13h.01M16 13h.01M9.5 16.5h5"></path></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"></path><path d="M20 18v3H6.5A2.5 2.5 0 0 1 4 18.5"></path></svg>',
    flow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="6" height="5" rx="1.5"></rect><rect x="15" y="15" width="6" height="5" rx="1.5"></rect><path d="M6 9v5a2 2 0 0 0 2 2h7"></path></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5.5c0 4.6-3 7.7-7 9.5-4-1.8-7-4.9-7-9.5V6z"></path><path d="m9.5 12 1.8 1.8L15 10"></path></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5M12 8h.01"></path></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 4.3 2.6 17.8A1.6 1.6 0 0 0 4 20.2h16a1.6 1.6 0 0 0 1.4-2.4L13.7 4.3a1.9 1.9 0 0 0-3.4 0Z"></path><path d="M12 9v4M12 16.5h.01"></path></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5"></path></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path></svg>'
  };


  /* --------------------------------------------------------------- 2. Tema */
  var TEMA_CLAVE = "manual-pmo-tema";
  var mql = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function temaGuardado() {
    try {
      var cfg = JSON.parse(localStorage.getItem("gestion_config") || "null");
      if (cfg && cfg.tema === "oscuro") return "dark";
      if (cfg && cfg.tema === "claro") return "light";
      return localStorage.getItem(TEMA_CLAVE) || "auto";
    } catch (e) { return "auto"; }
  }
  function temaAplicado(pref) {
    if (pref === "auto") return mql && mql.matches ? "dark" : "light";
    return pref === "dark" ? "dark" : "light";
  }
  function aplicarTema(pref) {
    var final = temaAplicado(pref);
    document.documentElement.setAttribute("data-theme", final);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", final === "dark" ? "#0a1422" : "#003a70");
    $$("[data-theme-toggle]").forEach(function (b) {
      b.setAttribute("aria-pressed", final === "dark" ? "true" : "false");
      b.setAttribute("aria-label", final === "dark" ? "Activar tema claro" : "Activar tema oscuro");
      b.innerHTML = final === "dark" ? ICON.sun : ICON.moon;
    });
  }
  function iniciarTema() {
    var pref = temaGuardado();
    aplicarTema(pref);
    $$("[data-theme-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        var actual = temaAplicado(temaGuardado());
        var nuevo = actual === "dark" ? "light" : "dark";
        try {
          localStorage.setItem(TEMA_CLAVE, nuevo);
          var cfg = JSON.parse(localStorage.getItem("gestion_config") || "null") || {};
          cfg.tema = nuevo === "dark" ? "oscuro" : "claro";
          localStorage.setItem("gestion_config", JSON.stringify(cfg));
          localStorage.setItem("gestion_tema", cfg.tema);
        } catch (e) { /* sin almacenamiento */ }
        aplicarTema(nuevo);
        aviso(nuevo === "dark" ? "Tema oscuro activado" : "Tema claro activado");
      });
    });
    if (mql) {
      var alCambiar = function () { if (temaGuardado() === "auto") aplicarTema("auto"); };
      if (mql.addEventListener) mql.addEventListener("change", alCambiar);
      else if (mql.addListener) mql.addListener(alCambiar);
    }
  }

  /* ------------------------------------------------------ 3. Rail lateral */
  function construirRail() {
    var nav = $("[data-rail-nav]");
    if (!nav || !M.procesos) return;

    function enlace(texto, href, activo, num) {
      var a = el("a", { "class": "br-rail__link", href: href });
      if (num != null) a.appendChild(el("span", { "class": "br-rail__num" }, String(num)));
      a.appendChild(el("span", null, texto));
      if (activo) a.setAttribute("aria-current", "page");
      return a;
    }

    nav.appendChild(enlace("Portada del manual", url("index.html"), page === "home"));

    (M.areas || []).forEach(function (area) {
      var grupo = el("div", { "class": "br-rail__group" });
      grupo.appendChild(el("span", null, area.nombre));
      var procs = (M.procesos || []).filter(function (p) { return p.area === area.id; });
      grupo.appendChild(el("span", { "class": "br-count" }, String(procs.length)));
      nav.appendChild(grupo);
      procs.forEach(function (p) {
        var activo = page === "proceso" && String(p.n) === String(document.body.getAttribute("data-proceso"));
        nav.appendChild(enlace(p.titulo, url(p.archivo), activo, p.n));
      });
    });

    nav.appendChild(el("div", { "class": "br-rail__group" }, "Catálogos y referencia"));
    [["catalogo37", "Catálogo de los 50 procesos"],
     ["procesos_complementarios", "Guías de proceso"],
     ["interfaces", "Interfaces de la plataforma"],
     ["operacion_estrategica", "Operación estratégica"],
     ["asistentes", "Asistentes IA"],
     ["glosario", "Glosario"],
     ["anexos", "Anexos y soporte"]].forEach(function (item) {
      nav.appendChild(enlace(item[1], url(item[0] + ".html"), page === item[0]));
    });

    var activo = nav.querySelector('[aria-current="page"]');
    if (activo) {
      var caja = $(".br-rail__nav");
      if (caja) {
        var y = activo.offsetTop - caja.clientHeight / 2;
        caja.scrollTop = Math.max(0, y);
      }
    }

    $$("[data-nav]").forEach(function (a) {
      if (a.getAttribute("data-nav") === page) a.setAttribute("aria-current", "page");
    });
  }

  var focoPrevioRail = null;
  function abrirRail() {
    var rail = $("[data-rail]");
    if (!rail) return;
    focoPrevioRail = document.activeElement;
    rail.classList.add("is-open");
    document.body.classList.add("rail-open");
    var scrim = $("[data-scrim]");
    if (scrim) scrim.hidden = false;
    $$("[data-rail-toggle]").forEach(function (b) { b.setAttribute("aria-expanded", "true"); });
    var primero = rail.querySelector("a, button");
    if (primero) primero.focus();
    document.addEventListener("keydown", trapRail);
  }
  function cerrarRail() {
    var rail = $("[data-rail]");
    if (!rail) return;
    rail.classList.remove("is-open");
    document.body.classList.remove("rail-open");
    var scrim = $("[data-scrim]");
    if (scrim) scrim.hidden = true;
    $$("[data-rail-toggle]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
    document.removeEventListener("keydown", trapRail);
    if (focoPrevioRail && focoPrevioRail.focus) focoPrevioRail.focus();
  }
  function trapRail(e) {
    if (e.key === "Escape") { e.preventDefault(); cerrarRail(); return; }
    if (e.key !== "Tab") return;
    var rail = $("[data-rail]");
    if (!rail) return;
    var focos = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', rail)
      .filter(function (n) { return n.offsetParent !== null; });
    if (!focos.length) return;
    var primero = focos[0];
    var ultimo = focos[focos.length - 1];
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  }
  function iniciarRail() {
    construirRail();
    $$("[data-rail-toggle]").forEach(function (b) { b.addEventListener("click", abrirRail); });
    $$("[data-rail-close]").forEach(function (b) { b.addEventListener("click", cerrarRail); });
    var scrim = $("[data-scrim]");
    if (scrim) scrim.addEventListener("click", cerrarRail);
    $$("[data-rail-nav] a").forEach(function (a) { a.addEventListener("click", function () { if (window.innerWidth <= 1023) cerrarRail(); }); });
    if (mql) {
      var cerrarEnGrande = function () { if (window.innerWidth > 1023) cerrarRail(); };
      window.addEventListener("resize", cerrarEnGrande);
    }
  }

  /* --------------------------------------------------- 4. Migas de pan */
  function construirMigas() {
    var cont = $("[data-breadcrumb]");
    if (!cont) return;
    var migas = [{ t: "Manual", href: url("index.html") }];
    if (page === "proceso") {
      var n = document.body.getAttribute("data-proceso");
      var proc = (M.procesos || []).filter(function (p) { return String(p.n) === String(n); })[0];
      if (proc) {
        var area = (M.areas || []).filter(function (a) { return a.id === proc.area; })[0];
        if (area) migas.push({ t: area.nombre, href: url("index.html#area-" + area.id) });
        migas.push({ t: "Proceso " + proc.n + " · " + proc.titulo });
      } else {
        migas.push({ t: "Proceso" });
      }
    } else if (page && page !== "home") {
      var etiquetas = { interfaces: "Interfaces", asistentes: "Asistentes IA", glosario: "Glosario", anexos: "Anexos y soporte", catalogo37: "Catálogo de 50 procesos", catalogo50: "Catálogo de 50 procesos", cadena: "Cadena de valor", operacion_estrategica: "Operación estratégica", procesos_complementarios: "Guías de proceso" };
      migas.push({ t: etiquetas[page] || document.title.split("·")[0].trim() });
    } else {
      migas = [{ t: "Manual de Usuario" }];
    }
    var ol = el("ol");
    migas.forEach(function (m, i) {
      var li = el("li");
      if (m.href) {
        li.appendChild(el("a", { href: m.href }, escapar(m.t)));
      } else {
        li.appendChild(el("span", i === migas.length - 1 ? { "aria-current": "page" } : null, escapar(m.t)));
      }
      ol.appendChild(li);
    });
    cont.appendChild(ol);
  }


  /* ------------------------------------- Aviso efímero (utilidad compartida) */
  var avisoTimer = null;
  function aviso(texto) {
    var caja = $("[data-toast]");
    if (!caja) return;
    caja.textContent = texto;
    caja.classList.add("is-visible");
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(function () { caja.classList.remove("is-visible"); }, 2400);
  }

  /* ----------------------------------------------------------- Arranque */
  function iniciar() {
    iniciarTema();
    construirMigas();
    iniciarRail();
    // El resto de la interacción se completa en manual_extra.js.
    if (window.ManualUI && typeof window.ManualUI.iniciarExtra === "function") {
      window.ManualUI.iniciarExtra();
    }
    document.documentElement.classList.add("br-js");
    document.body.setAttribute("data-ready", "true");
  }

  // API pública del manual; manual_busqueda.js y manual_extra.js la completan.
  // ``_interno`` comunica utilidades y ganchos de arranque entre los scripts.
  window.ManualUI = {
    aviso: aviso,
    _interno: {
      util: { $: $, $$: $$, el: el, url: url, norm: norm, escapar: escapar, iconos: ICON }
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
