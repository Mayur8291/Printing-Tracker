import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {useSquadQuery} from '../../data/hooks';
import BrandingEditor from './BrandingEditor';
import {readyMadeLine} from './catalogueModel';
import {allPages,choiceKey,scopeFilters,stockLabel} from './readyMadeSelection';

export function readSizes(sdk,row,customer,signal) {
  return allPages(page=>sdk.readyMadeVariants(row.id,customer||null,scopeFilters(row),page),signal);
}
export default function ReadyMadeSizes({choices,drafts,onDraft,onRemove,onClose,onAdd,customer,identity,sdk,canWrite}) {
  const [index,setIndex]=useState(0),[error,setError]=useState(''),[saving,setSaving]=useState(false),[artBusy,setArtBusy]=useState(false);
  const pending=useRef(null);
  useEffect(()=>()=>pending.current?.abort(),[]);
  const current=Math.min(index,choices.length-1),row=choices[current],key=choiceKey(row);
  const draft=drafts[key]||{}, quantities=draft.quantities||{};
  const sizes=useSquadQuery(['bulk-sizes',customer,key],({sdk,signal})=>readSizes(sdk,row,customer,signal));
  const locked=saving||artBusy;
  const ready=choices.every(item=>Object.values(drafts[choiceKey(item)]?.quantities||{}).some(v=>Number(v)>0));
  async function add() {
    if(locked||pending.current)return;
    const op=new AbortController();pending.current=op;
    setSaving(true);setError('');
    try{
      const lines=[],seen=new Set();
      for(const item of choices){
        const d=drafts[choiceKey(item)],line=readyMadeLine(d.quantities,d.brandings);
        const variants=await readSizes(sdk.withSignal?.(op.signal)??sdk,item,customer,op.signal);
        const priced=new Set(variants.filter(v=>v.price).map(v=>String(v.id)));
        for(const sku of line.skus){
          if(!priced.has(sku.sku_id))throw Error(`Review the current sizes and prices for ${item.name}.`);
          if(seen.has(sku.sku_id))throw Error(`A size of ${item.name} appears in two selections. Keep its quantity in one selection.`);
          seen.add(sku.sku_id);
        }
        lines.push({key:crypto.randomUUID(),line,label:item.name,settings:d.note?{comment:d.note}:{}});
      }
      op.signal.throwIfAborted();onAdd(lines);
    }catch(e){if(!op.signal.aborted){setError(e.message);setSaving(false);}}finally{pending.current=null;}
  }
  return <Dialog open onOpenChange={open=>{if(!open&&!locked)onClose();}}><DialogContent className="squad-dialog rm-size-dialog" onInteractOutside={e=>{if(locked)e.preventDefault();}}>
    <DialogHeader><DialogTitle>Choose sizes</DialogTitle></DialogHeader>
    <fieldset disabled={locked} className="rm-size-body">
      <label>Product <select aria-label="Selected product" value={current} onChange={e=>setIndex(Number(e.target.value))}>{choices.map((item,i)=><option value={i} key={choiceKey(item)}>{i+1} / {choices.length} · {item.name}</option>)}</select></label>
      <strong>{row.name}</strong><p>{[row.categoryName,row.brandName,row.color_name].filter(Boolean).join(' · ')}</p>
      {sizes.isLoading&&<p role="status">Loading sizes…</p>}{sizes.error&&<button onClick={()=>sizes.refetch()}>Retry sizes</button>}
      {sizes.data?.map(v=><label className="rm-size-row" key={v.id}><span><b>{v.size_name||v.name}</b><small>{stockLabel(v.availability,identity.role)} · {v.price?'₹'+v.price.unit_price:'Price unavailable'}</small></span>
        <input aria-label={`Quantity for ${v.size_name||v.name}`} type="number" min="0" max="100000" step="1" disabled={!v.price} placeholder="0" value={quantities[v.id]??''} onChange={e=>onDraft(key,{...draft,quantities:{...quantities,[v.id]:e.target.value}})}/></label>)}
      {sizes.data&&Object.keys(quantities).filter(id=>Number(quantities[id])>0&&!sizes.data.some(v=>v.id===id&&v.price)).map(id=><Button key={id} variant="outline" onClick={()=>onDraft(key,{...draft,quantities:{...quantities,[id]:''}})}>Remove unavailable size #{id}</Button>)}
      {sizes.data&&!sizes.data.length&&<p>No sizes available.</p>}
      <label>Item note<input value={draft.note||''} maxLength={1000} onChange={e=>onDraft(key,{...draft,note:e.target.value})}/></label>
      <details key={key}><summary>Branding</summary><BrandingEditor sdk={sdk} canWrite={canWrite} value={draft.brandings||[]} onChange={brandings=>onDraft(key,{...draft,brandings})} onBusyChange={setArtBusy}/></details>
      <Button variant="ghost" onClick={()=>onRemove(row)}>Remove product</Button>
      {current+1<choices.length&&<Button variant="outline" onClick={()=>setIndex(current+1)}>Next product</Button>}
    </fieldset>
    {error&&<p role="alert">{error}</p>}
    <Button disabled={locked||!ready} onClick={add}>{saving?'Checking sizes…':`Add ${choices.length} to selection`}</Button>
  </DialogContent></Dialog>;
}
