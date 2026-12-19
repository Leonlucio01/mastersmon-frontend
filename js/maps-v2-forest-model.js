import * as THREE from '../vendor/three/three.module.js';
export const FOREST_ASSET = new URL('../img/maps/escenarios/kanto/bosque_verde_v21.glb', import.meta.url);
export const FOREST_SCALE=20.4, FOREST_CENTER=[.00541991,0,.0496758];
// Narrow reader for our bundled static, single-mesh GLB 2.0. Not a general GLTF loader.
export async function loadForest(signal){
 const response=await fetch(FOREST_ASSET,{signal});
 if(!response.ok)throw new Error('Forest model: HTTP '+response.status);
 const buf=await response.arrayBuffer(), d=new DataView(buf);
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==buf.byteLength)throw new Error('Invalid GLB');
 const length=d.getUint32(12,true), offset=20+length+8;
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,length)));
 if(d.getUint32(16,true)!==0x4e4f534a||d.getUint32(offset-4,true)!==0x004e4942||j.meshes.length!==1||j.meshes[0].primitives.length!==1)throw new Error('Unexpected forest GLB structure');
 const p=j.meshes[0].primitives[0], node=j.nodes[0], m=j.materials[p.material], g=new THREE.BufferGeometry();
 const textures=[];
 const accessor=(n)=>{const a=j.accessors[n],v=j.bufferViews[a.bufferView],size={SCALAR:1,VEC2:2,VEC3:3}[a.type],T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];if(!T||!size||v.byteStride||a.sparse)throw new Error('Unsupported forest accessor');return new THREE.BufferAttribute(new T(buf,offset+(v.byteOffset||0)+(a.byteOffset||0),a.count*size),size)};
 const texture=async (id,srgb=false)=>{
  const image=j.images[j.textures[id].source],v=j.bufferViews[image.bufferView];
  const blob=new Blob([new Uint8Array(buf,offset+(v.byteOffset||0),v.byteLength)],{type:image.mimeType});
  const url=URL.createObjectURL(blob);try{
   const imageElement=new Image();imageElement.src=url;await imageElement.decode();
   if(signal?.aborted)throw new DOMException('Aborted','AbortError');
   const t=new THREE.Texture(imageElement);t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;textures.push(t);return t;
  }finally{URL.revokeObjectURL(url)}
 };
 try {
  g.setAttribute('position',accessor(p.attributes.POSITION));g.setAttribute('normal',accessor(p.attributes.NORMAL));g.setAttribute('uv',accessor(p.attributes.TEXCOORD_0));g.setIndex(accessor(p.indices));
  const base=await texture(m.pbrMetallicRoughness.baseColorTexture.index,true);
  const normal=await texture(m.normalTexture.index);
  const orm=await texture(m.pbrMetallicRoughness.metallicRoughnessTexture.index);
  const mat=new THREE.MeshStandardMaterial({map:base,normalMap:normal,roughnessMap:orm,metalnessMap:orm,roughness:1,metalness:1,side:THREE.DoubleSide});
  // glTF UV origin differs from Three's default image convention.
  const mesh=new THREE.Mesh(g,mat);mesh.quaternion.fromArray(node.rotation);mesh.scale.setScalar(FOREST_SCALE);mesh.position.set(-FOREST_CENTER[0]*FOREST_SCALE,0,-FOREST_CENTER[2]*FOREST_SCALE);mesh.receiveShadow=true;mesh.castShadow=true;
  return mesh;
 }catch(e){g.dispose();textures.forEach(t=>t.dispose());throw e}
}
export function disposeForest(mesh){if(!mesh)return;mesh.removeFromParent();mesh.geometry.dispose();for(const key of ['map','normalMap','roughnessMap'])mesh.material[key]?.dispose();mesh.material.dispose()}
