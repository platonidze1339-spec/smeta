import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
let cloud=null
const id='11111111-1111-4111-8111-111111111111'
try{
for(const device of [1,2]){
 const p=await browser.newPage()
 p.setDefaultTimeout(4000)
 p.on('pageerror',console.log)
 await p.route('https://test-local.supabase.co/**',async route=>{
 const req=route.request()
 if(req.method()==='OPTIONS')return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'}})
 const reply=json=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}})
 if(req.url().includes('/auth/'))return reply({access_token:'test-session',expires_in:3600,token_type:'bearer',refresh_token:'mock',user:{id,email:'demo@example.org'}})
 if(req.method()==='GET')return reply(cloud?[cloud]:[])
 cloud=req.postDataJSON()
 return reply([{revision:cloud.revision}])
 })
 await p.goto(process.env.SMETA_URL||'http://127.0.0.1:8732/')
 if(device===1){
  await p.locator('.note textarea').fill('Проверка обмена')
  await p.locator('.calc').click()
  await p.locator('[data-fee=transport] input').fill('10')
  await p.locator('[data-fee=transport] select').selectOption('materials')
  await p.locator('dialog button[type=submit]').click()
  await p.locator('.lookup').click()
  await p.locator('.librow').first().getByTitle('Изменить').click()
  await p.getByLabel('Наименование',{exact:true}).fill('Расценка из облака')
  await p.locator('dialog button[type=submit]').click()
  await p.getByRole('button',{name:'Закрыть'}).click()
 }
 await p.locator('.saved').click()
 const form=p.locator('dialog')
 await form.locator('[name=url]').fill('https://test-local.supabase.co')
 await form.locator('[name=key]').fill('sb_publishable_example')
 await form.locator('[name=email]').fill('demo@example.org')
 await form.locator('[name=password]').fill('mock')
 await form.locator('button[type=submit]').click()
 try{await form.getByText('Данные синхронизированы.').waitFor()}catch(e){console.log(await form.innerText());throw e}
 assert.equal(await p.locator('.note textarea').inputValue(),'Проверка обмена')
 await p.getByRole('button',{name:'Закрыть'}).click()
 assert.equal((await p.locator('.blueprint strong').innerText()).replace(/\s/g,''),'267716₽')
 await p.locator('.lookup').click()
 assert.equal(await p.getByRole('button',{name:'Изменить · Расценка из облака',exact:true}).count(),1)
 console.log('Device',device,'OK')
 await p.close()
}
}finally{await browser.close()}
