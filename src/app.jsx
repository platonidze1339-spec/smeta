import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {FolderOpen,BookOpen,Plus,Settings,CloudCheck,CloudOff,LoaderCircle,ChevronDown,ChevronUp,MapPin,UserRound,Pencil,Printer,Download,FileText,FileSpreadsheet,FolderPlus,Undo2,Redo2,Check,ArrowUp,ArrowDown,Trash2,Copy,SlidersHorizontal,NotebookPen,CalendarDays,HelpCircle,MoreHorizontal,RefreshCw,HardDrive,Cloud,Minus} from 'lucide-react'
import {newDoc,fresh,validate,group,uid,rub,fmt,kinds,states,lineTotal,sumGroup,dateStr,totals,today,isPreset,saveLibraryRow,revise,snapshotDoc,describeEdit} from './model.mjs'
import {ProjectTools,ProjectDialog} from './project.jsx'
import {openDB,getItem,setItem} from './storage.js'
import {Icon,Menu,Modal,NumberField,Details,GroupEditor,Charges,RowEditor,Library,Archive} from './ui.jsx'
import {SettingsPanel,CloudPanel,Help,trySync} from './preferences.jsx'
import {Install} from './install.jsx'
import {UpdateNotice} from './update.jsx'
import {output} from './output.js'

