import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {Box3,Vector3} from '../client/vendor/three.module.min.js';
import {MODEL_NAMES,loadModels,modelTemplate,instantiateCarModel,staticModelInstances,parseGLB} from '../client/model-assets.js';
import {buildWorld} from '../client/race-world.js';
import {TRACK_DEFS} from '../client/trackdefs.js';
import {CatmullRomCurve3} from '../client/vendor/three.module.min.js';
const fetcher=async url=>({ok:true,arrayBuffer:async()=>{const b=await readFile(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}});
await loadModels(fetcher);
function bounds(o) {o.updateMatrixWorld(true);return new Box3().setFromObject(o);}
test('all nine genuine GLB assets load and fit an offline transfer budget',async()=>{
  let bytes=0;
  for(const n of MODEL_NAMES){
    const file=new URL('../client/models/'+n+'.glb',import.meta.url);
    bytes+=(await stat(file)).size;
    const root=modelTemplate(n),b=bounds(root);
    assert.ok(Number.isFinite(b.min.x)&&Math.abs(b.min.y)<.025,n+' sits on ground');
    let count=0;
    root.traverse(o=>{if(o.isMesh){
      count+=o.geometry.index.count/3;assert.ok(o.geometry.attributes.normal);assert.ok(o.material.isMeshStandardMaterial);
      const idx=o.geometry.index.array;
      assert.ok(idx.every(i=>i<o.geometry.attributes.position.count));
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    }});
    assert.ok(count>100&&count<8000,n+' triangle budget: '+count);
  }
  assert.ok(bytes<2_000_000,'offline GLB budget');
  assert.throws(()=>parseGLB(new ArrayBuffer(24)),/Invalid GLB/);
});
test('car scale, +Z forward, distinct wheel origins and editable materials',()=>{
  for(const n of MODEL_NAMES.slice(0,5)){
    const a=instantiateCarModel(n,0x22d3ee,'stripe','#ffcc00');
    const b=bounds(a.root),s=b.getSize(new Vector3());
    assert.ok(s.x>=1.8&&s.x<=2.7&&s.z>=4.3&&s.z<=5.3&&s.y>=1.1&&s.y<=1.8,n);
    assert.equal(a.wheels.length,4);
    for(const w of a.wheels){const p=w.pivot.position;
      assert.ok(Math.abs(p.y-.4)<.01&&Math.abs(Math.abs(p.z)-1.45)<.01&&Math.abs(p.x)>.9);
      assert.equal(w.front,p.z>0);
      assert.equal(w.wheel.position.length(),0);
      w.wheel.rotation.x=1;assert.equal(w.pivot.rotation.x,0);
    }
    const front=a.root.getObjectByName('Headlights'),rear=a.root.getObjectByName('TailLights');
    assert.ok(bounds(front).getCenter(new Vector3()).z>1.6);
    assert.ok(bounds(rear).getCenter(new Vector3()).z< -1.6);
    assert.ok(a.root.getObjectByName('LiveryStripe').visible);
    assert.ok(!a.root.getObjectByName('LiveryTwin0').visible);
    if(n==='police')assert.equal(a.policeLamps.length,2);
    const another=instantiateCarModel(n,0xff3300,'none');
    assert.notEqual(a.paint,another.paint);assert.equal(another.root.getObjectByName('LiveryStripe').visible,false);
  }
});
test('street furniture and hotels retain real metre scale, lamp faces +Z',()=>{
  for(const [n,lo,hi] of [['hotel',15,19],['hotel-tower',20,24],['palm',5,6],['streetlight',4,5]]){
    const b=bounds(modelTemplate(n)),s=b.getSize(new Vector3());assert.ok(s.y>=lo&&s.y<=hi,n);
    if(n==='streetlight')assert.ok(b.max.z>1.2&&b.min.z>-.4);
  }
  const lamps=staticModelInstances('streetlight',[{x:100,y:0,z:0,rot:Math.PI/2},{x:0,y:0,z:100,rot:Math.PI}]);
  assert.ok(lamps.length>0&&lamps.every(m=>m.isInstancedMesh&&m.count===2));
  for(const track of TRACK_DEFS.filter(x=>['coast','city'].includes(x.id))){
    const c=new CatmullRomCurve3(track.points.map(([x,z])=>new Vector3(x,0,z)),true);
    const world=buildWorld(c.getSpacedPoints(240).slice(0,240),track.id);
    const models=world.group.children.filter(m=>m.userData.model);
    assert.ok(models.some(m=>m.userData.model==='hotel'));
    if(track.id==='coast')assert.ok(models.some(m=>m.userData.model==='palm'));
    else assert.ok(models.some(m=>m.userData.model==='hotel-tower'));
  }
});

test('exported PBR slots have distinct roughness, physical clearcoat and correct metal/dielectric response',async()=>{
  const roughnessByName=new Map();
  for(const name of MODEL_NAMES){
    const b=await readFile(new URL('../client/models/'+name+'.glb',import.meta.url));
    const data=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
    const materials=new Map();
    modelTemplate(name).traverse(o=>{if(o.isMesh)materials.set(o.material.name,o.material);});
    for(const [role,mat] of materials){
      assert.ok(mat.isMeshStandardMaterial,role);
      const r=data.materials.find(x=>x.name===role);
      assert.ok(r,role);
      assert.ok(Math.abs(mat.roughness-r.pbrMetallicRoughness.roughnessFactor)<1e-6,role);
      if(roughnessByName.has(role))assert.equal(mat.roughness,roughnessByName.get(role));else roughnessByName.set(role,mat.roughness);
      if(role==='Paint'){
        assert.ok(mat.isMeshPhysicalMaterial&&mat.clearcoat===1&&mat.clearcoatRoughness<.1);
        assert.equal(r.extensions.KHR_materials_clearcoat.clearcoatFactor,1);
      }
      if(['Alloy','Pole'].includes(role))assert.equal(mat.metalness,1);
      if(['Glass','WindowGlass','Rubber','Stone','Trim'].includes(role))assert.equal(mat.metalness,0);
      if(role==='Rubber')assert.ok(mat.roughness>.9&&Math.max(mat.color.r,mat.color.g,mat.color.b)<.025);
      if(['Glass','WindowGlass'].includes(role))assert.ok(mat.roughness<.12&&Math.max(mat.color.r,mat.color.g,mat.color.b)<.09);
      if(role==='Stone')assert.ok(mat.roughness>.85);
    }
  }
  assert.equal(new Set(roughnessByName.values()).size,roughnessByName.size);
  assert.ok(roughnessByName.size>=19);
});
