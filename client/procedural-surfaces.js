// Deterministic, original procedural PBR detail. No fetched textures.
// Height maps are periodic in texel space, with wrapped central differences.
// The shader blends two rotated, differently scaled world-space samples so
// the fine grain doesn't march around the road as a repeating UV stamp.
import * as THREE from './vendor/three.module.min.js';

const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const mod=(x,n)=>((x%n)+n)%n;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clip((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const hash=(x,y,seed)=>{
  let h=(Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed,1442695041))|0;
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
};
function noise(x,y,period,seed){
  const ix=Math.floor(x),iy=Math.floor(y),tx=smooth(0,1,x-ix),ty=smooth(0,1,y-iy);
  const at=(a,b)=>hash(mod(a,period),mod(b,period),seed);
  return mix(mix(at(ix,iy),at(ix+1,iy),tx),mix(at(ix,iy+1),at(ix+1,iy+1),tx),ty);
}
// Warped, sparse irregular crack boundaries (a periodic Voronoi distance).
function edge(x,y,period,seed){
  let d1=Infinity,d2=Infinity;
  const X=Math.floor(x),Y=Math.floor(y);
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const a=X+i,b=Y+j,A=mod(a,period),B=mod(b,period);
    const dx=a+.16+.68*hash(A,B,seed)-x,dy=b+.16+.68*hash(A,B,seed+9)-y;
    const d=dx*dx+dy*dy;
    if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;
  }
  return Math.sqrt(d2)-Math.sqrt(d1);
}
export const SURFACE_DETAIL=Object.freeze({
  asphalt:Object.freeze({size:512,seed:1433,metres:7.5,strength:3.2,normalScale:.85}),
  sidewalk:Object.freeze({size:256,seed:9173,metres:3.7,strength:2.1,normalScale:.58}),
  wall:Object.freeze({size:256,seed:4127,metres:2.8,strength:1.45,normalScale:.36})
});
export function generateHeightField(kind,size=SURFACE_DETAIL[kind]?.size,seed=SURFACE_DETAIL[kind]?.seed){
  if(!SURFACE_DETAIL[kind]||!Number.isInteger(size)||size<8||!Number.isInteger(seed))throw Error('Unknown or invalid procedural surface');
  const height=new Float32Array(size*size),albedo=new Uint8Array(size*size*4);
  const cracks=new Float32Array(size*size),patches=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    // Coordinates use periodic coherent noise plus high-frequency aggregate.
    const u=x/size,v=y/size,n=(p,s)=>noise(u*p,v*p,p,seed+s);
    const fine=hash(x,y,seed+21)-.5,grain=n(64,11)-.5,medium=n(22,13)-.5;
    let crack=0,patch=0,h,value;
    if(kind==='asphalt'){
      const wx=u*7+(n(9,41)-.5)*.77,wy=v*7+(n(9,42)-.5)*.77;
      crack=(1-smooth(.004,.048,edge(wx,wy,7,seed+77)))*smooth(.35,.65,n(5,51));
      patch=smooth(.45,.63,n(4,60)*.7+n(11,61)*.3);
      const patchRim=4*patch*(1-patch);
      h=.5+fine*.065+grain*.10+medium*.06+n(5,3)*.045-crack*.13-patch*.025-patchRim*.026;
      value=184+fine*20+grain*27+medium*8+patch*13-crack*66-patchRim*8;
    }else if(kind==='sidewalk'){
      // Fine pores and occasional shrinkage lines in subtly mottled concrete.
      crack=(1-smooth(.006,.065,edge(u*4+(n(7,2)-.5)*.23,v*4+(n(7,3)-.5)*.23,4,seed+18)))*smooth(.57,.82,n(5,6));
      patch=smooth(.40,.75,n(5,9));
      h=.5+fine*.037+grain*.043+medium*.055+n(6,7)*.04-crack*.055;
      value=210+fine*12+grain*11+patch*10-crack*29;
    }else{
      // Light stucco/stone pores, not deep mortar or false glass relief.
      const pore=smooth(.72,.96,n(48,17));
      h=.5+fine*.018+grain*.045+medium*.045+n(7,9)*.025-pore*.031;
      value=225+grain*9+medium*8;
    }
    const i=y*size+x; height[i]=h;cracks[i]=crack;patches[i]=patch;
    const c=Math.round(clip(value,0,255));albedo.set([c,c,c,255],i*4);
  }
  return {height,albedo,cracks,patches,size};
}
export function heightToNormal(height,size,strength=1){
  if(height.length!==size*size||size<2||!Number.isFinite(strength))throw Error('Invalid height field');
  const normal=new Uint8Array(height.length*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(height[y*size+mod(x+1,size)]-height[y*size+mod(x-1,size)])*strength;
    const dy=(height[mod(y+1,size)*size+x]-height[mod(y-1,size)*size+x])*strength;
    const inv=1/Math.hypot(dx,dy,1),i=(y*size+x)*4;
    normal[i]=Math.round((-dx*inv*.5+.5)*255);normal[i+1]=Math.round((-dy*inv*.5+.5)*255);
    normal[i+2]=Math.round((inv*.5+.5)*255);normal[i+3]=255;
  }
  return normal;
}

