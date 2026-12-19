const key='aile-direct-offline-1'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(key)
 await c.add('./offline.html')
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys()) if(k.startsWith('aile-direct-offline-')&&k!==key)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.mode==='navigate'&&new URL(e.request.url).origin===location.origin)
  e.respondWith(fetch(e.request).then(r=>r.status>=500?caches.match('./offline.html'):r).catch(()=>caches.match('./offline.html')))
})
