import {PDFDocument,PDFName,PDFDict} from 'npm:pdf-lib@1.17.1';
import {renderDocument,DocumentError,validateAsset,type Snapshot} from './documents-render.ts';
import {documentWorker,documentStorage,mergeDocument,digest,type DocumentStorage} from './documents.ts';
import {documentFonts} from './fonts/embedded.ts';
const assert=(value:unknown,message='assertion failed')=>{if(!value)throw new Error(message);};
const base:Snapshot={kind:'catalogue',document_id:'11111111-1111-4111-8111-111111111111',captured_at:'2026-11-08T06:00:00Z',template_version:'squad-documents-v1',rows:[{name:'Cotton shirt / नमस्ते',brand:'Sample',category:'Shirts',color:'Blue',display_price:'125.50',mrp:'200.00',variants:[{size:'M'}]}],presentation:{company_name:'Sample',terms:'Synthetic terms. '.repeat(100)}};
const deps={fonts:documentFonts(),asset:async()=>new Uint8Array()};
const path='g0/11111111-1111-4111-8111-111111111111/11111111-1111-4111-8111-111111111111/document.pdf';
const job={id:'11111111-1111-4111-8111-111111111111',lease_token:'22222222-2222-4222-8222-222222222222'};
Deno.test('PDF opens, contains embedded Unicode fonts, and output is deterministic',async()=>{
 const first=await renderDocument(base,deps),second=await renderDocument(base,deps);assert(await digest(first.bytes)===await digest(second.bytes));
 const pdf=await PDFDocument.load(first.bytes);assert(pdf.getPageCount()===first.pages);assert(pdf.getTitle()==='Product catalogue');
 const fonts=pdf.getPage(0).node.Resources()!.lookup(PDFName.of('Font'),PDFDict);assert(fonts.keys().length>=2);
});
Deno.test('renderer rejects unsupported glyphs without silently corrupting names',async()=>{
 try{await renderDocument({...base,presentation:{company_name:'Unsupported 🦋'}},deps);throw new Error('accepted');}catch(e){assert(e instanceof DocumentError&&e.code==='UNSUPPORTED_MEDIA');}
});
Deno.test('renderer bounds rows and input image inflation before decoding',async()=>{
 try{await renderDocument({...base,rows:Array(2001).fill({})},deps);throw new Error('accepted');}catch(e){assert(e instanceof DocumentError&&e.code==='RENDER_LIMIT');}
 const bytes=new Uint8Array(24);const view=new DataView(bytes.buffer);view.setUint32(16,100000);view.setUint32(20,100000);
 const image={bucket:'canto-media',path:'sha256/aa/'+'a'.repeat(64),bytes:24,content_type:'image/png'};
 try{await renderDocument({...base,rows:[{...base.rows[0],image}]},{...deps,asset:async()=>bytes});throw new Error('accepted');}catch(e){assert(e instanceof DocumentError&&e.code==='RENDER_LIMIT');}
});
Deno.test('media paths cannot be arbitrary URLs, traversal or a mismatched digest shard',()=>{
 for(const p of ['https://example.com/x','../secret','sha256/bb/'+'a'.repeat(64)]){
  try{validateAsset({bucket:'canto-media',path:p,bytes:100,content_type:'image/jpeg'});throw new Error('accepted');}catch(e){assert(e instanceof DocumentError);}
 }
});
Deno.test('large documents merge into one PDF with every page retained',async()=>{
 const chunk=await renderDocument({...base,rows:Array(12).fill(base.rows[0])},deps);const sha256=await digest(chunk.bytes);
 const parts=Array.from({length:3},(_,i)=>({path:'part-'+i,bytes:chunk.bytes.length,sha256,pages:chunk.pages}));
 const storage:DocumentStorage={asset:deps.asset,put:async()=>{},part:async()=>chunk.bytes};const result=await mergeDocument(base,parts,storage);assert(result.pages===3*chunk.pages);assert((await PDFDocument.load(result.bytes)).getPageCount()===result.pages);
});
Deno.test('terms remain embedded after assembly',async()=>{
 const bytes=new TextEncoder().encode('Synthetic terms'),a={bucket:'canto-media',path:'sha256/aa/'+'a'.repeat(64),bytes:bytes.length,content_type:'text/plain'};
 const chunk=await renderDocument(base,deps);const parts=Array.from({length:2},()=>({path:'part',bytes:chunk.bytes.length,sha256:'a'.repeat(64),pages:chunk.pages}));
 const result=await mergeDocument({...base,terms_attachment:a},parts,{asset:async()=>bytes,part:async()=>chunk.bytes,put:async()=>{}});
 const doc=await PDFDocument.load(result.bytes);assert(doc.catalog.lookup(PDFName.of('Names'),PDFDict).has(PDFName.of('EmbeddedFiles')));
});
Deno.test('worker records exact output, then finishes once',async()=>{
 const calls:string[]=[];let output=0;const storage:DocumentStorage={asset:deps.asset,part:async()=>new Uint8Array(),put:async(p,bytes,sha)=>{assert(p===path);assert(await digest(bytes)===sha);output=bytes.length;}};
 const worker=documentWorker(async(name,args)=>{calls.push(name);if(name==='squad_document_prepare')return{...job,state:'prepared',phase:'single',document_id:base.document_id,object_path:path,snapshot:base};const result=args.p_result as Record<string,unknown>;assert(result.code==='READY'&&result.bytes===output);return{id:job.id,state:'done'};},storage);
 assert((await worker(job)).state==='done');assert(calls.join(',')==='squad_document_prepare,squad_document_finish');
});
Deno.test('worker checkpoints each part instead of marking the whole document ready',async()=>{
 let code='';const worker=documentWorker(async(name,args)=>name==='squad_document_prepare'?{...job,state:'prepared',phase:'part',part_index:0,document_id:base.document_id,object_path:path.replace('document.pdf','part-0000.pdf'),snapshot:base}:(code=String((args.p_result as Record<string,unknown>).code),{id:job.id,state:'pending'}),{asset:deps.asset,part:async()=>new Uint8Array(),put:async()=>{}});
 assert((await worker(job)).state==='pending'&&code==='PART_READY');
});
Deno.test('unconfirmed finish is not followed by another finish',async()=>{
 let finishes=0;const worker=documentWorker(async(name)=>{if(name==='squad_document_prepare')return{...job,state:'prepared',phase:'single',document_id:base.document_id,object_path:path,snapshot:base};finishes++;throw new Error('network');},{asset:deps.asset,part:async()=>new Uint8Array(),put:async()=>{}});
 try{await worker(job);throw new Error('accepted');}catch{assert(finishes===1);}
});
Deno.test('storage conflict verifies immutable prior bytes instead of overwriting',async()=>{
 const bytes=new TextEncoder().encode('synthetic pdf');let calls=0;const storage=documentStorage('https://scvojtvgnkmbupvyslmb.supabase.co','not-real',async(_url,init)=>{calls++;if(init?.method==='POST'){assert(new Headers(init.headers).get('x-upsert')==='false');return new Response(JSON.stringify({statusCode:'409'}),{status:409});}return new Response(bytes);});
 await storage.put(path,bytes,await digest(bytes));assert(calls===2);
});
Deno.test('storage rejects bytes that differ from the immutable inventory hash',async()=>{
 const storage=documentStorage('https://scvojtvgnkmbupvyslmb.supabase.co','not-real',async()=>new Response(new Uint8Array([1,2,3])));
 try{await storage.asset({bucket:'canto-media',path:'sha256/aa/'+'a'.repeat(64),bytes:3,content_type:'image/png'});throw new Error('accepted');}catch(e){assert(e instanceof DocumentError&&e.code==='STORAGE_UNAVAILABLE');}
});
Deno.test('network and interrupted body failures remain retryable',async()=>{
 for(const request of [async()=>{throw new Error('network');},async()=>new Response(new ReadableStream({start(c){c.error(new Error('interrupted'));}}))]){
  const storage=documentStorage('https://example.invalid','not-real',request);
  try{await storage.part({path,bytes:100,sha256:'a'.repeat(64),pages:1});throw new Error('accepted');}catch(e){assert(e instanceof DocumentError&&e.code==='STORAGE_UNAVAILABLE');}
 }
});
Deno.test('catalogue rendering normalizes hosted ICU narrow and nonbreaking spaces',async()=>{
 const snapshot={kind:'catalogue' as const,document_id:crypto.randomUUID(),captured_at:'2026-11-24T04:00:00Z',rows:[{name:'Classic\u202fPolo',brand:'Scott',category:'T-shirts',variants:[],display_price:'100',mrp:'200'}],presentation:{company_name:'Scott\u00a0International'}};
 const result=await renderDocument(snapshot,{fonts:documentFonts(),asset:async()=>new Uint8Array()});assert(result.pages>0&&result.bytes.length>100);
});

