// Vendor files from @cf-wasm/photon 0.4.1 (Apache-2.0, see vendor/LICENSE.md).
// npm sha512-1nLX/ZkSkyNNZNsnrZ0OssExejBCtaoiD39HAXz/UJQLLXy5qYB5EZm/0MFh0VPf0NeSDUTUoyvdn3pjn/RSOA==
import init,{PhotonImage,resize,SamplingFilter} from './vendor/photon_rs.js';
import wasm from './vendor/photon_rs_bg.wasm.inline.js';
import {DocumentError} from '../squad-jobs/documents-render.ts';
function dimensions(b:Uint8Array,png:boolean){
 const v=new DataView(b.buffer,b.byteOffset,b.length);
 if(b.length>=24&&png&&v.getUint32(0)===0x89504e47&&v.getUint32(4)===0x0d0a1a0a&&v.getUint32(12)===0x49484452)
  return [v.getUint32(16),v.getUint32(20)];
 if(!png&&b[0]===255&&b[1]===216){
  let i=2;
  while(i+9<b.length&&b[i]===255){
   if(b[i+1]===255){i++;continue}
   const size=v.getUint16(i+2),marker=b[i+1];
   if(size<2||i+size+2>b.length)break;
   if([192,193,194].includes(marker)&&size>=8)return [v.getUint16(i+7),v.getUint16(i+5)];
   i+=2+size;
  }
 }
 throw new DocumentError("UNSUPPORTED_MEDIA","IMAGE_DECODE");
}
export async function thumb(b:Uint8Array,png:boolean,totalRows=2000){
 const [w,h]=dimensions(b,png);
 if(!w||!h||w*h>(png?2000000:8000000)||Math.max(w,h)>8192)throw new DocumentError("RENDER_LIMIT");
 // Cache-ready JPEGs embed directly. Leave headroom for page streams, fonts,
 // and terms under the multipart merge limit. Keep the existing fallback for
 // large or newly uploaded images and reject malformed dimensions above.
 const jpegBudget=Math.max(24000,Math.min(65536,Math.floor(40*1024*1024/Math.max(1,totalRows))));
 if(!png&&b.length<=jpegBudget)return b;
 await init({module_or_path:wasm});
 let image,small,opaque;
 try{
  image=PhotonImage.new_from_byteslice(b);
  if(image.get_width()!==w||image.get_height()!==h)throw new DocumentError("UNSUPPORTED_MEDIA");
  // Preserve aspect ratio. Fit the compact product cards at print resolution.
  let side=400;
  for(let tries=0;tries<3;tries++){
   const scale=Math.min(1,side/Math.max(w,h)),x=Math.max(1,Math.round(w*scale)),y=Math.max(1,Math.round(h*scale));
   small=resize(image,x,y,SamplingFilter.Triangle);
   if(png){
    const pixels=small.get_raw_pixels();
    for(let k=0;k<pixels.length;k+=4){
     const a=pixels[k+3];
     if(a!==255){
      for(let c=0;c<3;c++)pixels[k+c]=Math.round((pixels[k+c]*a+255*(255-a))/255);
      pixels[k+3]=255;
     }
    }
    opaque=new PhotonImage(pixels,x,y);
   }
   const out=(opaque??small).get_bytes_jpeg(tries===0?82:74);
   if(out.length<=44000)return out;
   opaque?.free();opaque=undefined;small.free();small=undefined;side=Math.floor(side*.7);
  }
  throw new DocumentError("RENDER_LIMIT");
 }finally{opaque?.free();small?.free();image?.free()}
}
