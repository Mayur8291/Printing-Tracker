import {markOrder, MatchDetails} from '../../orderMatch';
import {useFilterCounts, orderChoices} from '../../components/FilterCounts';
import { orderLabel } from '../../orderNumber.js';
import {orderPartySummary,ORDER_SEARCH_PLACEHOLDER} from "../orders/orderParties";
import React,{useState} from 'react';
import {Input} from '@/components/ui/input';
import {Button} from '@/components/ui/button';
import {useSquadQuery} from '../../data/hooks';
import {Sc1OrderList} from '../orders/Sc1Orders';
import {Panel,DataTable,Pager,QueryState,SelectField} from '../orders/CommerceUI';
export default function CustomerOrders({person,environment,identity,onNavigate,path,search,scott}){
  const params=new URLSearchParams(search);
  const term=params.get('order_q')??'',state=params.get('order_state')??'pending',type=params.get('order_type')??'';
  const [searchText,setSearchText]=useState(term);
  let stack=[null];try{const pages=JSON.parse(params.get('order_pages'));if(Array.isArray(pages)&&pages[0]===null&&pages.length<=100&&pages.slice(1).every(p=>typeof p==='string'&&p.length<=4096))stack=pages;}catch{}
  function update(values){const next=new URLSearchParams(params);next.delete('order_pages');for(const [key,value] of Object.entries(values))next.set(key,value);onNavigate(`${path}?${next}`);}
  const setStack=pages=>update({order_pages:JSON.stringify(pages)});
  const filters={customer_id:person.id,...(term?{search:term}:{}),...(state?{state}:{}),...(type!==''?{type:Number(type)}:{})};
  const badges=useFilterCounts(orderChoices(filters));
  const query=useSquadQuery(['customer-orders',environment,identity.id,filters,stack.at(-1)],({sdk})=>sdk.orders(filters,{cursor:stack.at(-1),limit:10}));
  const rows=query.data?.data??[];
  return <Panel title={person.role===10?'Distributor’s own orders':'Customer orders'} actions={<>{identity.capabilities?.place_orders&&<Button onClick={()=>onNavigate(`/squad/catalogue?customer_id=${person.id}`)}>Create order</Button>}<Button variant="outline" onClick={()=>onNavigate(`/squad/orders?customer_id=${person.id}`)}>Open order workspace</Button></>}><div className="flex flex-wrap gap-3 p-4"><form className={scott?'flex w-full gap-2':'flex gap-2'} onSubmit={e=>{e.preventDefault();update({order_q:searchText.trim()});}}><Input className={scott?'min-w-0 flex-1':undefined} aria-label="Search customer orders" placeholder={ORDER_SEARCH_PLACEHOLDER} maxLength={100} value={searchText} onChange={e=>setSearchText(e.target.value)}/><Button variant="outline">Search orders</Button></form><SelectField counts={badges} group="state" label="Order status" value={state} onChange={e=>{update({order_state:e.target.value});}}><option value="pending">Pending</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="overdue">Overdue</option><option value="">All</option></SelectField><SelectField counts={badges} group="type" label="Order type" value={type} onChange={e=>{update({order_type:e.target.value});}}><option value="">All types</option><option value="0">Ready-made</option><option value="1">Custom</option><option value="2">Mixed</option></SelectField></div><QueryState query={query} empty={!rows.length} title="No matching orders" description="Change the filters to see other orders.">{scott?<Sc1OrderList query={term} rows={rows} onOpen={r=>onNavigate(`/squad/orders/${r.id}?returnTo=${encodeURIComponent(`${path}${search??''}`)}`)}/>:<DataTable rows={rows} columns={[{key:'id',label:'Order',render:r=><button className="font-medium" onClick={()=>onNavigate(`/squad/orders/${r.id}?returnTo=${encodeURIComponent(`${path}${search??''}`)}`)}>{markOrder(orderLabel(r),term)}</button>},{key:'parties',label:'Customer / dealer',render:r=><>{markOrder(orderPartySummary(r),term)}<MatchDetails order={r} query={term}/></>},{key:'total_quantity',label:'Units'},{key:'due_on',label:'Due date',render:r=>r.due_on?new Date(r.due_on).toLocaleDateString('en-IN'):'—'},{key:'open',label:'',render:r=><Button variant="ghost" onClick={()=>onNavigate(`/squad/orders/${r.id}?returnTo=${encodeURIComponent(`${path}${search??''}`)}`)}>View order</Button>}]}/>}</QueryState><Pager stack={stack} setStack={setStack} next={query.data?.next_cursor} fetching={query.isFetching} count={rows.length}/></Panel>;
}
