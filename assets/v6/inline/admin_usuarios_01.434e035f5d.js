/* V6.1 · ARQ-07: extraído de admin_usuarios (bloque inline) */

(function(){
'use strict';
var API='/api';
var STA=null, EDITANDO=null;

function $(id){return document.getElementById(id);}
function esc(s){ return window.esc(s); }

function msg(tipo,texto){
  var m=$('mMsg');
  if(!texto){m.className='msg';m.textContent='';return;}
  m.className='msg show '+tipo;m.textContent=texto;
}

function cargar(){
  var tbody=$('tbody');
  tbody.setAttribute('aria-busy','true');
  fetch(API+'/usuarios?'+new URLSearchParams({
    q:$('q').value.trim(), perfil:$('fPerfil').value, estado:$('fEstado').value
  })).then(function(r){return r.json();}).then(function(d){
    pintarKpis(d.kpis||{});
    pintarTabla(d.usuarios||[]);
    var k=$('kpis'); if(k) k.setAttribute('aria-busy','false');
    tbody.setAttribute('aria-busy','false');
  }).catch(function(e){
    tbody.innerHTML='<tr><td colspan="7">'+bloqueVacio('Sin conexión con el servidor',
      'No se pudo cargar la lista de usuarios: '+esc(e.message)+'. Revise la conexión y vuelva a intentar.',
      '<button class="btn gris mini" onclick="location.reload()">Reintentar</button>')+'</td></tr>';
    tbody.setAttribute('aria-busy','false');
  });
}

function bloqueVacio(titulo, detalle, accion){
  return '<div class="uia-vacio"><div class="uia-vacio-icono" aria-hidden="true">◇</div>'
    +'<div class="uia-vacio-titulo">'+esc(titulo)+'</div>'
    +'<div class="uia-vacio-detalle">'+detalle+'</div>'
    +(accion?'<div class="uia-vacio-acciones">'+accion+'</div>':'')+'</div>';
}

function cargarCatalogos(){
  return fetch(API+'/usuarios/catalogos').then(function(r){return r.json();}).then(function(d){
    STA=d;
    var sel=$('fPerfil');
    (d.perfiles||[]).forEach(function(p){
      var o=document.createElement('option');o.value=p.id;o.textContent=p.nombre;sel.appendChild(o);
    });
    var box=$('fPerfiles');
    box.innerHTML=(d.perfiles||[]).map(function(p){
      return '<label class="chk"><input type="checkbox" class="pf" value="'+esc(p.id)+'">'
        +'<span>'+esc(p.nombre)+'</span></label>';
    }).join('');
    var orgSel=$('fOrganizacion');
    if(orgSel){
      var orgs=d.organizaciones||[];
      orgSel.innerHTML=(orgs.length?orgs:[{codigo:'BR',nombre:'BR'}]).map(function(o){
        return '<option value="'+esc(o.codigo)+'">'+esc((o.nombre||o.codigo)+' · '+o.codigo)+'</option>';
      }).join('');
      orgSel.value=d.organizacion_actual||'BR';
    }
  });
}

function pintarKpis(k){
  $('kpis').innerHTML=[
    ['v',k.usuarios,'Usuarios totales',''],
    ['v',k.usuarios_activos,'Activos',''],
    ['v',k.usuarios_inactivos,'Inactivos',k.usuarios_inactivos?'error':''],
    ['v',k.perfiles,'Perfiles',''],
    ['v',k.secciones,'Secciones',''],
    ['v',k.permisos_disponibles,'Tipos de permiso',''],
    ['v',k.sin_perfil,'Sin perfil',k.sin_perfil?'aviso':'']
  ].map(function(x){
    return '<div class="uia-kpi'+(x[3]?' uia-kpi--'+x[3]:'')+'">'
      +'<div class="uia-kpi-etiqueta">'+esc(x[2])+'</div>'
      +'<div class="uia-kpi-valor">'+esc(x[1]==null?'—':x[1])+'</div></div>';
  }).join('');
}

function pintarTabla(lista){
  var contador=$('uia-contador-usuarios');
  if(contador) contador.textContent=lista.length+' usuario(s)';
  if(!lista.length){
    $('tbody').innerHTML='<tr><td colspan="7">'+bloqueVacio('Sin usuarios que coincidan',
      'Ajuste el texto de búsqueda, el perfil o el estado. También puede crear una persona nueva.',
      '<button class="btn mini" id="btnNuevoVacio">+ Nuevo usuario</button>')+'</td></tr>';
    var bv=$('btnNuevoVacio'); if(bv) bv.onclick=abrirNuevo;
    return;
  }
  $('tbody').innerHTML=lista.map(function(u){
    var chips=(u.perfiles||[]).map(function(p,i){
      return '<span class="chip">'+esc((u.perfiles_nombre||[])[i]||p)+'</span>';
    }).join('')||'<span class="chip" style="background:#fef3c7;color:#92400e">Sin perfil</span>';
    return '<tr>'
      +'<td><div class="uia-celda-id"><span class="uia-codigo">'+esc(u.usuario)+'</span></div></td>'
      +'<td><div class="uia-celda-id"><span class="uia-nombre">'+esc(u.nombre)+'</span><span class="uia-detalle">'+esc(u.correo||'—')+' · '+esc(u.organizacion||'BR')+'</span></div></td>'
      +'<td><div class="uia-celda-id"><span class="uia-nombre" style="font-weight:600">'+esc(u.unidad||'—')+'</span><span class="uia-detalle">'+esc(u.cargo||'')+'</span></div></td>'
      +'<td><div class="chips">'+chips+'</div></td>'
      +'<td><div class="uia-celda-id"><span class="uia-nombre">'+esc(u.n_secciones)+'</span><span class="uia-detalle">'+esc(u.n_permisos)+' permisos</span></div></td>'
      +'<td><span class="pill '+(u.activo?'on':'off')+'">'+(u.activo?'Activo':'Inactivo')+'</span></td>'
      +'<td><div class="acts">'
        +'<button class="btn mini gris" data-ver="'+esc(u.usuario)+'">Permisos</button>'
        +'<button class="btn mini gris" data-edit="'+esc(u.usuario)+'">Editar</button>'
        +'<button class="btn mini rojo" data-del="'+esc(u.usuario)+'">Eliminar</button>'
      +'</div></td></tr>';
  }).join('');
  Array.prototype.forEach.call(document.querySelectorAll('[data-edit]'),function(b){
    b.onclick=function(){abrirEditar(b.getAttribute('data-edit'));};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-del]'),function(b){
    b.onclick=function(){borrar(b.getAttribute('data-del'));};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-ver]'),function(b){
    b.onclick=function(){verPermisos(b.getAttribute('data-ver'));};});
}

