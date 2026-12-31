// Speed-driven, depth-aware camera motion blur. The HUD is DOM-rendered and
// stays crisp; a small car-shaped screen-space exclusion keeps the player sharp.
import * as THREE from './vendor/three.module.min.js';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const MOTION_BLUR_GLSL = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene,tDepth;
uniform mat4 uInvProjection,uInvView,uPreviousViewProjection;
uniform vec2 uTexel,uCarUv;
uniform float uAmount,uEnabled;
void main(){
 vec4 base=texture2D(tScene,vUv);
 if(uEnabled<.5||uAmount<.0001){gl_FragColor=base;return;}
 float depth=texture2D(tDepth,vUv).r;
 vec2 velocity=vec2(0.);
 if(depth<.99999){
  vec4 view=uInvProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);view/=view.w;
  vec4 world=uInvView*view;
  vec4 oldClip=uPreviousViewProjection*world;
  if(oldClip.w>.0001)velocity=vUv-(oldClip.xy/oldClip.w*.5+.5);
 }
 // Give forward movement a subtle outward streak when the chase camera's
 // smoothing leaves little camera displacement in a particular frame.
 vec2 radial=vUv-uCarUv;
 velocity=velocity*3.0+normalize(radial+vec2(.00001))*uAmount*.016;
 float car=length((vUv-uCarUv)*vec2(1.,1.55));
 float protect=1.-smoothstep(.105,.17,car);
 vec2 streak=velocity*clamp(uAmount,0.,1.);
 vec3 sum=base.rgb;float weight=1.;
 for(int i=1;i<=8;i++){
  float t=float(i)/8.;vec2 uv=vUv-streak*t;
  if(any(lessThan(uv,vec2(.002)))||any(greaterThan(uv,vec2(.998))))continue;
  float sampleDepth=texture2D(tDepth,uv).r;
  // Avoid smearing across foreground/background silhouettes.
  if(depth<.99999&&abs(sampleDepth-depth)>.0025+.012*depth)continue;
  float w=1.-t*.42;sum+=texture2D(tScene,uv).rgb*w;weight+=w;
 }
 vec3 blurred=sum/weight;
 gl_FragColor=vec4(mix(blurred,base.rgb,protect),base.a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export class RaceMotionBlur {
 constructor(renderer){
  this.renderer=renderer;this.enabled=renderer.capabilities.isWebGL2;
  this.previous=new THREE.Matrix4();this.hasPrevious=false;this.amount=0;this.applied=false;
  this.current=new THREE.Matrix4();
  this.playerPoint=new THREE.Vector3();
  if(!this.enabled)return;
  this.target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  this.target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  this.target.depthTexture.minFilter=THREE.NearestFilter;this.target.depthTexture.magFilter=THREE.NearestFilter;
  this.passScene=new THREE.Scene();this.passCamera=new THREE.Camera();
  this.material=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:MOTION_BLUR_GLSL,depthTest:false,depthWrite:false,uniforms:{tScene:{value:this.target.texture},tDepth:{value:this.target.depthTexture},uInvProjection:{value:new THREE.Matrix4()},uInvView:{value:new THREE.Matrix4()},uPreviousViewProjection:{value:new THREE.Matrix4()},uTexel:{value:new THREE.Vector2()},uCarUv:{value:new THREE.Vector2(.5,.57)},uAmount:{value:0},uEnabled:{value:0}}});
  this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.material);this.quad.frustumCulled=false;this.passScene.add(this.quad);
  this.resize();
 }
 resize(){if(!this.enabled)return;const size=new THREE.Vector2();this.renderer.getDrawingBufferSize(size);this.target.setSize(Math.max(1,size.x),Math.max(1,size.y));this.material.uniforms.uTexel.value.set(1/size.x,1/size.y);}
 render(scene,camera,{speed=0,enabled=true,reduced=false,active=false,player=null,inputTexture=null,depthTexture=null,outputTarget=null}={}){
  if(!this.enabled){this.amount=0;this.hasPrevious=false;this.applied=false;if(!inputTexture)this.renderer.render(scene,camera);return;}
  if(!enabled||reduced||!active||speed<8){this.amount=0;this.hasPrevious=false;this.applied=false;if(!inputTexture){this.renderer.render(scene,camera);return;}this.material.uniforms.tScene.value=inputTexture;this.material.uniforms.uEnabled.value=0;this.material.uniforms.uAmount.value=0;const r=this.renderer,oldTarget=r.getRenderTarget();r.setRenderTarget(outputTarget||oldTarget);r.render(this.passScene,this.passCamera);r.setRenderTarget(oldTarget);return;}
  camera.updateMatrixWorld();
  const vp=this.current.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const speedMix=THREE.MathUtils.clamp((speed-8)/22,0,1);
  this.amount=speedMix;
  const carUv=this.material.uniforms.uCarUv.value;
  if(player){this.playerPoint.copy(player.mesh.position);this.playerPoint.y+=.75;this.playerPoint.project(camera);carUv.set(this.playerPoint.x*.5+.5,this.playerPoint.y*.5+.5);}
  const r=this.renderer,oldTarget=r.getRenderTarget(),auto=r.info.autoReset;
  r.info.autoReset=false;r.info.reset();
  try{
   if(!inputTexture){r.setRenderTarget(this.target);r.render(scene,camera);inputTexture=this.target.texture;depthTexture=this.target.depthTexture;}
   const u=this.material.uniforms;u.tScene.value=inputTexture;u.tDepth.value=depthTexture||this.target.depthTexture;u.uInvProjection.value.copy(camera.projectionMatrix).invert();u.uInvView.value.copy(camera.matrixWorld);u.uPreviousViewProjection.value.copy(this.hasPrevious?this.previous:vp);u.uAmount.value=speedMix;u.uEnabled.value=this.hasPrevious?1:0;
   r.setRenderTarget(outputTarget||oldTarget);r.render(this.passScene,this.passCamera);
   this.previous.copy(vp);this.hasPrevious=true;this.applied=this.hasPrevious;
  }finally{r.setRenderTarget(oldTarget);r.info.autoReset=auto;}
 }
 debug(){return{enabled:this.enabled,applied:this.applied,amount:+this.amount.toFixed(2)};}
 reset(){this.hasPrevious=false;this.amount=0;this.applied=false;}
 dispose(){if(!this.enabled)return;this.target.dispose();this.material.dispose();this.quad.geometry.dispose();}
}
