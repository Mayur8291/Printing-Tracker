import {CountBadge, useFilterCounts} from '../../components/FilterCounts';
import {useEffect,useRef,useState} from 'react';
import {parseBannerDestination} from '@canto/shared/squad';
import {ArrowLeft, Shirt} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {useSquad,useSquadQuery} from '../../data/hooks';
import {useMediaGrants} from '../../components/Media';
import {referenceKey,safeMediaUrl} from '../../components/mediaModel';
import {getEnvironmentConfig} from '../../../runtimeEnv';
import {FeedEnd,useReadyFeed} from './ReadyMadeFeed';
import ReadyMadeCard from './ReadyMadeCard';
import {allPages,choiceKey,scopeFilters,updateChoices} from './readyMadeSelection';
import './ready-made-browser.css';

const reference = row => row.image ?? row.images?.find(image=>image.status==='ready');
export function useThumbnails(rows, environment) {
  const grants=useMediaGrants(rows.map(reference).filter(ref=>ref?.status==='ready'));
  const urls=new Map(grants.data?.map(grant=>[referenceKey(grant),safeMediaUrl(grant.url,getEnvironmentConfig(environment).url)]));
  return item=>urls.get(referenceKey(reference(item)));
}

function CampaignBanners({customer,environment,onOpen}) {
  const {sdk}=useSquad();
  const feed=useReadyFeed(['catalogue-banners'],(client,page)=>client.banners(page),typeof sdk.banners==='function');
  const thumbnail=useThumbnails(feed.rows,environment),rail=useRef(null),request=useRef(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>()=>request.current?.abort(),[customer,sdk]);
  async function open(destination){
    if(busy)return;
    const ac=new AbortController();request.current=ac;setBusy(true);setMessage('');
    try{
      const client=sdk.withSignal?.(ac.signal)??sdk;
      const product=destination.classId?await client.readyMadeDetail(destination.classId,customer||null):null;
      if(!ac.signal.aborted)onOpen(destination,product);
    }catch{if(!ac.signal.aborted)setMessage('This campaign could not be opened. Please try again.');}
    finally{if(!ac.signal.aborted)setBusy(false);}
  }
  if(!feed.rows.length)return null;
  return <section aria-label="Campaign banners">
    <div className="rm-banners" ref={rail}>{feed.rows.map(banner=>{
      const src=thumbnail(banner),destination=parseBannerDestination(banner.destination);
      const content=src?<img src={src} alt={banner.title||'Campaign'} loading="lazy"/>:<span>{banner.title||'Campaign'}</span>;
      return destination?<button key={banner.id} disabled={busy} type="button" onClick={()=>open(destination)}>{content}</button>:<div key={banner.id}>{content}</div>;
    })}<FeedEnd feed={feed} root={rail}/></div>{message&&<p role="alert">{message}</p>}
  </section>;
}

