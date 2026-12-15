import {Children, cloneElement, isValidElement, useEffect, useState} from 'react';
import {useSquadQuery} from '../data/hooks';

export function choices(group, ids, source, build) {
  return ids.map(id => ({key:group+'.'+id,source,args:build(id)}));
}
export function peopleArgs({role, search, order_activity, ...filters}) {
  return {role,search,filters};
}
export function orderChoices(filters, states=['','pending','completed','cancelled','critical','overdue']) {
  return [
    ...choices('state',states,'orders',state=>({filters:{...filters,state:state||undefined}})),
    ...choices('type',['',0,1,2],'orders',type=>({filters:{...filters,type:type===''?undefined:type}}))
  ];
}
export function useFilterCounts(queries) {
  const key=JSON.stringify(queries);
  const [ready,setReady]=useState(null);
  useEffect(()=>{
    const timer=setTimeout(()=>setReady(key),220);
    return ()=>clearTimeout(timer);
  },[key]);
  const query=useSquadQuery(['filter-counts',key],async({sdk,signal})=>{
    try { return await sdk.filterCounts(queries); }
    catch(error) {
      // Optional badges never interrupt a list when a facet is unavailable.
      if(signal.aborted||error.kind==='session')throw error;
      return {};
    }
  },{enabled:queries.length>0&&key===ready,refetchInterval:60000,gcTime:30000});
  return query.data??{};
}
function format(value) {
  return value!=null&&/^\d+$/.test(String(value))?BigInt(value).toLocaleString('en-IN'):'';
}
export function CountBadge({value}) {
  const text=format(value);
  return text?<b aria-label={text+' results'} style={{background:'#B42318',color:'white',display:'inline-block',
    marginInlineStart:6,padding:'2px 6px',borderRadius:16,fontSize:12,lineHeight:'17px',fontWeight:700,
    minWidth:21,whiteSpace:'nowrap',textAlign:'center',fontVariantNumeric:'tabular-nums',verticalAlign:'middle'}}>{text}</b>:null;
}
export function countedOptions(options,counts,group) {
  return options.map(option=>({...option,label:<>{option.label}<CountBadge value={counts?.[group+'.'+option.value]}/></>}));
}
// Native select popups support text only. Keep native keyboard and form behaviour.
export function CountSelect({counts,group,children,...props}) {
  const [selected,setSelected]=useState(props.defaultValue??'');
  const [open,setOpen]=useState(false);
  if(!counts)return <select {...props}>{children}</select>;
  const value=props.value??selected;
  const count=counts[group+'.'+value];
  return <span style={{position:'relative',display:'inline-flex',alignItems:'center',minWidth:0}}>
    <select {...props} style={{...props.style,...(count!=null&&!open?{paddingRight:(format(count).length+7)+'ch'}:{})}}
      onChange={e=>{setSelected(e.currentTarget.value);props.onChange?.(e)}}
      onFocus={()=>setOpen(true)} onBlur={()=>setOpen(false)}>
      {Children.map(children,child=>{
        if(!isValidElement(child)||child.type!=='option')return child;
        const text=format(counts[group+'.'+child.props.value]);
        return open&&text?cloneElement(child,{},child.props.children+' ('+text+')'):child;
      })}
    </select>
    {!open&&<span style={{position:'absolute',right:20,pointerEvents:'none'}}><CountBadge value={count}/></span>}
  </span>;
}
