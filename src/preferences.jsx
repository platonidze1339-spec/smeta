import React,{useState,useEffect} from 'react'
import {Modal} from './ui.jsx'
import {Install} from './install.jsx'
import {storage,getItem,setItem,removeItem} from './storage.js'
import {today,validate} from './model.mjs'
import {download,load} from './output.js'
import {Cloud,Download,Upload,HelpCircle,RefreshCw} from 'lucide-react'
let client
async function connect(cfg){
 await load('assets/cloud.js')
 if(!client)client=window.smetaClient(cfg.url,cfg.key,storage)
 return client
}
const stringify=value=>JSON.stringify(value,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v)
function snapshot(data){
 const {current,...other}=data
 return stringify(other)
}
export async function trySync(data,choice,stillCurrent,start){
 const cfg=await getItem('connection')
 if(!cfg)return {state:'off'}
 if(!navigator.onLine)throw Error('Нет сети')
 start()
 const db=await connect(cfg)
 const {data:{session}}=await db.auth.getSession()
 if(!session||session.user.id!==cfg.user)throw Error('Войдите заново')
 const table=()=>db.from('smeta_workspace')
 const {data:remote,error}=await table().select('*').eq('user_id',cfg.user).maybeSingle()
 if(error)throw error
 const local=snapshot(data),revision=remote?.revision||0
 const base=await getItem('base-'+cfg.user)
 const equal=remote&&local===snapshot(remote.payload)
 const fresh=data.docs.length===1&&data.docs[0].sample&&!data.custom.length&&!data.contractor&&!base&&!choice
 const conflict={state:'conflict'}
 if(!stillCurrent())return conflict
 if(remote&&!equal&&choice!=='push'){
  if(choice==='pull'||fresh||base?.content===local){
   const pull=validate(remote.payload)
   await setItem('base-'+cfg.user,{revision,content:snapshot(pull)})
   return {state:'ok',pull}
  }
  if(base?.revision!==revision)return conflict
 }
 if(!equal){
  const payload={payload:data,revision:revision+1,updated_at:new Date().toISOString()}
  const req=remote?table().update(payload).eq('revision',revision).eq('user_id',cfg.user):table().insert({...payload,user_id:cfg.user})
  const res=await req.select('revision')
  if(res.error?.code==='23505'||!res.error&&!res.data?.length)return conflict
  if(res.error)throw res.error
 }
 await setItem('base-'+cfg.user,{revision:equal?revision:revision+1,content:local})
 return {state:'ok'}
}
function backup(data){
 download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'Мои сметы '+today()+'.json')
}
export function SettingsPanel({close,save,data,restore,cloudModal,help}){
 const [name,set]=useState(data.contractor),[error,fail]=useState('')
 return <Modal title="Настройки" close={close} submit={()=>save(name)}>
 <label>Исполнитель для новых смет<textarea value={name} onChange={e=>set(e.target.value)} maxLength={1200} placeholder="ФИО, организация, реквизиты"/></label>
 <h3>Хранение и перенос</h3>
 <p className="hint">Сметы сохраняются в этом браузере. Скачайте копию перед очисткой данных или сменой компьютера.</p>
 <div className="actions">
 <button type="button" onClick={()=>backup(data)}><Download/>Скачать копию</button>
 <button type="button" onClick={()=>document.getElementById('restore').click()}><Upload/>Восстановить</button>
 <input id="restore" type="file" accept=".json" hidden onChange={async e=>{
 const file=e.target.files[0];if(!file)return
 try{restore(validate(JSON.parse(await file.text())))}catch{fail('Не удалось прочитать файл резервной копии.')}
 e.target.value=''
 }}/>
 </div>
 {error&&<p className="red">{error}</p>}
 <div className="actions"><button type="button" onClick={cloudModal}><Cloud/>Синхронизация</button><button type="button" onClick={help}><HelpCircle/>Помощь</button></div>
 <Install settings/>
 </Modal>
}
export function CloudPanel({close,prefs,cloud,sync,setCloud,data}){
 const [cfg,set]=useState(null),[error,fail]=useState(''),[pending,wait]=useState(false),[choice,choose]=useState('')
 useEffect(()=>{getItem('connection').then(set)},[])
 async function login(){
  const form=document.querySelector('dialog form')
  const {url,key,email,password}=Object.fromEntries(new FormData(form))
  fail('');wait(true)
  try{
   const host=new URL(url.trim())
   if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(host.origin))throw Error('Нужен адрес https://ваш-проект.supabase.co')
   if(!/^sb_publishable_/.test(key.trim()))throw Error('Используйте публичный ключ sb_publishable_…')
   const settings={url:host.origin,key:key.trim(),email:email.trim()}
   client=null
   const db=await connect(settings)
   const result=await db.auth.signInWithPassword({email:settings.email,password})
   if(result.error)throw Error('Не удалось войти. Проверьте проект, почту и пароль.')
   settings.user=result.data.user.id
   await setItem('connection',settings);set(settings)
   await sync(true)
  }catch(e){fail(e.message)}finally{wait(false)}
 }
 async function logout(){
  try{await client?.auth.signOut({scope:'local'})}catch{}
  await removeItem('connection');await removeItem('smeta-auth');client=null;set(null);setCloud('off')
 }
 return <Modal title="Синхронизация" close={close} back={prefs} submit={cfg||pending?null:login} save="Войти и синхронизировать">
 {cfg?<><b>{cfg.email}</b>
 <p className="hint">{{ok:'Данные синхронизированы.',sync:'Идёт обмен данными…',conflict:'Есть две версии. Сохраните местную копию и выберите, какие сметы и справочник оставить на обоих устройствах.',error:'Обмен не удался. Проверьте сеть и таблицу Supabase. При необходимости выйдите и войдите снова.'}[cloud]}</p>
 <div className="actions">{cloud==='conflict'?<>
 <button type="button" onClick={()=>backup(data)}>Скачать местную копию</button>
 <button type="button" onClick={()=>choose('pull')}>Взять из облака</button>
 <button type="button" onClick={()=>choose('push')}>Оставить местные</button>
 {choice&&<button type="button" className="danger" onClick={()=>{sync(true,choice);choose('')}}>{choice==='push'?'Заменить облачную версию':'Заменить местные данные'}</button>}</>:<button type="button" disabled={cloud==='sync'} onClick={()=>sync(true)}><RefreshCw/>Синхронизировать</button>}
 <button type="button" disabled={cloud==='sync'} onClick={logout}>Выйти</button></div>
 <p className="hint">При выходе сметы остаются на устройстве.</p></>:<>
 <p>Сейчас сметы хранятся на устройстве. Для обмена между устройствами нужен свой проект Supabase.</p>
 <p className="hint">Выполните supabase/setup.sql и создайте пользователя в Authentication. Вход включает автоматическую синхронизацию всех смет и справочника.</p>
 <div className="fields">
 <label className="span">Адрес проекта<input name="url" type="url" placeholder="https://….supabase.co" required/></label>
 <label className="span">Публичный ключ<input name="key" placeholder="sb_publishable_…" required/></label>
 <label>Электронная почта<input type="email" name="email" autoComplete="username" required/></label>
 <label>Пароль<input type="password" name="password" autoComplete="current-password" required/></label></div>
 {pending&&<p>Подключение…</p>}{error&&<p className="red">{error}</p>}</>}
 </Modal>
}
export function Help({close}){
 return <Modal title="Как пользоваться" close={close}>
 <h3>1. Начните со сметы</h3><p>Первый документ — пример с условными ценами. Нажмите «Новая смета» или сделайте копию в «Мои сметы». Для изменения данных нажмите название.</p>
 <h3>2. Добавьте работы и материалы</h3><p>В «Добавить позицию» выберите или создайте раздел. Для нестандартной единицы измерения нажмите «Своя». Чтобы исправить пример в справочнике, нажмите карандаш. Уже добавленные в сметы позиции не изменятся.</p>
 <h3>3. Проверьте расчёт</h3><p>Количество и цену можно менять в таблице. Допускаются запятая и точка. Стрелка влево отменяет последнее изменение.</p>
 <p>В «Настроить расчёт» выберите проценты или рубли для каждой строки. Проценты расходов и прибыли считаются от суммы позиций. Для транспорта можно выбрать только материалы. Доставка и транспорт складываются, поэтому вносите один расход один раз. Скидка применяется после начислений, аванс считается от итога с учётом НДС.</p>
 <h3>4. Передайте заказчику</h3><p>В «Экспорт» выберите PDF для отправки или Excel для редактирования. Примечание попадёт в документ. Печатать можно кнопкой «Печать».</p>
 <h3>5. Рассчитайте площадь</h3><p>В «Комнатах» укажите размеры и площадь проёмов. Нажмите на результат, чтобы создать позицию. В существующей позиции выберите «Взять количество из обмеров». При изменении размеров перенесите новое количество в позицию повторно.</p>
 <h3>6. Следите за расходами</h3><p>В «Расходах» нажмите на план, чтобы задать свой бюджет. Вносите фактические расходы и оплаты заказчика, включая аванс. Заработок равен разнице между полученными и потраченными деньгами. Журнал виден только в приложении и в резервной копии.</p>
 <h3>7. Вернитесь к предыдущей версии</h3><p>В «Истории» выберите состояние до нужного изменения и нажмите «Восстановить». Вернутся также обмеры, расходы и оплаты. Доступны последние 30 версий каждой сметы.</p>
 <p className="hint">Сметы сохраняются автоматически. В настройках можно скачать резервную копию всех смет или включить синхронизацию.</p>
 </Modal>
}