function ProductFeed({totals,category,brand,categoryName,brandName,customer,term='',reel=false,role,environment,choices,selection,onToggle,onProduct,onGroup,onBrand,busy,selecting,positions,completeGroups,onCatalogue}) {
  const section=useRef(null),strip=useRef(null),[visible,setVisible]=useState(!reel);
  useEffect(()=>{
    if(!reel)return;
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect();}},{rootMargin:'240px'});
    observer.observe(section.current);return ()=>observer.disconnect();
  },[reel]);
  const feed=useReadyFeed(['products',customer,category,brand,term],(sdk,page)=>sdk.readyMade({...scopeFilters({categoryId:category,brandId:brand}),...(term&&{search:term})},customer||null,page),visible);
  const thumbnail=useThumbnails(feed.rows,environment);
  const rows=feed.rows.map(row=>({...row,categoryId:category,brandId:brand,categoryName,brandName}));
  const groupKeys=completeGroups.get(JSON.stringify([category,brand]));
  const groupRows=groupKeys||rows.map(choiceKey);
  const count=groupRows.filter(key=>selection.has(key)).length;
  const allSelected=count>0&&count===groupRows.length&&(!!groupKeys||!feed.hasNextPage);
  const horizontalKey=JSON.stringify([category,brand]);
  const restored=useRef(false);
  useEffect(()=>{
    if(strip.current&&rows.length&&!restored.current){
      strip.current.scrollLeft=positions.current[horizontalKey]||0;restored.current=true;
    }
  },[horizontalKey,rows.length,positions]);
  return <section className={reel?'rm-collection':'rm-collection-results'} ref={section} aria-label={brandName||'Product results'}>
    {reel&&<header className="rm-collection-header">
      <input type="checkbox" aria-label={`Select all products in ${brandName}`} checked={allSelected} ref={el=>{if(el)el.indeterminate=count>0&&!allSelected;}} disabled={busy} onChange={()=>onGroup(brand,true,brandName)}/>
      <h3>{brandName}<CountBadge value={totals?.['brand.'+brand]}/></h3>{onCatalogue&&<Button size="sm" variant="ghost" aria-label={'Create catalogue for '+brandName} onClick={()=>onCatalogue({category_id:category,brand_id:brand})}>Catalogue</Button>}<Button size="sm" variant="ghost" onClick={()=>onBrand(brand)}>View all</Button>
    </header>}
    {visible&&<>{feed.isLoading&&<p role="status">Loading products…</p>}
      {!feed.isLoading&&!rows.length&&!feed.error&&<p>No products found.</p>}
      <div className={reel?'rm-strip':'rm-results-grid'} ref={strip} onScroll={reel?e=>{positions.current[horizontalKey]=e.currentTarget.scrollLeft;}:undefined}>
        {rows.map(row=><ReadyMadeCard key={choiceKey(row)} row={row} src={thumbnail(row)} role={role} selecting={selecting} checked={row.categoryId&&row.brandId?selection.has(choiceKey(row)):choices.some(item=>item.id===row.id&&(!row.brandId||item.brandId===row.brandId)&&(!row.categoryId||item.categoryId===row.categoryId))} onToggle={onToggle} onOpen={onProduct}/>)}
        <FeedEnd feed={feed} root={reel?strip:undefined}/>
      </div></>}
  </section>;
}

function SearchMatches({customer,term,onCategory,onBrand}) {
  const query=useSquadQuery(['ready-made-search-options',customer],async({sdk,signal})=>{
    const [categories,brands]=await Promise.all(['categories','brands'].map(kind=>allPages(page=>sdk.catalogueOptions(kind,customer||null,page),signal)));
    return {categories,brands};
  });
  const needle=term.toLocaleLowerCase();
  return <div className="rm-search-matches">{['categories','brands'].map(kind=>{
    const matches=query.data?.[kind].filter(row=>row.name?.toLocaleLowerCase().includes(needle))||[];
    return matches.length>0&&<section key={kind}><h3>{kind==='categories'?'Categories':'Brands'}</h3><div>{matches.map(row=>
      <Button key={row.id} variant="outline" onClick={()=>kind==='categories'?onCategory(row.id):onBrand(row.id)}>{row.name}</Button>
    )}</div></section>;
  })}{query.error&&<Button variant="ghost" onClick={()=>query.refetch()}>Retry category and brand search</Button>}</div>;
}

export function MatchProduct({row,customer,onChoose,onClose}) {
  const matches=useSquadQuery(['ready-made-product-scopes',customer,row.id,row.categoryId,row.brandId],async({sdk,signal})=>{
    const [variants,categories,brands]=await Promise.all([
      allPages(page=>sdk.readyMadeVariants(row.id,customer||null,scopeFilters(row),page),signal),
      ...['categories','brands'].map(kind=>allPages(page=>sdk.catalogueOptions(kind,customer||null,page),signal))
    ]);
    const pairs=new Map();
    for(const variant of variants){
      if(!variant.category_id||!variant.brand_id)continue;
      const item={...row,categoryId:variant.category_id,brandId:variant.brand_id,
        categoryName:categories.find(r=>r.id===variant.category_id)?.name||'Category #'+variant.category_id,
        brandName:brands.find(r=>r.id===variant.brand_id)?.name||'Brand #'+variant.brand_id};
      pairs.set(choiceKey(item),item);
    }
    return [...pairs.values()];
  });
  const done=useRef(false);
  useEffect(()=>{if(matches.data?.length===1&&!done.current){done.current=true;onChoose(matches.data[0]);}},[matches.data,onChoose]);
  return <Dialog open onOpenChange={open=>{if(!open)onClose();}}><DialogContent className="squad-dialog"><DialogHeader><DialogTitle>{row.name}</DialogTitle></DialogHeader>
    {matches.isLoading&&<p>Finding collections…</p>}{matches.error&&<Button onClick={()=>matches.refetch()}>Retry collections</Button>}
    {matches.data?.length===0&&<p>No available sizes for this product.</p>}
    {matches.data?.length>1&&<><p>Choose a category and collection.</p>{matches.data.map(item=><Button variant="outline" key={choiceKey(item)} onClick={()=>onChoose(item)}>{item.categoryName} · {item.brandName}</Button>)}</>}
  </DialogContent></Dialog>;
}

