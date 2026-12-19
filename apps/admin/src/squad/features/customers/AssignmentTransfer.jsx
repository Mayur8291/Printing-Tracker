import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {Download, History, Loader2, Upload} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {useSquad} from '../../data/hooks';
import {AssignmentFileError, MAX_FILE, MAX_ROWS, assignmentFile, csv, parseAssignmentCsv, saveCsv, summarize} from './assignmentCsv';

const when = value => new Date(value).toLocaleString('en-IN', {dateStyle:'medium',timeStyle:'short'});
const fmt = n => n.toLocaleString('en-IN');
const label = (n,word) => fmt(n)+' '+word+(n===1?'':word==='batch'?'es':'s');
const expired = date => !(Date.parse(date)>Date.now());
const titles = {
  download:'Download customer assignments',upload:'Upload customer assignments',edit:'Change coordinator IDs',
  history:'Transfer history',review:'Review assignments',confirm:'Confirm reassignment',applying:'Reassigning customers',
  unknown:'Check transfer status',completed:'Reassignment complete',conflict:'Transfer needs attention'
};
const reportColumns = ['row','customer_id','customer_name','current_sc_id','current_sc_name','new_sc_id','new_sc_name','pending','coverage','status','error'];

function Action({className='',...props}) {
  return <Button type="button" variant="outline" className={'h-auto min-h-10 min-w-0 whitespace-normal rounded-xl px-3 py-2 '+className} {...props}/>;
}

function Notice({children,error=false}) {
  return <p role={error?'alert':'status'} className={'break-words rounded-xl border p-3 text-sm '+(error?'border-destructive/30 bg-destructive/5 text-destructive':'bg-muted/50')}>{children}</p>;
}

export default function AssignmentTransfer({filters,total,selected,onChanged}) {
  const {identity,canWrite,scope,sdk}=useSquad();
  const [dialog,setDialog]=useState(null);
  const [lookup,setLookup]=useState(null);
  if (identity.role!==0 || !sdk.assignmentExport) return null;
  const open=page=>setDialog({page,filters,ids:Object.keys(selected),total});
  return <section className="space-y-2 rounded-2xl border bg-card p-4 text-card-foreground" aria-label="Bulk coordinator changes">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">Bulk reassignment</h2>
      <Action variant="ghost" disabled={!canWrite} onClick={()=>open('history')}><History/>Transfer history</Action>
    </div>
    <p className="text-sm text-muted-foreground">{canWrite?'Assign customers to one or more sales coordinators. Edit a CSV in Excel or make changes here.':'Changes are unavailable for this account right now.'}</p>
    <div className="flex flex-wrap gap-2">
      <Action disabled={!canWrite} onClick={()=>open('download')}><Download/>Download CSV</Action>
      <Action disabled={!canWrite} onClick={()=>open('upload')}><Upload/>Upload CSV</Action>
    </div>
    {dialog && canWrite && <TransferDialog key={scope} start={dialog} onChanged={onChanged} lookup={lookup} setLookup={setLookup} close={()=>setDialog(null)}/>}
  </section>;
}

function issue(error) {
  if (error instanceof AssignmentFileError) return error.message;
  if (error.code==='54000'||error.code==='REQUEST_TOO_LARGE') return 'This list is too large. Narrow the filters or use a smaller file.';
  if (error.kind==='validation'||error.kind==='not_found') return 'Check the file and coordinator IDs. For an expired export, download a fresh list.';
  if (error.kind==='conflict') return 'Assignments changed since the download. Export a fresh list and review your changes.';
  if (error.kind==='session'||error.kind==='forbidden') return 'Access has changed. Check your session before continuing.';
  return 'The request could not be completed. Check your connection and try again.';
}

