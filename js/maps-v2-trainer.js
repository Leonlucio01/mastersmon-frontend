import * as THREE from '../vendor/three/three.module.js';
// Reader limited to the bundled, uncompressed, single-mesh trainer GLB.
const ASSET=new URL('../assets/maps-v2/trainers/trainer_male_v4.glb',import.meta.url);
export async function loadTrainer(signal){
 const res=await fetch(ASSET,{signal});if(!res.ok)throw Error('Trainer HTTP '+res.status);
 const b=await res.arrayBuffer(),d=new DataView(b),n=d.getUint32(12,true),off=28+n;
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==b.byteLength||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(off-4,true)!==0x004e4942)throw Error('Invalid trainer GLB');
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,n))),p=j.meshes[0].primitives[0],skin=j.skins[0];
 const a=i=>{const x=j.accessors[i],v=j.bufferViews[x.bufferView],size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[x.type],T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[x.componentType];if(!T||!size||v.byteStride||x.sparse)throw Error('Unsupported trainer accessor');return new THREE.BufferAttribute(new T(b,off+(v.byteOffset||0)+(x.byteOffset||0),x.count*size),size,!!x.normalized)};
 const textures=[],g=new THREE.BufferGeometry();
 let material,skeleton,mixer,root;
 const dispose=()=>{mixer?.stopAllAction();if(root)mixer?.uncacheRoot(root);root?.removeFromParent();skeleton?.dispose();g.dispose();material?.dispose();textures.forEach(t=>t.dispose())};
 const tex=async (id,srgb=false)=>{const im=j.images[j.textures[id].source],v=j.bufferViews[im.bufferView];const url=URL.createObjectURL(new Blob([new Uint8Array(b,off+(v.byteOffset||0),v.byteLength)],{type:im.mimeType}));
  try{const image=new Image();image.src=url;await image.decode();if(signal?.aborted)throw new DOMException('Aborted','AbortError');const t=new THREE.Texture(image);t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;textures.push(t);return t}finally{URL.revokeObjectURL(url)}};
 try{
  for(const [k,v] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'}))g.setAttribute(v,a(p.attributes[k]));g.setIndex(a(p.indices));
  const m=j.materials[p.material];const map=await tex(m.pbrMetallicRoughness.baseColorTexture.index,true),normal=await tex(m.normalTexture.index),orm=await tex(m.pbrMetallicRoughness.metallicRoughnessTexture.index);
  material=new THREE.MeshStandardMaterial({map,normalMap:normal,roughnessMap:orm,metalnessMap:orm,roughness:1,metalness:1,side:THREE.DoubleSide});
  const mesh=new THREE.SkinnedMesh(g,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
  const jointSet=new Set(skin.joints),nodes=j.nodes.map((n,i)=>jointSet.has(i)?new THREE.Bone():n.mesh!==undefined?mesh:new THREE.Group());
  j.nodes.forEach((n,i)=>{const o=nodes[i];o.name=n.name||'node'+i;if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);for(const c of n.children||[])o.add(nodes[c]);});
  root=new THREE.Group();for(const i of j.scenes[j.scene||0].nodes)root.add(nodes[i]);root.updateMatrixWorld(true);
  const inverse=a(skin.inverseBindMatrices).array;
  skeleton=new THREE.Skeleton(skin.joints.map(i=>nodes[i]),skin.joints.map((_,i)=>new THREE.Matrix4().fromArray(inverse,i*16)));
  mesh.bind(skeleton,mesh.matrixWorld);mesh.normalizeSkinWeights();
  const clips=j.animations.map(anim=>new THREE.AnimationClip(anim.name,-1,anim.channels.map(c=>{
   const s=anim.samplers[c.sampler],path=c.target.path,key={translation:'position',rotation:'quaternion',scale:'scale'}[path],T=path==='rotation'?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack;
   if(!key||!['LINEAR','STEP',undefined].includes(s.interpolation))throw Error('Unsupported trainer track');
   return new T(nodes[c.target.node].uuid+'.'+key,a(s.input).array,a(s.output).array,s.interpolation==='STEP'?THREE.InterpolateDiscrete:THREE.InterpolateLinear);
  })));
  mixer=new THREE.AnimationMixer(root);
  const actions=new Map(clips.map(c=>[c.name,mixer.clipAction(c)]));
  if(!['Idle','Walk','Sprint'].every(s=>actions.has(s)))throw Error('Missing trainer clips');
  let active='Idle';actions.get(active).play();
  return {root,clips,mixer,dispose,get active(){return active},update(dt,state){if(state!==active&&actions.has(state)){const prev=actions.get(active),next=actions.get(state);next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();next.crossFadeFrom(prev,.13,false);active=state}mixer.update(dt);}};
 }catch(e){dispose();throw e}
}