export default function ReadyMadeBrowser({category,brand,customer,term,environment,identity,choices,change,undo,selectMode,onToggle,onCategory,onBrand,onProduct,onSizes,onShare,onCatalogue,positions,needsCustomer,onPickCustomer}) {
  const {sdk}=useSquad(), role=identity.role;
  const cats=useReadyFeed(['categories',customer],(sdk,page)=>sdk.catalogueOptions('categories',customer||null,page));
  const brands=useReadyFeed(['collections',customer,category],(sdk,page)=>sdk.categoryBrands(category,customer||null,page),!!category);
  const categoryName=cats.rows.find(row=>row.id===category)?.name, brandName=brands.rows.find(row=>row.id===brand)?.name;
  const thumbnails=useThumbnails(cats.rows,environment);
  const [match,setMatch]=useState(null);
  const [collapsed,setCollapsed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const active=useRef(null),rail=useRef(null);
  useEffect(()=>{setBusy(false);setError('');return ()=>{active.current?.abort();active.current=null;};},[category,brand,customer,term,sdk]);
  useEffect(()=>{
    const el=rail.current?.querySelector('[aria-pressed=true]');
    if(!el)return;
    const rect=el.getBoundingClientRect(),bounds=rail.current.getBoundingClientRect();
    if(rect.top<bounds.top||rect.bottom>bounds.bottom)rail.current.scrollTop+=rect.top-bounds.top-(bounds.height-rect.height)/2;
  },[category,categoryName,collapsed]);
  const lastChoices=useRef(choices);
  useEffect(()=>{if(lastChoices.current!==choices){active.current?.abort();active.current=null;setBusy(false);lastChoices.current=choices;}},[choices]);
  const [completeGroups,setCompleteGroups]=useState(new Map());
  useEffect(()=>setCompleteGroups(new Map()),[customer,sdk]);
  const selected=new Set(choices.map(choiceKey)),counts=new Map();
  for(const row of choices)counts.set(row.categoryId,(counts.get(row.categoryId)||0)+1);
  async function selectGroup(brandId,toggle=false,name=brandName) {
    if(active.current)return;
    const op=new AbortController();active.current=op;setBusy(true);setError('');
    const client=sdk.withSignal?.(op.signal)??sdk;
    try{
      const items=[],complete=new Map();
      const groups=brandId||!category?[{id:brandId,name}]:await allPages(page=>client.categoryBrands(category,customer||null,page),op.signal);
      for(const group of groups){
        const products=await allPages(page=>client.readyMade({...scopeFilters({categoryId:category,brandId:group.id}),...(!toggle&&term&&{search:term})},customer||null,page),op.signal);
        const collection=products.map(row=>({...row,categoryId:category,brandId:group.id,categoryName,brandName:group.name}));
        items.push(...collection);
        if(toggle||!term)complete.set(JSON.stringify([category,group.id]),collection.map(choiceKey));
      }
      if(!op.signal.aborted){
        setCompleteGroups(old=>new Map([...old,...complete]));
        change(current=>updateChoices(current,items,toggle));
      }
    }catch(e){if(!op.signal.aborted)setError(e.message||'Could not load all products. Please retry.');}
    finally{if(active.current===op){active.current=null;setBusy(false);}}
  }
  function act(row,intent){
    if(!row.categoryId||!row.brandId){setMatch({row,intent});return;}
    (intent==='toggle'?onToggle:onProduct)(row);
  }
  const totals=useFilterCounts([
    ...cats.rows.map(row=>({key:'cat.'+row.id,source:'rmp_search',args:{customer_id:customer||null,filters:{category_id:row.id}}})),
    ...(!term&&category&&!brand?brands.rows.map(row=>({key:'brand.'+row.id,source:'rmp_search',args:{customer_id:customer||null,filters:{category_id:category,brand_id:row.id}}})):[])
  ]);
  const props={totals,category,categoryName,brandName,environment,role,customer,choices,selection:selected,onToggle:row=>act(row,'toggle'),onProduct:row=>act(row,'open'),onGroup:selectGroup,onBrand,busy,selecting:selectMode||choices.length>0,positions,completeGroups,onCatalogue};
  const tiles=<>{cats.isLoading&&<p role="status">Loading categories…</p>}
    {!cats.isLoading&&!cats.error&&!cats.rows.length&&<p>No categories available.</p>}
    <div className={category?'rm-rail-items':'rm-grid'}>{cats.rows.map(row=><button type="button" key={row.id} className="rm-card" aria-pressed={row.id===category} onClick={()=>onCategory(row.id)}>
      <span className="rm-thumb">{thumbnails(row)?<img src={thumbnails(row)} alt="" loading="lazy"/>:<Shirt/>}</span>
      <span>{row.name}<CountBadge value={totals['cat.'+row.id]}/>{counts.get(row.id)>0&&<small>{counts.get(row.id)} selected</small>}</span>
    </button>)}</div><FeedEnd feed={cats} root={category?rail:undefined}/></>;
  const results=brand||term;
  return <div className="rm-browser">
    <header className="rm-browse-header">{category||results?<Button variant="ghost" onClick={()=>onCategory('')}><ArrowLeft/>All categories</Button>:<h2>Shop by category</h2>}
      {category&&<Button variant="ghost" aria-expanded={!collapsed} onClick={()=>setCollapsed(!collapsed)}>{collapsed?'Show categories':'Hide categories'}</Button>}
      {onCatalogue&&<Button variant="outline" onClick={()=>onCatalogue({category_id:category,brand_id:brand})}>Create catalogue</Button>}</header>
    {!category&&!results&&<CampaignBanners key={customer} customer={customer} environment={environment} onOpen={(destination,product)=>{onCategory(destination.categoryId||'');onBrand(destination.brandId||'');if(product)onProduct({...product,categoryId:destination.categoryId,brandId:destination.brandId});}}/>}
    {!category&&!results?tiles:<div className={category&&!collapsed?'rm-layout':''}>
      {category&&!collapsed&&<nav className="rm-rail" aria-label="Ready-made categories" ref={rail}>{tiles}</nav>}
      <section className="rm-results"><header><h2>{brandName||categoryName||(term?'Search results':'Ready-made products')}</h2>
        {brand&&<Button variant="outline" size="sm" onClick={()=>onBrand('')}>All collections</Button>}</header>
        {term&&!category&&!brand&&<SearchMatches {...{term,customer,onCategory,onBrand}}/>}
        {results?<ProductFeed key={JSON.stringify([customer,category,brand,term])} {...props} brand={brand} term={term}/>:<>
          {brands.isLoading&&<p role="status">Loading collections…</p>}
          {!brands.isLoading&&!brands.error&&!brands.rows.length&&<p>No collections available.</p>}
          {brands.rows.map(group=><ProductFeed key={JSON.stringify([customer,category,group.id])} {...props} brand={group.id} brandName={group.name} reel/>)}
          <FeedEnd feed={brands}/></>}
      </section></div>}
    {match&&<MatchProduct row={match.row} customer={customer} onClose={()=>setMatch(null)} onChoose={item=>{setMatch(null);(match.intent==='toggle'?onToggle:onProduct)(item);}}/>}
    {(choices.length>0||undo||busy||error)&&<aside className="rm-selection" aria-label="Product selection">
      <strong aria-live="polite">{busy?'Selecting products…':`${choices.length} selected`}</strong>
      {choices.length>0&&<>{category&&<Button variant="secondary" disabled={busy} onClick={()=>selectGroup(brand)}>Select all</Button>}
        <Button variant="secondary" disabled={busy} onClick={()=>{if(window.confirm('Clear selected products and unfinished quantities?'))change(()=>[]);}}>Clear all</Button>
        <Button variant="secondary" disabled={busy} onClick={onShare}>Quick Share</Button>
        {onSizes&&<Button disabled={busy} onClick={needsCustomer?onPickCustomer:onSizes}>{needsCustomer?'Choose customer for sizes':'Choose sizes'}</Button>}</>}
      {undo&&<Button variant="secondary" disabled={busy} onClick={undo}>Undo</Button>}
      {error&&<p role="alert">{error}</p>}
    </aside>}
  </div>;
}
