/* ============================================================================
   Manual de Usuario · STRATGOB
   Interacción y accesibilidad  ·  manual_extra.js
   ----------------------------------------------------------------------------
   Complemento de manual.js: progreso de lectura y TOC (7), filtros (8), tablas
   responsivas (9) y atajos, impresión, anclas y avisos (10).
   Requiere: assets/datos.js, assets/manual.js y assets/manual_busqueda.js.
   Define window.ManualUI.iniciarExtra; manual.js la invoca al arrancar.
   ========================================================================== */
(function () {
  "use strict";

  var U = window.ManualUI;
  var util = U._interno.util;
  var $ = util.$, $$ = util.$$, el = util.el;
  var norm = util.norm, escapar = util.escapar;

  /* ---------------------------------------- 7. Progreso, TOC y scrollspy */
  function iniciarProgreso() {
    var barra = $("[data-progress]");
    if (!barra) return;
    var btn = $("[data-backtop]");
    var actualizar = function () {
      var alto = document.documentElement.scrollHeight - window.innerHeight;
      var pct = alto > 0 ? Math.min(1, Math.max(0, window.scrollY / alto)) : 0;
      barra.style.transform = "scaleX(" + pct.toFixed(4) + ")";
      if (btn) {
        if (window.scrollY > 420) btn.classList.add("is-visible");
        else btn.classList.remove("is-visible");
      }
    };
    window.addEventListener("scroll", actualizar, { passive: true });
    window.addEventListener("resize", actualizar);
    actualizar();
    if (btn) btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
      var main = $("#br-main");
      if (main) main.focus({ preventScroll: true });
    });
  }

  function iniciarToc() {
    var cont = $("[data-toc]");
    var fuente = $("[data-toc-source]");
    var aside = cont && cont.closest(".br-toc");
    if (!cont) return;
    if (!fuente) { if (aside) aside.hidden = true; return; }
    var secciones = $$("h2[id], h3[id]", fuente);
    if (secciones.length < 2) { if (aside) aside.hidden = true; return; }
    var ol = el("ol");
    secciones.forEach(function (h) {
      var li = el("li");
      var etiqueta = h.querySelector(".br-h2__label");
      var texto = etiqueta ? etiqueta.textContent : h.textContent;
      var a = el("a", { href: "#" + h.id }, escapar(texto.trim()));
      if (h.tagName === "H3") a.style.paddingLeft = "20px";
      li.appendChild(a);
      ol.appendChild(li);
    });
    cont.appendChild(ol);
    var enlaces = $$("a", cont);
    if (!("IntersectionObserver" in window)) return;
    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (ent) {
        if (!ent.isIntersecting) return;
        enlaces.forEach(function (a) {
          if (a.getAttribute("href") === "#" + ent.target.id) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-25% 0px -65% 0px", threshold: 0 });
    secciones.forEach(function (h) { observador.observe(h); });
  }

  /* ------------------------------------------------------ 8. Filtros */
  function iniciarFiltros() {
    $$("[data-filter]").forEach(function (cont) {
      var clave = cont.getAttribute("data-filter-key") || "grupo";
      var items = $$("[data-filter-item]", cont);
      if (!items.length) return;
      var botones = $$("[data-filter-btn]", cont);
      var input = $("[data-filter-search]", cont);
      var contador = $("[data-filter-count]", cont);
      var vacio = $("[data-filter-empty]", cont);
      var limpiar = $("[data-filter-clear]", cont);
      var estado = { valor: "todos", q: "" };

      items.forEach(function (it) {
        it.setAttribute("data-haystack", norm(
          (it.getAttribute("data-texto") || "") + " " + it.textContent
        ));
      });

      function aplicar(desdeHash) {
        var visibles = 0;
        items.forEach(function (it) {
          var okClave = estado.valor === "todos" || it.getAttribute("data-" + clave) === estado.valor;
          var okTexto = !estado.q || (it.getAttribute("data-haystack") || "").indexOf(estado.q) >= 0;
          var visible = okClave && okTexto;
          it.hidden = !visible;
          if (visible) visibles++;
        });
        // Bloques (por ejemplo, letras del glosario) sin elementos visibles
        $$("[data-filter-block]", cont).forEach(function (bloque) {
          var hay = $$("[data-filter-item]", bloque).some(function (n) { return !n.hidden; });
          bloque.hidden = !hay;
        });
        if (contador) contador.textContent = visibles;
        if (vacio) vacio.hidden = visibles > 0;
        if (!desdeHash) {
          var hash = [];
          if (estado.valor !== "todos") hash.push(clave + "=" + encodeURIComponent(estado.valor));
          if (estado.q) hash.push("q=" + encodeURIComponent(estado.q));
          var nuevo = hash.length ? "#" + hash.join("&") : "";
          if (window.history && history.replaceState) {
            history.replaceState(null, "", window.location.pathname + window.location.search + nuevo);
          }
        }
      }

      botones.forEach(function (b) {
        b.addEventListener("click", function () {
          botones.forEach(function (o) { o.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true");
          estado.valor = b.getAttribute("data-filter-value");
          aplicar();
        });
      });
      if (input) {
        input.addEventListener("input", function () {
          estado.q = norm(input.value);
          aplicar();
        });
      }
      if (limpiar) {
        limpiar.addEventListener("click", function () {
          estado.valor = "todos";
          estado.q = "";
          if (input) input.value = "";
          botones.forEach(function (o) { o.setAttribute("aria-pressed", o.getAttribute("data-filter-value") === "todos" ? "true" : "false"); });
          aplicar();
          if (input) input.focus();
        });
      }
      // Estado inicial desde el hash (#grupo=...&q=...)
      var inicial = String(window.location.hash || "").replace(/^#/, "");
      if (inicial && inicial.indexOf("=") > 0) {
        var params = new URLSearchParams(inicial);
        if (params.get(clave)) {
          estado.valor = params.get(clave);
          botones.forEach(function (o) { o.setAttribute("aria-pressed", o.getAttribute("data-filter-value") === estado.valor ? "true" : "false"); });
        }
        if (params.get("q") && input) { input.value = params.get("q"); estado.q = norm(input.value); }
      }
      aplicar(true);
    });
  }

  /* ------------------------------------------ 9. Tablas responsivas */
  function adaptarTablas() {
    // Refuerzo progresivo: cualquier tabla del contenido queda envuelta en un
    // contenedor con scroll y puede apilarse en pantallas pequeñas, aunque el
    // autor de la página haya olvidado .br-table-wrap o .br-table--stack.
    $$("main table.br-table, main .br-table").forEach(function (tabla) {
      if (tabla.tagName !== "TABLE") return;
      if (!tabla.parentNode.classList || !tabla.closest(".br-table-wrap")) {
        var wrap = document.createElement("div");
        wrap.className = "br-table-wrap";
        tabla.parentNode.insertBefore(wrap, tabla);
        wrap.appendChild(tabla);
      }
      if (!tabla.classList.contains("br-table--stack") && tabla.querySelector("thead th")) {
        tabla.classList.add("br-table--stack");
      }
    });
    $$("main table").forEach(function (tabla) {
      if (tabla.closest(".br-table-wrap")) return;
      var wrap = document.createElement("div");
      wrap.className = "br-table-wrap";
      tabla.parentNode.insertBefore(wrap, tabla);
      wrap.appendChild(tabla);
    });
    $$("main table").forEach(function (tabla) {
      var cabeceras = $$("thead th", tabla).map(function (th) { return th.textContent.trim(); });
      if (!cabeceras.length) return;
      $$("tbody tr", tabla).forEach(function (fila) {
        $$("td", fila).forEach(function (celda, i) {
          if (!celda.hasAttribute("data-label")) celda.setAttribute("data-label", cabeceras[i] || "");
        });
      });
    });
  }

  /* ---------------------------- 10. Atajos, imprimir, anclas y placeholders */
  function iniciarAtajos() {
    var escribiendo = function () {
      var t = document.activeElement;
      if (!t) return false;
      var tag = t.tagName.toLowerCase();
      return tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable;
    };
    document.addEventListener("keydown", function (e) {
      var meta = e.ctrlKey || e.metaKey;
      if (meta && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        U.abrirBusqueda("");
        return;
      }
      if (meta && (e.key === "p" || e.key === "P")) {
        // Se deja imprimir con Ctrl+P nativo; no se intercepta.
        return;
      }
      if (escribiendo()) return;
      if (e.key === "/" && !meta) {
        e.preventDefault();
        U.abrirBusqueda("");
      } else if (e.key === "?") {
        e.preventDefault();
        var ayuda = $("[data-help]");
        if (ayuda && typeof ayuda.showModal === "function" && !ayuda.open) ayuda.showModal();
      } else if (e.key === "t" && !e.altKey) {
        var boton = $("[data-theme-toggle]");
        if (boton) { e.preventDefault(); boton.click(); }
      } else if (e.key === "b" && !e.altKey) {
        var bt = $("[data-backtop]");
        if (bt) { e.preventDefault(); bt.click(); }
      } else if (e.key === "[" || e.key === "]") {
        var pager = $(".br-pager");
        if (pager) {
          var enlace = pager.querySelector(e.key === "[" ? ".br-pager__link--prev" : ".br-pager__link--next");
          if (enlace) { e.preventDefault(); window.location.href = enlace.getAttribute("href"); }
        }
      }
    });
    $$("[data-help]").forEach(function (dlg) {
      $$("[data-help-close]", dlg).forEach(function (b) {
        b.addEventListener("click", function () { if (typeof dlg.close === "function") dlg.close(); });
      });
      dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    });
    $$("[data-help-open]").forEach(function (b) {
      b.addEventListener("click", function () {
        var dlg = $("[data-help]");
        if (dlg && typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
      });
    });
    $$("[data-print]").forEach(function (b) {
      b.addEventListener("click", function () {
        var titulo = document.title;
        window.print();
        document.title = titulo;
      });
    });
  }

  function iniciarAnclas() {
    $$(".br-anchor-link").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-anchor") || (b.closest("section") || {}).id;
        if (!id) return;
        var destino = window.location.href.split("#")[0] + "#" + id;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(destino).then(function () {
            U.aviso("Enlace de la sección copiado");
          }).catch(function () { U.aviso("Enlace: " + destino); });
        } else {
          U.aviso("Enlace: " + destino);
        }
        if (history.replaceState) history.replaceState(null, "", "#" + id);
      });
    });
    if (window.location.hash) {
      var destino = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (destino) {
        if (destino.classList.contains("br-agent") || destino.classList.contains("br-term") || destino.classList.contains("br-iface")) {
          if (destino.tagName === "ARTICLE" || destino.tagName === "LI") destino.setAttribute("tabindex", "-1");
        }
        setTimeout(function () { destino.scrollIntoView({ block: "start" }); }, 60);
      }
    }
  }

  function quitarPlaceholders() {
    $$("[data-ocultar-vacio]").forEach(function (n) {
      if (!n.textContent.trim()) n.hidden = true;
    });
  }

  /* ------------------------------------------- Chrome de aplicación */
  function iniciarChromeAplicacion() {
    var rail = document.querySelector(".br-rail");
    if (!rail) return;
    document.body.classList.add("manual-con-shell");

    if (!rail.querySelector(".br-rail-brand")) {
      var marca = el("a", {
        "class": "br-rail-brand",
        href: (document.body.getAttribute("data-root") || "") + "index.html",
        title: "Volver a la portada del manual"
      });
      marca.innerHTML = '<img src="' + (document.body.getAttribute("data-root") || "") + '../assets/marca/isotipo.png" alt="" width="26" height="26" decoding="async">'
        + '<span class="br-rail-brand__txt"><span class="br-rail-brand__n">STRATGOB</span>'
        + '<span class="br-rail-brand__s">Manual de usuario</span></span>';
      rail.insertBefore(marca, rail.firstChild);
    }

    var acciones = document.querySelector(".br-topbar .br-actions");
    if (location.protocol !== "file:" && acciones && !acciones.querySelector(".br-app-link")) {
      var enlace = el("a", {
        "class": "br-app-link",
        href: (document.body.getAttribute("data-root") || "") + "index.html",
        title: "Volver a la portada del manual",
        "aria-label": "Volver a la portada del manual"
      });
      enlace.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" '
        + 'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        + '<path d="M19 12H5m0 0 6-6m-6 6 6 6"/></svg><span>Portada</span>';
      acciones.insertBefore(enlace, acciones.firstChild);
    }

    function pintar(nombre, logo) {
      nombre = String(nombre || "").trim();
      if (!nombre) return;
      /* En el rail se usa el nombre corto, igual que la marca del shell. */
      var corto = (window.APP_MARCA && window.APP_MARCA.corto)
        || (nombre.length > 24 ? "STRATGOB" : nombre);
      $$(".br-rail-brand__n, .br-topbar .br-brand__n").forEach(function (n) {
        n.textContent = corto;
      });
      $$(".br-topbar .br-brand__s").forEach(function (n) {
        n.textContent = "Manual de usuario";
      });
      $$(".br-rail__foot strong").forEach(function (n) {
        n.textContent = corto;
      });
      $$(".br-hero__org strong").forEach(function (n) {
        n.textContent = corto;
      });
      $$(".br-footer__brand p strong").forEach(function (n) {
        n.textContent = "Manual de usuario · " + corto;
      });
      if (logo) {
        $$(".br-rail-brand img, .br-topbar .br-brand img").forEach(function (img) {
          img.src = logo;
        });
      }
      var brand = document.querySelector(".br-topbar .br-brand");
      if (brand) brand.setAttribute("aria-label", "Manual de usuario de " + nombre + " — volver a la portada");
    }

    if (window.APP_MARCA && window.APP_MARCA.nombre) pintar(window.APP_MARCA.nombre);
    try {
      ((location.protocol === "file:") ? Promise.resolve({ok: false}) : fetch("/api/publico/identidad", { credentials: "same-origin" }))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.ok !== false && d.identidad) {
            pintar(d.identidad.nombre || (window.APP_MARCA || {}).nombre, d.identidad.logo || "");
          }
        })
        .catch(function () { /* identidad por defecto */ });
    } catch (e) { /* sin fetch */ }
  }

  /* ------------------------------------- Tema compartido con la aplicación */
  var CLAVE_APP = "gestion_config";

  function temaDeApp() {
    try {
      var cfg = JSON.parse(localStorage.getItem(CLAVE_APP) || "null");
      if (cfg && (cfg.tema === "oscuro" || cfg.tema === "claro")) return cfg.tema;
    } catch (e) { /* sin configuración */ }
    return null;
  }

  function guardarTemaDeApp(tema) {
    try {
      var cfg = JSON.parse(localStorage.getItem(CLAVE_APP) || "null") || {};
      cfg.tema = tema;
      localStorage.setItem(CLAVE_APP, JSON.stringify(cfg));
      localStorage.setItem("gestion_tema", tema);
    } catch (e) { /* sin almacenamiento */ }
  }

  function iniciarTemaCompartido() {
    var pref = temaDeApp();
    if (pref) {
      var oscuro = pref === "oscuro";
      document.documentElement.setAttribute("data-theme", oscuro ? "dark" : "light");
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", oscuro ? "#0a1422" : "#003a70");
      $$("[data-theme-toggle]").forEach(function (b) {
        b.setAttribute("aria-pressed", oscuro ? "true" : "false");
        b.setAttribute("aria-label", oscuro ? "Activar tema claro" : "Activar tema oscuro");
      });
    }
    /* manual.js ya aplicó su propio tema; aquí se refleja el mismo cambio en la app. */
    $$("[data-theme-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        var oscuro = document.documentElement.getAttribute("data-theme") === "dark";
        guardarTemaDeApp(oscuro ? "oscuro" : "claro");
      });
    });
  }

  /* --------------------------------------------------------- Orquestación */
  function iniciarExtra() {
    iniciarChromeAplicacion();
    iniciarTemaCompartido();
    adaptarTablas();
    U._interno.iniciarBusqueda();
    U._interno.iniciarLightbox();
    iniciarProgreso();
    iniciarToc();
    iniciarFiltros();
    U._interno.anclarGlosario();
    iniciarAtajos();
    iniciarAnclas();
    quitarPlaceholders();
  }

  window.ManualUI.iniciarExtra = iniciarExtra;
})();