function TransferDialog({start,close,onChanged,lookup,setLookup}) {
  const {sdk,scope,onAuthorizationError,writeState}=useSquad();
  const client=useQueryClient();
  const [page,setPage]=useState(start.page);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [snapshot,setSnapshot]=useState(null);
  const [file,setFile]=useState(null);
  const [expiryTick,setExpiryTick]=useState(0);
  const [draft,setDraft]=useState(null);
  const [result,setResult]=useState(null);
  const [history,setHistory]=useState(null);
  const [reason,setReason]=useState('');
  const people=lookup && !expired(lookup.expires_at)?lookup.people:[];
  const [pausing,setPausing]=useState(false);
  const live=useRef(false), active=useRef(null), pause=useRef(false), heading=useRef(null);
  // Re-render when the selected snapshot expires, including while a
  // confirmation dialog is open. The server checks freshness on every use.
  const deadline=result?.expires_at||snapshot?.expires_at||lookup?.expires_at;
  useEffect(()=>{
    const remaining=Date.parse(deadline)-Date.now();
    if (!(remaining>0)) return;
    const timer=setTimeout(()=>setExpiryTick(n=>n+1),remaining+5);
    return ()=>clearTimeout(timer);
  },[deadline,expiryTick]);
  const summary=useMemo(()=>result?summarize(result.rows):null,[result]);
  const inTest=writeState?.mode==='test';
  const allowed=()=>live.current && (!inTest || Date.parse(writeState.expires_at)>Date.now());
  // The dialog owns the loop. Closing it never launches another batch.
  useLayoutEffect(()=>{
    live.current=true;
    const leave=()=>{pause.current=true;};
    window.addEventListener('pagehide',leave);
    return ()=>{live.current=false;active.current=null;pause.current=true;window.removeEventListener('pagehide',leave)};
  },[]);
  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
    heading.current?.scrollIntoView({block:'nearest'});
  },[page]);
  useEffect(()=>{
    if(start.page==='history') loadHistory();
  },[]);
  function navigate(next) {setError('');setPage(next)}
  function dismiss(){live.current=false;active.current=null;pause.current=true;close()}
  async function run(message,fn) {
    if (active.current || !live.current) return;
    if (!allowed()){setError('Your session has ended. Sign in again.');return}
    if (navigator.onLine===false){setError('Reconnect and try again.');return}
    const token={};
    active.current=token;
    const current=()=>active.current===token && live.current;
    setError('');setBusy(message);
    try {await fn(current)}
    catch (e) {
      if (current()) {
        setError(issue(e));
        if (e.kind==='forbidden'||e.kind==='session') onAuthorizationError?.(e);
      }
    } finally {if(current()){active.current=null;setBusy('')}}
  }
  function loadHistory(){
    navigate('history');setHistory(null);
    run('Loading transfers…',async current=>{
      const list=await sdk.assignmentHistory();
      if (current()) setHistory(list);
    });
  }
  function showResult(value) {
    setResult(value);setReason(value.reason||'');
    navigate(['completed','conflict'].includes(value.state)?value.state:'review');
  }
  function inspect(id) {
    run('Checking current assignments…',async current=>{
      const fresh=await sdk.assignmentStatus(id);
      if (!current())return;
      if (fresh.id!==id) throw new Error('Wrong transfer');
      setDraft(null);showResult(fresh);
      if (fresh.rows.some(row=>row.status==='applied')) refresh();
    });
  }
  function refresh(){
    void client.invalidateQueries({queryKey:['squad',scope]});
    if(live.current) onChanged();
  }
  function download(selected) {
    const args={};
    if (selected) args.ids=start.ids;
    else {
      if (start.filters.coordinator_id) args.coordinator_id=start.filters.coordinator_id;
      if (start.filters.search) args.search=start.filters.search;
    }
    run('Preparing your CSV…',async current=>{
      const data=await sdk.assignmentExport(args);
      if (!current()) return;
      const blob=assignmentFile(data);
      const expected=selected?start.ids.length:start.total;
      if (selected) {
        const exported=new Set(data.rows.map(row=>row.customer_id));
        if (data.rows.length!==expected || start.ids.some(id=>!exported.has('C-'+id)))
          throw new AssignmentFileError('The checked customers have changed. Refresh the directory before downloading.');
      }
      setLookup({people:data.coordinators,expires_at:data.expires_at});
      setSnapshot({...data,blob,expected});
    });
  }
  function choose(candidate) {
    if (busy) return;
    setError('');setFile(null);
    if (!candidate) return;
    if (!/\.csv$/i.test(candidate.name)) {setError('Save your workbook as CSV UTF-8, then choose that file.');return}
    if (!candidate.size || candidate.size>MAX_FILE) {setError('Choose a non-empty CSV up to 10 MiB.');return}
    setFile(candidate);
  }
  function validate(upload) {
    run('Checking assignments…',async current=>{
      const input=upload?parseAssignmentCsv(await file.arrayBuffer()):{
        ref:draft.ref,rows:draft.rows.map(r=>({...r,new_sc_id:r.new_sc_id.trim()}))
      };
      if (!current()) return;
      if (!allowed()) throw new AssignmentFileError('Your session has ended. Sign in again.');
      const value=await sdk.assignmentReview(input);
      if (!current()) return;
      setDraft(input);showResult(value);
    });
  }
  function submit(){
    const message=reason.trim();
    if (expired(result.expires_at)){setError('Transfer expired. Download a fresh list and review your changes.');return}
    if (!ready || !message || [...message].length<3 || message.length>2000 || page!=='confirm') return;
    run('Applying changes…',async current=>{
      pause.current=false;setPausing(false);navigate('applying');setDraft(null);
      let value=result;
      try {
        while(current() && !pause.current && allowed() && value.next_batch!==null && !expired(value.expires_at)){
          const batch=value.next_batch;
          if (!Number.isInteger(batch)||batch<1||batch>value.batches) throw new Error('Invalid batch');
          const response=await sdk.assignmentApply({id:value.id,batch,reason:message});
          if (!current()) return;
          if (response.id!==value.id) throw new Error('Wrong transfer');
          if (['completed','conflict','invalid'].includes(response.state)) {
            showResult(response);
            return;
          }
          if (response.state!=='applying'||response.next_batch!==batch+1) throw new Error('Unexpected batch');
          value=response;
          setResult(value);
        }
        if(current())navigate('unknown');
      } catch (e) {
        if (current())navigate('unknown');
        if (e.kind==='session'||e.kind==='forbidden') throw e;
      } finally { refresh() }
    });
  }
  const ready=result && ['validated','applying'].includes(result.state) && !expired(result.expires_at)
    && result.next_batch!=null && summary.planned.length>0 && summary.errors.length===0;
  const count=summary?.planned.length;
  const paused=result?.state==='applying';
  const noChanges=page==='completed' && result.batches===0;
  const canEdit=(page==='review'||noChanges) && !!draft && !paused;
  const header=noChanges?'No changes found':page==='review' && paused?'Review remaining changes':titles[page];
  return <Dialog open onOpenChange={open=>{if(!open)dismiss()}}>
    <DialogContent className="max-h-[94dvh] w-[calc(100%-1.25rem)] max-w-3xl gap-4 overflow-y-auto rounded-2xl p-4 sm:rounded-2xl sm:p-6">
      <DialogHeader className="min-w-0 pr-7 text-left">
        <DialogTitle ref={heading} tabIndex={-1} className="text-xl outline-none">{header}</DialogTitle>
        <DialogDescription>{['download','upload','edit'].includes(page)?'Change SC · Existing customers only':page==='history'?'Open a transfer to review its status or resume remaining changes.':'Change SC · Transfer '+result?.id}</DialogDescription>
      </DialogHeader>
      {busy && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none"/>{busy}</p>}
      {error && <Notice error>{error}</Notice>}
      <fieldset disabled={!!busy && page!=='applying'} className="min-w-0 space-y-4 text-sm">
        {page==='download' && <DownloadPane start={start} snapshot={snapshot} download={download} reset={()=>setSnapshot(null)}
          edit={()=>{setDraft({ref:snapshot.ref,rows:snapshot.rows.map(r=>({...r,new_sc_id:''}))});navigate('edit')}}
          upload={()=>navigate('upload')}/>}
        {page==='upload' && <>
          <p>Use the original download from Change SC. Edit only <strong>new_sc_id</strong>. Blank or unchanged IDs keep the current coordinator. Omitted customers stay unchanged.</p>
          <Notice>This file uses the list from the download. Current page filters won’t limit the upload.</Notice>
          <label className="block rounded-xl border-2 border-dashed p-4"
            onDragOver={e=>e.preventDefault()} onDrop={e=>{
              e.preventDefault();
              if(e.dataTransfer.files.length===1)choose(e.dataTransfer.files[0]);
              else {choose(null);setError('Choose one CSV at a time.')}
            }}>
            <span className="mb-2 block font-semibold">Choose or drop a CSV file</span>
            <Input type="file" aria-label="Choose CSV" accept=".csv,text/csv" className="h-auto min-h-10 bg-background"
              onChange={e=>{choose(e.target.files?.[0]);e.target.value=''}}/>
            <span className="mt-2 block text-xs text-muted-foreground">CSV UTF-8 · up to 10 MiB · 20,000 customers</span>
          </label>
          {file && <p className="break-all">{file.name} · {Math.ceil(file.size/1024)} KiB <Action variant="link" onClick={()=>choose(null)}>Remove</Action></p>}
          {people.length>0 && <CoordinatorLookup people={people}/>}
          <div className="flex flex-wrap justify-between gap-2">
            <Action variant="ghost" onClick={()=>{setSnapshot(null);navigate('download')}}>Download a fresh list</Action>
            <Action variant="default" disabled={!file} onClick={()=>validate(true)}><Upload/>Upload and validate</Action>
          </div>
        </>}
        {page==='history' && <>
          {!busy && !history && <Action onClick={loadHistory}>Try again</Action>}
          {history && !history.length && <Notice>No transfers yet.</Notice>}
          {history?.map(item=><button type="button" key={item.id} className="block w-full rounded-xl border p-3 text-left hover:bg-muted"
            onClick={()=>inspect(item.id)}>
            <span className="flex flex-wrap justify-between gap-1"><strong>{when(item.created_at)}</strong><span className="capitalize">{item.state==='applying'?'In progress':item.state}</span></span>
            <span className="text-xs text-muted-foreground">{fmt(item.applied)} moved · {fmt(item.total)} rows · {item.id}</span>
          </button>)}
        </>}
        {page==='edit' && <EditRows draft={draft} setDraft={setDraft} people={people} validate={()=>validate(false)} back={()=>navigate(snapshot?'download':'upload')}/>}
        {['review','completed','conflict'].includes(page) && <>
          <Review result={result} summary={summary}/>
          <div className="flex flex-wrap justify-end gap-2">
            {canEdit && <Action onClick={()=>{setResult(null);navigate('edit')}}>Edit destinations</Action>}
            {canEdit && <Action onClick={()=>{setDraft(null);setResult(null);setFile(null);navigate('upload')}}>Replace file</Action>}
            {ready && <Action variant="default" onClick={()=>navigate('confirm')}>Review {label(count,'change')}</Action>}
            {!ready && <Action onClick={dismiss}>Back to Change SC</Action>}
          </div>
        </>}
        {page==='confirm' && <>
          {expired(result.expires_at) && <Notice error>Transfer expired. Download a fresh list and review your changes.</Notice>}
          <Impact summary={summary} result={result}/>
          <label className="block font-medium">Reason for change
            <textarea aria-label="Reason for change" required minLength={3} maxLength={2000} value={reason}
              onChange={e=>setReason(e.target.value)} readOnly={!!result.reason}
              className="mt-1 block w-full rounded-xl border bg-background p-3 text-sm font-normal" rows={2}/>
          </label>
          <p className="text-xs text-muted-foreground">Use 3 to 2,000 characters. Keep this tab open. Closing it pauses the transfer after the current batch. Applied batches stay in effect.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Action onClick={()=>navigate('review')}>Back to review</Action>
            <Action variant="default" disabled={!ready||[...reason.trim()].length<3} onClick={submit}>{paused?'Confirm and resume':'Reassign '+label(count,'customer')}</Action>
          </div>
        </>}
        {page==='applying' && <>
          <Notice>Batch {result.next_batch} of {result.batches} · {label(summary.applied.length,'customer')} moved. Keep this tab open.</Notice>
          <Action disabled={pausing} onClick={()=>{pause.current=true;setPausing(true)}}>{pausing?'Pausing after this batch…':'Pause after this batch'}</Action>
        </>}
        {page==='unknown' && <>
          <Notice>Transfer paused. The last batch may have completed. Check its status before continuing. You can also reopen it from Transfer history.</Notice>
          <Action variant="default" onClick={()=>inspect(result.id)}>Check status</Action>
        </>}
      </fieldset>
    </DialogContent>
  </Dialog>;
}

