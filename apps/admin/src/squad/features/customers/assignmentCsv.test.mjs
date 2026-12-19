import test from 'node:test';
import assert from 'node:assert/strict';
import {assignmentFile, csv, parseAssignmentCsv, summarize, MAX_FILE, MAX_ROWS} from './assignmentCsv.js';

const ref='EXP-01234567-0000-0000-0000-000000000000';
const customer={customer_id:'C-401',customer_name:'Acorn Merch',current_sc_id:'SC-101',current_sc_name:'Asha Rao'};
const header='export_ref,customer_id,customer_name,current_sc_id,current_sc_name,new_sc_id';
const row=ref+',C-401,Acorn Merch,SC-101,Asha Rao,SC-202';
const parse=text=>parseAssignmentCsv(new TextEncoder().encode(text));

test('spreadsheet CSV round-trips Unicode, commas, quotes, embedded line breaks, IDs and blank fields',async()=>{
  const rows=[
    {...customer,customer_name:'दुकान, "A"\nनई दिल्ली',current_sc_name:'上海'},
    {...customer,customer_id:'C-9223372036854775807',customer_name:'O’Neil',current_sc_name:'',current_sc_id:''}
  ];
  const file=assignmentFile({ref,rows});
  const bytes=new Uint8Array(await file.arrayBuffer());
  assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);
  assert.equal(file.type,'text/csv;charset=utf-8');
  const text=await file.text();
  assert.ok(text.startsWith('"export_ref","customer_id"'));
  assert.ok(text.endsWith('\r\n'));
  assert.deepEqual(parseAssignmentCsv(bytes),{ref,rows:rows.map(r=>({...r,new_sc_id:''}))});
});

test('formula protection is reversible and also applies to reports',async()=>{
  const values=['=2+2','  -3','@A','+1','\tTest','\nTest',"'=2+2","''Example","'Example",'"=1"'];
  const rows=values.map((customer_name,i)=>({...customer,customer_name,customer_id:'C-'+(i+1)}));
  const file=assignmentFile({ref,rows});
  assert.deepEqual(parseAssignmentCsv(await file.arrayBuffer()).rows.map(r=>r.customer_name),values);
  assert.match(await file.text(),/"'=2\+2"/);
  assert.match(await csv([{error:'@bad'}],['error']).text(),/"'@bad"/);
});

test('headed columns can move, text IDs are trimmed, and name whitespace is preserved',()=>{
  const input=parse('new_sc_id,current_sc_name,current_sc_id,customer_name,customer_id,export_ref\r\n SC-202 ,Asha Rao,SC-101, Acorn Merch , C-401 ,'+ref);
  assert.deepEqual(input,{ref,rows:[{...customer,customer_name:' Acorn Merch ',new_sc_id:'SC-202'}]});
});

test('reject malformed files, foreign headers, incomplete and duplicate records, mixed references, formulas and raw numeric guesses',()=>{
  for(const [data,pattern] of [
    [header,/no customer rows/],
    [header.replace('customer_name','customer_id')+'\n'+row,/six original/],
    [header+'\n'+row+',new',/Too many columns/],
    [header+'\n'+row.slice(0,-7),/six columns/],
    [header+'\n'+row+'\n'+row,/Duplicate customer/],
    [header+'\n'+row+'\n'+row.replace(ref,'EXP-OTHER').replace('C-401','C-402'),/mix rows/],
    [header+'\n'+row.replace('Acorn','A"corn'),/Unexpected quote/],
    [header+'\n'+row.replace('Acorn','"Acorn'),/Unclosed quote/],
    [header+'\n'+row.replace('Acorn','"Acorn"'),/closing quote/],
    [header+'\n'+row.replace('SC-202','=8+9'),/SC-202/],
    [header+'\n'+row.replace('SC-202','202'),/SC-202/],
    [header+'\n'+row.replace('SC-101','101'),/original coordinator/],
    [header+'\n'+row.replace('C-401','+401'),/original customer/],
    [header+'\n'+row.replace(ref,'=1'),/original export/],
    [header+'\n'+row.replace('Asha','\0'),/Binary files/],
    [header+'\n'+row.replace('Asha','a'.repeat(16385)),/16,384/],
    [header+'\n'+row.replace('Asha','界'.repeat(14000)).replace('Acorn','界'.repeat(14000)),/64 KiB/]
  ]) assert.throws(()=>parse(data),pattern);
  assert.throws(()=>parseAssignmentCsv(new Uint8Array([0xc1,0x80])),/UTF-8/);
  assert.throws(()=>parseAssignmentCsv(new Uint8Array(MAX_FILE+1)),/10 MiB/);
  assert.throws(()=>assignmentFile({ref,rows:[]}),/No matching/);
});

test('1,166 customer rows round-trip and a 20,001-row file is refused without truncation',async()=>{
  const rows=Array.from({length:1166},(_,index)=>({...customer,customer_id:'C-'+(index+1)}));
  const file=assignmentFile({ref,rows});
  assert.equal(parseAssignmentCsv(await file.arrayBuffer()).rows[1165].customer_id,'C-1166');
  const records=Array.from({length:MAX_ROWS+1},(_,i)=>row.replace('C-401','C-'+(i+1)));
  assert.throws(()=>parse(header+'\n'+records.join('\n')),/20,000/);
  assert.throws(()=>assignmentFile({ref,rows:records}),/20,000/);
});

test('resume impact excludes committed, conflicted and unchanged rows and groups by destination ID',()=>{
  const move={new_sc_id:'SC-202',new_sc_name:'Asha Rao',pending:2,coverage:1,status:'proposed'};
  const summary=summarize([move,{...move,pending:3},{...move,new_sc_id:'SC-303'},{...move,status:'applied'},{...move,status:'unchanged'},{...move,status:'conflict'},{...move,status:'invalid'}]);
  assert.deepEqual(summary.destinations,[{id:'SC-202',name:'Asha Rao',customers:2,pending:5,coverage:2},{id:'SC-303',name:'Asha Rao',customers:1,pending:2,coverage:1}]);
  assert.deepEqual([summary.errors.length,summary.applied.length,summary.unchanged.length,summary.planned.length],[2,1,1,3]);
});
