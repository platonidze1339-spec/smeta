import React,{useState} from 'react'
import {Ruler,Wallet,History,Plus,Pencil,Trash2,RotateCcw,ArrowDownLeft,ArrowUpRight} from 'lucide-react'
import {Modal,Field,NumberField} from './ui.jsx'
import {account,measure,measureUnit,surfaces,roomError,historyLimit,totals,row,uid,kinds,today,fmt,rub,dateStr} from './model.mjs'

export function ProjectTools({d,show}){
 return <div className="project-tools" role="group" aria-label="Инструменты сметы">
  <button onClick={()=>show({type:d.rooms?.length?'rooms':'room'})}><Ruler/>Комнаты</button>
  <button onClick={()=>show({type:'money'})}><Wallet/>Расходы</button>
  <button onClick={()=>show({type:'versions'})}><History/>История</button>
 </div>
}

function EditButtons({item,edit,remove}){
 return <>
  <button type="button" className="plain icon" aria-label={'Изменить · '+item.name} onClick={edit}><Pencil size={17}/></button>
  <button type="button" className="plain icon" aria-label={'Удалить · '+item.name} onClick={remove}><Trash2 size={17}/></button>
 </>
}

function Dimensions({room,add}){
 const values=measure(room)
 return <div className="measurements" aria-live="polite">
  {Object.entries(surfaces).map(([key,title])=>{
   const value=values[key]
   const body=<><span>{title}</span><b>{fmt(value)} {measureUnit(key)}</b></>
   return add?<button key={key} type="button" disabled={!value} onClick={()=>add(row(title+' · '+room.name,measureUnit(key),0,0,value))}>{body}<Plus size={15}/></button>:<div key={key}>{body}</div>
  })}
 </div>
}

function RoomForm({item,count,close,save}){
 const [r,set]=useState(item??{id:uid(),name:'Комната '+(count+1),length:0,width:0,height:0,openings:0})
 const [submitted,submit]=useState(false)
 const error=roomError(r)
 const ready=r.length>0&&r.width>0&&r.height>0
 return <Modal title={item?'Изменить комнату':'Обмер комнаты'} close={close} submit={()=>{
  submit(true)
  if(!error)save({...r,name:r.name.trim()})
 }} save="Сохранить комнату">
  <div className="fields">
   <Field span label="Название комнаты" obj={r} set={set} field="name" required maxLength={70} pattern=".*\S.*"/>
   {[['length','Длина, м'],['width','Ширина, м'],['height','Высота, м'],['openings','Окна и двери, м²']].map(([key,label])=>
    <Field key={key} number field={key} label={label} obj={r} set={set} decimal={key==='openings'?4:3} max={key==='openings'?1e6:1000}/>
   )}
  </div>
  <p className="hint">Для прямоугольной комнаты. Из площади стен вычитается общая площадь окон и дверей.</p>
  {error?<div className={submitted||ready?'red':'basis'} role="status">{error}</div>:<Dimensions room={r}/>}
  {item&&<small>Количество в уже добавленных позициях можно обновить через «Взять количество из обмеров».</small>}
 </Modal>
}

function Rooms({rooms,show,close,remove,add}){
 return <Modal wide title="Комнаты" close={close}>
  <div className="project-head">
   <p>Нажмите на площадь или периметр, чтобы добавить позицию с этим количеством.</p>
   <button type="button" className="primary" onClick={()=>show({type:'room'})}><Plus/>Добавить комнату</button>
  </div>
  {rooms.map(r=><div className="room" key={r.id}>
   <div className="project-line"><div className="grow"><b>{r.name}</b>
    <small>{[r.length,r.width,r.height].map(fmt).join(' × ')} м{r.openings?' · Проёмы '+fmt(r.openings)+' м²':''}</small></div>
    <EditButtons item={r} edit={()=>show({type:'room',item:r})} remove={()=>remove(r)}/>
   </div>
   <Dimensions room={r} add={add}/>
  </div>)}
  {!rooms.length&&<p>Здесь появятся обмеры комнат этой сметы.</p>}
 </Modal>
}