function DownloadPane({start,snapshot,download,reset,edit,upload}) {
  const known=start.total!=null && Number.isSafeInteger(Number(start.total));
  const n=Number(start.total), selected=start.ids.length;
  if (!snapshot) return <>
    <p>Download a customer list, edit <strong>new_sc_id</strong> in Excel, then upload the same CSV. You can also edit here after preparing the list.</p>
    <p className="break-words text-muted-foreground">{start.filters.coordinator_id?'Current coordinator · SC-'+start.filters.coordinator_id:'All coordinators'}{start.filters.search?' · Search “'+start.filters.search+'”':''}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {selected>0 && <Action onClick={()=>download(true)}><Download/>Prepare selected ({fmt(selected)})</Action>}
      <Action disabled={known && (n<1 || n>MAX_ROWS)} onClick={()=>download(false)}><Download/>Prepare all matches{known?' ('+fmt(n)+')':''}</Action>
    </div>
    {known && n>MAX_ROWS && <Notice error>More than 20,000 matches. Narrow the search or download selected customers.</Notice>}
    <p className="text-xs text-muted-foreground">Matching customers include every page for the active search and coordinator filter. Each list is valid for up to 3 days.</p>
  </>;
  const dated = new Date().toISOString().slice(0,10);
  const filename='scott-change-sc-'+dated+'-'+snapshot.ref.replace(/[^a-z0-9-]/ig,'').slice(0,14)+'.csv';
  return <>
    {snapshot.expected!=null && Number(snapshot.expected)!==snapshot.rows.length && <Notice error>The matching count changed from {snapshot.expected} to {snapshot.rows.length}. Verify the new count before downloading.</Notice>}
    {expired(snapshot.expires_at) && <Notice error>This file has expired. Choose a different list to refresh the download.</Notice>}
    <div>
      <h3 className="text-lg font-semibold">{label(snapshot.rows.length,'customer')} ready</h3>
      <p className="text-muted-foreground">Upload by {when(snapshot.expires_at)}.</p>
    </div>
    <p>Keep the headings. Edit only <strong>new_sc_id</strong>, for example SC-202. Leave a cell blank to keep the current coordinator. Save as CSV UTF-8.</p>
    <div className="flex flex-wrap gap-2">
      <Action variant="default" disabled={expired(snapshot.expires_at)} onClick={()=>saveCsv(snapshot.blob,filename)}><Download/>Download {label(snapshot.rows.length,'customer')}</Action>
      <Action onClick={edit} disabled={expired(snapshot.expires_at)}>Edit here</Action>
      <Action onClick={upload}><Upload/>Upload CSV</Action>
    </div>
    {!expired(snapshot.expires_at) && <CoordinatorLookup people={snapshot.coordinators}/>}
    <Action variant="ghost" onClick={reset}>Choose a different list</Action>
  </>;
}

