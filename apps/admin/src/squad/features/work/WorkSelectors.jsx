import {CountSelect, useFilterCounts, choices, orderChoices} from '../../components/FilterCounts';
import { orderLabel } from '../../orderNumber.js';
import {useState} from 'react';
import {Input} from '@/components/ui/input';
import {Button} from '@/components/ui/button';
import {Field,Pagination,ResourceState} from '../../components';
import {useSquadQuery,useCursorPage} from '../../data/hooks';
import {ORDER_TYPES,ORDER_STATES} from '../orders/orderModel';

export const workSelectClass='h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const teamRoles=[[0,'Admin'],[1,'Sales Coordinator'],[2,'Production Coordinator'],[4,'Factory Manager'],[11,'Job Worker'],[12,'Team']];

export function TaskAssignees({sdk,value,onChange,labels=[]}){
 const [search,setSearch]=useState(''),[term,setTerm]=useState(''),[role,setRole]=useState('');
 const [known,setKnown]=useState(()=>Object.fromEntries(labels.map(p=>[p.id,p.name])));
 const page=useCursorPage(JSON.stringify([term,role]));
 const badges=useFilterCounts(choices('role',['',...teamRoles.map(([id])=>id)],'task_assignees',role=>({role:role===''?null:Number(role),query:term})));
 const query=useSquadQuery(['task-assignees',term,role,page.cursor],({sdk}) => sdk.taskAssignees({cursor:page.cursor,limit:25},{query:term||null,role:role===''?null:Number(role)}));
 function select(person,checked){if(checked){setKnown(previous=>({...previous,[person.id]:person.name}));onChange([...value,person.id]);}else onChange(value.filter(id=>id!==person.id));}
 return <div className="space-y-3"><div><p className="text-sm font-medium">Assign to your team</p><p className="mt-1 text-xs text-muted-foreground">{value.length} of 50 selected. Leave empty for a personal note.</p></div>
 <div className="flex flex-wrap gap-2"><Input className="min-w-40 flex-1" aria-label="Search task assignees" placeholder="Find a team member" value={search} maxLength={200} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setTerm(search.trim());}}}/><Button type="button" variant="outline" onClick={()=>setTerm(search.trim())}>Find team member</Button><CountSelect counts={badges} group="role" aria-label="Assignee role" className={`${workSelectClass} sm:max-w-52`} value={role} onChange={e=>setRole(e.target.value)}><option value="">All eligible roles</option>{teamRoles.map(([id,name])=><option key={id} value={id}>{name}</option>)}</CountSelect></div>
 {value.length>0&&<div className="flex flex-wrap gap-2" aria-label="Selected assignees">{value.map(id=><Button key={id} type="button" variant="secondary" size="sm" onClick={()=>onChange(value.filter(item=>item!==id))} aria-label={`Remove ${known[id]||`person ${id}`}`}>{known[id]||`Person #${id}`} ×</Button>)}</div>}
 {query.isLoading?<p role="status" className="rounded-md border bg-muted/20 p-3 text-sm text-muted-foreground">Loading your team…</p>:query.error?<ResourceState status="error" error={query.error} onRetry={query.refetch}/>:!query.data?.data?.length?<p className="rounded-md border bg-muted/20 p-3 text-sm text-muted-foreground">No eligible team members match these filters.</p>:<div className="max-h-52 space-y-2 overflow-auto rounded-md border p-3">{query.data.data.map(person=><label key={person.id} className="flex items-center gap-3 text-sm"><input type="checkbox" checked={value.includes(person.id)} disabled={!value.includes(person.id)&&value.length>=50} onChange={e=>select(person,e.target.checked)} className="size-4 accent-primary"/><span>{person.name||`Person #${person.id}`}<span className="ml-2 text-xs text-muted-foreground">{teamRoles.find(([id])=>id===person.role)?.[1]}</span></span></label>)}</div>}
 <Pagination page={page.page} hasNext={!!query.data?.next_cursor} onPrevious={page.previous} onNext={()=>page.next(query.data.next_cursor)} loading={query.isFetching}/></div>;
}

export function TaskOrderPicker({sdk,value,orderNumber,onChange}){
 const [open,setOpen]=useState(false),[search,setSearch]=useState(''),[term,setTerm]=useState(''),[type,setType]=useState(''),[state,setState]=useState('');
 const page=useCursorPage(JSON.stringify([term,type,state]));
 const badges=useFilterCounts(open?orderChoices({search:term||undefined,type:type===''?undefined:Number(type),state:state||undefined}):[]);
 const query=useSquadQuery(['task-order-options',term,type,state,page.cursor],({sdk}) => sdk.orders({...(term?{search:term}:{}),...(type!==''?{type:Number(type)}:{}),...(state?{state}:{})},{cursor:page.cursor,limit:25}),{enabled:open});
 return <div className="space-y-3"><Field label="Related order"><div className="flex flex-wrap items-center gap-2"><span className="flex-1 text-sm text-muted-foreground">{value?`Order ${orderNumber || "#"+value}`:'No related order'}</span><Button type="button" variant="outline" onClick={()=>setOpen(!open)}>{open?'Hide orders':value?'Change order':'Choose order'}</Button>{value&&<Button type="button" variant="ghost" onClick={()=>{onChange('');setOpen(false);}}>Remove order</Button>}</div></Field>
 {open&&<div className="space-y-3 rounded-lg border p-3"><div className="flex gap-2"><Input aria-label="Search related orders" placeholder="Order number or customer" value={search} maxLength={200} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setTerm(search.trim());}}}/><Button type="button" variant="outline" onClick={()=>setTerm(search.trim())}>Find order</Button></div><div className="grid gap-2 sm:grid-cols-2"><CountSelect counts={badges} group="type" aria-label="Related order type" className={workSelectClass} value={type} onChange={e=>setType(e.target.value)}><option value="">All order types</option>{Object.entries(ORDER_TYPES).map(([id,name])=><option key={id} value={id}>{name}</option>)}</CountSelect><CountSelect counts={badges} group="state" aria-label="Related order status" className={workSelectClass} value={state} onChange={e=>setState(e.target.value)}><option value="">All statuses</option>{ORDER_STATES.map(([id,name])=><option key={id} value={id}>{name}</option>)}</CountSelect></div>
 {query.isLoading?<p role="status" className="text-sm text-muted-foreground">Loading orders…</p>:query.error?<ResourceState status="error" error={query.error} onRetry={query.refetch}/>:!query.data?.data?.length?<p className="text-sm text-muted-foreground">No accessible orders match these filters.</p>:<ul className="max-h-56 divide-y overflow-auto rounded-md border">{query.data.data.map(order=><li key={order.id}><button type="button" className="flex w-full items-center justify-between gap-3 p-3 text-left text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={()=>{onChange(order.id,order.order_number);setOpen(false);}}><span>Order {orderLabel(order)}<span className="mt-1 block text-xs text-muted-foreground">{order.customer_name||''}</span></span><span className="text-xs text-muted-foreground">{order.status===1?'Completed':'Pending'}</span></button></li>)}</ul>}
 <Pagination page={page.page} hasNext={!!query.data?.next_cursor} onPrevious={page.previous} onNext={()=>page.next(query.data.next_cursor)} loading={query.isFetching}/></div>}</div>;
}
