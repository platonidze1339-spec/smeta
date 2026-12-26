let db
export function openDB(){
 return new Promise((ok,fail)=>{
 const req=indexedDB.open('moya-smeta',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('data')
 req.onsuccess=()=>{db=req.result;ok()}
 req.onerror=()=>fail(req.error)
 })
}
function access(key,value,mode){
 return new Promise((ok,fail)=>{
 const tx=db.transaction('data',mode==='read'?'readonly':'readwrite')
 const store=tx.objectStore('data')
 const req=mode==='read'?store.get(key):mode==='put'?store.put(value,key):store.delete(key)
 tx.oncomplete=()=>ok(req.result)
 tx.onabort=()=>fail(tx.error)
 })
}
export const getItem=k=>access(k,null,'read')
export const setItem=(k,v)=>access(k,v,'put')
export const removeItem=k=>access(k,null,'delete')
export const storage={getItem,setItem,removeItem}
