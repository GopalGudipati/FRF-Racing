// FRF original procedural render assets. No downloads or licensed car designs.
import * as THREE from './vendor/three.module.min.js';
import {configureEmitter} from './race-bloom.js';

// Calibrated material families: all physical meshes are lit PBR. Repeated
// instances of the same substance intentionally share one material.
export const SURFACE_PROFILES = Object.freeze(Object.fromEntries(Object.entries({
  paint:{metalness:.55,roughness:.18,clearcoat:1,clearcoatRoughness:.075,envMapIntensity:1.3},
  glass:{color:0x172737,metalness:0,roughness:.095,envMapIntensity:1.25},
  rubber:{color:0x15161a,metalness:0,roughness:.94,envMapIntensity:.16},
  trim:{color:0x20232b,metalness:0,roughness:.49},
  alloy:{color:0xa9b3be,metalness:1,roughness:.23},
  wheelFace:{vertexColors:true,metalness:1,roughness:.255},
  livery:{metalness:0,roughness:.32},
  headlight:{color:0xfff6c9,metalness:0,roughness:.13,emissive:0xfff6c9,emissiveIntensity:.7},
  taillight:{color:0xff2233,metalness:0,roughness:.165,emissive:0xff2233,emissiveIntensity:1},
  ground:{metalness:0,roughness:.98,envMapIntensity:.12},
  asphalt:{metalness:0,roughness:.87,envMapIntensity:.22},
  apron:{metalness:0,roughness:.95,envMapIntensity:.14},
  edgePaint:{metalness:0,roughness:.68,envMapIntensity:.14},
  curb:{metalness:0,roughness:.81},
  lanePaint:{metalness:0,roughness:.71},
  barrier:{metalness:0,roughness:.76},
  startLine:{metalness:0,roughness:.69},
  gantry:{metalness:0,roughness:.54},
  gantryBeam:{metalness:0,roughness:.57},
  gatePole:{metalness:1,roughness:.385},
  gateGlass:{metalness:0,roughness:.22},
  ramp:{metalness:0,roughness:.64},
  trafficCone:{metalness:0,roughness:.61},
  lampPole:{metalness:1,roughness:.37},
  lampLens:{metalness:0,roughness:.205},
  concrete:{metalness:0,roughness:.89},
  roof:{metalness:0,roughness:.79},
  support:{metalness:1,roughness:.42},
  terrain:{metalness:0,roughness:.99,envMapIntensity:.18},
  bark:{metalness:0,roughness:.96,envMapIntensity:.18},
  foliage:{metalness:0,roughness:.73,envMapIntensity:.18},
  rock:{metalness:0,roughness:.92,envMapIntensity:.18},
  ice:{metalness:0,roughness:.35,envMapIntensity:.65},
  facade:{metalness:0,roughness:.90,envMapIntensity:.22},
  warehouseRoof:{metalness:0,roughness:.82,envMapIntensity:.18},
  container:{metalness:0,roughness:.62,envMapIntensity:.4},
  paintedCrane:{metalness:0,roughness:.53,envMapIntensity:.4},
  water:{metalness:0,roughness:.19,envMapIntensity:1},
  editorRoad:{metalness:0,roughness:.86},
  editorMarker:{metalness:0,roughness:.47},
  pickupPad:{metalness:0,roughness:.34},
  pickupGem:{metalness:0,roughness:.12},
}).map(([name,options])=>[name,Object.freeze(options)])));

export function surfaceMaterial(role,options={}) {
  const profile=SURFACE_PROFILES[role];
  if(!profile)throw Error('Unknown PBR surface: '+role);
  const Material=profile.clearcoat!==undefined?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial;
  const material=new Material({name:role,...profile,...options});
  material.userData.surface=role;
  return configureEmitter(material);
}

