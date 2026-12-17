/* V6.1 · ARQ-07: extraído de inicio_portal (bloque inline) */

// Logging de actividad: solo las ultimas 8 entradas, en grid de 4 columnas
var DEBUG_MAX = 8;
function logDebug(msg, type){
  type = type || 'info';
  var el = document.getElementById('debugLog');
  if(!el){ return; }
  var entry = document.createElement('div');
  entry.className = 'debug-entry ' + type;
  var t = document.createElement('span');
  t.className = 't';
  t.textContent = new Date().toLocaleTimeString();
  entry.appendChild(t);
  entry.appendChild(document.createTextNode(msg));
  entry.title = msg;
  el.appendChild(entry);
  while(el.children.length > DEBUG_MAX){
    el.removeChild(el.firstChild);
  }
  console.log('[' + type.toUpperCase() + '] ' + msg);
}
function toggleDebug(){
  var s = document.getElementById('debugSection');
  if(!s){ return; }
  s.style.display = (s.style.display === 'none') ? '' : 'none';
}
function clearDebug(){
  var el = document.getElementById('debugLog');
  if(el){ el.innerHTML = ''; }
}

// Test Chart.js availability
logDebug('Script iniciado', 'info');
logDebug('Chart disponible: ' + (typeof Chart !== 'undefined'), typeof Chart !== 'undefined' ? 'success' : 'error');
logDebug('Chart.version: ' + (Chart?.version || 'N/A'), 'info');

const COLORS = {
  'Pendiente': '#5b6b80', 'En curso': '#3b82f6', 'Completado': '#22c55e',
  'Requiere revisión': '#f59e0b', 'Automático': '#8b5cf6',
  'Estrategicos': '#00529B', 'Entrega predictiva': '#0A7ABF',
  'Agiles y digitales': '#E30613', 'Operacionales': '#5b6b80'
};
let chartEstados, chartFamilias, chartAgentes, chartDistribucion, chartSLA, chartSLACumplimiento;
let currentProcessData = {};

async function fetchWithLog(url, label){
  logDebug(`Fetch: ${label} → ${url}`, 'info');
  try {
    const r = await fetch(url);
    logDebug(`${label} status: ${r.status}`, r.ok ? 'success' : 'error');
    if(!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    logDebug(`${label} OK, keys: ${Object.keys(data).join(', ')}`, 'success');
    return data;
  } catch(e) {
    logDebug(`${label} ERROR: ${e.message}`, 'error');
    throw e;
  }
}

async function fetchSnap(){ return fetchWithLog('/api/snapshot', 'SNAPSHOT'); }
async function fetchHistory(){ return fetchWithLog('/api/history', 'HISTORY'); }

function badge(s){
  if(s==='Completado') return 'ok';
  if(s==='En curso') return 'work';
  if(s==='Pendiente') return 'pending';
  if(s==='Automático') return 'auto';
  return 'warn';
}
function familyKey(f){
  if(f.includes('Estrategicos')) return 'E';
  if(f.includes('Entrega')) return 'D';
  if(f.includes('Agiles')) return 'A';
  return 'O';
}

const tracks={E:document.getElementById('trackE'),D:document.getElementById('trackD'),A:document.getElementById('trackA'),O:document.getElementById('trackO')};
const durations={E:18,D:20,A:16,O:22};

function formatTime(ts){ return new Date(ts*1000).toLocaleTimeString(); }

function baseOptions(axisLabel, chartTitle){
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: { display: false },
      y: {
        beginAtZero: true,
        title: { display: true, text: axisLabel }
      }
    },
    plugins: {
      title: { display: true, text: chartTitle, font: { size: 11 } },
      legend: { position: 'bottom', labels: { font: { size: 10 } } }
    }
  };
}

