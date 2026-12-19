import * as THREE from '../vendor/three/three.module.js';
import {loadForest,disposeForest} from './maps-v2-forest-model.js';
import {loadTrainer} from './maps-v2-trainer.js';
import {forestNodes,forestEdges} from './maps-v2-forest-nav.js';

export const THEMES = {
  kanto_green_forest:{name:'Green Forest',es:'Bosque Verde',sky:0x9cd8c9,ground:0x6caf58,path:0xe6ca8f,water:0x4cbabd,light:0xfff3c9,kind:'forest'},
  kanto_rock_cave:{name:'Rock Cave',es:'Caverna Roca',sky:0xb7a38e,ground:0x9b7657,path:0xe4be80,water:0x5a91a1,light:0xffe3ba,kind:'cave'},
  kanto_blue_lake:{name:'Blue Lake',es:'Lago Azul',sky:0xa0d9ed,ground:0x55b9d6,path:0xd8e5c5,water:0x329fd1,light:0xd9f8ff,kind:'lake'},
  kanto_battle_tower:{name:'Battle Tower',es:'Torre Batalla',sky:0xa4b9cf,ground:0x678475,path:0xd6bc91,water:0x368baf,light:0xffe0a5,kind:'tower'}
};
const S=1.22, N=19;
export const gridPoint=(row,col)=>({x:(col-9)*S,z:(row-9)*S});
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const rect=(r,c,a,b,d,e)=>r>=a&&r<=b&&c>=d&&c<=e;
// Separate route masks, same gf_row_col IDs as Classic: no new wire protocol.
export function walkable(kind,r,c){
 if(r<1||r>17||c<1||c>17)return false;
 if(kind==='forest') return Object.hasOwn(forestNodes,'gf_'+r+'_'+c);
 if(kind==='cave') return rect(r,c,2,4,3,15)||rect(r,c,4,8,3,5)||rect(r,c,7,9,4,14)||rect(r,c,9,13,12,14)||rect(r,c,12,16,4,14)||rect(r,c,8,12,8,9);
 if(kind==='lake') return rect(r,c,2,5,2,6)||rect(r,c,4,6,5,15)||rect(r,c,6,13,13,15)||rect(r,c,12,16,3,15)||rect(r,c,8,12,8,10)||rect(r,c,8,9,9,14)||rect(r,c,12,14,2,5);
 return rect(r,c,2,5,6,12)||rect(r,c,5,12,8,10)||rect(r,c,7,11,5,13)||rect(r,c,10,16,4,14)||rect(r,c,14,17,8,10);
}
const parseNode=id=>{let m=/^gf_(\d+)_(\d+)$/.exec(String(id));return m?[+m[1],+m[2]]:null};
export function nodeAllowed(kind,id){let p=parseNode(id);return !!p&&walkable(kind,...p)}
export function worldPoint(id,kind){let [r,c]=parseNode(id)||[8,8];if(kind==='forest'){let n=forestNodes[id]??forestNodes[nearestWalkable(kind,id)];return {x:(n.c-9)*.84,z:(n.r-9)*1.20,y:n.y+.035}}return {...gridPoint(r,c),y:.14}}
export function stepAllowed(kind,from,to){if(!nodeAllowed(kind,to))return false;return kind!=='forest'||(forestEdges[from]||[]).includes(to)}
export function nearestWalkable(kind,id){const [r,c]=parseNode(id)||[8,8];let best='gf_8_8',dist=Infinity;for(let i=1;i<18;i++)for(let j=1;j<18;j++)if(walkable(kind,i,j)){let d=(r-i)**2+(c-j)**2;if(d<dist){dist=d;best='gf_'+i+'_'+j}}return best}

