import {fmt,dateStr,rub,totals,sumGroup,lineTotal,kinds,extras,fixed} from './model.mjs'
const loaded=new Map()
export function load(src){
 if(!loaded.has(src))loaded.set(src,new Promise((ok,fail)=>{
 const script=document.createElement('script')
 script.src=src;script.onload=ok;script.onerror=()=>{loaded.delete(src);fail(Error('Нет доступа к '+src))}
 document.head.append(script)
 }))
 return loaded.get(src)
}
export function download(blob,name){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=name
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function details(d){
 return [['Объект',d.address],['Заказчик',[d.client,d.phone].filter(Boolean).join(', ')],['Исполнитель',d.contractor],['Договор',d.contract],['Срок',d.term]].filter(a=>a[1]).map(a=>a.join('  —  '))
}
const heading=d=>'Смета № '+d.num+' от '+dateStr(d.date)
const columns=['№','Наименование','Вид затрат','Ед. изм.','Кол-во','Цена, ₽','Сумма, ₽']
const desc=r=>r.name+(r.comment?'\n'+r.comment:'')
const blue='#244f9d'
const signature='Исполнитель ____________________              Заказчик ____________________'
export function pdfDocument(d){
 const t=totals(d)
 const band=(text,n)=>[{text,colSpan:6,fillColor:'#eaf0fa',bold:true},{},{},{},{},{},{text:rub(n),bold:true,alignment:'right',fillColor:'#eaf0fa'}]
 const body=[columns.map((text,i)=>({text,bold:true,color:'white',fillColor:blue,alignment:i>3?'right':'left'}))]
 let idx=0
 for(const g of d.groups){
 body.push(band(g.name,sumGroup(g)))
 for(const r of g.rows)body.push([++idx,desc(r),kinds[r.kind],r.unit,fmt(r.qty),fmt(r.price),fmt(lineTotal(r))].map((text,i)=>({text,alignment:i>3?'right':'left'})))
 }
 const rows=[['Сумма позиций',t.base],...t.fees.map(([key,label,amount])=>[label,key==='vat'&&!d.fees.vat?'—':amount]),['Итого по смете',t.total]]
 if(d.fees.advance)rows.push([t.advanceLabel,t.advance],[t.due<0?'Переплата':'К оплате',Math.abs(t.due)])
 const layout={hLineColor:()=>'#d6dfec',vLineWidth:()=>0,hLineWidth:()=>.6,paddingTop:()=>5,paddingBottom:()=>5}
 return {pageSize:'A4',pageMargins:[30,35,30,40],defaultStyle:{font:'Roboto',fontSize:9,color:'#1d2b45'},info:{title:heading(d)},
 footer:(page,count)=>({text:page+' / '+count,alignment:'right',margin:[0,12,30,0],color:'#536381'}),
 content:[{text:heading(d),fontSize:14,bold:true,color:blue},{text:d.title,fontSize:19,bold:true,margin:[0,6,0,9]},
 ...details(d).map(text=>({text,fontSize:10,margin:[0,0,0,4]})),
 {table:{headerRows:1,dontBreakRows:true,widths:[20,'*',58,36,47,63,75],body},layout,margin:[0,10,0,10]},
 {unbreakable:true,table:{widths:['*',110],body:rows.map(([text,value])=>[text,typeof value==='number'?rub(value):value].map(x=>({text:x,alignment:'right',bold:text==='Итого по смете'||text==='К оплате',fontSize:11})))},layout},
 ...(d.note?[{text:'Примечание',bold:true,margin:[0,14,0,4]},{text:d.note,fontSize:10}]:[]),
 {text:signature,alignment:'center',fontSize:10,margin:[0,32,0,0]}]}
}
export async function makeExcel(d){
 const t=totals(d),f=d.fees,wb=new window.ExcelJS.Workbook()
 wb.creator='МояСмета'
 const ws=wb.addWorksheet('Смета',{views:[{showGridLines:false}],pageSetup:{paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0,orientation:'portrait'}})
 ws.columns=[6,39,16,11,13,16,19].map(width=>({width}))
 const money='#,##0.00;[Red]-#,##0.00;0.00'
 const formula=(formula,result)=>({formula,result})
 function add(values,{merge=0,bg='',bold=false,size=11,height=23,color='1B2A42'}={}){
 const row=ws.addRow(values)
 if(merge)ws.mergeCells(row.number,1,row.number,merge)
 row.height=height
 for(let i=1;i<=7;i++){
 const c=row.getCell(i)
 c.font={name:'Calibri',size,bold,color:{argb:'FF'+color}}
 c.alignment={horizontal:i>4?'right':'left',vertical:'middle',wrapText:true,indent:1}
 if(bg)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+bg}}
 if(i>=6)c.numFmt=money
 c.border={bottom:{style:'hair',color:{argb:'FFD8E1ED'}}}
 }
 return row.number
 }
 const full=(text,opts={})=>add([text],{merge:7,height:Math.max(24,text.split('\n').reduce((n,line)=>n+Math.ceil((line.length+1)/80),0)*18),...opts})
 full(heading(d),{bold:true,size:14,color:'2459AE',height:30})
 full(d.title,{bold:true,size:16,height:d.title.length>55?63:36})
 details(d).forEach(x=>full(x))
 const header=add(columns,{bg:'2459AE',bold:true,color:'FFFFFF',height:30})
 ws.pageSetup.printTitlesRow=header+':'+header
 ws.views=[{state:'frozen',ySplit:header,showGridLines:false}]
 const sumrows=[]
 const summary=(label,val,opts={})=>add([label,null,null,null,null,null,val],{merge:6,...opts})
 let idx=0
 for(const g of d.groups){
 const first=ws.rowCount+2
 sumrows.push('G'+summary(g.name,g.rows.length?formula('ROUND(SUM(G'+first+':G'+(first+g.rows.length-1)+'),2)',sumGroup(g)):0,{bg:'E9F1FF',bold:true,height:g.name.length>68?46:27}))
 for(const r of g.rows){
 const i=ws.rowCount+1
 add([++idx,desc(r),kinds[r.kind],r.unit,r.qty,r.price,formula('ROUND(E'+i+'*F'+i+',2)',lineTotal(r))],{bg:idx%2===0?'F7F9FD':'FFFFFF',height:Math.max(32,desc(r).split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(s.length/30)),0)*17)})
 for(const j of [5,6])ws.getCell(i,j).font={name:'Calibri',size:11,color:{argb:'FF2058B4'}}
 }
 }
 const last=ws.rowCount
 const materialSum='SUMIF(C'+(header+1)+':C'+last+',"Материалы",G'+(header+1)+':G'+last+')'
 const base='G'+summary('Сумма позиций',formula('ROUND('+sumrows.join('+')+',2)',t.base),{bold:true})
 let amount=base
 for(const [key,label,value] of t.fees){
 let v=value
 if(extras.includes(key)&&!fixed(f,key)){
  const basis=key==='transport'&&f.transportBase==='materials'?materialSum:base
  v=formula('ROUND('+basis+'*'+f[key]+'/100,2)',value)
 }
 if(key==='discount')v=formula('-MIN('+amount+','+(f.flat?f.discount:'ROUND(('+amount+')*'+f.discount+'/100,2)')+')',value)
 if(key==='vat'){
  if(!f.vat)v='—'
  else if(!fixed(f,key))v=formula('ROUND(('+amount+')*'+f.vat+'/'+(f.included?100+f.vat:100)+',2)',value)
  else if(f.included)v=formula('MIN('+amount+','+f.vat+')',value)
 }
 const i=summary(label,v)
 if(key!=='vat'||(f.vat&&!f.included))amount+='+G'+i
 }
 const total=summary('Итого по смете, ₽',formula('ROUND('+amount+',2)',t.total),{bold:true,bg:'DAE9FF',height:32,size:13})
 if(f.advance){
  const advance=fixed(f,'advance')?t.advance:formula('ROUND(G'+total+'*'+f.advance+'/100,2)',t.advance)
  const i=summary(t.advanceLabel,advance)
  summary('Остаток к оплате (минус — переплата)',formula('ROUND(G'+total+'-G'+i+',2)',t.due),{bold:true})
 }
 if(d.note){full('Примечание',{bold:true});for(const part of d.note.match(/[\s\S]{1,700}/g)||[])full(part)}
 full(signature,{height:55})
 return wb.xlsx.writeBuffer()
}
export async function output(d,format){
 const name=('Смета '+d.num+' '+d.title).replace(/[\\/:*?"<>|]/g,'-')
 if(format==='xlsx'){
 await load('assets/vendor/exceljs.min.js')
 download(new Blob([await makeExcel(d)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),name+'.xlsx')
 }else{
 await load('assets/vendor/pdfmake.min.js');await load('assets/vendor/vfs_fonts.js')
 const pdf=window.pdfMake.createPdf(pdfDocument(d))
 const blob=await new Promise((ok,fail)=>{pdf.getBlob(ok);setTimeout(()=>fail(Error('Попробуйте ещё раз.')),60000)})
 if(format==='pdf')download(blob,name+'.pdf')
 else{
 const el=document.createElement('iframe')
 el.style='position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0;border:none'
 el.src=URL.createObjectURL(blob)
 el.onload=()=>setTimeout(()=>{try{el.contentWindow.focus();el.contentWindow.print()}catch{download(blob,name+'.pdf')}},350)
 document.body.append(el)
 setTimeout(()=>{URL.revokeObjectURL(el.src);el.remove()},120000)
 }
 }
}