// Calibrated material families: all physical meshes are lit PBR. Repeated
// instances of the same substance intentionally share one material.
export const SURFACE_PROFILES = Object.freeze(Object.fromEntries(Object.entries({
  paint:{metalness:.55,roughness:.18,clearcoat:1,clearcoatRoughness:.075,envMapIntensity:1.3},
  glass:{color:0x172737,metalness:0,roughness:.095,envMapIntensity:1.25},
  rubber:{color:0x15161a,metalness:0,roughness:.94,envMapIntensity:.16},
  trim:{color:0x20232b,metalness:0,roughness:.49},
  alloy:{color:0xa9b3be,metalness:1,roughness:.23},
  wheelFace:{vertexColors:true,metalness:1,roughness:.255},
  livery:{metalness:0,roughness:.32},
  headlight:{color:0xfff6c9,metalness:0,roughness:.13,emissive:0xfff6c9,emissiveIntensity:.7},
  taillight:{color:0xff2233,metalness:0,roughness:.165,emissive:0xff2233,emissiveIntensity:1},
  ground:{metalness:0,roughness:.98,envMapIntensity:.12},
  asphalt:{metalness:0,roughness:.87,envMapIntensity:.22},
  apron:{metalness:0,roughness:.95,envMapIntensity:.14},
  edgePaint:{metalness:0,roughness:.68,envMapIntensity:.14},
  curb:{metalness:0,roughness:.81},
  lanePaint:{metalness:0,roughness:.71},
  barrier:{metalness:0,roughness:.76},
  startLine:{metalness:0,roughness:.69},
  gantry:{metalness:0,roughness:.54},
  gantryBeam:{metalness:0,roughness:.57},
  gatePole:{metalness:1,roughness:.385},
  gateGlass:{metalness:0,roughness:.22},
  ramp:{metalness:0,roughness:.64},
  trafficCone:{metalness:0,roughness:.61},
  lampPole:{metalness:1,roughness:.37},
  lampLens:{metalness:0,roughness:.205},
  concrete:{metalness:0,roughness:.89},
  roof:{metalness:0,roughness:.79},
  support:{metalness:1,roughness:.42},
  terrain:{metalness:0,roughness:.99,envMapIntensity:.18},
  bark:{metalness:0,roughness:.96,envMapIntensity:.18},
  foliage:{metalness:0,roughness:.73,envMapIntensity:.18},
  rock:{metalness:0,roughness:.92,envMapIntensity:.18},
  ice:{metalness:0,roughness:.35,envMapIntensity:.65},
  facade:{metalness:0,roughness:.90,envMapIntensity:.22},
  warehouseRoof:{metalness:0,roughness:.82,envMapIntensity:.18},
  container:{metalness:0,roughness:.62,envMapIntensity:.4},
  paintedCrane:{metalness:0,roughness:.53,envMapIntensity:.4},
  water:{metalness:0,roughness:.19,envMapIntensity:1},
  editorRoad:{metalness:0,roughness:.86},
  editorMarker:{metalness:0,roughness:.47},
  pickupPad:{metalness:0,roughness:.34},
  pickupGem:{metalness:0,roughness:.12},
}).map(([name,options])=>[name,Object.freeze(options)])));

export function surfaceMaterial(role,options={}) {
  const profile=SURFACE_PROFILES[role];
  if(!profile)throw Error('Unknown PBR surface: '+role);
  const Material=profile.clearcoat!==undefined?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial;
  const material=new Material({name:role,...profile,...options});
  material.userData.surface=role;
  return material;
}

export const SPORT_SECTIONS = [
  [-2.28, .73, .36, .68], [-2.16, .96, .24, .79], [-1.58, 1.03, .22, .88],
  [-.75, .98, .23, .85], [.25, .94, .23, .78], [1.28, 1.02, .21, .83],
  [2.03, .94, .22, .74], [2.45, .70, .27, .58], [2.56, .52, .34, .49],
];
export const MUSCLE_SECTIONS = [
  [-2.46,.72,.35,.71],[-2.30,1.03,.25,.85],[-1.50,1.10,.23,.98],
  [-.55,1.04,.23,.94],[.30,1.03,.23,.88],[1.45,1.10,.23,.93],
  [2.36,1.02,.26,.84],[2.53,.78,.34,.69],
];
export const SPORT_CABIN = [[-1.65,.54,.65,.73],[-1.13,.77,.68,1.05],[-.57,.73,.71,1.33],[.24,.67,.71,1.31],[.83,.77,.68,.83]];
export const MUSCLE_CABIN = [[-1.92,.68,.80,.88],[-1.55,.81,.80,1.18],[-1.10,.77,.82,1.45],[-.15,.76,.80,1.43],[.46,.84,.78,.89]];