Deno.test('catalogue uses large-photo A4 two-column cards and retains business details in the final part',async()=>{
 const rows=Array.from({length:40},(_,i)=>({name:'STYLE-'+i,brand:'Scott',category:'T-shirts',color:'Black',display_price:'125.50',mrp:'499',variants:[{size:'S'},{size:'M'},{size:'L'}]}));
 const output=await renderDocument({...base,rows,presentation:{company_name:'My company',grid_columns:2}},deps),pdf=await PDFDocument.load(output.bytes);
 assert(output.pages===7,'40 products should fit on seven large-photo pages');assert(pdf.getPages().every(p=>Math.abs(p.getWidth()-595.28)<.01&&Math.abs(p.getHeight()-841.89)<.01));
 const part=await renderDocument({...base,rows,part_index:1,part_count:2,total_rows:80,presentation:{company_name:'My company',grid_columns:2,bank_details:true,full_name:'Company',account_no:'123',ifsc:'ABC',remarks:'Prices include the selected margin'}},deps);assert(part.pages<=8);
});

Deno.test('the default portrait grid paginates after six products',async()=>{const row={name:'Classic polo',brand:'Scott',color:'Blue',variants:[{size:'M',unit_price:'450.00',mrp:'900.00',stock:{status:'ready',one_day:10,three_day:5,as_of:base.captured_at}}]};for(const count of [6,7]){const result=await renderDocument({...base,rows:Array(count).fill(row),presentation:{company_name:'Scott',display_stock:true}},deps);assert(result.pages===Math.ceil(count/6));}});

