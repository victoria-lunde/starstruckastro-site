const CACHE='starstruck-shell-v7';
const SHELL=['/app/','/app/wordmark.png','/app/manifest.webmanifest','/app/icon-192.png','/app/icon-512.png','/app/install.js','/app/brand.css','/backend/point-catalog.js','/backend/collective-home.js','/app/auth-config.js','/backend/auth.js','/backend/release.css','/backend/birth-profile.js','/backend/engine-client.js','/backend/personal-insights.js','/backend/current-sky.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('starstruck-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 // Never cache personal chart payloads, location lookups, third-party requests, or user data.
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 if(req.mode==='navigate'&&url.pathname.startsWith('/app/')){
  event.respondWith(fetch(req).catch(()=>caches.match('/app/')));return;
 }
 if(SHELL.includes(url.pathname))event.respondWith(fetch(req).then(r=>{if(r.ok){const copy=r.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(req,copy)))}return r}).catch(()=>caches.match(req)));
});
