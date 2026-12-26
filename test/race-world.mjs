import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CatmullRomCurve3,Vector3} from '../client/vendor/three.module.min.js';
import {TRACK_DEFS} from '../client/trackdefs.js';
import {corridorDistance,makeTerrainSampler,terrainGeometry,pavedRibbonGeometry,buildWorld,applyWorldQuality} from '../client/race-world.js';
import {SPORT_SECTIONS,refineSections,loftGeometry,softLightTexture} from '../client/race-visuals.js';

function track(def){
  const c=new CatmullRomCurve3(def.points.map(([x,z])=>new Vector3(x,0,z)),true);
  return {samples:c.getSpacedPoints(240).slice(0,240),tangents:Array.from({length:240},(_,i)=>c.getTangentAt(i/240)),length:c.getLength()};
}
test('nearest segment clearance includes wrap-around and between vertices',()=>{
  const pts=[{x:0,z:0},{x:10,z:0},{x:10,z:10},{x:0,z:10}];
  assert.equal(corridorDistance(pts,5,0),0);
  assert.equal(corridorDistance(pts,-2,5),2);
  assert.equal(corridorDistance(pts,5,5),5);
});
test('every terrain is below the track corridor and rises only safely outside',()=>{
  for(const def of TRACK_DEFS){
    const {samples}=track(def),sampler=makeTerrainSampler(samples,def.id);
    for(const p of samples){
      assert.ok(sampler.heightAt(p.x,p.z)<0);
      assert.ok(sampler.heightAt(p.x+19,p.z)<0);
    }
    if(['coast','canyon','forest','ice'].includes(def.id)){
      const g=terrainGeometry(samples,def.id,19,480,48),p=g.attributes.position;
      let above=0;
      for(let i=0;i<p.count;i++){
        if(corridorDistance(samples,p.getX(i),p.getZ(i))<30)assert.ok(p.getY(i)<0);
        if(p.getY(i)>2)above++;
      }
      assert.ok(above>100,def.id);g.dispose();
    }
  }
});
test('paved ribbon has tire-wear colors, upward normals and a closed position seam',()=>{
  const t=track(TRACK_DEFS[0]),across=24;
  const g=pavedRibbonGeometry(t.samples,t.tangents,10,t.length,across);
  const p=g.attributes.position,c=g.attributes.color,n=g.attributes.normal;
  assert.equal(p.count,(t.samples.length+1)*(across+1));
  assert.ok(n.getY(30)>.99);
  assert.ok(c.getX(6)<1&&c.getX(6)!==c.getX(12));
  for(let j=0;j<=across;j++){
    const i=t.samples.length*(across+1)+j;
    assert.equal(p.getX(j),p.getX(i));assert.equal(p.getZ(j),p.getZ(i));
    assert.equal(c.getX(j),c.getX(i));
  }
  g.dispose();
});
test('world themes produce bounded instanced scenery and water outside track',()=>{
  for(const def of TRACK_DEFS){
    const {samples}=track(def),w=buildWorld(samples,def.id);
    assert.equal(w.theme,def.id);
    const instances=w.group.children.filter(m=>m.isInstancedMesh);
    assert.ok(instances.length>0 && instances.length<=5);
    assert.ok(instances.reduce((n,m)=>n+m.count,0)<1500);
    const before=instances.map(m=>m.count);
    applyWorldQuality(w,2);
    for(let i=0;i<instances.length;i++) {
      if(instances[i].userData.worldPopulation!==undefined)assert.ok(instances[i].count<before[i]);
      else assert.equal(instances[i].count,before[i]);
    }
    applyWorldQuality(w,0);
    assert.deepEqual(instances.map(m=>m.count),before);
    if(w.water)assert.ok(w.water.position.x-w.water.geometry.parameters.width/2>Math.max(...samples.map(p=>p.x))+40);
    w.group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}if(o.isInstancedMesh)o.dispose();});
  }
  assert.equal(buildWorld(track(TRACK_DEFS[0]).samples,'custom').group.children.length,0);
});
test('refined shells keep extrema and original dimensions with higher valid tessellation',()=>{
  const fine=refineSections(SPORT_SECTIONS);
  assert.equal(fine.length,(SPORT_SECTIONS.length-1)*4+1);
  assert.deepEqual(fine[0],SPORT_SECTIONS[0]);assert.deepEqual(fine.at(-1),SPORT_SECTIONS.at(-1));
  for(let k=0;k<fine.length;k++){
    const section=SPORT_SECTIONS[Math.floor(k/4)],next=SPORT_SECTIONS[Math.min(SPORT_SECTIONS.length-1,Math.floor(k/4)+1)];
    for(let j=1;j<4;j++)assert.ok(fine[k][j]>=Math.min(section[j],next[j])-1e-8&&fine[k][j]<=Math.max(section[j],next[j])+1e-8);
  }
  const g=loftGeometry(fine,32);assert.ok(g.index.count/3>2000);g.dispose();
  const t=softLightTexture();const a=t.image.data;
  assert.ok(a[3]===0 && a[(32*64+32)*4+3]>200);t.dispose();
});
