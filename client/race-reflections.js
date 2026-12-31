// Screen-space reflections reconstructed from the current linear scene depth
// and color. Rays sample only pixels actually drawn by this frame.
import * as THREE from './vendor/three.module.min.js';
export const REFLECTION_TIERS=Object.freeze([{scale:.65,steps:28,stride:.75},{scale:.48,steps:20,stride:1.05},{scale:.32,steps:14,stride:1.4}]);
export const REFLECTIVE_SURFACES=Object.freeze({road:{roughness:.28,wetness:.72},water:{roughness:.19,wetness:1},ice:{roughness:.12,wetness:.35},metal:{roughness:.34,wetness:.3},glass:{roughness:.24,wetness:.2}});
export const fresnelWeight=(nv,roughness,wetness)=>THREE.MathUtils.clamp((.035+.965*(1-THREE.MathUtils.clamp(nv,0,1))**5)*(1-roughness*.72)*wetness,0,.86);
export const reflectionPass=()=>`
precision highp float;varying vec2 vUv;uniform sampler2D tColor,tDepth;uniform mat4 uInvProjection,uInvView;uniform vec2 uResolution;uniform float uSteps,uStride,uRoughness,uWetness,uDepthBias;
vec3 viewPosition(vec2 uv,float depth){
 vec4 c=vec4(uv*2.-1.,depth*2.-1.,1.);vec4 v=uInvProjection*c;return v.xyz/v.w;
}
void main(){
 vec4 base=texture2D(tColor,vUv);float depth=texture2D(tDepth,vUv).x;
 if(depth>=.99999){gl_FragColor=base;return;}
 vec3 vp=viewPosition(vUv,depth),n=normalize(cross(dFdx(vp),dFdy(vp)));
 vec3 dir=normalize(reflect(normalize(vp),n));if(dir.z>=-.015){gl_FragColor=base;return;}
 float stepLen=max(.035,uStride*abs(vp.z)/max(uResolution.y,1.));
 vec2 hitUv=vec2(-1.);float confidence=0.,rough=clamp(uRoughness,0.,1.);
 for(int i=1;i<=32;i++){
  if(float(i)>uSteps)break;
  vec3 rp=vp+dir*stepLen*float(i);
  vec4 clip=uInvProjection*vec4(rp,1.);vec2 uv=clip.xy/clip.w*.5+.5;
  if(any(lessThan(uv,vec2(.002)))||any(greaterThan(uv,vec2(.998))))break;
  float sceneDepth=texture2D(tDepth,uv).x;
  if(sceneDepth<.9999){
   vec3 sceneP=viewPosition(uv,sceneDepth);
   float thickness=uDepthBias+stepLen*(.4+rough*2.);
   float delta=abs(sceneP.z-rp.z);
   if(delta<thickness){
    hitUv=uv;confidence=(1.-float(i)/uSteps)*smoothstep(thickness,0.,delta);break;
   }
  }
 }
 float nv=clamp(abs(dot(n,normalize(-vp))),0.,1.);
 float fresnel=.035+.965*pow(1.-nv,5.);
 float amount=hitUv.x<0.?0.:clamp(fresnel*(1.-rough*.72)*uWetness*confidence,0.,.78);
 vec2 blurStep=vec2(uRoughness*1.6)/uResolution;
 vec3 reflected=texture2D(tColor,hitUv).rgb*.5;
 reflected+=texture2D(tColor,hitUv+vec2(blurStep.x,0.)).rgb*.125;
 reflected+=texture2D(tColor,hitUv-vec2(blurStep.x,0.)).rgb*.125;
 reflected+=texture2D(tColor,hitUv+vec2(0.,blurStep.y)).rgb*.125;
 reflected+=texture2D(tColor,hitUv-vec2(0.,blurStep.y)).rgb*.125;
 gl_FragColor=vec4(mix(base.rgb,reflected,amount),base.a);
}`;
const FULLSCREEN_VERTEX=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class ScreenSpaceReflections{
 constructor(renderer){
  this.renderer=renderer;this.supported=renderer.capabilities.isWebGL2;
  this.level=2;this.width=0;this.height=0;this.surfaceCount=0;this.lastWet=0;
  if(!this.supported)return;
  this.size=new THREE.Vector2();this.scene=new THREE.Scene();this.camera=new THREE.Camera();
  this.beauty=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  this.beauty.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);this.beauty.depthTexture.minFilter=THREE.NearestFilter;this.beauty.depthTexture.magFilter=THREE.NearestFilter;
  this.reflected=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  this.material=new THREE.ShaderMaterial({vertexShader:FULLSCREEN_VERTEX,fragmentShader:reflectionPass(),depthTest:false,depthWrite:false,uniforms:{tColor:{value:this.beauty.texture},tDepth:{value:null},uInvProjection:{value:new THREE.Matrix4()},uInvView:{value:new THREE.Matrix4()},uResolution:{value:new THREE.Vector2()},uSteps:{value:14},uStride:{value:1.4},uRoughness:{value:.28},uWetness:{value:0},uDepthBias:{value:.12}}});
  this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.material);this.quad.frustumCulled=false;this.scene.add(this.quad);
  this.setQuality(2);
 }
 setQuality(level){this.level=THREE.MathUtils.clamp(level|0,0,2);this.resize();}
 resize(){
  if(!this.supported)return;
  const r=this.renderer,tier=REFLECTION_TIERS[this.level];r.getDrawingBufferSize(this.size);
  this.width=Math.max(1,Math.ceil(this.size.x*tier.scale));this.height=Math.max(1,Math.ceil(this.size.y*tier.scale));
  this.beauty.setSize(this.width,this.height);this.reflected.setSize(this.width,this.height);
  const max=r.capabilities.maxTextureSize||4096;if(this.width>max||this.height>max){this.width=Math.min(this.width,max);this.height=Math.min(this.height,max);this.beauty.setSize(this.width,this.height);this.reflected.setSize(this.width,this.height);}
  this.material.uniforms.uResolution.value.set(this.width,this.height);
  this.material.uniforms.uSteps.value=tier.steps;this.material.uniforms.uStride.value=tier.stride;
 }
 render(scene,camera,weather,water,enabled=true,chain=false){
  this.surfaceCount=0;this.lastWet=weather==='rain'?1:weather==='dusk'?.18:0;
  if(!this.supported){if(!chain)this.renderer.render(scene,camera);return null;}
  const r=this.renderer,original=r.getRenderTarget(),auto=r.info.autoReset;
  const oldOverride=scene.overrideMaterial;
  try{
   r.info.autoReset=false;r.info.reset();
   scene.overrideMaterial=null;
   r.setRenderTarget(this.beauty);r.render(scene,camera);
   const depth=this.beauty.depthTexture;
   if(!enabled||!depth){
    if(chain)return this.beauty.texture;
    r.setRenderTarget(original);r.render(scene,camera);return null;
   }
   this.material.uniforms.tDepth.value=depth;
   this.material.uniforms.uInvProjection.value.copy(camera.projectionMatrix).invert();
   camera.updateMatrixWorld();this.material.uniforms.uInvView.value.copy(camera.matrixWorld);
   const rain=weather==='rain'?1:weather==='dusk'?.18:0;
   this.material.uniforms.uWetness.value=water?Math.max(rain,.56):rain;
   this.surfaceCount=rain>0||water?1:0;
   r.setRenderTarget(this.reflected);r.render(this.scene,this.camera);
   if(chain)return this.reflected.texture;
   r.setRenderTarget(original);r.render(this.scene,this.camera);return null;
  }finally{scene.overrideMaterial=oldOverride;r.setRenderTarget(original);r.info.autoReset=auto;}
 }
 debug(){return {enabled:this.supported,resolution:[this.width,this.height],steps:REFLECTION_TIERS[this.level].steps,roughnessBlur:true,fresnel:true,surfaces:this.surfaceCount,wetness:this.lastWet};}
 dispose(){for(const t of [this.beauty,this.reflected])t.dispose();this.material.dispose();this.quad.geometry.dispose();}
}
