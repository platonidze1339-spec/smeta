const SCOPE=self.registration.scope
const PREFIX='moya-smeta:'+SCOPE+':'
const CACHE=PREFIX+'__VERSION__'
const FILES=__FILES__
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const store=await caches.open(CACHE)
 // Не переключаем открытые сметы на частично загруженную версию.
 await store.addAll(FILES.map(([url,integrity])=>new Request(new URL(url,SCOPE),{cache:'reload',integrity})))
})()))
self.addEventListener('message',e=>{
 if(e.data==='APPLY_UPDATE')e.waitUntil(self.skipWaiting())
})
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys()){
  const legacy=SCOPE===location.origin+'/'&&/^moya-smeta-[a-f0-9]{12}$/.test(key)
  if(legacy||(key.startsWith(PREFIX)&&key!==CACHE))await caches.delete(key)
 }
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(SCOPE))return
 const path=e.request.mode==='navigate'?'index.html':e.request.url
 e.respondWith(caches.open(CACHE).then(async c=>await c.match(path,{ignoreSearch:true})||fetch(e.request)))
})