export class LivingWorld {
 constructor(host,theme,{onMove=null,preview=false}={}){
  this.host=host;this.theme=theme;this.onMove=onMove;this.preview=preview;this.rand=rng(202610+Object.keys(THEMES).indexOf(Object.keys(THEMES).find(k=>THEMES[k]===theme))*101);this.actors=new Map();this.anim=[];this.ownedTextures=[];this.materials=new Map();this.geometries=new Map();this.disposed=false;
  const scene=this.scene=new THREE.Scene();scene.background=new THREE.Color(theme.sky);scene.fog=new THREE.Fog(theme.sky,32,80);
  this.camera=new THREE.OrthographicCamera(-15,15,12,-12,.1,120);this.camera.position.set(0,29,29);this.camera.lookAt(0,0,0);
  const render=this.render=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});render.setPixelRatio(Math.min(devicePixelRatio||1,1.6));render.outputColorSpace=THREE.SRGBColorSpace;render.shadowMap.enabled=true;render.shadowMap.type=THREE.PCFSoftShadowMap;
  host.appendChild(render.domElement);render.domElement.className='mm-world-canvas';render.domElement.setAttribute('aria-label',theme.name+' 3D');
  scene.add(new THREE.HemisphereLight(0xe2f5ff,0x587258,theme.kind==='forest'?1.65:2.15));const sun=new THREE.DirectionalLight(theme.light,theme.kind==='forest'?1.8:3);sun.position.set(-12,23,9);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:.5,far:65});sun.shadow.bias=-.00018;sun.shadow.normalBias=.025;scene.add(sun);
  this.angle=0;this.zoom=2.65;this.follow=true;this.sprinting=false;this.targetCamera=new THREE.Vector3();this.abort=new AbortController();
  if(theme.kind==='forest'){
   this.ready=loadForest(this.abort.signal).then(mesh=>{if(this.disposed){disposeForest(mesh);return false}this.forest=mesh;scene.add(mesh);return true}).catch(e=>{if(!this.disposed){console.error('[Forest GLB]',e);host.dispatchEvent(new Event('mm-world-error'))}return false});
   this.buildDust();
  }else{this.build();this.ready=Promise.resolve(true)}
  this.trainerReady=loadTrainer(this.abort.signal).then(t=>{if(this.disposed){t.dispose();return false}this.trainer=t;this.attachTrainer();return true}).catch(e=>{if(!this.disposed)console.warn('[Trainer GLB] Using provisional avatar:',e);return false});
  this.clock=performance.now();this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(host);this.resize();
  this.onLost=e=>{e.preventDefault();this.host.dispatchEvent(new Event('mm-world-error'))};render.domElement.addEventListener('webglcontextlost',this.onLost);
  this.frame=()=>{if(this.disposed)return;let t=performance.now(),dt=Math.min((t-this.clock)/1000,.05);this.clock=t;this.animate(t/1000,dt);this.render.render(this.scene,this.camera);this.raf=requestAnimationFrame(this.frame)};this.frame();
 }
 mat(c){let m=this.materials.get(c);if(!m){m=new THREE.MeshToonMaterial({color:c});this.materials.set(c,m)}return m}
 geo(key,make){if(!this.geometries.has(key))this.geometries.set(key,make());return this.geometries.get(key)}
 mesh(key,geom,color,x,y,z,sx=1,sy=1,sz=1,parent=this.scene,cast=true){const o=new THREE.Mesh(this.geo(key,geom),this.mat(color));o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=cast;o.receiveShadow=true;parent.add(o);return o}
 box(c,x,y,z,w,h,d,p=this.scene,cast=true){return this.mesh('box',()=>new THREE.BoxGeometry(1,1,1),c,x,y,z,w,h,d,p,cast)}
 ball(c,x,y,z,w,h,d,p=this.scene){return this.mesh('ico',()=>new THREE.IcosahedronGeometry(1,1),c,x,y,z,w,h,d,p)}
 cyl(c,x,y,z,r,h,p=this.scene){return this.mesh('cyl',()=>new THREE.CylinderGeometry(1,1,1,9),c,x,y,z,r,h,r,p)}
 cone(c,x,y,z,r,h,p=this.scene){return this.mesh('cone',()=>new THREE.ConeGeometry(1,1,7),c,x,y,z,r,h,r,p)}
 tree(x,z,h=2.5){let r=this.rand;this.cyl(0x836347,x,h*.25,z,.14,h*.55);const colors=[0x337c45,0x439a4b,0x76bc56];for(let i=0;i<3;i++){let leaf=this.ball(colors[i],x+(i===1?.20:0),h*(.57+i*.19),z,(1-i*.13)*h*.39,h*.49,(1-i*.13)*h*.38);leaf.rotation.y=r()*Math.PI} }
 rock(x,z,s=.7,c=0x927c6b){let b=this.ball(c,x,s*.36,z,s,s*.65,s*.73);b.rotation.y=this.rand()*Math.PI;return b}
 crystal(x,z,s=1){const b=this.mesh('crystal',()=>new THREE.OctahedronGeometry(1),0x77cdef,x,s*.65,z,s*.25,s*.85,s*.25);b.rotation.z=.12;this.mesh('crystal',()=>new THREE.OctahedronGeometry(1),0xc3f5ff,x+.24,s*.37,z,s*.14,s*.50,s*.14);}
 cottage(x,z,color){this.box(0xf4d6a0,x,.8,z,2.3,1.6,1.9);this.box(0x735443,x,.18,z,2.5,.36,2.1);let roof=this.mesh('roof',()=>new THREE.CylinderGeometry(1,1,1,3),color,x,1.83,z,1.55,2.5,1.35);roof.rotation.z=Math.PI/2;roof.rotation.y=Math.PI/2;this.box(0x674b3f,x,.55,z+.97,.47,1.1,.07);this.box(0x7ec4dc,x-.72,1.0,z+.98,.44,.42,.08);this.box(0x7ec4dc,x+.72,1.0,z+.98,.44,.42,.08)}
 torch(x,z){this.cyl(0x5f4c36,x,.5,z,.1,1);this.cyl(0xb49d64,x,1.02,z,.24,.12);const flame=this.ball(0xffb44c,x,1.35,z,.17,.34,.17);this.anim.push({o:flame,y:1.35,kind:'flame',phase:this.rand()*6})}
 build(){const t=this.theme,k=t.kind,r=this.rand;this.box(k==='lake'?0x438da8:t.ground,0,-.47,0,24,.85,24);
  const paths=[];const blocked=[];for(let i=0;i<N;i++)for(let j=0;j<N;j++){let {x,z}=gridPoint(i,j);let free=walkable(k,i,j);(free?paths:blocked).push({i,j,x,z});}
  // Batched paving: contiguous stepping cells, variation in color, original layout.
  const tileGeo=this.geo('box',()=>new THREE.BoxGeometry(1,1,1));const mat=new THREE.MeshToonMaterial({color:0xffffff});this.materials.set('tile',mat);const tiles=new THREE.InstancedMesh(tileGeo,mat,paths.length);const tmp=new THREE.Object3D(),color=new THREE.Color();paths.forEach(({x,z},ii)=>{tmp.position.set(x,.018,z);tmp.scale.set(S+.018,.14,S+.018);tmp.updateMatrix();tiles.setMatrixAt(ii,tmp.matrix);color.set(t.path).multiplyScalar(.88+r()*.15);tiles.setColorAt(ii,color)});tiles.receiveShadow=true;this.scene.add(tiles);
  if(k==='forest'){
    this.cottage(-7.5,-10.1,0xc26c58);this.cottage(7.8,-10.1,0x497caa);
    for(const p of blocked){if(p.i<2||p.i>17||p.j<2||p.j>17||r()<.26){if((p.z<-8.5&&Math.abs(p.x)>5&&Math.abs(p.x)<10))continue;this.tree(p.x,p.z,1.7+r()*1.1)}else if(p.i>10&&p.j<7&&r()<.75){this.ball(0x45aeac,p.x,.11,p.z,.77,.06,.77)}else if(r()<.35){this.ball(0x83c766,p.x,.24,p.z,.47,.28,.42);if(r()<.5)this.ball(0xffe8bc,p.x+.24,.48,p.z,.10,.11,.10)}}
  }else if(k==='cave'){
    for(const p of blocked){let h=.42+r()*.58;if(p.i===0||p.j===0||p.j===18||p.i===18)h+=.48;this.rock(p.x,p.z,h, r()<.5?0x987866:0xb08c69);if(r()<.13)this.crystal(p.x,p.z,.55+r()*.6)}
    this.box(0x554d49,-10,1.1,-8,1.7,2.2,2.3);this.box(0x242d38,-10,.8,-6.8,1.25,1.6,.10);
  }else if(k==='lake'){
    const water=this.mesh('plane',()=>new THREE.PlaneGeometry(1,1),t.water,0,.015,0,24,24,1);water.rotation.x=-Math.PI/2;water.receiveShadow=true;water.position.y=-.045;this.anim.push({o:water,y:-.045,kind:'water',phase:0});
    for(const p of blocked){if(p.i===0||p.j===0||p.j===18||p.i===18||r()<.13){this.rock(p.x,p.z,.55+r()*1.05,0x8acfe6)}else if(r()<.18){let leaf=this.cyl(0x65aa68,p.x,.03,p.z,.37,.05);this.anim.push({o:leaf,y:.03,kind:'float',phase:r()*7});if(r()<.35)this.ball(0xf5d7e9,p.x,.12,p.z,.12,.09,.12)}}
  }else{
    for(const p of blocked){if(p.i<3&&p.j>6&&p.j<12)continue;if(r()<.22)this.crystal(p.x,p.z,.6+r()*.32);else if(r()<.48)this.rock(p.x,p.z,.55+r()*.84,0x8d9688)}
    this.box(0x9b8f70,0,.75,-10.4,4.8,1.5,2.4);this.box(0xb9a686,0,2.3,-10.5,3.9,1.9,2.2);this.box(0x8f8268,0,3.6,-10.5,2.8,1.1,2.0);this.cone(0x6a8a8b,0,4.8,-10.5,1.6,1.8);this.box(0x283f46,0,.85,-9.16,1.25,1.7,.12);
    for(const x of [-2.7,2.7])for(const z of [-4.1,4.1]){this.cyl(0x958d75,x,.7,z,.28,1.4);this.ball(0x83bde9,x,1.5,z,.25,.33,.25);this.torch(x+(x<0?-.8:.8),z)}
    // Original geometric arena emblem, no existing game insignia.
    this.cyl(0xbbb1a0,0,.15,0,2.5,.08);this.cyl(0x718983,0,.20,0,1.95,.025);this.cyl(0xd3b66e,0,.22,0,.65,.026);
  }
  this.buildDust();
 }
 buildDust(){const r=this.rand,k=this.theme.kind;let pos=[];for(let i=0;i<85;i++)pos.push((r()-.5)*(k==='forest'?13:22),(k==='forest'?1.9:.4)+r()*3,(r()-.5)*22);const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));this.dust=new THREE.Points(geom,new THREE.PointsMaterial({color:k==='cave'?0xffdf9a:0xfff6cb,size:.055,transparent:true,opacity:.75}));this.scene.add(this.dust);
 }
 attachTrainer(){const a=[...this.actors.values()].find(v=>v.local);if(!a||!this.trainer||this.trainer.root.parent===a.g)return;this.trainer.root.scale.setScalar(1.15);a.g.add(this.trainer.root);a.placeholder.visible=false;a.shadow.visible=false}
 actor(id,payload){let a=this.actors.get(id);if(!a){const g=new THREE.Group();this.scene.add(g);const placeholder=new THREE.Group();g.add(placeholder);
   const skin=0xf5caa7,coat=payload.local?0x377e91:0x6874bc;
   const shadow=this.mesh('shadow',()=>new THREE.CircleGeometry(.33,20),0x425851,0,.025,0,1,1,1,g,false);shadow.rotation.x=-Math.PI/2;
   const body=this.box(coat,0,.60,0,.48,.55,.34,placeholder);this.box(0x314b63,0,.62,-.22,.33,.43,.16,placeholder);
   const head=this.ball(skin,0,1.06,0,.31,.31,.28,placeholder);this.ball(payload.local?0x493e40:0x4b5363,0,1.22,-.045,.33,.22,.31,placeholder);
   this.box(0x293f51,-.105,1.08,.253,.035,.052,.022,placeholder,false);this.box(0x293f51,.105,1.08,.253,.035,.052,.022,placeholder,false);
   const l=this.box(0x334b65,-.14,.29,0,.15,.38,.17,placeholder),rr=this.box(0x334b65,.14,.29,0,.15,.38,.17,placeholder);
   this.box(0xf1f0d8,-.14,.105,.045,.19,.12,.25,placeholder);this.box(0xf1f0d8,.14,.105,.045,.19,.12,.25,placeholder);
   const la=this.box(skin,-.31,.64,0,.12,.40,.13,placeholder),ra=this.box(skin,.31,.64,0,.12,.40,.13,placeholder);
   const name=document.createElement('span');name.className='mm-world-name'+(payload.local?' local':'');const label=document.createElement('span');name.append(label);this.host.append(name);
   a={g,placeholder,shadow,name,label,l,rr,la,ra,body,target:new THREE.Vector3(),queue:[],lastNode:payload.node,local:payload.local};this.actors.set(id,a);const p=worldPoint(payload.node,this.theme.kind);g.position.set(p.x,p.y,p.z);a.target.copy(g.position);if(a.local)this.attachTrainer();
  }
  a.label.textContent=payload.name||'Trainer';if(payload.avatar&&a.avatar!==payload.avatar){a.avatar=payload.avatar;let img=a.name.querySelector('img');if(!img){img=document.createElement('img');img.alt='';img.onerror=()=>img.remove();a.name.prepend(img)}img.src=payload.avatar;}if(payload.node!==a.lastNode){const p=worldPoint(payload.node,this.theme.kind),v=new THREE.Vector3(p.x,p.y,p.z);if(a.local){if(stepAllowed(this.theme.kind,a.lastNode,payload.node)&&Math.abs(p.x-worldPoint(a.lastNode,this.theme.kind).x)+Math.abs(p.z-worldPoint(a.lastNode,this.theme.kind).z)<1.3){a.queue.push(v)}else{a.queue.length=0;a.g.position.copy(v);a.target.copy(v)}}else a.target.copy(v);a.lastNode=payload.node}return a;
 }
 sync(list){const ids=new Set();for(const p of list){ids.add(String(p.id));this.actor(String(p.id),p)}for(const [id,a] of this.actors)if(!ids.has(id)){if(a.local&&this.trainer)this.trainer.root.removeFromParent();a.g.removeFromParent();a.name.remove();this.actors.delete(id)}}
 animate(t,dt){for(const q of this.anim){if(q.kind==='flame'){q.o.position.y=q.y+Math.sin(t*9+q.phase)*.06;q.o.scale.y=.34*(1+.12*Math.sin(t*12+q.phase))}else q.o.position.y=q.y+Math.sin(t*2+q.phase)*.018}
  this.dust.rotation.y=Math.sin(t*.14)*.045;
  for(const a of this.actors.values()){
   if(a.local&&a.queue.length&&a.g.position.distanceTo(a.target)<.01)a.target.copy(a.queue.shift());
   let dx=a.target.x-a.g.position.x,dz=a.target.z-a.g.position.z,distance=Math.hypot(dx,dz),moving=distance>.012;
   const sprint=a.local&&this.sprinting;
   if(moving){const angle=Math.atan2(dx,dz),diff=Math.atan2(Math.sin(angle-a.g.rotation.y),Math.cos(angle-a.g.rotation.y));a.g.rotation.y+=diff*Math.min(1,dt*17);
    const speed=sprint?4.5:2.25,ratio=Math.min(1,speed*dt/distance);a.g.position.lerp(a.target,ratio)
   }else a.g.position.copy(a.target);
   if(a.local&&this.trainer){this.trainer.update(dt,moving?(sprint?'Sprint':'Walk'):'Idle')}
   else {let w=moving?Math.sin(t*15)*.56:0;a.l.rotation.x=w;a.rr.rotation.x=-w;a.la.rotation.x=-w*.65;a.ra.rotation.x=w*.65;a.body.position.y=.60+(moving?Math.abs(Math.sin(t*15))*.045:0)}
  }
  const local=[...this.actors.values()].find(a=>a.local);const focus=local&&this.follow?new THREE.Vector3(local.g.position.x,local.g.position.y+.32,local.g.position.z):new THREE.Vector3();if(!this.cameraInitialized){this.targetCamera.copy(focus);this.cameraInitialized=true}else this.targetCamera.lerp(focus,Math.min(1,dt*7));this.camera.position.set(this.targetCamera.x+Math.sin(this.angle)*29,this.targetCamera.y+29,this.targetCamera.z+Math.cos(this.angle)*29);this.camera.lookAt(this.targetCamera);this.camera.updateMatrixWorld();
  for(const a of this.actors.values()){const v=a.g.position.clone();v.y+=a.local&&this.trainer?1.52:1.65;v.project(this.camera);a.name.style.left=((v.x*.5+.5)*100)+'%';a.name.style.top=((.5-v.y*.5)*100)+'%';a.name.hidden=Math.abs(v.x)>1||Math.abs(v.y)>1;}

 }
 resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight),ratio=w/h;let half=Math.max(11.6,13.6/ratio);this.camera.left=-half*ratio;this.camera.right=half*ratio;this.camera.top=half;this.camera.bottom=-half;this.camera.zoom=this.zoom;this.camera.updateProjectionMatrix();this.render.setSize(w,h,false)}
 setFollow(value){this.follow=!!value;this.zoom=this.follow?2.65:1;this.resize()}
 rotate(){this.angle=(this.angle+Math.PI/2)%(2*Math.PI)}
 zoomBy(delta){this.zoom=THREE.MathUtils.clamp(this.zoom+delta,.85,4.2);this.resize()}
 // Click only adjacent walkable nodes, retaining the existing one-step encounter protocol.
 clickedDirection(event,from){const rect=this.render.domElement.getBoundingClientRect();const mouse=new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);const [r,c]=parseNode(from)||[8,8];const distTo=p=>Math.hypot((p.x-mouse.x)*rect.width/2,(p.y-mouse.y)*rect.height/2);const current=worldPoint(from,this.theme.kind);const currentProjection=new THREE.Vector3(current.x,current.y+.12,current.z).project(this.camera);let best=null,dist=Math.min(40,distTo(currentProjection));for(const [dir,dr,dc] of [['up',-1,0],['down',1,0],['left',0,-1],['right',0,1]]){const id='gf_'+(r+dr)+'_'+(c+dc);if(!stepAllowed(this.theme.kind,from,id))continue;const p=worldPoint(id,this.theme.kind),v=new THREE.Vector3(p.x,p.y+.12,p.z).project(this.camera);const dd=distTo(v);if(dd<dist){dist=dd;best=dir}}return best}
 destroy(){if(this.disposed)return;this.disposed=true;this.abort.abort();this.trainer?.dispose();disposeForest(this.forest);cancelAnimationFrame(this.raf);this.resizeObserver.disconnect();for(const a of this.actors.values())a.name.remove();this.scene.traverse(o=>{if(o.geometry&&!Array.from(this.geometries.values()).includes(o.geometry))o.geometry.dispose();if(o.material&&!Array.from(this.materials.values()).includes(o.material))o.material.dispose()});for(const g of this.geometries.values())g.dispose();for(const m of this.materials.values())m.dispose();this.render.domElement.removeEventListener('webglcontextlost',this.onLost);this.render.dispose();this.render.domElement.remove();}
}
