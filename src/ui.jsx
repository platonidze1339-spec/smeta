import React,{useEffect,useRef,useState} from 'react'
import {X, Hammer, Package, Truck, Ellipsis, FolderPlus, Wallet, Check, Plus, Search, Trash2, Pencil, RotateCcw, Copy, FileText, ArrowLeft} from 'lucide-react'
import {libraryRows,isPreset,kinds,units,states,fmt,round,rub,dateStr,totals,row,uid,lineTotal,charges,fixed,surfaces,measure,measureUnit} from './model.mjs'

export function Icon({kind}){
 const Glyph=[Hammer,Package,Truck,Wallet][kind]
 return <span className={'type t'+kind} title={kinds[kind]}><Glyph size={18}/></span>
}
export function Menu({children,label,btn,cls='',align='right'}){
 const [pos,set]=useState()
 const ref=useRef()
 function position(){
  const r=ref.current.firstElementChild.getBoundingClientRect()
  if(r.bottom<0||r.top>innerHeight)return null
  const vertical=innerHeight-r.bottom<300&&r.top>innerHeight/2?{bottom:innerHeight-r.top+6}:{top:r.bottom+6}
  return {...vertical,left:Math.max(8,Math.min(innerWidth-248,align==='left'?r.left:r.right-240))}
 }
 useEffect(()=>{
  if(!pos)return
  const close=e=>{if(!ref.current?.contains(e.target))set(null)}
  const key=e=>{if(e.key==='Escape')set(null)}
  const update=e=>{if(ref.current&&!ref.current.contains(e.target instanceof Node?e.target:null))set(position())}
  document.addEventListener('pointerdown',close)
  document.addEventListener('keydown',key)
  window.addEventListener('resize',update)
  window.addEventListener('scroll',update,true)
  return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key);window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)}
 },[!!pos])
 return <span className="menu" ref={ref}>
 <button title={label} aria-label={label} aria-expanded={!!pos} className={cls||'plain icon'} onClick={()=>set(pos?null:position())}>{btn||<Ellipsis/>}</button>
 {pos&&<span className="popup" style={pos} onClick={()=>set(null)}>{children}</span>}</span>
}
export function Modal({title,close,children,wide=false,submit,save='Сохранить',danger=false,back,footer,scroll=0}){
 const ref=useRef()
 useEffect(()=>{const el=ref.current;el.showModal();el.querySelector('.content').scrollTop=scroll;document.body.style.overflow='hidden';return ()=>{el.close();document.body.style.overflow=''}},[])
 return <dialog ref={ref} className={wide?'wide':''} onCancel={e=>{e.preventDefault();close()}}>
 <div className="modalhead">{back&&<button className="icon plain" title="Назад" onClick={back}><ArrowLeft/></button>}<h2>{title}</h2><button className="plain icon" aria-label="Закрыть" onClick={close}><X/></button></div>
 <form onSubmit={e=>{e.preventDefault();submit?.()}}>
 <div className="content">{children}</div>
 {submit&&<div className="modalfoot">{footer}<button type="button" onClick={close}>Отмена</button><button type="submit" className={danger?'danger':'primary'}>{save}</button></div>}
 </form></dialog>
}
export function NumberField({value,onChange,label,decimal=2,max=1e9,inline=false}){
 const [draft,set]=useState(null)
 return <input aria-label={label} type="text" inputMode="decimal" autoComplete="off" className={inline?'number cell':'number'} value={draft??fmt(value)}
 onFocus={e=>{
  const el=e.target,initial=el.value
  set(initial)
  requestAnimationFrame(()=>{if(document.activeElement===el&&el.value===initial)el.select()})
 }}
 onBlur={()=>set(null)}
 onKeyDown={e=>{if(e.key==='Enter'&&inline)e.currentTarget.blur()}}
 onChange={e=>{
 const str=e.target.value.replace(/\s/g,'').replace('.',',')
 const n=Number(str.replace(',','.'))||0
 if(!/^\d*,?\d*$/.test(str)||(str.split(',')[1]||'').length>decimal||n>max)return
 set(str);onChange(n)
 }}/>
}
export function Field({label,obj,set,field,number,area,span=false,...props}){
 const common={value:obj[field],onChange:e=>set({...obj,[field]:e.target.value}),maxLength:200,...props}
 return <label className={span?'span':''}>{label}
 {number?<NumberField label={label} value={obj[field]} onChange={v=>set({...obj,[field]:v})} {...props}/>:area?<textarea {...common}/>:<input {...common}/>}
 </label>
}
export function Details({initial,close,commit,isNew}){
 const [d,set]=useState(initial)
 const field=(label,field,props={})=><Field {...{label,field,set,obj:d}} {...props}/>
 return <Modal title={isNew?'Новая смета':'Данные сметы'} close={close} submit={()=>commit({...d,title:d.title.trim(),num:d.num.trim()})} save={isNew?'Создать смету':'Сохранить'}>
 <div className="fields">
 {field('Название сметы','title',{span:true,autoFocus:true,required:true,pattern:'.*\\S.*',maxLength:110,placeholder:'Например, ремонт кухни'})}
 {field('Номер','num',{required:true,maxLength:30,pattern:'.*\\S.*'})}
 {field('Дата','date',{type:'date',required:true,min:'1900-01-01',max:'9999-12-31'})}
 {field('Адрес объекта','address',{span:true,placeholder:'Город, улица, дом'})}
 {field('Заказчик','client',{placeholder:'ФИО или организация'})}
 {field('Телефон заказчика','phone',{type:'tel'})}
 {field('Исполнитель и реквизиты','contractor',{area:true,span:true,rows:2,maxLength:1200,placeholder:'Имя, телефон, ИНН или другие данные'})}
 {field('Договор или основание','contract')}
 {field('Срок выполнения','term')}
 </div></Modal>
}
export function RowEditor({d,initial,section,close,commit,editing,library}){
 const [r,set]=useState(initial||row())
 const [g,select]=useState(section)
 const [creating,create]=useState(false),[name,rename]=useState('')
 const [own,toggleOwn]=useState(!units.includes(r.unit))
 const [customUnit,setCustomUnit]=useState(own?r.unit:'')
 const [listed,setListed]=useState(own?units[0]:r.unit)
 const [add,remember]=useState(false)
 const field=(label,field,props={})=><Field {...{label,field,set,obj:r}} {...props}/>
 function saveRow(){
  const updated={...r,name:r.name.trim(),unit:own?customUnit.trim():listed}
  commit(updated,g,add,creating?name.trim():null)
 }
 return <Modal title={library?(editing?'Изменить в справочнике':'Добавить в справочник'):(editing?'Изменить позицию':'Добавить позицию')} close={close} submit={saveRow} save={editing?'Сохранить':'Добавить'}>
 <div className="fields">
 <div className="span category">{kinds.map((k,i)=><button type="button" key={k} className={r.kind===i?'chosen':''} onClick={()=>set({...r,kind:i})}><Icon kind={i}/>{k}</button>)}</div>
 {field('Наименование','name',{span:true,required:true,pattern:'.*\\S.*',autoFocus:true,placeholder:'Например, укладка плитки'})}
 {!library&&<div className="span choicefield">
 <div><label htmlFor="row-group">{creating?'Название нового раздела':'Раздел'}</label>
 <button className="plain" type="button" onClick={()=>create(!creating)}>{creating?'Выбрать существующий':<><FolderPlus size={17}/>Создать раздел</>}</button></div>
 {creating?<input autoFocus id="row-group" required pattern=".*\S.*" maxLength={110} placeholder="Например, санузел" value={name} onChange={e=>rename(e.target.value)}/>:
 <select id="row-group" value={g} onChange={e=>e.target.value?select(e.target.value):create(true)}>
 {d.groups.map(gr=><option key={gr.id} value={gr.id}>{gr.name}</option>)}
 <option value="">＋ Создать раздел</option></select>}
 </div>}
 <div className="choicefield">
 <div><label htmlFor="row-unit">{own?'Своя единица':'Единица измерения'}</label>
 <button className="plain" type="button" onClick={()=>toggleOwn(!own)}>{own?'Из списка':'Своя'}</button></div>
 {own?<input id="row-unit" autoFocus required maxLength={16} pattern=".*\S.*" value={customUnit} placeholder="Например, пачка" onChange={e=>setCustomUnit(e.target.value)}/>:
 <select id="row-unit" value={listed} onChange={e=>e.target.value?setListed(e.target.value):toggleOwn(true)}>
 {units.map(u=><option value={u} key={u}>{u}</option>)}<option value="">Ввести свою…</option></select>}
 </div>
 {field('Цена за единицу, ₽','price',{number:true})}
 {!library&&!!d.rooms?.length&&<label className="span">Взять количество из обмеров
 <select value="" onChange={e=>{
  if(!e.target.value)return
  const [index,key]=e.target.value.split(':')
  const unit=measureUnit(key)
  toggleOwn(false);setListed(unit);set({...r,unit,qty:measure(d.rooms[index])[key]})
 }}>
 <option value="">Выберите комнату и поверхность</option>
 {d.rooms.map((room,i)=><optgroup key={room.id} label={room.name}>
 {Object.entries(measure(room)).map(([key,value])=><option key={key} value={i+':'+key}>{surfaces[key]} · {fmt(value)} {measureUnit(key)}</option>)}
 </optgroup>)}</select></label>}
 {!library&&<>{field('Количество','qty',{number:true,decimal:4,max:1e6})}<div className="fieldtotal">Сумма<strong>{rub(lineTotal(r))}</strong></div></>}
 {field('Комментарий к позиции','comment',{span:true,placeholder:'Марка, размер или пояснение для заказчика'})}
 {!library&&<label className="span check"><input type="checkbox" checked={add} onChange={e=>remember(e.target.checked)}/> Сохранить в моём справочнике</label>}
 {library&&editing&&<small className="span">Изменения применятся при следующем добавлении. В готовых сметах цены и названия сохранятся.</small>}
 </div></Modal>
}
export function Charges({d,close,commit}){
 const [f,set]=useState({transport:0,...d.fees})
 const previous=useRef({})
 const t=totals({...d,fees:f})
 const rates=[5,7,10,20,22]
 const limit=key=>['discount','reserve','advance'].includes(key)?100:1000
 function switchUnit(key,toRub){
  if(fixed(f,key)===toRub)return
  const amount=t.amounts[key]
  const basis=t.bases[key]-(key==='vat'&&f.included?amount:0)
  const rate=basis>0?round(amount*100/basis):0
  const last=previous.current[key]
  let value=toRub?amount:rate
  if(last&&last.basis===t.bases[key]&&last.included===f.included)value=last.value
  if(value>(toRub?1e9:limit(key)))value=0
  previous.current[key]={value:f[key],basis:t.bases[key],included:f.included,zero:f.zero}
  const next={...f,[key]:value}
  if(key==='discount')next.flat=toRub
  else next.modes={...f.modes,[key]:toRub?'rub':'percent'}
  if(key==='vat')next.zero=!toRub&&!value&&!!last?.zero
  set(next)
 }
 function change(key,value){
  delete previous.current[key]
  set({...f,[key]:value})
 }
 const summary=<div className="chargeSummary" aria-live="polite">
 <div>Итого по смете <strong>{rub(t.total)}</strong></div>
 {f.advance>0&&<small>{t.due<0?'Переплата':'К оплате'} — {rub(Math.abs(t.due))}</small>}
 </div>
 return <Modal wide title="Настройка расчёта" close={close} submit={()=>commit(f)} footer={summary}>
 <div className="charges">
 <div className="basis"><span>Сумма позиций <b>{rub(t.base)}</b></span><span>Из них материалы <b>{rub(t.byKind[1])}</b></span></div>
 {Object.entries(charges).map(([key,title])=>{
  const isRub=fixed(f,key),unit=isRub?'₽':'%'
  const amount=t.amounts[key]
  const vat=key==='vat',transport=key==='transport'
  return <div key={key} className="charge" data-fee={key}>
   <div className="chargeTitle">
    <span>{title}</span>
    {transport&&!isRub&&<select aria-label="База транспортных расходов" value={f.transportBase||'all'} onChange={e=>change('transportBase',e.target.value)}>
      <option value="all">От всех позиций</option><option value="materials">Только от материалов</option>
    </select>}
    {vat&&<select aria-label="Расчёт НДС" disabled={!f.vat&&!isRub} value={+f.included} onChange={e=>change('included',!!Number(e.target.value))}><option value="0">Начислить сверху</option><option value="1">Уже в цене</option></select>}
    {!isRub&&key==='discount'&&<small>После начислений</small>}
    {!isRub&&key==='advance'&&<small>От итога с учётом НДС</small>}
   </div>
   <div className="feeInput">
    {vat&&!isRub?<select aria-label="Ставка НДС" value={f.zero?'zero':f.vat} onChange={e=>{delete previous.current.vat;set({...f,vat:Number(e.target.value)||0,zero:e.target.value==='zero'})}}>
     <option value="0">Без НДС</option><option value="zero">0%</option>
     {rates.map(v=><option key={v} value={v}>{v}%</option>)}
     {f.vat>0&&!rates.includes(f.vat)&&<option value={f.vat}>{fmt(f.vat)}%</option>}
    </select>:<NumberField label={title+', '+unit} value={f[key]} max={isRub?1e9:limit(key)} onChange={value=>change(key,value)}/>}
    <div className="modes" role="group" aria-label={title}>
     {[false,true].map(m=><button type="button" key={String(m)} aria-pressed={isRub===m} title={m?'В рублях':'В процентах'} onClick={()=>switchUnit(key,m)}>{m?'₽':'%'}</button>)}
    </div>
   </div>
   <span className={'chargeAmount'+(!amount?' muted':'')}>{amount?(key==='discount'?'−':'')+rub(amount):'—'}</span>
   {transport&&!isRub&&f.transport>0&&!t.bases.transport&&<small className="span">В выбранной базе пока нет затрат. Транспортные расходы равны нулю.</small>}
   {isRub&&f[key]>amount&&<small className="span">Учтено {rub(amount)}. Сумма ограничена стоимостью сметы на этом этапе расчёта.</small>}
  </div>
 })}
 </div></Modal>
}
export function GroupEditor({initial,commit,close}){
 const [name,set]=useState(initial?.name||'')
 return <Modal title={initial?'Название раздела':'Новый раздел'} close={close} submit={()=>commit(name.trim())} save={initial?'Сохранить':'Добавить раздел'}>
 <label>Название раздела<input autoFocus required pattern=".*\S.*" maxLength={110} value={name} onChange={e=>set(e.target.value)} placeholder="Например, электрика"/></label>
 </Modal>
}
export function Library({d,data,section,close,insert,edit,remove,view={}}){
 const [q,set]=useState(view.q??''),[kind,filter]=useState(view.kind??-1),[g,select]=useState(view.g??section),[ids,pick]=useState(view.ids??[])
 const rows=libraryRows(data.custom)
 const snapshot=()=>({q,kind,g,ids,scroll:document.querySelector('dialog .content').scrollTop})
 const filtered=rows.filter(r=>(kind===-1||r.kind===kind)&&r.name.toLowerCase().includes(q.toLowerCase().trim()))
 const selected=rows.filter(r=>ids.includes(r.id))
 return <Modal wide title="Справочник" close={close} scroll={view.scroll} submit={selected.length?()=>insert(selected.map(r=>({...r,id:uid()})),g):null} save={'Добавить в смету ('+selected.length+')'}>
 <div className="search"><Search/><input placeholder="Найти по названию" autoFocus value={q} onChange={e=>set(e.target.value)}/><button type="button" onClick={()=>edit(null,snapshot())}><Plus/>Своя позиция</button></div>
 <div className="filters">{['Все',...kinds].map((k,i)=><button key={k} type="button" className={kind===i-1?'chosen':''} onClick={()=>filter(i-1)}>{k}</button>)}</div>
 <label className="destination">Добавить в раздел<select value={g} onChange={e=>select(e.target.value)}>{d.groups.map(gr=><option value={gr.id} key={gr.id}>{gr.name}</option>)}</select></label>
 <p className="hint">Цены в примерах условные. Нажмите на карандаш, чтобы изменить позицию. Отметьте галочками всё, что нужно добавить в смету.</p>
 <div className="library">{filtered.map(r=><div key={r.id} className="librow">
 <label><input type="checkbox" checked={ids.includes(r.id)} onChange={e=>pick(e.target.checked?[...ids,r.id]:ids.filter(i=>i!==r.id))}/><Icon kind={r.kind}/><span>{r.name}{data.custom.includes(r)&&<small>{isPreset(r)?'Изменено':'Моя позиция'}</small>}</span><b>{rub(r.price)} / {r.unit}</b></label>
 <button type="button" className="plain icon" title="Изменить" aria-label={'Изменить · '+r.name} onClick={()=>edit(r,snapshot())}><Pencil/></button>
 {data.custom.includes(r)&&<button type="button" className="plain icon" title={isPreset(r)?'Вернуть исходную позицию':'Удалить'} onClick={()=>remove(r,snapshot())}>{isPreset(r)?<RotateCcw/>:<Trash2/>}</button>}
 </div>)}
 {!filtered.length&&<p>Совпадений нет. Можно добавить свою позицию.</p>}</div>
 </Modal>
}
export function Archive({data,close,open,duplicate,remove,create}){
 const [q,set]=useState('')
 const docs=data.docs.filter(d=>[d.title,d.num,d.client,d.address].join(' ').toLowerCase().includes(q.toLowerCase().trim())).sort((a,b)=>b.updated-a.updated)
 return <Modal wide title="Мои сметы" close={close}>
 <div className="search"><Search/><input placeholder="Название, номер, заказчик или адрес" autoFocus value={q} onChange={e=>set(e.target.value)}/><button type="button" className="primary" onClick={()=>create()}><Plus/>Новая смета</button></div>
 {docs.map(d=><div className="docrow" key={d.id}>
 <button type="button" className="plain" onClick={()=>open(d)}><FileText/><span>{d.title}<small>№ {d.num} · {dateStr(d.date)} · {states[d.state]}{d.sample?' · Пример':''}</small>{d.client&&<small>{d.client}</small>}</span><b>{rub(totals(d).total)}</b></button>
 <button type="button" className="plain icon" title="Создать копию" onClick={()=>duplicate(d)}><Copy/></button>
 <button type="button" className="plain icon" title="Удалить смету" onClick={()=>remove(d)}><Trash2/></button></div>)}
 {!docs.length&&<p>Сметы не найдены.</p>}</Modal>
}