function initCharts(){
  logDebug('initCharts() llamado', 'info');

  if(typeof Chart === 'undefined'){
    logDebug('Chart.js NO cargado - graficas deshabilitadas', 'error');
    setStatus('Chart.js no carga', 'error');
    return;
  }
  logDebug('Chart.version: ' + Chart.version, 'info');

  const canvasIds = ['chartEstados','chartFamilias','chartAgentes','chartDistribucion','chartSLA','chartSLACumplimiento'];
  const missing = canvasIds.filter(function(id){ return !document.getElementById(id); });
  if(missing.length){
    logDebug('Canvas faltantes: ' + missing.join(', '), 'error');
    setStatus('Canvas faltantes', 'error');
    return;
  }

  try {
    var zoomOpts = {
      zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'xy' },
      pan: { enabled: true, mode: 'xy' }
    };

    // 1. Estados de procesos
    var oE = baseOptions('Procesos', 'Estados de Procesos');
    oE.plugins.zoom = zoomOpts;
    chartEstados = new Chart(
      document.getElementById('chartEstados').getContext('2d'),
      { type: 'line', data: { labels: [], datasets: [] }, options: oE }
    );
    logDebug('chartEstados OK', 'success');

    // 2. Throughput por familia
    var oF = baseOptions('Completados', 'Throughput por Familia');
    oF.plugins.zoom = zoomOpts;
    chartFamilias = new Chart(
      document.getElementById('chartFamilias').getContext('2d'),
      { type: 'line', data: { labels: [], datasets: [] }, options: oF }
    );
    logDebug('chartFamilias OK', 'success');

    // 3. Agentes activos
    var oA = baseOptions('Agentes', 'Agentes Activos');
    oA.plugins.legend = { display: false };
    oA.scales.y.max = 22;
    oA.plugins.zoom = zoomOpts;
    chartAgentes = new Chart(
      document.getElementById('chartAgentes').getContext('2d'),
      {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            label: 'Agentes Activos',
            data: [],
            borderColor: '#E30613',
            backgroundColor: 'rgba(227,6,19,.1)',
            fill: true,
            tension: 0.35,
            pointRadius: 0
          }]
        },
        options: oA
      }
    );
    logDebug('chartAgentes OK', 'success');

    // 4. Distribucion por familia (doughnut)
    chartDistribucion = new Chart(
      document.getElementById('chartDistribucion').getContext('2d'),
      {
        type: 'doughnut',
        data: { labels: [], datasets: [{ data: [], backgroundColor: [] }] },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { font: { size: 10 } } } }
        }
      }
    );
    logDebug('chartDistribucion OK', 'success');

    // 5. SLA promedio (barras)
    chartSLA = new Chart(
      document.getElementById('chartSLA').getContext('2d'),
      {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, title: { display: true, text: 'Minutos' } },
            x: { title: { display: true, text: 'Familia' } }
          },
          plugins: {
            legend: { display: false },
            title: { display: true, text: 'SLA Promedio', font: { size: 11 } },
            zoom: zoomOpts
          }
        }
      }
    );
    logDebug('chartSLA OK', 'success');

    // 6. SLA cumplimiento (barras)
    chartSLACumplimiento = new Chart(
      document.getElementById('chartSLACumplimiento').getContext('2d'),
      {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, max: 100, title: { display: true, text: '% Cumplimiento' } },
            x: { title: { display: true, text: 'Familia' } }
          },
          plugins: {
            legend: { display: false },
            title: { display: true, text: 'SLA Cumplimiento', font: { size: 11 } },
            zoom: zoomOpts
          }
        }
      }
    );
    logDebug('chartSLACumplimiento OK', 'success');

    logDebug('Todas las graficas inicializadas', 'success');
    setStatus('Graficas OK', 'ok');
  } catch(e) {
    logDebug('initCharts ERROR: ' + e.message, 'error');
    setStatus('Error graficas', 'error');
    console.error(e);
  }
}