function CoordinatorLookup({people}) {
  const [query,setQuery]=useState('');
  const [message,setMessage]=useState('');
  const rows=people.filter(row=>(row.sc_id+' '+row.sc_name).toLowerCase().includes(query.trim().toLowerCase()));
  async function copy(id) {
    try {await navigator.clipboard.writeText(id);setMessage(id+' copied.')}
    catch {setMessage('Select the ID and copy it manually.')}
  }
  return <details className="rounded-xl border p-3">
    <summary className="cursor-pointer font-medium">Find coordinator IDs ({people.length})</summary>
    <div className="mt-3 space-y-2">
      <Input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Find by name or ID" placeholder="Find by name or ID"/>
      <div className="max-h-44 divide-y overflow-auto">
        {rows.map(person=><div key={person.sc_id} className="flex flex-wrap items-center justify-between gap-1">
          <div className="break-words">{person.sc_name} · <strong>{person.sc_id}</strong></div>
          <Action variant="link" onClick={()=>copy(person.sc_id)} aria-label={'Copy '+person.sc_id}>Copy ID</Action>
        </div>)}
        {!rows.length && <p>No matching coordinators.</p>}
      </div>
      <p role="status" className="text-muted-foreground">{message}</p>
      <Action disabled={!rows.length} onClick={()=>saveCsv(csv(rows,['sc_id','sc_name']),'scott-coordinators.csv')}><Download/>Download coordinator list ({rows.length})</Action>
    </div>
  </details>;
}

