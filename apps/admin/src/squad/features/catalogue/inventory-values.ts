import type {ReadyMadeShare} from '@canto/shared/squad';
export type StockItem = NonNullable<ReadyMadeShare['stock']>['items'][number];

/** Never turn a missing warehouse into zero or an incomplete sum into a total. */
export function combinedInventory(item:StockItem,now:Date):string{
 const a=item.availability,t=Date.parse(a.as_of||'');
 if(a.status==='not_loaded'||!Number.isFinite(t)||t>now.getTime()||a.one_day===null||a.three_day===null||!Number.isSafeInteger(a.one_day)||!Number.isSafeInteger(a.three_day)||a.one_day<0||a.three_day<0||!Number.isSafeInteger(a.one_day+a.three_day))return '—';
 return String(a.one_day+a.three_day);
}
export function totalInventory(items:readonly StockItem[],now:Date):string{
 if(!items.length)return '—';
 let total=0;
 for(const item of items){const value=combinedInventory(item,now);if(value==='—')return '—';total+=Number(value);if(!Number.isSafeInteger(total))return '—'}
 return String(total);
}
