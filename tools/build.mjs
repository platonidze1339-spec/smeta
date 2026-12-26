import {build} from 'esbuild'
import {readFileSync,writeFileSync,copyFileSync,readdirSync} from 'node:fs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {createHash} from 'node:crypto'
for(const n of [192,512,'mask']){
 const canvas=createCanvas(+n||512,+n||512)
 const ctx=canvas.getContext('2d')
 const s=canvas.width
 if(n==='mask'){ctx.fillStyle='#225ee8';ctx.fillRect(0,0,s,s)}
 const margin=n==='mask'?56:0
 const svg=readFileSync('assets/icon.svg','utf8').replace('width="48" height="48"','width="512" height="512"')
 ctx.drawImage(await loadImage(Buffer.from(svg)),margin,margin,s-margin*2,s-margin*2)
 writeFileSync('assets/'+(n==='mask'?n:s)+'.png',canvas.toBuffer('image/png'))
}
let fonts=''
for(const weight of [400,500,600,700]) for(const lang of ['latin','cyrillic']){
 const path='inter-'+lang+'-'+weight+'-normal.woff2'
 copyFileSync('node_modules/@fontsource/inter/files/'+path,'assets/'+path)
 fonts+='@font-face{font-family:Inter;src:url('+path+') format("woff2");font-style:normal;font-weight:'+weight+';font-display:swap;unicode-range:'+(lang==='latin'?'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2212':'U+0400-045F,U+20BD,U+2116')+'}\n'
}
writeFileSync('assets/app.css', fonts+readFileSync('src/style.css','utf8'))
await build({entryPoints:['src/app.jsx','src/cloud.js'],outdir:'assets',bundle:true,format:'iife',target:'es2020',minify:true,define:{'process.env.NODE_ENV':'"production"'},legalComments:'eof'})
const files=['index.html','manifest.webmanifest',...readdirSync('assets',{recursive:true}).map(f=>'assets/'+f.replaceAll('\\','/')).filter(f=>/\.(js|png|woff2|svg|css)$/.test(f))]
const manifest=JSON.stringify(files.sort().map(f=>[f,'sha256-'+createHash('sha256').update(readFileSync(f)).digest('base64')]))
const worker=readFileSync('src/sw.js','utf8').replace('__FILES__',manifest)
const version=createHash('sha256').update(worker).digest('hex').slice(0,12)
writeFileSync('sw.js',worker.replace('__VERSION__',version))
