/* V6.1 · ARQ-07: extraído de process_detail (bloque inline) */

// Get process ID from URL
const urlParams = new URLSearchParams(window.location.search);
let procId = urlParams.get('id');
// Soporta también el alias /process_E01.html (sin query string)
if(!procId){
  const m = window.location.pathname.match(/process_([A-Za-z]\d{2})\.html/i);
  if(m) procId = m[1].toUpperCase();
}
procId = (procId || 'E01').toUpperCase();
try { document.getElementById('btnAgentes').href = '/agentes_ia.html?proceso=' + encodeURIComponent(procId); } catch (e) {}

// Filtro por estado recibido en la URL: ?id=A05&estado=completado#solicitudes
var estadoFiltro = (urlParams.get('estado') || '').toLowerCase();
var ETIQUETA_ESTADO = {
  'completado': 'Completados',
  'en_progreso': 'En Progreso',
  'en_revision': 'En Revisión',
  'pendiente': 'Pendientes',
  'activas': 'Activas'
};
function aplicarHrefs(){
  var base = '/process_detail.html?id=' + encodeURIComponent(procId);
  var c1 = document.getElementById('cardCompleted');
  var c2 = document.getElementById('cardInProgress');
  var c3 = document.getElementById('cardSolicitudes');
  if(c1) c1.href = base + '&estado=completado#solicitudes';
  if(c2) c2.href = base + '&estado=en_progreso#solicitudes';
  if(c3) c3.href = base + '&estado=activas#solicitudes';
}
aplicarHrefs();

// State
let processData = null;
let refreshInterval = null;

async function fetchProcessDetail(){
  try {
    const resp = await fetch(`/api/process/${procId}`);
    if(!resp.ok) throw new Error('Proceso no encontrado');
    return await resp.json();
  } catch(e) {
    console.error(e);
    return null;
  }
}

function formatTime(ms){
  const d = new Date(ms);
  return d.toLocaleTimeString();
}

function formatDuration(ms){
  const min = Math.floor(ms / 60000);
  const hr = Math.floor(min / 60);
  if(hr > 0) return `${hr}h ${min%60}m`;
  return `${min}m`;
}

