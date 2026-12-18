import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {FeedEnd,useReadyFeed} from '../catalogue/ReadyMadeFeed';
import {useThumbnails} from '../catalogue/ReadyMadeBrowser';
import {cardPrices,stockLabel} from '../catalogue/readyMadeSelection';
import {catalogueSelectionChecked,catalogueSelectionSummary,toggleCatalogueSelection} from './catalogue-selection';
import {catalogueScopeCanContinue} from './catalogue-entry';

const names={category:'Categories',brand:'Brands',class:'Products',parent:'Main category'};
export default function CatalogueScopePicker({entry,kind,setKind,draft,onChange,onDone,environment,role}){
  const [error,setError]=useState('');
  const feed=useReadyFeed(['pdf-scope',kind,entry.categoryId,entry.brandId],(sdk,page)=>{
    if(kind==='class')return sdk.readyMade({...entry.categoryId&&{category_id:entry.categoryId},...entry.brandId&&{brand_id:entry.brandId}},null,page);
    if(kind==='brand'&&entry.categoryId)return sdk.categoryBrands(entry.categoryId,null,page);
    return sdk.catalogueOptions({category:'categories',brand:'brands',parent:'main_categories'}[kind],null,page);
  });
  const image=useThumbnails(feed.rows,environment),dim=draft[kind];
  const full=kind!=='parent'&&dim.mode==='all'&&!dim.excluded.length;
  function toggle(row){
    try{onChange(kind==='parent'?{...draft,parent:draft.parent===row.name?null:row.name}:toggleCatalogueSelection(draft,kind,row.id));setError('');}
    catch{setError('You can change up to 2,000 selections.');}
  }
  return <section className="catalogue-flow"><h2>Select {names[kind].toLowerCase()}</h2>
    <div className="catalogue-segments" aria-label="Select by">{Object.entries(names).map(([key,name])=><button type="button" key={key} aria-pressed={key===kind} onClick={()=>{setKind(key);setError('');}}>{name}</button>)}</div>
    <div className="catalogue-summary"><strong>{kind==='parent'?draft.parent||'All main categories':catalogueSelectionSummary(dim,kind)}</strong>
      {kind!=='parent'&&<Button variant="ghost" onClick={()=>onChange({...draft,[kind]:{mode:full?'selected':'all',excluded:[],included:[]}})}>{full?'Clear':'Select all'}</Button>}</div>
    {feed.isLoading&&<p role="status">Loading catalogue…</p>}
    {!feed.isLoading&&!feed.error&&!feed.rows.length&&<p>No items available.</p>}
    <div className={'catalogue-choices '+(kind==='parent'||kind==='brand'?'compact':'')}>{feed.rows.map(row=>{
      const checked=kind==='parent'?draft.parent===row.name:catalogueSelectionChecked(dim,row.id),url=image(row);
      return <button key={row.id} type="button" role="checkbox" aria-checked={checked} onClick={()=>toggle(row)}>
        {url&&<img src={url} alt="" loading="lazy"/>}<span>{row.name}</span>
        {kind==='class'&&<small>{stockLabel(row.availability,role)} · {cardPrices(row).mrp}</small>}
        <i aria-hidden="true">{checked?'✓':''}</i></button>;
    })}</div><FeedEnd feed={feed}/>
    {error&&<p role="alert">{error}</p>}{!catalogueScopeCanContinue(draft)&&<p>Select at least one item to continue.</p>}
    <footer><Button disabled={!catalogueScopeCanContinue(draft)} onClick={onDone}>Continue</Button></footer></section>;
}
