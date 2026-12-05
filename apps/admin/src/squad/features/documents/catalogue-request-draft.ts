import type {CatalogueDocumentRequest} from '@canto/shared/squad';
import {validScopeDraft,type CatalogueScopeDraft} from './catalogue-scope';
import {validatePresentation,type CataloguePresentationDraft} from './catalogue-presentation';
/** An explicit empty selected set is never serialized as the backend's unrestricted set. */
export function catalogueRequestDraft(scope:CatalogueScopeDraft,presentation:CataloguePresentationDraft,reference?:{resource:'document_attachments';record_id:string;field:'terms';pointer:''},delivery:'download'|'email'='download'):CatalogueDocumentRequest {
 if(!['download','email'].includes(delivery))throw Error('Catalogue delivery unavailable');
 if(!validScopeDraft(scope)||Object.keys(validatePresentation(presentation)).length||(reference!==undefined&&(reference.resource!=='document_attachments'||reference.field!=='terms'||reference.pointer!==''||!/^[1-9]\d{0,18}(?![\s\S])/.test(reference.record_id))))throw Error('Catalogue details unavailable');
 const selection:NonNullable<CatalogueDocumentRequest['selection']>={};
 for(const [name,include,exclude] of [['category','category_ids','exclude_category_ids'],['brand','brand_ids','exclude_brand_ids'],['class','class_ids','exclude_class_ids']] as const){const d=scope[name];if(d.mode==='selected'){if(!d.included.length)throw Error('Choose at least one item or select all');selection[include]=[...d.included]}if(d.excluded.length)selection[exclude]=[...d.excluded]}
 if(scope.parent!==null)selection.parent_category=scope.parent;
 const p=presentation;return {selection,...(p.grid_columns?{grid_columns:p.grid_columns}:{}),markup:{kind:p.markupKind,value:p.markup.replace(/^0+(?=\d)/,'')},company_name:p.company_name,company_desc:p.company_desc,display_stock:p.display_stock,bank_details:p.bank_details,...(p.bank_details?{full_name:p.full_name,account_no:p.account_no,ifsc:p.ifsc}:{}),display_address:p.display_address,...(p.display_address?{building_name:p.building_name,area:p.area}:{}),remarks:p.remarks,terms:reference?'':p.terms,...(reference?{terms_reference:{...reference}}:{}),delivery};
}