function renderFlow(data){
  if(!data) return;
  processData = data;

  // CRITICO: mostrar el contenido y ocultar el spinner de carga
  var loadingEl = document.getElementById('loadingState');
  var contentEl = document.getElementById('content');
  if(loadingEl) loadingEl.style.display = 'none';
  if(contentEl) contentEl.style.display = 'block';

  document.getElementById('procTitle').textContent = data.nombre;
  document.getElementById('procCode').textContent = data.proceso;
  document.getElementById('flowTitle').textContent = `${data.proceso} · ${data.nombre}`;
  document.getElementById('flowFamilia').textContent = data.familia;
  document.getElementById('flowAgente100').textContent = data.agente_100 ? 'Sí' : 'No';
  document.getElementById('flowUpdated').textContent = new Date(data.timestamp*1000).toLocaleString();
  
  const pasos = data.pasos || [];
  const solicitudes = data.solicitudes_en_curso || [];
  
  // Stats (los contadores miden SOLICITUDES para coincidir con la lista filtrada)
  const totalSteps = pasos.length;
  const completadas = solicitudes.filter(s=>s.estado==='completado').length;
  const enProgreso = solicitudes.filter(s=>s.estado==='en_progreso').length;
  const activas = solicitudes.filter(s=>s.estado!=='completado').length;
  const avgTime = totalSteps
    ? pasos.reduce((a,p)=>a+(p.duracion_min||0),0)/totalSteps
    : 0;

  document.getElementById('statTotalSteps').textContent = totalSteps;
  document.getElementById('statCompleted').textContent = completadas;
  document.getElementById('statInProgress').textContent = enProgreso;
  document.getElementById('statSolicitudes').textContent = activas;
  document.getElementById('statAvgTime').textContent = Math.round(avgTime);
  
  // Render Steps on Canvas
  const canvas = document.getElementById('flowCanvas');
  const connectors = document.getElementById('flowConnectors');
  canvas.innerHTML = '';
  connectors.innerHTML = '';
  
  // Layout: horizontal flow
  const startX = 60;
  const startY = 80;
  const stepW = 200;
  const stepH = 140;
  const gapX = 60;
  const gapY = 180;
  
  // Calculate positions (zigzag for better fit)
  const positions = pasos.map((p, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    return {
      x: startX + col * (stepW + gapX),
      y: startY + row * gapY
    };
  });
  
  // Set canvas size
  const maxX = Math.max(...positions.map(p=>p.x + stepW)) + 60;
  const maxY = Math.max(...positions.map(p=>p.y + stepH)) + 60;
  canvas.style.width = `${maxX}px`;
  canvas.style.height = `${maxY}px`;
  connectors.setAttribute('width', maxX);
  connectors.setAttribute('height', maxY);
  
  // Draw connectors first (lines between steps)
  pasos.forEach((p, i) => {
    if(i < pasos.length - 1){
      const pos1 = positions[i];
      const pos2 = positions[i+1];
      const x1 = pos1.x + stepW;
      const y1 = pos1.y + stepH/2;
      const x2 = pos2.x;
      const y2 = pos2.y + stepH/2;
      
      // Curved path
      const cx = (x1 + x2) / 2;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const isActive = p.estado !== 'pendiente' || pasos[i+1].estado !== 'pendiente';
      path.setAttribute('d', `M ${x1} ${y1} C ${cx} ${y1} ${cx} ${y2} ${x2} ${y2}`);
      path.setAttribute('class', `connector-line ${isActive ? 'active' : ''}`);
      connectors.appendChild(path);
    }
  });
  
  // Draw step nodes
  pasos.forEach((p, i) => {
    const pos = positions[i];
    const node = document.createElement('div');
    node.className = `step-node ${p.estado || 'pendiente'}`;
    node.style.left = `${pos.x}px`;
    node.style.top = `${pos.y}px`;
    node.style.width = `${stepW}px`;
    node.title = `Paso ${p.orden}: ${p.nombre}`;
    
    // Update step state based on solicitudes
    const solInStep = solicitudes.filter(s=>s.paso_actual === i);
    const hasActive = solInStep.some(s=>s.estado==='en_progreso');
    const hasCompleted = solInStep.some(s=>s.estado==='completado');
    
    let stepEstado = 'pendiente';
    let stepProgreso = 0;
    if(hasActive) { stepEstado = 'en_progreso'; stepProgreso = Math.max(...solInStep.map(s=>s.progreso_paso)); }
    else if(hasCompleted || solInStep.some(s=>s.estado==='en_revision')) { stepEstado = 'en_progreso'; stepProgreso = 100; }
    else if(i < pasos.length-1 && pasos[i+1].estado === 'completado') { stepEstado = 'completado'; stepProgreso = 100; }
    
    p.estado = stepEstado;
    p.progreso = stepProgreso;
    
    node.className = `step-node ${stepEstado}${stepEstado==='en_progreso' ? ' current' : ''}`;
    
    node.innerHTML = `
      <div class="step-header">
        <span class="step-num">${p.orden}</span>
        <span class="step-tipo ${p.tipo}">${p.tipo}</span>
      </div>
      <div class="step-title">${p.nombre}</div>
      <div class="step-meta">
        <span>🤖 ${p.agente}</span>
        <span>💻 ${p.sistema}</span>
        <span>⏱️ ${p.duracion_min} min</span>
      </div>
      <div class="step-progress"><div class="step-progress-bar ${stepEstado==='completado'?'completed':(stepEstado==='en_progreso'?'current':'')}" style="width:${stepProgreso}%"></div></div>
    `;
    canvas.appendChild(node);
  });
  
  // Render Solicitudes
  renderSolicitudes(solicitudes, pasos);
}

