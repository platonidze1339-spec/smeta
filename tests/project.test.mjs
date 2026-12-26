import test from 'node:test'
import assert from 'node:assert/strict'
import {measure,roomError,account,revise,validate,fresh,historyLimit} from '../src/model.mjs'

const room={id:'a',name:'Кухня',length:5,width:3.5,height:2.7,openings:3.4}
test('Обмеры, вычет проёмов и дробные метры',()=>{
 assert.deepEqual(measure(room),{floor:17.5,ceiling:17.5,walls:42.5,perimeter:17})
 assert.equal(measure({...room,width:3.555}).floor,17.775)
 assert.equal(roomError(room),'')
 assert.ok(roomError({...room,height:0}))
 assert.ok(roomError({...room,openings:46}))
})
test('Бюджет, аванс, оплаты и перерасход',()=>{
 const d=fresh().docs[0]
 d.fees.advance=500
 assert.deepEqual(account(d),{plan:259190,spent:0,received:0,earned:0,balance:259190,due:259190})
 d.budget=1000
 d.ledger=[{amount:500,income:true},{amount:1000.11,income:false},{amount:0.19,income:false}]
 assert.deepEqual(account(d),{plan:1000,spent:1000.3,received:500,earned:-500.3,balance:-0.3,due:258690})
})
test('История не вкладывается сама в себя и совместима со старыми копиями',()=>{
 const data=fresh()
 let d=data.docs[0]
 delete d.rooms;delete d.ledger;delete d.budget
 validate(data)
 d=revise(d,{...d,rooms:[room]},'Обмер')
 d=revise(d,{...d,note:'А'},'Правка')
 d=revise(d,{...d,note:'АБ'},'Правка',true)
 assert.equal(d.versions.length,2)
 d=revise(d,d.versions[1].doc,'Возврат')
 assert.equal(d.rooms,undefined)
 assert.equal(d.versions[0].doc.note,'АБ')
 for(let i=0;i<50;i++)d=revise(d,{...d,note:String(i)},'Правка')
 assert.equal(d.versions.length,historyLimit)
 assert.ok(d.versions.every(v=>!v.doc.versions))
 data.docs=[d]
 validate(JSON.parse(JSON.stringify(data)))
 d.versions[0].doc.ledger=[{amount:-1}]
 assert.throws(()=>validate(data))
})
