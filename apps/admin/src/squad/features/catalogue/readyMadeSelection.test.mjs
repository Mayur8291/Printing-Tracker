import test from 'node:test';
import assert from 'node:assert/strict';
import {allPages, cardPrices, choiceKey, scopeFilters, stockLabel, updateChoices} from './readyMadeSelection.js';

test('only customer and dealer see combined stock, and missing quantities stay unknown', () => {
  const stock = {status:'ready',one_day:0,three_day:7};
  for (const role of [0,1,2,4,5,6,7,8,9,11,12]) assert.equal(stockLabel(stock,role),'1 day: 0 · 3 days: 7');
  for (const role of [3,10]) {
    assert.equal(stockLabel(stock,role),'Stock 7');
    assert.equal(stockLabel({...stock,three_day:null},role),'Stock unavailable');
  }
  assert.equal(stockLabel({...stock,one_day:null,status:'partial'},1),'1 day: — · 3 days: 7 · Partial');
  assert.equal(stockLabel({...stock,status:'not_loaded'},1),'1 day: — · 3 days: —');
});

test('card prices display the mobile DN and MRP formats', () => {
  assert.deepEqual(cardPrices({id:'718',min_price:'125.50',min_mrp:'199.90'}),{dn:'DN-7125',mrp:'MRP Rs.199.9'});
  assert.deepEqual(cardPrices({id:'718'}),{dn:'DN-XXXX',mrp:'MRP Rs.N/A'});
});

test('selecting a collection retains identical product ids from other collections', () => {
  const a={id:'8',categoryId:'1',brandId:'2'}, b={...a,brandId:'3'}, c={...a,id:'9'};
  assert.notEqual(choiceKey(a),choiceKey(b));
  assert.deepEqual(scopeFilters(a),{category_id:'1',brand_id:'2'});
  assert.deepEqual(updateChoices([a,b],[a,c],true),[a,b,c]);
  assert.deepEqual(updateChoices([a,b,c],[a,c],true),[b]);
});

test('full collection requests follow cursors, deduplicate, respect cancellation and reject a loop', async () => {
  const data=await allPages(async ({cursor})=>cursor ? {data:[{id:'2'}]} : {data:[{id:'1'},{id:'2'}],next_cursor:'next'});
  assert.deepEqual(data,[{id:'1'},{id:'2'}]);
  await assert.rejects(allPages(async()=>({data:[],next_cursor:'repeat'})),/paging stopped/);
  const controller=new AbortController();
  await assert.rejects(allPages(async()=>{controller.abort();return {data:[]};},controller.signal),{name:'AbortError'});
});
