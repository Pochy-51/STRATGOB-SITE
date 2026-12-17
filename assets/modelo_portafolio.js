/* Modelo de portafolio v4.4 — interfaz de trabajo desde PostgreSQL (V6.1). */
(function () {
  'use strict';
  function $(s) { return document.querySelector(s); }
  function esc(v) { return window.esc(v); }
  function mm(v) { var n = Number(v); return isFinite(n) ? (n/1000000).toLocaleString('es-DO',{maximumFractionDigits:0})+' MM' : '—'; }
  function num(v,d) { var n = Number(v); return isFinite(n) ? n.toLocaleString('es-DO',{maximumFractionDigits:d==null?1:d}) : '—'; }
  function pc(v) { var n = Number(v); return isFinite(n) ? Math.round(n)+'%' : '—'; }
  function badge(texto, tipo) { return '<span class="mp-badge ' + (tipo||'b-warn') + '">' + esc(texto) + '</span>'; }
  function tabla(headers, filas, vacio) {
    return '<div class="mp-scroll"><table class="mp-tab"><thead><tr>' +
      headers.map(function(h){ return '<th scope="col"'+(h.num?' class="num"':'')+'>'+esc(h.t||h)+'</th>'; }).join('') +
      '</tr></thead><tbody>' + (filas.length ? filas.join('') :
        '<tr><td colspan="'+headers.length+'" class="mp-nota">'+(vacio||'Sin datos.')+'</td></tr>') +
      '</tbody></table></div>';
  }
  function card(titulo, sub, cuerpo) {
    return '<section class="mp-card"><div class="mp-card-cab"><div><h3>'+esc(titulo)+'</h3>'+
      (sub?'<div class="sub">'+esc(sub)+'</div>':'')+'</div></div><div class="mp-card-cuerpo">'+cuerpo+'</div></section>';
  }
  function aviso(texto, error) {
    var caja=$('#mp-aviso'); caja.textContent=texto||''; caja.className='mp-aviso'+(error?' mp-error':'');
    caja.style.display=texto?'block':'none';
  }
  var estado={datos:null, tab:'resumen', filtro:'', dominio:'', alerta:''};

  function api(ruta, opciones) {
    var cfg=opciones||{}; cfg.credentials='same-origin'; cfg.headers=cfg.headers||{};
    if (cfg.body && typeof FormData!=='undefined' && cfg.body instanceof FormData) {
      /* multipart: el navegador pone el Content-Type y el boundary */
    } else if (cfg.body && typeof cfg.body!=='string') {
      cfg.headers['Content-Type']='application/json'; cfg.body=JSON.stringify(cfg.body);
    }
    return fetch(ruta,cfg).then(function(r){return r.json().catch(function(){return {};}).then(function(d){return {estado:r.status,datos:d};});});
  }
  function cargar() {
    return api('/api/modelo-portafolio').then(function(r){
      if (r.estado===401) {location.href='/login.html?next=gestion/modelo_portafolio'; return;}
      if (!r.datos.ok) {aviso(r.datos.error||'No se pudo cargar el modelo desde la base.',true); return;}
      estado.datos=r.datos;
      pintarKpis();
      render(estado.tab);
      aviso('Modelo cargado desde PostgreSQL: '+r.datos.resumen.proyectos+' proyectos, '+
        r.datos.beneficios.beneficios.length+' beneficios, '+r.datos.riesgos.riesgos.length+' riesgos.',false);
    }).catch(function(){aviso('No se pudo contactar al servidor.',true);});
  }
  function pintarKpis() {
    var r=estado.datos.resumen;
    $('#mp-kpis').innerHTML=
      '<div class="mp-kpi"><div class="v">'+r.proyectos+'</div><div class="l">Proyectos · '+r.activos+' activos</div></div>'+
      '<div class="mp-kpi"><div class="v">'+mm(r.presupuesto)+'</div><div class="l">Presupuesto</div></div>'+
      '<div class="mp-kpi"><div class="v">'+mm(r.comprometido)+'</div><div class="l">Comprometido</div></div>'+
      '<div class="mp-kpi"><div class="v">'+mm(r.gasto_real)+'</div><div class="l">Ejecutado · '+pc(r.ejecucion)+'</div></div>'+
      '<div class="mp-kpi"><div class="v">'+mm(r.forecast)+'</div><div class="l">Forecast</div></div>'+
      '<div class="mp-kpi"><div class="v">'+r.score_promedio.toFixed(2)+'</div><div class="l">Score promedio</div></div>';
    $('#mp-kpis').setAttribute('aria-busy','false');
    $('#mp-sub').textContent='Interfaz de trabajo del modelo de portafolio · datos desde PostgreSQL'+
      (estado.datos.version_vigente && estado.datos.version_vigente.version
        ? ' · versión definitiva ' + estado.datos.version_vigente.version
        : '');
  }
  function marcarTab(tab) {
    document.querySelectorAll('.mp-tab').forEach(function(b){
      var activo = b.getAttribute('data-tab')===tab;
      b.classList.toggle('activo', activo);
      b.setAttribute('aria-selected', activo ? 'true' : 'false');
      b.setAttribute('tabindex', activo ? '0' : '-1');
      if (activo) {
        var panel = $('#mp-contenido');
        if (panel) panel.setAttribute('aria-labelledby', b.id || 'mp-tabs');
      }
    });
  }
  function render(tab) {
    estado.tab=tab;
    marcarTab(tab);
    var cont=$('#mp-contenido'); if(!estado.datos){cont.innerHTML='<div class="mp-aviso">Cargando…</div>';return;}
    var fn={resumen:renderResumen,instrucciones:renderInstrucciones,catalogo:renderCatalogo,
      scoring:renderScoring,priorizacion:renderPriorizacion,capacidad:renderCapacidad,
      presupuesto:renderPresupuesto,beneficios:renderBeneficios,riesgos:renderRiesgos,
      kpi:renderKpi,escenarios:renderEscenarios,catalogos:renderCatalogos,caso:renderCaso,
      glosario:renderGlosario}[tab];
    cont.innerHTML=fn?fn():'';
    if(tab==='catalogo'){var q=$('#mp-buscar');if(q)q.addEventListener('input',filtrarCatalogo);}
  }
  function filtrarCatalogo() {
    var q=$('#mp-buscar');
    var filtro=(q&&q.value||'').toLowerCase().trim();
    estado.filtro=filtro;
    var visibles=0;
    document.querySelectorAll('#mp-contenido tr[data-pid]').forEach(function(tr){
      var heno=(tr.getAttribute('data-busqueda')||'').toLowerCase();
      var coincide=!filtro||heno.indexOf(filtro)>=0;
      tr.hidden=!coincide;
      if(coincide)visibles+=1;
    });
    var cuenta=$('#mp-cuenta-catalogo');
    if(cuenta)cuenta.textContent=visibles+' de '+estado.datos.proyectos.length+' proyectos';
    var vacio=$('#mp-catalogo-vacio');
    if(vacio)vacio.hidden=visibles>0;
  }
  function renderResumen() {
    var d=estado.datos, r=d.resumen, cap=d.capacidad.total, reglas=d.reglas||{};
    var categorias=d.presupuesto.por_categoria.map(function(c){
      return '<tr><td>'+esc(c.categoria)+'</td><td class="num">'+mm(c.presupuesto)+'</td><td class="num">'+
        pc(c.ejecucion_pct)+'</td><td class="num">'+mm(c.forecast)+'</td><td class="num">'+esc(c.proyectos)+'</td></tr>';
    }).join('');
    return '<div class="mp-grid2">'+
      card('Balance del portafolio','Presupuesto por categoría y ejecución.',
        tabla([{t:'Categoría'},{t:'Presupuesto',num:1},{t:'Ejecución',num:1},{t:'Forecast',num:1},{t:'Proyectos',num:1}], [categorias])) +
      card('Capacidad y WIP','Capacidad de entrega por dominio (FTE-trimestre).',
        '<div class="mp-kpi" style="box-shadow:none;background:#f8fafc"><div class="v">'+num(cap.utilizacion_anual,1)+'%</div><div class="l">Utilización anual</div></div>'+
        '<div class="mp-kpi" style="box-shadow:none;background:#f8fafc;margin-top:8px"><div class="v">'+cap.wip+' / '+cap.wip_limite+'</div><div class="l">WIP activo / límite</div></div>'+
        '<p class="mp-nota">La demanda se calcula desde las asignaciones FTE por proyecto y trimestre; el WIP desde proyectos en ejecución.</p>')+
      '</div>'+
      card('Priorización — Top 10','Ranking calculado con los pesos vigentes.',
        tabla([{t:'#'},{t:'Proyecto'},{t:'Score',num:1},{t:'Banda'},{t:'Decisión'},{t:'Presupuesto',num:1}],
          d.priorizacion.slice(0,10).map(function(p){return '<tr><td>'+p.ranking+'</td><td>'+esc(p.nombre)+
            '</td><td class="num">'+num(p.score,2)+'</td><td>'+esc(p.banda)+'</td><td>'+esc(p.decision)+
            '</td><td class="num">'+mm(p.presupuesto)+'</td></tr>';})))+
      card('Reglas del modelo','Bandas, apetito y reserva.',
        '<p class="mp-nota">'+(reglas.bandas||[]).map(function(b){return esc(b.nombre)+' ≥ '+b.min+' → '+esc(b.accion);}).join('<br>')+
        '<br>Reserva mandatorios: '+pc((reglas.reserva_mandatorios||0)*100)+' · WIP total: '+esc(reglas.wip_total||'')+'</p>');
  }
  function renderInstrucciones() {
    var grupos={}, reglas=estado.datos.reglas||{};
    (estado.datos.instrucciones||[]).forEach(function(i){(grupos[i.seccion]=grupos[i.seccion]||[]).push(i);});
    var html=Object.keys(grupos).map(function(sec){
      return '<h4>'+esc(sec)+'</h4>'+grupos[sec].map(function(i){return '<p>'+esc(i.texto)+'</p>';}).join('');
    }).join('');
    return card('Instrucciones del modelo','Cómo usar el modelo y la interfaz de trabajo.', '<div class="mp-instr">'+html+'</div>')+
      card('Umbrales de aprobación y reglas','Tomados de la hoja 01 e implementados en la base.',
        '<p class="mp-nota">'+(reglas.umbrales_aprobacion||[]).map(function(u){return 'Hasta '+(u.hasta?mm(u.hasta):'sin límite')+' → '+esc(u.ruta);}).join('<br>')+'</p>');
  }
  function renderCatalogo() {
    var filtro=(estado.filtro||'').toLowerCase();
    var visibles=estado.datos.proyectos.filter(function(p){
      var heno=(p.proyecto+' '+p.nombre+' '+p.unidad+' '+p.dominio+' '+p.estado).toLowerCase();
      return !filtro||heno.indexOf(filtro)>=0;
    }).length;
    return card('Catálogo de proyectos','50 proyectos migrados desde la hoja 02. Haga clic en una fila para editar scoring y control financiero.',
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">'+
      '<label class="fin-oculto-visual" for="mp-buscar">Buscar proyecto en el catálogo</label>'+
      '<input id="mp-buscar" class="mp-input" style="max-width:320px" type="search" autocomplete="off" placeholder="Buscar proyecto, unidad, dominio…" value="'+esc(estado.filtro)+'">'+
      '<span class="mp-nota" id="mp-cuenta-catalogo">'+visibles+' de '+estado.datos.proyectos.length+' proyectos</span></div>'+
      tabla([{t:'ID'},{t:'Proyecto'},{t:'Unidad'},{t:'Dominio'},{t:'Estado'},{t:'Presupuesto',num:1},{t:'Ejecutado',num:1},{t:'Score',num:1},{t:'Banda'},{t:'Decisión'},{t:'Definitivo'}],
        estado.datos.proyectos.map(function(p){return '<tr data-pid="'+esc(p.proyecto)+'" data-busqueda="'+esc((p.proyecto+' '+p.nombre+' '+p.unidad+' '+p.dominio+' '+p.estado).toLowerCase())+'" style="cursor:pointer"><td>'+esc(p.proyecto)+
          '</td><td><strong>'+esc(p.nombre)+'</strong></td><td>'+esc(p.unidad)+'</td><td>'+esc(p.dominio)+
          '</td><td>'+esc(p.estado)+'</td><td class="num">'+mm(p.presupuesto)+'</td><td class="num">'+mm(p.gasto_real)+
          '</td><td class="num">'+num(p.score,2)+'</td><td>'+esc(p.banda)+'</td><td>'+esc(p.decision)+
          '</td><td>'+badge(p.financiado_definitivo===false?'No':'Sí',p.financiado_definitivo===false?'b-bad':'b-ok')+'</td></tr>';}),
        'Sin proyectos para el filtro.')+
      '<div class="fin-vacio" id="mp-catalogo-vacio" hidden><b>Sin coincidencias</b>'+
      '<span>Ningún proyecto coincide con «'+esc(estado.filtro)+'». Borre el filtro para ver los 50 proyectos.</span></div>');
  }
  function renderScoring() {
    var sc=estado.datos.scoring, pesos=sc.pesos_manual||{};
    var pesosHtml='<div class="mp-scroll"><table class="mp-tab"><thead><tr><th scope="col">Dimensión</th><th scope="col" class="num">Peso</th><th>Escenario Conservador</th><th>Equilibrado</th><th>Crecimiento</th></tr></thead><tbody>'+
      sc.dimensiones.map(function(dim){
        var escenarios=sc.pesos_escenarios||{};
        return '<tr><td>'+esc(dim)+'</td><td class="num"><input class="mp-input" data-dim="'+esc(dim)+'" type="number" min="0" max="1" step="0.01" value="'+num(pesos[dim],2)+'"></td>'+
          ['Conservador','Equilibrado','Crecimiento'].map(function(e){return '<td class="num">'+num((escenarios[e]||{})[dim],2)+'</td>';}).join('')+'</tr>';
      }).join('')+'</tbody></table></div>'+
      '<div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="mp-btn primary" id="mp-guardar-pesos">Guardar pesos y recalcular ranking</button><span class="mp-nota">Deben sumar 100%.</span></div>';
    var descriptores=tabla([{t:'Dimensión'},{t:'1'},{t:'2'},{t:'3'},{t:'4'},{t:'5'}],
      (sc.descriptores||[]).map(function(d){return '<tr><td>'+esc(d.dimension)+'</td>'+d.niveles.map(function(n){return '<td>'+esc(n)+'</td>';}).join('')+'</tr>';}));
    var matrix=tabla([{t:'ID'},{t:'Proyecto'},{t:'Alineación',num:1},{t:'Financiero',num:1},{t:'Cliente',num:1},{t:'Riesgo',num:1},{t:'Factibilidad',num:1},{t:'Capacidad',num:1},{t:'ESG',num:1},{t:'Score',num:1},{t:'Banda'},{t:'Ranking',num:1},{t:'Decisión'}],
      estado.datos.proyectos.map(function(p){return '<tr><td>'+esc(p.proyecto)+'</td><td>'+esc(p.nombre)+'</td>'+
        [p.dim_alineacion,p.dim_valor_financiero,p.dim_cliente,p.dim_riesgo,p.dim_factibilidad,p.dim_capacidad,p.dim_esg]
          .map(function(v){return '<td class="num">'+esc(v)+'</td>';}).join('')+
        '<td class="num">'+num(p.score,2)+'</td><td>'+esc(p.banda)+'</td><td class="num">'+esc(p.ranking)+'</td><td>'+esc(p.decision)+'</td></tr>';}));
    return card('Pesos y escenarios','Hoja 03 y 10: pesos manuales, escenarios y descriptores.',pesosHtml)+
      card('Descriptores de escala 1–5','Cómo calificar cada dimensión.',descriptores)+
      card('Matriz de scoring','Notas y resultado por proyecto.',matrix);
  }
  function renderPriorizacion() {
    return card('Priorización del portafolio','Posición calculada por score; empate resuelto por orden de proyecto.',
      tabla([{t:'#'},{t:'ID'},{t:'Proyecto'},{t:'Dominio'},{t:'Score',num:1},{t:'Banda'},{t:'Decisión'},{t:'Presupuesto',num:1},{t:'FTE-mes',num:1},{t:'Trimestre'},{t:'Mandatorio'},{t:'Definitivo'}],
        estado.datos.priorizacion.map(function(p){return '<tr><td>'+p.ranking+'</td><td>'+esc(p.proyecto)+
          '</td><td>'+esc(p.nombre)+'</td><td>'+esc(p.dominio)+'</td><td class="num">'+num(p.score,2)+
          '</td><td>'+esc(p.banda)+'</td><td>'+esc(p.decision)+'</td><td class="num">'+mm(p.presupuesto)+
          '</td><td class="num">'+num(p.fte_mes)+'</td><td>'+esc(p.trimestre_inicio||'')+'</td><td>'+esc(p.mandatorio)+
          '</td><td>'+badge(p.financiado_definitivo===false?'No':'Sí',p.financiado_definitivo===false?'b-bad':'b-ok')+'</td></tr>';})));
  }
  function renderCapacidad() {
    var c=estado.datos.capacidad;
    var filas=c.filas.map(function(f){return '<tr><td>'+esc(f.dominio)+'</td><td class="num">'+num(f.q1)+'</td><td class="num">'+num(f.q2)+
      '</td><td class="num">'+num(f.q3)+'</td><td class="num">'+num(f.q4)+'</td><td class="num">'+num(f.demanda_q1)+
      '</td><td class="num">'+num(f.demanda_q2)+'</td><td class="num">'+num(f.demanda_q3)+'</td><td class="num">'+num(f.demanda_q4)+
      '</td><td class="num">'+pc(f.utilizacion_anual)+'</td><td>'+esc(f.wip_estado)+' ('+f.wip+'/'+f.wip_limite+')</td></tr>';});
    return card('Capacidad y demanda','Hoja 05: capacidad de entrega, demanda y WIP por dominio.',
      tabla([{t:'Dominio'},{t:'Q1 cap.',num:1},{t:'Q2 cap.',num:1},{t:'Q3 cap.',num:1},{t:'Q4 cap.',num:1},{t:'Q1 dem.',num:1},{t:'Q2 dem.',num:1},{t:'Q3 dem.',num:1},{t:'Q4 dem.',num:1},{t:'Utilización',num:1},{t:'WIP'}],filas))+
      card('Asignación por proyecto','FTE, meses y FTE-mes migrados de la hoja 05.',
        tabla([{t:'ID'},{t:'Proyecto'},{t:'Dominio'},{t:'FTE',num:1},{t:'Meses',num:1},{t:'FTE-mes',num:1},{t:'Trimestre'},{t:'Q1',num:1},{t:'Q2',num:1},{t:'Q3',num:1},{t:'Q4',num:1}],
          estado.datos.proyectos.map(function(p){return '<tr><td>'+esc(p.proyecto)+'</td><td>'+esc(p.nombre)+
            '</td><td>'+esc(p.dominio)+'</td><td class="num">'+num(p.fte)+'</td><td class="num">'+num(p.meses,0)+
            '</td><td class="num">'+num(p.fte_mes)+'</td><td>'+esc(p.trimestre_inicio)+'</td><td class="num">'+num(p.q1_fte)+
            '</td><td class="num">'+num(p.q2_fte)+'</td><td class="num">'+num(p.q3_fte)+'</td><td class="num">'+num(p.q4_fte)+'</td></tr>';})));
  }
  function renderPresupuesto() {
    var p=estado.datos.presupuesto;
    function fila(x,clave){return '<tr><td>'+esc(x[clave])+'</td><td class="num">'+mm(x.presupuesto)+'</td><td class="num">'+mm(x.comprometido)+
      '</td><td class="num">'+mm(x.ejecutado)+'</td><td class="num">'+mm(x.forecast)+'</td><td class="num">'+mm(x.variacion)+
      '</td><td class="num">'+pc(x.ejecucion_pct)+'</td><td class="num">'+esc(x.proyectos)+'</td></tr>';}
    var headers=[{t:'Categoría / dominio'},{t:'Presupuesto',num:1},{t:'Comprometido',num:1},{t:'Ejecutado',num:1},{t:'Forecast',num:1},{t:'Variación',num:1},{t:'Ejecución',num:1},{t:'N°',num:1}];
    return card('Presupuesto por categoría','Hoja 06: Run / Grow / Transform.',tabla(headers,p.por_categoria.map(function(x){return fila(x,'categoria');})))+
      card('Presupuesto por dominio','Hoja 06: control por dominio.',tabla(headers,p.por_dominio.map(function(x){return fila(x,'dominio');})))+
      card('Control financiero por proyecto','Comprometido y forecast migrados de la hoja 06.',
        tabla([{t:'ID'},{t:'Proyecto'},{t:'Presupuesto',num:1},{t:'Comprometido',num:1},{t:'Ejecutado',num:1},{t:'Forecast',num:1},{t:'Variación',num:1}],
          estado.datos.proyectos.map(function(x){return '<tr><td>'+esc(x.proyecto)+'</td><td>'+esc(x.nombre)+
            '</td><td class="num">'+mm(x.presupuesto)+'</td><td class="num">'+mm(x.comprometido)+'</td><td class="num">'+mm(x.gasto_real)+
            '</td><td class="num">'+mm(x.forecast)+'</td><td class="num">'+mm((x.forecast||0)-(x.presupuesto||0))+'</td></tr>';})));
  }
  function renderBeneficios() {
    var b=estado.datos.beneficios;
    return card('Beneficios','Hoja 07: meta, realizado y tipo.',tabla([{t:'ID'},{t:'Proyecto'},{t:'Beneficio'},{t:'Tipo'},{t:'Meta',num:1},{t:'Realizado',num:1},{t:'%',num:1},{t:'Dueño'},{t:'Compromiso'},{t:'Estado'}],
      b.beneficios.map(function(x){return '<tr><td>'+esc(x.codigo)+'</td><td>'+esc(x.proyecto)+'</td><td>'+esc(x.beneficio)+
        '</td><td>'+esc(x.tipo)+'</td><td class="num">'+mm(x.meta)+'</td><td class="num">'+mm(x.realizado)+
        '</td><td class="num">'+pc((x.pct_realizacion||0)*100)+'</td><td>'+esc(x.dueno)+'</td><td>'+esc(x.fecha_compromiso||'')+
        '</td><td>'+esc(x.estado)+'</td></tr>';})))+
      card('Resumen por tipo','Meta y realizado por tipo de beneficio.',tabla([{t:'Tipo'},{t:'N°',num:1},{t:'Meta',num:1},{t:'Realizado',num:1},{t:'%',num:1}],
        b.por_tipo.map(function(x){return '<tr><td>'+esc(x.tipo)+'</td><td class="num">'+x.beneficios+'</td><td class="num">'+mm(x.meta)+
          '</td><td class="num">'+mm(x.realizado)+'</td><td class="num">'+pc(x.realizacion)+'</td></tr>';})));
  }
  function renderRiesgos() {
    var r=estado.datos.riesgos, matriz=r.matriz||[];
    var heat='<div class="mp-heat"><div></div>'+[1,2,3,4,5].map(function(i){return '<div><strong>I'+i+'</strong></div>';}).join('');
    for(var p=5;p>=1;p--){heat+='<div><strong>P'+p+'</strong></div>';for(var i=1;i<=5;i++){var n=matriz[5-p][i-1]||0;
      var clase=n===0?'':(p*i>=15?'critico':(p*i>=9?'alto':(p*i>=4?'medio':'verde')));
      heat+='<div class="'+clase+'">'+(n||'')+'</div>';}}
    heat+='</div>';
    return card('Mapa de calor 5×5','Hoja 08: cantidad de riesgos por probabilidad e impacto.',heat)+
      card('Registro de riesgos','Severidad, respuesta y exposición residual.',
        tabla([{t:'ID'},{t:'Proyecto'},{t:'Riesgo'},{t:'Categoría'},{t:'P',num:1},{t:'I',num:1},{t:'Sev.',num:1},{t:'Nivel'},{t:'Responsable'},{t:'Residual',num:1}],
          r.riesgos.map(function(x){return '<tr><td>'+esc(x.codigo)+'</td><td>'+esc(x.proyecto)+'</td><td>'+esc(x.descripcion)+
            '</td><td>'+esc(x.categoria)+'</td><td class="num">'+x.probabilidad+'</td><td class="num">'+x.impacto+
            '</td><td class="num">'+x.severidad+'</td><td>'+esc(x.nivel)+'</td><td>'+esc(x.responsable)+
            '</td><td class="num">'+num(x.residual)+'</td></tr>';})))+
      card('Top 10 por severidad','Riesgos que requieren atención del comité.',
        tabla([{t:'#'},{t:'ID'},{t:'Proyecto'},{t:'Severidad',num:1},{t:'Nivel'},{t:'Residual',num:1}],
          r.top.map(function(x,i){return '<tr><td>'+(i+1)+'</td><td>'+esc(x.codigo)+'</td><td>'+esc(x.proyecto)+
            '</td><td class="num">'+x.severidad+'</td><td>'+esc(x.nivel)+'</td><td class="num">'+num(x.residual)+'</td></tr>';})));
  }
  function renderKpi() {
    return card('Tablero de KPI','Hoja 09: 18 indicadores con meta, semáforo y tendencia.',
      tabla([{t:'#'},{t:'Indicador'},{t:'Valor',num:1},{t:'Meta',num:1},{t:'Semáforo'},{t:'Tendencia'},{t:'Unidad'},{t:'Sentido'},{t:'Fuente'}],
        estado.datos.kpis.map(function(k){var tipo=k.semaforo==='Verde'?'b-ok':(k.semaforo==='Rojo'?'b-bad':'b-warn');
          return '<tr><td>'+k.numero+'</td><td>'+esc(k.indicador)+'</td><td class="num">'+num(k.valor,3)+
            '</td><td class="num">'+num(k.meta,3)+'</td><td>'+badge(k.semaforo,tipo)+'</td><td>'+esc(k.tendencia)+
            '</td><td>'+esc(k.unidad)+'</td><td>'+esc(k.sentido)+'</td><td>'+esc(k.fuente)+'</td></tr>';})));
  }
  function renderEscenarios() {
    var s=estado.datos.simulacion, pesos=s.pesos||{};
    var cab=tabla([{t:'Dimensión'},{t:'Conservador',num:1},{t:'Equilibrado',num:1},{t:'Crecimiento',num:1}],
      Object.keys(pesos.Conservador||{}).map(function(dim){return '<tr><td>'+esc(dim)+'</td><td class="num">'+num(pesos.Conservador[dim],2)+
        '</td><td class="num">'+num((pesos.Equilibrado||{})[dim],2)+'</td><td class="num">'+num((pesos.Crecimiento||{})[dim],2)+'</td></tr>';}));
    return card('Pesos por escenario','Hoja 10: Conservador / Equilibrado / Crecimiento.',cab)+
      card('Score y ranking por escenario','Comparación de los tres escenarios.',
        tabla([{t:'ID'},{t:'Proyecto'},{t:'Score Cons.',num:1},{t:'Score Equi.',num:1},{t:'Score Crec.',num:1},{t:'Rank Cons.',num:1},{t:'Rank Equi.',num:1},{t:'Rank Crec.',num:1},{t:'Cambia banda'},{t:'Presupuesto',num:1}],
          s.filas.map(function(x){return '<tr><td>'+esc(x.proyecto)+'</td><td>'+esc((estado.datos.proyectos.filter(function(p){return p.proyecto===x.proyecto;})[0]||{}).nombre)+
            '</td><td class="num">'+num(x.score_conservador,2)+'</td><td class="num">'+num(x.score_equilibrado,2)+
            '</td><td class="num">'+num(x.score_crecimiento,2)+'</td><td class="num">'+esc(x.rank_conservador)+
            '</td><td class="num">'+esc(x.rank_equilibrado)+'</td><td class="num">'+esc(x.rank_crecimiento)+
            '</td><td>'+esc(x.cambia_banda)+'</td><td class="num">'+mm(x.presupuesto)+'</td></tr>';})));
  }
  function renderCatalogos() {
    var c=estado.datos.catalogos||{};
    return card('Catálogos y listas','Hoja 11: listas que alimentan las validaciones del modelo.',
      '<div class="mp-grid2">'+Object.keys(c).map(function(k){return '<div><h4 style="margin:0 0 4px;font-size:12px;color:#003A70">'+esc(k)+'</h4><p class="mp-nota">'+
        (c[k]||[]).map(esc).join(' · ')+'</p></div>';}).join('')+'</div>');
  }
  function renderCaso() {
    var c=estado.datos.caso_negocio||{}, s=c.supuestos||{}, ind=c.indicadores||{}, cual=c.cualitativo||{};
    var filas=(c.proyeccion||[]).map(function(x){return '<tr><td>'+esc(x.concepto)+'</td>'+
      (x.valores||[]).map(function(v){return '<td class="num">'+num(v,0)+'</td>';}).join('')+'</tr>';});
    return card('Caso de negocio','Hoja 12: plantilla F02 migrada a la base.',
      '<div class="mp-grid2"><div><p><strong>'+esc(c.nombre||'')+'</strong></p><p class="mp-nota">'+esc(c.proyecto||'')+' · '+esc(c.unidad||'')+' · '+esc(c.dominio||'')+'</p>'+
      '<p class="mp-nota">Tasa de descuento: '+pc((s.tasa_descuento||0)*100)+' · Inversión: '+mm(s.inversion_inicial)+' · Costo anual: '+mm(s.costo_operativo_anual)+'</p></div>'+
      '<div><div class="mp-kpi"><div class="v">'+mm(ind.van)+'</div><div class="l">VAN</div></div><div class="mp-kpi" style="margin-top:7px"><div class="v">'+
      pc((ind.tir||0)*100)+'</div><div class="l">TIR</div></div><div class="mp-kpi" style="margin-top:7px"><div class="v">'+
      num(ind.payback,1)+' m</div><div class="l">Payback</div></div></div></div>'+
      tabla([{t:'Concepto'},{t:'Año 0'},{t:'2027'},{t:'2028'},{t:'2029'},{t:'2030'},{t:'2031'}],filas))+
      card('Evaluación cualitativa','Alineación, riesgo y complejidad.',
        '<p class="mp-nota">Alineación: '+esc(cual.alineacion)+' · Riesgo: '+esc(cual.riesgo)+' · Complejidad: '+esc(cual.complejidad)+
        '<br>'+esc(ind.decision||'')+'</p>');
  }
  function renderGlosario() {
    return card('Glosario del modelo','Hoja 13: definiciones que también se cargan en la ayuda contextual.',
      tabla([{t:'Término'},{t:'Definición'},{t:'Categoría'}],(estado.datos.glosario||[]).map(function(g){
        return '<tr><td><strong>'+esc(g.termino)+'</strong></td><td>'+esc(g.definicion)+'</td><td>'+esc(g.categoria)+'</td></tr>';})));
  }

  function abrirDetalle(pid) {
    var p=estado.datos.proyectos.filter(function(x){return x.proyecto===pid;})[0]; if(!p)return;
    var dims=[['dim_alineacion','Alineación'],['dim_valor_financiero','Valor financiero'],['dim_cliente','Cliente'],
      ['dim_riesgo','Riesgo'],['dim_factibilidad','Factibilidad'],['dim_capacidad','Capacidad'],['dim_esg','ESG']];
    $('#mp-detalle-cuerpo').innerHTML='<h2>'+esc(p.nombre)+'</h2><p class="mp-nota">'+esc(p.proyecto)+' · '+esc(p.unidad)+' · '+esc(p.dominio)+'</p>'+
      '<div class="mp-grid2">'+dims.map(function(d){return '<label class="mp-nota">'+esc(d[1])+'<input class="mp-input" data-campo="'+d[0]+'" type="number" min="1" max="5" value="'+esc(p[d[0]])+'"></label>';}).join('')+'</div>'+
      '<label class="mp-nota">Comprometido (RD$)<input class="mp-input" data-campo="comprometido" type="number" value="'+esc(p.comprometido)+'"></label>'+
      '<label class="mp-nota">Forecast (RD$)<input class="mp-input" data-campo="forecast" type="number" value="'+esc(p.forecast)+'"></label>'+
      '<p class="mp-nota">Presupuesto: '+mm(p.presupuesto)+' · Ejecutado: '+mm(p.gasto_real)+' · Score: '+num(p.score,3)+' · Banda: '+esc(p.banda)+'</p>'+
      '<button class="mp-btn primary" id="mp-guardar-proyecto">Guardar y recalcular</button>';
    var caja=$('#mp-detalle');
    caja.style.display='block';
    caja.setAttribute('aria-hidden','false');
    $('#mp-detalle-titulo').textContent='Detalle del proyecto '+(p.nombre||'');
    $('#mp-guardar-proyecto').addEventListener('click',function(){guardarProyecto(pid);});
    var cerrar=$('#mp-cerrar'); if(cerrar)cerrar.focus();
  }
  function cerrarDetalle() {
    var caja=$('#mp-detalle');
    if(!caja||caja.style.display==='none')return;
    caja.style.display='none';
    caja.setAttribute('aria-hidden','true');
  }
  function guardarProyecto(pid) {
    var datos={};
    document.querySelectorAll('#mp-detalle [data-campo]').forEach(function(i){datos[i.getAttribute('data-campo')]=i.value;});
    api('/api/modelo-portafolio/proyectos/'+encodeURIComponent(pid),{method:'PATCH',body:datos}).then(function(r){
      if(!r.datos.ok){aviso(r.datos.error||'No se pudo guardar.',true);return;}
      cerrarDetalle(); aviso('Proyecto actualizado y ranking recalculado.',false); cargar();
    }).catch(function(){aviso('No se pudo contactar al servidor.',true);});
  }
  function guardarPesos() {
    var pesos={};
    document.querySelectorAll('[data-dim]').forEach(function(i){pesos[i.getAttribute('data-dim')]=Number(i.value);});
    api('/api/modelo-portafolio/pesos',{method:'POST',body:{pesos:pesos}}).then(function(r){
      if(!r.datos.ok){aviso(r.datos.error||'No se pudieron guardar los pesos.',true);return;}
      aviso('Pesos guardados; ranking recalculado.',false); cargar();
    }).catch(function(){aviso('No se pudo contactar al servidor.',true);});
  }

  function importarModelo() {
    var entrada=$('#mp-archivo'); if(!entrada||!entrada.files||!entrada.files[0])return;
    var tabla=$('#mp-tabla-importar')?$('#mp-tabla-importar').value:'';
    var destino=tabla?('la tabla '+tabla):'los proyectos del modelo';
    if(!confirm('Se actualizará '+destino+' y se recalcularán los campos derivados. ¿Continuar?'))return;
    var fd=new FormData(); fd.append('archivo',entrada.files[0]); fd.append('confirmar','1');
    if(tabla)fd.append('tabla',tabla);
    var pesos=estado.datos&&estado.datos.config&&estado.datos.config.pesos_manual;
    if(pesos&&!tabla){fd.append('pesos',JSON.stringify(pesos));}
    api('/api/modelo-portafolio/importar',{method:'POST',body:fd}).then(function(r){
      if(!r.datos.ok){aviso(r.datos.error||'No se pudo importar el modelo.',true);return;}
      aviso('Importación aplicada: '+(r.datos.total||0)+' fila(s).',false);
      cargar();
    }).catch(function(){aviso('No se pudo contactar al servidor.',true);});
    entrada.value='';
  }
  document.addEventListener('click',function(ev){
    var tab=ev.target.closest('.mp-tab'); if(tab){render(tab.getAttribute('data-tab'));return;}
    var fila=ev.target.closest('tr[data-pid]'); if(fila){abrirDetalle(fila.getAttribute('data-pid'));return;}
    if(ev.target.id==='mp-cerrar'||ev.target.id==='mp-detalle'){cerrarDetalle();}
    if(ev.target.id==='mp-guardar-pesos'){guardarPesos();}
    if(ev.target.id==='mp-importar'){var a=$('#mp-archivo');if(a)a.click();}
  });
  document.addEventListener('keydown',function(ev){
    if(ev.key==='Escape'){cerrarDetalle();return;}
    var tab=ev.target.closest&&ev.target.closest('.mp-tab');
    if(!tab)return;
    var tabs=Array.prototype.slice.call(document.querySelectorAll('.mp-tab'));
    var i=tabs.indexOf(tab), destino=null;
    if(ev.key==='ArrowRight'||ev.key==='ArrowDown')destino=tabs[(i+1)%tabs.length];
    if(ev.key==='ArrowLeft'||ev.key==='ArrowUp')destino=tabs[(i-1+tabs.length)%tabs.length];
    if(ev.key==='Home')destino=tabs[0];
    if(ev.key==='End')destino=tabs[tabs.length-1];
    if(destino){ev.preventDefault();destino.focus();render(destino.getAttribute('data-tab'));}
  });
  window.MP_MODELO_RECARGAR=cargar;
  var archivo=$('#mp-archivo');
  if(archivo)archivo.addEventListener('change',importarModelo);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){marcarTab('resumen');cargar();});else{marcarTab('resumen');cargar();}
})();
