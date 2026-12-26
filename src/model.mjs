export const uid = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
export const today = () => { const d = new Date(); return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10) }
export const dateStr = d => new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric', month:'long',year:'numeric'})
export const kinds = ['Работы','Материалы','Техника','Прочие расходы']
export const states = ['Черновик','Отправлена','Согласована','В работе','Завершена']
export const units = ['м²','м³','м','пог. м','шт.','компл.','кг','т','л','меш.','упак.','рул.','лист','час','чел.-ч','маш.-ч','смена','сут.','рейс','усл.']
export const fmt = n => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:4}).format(n).replace(/^(\d)(\d{3})(?=,|$)/,'$1 $2')
export const rub = n => fmt(n)+' ₽'
export const round = x => Math.round((x+Number.EPSILON)*100)/100
const percent=(amount,rate,divisor=100)=>{
 const n=BigInt(Math.round(amount*100))*BigInt(Math.round(rate*100))
 const d=BigInt(Math.round(divisor*100))
 return Number((n+d/2n)/d)/100
}
export const lineTotal = r => Number((BigInt(Math.round(r.qty*10000))*BigInt(Math.round(r.price*100))+5000n)/10000n)/100
export const sumGroup = g => round(g.rows.reduce((a,r)=>a+lineTotal(r),0))
export const charges = {
 overhead:'Накладные расходы',profit:'Прибыль',reserve:'Непредвиденные расходы',
 delivery:'Доставка',transport:'Транспортные расходы',discount:'Скидка',vat:'НДС',advance:'Аванс'
}
export const extras = ['overhead','profit','reserve','delivery','transport']
export function fixed(f,key){
 if(key==='discount')return f.flat
 return (f.modes?.[key]??(['delivery','advance'].includes(key)?'rub':'percent'))==='rub'
}
export function feeLabel(f,key){
 const suffix=fixed(f,key)?'':' '+fmt(f[key]??0)+'%'
 if(key==='vat'){
  if(!f.vat)return f.zero?'НДС 0%':'Без НДС'
  return (f.included?'В том числе НДС':'НДС сверху')+suffix
 }
 if(key==='transport'&&!fixed(f,key))return 'Транспорт'+suffix+(f.transportBase==='materials'?' от материалов':' от всех позиций')
 return charges[key]+suffix
}
export function totals(doc){
 const byKind = kinds.map(()=>0)
 for(const g of doc.groups)for(const r of g.rows)byKind[r.kind]=round(byKind[r.kind]+lineTotal(r))
 const base=round(byKind.reduce((a,b)=>a+b,0))
 const f=doc.fees
 const amounts={},bases={}
 function calculate(key,basis,divisor=100){
  bases[key]=basis
  const value=f[key]??0
  return fixed(f,key)?value:percent(basis,value,divisor)
 }
 for(const key of extras){
  const materials=key==='transport'&&f.transportBase==='materials'
  amounts[key]=calculate(key,materials?byKind[1]:base)
 }
 const gross=round(base+extras.reduce((sum,key)=>sum+amounts[key],0))
 const discount=Math.min(gross,calculate('discount',gross))
 amounts.discount=discount
 const net=round(gross-discount)
 const tax=calculate('vat',net,f.included?100+f.vat:100)
 const vat=amounts.vat=f.included?Math.min(net,tax):tax
 const total=round(net+(f.included?0:vat))
 const advance=amounts.advance=calculate('advance',total)
 const due=round(total-advance)
 const fees=[...extras,'discount','vat'].filter(key=>f[key]||key==='vat')
   .map(key=>[key,feeLabel(f,key),key==='discount'?-discount:amounts[key]])
 return {base,byKind,total,due,fees,vat,advance,amounts,bases,taxText:feeLabel(f,'vat'),advanceLabel:feeLabel(f,'advance')}
}
export const group = name => ({id:uid(),name,rows:[]})
export const surfaces={walls:'Стены',floor:'Пол',ceiling:'Потолок',perimeter:'Периметр'}
export const measureUnit=key=>key==='perimeter'?'пог. м':'м²'
export function measure({length,width,height,openings}){
 // Размеры в миллиметрах, результат с точностью количества в смете.
 const mm=n=>Math.round(n*1000)
 const perimeter=2*(mm(length)+mm(width))
 const area=n=>Math.round(n/100)/10000
 const floor=area(mm(length)*mm(width))
 const walls=area(perimeter*mm(height)-Math.round(openings*1e6))
 return {walls,floor,ceiling:floor,perimeter:perimeter/1000}
}
export function roomError(room){
 if(!room.length||!room.width||!room.height)return 'Укажите длину, ширину и высоту больше нуля.'
 const values=measure(room)
 if(values.walls<0)return 'Площадь проёмов больше площади стен.'
 if(!values.floor||Object.values(values).some(n=>n>1e6))return 'Проверьте размеры комнаты в метрах.'
 return ''
}
export function account(d){
 const t=totals(d)
 const plan=d.budget??t.base
 let spent=0,received=0
 for(const entry of d.ledger??[]){
  if(entry.income)received=round(received+entry.amount)
  else spent=round(spent+entry.amount)
 }
 return {plan,spent,received,earned:round(received-spent),balance:round(plan-spent),due:round(t.total-received)}
}
export const historyLimit=30
export function snapshotDoc({versions,...doc}){return doc}
export function revise(previous,next,label,merge=false){
 const versions=previous.versions??[]
 const at=Date.now()
 const entry={at,label,doc:snapshotDoc(previous)}
 return {...next,updated:at,sample:false,versions:merge?versions:[entry,...versions.slice(0,historyLimit-1)]}
}
export function describeEdit(before,patch){
 if(patch.title!==undefined)return 'Изменены данные сметы'
 if(patch.state!==undefined)return 'Изменён статус'
 if(patch.note!==undefined)return 'Изменено примечание'
 if(patch.fees)return 'Изменены начисления'
 const groups=patch.groups
 if(!groups)return 'Изменена смета'
 if(groups.length!==before.groups.length)return groups.length>before.groups.length?'Добавлен раздел':'Удалён раздел'
 const i=groups.findIndex((g,k)=>g!==before.groups[k])
 const g=groups[i],old=before.groups[i]
 if(!g||old.id!==g.id)return 'Изменён порядок разделов'
 if(g.name!==old.name)return 'Переименован раздел'
 if(g.rows.length!==old.rows.length)return (g.rows.length>old.rows.length?'Добавлены позиции':'Удалены позиции')+' · '+g.name
 const j=g.rows.findIndex((r,k)=>r!==old.rows[k])
 const r=g.rows[j],prev=old.rows[j]
 if(!r||prev.id!==r.id)return 'Изменён порядок позиций'
 const action=prev.qty!==r.qty?'Изменено количество':prev.price!==r.price?'Изменена цена':'Изменена позиция'
 return action+' · '+r.name
}
export const newDoc = (num='001',contractor='') => ({
 id:uid(),num,title:'Новая смета',date:today(),address:'',client:'',contractor,phone:'',contract:'',term:'',note:'',state:0,
 fees:{overhead:0,profit:0,reserve:0,delivery:0,transport:0,discount:0,flat:false,vat:0,included:false,zero:false,advance:0},
 groups:[group('Основной раздел')],rooms:[],ledger:[],budget:null,updated:Date.now()
})
export const row = (name='',unit='м²',price=0,kind=0,qty=1) => ({id:uid(),name,unit,price,kind,qty,comment:''})
export const sample = () => ({
 ...newDoc(),title:'Ремонт квартиры',client:'Александр Петров',address:'ул. Лесная, д. 12, кв. 45', sample:true,
 groups:[
 {...group('Подготовительные работы'),rows:[
 row('Демонтаж старых обоев','м²',120,0,85),
 row('Демонтаж напольного покрытия','м²',250,0,48),
 row('Грунтовка глубокого проникновения','л',180,1,20),
 row('Вывоз строительного мусора','рейс',5500,2,2)]},
 {...group('Стены и потолок'),rows:[
 row('Штукатурка стен по маякам','м²',650,0,85),
 row('Смесь гипсовая, 30 кг','меш.',480,1,32),
 row('Шпаклёвка стен','м²',380,0,85),
 row('Покраска потолка в два слоя','м²',350,0,48),
 row('Краска интерьерная, 10 л','шт.',3250,1,2)]},
 {...group('Устройство пола'),rows:[
 row('Укладка ламината','м²',520,0,48),
 row('Ламинат 33 класса','м²',1150,1,52),
 row('Монтаж плинтуса','пог. м',220,0,36),
 row('Доставка материалов','усл.',3500,3)]}]
})
const extra=[
 ['Снятие старой плитки','м²',350],['Демонтаж перегородок','м²',600],['Грунтование стен','м²',80],['Поклейка обоев','м²',380],['Покраска стен','м²',360],['Монтаж перегородок из ГКЛ','м²',950],['Укладка керамической плитки','м²',1600],['Затирка швов','м²',250],['Устройство стяжки пола','м²',680],['Укладка линолеума','м²',290],['Монтаж натяжного потолка','м²',650],['Установка межкомнатной двери','шт.',4200],['Монтаж розетки','шт.',450],['Прокладка кабеля','пог. м',150],['Установка смесителя','шт.',1800],['Монтаж унитаза','шт.',3500],['Прокладка труб','пог. м',440],['Кладка газобетонных блоков','м³',4000],['Бетонирование фундамента','м³',4500],['Устройство кровли','м²',1300],['Земляные работы','м³',900],
 ['Цемент, 50 кг','меш.',650,1],['Песок строительный','м³',1300,1],['Щебень','м³',2600,1],['Бетон М300','м³',6500,1],['Арматура 12 мм','пог. м',75,1],['Гипсокартон, 12,5 мм','лист',480,1],['Плиточный клей, 25 кг','меш.',590,1],['Плитка керамическая','м²',1400,1],['Обои','рул.',1550,1],['Шпаклёвка, 20 кг','меш.',700,1],
 ['Аренда бетономешалки','сут.',900,2],['Аренда экскаватора','маш.-ч',3600,2],['Аренда строительных лесов','сут.',1200,2],['Аренда виброплиты','сут.',1700,2],['Разгрузка и подъём','усл.',2500,3],['Расходные инструменты','компл.',1500,3],['Уборка после ремонта','усл.',4000,3]]
