/* V6.1 · ARQ-07: extraído de intake (bloque inline) */

var CAT = null;

const ESTADOS_INFO = {
  "Registrada": {
    definicion: "La solicitud ha sido registrada en el sistema y está pendiente de ser revisada por el agente AG-02. Aún no se ha iniciado el proceso de triaje.",
    color: "#3730a3",
    icon: "📝"
  },
  "En triaje": {
    definicion: "La solicitud está siendo revisada por el agente AG-02. Se está evaluando la completitud de la información, la deduplicación y la clasificación de riesgo.",
    color: "#92400e",
    icon: "🔍"
  },
  "Aprobada G0": {
    definicion: "La solicitud ha pasado el triaje y ha sido aprobada en la compuerta G0. Cuenta con patrocinador válido, información completa y pasa la deduplicación. Lista para avanzar a la compuerta G1 (Caso de negocio).",
    color: "#166534",
    siguiente: "G1 · Caso de negocio"
  },
  "Devuelta": {
    definicion: "La solicitud ha sido devuelta al solicitante por información incompleta, duplicidad, falta de patrocinador u otros motivos. Puede ser corregida y reenviada.",
    color: "#991b1b",
    siguiente: "Corrección y reenvío"
  },
  "Duplicada": {
    definicion: "La solicitud fue vinculada a una iniciativa existente; se conserva la trazabilidad del vínculo y no se crea un proyecto nuevo.",
    color: "#9a3412",
    icon: "🔗"
  },
  "Rechazada": {
    definicion: "La solicitud fue rechazada en el triaje por decisión humana; el motivo queda auditado en la bitácora.",
    color: "#6b21a8",
    icon: "⛔"
  }
};

var tooltipText = {};
Object.keys(ESTADOS_INFO).forEach(function (e) { tooltipText[e] = ESTADOS_INFO[e].definicion; });

function opt(sel, arr, placeholder){
  var el = document.getElementById(sel);
  if (!el) return;
  var html = '';
  if (placeholder) html += '<option value="">' + placeholder + '</option>';
  el.innerHTML = html + (arr||[]).map(function(x){ return '<option value="' + x + '">' + x + '</option>'; }).join('');
}

function badgeEstado(e){
  if(e==='Registrada') return 's-reg';
  if(e==='En triaje') return 's-tri';
  if(e==='Aprobada G0') return 's-apr';
  if(e==='Duplicada') return 's-dup';
  if(e==='Rechazada') return 's-rec';
  return 's-dev';
}

function badgeEstadoHTML(e){
  var cls = badgeEstado(e);
  var tooltip = tooltipText[e] || '';
  return '<span class="badge ' + cls + '" title="' + (tooltip || '') + '">' + e + '</span>';
}

function esc(v){ return window.esc(v); }

function pct(v){
  var n = Number(v || 0);
  return Math.round(n * 100) + '%';
}

async function cargarCatalogos(){
  var r = await fetch('/api/intake/catalogos');
  CAT = await r.json();
  opt('unidad', CAT.unidades);
  opt('centro_costo', CAT.centros_costo);
  opt('dominio', CAT.dominios);
  opt('beneficio', CAT.beneficios);
  opt('riesgo', CAT.riesgos);
  opt('criticidad', CAT.criticidad);
  opt('norma', ['(ninguna)'].concat(CAT.normas));
  pintarAgente();
}

