import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../client/vendor/three.module.min.js';
import {REFLECTION_TIERS,REFLECTIVE_SURFACES,fresnelWeight,reflectionPass,ScreenSpaceReflections} from '../client/race-reflections.js';

test('reflection materials define roughness and rain/water coverage',()=>{
 assert.deepEqual(Object.keys(REFLECTIVE_SURFACES),['road','water','ice','metal','glass']);
 for(const [name,s] of Object.entries(REFLECTIVE_SURFACES)){
  assert.ok(s.roughness>=0&&s.roughness<=1,name);
  assert.ok(s.wetness>0&&s.wetness<=1,name);
 }
 assert.ok(fresnelWeight(.1,.2,1)>fresnelWeight(.9,.2,1));
 assert.ok(fresnelWeight(.1,.8,1)<fresnelWeight(.1,.1,1));
 assert.ok(fresnelWeight(.1,.2,1)>fresnelWeight(.1,.2,.2));
});
test('quality tiers limit screen-space ray samples and render size',()=>{
 assert.deepEqual(REFLECTION_TIERS.map(x=>x.steps),[28,20,14]);
 const target=new THREE.WebGLRenderTarget(1,1);target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
 const renderer={capabilities:{isWebGL2:true,maxTextureSize:1024},getDrawingBufferSize:v=>v.set(1920,1080),getRenderTarget:()=>null,setRenderTarget(){},render(){},info:{autoReset:true,reset(){}}};
 const ssr=new ScreenSpaceReflections(renderer);ssr.setQuality(0);
 assert.ok(ssr.width<=1024&&ssr.height<=1024);assert.equal(ssr.material.uniforms.uSteps.value,28);
 ssr.setQuality(2);assert.equal(ssr.material.uniforms.uSteps.value,14);assert.ok(ssr.width<800);
 const fallback=new ScreenSpaceReflections({...renderer,capabilities:{isWebGL2:false}});assert.equal(fallback.debug().enabled,false);
 ssr.dispose();
});
test('reflection pass samples actual scene depth and color, fades by Fresnel and blurs roughness',()=>{
 const shader=reflectionPass();
 assert.match(shader,/tDepth/);assert.match(shader,/tColor/);
 assert.match(shader,/reflect\(/);assert.match(shader,/1\.\-rough\*\.72/);
 assert.match(shader,/blurStep/);assert.match(shader,/delta<thickness/);
 assert.match(shader,/hitUv\.x<0\.\?0\.:/);
});
test('screen reflection pass restores render state and uses only current buffer',()=>{
 const original={name:'screen'},scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
 const renderer={capabilities:{isWebGL2:true,maxTextureSize:2048},getDrawingBufferSize:v=>v.set(1280,720),getRenderTarget:()=>original,setRenderTarget(){},render(){},info:{autoReset:true,reset(){}}};
 renderer.setRenderTarget=t=>{renderer.current=t;};
 const ssr=new ScreenSpaceReflections(renderer);
 const depth=ssr.beauty.depthTexture;
 ssr.render(scene,camera,'rain',null,true);
 assert.equal(ssr.material.uniforms.tDepth.value,depth);
 assert.equal(ssr.lastWet,1);assert.equal(ssr.surfaceCount,1);assert.equal(renderer.current,original);
 ssr.render(scene,camera,'clear',null,true);assert.equal(ssr.surfaceCount,0);assert.equal(ssr.lastWet,0);
 ssr.render(scene,camera,'rain',null,false);assert.equal(ssr.surfaceCount,0);
 ssr.dispose();
});
