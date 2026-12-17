(function () {
  "use strict";
  var base = "/api/gobierno-portafolio";
  var conflictoActual = [];
  var recomendacionesActual = [];

  function $(id) { return document.getElementById(id); }
  function txt(v) { return v === null || v === undefined || v === "" ? "—" : String(v); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function fmtPct(v) { return v === null || v === undefined || !isFinite(Number(v)) ? "—" : Number(v).toFixed(1) + " %"; }
  function fmt(v) { return new Intl.NumberFormat("es-DO").format(num(v)); }
  function aviso(msg) { var a = $("gp-aviso"); a.hidden = !msg; a.textContent = msg || ""; }
  function setEstado(msg) { $("gp-recursos-estado").textContent = msg || ""; }

  function fetchJSON(url, opt) {
    return fetch(url, opt || {}).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, data: d }; });
    });
  }

  function cargarIndicadores() {
    fetchJSON(base + "/indicadores").then(function (x) {
      if (!x.ok || !x.data.ok) { aviso((x.data && x.data.error) || "No se pudieron cargar los indicadores."); return; }
      var d = x.data, roi = d.roi || {}, des = d.desviacion_estrategica || {};
      $("gp-roi").textContent = fmtPct(roi.roi_pct);
      $("gp-desviacion").textContent = des.disponible ? num(des.indice).toFixed(1) : "—";
      $("gp-roi-detalle").innerHTML = roi.disponible ?
        "<b>Beneficio:</b> RD$" + fmt(roi.beneficio_total) + "<br><b>Costo:</b> RD$" + fmt(roi.costo_total) +
        "<br><b>VAN:</b> RD$" + fmt(roi.van) + " · <b>TIR:</b> " + fmtPct(roi.tir_pct) +
        "<br><b>Payback:</b> " + txt(roi.payback_anios) + " años<br><span class='gp-note'>" + txt(roi.formula) + "</span>"
        : (roi.motivo || "No disponible");
      var comps = des.componentes || [];
      if (!des.disponible) {
        $("gp-desviacion-detalle").textContent = des.motivo || "No disponible";
      } else {
        var html = "<b>Índice:</b> " + num(des.indice).toFixed(2) + "/100 · <b>Cobertura:</b> " + fmtPct(des.cobertura_pct) + "<div style='margin-top:6px'></div>";
        comps.slice(0, 8).forEach(function (c) {
          html += "<div style='padding:3px 0;border-bottom:1px solid #eef2f7'><b>" + txt(c.objetivo) + "</b> · " + txt(c.kpi) +
            " — " + fmtPct(c.desviacion) + " <span class='gp-note'>(" + txt(c.fuente) + ")</span></div>";
        });
        $("gp-desviacion-detalle").innerHTML = html;
      }
    }).catch(function () { aviso("Error de red al cargar indicadores."); });
  }

  function renderConflictos(d) {
    var t = $("gp-tabla-conflictos").querySelector("tbody");
    conflictoActual = d.conflictos || [];
    $("gp-conflictos").textContent = conflictoActual.length;
    setEstado(d.disponible ? conflictoActual.length + " conflictos previstos." : (d.motivo || "Sin datos."));
    if (!conflictoActual.length) {
      t.innerHTML = "<tr><td colspan='6'>" + (d.disponible ? "Sin conflictos en el horizonte." : (d.motivo || "Sin datos.")) + "</td></tr>";
      return;
    }
    t.innerHTML = conflictoActual.map(function (c) {
      return "<tr><td><span class='gp-badge " + txt(c.severidad).toLowerCase() + "'>" + txt(c.severidad) + "</span></td>" +
        "<td>" + txt(c.habilidad) + "</td><td>" + txt(c.mes) + "</td><td class='num'>" + fmt(c.brecha_horas) + " h</td>" +
        "<td class='num'>" + num(c.score).toFixed(1) + "</td><td>" + txt(c.causa) + "</td></tr>";
    }).join("");
  }

  function cargarConflictos() {
    setEstado("Calculando conflictos…");
    fetchJSON(base + "/conflictos?horizonte=6").then(function (x) {
      if (!x.ok || !x.data) { setEstado("Error al predecir."); aviso((x.data && x.data.error) || "No se pudieron predecir conflictos."); return; }
      renderConflictos(x.data);
    }).catch(function () { setEstado("Error de red."); });
  }

  function renderRecomendaciones(d) {
    var t = $("gp-tabla-recomendaciones").querySelector("tbody");
    recomendacionesActual = d.recomendaciones || [];
    $("gp-recomendaciones").textContent = recomendacionesActual.length;
    if (!recomendacionesActual.length) {
      t.innerHTML = "<tr><td colspan='6'>" + (d.motivo || "Sin recomendaciones.") + "</td></tr>";
      return;
    }
    t.innerHTML = recomendacionesActual.map(function (r) {
      var impacto = r.impacto || {};
      var recurso = r.recurso_nombre ? (r.recurso + " · " + r.recurso_nombre) : r.recurso;
      return "<tr><td>" + txt(r.proyecto) + " / " + txt(r.tarea) + "</td><td>" + txt(recurso) + "</td>" +
        "<td>" + txt(r.mes_origen || r.desde) + "</td><td>" + txt(r.mes_destino || r.hacia) + "</td>" +
        "<td class='num'>" + fmt(r.horas_liberadas || r.horas) + " h</td>" +
        "<td>" + fmtPct(impacto.reduccion_brecha_pct || impacto.reduccion_pct) + "</td></tr>";
    }).join("");
  }

  function cargarRecomendaciones() {
    setEstado("Generando recomendaciones…");
    fetchJSON(base + "/recomendaciones?horizonte=6").then(function (x) {
      if (!x.ok || !x.data) { setEstado("Error al recomendar."); aviso((x.data && x.data.error) || "No se pudieron generar recomendaciones."); return; }
      renderConflictos(x.data.prediccion || {});
      renderRecomendaciones(x.data.recomendaciones || {});
      setEstado("Recomendaciones listas; la aplicación requiere confirmación.");
    }).catch(function () { setEstado("Error de red."); });
  }

  function cargarDependencias() {
    fetchJSON(base + "/dependencias").then(function (x) {
      var g = x.data && x.data.grafo;
      var box = $("gp-dependencias-detalle");
      if (!g || g.ok === false) { box.textContent = (g && g.error) || "No disponible."; return; }
      var nodos = g.nodos || g.proyectos || [];
      var aristas = g.aristas || g.dependencias || [];
      var rc = g.ruta_critica || [];
      box.innerHTML = "<b>Proyectos:</b> " + nodos.length + " · <b>Dependencias:</b> " + aristas.length +
        "<br><b>Ruta crítica:</b> " + (Array.isArray(rc) ? rc.join(" → ") : txt(rc)) +
        "<br><span class='gp-note'>El grafo F18 valida ciclos, impacto y dependencias entre proyectos.</span>";
    }).catch(function () { $("gp-dependencias-detalle").textContent = "Error de red."; });
  }

  function abrirDialogo() {
    $("gp-dialogo-msg").textContent = "";
    $("gp-comentario").value = "";
    $("gp-dialogo").showModal();
    setTimeout(function () { $("gp-comentario").focus(); }, 30);
  }

  function aplicarNivelacion(ev) {
    ev.preventDefault();
    var comentario = $("gp-comentario").value.trim();
    if (!comentario) { $("gp-dialogo-msg").textContent = "El comentario es obligatorio."; return; }
    $("gp-dialogo-msg").textContent = "Aplicando…";
    fetchJSON(base + "/nivelar", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmar: true, comentario: comentario, horizonte: Number($("gp-horizonte").value) })
    }).then(function (x) {
      var d = x.data || {};
      if (!x.ok || !d.ok) {
        $("gp-dialogo-msg").textContent = d.error || d.motivo || "No se pudo aplicar.";
        return;
      }
      $("gp-dialogo").close();
      setEstado(d.aplicado ? "Nivelación aplicada y auditada." : ("No aplicada: " + (d.motivo || "sin cambios")));
      aviso(d.aplicado ? "Nivelación aplicada. Revise el resultado y la auditoría." : (d.motivo || "La nivelación no se aplicó."));
      cargarConflictos();
    }).catch(function () { $("gp-dialogo-msg").textContent = "Error de red."; });
  }

  function cargarPrograma() {
    fetchJSON(base + "/programa").then(function (x) {
      var d = x.data || {}, t = $("gp-tabla-programa").querySelector("tbody");
      if (!x.ok || !d.ok) {
        $("gp-programa-estado").textContent = d.error || "No se pudo calcular.";
        t.innerHTML = "<tr><td colspan='8'>No disponible.</td></tr>"; return;
      }
      var ps = d.proyectos || [];
      $("gp-programa-estado").textContent = ps.length + " proyectos · " +
        ((d.resumen || {}).dependencias_cruzadas || 0) + " dependencias cruzadas · " +
        ((d.resumen || {}).no_mapeadas || 0) + " sin mapear";
      t.innerHTML = ps.length ? ps.map(function (p) {
        var delta = p.delta_fin_dias;
        return "<tr><td>" + txt(p.nombre || p.proyecto) + "</td><td class='num'>" + p.tareas + "</td><td>" + txt(p.inicio_antes) +
          "</td><td>" + txt(p.fin_antes) + "</td><td>" + txt(p.inicio) + "</td><td>" + txt(p.fin) +
          "</td><td class='num'>" + (delta === null || delta === undefined ? "—" : (delta > 0 ? "+" : "") + delta + " d") +
          "</td><td class='num'>" + p.criticas + "</td></tr>";
      }).join("") : "<tr><td colspan='8'>Sin proyectos con cronograma.</td></tr>";
    }).catch(function () { $("gp-programa-estado").textContent = "Error de red."; });
  }

  function cargarNivelacionMP() {
    fetchJSON(base + "/programa/nivelar").then(function (x) {
      var d = x.data || {}, baseData = d.base || {};
      var tc = $("gp-tabla-mpconf").querySelector("tbody");
      var tm = $("gp-tabla-mgestionv").querySelector("tbody");
      if (!x.ok || !d.ok) {
        $("gp-mpnivel-estado").textContent = d.error || "No se pudo analizar.";
        return;
      }
      var cs = baseData.conflictos || [], ms = d.movimientos || [];
      $("gp-mpnivel-estado").textContent = cs.length + " conflictos · " + ms.length + " movimientos propuestos.";
      tc.innerHTML = cs.length ? cs.slice(0, 30).map(function (c) {
        return "<tr><td>" + txt(c.mes) + "</td><td>" + txt(c.recurso) + "</td><td class='num'>" + fmt(c.asignadas) +
          "</td><td class='num'>" + fmt(c.capacidad) + "</td><td class='num'>" + fmt(c.exceso) + "</td></tr>";
      }).join("") : "<tr><td colspan='5'>Sin sobreasignación.</td></tr>";
      tm.innerHTML = ms.length ? ms.slice(0, 30).map(function (m) {
        return "<tr><td>" + txt(m.proyecto) + " / " + txt(m.tarea_nombre || m.tarea) + "</td><td>" + txt(m.recurso) +
          "</td><td>" + txt(m.desde) + "</td><td>" + txt(m.hacia) + "</td><td class='num'>" + m.holgura_dias + " d</td></tr>";
      }).join("") : "<tr><td colspan='5'>Sin movimientos viables.</td></tr>";
    }).catch(function () { $("gp-mpnivel-estado").textContent = "Error de red."; });
  }

  function aplicarMP(ev) {
    ev.preventDefault();
    var c = $("gp-mp-comentario").value.trim();
    if (!c) { $("gp-mp-msg").textContent = "El comentario es obligatorio."; return; }
    $("gp-mp-msg").textContent = "Aplicando…";
    fetchJSON(base + "/programa/nivelar", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmar: true, comentario: c, capacidad: 1 })
    }).then(function (x) {
      var d = x.data || {};
      if (!x.ok || !d.ok) { $("gp-mp-msg").textContent = d.error || "No se pudo aplicar."; return; }
      $("gp-dialogo-mp").close();
      $("gp-mpnivel-estado").textContent = d.aplicado ? "Nivelación multiproyecto aplicada." : (d.error || "No aplicada.");
      cargarNivelacionMP();
    }).catch(function () { $("gp-mp-msg").textContent = "Error de red."; });
  }

  var mapaDatos = null;

  function opcionesTareas(sel, tareas) {
    sel.innerHTML = "";
    if (!tareas || !tareas.length) {
      var o = document.createElement("option"); o.value = ""; o.textContent = "Sin tareas disponibles";
      sel.appendChild(o); return;
    }
    tareas.forEach(function (t) {
      var o = document.createElement("option"); o.value = t.id;
      o.textContent = t.id + " · " + (t.nombre || "");
      sel.appendChild(o);
    });
  }

  function pintarMapeo() {
    if (!mapaDatos) return;
    var dep = (mapaDatos.dependencias || []).find(function (x) { return x.id === $("gp-map-dep").value; });
    if (!dep) return;
    var tmap = mapaDatos.tareas_por_proyecto || {};
    opcionesTareas($("gp-map-origen"), tmap[dep.proveedor] || []);
    opcionesTareas($("gp-map-destino"), tmap[dep.proyecto] || []);
    var m = dep.mapeo || {};
    if (m.tarea_origen) $("gp-map-origen").value = m.tarea_origen;
    if (m.tarea_destino) $("gp-map-destino").value = m.tarea_destino;
    $("gp-map-entregable").value = m.entregable || dep.entregable || "";
    $("gp-map-tipo").value = m.tipo || "FS";
    $("gp-map-lag").value = m.lag || 0;
    $("gp-map-estado").textContent = m.tarea_origen ? "Mapeo explícito guardado." : "Usando frontera (sin mapeo).";
  }

  function cargarMapeos() {
    fetchJSON(base + "/mapeos").then(function (x) {
      if (!x.ok || !x.data || !x.data.ok) { $("gp-map-estado").textContent = "No se pudieron cargar los mapeos."; return; }
      mapaDatos = x.data;
      var sel = $("gp-map-dep"); sel.innerHTML = "";
      (mapaDatos.dependencias || []).forEach(function (d) {
        var o = document.createElement("option"); o.value = d.id;
        o.textContent = d.id + " · " + d.proveedor + " → " + d.proyecto + " · " + (d.entregable || "");
        sel.appendChild(o);
      });
      if (!sel.options.length) {
        var o = document.createElement("option"); o.value = ""; o.textContent = "Sin dependencias F18";
        sel.appendChild(o);
      }
      $("gp-map-estado").textContent = (mapaDatos.resumen || {}).mapeadas + " mapeos de " + (mapaDatos.resumen || {}).dependencias + " dependencias.";
      pintarMapeo();
    }).catch(function () { $("gp-map-estado").textContent = "Error de red."; });
  }

  function guardarMapeo() {
    var dep = $("gp-map-dep").value;
    var payload = {
      entregable: $("gp-map-entregable").value.trim(),
      tarea_origen: $("gp-map-origen").value,
      tarea_destino: $("gp-map-destino").value,
      tipo: $("gp-map-tipo").value,
      lag: Number($("gp-map-lag").value || 0)
    };
    fetchJSON(base + "/mapeos/" + encodeURIComponent(dep), {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (x) {
      if (!x.ok || !x.data || !x.data.ok) { $("gp-map-msg").textContent = (x.data && x.data.error) || "No se pudo guardar."; return; }
      $("gp-map-msg").textContent = "Mapeo guardado.";
      cargarMapeos();
    }).catch(function () { $("gp-map-msg").textContent = "Error de red."; });
  }

  function eliminarMapeo() {
    var dep = $("gp-map-dep").value;
    if (!dep) return;
    fetchJSON(base + "/mapeos/" + encodeURIComponent(dep), { method: "DELETE", credentials: "same-origin" })
      .then(function (x) {
        if (!x.ok || !x.data || !x.data.ok) { $("gp-map-msg").textContent = (x.data && x.data.error) || "No se pudo quitar."; return; }
        $("gp-map-msg").textContent = "Mapeo eliminado.";
        cargarMapeos();
      }).catch(function () { $("gp-map-msg").textContent = "Error de red."; });
  }

  function conectar() {
    $("gp-b-predecir").addEventListener("click", cargarConflictos);
    $("gp-b-recomendar").addEventListener("click", cargarRecomendaciones);
    $("gp-b-nivelar").addEventListener("click", abrirDialogo);
    $("gp-b-programa").addEventListener("click", cargarPrograma);
    $("gp-b-mpnivel").addEventListener("click", cargarNivelacionMP);
    $("gp-b-mpaplicar").addEventListener("click", function () { $("gp-mp-msg").textContent = ""; $("gp-dialogo-mp").showModal(); });
    $("gp-mp-cancelar").addEventListener("click", function () { $("gp-dialogo-mp").close(); });
    $("gp-form-mpnivel").addEventListener("submit", aplicarMP);
    $("gp-map-dep").addEventListener("change", pintarMapeo);
    $("gp-b-map-guardar").addEventListener("click", guardarMapeo);
    $("gp-b-map-eliminar").addEventListener("click", eliminarMapeo);
    $("gp-cancelar").addEventListener("click", function () { $("gp-dialogo").close(); });
    $("gp-form-nivelar").addEventListener("submit", aplicarNivelacion);
    cargarIndicadores();
    cargarConflictos();
    cargarDependencias();
    cargarMapeos();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", conectar);
  else conectar();
})();
