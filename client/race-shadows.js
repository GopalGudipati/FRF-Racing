// Original bounded contact-hardening shadows for the bundled Three r160.
// Directional blockers are sampled in packed depth; spot/point lights keep
// the engine's PCF implementation. No third-party shaders or dependencies.
import * as THREE from './vendor/three.module.min.js';

export const SHADOW_TIERS=Object.freeze([
  Object.freeze({map:2048,half:58,distance:125,far:270,bias:-.00009,normalBias:.025,contacts:90,indoor:2}),
  Object.freeze({map:1024,half:52,distance:110,far:245,bias:-.00014,normalBias:.035,contacts:68,indoor:1}),
  Object.freeze({map:512,half:42,distance:95,far:215,bias:-.00022,normalBias:.05,contacts:48,indoor:1})
]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function shadowConfig(level,hardwareMax=2048){
  const t=SHADOW_TIERS[clamp(Math.floor(level)||0,0,2)];
  const map=Math.max(1,Math.min(t.map,2**Math.floor(Math.log2(Math.max(1,hardwareMax||1)))));
  return {...t,map,texel:2*t.half/map};
}
export function penumbraPixels(gap,angular,config){
  return clamp(Math.max(0,gap)*Math.max(0,angular)/config.texel,1.05,12);
}

// Fixed, deterministic disk taps (no frame-random noise). Blocker/receiver
// separation is measured in orthographic light depth. The light's radius is
// packed as texels per unit normalized depth, from camera range and texel size.
export const CONTACT_HARDENING_GLSL=`
float frfDirectionalShadow(sampler2D depths,vec2 size,float bias,float radius,vec4 coord){
  vec3 p=coord.xyz/coord.w; p.z+=bias;
  if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;
  vec2 texel=1./size;
  float search=clamp(radius*.078,2.5,8.);
  float blockers=0.,sum=0.;
  for(int i=0;i<9;i++){
    float j=float(i);
    float a=j*2.39996323;
    vec2 o=i==0?vec2(0.):vec2(cos(a),sin(a))*sqrt(j/8.)*search;
    float z=unpackRGBAToDepth(texture2D(depths,clamp(p.xy+o*texel,vec2(0.),vec2(1.))));
    if(z<p.z){blockers+=1.;sum+=z;}
  }
  float edge=min(min(p.x,p.y),min(1.-p.x,1.-p.y));
  if(blockers<.5)return 1.;
  float width=clamp((p.z-sum/blockers)*radius,1.05,12.);
  float total=0.;
  for(int i=0;i<13;i++){
    float j=float(i),a=j*2.39996323;
    vec2 o=i==0?vec2(0.):vec2(cos(a),sin(a))*sqrt(j/12.)*width;
    total+=texture2DCompare(depths,clamp(p.xy+o*texel,vec2(0.),vec2(1.)),p.z);
  }
  // Fade across the final few metres of the focused shadow volume, not
  // a visible rectangular hard cutoff as the player advances.
  return mix(1.,total/13.,smoothstep(0.,.07,edge));
}
`;
export function installContactHardeningShadows(chunks=THREE.ShaderChunk){
  if(chunks.shadowmap_pars_fragment.includes('float frfDirectionalShadow('))return true;
  const marker='vec2 cubeToUV(';
  if(!chunks.shadowmap_pars_fragment.includes(marker)||!chunks.lights_fragment_begin.includes('getShadow( directionalShadowMap['))return false;
  chunks.shadowmap_pars_fragment=chunks.shadowmap_pars_fragment.replace(marker,CONTACT_HARDENING_GLSL+'\n'+marker);
  // Only directional light sampling is changed, not spotlight/tunnel lights.
  chunks.lights_fragment_begin=chunks.lights_fragment_begin.replace('getShadow( directionalShadowMap[','frfDirectionalShadow( directionalShadowMap[');
  return true;
}

const UP=new THREE.Vector3(0,1,0);
// Snap the center in the actual light's right/up axes, rather than world XZ.
// This makes a stationary caster land on stable shadow texels while moving.
export function snapShadowCenter(focus,direction,texel,out,right,up){
  right.crossVectors(UP,direction);
  if(right.lengthSq()<1e-8)right.set(1,0,0);else right.normalize();
  up.crossVectors(direction,right).normalize();
  const x=focus.dot(right),y=focus.dot(up);
  return out.copy(focus).addScaledVector(right,Math.round(x/texel)*texel-x).addScaledVector(up,Math.round(y/texel)*texel-y);
}
export function configureDirectionalShadow(light,level,hardwareMax,patched=true){
  const cfg=shadowConfig(level,hardwareMax),s=light.shadow,c=s.camera;
  if(s.mapSize.x!==cfg.map||s.mapSize.y!==cfg.map){
    if(s.map){s.map.dispose();s.map=null;}
    if(s.mapPass){s.mapPass.dispose();s.mapPass=null;}
    s.mapSize.set(cfg.map,cfg.map);
  }
  c.left=c.bottom=-cfg.half;c.right=c.top=cfg.half;c.near=1;c.far=cfg.far;c.updateProjectionMatrix();
  s.bias=cfg.bias;s.normalBias=cfg.normalBias;s.radius=patched?(cfg.far-c.near)*.025/cfg.texel:2.5;s.needsUpdate=true;
  return cfg;
}

export function selectIndoorLamps(lamps,focus,limit,previous=new Set()){
  return lamps.filter(l=>(l.isSpotLight||l.isPointLight)&&l.visible&&l.intensity>0&&!l.userData.vehicleLight)
    .map(l=>{
      const position=l.getWorldPosition(new THREE.Vector3()),distance=position.distanceTo(focus);
      const priority=clamp(Number(l.userData.shadowPriority)||1,.1,10);
      return {l,score:distance>(l.distance||70)?0:priority*l.intensity/(1+distance*distance)*(l.isSpotLight?1.25:.6)*(previous.has(l)?1.3:1)};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,limit).map(x=>x.l);
}

export class ShadowRig {
  constructor(sun,renderer,patched){
    this.sun=sun;this.renderer=renderer;this.patched=patched;this.direction=new THREE.Vector3();this.focus=new THREE.Vector3();
    this.center=new THREE.Vector3();this.right=new THREE.Vector3();this.up=new THREE.Vector3();
    this.indoor=new Set();this.lastLampCheck=-Infinity;this.level=-1;this.setQuality(0);
  }
  setQuality(level){
    if(this.level===level)return;this.level=level;
    this.cfg=configureDirectionalShadow(this.sun,level,this.renderer.capabilities.maxTextureSize,this.patched);
    this.lastLampCheck=-Infinity;
  }
  updateOutdoor(focus,direction,mood='day'){
    this.sun.castShadow=true;
    for(const lamp of this.indoor)lamp.castShadow=false;
    this.indoor.clear();this.lastLampCheck=-Infinity;
    this.direction.copy(direction).normalize();
    if(this.direction.y<=0)this.direction.set(.88,.25,.39).normalize();
    snapShadowCenter(focus,this.direction,this.cfg.texel,this.center,this.right,this.up);
    this.sun.target.position.copy(this.center);
    this.sun.position.copy(this.center).addScaledVector(this.direction,this.cfg.distance);
    const angular=mood==='cloudy'?.055:mood==='night'?.022:.028;
    this.sun.shadow.radius=this.patched?(this.cfg.far-1)*angular/this.cfg.texel:2.5;
    this.sun.target.updateMatrixWorld();
  }
  updateIndoor(scene,focus,now){
    this.sun.castShadow=false;
    if(now-this.lastLampCheck<450)return;
    this.lastLampCheck=now;
    const lamps=[];
    scene.traverse(o=>{if(o.isSpotLight||o.isPointLight)lamps.push(o);});
    const chosen=new Set(selectIndoorLamps(lamps,focus,this.cfg.indoor,this.indoor));
    for(const lamp of lamps){
      const eligible=chosen.has(lamp);
      if(!eligible){if(lamp.castShadow)lamp.castShadow=false;continue;}
      const already=this.indoor.has(lamp);
      lamp.castShadow=true;
      const size=Math.min(lamp.isPointLight?512:1024,this.cfg.map);
      if(lamp.shadow.mapSize.x!==size||lamp.shadow.mapSize.y!==size){
        lamp.shadow.map?.dispose();lamp.shadow.map=null;lamp.shadow.mapSize.set(size,size);
      }
      lamp.shadow.camera.near=.15;lamp.shadow.camera.far=Math.max(3,Math.min(lamp.distance||45,65));
      lamp.shadow.camera.updateProjectionMatrix();lamp.shadow.bias=-.00022;lamp.shadow.normalBias=.035;lamp.shadow.radius=2.3;
      if(!already)lamp.shadow.needsUpdate=true;
    }
    this.indoor=chosen;
  }
  debug(){return {pcss:this.patched,map:this.cfg.map,half:this.cfg.half,texel:this.cfg.texel,bias:this.sun.shadow.bias,normalBias:this.sun.shadow.normalBias,direction:this.direction.toArray(),indoorShadowLights:this.indoor.size};}
}

// Low-cost physical-looking contact decals. They are not additional lights
// or physics objects: one transparent instanced batch for all nearby feet,
// tires and building bases. A per-instance opacity fades airborne cars.
export function makeContactTexture(size=64){
  const data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1,d=Math.sqrt(u*u+v*v);
    const a=Math.exp(-3.7*d*d)*Math.max(0,1-d*d)**2;
    const i=(y*size+x)*4,n=Math.round(clamp(a,0,1)*255);data.set([n,n,n,n],i);
  }
  const tex=new THREE.DataTexture(data,size,size);tex.colorSpace=THREE.NoColorSpace;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
export class ContactShadows{
  constructor(scene,capacity=280){
    this.capacity=capacity;this.active=0;
    const geo=new THREE.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
    this.fade=new THREE.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('frfContactFade',this.fade);
    const mat=new THREE.MeshBasicMaterial({color:0x000000,alphaMap:makeContactTexture(),transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float frfContactFade; varying float vFrfContactFade;');
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFrfContactFade=frfContactFade;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFrfContactFade;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>','#include <alphamap_fragment>\ndiffuseColor.a*=vFrfContactFade;');
    };
    mat.customProgramCacheKey=()=> 'frf-ground-contact-v1';
    this.mesh=new THREE.InstancedMesh(geo,mat,capacity);this.mesh.name='frf-contact-shadows';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.renderOrder=1;
    scene.add(this.mesh);
    this.position=new THREE.Vector3();this.scale=new THREE.Vector3();this.quaternion=new THREE.Quaternion();this.matrix=new THREE.Matrix4();
  }
  begin(){this.active=0;}
  stamp(x,y,z,yaw,width,length,opacity){
    if(this.active>=this.capacity||opacity<=.01)return false;
    this.position.set(x,y,z);this.scale.set(width,1,length);this.quaternion.setFromAxisAngle(UP,yaw);
    this.matrix.compose(this.position,this.quaternion,this.scale);
    this.mesh.setMatrixAt(this.active,this.matrix);this.fade.setX(this.active++,clamp(opacity,0,1));return true;
  }
  end(){this.mesh.count=this.active;this.mesh.instanceMatrix.needsUpdate=true;this.fade.needsUpdate=true;}
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.alphaMap.dispose();this.mesh.material.dispose();this.mesh.dispose();}
}
