import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../client/vendor/three.module.min.js';
import {decodeRadiance,calibrateHDR,hdrTexture,HDRI_PRESETS,selectHDRIPreset,LocalHDRIEnvironment} from '../client/hdri-environment.js';
const encoder=new TextEncoder();
function radiance({width=8,height=4,orientation='-Y +X',rle=true,bright=true}={}){
  const [y,x]=orientation.split(' '),head=encoder.encode('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n'+y+' '+height+' '+x+' '+width+'\n');
  const pix=[];
  for(let row=0;row<height;row++){
    if(rle){
      pix.push(2,2,width>>8,width&255);
      // Literal data for R, run packets for G/B/E; first row brightest.
      pix.push(width,...Array.from({length:width},(_,col)=>row===0&&col===0&&bright?240:30+row*10+col));
      pix.push(128+width,40,128+width,50,128+width,row===0&&bright?134:128);
    }else for(let col=0;col<width;col++)pix.push(30+row*10+col,40,50,128);
  }
  return Uint8Array.from([...head,...pix]);
}
test('Radiance modern RLE and flat pixels are decoded in south-up equirectangular order',()=>{
  const a=decodeRadiance(radiance());
  assert.equal(a.width,8);assert.equal(a.height,4);
  assert.deepEqual([...a.rgbe.slice(0,4)],[60,40,50,128]);
  assert.deepEqual([...a.rgbe.slice(3*8*4,3*8*4+4)],[240,40,50,134]);
  const b=decodeRadiance(radiance({rle:false,orientation:'+Y -X'}));
  assert.deepEqual([...b.rgbe.slice(0,4)],[37,40,50,128]);
  const c=decodeRadiance(radiance({rle:false,width:4,height:2}));
  assert.equal(c.rgbe.length,32);
});
test('malformed, oversized and invalid panorama data fail without allocating unbounded buffers',()=>{
  const valid=radiance();assert.throws(()=>decodeRadiance(valid.slice(0,-1)),/Truncated/);
  assert.throws(()=>decodeRadiance(new Uint8Array([1,2,3])),/header/);
  assert.throws(()=>decodeRadiance(encoder.encode('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 5000 +X 10000\n')),/2:1/);
  const invalid=valid.slice();invalid[invalid.indexOf(2)+4]=0;
  assert.throws(()=>decodeRadiance(invalid),/packet/);
});
test('HDR half-float values preserve highlights and calibrated sky luminance by mood',()=>{
  const d=decodeRadiance(radiance());
  const day=calibrateHDR(d,HDRI_PRESETS.day),night=calibrateHDR(d,HDRI_PRESETS.night);
  assert.ok(Math.abs(day.p85*day.scale-HDRI_PRESETS.day.target)<1e-7);
  assert.ok(night.scale<day.scale);assert.ok(day.peak>1);
  assert.ok(Math.abs(Math.hypot(...day.direction)-1)<1e-8&&day.direction[1]>0);
  const {texture}=hdrTexture(d,HDRI_PRESETS.day);
  assert.equal(texture.type,THREE.HalfFloatType);assert.equal(texture.colorSpace,THREE.LinearSRGBColorSpace);
  assert.equal(texture.mapping,THREE.EquirectangularReflectionMapping);
  assert.ok(texture.image.data.some(v=>THREE.DataUtils.fromHalfFloat(v)>1));
  texture.dispose();
});
test('moods respect weather and indoor mode, with defined exposure presets',()=>{
  assert.equal(selectHDRIPreset('clear','coast'),'day');
  assert.equal(selectHDRIPreset('clear','city'),'sunset');
  assert.equal(selectHDRIPreset('clear','ice'),'cloudy');
  assert.equal(selectHDRIPreset('rain','city'),'cloudy');
  assert.equal(selectHDRIPreset('dusk','coast'),'sunset');
  assert.equal(selectHDRIPreset('night','city'),'night');
  assert.equal(selectHDRIPreset('night','custom',true),'studio');
  assert.ok(Object.values(HDRI_PRESETS).every(p=>p.exposure>.9&&p.exposure<1.2&&p.file.endsWith('_2k.hdr')));
});
const outdoor={mood:'day',sky:0x8ec9ee,sun:0xfff2d9,weather:'clear'};
const browserResponse=()=>new Response(radiance(),{headers:{'content-type':'image/vnd.radiance'}});
function mockEnvironment(fetcher){
  const scene=new THREE.Scene(),renderer={},targets=[];
  const env=new LocalHDRIEnvironment(scene,renderer,{fetcher,buildPMREM:texture=>{
    const t={texture:new THREE.Texture(),disposed:false,source:texture,dispose(){this.disposed=true;}};
    targets.push(t);return t;
  }});
  return {scene,renderer,targets,env};
}
test('optional HDR uses background and filtered light outdoors, only filtered light indoors; resources released',async()=>{
  const requests=[];const {scene,renderer,env,targets}=mockEnvironment(async url=>{requests.push(url.pathname);return browserResponse();});
  const pending=env.set(outdoor);
  assert.equal(env.status,'loading');assert.ok(scene.background.isTexture);
  assert.equal(await pending,'hdri');assert.equal(renderer.toneMapping,THREE.ACESFilmicToneMapping);
  assert.ok(scene.background.isDataTexture&&scene.environment===targets[0].texture);
  assert.equal(requests.length,1);assert.ok(requests[0].endsWith('/client/hdri/kloppenheim_05_puresky_2k.hdr'));
  await env.set({...outdoor,sky:0x223344});assert.equal(requests.length,1);
  assert.equal(await env.set({...outdoor,mood:'studio',indoor:true}),'hdri');
  assert.ok(scene.background.isColor&&scene.environment===targets[1].texture);
  assert.ok(targets[0].disposed);
  env.dispose();assert.ok(targets[1].disposed&&scene.environment===null);
});
test('missing or invalid HDR is safe; stale weather load never overrides newer selection',async()=>{
  const missing=mockEnvironment(async()=>new Response(null,{status:204}));
  assert.equal(await missing.env.set(outdoor),'missing');
  assert.ok(missing.scene.background.isTexture&&missing.scene.environment===missing.scene.background);
  const malformed=mockEnvironment(async()=>new Response('not an HDR'));
  assert.equal(await malformed.env.set(outdoor),'fallback');assert.ok(malformed.scene.environment);
  const pending=[];
  const {scene,env,targets}=mockEnvironment((url,{signal})=>new Promise(resolve=>pending.push({resolve,signal})));
  const old=env.set(outdoor),next=env.set({...outdoor,mood:'night',weather:'night'});
  assert.ok(pending[0].signal.aborted);pending[1].resolve(browserResponse());await next;
  const night=scene.background;pending[0].resolve(browserResponse());assert.equal(await old,'cancelled');
  assert.equal(scene.background,night);assert.equal(env.debug().mood,'night');assert.equal(targets.length,1);
});
