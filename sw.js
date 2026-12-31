/* FRF Race: versioned offline game shell. Never cache API responses or
   unrelated same-origin files. Bump CACHE_VERSION whenever shell files change. */
const CACHE_PREFIX = 'frf-shell-';
const CACHE_VERSION = CACHE_PREFIX + 'v19';
const SHELL = ['./', './index.html', './game.js', './client/trackdefs.js', './client/race-motion.js', './client/race-motion-blur.js', './client/race-visuals.js', './client/race-world.js', './client/model-assets.js', './client/street-stream.js', './client/procedural-surfaces.js', './client/hdri-environment.js', './client/race-shadows.js', './client/race-bloom.js', './client/race-reflections.js', './client/race-volumetrics.js',
  './client/models/sport.glb', './client/models/muscle.glb', './client/models/sedan.glb', './client/models/hatch.glb', './client/models/police.glb', './client/models/hotel.glb', './client/models/hotel-tower.glb', './client/models/palm.glb', './client/models/streetlight.glb', './style.css',
  './manifest.webmanifest', './icon.svg', './privacy.html', './terms.html', './client/vendor/three.module.min.js', './client/vendor/THREE-LICENSE.txt'];
const SHELL_URLS = new Set(SHELL.map(item => new URL(item, self.registration.scope).href));
// Optional user-downloaded files never gate shell installation. Cache only real HDR payloads.
const OPTIONAL_HDRI = new Set(['./client/hdri/kloppenheim_05_puresky_2k.hdr', './client/hdri/overcast_soil_puresky_2k.hdr', './client/hdri/kloppenheim_06_puresky_2k.hdr', './client/hdri/kloppenheim_02_puresky_2k.hdr', './client/hdri/studio_small_03_2k.hdr'].map(item=>new URL(item,self.registration.scope).href));

self.addEventListener('install', ev => {
  // Installation must fail if any required asset is unavailable; an existing
  // working offline cache remains active instead of being silently replaced.
  ev.waitUntil(caches.open(CACHE_VERSION)
    .then(cache => cache.addAll(SHELL))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION)
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', ev => {
  if(ev.request.method!=='GET')return;
  if(OPTIONAL_HDRI.has(ev.request.url)){
    ev.respondWith(caches.open(CACHE_VERSION).then(async cache=>{
      try{
        const response=await fetch(ev.request);
        if(response.status===200&&/^(image\/vnd\.radiance|application\/octet-stream|image\/x-hdr)/i.test(response.headers.get('content-type')||'')&&Number(response.headers.get('content-length')||0)<=32*1024*1024){
          await cache.put(ev.request,response.clone()).catch(()=>{});return response;
        }
        if(response.status===204||response.status===404)return new Response(null,{status:204});
        return (await cache.match(ev.request))||new Response(null,{status:204});
      }catch{return (await cache.match(ev.request))||new Response(null,{status:204});}
    }));return;
  }
  if (!SHELL_URLS.has(ev.request.url)) return;
  // Serve the coherent installed shell (including the pinned engine) without
  // a network round trip. Updates arrive through a new worker/cache version.
  ev.respondWith(caches.open(CACHE_VERSION).then(async cache => {
    const cached = await cache.match(ev.request);
    if (cached) return cached;
    try {
      const response = await fetch(ev.request);
      if (response.ok) await cache.put(ev.request, response.clone()).catch(() => {});
      return response;
    } catch {
      return new Response('Offline game asset unavailable; reconnect and reload.', { status: 503 });
    }
  }));
});