function pintarAgente(){
  var a = (CAT && CAT.agente) || {};
  var ag = a.agente || {};
  var fuente = ag.fuente || a.fuente || '—';
  var memoria = String(fuente).toLowerCase().indexOf('postgres') < 0;
  document.getElementById('a5-agente-status').innerHTML =
    '<span class="a5-chip">' + esc(ag.id || 'AG-02') + ' · ' + esc(ag.nombre || '') + '</span>'
    + '<span class="a5-chip aut">autonomía: ' + esc(ag.autonomia || 'proponer') + '</span>'
    + '<span class="a5-chip">umbral similitud ' + esc(ag.umbrales ? ag.umbrales.similitud : a.umbrales && a.umbrales.similitud) + '</span>'
    + '<span class="a5-chip">duplicado ' + esc(ag.umbrales ? ag.umbrales.duplicado : a.umbrales && a.umbrales.duplicado) + '</span>'
    + '<span class="a5-chip' + (memoria ? ' mem' : '') + '">persistencia: ' + esc(fuente) + '</span>'
    + '<span class="a5-chip">motor: ' + esc(a.motor_similitud || 'tfidf') + '</span>';
  var aut = document.getElementById('a5-autonomia');
  if (aut) aut.value = ag.autonomia || 'proponer';
  var motor = document.getElementById('a5-motor');
  if (motor) motor.value = (ag.proveedor || '') + (ag.modelo ? (' / ' + ag.modelo) : '') || '';
  var umbral = document.getElementById('a5-umbral');
  if (umbral) umbral.value = (ag.umbrales ? ag.umbrales.similitud : 0.45);
  var dup = document.getElementById('a5-dup');
  if (dup) dup.value = (ag.umbrales ? ag.umbrales.duplicado : 0.85);
  var auto = document.getElementById('a5-auto');
  if (auto) auto.checked = ag.crear_propuestas_automaticas !== false;
  var comp = document.getElementById('a5-completar');
  if (comp) comp.checked = ag.completar_borradores !== false;
}

async function cargarLista(){
  var r = await fetch('/api/intake');
  var d = await r.json();
  var res = d.resumen || {};
  var ag = res.agente || {};
  document.getElementById('kpis').innerHTML =
    '<div class="kpi"><div class="v">' + (res.total||0) + '</div><div class="l">Solicitudes</div></div>' +
    '<div class="kpi"><div class="v">' + (res.mandatorias||0) + '</div><div class="l">Mandatorias</div></div>' +
    '<div class="kpi"><div class="v">' + (res.propuestas_pendientes||0) + '</div><div class="l">Triajes por decidir</div></div>' +
    '<div class="kpi"><div class="v">' + ((res.por_estado||{})['Aprobada G0']||0) + '</div><div class="l">Aprobadas G0</div></div>';
  document.querySelector('#tbl tbody').innerHTML = (d.ideas||[]).map(function(it){
    return '<tr><td class="mono"><a href="idea_detail?id=' + encodeURIComponent(it.id) + '" style="color:#00529B;font-weight:600;text-decoration:none">' + esc(it.id) + '</a></td><td>' + esc(it.nombre) + '</td><td>' + esc(it.unidad) + '</td>'
      + '<td>' + badgeEstadoHTML(it.estado) + '</td><td>' + esc(it.agente||'') + '</td><td class="mono">'
      + (it.propuesta_pendiente ? esc(it.propuesta_pendiente) : '—') + '</td></tr>';
  }).join('');
  pintarBandeja(res);
  pintarHistorial(res.historial);
  pintarSelectorIdeas(d.ideas);
  pintarAgente();
  if (window.APP_SHELL) APP_SHELL.refrescar();
}

function pintarSelectorIdeas(ideas){
  var sel = document.getElementById('a5-idea-select');
  if (!sel) return;
  var devueltas = (ideas||[]).filter(function(it){
    return ['Registrada','En triaje','Devuelta','Rechazada'].indexOf(it.estado) >= 0 && !it.propuesta_pendiente;
  }).slice(0, 40);
  sel.innerHTML = '<option value="">— Elegir solicitud para proponer triaje —</option>' + devueltas.map(function(it){
    return '<option value="' + esc(it.id) + '">' + esc(it.id) + ' · ' + esc(String(it.nombre||'').slice(0,60)) + '</option>';
  }).join('');
}