// Preset edits reuse the original ID, even after a rename or a reload.
export const catalog=[...sample().groups.flatMap(g=>g.rows),...extra.map(a=>row(...a))]
 .map(r=>({...r,qty:1,id:'preset:'+r.name}))
export const isPreset=r=>catalog.some(x=>x.id===r.id)
export function libraryRows(custom){
 const saved=new Map(custom.map(r=>[r.id,r]))
 return [...custom.filter(r=>!isPreset(r)),...catalog.map(r=>saved.get(r.id)??r)]
}
export function saveLibraryRow(custom,r){
 if(custom.some(x=>x.id===r.id))return custom.map(x=>x.id===r.id?r:x)
 return [r,...custom]
}
export const fresh=()=>{const doc=sample();return {docs:[doc],current:doc.id,custom:[],contractor:''}}
export function validate(data){
 const check=v=>{if(!v)throw Error('Не удалось прочитать данные смет. Проверьте файл и его версию.')}
 const str=x=>typeof x==='string'&&x.length<=10000
 const num=(x,max=1e9)=>Number.isFinite(x)&&x>=0&&x<=max
 const validRow=r=>{check([r.id,r.name,r.unit,r.comment].every(str)&&num(r.price)&&num(r.qty,1e6)&&kinds[r.kind]&&Number.isInteger(r.kind))}
 check(Array.isArray(data.docs)&&data.docs.length&&Array.isArray(data.custom)&&str(data.contractor))
 data.custom.forEach(validRow)
 function validDoc(d){
  check([d.id,d.title,d.num,d.address,d.client,d.contractor,d.phone,d.contract,d.term,d.note].every(str)&&/^\d{4}-\d\d-\d\d$/.test(d.date)&&Number.isFinite(Date.parse(d.date))&&states[d.state]&&Array.isArray(d.groups)&&d.groups.length)
  for(const [key,value] of Object.entries(newDoc().fees)){
   if(key==='transport'&&d.fees[key]===undefined)continue
   check(typeof value==='number'?num(d.fees[key]):typeof d.fees[key]==='boolean')
  }
  check([undefined,'materials','all'].includes(d.fees.transportBase))
  if(d.fees.modes!==undefined){
   check(d.fees.modes&&typeof d.fees.modes==='object'&&!Array.isArray(d.fees.modes))
   for(const [k,v] of Object.entries(d.fees.modes))check(Object.hasOwn(charges,k)&&['percent','rub'].includes(v))
  }
  for(const g of d.groups){check(str(g.name)&&str(g.id)&&Array.isArray(g.rows));g.rows.forEach(validRow)}
  check(d.budget==null||num(d.budget,1e12))
  if(d.rooms!==undefined){
   check(Array.isArray(d.rooms))
   for(const r of d.rooms)check(str(r.id)&&str(r.name)&&[r.length,r.width,r.height].every(v=>num(v,1000))&&num(r.openings,1e6)&&!roomError(r))
  }
  if(d.ledger!==undefined){
   check(Array.isArray(d.ledger))
   for(const r of d.ledger)check(str(r.id)&&str(r.name)&&typeof r.income==='boolean'&&num(r.amount)&&r.amount>0&&Number.isInteger(r.kind)&&kinds[r.kind]&&/^\d{4}-\d\d-\d\d$/.test(r.date)&&Number.isFinite(Date.parse(r.date)))
  }
 }
 for(const d of data.docs){
  validDoc(d)
  if(d.versions!==undefined){
   check(Array.isArray(d.versions)&&d.versions.length<=historyLimit)
   for(const item of d.versions){
    check(str(item.label)&&Number.isFinite(item.at)&&Number.isFinite(new Date(item.at).getTime())&&item.doc.id===d.id&&item.doc.versions===undefined)
    validDoc(item.doc)
   }
  }
 }
 check(data.docs.some(d=>d.id===data.current))
 return data
}
