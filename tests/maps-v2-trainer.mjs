import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../vendor/three/three.module.js';
import {loadTrainer} from '../js/maps-v2-trainer.js';
import {LivingWorld,THEMES,worldPoint} from '../js/maps-v2-scene.js';
import {forestEdges} from '../js/maps-v2-forest-nav.js';
// Node test of actual GLB geometry, skeleton and AnimationMixer; mock only image decode.
globalThis.Image=class {async decode(){}};
globalThis.fetch=async url=>new Response(await readFile(url));
const trainer=await loadTrainer();
assert.deepEqual(trainer.clips.map(c=>c.name),['Idle','Walk','Run','Sprint']);
assert(Math.abs(trainer.clips[0].duration-4.8)<.001);
let mesh;trainer.root.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
assert(mesh);assert.equal(mesh.skeleton.bones.length,19);assert.equal(mesh.geometry.index.count,179922);
const box=()=>{trainer.root.updateMatrixWorld(true);mesh.skeleton.update();mesh.computeBoundingBox();return mesh.boundingBox};
let bounds=box();assert(bounds.max.y-bounds.min.y>1&&bounds.max.y-bounds.min.y<1.5);
for(const clip of ['Idle','Walk','Sprint','Idle']){
 trainer.update(.15,clip);assert.equal(trainer.active,clip);
 for(let i=0;i<15;i++){trainer.update(.05,clip);bounds=box();assert(Number.isFinite(bounds.min.y));assert(bounds.min.y>-.3&&bounds.max.y<1.5);}
}
const theme=THEMES.kanto_green_forest;
const g=new THREE.Group(),spawn='gf_15_9';const v=id=>{let p=worldPoint(id,theme.kind);return new THREE.Vector3(p.x,p.y,p.z)};
g.position.copy(v(spawn));
const actor={g,local:true,target:v(spawn),queue:[],name:{style:{}},placeholder:{visible:false}};
g.add(trainer.root);
const w={actors:new Map([['local',actor]]),trainer,theme,anim:[],dust:{rotation:{}},follow:true,sprinting:false,angle:0,targetCamera:new THREE.Vector3(),camera:new THREE.OrthographicCamera(-10,10,10,-10,.1,120)};
const tick=()=>LivingWorld.prototype.animate.call(w,1,.05);
tick();assert.equal(trainer.active,'Idle');
actor.queue.push(v(forestEdges[spawn][0]));tick();assert.equal(trainer.active,'Walk');
for(let i=0;i<30;i++)tick();assert.equal(trainer.active,'Idle');assert(actor.g.position.distanceTo(actor.target)<.001);
w.sprinting=true;actor.queue.push(v(spawn));tick();assert.equal(trainer.active,'Sprint');
for(let i=0;i<30;i++)tick();assert.equal(trainer.active,'Idle');assert(actor.g.position.distanceTo(v(spawn))<.001);
trainer.dispose();
console.log('GLB skin, 19 bones, 4 clips, bounds, movement, Idle-Walk-Idle-Sprint-Idle verified (no WebGL renderer).');