function renderSolicitudes(solicitudes, pasos){
  const grid = document.getElementById('solicitudesGrid');
  const titulo = document.getElementById('solicitudesTitulo');
  const barra = document.getElementById('filterBar');

  // Filtrar por el estado indicado en la URL
  var lista = solicitudes || [];
  var activas = lista.filter(function(s){ return s.estado !== 'completado'; });
  if(estadoFiltro === 'completado'){
    lista = lista.filter(function(s){ return s.estado === 'completado'; });
  } else if(estadoFiltro === 'activas'){
    lista = activas;
  } else if(estadoFiltro){
    lista = lista.filter(function(s){ return s.estado === estadoFiltro; });
  }

  // Titulo + chip de filtro
  if(titulo){
    var etq = ETIQUETA_ESTADO[estadoFiltro];
    titulo.textContent = etq
      ? 'Solicitudes — ' + etq + ' (' + lista.length + ')'
      : 'Solicitudes en Curso (Tracking en Vivo)';
  }
  if(barra){
    barra.innerHTML = estadoFiltro && ETIQUETA_ESTADO[estadoFiltro]
      ? '<span class="filter-chip">' + ETIQUETA_ESTADO[estadoFiltro] + '</span>'
        + '<a class="filter-clear" href="/process_detail.html?id=' + encodeURIComponent(procId) + '">✕ Ver todas</a>'
      : '';
  }

  if(!lista.length){
    var msg = estadoFiltro
      ? 'No hay solicitudes en estado "' + (ETIQUETA_ESTADO[estadoFiltro] || estadoFiltro) + '" para este proceso.'
      : 'No hay solicitudes en curso en este momento';
    grid.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted)">' + msg + '</div>';
    return;
  }

  grid.innerHTML = lista.map(s => {
    const paso = pasos[s.paso_actual];
    const estadoClass = s.estado === 'completado' ? 'ok' : (s.estado === 'en_progreso' ? 'work' : (s.estado === 'en_revision' ? 'warn' : 'pending'));
    const estadoLabel = {'pendiente':'Pendiente','en_progreso':'En Progreso','en_revision':'En Revisión','completado':'Completado'}[s.estado] || s.estado;
    
    const detalleUrl = '/solicitud_detail.html?id=' + encodeURIComponent(s.id);
    return `
    <a class="sol-card" href="${detalleUrl}" title="Ver detalle de ${s.id}">
      <div class="sol-header">
        <span class="sol-id">${s.id}</span>
        <span class="sol-priority ${s.prioridad}">${s.prioridad}</span>
      </div>
      <div class="sol-body">
        <div class="sol-title">${s.titulo}</div>
        <div class="sol-current-step">
          <strong>Paso actual (${paso?.orden||'?'}):</strong> ${s.paso_nombre}
        </div>
        <div class="sol-progress"><div class="sol-progress-bar" style="width:${s.progreso_paso}%;background:${s.estado==='completado'?'#22c55e':(s.estado==='en_progreso'?'var(--ban-4)':'var(--ban-3)')}"></div></div>
        <div class="sol-footer">
          <span><strong>Asignado:</strong> ${s.asignado_a}</span>
          <span><strong>Estado:</strong> <span class="status ${estadoClass}">${estadoLabel}</span></span>
          <span><strong>Inicio:</strong> ${formatTime(s.inicio)}</span>
        </div>
        <div class="sol-open">Ver detalle →</div>
      </div>
    </a>`;
  }).join('');

  // Desplazamiento a la lista cuando se llega desde una tarjeta de estado
  if(estadoFiltro && !window.__yaDesplazado){
    window.__yaDesplazado = true;
    var sec = document.getElementById('solicitudes');
    if(sec && sec.scrollIntoView){
      setTimeout(function(){ sec.scrollIntoView({behavior:'smooth', block:'start'}); }, 120);
    }
  }
}

async function refresh(){
  const data = await fetchProcessDetail();
  if(data){
    renderFlow(data);
  } else {
    var loadingEl = document.getElementById('loadingState');
    if(loadingEl){
      loadingEl.style.display = 'flex';
      loadingEl.innerHTML = '<div style="color:var(--ban-4);text-align:center">'
        + '<div style="font-size:16px;font-weight:700;margin-bottom:8px">No se pudo cargar el proceso ' + procId + '</div>'
        + '<div style="font-size:12px;color:var(--muted);margin-bottom:12px">Verifique que el servidor del aplicativo esté en ejecución.</div>'
        + '<a href="/dashboard" style="color:var(--ban-1);font-weight:700">← Volver al dashboard</a></div>';
    }
  }
}

// Initial load
refresh();
// Auto-refresh every 5 seconds for live tracking
refreshInterval = setInterval(refresh, 5000);

// Cleanup on unload
window.addEventListener('beforeunload', () => {
  if(refreshInterval) clearInterval(refreshInterval);
});
