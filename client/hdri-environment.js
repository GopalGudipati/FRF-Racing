// Local Radiance RGBE HDR environments. No runtime CDN or new dependency.
// Asset URLs are fixed, CC0 Poly Haven selections; see client/hdri/README.md.
import * as THREE from './vendor/three.module.min.js';
import {panoramaTexture} from './race-visuals.js';

export const HDRI_PRESETS=Object.freeze(Object.fromEntries(Object.entries({
  day:{asset:'kloppenheim_05_puresky',target:.42,exposure:1.0,sun:.64,hemi:.35},
  cloudy:{asset:'overcast_soil_puresky',target:.33,exposure:1.05,sun:.32,hemi:.5},
  sunset:{asset:'kloppenheim_06_puresky',target:.24,exposure:1.08,sun:.64,hemi:.4},
  night:{asset:'kloppenheim_02_puresky',target:.055,exposure:1.15,sun:.55,hemi:.55},
  studio:{asset:'studio_small_03',target:.30,exposure:1.0,sun:.12,hemi:.28}
}).map(([name,p])=>[name,Object.freeze({...p,file:p.asset+'_2k.hdr'})])));
export function selectHDRIPreset(weather,trackId,indoor=false){
  if(indoor)return 'studio';
  if(weather==='rain')return 'cloudy';
  if(weather==='dusk')return 'sunset';
  if(weather==='night')return 'night';
  if(trackId==='ice')return 'cloudy';
  if(['canyon','harbor','city'].includes(trackId))return 'sunset';
  return 'day';
}