// Section-based curved shell. Closed caps and coherent outward winding.
// Vertices run clockwise from the roof when viewed along +Z.
export function loftGeometry(sections, sides = 16) {
  const pos = [], indices = [];
  for (const [z, width, bottom, top] of sections) {
    for (let i=0; i<sides; i++) {
      const a = i * Math.PI * 2 / sides;
      const sn = Math.sin(a), cs = Math.cos(a);
      pos.push(width * Math.sign(sn) * Math.pow(Math.abs(sn), .58),
        (top+bottom)/2 + (top-bottom)/2 * Math.sign(cs) * Math.pow(Math.abs(cs), .72), z);
    }
  }
  for (let j=0; j<sections.length-1; j++) for (let i=0; i<sides; i++) {
    const a=j*sides+i, b=j*sides+(i+1)%sides;
    indices.push(a,a+sides,b, b,a+sides,b+sides);
  }
  for (const j of [0, sections.length-1]) {
    const [z,,bottom,top] = sections[j], c=pos.length/3;
    pos.push(0,(bottom+top)/2,z);
    for(let i=0;i<sides;i++) {
      const a=j*sides+i,b=j*sides+(i+1)%sides;
      if(j===0) indices.push(c,a,b); else indices.push(c,b,a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(indices); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

// Decals follow each section's roof instead of hovering over the curved shell.
export function roofStripeGeometry(sections, center, width, across=1) {
  const pos=[], index=[];
  for (const [z,w,b,t] of sections) for(let j=0;j<=across;j++){
    const x=center-width/2+width*j/across;
    const sin=Math.min(1,Math.pow(Math.abs(x)/w,1/.58));
    const y=(t+b)/2+(t-b)/2*Math.pow(Math.sqrt(1-sin*sin),.72)+.012;
    pos.push(x,y,z);
  }
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<across;j++){
    const a=i*(across+1)+j,b=a+across+1;
    index.push(a,b,a+1,a+1,b,b+1);
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(index);g.computeVertexNormals();return g;
}

export function seededRandom(seed) {
  let s=seed>>>0; return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296;};
}
export function roadTexture(seed=8172, size=256) {
  const random=seededRandom(seed), data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const coarse=Math.sin(x*2*Math.PI/size*4)*Math.sin(y*2*Math.PI/size*5);
    const v=Math.round(178+coarse*12+random()*44-(random()<.035?55:0));
    data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
  }
  const t=new THREE.DataTexture(data,size,size); t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
}

export function weatherSurface(weather) {
  return weather==='rain' ? {roughness:.28,metalness:0,envMapIntensity:.75}
    : {...SURFACE_PROFILES.asphalt};
}

// Original panorama: horizon haze, sun disc, broad highlight and layered
// periodic cloud bands. Generated once per atmosphere, not per frame.
export function proceduralSunDirection(mood){
  const elevation=mood==='dusk'||mood==='sunset'?.15:mood==='night'?.30:mood==='rain'||mood==='cloudy'?.40:.32;
  return [Math.cos(elevation)*Math.cos(.46),Math.sin(elevation),Math.cos(elevation)*Math.sin(.46)];
}
export function panoramaTexture(skyHex, sunHex, weather, width=512, height=256) {
  const base=new THREE.Color(skyHex), sun=new THREE.Color(sunHex);
  const zen=base.clone().multiplyScalar(weather==='night'?.28:.45);
  const horizon=base.clone().lerp(new THREE.Color(weather==='night'?0x293653:0xe4d2b5),.29);
  const data=new Uint8Array(width*height*4);
  const [sx,sy,sz]=proceduralSunDirection(weather);
  const ground=new THREE.Color(0x292d31), c=new THREE.Color(),cloudColor=new THREE.Color(weather==='night'?0x7385ae:0xf5e7d6);
  for(let y=0;y<height;y++){
    const el=((y+.5)/height-.5)*Math.PI, h=Math.sin(el), co=Math.cos(el);
    for(let x=0;x<width;x++){
      const az=((x+.5)/width-.5)*Math.PI*2, dx=co*Math.cos(az),dz=co*Math.sin(az);
      c.copy(horizon).lerp(zen,Math.pow(Math.max(0,h),.65));
      if(h<0) c.copy(horizon).lerp(ground,Math.min(1,-h*1.9));
      const dot=dx*sx+h*sy+dz*sz;
      const glow=Math.pow(Math.max(0,dot),16)*(weather==='rain'?.10:weather==='night'?.12:.42);
      const disc=Math.pow(Math.max(0,dot),1900)*(weather==='rain'?.1:.95);
      c.lerp(sun,glow).lerp(sun,disc);
      const shape=Math.sin(az*5+el*17)+.52*Math.sin(az*11-el*21)+.30*Math.sin(az*19+el*34);
      const cloud=Math.max(0,Math.min(1,(shape-.65)*.60))*Math.max(0,1-Math.abs(h-.30)*3.4);
      c.lerp(cloudColor,cloud*(weather==='rain'?.70:weather==='night'?.12:.36));
      const i=(y*width+x)*4;
      data[i]=Math.round(Math.min(1,c.r)*255);data[i+1]=Math.round(Math.min(1,c.g)*255);data[i+2]=Math.round(Math.min(1,c.b)*255);data[i+3]=255;
    }
  }
  const t=new THREE.DataTexture(data,width,height);
  t.mapping=THREE.EquirectangularReflectionMapping;t.magFilter=t.minFilter=THREE.LinearFilter;
  t.needsUpdate=true;return t;
}

// Single spinning wheel face including six forged spokes. Color is per vertex,
// avoiding four or more draw calls for every wheel in a full grid.
export function wheelFaceGeometry(side) {
  const positions=[], normals=[], colors=[];
  const dark=new THREE.Color(0x252d39), metal=new THREE.Color(0xb0bdca);
  const append=(source,color)=>{
    const geo=source.index?source.toNonIndexed():source;
    for(const v of geo.attributes.position.array)positions.push(v);
    for(const v of geo.attributes.normal.array)normals.push(v);
    for(let i=0;i<geo.attributes.position.count;i++)colors.push(color.r,color.g,color.b);
    if(geo!==source)geo.dispose();source.dispose();
  };
  append(new THREE.CylinderGeometry(.287,.287,.022,24).rotateZ(Math.PI/2).translate(side*.166,0,0),dark);
  append(new THREE.CylinderGeometry(.081,.081,.035,12).rotateZ(Math.PI/2).translate(side*.184,0,0),metal);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    append(new THREE.BoxGeometry(.035,.055,.18).rotateX(a).translate(side*.181,-Math.sin(a)*.167,Math.cos(a)*.167),metal);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeBoundingSphere();return g;
}

// Original repeatable facade atlas for the urban circuit.
export function facadeTexture(size=128) {
  const data=new Uint8Array(size*size*4),rand=seededRandom(192);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const tx=x%16,ty=y%16, window=tx>2&&tx<13&&ty>3&&ty<13;
    const i=(y*size+x)*4, n=Math.floor(rand()*9);
    data[i]=(window?75:145)+n;data[i+1]=(window?103:153)+n;data[i+2]=(window?128:166)+n;data[i+3]=255;
  }
  const t=new THREE.DataTexture(data,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}

// Refine the original silhouette along its length without changing its
// extrema or vehicle dimensions; bounded monotone interpolation avoids
// overshooting at the nose, rear and windscreen transitions.
export function refineSections(sections,steps=4){
  const out=[];
  for(let i=0;i<sections.length-1;i++){
    const a=sections[i],b=sections[i+1],p=sections[Math.max(0,i-1)],q=sections[Math.min(sections.length-1,i+2)];
    for(let k=0;k<steps;k++){
      const t=k/steps,t2=t*t,t3=t2*t,row=[a[0]+(b[0]-a[0])*t];
      for(let j=1;j<4;j++){
        const m0=(b[j]-p[j])*.5,m1=(q[j]-a[j])*.5;
        const v=(2*t3-3*t2+1)*a[j]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[j]+(t3-t2)*m1;
        row.push(Math.max(Math.min(a[j],b[j]),Math.min(Math.max(a[j],b[j]),v)));
      }
      out.push(row);
    }
  }
  out.push([...sections.at(-1)]);return out;
}
export function softLightTexture(size=64){
  const data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot((x+.5-size/2)/(size/2),(y+.5-size/2)/(size/2));
    const i=(y*size+x)*4;
    data[i]=data[i+1]=data[i+2]=255;
    data[i+3]=Math.round(255*Math.pow(Math.max(0,1-r),2.6));
  }
  const t=new THREE.DataTexture(data,size,size);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