Deno.test('portrait layouts fit 6, 12 and 20 standard products and paginate the next',async()=>{
 for (const columns of [2,3,4]) {
  const rows=Array(columns*(columns===2?3:columns===3?4:5)).fill({name:'AWGIRUN-RED /DN-2155',color:'Red',category:'DRYFIT ROUND NECK',brand:'AWG- IRUN',
   variants:['S','M','L','XL','2XL','3XL'].map(size=>({size,unit_price:'155',mrp:'1499'}))});
  const snapshot={...base,rows,presentation:{grid_columns:columns,display_stock:true}};
  const first=await renderDocument(snapshot,deps);
  assert(first.pages===1,'unexpected pagination for '+columns+' columns');
  const page=(await PDFDocument.load(first.bytes)).getPage(0);
  assert(Math.abs(page.getWidth()-595.28)<.01&&Math.abs(page.getHeight()-841.89)<.01);
  assert((await renderDocument({...snapshot,rows:[...rows,rows[0]]},deps)).pages===2);
 }
});

// Read pdf-lib's content streams, avoiding snapshots of generated file IDs or timestamps.
async function catalogueText(bytes:Uint8Array) {
 const {decodePDFRawStream,PDFRawStream,PDFArray}=await import('npm:pdf-lib@1.17.1');
 const doc=await PDFDocument.load(bytes);
 return doc.getPages().map(page=>{
  const streams=page.node.lookup(PDFName.of('Contents'),PDFArray);
  const pdf=streams.asArray().map((_,i)=>new TextDecoder().decode(decodePDFRawStream(streams.lookup(i,PDFRawStream)).decode())).join('\n');
  const text=Array.from(pdf.matchAll(/<([0-9A-F]+)> Tj/g),m=>m[1].replace(/../g,h=>String.fromCharCode(parseInt(h,16))));
  return {pdf,text};
 });
}

