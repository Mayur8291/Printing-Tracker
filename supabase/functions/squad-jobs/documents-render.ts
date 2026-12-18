import {catalogueMargin,cataloguePageNumber,drawProducts} from './catalogue-layout.ts';
/** Bounded, deterministic templates. No browser, HTML, scripts or remote URLs. */
import {PDFDocument,PDFFont,PDFImage,PDFPage,StandardFonts,rgb} from 'npm:pdf-lib@1.17.1';
import {pdfFontkit} from './fontkit-adapter.ts';
export type Data=Record<string,unknown>;
export interface Asset {bucket:'canto-media';path:string;bytes:number;content_type:string;}
export interface Snapshot extends Data {kind:'catalogue'|'delivery_challan'|'tailor_weekly';document_id:string;captured_at:string;rows:Data[];}
export class DocumentError extends Error {constructor(readonly code:'RENDER_LIMIT'|'RENDER_FAILED'|'UNSUPPORTED_MEDIA'|'STORAGE_UNAVAILABLE',readonly reason?:string){super(code);}}
export interface RenderDependencies {thumbnail?:(data:Uint8Array,png:boolean)=>Promise<Uint8Array>;fonts:Uint8Array[];asset:(asset:Asset)=>Promise<Uint8Array>;}
const ink=rgb(.10,.11,.11),muted=rgb(.40,.42,.41),blue=rgb(.77,.15,.18),rule=rgb(.86,.89,.92);
const str=(x:unknown)=>x===undefined||x===null?'':String(x);
const obj=(x:unknown):Data=>x&&typeof x==='object'&&!Array.isArray(x)?x as Data:{};
const arr=(x:unknown):Data[]=>Array.isArray(x)?x as Data[]:[];
const money=(x:unknown)=>x===null||x===undefined?'Unavailable':'INR '+str(x);
export function validateAsset(value:unknown,allowDoc=false):Asset {
 const a=obj(value);
 if(a.bucket!=='canto-media'||typeof a.path!=='string'||!/^sha256\/[a-f0-9]{2}\/[a-f0-9]{64}$/.test(a.path)||a.path.slice(7,9)!==a.path.slice(10,12)||!Number.isSafeInteger(a.bytes)||Number(a.bytes)<1||Number(a.bytes)>5242880||(!['image/jpeg','image/png','application/pdf','text/plain'].includes(str(a.content_type))&&!(allowDoc&&a.content_type==='application/msword')))throw new DocumentError('UNSUPPORTED_MEDIA');
 return a as unknown as Asset;
}
export async function renderDocument(snapshot:Snapshot,deps:RenderDependencies,allowDoc=false){
 if(!['catalogue','delivery_challan','tailor_weekly'].includes(snapshot.kind)||!Array.isArray(snapshot.rows)||snapshot.rows.length>2000||!Number.isFinite(Date.parse(snapshot.captured_at)))throw new DocumentError('RENDER_LIMIT');
 const doc=await PDFDocument.create();doc.registerFontkit(pdfFontkit);
 const latin=await doc.embedFont(StandardFonts.Helvetica);
 // Only one Noto subset is needed for the rupee sign on otherwise Latin sheets.
 let needsUnicode=false;try{latin.encodeText(JSON.stringify(snapshot).replace(/[\u00a0\u202f]/g,' '));}catch{needsUnicode=true;}
 const extraFonts=needsUnicode?deps.fonts:snapshot.kind==='catalogue'?deps.fonts.slice(0,1):[];
 const fonts=[latin,...await Promise.all(extraFonts.map(bytes=>doc.embedFont(bytes,{subset:true})))];
 const sets=fonts.map(font=>new Set(font.getCharacterSet()));
 const title={catalogue:'Product catalogue',delivery_challan:'Delivery challan',tailor_weekly:'Weekly work and payment report'}[snapshot.kind];
 doc.setTitle(title);doc.setCreator('PDF catalogue');doc.setProducer('pdf-lib 1.17.1');doc.setCreationDate(new Date(snapshot.captured_at));doc.setModificationDate(new Date(snapshot.captured_at));
 const stamp=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(snapshot.captured_at));
 const catalogue=snapshot.kind==='catalogue',pageWidth=595.28,pageHeight=841.89;
 const bold=catalogue?await doc.embedFont(StandardFonts.HelveticaBold):latin;
 let page!:PDFPage,y=0;const left=catalogue?catalogueMargin:40,width=catalogue?pageWidth-2*left:515,bottom=catalogue?30:52;let sourceBytes=0;
 const widthCache=new Map<string,number>();
 function runs(text:string,strong=false){
  const result:Array<{text:string;font:PDFFont;index:number}>=[];
  for(const word of text.replace(/[\u00a0\u202f]/g,' ').split(/(\s+)/)){
   if(!word)continue;
   const i=sets.findIndex(set=>Array.from(word).every(c=>set.has(c.codePointAt(0)!)));
   if(i<0)throw new DocumentError('UNSUPPORTED_MEDIA','FONT_'+Array.from(word).filter(c=>!sets.some(s=>s.has(c.codePointAt(0)!))).map(c=>c.codePointAt(0)!.toString(16)).slice(0,8).join('_'));
   const prev=result.at(-1);if(prev?.index===i)prev.text+=word;else result.push({text:word,font:strong&&i===0?bold:fonts[i],index:i});
  }return result;
 }
 function measure(text:string,size:number,strong=false){const key=(strong?"b":"")+size+'|'+text;const prior=widthCache.get(key);if(prior!==undefined)return prior;const value=runs(text,strong).reduce((n,r)=>n+r.font.widthOfTextAtSize(r.text,size),0);if(widthCache.size<30000)widthCache.set(key,value);return value;}
 function textAt(text:string,x:number,at:number,size=10,color=ink,strong=false){for(const run of runs(text,strong)){page.drawText(run.text,{x,y:at,font:run.font,size,color});x+=run.font.widthOfTextAtSize(run.text,size);}}
 function lines(text:string,maxWidth:number,size:number,strong=false){
  const result:string[]=[];
  for(const paragraph of text.replaceAll('\r','').replaceAll('\t','    ').split('\n')){
   let line='';for(const word of paragraph.split(/\s+/)){
    if(!word)continue;
    if(measure((line?line+' ':'')+word,size,strong)<=maxWidth){line+=(line?' ':'')+word;continue;}
    if(line){result.push(line);line='';}
    if(measure(word,size,strong)<=maxWidth){line=word;continue;}
    for(const char of word){if(measure(line+char,size,strong)>maxWidth){result.push(line);line='';}line+=char;}
   }result.push(line);
  }return result;
 }
 function newPage(){
  if(doc.getPageCount()>=5000)throw new DocumentError('RENDER_LIMIT');
  page=doc.addPage([pageWidth,pageHeight]);
  if(catalogue){
   const p=obj(snapshot.presentation),first=doc.getPageCount()===1&&Number(snapshot.part_index??0)===0;
   const name=str(p.company_name).trim().replace(/\s+/g,' ')||'Product catalogue';
   const nameSize=measure(name,18)>4*(width-126)?12:18;
   const company=lines(name,width-126,nameSize);
   const header=first||company.length<=2?company:['Product catalogue'];
   const descriptionLines=first&&p.company_desc?lines(str(p.company_desc),width-126,8.5):[];
   const description=descriptionLines.length<=3?descriptionLines:[];
   const count=Number(snapshot.total_rows??snapshot.rows.length);
   const label=count+(count===1?' PRODUCT':' PRODUCTS');
   const date=stamp+' IST',right=left+width,top=pageHeight-14;
   textAt(label,right-measure(label,9),top-9,9,ink);
   textAt(date,right-measure(date,7.5),top-22,7.5,muted);
   y=top-nameSize;
   for(const t of header){textAt(t,left,y,nameSize,ink);y-=nameSize+3;}
   y+=3;
   for(const t of description){textAt(t,left,y,8.5,muted);y-=11;}
   y=Math.min(y,top-37);
   page.drawLine({start:{x:left,y},end:{x:right,y},thickness:.65,color:muted});
   page.drawLine({start:{x:left,y},end:{x:left+44,y},thickness:2,color:blue});
   y-=10;
   if(descriptionLines.length>3){y-=6;paragraph(p.company_desc,9,muted);}
  }else{
   page.drawRectangle({x:0,y:783,width:595.28,height:59,color:ink});
   textAt('SCOTT INTERNATIONAL',left,812,10,rgb(.8,.85,.9));textAt(title,left,794,16,rgb(1,1,1));
   textAt(stamp+' IST',left,765,8,muted);y=740;
  }
 }
 function ensure(height:number){if(y-height<bottom)newPage();}
 function paragraph(value:unknown,size=10,color=ink,indent=0,maxWidth=width){
  for(const line of lines(str(value),maxWidth,size)){ensure(size+5);textAt(line,left+indent,y,size,color);y-=size+5;}
 }
 function heading(value:unknown){
  if(catalogue){
   ensure(48);y-=10;textAt(str(value),left,y,12,ink,true);y-=23;
  }else{ensure(45);y-=10;paragraph(value,13,blue);y-=5;}
 }
 function pair(label:string,value:unknown){paragraph(label+': '+str(value));}
 const prefetched=new Map<string,Uint8Array>();
 const assets=[...new Map(snapshot.rows.filter(r=>r.image).map(r=>{const a=validateAsset(r.image);return [a.path,a] as const;})).values()];
 if(assets.reduce((sum,a)=>sum+a.bytes,0)>12*1024*1024)throw new DocumentError('RENDER_LIMIT');
 let nextAsset=0;await Promise.all(Array.from({length:Math.min(catalogue?10:4,assets.length)},async()=>{while(nextAsset<assets.length){const a=assets[nextAsset++];prefetched.set(a.path,await deps.asset(a));}}));
 const imageCache=new Map<string,PDFImage|null>();const warnings=new Set<string>();
 async function image(value:unknown){
  if(!value)return null;const a=validateAsset(value);if(imageCache.has(a.path))return imageCache.get(a.path)!;
  if(!a.content_type.startsWith('image/'))throw new DocumentError('UNSUPPORTED_MEDIA');
  sourceBytes+=a.bytes;if(sourceBytes>48*1024*1024)throw new DocumentError('RENDER_LIMIT');
  const bytes=prefetched.get(a.path)??await deps.asset(a);prefetched.delete(a.path);if(bytes.length!==a.bytes)throw new DocumentError('STORAGE_UNAVAILABLE');
  // PNG inflation is bounded before invoking the decoder; JPEG is embedded raw.
  if(a.content_type==='image/png'){
   if(bytes.length<24)throw new DocumentError('UNSUPPORTED_MEDIA');const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   const w=view.getUint32(16),h=view.getUint32(20);if(w<1||h<1||w*h>2000000)throw new DocumentError('RENDER_LIMIT');
  }
  let embedded:PDFImage;try{embedded=deps.thumbnail?await doc.embedJpg(await deps.thumbnail(bytes,a.content_type==='image/png')):a.content_type==='image/png'?await doc.embedPng(bytes):await doc.embedJpg(bytes);}catch(e){if(e instanceof DocumentError)throw e;throw new DocumentError('UNSUPPORTED_MEDIA','IMAGE_DECODE');}
  imageCache.set(a.path,embedded);return embedded;
 }
 newPage();
 if(snapshot.kind==='catalogue'){
  const p=obj(snapshot.presentation);
  y=await drawProducts(snapshot,p,{
   left,width,bottom,measure,lines,textAt,image,warnings,currency:sets.some(s=>s.has(8377))?'₹':'Rs.',
   cursor:()=>({page,y}),newPage,
  });
  if(p.bank_details){heading('Bank details');pair('Account holder',p.full_name);pair('Account number',p.account_no);pair('IFSC',p.ifsc);}
  if(p.display_address){heading('Address');paragraph(p.building_name);paragraph(p.area);}
  if(p.remarks){heading('Remarks');paragraph(p.remarks);}
  if(p.terms){heading('Terms and conditions');paragraph(p.terms);}
 }else if(snapshot.kind==='delivery_challan'){
  pair('Order',snapshot.order_id);pair('Job sheet',snapshot.item_id);pair('Dispatch',snapshot.dispatch_id);pair('Dispatched at',snapshot.dispatched_at);
  heading('Product');const product=obj(snapshot.product);pair('Name',product.name||'Unavailable');pair('Base product',product.base_product||'Unavailable');const productImage=await image(product.image);if(productImage){ensure(165);const scaled=productImage.scaleToFit(180,150);page.drawImage(productImage,{x:left,y:y-scaled.height,width:scaled.width,height:scaled.height});y-=scaled.height+15;}else paragraph('Image unavailable',9,muted);
  heading('Customer');const customer=obj(snapshot.customer);paragraph(customer.name,14);if(customer.company&&customer.company!==customer.name)paragraph(customer.company);pair('Phone',customer.phone);pair('GST',customer.gst_no);
  heading('Destination');const destination=obj(snapshot.destination);pair('Mode',destination.mode);const address=obj(destination.address);for(const key of ['address','city','state','zip_code'])if(address[key])paragraph(address[key]);
  if(snapshot.destination_basis==='current_order_only')paragraph('Historical destination was not recorded; this is the current order destination.',9,muted);
  heading('Selected dispatch quantities');for(const row of snapshot.rows){pair(str(row.size),row.quantity);}
  heading('Amounts');pair('Quantity in this dispatch',snapshot.quantity);pair('Unit price',money(snapshot.unit_price));for(const key of ['subtotal','cgst','sgst','igst','total'])pair(key.toUpperCase(),money(snapshot[key]));
  paragraph('Amounts use the item values captured for this document. This challan is not a tax invoice.',9,muted);
 }else{
  pair('Tailor',str(snapshot.tailor_name)+' ('+str(snapshot.tailor_id)+')');const period=obj(snapshot.period);pair('Week',str(period.week_start)+' to '+str(period.week_end));
  paragraph('Basis: assignment week, completed quantity at capture, current base and linked add-on OF/SN rates.',9,muted);
  for(const row of snapshot.rows){heading(str(row.product_name)+' | Job sheet '+str(row.item_id));pair('Tailor',str(row.tailor_name)+' ('+str(row.tailor_id)+')');pair('Assigned / completed / pending',`${row.assigned} / ${row.completed} / ${row.pending}`);pair('OF + SN rate',money(row.unit_rate));pair('Amount',money(row.amount));if(row.status==='needs_reconciliation')paragraph('Needs reconciliation - excluded from a reliable payable total.',9,muted);}
  heading('Summary');const total=obj(snapshot.summary);pair('Completed',total.completed);pair('Pending',total.pending);pair('Amount',money(total.amount));if(total.needs_reconciliation)paragraph('Reconciliation required. Do not use the calculated subtotal as an approved payment.');
 }
 if(snapshot.terms_attachment){
  const a=validateAsset(snapshot.terms_attachment,allowDoc&&snapshot.kind==='catalogue');const bytes=prefetched.get(a.path)??await deps.asset(a);prefetched.delete(a.path);if(bytes.length!==a.bytes)throw new DocumentError('STORAGE_UNAVAILABLE');
  const ext={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','text/plain':'txt','application/msword':'doc'}[a.content_type]!;
  await doc.attach(bytes,'terms.'+ext,{mimeType:a.content_type,description:'Terms attached by the document requester',creationDate:new Date(snapshot.captured_at),modificationDate:new Date(snapshot.captured_at)});
  heading('Attached terms');paragraph('The original terms file is embedded as terms.'+ext+'. Use a PDF reader that supports file attachments.');
 }
 const pages=doc.getPages();
 pages.forEach((p,i)=>{
  page=p;
  if(catalogue){
   page.drawLine({start:{x:left,y:21},end:{x:left+width,y:21},thickness:.5,color:rule});
   textAt('PRODUCT CATALOGUE',left,9,7,muted);
   if(warnings.has('stock_unavailable'))textAt('–  Stock unavailable',left+105,9,7,muted);
   // Multi-part catalogues get one continuous page count during the merge.
   if(Number(snapshot.part_count??1)<=1)cataloguePageNumber(page,latin,i+1,pages.length);
  }else{
   page.drawLine({start:{x:left,y:38},end:{x:left+width,y:38},thickness:.5,color:rule});
   textAt('Scott International | '+title,left,24,8,muted);
   textAt(`${i+1} / ${pages.length}`,left+width-45,24,8,muted);
  }
 });
 const bytes=await doc.save({useObjectStreams:true,objectsPerTick:100});if(bytes.length>64*1024*1024)throw new DocumentError('RENDER_LIMIT');
 return{bytes,pages:pages.length,warnings:[...warnings]};
}
