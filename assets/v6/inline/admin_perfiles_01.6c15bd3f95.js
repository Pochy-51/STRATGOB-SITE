/* V6.1 · ARQ-07: extraído de admin_perfiles (bloque inline) */

(function(){
'use strict';
var API='/api';
var MATRIZ=null, PERFIL=null, SEL=null, SUCIO=false;
var LETRA={ver:'V',editar:'E',aprobar:'A'};

function $(id){return document.getElementById(id);}
function esc(s){ return window.esc(s); }
function msg(el,tipo,texto){var m=$(el);
  if(!texto){m.className='msg';m.textContent='';return;}
  m.className='msg show '+tipo;m.textContent=texto;}

function cargar(){
  fetch(API+'/permisos/matriz').then(function(r){return r.json();}).then(function(d){
    MATRIZ=d;
    if(!PERFIL&&d.perfiles.length) PERFIL=d.perfiles[0].id;
    pintarTabs();
    pintarMatriz();
  }).catch(function(e){
    $('mxBody').innerHTML='<tr><td colspan="4">'+bloqueVacio('No se pudo cargar la matriz',
      'El servidor no respondió a la consulta de permisos: '+esc(e.message)+'.'+
      ' <button class="btn gris mini" id="mxReintentar">Reintentar</button>')+'</td></tr>';
    var b=$('mxReintentar'); if(b) b.onclick=cargar;
  });
}

function bloqueVacio(titulo, detalle, accion){
  return '<div class="uia-vacio"><div class="uia-vacio-icono" aria-hidden="true">◇</div>'
    +'<div class="uia-vacio-titulo">'+esc(titulo)+'</div>'
    +'<div class="uia-vacio-detalle">'+detalle+'</div>'
    +(accion?'<div class="uia-vacio-acciones">'+accion+'</div>':'')+'</div>';
}

function cargarUsuariosPorPerfil(){
  return fetch(API+'/perfiles').then(function(r){return r.json();}).then(function(d){
    window.__PERF_INFO={};
    (d.perfiles||[]).forEach(function(p){window.__PERF_INFO[p.id]=p;});
  }).catch(function(){window.__PERF_INFO={};});
}

function pintarTabs(){
  if(!MATRIZ) return;
  var info=window.__PERF_INFO||{};
  if(!MATRIZ.perfiles.length){
    $('ptabs').innerHTML=bloqueVacio('Sin perfiles de acceso','Cree un perfil local con «Nuevo perfil» o revise la carga del servidor.');
    return;
  }
  $('ptabs').innerHTML=MATRIZ.perfiles.map(function(p){
    var n=(info[p.id]||{}).n_usuarios||0;
    var auths=(info[p.id]||{}).auth_profiles||[];
    return '<button class="ptab'+(p.id===PERFIL?' on':'')+'" data-p="'+esc(p.id)+'" role="tab" aria-selected="'+(p.id===PERFIL?'true':'false')+'">'
      +esc(p.nombre)+'<span class="n">'+n+' usuario(s)'+(p.sistema?' · sistema':'')+'</span>'
      +(auths.length?'<span class="n">🔐 '+auths.join(' · ')+'</span>':'')
      +'</button>';
  }).join('');
  Array.prototype.forEach.call(document.querySelectorAll('.ptab'),function(b){
    b.onclick=function(){
      if(SUCIO&&!confirm('Hay cambios sin guardar. ¿Descartarlos?')) return;
      PERFIL=b.getAttribute('data-p');SUCIO=false;
      pintarTabs();pintarMatriz();};
  });
}

function pintarMatriz(){
  if(!MATRIZ) return;
  var perf=null;
  MATRIZ.perfiles.forEach(function(p){if(p.id===PERFIL)perf=p;});
  if(!perf) return;
  SEL={};
  Object.keys(perf.secciones||{}).forEach(function(sid){
    SEL[sid]={};
    (perf.secciones[sid]||[]).forEach(function(p){SEL[sid][p]=true;});
  });

  $('mxTitulo').textContent='Matriz de permisos — '+perf.nombre+(perf.sistema?' (perfil del sistema)':'');

  $('mxHead').innerHTML='<tr><th scope="col" style="text-align:left">Sección</th>'
    +MATRIZ.permisos.map(function(p){return '<th scope="col" style="width:64px">'+esc(p.nombre)+'</th>';}).join('')
    +'</tr>';

  var porTipo={};
  MATRIZ.secciones.forEach(function(s){
    (porTipo[s.tipo]=porTipo[s.tipo]||[]).push(s);
  });

  var html='';
  MATRIZ.tipos_proceso.forEach(function(t){
    var secs=porTipo[t.id]||[];
    if(!secs.length) return;
    html+='<tr class="grp" data-grupo="'+esc(t.id)+'"><td colspan="4">'+esc(t.nombre)+' · '+esc(t.rango)+'</td></tr>';
    secs.forEach(function(s){
      html+='<tr data-grupo="'+esc(t.id)+'" data-seccion="'+esc(s.id)+'"><td class="sec">'+esc(s.nombre)+' <span class="sec-tipo t-'+esc(s.tipo)+'">'
        +esc(s.tipo)+'</span></td>';
      MATRIZ.permisos.forEach(function(p){
        var on=SEL[s.id]&&SEL[s.id][p.id];
        html+='<td><button class="pbox '+(on?'on ':'')+LETRA[p.id].toLowerCase()+'" '
          +'data-s="'+esc(s.id)+'" data-p="'+esc(p.id)+'" title="'+esc(p.descripcion)+'" '
          +'aria-label="'+esc(s.nombre)+': '+esc(p.nombre)+'" aria-pressed="'+(on?'true':'false')+'">'
          +LETRA[p.id]+'</button></td>';
      });
      html+='</tr>';
    });
  });
  html+='<tr id="mxSinResultados" hidden><td colspan="4">'+bloqueVacio('Sin secciones para el filtro',
    'Pruebe con otro texto o desactive «Solo secciones otorgadas».')+'</td></tr>';
  $('mxBody').innerHTML=html;

  Array.prototype.forEach.call(document.querySelectorAll('.pbox'),function(b){
    b.onclick=function(){
      var sid=b.getAttribute('data-s'), pid=b.getAttribute('data-p');
      SEL[sid]=SEL[sid]||{};
      if(SEL[sid][pid]){ delete SEL[sid][pid]; }
      else {
        SEL[sid][pid]=true;
        // Coherencia: ver es requisito de editar y aprobar
        if((pid==='editar'||pid==='aprobar')) SEL[sid]['ver']=true;
      }
      SUCIO=true;
      var on=!!SEL[sid][pid];
      b.classList.toggle('on',on);
      b.setAttribute('aria-pressed',on?'true':'false');
      if(pid==='editar'||pid==='aprobar'){
        var vb=document.querySelector('.pbox[data-s="'+sid+'"][data-p="ver"]');
        if(vb){ vb.classList.toggle('on',!!SEL[sid]['ver']); vb.setAttribute('aria-pressed',SEL[sid]['ver']?'true':'false'); }
      }
      pintarResumen();
      aplicarFiltroMatriz();
    };
  });
  pintarResumen();
  aplicarFiltroMatriz();
}

function aplicarFiltroMatriz(){
  var q=($('mxFiltro')?$('mxFiltro').value.trim().toLowerCase():'');
  var solo=!!($('mxSoloOtorgados')&&$('mxSoloOtorgados').checked);
  var filas=Array.prototype.slice.call(document.querySelectorAll('#mxBody tr'));
  var visiblesPorGrupo={};
  filas.forEach(function(tr){
    if(tr.classList.contains('grp')||tr.id==='mxSinResultados') return;
    var sid=tr.getAttribute('data-seccion');
    if(!sid) return;
    var texto=tr.textContent.toLowerCase();
    var otorgado=Object.keys(SEL[sid]||{}).length>0;
    var visible=(!q||texto.indexOf(q)!==-1)&&(!solo||otorgado);
    tr.hidden=!visible;
    if(visible){var g=tr.getAttribute('data-grupo');visiblesPorGrupo[g]=(visiblesPorGrupo[g]||0)+1;}
  });
  var alguno=false;
  filas.forEach(function(tr){
    if(tr.classList.contains('grp')){
      var g=tr.getAttribute('data-grupo');
      var v=visiblesPorGrupo[g]||0;
      tr.hidden=!v;
      if(v) alguno=true;
    }
  });
  var sin=$('mxSinResultados');
  if(sin) sin.hidden=alguno;
}

function pintarResumen(){
  if(!MATRIZ) return;
  var secs=Object.keys(SEL).length;
  var perms=0;
  Object.keys(SEL).forEach(function(s){perms+=Object.keys(SEL[s]).length;});
  $('mxResumen').innerHTML='Secciones otorgadas: <strong>'+secs+'</strong> de '+MATRIZ.secciones.length
    +' · Permisos totales: <strong>'+perms+'</strong>'
    +(SUCIO?' · <span style="color:#b45309;font-weight:800">cambios sin guardar</span>'
          :' · <span style="color:#059669;font-weight:700">sincronizado</span>');
}

function guardar(){
  if(!PERFIL) return;
  var secciones={};
  Object.keys(SEL).forEach(function(s){
    var perms=Object.keys(SEL[s]);
    if(perms.length) secciones[s]=perms;
  });
  var boton=$('btnGuardar');
  if(window.UIA){window.UIA.marcarCargando(boton,'Guardando…');}else{boton.disabled=true;}
  function liberar(){if(window.UIA){window.UIA.liberarBoton(boton);}else{boton.disabled=false;}}
  fetch(API+'/perfiles/'+encodeURIComponent(PERFIL),{
    method:'PATCH',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({secciones:secciones})
  }).then(function(r){return r.json().then(function(d){return {s:r.status,d:d};});})
  .then(function(x){
    liberar();
    if(x.d.ok){ SUCIO=false;msg('mxMsg','ok','Permisos guardados para el perfil.');cargar(); }
    else msg('mxMsg','err',(x.d.errores||[x.d.error]).join(' · '));
  }).catch(function(e){liberar();msg('mxMsg','err','No se pudo guardar: '+e.message);});
}

/* Nuevo perfil */
$('btnNuevoPerfil').onclick=function(){$('formNuevo').style.display='block';$('npId').focus();};
$('npCancelar').onclick=function(){$('formNuevo').style.display='none';msg('npMsg',null);};
$('npGuardar').onclick=function(){
  fetch(API+'/perfiles',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:$('npId').value,nombre:$('npNombre').value,descripcion:$('npDesc').value})})
  .then(function(r){return r.json().then(function(d){return {s:r.status,d:d};});})
  .then(function(x){
    if(x.d.ok){ msg('npMsg','ok','Perfil creado.');$('formNuevo').style.display='none';
      $('npId').value='';$('npNombre').value='';$('npDesc').value='';
      cargarUsuariosPorPerfil().then(cargar); }
    else msg('npMsg','err',(x.d.errores||[x.d.error]).join(' · '));
  });
};

$('btnGuardar').onclick=guardar;
$('btnDescartar').onclick=function(){SUCIO=false;pintarMatriz();msg('mxMsg',null);};
if($('mxFiltro')) $('mxFiltro').addEventListener('input',aplicarFiltroMatriz);
if($('mxSoloOtorgados')) $('mxSoloOtorgados').addEventListener('change',aplicarFiltroMatriz);
$('btnTema').onclick=function(){document.body.classList.toggle('dark');
  try{localStorage.setItem('gestion_tema',document.body.classList.contains('dark')?'oscuro':'claro');}catch(e){}};
try{if(localStorage.getItem('gestion_tema')==='oscuro')document.body.classList.add('dark');}catch(e){}

window.addEventListener('beforeunload',function(e){
  if(SUCIO){e.preventDefault();e.returnValue='';}
});

cargarUsuariosPorPerfil().then(cargar);
})();
