import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSquadClient} from "../../../../../../packages/shared/squad.js";
import {coordinatorView,loadDirectory,directoryReadOnly,directoryRole,directoryFilters,commercialPath,readDirectoryState} from './customerDirectoryModel.js';
import {canVisit,navigationFor} from '../../navigation/registry.js';
test('real account role determines directory membership, never pricing labels',()=>{
 assert.equal(directoryRole('distributors',0),10);
 assert.equal(directoryRole('distributors',1),10);
 assert.equal(directoryRole('distributors',10),3);
 assert.equal(commercialPath({id:'4',role:3,price_type:'Distributor'}),'/squad/customers/4');
 assert.equal(commercialPath({id:'5',role:10,price_type:'Retail'}),'/squad/distributors/5');
});
test('review includes false and null; active requires approval and completed onboarding',()=>{
 assert.deepEqual(directoryFilters(3,'','pending'),{role:3,search:'',approved:[false,null],disabled:false});
 assert.deepEqual(directoryFilters(3,'','active'),{role:3,search:'',approved:[true],onboarded:true,disabled:false});
 assert.equal(directoryFilters(3,'x','',{role:0,search:'bad'}).role,3);
});
test('staff/customer navigation does not grant new personas commercial access',()=>{
 assert.equal(canVisit({role:10},'/squad/distributors/5'),false);
 for(const role of [2,4,7,8,9,11,12,3])assert.equal(canVisit({role},'/squad/customers'),false);
 assert.equal(canVisit({role:1},'/squad/customers'),true);
 assert.equal(canVisit({role:1},'/squad/people/4'),true);
 const items=navigationFor({role:0});
 assert.ok(items.some(x=>x.key==='customers'));assert.ok(items.some(x=>x.key==='team'));
 assert.ok(!items.some(x=>x.key==='people'||x.key==='distributors'));
});
test('filter and pagination URLs restore context and reject malformed state',()=>{
 assert.deepEqual(readDirectoryState(new URLSearchParams('filters=broken&pages=42')),{filters:{},cursors:[null]});
 const p=new URLSearchParams({filters:JSON.stringify({zone_id:'3'}),pages:JSON.stringify([null,'cursor'])});
 assert.deepEqual(readDirectoryState(p),{filters:{zone_id:'3'},cursors:[null,'cursor']});
});

test('Approved tab (Flutter) lists approved enabled accounts',()=>{assert.deepEqual(directoryFilters(3,'','approved').approved,[true]);assert.equal(directoryFilters(3,'','approved').disabled,false);});

test('coordinator filters are limited to customers and default to assigned accounts',()=>{
 const params=new URLSearchParams('assignment=other&customer_type=invalid');
 assert.deepEqual(coordinatorView(1,3,params),{assignment:'mine',customer_type:'all'});
 for(const actor of [0,2,3,10]) assert.equal(coordinatorView(actor,3,params),null);
 assert.equal(coordinatorView(1,10,params),null);
 for(const assignment of ['other','unassigned']) assert.equal(directoryReadOnly({assignment}),true);
 assert.equal(directoryReadOnly({assignment:'mine'}),false);
 assert.equal(directoryReadOnly({}),false);
});

test('directory requests combine assignment and type with search, status, extra filters and cursor',async()=>{
 const calls=[];
 const sdk=createSquadClient({schema:()=>({rpc:(name,args)=>({
   abortSignal:async()=>{calls.push({name,args});return {data:{data:[],next_cursor:null}};}
 })})}).withSignal(new AbortController().signal);
 const filters=directoryFilters(3,'sample','active',{zone_id:'8'});
 for(const assignment of ['mine','all']) for(const customer_type of ['all','regular','end']){
   const view=coordinatorView(1,3,new URLSearchParams({assignment,customer_type}));
   await loadDirectory(sdk,filters,view,{limit:30,cursor:'more'});
   const {name,args}=calls.pop();
   assert.equal(args.p_cursor,'more');
   if(assignment==='mine'&&customer_type==='all'){
     assert.equal(name,'v1_people_list');
     assert.equal(args.p_role,3);
   }else{
     assert.equal(name,'v1_coordinator_customers');
     assert.deepEqual(args.p_filters,{assignment,customer_type,search:'sample',zone_id:'8',approved:[true],onboarded:true,disabled:false});
   }
 }
});
