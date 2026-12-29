// Camera-driven, render-only street population. Logical world positions are
// deterministic; only GPU instance slots recycle, so turns/reverse/photo mode
// cannot teleport a prop that remains visible. No gameplay colliders.
import * as THREE from './vendor/three.module.min.js';
import {modelTemplate} from './model-assets.js';
import {seededRandom} from './race-visuals.js';
import {applyProceduralSurface} from './procedural-surfaces.js';
import {corridorDistance,makeTerrainSampler} from './race-world.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mod=(n,m)=>((n%m)+m)%m;
const byte=v=>Math.round(clamp(v,0,1)*255);
const colorBytes=(c)=>{const h=c.getHex();return [h>>16&255,h>>8&255,h&255,255];};

// Merge the actual Blender primitives with a tiny PBR palette. Unlike
// material groups, these maps preserve distinct BRDF parameters in ONE
// indexed geometry / one material / one main-pass call per model kind.
export function batchModel(name,filter=()=>true,paint=null){
  const root=modelTemplate(name);if(!root)return null;
  const meshes=[],slots=new Map();
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh||!filter(o.material)||o.parent?.name.startsWith('Livery'))return;
    if(!slots.has(o.material))slots.set(o.material,slots.size);
    meshes.push(o);
  });
  if(!meshes.length)return null;
  const n=slots.size,base=new Uint8Array(n*4),mr=new Uint8Array(n*4),em=new Uint8Array(n*4),coat=new Uint8Array(n*4);
  const dynamic=[...slots.keys()].some(m=>m.userData.frfEmitter?.day<1);
  const emissiveScale=Math.max(1,...[...slots.keys()].map(m=>m.userData.frfEmitter?.peak||m.emissiveIntensity||0));
  for(const [m,i] of slots){
    const c=m.name==='Paint'&&paint!==null?new THREE.Color(paint):m.color;
    base.set(colorBytes(c),i*4);
    mr.set([255,byte(m.roughness),byte(m.metalness),255],i*4);
    const e=m.emissive.clone().multiplyScalar((m.userData.frfEmitter?.peak||m.emissiveIntensity)/emissiveScale);
    em.set([byte(e.r),byte(e.g),byte(e.b),255],i*4);
    coat.set([byte(m.clearcoat||0),byte(m.clearcoatRoughness||0),0,255],i*4);
  }
  const tex=(data,srgb=false)=>{
    const t=new THREE.DataTexture(data,n,1);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
    t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
  };
  const map=tex(base,true),rm=tex(mr),emissiveMap=tex(em);
  const options={name:'street-'+name,side:meshes.some(o=>o.material.side===THREE.DoubleSide)?THREE.DoubleSide:THREE.FrontSide,map,roughnessMap:rm,metalnessMap:rm,roughness:1,metalness:1,emissiveMap,emissive:0xffffff,emissiveIntensity:emissiveScale};
  // A mapped coat only on actual paint, not on the tires or glass.
  let material;
  if([...slots.keys()].some(m=>m.clearcoat>0)){
    const cm=tex(coat);
    material=new THREE.MeshPhysicalMaterial({...options,clearcoat:1,clearcoatMap:cm,clearcoatRoughness:1,clearcoatRoughnessMap:cm});
  }else material=new THREE.MeshStandardMaterial(options);
  if(dynamic){material.userData.frfEmitter={peak:emissiveScale,day:.08};material.emissiveIntensity=emissiveScale*.08;}
  const position=[],normal=[],uv=[],indices=[],wallMask=[];
  const detailWall=name==='hotel'&&meshes.some(o=>o.material.name==='Stone');
  const p=new THREE.Vector3(),v=new THREE.Vector3(),nm=new THREE.Matrix3();
  for(const o of meshes){
    const g=o.geometry,a=g.attributes.position,b=g.attributes.normal,offset=position.length/3;
    nm.getNormalMatrix(o.matrixWorld);
    const u=(slots.get(o.material)+.5)/n;
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);v.fromBufferAttribute(b,i).applyMatrix3(nm).normalize();
      position.push(p.x,p.y,p.z);normal.push(v.x,v.y,v.z);uv.push(u,.5);
      if(detailWall)wallMask.push(o.material.name==='Stone'?1:o.material.name==='DecoAccent'?.48:0);
    }
    for(const i of g.index.array)indices.push(offset+i);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
  if(detailWall){geometry.setAttribute('frfSurfaceMask',new THREE.Float32BufferAttribute(wallMask,1));applyProceduralSurface(material,'wall',{mask:true});}
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return {geometry,material};
}

