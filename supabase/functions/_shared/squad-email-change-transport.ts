/** Prepared server-only transport. No caller can choose the project, schema,
 * RPC name, credential class or redirect target. No retries after uncertainty. */
import type {EmailChangeRpc} from '../squad-account/email-change-rpc-ports.ts';
import type {EmailChangeMailRpc} from '../squad-jobs/email-change-rpc-ports.ts';
const user=new Set(['v1_me','squad_email_change_authorize','squad_email_change_binding','squad_email_change_prepare','squad_email_change_dispatch']);
const service=new Set(['squad_email_change_consume','squad_email_change_receipt']);
const worker=new Set(['squad_email_change_mail_prepare','squad_email_change_mail_finish']);
export function emailChangeTransport(options:{projectRef:string;anonKey:string;serviceKey:string;fetch?:typeof fetch}){
 if(!['scvojtvgnkmbupvyslmb','levwrmvqdntngeasrtnb'].includes(options.projectRef)
  ||!options.anonKey||!options.serviceKey||/[\r\n]/.test(options.anonKey+options.serviceKey))throw Error('email_change_transport_unavailable');
 const origin=`https://${options.projectRef}.supabase.co`,transport=options.fetch??fetch;
 async function request(name:string,args:Record<string,unknown>,authorization:string,privileged:boolean,signal?:AbortSignal){
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
  const cancel=()=>controller.abort();
  if(signal?.aborted)throw Error('email_change_transport_unavailable');
  signal?.addEventListener('abort',cancel,{once:true});
  const operation=async()=>{
   const body=JSON.stringify(args);if(new TextEncoder().encode(body).length>32768)throw Error();
   const response=await transport(`${origin}/rest/v1/rpc/${name}`,{method:'POST',redirect:'error',signal:controller.signal,
    headers:{apikey:privileged?options.serviceKey:options.anonKey,Authorization:privileged?`Bearer ${options.serviceKey}`:authorization,
     'Content-Type':'application/json','Content-Profile':'canto_api','Accept-Profile':'canto_api'},body});
   if(!response.ok){await response.body?.cancel();throw Error()}
   if(!response.headers.get('content-type')?.toLowerCase().includes('application/json')){await response.body?.cancel();throw Error()}
   const reader=response.body?.getReader();if(!reader)throw Error();
   let size=0;const chunks:Uint8Array[]=[];
   try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>65536)throw Error();chunks.push(part.value)}}finally{await reader.cancel().catch(()=>{})}
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
   if(controller.signal.aborted)throw Error();return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  };
  try{return await Promise.race([operation(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error())},12000)})])}
  catch{throw Error('email_change_transport_unavailable')}
  finally{if(timer!==undefined)clearTimeout(timer);signal?.removeEventListener('abort',cancel);controller.abort()}
 }
 const account:EmailChangeRpc=async(authorization,name,args,privileged=false)=>{
  if(privileged?!service.has(name)||authorization!=='':!user.has(name)||!/^Bearer [^\s\r\n]{1,16384}$/.test(authorization))throw Error('email_change_transport_unavailable');
  return request(name,args,authorization,privileged);
 };
 const mail:EmailChangeMailRpc=async(name,args)=>{if(!worker.has(name))throw Error('email_change_transport_unavailable');return request(name,args,'',true)};
 const probe=(signal:AbortSignal)=>request('squad_email_change_target',{},'',true,signal);
 return Object.freeze({account,mail,probe});
}