const root=createRoot(document.getElementById('root'))
const host=document.querySelector('title')
const nextNum=docs=>String(1+Math.max(0,...docs.map(d=>/^\d{1,8}$/.test(d.num)?Number(d.num):0))).padStart(3,'0')
function swap(list,index,delta){
 const a=[...list]
 a.splice(index+delta,0,...a.splice(index,1));return a
}
function App({initial}){
 const [data,setData]=useState(initial)
 const [modal,show]=useState(null), [fold,collapse]=useState([]),[status,signal]=useState('ok'),[alert,notify]=useState(''),[busy,wait]=useState('')
 const [history,hist]=useState({past:[],future:[]})
 const [cloud,setCloud]=useState('off')
 const current=useRef(data),stack=useRef(history), timer=useRef(),counter=useRef(0),lastEdit=useRef(''),syncTimer=useRef(),loading=useRef(false),modalRef=useRef(null)
 const d=data.docs.find(x=>x.id===data.current)
 const t=totals(d)
 const close=()=>show(null)
 function say(msg){clearTimeout(timer.current);notify(msg);timer.current=setTimeout(()=>notify(''),4500)}
 function remember(v){stack.current=v;hist(v)}
 function write(next,remote=false){
  current.current=next;setData(next)
  const id=++counter.current
  signal('wait')
  setItem('workspace',next).then(()=>{
   if(counter.current===id)signal('ok')
   if(!remote){clearTimeout(syncTimer.current);syncTimer.current=setTimeout(()=>sync(),1800)}
  }).catch(()=>signal('error'))
 }
 async function sync(manual=false,choice){
  if(loading.current)return
  loading.current=true
  try{
   const value=current.current
   const result=await trySync(value,choice,()=>current.current===value,()=>setCloud('sync'))
   if(result.pull){
    if(current.current!==value){setCloud('conflict');return}
    remember({past:[],future:[]});write(result.pull,true);collapse([])
   }
   setCloud(result.state)
   if(manual&&result.state==='ok')say('Синхронизация завершена')
  }catch(e){setCloud('error');if(manual)say(e.message)}
  finally{loading.current=false}
 }
 useEffect(()=>{
  const online=()=>sync()
  sync()
  const poll=setInterval(()=>{if(!document.hidden&&!modalRef.current&&!document.activeElement?.matches('input,textarea'))sync()},60000)
  window.addEventListener('online',online)
  return ()=>{clearInterval(poll);window.removeEventListener('online',online)}
 },[])
 useEffect(()=>{modalRef.current=modal;host.textContent=d.title+' — МояСмета'},[d.title,modal])
 function change(patch,key='',extra={},label,replace=false){
  const merge=!!key&&key===lastEdit.current
  const next=revise(d,replace?patch:{...d,...patch},label||describeEdit(d,patch),merge)
  if(!merge)remember({past:[...stack.current.past.slice(-49),snapshotDoc(d)],future:[]})
  lastEdit.current=key
  write({...data,...extra,docs:data.docs.map(x=>x===d?next:x)})
 }
 function travel(redo=false){
  const {past,future}=stack.current
  const to=redo?future.at(-1):past.at(-1)
  if(!to)return
  lastEdit.current=''
  const now=snapshotDoc(d)
  remember(redo?{past:[...past,now],future:future.slice(0,-1)}:{past:past.slice(0,-1),future:[...future,now]})
  write({...data,docs:data.docs.map(x=>x===d?revise(d,to,redo?'Повторено действие':'Отменено действие'):x)})
  collapse([])
 }
 useEffect(()=>{
  const key=e=>{
   if(modal||e.target.matches('input,textarea,select')||!(e.ctrlKey||e.metaKey))return
   if(['KeyZ','KeyY'].includes(e.code)){e.preventDefault();travel(e.shiftKey||e.code==='KeyY')}
  }
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 function switchTo(doc,docs=data.docs){
  remember({past:[],future:[]});lastEdit.current='';collapse([]);close()
  write({...data,docs,current:doc.id});window.scrollTo(0,0)
 }
 function create(source){
  let doc={...newDoc(nextNum(data.docs),data.contractor),title:''}
  if(source)doc={...snapshotDoc(source),id:uid(),title:(source.title+' (копия)').slice(0,110),num:doc.num,date:today(),updated:Date.now(),state:0,sample:false,ledger:[],fees:{...source.fees,advance:0}}
  show({type:'new',doc})
 }
 function confirm(title,message,action,back=null,label='Удалить'){show({type:'confirm',title,message,action,back,label})}
 function deleteDoc(doc){
  confirm('Удалить смету?','«'+doc.title+'» и все её позиции будут удалены.',()=>{
   const docs=data.docs.filter(x=>x!==doc)
   if(!docs.length)docs.push(newDoc('001',data.contractor))
   switchTo(doc===d?docs[0]:d,docs)
  },{type:'archive'})
 }
 function setGroup(g,patch,key,extra){change({groups:d.groups.map(x=>x===g?{...g,...patch}:x)},key,extra)}
 function update(g,r,patch,key){setGroup(g,{rows:g.rows.map(x=>x===r?{...x,...patch}:x)},key)}
 const last=d.groups.at(-1)
 const add=(g=last,r)=>show({type:'row',g,r})
 const library=(g=last)=>show({type:'library',g})
 function reveal(id){
  collapse(fold.filter(i=>i!==id))
  requestAnimationFrame(()=>document.getElementById('end'+id)?.scrollIntoView({block:'nearest',behavior:'smooth'}))
 }
 function insert(rows,gid,r,save,newGroupName){
  const destination=newGroupName?group(newGroupName):null
  if(destination)gid=destination.id
  const sections=destination?[...d.groups,destination]:d.groups
  const groups=sections.map(g=>{
   if(g.id===gid)return {...g,rows:g.rows.includes(r)?g.rows.map(x=>x===r?rows[0]:x):[...g.rows,...rows]}
   return r?{...g,rows:g.rows.filter(x=>x!==r)}:g
  })
  change({groups},'',save?{custom:[{...rows[0],id:uid(),qty:1},...data.custom]}:{})
  close();reveal(gid)
 }
 function removeLibraryRow(r,view){
  const reset=isPreset(r)
  confirm(reset?'Вернуть исходную позицию?':'Удалить из справочника?',
   reset?'Вместо «'+r.name+'» снова будет показан исходный пример. Готовые сметы не изменятся.':r.name,
   ()=>write({...data,custom:data.custom.filter(x=>x.id!==r.id)}),{...modal,view},reset?'Вернуть':'Удалить')
 }
 const editDetails=()=>show({type:'details'})
 const expenses=()=>show({type:'fees'})
 const prefs=()=>show({type:'settings'})
 const archive=()=>show({type:'archive'})
 const cloudModal=()=>show({type:'cloud'})
 async function exportAs(format){
  wait(format==='print'?'Подготовка печати…':'Создаём файл…')
  try{await output(d,format);if(format!=='print')say('Файл готов. Проверьте папку загрузок.')}
  catch(e){console.error(e);say('Не удалось создать файл. '+e.message)}
  finally{wait('')}
 }
 let pos=0
 const cloudHint={ok:'Синхронизировано',error:'Проверьте связь',sync:'Синхронизация…',conflict:'Сверить версии',off:'Сохранено на устройстве'}
 const cloudWarn=cloud==='conflict'||cloud==='error'
 const m=modal
 return <>
 <header><nav className="shell">
 <button className="brand plain" onClick={archive}><img src="assets/icon.svg" width="40" height="40" alt=""/><span>Моя<b>Смета</b></span></button>
 <div className="links"><button className="plain active" onClick={archive} title="Мои сметы"><FolderOpen/><span>Мои сметы</span></button><button className="plain" onClick={()=>library()} title="Справочник"><BookOpen/><span>Справочник</span></button></div>
 <div className="grow"/>
 <button className={'plain saved '+(status==='error'||cloudWarn?'warn':'')} title="Сохранение на устройстве и синхронизация" onClick={cloudModal}>
 {status==='error'||cloudWarn?<CloudOff/>:status==='wait'||cloud==='sync'?<LoaderCircle className="spin"/>:<CloudCheck/>}
 <span>{status==='error'?'Ошибка записи':status==='wait'?'Сохранение…':cloudHint[cloud]}</span></button>
 <button className="plain icon settings" onClick={prefs} title="Настройки"><Settings size={22}/></button>
 <button className="new" onClick={()=>create()}><Plus/>Новая смета</button>
 </nav></header>
 <main className="shell">
 <Install/>
 {status==='error'&&<div className="warning">Изменения не сохранены. Освободите место и скачайте резервную копию в настройках.</div>}
 <div className="intro"><div className="info">
 <div className="headline"><h1><button className="plain" onClick={editDetails} title="Изменить данные сметы"><span>{d.title}</span><Pencil size={19}/></button></h1>
 <Menu cls={'plain badge state'+d.state} align="left" label="Статус сметы" btn={<><i/>{states[d.state]}<ChevronDown size={15}/></>}>
 {states.map((name,i)=><button key={i} onClick={()=>change({state:i})}>{name}{d.state===i&&<Check size={17}/>}</button>)}</Menu></div>
 <div className="details">
 <button className="plain" onClick={editDetails}><FileText/>Смета № {d.num} от {dateStr(d.date)}</button>
 <button className="plain" onClick={editDetails}><UserRound/>{d.client||'Указать заказчика'}</button>
 <button className="plain" onClick={editDetails}><MapPin/>{d.address||'Указать адрес'}</button></div>
 </div>
 <div className="exports"><button onClick={()=>exportAs('print')} disabled={!!busy}><Printer/>Печать</button>
 <Menu label="Экспорт" cls="primary" btn={<><Download/>Экспорт<ChevronDown size={17}/></>}>
 <button onClick={()=>exportAs('xlsx')} disabled={!!busy}><FileSpreadsheet color="#158362"/>Скачать Excel</button>
 <button onClick={()=>exportAs('pdf')} disabled={!!busy}><FileText color="#e24f42"/>Скачать PDF</button>
 </Menu></div></div>
 <ProjectTools d={d} show={show}/>
 <div className="workspace">
 <section className="panel editor" aria-label="Позиции сметы">
 <div className="tools">
 <button className="primary" onClick={()=>add()}><Plus/>Добавить позицию</button>
 <button onClick={()=>show({type:'group'})}><FolderPlus/><span>Добавить раздел</span></button>
 <button className="lookup" onClick={()=>library()}><BookOpen/>Из справочника</button>
 <div className="grow"/>
 <button className="plain icon" title="Отменить действие (Ctrl+Z)" disabled={!history.past.length} onClick={()=>travel()}><Undo2/></button>
 <button className="plain icon" title="Повторить действие (Ctrl+Y)" disabled={!history.future.length} onClick={()=>travel(true)}><Redo2/></button>
 </div>
 <div className="grid cols"><span>№</span><span>Наименование</span><span>Ед. изм.</span><span>Кол-во</span><span>Цена, ₽</span><span>Сумма, ₽</span><span/></div>
 {d.groups.map((g,i)=>{
 const hidden=fold.includes(g.id), before=pos;pos+=g.rows.length
 return <React.Fragment key={g.id}>
 <div className="group">
 <button className="plain groupname" aria-expanded={!hidden} onClick={()=>collapse(hidden?fold.filter(id=>id!==g.id):[...fold,g.id])}>
 <ChevronDown className={hidden?'turned':''}/><span>{g.name}</span></button>
 <b>{rub(sumGroup(g))}</b>
 <Menu label={'Действия раздела '+g.name}>
 <button onClick={()=>add(g)}><Plus/>Добавить позицию</button>
 <button onClick={()=>library(g)}><BookOpen/>Из справочника</button>
 <button onClick={()=>show({type:'group',g})}><Pencil/>Переименовать</button>
 {i>0&&<button onClick={()=>change({groups:swap(d.groups,i,-1)})}><ArrowUp/>Выше</button>}
 {i<d.groups.length-1&&<button onClick={()=>change({groups:swap(d.groups,i,1)})}><ArrowDown/>Ниже</button>}
 <button className="red" onClick={()=>confirm('Удалить раздел?','Раздел «'+g.name+'» будет удалён вместе со всеми позициями.',()=>change({groups:d.groups.length>1?d.groups.filter(x=>x!==g):[group('Основной раздел')]}))}><Trash2/>Удалить раздел</button>
 </Menu></div>
 {!hidden&&g.rows.map((r,j)=><div className="grid line" key={r.id}>
 <span className="index">{before+j+1}</span>
 <button className="plain rowname" onClick={()=>add(g,r)} title={'Изменить · '+kinds[r.kind]}><Icon kind={r.kind}/><span>{r.name}{r.comment&&<small>{r.comment}</small>}</span></button>
 <button className="plain unit" onClick={()=>add(g,r)} title="Изменить единицу измерения">{r.unit}</button>
 {['qty','price'].map((key,k)=><div className={'in'+key} key={key} onBlur={()=>{lastEdit.current=''}}>
 <NumberField inline label={(k?'Цена':'Количество')+' · '+r.name} value={r[key]} decimal={k?2:4} max={k?1e9:1e6} onChange={v=>update(g,r,{[key]:v},r.id+key)}/></div>)}
 <b className="sum">{fmt(lineTotal(r))}</b>
 <Menu label={'Действия позиции '+r.name}>
 <button onClick={()=>add(g,r)}><Pencil/>Изменить</button>
 <button onClick={()=>setGroup(g,{rows:[...g.rows.slice(0,j+1),{...r,id:uid()},...g.rows.slice(j+1)]})}><Copy/>Дублировать</button>
 <button onClick={()=>{write({...data,custom:[{...r,id:uid(),qty:1},...data.custom]});say('Добавлено в справочник')}}><BookOpen/>В справочник</button>
 {j>0&&<button onClick={()=>setGroup(g,{rows:swap(g.rows,j,-1)})}><ArrowUp/>Выше</button>}
 {j<g.rows.length-1&&<button onClick={()=>setGroup(g,{rows:swap(g.rows,j,1)})}><ArrowDown/>Ниже</button>}
 <button className="red" onClick={()=>confirm('Удалить позицию?',r.name,()=>setGroup(g,{rows:g.rows.filter(x=>x!==r)}))}><Trash2/>Удалить позицию</button>
 </Menu></div>)}
 {!hidden&&<div className="addline" id={'end'+g.id}><button className="plain" onClick={()=>add(g)}><Plus size={18}/>Добавить позицию</button>{!g.rows.length&&<button className="plain" onClick={()=>library(g)}><BookOpen size={18}/>Выбрать из справочника</button>}</div>}
 </React.Fragment>})}
 <button className="addgroup plain" onClick={()=>show({type:'group'})}><FolderPlus/>Добавить раздел</button>
 </section>
 <aside>
 <section className="panel summary">
 <div className="blueprint"><div>Итого по смете</div><strong className={rub(t.total).length>12?'smaller':''}>{rub(t.total)}</strong></div>
 <div className="breakdown">
 <h3>Состав сметы</h3>
 <div className="bar">{t.byKind.map((v,k)=>v>0&&<span key={k} className={'t'+k} style={{flex:v}}/>)}</div>
 {kinds.map((name,k)=><div className="cost" key={k}><Icon kind={k}/>{name}<b>{rub(t.byKind[k])}</b></div>)}
 <hr/>
 {t.fees.filter(a=>a[0]!=='vat').length>0&&<div className="fee"><b>По позициям</b><b>{rub(t.base)}</b></div>}
 {t.fees.map(([key,label,amount])=><div key={key} className="fee">{key==='vat'&&!d.fees.vat?'НДС':label}<b>{key==='vat'&&!d.fees.vat?t.taxText:rub(amount)}</b></div>)}
 {d.fees.advance>0&&<><div className="fee">{t.advanceLabel}<b>{rub(t.advance)}</b></div><div className="fee"><b>{t.due<0?'Переплата':'К оплате'}</b><b>{rub(Math.abs(t.due))}</b></div></>}
 <button className="calc" onClick={expenses}><SlidersHorizontal size={18}/>Настроить расчёт</button></div>
 </section>
 <section className="panel note"><h3><NotebookPen size={19}/>Примечание</h3><textarea rows={3} maxLength={3000} aria-label="Примечание к смете" placeholder="Добавьте условия, сроки или комментарий для заказчика…" value={d.note} onChange={e=>change({note:e.target.value},'note')} onBlur={()=>lastEdit.current=''}/></section>
 <button className="plain help" onClick={()=>show({type:'help'})}><HelpCircle size={18}/>Как пользоваться</button>
 </aside>
 </div></main>
 {m?.type==='details'&&<Details initial={d} close={close} commit={obj=>{change(obj);close()}}/>}
 {m?.type==='new'&&<Details isNew initial={m.doc} close={close} commit={doc=>switchTo(doc,[doc,...data.docs])}/>}
 {m?.type==='fees'&&<Charges d={d} close={close} commit={fees=>{change({fees});close()}}/>}
 {m?.type==='group'&&<GroupEditor initial={m.g} close={close} commit={name=>{
 if(m.g)setGroup(m.g,{name})
 else {const g=group(name);change({groups:[...d.groups,g]});reveal(g.id)}
 close()}}/>}
 {m?.type==='row'&&<RowEditor d={d} initial={m.r||m.seed} editing={!!m.r} section={m.g.id} close={m.seed?()=>show({type:'rooms'}):close} commit={(r,g,save,name)=>insert([r],g,m.r,save,name)}/>}
 {m&&<ProjectDialog {...{d,m,show,close,confirm}} commit={(patch,label)=>change(patch,'',{},label)}
 restore={doc=>{change(doc,'',{},'Восстановлена версия',true);collapse([]);close();say('Версия восстановлена')}}/>}
 {m?.type==='library'&&<Library {...{d,data,close,insert}} section={m.g.id} view={m.view} edit={(r,view)=>show({type:'custom',r,prev:{...m,view}})} remove={removeLibraryRow}/>}
 {m?.type==='custom'&&<RowEditor library initial={m.r} editing={!!m.r} close={()=>show(m.prev)} commit={r=>{
  write({...data,custom:saveLibraryRow(data.custom,r)})
  const view=m.prev.view
  const visible=(view.kind===-1||view.kind===r.kind)&&r.name.toLowerCase().includes(view.q.toLowerCase().trim())
  show({...m.prev,view:visible&&m.r?view:{...view,q:r.name,kind:-1,scroll:0}})
 }}/>}
 {m?.type==='archive'&&<Archive {...{data,close,create}} open={x=>switchTo(x)} duplicate={create} remove={deleteDoc}/>}
 {m?.type==='confirm'&&<Modal title={m.title} danger close={()=>show(m.back)} save={m.label} submit={()=>{show(m.back);m.action()}}><p>{m.message}</p></Modal>}
 {m?.type==='settings'&&<SettingsPanel {...{close,data,cloudModal,say}} help={()=>show({type:'help'})} save={contractor=>{write({...data,contractor});close()}} restore={value=>confirm('Восстановить из копии?','В файле смет — '+value.docs.length+'. Текущие сметы и справочник будут заменены. Сначала сохраните их копию.',()=>{remember({past:[],future:[]});write(value);close();collapse([]);say('Копия восстановлена')},m,'Восстановить')}/>}
 {m?.type==='cloud'&&<CloudPanel {...{close,data,cloud,sync,setCloud,prefs,say}}/>}
 {m?.type==='help'&&<Help close={close}/>}
 <UpdateNotice blocked={!!modal||!!busy||status!=='ok'||cloud==='sync'}/>
 {(alert||busy)&&<div className="toast" role="status">{busy||alert}</div>}
 </>
}
async function start(){
 await openDB()
 const existing=await getItem('workspace')
 const initial=existing?validate(existing):fresh()
 if(!existing)await setItem('workspace',initial)
 root.render(<App initial={initial}/>)
}
start().catch(e=>{console.error(e);root.render(<main className="shell"><h2>Не удалось открыть хранилище смет</h2><p>Разрешите хранение данных в браузере и откройте приложение через «Запустить». Данные не перезаписаны.</p><p>{e.message}</p></main>)})
