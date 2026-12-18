// Dedicated workers have no public parameters. The only target is this project.
export type Work = () => Promise<Record<string,unknown>>;
export function guarded(secret:string|undefined, work:Work) {
 return async (req:Request) => {
  const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
  if(req.method!=="POST")return reply({error:"METHOD"},405);
  if(!secret||secret.length<32)return reply({error:"CONFIG"},503);
  const header=req.headers.get("authorization")??"";
  if(header.length>1024)return reply({error:"UNAUTHORIZED"},401);
  const hash=async(s:string)=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
  const [left,right]=await Promise.all([hash(header),hash("Bearer "+secret)]);
  let diff=0;
  for(let i=0;i<left.length;i++)diff|=left[i]^right[i];
  if(diff)return reply({error:"UNAUTHORIZED"},401);
  try {return reply(await work())} catch {return reply({error:"INCOMPLETE"},503)}
 };
}
export function privateRpc(url:string,key:string) {
 return async (name:string,body:Record<string,unknown>)=>{
  if(!["scott_claim_mail","scott_claim_pdf","scott_expire_assets","squad_account_mail_prepare","squad_account_mail_finish","squad_document_prepare","squad_document_finish"].includes(name))throw Error("RPC");
  const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",redirect:"error",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json","Content-Profile":"canto_api","Accept-Profile":"canto_api"},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if(!r.ok){await r.body?.cancel();throw Error("RPC unavailable")}
  return await r.json();
 };
}
export type Job = {id:string; lease_token:string; handler:string};
export async function consume(
 claim:()=>Promise<{jobs:Job[];paused?:boolean}>,handler:"document_render"|"account_mail",
 processJob:(job:Job)=>Promise<{state:string}>,budget:number
){
 const start=performance.now();
 let processed=0;
 for(let i=0;i<budget;i++){
  const batch=await claim();
  if(batch.paused||!batch.jobs.length)break;
  const [job]=batch.jobs;
  if(batch.jobs.length!==1||job.handler!==handler||!job.id||!job.lease_token)throw Error("claim contract");
  await processJob(job);
  processed++;
  if(performance.now()-start>5000)break;
 }
 return {processed};
}
