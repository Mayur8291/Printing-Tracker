import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Share2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {MediaViewer,useMediaGrants} from '../../components/Media';
import {referenceKey} from '../../components/mediaModel';
import {useSquad} from '../../data/hooks';
import {Panel} from '../orders/CommerceUI';
import {Dialog,DialogContent,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {safeMediaUrl} from '../../components/mediaModel';
import {getEnvironmentConfig} from '../../../runtimeEnv';
import ProductShareDialog from './ProductShareDialog';

/** One authorized gallery for every ready-made persona. Native Open provides
 * browser zoom; share prepares the selected image, never a persistent signed URL. */
export default function ProductGallery({product,scott}) {
  const {sdk,environment}=useSquad();
  const [selected,setSelected]=useState(0),[sharing,setSharing]=useState(false);
  const images=(product.images??[]).filter(reference=>reference?.resource).slice(0,5),entries=[...images.map((reference,index)=>({reference,label:`Image ${index+1}`,image:true})),...(product.video?.resource?[{reference:product.video,label:'Product video',image:false}]:[])];
  const signature=JSON.stringify(entries.map(entry=>referenceKey(entry.reference)));
  useEffect(()=>{setSelected(0);setSharing(false);},[product.id,signature,environment]);
  const grants=useMediaGrants(entries.map(entry=>entry.reference));
  const entry=entries[Math.min(selected,entries.length-1)],grant=grants.data?.find(item=>referenceKey(item)===referenceKey(entry?.reference));
  const [enlarged,setEnlarged]=useState(false),[zoom,setZoom]=useState(false),touch=useRef(null);
  const preview=entry?.image&&grant?.status==='ready'?safeMediaUrl(grant.url,getEnvironmentConfig(environment).url):null;
  const swipe={
    onTouchStart:e=>{touch.current=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},
    onTouchCancel:()=>{touch.current=null;},
    onTouchEnd:e=>{const start=touch.current;touch.current=null;if(!start||zoom||!e.changedTouches.length)return;
      const dx=e.changedTouches[0].clientX-start[0],dy=e.changedTouches[0].clientY-start[1];
      if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)setSelected(i=>Math.max(0,Math.min(entries.length-1,i+(dx<0?1:-1))));
    }
  };
  const lightbox=preview&&<><Button variant="outline" onClick={()=>{setZoom(false);setEnlarged(true);}}>Enlarge photo</Button>
    {enlarged&&<Dialog open onOpenChange={setEnlarged}><DialogContent className="squad-dialog rm-lightbox" onKeyDown={e=>{
      if(e.key==='ArrowLeft'&&selected>0&&entries[selected-1].image)setSelected(selected-1);
      if(e.key==='ArrowRight'&&entries[selected+1]?.image)setSelected(selected+1);
    }}><DialogHeader><DialogTitle>{product.name} · {entry.label}</DialogTitle></DialogHeader>
      <div className="rm-lightbox-image"><img src={preview} alt={product.name} style={{maxWidth:zoom?'none':'100%',maxHeight:zoom?'none':'65dvh'}}/></div>
      <div><Button variant="outline" disabled={!entries[selected-1]?.image} onClick={()=>setSelected(selected-1)}>Previous photo</Button>
      <Button variant="outline" onClick={()=>setZoom(!zoom)}>{zoom?'Fit photo':'Zoom in'}</Button>
      <Button variant="outline" disabled={!entries[selected+1]?.image} onClick={()=>setSelected(selected+1)}>Next photo</Button></div>
    </DialogContent></Dialog>}</>;
  if(!entries.length)return null;
  if(scott)return <section className="sc1-gallery" aria-label="Product images">
    <div className="sc1-gallery-stage" {...swipe}><MediaViewer key={referenceKey(entry?.reference)} reference={entry?.reference} grant={grant} loading={grants.isLoading} label={`${product.name} · ${entry?.label}`}/></div>
    {entries.length>1&&<div className="sc1-gallery-controls" role="group" aria-label="Choose product image"><Button type="button" size="icon" variant="outline" disabled={selected===0} aria-label="Previous product image" onClick={()=>setSelected(index=>Math.max(0,index-1))}><ChevronLeft className="size-4"/></Button><div className="sc1-gallery-rail">{entries.map((item,index)=><button key={referenceKey(item.reference)} type="button" aria-pressed={index===selected} onClick={()=>setSelected(index)}>{item.label}</button>)}</div><Button type="button" size="icon" variant="outline" disabled={selected>=entries.length-1} aria-label="Next product image" onClick={()=>setSelected(index=>Math.min(entries.length-1,index+1))}><ChevronRight className="size-4"/></Button></div>}
    {lightbox}
    {entry?.image&&<Button type="button" variant="outline" className="w-full" disabled={grant?.status!=='ready'} onClick={()=>setSharing(true)}><Share2 className="size-4"/>Share image</Button>}
    {sharing&&entry?.image&&<ProductShareDialog sdk={sdk} environment={environment} products={[{...product,name:`${product.name} · ${entry.label}`,images:[entry.reference]}]} onClose={()=>setSharing(false)}/>}
  </section>;
  return <Panel title="Product images" description="View available images and video. Open an image for a larger view." actions={entry?.image&&<Button type="button" size="sm" variant="outline" disabled={grant?.status!=='ready'} onClick={()=>setSharing(true)}><Share2 className="size-4"/>Share image</Button>}><div className="space-y-4 p-5"><div className="mx-auto max-w-xl" {...swipe}><MediaViewer key={referenceKey(entry?.reference)} reference={entry?.reference} grant={grant} loading={grants.isLoading} label={`${product.name} · ${entry?.label}`}/></div>{lightbox}{entries.length>1&&<div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Choose product image"><Button type="button" size="icon" variant="outline" disabled={selected===0} aria-label="Previous product image" onClick={()=>setSelected(index=>Math.max(0,index-1))}><ChevronLeft className="size-4"/></Button>{entries.map((item,index)=><Button key={referenceKey(item.reference)} type="button" size="sm" variant={index===selected?'default':'outline'} aria-pressed={index===selected} onClick={()=>setSelected(index)}>{item.label}</Button>)}<Button type="button" size="icon" variant="outline" disabled={selected>=entries.length-1} aria-label="Next product image" onClick={()=>setSelected(index=>Math.min(entries.length-1,index+1))}><ChevronRight className="size-4"/></Button></div>}</div>{sharing&&entry?.image&&<ProductShareDialog sdk={sdk} environment={environment} products={[{...product,name:`${product.name} · ${entry.label}`,images:[entry.reference]}]} onClose={()=>setSharing(false)}/>}</Panel>;
}
