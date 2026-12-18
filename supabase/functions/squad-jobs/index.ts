import {catalogueDocReleaseEnabled} from '../_shared/squad-catalogue-doc-config.ts';
import {preparedEmailRelease} from '../_shared/squad-email-change-config.ts';
import {emailChangeMailRuntime} from './email-change-runtime.ts';
import {createHandler,serviceRpc, storageCleanup,scheduledMaintenance} from './handler.ts';
import {reconcileAccount,authAdmin} from './accounts.ts';
import {accountRehearsal} from './account-rehearsal.ts';
import {accountMail} from './account-mail.ts';
import {accountCrypto} from '../_shared/squad-account-crypto.ts';
import {proofMailer} from '../_shared/squad-mail.ts';
import {documentMailWorker,documentMailer} from './document-mail.ts';
import {documentWorker,documentStorage} from './documents.ts';
import {transferWorker,transferStorage} from './transfers.ts';
import {warehouseWorker,warehouseAdapters} from './warehouse.ts';
import {warehouseReadCheck} from './warehouse-check.ts';
import {warehouseRehearsalFromEnvironment} from './warehouse-rehearsal.ts';
import {weeklyMailRehearsal} from './weekly-mail-rehearsal.ts';
import {businessMailWorker,businessMailer} from './business-mail.ts';
import {airtableWorker} from './airtable.ts';
import {airtableFromEnvironment,airtableStorage} from './airtable-provider.ts';
import {airtableReportWorker,reportsFromEnvironment} from './airtable-reports.ts';
import {dispatchNotifications,fcmPush,parseFcmAccount} from './notifications.ts';
const url=Deno.env.get('SUPABASE_URL');
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if(!url || !key)throw new Error('Supabase service configuration missing');
const rpc=serviceRpc(url,key);
const projectRef=new URL(url).hostname.split('.')[0];
const flowSecret=Deno.env.get('SQUAD_ACCOUNT_SECRET');
const mailHost=Deno.env.get('SQUAD_SMTP_HOST');
const mail=flowSecret&&mailHost?accountMail(rpc,accountCrypto(flowSecret),proofMailer({projectRef,accessOrigin:Deno.env.get('SCOTT_ACCESS_ORIGIN'),host:mailHost,port:Number(Deno.env.get('SQUAD_SMTP_PORT')??2525),username:Deno.env.get('SQUAD_SMTP_USERNAME')??'',password:Deno.env.get('SQUAD_SMTP_PASSWORD')??'',sender:Deno.env.get('SQUAD_SMTP_SENDER')??'',...(Deno.env.get('SQUAD_MAIL_ALLOWLIST')?{allowedRecipients:Deno.env.get('SQUAD_MAIL_ALLOWLIST')!.split(',').map(x=>x.trim().toLowerCase())}:{})})):undefined;
const firebase=Deno.env.get('SQUAD_FIREBASE_SERVICE_ACCOUNT');
// fcmPush only delivers when the account belongs to this environment's own
// Firebase project, so a shared legacy account can never reach physical devices.
const pushMode=Deno.env.get('SQUAD_PUSH_MODE')==='deliver'?'deliver':'validate_only';
const push=dispatchNotifications(rpc,fcmPush(parseFcmAccount(firebase),pushMode,fetch,new URL(url).hostname.split('.')[0]));
const catalogueDoc=catalogueDocReleaseEnabled(url);
const files=documentStorage(url,key,fetch,catalogueDoc);
const mailConfig={host:mailHost??'',port:Number(Deno.env.get('SQUAD_SMTP_PORT')??2525),username:Deno.env.get('SQUAD_SMTP_USERNAME')??'',password:Deno.env.get('SQUAD_SMTP_PASSWORD')??'',sender:Deno.env.get('SQUAD_SMTP_SENDER')??'',...(Deno.env.get('SQUAD_MAIL_ALLOWLIST')?{allowedRecipients:Deno.env.get('SQUAD_MAIL_ALLOWLIST')!.split(',').map(x=>x.trim().toLowerCase())}:{})};
const documents={run:documentWorker(rpc,files,catalogueDoc),mail:documentMailWorker(rpc,files,documentMailer({...mailConfig,projectRef})),remove:async(paths:string[])=>{
 const r=await fetch(url+'/storage/v1/object/squad-documents',{method:'DELETE',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths}),signal:AbortSignal.timeout(12000)});
 if(!r.ok){await r.body?.cancel();throw new Error('document_cleanup_failed');}await r.body?.cancel();
}};
const transfers={run:transferWorker(rpc,transferStorage(url,key)),remove:async(paths:string[])=>{
 const r=await fetch(url+'/storage/v1/object/squad-transfers',{method:'DELETE',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths}),signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!r.ok){await r.body?.cancel();throw new Error('transfer_cleanup_failed');}await r.body?.cancel();
}};
const emailRelease=preparedEmailRelease(name=>Deno.env.get(name));
const emailChange=emailChangeMailRuntime(!!emailRelease&&!!flowSecret&&url===`https://${emailRelease.target.projectRef}.supabase.co`,emailRelease&&flowSecret?{target:emailRelease.target,accountSecret:flowSecret,anonKey:Deno.env.get('SUPABASE_ANON_KEY')??'',serviceKey:key,mail:{...mailConfig,projectRef}}:undefined);
const domain={...(emailChange?{emailChangeMail:async(job:{id:string;lease_token:string})=>({id:job.id,state:await emailChange(job.id,job.lease_token)})}:{}),accountRehearsal:accountRehearsal(rpc,flowSecret,{...mailConfig,projectRef}),rehearsalProjectRef:projectRef,warehouseRehearsal:warehouseRehearsalFromEnvironment(rpc,name=>Deno.env.get(name)),weeklyMailRehearsal:weeklyMailRehearsal(rpc,files,{...mailConfig,projectRef}),documentRehearsalProjectRef:projectRef==='scvojtvgnkmbupvyslmb'?projectRef:undefined,warehouseCheck:warehouseReadCheck(name=>Deno.env.get(name)),heartbeat:()=>scheduledMaintenance(rpc),warehouse:warehouseWorker(rpc,warehouseAdapters(name=>Deno.env.get(name))),businessMail:businessMailWorker(rpc,files,businessMailer({...mailConfig,projectRef})),airtable:airtableWorker(rpc,airtableFromEnvironment(name=>Deno.env.get(name)),airtableStorage(url,key)),airtableReport:airtableReportWorker(rpc,reportsFromEnvironment(name=>Deno.env.get(name)))};
Deno.serve(createHandler(Deno.env.get('SQUAD_JOBS_SECRET'),rpc,storageCleanup(url,key),reconcileAccount(rpc,authAdmin(url,key)),mail,push,documents,transfers,domain));