function placement(samples,tangents,length,s,lateral){
  const f=mod(s,length)/length*samples.length,i=Math.floor(f),j=(i+1)%samples.length,t=f-i;
  const p=samples[i].clone().lerp(samples[j],t),tan=tangents[i].clone().lerp(tangents[j],t).normalize();
  return {x:p.x-tan.z*lateral,y:0,z:p.z+tan.x*lateral,rot:Math.atan2(tan.x,tan.z)};
}
export function streetPlacements(samples,tangents,length,wall,theme,blockers=[]){
  const random=seededRandom(9127+Array.from(theme).reduce((n,c)=>n+c.charCodeAt(0),0));
  const data={palm:[],streetlight:[],sedan:[],hatch:[],hotel:[]};
  const terrain=makeTerrainSampler(samples,theme,wall);
  // Keep natural biomes intact: palms and Art Deco frontage belong in warm
  // coastal/urban routes, not glacier or forest tracks.
  const warm=['coast','city','harbor'].includes(theme);
  const step=(gap,callback)=>{
    const count=Math.max(1,Math.floor(length/gap));for(let i=0;i<count;i++)for(const side of [-1,1])callback(i*length/count,side,i);
  };
  const add=(kind,s,side,offset,clear,extra={})=>{
    const p=placement(samples,tangents,length,s,side*(wall+offset));
    if(corridorDistance(samples,p.x,p.z)<wall+clear)return;
    const radius=kind==='hotel'?5.5:kind==='palm'?2:kind==='streetlight'?1:2.6;
    if(blockers.some(b=>(!b.only||b.only===kind)&&Math.hypot(p.x-b.x,p.z-b.z)<b.radius+radius))return;
    // Avoid crowded intersections/hairpins: no two props of this type
    // occupy the same physical space even on separate track segments.
    const list=data[kind];if(list.some(o=>Math.hypot(p.x-o.x,p.z-o.z)<(kind==='hotel'?10:kind==='palm'?3.7:kind==='streetlight'?3.4:4.9)))return;
    p.y=terrain.heightAt(p.x,p.z);
    list.push({...p,...extra,rot:p.rot+(extra.rot||0)});
  };
  step(6.5,(s,side)=>add('streetlight',s,side,3.5,2,{rot:side*Math.PI/2,sx:.91,sy:.91,sz:.91}));
  step(5.7,(s,side,i)=>{
    const kind=(i+(side>0?1:0))%2?'sedan':'hatch';
    add(kind,s+2,side,8.3,6,{rot:side>0?Math.PI:0,sx:.94,sy:.94,sz:.94});
  });
  if(warm){
    step(5.7,(s,side)=>{const height=.78+random()*.57,spread=.80+random()*.25;
      add('palm',s+3,side,14.2,10,{rot:random()*Math.PI*2,rx:(random()-.5)*.26,rz:(random()-.5)*.26,sx:spread,sy:height,sz:spread});
    });
    if(theme!=='harbor')step(33,(s,side)=>add('hotel',s+11,side,23,17,{rot:side*Math.PI/2,sx:.62,sy:.65,sz:.58}));
  }
  // Prevent parked vehicles of different body types intersecting at hairpins.
  data.hatch=data.hatch.filter(p=>!data.sedan.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<4.9));
  return data;
}

