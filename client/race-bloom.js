// Original selective linear-HDR bloom. Only the emissive pass contributes
// halos; reflective paint, road, sky and white non-emitting objects do not.
import * as THREE from './vendor/three.module.min.js';
export const BLOOM_THRESHOLD=1.25;
export const BLOOM_TIERS=Object.freeze([{scale:.5,samples:2},{scale:.38,samples:0},{scale:.25,samples:0}]);
export const darknessFor=weather=>weather==='night'?1:weather==='dusk'?.68:weather==='rain'?.32:0;
export const smoothLight=(from,to,dt,rate=3)=>from+(to-from)*(1-Math.exp(-Math.max(0,dt)*rate));
export function policeLevel(time,blue,reduced=false){
  return reduced?1.8:1.8+(blue?1:-1)*.62*Math.sin(time*Math.PI/3);
}
export const emitterProfile=name=>({
  Headlight:{color:0xfff2ce,peak:4,day:.14},
  headlight:{color:0xfff2ce,peak:4,day:.14},
  Lamp:{color:0xffca80,peak:5,day:.05},
  lampLens:{color:0xffca80,peak:5,day:.05},
  WindowGlass:{color:0xffd29a,peak:2.1,day:.025},
  TailLight:{color:0xff272e,peak:1.65,day:1},
  taillight:{color:0xff272e,peak:1.65,day:1},
})[name]||null;
export function configureEmitter(mat){
  const profile=emitterProfile(mat.name);
  if(!profile||!mat.emissive)return mat;
  mat.emissive.setHex(profile.color);mat.emissiveIntensity=profile.peak*profile.day;
  mat.userData.frfEmitter=profile;return mat;
}
export function setEmitterDarkness(mat,darkness){
  const p=mat.userData.frfEmitter;
  // Brake lamps are animated separately and retain the driver's input.
  if(p&&p.day<1)mat.emissiveIntensity=p.peak*(p.day+(1-p.day)*darkness);
}
export function bloomMaskColor(source,out){
  if(source.emissive){out.copy(source.emissive).multiplyScalar(source.emissiveIntensity);return out;}
  return out.set(0);
}
const VERT='varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const BLOOM_BLUR_GLSL=`
uniform sampler2D tInput;uniform vec2 uStep;uniform float uThreshold;uniform bool uExtract;varying vec2 vUv;
vec3 sampleLight(vec2 uv){
 vec3 c=texture2D(tInput,uv).rgb;
 if(!uExtract)return c;
 float b=max(c.r,max(c.g,c.b));float f=smoothstep(uThreshold,uThreshold+.65,b);
 return min(c,vec3(6.))*f;
}
void main(){
 vec3 c=sampleLight(vUv)*.227027;
 c+=(sampleLight(vUv+uStep*1.384615)+sampleLight(vUv-uStep*1.384615))*.316216;
 c+=(sampleLight(vUv+uStep*3.230769)+sampleLight(vUv-uStep*3.230769))*.070270;
 gl_FragColor=vec4(c,1.);
}`;
export const BLOOM_COMPOSITE_GLSL=`
uniform sampler2D tScene;uniform sampler2D tGlow;uniform float uStrength;varying vec2 vUv;
void main(){
 vec3 base=texture2D(tScene,vUv).rgb;
 vec3 glow=min(texture2D(tGlow,vUv).rgb*uStrength,vec3(.78));
 gl_FragColor=vec4(base+glow,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const BLACK=new THREE.Color(0);
export class SelectiveBloom{
 constructor(renderer){
  this.renderer=renderer;this.supported=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
  this.level=-1;this.darkness=0;this.maskMaterials=new WeakMap();this.objects=[];this.saved=[];this.emitterCount=0;
  this.size=new THREE.Vector2();this.passScene=new THREE.Scene();this.passCamera=new THREE.Camera();
  if(!this.supported)return;
  const target=(depthBuffer)=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  this.beauty=target(true);this.mask=target(true);this.a=target(false);this.b=target(false);this.output=target(false);
  this.blur=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:BLOOM_BLUR_GLSL,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{tInput:{value:null},uStep:{value:new THREE.Vector2()},uThreshold:{value:BLOOM_THRESHOLD},uExtract:{value:true}}});
  this.composite=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:BLOOM_COMPOSITE_GLSL,depthTest:false,depthWrite:false,uniforms:{tScene:{value:this.beauty.texture},tGlow:{value:this.b.texture},uStrength:{value:.25}}});
  this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.blur);this.quad.frustumCulled=false;this.passScene.add(this.quad);
  this.setQuality(0);
 }
 setQuality(level){
  if(!this.supported)return;
  this.level=Math.max(0,Math.min(2,level));this.resize();
 }
 resize(){
  if(!this.supported)return;
  this.renderer.getDrawingBufferSize(this.size);
  const tier=BLOOM_TIERS[Math.max(0,this.level)],w=Math.max(1,this.size.x),h=Math.max(1,this.size.y);
  let samples=Math.min(tier.samples,this.renderer.capabilities.maxSamples||0);
  if(samples&&this.renderer.getContext){const gl=this.renderer.getContext();const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);samples=Array.from(supported||[]).filter(n=>n<=samples).sort((a,b)=>b-a)[0]||0;}
  if(this.beauty.samples!==samples){this.beauty.dispose();this.beauty.samples=samples;}
  this.beauty.setSize(w,h);this.output.setSize(w,h);
  for(const target of [this.mask,this.a,this.b])target.setSize(Math.max(1,Math.ceil(w*tier.scale)),Math.max(1,Math.ceil(h*tier.scale)));
 }
 maskMaterial(source){
  let m=this.maskMaterials.get(source);
  if(!m){
   m=new THREE.MeshBasicMaterial({toneMapped:false,fog:false,side:source.side,transparent:source.transparent,opacity:source.opacity,depthTest:source.depthTest,depthWrite:source.depthWrite,alphaTest:source.alphaTest,alphaMap:source.alphaMap});
   this.maskMaterials.set(source,m);
   source.addEventListener('dispose',()=>{m.dispose();this.maskMaterials.delete(source);});
  }
  bloomMaskColor(source,m.color);m.opacity=source.opacity;
  const map=source.emissiveMap||null;
  if(m.map!==map){m.map=map;m.needsUpdate=true;}
  return m;
 }
 render(scene,camera,darkness,inputTexture=null,outputTarget=null){
  const r=this.renderer;this.darkness=darkness;
  if(!this.supported){if(!inputTexture)r.render(scene,camera);return inputTexture;}
  const auto=r.info.autoReset,shadow=r.shadowMap.autoUpdate,bg=scene.background,oldTarget=r.getRenderTarget();
  r.info.autoReset=false;r.info.reset();
  try{
   if(!inputTexture){r.setRenderTarget(this.beauty);r.render(scene,camera);}
   // Preserve occlusion: all opaque geometry renders black in the mask.
   // Transparent non-emitting effects and HUD sprites must not occlude it.
   this.emitterCount=0;this.objects.length=0;this.saved.length=0;
   scene.traverseVisible(o=>{
    if(!o.isMesh&&!o.isSprite&&!o.isPoints&&!o.isLine)return;
    const src=o.material;if(!src)return;
    const emits=o.isMesh&&!Array.isArray(src)&&src.emissive&&(src.emissiveMap||Math.max(src.emissive.r,src.emissive.g,src.emissive.b)*src.emissiveIntensity>0);
    this.objects.push(o);this.saved.push(src);
    if(o.userData.frfBloomParticles&&src.uniforms?.uEmissionPass){
      src.uniforms.uEmissionPass.value=1;src.uniforms.uPixelScale.value*=this.mask.height/this.beauty.height;this.emitterCount++;return;
    }
    if(!o.isMesh||Array.isArray(src)||(!emits&&src.transparent)){o.visible=false;return;}
    if(emits)this.emitterCount++;
    o.material=this.maskMaterial(src);
   });
   scene.background=BLACK;r.shadowMap.autoUpdate=false;
   try{r.setRenderTarget(this.mask);r.render(scene,camera);}
   finally{
    for(let i=0;i<this.objects.length;i++){const o=this.objects[i];o.material=this.saved[i];o.visible=true;if(o.userData.frfBloomParticles&&o.material.uniforms?.uEmissionPass){o.material.uniforms.uEmissionPass.value=0;o.material.uniforms.uPixelScale.value*=this.beauty.height/this.mask.height;}}
    scene.background=bg;r.shadowMap.autoUpdate=shadow;
   }
   this.quad.material=this.blur;const u=this.blur.uniforms;
   u.tInput.value=this.mask.texture;u.uExtract.value=true;u.uStep.value.set(1.6/this.a.width,0);
   r.setRenderTarget(this.a);r.render(this.passScene,this.passCamera);
   u.tInput.value=this.a.texture;u.uExtract.value=false;u.uStep.value.set(0,1.6/this.b.height);
   r.setRenderTarget(this.b);r.render(this.passScene,this.passCamera);
   this.quad.material=this.composite;this.composite.uniforms.uStrength.value=.19+.15*darkness;
   this.composite.uniforms.tScene.value=inputTexture||this.beauty.texture;
   const finalTarget=outputTarget|| (inputTexture?this.output:oldTarget);
   r.setRenderTarget(finalTarget);r.render(this.passScene,this.passCamera);
   return finalTarget===oldTarget?null:finalTarget.texture;
  }finally{r.setRenderTarget(oldTarget);r.info.autoReset=auto;r.shadowMap.autoUpdate=shadow;scene.background=bg;}
 }
 debug(){return {enabled:this.supported,threshold:BLOOM_THRESHOLD,emitters:this.emitterCount,darkness:this.darkness,scale:BLOOM_TIERS[Math.max(0,this.level)].scale};}
}

