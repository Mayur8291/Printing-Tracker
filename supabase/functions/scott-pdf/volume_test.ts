import {PDFDocument} from 'npm:pdf-lib@1.17.1';
import {renderDocument,type Snapshot} from '../squad-jobs/documents-render.ts';
import {mergeDocument,type DocumentStorage} from '../squad-jobs/documents.ts';
import {documentFonts} from '../squad-jobs/fonts/embedded.ts';
import {thumb} from './thumb.ts';
import init,{PhotonImage} from './vendor/photon_rs.js';
import wasm from './vendor/photon_rs_bg.wasm.inline.js';
Deno.test('reject malformed or oversized catalogue images',async()=>{
 for(const bytes of [new Uint8Array(10),new Uint8Array([255,216,255,192,0,8,8,255,255,255,255,0])]){
  let blocked=false;try{await thumb(bytes,false)}catch{blocked=true}if(!blocked)throw Error('unchecked JPEG');
 }
});
Deno.test('682 product catalogue, 69 parts, full validated PDF',async()=>{
 await init({module_or_path:wasm});
 function synthetic(side:number,png:boolean){
  const buf=new Uint8Array(side*side*4);
  let seed=74;
  for(let i=0;i<buf.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   buf[i]=seed&255;buf[i+1]=seed>>>16;buf[i+2]=seed>>>24;buf[i+3]=255;
  }
  const im=new PhotonImage(buf,side,side);
  try{return png?im.get_bytes():im.get_bytes_jpeg(76)}finally{im.free()}
 }
 const png=synthetic(540,true),jpg=synthetic(410,false);
 const doc:Snapshot={kind:'catalogue',captured_at:'2026-12-14T09:30:00Z',document_id:crypto.randomUUID(),rows:[],presentation:{company_name:'Synthetic',display_stock:true,grid_columns:3}};
 const files:Uint8Array[]=[],fonts=documentFonts();
 let maxPartMs=0,pages=0,original=0;
 const parts=[];
 for(let i=0;i<69;i++){
  const rows=Array.from({length:i===68?2:10},(_,n)=>{
   const j=i*10+n, isPNG=j<46,b=isPNG?png:jpg,id=j.toString(16).padStart(64,'0');
   if(j<649)original+=b.length;
   return {name:'Synthetic product '+j,brand:'Brand',color:'Colour',variants:[{size:'XL'},{size:'S'}],image:j>=649?null:{bucket:'canto-media',content_type:isPNG?'image/png':'image/jpeg',bytes:b.length,path:'sha256/00/'+id}};
  });
  const begin=performance.now();
  const r=await renderDocument({...doc,rows,part_index:i,part_count:69,total_rows:682},{fonts,asset:async a=>a.content_type==='image/png'?png:jpg,thumbnail:thumb});
  maxPartMs=Math.max(maxPartMs,performance.now()-begin);
  pages+=r.pages;files.push(r.bytes);parts.push({bytes:r.bytes.length,path:String(i),sha256:'',pages:r.pages});
 }
 const begin=performance.now();
 const out=await mergeDocument(doc,parts,{part:async p=>files[Number(p.path)]} as DocumentStorage);
 const mergeMs=performance.now()-begin;
 console.log({original,pages,maxPartMs,mergeMs,bytes:out.bytes.length});
 const result=await PDFDocument.load(out.bytes);
 if(result.getPageCount()!==pages||out.bytes.length>48*1024*1024||result.getTitle()!=='Product catalogue')throw Error('Incomplete PDF');
});

Deno.test('682 prepared JPEG posters render in 12 bounded parts and merge to 114 A4 pages',async()=>{
 await init({module_or_path:wasm});
 const buf=new Uint8Array(320*280*4);
 for(let i=0;i<buf.length;i+=4){
  buf[i]=(i/4)%256;buf[i+1]=(i/2048)%256;buf[i+2]=(i/256)%256;buf[i+3]=255;
 }
 const poster=new PhotonImage(buf,280,320);
 const jpg=poster.get_bytes_jpeg(82);
 poster.free();
 if(jpg.length<=24000||jpg.length>61000)throw Error('invalid size for cached poster test: '+jpg.length);
 if(await thumb(jpg,false,682)!==jpg)throw Error('cached image recompressed');
 const doc:Snapshot={kind:'catalogue',captured_at:'2026-12-14T09:30:00Z',document_id:crypto.randomUUID(),rows:[],
   presentation:{company_name:'Synthetic',grid_columns:2,display_stock:true},total_rows:682,part_count:12};
 const variants=['S','M','L','XL','2XL','3XL'].map(size=>({size,unit_price:'155',mrp:'1499',stock:{status:'ready',as_of:doc.captured_at,one_day:20,three_day:30}}));
 const files:Uint8Array[]=[],parts=[];
 let peak=0,inFlight=0,read=0,maxPartMs=0;
 const start=performance.now();
 for(let i=0;i<12;i++){
  const rows=Array.from({length:Math.min(60,682-i*60)},(_,n)=>({
   name:'AWGIRUN-'+(60*i+n)+' /DN-2155',brand:'AWG- IRUN',category:'DRYFIT ROUND NECK',color:'NAVY BLUE',variants,
   image:{bucket:'canto-media',path:'sha256/00/'+(60*i+n).toString(16).padStart(64,'0'),bytes:jpg.length,content_type:'image/jpeg'}
  }));
  const begin=performance.now();
  const r=await renderDocument({...doc,part_index:i,rows},{fonts:documentFonts(),thumbnail:(b,p)=>thumb(b,p,682),
   asset:async()=>{peak=Math.max(peak,++inFlight);await Promise.resolve();inFlight--;read++;return jpg}});
  maxPartMs=Math.max(maxPartMs,performance.now()-begin);
  files.push(r.bytes);parts.push({path:String(i),sha256:'',bytes:r.bytes.length,pages:r.pages});
 }
 const merge=performance.now();
 const out=await mergeDocument(doc,parts,{part:async p=>files[Number(p.path)]} as DocumentStorage);
 console.log({parts:parts.length,pages:out.pages,posterBytes:jpg.length,peak,read,maxPartMs,mergeMs:performance.now()-merge,totalMs:performance.now()-start,bytes:out.bytes.length});
 const pdf=await PDFDocument.load(out.bytes);
 if(peak!==10||read!==682||out.pages!==114||pdf.getPageCount()!==114||out.bytes.length>48*1024*1024)throw Error('incomplete sheet');
});
