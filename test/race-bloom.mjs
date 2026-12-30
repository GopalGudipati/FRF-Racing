import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../client/vendor/three.module.min.js';
import {readFile} from 'node:fs/promises';
import {loadModels,modelTemplate} from '../client/model-assets.js';
import {batchModel} from '../client/street-stream.js';
import {BLOOM_THRESHOLD,SelectiveBloom,LampSpill,configureEmitter,setEmitterDarkness,darknessFor,smoothLight,policeLevel,bloomMaskColor} from '../client/race-bloom.js';

test('only actual emission, not bright albedo, reaches the bloom mask',()=>{
 const white=new T.MeshStandardMaterial({color:0xffffff,metalness:1});const out=new T.Color();
 assert.equal(bloomMaskColor(white,out).getHex(),0);
 const lamp=configureEmitter(new T.MeshStandardMaterial({name:'Lamp'}));
 assert.ok(Math.max(...bloomMaskColor(lamp,out).toArray())<BLOOM_THRESHOLD);
 setEmitterDarkness(lamp,1);assert.ok(Math.max(...bloomMaskColor(lamp,out).toArray())>BLOOM_THRESHOLD);
 const glass=configureEmitter(new T.MeshStandardMaterial({name:'Glass'}));
 assert.equal(glass.emissive.getHex(),0);
});
test('light transitions are monotonic, slow police glow is continuous and reduced motion is steady',()=>{
 assert.equal(darknessFor('clear'),0);assert.ok(darknessFor('dusk')<darknessFor('night'));
 let x=0;
 for(let i=0;i<120;i++){let y=smoothLight(x,1,1/60);assert.ok(y>=x&&y<=1&&y-x<.06);x=y;}
 assert.ok(x>.99);
 for(let i=0;i<360;i++){const t=i/60;assert.ok(Math.abs(policeLevel(t+1/60,true)-policeLevel(t,true))<.02);assert.equal(policeLevel(t,false,true),1.8);}
});
test('GLB lamp and hotel window emission survives instanced atlas; car glass stays dark',async()=>{
 await loadModels(async url=>({ok:true,arrayBuffer:async()=>{const b=await readFile(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}));
 const lamp=batchModel('streetlight'),windows=batchModel('hotel',m=>m.name==='WindowGlass');
 for(const a of [lamp,windows]){assert.ok(a.material.emissiveMap);assert.ok(a.material.userData.frfEmitter);setEmitterDarkness(a.material,1);assert.ok(a.material.emissiveIntensity>BLOOM_THRESHOLD);}
 modelTemplate('sport').traverse(o=>{if(o.isMesh&&o.material.name==='Glass')assert.equal(o.material.emissive.getHex(),0);});
});
test('nearby real light pool is bounded and fades before relocating',()=>{
 const scene=new T.Scene(),pool=new LampSpill(scene),focus=new T.Vector3();
 const a={x:0,y:0,z:0},b={x:20,y:0,z:0};
 for(let i=0;i<90;i++)pool.update([a,b],focus,1,1/60,1);
 const s=pool.slots[0];assert.ok(s.light.intensity>90);assert.equal(s.source,a);assert.equal(pool.slots[1].light.intensity,0);
 focus.set(20,0,0);pool.update([a,b],focus,1,1/60,1);assert.equal(s.source,a);assert.ok(s.light.intensity<95);
 for(let i=0;i<240;i++)pool.update([a,b],focus,1,1/60,1);
 assert.equal(s.source,b);assert.ok(s.light.intensity>80);assert.equal(scene.children.length,3);
});
test('selective pass renders beauty, occluding mask, blur and composite and restores state',()=>{
 const target={};let current=target;const scene=new T.Scene(),camera=new T.Camera(),calls=[];
 const renderer={capabilities:{isWebGL2:true,maxSamples:4},extensions:{has:()=>true},getDrawingBufferSize:v=>v.set(800,600),getRenderTarget:()=>current,setRenderTarget:t=>{current=t;},info:{autoReset:true,reset(){}},shadowMap:{autoUpdate:true},render(s){calls.push({s,target:current,visible:s===scene?scene.children.map(o=>o.visible):[],colors:s===scene?scene.children.map(o=>o.material.color.getHex()):[]});}};
 const bloom=new SelectiveBloom(renderer);
 const lamp=new T.Mesh(new T.BoxGeometry(),configureEmitter(new T.MeshStandardMaterial({name:'Lamp'}))),wall=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:0xffffff})),sprite=new T.Sprite();
 scene.add(lamp,wall,sprite);const original=wall.material;setEmitterDarkness(lamp.material,1);
 bloom.render(scene,camera,1);
 assert.equal(calls.length,5);assert.equal(calls[1].colors[1],0);assert.equal(calls[1].visible[2],false);assert.equal(wall.material,original);assert.equal(sprite.visible,true);assert.equal(current,target);assert.equal(renderer.shadowMap.autoUpdate,true);assert.equal(bloom.debug().emitters,1);
 bloom.setQuality(2);assert.equal(bloom.mask.width,200);
 const fallback=new SelectiveBloom({...renderer,capabilities:{isWebGL2:false}});fallback.render(scene,camera,1);assert.equal(fallback.debug().enabled,false);
});