let maxAnisotropy=1;
// Called exactly once after the WebGL context is created; use device cap,
// not a hard-coded 16, and never exceed the GPU's reported limit.
export function setSurfaceAnisotropy(value){maxAnisotropy=Math.max(1,Math.floor(Number.isFinite(value)?value:1));}
export function surfaceAnisotropy(){return maxAnisotropy;}
const fields=new Map();
export function proceduralTextures(kind,withAlbedo=true){
  const config=SURFACE_DETAIL[kind];if(!config)throw Error('Unknown procedural surface: '+kind);
  if(!fields.has(kind)){
    const f=generateHeightField(kind);
    fields.set(kind,{size:f.size,albedo:f.albedo,normal:heightToNormal(f.height,f.size,config.strength)});
  }
  const f=fields.get(kind);
  const texture=(data,space)=>{
    const t=new THREE.DataTexture(data,f.size,f.size);t.colorSpace=space;
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;
    t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
    t.anisotropy=maxAnisotropy;t.needsUpdate=true;return t;
  };
  // Independent GPU textures with immutable shared CPU pixels: disposing a
  // track can't invalidate another material or the cached height generation.
  return {normal:texture(f.normal,THREE.NoColorSpace),albedo:withAlbedo?texture(f.albedo,THREE.SRGBColorSpace):null};
}

const GLSL_COMMON=`
varying vec3 vFrfWorld;
#ifdef FRF_SURFACE_MASK
varying float vFrfMask;
#endif
uniform float frfMetres;
vec2 frfProject(vec3 p,vec3 n){
#ifdef FRF_WALL
  vec3 a=abs(n);
  if(a.x>a.y&&a.x>a.z)return p.zy;
  if(a.z>a.y)return p.xy;
#endif
  return p.xz;
}
// Irrational scale and rotated coordinates break visible long-range tiling.
// A low-frequency nonperiodic blend suppresses repeating motifs. Unwrapped
// coordinates retain mip/anisotropic derivatives across world and lap seams.
vec2 frfSecond(vec2 p){return mat2(.796,.605,-.605,.796)*p*.61803398875+vec2(13.781,7.419);}
float frfHash(vec2 c){return fract(sin(dot(c,vec2(127.1,311.7)))*43758.5453);}
float frfNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(frfHash(i),frfHash(i+vec2(1.,0.)),f.x),mix(frfHash(i+vec2(0.,1.)),frfHash(i+vec2(1.,1.)),f.x),f.y);}
float frfBlend(vec2 p){return .23+.54*frfNoise(p*.37+vec2(2.41,8.72));}
vec3 frfNormal(vec2 p){
  vec3 a=texture2D(normalMap,p).xyz*2.-1.;
  vec3 b=texture2D(normalMap,frfSecond(p)).xyz*2.-1.;
  b.xy=mat2(.796,-.605,.605,.796)*b.xy;
  return normalize(mix(a,b,frfBlend(p)));
}
mat3 frfTangentFrame(vec3 eye,vec3 surf,vec2 texCoord){
  vec3 q0=dFdx(eye),q1=dFdy(eye);
  vec2 s0=dFdx(texCoord),s1=dFdy(texCoord);
  vec3 t=cross(q1,surf)*s0.x+cross(surf,q0)*s1.x;
  vec3 b=cross(q1,surf)*s0.y+cross(surf,q0)*s1.y;
  float d=max(dot(t,t),dot(b,b));
  float k=d>1e-14?inversesqrt(d):0.;
  return mat3(t*k,b*k,surf);
}
`;