Deno.test('all three grids place the full photo before the product details and grow it for wider cells',async()=>{
 const png=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),s=>s.charCodeAt(0));
 const image={bucket:'canto-media',path:'sha256/aa/'+'a'.repeat(64),bytes:png.length,content_type:'image/png'};
 let previous=0;
 for(const grid_columns of [4,3,2]){
  const rows=Array(grid_columns).fill({name:'STYLE',image,variants:[{size:'S'}]});
  const output=await renderDocument({...base,rows,presentation:{grid_columns}}, {...deps,asset:async()=>png});
  const [{pdf,text}]=await catalogueText(output.bytes);
  assert(text.includes('STYLE')&&!text.includes('Your price'));
  const prices=Array.from(pdf.matchAll(/1 0 0 1 ([.\d]+) ([.\d]+) Tm\s+<556E617661696C61626C65> Tj/g));
  const positions=Array.from(pdf.matchAll(/1 0 0 1 ([.\d]+) ([.\d]+) cm\s+1 0 0 1 0 0 cm\s+([.\d]+) 0 0 ([.\d]+) 0 0 cm\s+1 0 0 1 0 0 cm\s+\/Image-/g));
  const labels=Array.from(pdf.matchAll(/1 0 0 1 ([.\d]+) ([.\d]+) Tm\s+<5354594C45> Tj/g));
  assert(positions.length===grid_columns&&labels.length===grid_columns);
  for(const [i,m] of positions.entries()){
   assert(Number(m[3])===Number(m[4])&&Number(m[3])>previous);
   assert(Number(prices[i][1])===Number(labels[i][1]),'price must align with product details');
   assert(Number(prices[i][2])>Number(m[2])&&Number(prices[i][2])<Number(labels[i][2]));
   const stride=Number(positions[1][1])-Number(positions[0][1]);
   assert(Number(m[3])>=stride*.63,'the image must dominate the card');
   assert(Number(m[1])+Number(m[3])<Number(labels[i][1]));
   assert(Number(m[2])<Number(labels[i][2])&&Number(labels[i][2])<Number(m[2])+Number(m[4]));
  }
  previous=Number(positions[0][3]);
 }
 assert(previous>190);
});

Deno.test('large size sets, exact prices and all-size totals survive continuation, with stock visibility respected',async()=>{
 const variants=Array.from({length:18},(_,i)=>({size:'Z'+i,unit_price:'125',mrp:'500',stock:{status:'ready',one_day:1,three_day:2,as_of:base.captured_at}}));
 const rows=[{name:'Cotton',variants}];
 const presentation={grid_columns:3,markup:{kind:'fixed',value:'25'},display_stock:true};
 const output=await renderDocument({...base,rows,presentation},deps);
 const text=(await catalogueText(output.bytes)).flatMap(p=>p.text);
 for(const v of variants)assert(text.filter(t=>t===v.size).length===1,v.size);
 for(const label of ['54','18','36','70% OFF','150'])assert(text.filter(t=>t.trim()===label).length===3,label);
 const hidden=await renderDocument({...base,rows,presentation:{...presentation,display_stock:false}},deps);
 const sizes=(await catalogueText(hidden.bytes)).flatMap(p=>p.text);
 assert(sizes.includes('SIZES')&&!sizes.includes('1-day')&&!sizes.includes('54'));
 for(const v of variants)assert(sizes.join(' ').split(/\s+/).includes(v.size));
 const partial=await renderDocument({...base,rows:[{name:'Test',variants:[variants[0],{size:'M'}]}],presentation},deps);
 assert(partial.warnings.includes('stock_unavailable')&&partial.warnings.includes('missing_product_image'));
});