function pintarBandeja(res){
  var props = (res && res.propuestas) || [];
  var cont = document.getElementById('a5-propuestas');
  if (!cont) return;
  if (!props.length){
    cont.innerHTML = '<div class="a5-empty">No hay borradores pendientes. Registre una solicitud (autonomía proponer) o use «Proponer triaje» sobre una existente.</div>';
    return;
  }
  cont.innerHTML = props.map(function(p){
    var sug = p.sugerencia || {};
    var tags = '';
    Object.keys(sug).forEach(function(k){
      if (k === 'norma' && !(sug[k]||{}).valor) return;
      tags += '<span class="a5-tag">' + esc(k) + ': <strong>' + esc((sug[k]||{}).valor) + '</strong></span>';
    });
    if (p.duplicado) tags += '<span class="a5-tag dup">posible duplicado ' + esc(p.duplicado.idea_id) + ' (' + pct(p.duplicado.similitud) + ')</span>';
    var faltantes = (p.faltantes||[]).length ? '<div class="a5-tags">' + p.faltantes.map(function(f){ return '<span class="a5-tag miss">falta: ' + esc(f) + '</span>'; }).join('') + '</div>' : '';
    var explicacion = (p.explicacion||[]).map(function(l){ return '<li>' + esc(l) + '</li>'; }).join('');
    return '<div class="a5-prop" data-prop="' + esc(p.id) + '">'
      + '<h4>' + esc(p.id) + ' · ' + esc(p.folio || p.idea_id || '(borrador)') + '</h4>'
      + '<div class="meta">' + esc(p.nombre || 'Sin nombre') + ' · confianza <strong>' + pct(p.confianza) + '</strong> · prioridad <strong>' + esc(p.prioridad) + '</strong> · siguiente paso: <strong>' + esc(p.siguiente_paso) + '</strong></div>'
      + '<div class="a5-tags">' + tags + '</div>' + faltantes
      + (explicacion ? '<ul class="a5-explain">' + explicacion + '</ul>' : '')
      + '<div class="a5-com"><input type="text" id="com-' + esc(p.id) + '" maxlength="300" placeholder="Motivo/comentario de la decisión (obligatorio al devolver o rechazar)"></div>'
      + '<div class="a5-row">'
      + '<button type="button" class="btn ok sm" data-dec="aprobar" data-prop="' + esc(p.id) + '">Aprobar G0</button>'
      + '<button type="button" class="btn warn sm" data-dec="devolver" data-prop="' + esc(p.id) + '">Devolver</button>'
      + '<button type="button" class="btn err sm" data-dec="rechazar" data-prop="' + esc(p.id) + '">Rechazar</button>'
      + '<button type="button" class="btn ghost sm" data-dec="vincular" data-prop="' + esc(p.id) + '">Vincular a ' + esc((p.duplicado||{}).idea_id || 'existente') + '</button>'
      + '</div></div>';
  }).join('');
  Array.prototype.forEach.call(cont.querySelectorAll('button[data-dec]'), function(btn){
    btn.addEventListener('click', function(){
      decidirPropuesta(btn.getAttribute('data-prop'), btn.getAttribute('data-dec'), btn);
    });
  });
}

function pintarHistorial(historial){
  var cont = document.getElementById('a5-historial');
  if (!cont) return;
  if (!historial || !historial.length){ cont.innerHTML = '<li>Sin movimientos.</li>'; return; }
  cont.innerHTML = historial.map(function(h){
    return '<li><strong>' + esc(h.momento) + '</strong> · ' + esc(h.actor) + ' · ' + esc(h.accion) + ': ' + esc(h.detalle) + '</li>';
  }).join('');
}

function aviso(destino, tipo, html){
  var el = document.getElementById(destino);
  if (el) el.innerHTML = html ? ('<div class="msg ' + tipo + '">' + html + '</div>') : '';
}

/* -------------------------------------------------- A5 · acciones del agente */
async function accionA5(cuerpo){
  var r = await fetch('/api/intake', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(cuerpo)});
  var d = await r.json();
  return {status: r.status, sobre: d, resultado: (d && d.idea) || null};
}

function payloadFormulario(){
  var payload = {
    nombre: document.getElementById('nombre').value,
    unidad: document.getElementById('unidad').value,
    centro_costo: document.getElementById('centro_costo').value,
    dominio: document.getElementById('dominio').value,
    problema: document.getElementById('problema').value,
    patrocinador: document.getElementById('patrocinador').value,
    solicitante: document.getElementById('solicitante').value,
    beneficio: document.getElementById('beneficio').value,
    valor_anual: document.getElementById('valor_anual').value,
    riesgo: document.getElementById('riesgo').value,
    criticidad: document.getElementById('criticidad').value,
    norma: document.getElementById('norma').value === '(ninguna)' ? '' : document.getElementById('norma').value,
    datos_personales: document.getElementById('datos_personales').value,
    base_legal: document.getElementById('base_legal').value,
    declaracion: document.getElementById('declaracion').checked
  };
  var _proyRel = document.getElementById('proyecto_relacionado');
  if (_proyRel && _proyRel.value) payload.proyecto_relacionado = _proyRel.value;
  return payload;
}