const pageSize=20;
function Pager({page,setPage,length}){
  if(length<=pageSize)return null;
  return <div className="flex flex-wrap items-center justify-between gap-1">
    <Action disabled={!page} onClick={()=>setPage(page-1)}>Previous</Action>
    <small>{fmt(page*pageSize+1)}–{fmt(Math.min((page+1)*pageSize,length))} of {fmt(length)}</small>
    <Action disabled={(page+1)*pageSize>=length} onClick={()=>setPage(page+1)}>Next</Action>
  </div>;
}

function EditRows({draft,setDraft,people,back,validate}){
  const [page,setPage]=useState(0);
  const [search,setSearch]=useState('');
  const filtered=useMemo(()=>draft.rows.map((r,index)=>({r,index})).filter(({r})=>
    (r.customer_id+' '+r.customer_name).toLowerCase().includes(search.trim().toLowerCase())),[draft,search]);
  const changed=draft.rows.filter(r=>r.new_sc_id.trim() && r.new_sc_id.trim()!==r.current_sc_id).length;
  function update(index,value){
    const rows=draft.rows.slice();
    rows[index]={...rows[index],new_sc_id:value};
    setDraft({...draft,rows});
  }
  return <>
    <p>Enter a coordinator ID like SC-202. Blank keeps the current assignment. Changing the search does not discard edits.</p>
    {people.length>0 && <>
      <CoordinatorLookup people={people}/>
      <datalist id="change-sc-options">{people.map(p=><option key={p.sc_id} value={p.sc_id}>{p.sc_name}</option>)}</datalist>
    </>}
    <Input type="search" aria-label="Search customers in this file" placeholder="Search by customer or ID" value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}}/>
    <div className="divide-y">
      {filtered.slice(page*pageSize,(page+1)*pageSize).map(({r,index})=><div key={r.customer_id} className="grid min-w-0 gap-2 py-3 sm:grid-cols-[1fr_11rem] sm:items-center">
        <div className="min-w-0 break-words"><strong>{r.customer_name}</strong> · {r.customer_id}
          <p className="text-xs text-muted-foreground">{r.current_sc_id?r.current_sc_name+' · '+r.current_sc_id:'Unassigned'}</p>
        </div>
        <Input placeholder="Keep current" list="change-sc-options" aria-label={'New coordinator for '+r.customer_id} value={r.new_sc_id} maxLength={24} onChange={e=>update(index,e.target.value)}/>
      </div>)}
      {!filtered.length && <p>No matching customers.</p>}
    </div>
    <Pager page={page} setPage={setPage} length={filtered.length}/>
    <div className="flex flex-wrap justify-between gap-2">
      <Action onClick={back}>Cancel edits</Action>
      <Action variant="default" onClick={validate}>Validate changes ({fmt(changed)})</Action>
    </div>
  </>;
}

