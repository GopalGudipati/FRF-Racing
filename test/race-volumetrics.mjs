import {VOLUME_GLSL} from "../client/race-volumetrics.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../client/vendor/three.module.min.js';
import {VOLUME_QUALITY,beamAttenuation,dustPosition,projectedBeam,VolumetricBeams} from '../client/race-volumetrics.js';

test('beams use soft bounded attenuation and dust stays inside source direction',()=>{
 assert.ok(beamAttenuation(0,60,0)>beamAttenuation(35,60,0));
 assert.ok(beamAttenuation(8,60,.9)<beamAttenuation(8,60,.1));
 const p=dustPosition(.4,10,[0,1,0],[0,-.1,1],60);
 assert.ok(p.every(Number.isFinite));assert.ok(p[2]>0&&p[2]<60);
 assert.deepEqual(VOLUME_QUALITY.map(x=>x.steps),[8,6,4]);
});
test('projected beams carry real origin and axis in the camera frustum',()=>{
 const camera=new T.PerspectiveCamera(60,1,.1,100);camera.position.set(0,0,0);camera.lookAt(0,0,-1);camera.updateMatrixWorld();
 const b=projectedBeam(camera,[0,0,-1],[0,0,-40],0xffffff,.5);
 assert.deepEqual(b.origin,[0,0,-1]);assert.ok(b.direction[2]<-.99);
 assert.ok(b.screen[0]===0&&b.screen[1]===0);assert.equal(b.intensity,.5);
});
test('volumetric pass is bounded, quality-aware and restores targets',()=>{
 const original={};const renderer={capabilities:{isWebGL2:true,maxTextureSize:1024},getDrawingBufferSize:v=>v.set(1600,900),getRenderTarget:()=>original,setRenderTarget(){},render(){},info:{autoReset:true,reset(){}}};
 renderer.setRenderTarget=t=>{renderer.current=t;};
 const scene=new T.Scene(),v=new VolumetricBeams(renderer,scene),camera=new T.PerspectiveCamera(60,1,.1,100);
 v.setQuality(0);assert.equal(v.material.uniforms.uSteps.value,8);assert.ok(v.target.width<=1024);
 const b=projectedBeam(camera,[0,0,-2],[0,0,-30],0xffffff,1);v.setBeams([b],0x9fb6cf,1,10);
 assert.equal(v.visibleBeams,1);assert.equal(v.lastDust,28);
 v.render(scene,camera,[b],'night',10,true);assert.equal(renderer.current,original);
 v.setQuality(2);assert.equal(v.material.uniforms.uSteps.value,4);
 v.render(scene,camera,[],'day',0,true);assert.equal(renderer.current,original);
 v.dispose();
});
test('volumetric shader uses scene depth for blocker occlusion and soft world-colored fog',()=>{
 const s=VOLUME_GLSL;
 assert.match(s,/tDepth/);assert.match(s,/sd<d-.001/);assert.match(s,/uFogColor/);assert.match(s,/exp\(-uDensity/);
});
