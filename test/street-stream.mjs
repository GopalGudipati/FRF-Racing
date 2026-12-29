import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../client/vendor/three.module.min.js';
import {TRACK_DEFS} from '../client/trackdefs.js';
import {loadModels,modelTemplate} from '../client/model-assets.js';
import {batchModel,streetPlacements,createStreet,streetBlockers} from '../client/street-stream.js';
import {corridorDistance,buildWorld} from '../client/race-world.js';
await loadModels(async url=>({ok:true,arrayBuffer:async()=>{const b=await readFile(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}));
function route(id){
  const t=TRACK_DEFS.find(t=>t.id===id),c=new THREE.CatmullRomCurve3(t.points.map(p=>new THREE.Vector3(p[0],0,p[1])),true),length=c.getLength();
  return {samples:c.getSpacedPoints(600).slice(0,600),tangents:Array.from({length:600},(_,i)=>c.getTangentAt(i/600)),length};
}
test('full street is dense, deterministic, outside playable corridor and respects natural biomes',()=>{
  for(const theme of ['coast','city','harbor','ice','forest','canyon']){
    const {samples,tangents,length}=route(theme),a=streetPlacements(samples,tangents,length,19,theme);
    assert.deepEqual(a,streetPlacements(samples,tangents,length,19,theme));
    assert.ok(a.streetlight.length>=180);
    assert.ok(a.sedan.length+a.hatch.length>=160);
    for(const [kind,items] of Object.entries(a))for(const p of items)assert.ok(corridorDistance(samples,p.x,p.z)>19+(kind==='hotel'?16:kind==='palm'?9:kind==='streetlight'?1:5));
    if(theme==='coast'||theme==='city'){
      assert.ok(a.palm.length>=190&&a.hotel.length*80>=1000);
      assert.ok(new Set(a.palm.map(p=>p.sy)).size>100&&new Set(a.palm.map(p=>p.rx)).size>100);
    }else if(['ice','forest','canyon'].includes(theme))assert.equal(a.palm.length,0);
  }
});
test('PBR atlas merges each model kind to one geometry and one material, while preserving slots',()=>{
  for(const n of ['palm','streetlight','sedan','hatch','hotel']){
    const a=batchModel(n);assert.ok(a.material.isMeshStandardMaterial);
    assert.equal(a.geometry.groups.length,0);
    assert.ok(a.geometry.index.count>0&&a.material.roughnessMap===a.material.metalnessMap);
    const atlas=a.material.roughnessMap.image.data;
    assert.ok(new Set(Array.from(atlas).filter((_,i)=>i%4===1)).size>=2);
    assert.ok(a.geometry.attributes.normal.count===a.geometry.attributes.position.count);
    if(n==='sedan'||n==='hatch')assert.ok(a.material.isMeshPhysicalMaterial&&a.material.clearcoatMap);
    let all=0;modelTemplate(n).traverse(o=>{if(o.isMesh)all+=o.geometry.index.count;});
    assert.ok(a.geometry.index.count<=all);
  }
});
test('camera recycling is bounded, retains visible matrices and handles reverse/photo view',()=>{
  const {samples,tangents,length}=route('coast'),world=createStreet(samples,tangents,length,19,'coast');
  const camera=new THREE.PerspectiveCamera();camera.position.set(0,4,0);camera.lookAt(0,4,100);
  world.update(camera,300,0,true);const initial=world.stats();
  assert.equal(initial.batches,6);assert.ok(initial.active.windows>500);
  const pool=world.pools.palm,buffer=pool.meshes[0].instanceMatrix.array;
  const matrix=new THREE.Matrix4();
  for(let turn=0;turn<16;turn++){
    camera.position.copy(samples[(turn*43)%600]);camera.position.y=4;
    camera.lookAt(samples[(turn*43+35)%600]);world.update(camera,240,0,true);
    for(const p of Object.values(world.pools)){
      assert.ok(p.active<=p.items.length);
      for(let i=0;i<p.active;i++){
        assert.equal(p.reverse[p.slots[i]],i);p.meshes[0].getMatrixAt(i,matrix);
        for(let j=0;j<16;j++)assert.ok(Math.abs(matrix.elements[j]-p.matrices[p.slots[i]].elements[j])<.0001);
      }
      assert.ok(p.meshes.every(m=>m.count===p.active&&m.isInstancedMesh));
    }
  }
  assert.equal(pool.meshes[0].instanceMatrix.array,buffer);assert.ok(world.stats().recycled>100);
  camera.position.set(0,190,.01);camera.lookAt(0,0,0);world.update(camera,420,0,true);
  assert.ok(world.stats().active.palm>0);
});

test('new frontage avoids existing district buildings and the starting grandstand',()=>{
  const {samples,tangents,length}=route('city'),world=buildWorld(samples,'city');
  const blockers=streetBlockers(samples,tangents,world),street=createStreet(samples,tangents,length,19,'city',world);
  assert.ok(street.stats().total.windows>=800);
  for(const p of street.pools.hotel.items)for(const b of blockers)assert.ok(Math.hypot(p.x-b.x,p.z-b.z)>=b.radius+5.5);
  assert.ok(street.pools.sedan.items.every(p=>Math.hypot(p.x-blockers[0].x,p.z-blockers[0].z)>=blockers[0].radius+2.6));
});