function updateCharts(hist){
  if(!hist || !hist.timestamps || !hist.timestamps.length) { logDebug('updateCharts: sin datos históricos', 'info'); return; }
  // Skip if charts not initialized
  if(!chartEstados || !chartFamilias || !chartAgentes){ logDebug('updateCharts: gráficas no inicializadas', 'info'); return; }
  const labels = hist.timestamps.map(formatTime);
  
  const estDs = Object.entries(hist.estados).map(([k,v])=>({label:k,data:v,borderColor:COLORS[k],backgroundColor:COLORS[k]+'20',fill:true,tension:0.35,pointRadius:0}));
  chartEstados.data.labels = labels; chartEstados.data.datasets = estDs; chartEstados.update('none');
  
  const famDs = Object.entries(hist.familias).map(([fam,estados])=>({label:fam,data:estados['Completado']||[],borderColor:COLORS[fam],backgroundColor:COLORS[fam]+'20',fill:true,tension:0.35,pointRadius:0}));
  chartFamilias.data.labels = labels; chartFamilias.data.datasets = famDs; chartFamilias.update('none');
  
  chartAgentes.data.labels = labels; chartAgentes.data.datasets[0].data = hist.agentes_activos; chartAgentes.update('none');

  if(hist.sla_promedio && chartSLA){
    const famLabels = Object.keys(hist.sla_promedio);
    const slaData = famLabels.map(f => hist.sla_promedio[f] ? hist.sla_promedio[f].slice(-1)[0] : 0);
    chartSLA.data.labels = famLabels; chartSLA.data.datasets = [{label:'Tiempo medio (min)',data:slaData,borderWidth:1.5,pointRadius:0,pointHoverRadius:4,backgroundColor:famLabels.map(f=>COLORS[f]),borderColor:famLabels.map(f=>COLORS[f]),borderWidth:1.5}]; chartSLA.update('none');
  }
  if(hist.sla_cumplimiento && chartSLACumplimiento){
    const famLabels = Object.keys(hist.sla_cumplimiento);
    const slaCumplData = famLabels.map(f => hist.sla_cumplimiento[f] ? hist.sla_cumplimiento[f].slice(-1)[0] : 0);
    chartSLACumplimiento.data.labels = famLabels; chartSLACumplimiento.data.datasets = [{label:'% Cumplimiento',data:slaCumplData,borderWidth:1.5,pointRadius:0,pointHoverRadius:4,backgroundColor:famLabels.map(f=>COLORS[f]),borderColor:famLabels.map(f=>COLORS[f]),borderWidth:1.5}]; chartSLACumplimiento.update('none');
  }
  logDebug('updateCharts OK', 'success');
}

function updateDistribucion(data){
  if(!chartDistribucion){ logDebug('updateDistribucion: grafica no inicializada', 'info'); return; }
  const famCounts={};
  Object.values(data.procesos).forEach(p=>{ famCounts[p.familia]=(famCounts[p.familia]||0)+1; });
  chartDistribucion.data.labels = Object.keys(famCounts);
  chartDistribucion.data.datasets[0].data = Object.values(famCounts);
  chartDistribucion.data.datasets[0].backgroundColor = Object.keys(famCounts).map(k=>COLORS[k]);
  chartDistribucion.update('none');
  logDebug('updateDistribucion OK', 'success');
}

function renderKPI(data){
  const proc=Object.values(data.procesos);
  const total=proc.length;
  const completados=proc.filter(p=>p.estado==='Completado').length;
  const enCurso=proc.filter(p=>p.estado==='En curso').length;
  const agente100=proc.filter(p=>p.agente_100).length;
  const agentesActivos=data.agentes_activos.length;
  const pct=total?Math.round((completados/total)*100):0;
  document.getElementById('kpiGrid').innerHTML=`
    <div class="kpi-card"><div class="kpi-value">${total}</div><div class="kpi-label">Procesos Totales</div></div>
    <div class="kpi-card"><div class="kpi-value">${completados}</div><div class="kpi-label">Completados</div></div>
    <div class="kpi-card"><div class="kpi-value">${enCurso}</div><div class="kpi-label">En Curso</div></div>
    <div class="kpi-card accent"><div class="kpi-value">${pct}%</div><div class="kpi-label">% Completitud</div></div>
    <div class="kpi-card"><div class="kpi-value">${agente100}</div><div class="kpi-label">100% Agente IA</div></div>
    <div class="kpi-card"><div class="kpi-value">${agentesActivos}</div><div class="kpi-label">Agentes Activos</div></div>
  `;
  logDebug('renderKPI OK', 'success');
}

