export type CataloguePresentationDraft={grid_columns?:2|3|4;company_name:string;company_desc:string;markupKind:'percentage'|'fixed';markup:string;display_stock:boolean;bank_details:boolean;full_name:string;account_no:string;ifsc:string;display_address:boolean;building_name:string;area:string;remarks:string;terms:string};
export type PresentationErrors=Partial<Record<keyof CataloguePresentationDraft,string>>;
/** Empty fallback; the account-scoped preferences owner restores successful catalogue details. */
export function emptyCataloguePresentation():CataloguePresentationDraft{return {company_name:'',company_desc:'',markupKind:'fixed',markup:'0',display_stock:true,bank_details:false,full_name:'',account_no:'',ifsc:'',display_address:false,building_name:'',area:'',remarks:'',terms:''}}
const fields=['company_name','company_desc','markup','full_name','account_no','ifsc','building_name','area','remarks','terms'] as const;
export function isPresentationDraft(value:unknown):value is CataloguePresentationDraft{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;const d=value as CataloguePresentationDraft;
 return (d.grid_columns===undefined||[2,3,4].includes(d.grid_columns))&&(d.markupKind==='fixed'||d.markupKind==='percentage')&&typeof d.display_stock==='boolean'&&typeof d.bank_details==='boolean'&&typeof d.display_address==='boolean'&&fields.every(k=>typeof d[k]==='string'&&d[k].length<=(k==='terms'?8000:k==='markup'?40:1000));
}
/** Mirrors web's enabled-field requirements and server decimal/text bounds. No pricing calculation. */
export function validatePresentation(value:unknown):PresentationErrors{
 if(!isPresentationDraft(value))return {company_name:'This draft could not be verified.'};const d=value,e:PresentationErrors={};
 for(const key of ['company_name',...(d.bank_details?['full_name','account_no','ifsc']:[]),...(d.display_address?['building_name','area']:[])] as Array<keyof CataloguePresentationDraft>)if(!(d[key] as string).trim())e[key]='Required';
 const textFields=['company_name','company_desc','remarks','terms',...(d.bank_details?['full_name','account_no','ifsc']:[]),...(d.display_address?['building_name','area']:[])] as Array<keyof CataloguePresentationDraft>;
 for(const key of textFields)if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(d[key] as string))e[key]='Remove unsupported characters.';
 const m=d.markup;if(!/^\d+(?:\.\d{1,8})?$/.test(m)||m.length>40)e.markup='Enter a nonnegative amount with up to 8 decimal places.';
 else {const [raw,fraction='']=m.split('.'),whole=raw.replace(/^0+(?=\d)/,'');const max=d.markupKind==='percentage'?'10000':'10000000';if(whole.length>max.length||whole.length===max.length&&(whole>max||whole===max&&/[1-9]/.test(fraction)))e.markup='Amount exceeds the supported limit.'}
 return e;
}
