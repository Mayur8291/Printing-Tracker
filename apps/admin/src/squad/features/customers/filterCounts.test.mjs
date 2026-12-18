import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSquadClient} from '../../../../../../packages/shared/squad.js';

test('counts are cancellable scoped reads with batched options and no rounding or fallback to page length',async()=>{
  const calls=[],abort=new AbortController();
  const sdk=createSquadClient({schema(schema){
    assert.equal(schema,'canto_api');
    return {rpc(name,{p_queries}){
      assert.equal(name,'v1_filter_counts');
      calls.push(p_queries);
      return {abortSignal(signal){
        assert.equal(signal,abort.signal);
        return {data:{counts:Object.fromEntries(p_queries.map(q=>[q.key,q.key==='role.0'?'0':'9007199254740993']))}};
      }};
    }};
  }});
  let writes=0;
  sdk.subscribeMutations(()=>writes++);
  const queries=Array.from({length:21},(_,i)=>({key:'role.'+i,source:'people_list',args:{search:String(i)}}));
  const counts=await sdk.withSignal(abort.signal).filterCounts([...queries,{...queries[0],key:'same'}]);
  assert.deepEqual(calls.map(batch=>batch.length),[20,1]);
  assert.equal(counts.same,'0');
  assert.equal(counts['role.1'],'9007199254740993');
  assert.equal(counts.missing,undefined);
  assert.equal(writes,0);
  abort.abort();
  await assert.rejects(sdk.withSignal(abort.signal).filterCounts(queries));
  assert.equal(calls.length,2);
});
