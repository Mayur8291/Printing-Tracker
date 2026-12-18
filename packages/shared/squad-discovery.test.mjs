import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSquadClient} from './squad.js';

const client=invoke=>createSquadClient({schema:()=>({}),functions:{invoke}});
test('discovery respects Retry-After for the same canonical address',async t=>{
  const start=Date.now();
  let calls=0, now=start;
  t.mock.method(Date,'now',()=>now);
  const api=client(async()=>++calls===1
    ?{error:{context:{status:429,headers:new Headers({'Retry-After':'90'})}}}
    :{data:{next:'sign_in'}});
  await assert.rejects(api.discoverAccount('Person@example.invalid'),{code:'DISCOVERY_LIMIT'});
  now+=89000;
  await assert.rejects(api.discoverAccount(' person@example.invalid '),{code:'DISCOVERY_LIMIT'});
  assert.equal(calls,1);
  now+=1000;
  assert.deepEqual(await api.discoverAccount('person@example.invalid'),{next:'sign_in'});
  assert.equal(calls,2);
});
test('network, HTTP and malformed responses cannot register a customer',async()=>{
  for(const [invoke,code] of [
    [async()=>{throw Error('offline')},'DISCOVERY_NETWORK'],
    [async()=>({error:{name:'FunctionsFetchError'}}),'DISCOVERY_NETWORK'],
    [async()=>({error:{context:{status:503}},data:{next:'register'}}),'DISCOVERY_UNAVAILABLE'],
    [async()=>({data:{}}),'DISCOVERY_UNAVAILABLE']
  ])await assert.rejects(client(invoke).discoverAccount('a@example.invalid'),{code});
});