function pintarSimilitud(res){
  var cont = document.getElementById('a5-similitud');
  if (!cont) return;
  if (!res || !res.ok){ cont.innerHTML = '<div class="msg err">' + esc((res||{}).error || 'No se pudo analizar.') + '</div>'; return; }
  var filas = res.resultados || [];
  var html = '<div class="msg info"><strong>Similitud semántica</strong> · motor ' + esc(res.motor)
    + ' · umbral duplicado ' + pct((res.umbrales||{}).duplicado)
    + ' · veredicto del borrador: <strong>' + esc(res.veredicto || 'nueva') + '</strong></div>';
  if (!filas.length){
    html += '<div class="a5-empty">No hay solicitudes comparables todavía.</div>';
  } else {
    html += filas.map(function(f){
      var clase = f.veredicto === 'duplicado' ? 'dup' : (f.veredicto === 'relacionada' ? 'rel' : '');
      return '<div class="a5-score"><span class="mono" style="min-width:120px"><a href="idea_detail?id=' + encodeURIComponent(f.idea_id) + '" style="color:#00529B;text-decoration:none;font-weight:700">' + esc(f.idea_id) + '</a></span>'
        + '<span class="bar"><span class="' + clase + '" style="width:' + Math.round((f.similitud||0)*100) + '%"></span></span>'
        + '<span style="min-width:42px;text-align:right">' + pct(f.similitud) + '</span>'
        + '<span class="a5-tag' + (f.veredicto === 'duplicado' ? ' dup' : '') + '">' + esc(f.veredicto) + '</span></div>';
    }).join('');
  }
  cont.innerHTML = html;
}

document.getElementById('a5-analizar').addEventListener('click', async function(){
  var btn = this;
  btn.disabled = true;
  var cuerpo = payloadFormulario();
  cuerpo.accion = 'similitud';
  try {
    var r = await accionA5(cuerpo);
    pintarSimilitud(r.resultado);
  } catch(e){
    pintarSimilitud({ok:false, error:'Error de conexión: ' + e.message});
  } finally { btn.disabled = false; }
});

document.getElementById('a5-guardar-agente').addEventListener('click', async function(){
  var btn = this;
  btn.disabled = true;
  var config = {
    autonomia: document.getElementById('a5-autonomia').value,
    umbral_similitud: document.getElementById('a5-umbral').value,
    umbral_duplicado: document.getElementById('a5-dup').value,
    crear_propuestas_automaticas: document.getElementById('a5-auto').checked,
    completar_borradores: document.getElementById('a5-completar').checked
  };
  var motor = (document.getElementById('a5-motor').value || '').trim();
  if (motor) config.nota_motor = motor;
  try {
    var r = await accionA5({accion:'configurar', config: config});
    var res = r.resultado || {};
    if (res.ok){
      aviso('a5-agente-msg', 'ok', 'Configuración guardada. Campos: ' + esc((res.campos_modificados||[]).join(', ') || 'sin cambios') + '.');
      await cargarCatalogos();
      await cargarLista();
    } else {
      aviso('a5-agente-msg', 'err', esc(res.error || 'No se pudo guardar la configuración.'));
    }
  } catch(e){
    aviso('a5-agente-msg', 'err', 'Error de conexión: ' + esc(e.message));
  } finally { btn.disabled = false; }
});

document.getElementById('a5-recargar').addEventListener('click', async function(){
  await cargarCatalogos();
  await cargarLista();
  aviso('a5-agente-msg', 'info', 'Estado recargado desde el servidor.');
});