function Review({result,summary}){
  const {errors,planned,applied,unchanged}=summary;
  const [page,setPage]=useState(0);
  const [filter,setFilter]=useState(errors.length?'Errors':planned.length?'Changes':applied.length?'Applied':'All');
  const sets={Changes:planned,Applied:applied,Unchanged:unchanged,Errors:errors,All:result.rows};
  const rows=sets[filter];
  const report=(data,name)=>saveCsv(csv(data,reportColumns),'scott-change-sc-'+name+'.csv');
  const completed=result.state==='completed';
  const conflict=result.state==='conflict';
  const remaining=result.rows.filter(r=>r.status!=='applied'&&r.status!=='unchanged');
  return <>
    {completed && result.batches===0?<Notice>Every customer will keep their current coordinator.</Notice>
      :completed?<Notice>{label(applied.length,'customer')} reassigned. {fmt(unchanged.length)} unchanged. {fmt(applied.reduce((n,r)=>n+r.pending,0))} eligible pending orders moved. Coverage orders and completed history stayed unchanged.</Notice>
      :conflict?<Notice error>Assignments changed. {fmt(applied.length)} moved, {fmt(remaining.length)} still need review. Use the remaining report to edit a fresh download.</Notice>
      :expired(result.expires_at)?<Notice error>This transfer expired. Download a fresh list and review any remaining changes.</Notice>
      :errors.length?<Notice error>Fix {label(errors.length,'row')} before applying. Check the row details or download the errors report. No assignments changed.</Notice>
      :!planned.length?<Notice>No changes found. Every customer will keep their current coordinator.</Notice>
      :<Notice>{label(planned.length,'customer')} to change. {applied.length?fmt(applied.length)+' already moved.':'No changes have been applied yet.'}</Notice>}
    <p className="text-xs text-muted-foreground">{fmt(result.rows.length)} rows reviewed · {fmt(result.omitted||0)} omitted
      {!completed && ' · Valid until '+when(result.expires_at)}</p>
    {result.reason && <p className="break-words text-sm">Reason · {result.reason}</p>}
    <div className="flex flex-wrap gap-2">
      {Object.entries(sets).map(([key,items])=>items.length>0 &&
       <Action key={key} variant={filter===key?'default':'outline'} aria-pressed={filter===key} onClick={()=>{setPage(0);setFilter(key)}}>{key} ({fmt(items.length)})</Action>)}
    </div>
    <ol className="divide-y">
      {rows.slice(page*pageSize,(page+1)*pageSize).map(r=><li key={r.row} className="space-y-1 break-words py-3">
        <div className="flex flex-wrap justify-between gap-1"><strong>{r.customer_name} · {r.customer_id}</strong><small className="capitalize">Row {r.row} · {r.status}</small></div>
        <div>{r.current_sc_id?r.current_sc_name+' · '+r.current_sc_id:'Unassigned'} → {r.new_sc_id?[r.new_sc_name,r.new_sc_id].filter(Boolean).join(' · '):'Keep current'}</div>
        {r.error?<p className="text-destructive">{r.error}</p>:r.status!=='unchanged'&&<small className="text-muted-foreground">{label(r.pending,'eligible pending order')} · {label(r.coverage,'coverage order')} unchanged</small>}
      </li>)}
    </ol>
    <Pager page={page} setPage={setPage} length={rows.length}/>
    <div className="flex flex-wrap gap-2">
      {errors.length>0 && <Action onClick={()=>report(errors,'errors')}><Download/>Download errors CSV</Action>}
      {remaining.length>0 && (conflict||applied.length>0) && <Action onClick={()=>report(remaining,'remaining')}><Download/>Download remaining</Action>}
      <Action onClick={()=>report(result.rows,'results')}><Download/>Download results</Action>
    </div>
    <p className="text-xs text-muted-foreground">Reports are for reference. Upload changes using the original customer assignments CSV.</p>
  </>;
}

function Impact({result,summary}){
  const {destinations,planned}=summary;
  return <>
    <h3 className="text-lg font-semibold">Move {label(planned.length,'customer')}?</h3>
    <div className="divide-y">
      {destinations.map(d=><div key={d.id} className="flex flex-wrap justify-between gap-2 py-2">
        <strong>{d.name} · {d.id}</strong>
        <span>{label(d.customers,'customer')} · {label(d.pending,'pending order')}</span>
      </div>)}
    </div>
    <Notice>{label(planned.reduce((n,r)=>n+r.pending,0),'eligible pending order')} to move. {label(planned.reduce((n,r)=>n+r.coverage,0),'coverage order')} unchanged. Completed history stays with the original coordinator. {label(result.batches-result.next_batch+1,'batch')} remaining.</Notice>
  </>;
}
