import test from 'node:test';
import assert from 'node:assert/strict';
import {createSquadClient} from './squad.js';

test('customer drill-down uses the cancellable read contract with all parent IDs',async()=>{
  const abort=new AbortController(), calls=[];
  const client=createSquadClient({schema(name){
    assert.equal(name,'canto_api');
    return {rpc:(rpc,args)=>({abortSignal(signal){
      assert.equal(signal,abort.signal);
      assert.equal(rpc,'v1_coordinator_customer_read');
      calls.push(args);
      return {data:{},error:null};
    }})};
  }});
  client.subscribeMutations(()=>assert.fail('Read triggered a mutation'));
  const read=client.withSignal(abort.signal);
  await read.coordinatorCustomerHistory('203',{state:'pending'},{cursor:'next'});
  await read.coordinatorCustomerOrder('203','2002');
  await read.coordinatorCustomerItem('203','2002','990','parts',{limit:7});
  assert.deepEqual(calls,[
    {p_customer_id:'203',p_order_id:null,p_item_id:null,p_section:null,p_filters:{state:'pending'},p_cursor:'next',p_limit:15},
    {p_customer_id:'203',p_order_id:'2002',p_item_id:null,p_section:null,p_filters:{},p_cursor:null,p_limit:12},
    {p_customer_id:'203',p_order_id:'2002',p_item_id:'990',p_section:'parts',p_filters:{},p_cursor:null,p_limit:7}
  ]);
  abort.abort();
  await assert.rejects(read.coordinatorCustomerHistory('203'),{name:'AbortError'});
  assert.equal(calls.length,3);
});