function abrirNuevo(){
  EDITANDO=null;
  $('mTitulo').textContent='Nuevo usuario';
  $('fUsuario').value='';$('fUsuario').disabled=false;
  $('fNombre').value='';$('fCorreo').value='';$('fCargo').value='';$('fUnidad').value='';
  if($('fOrganizacion')) $('fOrganizacion').value=(STA&&STA.organizacion_actual)||'BR';
  $('fClave').value='';$('lblClave').textContent='Contraseña inicial *';
  Array.prototype.forEach.call(document.querySelectorAll('.pf'),function(c){c.checked=false;});
  msg(null);$('ov').classList.add('show');
  setTimeout(function(){$('fUsuario').focus();},80);
}

function abrirEditar(usuario){
  EDITANDO=usuario;
  fetch(API+'/usuarios/'+encodeURIComponent(usuario)).then(function(r){return r.json();}).then(function(u){
    $('mTitulo').textContent='Editar usuario · '+u.usuario;
    $('fUsuario').value=u.usuario;$('fUsuario').disabled=true;
    $('fNombre').value=u.nombre||'';$('fCorreo').value=u.correo||'';
    $('fCargo').value=u.cargo||'';$('fUnidad').value=u.unidad||'';
    if($('fOrganizacion')) $('fOrganizacion').value=u.organizacion||'BR';
    $('fClave').value='';$('lblClave').textContent='Nueva contraseña (opcional)';
    Array.prototype.forEach.call(document.querySelectorAll('.pf'),function(c){
      c.checked=(u.perfiles||[]).indexOf(c.value)>-1;});
    msg(null);$('ov').classList.add('show');
  });
}

