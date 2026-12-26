import React,{useState,useSyncExternalStore} from 'react'
import {MonitorDown,Smartphone,Download,Share} from 'lucide-react'

const ua=navigator.userAgent
const ios=/iPhone|iPad|iPod/.test(ua)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)
const android=/Android/.test(ua)
const mobile=ios||android
const Device=mobile?Smartphone:MonitorDown
const standalone=matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)')
const secure=window.isSecureContext&&location.protocol!=='file:'
const installedKey='moya-smeta-installed',laterKey='moya-smeta-install-later'

// Событие может прийти до загрузки смет из IndexedDB. Панель и настройки
// используют один запрос браузера, который разрешено вызвать только один раз.
let state={prompt:null,pending:false,failed:false,installed:false,later:false}
try{state.installed=localStorage.getItem(installedKey)==='1'}catch{}
try{state.later=sessionStorage.getItem(laterKey)==='1'}catch{}
const listeners=new Set()
function subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
function update(patch){
 state={...state,...patch}
 for(const fn of listeners)fn()
}
function installed(){
 try{localStorage.setItem(installedKey,'1')}catch{}
 update({installed:true,prompt:null,pending:false})
}
function later(){
 try{sessionStorage.setItem(laterKey,'1')}catch{}
 update({later:true})
}
if(standalone.matches||navigator.standalone)installed()
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 if(standalone.matches||navigator.standalone)return
 // После удаления приложения браузер снова разрешает установку.
 try{localStorage.removeItem(installedKey)}catch{}
 update({prompt:event,installed:false,failed:false})
})
window.addEventListener('appinstalled',installed)
window.addEventListener('storage',event=>{
 if(event.key===installedKey)update({installed:event.newValue==='1',prompt:null})
})
standalone.addEventListener?.('change',()=>{if(standalone.matches)installed()})

async function install(){
 const event=state.prompt
 if(!event||state.pending)return
 update({prompt:null,pending:true})
 try{
  const choice=await event.prompt()??await event.userChoice
  if(choice?.outcome==='accepted')installed()
  else later()
 }catch{update({failed:true})}
 finally{update({pending:false})}
}

function Steps(){
 if(!secure)return <>Для установки откройте сайт по HTTPS. На компьютере с Windows можно запустить «Запустить.exe».</>
 if(ios)return <>В Safari нажмите <Share size={17}/> «Поделиться» → «На экран „Домой“». Если есть переключатель «Открыть как веб-приложение», включите его. Нажмите «Добавить».</>
 if(android)return <>В меню ⋮ браузера Chrome выберите «Установить и создать ярлык» или «Добавить на главный экран», затем «Установить».</>
 if(/Macintosh/.test(ua)&&/Version\/.+Safari\//.test(ua))return <>В Safari откройте «Файл» → «Добавить в Dock» и нажмите «Добавить».</>
 if(/Edg\//.test(ua))return <>В меню … Microsoft Edge выберите «Приложения» → «Установить этот сайт как приложение».</>
 return <>Откройте сайт в Chrome и нажмите значок установки в адресной строке. Или выберите в меню ⋮ «Транслировать, сохранить, поделиться» → «Установить страницу как приложение».</>
}

export function Install({settings=false}){
 const {prompt,pending,failed,installed,later:postponed}=useSyncExternalStore(subscribe,()=>state)
 const [help,showHelp]=useState(false)
 if(installed||standalone.matches||navigator.standalone||(!settings&&postponed))return null
 const guide=!prompt&&!pending&&(settings||help||failed)
 const manual=!pending&&!prompt&&(ios||!secure||!('onbeforeinstallprompt' in window))
 const instructions=<>{failed&&'Не удалось открыть окно установки. '}<Steps/></>
 if(settings)return <>
  <h3>Установка приложения</h3>
  {guide?<p className="hint">{instructions}</p>:<button type="button" disabled={pending} onClick={install}><Device/>Установить приложение</button>}
 </>
 return <section className="install" aria-labelledby="install-title">
  <span className="install-icon"><Device/></span>
  <div className="install-copy" aria-live="polite">
   <h2 id="install-title">{guide?'Как установить «МояСмета»':'Установить «МояСмета»?'}</h2>
   <p>{guide?instructions:mobile?'Открывайте сметы с главного экрана даже без интернета.':'Открывайте сметы с рабочего стола и работайте без интернета.'}</p>
  </div>
  <div className="install-actions">
   {!guide&&<button type="button" className="primary" disabled={pending} onClick={prompt?install:()=>showHelp(true)}>
    <Download size={18}/>{manual?'Как установить':'Установить'}
   </button>}
   <button type="button" className={guide?'':'plain'} onClick={later}>{guide?'Понятно':'Позже'}</button>
  </div>
 </section>
}
