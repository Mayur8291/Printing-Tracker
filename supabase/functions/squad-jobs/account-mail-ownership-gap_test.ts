// Characterization of the current worker, not a production ownership protocol.
// Pure mocks; no database, SMTP, user credentials, or provider operations.
import {accountMail} from './account-mail.ts';
import {accountCrypto} from '../_shared/squad-account-crypto.ts';
import type {Rpc} from './handler.ts';
function assert(v:unknown):asserts v{if(!v)throw new Error('assertion failed');}
const crypto=accountCrypto('synthetic-test-key-never-production'),flow='11111111-1111-4111-8111-111111111111',email='test@example.invalid',code='12345678';
const job={id:'synthetic-job',lease_token:'synthetic-lease'};
Deno.test('current worker can send a stale proof after prepare returns',async()=>{
 const ciphertext=await crypto.seal(flow,email,code);let owner='old',sends=0;const calls:string[]=[];
 const rpc:Rpc=async name=>{calls.push(name);if(name==='squad_account_mail_prepare'){
  // A prospective claim change after the database response is issued cannot
  // be fenced by this worker: it performs no further pre-send RPC.
  queueMicrotask(()=>{owner='successor'});
  return {flow_id:flow,email,purpose:'register',ciphertext,expires_at:new Date(Date.now()+60000).toISOString()};
 }return{id:job.id,state:'done'};};
 await accountMail(rpc,crypto,async()=>{assert(owner==='successor');sends++;})(job);
 assert(sends===1&&calls.join(',')==='squad_account_mail_prepare,squad_account_mail_finish');
});
Deno.test('uncertain provider result may cause another send on worker retry',async()=>{
 const ciphertext=await crypto.seal(flow,email,code);let sends=0;const finishes:unknown[]=[];
 const rpc:Rpc=async(name,args)=>{if(name==='squad_account_mail_prepare')return{flow_id:flow,email,purpose:'register',ciphertext,expires_at:new Date(Date.now()+60000).toISOString()};finishes.push(args);return{id:job.id,state:'pending'};};
 const worker=accountMail(rpc,crypto,async()=>{sends++;throw new Error('synthetic timeout after unknown provider outcome');});
 await worker(job);await worker(job);
 assert(sends===2&&finishes.length===2);
 for(const args of finishes){const a=args as Record<string,unknown>;assert(a.p_sent===false&&a.p_error==='PROVIDER_UNAVAILABLE');assert(!JSON.stringify(a).includes(email)&&!JSON.stringify(a).includes(code));}
});
