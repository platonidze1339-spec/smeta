import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync} from 'node:fs'
import {extname} from 'node:path'

// Две сборки под тем же путём, что и на GitHub Pages.
const hash=s=>'sha256-'+createHash('sha256').update(s).digest('base64')
const html=readFileSync('index.html','utf8'),sw=readFileSync('sw.js','utf8')
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'}
let version=1,broken=false
const server=createServer((req,res)=>{
 const path=req.url.split('?')[0].replace(/^\/smeta\//,'')||'index.html'
 if(!/^(index\.html|sw\.js|manifest\.webmanifest|assets\/(vendor\/)?[\w.-]+)$/.test(path)){
  res.writeHead(404).end();return
 }
 const index=html.replace('<html ',`<html data-version="${version}" `)
 const worker=sw.replace(hash(html),hash(index)).replace("const CACHE=PREFIX+'","const CACHE=PREFIX+'"+version+"-")
 res.writeHead(200,{'Content-Type':mime[extname(path)],'Cache-Control':'no-cache'})
 if(path==='sw.js')res.end(worker)
 else if(path==='index.html')res.end(index)
 else if(broken&&path==='assets/app.css')res.end('incomplete')
 else res.end(readFileSync(path))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port+'/smeta/'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const context=await browser.newContext({locale:'ru-RU'})
 context.setDefaultTimeout(7500)
 const page=await context.newPage()
 const notice=page.locator('.update')
 const check=()=>page.evaluate(()=>window.dispatchEvent(new Event('online')))
 const current=()=>page.locator('html').getAttribute('data-version')
 const note=page.locator('.note textarea')
 await page.goto(url)
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null)
 await page.waitForSelector('h1')
 assert.equal(await notice.count(),0)
 await note.fill('Моя смета до обновления')
 await note.blur()
 await page.getByText('Сохранено на устройстве').waitFor()
 version=2
 broken=true
 const result=await page.evaluate(async()=>{
  const reg=await navigator.serviceWorker.ready
  const finished=new Promise(resolve=>reg.addEventListener('updatefound',()=>{
   const w=reg.installing
   w.addEventListener('statechange',()=>{if(['installed','redundant'].includes(w.state))resolve(w.state)})
  },{once:true}))
  await reg.update()
  return finished
 })
 assert.equal(result,'redundant')
 assert.equal(await notice.count(),0)
 await page.reload()
 assert.equal(await current(),'1')
 console.log('Повреждённая сборка отклонена, прежняя версия работает')
 await page.getByTitle('Настройки').click()
 broken=false
 await check()
 await page.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting)
 assert.equal(await notice.count(),0)
 await page.getByRole('button',{name:'Отмена'}).click()
 await notice.waitFor()
 mkdirSync('tests/tmp',{recursive:true})
 for(const width of [1366,320,390]){
  await page.setViewportSize({width,height:760})
  const rect=await notice.boundingBox()
  assert.ok(rect.x>=0&&rect.x+rect.width<=width&&rect.y+rect.height<=760)
  await page.screenshot({path:'tests/tmp/update-'+width+'.png'})
 }
 await notice.getByText('Позже').click()
 await notice.waitFor({state:'hidden'})
 assert.equal(await current(),'1')
 const second=await context.newPage()
 await second.goto(url)
 await second.locator('.update').waitFor()
 await second.getByTitle('Настройки').click()
 await page.reload()
 await notice.waitFor()
 await context.setOffline(true)
 await notice.getByText('Обновить',{exact:true}).click()
 await page.waitForSelector('html[data-version="2"] h1')
 assert.equal(await note.inputValue(),'Моя смета до обновления')
 assert.equal(await notice.count(),0)
 assert.ok(await second.locator('dialog').isVisible())
 await second.getByRole('button',{name:'Отмена'}).click()
 await second.locator('.update').getByText('Обновить',{exact:true}).click()
 await second.waitForSelector('html[data-version="2"] h1')
 assert.equal(await page.evaluate(async()=>(await caches.keys()).length),1)
 console.log('Обновление применено без сети, смета сохранена, другая вкладка не прервана')
}finally{await browser.close();server.close()}
