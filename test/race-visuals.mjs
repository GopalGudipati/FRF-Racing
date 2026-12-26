import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SPORT_SECTIONS,MUSCLE_SECTIONS,SPORT_CABIN,MUSCLE_CABIN,loftGeometry,roofStripeGeometry,roadTexture,panoramaTexture,weatherSurface,wheelFaceGeometry,facadeTexture} from '../client/race-visuals.js';
test('original shells are closed indexed meshes with finite outward normals and distinct silhouettes',()=>{
  for(const sections of [SPORT_SECTIONS,MUSCLE_SECTIONS,SPORT_CABIN,MUSCLE_CABIN]){
    const g=loftGeometry(sections),p=g.attributes.position,n=g.attributes.normal;
    assert.equal(p.count,sections.length*16+2);
    assert.ok([...n.array].every(Number.isFinite));
    assert.equal(g.index.count/3,sections.length*32);
    assert.ok(n.getY(16)>0);assert.ok(n.getX(20)>0);
    const edges=new Map();const ids=g.index.array;
    for(let i=0;i<ids.length;i+=3)for(let j=0;j<3;j++){
      const a=ids[i+j],b=ids[i+(j+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(',');
      edges.set(key,(edges.get(key)||0)+1);
    }
    assert.ok([...edges.values()].every(v=>v===2));g.dispose();
  }
  assert.notDeepEqual(SPORT_SECTIONS,MUSCLE_SECTIONS);
});
test('livery follows sculpted roof and has upward normals',()=>{
  const g=roofStripeGeometry(SPORT_SECTIONS,.30,.23);
  assert.ok(g.attributes.normal.getY(2)>.8);
  assert.ok(g.attributes.position.getY(2)>.7);
  g.dispose();
});
test('procedural surfaces are deterministic and weather changes roughness without changing geometry',()=>{
  const a=roadTexture(2,32),b=roadTexture(2,32),c=roadTexture(3,32);
  assert.deepEqual(a.image.data,b.image.data);assert.notDeepEqual(a.image.data,c.image.data);
  assert.ok(weatherSurface('rain').roughness<weatherSurface('clear').roughness);
  assert.ok(weatherSurface('rain').envMapIntensity>weatherSurface('clear').envMapIntensity);
  const facade=facadeTexture();assert.equal(facade.image.data.length,128*128*4);
  for(const t of [a,b,c,facade])t.dispose();
});
test('panorama uses distinct atmospheres and valid RGBA data',()=>{
  const a=panoramaTexture(0x8ec9ee,0xfff2d9,'clear',64,32);
  const b=panoramaTexture(0x0b1026,0x8fb0ff,'night',64,32);
  assert.equal(a.image.data.length,64*32*4); assert.notDeepEqual(a.image.data,b.image.data);
  assert.ok(a.image.data.filter((v,i)=>i%4===3).every(v=>v===255));
  a.dispose();b.dispose();
});
test('wheel face is a single geometry with matching vertex colors and opposite axle offsets',()=>{
  const a=wheelFaceGeometry(-1),b=wheelFaceGeometry(1);
  assert.equal(a.attributes.position.count,a.attributes.color.count);
  assert.equal(a.attributes.position.count,b.attributes.position.count);
  assert.ok(a.boundingSphere.center.x<0 && b.boundingSphere.center.x>0);
  a.dispose();b.dispose();
});
