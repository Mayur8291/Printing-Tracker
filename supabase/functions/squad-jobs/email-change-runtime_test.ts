import {emailChangeMailRuntime,composeEmailChangeMailCandidate} from './email-change-runtime.ts';
import {accountCrypto} from '../_shared/squad-account-crypto.ts';
const assert=(value:unknown)=>{if(!value)throw Error('assertion failed')};
Deno.test('mail worker runtime is off even when requested',()=>{assert(emailChangeMailRuntime(true)===undefined)});
Deno.test('candidate retains exact staging recipient protection and holds an unconfirmed attempt',async()=>{
 const secret='a'.repeat(40),flow=crypto.randomUUID(),attempt=crypto.randomUUID(),job=crypto.randomUUID(),lease=crypto.randomUUID(),email='blocked@example.invalid';
 const ciphertext=await accountCrypto(secret).seal(flow,email,'12345678');let transports=0,outcome='';
 const worker=composeEmailChangeMailCandidate({accountSecret:secret,mail:{projectRef:'scvojtvgnkmbupvyslmb',host:'smtp.invalid',port:2525,username:'test',password:'test',sender:'test@example.invalid',allowedRecipients:[email]},ports:{async prepare(){return {state:'dispatch',job_id:job,lease_id:lease,flow_id:flow,attempt_id:attempt,email,ciphertext}},async finish(_j,_l,_a,value){outcome=value;return {state:value}}},transport:()=>{transports++;throw Error('must not connect')}});
 assert(await worker(job,lease)==='held');assert(outcome==='uncertain'&&transports===0);
});
