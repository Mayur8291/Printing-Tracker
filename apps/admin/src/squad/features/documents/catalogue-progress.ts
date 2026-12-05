import type {GeneratedDocument} from '@canto/shared/squad';
export function fileSize(bytes:number){return bytes<1048576?`${Math.ceil(bytes/1024)} KB`:`${(bytes/1048576).toFixed(1)} MB`}
export function duration(seconds:number){return seconds<60?`${Math.max(1,Math.round(seconds))}s`:`${Math.floor(seconds/60)}m ${Math.round(seconds%60)}s`}
export function catalogueProgress(doc:GeneratedDocument,now=Date.now()){
 const total=Math.max(0,doc.total_parts??0),done=Math.min(total,Math.max(0,doc.completed_parts??0));
 const ready=doc.state==='ready',finalising=doc.state==='rendering'&&total>1&&done===total;
 const start=Date.parse(doc.captured_at||doc.created_at),elapsed=Math.max(0,(now-start)/1000);
 const remaining=done>0&&done<total?elapsed/done*(total-done):null;
 const estimate=remaining===null?finalising?'Finishing your PDF':elapsed>90?'Taking longer than usual · still processing':'Calculating time remaining':`About ${duration(remaining*.8+2)}–${duration(remaining*1.3+8)} left`;
 const title=ready?'Ready to share.':doc.state==='failed'?'Let’s try that again.':doc.state==='expired'?'Time for a fresh copy.':finalising?'The finishing touches.':doc.state==='queued'?'You’re in the queue.':'Making it yours.';
 const detail=ready?[doc.product_count?`${doc.product_count} products`:null,doc.pages?`${doc.pages} pages`:null,doc.bytes?fileSize(Number(doc.bytes)):null].filter(Boolean).join(' · '):finalising?'Combining pages and saving your PDF':doc.state==='rendering'?doc.product_count?`${Math.min(doc.processed_products??0,doc.product_count)} of ${doc.product_count} products prepared`:'Preparing your products and prices':doc.state==='queued'?'Your catalogue will start automatically.':doc.state==='expired'?'Your download link has expired. Create a new catalogue with your saved details.':doc.error_code==='54000'||doc.error_code==='RENDER_LIMIT'?'This selection exceeded a processing limit. Your details are saved; try again or adjust the selection.':'Your details are saved. Please try again; you won’t need to enter them again.';
 return {title,detail,estimate,elapsed,finalising,percent:ready?100:total?Math.min(95,Math.round(done/total*90)):0,stage:ready?3:finalising?2:doc.state==='rendering'?1:0};
}
