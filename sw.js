const SCOPE=self.registration.scope
const PREFIX='moya-smeta:'+SCOPE+':'
const CACHE=PREFIX+'21a0898e201e'
const FILES=[["assets/192.png","sha256-ztiN9Z1HyNLU0mTDnCRJwLnH6rnxePd3Gf8vcdXLDgI="],["assets/512.png","sha256-q7ZE/x/x2GqEoKHNep2RyFpEsxjIExUnZJGZcAmA4SA="],["assets/app.css","sha256-qkxSCvFb8uEpsLNR9m2/3ZgAlwTQsCdPzUFZceuN6Ow="],["assets/app.js","sha256-S+t73GvDf2xCvA5vkbTySTwBVdyFfYJCEJ02eyRjj/g="],["assets/cloud.js","sha256-QJLr6UwFVu+qDEOUrGDSMQVs2bepaD8Od7DQLPORChI="],["assets/house.svg","sha256-P3hkWaoU8NtWEBW1ZXJzSwtwOpHrc2Qg0IZki8TDZzs="],["assets/icon.svg","sha256-7JOQSC/Rchl7sjidDDT3qXvRoH/88YJmOXFAv8DH8G4="],["assets/inter-cyrillic-400-normal.woff2","sha256-8LtYZFnOjwmyOChQQPF+Pp6VOLLFp6rgd1GU4zw2w8M="],["assets/inter-cyrillic-500-normal.woff2","sha256-t3qG7Baq3BV/SpnoiY1xzXXqJkdT2b3xP5YvjDmIy7A="],["assets/inter-cyrillic-600-normal.woff2","sha256-bCo3+Cpna81EG3NeTizaTtuIc6BZq5w2KoTwcR8lcEE="],["assets/inter-cyrillic-700-normal.woff2","sha256-WReHHTzJcNjOGVEBy/ZcH2jslIAi62BwAwNCu37fs7s="],["assets/inter-latin-400-normal.woff2","sha256-iQmQSrbIcuuZQJNIKoiijsos2VkS17b+zXIQOw3Aftw="],["assets/inter-latin-500-normal.woff2","sha256-83efHvzMS9zfnAoCq5W/a9CS7QnEjAjO3HJYie3R0Z8="],["assets/inter-latin-600-normal.woff2","sha256-+aBuec06KiCVHA8OKPZt0ObT/ac5EdZAohJcj8t48ho="],["assets/inter-latin-700-normal.woff2","sha256-b1ZAn9PWS7hffQcLziB0nbLWa21jzsWGzCLRx2G+JJE="],["assets/mask.png","sha256-hM2uUf8oskx2Ha0yinBAy915ZIxxPbtEoXQwKFqATnc="],["assets/vendor/exceljs.min.js","sha256-fknaaFiOJQ27i7oZDSyqirN4fMAoS9odiy+AXE33Qsk="],["assets/vendor/pdfmake.min.js","sha256-wv06XiTbCWyRObt9Jmdl3kM7C4ZtA7o1bC702a4aU7c="],["assets/vendor/vfs_fonts.js","sha256-+R21aQQA/IUVNsOpMi+CJhn46faBq+QgE+Vy2I08Hzg="],["index.html","sha256-ePU3GkplJbX9UmC+FsOdAdmg/YoXCh8ORzV2S4IN8hA="],["manifest.webmanifest","sha256-8z4Zmm7OVUWK5LTTTiF3Y+4zLDD0+2tgF/UXpD33WOs="]]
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