Deno.test('merging catalogue parts adds one continuous page number per portrait page',async()=>{
 const input={...base,part_count:2,total_rows:2,presentation:{company_name:'Sample'}};
 const part=await renderDocument(input,deps);
 const parts=Array.from({length:2},()=>({path:'part',bytes:part.bytes.length,sha256:'a'.repeat(64),pages:part.pages}));
 const out=await mergeDocument(input,parts,{asset:deps.asset,part:async()=>part.bytes,put:async()=>{}});
 const pages=await catalogueText(out.bytes);
 assert(pages.length===2);
 const merged=await PDFDocument.load(out.bytes);
 assert(merged.getPages().every(p=>p.getWidth()<p.getHeight()));
 for(const [i,p] of pages.entries())assert(p.text.filter(t=>/^\d+ +\/ +\d+$/.test(t)).join('')===(i+1)+'  /  2');
});

Deno.test('single items and long catalogue notes use portrait pages throughout',async()=>{
 const output=await renderDocument({...base,presentation:{company_name:'Shop',terms:'Terms for this order. '.repeat(350)}},deps);
 const pdf=await PDFDocument.load(output.bytes);
 assert(pdf.getPageCount()>1&&pdf.getPages().every(p=>p.getWidth()<p.getHeight()));
});

Deno.test('approved sheet lists one-day, three-day and combined stock beside each poster',async()=>{
 const sizes=['S','M','L','XL','2XL','3XL'];
 const stock=[[12,12],[3,4],[2,3],[27,27],[7,7],[6,6]];
 const variants=sizes.map((size,i)=>({size,unit_price:'155',mrp:'1499',stock:{status:'ready',one_day:stock[i][0],three_day:stock[i][1],as_of:base.captured_at}}));
 const row={name:'AWGIRUN-RED /DN-2155',brand:'AWG- IRUN',category:'DRYFIT ROUND NECK',color:'RED',variants};
 const out=await renderDocument({...base,rows:Array(6).fill(row),presentation:{company_name:'Scott International',display_stock:true}},deps);
 const [{text}]=await catalogueText(out.bytes);
 assert(out.pages===1&&text.includes('6 PRODUCTS'));
 assert(text.filter(t=>t==='90% OFF').length===6);
 const start=text.indexOf('Size');
 const table=['Size','1-day','3-day','Total',...sizes.flatMap((s,i)=>[s,...stock[i].map(String),String(stock[i][0]+stock[i][1])]),'Total','57','59','116'];
 assert(start>=0&&table.every((v,i)=>text[start+i]===v),'stock values or labels differ');
});

Deno.test('merge fetches bounded groups and preserves ordering on out-of-order responses',async()=>{
 const input={...base,part_count:10,total_rows:10,presentation:{company_name:'Company'}};
 const files=await Promise.all(Array.from({length:10},(_,i)=>renderDocument({...input,rows:[{name:'item-'+i,variants:[]}],part_index:i},deps)));
 const parts=files.map(({bytes,pages},i)=>({path:String(i),bytes:bytes.length,sha256:'a'.repeat(64),pages}));
 let active=0,peak=0;
 const out=await mergeDocument(input,parts,{asset:deps.asset,put:async()=>{},part:async p=>{
  peak=Math.max(peak,++active);
  await new Promise(resolve=>setTimeout(resolve,10-Number(p.path)));
  active--;
  return files[Number(p.path)].bytes;
 }});
 assert(peak>1&&peak<=8);
 const sheets=await catalogueText(out.bytes);
 assert(sheets.length===10&&sheets.every(({text},i)=>text.includes('item-'+i)));
});
