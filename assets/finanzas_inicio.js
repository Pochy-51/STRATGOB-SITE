/* Portada del módulo Finanzas y Contabilidad.
   Alimenta los KPI consolidados con /api/finanzas/plan.
   Si el endpoint no responde, deja los indicadores en "—" y avisa;
   nunca inventa cifras. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  function numero(v) {
    var n = Number(v);
    if (!isFinite(n)) return "—";
    return n.toLocaleString("es-DO", {maximumFractionDigits: 0});
  }
  function millones(v) {
    var n = Number(v);
    if (!isFinite(n)) return "—";
    var abs = Math.abs(n);
    if (abs >= 1e6) return "RD$ " + (n / 1e6).toLocaleString("es-DO", {maximumFractionDigits: 1}) + " MM";
    if (abs >= 1e3) return "RD$ " + (n / 1e3).toLocaleString("es-DO", {maximumFractionDigits: 0}) + " M";
    return "RD$ " + numero(n);
  }
  function pct(v) {
    var n = Number(v);
    if (!isFinite(n)) return "—";
    return n.toLocaleString("es-DO", {maximumFractionDigits: 2}) + " %";
  }
  function anios(v) {
    var n = Number(v);
    if (!isFinite(n) || n <= 0) return "—";
    return n.toLocaleString("es-DO", {maximumFractionDigits: 1}) + " años";
  }

  function set(id, texto) {
    var el = $(id);
    if (el) el.textContent = texto;
  }

  function aviso(mensaje) {
    var caja = $("finmsg");
    if (!caja) return;
    caja.hidden = !mensaje;
    caja.textContent = mensaje || "";
  }

  function pintar(d) {
    var k = d.consolidado || {};
    set("fin-kpi-presupuesto", millones(k.presupuesto));
    set("fin-kpi-presupuesto-sub",
      "CAPEX " + millones(k.capex) + " · OPEX " + millones(k.opex));
    set("fin-kpi-van", millones(d.van));
    set("fin-kpi-tir", d.tir === null || d.tir === undefined ? "—" : pct(d.tir));
    set("fin-kpi-payback", anios(d.payback_anios));

    // El consolidado no trae "beneficio_anual": se reporta el mejor EBITDA
    // anual del P&L y los ingresos acumulados del horizonte.
    var filas = Array.isArray(d.pl_anual) ? d.pl_anual : [];
    var mejor = null;
    filas.forEach(function (f) {
      var v = Number(f.ebitda);
      if (isFinite(v) && (mejor === null || v > mejor.valor)) {
        mejor = {valor: v, anio: f.anio};
      }
    });
    set("fin-kpi-beneficio", mejor ? millones(mejor.valor) : "—");
    set("fin-kpi-beneficio-sub", mejor
      ? "Mejor EBITDA (" + mejor.anio + ") · ingresos " + millones(k.ingresos)
      : "Sin P&L disponible");

    var cob = d.cobertura || {};
    var detalle = "CAPEX " + millones(k.capex) + " · OPEX " + millones(k.opex);
    if (cob.proyectos !== undefined) detalle += " · " + numero(cob.proyectos) + " proyectos";
    set("fin-kpi-presupuesto-sub", detalle);

    var ctrl = d.control_presupuestario;
    var kpi = $("fin-kpi-presupuesto");
    var caja = kpi && kpi.closest(".fin-kpi");
    if (caja && Array.isArray(ctrl) && ctrl.length) {
      var desv = ctrl.reduce(function (m, f) {
        var v = Number(f.desviacion_pct);
        return isFinite(v) && v > m ? v : m;
      }, 0);
      caja.classList.remove("ok", "warn", "bad");
      caja.classList.add(desv > 15 ? "bad" : (desv > 5 ? "warn" : "ok"));
      set("fin-kpi-presupuesto-sub",
        detalle + " · desviación máx. " +
        desv.toLocaleString("es-DO", {maximumFractionDigits: 1}) + " %");
    }

    set("fin-inicio-sello", "Consolidado al " +
      new Date().toLocaleTimeString("es-DO") + " · escenario base");
    var cajaKpis = $("fin-kpis");
    if (cajaKpis) cajaKpis.setAttribute("aria-busy", "false");
  }

  function cargar() {
    var cajaKpis = $("fin-kpis");
    if (cajaKpis) cajaKpis.setAttribute("aria-busy", "true");
    aviso("");
    fetch("/api/finanzas/plan", {
      credentials: "same-origin",
      headers: {"Accept": "application/json"}
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      if (!d || d.ok === false) throw new Error((d && d.error) || "respuesta inválida");
      pintar(d);
    }).catch(function (e) {
      if (cajaKpis) cajaKpis.setAttribute("aria-busy", "false");
      set("fin-inicio-sello", "Consolidado no disponible");
      aviso("No se pudo cargar el consolidado financiero (" + e.message +
        "). Abra Plan financiero para recalcular con los drivers del portafolio.");
    });
  }

  function imprimir() { window.print(); }

  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-fin-inicio]");
    if (!b) return;
    ev.preventDefault();
    if (b.getAttribute("data-fin-inicio") === "recargar") cargar();
    else imprimir();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", cargar);
  } else {
    cargar();
  }
})();
