import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const mime={html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'}
http.createServer((req,res)=>{
 let file=req.url.split('?')[0].slice(1)||'index.html'
 if(!/^(index\.html|sw\.js|manifest\.webmanifest|assets\/(vendor\/)?[a-zA-Z0-9._-]+)$/.test(file)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
  res.writeHead(404);res.end();return
 }
 res.writeHead(200,{'Content-Type':mime[path.extname(file).slice(1)]||'text/plain','Cache-Control':'no-cache'})
 fs.createReadStream(file).pipe(res)
}).listen(8732,'127.0.0.1',()=>console.log('http://127.0.0.1:8732/'))