export class StreetPool {
  constructor(assets,items,group,name){
    this.items=items;this.meshes=assets.map(({geometry,material})=>{
      const m=new THREE.InstancedMesh(geometry,material,items.length);
      m.name='stream-'+name;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count=0;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;group.add(m);return m;
    });
    this.slots=new Int32Array(items.length);this.reverse=new Int32Array(items.length).fill(-1);
    this.active=0;this.recycled=0;this.retired=0;
    this.matrices=items.map(p=>new THREE.Matrix4().compose(new THREE.Vector3(p.x,p.y,p.z),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx||0,p.rot,p.rz||0,'YXZ')),new THREE.Vector3(p.sx||1,p.sy||1,p.sz||1)));
    this.keep=new Uint8Array(items.length);
  }
  write(slot,id){for(const mesh of this.meshes)mesh.setMatrixAt(slot,this.matrices[id]);this.slots[slot]=id;this.reverse[id]=slot;}
  update(position,direction,far,level=0){
    // Camera-space near-plane test with a generous rear margin. The fog
    // distance test includes margin, so recycling happens outside view.
    const margin=level===2?30:46,limit=(far+margin)**2;let changed=false;
    for(let i=0;i<this.items.length;i++){
      const p=this.items[i],dx=p.x-position.x,dy=2-position.y,dz=p.z-position.z;
      this.keep[i]=dx*dx+dy*dy+dz*dz<=limit && dx*direction.x+dy*direction.y+dz*direction.z>=-margin?1:0;
    }
    for(let slot=this.active-1;slot>=0;slot--){
      const id=this.slots[slot];if(this.keep[id])continue;
      this.reverse[id]=-1;this.active--;this.retired++;changed=true;
      if(slot!==this.active)this.write(slot,this.slots[this.active]);
    }
    for(let i=0;i<this.items.length;i++)if(this.keep[i]&&this.reverse[i]<0){
      if(this.retired>0){this.retired--;this.recycled++;}
      this.write(this.active++,i);changed=true;
    }
    if(changed)for(const mesh of this.meshes){mesh.count=this.active;mesh.instanceMatrix.needsUpdate=true;}
  }
}

export function streetBlockers(samples,tangents,world){
  const p=samples[0],t=tangents[0],result=[{x:p.x+t.z*26,z:p.z-t.x*26,radius:15}];
  // Preserve existing district/resort buildings; don't add frontage through
  // their footprint. One primitive per model carries the same instance matrices.
  for(const [name,width,depth] of [['hotel',12.24,11.38],['hotel-tower',10.24,10.38]]){
    const m=world?.group.children.find(o=>o.userData.model===name);if(!m)continue;
    const matrix=new THREE.Matrix4(),pos=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3();
    for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);matrix.decompose(pos,q,scale);result.push({x:pos.x,z:pos.z,radius:.5*Math.hypot(width*scale.x,depth*scale.z),only:'hotel'});}
  }
  return result;
}
export function createStreet(samples,tangents,length,wall,theme,world=null){
  const group=new THREE.Group();group.name='frf-streamed-street';
  const data=streetPlacements(samples,tangents,length,wall,theme,streetBlockers(samples,tangents,world)),pools={};
  for(const [name,items] of Object.entries(data)){
    if(!items.length)continue;
    const assets=name==='hotel'?[batchModel(name,m=>m.name!=='WindowGlass'),batchModel(name,m=>m.name==='WindowGlass')]:
      [batchModel(name,()=>true,name==='sedan'?0x335b89:name==='hatch'?0xaa4c35:null)];
    if(assets.some(a=>!a))continue;
    pools[name]=new StreetPool(assets,items,group,name);
  }
  const previous=new THREE.Vector3(Infinity,Infinity,Infinity),lastDirection=new THREE.Vector3(),dir=new THREE.Vector3();
  let lastFar=-1,lastQuality=-1;
  return {group,pools,setShadowQuality(level){
    for(const [name,p] of Object.entries(pools))for(let i=0;i<p.meshes.length;i++){
      p.meshes[i].castShadow=(name!=='hotel'||i===0)&&(level===0||level===1&&(name==='palm'||name==='streetlight'||name==='hotel'));
    }
  },update(camera,far,level=0,force=false){
    camera.getWorldDirection(dir);
    if(!force&&far===lastFar&&level===lastQuality&&previous.distanceToSquared(camera.position)<9&&lastDirection.dot(dir)>.997)return;
    previous.copy(camera.position);lastDirection.copy(dir);lastFar=far;lastQuality=level;
    for(const pool of Object.values(pools))pool.update(camera.position,dir,far,level);
  },stats(){
    const total={},active={};let batches=0,recycled=0;
    for(const [name,p] of Object.entries(pools)){total[name]=p.items.length;active[name]=p.active;batches+=p.meshes.length;recycled+=p.recycled;}
    // Each original hotel contains 80 separate window panes + lobby entry.
    total.windows=(total.hotel||0)*80;active.windows=(active.hotel||0)*80;
    return {total,active,batches,recycled};
  }};
}
