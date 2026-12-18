import test from 'node:test';
import assert from 'node:assert/strict';
import {accessAction,canOfferAccountHelp,customerAccessIntent,maskedDestination} from './customer-access.js';

const person = {role:3,id:'12',email:'customer@scott.invalid',can_manage:false};
function fixture(overrides={}, subject=person, write=true) {
  const calls = [];
  let current = true;
  const api = {
    async sendCustomerAccessEmail(...args){calls.push(['send', ...args]);return {state:'queued',receipt_id:'r1'};},
    async customerAccessEmailStatus(...args){calls.push(['check', ...args]);return {state:'accepted',receipt_id:'r1'};},
    ...overrides,
  };
  let sequence = 0;
  const intent = customerAccessIntent(api,subject,write,()=> 'uuid-' + ++sequence,()=>current);
  return {intent,calls,retire:()=>{current=false;}};
}

test('role and assignment checks are independent of customer edit access',()=>{
  for (const role of [0,1,2,3,4,7,8,9,10,11,12]) {
    for (const assignment of ['mine','other','unassigned']) {
      assert.equal(canOfferAccountHelp(role,{...person,assignment}),[0,1].includes(role));
      assert.equal(canOfferAccountHelp(role,{...person,role:10}),false);
      assert.equal(canOfferAccountHelp(role,person,false),false);
    }
  }
  assert.equal(maskedDestination(' x@example.org '),'•••@example.org');
  assert.equal(maskedDestination('customer@example.org'),'c•••@example.org');
  for (const email of [null,undefined,'','x@example','x@evil@example.com','x y@example.com']) assert.equal(maskedDestination(email),null);
});

test('disabled, invitation-only, missing-email, stale, wrong role and read-only targets cannot submit',async()=>{
  for (const row of [{disabled:true},{invitation_required:true},{email:null},{role:10}]) {
    const {intent,calls}=fixture({}, {...person,...row});
    await intent.submit();
    assert.deepEqual(calls,[]);
  }
  const writable=fixture(), readOnly=fixture({},person,false);
  writable.retire();
  for (const {intent,calls} of [writable,readOnly]) {
    await intent.submit();
    assert.deepEqual(calls,[]);
  }
});

test('duplicate taps collapse and an uncertain send can only retry the original intent',async()=>{
  const requests=[];
  const {intent}=fixture({async sendCustomerAccessEmail(...args) {
    requests.push(args);
    if (requests.length===1) throw Error('token-value');
    return {state:'queued',receipt_id:'r1'};
  }});
  intent.choose('reset');
  await Promise.all([intent.submit(),intent.submit()]);
  assert.equal(requests.length,1);
  assert.equal(accessAction(intent.snapshot()),'Retry request');
  assert.doesNotMatch(JSON.stringify(intent.snapshot()),/token-value/);
  intent.choose('login');
  await intent.submit();
  assert.deepEqual(requests,[['12','reset','uuid-1'],['12','reset','uuid-1']]);
  assert.equal(accessAction(intent.snapshot()),'Check status');
});

test('status errors and wrong receipts cannot re-send or report success',async()=>{
  const checks=[];
  const {calls,intent}=fixture({async customerAccessEmailStatus(receipt) {
    checks.push(receipt);
    if(checks.length===1) throw Error('unavailable');
    return {state:'accepted',receipt_id:checks.length===2?'wrong':'r1'};
  }});
  await intent.submit();
  for (let i=0;i<2;i++) {
    await intent.submit();
    assert.equal(intent.snapshot().state,'unchecked');
  }
  await intent.submit();
  assert.equal(intent.snapshot().state,'accepted');
  assert.equal(accessAction(intent.snapshot()),null);
  await intent.submit();
  assert.deepEqual(calls,[['send','12','login','uuid-1']]);
  assert.deepEqual(checks,['r1','r1','r1']);
});

test('terminal outcomes have no retry button and do not leak SDK details',async()=>{
  for (const state of ['failed','limited','unavailable','accepted']) {
    const {intent}=fixture({async sendCustomerAccessEmail(){return {state,receipt_id:'r1',retry_after:60,debug:'should not display'}}});
    await intent.submit();
    const view=intent.snapshot();
    assert.equal(view.state,state);
    assert.equal(accessAction(view),null);
    assert.doesNotMatch(JSON.stringify(view),/should not display/);
    if (state==='limited') assert.match(view.message[1],/60 seconds/);
  }
});

test('a disabled mail service never asks staff to repeat a denied operation',async()=>{
  const {intent}=fixture({async sendCustomerAccessEmail(){throw {kind:'unavailable'}}});
  await intent.submit();
  assert.equal(intent.snapshot().state,'unavailable');
  assert.equal(accessAction(intent.snapshot()),null);
});