const MAX_HDR_BYTES=32*1024*1024,MAX_WIDTH=4096,MAX_HEIGHT=2048;
export function decodeRadiance(input){
  const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
  if(!bytes.length||bytes.length>MAX_HDR_BYTES)throw Error('HDR file outside size budget');
  let cursor=0;
  const line=()=>{
    const start=cursor;
    while(cursor<bytes.length&&bytes[cursor]!==10&&cursor-start<1024)cursor++;
    if(cursor===bytes.length||bytes[cursor]!==10)throw Error('Invalid HDR header line');
    const value=new TextDecoder().decode(bytes.subarray(start,cursor++)).replace(/\r$/,'');
    if(cursor>8192)throw Error('HDR header too long');
    return value;
  };
  if(!/^#\?(RADIANCE|RGBE)$/.test(line()))throw Error('Not a Radiance RGBE file');
  let format=false;
  for(let s=line();s!=='';s=line())if(s==='FORMAT=32-bit_rle_rgbe')format=true;
  if(!format)throw Error('Unsupported HDR format');
  const orientation=/^([+-])Y\s+(\d+)\s+([+-])X\s+(\d+)$/.exec(line());
  if(!orientation)throw Error('Unsupported HDR scanline orientation');
  const height=Number(orientation[2]),width=Number(orientation[4]);
  if(width<2||height<1||width>MAX_WIDTH||height>MAX_HEIGHT||width!==height*2)throw Error('HDR must be a 2:1 panorama up to 4K');
  const rgbe=new Uint8Array(width*height*4),scan=new Uint8Array(width*4);
  const need=n=>{if(cursor+n>bytes.length)throw Error('Truncated HDR pixels');};
  const row=(y)=>orientation[1]==='-'?height-1-y:y; // store bottom-up (equirectangular v=0 is south)
  const col=(x)=>orientation[3]==='+'?x:width-1-x;
  const modern=()=>{
    need(4);return width>=8&&width<=32767&&bytes[cursor]===2&&bytes[cursor+1]===2&&(bytes[cursor+2]&128)===0;
  };
  if(!modern()){
    // Flat RGBE scanlines are also permitted; do not misread legacy run codes.
    if(bytes.length-cursor!==width*height*4)throw Error('Unsupported or truncated flat HDR');
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=(row(y)*width+col(x))*4;
      rgbe.set(bytes.subarray(cursor,cursor+4),i);cursor+=4;
    }
  }else for(let y=0;y<height;y++){
    if(!modern()||((bytes[cursor+2]<<8)|bytes[cursor+3])!==width)throw Error('Invalid HDR scanline width');
    cursor+=4;
    for(let c=0;c<4;c++)for(let x=0;x<width;){
      need(1);const code=bytes[cursor++],n=code>128?code-128:code;
      if(!n||x+n>width)throw Error('Invalid HDR RLE packet');
      if(code>128){need(1);scan.fill(bytes[cursor++],c*width+x,c*width+x+n);}
      else{need(n);scan.set(bytes.subarray(cursor,cursor+n),c*width+x);cursor+=n;}
      x+=n;
    }
    for(let x=0;x<width;x++){
      const i=(row(y)*width+col(x))*4;
      for(let c=0;c<4;c++)rgbe[i+c]=scan[c*width+x];
    }
  }
  if(cursor!==bytes.length)throw Error('Unexpected extra HDR pixels');
  return {width,height,rgbe};
}
function rgbeScale(exponent){return exponent?Math.pow(2,exponent-136):0;}
function luminance(r,g,b){return .2126*r+.7152*g+.0722*b;}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Normalize the 85th percentile of scene radiance, not the brightest sun.
// Keeps bright highlights in HDR and gives each mood intentionally different
// brightness while guarding grossly over/underexposed input files.
export function calibrateHDR({width,height,rgbe},preset){
  const samples=[],step=Math.max(1,Math.floor(Math.sqrt(width*height/18000)));
  let peak=0,brightest=-1,brightestIndex=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,s=rgbeScale(rgbe[i+3]);
    const r=rgbe[i]*s,g=rgbe[i+1]*s,b=rgbe[i+2]*s;
    peak=Math.max(peak,r,g,b);
    if(y>=height*.52&&luminance(r,g,b)>brightest){brightest=luminance(r,g,b);brightestIndex=y*width+x;}
    if(x%step===0&&y%step===0&&(preset.asset.startsWith('studio')||y>=height*.5)&&r+g+b>0)samples.push(luminance(r,g,b));
  }
  samples.sort((a,b)=>a-b);
  const p85=samples[Math.floor((samples.length-1)*.85)]||0;
  if(!p85||!Number.isFinite(peak))throw Error('HDR panorama has no usable light');
  // Limit individual extreme highlights during conversion, rather than
  // letting a single solar pixel darken the entire photograph.
  const scale=clamp(preset.target/p85,1e-12,1e12);
  const x=brightestIndex%width,y=Math.floor(brightestIndex/width);
  const az=((x+.5)/width-.5)*Math.PI*2,el=((y+.5)/height-.5)*Math.PI;
  // In r160 the equirectangular UV formula is atan(z,x) + PI, asin(y).
  const direction=[Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el)];
  // Average sky color near the horizon for fog blending.
  let fr=0,fg=0,fb=0,n=0;
  for(let yy=Math.floor(height*.52);yy<Math.ceil(height*.62);yy+=step)for(let xx=0;xx<width;xx+=step){
    const i=(yy*width+xx)*4,k=rgbeScale(rgbe[i+3])*scale;
    fr+=Math.min(1,rgbe[i]*k);fg+=Math.min(1,rgbe[i+1]*k);fb+=Math.min(1,rgbe[i+2]*k);n++;
  }
  return {scale,p85,peak,direction,fog:n?[fr/n,fg/n,fb/n]:[.3,.3,.3]};
}

export function hdrTexture(decoded,preset){
  const info=calibrateHDR(decoded,preset),{rgbe,width,height}=decoded;
  const data=new Uint16Array(rgbe.length);
  for(let i=0;i<rgbe.length;i+=4){
    const s=rgbeScale(rgbe[i+3])*info.scale;
    for(let c=0;c<3;c++)data[i+c]=THREE.DataUtils.toHalfFloat(Math.min(2048,rgbe[i+c]*s));
    data[i+3]=THREE.DataUtils.toHalfFloat(1);
  }
  const texture=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,THREE.HalfFloatType);
  texture.colorSpace=THREE.LinearSRGBColorSpace;texture.flipY=false;
  texture.mapping=THREE.EquirectangularReflectionMapping;
  texture.magFilter=texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;
  texture.needsUpdate=true;return {texture,info};
}