function renderSLA(data){
  const slaP = data.sla_promedio || {};
  const slaC = data.sla_cumplimiento || {};
  const slaO = data.sla_objetivos || {};
  const familias = ['Estrategicos','Entrega predictiva','Agiles y digitales','Operacionales'];
  document.getElementById('slaGrid').innerHTML = familias.map(fam => {
    const avg = slaP[fam] || 0; const cumpl = slaC[fam] || 0; const obj = slaO[fam] || 0;
    const cls = cumpl >= 90 ? 'ok' : (cumpl >= 70 ? 'warn' : 'crit');
    return `<div class="sla-card"><div class="sla-card-header">${fam}</div><div class="sla-row"><span class="label">Objetivo:</span><span class="value">${obj} min</span></div><div class="sla-row"><span class="label">Tiempo medio:</span><span class="value">${avg} min</span></div><div class="sla-row"><span class="label">Cumplimiento:</span><span class="value ${cls}">${cumpl}%</span></div></div>`;
  }).join('');
  logDebug('renderSLA OK', 'success');
}

function renderSidebar(data){
  const familias = ['Estrategicos','Entrega predictiva','Agiles y digitales','Operacionales'];
  const html = familias.map(fam => {
    const procs = Object.entries(data.procesos).filter(([k,v])=>v.familia===fam);
    return procs.map(([k,v])=>`<li><a href="process_detail.html?id=${k}"><span class="proc-code">${k}</span><span class="proc-name">${v.nombre}</span><span class="proc-status ${badge(v.estado)}">${v.estado}</span></a></li>`).join('');
  }).join('');
  document.getElementById('sidebarProcs').innerHTML = html;
  logDebug('renderSidebar OK', 'success');
}

function setStatus(text, type='loading'){
  /* P4: se elimino el indicador flotante. El estado queda publicado en
     data-estado / data-estado-texto del <body class="un-page"> (informacion no invasiva) y
     solo los errores avisan mediante un toast, para no tapar el contenido. */
  const estado = type === 'ok' ? 'ok' : (type === 'error' ? 'error' : 'cargando');
  document.body.setAttribute('data-estado', estado);
  document.body.setAttribute('data-estado-texto', text);
  if (estado === 'error' && window.UX42 && typeof UX42.toast === 'function') {
    UX42.toast(text, 'error');
  }
}


var FILAS = 3;      // carriles verticales por recuadro (uno por solicitud visible)
var SWIM_MAX = 3;   // maximo de solicitudes visibles a la vez
var swimTimer = null;

var lanesState = {
  E:{pool:[],active:0,next:0,rows:[false,false,false]},
  D:{pool:[],active:0,next:0,rows:[false,false,false]},
  A:{pool:[],active:0,next:0,rows:[false,false,false]},
  O:{pool:[],active:0,next:0,rows:[false,false,false]}
};

function filasLibres(key){
  var out = [];
  var rows = lanesState[key].rows;
  for(var r=0; r<rows.length; r++){ if(!rows[r]) out.push(r); }
  return out;
}

function pickBubbles(laneKey, n){
  var st = lanesState[laneKey];
  var out = [];
  if(!st.pool.length) return out;
  for(var i=0; i<n; i++){
    var proc = st.pool[st.next % st.pool.length];
    var sols = proc.solicitudes;
    var sol = sols[(st.next + i) % sols.length];
    out.push({codigo:proc.codigo, proceso:proc.proceso, sol:sol});
    st.next++;
  }
  return out;
}

function spawnBubble(laneKey, item, fila){
  var track = tracks[laneKey];
  if(!track) return;
  var st = lanesState[laneKey];
  st.rows[fila] = true;   // reserva la fila: dos solicitudes nunca comparten carril
  st.active++;

  var b = document.createElement('span');
  b.className = 'swim-bubble';
  b.setAttribute('data-id', item.codigo);
  b.textContent = item.codigo + ' \u00b7 ' + item.sol;
  b.title = item.codigo + ' \u2014 ' + item.proceso + ' | Solicitud: ' + item.sol;
  b.style.top = (12 + fila * 44) + 'px';
  b.style.setProperty('--in', '-' + (b.offsetWidth + 40) + 'px');  // arranca fuera, a la IZQUIERDA
  track.appendChild(b);
  b.style.setProperty('--out', (track.clientWidth + 20) + 'px'); // sale por la DERECHA
  var dur = 6 + Math.random() * 2;
  b.style.animation = 'swim-left ' + dur + 's linear forwards';

  b.addEventListener('click', function(){
    window.location.href = 'process_detail.html?id=' + this.getAttribute('data-id');
  });
  b.addEventListener('animationend', function(){
    st.active = Math.max(0, st.active - 1);
    st.rows[fila] = false;   // libera el carril
    if(b.parentNode){ b.parentNode.removeChild(b); }
  });
}

