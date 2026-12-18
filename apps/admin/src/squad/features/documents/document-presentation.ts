import type {DocumentState,GeneratedDocument} from '@canto/shared/squad';
import {fileSize} from './catalogue-progress';
export function documentStatus(state:DocumentState):string {
 switch(state){case 'queued':return 'Queued';case 'rendering':return 'Preparing';case 'ready':return 'Ready';case 'failed':return 'Needs attention';case 'expired':return 'Expired';case 'legacy_pending':return 'Awaiting file';default:return 'Status unavailable'}
}
const count=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const quantity=(n:number,label:string)=>`${n.toLocaleString('en-IN')} ${label}${n===1?'':'s'}`;
function parsed(value:string|null|undefined){if(!value)return null;const date=new Date(value);return Number.isFinite(date.getTime())?date:null}
export function documentDate(value:string|null|undefined,includeTime=true){const date=parsed(value);return date?date.toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',...(includeTime?{hour:'numeric',minute:'2-digit'} as const:{})}):'Date unavailable'}
/** Use only per-document facts; never substitute the account's latest catalogue preferences. */
export function documentCardDetails(doc:GeneratedDocument){
 const catalogue=doc.kind==='catalogue',products=count(doc.product_count)?quantity(doc.product_count,'product'):null;
 const shortDate=parsed(doc.created_at)?.toLocaleDateString('en-IN',{day:'numeric',month:'short'});
 const kind=catalogue?'Catalogue':doc.kind==='delivery_challan'?'Delivery challan':doc.kind==='tailor_weekly'?'Weekly statement':'Document';
 const title=catalogue?(products??(shortDate?`Catalogue · ${shortDate}`:'Product catalogue')):kind;
 const bytes=typeof doc.bytes==='string'&&/^[1-9]\d{0,8}$/.test(doc.bytes)?Number(doc.bytes):null;
 const metrics=[count(doc.pages)&&doc.pages>0?quantity(doc.pages,'page'):null,bytes?fileSize(bytes):null].filter((x):x is string=>!!x);
 let note:string|null=null,progress:number|null=null;
 if(doc.state==='rendering'){
  if(count(doc.product_count)&&doc.product_count>0&&count(doc.processed_products)){const done=Math.min(doc.product_count,doc.processed_products);note=`${done.toLocaleString('en-IN')} of ${doc.product_count.toLocaleString('en-IN')} products prepared`;progress=Math.min(95,Math.round(done/doc.product_count*100))}
  else if(count(doc.total_parts)&&doc.total_parts>0&&count(doc.completed_parts)){const done=Math.min(doc.total_parts,doc.completed_parts);note=`${done} of ${doc.total_parts} sections prepared`;progress=Math.min(95,Math.round(done/doc.total_parts*100))}
  else note='Building your PDF';
 }else if(doc.state==='queued')note='Waiting to start · you can leave this screen';
 else if(doc.state==='failed')note='Open to review and try again';
 else if(doc.state==='expired')note='Create a fresh copy to download';
 else if(doc.state==='legacy_pending')note='The original file is not available yet';
 else if(parsed(doc.expires_at))note=`Available until ${documentDate(doc.expires_at)}`;
 const email=doc.delivery!=='email'?null:doc.delivery_state==='sent'?'Email sent':doc.delivery_state==='failed'?'Email needs attention':'Email copy pending';
 return {kind,title,created:documentDate(doc.created_at),metrics,note,progress,email,status:documentStatus(doc.state),tone:doc.state==='ready'?'success' as const:doc.state==='failed'?'error' as const:'info' as const,action:doc.state==='ready'?'Open PDF & save':'View status'};
}