// Apply to any lit standard/physical material, including instanced GLB
// meshes. The tiny per-material palette UV remains intact for PBR channels.
export function applyProceduralSurface(material,kind,{albedo=false,mask=false,scale=1}={}){
  const cfg=SURFACE_DETAIL[kind],tex=proceduralTextures(kind,albedo);
  material.normalMap=tex.normal;material.normalScale.setScalar(cfg.normalScale*scale);
  if(albedo){material.map=tex.albedo;material.bumpMap=null;}
  material.userData.proceduralSurface=kind;
  material.userData.nonRepeatingWorldProjection=true;
  material.onBeforeCompile=shader=>{
    shader.uniforms.frfMetres={value:cfg.metres};
    const flags=(kind==='wall'?'#define FRF_WALL\n':'')+(mask?'#define FRF_SURFACE_MASK\n':'');
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+flags+'varying vec3 vFrfWorld;\n#ifdef FRF_SURFACE_MASK\nattribute float frfSurfaceMask; varying float vFrfMask;\n#endif');
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 frfWorld=vec4(transformed,1.);
      #ifdef USE_BATCHING
        frfWorld=batchingMatrix*frfWorld;
      #endif
      #ifdef USE_INSTANCING
        frfWorld=instanceMatrix*frfWorld;
      #endif
      vFrfWorld=(modelMatrix*frfWorld).xyz;
      #ifdef FRF_SURFACE_MASK
        vFrfMask=frfSurfaceMask;
      #endif
    `);
    // normalMap uniform is declared in normalmap_pars_fragment, before helpers.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normalmap_pars_fragment>','#include <normalmap_pars_fragment>\n'+flags+GLSL_COMMON);
    if(albedo){
      // map_fragment occurs before normal_fragment_begin, but horizontal
      // street materials always project onto XZ; use raw world coordinates.
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 frfColorUV=vFrfWorld.xz/frfMetres;
        vec4 frfA=texture2D(map,frfColorUV);
        vec4 frfB=texture2D(map,frfSecond(frfColorUV));
        diffuseColor*=mix(frfA,frfB,frfBlend(frfColorUV));
        diffuseColor.rgb*=.94+.12*frfNoise(frfColorUV*.48+vec2(11.1,6.3));
      `);
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec3 frfWorldN=inverseTransformDirection(normal,viewMatrix);
      vec2 frfUV=frfProject(vFrfWorld,frfWorldN)/frfMetres;
      vec3 frfN=frfNormal(frfUV);
      frfN.xy*=normalScale;
      #ifdef FRF_SURFACE_MASK
        frfN.xy*=vFrfMask;
      #endif
      normal=normalize(frfTangentFrame(-vViewPosition,normal,frfUV)*frfN);
    `);
  };
  material.customProgramCacheKey=()=>`frf-procedural-v1-${kind}-${albedo}-${mask}`;
  material.needsUpdate=true;return material;
}
