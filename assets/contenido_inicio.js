/* Contenido parametrizable de la página de inicio.
   Los textos por defecto viven aquí; el servidor puede sobrescribirlos en
   gestion_cfg.parametro.inicio_textos (JSON) y el nombre en nombre_aplicacion. */
(function (window, document) {
  'use strict';
  var TEXTOS = {
    'login.titulo': 'Iniciar sesión',
    'login.acceso': 'Acceso al portal',
    'login.lead': 'Ingrese sus credenciales corporativas para entrar al centro de gobierno de proyectos.',
    'login.piloto': 'Use su usuario institucional. La clave la entrega el administrador de la oficina y se verifica en el servidor.',
    'login.entrar': 'Entrar al portal',
    'inicio.subiendo': 'Cargando estado del portafolio…',
    'inicio.error_actualizar': 'No se pudo actualizar el tablero. Los indicadores no están disponibles; use «Reintentar».',
    'inicio.error_no_disponible': 'No disponible',
    'inicio.actualizando': 'Actualizando…',
    'inicio.no_disponible': 'No disponible',
    'inicio.sin_datos_dominio': 'Sin datos de dominio.',
    'inicio.saludo.manana': 'Buenos días',
    'inicio.saludo.tarde': 'Buenas tardes',
    'inicio.saludo.noche': 'Buenas noches',
    'inicio.saludo': 'Bienvenido',
    'inicio.cargando': 'Cargando estado del portafolio…',
    'inicio.actualizando': 'Actualizando…',
    'inicio.pausar': 'Pausar',
    'inicio.pausar_aria': 'Pausar la animación de los indicadores',
    'inicio.kpis_aria': 'Indicadores principales',
    'inicio.atencion': 'Atención requerida',
    'inicio.salud': 'Salud por dominio',
    'inicio.compuertas': 'Iniciativas por compuerta',
    'inicio.sla': 'Tendencia de SLA por familia',
    'inicio.actividad': 'Actividad reciente',
    'inicio.muestras': 'Últimas muestras en vivo',
    'inicio.ver_catalogo': 'Ver catálogo →',
    'inicio.abrir_gobierno': 'Abrir gobernanza →',
    'inicio.monitoreo': 'Monitoreo →',
    'inicio.cargando_seccion': 'Cargando…',
    'inicio.error_titulo': 'No pudimos cargar los indicadores del tablero.',
    'inicio.error_detalle': 'Verifique la conexión e intente de nuevo.',
    'inicio.error_seccion': 'No se pudo cargar esta sección.',
    'inicio.sin_datos': 'No disponible',
    'inicio.reintentar': 'Reintentar',
    'inicio.descartar': 'Descartar aviso',
    'inicio.kpi.sin_bloqueo': 'Iniciativas sin bloqueo',
    'inicio.kpi.bloqueos': 'Bloqueos de compuerta',
    'inicio.kpi.riesgos': 'Riesgos críticos',
    'inicio.kpi.beneficios': 'Realización de beneficios',
    'inicio.kpi.sin_bloqueo_titulo': 'Iniciativas del portafolio sin bloqueos de compuerta. Tendencia de los últimos 3 ciclos de 15 días (último punto = valor real).',
    'inicio.kpi.bloqueos_titulo': 'Entregables ausentes y condiciones abiertas que impiden el Go. Tendencia de los últimos 3 ciclos de 15 días.',
    'inicio.kpi.riesgos_titulo': 'Riesgos en nivel Crítico (severidad 16–25). Tendencia de los últimos 3 ciclos de 15 días.',
    'inicio.kpi.beneficios_titulo': 'Beneficios prometidos efectivamente realizados. Tendencia de los últimos 3 ciclos de 15 días.',
    'inicio.quick.solicitud': '＋ Registrar solicitud',
    'inicio.quick.riesgo': '🛡️ Registrar riesgo',
    'inicio.quick.cambio': '🔀 Solicitar cambio',
    'inicio.quick.compuerta': '🚦 Decidir compuerta',
    'inicio.quick.reporte': '📄 Reporte ejecutivo'
  };
  var ACTUAL = {};
  for (var k in TEXTOS) if (Object.prototype.hasOwnProperty.call(TEXTOS, k)) ACTUAL[k] = TEXTOS[k];

  window.APP_INICIO_T = function (clave, respaldo) {
    return ACTUAL[clave] || respaldo || clave;
  };

  function aplicar() {
    var nodos = document.querySelectorAll('[data-ini]');
    for (var i = 0; i < nodos.length; i++) {
      var clave = nodos[i].getAttribute('data-ini');
      if (clave && ACTUAL[clave]) nodos[i].textContent = ACTUAL[clave];
    }
    var pausa = document.getElementById('kpi-pausa');
    if (pausa && ACTUAL['inicio.pausar_aria']) {
      pausa.setAttribute('aria-label', ACTUAL['inicio.pausar_aria']);
      pausa.setAttribute('title', ACTUAL['inicio.pausar_aria']);
    }
    var kpis = document.getElementById('kpis');
    if (kpis && ACTUAL['inicio.kpis_aria']) {
      kpis.setAttribute('aria-label', ACTUAL['inicio.kpis_aria']);
    }
  }
  window.APP_INICIO_APLICAR = aplicar;

  function fusionar(d) {
    if (!d || d.ok === false) return;
    if (d.textos && typeof d.textos === 'object') {
      for (var k in d.textos) {
        if (typeof d.textos[k] === 'string' && d.textos[k].trim()) ACTUAL[k] = d.textos[k].trim();
      }
    }
    if (d.nombre && window.APP_MARCA) window.APP_MARCA.aplicar(d.nombre);
    aplicar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aplicar);
  else aplicar();

  try {
    fetch('/api/publico/contenido', {credentials: 'same-origin'})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(fusionar)
      .catch(function () {});
  } catch (e) {}
})(window, document);