// Only the active HDR/PMREM are kept in GPU memory. The fallback is immediate,
// optional local fetch cannot block boot, and late replies cannot replace the
// latest weather/track selection. All resources are explicitly released.
export class LocalHDRIEnvironment{
  constructor(scene,renderer,{fetcher=fetch,buildPMREM=null,onChange=()=>{}}={}){
    this.scene=scene;this.renderer=renderer;this.fetcher=fetcher;this.onChange=onChange;
    this.buildPMREM=buildPMREM||((texture)=>{
      const gen=new THREE.PMREMGenerator(renderer);
      try{return gen.fromEquirectangular(texture);}finally{gen.dispose();}
    });
    this.key='';this.mood=null;this.status='fallback';this.resource=null;this.pending=null;this.info=null;
  }
  release(){if(this.resource){this.resource.target?.dispose();this.resource.texture?.dispose();this.resource=null;}}
  show(texture,environment,indoor){
    this.scene.background=indoor?new THREE.Color(0x20252d):texture;
    this.scene.backgroundIntensity=1;
    this.scene.environment=environment;
  }
  set({mood,sky,sun,weather,indoor=false}){
    const preset=HDRI_PRESETS[mood]||HDRI_PRESETS.day;
    const key=[mood,sky,sun,weather,indoor].join(':');
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=preset.exposure;
    if(key===this.key)return this.pending?.promise||Promise.resolve(this.status);
    if(this.status==='hdri'&&this.mood===mood&&this.resource?.target){
      this.key=key;this.show(this.resource.texture,this.resource.target.texture,indoor);return Promise.resolve(this.status);
    }
    this.pending?.controller.abort();this.pending=null;
    this.key=key;this.mood=mood;this.status='loading';this.info=null;
    const fallbackWeather=mood==='sunset'?'dusk':mood==='cloudy'?'rain':mood==='night'?'night':'clear';
    const texture=panoramaTexture(sky,sun,fallbackWeather);
    this.show(texture,texture,indoor);this.release();this.resource={texture};
    const controller=new AbortController();
    const current=()=>!controller.signal.aborted&&this.key===key;
    const promise=(async()=>{
      let loaded=null,target=null;
      try{
        const response=await this.fetcher(new URL('./hdri/'+preset.file,import.meta.url),{signal:controller.signal});
        if(!current())return 'cancelled';
        if(!response.ok||response.status===204){this.status='missing';return this.status;}
        if(Number(response.headers?.get('content-length')||0)>MAX_HDR_BYTES)throw Error('HDR file outside size budget');
        const bytes=await response.arrayBuffer();
        if(!current())return 'cancelled';
        loaded=hdrTexture(decodeRadiance(bytes),preset);
        target=this.buildPMREM(loaded.texture);
        if(!target?.texture)throw Error('PMREM unavailable');
        if(!current())return 'cancelled';
        this.show(loaded.texture,target.texture,indoor);this.release();
        this.resource={texture:loaded.texture,target};this.info=loaded.info;this.status='hdri';
        loaded=null;target=null;return this.status;
      }catch(err){
        if(current()){this.status='fallback';this.info=null;this.error=String(err.message||err);}
        return current()?this.status:'cancelled';
      }finally{
        target?.dispose();loaded?.texture.dispose();
        if(current()){this.pending=null;this.onChange(this);}
      }
    })();
    this.pending={controller,promise};return promise;
  }
  dispose(){
    this.pending?.controller.abort();this.pending=null;
    this.scene.background=null;this.scene.environment=null;this.release();this.key='';
  }
  debug(){return {mood:this.mood,status:this.status,file:HDRI_PRESETS[this.mood]?.file,exposure:this.renderer.toneMappingExposure,pmrem:this.status==='hdri'&&!!this.resource?.target,background:this.scene.background?.isTexture===true,width:this.resource?.texture.image.width||0,radianceScale:this.info?.scale??null};}
}