function MoneyForm({item,income,close,save}){
 const [entry,set]=useState(item??{id:uid(),date:today(),income,kind:1,name:'',amount:0})
 const [error,fail]=useState(false)
 return <Modal title={entry.income?'Оплата от заказчика':'Расход'} close={close} submit={()=>{
  if(!entry.amount){fail(true);return}
  save({...entry,name:entry.name.trim()||(entry.income?'Оплата от заказчика':kinds[entry.kind])})
 }}>
  <div className="fields">
   <Field label="Сумма, ₽" field="amount" obj={entry} set={set} number/>
   <Field label="Дата" field="date" obj={entry} set={set} type="date" required min="1900-01-01" max="9999-12-31"/>
   {!entry.income&&<label className="span">Категория<select value={entry.kind} onChange={e=>set({...entry,kind:Number(e.target.value)})}>{kinds.map((name,i)=><option key={i} value={i}>{name}</option>)}</select></label>}
   <Field span label="Описание" field="name" obj={entry} set={set} placeholder={entry.income?'Например, аванс за первый этап':'Например, штукатурка и грунтовка'}/>
   {error&&!entry.amount&&<div className="span red" role="alert">Укажите сумму больше нуля.</div>}
  </div>
 </Modal>
}

function Plan({d,close,save}){
 const base=totals(d).base
 const [auto,toggle]=useState(d.budget==null)
 const [amount,set]=useState(d.budget??(base<=1e12?base:0))
 return <Modal title="План расходов" close={close} submit={()=>save(auto?null:amount)}>
  <label className="check"><input type="checkbox" checked={auto} onChange={e=>toggle(e.target.checked)}/>Использовать сумму позиций без начислений</label>
  <p className="hint">Сейчас это {rub(base)}. Отключите автоматический расчёт, чтобы задать свой бюджет. Цена для заказчика останется прежней.</p>
  {!auto&&<label>Бюджет, ₽<NumberField value={amount} max={1e12} onChange={set}/></label>}
 </Modal>
}

function Money({d,ledger,show,close,remove}){
 const a=account(d)
 const [filter,select]=useState('all')
 const entries=ledger.filter(x=>filter==='all'||x.income===(filter==='income')).sort((a,b)=>b.date.localeCompare(a.date))
 return <Modal wide title="Учёт расходов" close={close}>
  <div className="money-grid">
   <button type="button" onClick={()=>show({type:'plan'})}><span>План расходов <Pencil size={15}/></span><b>{rub(a.plan)}</b></button>
   <div><span>Потрачено</span><b>{rub(a.spent)}</b></div>
   <div><span>Получено</span><b>{rub(a.received)}</b></div>
   <div className={a.earned<0?'negative':'positive'}><span>{a.earned<0?'Убыток':'Заработано'}</span><b>{rub(Math.abs(a.earned))}</b></div>
  </div>
  <div className="money-info">
   <span className={a.balance<0?'red':''}>{a.balance<0?'Перерасход':'Остаток бюджета'} <b>{rub(Math.abs(a.balance))}</b></span>
   <span>{a.due<0?'Переплата':'Осталось получить'} <b>{rub(Math.abs(a.due))}</b></span>
  </div>
  <p className="hint">Заработок равен полученным оплатам за вычетом расходов. Внесите все оплаты, включая аванс, вручную. Этот журнал не входит в PDF и Excel.</p>
  <div className="actions">
   <button type="button" className="primary" onClick={()=>show({type:'entry',income:false})}><Plus/>Добавить расход</button>
   <button type="button" onClick={()=>show({type:'entry',income:true})}><ArrowDownLeft/>Добавить оплату</button>
  </div>
  {!!ledger.length&&<div className="filters">{[['all','Все операции'],['spent','Расходы'],['income','Оплаты']].map(([key,label])=>
   <button type="button" key={key} className={filter===key?'chosen':''} aria-pressed={filter===key} onClick={()=>select(key)}>{label}</button>)}</div>}
  {!entries.length&&<p className="hint">Пока нет операций.</p>}
  {entries.map(item=><div key={item.id} className="project-line transaction">
   {item.income?<ArrowDownLeft className="paid"/>:<ArrowUpRight/>}
   <div className="grow"><b>{item.name}</b><small>{dateStr(item.date)} · {item.income?'Оплата':kinds[item.kind]}</small></div>
   <b className={item.income?'paid':''}>{item.income?'+':'−'}{rub(item.amount)}</b>
   <EditButtons item={item} edit={()=>show({type:'entry',item})} remove={()=>remove(item)}/>
  </div>)}
 </Modal>
}