function guardar(){
  var perfiles=[];
  Array.prototype.forEach.call(document.querySelectorAll('.pf:checked'),function(c){perfiles.push(c.value);});
  var payload={
    usuario:$('fUsuario').value.trim(),
    nombre:$('fNombre').value.trim(),
    correo:$('fCorreo').value.trim(),
    cargo:$('fCargo').value.trim(),
    unidad:$('fUnidad').value.trim(),
    organizacion:$('fOrganizacion')?$('fOrganizacion').value:'BR',
    perfiles:perfiles
  };
  if($('fClave').value) payload.clave=$('fClave').value;
  if(!payload.usuario||!payload.nombre){msg('err','Usuario y nombre completo son obligatorios.');return;}
  if(!perfiles.length){msg('err','Asigne al menos un perfil de acceso.');return;}
  if(!EDITANDO&&!payload.clave){msg('err','Indique la contraseña inicial.');return;}

  var boton=$('mGuardar');
  if(window.UIA){window.UIA.marcarCargando(boton,'Guardando…');}else{boton.disabled=true;}
  function liberar(){if(window.UIA){window.UIA.liberarBoton(boton);}else{boton.disabled=false;}}
  var url=API+'/usuarios'+(EDITANDO?'/'+encodeURIComponent(EDITANDO):'');
  fetch(url,{method:EDITANDO?'PATCH':'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload)}).then(function(r){return r.json().then(function(d){return {s:r.status,d:d};});})
  .then(function(x){
    liberar();
    if(x.d.ok){
      msg('ok','Guardado correctamente.');
      setTimeout(function(){$('ov').classList.remove('show');cargar();},420);
    } else {
      msg('err',(x.d.errores||[x.d.error||'Error']).join(' · '));
    }
  }).catch(function(e){liberar();msg('err','No se pudo guardar: '+e.message);});
}

function borrar(usuario){
  if(!confirm('¿Eliminar definitivamente el usuario '+usuario+'?')) return;
  fetch(API+'/usuarios/'+encodeURIComponent(usuario),{method:'DELETE'})
  .then(function(r){return r.json().then(function(d){return {s:r.status,d:d};});})
  .then(function(x){
    if(x.d.ok){ cargar(); }
    else { alert(x.d.error||'No se pudo eliminar.'); }
  });
}

function verPermisos(usuario){
  var cuerpo=$('modalPermisosBody');
  cuerpo.innerHTML='<div class="uia-cargando">Calculando permisos efectivos de '+esc(usuario)+'…</div>';
  $('mTitulo2').textContent='Permisos efectivos · '+usuario;
  $('ovPermisos').classList.add('show');
  fetch(API+'/permisos/efectivos/'+encodeURIComponent(usuario)).then(function(r){return r.json();}).then(function(d){
    var filas=(d.secciones||[]).map(function(s){
      return '<tr><td><span class="chip tipo-'+esc(s.tipo)+'">'+esc(s.tipo)+'</span></td>'
        +'<td><strong>'+esc(s.nombre)+'</strong></td>'
        +'<td>'+(s.permisos||[]).map(function(p){return '<span class="chip">'+esc(p)+'</span>';}).join(' ')+'</td></tr>';
    }).join('');
    $('mTitulo2').textContent='Permisos efectivos · '+d.usuario;
    cuerpo.innerHTML='<div style="margin-bottom:10px;font-size:12px">Perfiles: '
      +(d.perfiles||[]).map(function(p){return '<span class="chip">'+esc(p)+'</span>';}).join(' ')
      +' · <strong>'+d.total_secciones+'</strong> secciones · <strong>'+d.total_permisos+'</strong> permisos</div>'
      +(filas?'<div class="uia-tabla-scroll" style="max-height:52vh"><table class="uia-tabla"><caption class="uia-oculto-visual">Permisos efectivos por sección</caption><thead><tr><th scope="col">Tipo</th><th scope="col">Sección</th><th scope="col">Permisos</th></tr></thead>'
        +'<tbody>'+filas+'</tbody></table></div>'
        :bloqueVacio('Sin permisos efectivos','Este usuario no tiene secciones otorgadas por sus perfiles.'));
  }).catch(function(e){
    cuerpo.innerHTML=bloqueVacio('No se pudieron calcular los permisos','No se pudo consultar al servidor: '+esc(e.message)+'.');
  });
}

/* eventos */
$('btnNuevo').onclick=abrirNuevo;
$('mCerrar').onclick=function(){$('ov').classList.remove('show');};
$('mCancelar').onclick=function(){$('ov').classList.remove('show');};
$('mGuardar').onclick=guardar;
$('q').oninput=function(){clearTimeout(window.__t);window.__t=setTimeout(cargar,260);};
$('fPerfil').onchange=cargar;$('fEstado').onchange=cargar;
$('btnTema').onclick=function(){document.body.classList.toggle('dark');
  try{localStorage.setItem('gestion_tema',document.body.classList.contains('dark')?'oscuro':'claro');}catch(e){}};
try{if(localStorage.getItem('gestion_tema')==='oscuro')document.body.classList.add('dark');}catch(e){}

/* Accesibilidad del modal: Escape cierra, clic en el velo cierra. */
document.addEventListener('keydown',function(ev){
  if(ev.key!=='Escape') return;
  var abierto=document.querySelector('.ov.show');
  if(abierto){abierto.classList.remove('show');ev.preventDefault();}
});
Array.prototype.forEach.call(document.querySelectorAll('.ov'),function(velo){
  velo.addEventListener('click',function(ev){if(ev.target===velo)velo.classList.remove('show');});
});
document.addEventListener('click',function(ev){
  var b=ev.target.closest?ev.target.closest('[data-cerrar]'):null;
  if(!b) return;
  var c=$(b.getAttribute('data-cerrar'));
  if(c) c.classList.remove('show');
});

cargarCatalogos().then(cargar).catch(cargar);
})();
