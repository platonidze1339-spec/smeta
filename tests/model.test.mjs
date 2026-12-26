import test from 'node:test'
import assert from 'node:assert/strict'
import {newDoc,row,lineTotal,totals,fresh,validate,catalog,libraryRows,saveLibraryRow} from '../src/model.mjs'
test('Копейки и дробные значения',()=>{
 assert.equal(lineTotal(row('x','м',2.01,0,0.5)),1.01)
 assert.equal(lineTotal(row('x','м',255,0,1.125)),286.88)
})
test('Начисления, скидка, НДС и аванс',()=>{
 const d=newDoc()
 d.groups[0].rows=[row('a','шт',100,1,10)]
 Object.assign(d.fees,{overhead:5,profit:10,reserve:5,delivery:100,discount:10,vat:22,advance:1000})
 assert.deepEqual(totals(d).byKind,[0,1000,0,0])
 assert.equal(totals(d).due,427.4)
 Object.assign(d.fees,{included:true,flat:true,discount:80})
 assert.equal(totals(d).total,1220)
 assert.equal(totals(d).vat,220)
 d.fees.discount=2000
 assert.equal(totals(d).total,0)
})
test('Копия смет и проверка формата',()=>{
 const data=fresh()
 assert.equal(totals(validate(data).docs[0]).total,259190)
 data.docs[0].groups[0].rows[0].qty=-1
 assert.throws(()=>validate(data))
})
test('Старый файл без транспортных расходов и единиц расчёта',()=>{
 const data=fresh(), d=data.docs[0]
 d.fees={overhead:5,profit:0,reserve:0,delivery:250,discount:100,flat:true,vat:0,included:false,zero:false,advance:1000}
 validate(data)
 assert.equal(totals(d).total,272299.50)
 assert.equal(totals(d).due,271299.50)
 assert.equal(totals(d).amounts.transport,0)
 assert.ok(!('transport' in d.fees))
})
test('Транспорт от материалов, всей сметы и фиксированной суммой',()=>{
 const d=newDoc()
 d.groups[0].rows=[row('a','шт',700),row('b','кг',300,1)]
 const f=d.fees
 Object.assign(f,{transport:10,transportBase:'materials',delivery:50})
 assert.equal(totals(d).total,1080)
 f.transportBase='all'
 assert.equal(totals(d).total,1150)
 f.transportBase='materials'
 d.groups[0].rows.pop()
 assert.equal(totals(d).total,750)
 f.modes={transport:'rub'}
 assert.equal(totals(d).total,760)
})
test('Фиксированные наценки, процентная доставка, НДС в рублях и аванс в процентах',()=>{
 const d=newDoc()
 d.groups[0].rows=[row('a','м²',1000)]
 const f=d.fees
 Object.assign(f,{overhead:50,profit:100,reserve:200,delivery:5,discount:10,vat:200,advance:25,
  modes:{overhead:'rub',profit:'rub',reserve:'rub',delivery:'percent',vat:'rub',advance:'percent'}})
 assert.equal(totals(d).total,1460)
 assert.equal(totals(d).advance,365)
 assert.equal(totals(d).due,1095)
 f.included=true
 assert.equal(totals(d).vat,200)
 assert.equal(totals(d).due,945)
 f.vat=1500
 assert.equal(totals(d).vat,1260)
})
test('Правка, повторная правка и сброс шаблона без дубликатов',()=>{
 const original=catalog[0], data=fresh()
 data.custom=saveLibraryRow([], {...original,name:'Новая расценка'})
 data.custom=saveLibraryRow(data.custom,{...data.custom[0],price:700})
 const rows=libraryRows(validate(JSON.parse(JSON.stringify(data))).custom)
 assert.equal(rows.length,catalog.length)
 assert.equal(rows[0].price,700)
 assert.equal(rows[0].name,'Новая расценка')
 assert.equal(libraryRows([])[0],original)
 assert.equal(data.docs[0].groups[0].rows[0].price,120)
})
