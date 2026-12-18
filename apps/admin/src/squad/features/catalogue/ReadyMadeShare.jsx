import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {getEnvironmentConfig} from '../../../runtimeEnv';
import {prepareProductFiles,productFilesZip} from './productShareModel';
import {quickShareRows} from './quickShareRows';
import {quickShareParts} from './quick-share';
import {useSquad} from '../../data/hooks';
import {internalStock} from './readyMadeSelection';

export default function ReadyMadeShare({choices,customer,role,sdk,environment,onClose}) {
  const generation=useSquad().identity?.write_state?.generation;
  const [start,setStart]=useState(0),[batchSize,setBatchSize]=useState(20),[stock,setStock]=useState(true);
  const [result,setResult]=useState(null),[error,setError]=useState(''),[status,setStatus]=useState(''),[progress,setProgress]=useState(0);
  const [part,setPart]=useState(0),[opening,setOpening]=useState(false),[retry,setRetry]=useState(0);
  const items=useRef(choices);items.current=choices;
  const signature=JSON.stringify(choices.map(r=>[r.id,r.categoryId,r.brandId]));
  const range=Math.min(start+batchSize,choices.length);
  useEffect(()=>{
    const ac=new AbortController(),signal=ac.signal,urls=[];
    function link(blob){const url=URL.createObjectURL(blob);urls.push(url);return url;}
    setResult(null);setError('');setStatus('');setProgress(0);setPart(0);
    async function prepare(){
      const client=sdk.withSignal?.(signal)??sdk;
      const rows=await quickShareRows({sdk:client,choices:items.current.slice(start,start+batchSize),customer:customer||null,role,generation,signal,withStock:stock,onProgress:setProgress});
      const products=[...new Map(rows.map(r=>[r.class_id,{id:r.class_id,name:r.class_name,images:[r.image].filter(Boolean)}])).values()];
      let media;
      try{media=await prepareProductFiles({products,sdk:client,origin:getEnvironmentConfig(environment).url,signal});}
      catch(error){
        if(signal.aborted||['session','forbidden'].includes(error.kind))throw error;
        media={files:[],entries:[],failures:products};
      }
      const available=new Set(media.entries.map(e=>e.id));
      const preparedRows=rows.map(r=>available.has(r.class_id)?r:{...r,image:null});
      const texts=stock?quickShareParts(preparedRows,new Date(),internalStock(role)).map(p=>p.message).filter(Boolean):
        preparedRows.map(r=>[r.class_name,r.brand_name,r.category_name,r.color_name].filter(Boolean).join('\n'));
      const text=texts.join('\n\n');
      const zip=media.files.length?await productFilesZip({...media,details:text}):null;
      signal.throwIfAborted();
      const parts=[];
      if(media.files.length)parts.push({files:media.files,url:link(zip),name:'product-photos-and-details.zip'});
      for(const message of texts)parts.push({text:message,url:link(new Blob([message],{type:'text/plain'})),name:'product-details.txt'});
      setResult({parts,missing:media.failures.length});
    }
    prepare().catch(e=>{if(!signal.aborted)setError(e.message||'Could not prepare this selection. Please retry.');});
    return ()=>{ac.abort();urls.forEach(url=>URL.revokeObjectURL(url));};
  },[sdk,environment,customer,role,generation,signature,start,batchSize,stock,retry]);
  const current=result?.parts[part],data=current?.files?{files:current.files}:{text:current?.text};
  let canShare=false;
  try{canShare=!!current&&typeof navigator.share==='function'&&(navigator.canShare?navigator.canShare(data):!current.files);}catch{}
  async function send(){
    setOpening(true);setStatus('');
    try{await navigator.share(data);setStatus(current.files?'Continue to share product details.':'Share sheet closed.');}
    catch(e){setStatus(e.name==='AbortError'?'Sharing cancelled. You can try again.':'Use Download or Copy details to share this part.');}
    finally{setOpening(false);}
  }
  return <Dialog open onOpenChange={open=>{if(!open&&!opening)onClose();}}><DialogContent className="squad-dialog rm-size-dialog"><DialogHeader><DialogTitle>Quick Share</DialogTitle></DialogHeader>
    <p>Products {start+1}–{range} of {choices.length}</p>
    <label><input type="checkbox" checked={stock} disabled={opening} onChange={e=>setStock(e.target.checked)}/> Include stock by size</label>
    {choices.length>1&&<label>Products per batch <select value={batchSize} disabled={opening} onChange={e=>{setStart(0);setBatchSize(Number(e.target.value));}}>{[1,5,10,20].map(n=><option key={n}>{n}</option>)}</select></label>}
    {!result&&!error&&<div role="status"><p>Preparing photos and details · {progress} of {range-start} products</p><progress value={progress} max={range-start}/></div>}
    {current&&<><h3>{current.files?'Share product photos':'Share product details'} · {part+1} of {result.parts.length}</h3>
      {current.text&&<pre className="rm-share-text">{current.text}</pre>}
      {result.missing>0&&<p>{result.missing} product photos unavailable.</p>}
      {canShare&&<Button disabled={opening} onClick={send}>{current.files?'Share photos':'Send product details'}</Button>}
      {current.text&&<Button variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(current.text);setStatus('Product details copied.');}catch{setStatus('Select and copy the product details above.');}}}>Copy details</Button>}
      <a href={current.url} download={current.name}>Download {current.files?'photos and details':'details'}</a>
      {part>0&&<Button variant="outline" disabled={opening} onClick={()=>{setStatus('');setPart(part-1);}}>Previous part</Button>}
      {part+1<result.parts.length&&<Button disabled={opening} onClick={()=>{setStatus('');setPart(part+1);}}>{current.files?'Continue to product details':'Next message'}</Button>}
      {part+1===result.parts.length&&<Button variant="outline" disabled={opening} onClick={onClose}>Done</Button>}</>}
    {start>0&&<Button variant="ghost" disabled={opening} onClick={()=>setStart(Math.max(0,start-batchSize))}>Previous batch</Button>}
    {range<choices.length&&<Button variant="outline" disabled={opening} onClick={()=>setStart(range)}>Next batch</Button>}
    {error&&<div role="alert">{error} <Button onClick={()=>setRetry(n=>n+1)}>Retry</Button></div>}{status&&<p role="status">{status}</p>}
  </DialogContent></Dialog>;
}
