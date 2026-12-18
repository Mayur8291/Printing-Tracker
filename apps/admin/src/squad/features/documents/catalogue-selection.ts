import {updateScopePage,type CatalogueScopeDraft,type ScopeDimension} from './catalogue-scope';
export type CatalogueSelectionKind='category'|'brand'|'class';
export function catalogueSelectionChecked(d:ScopeDimension,id:string){return !d.excluded.includes(id)&&(d.mode==='all'||d.included.includes(id))}
export function toggleCatalogueSelection(d:CatalogueScopeDraft,kind:CatalogueSelectionKind,id:string){
 const dimension=d[kind],checked=catalogueSelectionChecked(dimension,id);
 if(dimension.mode==='all')return updateScopePage(d,kind,'excluded',[id],checked);
 const next=updateScopePage(d,kind,'excluded',[id],false);
 return updateScopePage(next,kind,'included',[id],!checked);
}
export function catalogueSelectionSummary(d:ScopeDimension,kind:CatalogueSelectionKind){
 const label=kind==='category'?'categories':kind==='brand'?'brands':'products';
 return d.mode==='all'?(d.excluded.length?`All ${label} except ${d.excluded.length}`:`All ${label}`):`${d.included.filter(id=>!d.excluded.includes(id)).length} ${label} selected`;
}
