import React,{useEffect,useState} from 'react'
import {RefreshCw} from 'lucide-react'

// Скачивание выполняет service worker. Для перехода на новую версию
// ждём его активации и перезагружаем только вкладку, где нажали «Обновить».
export function UpdateNotice({blocked}){
 const [waiting,setWaiting]=useState(null)
 const [changed,setChanged]=useState(false)
 const [later,defer]=useState(false)
 const [applying,apply]=useState(false)
 const [error,fail]=useState(false)
 useEffect(()=>{
  const sw=navigator.serviceWorker
  if(!sw||location.protocol==='file:')return
  let registration,worker,interval,disposed=false,controller=sw.controller
  function activated(){
   if(controller&&controller!==sw.controller){
    setChanged(true)
    setWaiting(null)
   }
   controller=sw.controller
  }
  function inspect(){
   if(registration.waiting&&registration.active){
    setWaiting(registration.waiting)
    defer(false)
   }else if(worker?.state==='redundant')setWaiting(null)
  }
  function watch(){
   worker?.removeEventListener('statechange',inspect)
   worker=registration.installing
   worker?.addEventListener('statechange',inspect)
   inspect()
  }
  function check(){
   if(!document.hidden&&navigator.onLine&&!registration.installing)registration.update().catch(()=>{})
  }
  sw.addEventListener('controllerchange',activated)
  sw.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
   if(disposed)return
   registration=reg
   reg.addEventListener('updatefound',watch)
   watch()
   if(reg.active)check()
   interval=setInterval(check,5*60*1000)
   document.addEventListener('visibilitychange',check)
   window.addEventListener('online',check)
  }).catch(console.warn)
  return ()=>{
   disposed=true
   clearInterval(interval)
   sw.removeEventListener('controllerchange',activated)
   registration?.removeEventListener('updatefound',watch)
   worker?.removeEventListener('statechange',inspect)
   document.removeEventListener('visibilitychange',check)
   window.removeEventListener('online',check)
  }
 },[])

 useEffect(()=>{
  if(!applying)return
  if(changed){
   if(!blocked)location.reload()
   return
  }
  const timer=setTimeout(()=>{apply(false);fail(true)},12000)
  return ()=>clearTimeout(timer)
 },[applying,changed,blocked])

 function update(){
  fail(false)
  apply(true)
  if(!changed)waiting.postMessage('APPLY_UPDATE')
 }
 if(blocked||later||(!waiting&&!changed))return null
 return <section className="update panel" aria-labelledby="update-title">
  <div className="install-copy" role="status">
   <h2 id="update-title"><RefreshCw className={applying?'spin':''}/>{applying?'Обновляем приложение…':'Доступна новая версия'}</h2>
   <p>{error?'Не удалось применить обновление. Попробуйте ещё раз.':'Обновление загружено. Сметы сохранятся, а приложение перезапустится.'}</p>
  </div>
  <div className="install-actions">
   <button type="button" className="primary" disabled={applying} onClick={update}>Обновить</button>
   <button type="button" className="plain" disabled={applying} onClick={()=>defer(true)}>Позже</button>
  </div>
 </section>
}
