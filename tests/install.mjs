import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright-core'

const url=process.env.SMETA_URL||'http://127.0.0.1:8732/'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function open(device,setup){
 const context=await browser.newContext({...devices[device],locale:'ru-RU',deviceScaleFactor:1})
 context.setDefaultTimeout(5000)
 context.on('weberror',err=>errors.push(err.error().message))
 const page=await context.newPage()
 if(setup)await page.addInitScript(setup)
 await page.goto(url)
 await page.waitForSelector('h1')
 return page
}
// В тестовом профиле имитируем выбор пользователя, не устанавливая PWA в ОС.
async function offer(page,outcome){
 const prevented=await page.evaluate(outcome=>{
  const event=new Event('beforeinstallprompt',{cancelable:true})
  event.prompt=async()=>{
   window.promptCalls=(window.promptCalls||0)+1
   if(outcome==='error')throw new Error('Prompt unavailable')
   if(outcome==='accepted')return {outcome}
  }
  event.userChoice=Promise.resolve({outcome})
  window.dispatchEvent(event)
  return event.defaultPrevented
 },outcome)
 assert.ok(prevented)
}
try{
 const pc=await open()
 const banner=pc.locator('.install')
 await banner.getByText('Позже').click()
 await pc.reload()
 await pc.waitForSelector('h1')
 assert.equal(await banner.count(),0)
 await pc.getByTitle('Настройки').click()
 await offer(pc,'dismissed')
 const button=pc.getByRole('button',{name:'Установить приложение',exact:true})
 await button.click()
 await button.waitFor({state:'hidden'})
 assert.equal(await pc.evaluate(()=>window.promptCalls),1)
 const next=await pc.context().newPage()
 await next.goto(url)
 await next.locator('.install').waitFor({timeout:5000})
 await next.evaluate(()=>window.dispatchEvent(new Event('appinstalled')))
 await next.locator('.install').waitFor({state:'hidden'})
 await pc.locator('dialog').getByText('Установка приложения').waitFor({state:'hidden'})
 await next.reload()
 await next.waitForSelector('h1')
 assert.equal(await next.locator('.install').count(),0)
 await pc.context().close()
 console.log('ПК — «Позже», установка из настроек, отмена и установка в другой вкладке')

 const android=await open('Pixel 5')
 const action=android.locator('.install .primary')
 await action.click()
 await android.locator('.install').getByText(/главный экран/).waitFor()
 await offer(android,'error')
 await action.click()
 await android.getByText(/Не удалось открыть окно установки/).waitFor()
 await offer(android,'accepted')
 await action.click()
 await android.locator('.install').waitFor({state:'hidden'})
 assert.equal(await android.evaluate(()=>window.promptCalls),2)
 await android.reload()
 await android.waitForSelector('h1')
 assert.equal(await android.locator('.install').count(),0)
 await android.context().close()
 console.log('Android — ручная установка, позднее событие браузера, ошибка и повторная попытка')

 const ios=await open('iPhone 13')
 for(const width of [320,390,768]){
  await ios.setViewportSize({width,height:800})
  assert.ok(await ios.locator('.install').evaluate(el=>el.scrollWidth<=el.clientWidth))
 }
 await ios.setViewportSize({width:320,height:680})
 await ios.getByRole('button',{name:'Как установить'}).click()
 await ios.getByText(/Поделиться.*На экран.*Домой/).waitFor()
 await ios.getByText('Понятно').click()
 await ios.getByTitle('Настройки').click()
 await ios.locator('dialog').getByText(/Safari.*Поделиться/).waitFor()
 await ios.context().close()
 console.log('iPhone — инструкция Safari на странице и в настройках')

 for(const setup of [
  ()=>Object.defineProperty(navigator,'standalone',{value:true}),
  ()=>{
   const match=window.matchMedia.bind(window)
   window.matchMedia=q=>match(q.includes('display-mode: standalone')?'all':q)
  }
 ]){
  const page=await open(undefined,setup)
  assert.equal(await page.locator('.install').count(),0)
  await page.getByTitle('Настройки').click()
  await page.locator('dialog').waitFor()
  assert.equal(await page.getByText('Установка приложения').count(),0)
  await page.context().close()
 }
 assert.deepEqual(errors,[])
 console.log('В режиме приложения предложение скрыто')
}finally{await browser.close()}
