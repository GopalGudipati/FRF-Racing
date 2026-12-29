// Local GLB 2.0 subset for the project's Blender exports (uncompressed
// triangle meshes, node TRS, metallic/roughness material slots). Rejects
// unsupported features rather than silently producing broken meshes.
import * as THREE from './vendor/three.module.min.js';
import {configureEmitter} from './race-bloom.js';
import {applyProceduralSurface} from './procedural-surfaces.js';
export const MODEL_NAMES=['sport','muscle','sedan','hatch','police','hotel','hotel-tower','palm','streetlight'];
const cache=new Map();
const types={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
const components={5121:[1,'getUint8',Uint8Array],5123:[2,'getUint16',Uint16Array],5125:[4,'getUint32',Uint32Array],5126:[4,'getFloat32',Float32Array]};
export function parseGLB(buffer){
  const view=new DataView(buffer);
  if(view.byteLength<20||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==view.byteLength)throw Error('Invalid GLB header');
  let json,bin;
  for(let i=12;i+8<=view.byteLength;){
    const size=view.getUint32(i,true),kind=view.getUint32(i+4,true);i+=8;
    if(i+size>view.byteLength)throw Error('Truncated GLB chunk');
    if(kind===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,i,size)));
    else if(kind===0x004e4942)bin=new DataView(buffer,i,size);
    i+=size;
  }
  if(!json||!bin||json.asset.version!=='2.0'||json.buffers?.length!==1||json.buffers[0].uri||json.skins?.length||json.animations?.length||json.textures?.length)throw Error('Unsupported local model');
  const supported=new Set(['KHR_materials_emissive_strength','KHR_materials_clearcoat']);
  if(json.extensionsRequired?.some(x=>!supported.has(x)))throw Error('Required GLB extension is unsupported');
  function read(index){
    const a=json.accessors[index],b=json.bufferViews[a.bufferView],comp=components[a.componentType],n=types[a.type];
    if(!comp||!n||a.sparse||b.buffer!==0||a.normalized||!Number.isSafeInteger(a.count)||a.count<1)throw Error('Unsupported accessor');
    const [bytes,get,Constructor]=comp,stride=b.byteStride||n*bytes,offset=(b.byteOffset||0)+(a.byteOffset||0);
    if(stride<n*bytes || offset+(a.count-1)*stride+n*bytes>(b.byteOffset||0)+b.byteLength || offset+(a.count-1)*stride+n*bytes>bin.byteLength)throw Error('Accessor out of bounds');
    const array=new Constructor(a.count*n);
    for(let i=0;i<a.count;i++)for(let j=0;j<n;j++)array[i*n+j]=bin[get](offset+i*stride+j*bytes,true);
    return new THREE.BufferAttribute(array,n);
  }
  const mats=(json.materials||[]).map(m=>{
    const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[1,1,1,1],e=m.emissiveFactor||[0,0,0],co=m.extensions?.KHR_materials_clearcoat;
    const options={name:m.name||'Material',color:new THREE.Color().setRGB(c[0],c[1],c[2]),metalness:p.metallicFactor??1,roughness:p.roughnessFactor??1,
      emissive:new THREE.Color().setRGB(...e),emissiveIntensity:m.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1,
      side:m.doubleSided?THREE.DoubleSide:THREE.FrontSide,transparent:m.alphaMode==='BLEND',opacity:c[3]};
    if(m.alphaMode==='MASK')options.alphaTest=m.alphaCutoff??.5;
    // Honor the exported clearcoat, preserving a coated finish for older cached cars.
    if(m.name==='Paint')return new THREE.MeshPhysicalMaterial({...options,clearcoat:co?.clearcoatFactor??1,clearcoatRoughness:co?.clearcoatRoughnessFactor??.075,envMapIntensity:1.3});
    if(m.name==='Glass'||m.name==='WindowGlass')options.envMapIntensity=1.25;
    if(m.name==='Rubber')options.envMapIntensity=.16;
    return configureEmitter(co?new THREE.MeshPhysicalMaterial({...options,clearcoat:co.clearcoatFactor??0,clearcoatRoughness:co.clearcoatRoughnessFactor??0}):new THREE.MeshStandardMaterial(options));
  });
  const meshes=json.meshes.map(m=>m.primitives.map(p=>{
    if((p.mode??4)!==4||p.indices===undefined||p.attributes.POSITION===undefined||p.targets?.length)throw Error('Only indexed triangles are supported');
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',read(p.attributes.POSITION));
    if(p.attributes.NORMAL!==undefined)g.setAttribute('normal',read(p.attributes.NORMAL));
    if(p.attributes.TEXCOORD_0!==undefined)g.setAttribute('uv',read(p.attributes.TEXCOORD_0));
    g.setIndex(read(p.indices));if(!g.attributes.normal)g.computeVertexNormals();
    g.computeBoundingBox();g.computeBoundingSphere();
    const mat=mats[p.material]||new THREE.MeshStandardMaterial();
    return {g,mat};
  }));
  const nodes=json.nodes.map(n=>{
    const group=new THREE.Group();group.name=n.name||'';
    if(n.matrix){group.matrix.fromArray(n.matrix);group.matrix.decompose(group.position,group.quaternion,group.scale);}
    else{if(n.translation)group.position.fromArray(n.translation);if(n.rotation)group.quaternion.fromArray(n.rotation);if(n.scale)group.scale.fromArray(n.scale);}
    if(n.mesh!==undefined)for(const {g,mat} of meshes[n.mesh]){const m=new THREE.Mesh(g,mat);m.castShadow=true; m.receiveShadow=true;group.add(m);}
    return group;
  });
  json.nodes.forEach((n,i)=>{for(const child of n.children||[])nodes[i].add(nodes[child]);});
  const root=new THREE.Group();for(const i of json.scenes[json.scene??0].nodes)root.add(nodes[i]);
  root.updateMatrixWorld(true);return root;
}
export async function loadModels(fetcher=fetch){
  const loaded=await Promise.all(MODEL_NAMES.map(async name=>{
    const r=await fetcher(new URL('./models/'+name+'.glb',import.meta.url));if(!r.ok)throw Error('Model unavailable: '+name);
    return [name,parseGLB(await r.arrayBuffer())];
  }));
  for(const [name,root] of loaded)cache.set(name,root);
  return cache.size;
}
export function modelTemplate(name){return cache.get(name)||null;}
export function modelCount(){return cache.size;}
export function instantiateCarModel(name,color,decal,accent){
  const template=modelTemplate(name);if(!template)return null;
  const root=template.clone(true),ownedMaterials=[],materials=new Map(),wheels=[];
  let paint=null,tail=null; const policeLamps=[];
  // Only car-specific colors are cloned. Hundreds of geometry/material
  // references remain shared; disposeCar releases only owned materials.
  root.traverse(o=>{
    if(o.name.startsWith('Livery')){
      o.visible=decal==='stripe'&&o.name==='LiveryStripe'||decal==='twin'&&o.name.startsWith('LiveryTwin')||decal==='side'&&o.name.startsWith('LiverySide')||decal==='spoiler'&&o.name==='LiverySpoiler';
    }
    if(!o.isMesh)return;
    const id=o.material.name;
    if(['Paint','Livery','TailLight','PoliceRed','PoliceBlue'].includes(id)){
      if(!materials.has(id)){
        const mat=o.material.clone();materials.set(id,mat);ownedMaterials.push(mat);
        if(id==='Paint'){if(name!=='police')mat.color.set(color);paint=mat;}
        if(id==='Livery')mat.color.set(accent||'#ffd23f');
        if(id==='TailLight')tail=mat;
        if(id.startsWith('Police'))policeLamps.push(mat);
      }
      o.material=materials.get(id);
    }
  });
  for(const label of ['FL','FR','RL','RR']){
    const node=root.getObjectByName('Wheel_'+label);if(!node)throw Error('Missing wheel '+label);
    const pivot=new THREE.Group(),spin=new THREE.Group();
    pivot.name='Steer_'+label;pivot.position.copy(node.position);
    node.parent.add(pivot);pivot.add(spin);spin.add(node);node.position.set(0,0,0);
    wheels.push({pivot,wheel:spin,front:label[0]==='F'});
  }
  if(!paint||!tail)throw Error('Missing car material slots');
  return {root,wheels,paint,tail,ownedMaterials,policeLamps};
}
// Bake each GLB primitive's node transform once, then instance it along the
// circuit. Materials/geometries remain independently disposable per track.
export function staticModelInstances(name,placements,shadows=true){
  const root=modelTemplate(name);if(!root||!placements.length)return [];
  const result=[],matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),q=new THREE.Quaternion(),e=new THREE.Euler();
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh)return;
    const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld),mat=o.material.clone();
    if(['Stone','DecoAccent'].includes(mat.name))applyProceduralSurface(mat,'wall',{scale:mat.name==='Stone'?1:.48});
    const mesh=new THREE.InstancedMesh(geometry,mat,placements.length);
    for(let i=0;i<placements.length;i++){
      const p=placements[i];position.set(p.x,p.y,p.z);scale.set(p.sx??1,p.sy??1,p.sz??1);e.set(0,p.rot||0,0);q.setFromEuler(e);matrix.compose(position,q,scale);mesh.setMatrixAt(i,matrix);
    }
    mesh.castShadow=shadows;mesh.receiveShadow=true;mesh.computeBoundingSphere();mesh.userData.model=name;result.push(mesh);
  });
  return result;
}
