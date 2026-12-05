import {useEffect,useRef} from 'react';
import {Check, Shirt} from 'lucide-react';
import {cardPrices,stockLabel} from './readyMadeSelection';

export default function ReadyMadeCard({row,src,role,checked,selecting,onToggle,onOpen}) {
  const timer=useRef(null), start=useRef(null), held=useRef(false);
  const stop=()=>{clearTimeout(timer.current);start.current=null;};
  useEffect(()=>stop,[row.id,row.brandId,row.categoryId]);
  const price=cardPrices(row);
  return <article className="rm-product" data-selected={checked}>
    <button className="rm-product-body" type="button" aria-label={`${selecting?'Toggle':'Open'} ${row.name}`}
      onPointerDown={e=>{
        stop();held.current=false;
        if(e.button!==0||!e.isPrimary)return;
        start.current=[e.clientX,e.clientY];
        timer.current=setTimeout(()=>{held.current=true;onToggle(row);},500);
      }}
      onPointerMove={e=>{if(start.current && Math.hypot(e.clientX-start.current[0],e.clientY-start.current[1])>9){held.current=true;stop();}}}
      onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={stop}
      onContextMenu={e=>{if(held.current||start.current)e.preventDefault();}}
      onClick={e=>{if(e.detail && held.current){held.current=false;return;}selecting?onToggle(row):onOpen(row);}}>
      <span className="rm-photo">{src?<img alt="" draggable="false" loading="lazy" src={src}/>:<Shirt aria-hidden="true"/>}</span>
      <span className="rm-stock">{stockLabel(row.availability,role)}</span>
      <span className="rm-facts"><strong>{row.name}</strong><span>{price.dn}</span><span>{price.mrp}</span><span>{row.color_name}</span></span>
    </button>
    <button className="rm-check" type="button" aria-label={`Select ${row.name}`} aria-pressed={checked} onClick={()=>onToggle(row)}>{checked&&<Check size={16}/>}</button>
  </article>;
}
