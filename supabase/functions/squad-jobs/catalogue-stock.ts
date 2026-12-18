type Variant=Record<string,unknown>;
export function stockQuantity(variant:Variant,day:'one_day'|'three_day',capturedAt:string):number|null{
 const stock=variant.stock as Record<string,unknown>|null;
 if(!stock||!['ready','partial'].includes(String(stock.status)))return null;
 const time=Date.parse(String(stock.as_of)),capture=Date.parse(capturedAt),value=stock[day];
 return Number.isFinite(time)&&time<=capture&&(stock.status==='partial'||capture-time<=300000)&&typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;
}
export function stockTotal(variants:Variant[],day:'one_day'|'three_day',capturedAt:string):number|null{
 if(!variants.length)return null;let total=0;
 for(const v of variants){const value=stockQuantity(v,day,capturedAt);if(value===null)return null;total+=value;if(!Number.isSafeInteger(total))return null}return total;
}

export function combinedStock(variant:Variant,capturedAt:string):number|null{
 const one=stockQuantity(variant,'one_day',capturedAt),three=stockQuantity(variant,'three_day',capturedAt);
 return one===null||three===null||!Number.isSafeInteger(one+three)?null:one+three;
}
export function combinedStockTotal(variants:Variant[],capturedAt:string):number|null{
 if(!variants.length)return null;let total=0;for(const variant of variants){const value=combinedStock(variant,capturedAt);if(value===null||!Number.isSafeInteger(total+value))return null;total+=value;}return total;
}
/** Integer minor units avoid floating point percentage drift. */
export function discountPercent(price:unknown,mrp:unknown):string{
 const minor=(v:unknown)=>{const s=String(v??'');if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;const [a,b='']=s.split('.');return BigInt(a)*100n+BigInt(b.padEnd(2,'0'));};
 const p=minor(price),m=minor(mrp);if(p===null||m===null||m<=0n||p>m)return '—';return String(((m-p)*100n+m/2n)/m)+'%';
}

export function catalogueSellingPrice(price:unknown,markup:Record<string,unknown>):string|null{
 const minor=(v:unknown)=>{const s=String(v??'');if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;const [a,b='']=s.split('.');return BigInt(a)*100n+BigInt(b.padEnd(2,'0'));};
 const base=minor(price),value=minor(markup.value??0);if(base===null||value===null)return null;
 const result=markup.kind==='fixed'?base+value:(base*(10000n+value)+5000n)/10000n;
 return String(result/100n)+'.'+String(result%100n).padStart(2,'0');
}