const time=at=>new Date(at).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'medium'})
function VersionSummary({doc}){
 const a=account(doc)
 return <small>{doc.title} · {doc.groups.reduce((n,g)=>n+g.rows.length,0)} поз. · {rub(totals(doc).total)}
  {!!doc.rooms?.length&&' · '+doc.rooms.length+' комн.'}
  {!!doc.ledger?.length&&' · Расходы '+rub(a.spent)+' · Оплаты '+rub(a.received)}</small>
}
function Versions({d,close,choose}){
 return <Modal wide title="История изменений" close={close}>
  <div className="current-version"><b>Текущая версия</b><VersionSummary doc={d}/></div>
  <p className="hint">Храним до {historyLimit} предыдущих версий этой сметы. В каждой строке показано состояние до указанного изменения.</p>
  {!d.versions?.length&&<p>История появится после первого изменения.</p>}
  {d.versions?.map((v,i)=><div className="project-line version" key={i}>
   <div className="grow"><small>{time(v.at)}</small><b>{v.label}</b><VersionSummary doc={v.doc}/></div>
   <button type="button" onClick={()=>choose(v)}><RotateCcw size={17}/>Восстановить</button>
  </div>)}
 </Modal>
}

export function ProjectDialog({d,m,show,close,confirm,commit,restore}){
 const rooms=d.rooms??[],ledger=d.ledger??[]
 const backRooms=()=>show({type:'rooms'})
 const backMoney=()=>show({type:'money'})
 const item=m.item
 switch(m.type){
  case 'room':return <RoomForm item={item} count={rooms.length} close={rooms.length?backRooms:close} save={r=>{
   commit({rooms:item?rooms.map(x=>x===item?r:x):[...rooms,r]},(item?'Изменены обмеры':'Добавлена комната')+' · '+r.name)
   backRooms()
  }}/>
  case 'rooms':return <Rooms {...{rooms,show,close}} add={seed=>show({type:'row',seed,g:d.groups.at(-1)})}
   remove={r=>confirm('Удалить комнату?',r.name+'. Позиции сметы останутся без изменений.',()=>{
    commit({rooms:rooms.filter(x=>x!==r)},'Удалена комната · '+r.name);backRooms()
   },m)}/>
  case 'money':return <Money {...{d,ledger,show,close}} remove={r=>confirm('Удалить операцию?',r.name+' · '+rub(r.amount),()=>{
   commit({ledger:ledger.filter(x=>x!==r)},'Удалена операция · '+r.name);backMoney()
  },m)}/>
  case 'entry':return <MoneyForm item={item} income={m.income} close={backMoney} save={r=>{
   commit({ledger:item?ledger.map(x=>x===item?r:x):[r,...ledger]},(item?'Изменена операция':r.income?'Получена оплата':'Добавлен расход')+' · '+r.name+' · '+rub(r.amount))
   backMoney()
  }}/>
  case 'plan':return <Plan d={d} close={backMoney} save={budget=>{
   if(budget!==(d.budget??null))commit({budget},'Изменён план расходов')
   backMoney()
  }}/>
  case 'versions':return <Versions d={d} close={close} choose={v=>confirm('Восстановить версию?',
   <>Вернуть смету к состоянию до изменения «{v.label}» от {time(v.at)}?<VersionSummary doc={v.doc}/><br/>Обмеры и журнал операций тоже вернутся к этой версии. Текущая версия сохранится в истории.</>,()=>restore(v.doc),m,'Восстановить')}/>
  default:return null
 }
}
