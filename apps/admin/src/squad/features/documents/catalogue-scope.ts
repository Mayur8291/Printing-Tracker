export type ScopeKind='category'|'brand'|'class'|'parent';
export type ScopeDimension={mode:'all'|'selected';included:string[];excluded:string[]};
export type CatalogueScopeDraft={category:ScopeDimension;brand:ScopeDimension;class:ScopeDimension;parent:string|null};
const id=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{0,18}$/.test(v);
const blankDimension=():ScopeDimension=>({mode:'all',included:[],excluded:[]});
export const emptyCatalogueScope=():CatalogueScopeDraft=>({category:blankDimension(),brand:blankDimension(),class:blankDimension(),parent:null});
/** This is a local editing model, not a safe request payload. Empty selected means none. */
export function validScopeDraft(value:unknown):value is CatalogueScopeDraft{
 if(!value||typeof value!=='object')return false;const d=value as CatalogueScopeDraft;
 return (d.parent===null||typeof d.parent==='string'&&d.parent.length>0&&d.parent.length<=100)&&(['category','brand','class'] as const).every(k=>{const x=d[k];return !!x&&['all','selected'].includes(x.mode)&&Array.isArray(x.included)&&Array.isArray(x.excluded)&&x.included.length<=2000&&x.excluded.length<=2000&&x.included.every(id)&&x.excluded.every(id)&&new Set(x.included).size===x.included.length&&new Set(x.excluded).size===x.excluded.length});
}
export function updateScopePage(d:CatalogueScopeDraft,kind:Exclude<ScopeKind,'parent'>,field:'included'|'excluded',ids:string[],checked:boolean):CatalogueScopeDraft{
 if(!validScopeDraft(d)||ids.some(x=>!id(x)))throw Error('Invalid selection');const old=d[kind],set=new Set(old[field]);for(const i of ids)checked?set.add(i):set.delete(i);if(set.size>2000)throw Error('Selection limit');return {...d,[kind]:{...old,[field]:[...set]}};
}
