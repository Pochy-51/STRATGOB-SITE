/* RAID log consolidado: vista, supuestos, revisiones y exportación. */
(function () {
  "use strict";
  var datos = null;
  var editandoSupuesto = null;

  function $(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function txt(v) { return esc(v === null || v === undefined || v === "" ? "—" : v); }
  function num(v) { return Number(v || 0).toLocaleString("es-DO"); }
  function pct(v) { return Number(v || 0).toFixed(1) + " %"; }

  function aviso(msg) {
    var el = $("raid-aviso");
    el.textContent = msg || "";
    el.hidden = !msg;
  }

  function params() {
    var p = {};
    ["tipo", "estado", "proyecto"].forEach(function (k) {
      var v = $("raid-f-" + k).value.trim();
      if (v) p[k] = v;
    });
    return p;
  }

  function qs(p) {
    var s = Object.keys(p).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(p[k]); }).join("&");
    return s ? "?" + s : "";
  }

  function getJSON(url) {
    return fetch(url, { credentials: "same-origin" }).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, data: d }; });
    });
  }

  function tablaRAID() {
    var tb = $("raid-tabla").querySelector("tbody");
    var filas = (datos && datos.filas) || [];
    if (!filas.length) {
      tb.innerHTML = "<tr><td colspan='10'>Sin registros para el filtro.</td></tr>";
      return;
    }
    tb.innerHTML = filas.map(function (x) {
      return "<tr><td><span class='raid-badge " + esc(x.tipo) + "'>" + esc(x.tipo) + "</span></td>" +
        "<td>" + txt(x.id) + "</td><td>" + txt(x.proyecto) + "</td><td>" + txt(x.titulo) +
        "</td><td>" + txt(x.dueno) + "</td><td>" + txt(x.estado) +
        (x.vencido ? " <span class='raid-badge vencido'>Vencido</span>" : "") +
        "</td><td>" + txt(x.prioridad) + "</td><td>" + txt(x.fecha_compromiso) +
        "</td><td>" + (x.dias_antiguedad === null || x.dias_antiguedad === undefined ? "—" : num(x.dias_antiguedad) + " d") +
        "</td><td>" + txt(x.accion) + "</td></tr>";
    }).join("");
  }

  function tablaSupuestos() {
    var tb = $("raid-tabla-sup").querySelector("tbody");
    var filas = (datos && datos.supuestos) || [];
    $("raid-sup-estado").textContent = filas.length + " supuesto(s).";
    if (!filas.length) {
      tb.innerHTML = "<tr><td colspan='7'>Sin supuestos. Cree el primero.</td></tr>";
      return;
    }
    tb.innerHTML = filas.map(function (s) {
      return "<tr><td>" + txt(s.id) + "</td><td>" + txt(s.proyecto) + "</td><td>" + txt(s.descripcion) +
        "</td><td>" + txt(s.dueno) + "</td><td>" + txt(s.estado) + "</td><td>" + txt(s.fecha_vencimiento) +
        "</td><td><button class='raid-btn' data-edit-sup='" + esc(s.id) + "'>Editar</button> " +
        "<button class='raid-btn danger' data-del-sup='" + esc(s.id) + "'>Eliminar</button></td></tr>";
    }).join("");
    tb.querySelectorAll("[data-del-sup]").forEach(function (b) {
      b.addEventListener("click", function () { eliminarSupuesto(b.getAttribute("data-del-sup")); });
    });
    tb.querySelectorAll("[data-edit-sup]").forEach(function (b) {
      b.addEventListener("click", function () { abrirSupuesto(b.getAttribute("data-edit-sup")); });
    });
  }

  function tablaRevisiones() {
    var tb = $("raid-tabla-rev").querySelector("tbody");
    var filas = (datos && datos.revisiones) || [];
    $("raid-rev-estado").textContent = filas.length + " revisión(es).";
    if (!filas.length) {
      tb.innerHTML = "<tr><td colspan='6'>Sin revisiones registradas.</td></tr>";
      return;
    }
    tb.innerHTML = filas.map(function (r) {
      return "<tr><td>" + txt(r.id) + "</td><td>" + txt(r.fecha) + "</td><td>" + txt(r.proyecto) +
        "</td><td>" + txt(r.asistentes) + "</td><td>" + txt(r.agenda) + "</td><td>" + txt(r.estado) + "</td></tr>";
    }).join("");
  }

  function pintar() {
    if (!datos) return;
    var m = datos.metricas || {};
    $("raid-total").textContent = num(m.total);
    $("raid-abiertos").textContent = num(m.abiertos);
    $("raid-vencidos").textContent = num(m.vencidos);
    $("raid-cierre").textContent = pct(m.tasa_cierre_pct);
    $("raid-supuestos").textContent = num((m.por_tipo || {}).A || 0);
    tablaRAID(); tablaSupuestos(); tablaRevisiones();
    var sel = $("raid-f-estado");
    var actual = sel.value;
    sel.innerHTML = "<option value=''>Todos</option>";
    Object.keys(m.por_estado || {}).sort().forEach(function (e) {
      var o = document.createElement("option"); o.value = e; o.textContent = e; sel.appendChild(o);
    });
    sel.value = actual;
    var p = params();
    ["xlsx", "pdf", "csv"].forEach(function (f) {
      $("raid-" + f).href = "/api/raid/export" + qs(Object.assign({ formato: f }, p));
    });
  }

  function cargar() {
    aviso("");
    return getJSON("/api/raid" + qs(params())).then(function (x) {
      if (!x.ok || !x.data || !x.data.ok) {
        aviso((x.data && x.data.error) || "No se pudo cargar el RAID log.");
        return;
      }
      datos = x.data;
      pintar();
    }).catch(function () { aviso("Error de red al cargar el RAID log."); });
  }

  function abrirSupuesto(id) {
    editandoSupuesto = id || null;
    var s = id ? ((datos.supuestos || []).find(function (x) { return x.id === id; }) || {}) : {};
    $("raid-sup-titulo").textContent = id ? "Editar supuesto " + id : "Nuevo supuesto";
    $("raid-s-proyecto").value = s.proyecto || "";
    $("raid-s-dueno").value = s.dueno || "";
    $("raid-s-estado").value = s.estado || "Abierto";
    $("raid-s-alta").value = s.fecha_alta || new Date().toISOString().slice(0, 10);
    $("raid-s-validacion").value = s.fecha_validacion || "";
    $("raid-s-vencimiento").value = s.fecha_vencimiento || "";
    $("raid-s-descripcion").value = s.descripcion || "";
    $("raid-s-impacto").value = s.impacto || "";
    $("raid-s-evidencia").value = s.evidencia || "";
    $("raid-s-riesgo").value = s.vinculo_riesgo || "";
    $("raid-s-issue").value = s.vinculo_issue || "";
    $("raid-s-dependencia").value = s.vinculo_dependencia || "";
    $("raid-s-msg").textContent = "";
    $("raid-dialogo-sup").showModal();
  }

  function guardarSupuesto(ev) {
    ev.preventDefault();
    var payload = {
      proyecto: $("raid-s-proyecto").value, dueno: $("raid-s-dueno").value,
      estado: $("raid-s-estado").value, fecha_alta: $("raid-s-alta").value,
      fecha_validacion: $("raid-s-validacion").value,
      fecha_vencimiento: $("raid-s-vencimiento").value,
      descripcion: $("raid-s-descripcion").value, impacto: $("raid-s-impacto").value,
      evidencia: $("raid-s-evidencia").value,
      vinculo_riesgo: $("raid-s-riesgo").value,
      vinculo_issue: $("raid-s-issue").value,
      vinculo_dependencia: $("raid-s-dependencia").value
    };
    var url = "/api/raid/supuestos" + (editandoSupuesto ? "/" + encodeURIComponent(editandoSupuesto) : "");
    fetch(url, {
      method: editandoSupuesto ? "PUT" : "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) {
        $("raid-s-msg").textContent = (d.errores || [d.error || "No se pudo guardar."]).join(" ");
        return;
      }
      $("raid-dialogo-sup").close();
      cargar();
    }).catch(function () { $("raid-s-msg").textContent = "Error de red."; });
  }

  function eliminarSupuesto(id) {
    if (!window.confirm("¿Eliminar el supuesto " + id + "?")) return;
    fetch("/api/raid/supuestos/" + encodeURIComponent(id), { method: "DELETE", credentials: "same-origin" })
      .then(function (r) { return r.json(); }).then(function (d) {
        if (!d.ok) { aviso(d.error || "No se pudo eliminar."); return; }
        cargar();
      });
  }

  function nuevaRevision() {
    $("raid-r-fecha").value = new Date().toISOString().slice(0, 10);
    $("raid-r-proyecto").value = "";
    $("raid-r-estado").value = "Programada";
    $("raid-r-proximo").value = "";
    $("raid-r-asistentes").value = "";
    $("raid-r-agenda").value = "";
    $("raid-r-decisiones").value = "";
    $("raid-r-acciones").value = "";
    $("raid-r-msg").textContent = "";
    $("raid-dialogo-rev").showModal();
  }

  function guardarRevision(ev) {
    ev.preventDefault();
    var payload = {
      fecha: $("raid-r-fecha").value, proyecto: $("raid-r-proyecto").value,
      estado: $("raid-r-estado").value, proximo_control: $("raid-r-proximo").value,
      asistentes: $("raid-r-asistentes").value, agenda: $("raid-r-agenda").value,
      decisiones: $("raid-r-decisiones").value, acciones: $("raid-r-acciones").value
    };
    fetch("/api/raid/revisiones", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { $("raid-r-msg").textContent = d.error || "No se pudo guardar."; return; }
      $("raid-dialogo-rev").close();
      cargar();
    }).catch(function () { $("raid-r-msg").textContent = "Error de red."; });
  }

  function conectar() {
    $("raid-b-filtrar").addEventListener("click", cargar);
    $("raid-b-nuevo-sup").addEventListener("click", function () { abrirSupuesto(null); });
    $("raid-b-nueva-rev").addEventListener("click", nuevaRevision);
    $("raid-s-cancelar").addEventListener("click", function () { $("raid-dialogo-sup").close(); });
    $("raid-r-cancelar").addEventListener("click", function () { $("raid-dialogo-rev").close(); });
    $("raid-form-sup").addEventListener("submit", guardarSupuesto);
    $("raid-form-rev").addEventListener("submit", guardarRevision);
    $("raid-f-tipo").addEventListener("change", cargar);
    $("raid-f-estado").addEventListener("change", cargar);
    cargar();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", conectar);
  else conectar();
})();
