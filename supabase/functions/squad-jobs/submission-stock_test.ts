import { submissionStock } from "./submission-stock.ts";
import { warehouseWorker } from "./warehouse.ts";
import type { WarehouseAdapter, WarehouseIntent, WarehouseResult } from "./warehouse-types.ts";

function assert(value: unknown): asserts value { if (!value) throw Error("assertion failed"); }
const intent = (...skus: string[]): WarehouseIntent => ({
  state: "prepared", provider: "unicommerce", operation: "submit", facility_code: "A",
  project_ref: "scvojtvgnkmbupvyslmb", environment: "staging", request_key: "test-only",
  intent_id: "test", attempted: false,
  payload: { saleOrder: {saleOrderItems: skus.map(itemSku => ({itemSku,facilityCode:"A"}))} },
});
function inventory(available:number|null, code="SKU"):WarehouseResult {
  return {code:"CONFIRMED",proof:{facility_code:"A"},inventory:[{sku_code:code,known:available!==null,available}]};
}
Deno.test("Uniware checks total pieces without sending order fields to inventory", async()=>{
  for(const [qty,expected] of [[1,"short"],[2,"available"],[null,"unknown"]] as const) {
    let input:unknown;
    const reading=await submissionStock(intent("SKU","SKU"),{run:async req=>{
      input=req.payload;
      return inventory(qty);
    }});
    assert(JSON.stringify(input)==='{"skus":["SKU"]}');
    assert(reading===expected);
  }
});
Deno.test("batch boundary, malformed, incomplete and wrong facility are safe", async()=>{
  let calls=0;
  const req=intent(...Array.from({length:101},(_,i)=>String(i)));
  assert(await submissionStock(req,{run: async i=>{
    const skus=i.payload.skus as string[];
    calls++;
    assert(skus.length<=100);
    return {code:"CONFIRMED",proof:{facility_code:"A"},inventory:skus.map(sku_code=>({sku_code,known:true,available:1}))};
  }})==="available" && calls===2);
  for (const invalid of [inventory(0,"another"),{...inventory(0),proof:{facility_code:"B"}},{...inventory(1),inventory:[]}]){
    assert(await submissionStock(intent("SKU"),{run:async()=>invalid})==="unknown");
  }
  assert(await submissionStock(intent("SKU"),{run:async()=>new Promise(()=>{})},5)==="unknown");
});
Deno.test("shortage or unavailable stock never prevents a single submit and finish",async()=>{
 for(const mode of ["short","unknown","prior","attempted"]){
  let submits=0,reads=0,finishes=0;
  const adapter:WarehouseAdapter={run:async (i)=>{
    if(i.operation==="inventory"){
      reads++;
      if(mode==="unknown")throw Error("offline");
      return inventory(0);
    }
    assert(i.operation==="submit");
    submits++;
    return {code:"CONFIRMED",proof:{source:mode==="prior"?"verified_order_lookup":"create"}};
  }};
  const run=warehouseWorker(async(name,args)=>{
    if(name==="squad_warehouse_prepare")return {...intent("SKU"),attempted:mode==="attempted"};
    assert(name==="squad_warehouse_finish");
    const result=args.p_result as Record<string,unknown>;
    assert(result.code==="CONFIRMED");
    assert(result.stock_at_submission===(["prior","attempted"].includes(mode)?undefined:mode));
    finishes++;return {state:"done"};
  },{unicommerce:adapter});
  await run({id:"example",lease_token:"lease"});
  assert(submits===1&&finishes===1&&reads===(mode==="attempted"?0:1));
 }
});