document.getElementById('a5-proponer').addEventListener('click', async function(){
  var sel = document.getElementById('a5-idea-select');
  if (!sel.value){ aviso('a5-bandeja-msg', 'warn', 'Elija una solicitud para proponer el triaje.'); return; }
  var btn = this;
  btn.disabled = true;
  try {
    var r = await accionA5({accion:'proponer', idea_id: sel.value});
    var res = r.resultado || {};
    if (res.ok){
      aviso('a5-bandeja-msg', res.persistida ? 'ok' : 'info',
            res.persistida ? ('Borrador ' + esc((res.propuesta||{}).id) + ' creado; requiere decisión humana.')
                           : esc(res.mensaje || 'Vista previa (autonomía consultar): no se guardó.'));
      await cargarLista();
    } else {
      aviso('a5-bandeja-msg', 'err', esc(res.error || 'No se pudo crear el borrador.'));
    }
  } catch(e){
    aviso('a5-bandeja-msg', 'err', 'Error de conexión: ' + esc(e.message));
  } finally { btn.disabled = false; }
});

async function decidirPropuesta(propuestaId, decision, btn){
  var comentario = '';
  if (decision === 'devolver' || decision === 'rechazar'){
    var campo = document.getElementById('com-' + propuestaId);
    comentario = (campo && campo.value || '').trim();
    if (!comentario){
      aviso('a5-bandeja-msg', 'warn', 'Para ' + decision + ' indique el motivo en el comentario del borrador.');
      return;
    }
  }
  var anterior = btn ? btn.textContent : '';
  if (btn){ btn.disabled = true; btn.textContent = 'Registrando…'; }
  try {
    var r = await accionA5({accion:'decidir', propuesta_id: propuestaId, decision: decision, comentario: comentario});
    var res = r.resultado || {};
    if (res.ok){
      var idea = res.idea || {};
      aviso('a5-bandeja-msg', 'ok', 'Decisión humana registrada: <strong>' + esc(decision) + '</strong> sobre ' + esc(idea.id) + ' → ' + esc(idea.estado) + '.');
      await cargarLista();
    } else {
      aviso('a5-bandeja-msg', 'err', esc(res.error || 'No se pudo registrar la decisión.'));
      if (btn){ btn.disabled = false; btn.textContent = anterior; }
    }
  } catch(e){
    aviso('a5-bandeja-msg', 'err', 'Error de conexión: ' + esc(e.message));
    if (btn){ btn.disabled = false; btn.textContent = anterior; }
  }
}

/* contadores y campos condicionales */
var nombre = document.getElementById('nombre'), problema = document.getElementById('problema');
nombre.addEventListener('input', function(){
  var n = this.value.trim().length, c = document.getElementById('cNombre');
  c.textContent = n + ' / 10-80 caracteres';
  c.className = 'counter ' + (n>=10 && n<=80 ? 'ok' : 'bad');
});
problema.addEventListener('input', function(){
  var n = this.value.length, c = document.getElementById('cProblema');
  c.textContent = n + ' / 200-1500 caracteres';
  c.className = 'counter ' + (n>=200 && n<=1500 ? 'ok' : 'bad');
});
document.getElementById('beneficio').addEventListener('change', function(){
  document.getElementById('lblValor').textContent = (this.value === 'Financiero') ? '* (obligatorio)' : '';
});
document.getElementById('criticidad').addEventListener('change', function(){
  document.getElementById('lblNorma').textContent = this.value === 'No' ? '' : '* (obligatoria)';
});
document.getElementById('datos_personales').addEventListener('change', function(){
  document.getElementById('lblBase').textContent = this.value === 'Si' ? '* (obligatoria)' : '';
});

function limpiarFormulario(){
  document.getElementById('form').reset();
  nombre.dispatchEvent(new Event('input'));
  problema.dispatchEvent(new Event('input'));
  actualizarAdjuntos();   /* deja el bloque de adjuntos en su estado inicial */
}

function limpiar(){
  limpiarFormulario();
  document.getElementById('resultado').innerHTML = '';
  document.getElementById('a5-similitud').innerHTML = '';
}

