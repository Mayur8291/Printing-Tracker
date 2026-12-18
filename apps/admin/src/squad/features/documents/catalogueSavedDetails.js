// Store successful presentation settings per account. The structured-cloned browser key is non-extractable.
function open() {
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open('scott-catalogue-preferences',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('details');
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
}
async function record(mode,action){
  const db=await open();
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction('details',mode),request=action(tx.objectStore('details'));
    tx.oncomplete=()=>resolve(request.result);tx.onabort=()=>reject(request.error||tx.error);
  });}finally{db.close();}
}
export async function savedDetails(account){
  const data=await record('readonly',store=>store.get(account));if(!data)return null;
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.iv,additionalData:new TextEncoder().encode(account)},data.key,data.cipher);
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function encrypted(account,form){
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(account)},key,new TextEncoder().encode(JSON.stringify(form)));
  return {key,iv,cipher};
}
export const forgetDetails=account=>record('readwrite',store=>store.delete(account));

export async function rememberDetails(account,form){
  const data=await encrypted(account,form);
  return record('readwrite',store=>store.put(data,account));
}
// An atomic add binds one request to this account and generation, even in two tabs.
export async function reserveCatalogue(account,intent){
  const data=await encrypted(account,intent);
  try{await record('readwrite',store=>store.add({...data,intentId:intent.id},account));return intent;}
  catch(error){if(error?.name!=='ConstraintError')throw error;return savedDetails(account);}
}
export async function finishCatalogue(account,id){
  const db=await open();
  try{await new Promise((resolve,reject)=>{
    const tx=db.transaction('details','readwrite'),store=tx.objectStore('details'),r=store.get(account);
    r.onsuccess=()=>{if(r.result?.intentId===id)store.delete(account);};
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });}finally{db.close();}
}
