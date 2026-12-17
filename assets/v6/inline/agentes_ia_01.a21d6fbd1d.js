/* V6.1 · ARQ-07: extraído de agentes_ia (bloque inline) */

(function(){
  var $=function(s){return document.querySelector(s)};
  var st={catalogo:null,proceso:null,agente:null,motor:null,permisos:{editar:false,aprobar:false},ultimo:null,borrador:null};
  function esc(v){ return window.esc(v); }
  function badgeMotor(m){
    if(!m){return '<span class="badge badge--warn">Motor sin estado</span>'}
    var real=(m.modo==="real");
    return '<span id="motor-badge" class="badge '+(real?"badge--ok":"badge--warn")+'">'+(real?"Motor real":"Motor simulado")+' · '+esc(m.proveedor||"")+(m.modelo?" / "+esc(m.modelo):"")+'</span>';
  }
  function pintarProcesos(){
    var sel=$("#proceso"); var ps=(st.catalogo&&st.catalogo.procesos)||[];
    sel.innerHTML='<option value="">Seleccione un proceso…</option>'+ps.map(function(p){return '<option value="'+esc(p.codigo)+'">'+esc(p.codigo)+' · '+esc(p.nombre)+' ('+esc(p.familia)+')</option>'}).join("");
    var fp=$("#filtro-proceso"); if(fp)fp.innerHTML='<option value="">Todos los procesos</option>'+ps.map(function(p){return '<option value="'+esc(p.codigo)+'">'+esc(p.codigo)+' · '+esc(p.nombre)+'</option>'}).join("");
    var q=new URLSearchParams(location.search).get("proceso"); if(q){sel.value=q.toUpperCase(); cargarProceso()}
  }
  function pintarAgentes(ps){
    st.agente=null; $("#agentes-count").textContent=ps.agentes.length+" agentes";
    $("#agentes").innerHTML=ps.agentes.length?ps.agentes.map(function(a){return '<button type="button" class="agent" data-a="'+esc(a.id)+'"><span class="id">'+esc(a.id)+'</span><b>'+esc(a.nombre)+'</b><span class="p">'+esc(a.perfil)+'</span></button>'}).join(""):'<div class="empty">Este proceso no tiene agentes IA.</div>';
    document.querySelectorAll(".agent").forEach(function(b){b.addEventListener("click",function(){seleccionar(b.getAttribute("data-a"))})});
    $("#ejecutar").disabled=true;
  }
  function seleccionar(aid){
    var ps=st.proceso; if(!ps)return;
    st.agente=(ps.agentes||[]).filter(function(a){return a.id===aid})[0];
    document.querySelectorAll(".agent").forEach(function(b){b.classList.toggle("sel",b.getAttribute("data-a")===aid)});
    $("#ejecutar").disabled=!st.agente;
    var a=st.agente||{};
    var caps=(a.capacidades_v61||[]).map(function(c){return '<li><b>'+esc(c.nombre)+'</b> · '+esc(c.autonomia)+'<br><span class="muted small">'+esc(c.descripcion)+'</span></li>'}).join('');
    $("#resultado").innerHTML='<div class="callout"><b>'+esc(a.id)+' · '+esc(a.nombre)+'</b><br>'+esc(a.descripcion)+'</div><dl class="meta"><div><dt>Responsabilidad</dt><dd>'+esc(a.responsabilidad)+'</dd></div><div><dt>Perfil diseñado</dt><dd>'+esc(a.perfil)+'</dd></div><div><dt>Entregable</dt><dd>'+esc(a.entregable)+'</dd></div><div><dt>Límite de autonomía</dt><dd>'+esc(a.autonomia)+'</dd></div><div><dt>Capacidades V6.1</dt><dd>'+(caps?'<ul style="margin:4px 0 0;padding-left:18px">'+caps+'</ul>':'Sin capacidades nuevas asignadas')+'</dd></div></dl>';
  }
  async function cargarProceso(){
    var code=$("#proceso").value; if(!code){st.proceso=null;$("#agentes").innerHTML='<div class="empty">Seleccione un proceso.</div>';$("#proceso-meta").textContent="";return}
    $("#agentes").innerHTML='<div class="empty"><span class="spin"></span> Cargando agentes…</div>';
    try{
      var r=await fetch('/api/agentes/proceso/'+encodeURIComponent(code),{credentials:'same-origin'}); var d=await r.json();
      if(!d.ok){throw new Error(d.error||"No se pudo cargar")};
      d.proceso.agentes=d.agentes||[]; st.proceso=d.proceso; $("#proceso-meta").innerHTML='<b>'+esc(d.proceso.codigo)+' · '+esc(d.proceso.nombre)+'</b><br>'+esc(d.proceso.familia)+' · '+esc(d.proceso.modo)+' · '+esc(d.proceso.pct_ia)+'% pasos con IA';
      pintarAgentes(d); pintarPasos(d.proceso.pasos||[]);
    }catch(e){$("#agentes").innerHTML='<div class="empty">Error: '+esc(e.message)+'</div>';}
  }
  function pintarPasos(ps){
    $("#pasos").innerHTML=ps.map(function(p,i){var m=(p.modo||"");var cls=(m.indexOf("Híbrido")>=0)?"":"pill--hum";return '<div class="step"><span class="n">'+String(i+1).padStart(2,"0")+'</span><span>'+esc(p.nombre)+'<br><span class="muted small">'+esc(p.sistema||"")+' · '+esc(p.agente||"")+'</span></span><span class="pill '+cls+'">'+esc(m)+'</span></div>'}).join("");
  }
  async function ejecutar(){
    if(!st.proceso||!st.agente)return;
    var btn=$("#ejecutar"); btn.disabled=true; $("#estado-ejec").innerHTML='<span class="spin"></span> Ejecutando con '+esc((st.motor&&st.motor.modo)||"motor")+'…';
    $("#resultado").innerHTML='<div class="empty"><span class="spin"></span> El agente está analizando el proceso; esto puede tardar hasta 45 s.</div>';
    try{
      var r=await fetch('/api/agentes/ejecutar',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({proceso:st.proceso.codigo,agente:st.agente.id,instruccion:$("#instruccion").value})});
      var d=await r.json();
      if(!d.ok){throw new Error(d.error||"Error de ejecución")};
      var fuentes=(d.fuentes||[]).map(function(f){return f.herramienta||f}).join(", ")||"sin fuentes declaradas";
      $("#resultado").innerHTML='<div class="row" style="justify-content:space-between"><span class="badge '+(d.modo==="real"?"badge--ok":"badge--warn")+'">'+esc(d.modo)+'</span><span class="muted small">'+esc(d.duracion_ms||0)+' ms · evento '+esc(d.evento_id||"—")+'</span></div><dl class="meta"><div><dt>Periodo estratégico</dt><dd>'+esc(d.periodo||"—")+'</dd></div><div><dt>Versión vigente</dt><dd>'+esc(d.version_vigente||"sin versión vigente")+'</dd></div><div><dt>Organización</dt><dd>'+esc(d.organizacion||"—")+'</dd></div><div><dt>Fuentes consultadas</dt><dd>'+esc(fuentes)+'</dd></div></dl><div class="out" style="margin-top:10px">'+esc(d.salida)+'</div><div class="callout callout--warn"><b>Borrador no aprobado · requiere confirmación humana.</b> '+(d.motor_error?'El motor falló ('+esc(d.motor_error)+'); se usó respaldo local. ':'')+'El agente no aprueba, firma ni modifica la base.</div>';
      $("#estado-ejec").textContent="Ejecutado";
      st.ultimo=d;
      if(st.permisos.editar){
        $("#acciones-resultado").innerHTML='<input id="titulo-borrador" type="text" style="max-width:360px" placeholder="Título del borrador (opcional)"><button id="guardar-borrador" class="btn btn--primary" type="button">Guardar como borrador IA</button><span class="muted small">El resultado aún no está guardado; el agente no escribe.</span>';
        $("#guardar-borrador").addEventListener("click",guardarBorrador);
      }else{
        $("#acciones-resultado").innerHTML='<span class="muted small">Su perfil puede consultar, pero no guardar borradores (requiere planificacion_estrategica/editar).</span>';
      }
    }catch(e){$("#resultado").innerHTML='<div class="empty">Error: '+esc(e.message)+'</div>';$("#estado-ejec").textContent="Error";}
    finally{btn.disabled=!st.agente}
  }
  function estadoLabel(e){
    var m={propuesto:"Propuesto",en_revision:"En revisión",aprobado:"Aprobado",promovido:"Promovido",descartado:"Descartado"};
    return '<span class="status status--'+esc(e)+'">'+esc(m[e]||e)+'</span>';
  }
  function pintarPermisos(){
    var p=st.permisos||{};
    $("#bandeja-permisos").innerHTML='<b>'+esc(p.usuario||"")+'</b> · revisar: '+(p.editar?"sí":"no")+' · aprobar: '+(p.aprobar?"sí":"no");
    $("#bandeja-permisos").className='badge '+(p.aprobar?"badge--ok":(p.editar?"badge--warn":""));
  }
  async function guardarBorrador(){
    if(!st.ultimo)return;
    var btn=$("#guardar-borrador"); if(btn)btn.disabled=true;
    try{
      var r=await fetch('/api/agentes/borradores',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({proceso:st.proceso.codigo,agente:st.agente.id,periodo:st.ultimo.periodo,instruccion:$("#instruccion").value,titulo:($("#titulo-borrador")||{}).value||"",resultado:st.ultimo})});
      var d=await r.json(); if(!d.ok)throw new Error(d.mensaje||d.error||"No se pudo guardar");
      $("#acciones-resultado").innerHTML='<span class="badge badge--ok">Borrador '+esc(d.borrador.codigo)+' guardado</span> <span class="muted small">Estado propuesto. Revíselo en la bandeja.</span>';
      await abrirBorrador(d.borrador.id); cargarBandeja();
    }catch(e){$("#acciones-resultado").innerHTML='<span class="badge badge--err">'+esc(e.message)+'</span>'; if(btn)btn.disabled=false}
  }
  async function cargarBandeja(){
    var est=$("#filtro-estado").value, proc=$("#filtro-proceso").value;
    $("#lista-borradores").innerHTML='<div class="empty"><span class="spin"></span> Cargando borradores…</div>';
    try{
      var qs=new URLSearchParams(); if(est)qs.set("estado",est); if(proc)qs.set("proceso",proc);
      var r=await fetch('/api/agentes/borradores?'+qs.toString(),{credentials:'same-origin'}); var d=await r.json();
      if(!d.ok)throw new Error(d.mensaje||d.error||"No se pudo cargar la bandeja");
      st.permisos=d.permisos||st.permisos; pintarPermisos();
      var bs=d.borradores||[];
      if(!bs.length){$("#lista-borradores").innerHTML='<div class="empty">No hay borradores con ese filtro. Ejecute un agente y use “Guardar como borrador IA”.</div>';return}
      $("#lista-borradores").innerHTML='<table class="table"><thead><tr><th>Código</th><th>Título</th><th>Proceso / agente</th><th>Periodo</th><th>Estado</th><th>Creado por</th></tr></thead><tbody>'+bs.map(function(b){return '<tr data-id="'+esc(b.id)+'"><td><b>'+esc(b.codigo)+'</b></td><td>'+esc(b.titulo)+'</td><td>'+esc(b.proceso)+' · '+esc(b.agente)+'</td><td>'+esc(b.periodo)+'</td><td>'+estadoLabel(b.estado)+'</td><td>'+esc(b.creado_por)+'</td></tr>'}).join('')+'</tbody></table>';
      $("#lista-borradores").querySelectorAll("tr[data-id]").forEach(function(tr){tr.addEventListener("click",function(){abrirBorrador(tr.getAttribute("data-id"))})});
    }catch(e){$("#lista-borradores").innerHTML='<div class="empty">Error: '+esc(e.message)+'</div>'}
  }
  function _jsonTexto(v){try{return JSON.stringify(v,null,2)}catch(e){return String(v||"")}}
  async function abrirBorrador(id){
    try{
      var r=await fetch('/api/agentes/borradores/'+encodeURIComponent(id),{credentials:'same-origin'}); var d=await r.json();
      if(!d.ok)throw new Error(d.mensaje||d.error||"No se pudo abrir");
      st.borrador=d.borrador; st.permisos=d.permisos||st.permisos; pintarEditor(d.promociones||[]);
    }catch(e){$("#editor-borrador").innerHTML='<div class="empty">Error: '+esc(e.message)+'</div>'}
  }
  function pintarEditor(promociones){
    var b=st.borrador,p=st.permisos||{},s=b.estado;
    var editable=(s==="propuesto"||s==="en_revision")&&p.editar;
    var puedeAprobar=(s==="en_revision")&&p.aprobar;
    var puedePromover=(s==="aprobado")&&p.aprobar;
    var puedeDescartar=(s!=="promovido"&&s!=="descartado")&&(p.editar||p.aprobar);
    var botones="";
    if(editable)botones+='<button id="eb-guardar" class="btn btn--primary" type="button">Guardar revisión</button>';
    if(puedeAprobar)botones+='<button id="eb-aprobar" class="btn btn--primary" type="button">Aprobar</button>';
    if(puedePromover)botones+='<button id="eb-promover" class="btn btn--primary" type="button">Promover a definitivo</button>';
    if(puedeDescartar)botones+='<button id="eb-descartar" class="btn btn--light" type="button">Descartar</button>';
    var promo=(promociones||[]).map(function(x){return '<li>'+esc(x.tipo_destino)+' · '+esc(x.referencia||"")+' · '+esc(x.aprobado_por)+' · '+esc(x.comentario||"")+'</li>'}).join("");
    $("#editor-borrador").innerHTML='<div class="editor"><div class="row" style="justify-content:space-between"><div><span class="badge">'+esc(b.codigo)+'</span> '+estadoLabel(s)+'</div><span class="muted small">Creado por '+esc(b.creado_por)+' · '+esc(b.creado_en||"")+'</span></div><h4>'+esc(b.proceso)+' · '+esc(b.agente)+' · '+esc(b.tipo)+'</h4>'+
      '<label>Título</label><input id="eb-titulo" type="text" value="'+esc(b.titulo||"")+'" '+(editable?'':'disabled')+'>'+
      '<label>Contenido para revisión (texto)</label><textarea id="eb-texto" '+(editable?'':'disabled')+'>'+esc(b.contenido_texto||"")+'</textarea>'+
      '<label>Contenido estructurado (JSON editable; para versión conserva contenido_borrador)</label><textarea id="eb-json" class="json" '+(editable?'':'disabled')+'>'+esc(_jsonTexto(b.contenido))+'</textarea>'+
      '<div class="grid2"><div><label>Comentario de revisión / aprobación / sustento</label><textarea id="eb-comentario" placeholder="Mínimo 8 caracteres para aprobar o promover.">'+esc(b.comentario_revision||"")+'</textarea></div><div><label>Materialidad</label><select id="eb-materialidad"><option value="menor">Menor</option><option value="relevante">Relevante</option><option value="institucional">Institucional</option></select><label>Rol aprobador</label><select id="eb-rol"><option value="CPO">CPO</option><option value="Consejo">Consejo</option></select></div></div>'+
      '<div style="margin-top:10px" class="muted small">'+(b.revisado_por?'Revisado por '+esc(b.revisado_por)+'. ':'')+(b.aprobado_por?'Aprobado por '+esc(b.aprobado_por)+'. ':'')+'Hash: '+esc((b.hash_contenido||"").slice(0,16))+'…</div>'+
      (promo?'<div style="margin-top:10px"><b>Promociones:</b><ul class="small">'+promo+'</ul></div>':'')+
      '<div class="editor-actions">'+botones+'<span id="eb-estado" class="muted small" role="status"></span></div></div>';
    if(editable)$("#eb-guardar").addEventListener("click",guardarRevision);
    if(puedeAprobar)$("#eb-aprobar").addEventListener("click",aprobarBorrador);
    if(puedePromover)$("#eb-promover").addEventListener("click",promoverBorrador);
    if(puedeDescartar)$("#eb-descartar").addEventListener("click",descartarBorrador);
    $("#editor-borrador").scrollIntoView({behavior:"smooth",block:"center"});
  }
  function _jsonEditor(){
    try{return JSON.parse($("#eb-json").value||"{}")}catch(e){throw new Error("JSON inválido: "+e.message)}
  }
  async function guardarRevision(){
    try{
      var body={titulo:$("#eb-titulo").value,contenido_texto:$("#eb-texto").value,contenido:_jsonEditor(),comentario_revision:$("#eb-comentario").value};
      var r=await fetch('/api/agentes/borradores/'+encodeURIComponent(st.borrador.id),{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); var d=await r.json();
      if(!d.ok)throw new Error(d.mensaje||d.error||"No se pudo guardar");
      st.borrador=d.borrador; pintarEditor([]); $("#eb-estado").textContent="Revisión guardada. Estado: en revisión."; cargarBandeja();
    }catch(e){$("#eb-estado").textContent=e.message}
  }
  async function aprobarBorrador(){
    try{
      var body={comentario:$("#eb-comentario").value};
      var r=await fetch('/api/agentes/borradores/'+encodeURIComponent(st.borrador.id)+'/aprobar',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); var d=await r.json();
      if(!d.ok)throw new Error(d.mensaje||d.error||"No se pudo aprobar");
      st.borrador=d.borrador; abrirBorrador(d.borrador.id); cargarBandeja();
    }catch(e){$("#eb-estado").textContent=e.message}
  }
  async function descartarBorrador(){
    if(!confirm("¿Descartar este borrador? No se podrá promover."))return;
    try{
      var r=await fetch('/api/agentes/borradores/'+encodeURIComponent(st.borrador.id)+'/descartar',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({comentario:$("#eb-comentario").value||"Descartado por revisión humana."})}); var d=await r.json();
      if(!d.ok)throw new Error(d.mensaje||d.error||"No se pudo descartar");
      st.borrador=d.borrador; abrirBorrador(d.borrador.id); cargarBandeja();
    }catch(e){$("#eb-estado").textContent=e.message}
  }
  async function promoverBorrador(){
    if(!confirm("¿Promover este borrador a definitivo? Se creará una constancia oficial"+(st.borrador.tipo==="version_estrategia"?" y una versión candidata que requiere firma.":".")))return;
    try{
      var body={confirmar:true,comentario:$("#eb-comentario").value,materialidad:$("#eb-materialidad").value,rol_aprobador:$("#eb-rol").value};
      var r=await fetch('/api/agentes/borradores/'+encodeURIComponent(st.borrador.id)+'/promover',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); var d=await r.json();
      if(!d.ok)throw new Error(d.mensaje||d.error||"No se pudo promover");
      st.borrador=d.borrador; abrirBorrador(d.borrador.id); cargarBandeja();
      $("#editor-borrador").insertAdjacentHTML("afterbegin",'<div class="callout callout--warn"><b>Promovido.</b> '+esc(d.mensaje||"")+' <b>Referencia:</b> '+esc(d.referencia||"")+'</div>');
    }catch(e){$("#eb-estado").textContent=e.message}
  }
  async function iniciar(){
    try{
      var r=await fetch('/api/agentes/catalogo',{credentials:'same-origin'}); var d=await r.json();
      if(!d.ok)throw new Error(d.error||"No se pudo cargar el catálogo");
      st.catalogo=d; st.motor=d.estado&&d.estado.motor; $("#motor-badge").outerHTML=badgeMotor(st.motor);
      var nAgentes=(d.agentes||[]).length||((d.estado||{}).agentes||0);
      var nProcesos=(d.procesos||[]).length;
      var bAg=$("#badge-agentes"), bPr=$("#badge-procesos");
      if(bAg) bAg.textContent=nAgentes+" asistentes IA";
      if(bPr) bPr.textContent=nProcesos+" procesos";
      pintarProcesos();
      try{
        var re=await fetch('/api/agentes/estado',{credentials:'same-origin'}); var de=await re.json();
        if(de.ok){st.permisos=de.permisos||st.permisos}
        else{$("#bandeja-permisos").textContent='Permisos no disponibles';}
      }catch(e){$("#bandeja-permisos").textContent='Permisos no disponibles';}
      pintarPermisos(); cargarBandeja();
    }catch(e){
      $("#proceso").innerHTML='<option>Error al cargar: '+esc(e.message)+'</option>';
      $("#motor-badge").outerHTML='<span class="badge badge--err">Sin conexión con API</span>';
      $("#lista-borradores").innerHTML='<div class="empty">No se pudo cargar la bandeja: '+esc(e.message)+'</div>';
    }
  }
  $("#proceso").addEventListener("change",cargarProceso);
  $("#ejecutar").addEventListener("click",ejecutar);
  $("#recargar-bandeja").addEventListener("click",cargarBandeja);
  $("#filtro-estado").addEventListener("change",cargarBandeja);
  $("#filtro-proceso").addEventListener("change",cargarBandeja);
  $("#limpiar").addEventListener("click",function(){$("#instruccion").value="";$("#estado-ejec").textContent="";$("#resultado").innerHTML='<div class="empty">Seleccione un proceso y un agente; luego ejecute.</div>';$("#acciones-resultado").innerHTML="";$("#ejecutar").disabled=!st.agente;st.ultimo=null});
  iniciar();
})();