document.getElementById('form').addEventListener('submit', async function(ev){
  ev.preventDefault();
  var payload = payloadFormulario();
  var out = document.getElementById('resultado');
  out.innerHTML = '<div class="msg">Validando y registrando…</div>';
  try{
    var r = await fetch('/api/intake', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    var d = await r.json();
    if(r.ok && d.ok){
      var html = '<div class="msg ok"><div>Registrada. Folio asignado:</div><div class="folio">' + esc(d.idea.id) + '</div>'
        + '<div style="margin-top:6px">Estado: <strong>' + esc(d.idea.estado) + '</strong> · Agente: ' + esc(d.idea.agente) + '</div>';
      if (d.idea.propuesta_pendiente){
        html += '<div style="margin-top:6px">Borrador de triaje: <strong>' + esc(d.idea.propuesta_pendiente) + '</strong> · decida en la bandeja.</div>';
      }
      html += '</div>';
      if(d.advertencias && d.advertencias.length){
        html += '<div class="msg warn"><strong>Advertencias del agente</strong><ul>' + d.advertencias.map(function(a){return '<li>'+esc(a)+'</li>';}).join('') + '</ul></div>';
      }
      out.innerHTML = html;
      limpiarFormulario();
      cargarLista();
    } else {
      out.innerHTML = '<div class="msg err"><strong>No se pudo registrar</strong><ul>'
        + (d.errores||['Error desconocido']).map(function(e){return '<li>'+esc(e)+'</li>';}).join('') + '</ul></div>';
    }
  } catch(e){
    out.innerHTML = '<div class="msg err">Error de conexión con el servidor: ' + esc(e.message) + '</div>';
  }
});


/* ============================================================================
   task-19 · Selectores de empleado/proyecto y documentos adjuntos
   - Solicitante y patrocinador pasan a lista de empleados (10 del aplicativo).
   - "Proyecto relacionado" es opcional: la solicitud puede ser una iniciativa
     nueva. Si se elige un proyecto, se pueden adjuntar documentos a él.
   - Si /api/empleados o /api/proyectos/lista no responden, los campos vuelven
     a ser de texto y el formulario sigue funcionando (degradación).
   ============================================================================ */
var adjuntosIntake = null;

async function inicializarSelects(){
  if (!window.FormSel) return;
  try {
    /* --- personas: solicitante y patrocinador --- */
    var elSol = document.getElementById('solicitante');
    if (elSol) await window.FormSel.rellenar(elSol, 'empleado', { placeholder: 'Seleccione el solicitante…' });
    var elPat = document.getElementById('patrocinador');
    if (elPat) await window.FormSel.rellenar(elPat, 'empleado', { placeholder: 'Seleccione el patrocinador…' });

    /* --- proyecto relacionado (opcional) --- */
    var wrap = document.getElementById('in-proy-wrap');
    var sel = document.getElementById('proyecto_relacionado');
    var lista = await window.FormSel.proyectos();
    if (lista && lista.length && sel) {
      await window.FormSel.rellenar(sel, 'proyecto', { placeholder: '— Nueva iniciativa (sin proyecto) —' });
      wrap.style.display = '';
      sel.addEventListener('change', actualizarAdjuntos);
    } else if (wrap) {
      /* sin catálogo de proyectos: no se muestra el campo (no existía antes) */
      wrap.style.display = 'none';
    }
    actualizarAdjuntos();
  } catch (e) {
    /* nunca bloquear el formulario por los catálogos */
    console.warn('[intake] catálogos de selección no disponibles:', e && e.message);
  }
}

/* Monta la zona de adjuntos solo si hay un proyecto relacionado elegido. */
function actualizarAdjuntos(){
  var cont = document.getElementById('in-adjuntos');
  if (!cont) return;
  if (adjuntosIntake) { try { adjuntosIntake.destruir(); } catch (e) {} adjuntosIntake = null; }
  var sel = document.getElementById('proyecto_relacionado');
  var proy = sel ? String(sel.value || '') : '';
  if (!proy || !window.FormSel) {
    cont.style.display = 'none';
    cont.innerHTML = '';
    return;
  }
  cont.style.display = '';
  adjuntosIntake = window.FormSel.montarAdjuntos(cont, {
    proyecto: function () { return proy; },
    titulo: 'Documentos de la solicitud',
    hint: 'Se asocian al proyecto ' + proy + ' · PDF, Word, Excel, PowerPoint, imágenes, TXT o CSV · máx. 10 MB'
  });
}

cargarCatalogos().then(function () { return inicializarSelects(); }).then(cargarLista);
