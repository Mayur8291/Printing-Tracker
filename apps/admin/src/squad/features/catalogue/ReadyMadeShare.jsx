import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {getEnvironmentConfig} from '../../../runtimeEnv';
import {prepareProductFiles,productFilesZip} from './productShareModel';
import {readSizes} from './ReadyMadeSizes';
import {stockLabel} from './readyMadeSelection';

export default function ReadyMadeShare({choices,customer,role,sdk,environment,onClose}) {
  const [start,setStart]=useState(0),[batchSize,setBatchSize]=useState(10),[stock,setStock]=useState(true),[result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const url=useRef(''),op=useRef(null);
  function reset(){op.current?.abort();op.current=null;if(url.current)URL.revokeObjectURL(url.current);url.current='';}
  useEffect(()=>()=>reset(),[]);
  async function prepare(){
    reset();const ac=new AbortController();op.current=ac;setBusy(true);setResult(null);setError('');setStatus('');
    try{
      const batch=choices.slice(start,start+batchSize),client=sdk.withSignal?.(ac.signal)??sdk, captions=[];
      for(const item of batch){
        const lines=[item.name,[item.categoryName,item.brandName,item.color_name].filter(Boolean).join(' · ')];
        if(stock){
          const sizes=await readSizes(client,item,customer,ac.signal);
          lines.push(...sizes.map(v=>`${v.size_name||v.name} · ${stockLabel(v.availability,role)}${v.availability?.as_of?' · '+v.availability.as_of:''}`));
          if(!sizes.length)lines.push('No sizes available');
          else {
            const known=field=>sizes.every(v=>Number.isSafeInteger(v.availability?.[field])&&v.availability[field]>=0);
            const total=field=>known(field)?sizes.reduce((n,v)=>n+v.availability[field],0):null;
            lines.push('Total · '+stockLabel({status:sizes.every(v=>v.availability?.status==='ready')?'ready':'partial',one_day:total('one_day'),three_day:total('three_day')},role));
          }
        }
        captions.push(lines.filter(Boolean).join('\n'));
      }
      const text=captions.join('\n\n');
      const products=[...new Map(batch.map(i=>[i.id,{...i,images:[i.images?.find(r=>r.status==='ready')].filter(Boolean)}])).values()];
      const files=await prepareProductFiles({products,sdk:client,origin:getEnvironmentConfig(environment).url,signal:ac.signal});
      const blob=files.files.length?await productFilesZip({...files,details:text}):new Blob([text],{type:'text/plain'});
      ac.signal.throwIfAborted();url.current=URL.createObjectURL(blob);setResult({...files,text,url:url.current});
    }catch(e){if(!ac.signal.aborted)setError(e.message);}
    finally{if(op.current===ac)setBusy(false);}
  }
  function change(fn){reset();setResult(null);setError('');setStatus('');fn();}
  async function share(data){
    try{await navigator.share(data);setStatus('Share sheet closed.');}catch(e){if(e.name!=='AbortError')setError('Sharing is unavailable here. Use Download or Copy details.');}
  }
  const range=Math.min(choices.length,start+batchSize);
  return <Dialog open onOpenChange={open=>{if(!open)onClose();}}><DialogContent className="squad-dialog rm-size-dialog"><DialogHeader><DialogTitle>Share products</DialogTitle></DialogHeader>
    <p>Products {start+1}–{range} of {choices.length}</p>
    <label><input type="checkbox" checked={stock} disabled={busy} onChange={e=>change(()=>setStock(e.target.checked))}/> Include stock by size</label>
    {choices.length>1&&<label>Products per batch <select value={batchSize} disabled={busy} onChange={e=>change(()=>setBatchSize(Number(e.target.value)))}>{[1,5,10,20].map(n=><option key={n}>{n}</option>)}</select></label>}
    {!result&&<Button disabled={busy} onClick={prepare}>{busy?'Preparing…':'Prepare photos and details'}</Button>}
    {result&&<><pre className="rm-share-text">{result.text}</pre>
      {result.failures.length>0&&<p>{result.failures.length} photos unavailable. Product details are included.</p>}
      {result.files.length>0&&navigator.canShare?.({files:result.files})&&<Button onClick={()=>share({files:result.files,title:'Products'})}>Share photos</Button>}
      {navigator.share&&<Button onClick={()=>share({text:result.text})}>Share details</Button>}
      <Button variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(result.text);setStatus('Product details copied.');}catch{setError('Select and copy the product details above.');}}}>Copy details</Button>
      <a href={result.url} download={result.files.length?'product-photos-and-details.zip':'product-details.txt'}>Download {result.files.length?'photos and details':'details'}</a></>}
    <div>{start>0&&<Button variant="ghost" disabled={busy} onClick={()=>change(()=>setStart(Math.max(0,start-batchSize)))}>Previous batch</Button>}
      {range<choices.length&&<Button variant="outline" disabled={busy} onClick={()=>change(()=>setStart(range))}>Next batch</Button>}</div>
    {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
  </DialogContent></Dialog>;
}
