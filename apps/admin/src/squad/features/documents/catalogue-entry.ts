import {emptyCatalogueScope, type CatalogueScopeDraft} from './catalogue-scope';

export type CatalogueEntry = {categoryId?:string|null;brandId?:string|null;productId?:string|null};
/** Seed exact IDs, never a loaded page or a search string (which could broaden the export). */
export function catalogueEntryScope(entry:CatalogueEntry):CatalogueScopeDraft {
  const draft=emptyCatalogueScope();
  for(const [field,value] of [['category',entry.categoryId],['brand',entry.brandId],['class',entry.productId]] as const){
    if(value==null)continue;
    if(!/^[1-9]\d{0,18}$/.test(value))throw Error('Invalid catalogue selection');
    draft[field]={mode:'selected',included:[value],excluded:[]};
  }
  return draft;
}

export function catalogueScopeCanContinue(draft:CatalogueScopeDraft):boolean {
  return (['category','brand','class'] as const).every(key=>{
    const dimension=draft[key];
    return dimension.mode==='all'||dimension.included.some(id=>!dimension.excluded.includes(id));
  });
}
