import React from 'react';

const normalize = value => value.toLowerCase().replace(/[\s.,()+/_-]/gu,'');
export function markOrder(label,query='') {
  if (!query || !label) return label;
  const text = normalize(label);
  let term = normalize(query);
  if (!term || term.length < 2 && text !== 's'+term) return label;
  if (/^so[0-9]{1,8}$/.test(term) && text === 'so'+term.slice(2).padStart(8,'0')) term=term.slice(2);
  const offsets=[];
  for (let i=0;i<label.length;i++) if(normalize(label[i])) offsets.push(i);
  const pieces=[];
  let start=0;
  for (let pos=text.indexOf(term);pos>=0;pos=text.indexOf(term,pos+term.length)) {
    const end=offsets[pos+term.length-1]+1;
    pieces.push(label.slice(start,offsets[pos]),<mark className="rounded-sm bg-amber-200 text-slate-950" key={pos}>{label.slice(offsets[pos],end)}</mark>);
    start=end;
  }
  return pieces.length ? [...pieces,label.slice(start)] : label;
}

export function MatchDetails({order,query}) {
  if (!query || !Array.isArray(order.search_matches)) return null;
  const visible=[order.customer_name,order.customer_company_name,order.dealer_name,order.dealer_company_name];
  return order.search_matches.map(({kind,value})=>visible.includes(value)?null:
    <span className="block text-xs" key={kind+value}>{kind.endsWith('_phone')?'Phone contains':kind==='reference'?'Reference':'Contact'} · {markOrder(value,query)}</span>);
}
