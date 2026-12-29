import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../client/vendor/three.module.min.js';
import {generateHeightField,heightToNormal,proceduralTextures,applyProceduralSurface,setSurfaceAnisotropy,surfaceAnisotropy,SURFACE_DETAIL} from '../client/procedural-surfaces.js';
import {loadModels,staticModelInstances} from '../client/model-assets.js';
import {batchModel} from '../client/street-stream.js';

test('deterministic asphalt height field includes aggregate, cracks and patches; other surfaces are distinct',()=>{
  const a=generateHeightField('asphalt',128,77),b=generateHeightField('asphalt',128,77),c=generateHeightField('asphalt',128,78);
  assert.deepEqual(a.height,b.height);assert.notDeepEqual(a.height,c.height);
  assert.ok(a.cracks.some(v=>v>.6)&&a.patches.some(v=>v>.7));
  assert.ok(a.cracks.some(v=>v===0)&&a.patches.some(v=>v===0));
  for(const k of ['asphalt','sidewalk','wall']){
    const f=generateHeightField(k,128);
    assert.ok(f.height.every(Number.isFinite));assert.ok(new Set(f.height).size>1000);
    assert.ok(f.albedo.every((v,i)=>i%4!==3||v===255));
  }
  const wall=generateHeightField('wall',128);
  assert.ok(wall.cracks.every(v=>v===0));
  assert.notDeepEqual(wall.height,a.height);
});
test('wrapped central differences encode unit tangent normals, flat height and periodic edges',()=>{
  const size=32,h=new Float32Array(size*size).fill(.5),flat=heightToNormal(h,size,2);
  assert.deepEqual([...flat.slice(0,4)],[128,128,255,255]);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)h[y*size+x]=.5+.25*Math.sin(2*Math.PI*x/size);
  const pixels=heightToNormal(h,size,4);
  // At x=0 the slope includes the last pixel across the wrap, not a clamped edge.
  const dx=(h[1]-h[size-1])*4,expected=Math.round((1-dx/Math.hypot(1,dx))*127.5);
  assert.equal(pixels[0],expected);assert.ok(pixels[0]<128);assert.ok(pixels[(size/2)*4]>128);
  for(let i=0;i<pixels.length;i+=4){
    const length=Math.hypot(pixels[i]/127.5-1,pixels[i+1]/127.5-1,pixels[i+2]/127.5-1);
    assert.ok(Math.abs(length-1)<.012);
  }
});
test('normal data is linear and mipmapped; exact hardware anisotropy is applied without sharing GPU ownership',()=>{
  setSurfaceAnisotropy(16);assert.equal(surfaceAnisotropy(),16);
  for(const kind of Object.keys(SURFACE_DETAIL)){
    const a=proceduralTextures(kind),b=proceduralTextures(kind);
    assert.equal(a.normal.image.width,SURFACE_DETAIL[kind].size);
    assert.equal(a.normal.anisotropy,16);assert.equal(a.albedo.anisotropy,16);
    assert.equal(a.normal.colorSpace,THREE.NoColorSpace);assert.equal(a.albedo.colorSpace,THREE.SRGBColorSpace);
    assert.equal(a.normal.minFilter,THREE.LinearMipmapLinearFilter);
    assert.ok(a.normal.generateMipmaps&&a.normal.wrapS===THREE.RepeatWrapping&&a.normal.wrapT===THREE.RepeatWrapping);
    assert.notEqual(a.normal,b.normal);assert.equal(a.normal.image.data,b.normal.image.data);
    a.normal.dispose();a.albedo.dispose();b.normal.dispose();b.albedo.dispose();
  }
  setSurfaceAnisotropy(2);assert.equal(proceduralTextures('wall',false).normal.anisotropy,2);
  setSurfaceAnisotropy(1);
});
test('world shader preserves instancing, palette UV, normals and rotated independent samples',()=>{
  for(const [kind,opts] of [['asphalt',{albedo:true}],['sidewalk',{albedo:true}],['wall',{mask:true}]]){
    const material=applyProceduralSurface(new THREE.MeshStandardMaterial(),kind,opts);
    const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.ok(material.normalMap.isDataTexture&&material.userData.nonRepeatingWorldProjection);
    assert.equal(shader.uniforms.frfMetres.value,SURFACE_DETAIL[kind].metres);
    assert.match(shader.vertexShader,/frfWorld=instanceMatrix\*frfWorld/);
    assert.match(shader.fragmentShader,/texture2D\(normalMap,frfSecond\(p\)\)/);
    assert.match(shader.fragmentShader,/\.61803398875/);
    assert.match(shader.fragmentShader,/frfTangentFrame\(- vViewPosition|frfTangentFrame\(-vViewPosition/);
    assert.doesNotMatch(shader.fragmentShader,/#include <normal_fragment_maps>/);
    if(opts.mask){
      assert.match(shader.vertexShader,/#define FRF_SURFACE_MASK/);
      assert.match(shader.fragmentShader,/frfN.xy\*=vFrfMask/);
      assert.match(shader.fragmentShader,/#include <map_fragment>/);
    }else{
      assert.doesNotMatch(shader.fragmentShader,/#include <map_fragment>/);
      assert.match(shader.fragmentShader,/vFrfWorld.xz\/frfMetres/);
    }
  }
});
test('old GLB walls and the six-batch street get masonry detail; glass keeps its original PBR finish',async()=>{
  await loadModels(async url=>({ok:true,arrayBuffer:async()=>{const b=await readFile(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}));
  const instances=staticModelInstances('hotel',[{x:0,y:0,z:0}]);
  assert.ok(instances.some(m=>m.material.name==='Stone'&&m.material.normalMap));
  assert.ok(instances.some(m=>m.material.name==='WindowGlass'&&!m.material.normalMap));
  const walls=batchModel('hotel',m=>m.name!=='WindowGlass'),windows=batchModel('hotel',m=>m.name==='WindowGlass');
  const mask=walls.geometry.attributes.frfSurfaceMask;
  assert.ok(mask&&mask.count===walls.geometry.attributes.position.count);
  assert.ok(mask.array.some(v=>v===1)&&mask.array.some(v=>v===0));
  assert.ok(walls.material.normalMap&&walls.material.roughnessMap);
  assert.ok(!windows.material.normalMap&&!windows.geometry.attributes.frfSurfaceMask);
  assert.equal(walls.geometry.groups.length,0);assert.equal(windows.geometry.groups.length,0);
});
