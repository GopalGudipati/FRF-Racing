// FRF Race: original, deterministic, render-only worlds.
// The collision track remains the original 2D spline. Terrain is strictly
// outside a generously padded road corridor and never enters physics.
import * as THREE from './vendor/three.module.min.js';
import { staticModelInstances, modelTemplate } from './model-assets.js';
import { seededRandom, roadTexture, facadeTexture, surfaceMaterial } from './race-visuals.js';
import {applyProceduralSurface,surfaceAnisotropy} from './procedural-surfaces.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
export const WORLD_THEMES={
  coast:{height:30,soil:0x8a8e62,green:0x365e43,high:0x7a8578,trees:'palm',count:110},
  canyon:{height:73,soil:0xb98953,green:0x92572d,high:0xb97b4a,trees:'scrub',count:85},
  forest:{height:48,soil:0x506445,green:0x21452e,high:0x788574,trees:'pine',count:240},
  ice:{height:82,soil:0xa5b7c2,green:0xdce9ed,high:0xf2f8fa,trees:'ice',count:90},
  harbor:{height:0,soil:0x66727a,green:0x46515a,high:0x66727a,trees:'none',count:0},
  city:{height:0,soil:0x4d535a,green:0x555e68,high:0x4d535a,trees:'none',count:0},
};
export function corridorDistance(samples,x,z){
  let d2=Infinity;
  // Continuous segment distance, including the closing segment.
  for(let i=0;i<samples.length;i++){
    const a=samples[i],b=samples[(i+1)%samples.length];
    const dx=b.x-a.x,dz=b.z-a.z;
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const ex=x-a.x-t*dx,ez=z-a.z-t*dz;d2=Math.min(d2,ex*ex+ez*ez);
  }
  return Math.sqrt(d2);
}
function hash(x,z){
  let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)|0;
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,z){
  const ix=Math.floor(x),iz=Math.floor(z),fx=smooth(0,1,x-ix),fz=smooth(0,1,z-iz);
  return mix(mix(hash(ix,iz),hash(ix+1,iz),fx),mix(hash(ix,iz+1),hash(ix+1,iz+1),fx),fz);
}
function fbm(x,z){return .58*noise(x,z)+.27*noise(x*2.13+7,z*2.13-3)+.15*noise(x*4.17-5,z*4.17+11);}
export function makeTerrainSampler(samples,theme,wall=19){
  const cfg=WORLD_THEMES[theme]||WORLD_THEMES.coast;
  const east=Math.max(...samples.map(p=>p.x))+45;
  const heightAt=(x,z,d=corridorDistance(samples,x,z))=>{
    // Even a 5m terrain quad touching the playable corridor stays below
    // the original flat ground; no hidden collision, no raised road.
    const edge=smooth(wall+12,wall+56,d);
    if(!cfg.height) return -.022;
    let hills=fbm(x*.017,z*.017);
    if(theme==='canyon') hills=Math.pow(hills,1.3)+.24*Math.abs(Math.sin(x*.031+z*.018));
    if(theme==='ice') hills=Math.pow(hills,1.65)+.32*Math.abs(Math.sin(x*.027-z*.019));
    if(theme==='coast') hills*=1-smooth(east-30,east+2,x);
    return -.022+edge*cfg.height*hills;
  };
  return {heightAt,east,cfg};
}
export function terrainGeometry(samples,theme,wall=19,span=640,divisions=128){
  const sampler=makeTerrainSampler(samples,theme,wall), cfg=sampler.cfg;
  const g=new THREE.PlaneGeometry(span,span,divisions,divisions);g.rotateX(-Math.PI/2);
  const pos=g.attributes.position,colors=new Float32Array(pos.count*3);
  const soil=new THREE.Color(cfg.soil), vegetation=new THREE.Color(cfg.green), high=new THREE.Color(cfg.high),c=new THREE.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),d=corridorDistance(samples,x,z);
    const y=sampler.heightAt(x,z,d);
    pos.setY(i,y);
    const variegation=fbm(x*.065,z*.065);
    c.copy(soil).lerp(vegetation,smooth(.22,.72,variegation));
    if(theme==='canyon')c.lerp(high,.18+.34*(.5+.5*Math.sin(y*.65+noise(x*.035,z*.035)*2.8)));
    else c.lerp(high,smooth(cfg.height*.39,cfg.height*.74,y));
    c.multiplyScalar(.80+.33*noise(x*.12+8,z*.12-3));
    c.toArray(colors,i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}