function tickSwimlanes(){
  Object.keys(lanesState).forEach(function(key){
    var st = lanesState[key];
    if(!st.pool.length) return;
    var libres = filasLibres(key);
    if(!libres.length) return;                       // las 3 filas ocupadas -> no entra nada
    var r = Math.random();
    var n = (r < 0.70) ? 0 : (r < 0.90 ? 1 : (r < 0.97 ? 2 : 3));
    n = Math.min(n, libres.length, SWIM_MAX - st.active);
    if(n <= 0) return;
    // elige filas libres al azar sin repetir
    for(var k=libres.length-1; k>0; k--){
      var q = Math.floor(Math.random() * (k+1));
      var tmp = libres[k]; libres[k] = libres[q]; libres[q] = tmp;
    }
    var items = pickBubbles(key, n);
    for(var x=0; x<items.length; x++){ spawnBubble(key, items[x], libres[x]); }
  });
}

async function refresh(){
  setStatus('Cargando datos...', 'loading');
  logDebug('=== REFRESH INICIADO ===', 'info');
  try {
    const [data, hist] = await Promise.all([fetchSnap(), fetchHistory()]);
    currentProcessData = data;
    logDebug('Datos recibidos, renderizando...', 'info');
    setStatus('Renderizando...', 'loading');
    
    renderKPI(data); renderSLA(data); renderSidebar(data);
    updateCharts(hist); updateDistribucion(data);

    document.getElementById('agentes').innerHTML = data.agentes_activos.map(a=>`<span class="agent-tag">${a}</span>`).join('');
    document.getElementById('log').textContent = data.eventos.map(e=>`${new Date(e.ts*1000).toLocaleTimeString()} ${e.proceso} — ${e.agente} ${e.accion} [${e.estado}]`).join('\n');

    // Pool de solicitudes por familia (5 por proceso) y emision aleatoria 0-3 cada 2s
    var pools = {E:[],D:[],A:[],O:[]};
    Object.entries(data.procesos).forEach(function(pair){
      var k = pair[0], v = pair[1];
      if(!v.agente_100) return;
      var sols = (v.solicitudes && v.solicitudes.length) ? v.solicitudes : [v.nombre];
      pools[familyKey(v.familia)].push({codigo:k, proceso:v.nombre, solicitudes:sols});
    });
    Object.keys(lanesState).forEach(function(key){
      lanesState[key].pool = pools[key] || [];
    });
    if(!swimTimer){
      swimTimer = setInterval(tickSwimlanes, 2000);
      tickSwimlanes();  // primera emision inmediata
    }
    setStatus('Actualizado ✓', 'ok');
    logDebug('=== REFRESH COMPLETADO ===', 'success');
  } catch(e) {
    setStatus('Error ⚠', 'error');
    logDebug(`refresh ERROR: ${e.message}`, 'error');
    console.error(e);
  }
}

function exportData(){ fetch('/api/snapshot').then(r=>r.json()).then(data=>{ const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url;a.download=`gestion_snapshot_${Date.now()}.json`;a.click();URL.revokeObjectURL(url); }); }
function scrollToSection(id){ document.getElementById(id)?.scrollIntoView({behavior:'smooth'}); }

// Global error handler
window.addEventListener('error', (e) => {
  logDebug(`Global ERROR: ${e.message} at ${e.filename}:${e.lineno}`, 'error');
});
window.addEventListener('unhandledrejection', (e) => {
  logDebug(`Unhandled Promise: ${e.reason}`, 'error');
});

// Initialize with robust error handling
logDebug('Inicializando gráficas...', 'info');
try {
  initCharts();
  logDebug('Gráficas OK, iniciando refresh loop (3s)...', 'info');
  setInterval(refresh, 3000);
  // First refresh with error handling
  refresh().catch(e => {
    logDebug('Initial refresh failed: ' + e.message, 'error');
    setStatus('Error inicial ⚠', 'error');
  });
} catch(e) {
  logDebug('Init FATAL: ' + e.message, 'error');
  setStatus('Error init ⚠', 'error');
  console.error(e);
}
