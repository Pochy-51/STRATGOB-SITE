/* C1 · Cumplimiento regulatorio: matriz viva (sin lógica duplicada). */
(function () {
  "use strict";
  var API = "/api/cumplimiento";
  var seleccion = null;

  function $(id) { return document.getElementById(id); }

  function aviso(texto, error) {
    var caja = $("c1-aviso");
    if (!caja) { return; }
    caja.textContent = texto || "";
    caja.className = error ? "c1-aviso error" : "c1-aviso";
  }

  function pedir(url, opciones) {
    return fetch(url, Object.assign({ credentials: "same-origin" }, opciones || {}))
      .then(function (r) { return r.json().then(function (d) { return { http: r.status, datos: d }; }); })
      .catch(function () { return { http: 0, datos: { ok: false, error: "sin conexión" } }; });
  }

  function celda(fila, texto) {
    var td = document.createElement("td");
    td.textContent = texto;
    fila.appendChild(td);
    return td;
  }

  function kpi(etiqueta, valor, nota) {
    var caja = document.createElement("div");
    caja.className = "c1-kpi";
    var v = document.createElement("b");
    v.textContent = valor === null || valor === undefined ? "—" : String(valor);
    var l = document.createElement("span");
    l.textContent = etiqueta;
    caja.appendChild(v);
    caja.appendChild(l);
    if (nota) {
      var n = document.createElement("small");
      n.textContent = nota;
      caja.appendChild(n);
    }
    return caja;
  }

  function cargarResumen() {
    pedir(API + "/resumen").then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || "no se pudo cargar el resumen", true); return; }
      var s = r.datos.resumen;
      var contenedor = $("c1-kpis");
      contenedor.textContent = "";
      contenedor.appendChild(kpi("Obligaciones", s.total));
      contenedor.appendChild(kpi("Cubiertas", s.cubiertas, s.cobertura_pct + " %"));
      contenedor.appendChild(kpi("Vencidas", s.vencidas));
      contenedor.appendChild(kpi("Próximas", s.proximas));
      contenedor.appendChild(kpi("Alta pendientes", s.altas_pendientes));
    });
  }

  function cargarNormas() {
    pedir(API + "/normas").then(function (r) {
      if (!r.datos.ok) { return; }
      var sel = $("c1-norma");
      r.datos.normas.forEach(function (n) {
        var op = document.createElement("option");
        op.value = n.codigo;
        op.textContent = n.codigo + " · " + n.nombre;
        sel.appendChild(op);
      });
    });
  }

  function acciones(fila, obligacion) {
    var td = document.createElement("td");
    var ev = document.createElement("button");
    ev.type = "button";
    ev.textContent = "Evidencia";
    ev.addEventListener("click", function () {
      seleccion = obligacion;
      $("c1-obligacion").value = obligacion.codigo + " — " + obligacion.titulo;
      $("c1-evidencia").focus();
    });
    td.appendChild(ev);
    ["en_proceso", "cubierta", "excepcion"].forEach(function (estado) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = estado;
      b.addEventListener("click", function () {
        pedir(API + "/obligaciones/" + obligacion.id + "/estado", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ estado: estado })
        }).then(function () { cargarObligaciones(); cargarResumen(); });
      });
      td.appendChild(b);
    });
    fila.appendChild(td);
  }

  function cargarObligaciones() {
    var q = [];
    ["norma", "estado", "criticidad"].forEach(function (campo) {
      var v = $("c1-" + campo).value;
      if (v) { q.push(campo + "=" + encodeURIComponent(v)); }
    });
    pedir(API + "/obligaciones" + (q.length ? "?" + q.join("&") : "")).then(function (r) {
      var cuerpo = $("c1-tabla");
      cuerpo.textContent = "";
      if (!r.datos.ok) { aviso(r.datos.error || "no se pudieron cargar las obligaciones", true); return; }
      r.datos.obligaciones.forEach(function (o) {
        var fila = document.createElement("tr");
        celda(fila, o.codigo);
        celda(fila, o.norma);
        celda(fila, o.titulo);
        celda(fila, o.criticidad);
        celda(fila, o.estado);
        celda(fila, o.ultima_evidencia || "—");
        acciones(fila, o);
        cuerpo.appendChild(fila);
      });
      aviso(r.datos.total + " obligaciones");
    });
  }

  function cargarRadar() {
    pedir(API + "/radar?dias=30").then(function (r) {
      var lista = $("c1-radar");
      lista.textContent = "";
      if (!r.datos.ok) { return; }
      if (!r.datos.items.length) {
        var li = document.createElement("li");
        li.textContent = "Sin vencimientos en el horizonte.";
        lista.appendChild(li);
        return;
      }
      r.datos.items.forEach(function (i) {
        var li = document.createElement("li");
        li.textContent = i.estado === "vencida"
          ? "VENCIDA: " + i.codigo + " (" + Math.abs(i.dias) + " días)"
          : i.codigo + " vence en " + i.dias + " días";
        li.className = i.estado === "vencida" ? "c1-vencida" : "c1-proxima";
        lista.appendChild(li);
      });
    });
  }

  function guardarEvidencia(evento) {
    evento.preventDefault();
    if (!seleccion) { aviso("selecciona una obligación en la tabla", true); return; }
    pedir(API + "/obligaciones/" + seleccion.id + "/evidencia", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        evidencia: $("c1-evidencia").value,
        fuente: $("c1-fuente").value,
        responsable: $("c1-responsable").value
      })
    }).then(function (r) {
      if (!r.datos.ok) { aviso(r.datos.error || "no se pudo guardar", true); return; }
      aviso("Evidencia registrada");
      $("c1-evidencia").value = "";
      cargarObligaciones();
      cargarResumen();
      cargarRadar();
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    cargarNormas();
    cargarResumen();
    cargarObligaciones();
    cargarRadar();
    $("c1-refrescar").addEventListener("click", function () {
      cargarResumen(); cargarObligaciones(); cargarRadar();
    });
    $("c1-form").addEventListener("submit", guardarEvidencia);
  });
})();