// Extra transverse vertices produce worn racing lanes, darker rubber traces,
// broad resurfaced patches and natural shoulder variation, not a flat ribbon.
export function pavedRibbonGeometry(samples,tangents,halfWidth,length,across=24,y=.031){
  const pos=[],uv=[],colors=[],index=[];
  for(let i=0;i<=samples.length;i++){
    const k=i%samples.length, p=samples[k],t=tangents[k],s=i/samples.length*length;
    for(let j=0;j<=across;j++){
      const v=j/across*2-1,l=v*halfWidth;
      const wx=p.x-t.z*l,wz=p.z+t.x*l;
      pos.push(wx,y,wz);
      uv.push((l+halfWidth)/2.5,s/2.5);
      const lane=Math.exp(-Math.pow((Math.abs(v)-.43)/.22,2));
      const rubber=Math.exp(-Math.pow((Math.abs(v)-.72)/.075,2));
      // Nonperiodic world-space repair color is still continuous at the lap seam.
      const repair=.09*(noise(wx*.09,wz*.09)-.5)+.05*(noise(wx*.27,wz*.27)-.5);
      const shade=clamp(.91-.22*lane-.12*rubber+repair+.035*Math.cos(v*32),.48,1);
      colors.push(shade,shade*.985,shade*.97);
      if(i<samples.length&&j<across){
        const a=i*(across+1)+j,b=a+across+1;index.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

function instances(geo,mat,items,shadows=false){
  if(!items.length){geo.dispose();mat.dispose();return null;}
  const m=new THREE.InstancedMesh(geo,mat,items.length);
  const p=new THREE.Vector3(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),matrix=new THREE.Matrix4(),color=new THREE.Color();
  for(let i=0;i<items.length;i++){
    const a=items[i];
    p.set(a.x,a.y,a.z);e.set(a.rx||0,a.rot||0,a.rz||0);q.setFromEuler(e);
    s.set(a.sx,a.sy,a.sz);matrix.compose(p,q,s);m.setMatrixAt(i,matrix);
    if(a.color!==undefined)m.setColorAt(i,color.set(a.color));
  }
  m.castShadow=shadows;m.receiveShadow=true;m.computeBoundingSphere();return m;
}
function add(group,mesh){if(mesh)group.add(mesh);}
function makePlants(group,samples,sampler,theme,rand){
  const cfg=sampler.cfg;if(!cfg.count)return;
  const trunks=[],crowns=[],rocks=[],palms=[];
  for(let i=0,attempt=0;i<cfg.count&&attempt<cfg.count*14;attempt++){
    const x=(rand()-.5)*400,z=(rand()-.5)*400,d=corridorDistance(samples,x,z);
    if(d<27||d>160||theme==='coast'&&x>sampler.east-9)continue;
    // Planting belt near track, more density where the player sees parallax.
    if(d>72&&rand()>.34)continue;
    const y=sampler.heightAt(x,z,d),s=.72+rand()*1.1,rot=rand()*Math.PI*2;++i;
    if(cfg.trees==='scrub'||cfg.trees==='ice'){
      rocks.push({x,y:y+s*.54,z,sx:s*(2+rand()*2),sy:s*(1+rand()),sz:s*(1.3+rand()*2),rot,color:cfg.trees==='ice'?(i%3?0x9fb2bc:0xdce9ef):(i%3?0xa37347:0x805331)});
      if(cfg.trees==='scrub'&&i%3===0)crowns.push({x,y:y+.6*s,z,sx:s*1.2,sy:s*.65,sz:s*1.2,rot,color:0x667247});
    }else if(cfg.trees==='pine'){
      trunks.push({x,y:y+2.4*s,z,sx:s*.22,sy:s*4.8,sz:s*.22,rot,color:0x614b39});
      for(let layer=0;layer<3;layer++){
        const w=s*(2.2-layer*.4);
        crowns.push({x,y:y+s*(2.45+layer*1.55),z,sx:w,sy:s*(3.2-layer*.35),sz:w,rot:rot+layer*.31,color:[0x244d36,0x2c6040,0x40704b][(i+layer)%3]});
      }
    }else{
      if(modelTemplate('palm')){palms.push({x,y,z,sx:s,sy:s,sz:s,rot});continue;}
      // Bent palm trunks and individual slender fronds in two instanced draw calls.
      trunks.push({x,y:y+2.5*s,z,sx:s*.17,sy:s*5.2,sz:s*.17,rot,rz:.08*Math.sin(rot),color:0x897457});
      for(let j=0;j<7;j++){
        const a=rot+j*2*Math.PI/7;
        crowns.push({x:x+Math.cos(a)*s*.94,y:y+s*(5.15-.12*(j%2)),z:z+Math.sin(a)*s*.94,sx:s*1.70,sy:s*.19,sz:s*.40,rot:-a,rz:-.24,color:j%2?0x477953:0x668b42});
      }
    }
  }
  // Retain the same deterministic vegetation ordering at each quality tier.
  // Terrain, buildings and barriers never disappear when the GPU is slow.
  const plantMeshes=[
    instances(new THREE.CylinderGeometry(.75,1,1,7),surfaceMaterial('bark',{color:0xffffff}),trunks,true),
    instances(cfg.trees==='pine'?new THREE.ConeGeometry(1,1,9,2):new THREE.IcosahedronGeometry(1,0),surfaceMaterial('foliage',{color:0xffffff}),crowns,true),
    instances(new THREE.DodecahedronGeometry(1,1),surfaceMaterial(cfg.trees==='ice'?'ice':'rock',{color:0xffffff}),rocks,true),
  ];
  for(const m of [...plantMeshes,...staticModelInstances('palm',palms,true)])if(m){m.userData.worldPopulation=m.count;add(group,m);}

}
function makeDistrict(group,samples,sampler,theme,rand){
  const blocks=[],roofs=[],containers=[],craneBeams=[];
  // Ordered blocks feel like an actual district, not scattered boxes.
  for(let z=-196;z<=196;z+=28)for(let x=-196;x<=196;x+=28){
    const bx=x+(rand()-.5)*4,bz=z+(rand()-.5)*4;
    if(corridorDistance(samples,bx,bz)<39||rand()<.24)continue;
    if(theme==='city'){
      const w=12+rand()*9,d=12+rand()*9,h=16+Math.pow(rand(),1.4)*64;
      blocks.push({x:bx,y:h/2,z:bz,sx:w,sy:h,sz:d,rot:0,color:[0x8492a0,0x52728a,0x9c8f82,0x617c86][Math.floor(rand()*4)]});
      roofs.push({x:bx,y:h+.6,z:bz,sx:w*.78,sy:1.2,sz:d*.78,color:0x364653});
    }else{
      if(bx>sampler.east-12)continue;
      if(rand()<.28){
        blocks.push({x:bx,y:4,z:bz,sx:18,sy:8,sz:19,color:0x89939b});
        roofs.push({x:bx,y:8.35,z:bz,sx:19,sy:.7,sz:20,color:0x394b5a});
      }else for(let j=0;j<3;j++)for(let k=0;k<2;k++){
        const h=1+Math.floor(rand()*3);
        for(let level=0;level<h;level++)containers.push({x:bx+(j-1)*5.2,y:1.4+level*2.8,z:bz+(k-.5)*11,sx:4.7,sy:2.7,sz:10.1,color:[0xb55c44,0x426b7c,0x9ca7a9,0xbba66c][Math.floor(rand()*4)]});
      }
    }
  }
  if(theme==='city'&&modelTemplate('hotel')&&modelTemplate('hotel-tower')){
    for(const [i,name] of ['hotel','hotel-tower'].entries()){
      const placements=blocks.filter((_,j)=>j%2===i).map(b=>({x:b.x,y:0,z:b.z,rot:0,sx:b.sx/(i?10.24:12.24),sy:b.sy/(i?22.20:17.76),sz:b.sz/(i?10.38:11.38)}));
      group.add(...staticModelInstances(name,placements,true));
    }
  }else{
    const facade=facadeTexture();facade.anisotropy=surfaceAnisotropy();
    if(blocks.length)add(group,instances(new THREE.BoxGeometry(1,1,1),applyProceduralSurface(surfaceMaterial('facade',{color:0xffffff,map:facade}),'wall',{scale:.45}),blocks,true));
    else facade.dispose();
    add(group,instances(new THREE.BoxGeometry(1,1,1),surfaceMaterial('warehouseRoof',{color:0xffffff}),roofs,true));
  }
  if(theme==='harbor'){
    const tex=roadTexture(879,128);tex.repeat.set(12,1);
    add(group,instances(new THREE.BoxGeometry(1,1,1),surfaceMaterial('container',{color:0xffffff,map:tex}),containers,true));
    if(!containers.length)tex.dispose();
    const east=sampler.east-5;
    for(const z of [-110,0,110]){
      if(corridorDistance(samples,east,z)<36)continue;
      for(const x of [east-5,east+5])craneBeams.push({x,y:16,z,sx:1.4,sy:32,sz:1.5,color:0xe2af47});
      craneBeams.push({x:east+5,y:32,z,sx:29,sy:1.6,sz:1.6,color:0xe2af47});
      craneBeams.push({x:east+18,y:21,z,sx:.14,sy:20,sz:.14,color:0x303a42});
    }
    add(group,instances(new THREE.BoxGeometry(1,1,1),surfaceMaterial('paintedCrane',{color:0xffffff}),craneBeams,true));
  }
}
export function buildWorld(samples,theme,wall=19){
  const group=new THREE.Group();group.name='frf-world';
  if(!WORLD_THEMES[theme])return {group,terrain:null,water:null,theme:'custom'};
  const sampler=makeTerrainSampler(samples,theme,wall);
  const rand=seededRandom(4231+Array.from(theme).reduce((a,c)=>a+c.charCodeAt(0),0));
  let terrain=null,water=null;
  if(sampler.cfg.height){
    const tex=roadTexture(794,128);tex.repeat.set(105,105);
    terrain=new THREE.Mesh(terrainGeometry(samples,theme,wall),surfaceMaterial('terrain',{color:0xffffff,vertexColors:true,map:tex,bumpMap:tex,bumpScale:.16}));
    terrain.receiveShadow=true;group.add(terrain);
    makePlants(group,samples,sampler,theme,rand);
    if(theme==='coast'&&modelTemplate('hotel')){
      const places=[];for(let z=-150;z<=150;z+=30){const x=sampler.east-19,d=corridorDistance(samples,x,z);if(d>40)places.push({x,y:sampler.heightAt(x,z,d),z,rot:-Math.PI/2,sx:.9,sy:.85,sz:.9});}
      group.add(...staticModelInstances('hotel',places,true));
    }
  }else makeDistrict(group,samples,sampler,theme,rand);
  if(theme==='coast'||theme==='harbor'){
    const width=700-sampler.east;
    const tex=roadTexture(5292,128);tex.repeat.set(width/9,130);
    // Water exists beyond the maximum track x plus 45 metres. Its surface is
    // deliberately above the flat floor but never intersects the race.
    water=new THREE.Mesh(new THREE.PlaneGeometry(width,700),surfaceMaterial('water',{color:theme==='coast'?0x207a91:0x31576e,map:tex,bumpMap:tex,bumpScale:.13}));
    water.rotation.x=-Math.PI/2;water.position.set(sampler.east+width/2,.045,0);group.add(water);
  }
  return {group,terrain,water,theme};
}

export function applyWorldQuality(world,level){
  if(!world)return;
  const ratio=level===0?1:level===1?.74:.48;
  for(const m of world.group.children)if(m.userData.worldPopulation!==undefined){
    m.count=Math.floor(m.userData.worldPopulation*ratio);
    m.castShadow=level!==2;
  }
}
