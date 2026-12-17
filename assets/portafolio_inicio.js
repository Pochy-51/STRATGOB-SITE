/* Portafolio de Proyectos · landing dinámico (Chart.js) */
(function () {
  "use strict";
  var charts = {};
  var COLORES = ["#00529B", "#0A7ABF", "#22d3ee", "#16a34a", "#f59e0b", "#7c3aed", "#dc2626"];

  function $(id) { return document.getElementById(id); }
  function esc(v) { return window.esc(v); }
  function millones(v) {
    var n = Number(v || 0) / 1000000;
    return "RD$" + n.toLocaleString("es-DO", {maximumFractionDigits: 0}) + " MM";
  }
  function numero(v) {
    return Number(v || 0).toLocaleString("es-DO", {maximumFractionDigits: 0});
  }
  function animarNumero(el, destino, formato) {
    if (!el) return;
    var inicio = performance.now(), desde = 0, dur = 950;
    function paso(ahora) {
      var p = Math.min(1, (ahora - inicio) / dur);
      var suave = 1 - Math.pow(1 - p, 3);
      el.textContent = formato(desde + (destino - desde) * suave);
      if (p < 1) requestAnimationFrame(paso);
    }
    requestAnimationFrame(paso);
  }
  function cargarDatos() {
    return fetch("/api/portafolio", {credentials: "same-origin", headers: {"Accept": "application/json"}})
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)); });
  }
  function quitarEsqueleto(canvas) {
    var caja = canvas && canvas.closest && canvas.closest(".pfin-chart");
    var skel = caja && caja.querySelector(".pfin-skel");
    if (skel) skel.remove();
  }
  function destruirGraficas() {
    Object.keys(charts).forEach(function (k) {
      try { charts[k].destroy(); } catch (e) { /* ya destruida */ }
      delete charts[k];
    });
  }
  function pintarKpis(kpis) {
    animarNumero($("pfin-kpi-proyectos"), Number(kpis.proyectos || 0), numero);
    animarNumero($("pfin-kpi-presupuesto"), Number(kpis.presupuesto_total || 0), millones);
    animarNumero($("pfin-kpi-beneficio"), Number(kpis.beneficio_anual_total || 0), millones);
    animarNumero($("pfin-kpi-van"), Number(kpis.van_total || 0), millones);
    var mand = $("pfin-kpi-mandatorios");
    if (mand) mand.textContent = (kpis.mandatorios || 0) + " mandatorios · " +
      Object.keys(kpis.por_estado || {}).length + " estados";
    document.querySelectorAll(".pfin-kpi .spark i").forEach(function (bar, i) {
      var p = [92, 76, 64, 54][i] || 60;
      bar.style.setProperty("--w", p + "%");
      bar.style.width = p + "%";
    });
  }
  function pintarEstado(kpis) {
    var datos = kpis.por_estado || {};
    var labels = Object.keys(datos), valores = labels.map(function (k) { return datos[k]; });
    var canvas = $("pfin-chart-estado");
    if (!canvas || typeof Chart === "undefined") return;
    charts.estado = new Chart(canvas, {
      type: "doughnut",
      data: {labels: labels, datasets: [{data: valores,
        backgroundColor: COLORES.slice(0, labels.length),
        borderColor: "#fff", borderWidth: 2, hoverOffset: 5}]},
      options: {responsive: true, maintainAspectRatio: false,
        cutout: "62%",
        animation: {animateRotate: true, animateScale: true, duration: 1200, easing: "easeOutQuart"},
        plugins: {legend: {display: false},
          tooltip: {callbacks: {label: function (c) {
            var total = c.dataset.data.reduce(function (a, b) { return a + b; }, 0);
            return " " + c.label + ": " + c.raw + " (" + Math.round(c.raw / total * 100) + "%)";
          }}}}}
    });
    var leyenda = $("pfin-leyenda-estado");
    if (leyenda) leyenda.innerHTML = labels.map(function (l, i) {
      return '<span><i style="background:' + COLORES[i] + '"></i>' + esc(l) + " · " + valores[i] + "</span>";
    }).join("");
    quitarEsqueleto(canvas);
  }
  function pintarCategoria(kpis) {
    var datos = kpis.por_categoria || {};
    var labels = Object.keys(datos);
    var valores = labels.map(function (k) { return Math.round(Number(datos[k] || 0) / 1000000); });
    var canvas = $("pfin-chart-categoria");
    if (!canvas || typeof Chart === "undefined") return;
    charts.categoria = new Chart(canvas, {
      type: "bar",
      data: {labels: labels, datasets: [{label: "Presupuesto (RD$ MM)", data: valores,
        backgroundColor: ["#00529B", "#0A7ABF", "#f59e0b"],
        borderRadius: 7, borderSkipped: false, maxBarThickness: 34}]},
      options: {indexAxis: "y", responsive: true, maintainAspectRatio: false,
        animation: {duration: 1200, easing: "easeOutQuart"},
        scales: {x: {beginAtZero: true, grid: {color: "#eef2f7"},
          ticks: {font: {size: 9}, callback: function (v) { return v + " MM"; }}},
          y: {grid: {display: false}, ticks: {font: {size: 10, weight: "600"}}}},
        plugins: {legend: {display: false},
          tooltip: {callbacks: {label: function (c) { return " RD$" + c.raw + " MM de presupuesto"; }}}}}
    });
    var leyenda = $("pfin-leyenda-categoria");
    if (leyenda) leyenda.innerHTML = labels.map(function (l, i) {
      return '<span><i style="background:' + ["#00529B", "#0A7ABF", "#f59e0b"][i % 3] + '"></i>' +
        esc(l) + " · RD$" + valores[i] + " MM</span>";
    }).join("");
    quitarEsqueleto(canvas);
  }
  function pintarBurbuja(proyectos) {
    var canvas = $("pfin-chart-burbuja");
    if (!canvas || typeof Chart === "undefined") return;
    var muestra = (proyectos || []).slice().sort(function (a, b) {
      return Number(b.presupuesto || 0) - Number(a.presupuesto || 0);
    }).slice(0, 28);
    var mapa = {Transformacional: "#7c3aed", Grow: "#16a34a", Run: "#00529B", Operativo: "#f59e0b"};
    var puntos = muestra.map(function (p) {
      return {x: Number(p.presupuesto || 0) / 1000000,
        y: Number(p.beneficio_anual || 0) / 1000000,
        r: Math.max(4, Math.min(16, Number(p.score || 2.5) * 2.2)),
        _p: p};
    });
    charts.burbuja = new Chart(canvas, {
      type: "bubble",
      data: {datasets: [{label: "Proyectos", data: puntos,
        backgroundColor: muestra.map(function (p) {
          var b = p.banda || (p.datos || {}).banda || "";
          return (mapa[b] || "#0A7ABF") + "cc";
        }),
        borderColor: "#fff", borderWidth: 1.5}]},
      options: {responsive: true, maintainAspectRatio: false,
        animation: {duration: 1400, easing: "easeOutQuart"},
        scales: {x: {beginAtZero: true, grid: {color: "#eef2f7"},
          ticks: {font: {size: 9}, callback: function (v) { return v + " MM"; }},
          title: {display: true, text: "Presupuesto (RD$ MM)", font: {size: 9}}},
          y: {beginAtZero: true, grid: {color: "#eef2f7"},
            ticks: {font: {size: 9}, callback: function (v) { return v + " MM"; }},
            title: {display: true, text: "Beneficio anual (RD$ MM)", font: {size: 9}}}},
        plugins: {legend: {display: false},
          tooltip: {callbacks: {label: function (c) {
            var p = (c.raw && c.raw._p) || {};
            return " " + (p.nombre || p.id || "") + ": " +
              millones(p.presupuesto) + " · beneficio " + millones(p.beneficio_anual);
          }}}}}
    });
    quitarEsqueleto(canvas);
  }
  function recomendar(priorizacion) {
    var caja = $("pfin-recomendacion");
    if (!caja) return;
    var primera = (priorizacion || [])[0];
    if (!primera) {
      caja.textContent = "Aún no hay priorización disponible. Abra el modelo para revisar el scoring del portafolio.";
      return;
    }
    var score = Number(primera.score || 0).toFixed(2);
    caja.innerHTML = "<b>Siguiente decisión recomendada:</b> revisar «" +
      esc(primera.nombre || primera.id || "") + "» (score " + score + ", banda " +
      esc(primera.banda || "sin banda") + "). Lleve la recomendación al comité con la " +
      '<a href="escenarios_portafolio.html">comparación de escenarios</a> y la ' +
      '<a href="plan_financiero.html">validación financiera</a>.';
  }
  function pintarPrioridades(priorizacion) {
    var caja = $("pfin-prioridades");
    if (!caja) return;
    var filas = (priorizacion || []).slice(0, 6);
    caja.innerHTML = filas.length ? filas.map(function (p, i) {
      var score = Math.max(0, Math.min(5, Number(p.score || 0)));
      return '<div class="pfin-prio-fila"><div><div class="pfin-prio-nombre"><b>' +
        esc(p.nombre || p.id) + '</b>' + esc(p.banda || "") + " · " + esc(p.decision || "") +
        '</div><div class="pfin-prio-barra"><i data-w="' + (score / 5 * 100) + '" style="width:0"></i></div></div>' +
        '<div class="pfin-prio-score">' + score.toFixed(1) + '</div></div>';
    }).join("") : '<div class="pfin-cargando">Sin priorización disponible.</div>';
    setTimeout(function () {
      caja.querySelectorAll(".pfin-prio-barra i").forEach(function (bar) {
        bar.style.width = bar.getAttribute("data-w") + "%";
      });
    }, 120);
    recomendar(priorizacion);
  }
  function pintarFlujo(kpis) {
    var estados = kpis.por_estado || {};
    var total = Number(kpis.proyectos || 0) || 1;
    var pasos = [
      ["01", "Decidir", "Optimización, escenarios y score", (estados["Idea"] || 0) + (estados["Caso de negocio"] || 0)],
      ["02", "Financiar", "Aprobación y asignación de capital", estados["Aprobado"] || 0],
      ["03", "Ejecutar", "Entrega, avance y control EVM", estados["En ejecución"] || 0],
      ["04", "Medir", "Beneficios realizados y cierre", (estados["Cerrado"] || 0)]
    ];
    var caja = $("pfin-flujo");
    if (!caja) return;
    caja.innerHTML = pasos.map(function (p) {
      return '<div class="pfin-paso"><div class="n">' + p[0] + '</div><b>' + p[1] +
        '</b><span>' + p[2] + '</span><div class="barra"><i style="--w:' +
        Math.round((p[3] / total) * 100) + '%"></i></div><span>' + p[3] + ' proyectos</span></div>';
    }).join("");
    setTimeout(function () {
      caja.querySelectorAll(".pfin-paso .barra i").forEach(function (bar) {
        bar.style.width = bar.style.getPropertyValue("--w") || "0%";
      });
    }, 150);
  }
  function cargar() {
    var kpisCaja = $("pfin-kpis");
    if (kpisCaja) kpisCaja.setAttribute("aria-busy", "true");
    cargarDatos().then(function (d) {
      var kpis = d.kpis || {};
      destruirGraficas();
      pintarKpis(kpis);
      pintarEstado(kpis);
      pintarCategoria(kpis);
      pintarBurbuja(d.proyectos || []);
      pintarPrioridades(d.priorizacion || []);
      pintarFlujo(kpis);
      if (kpisCaja) kpisCaja.setAttribute("aria-busy", "false");
      var estado = $("pfin-estado-carga");
      if (estado) estado.textContent = "Datos vivos del portafolio · " +
        numero(kpis.proyectos || 0) + " proyectos · actualizado " + new Date().toLocaleTimeString("es-DO");
      var aviso = $("pfin-aviso");
      if (aviso) aviso.hidden = true;
    }).catch(function (err) {
      if (kpisCaja) kpisCaja.setAttribute("aria-busy", "false");
      var aviso = $("pfin-aviso");
      if (aviso) { aviso.hidden = false; aviso.textContent =
        "No se pudo cargar el tablero vivo (" + err.message + "). Los accesos del módulo siguen disponibles."; }
      var estado = $("pfin-estado-carga");
      if (estado) estado.textContent = "Datos no disponibles";
      var reco = $("pfin-recomendacion");
      if (reco) reco.textContent = "El tablero vivo no está disponible; los accesos del módulo siguen operativos.";
      document.querySelectorAll(".pfin-chart .pfin-skel").forEach(function (s) { s.remove(); });
      var prio = $("pfin-prioridades");
      if (prio) prio.innerHTML = '<div class="fin-vacio"><b>Sin priorización disponible</b>' +
        '<span>Verifique la conexión con el portafolio o abra el modelo de portafolio.</span></div>';
    });
  }
  window.PFIN_RECARGAR = cargar;
  document.addEventListener("DOMContentLoaded", cargar);
})();