// A small fixed pool of real lights: fade down before moving to a new lamp,
// then fade up. This avoids hundreds of simultaneous point lights and pops.
export class LampSpill{
 constructor(scene,count=3){
  this.slots=Array.from({length:count},()=>{const light=new THREE.PointLight(0xffc483,0,23,2);light.castShadow=false;scene.add(light);return {light,source:null};});
  this.candidates=[];
 }
 update(items,focus,dark,dt,limit){
  const ranked=this.candidates;ranked.length=0;
  if(items)for(const p of items){
   const d=(p.x-focus.x)**2+(p.z-focus.z)**2;
   if(d<55**2)ranked.push(p);
  }
  ranked.sort((a,b)=>((a.x-focus.x)**2+(a.z-focus.z)**2)-((b.x-focus.x)**2+(b.z-focus.z)**2));
  for(let i=0;i<this.slots.length;i++){
   const s=this.slots[i],p=i<limit?ranked[i]:null;
   if(s.source!==p&&s.light.intensity>.15){s.light.intensity=smoothLight(s.light.intensity,0,dt,6);continue;}
   if(s.source!==p){s.source=p;if(p)s.light.position.set(p.x+Math.sin(p.rot||0)*1.15*(p.sx||1),p.y+4.68*(p.sy||1),p.z+Math.cos(p.rot||0)*1.15*(p.sz||1));}
   s.light.intensity=smoothLight(s.light.intensity,p?dark*95:0,dt,3);
  }
 }
}
