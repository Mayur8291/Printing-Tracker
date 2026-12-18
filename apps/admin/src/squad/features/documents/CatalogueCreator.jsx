import {useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {useSquadQuery} from '../../data/hooks';
import {catalogueEntryScope} from './catalogue-entry';
import {catalogueSelectionSummary} from './catalogue-selection';
import {catalogueRequestDraft} from './catalogue-request-draft';
import {emptyCataloguePresentation,isPresentationDraft,validatePresentation} from './catalogue-presentation';
import {savedDetails,rememberDetails,forgetDetails,reserveCatalogue,finishCatalogue} from './catalogueSavedDetails';
import CatalogueScopePicker from './CatalogueScopePicker';
import TermsAttachmentField from './TermsAttachmentField';
import './catalogue-flow.css';

const initialForm=identity=>({...emptyCataloguePresentation(),company_name:identity.company_name||identity.name||'',grid_columns:3});
function Segments({label,value,options,onChange}){
  return <div role="group" aria-label={label} className="catalogue-segments">{options.map(([id,name])=><button type="button" key={id} aria-pressed={id===value} onClick={()=>onChange(id)}>{name}</button>)}</div>;
}

export default function CatalogueCreator({sdk,environment,identity,command,canWrite,search}){
  const params=new URLSearchParams(search??window.location.search);
  const entry={categoryId:params.get('category_id'),brandId:params.get('brand_id'),productId:params.get('class_id')};
  const badEntry=Object.values(entry).some(id=>id!==null&&!/^[1-9]\d{0,18}$/.test(id));
  const [draft,setDraft]=useState(()=>catalogueEntryScope(badEntry?{}:entry));
  const [kind,setKind]=useState(entry.productId||entry.brandId?'class':entry.categoryId?'brand':'category');
  const [edit,setEdit]=useState(false),[form,setForm]=useState(()=>initialForm(identity));
  const [delivery,setDelivery]=useState('download'),[attachment,setAttachment]=useState(null),[uploadBusy,setUploadBusy]=useState(false);
  const [checked,setChecked]=useState(false),[restored,setRestored]=useState(false),[loaded,setLoaded]=useState(false),[notice,setNotice]=useState('');
  const account=JSON.stringify([environment,identity.auth_id,identity.id]);
  const pendingKey=JSON.stringify([account,identity.write_state?.generation,'catalogue-request']);
  const [pending,setPending]=useState(null);
  const self=useSquadQuery(['catalogue-self',environment,identity.id],({sdk})=>sdk.person(identity.id));
  useEffect(()=>{
    let live=true;
    Promise.all([savedDetails(account),savedDetails(pendingKey)]).then(([value,intent])=>{if(!live)return;setPending(intent);if(value&&isPresentationDraft(value)){setForm(value);setRestored(true);}})
      .catch(()=>{if(live)setNotice('Saved details are unavailable in this browser.');}).finally(()=>{if(live)setLoaded(true);});
    return ()=>{live=false;};
  },[account,pendingKey]);
  useEffect(()=>{
    if(!loaded||restored)return;
    const a=self.data?.addresses?.find(a=>a.is_primary);
    if(a)setForm(f=>({...f,building_name:f.building_name||a.address||'',area:f.area||[a.city,a.state].filter(Boolean).join(', ')}));
  },[self.data,loaded,restored]);
  const errors=validatePresentation(form);
  function update(key,value){setForm(f=>({...f,[key]:value}));}
  const field=(key,label,multiline=false)=>{const Control=multiline?Textarea:Input;
    return <label key={key}>{label}<Control value={form[key]} maxLength={key==='terms'?8000:key==='markup'?40:1000}
      aria-invalid={checked&&!!errors[key]} inputMode={key==='markup'?'decimal':undefined} onChange={e=>update(key,e.target.value)}/>
      {checked&&errors[key]&&<small role="alert">{errors[key]}</small>}</label>;};
  const toggle=(key,label)=><label className="catalogue-switch">{label}<input type="checkbox" role="switch" checked={form[key]} onChange={e=>update(key,e.target.checked)}/></label>;
  function submit(e){
    e.preventDefault();setChecked(true);if(Object.keys(errors).length||uploadBusy||command.busy||!canWrite)return;
    const request=catalogueRequestDraft(draft,form,attachment??undefined,delivery);
    generate({request,form});
  }
  function generate(next){
    command.run(JSON.stringify(next.request),async key=>{
      let intent;
      try{intent=await reserveCatalogue(pendingKey,{...next,id:next.id||key});}
      catch(error){
        // Browsers with storage disabled retain the command key during this visit.
        if(!['SecurityError','InvalidStateError','QuotaExceededError','UnknownError'].includes(error.name))throw error;
        intent={...next,id:next.id||key};
      }
      if(!intent)throw Error('The request changed in another tab. Please retry.');
      setPending(intent);
      if(JSON.stringify(intent.request)!==JSON.stringify(next.request))throw Error('Resume the previous catalogue request before creating another.');
      let result;
      try{result=await sdk.requestDocument('catalogue',intent.request,intent.id);}
      catch(error){
        if(['validation','forbidden','not_found'].includes(error.kind)){
          await finishCatalogue(pendingKey,intent.id).catch(()=>{});setPending(null);
        }
        throw error;
      }
      const details=intent.form;
      await rememberDetails(account,{...details,...(!details.bank_details&&{full_name:'',account_no:'',ifsc:''}),...(!details.display_address&&{area:'',building_name:''})}).catch(()=>{});
      await finishCatalogue(pendingKey,intent.id).catch(()=>{});setPending(null);
      return result;
    });
  }
  if(badEntry)return <p role="alert">This catalogue link contains an invalid selection. Open it again from Products.</p>;
  if(!loaded)return <p role="status">Loading catalogue details…</p>;
  if(pending)return <section className="catalogue-flow" aria-live="polite"><h2>{command.busy?'Requesting catalogue…':'Resume catalogue request'}</h2><p>{pending.request.company_name}</p><Button disabled={!canWrite||command.busy} onClick={()=>generate(pending)}>Check request and continue</Button></section>;
  if(edit)return <CatalogueScopePicker {...{entry,kind,setKind,draft,environment,role:identity.role}} onChange={setDraft} onDone={()=>setEdit(false)}/>;
  return <form onSubmit={submit} className="catalogue-flow"><fieldset disabled={command.busy}>
    <button type="button" className="catalogue-summary" disabled={uploadBusy} onClick={()=>setEdit(true)}>
      <span><small>CATALOGUE CONTENT</small><strong>{['category','brand','class'].filter(k=>k===(kind==='parent'?'category':kind)||draft[k].mode!=='all'||draft[k].excluded.length).map(k=>catalogueSelectionSummary(draft[k],k)).join(' · ')}{draft.parent&&' · '+draft.parent}</strong></span><b>Edit ›</b></button>
    <h2>Your business</h2><section>{field('company_name','Company name')}{field('company_desc','Description (optional)',true)}</section>
    <h2>Products per row</h2><Segments label="Products per row" value={form.grid_columns??3} options={[2,3,4].map(n=>[n,String(n)])} onChange={v=>update('grid_columns',v)}/>
    <h2>Pricing &amp; stock</h2><section><Segments label="Margin type" value={form.markupKind} options={[[ 'fixed','₹ Fixed amount'],['percentage','% Percentage']]} onChange={v=>update('markupKind',v)}/>
      {field('markup',form.markupKind==='fixed'?'Margin amount (₹)':'Margin percentage')}{toggle('display_stock','Show available stock')}</section>
    <h2>Details to include</h2><section>{toggle('bank_details','Bank details')}{form.bank_details&&<>{field('full_name','Account holder')}{field('account_no','Account number')}{field('ifsc','IFSC')}</>}
      {toggle('display_address','Company address')}{form.display_address&&<>{field('building_name','Building or address')}{field('area','Area')}</>}</section>
    <h2>Notes &amp; terms</h2><section>{field('remarks','Remarks (optional)',true)}{field('terms','Terms and conditions (optional)',true)}
      <TermsAttachmentField sdk={sdk} environment={environment} canWrite={canWrite&&!command.busy} value={attachment} onChange={setAttachment} onBusyChange={setUploadBusy}/></section>
    <h2>Delivery</h2><Segments label="Delivery" value={delivery} options={[[ 'download','Download PDF'],['email','Email a copy']]} onChange={setDelivery}/>
    {delivery==='email'&&<p>The catalogue will be sent to {identity.email||'your configured email address'}.</p>}
    <footer><Button type="submit" disabled={!canWrite||command.busy||uploadBusy}>{command.busy?'Requesting catalogue…':'Generate catalogue'}</Button></footer>
    {restored&&<div className="catalogue-summary"><span>Saved details restored</span><Button type="button" variant="ghost" onClick={async()=>{try{await forgetDetails(account);setForm(initialForm(identity));setRestored(false);setNotice('Saved details cleared.');}catch{setNotice('Could not clear saved details. Please retry.');}}}>Reset</Button></div>}
    {notice&&<p role="status">{notice}</p>}</fieldset></form>;
}
