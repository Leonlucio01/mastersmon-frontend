import {LivingWorld, THEMES, nodeAllowed, nearestWalkable, stepAllowed} from './maps-v2-scene.js';

// This module is loaded ONLY in maps-v2.html. Existing maps.js remains the source
// of encounter, capture, inventory, language, audio, auth, and presence state.
const positionKey='mastersmon_maps_v2_positions_v1';
let stage=null,frame=null,active=false,code=null,zoneId=null;
let fallback=new Set();
const lang=()=> typeof getCurrentLangMapsSafe==='function'&&getCurrentLangMapsSafe()==='es'?'es':'en';
const tr=(en,es)=>lang()==='es'?es:en;
const config=()=>THEMES[String(zonaSeleccionadaActual?.codigo||'').toLowerCase()];
function readPos(){try{return JSON.parse(localStorage.getItem(positionKey)||'{}')||{}}catch{return {}}}
function savePos(id){try{let p=readPos();p[zoneId]=id;localStorage.setItem(positionKey,JSON.stringify(p))}catch{}}
const oldNode=obtenerNodoActualAvatar,oldSave=guardarNodoActualAvatar,oldNext=obtenerSiguienteNodoAvatar,oldRender=renderizarZonaExploracion;
let currentNode=null;
function pilot(){return active&&stage&&config()&&String(zonaSeleccionadaActual?.id)===zoneId}
obtenerNodoActualAvatar=function(){
 if(!pilot())return oldNode.apply(this,arguments);
 const route=obtenerRutaZonaActual();
 return {id:currentNode,...route.nodes[currentNode]};
};
guardarNodoActualAvatar=function(id){
 if(!pilot())return oldSave.apply(this,arguments);
 if(nodeAllowed(stage.theme.kind,id)&&obtenerRutaZonaActual().nodes[id]){currentNode=id;savePos(id)}
};
obtenerSiguienteNodoAvatar=function(dir){
 if(!pilot())return oldNext.apply(this,arguments);
 let id=obtenerNodoActualAvatar()?.[dir];
 return stage.loaded&&id&&stepAllowed(stage.theme.kind,currentNode,id)?id:null;
};
function stop(){
 cancelAnimationFrame(frame);frame=null;active=false;
 if(stage){const host=stage.host;const box=host.parentElement;stage.destroy();host.remove();box?.classList.remove('mm-world-enabled');box?.querySelector('.mm-world-hud')?.remove();stage=null}
 currentNode=null;
}
function showNotice(box,message){box.parentElement?.querySelector('.mm-world-notice')?.remove();let p=document.createElement('p');p.className='mm-world-notice';p.textContent=message;box.after(p)}
function mount(){
 stop();const theme=config(),box=document.querySelector('.mapa-exploracion-box');
 if(!box||!theme)return;
 code=String(zonaSeleccionadaActual.codigo).toLowerCase();zoneId=String(zonaSeleccionadaActual.id);
 if(fallback.has(code)){showNotice(box,tr('Classic view active for this session. Reload to retry 3D.','Vista clásica activa en esta sesión. Recarga para reintentar 3D.'));return}
 const host=document.createElement('div');host.className='mm-world-host';box.append(host);box.classList.add('mm-world-enabled');
 try{
  stage=new LivingWorld(host,theme);stage.loaded=false;const mountedStage=stage;const route=obtenerRutaZonaActual();
  let start=nearestWalkable(theme.kind,readPos()[zoneId]||(theme.kind==='forest'?'gf_15_9':oldNode().id));
  if(!route.nodes[start])throw new Error('Legacy node contract unavailable');
  currentNode=start;savePos(start);active=true;
  let hud=document.createElement('div');hud.className='mm-world-hud';
  let tag=document.createElement('span');tag.textContent=tr('Loading 3D…','Cargando 3D…');
  let camera=document.createElement('button');camera.type='button';camera.textContent=tr('Follow camera','Seguir cámara');camera.addEventListener('click',()=>{if(!stage)return;stage.follow=!stage.follow;camera.textContent=stage.follow?tr('Fixed camera','Cámara fija'):tr('Follow camera','Seguir cámara');});
  let classic=document.createElement('button');classic.type='button';classic.textContent=tr('Classic','Clásico');classic.addEventListener('click',()=>{fallback.add(code);stop();renderizarAvatarMapa();renderizarJugadoresMapa();actualizarBotonesMovimientoDisponibles(false);sincronizarPresenciaLocalMaps();showNotice(box,tr('Classic view active for this session. Reload to retry 3D.','Vista clásica activa en esta sesión. Recarga para reintentar 3D.'))});
  const button=(label,title,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b};
  const rotation=button('↻',tr('Rotate camera','Rotar cámara'),()=>stage?.rotate());
  const plus=button('+',tr('Zoom in','Acercar'),()=>stage?.zoomBy(.2));
  const minus=button('−',tr('Zoom out','Alejar'),()=>stage?.zoomBy(-.2));
  hud.append(tag,camera,rotation,minus,plus,classic);box.append(hud);
  host.addEventListener('click',e=>{if(!pilot()||!stage.loaded)return;const dir=stage.clickedDirection(e,currentNode);if(dir&&obtenerSiguienteNodoAvatar(dir))moverEnMapa(dir)});
  stage.ready.then(ok=>{if(ok&&stage===mountedStage){stage.loaded=true;tag.textContent=tr('3D · WASD / arrows','3D · WASD / flechas');actualizarBotonesMovimientoDisponibles(false)}});
  // On WebGL context loss immediately show the original scene; never modify server state.
  host.addEventListener('mm-world-error',()=>classic.click(),{once:true});
  renderizarAvatarMapa();actualizarBotonesMovimientoDisponibles(false);
  const sync=()=>{
   if(!pilot()||!box.isConnected){stop();return}
   let list=[{id:'local',name:obtenerNombreEntrenadorMaps(),node:currentNode,local:true,avatar:obtenerRutaAvatarMaps()}];
   let self=Number(obtenerUsuarioIdMapsActual());
   for(const p of jugadoresZonaMaps.values())if(Number(p.usuario_id)!==self&&/^gf_\d+_\d+$/.test(String(p.nodo_id)))list.push({id:p.usuario_id,name:p.nombre,node:p.nodo_id,local:false,avatar:obtenerRutaAvatarMaps(p.avatar_id)});
   stage.sync(list);frame=requestAnimationFrame(sync)
  };sync();
 }catch(e){console.warn('[Maps V2] Falling back to original map:',e);stop();host.remove();box.classList.remove('mm-world-enabled');showNotice(box,tr('3D unavailable on this device. Classic view remains usable.','3D no disponible en este dispositivo. La vista clásica sigue funcionando.'))}
}
renderizarZonaExploracion=function(){stop();const result=oldRender.apply(this,arguments);mount();return result};
window.addEventListener('pagehide',stop);
window.addEventListener('beforeunload',stop);
