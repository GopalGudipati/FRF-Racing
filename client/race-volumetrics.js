// Soft, bounded volumetric headlights and lighthouse with a depth-aware
// screen-space fog pass. A tiny rotating dust field is restricted to beams.
import * as THREE from './vendor/three.module.min.js';
export const VOLUME_QUALITY=Object.freeze([{steps:8,scale:.38,dust:28},{steps:6,scale:.30,dust:16},{steps:4,scale:.22,dust:8}]);
export const beamAttenuation=(distance,range,edge)=>Math.exp(-3*distance/range)*Math.pow(Math.max(0,1-edge*edge),2);
export function dustPosition(seed,time,origin,dir,length){
 const t=((seed*.6180339+time*.035)%1),angle=seed*6.2831853+time*(.08+seed*.06);
 const radius=.12+t*.38;return [origin[0]+dir[0]*t*length+Math.cos(angle)*radius,origin[1]+dir[1]*t*length+Math.sin(angle)*radius,origin[2]+dir[2]*t*length];
}
export const VOLUME_GLSL=`
precision highp float;varying vec2 vUv;uniform sampler2D tScene,tDepth;uniform mat4 uInvProjection,uInvView,uLightViewProjection;
uniform vec2 uLightScreen;uniform vec3 uLightView,uBeamAxis,uFogColor;uniform float uIntensity,uSteps,uDensity,uPhase,uMaxDistance;
float sceneDepth(vec2 uv){return texture2D(tDepth,uv).r;}
vec3 reconstruct(vec2 uv,float d){vec4 q=uInvProjection*vec4(uv*2.-1.,d*2.-1.,1.);return q.xyz/q.w;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec4 base=texture2D(tScene,vUv);float d=sceneDepth(vUv);
 if(d>=.99999){gl_FragColor=base;return;}
 vec3 p=reconstruct(vUv,d);vec3 world=(uInvView*vec4(p,1.)).xyz;
 vec4 lc=uLightViewProjection*vec4(world,1.);vec3 lp=lc.xyz/lc.w;vec2 suv=lp.xy*.5+.5;
 float beamDistance=length(world-uLightView);vec3 rel=world-uLightView;float axial=dot(rel,uBeamAxis);float radial=length(rel-uBeamAxis*axial);float cone=1.-smoothstep(.025+axial*.075,.25+axial*.18,radial);
 float inside=step(0.,suv.x)*step(suv.x,1.)*step(0.,suv.y)*step(suv.y,1.)*step(-1.,lp.z)*step(lp.z,1.);
 if(cone*inside<.001||beamDistance>uMaxDistance){gl_FragColor=base;return;}
 float shadow=1.;float acc=0.;
 for(int i=1;i<=8;i++){
  if(float(i)>uSteps)break;
  vec2 q=mix(vUv,uLightScreen,float(i)/max(uSteps,1.));
  if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))break;
  float sd=sceneDepth(q);if(sd<d-.001)shadow*=.56;
  float noise=hash(q*690.+uPhase);acc+=.78+noise*.22;
 }
 float trans=exp(-uDensity*acc/max(uSteps,1.));
 float beam=cone*inside*shadow*(1.-trans)*uIntensity;
 float center=1.-smoothstep(0.,.042,length(suv-uLightScreen));
 vec3 hit=uFogColor*(beam*.62+center*shadow*uIntensity*.24);
 gl_FragColor=vec4(base.rgb+hit,base.a);
}`;
const VERT=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export function projectedBeam(camera,origin,target,color,intensity=1){
 const a=new THREE.Vector3(...origin),b=new THREE.Vector3(...target),dir=b.clone().sub(a).normalize();
 const viewProjection=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 const screen=a.clone().project(camera);
 return {origin,direction:dir.toArray(),end:target,color,intensity,viewProjection,screen:screen.toArray()};
}
export class VolumetricBeams{
 constructor(renderer,scene){
  this.renderer=renderer;this.scene=scene;this.enabled=renderer.capabilities.isWebGL2;this.level=2;this.visibleBeams=0;this.lastDust=0;this.lights=[];this.beams=[];
  if(!this.enabled)return;
  this.target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true});
  this.target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);this.target.depthTexture.minFilter=THREE.NearestFilter;this.target.depthTexture.magFilter=THREE.NearestFilter;
  this.output=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
  this.passScene=new THREE.Scene();this.passCamera=new THREE.Camera();
  this.material=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:VOLUME_GLSL,depthTest:false,depthWrite:false,uniforms:{tScene:{value:this.target.texture},tDepth:{value:this.target.depthTexture},uInvProjection:{value:new THREE.Matrix4()},uInvView:{value:new THREE.Matrix4()},uLightViewProjection:{value:new THREE.Matrix4()},uLightScreen:{value:new THREE.Vector2(.5,.5)},uLightView:{value:new THREE.Vector3()},uBeamAxis:{value:new THREE.Vector3()},uFogColor:{value:new THREE.Color(0xbac8d2)},uIntensity:{value:0},uSteps:{value:4},uDensity:{value:1.5},uPhase:{value:0},uMaxDistance:{value:110}}});
  this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.material);this.quad.frustumCulled=false;this.passScene.add(this.quad);
  this.dustGeometry=new THREE.BufferGeometry();this.dustPositions=new Float32Array(96*3);this.dustAlpha=new Float32Array(96);
  this.dustGeometry.setAttribute('position',new THREE.BufferAttribute(this.dustPositions,3));this.dustGeometry.setAttribute('aAlpha',new THREE.BufferAttribute(this.dustAlpha,1));
  this.dustMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uPixel:{value:2.},uColor:{value:new THREE.Color(0xdce7ec)}},vertexShader:`attribute float aAlpha;uniform float uPixel;varying float vA;void main(){vA=aAlpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(uPixel/max(1.,-mv.z),1.,5.);}`,fragmentShader:`uniform vec3 uColor;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(.1,1.,r))*vA;if(a<.008)discard;gl_FragColor=vec4(uColor,a);}`});
  this.dust=new THREE.Points(this.dustGeometry,this.dustMaterial);this.dust.frustumCulled=false;scene.add(this.dust);
  this.resize();this.setQuality(2);
 }
 resize(){if(!this.enabled)return;const v=new THREE.Vector2();this.renderer.getDrawingBufferSize(v);const q=VOLUME_QUALITY[this.level],w=Math.max(1,Math.floor(v.x*q.scale)),h=Math.max(1,Math.floor(v.y*q.scale));this.target.setSize(w,h);this.output.setSize(w,h);this.material.uniforms.uDensity.value=1.15+this.level*.38;}
 setQuality(level){this.level=THREE.MathUtils.clamp(level|0,0,2);this.material.uniforms.uSteps.value=VOLUME_QUALITY[this.level].steps;if(this.enabled)this.resize();}
 setBeams(items,fogColor,darkness,time){
  this.visibleBeams=0;this.lights.length=0;this.material.uniforms.uFogColor.value.set(fogColor);this.material.uniforms.uPhase.value=time*.08;
  if(!this.enabled||darkness<.025||!items?.length){this.dust.visible=false;return;}
  const cap=this.level===0?2:1;
  for(let i=0;i<Math.min(cap,items.length);i++){
   const b=items[i],dx=b.end[0]-b.origin[0],dy=b.end[1]-b.origin[1],dz=b.end[2]-b.origin[2],length=Math.hypot(dx,dy,dz);
   if(length<1)continue;
   const v=this.material.uniforms;v.uLightView.value.fromArray(b.origin);v.uBeamAxis.value.fromArray(b.direction);v.uIntensity.value=darkness*b.intensity;v.uMaxDistance.value=length;
   this.material.uniforms.uLightViewProjection.value.copy(b.viewProjection);this.material.uniforms.uLightScreen.value.set(b.screen[0]*.5+.5,b.screen[1]*.5+.5);this.visibleBeams++;
   this.lights.push(b);
  }
  const count=VOLUME_QUALITY[this.level].dust;this.lastDust=count*this.visibleBeams;this.dust.visible=this.lastDust>0;this.dustGeometry.setDrawRange(0,this.lastDust);
  let k=0;for(const b of this.lights)for(let i=0;i<count;i++){const t=(i/count+time*.025)%1,a=i*2.399963+time*.11,r=.12+t*.35;this.dustPositions[k*3]=b.origin[0]+(b.end[0]-b.origin[0])*t+Math.cos(a)*r;this.dustPositions[k*3+1]=b.origin[1]+(b.end[1]-b.origin[1])*t+Math.sin(a)*r;this.dustPositions[k*3+2]=b.origin[2]+(b.end[2]-b.origin[2])*t;k++;this.dustAlpha[k-1]=.16+.08*Math.sin(time*.3+i);}
  this.dustGeometry.attributes.position.needsUpdate=true;this.dustGeometry.attributes.aAlpha.needsUpdate=true;
 }
 render(scene,camera,beams,weather,time,enabled=true,inputTexture=null,depthTexture=null,chain=false){
  if(!this.enabled){if(!inputTexture&&!chain)this.renderer.render(scene,camera);return inputTexture;}
  if(!enabled||!beams?.length){if(!inputTexture&&!chain)this.renderer.render(scene,camera);return inputTexture;}
  const r=this.renderer,old=r.getRenderTarget(),auto=r.info.autoReset;
  r.info.autoReset=false;r.info.reset();
  try{
   if(!inputTexture){r.setRenderTarget(this.target);r.render(scene,camera);inputTexture=this.target.texture;depthTexture=this.target.depthTexture;}
   this.material.uniforms.tScene.value=inputTexture;this.material.uniforms.tDepth.value=depthTexture||this.target.depthTexture;
   this.material.uniforms.uInvProjection.value.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();this.material.uniforms.uInvView.value.copy(camera.matrixWorld);
   r.setRenderTarget(this.output);r.render(this.passScene,this.passCamera);
   if(chain)return this.output.texture;
   r.setRenderTarget(old);r.render(this.passScene,this.passCamera);return null;
  }finally{r.setRenderTarget(old);r.info.autoReset=auto;}
 }
 debug(){return{enabled:this.enabled,beams:this.visibleBeams,dust:this.lastDust,steps:VOLUME_QUALITY[this.level].steps};}
 dispose(){if(!this.enabled)return;this.target.dispose();this.output.dispose();this.material.dispose();this.quad.geometry.dispose();this.dustGeometry.dispose();this.dustMaterial.dispose();this.dust.removeFromParent();}
}
