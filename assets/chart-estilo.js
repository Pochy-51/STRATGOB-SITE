/* ============================================================================
   Estándar único de líneas de tendencia — Plataforma PGE v6.1

   Se carga justo DESPUÉS de chart.umd.min.js en todas las páginas con
   gráficos. Fija los valores por defecto de Chart.js para que CUALQUIER
   serie de línea —declarada en el HTML o creada dinámicamente por JS— use el
   mismo trazo, sin depender de que cada dataset lo repita.

   Motivo: la auditoría de la v6.1 detectó 10 series de línea en el tablero
   de monitoreo que se quedaban en el grosor por defecto (3) porque se crean
   en `updateCharts()` al llegar los datos. Parchear dataset por dataset era
   frágil; el valor global lo garantiza de una vez.

   Solo se tocan los elementos de LÍNEA y de PUNTO:
     - los bordes de barras y de doughnut no se modifican (no son tendencias).

   Valores:
     grosor     1.5 px   (fino, legible, coherente con los SVG del inicio)
     puntos     0        (sin nodos salvo al pasar el ratón, radio 4)
     curvatura  0.35     (suavizado uniforme, ni recto ni exagerado)
     relleno    sin cambio (cada vista decide si dibuja área)
   ============================================================================ */
(function () {
  'use strict';
  if (typeof Chart === 'undefined') return;

  var GROSOR = 1.5;
  var CURVATURA = 0.35;
  var RADIO_HOVER = 4;

  try {
    /* Series de línea */
    if (Chart.defaults.elements && Chart.defaults.elements.line) {
      Chart.defaults.elements.line.borderWidth = GROSOR;
      Chart.defaults.elements.line.tension = CURVATURA;
    }
    /* Puntos: invisibles salvo al pasar el ratón */
    if (Chart.defaults.elements && Chart.defaults.elements.point) {
      Chart.defaults.elements.point.radius = 0;
      Chart.defaults.elements.point.hoverRadius = RADIO_HOVER;
    }
    /* Valor genérico de respaldo: Chart.js lo usa cuando el dataset no
       declara borderWidth y su elemento no lo cubre (p. ej. en algunos
       tipos mixtos). No afecta a barras ni arcos, que leen su propio
       elemento. */
    Chart.defaults.borderWidth = GROSOR;
  } catch (e) {
    /* Si la versión de Chart.js cambiara de estructura, no se rompe la vista */
    if (window.console && console.warn) {
      console.warn('[PLATAFORMA] No se pudieron fijar los valores por defecto de Chart.js', e);
    }
  }

  /* Expuesto para verificación y para que las pruebas puedan comprobarlo */
  window.APP_CHART_ESTILO = {
    grosor: GROSOR,
    curvatura: CURVATURA,
    radioHover: RADIO_HOVER,
    version: '6.1.0'
  };
})();
