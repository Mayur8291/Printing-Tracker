import {allPages,internalStock,scopeFilters} from './readyMadeSelection';

export async function quickShareRows({sdk,choices,role,customer,generation,signal,withStock,onProgress}) {
  const result=[];
  for(const item of choices){
    signal.throwIfAborted();
    let {categoryId,brandId}=item;
    const loadSizes=()=>allPages(page=>sdk.readyMadeVariants(item.id,customer,scopeFilters({categoryId,brandId}),page),signal);
    let variants;
    if(!categoryId||!brandId){
      variants=await loadSizes();
      const pairs=new Map(variants.map(v=>[JSON.stringify([v.category_id,v.brand_id]),v]));
      if(pairs.size!==1)throw Error('Choose this product from its category and collection to share its sizes.');
      const [v]=pairs.values();categoryId=v.category_id;brandId=v.brand_id;
    }
    let row;
    if(!internalStock(role)){
      row=await sdk.readyMadeShare(item.id,brandId,categoryId,customer);
      if(row.class_id!==item.id||row.category_id!==categoryId||row.brand_id!==brandId)throw Error('This product is no longer in the selected collection.');
    }else{
      row={class_id:item.id,class_name:item.name,category_id:categoryId,brand_id:brandId,category_name:item.categoryName,brand_name:item.brandName,color_name:item.color_name};
    }
    if(row.image?.status!=='ready'){
      const detail=await sdk.readyMadeDetail(item.id,customer);
      if(detail.id!==item.id)throw Error('The selected product has changed. Please select it again.');
      row={...row,class_name:detail.name||row.class_name,color_name:detail.color_name||row.color_name,image:detail.images?.find(ref=>ref.status==='ready')||null};
    }
    if(withStock && (row.stock?.state!=='complete'||(generation!=null&&String(row.stock.generation)!==String(generation)))){
      variants??=await loadSizes();
      if(variants.some(v=>v.category_id!==categoryId||v.brand_id!==brandId))throw Error('Could not verify the sizes for this collection.');
      row.stock={state:'complete',items:variants.map(v=>({sku_id:v.id,size_id:v.size_id,size_name:v.size_name||v.name,availability:v.availability}))};
    }
    signal.throwIfAborted();result.push(row);onProgress(result.length);
  }
  return result;
}
