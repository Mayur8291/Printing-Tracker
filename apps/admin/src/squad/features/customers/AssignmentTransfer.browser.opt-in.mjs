// Run from apps/admin with node --test. No live account or remote service is used.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {existsSync} from 'node:fs';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {parseAssignmentCsv} from './assignmentCsv.js';

const fixture=`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {SquadContext} from '/src/squad/data/hooks.js';
import ChangeScPage from '/src/squad/features/customers/ChangeScPage.jsx';
import '/src/index.css';

const params=new URL(location.href).searchParams;
const identity={role:Number(params.get('role')),id:'10'};
const canWrite=!params.has('readonly');
const calls=window.calls=[];
const expiry=new Date(Date.now()+3600000).toISOString();
const names=['Acorn Merch','Blue Pine Events','Clover Print','Dahlia Gifts','Elm Workwear'];
const rows=names.map((name,i)=>({customer_id:'C-'+(401+i),customer_name:name,current_sc_id:'SC-101',current_sc_name:'Asha Rao'}));
const coordinators=['Asha Rao','Dev Jain','Mira Paul'].map((name,i)=>({sc_id:'SC-'+((i+1)*101),sc_name:name}));
const id='ef26dfff-98cf-4553-9750-b6131b4cb891';
let value;
const sdk={
  async people(){return {data:names.slice(0,2).map((name,i)=>({role:3,name,id:String(i+401),version:'1:1'})),next_cursor:'next'}},
  async filterCounts(){return {total:5}},
  async relationshipOptions(){return {data:[{id:'101',name:'Asha Rao'}]}},
  async assignmentExport(input){
    calls.push(['export',input]);return {ref:'EXP-DEMO',expires_at:expiry,coordinators,rows:input.ids?rows.filter(r=>input.ids.includes(r.customer_id.slice(2))):rows};
  },
  async assignmentReview(input){
    calls.push(['review',input]);
    const invalid=input.rows.some(r=>r.new_sc_id==='SC-999');
    const checked=input.rows.map((r,i)=> {
      const target=coordinators.find(c=>c.sc_id===r.new_sc_id);
      return {...r,row:i+2,status:r.new_sc_id&&!target?'invalid':r.new_sc_id&&r.new_sc_id!==r.current_sc_id?'proposed':'unchanged',
        new_sc_name:target?.sc_name||'',error:r.new_sc_id==='SC-999'?'Unknown coordinator':null,pending:i===0?2:0,coverage:i===1?1:0};
    });
    const count=checked.filter(r=>r.status==='proposed').length;
    value={id,rows:checked,expires_at:expiry,state:invalid?'invalid':count?'validated':'completed',reason:null,omitted:5-input.rows.length,batches:count,next_batch:count&&!invalid?1:null};
    return value;
  },
  async assignmentStatus(request){
    calls.push(['status',request]);return value;
  },
  async assignmentHistory(){
    calls.push(['history']);return [{id,state:value.state,total:value.rows.length,applied:value.rows.filter(r=>r.status==='applied').length,created_at:new Date().toISOString()}];
  },
  async assignmentApply(input){
    calls.push(['apply',input]);
    if(window.hold)await new Promise(resolve=>window.release=resolve);
    const row=value.rows.find(r=>r.status==='proposed');
    const conflict=window.conflict;
    const done=value.batches===input.batch;
    value={...value,reason:input.reason,next_batch:done||conflict?null:input.batch+1,state:conflict?'conflict':done?'completed':'applying',
      rows:value.rows.map(r=>r===row?{...r,status:conflict?'conflict':'applied'}:r)};
    if (window.failOnce) {window.failOnce=false;throw Error('Reply lost')}
    return value;
  }
};
const env={sdk,scope:'test',identity,canWrite,writeState:{mode:'native'}};
createRoot(document.getElementById('root')).render(<React.StrictMode>
  <QueryClientProvider client={new QueryClient()}>
    <SquadContext.Provider value={env}><ChangeScPage {...env} scott/></SquadContext.Provider>
  </QueryClientProvider>
</React.StrictMode>);
`;

test('Change SC CSV download, editable review, confirmation, pause, recovery and receipts', async t=>{
  const root=fileURLToPath(new URL('../../../../',import.meta.url));
  const downloads=await mkdtemp(join(tmpdir(),'change-sc-fixtures-'));
  t.after(()=>rm(downloads,{recursive:true,force:true}));
  const server=await createServer({root,appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{
    name:'assignment-fixture',
    resolveId(id){if(id==='/assignment-fixture.jsx')return root+'assignment-fixture.jsx'},
    load(id){if(id===root+'assignment-fixture.jsx')return fixture},
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        if(!req.url.startsWith('/fixture?'))return next();
        res.setHeader('Content-Type','text/html');
        res.end('<!doctype html><meta charset="utf-8"><main id="root"></main><script type="module" src="/assignment-fixture.jsx"></script>');
      });
    }
  }]});
  t.after(()=>server.close());
  await server.listen();
  const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH || (existsSync(chrome)?chrome:undefined)});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const cdp=await page.createCDPSession();
  await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith('http://127.0.0.1:'))errors.push(req.url())});
  const visit=async query=>{
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/fixture?'+query,{waitUntil:'networkidle0'});
    assert.deepEqual(errors,[]);
  };
  page.setDefaultTimeout(5000);
  const wait=text=>page.waitForFunction(value=>document.body.innerText.includes(value),{},text);
  const button=async text=>{
    const sel=await page.waitForFunction(value=>Array.from(document.querySelectorAll('button')).find(b=>b.innerText.trim()===value&&!b.matches(':disabled')),{},text);
    await sel.asElement().click();
  };
  const checkWidth=async()=>assert.ok(await page.$eval('[role=dialog]',el=>el.scrollWidth<=el.clientWidth+1));
  const screenshot=async name=>{if(process.env.ASSIGNMENT_UI_SHOTS)await page.screenshot({path:join(process.env.ASSIGNMENT_UI_SHOTS,name+'.png')})};
  const close=async()=>{await page.keyboard.press('Escape');await page.waitForSelector('[role=dialog]',{hidden:true})};
  const file=async prefix=>{
    for(let i=0;i<60;i++){
      const f=(await readdir(downloads)).find(f=>f.startsWith(prefix)&&f.endsWith('.csv'));
      if(f)return readFile(join(downloads,f));
      await new Promise(r=>setTimeout(r,60));
    }
    assert.fail('No CSV downloaded for '+prefix);
  };
  const upload=async path=>{
    await button('Upload CSV');
    await (await page.waitForSelector('input[type=file]')).uploadFile(path);
    await button('Upload and validate');
  };
  const calls=async kind=>page.evaluate(k=>window.calls.filter(([name])=>name===k).map(c=>c[1]),kind);
  await visit('role=0');
  await wait('Acorn Merch');
  await screenshot('directory');
  await button('Download CSV');
  await button('Prepare all matches (5)');
  await wait('5 customers ready');
  await checkWidth();
  await button('Download 5 customers');
  const data=await file('scott-change-sc-');
  const input=parseAssignmentCsv(data);
  assert.equal(input.rows.length,5);
  assert.deepEqual(await calls('export'),[{}]);
  await page.click('summary');
  await button('Download coordinator list (3)');
  assert.match((await file('scott-coordinators')).toString(),/SC-202/);
  await close();
  const csvPath=join(downloads,'upload.csv');
  await writeFile(csvPath,data);
  await upload(csvPath);
  await wait('No changes found');
  assert.equal((await calls('apply')).length,0);
  await close();
  const lines=data.toString().split('\r\n');
  lines[1]=lines[1].replace(/""$/,'"SC-999"');
  lines[2]=lines[2].replace(/""$/,'"SC-303"');
  await writeFile(csvPath,lines.join('\r\n'));
  await upload(csvPath);
  await wait('Unknown coordinator');
  await button('Download errors CSV');
  assert.match((await file('scott-change-sc-errors')).toString(),/SC-999/);
  await button('Edit destinations');
  const field='[aria-label="New coordinator for C-401"]';
  await page.click(field,{clickCount:3});
  await page.type(field,'SC-202');
  await button('Validate changes (2)');
  await wait('2 customers to change');
  await checkWidth();
  await screenshot('review');
  await button('Review 2 changes');
  await wait('1 coverage');
  assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('button')).some(b=>b.innerText==='Reassign 2 customers'&&b.disabled)));
  await page.type('textarea','Territory transfer');
  await page.evaluate(()=>{window.failOnce=true});
  await button('Reassign 2 customers');
  await wait('The last batch may have completed');
  assert.equal((await calls('apply')).length,1);
  await button('Check status');
  await wait('1 already moved');
  assert.equal((await calls('apply')).length,1);
  await button('Review 1 change');
  await button('Confirm and resume');
  await wait('Reassignment complete');
  const applied=await calls('apply');
  assert.deepEqual(applied.map(r=>r.batch),[1,2]);
  assert.ok(applied.every(r=>r.reason==='Territory transfer'));
  await button('Download results');
  assert.match((await file('scott-change-sc-results')).toString(),/"applied"/);
  await close();
  await page.setViewport({width:360,height:680});
  await page.click('ul input[type=checkbox]');
  await button('Download CSV');
  await button('Prepare selected (1)');
  await wait('1 customer ready');
  await checkWidth();
  assert.deepEqual((await calls('export')).at(-1),{ids:['401']});
  await button('Edit here');
  await page.type(field,'SC-202');
  await button('Validate changes (1)');
  await wait('1 customer to change');
  await checkWidth();
  await screenshot('mobile');
  await button('Review 1 change');
  await page.type('textarea','Move for demo');
  await page.evaluate(()=>{window.conflict=true});
  await button('Reassign 1 customer');
  await wait('Transfer needs attention');
  await button('Download remaining');
  assert.match((await file('scott-change-sc-remaining')).toString(),/C-401/);
  await close();
  await page.evaluate(()=>{window.conflict=false;window.hold=true});
  lines[1]=lines[1].replace('SC-999','SC-202');
  await writeFile(csvPath,lines.join('\r\n'));
  await upload(csvPath);
  await button('Review 2 changes');
  await page.type('textarea','Second transfer');
  await button('Reassign 2 customers');
  await button('Pause after this batch');
  await page.evaluate(()=>{window.release();window.hold=false});
  await wait('Transfer paused');
  await close();
  await button('Transfer history');
  await page.waitForSelector('fieldset button');
  await page.click('fieldset button');
  await wait('1 already moved');
  assert.deepEqual((await calls('apply')).map(r=>r.batch),[1,2,1,1]);
  await button('Review 1 change');
  await button('Confirm and resume');
  await wait('Reassignment complete');
  assert.deepEqual((await calls('apply')).map(r=>r.batch),[1,2,1,1,2]);
  // Unmount the dialog mid-command. The in-flight receipt may arrive but
  // no additional batch is allowed until a fresh review from history.
  await close();
  await page.evaluate(()=>{window.hold=true;window.release=null});
  await upload(csvPath);
  await button('Review 2 changes');
  await page.type('textarea','Test leaving the page');
  await button('Reassign 2 customers');
  await page.waitForFunction(()=>!!window.release);
  await close();
  await page.evaluate(()=>{window.hold=false;window.release()});
  await button('Transfer history');
  await page.waitForSelector('fieldset button');
  await page.click('fieldset button');
  await wait('1 already moved');
  assert.deepEqual((await calls('apply')).map(r=>r.batch),[1,2,1,1,2,1]);
  await close();
  await upload(csvPath);
  await button('Review 2 changes');
  await page.type('textarea','Normal multi-batch transfer');
  await button('Reassign 2 customers');
  await wait('Reassignment complete');
  assert.deepEqual((await calls('apply')).map(r=>r.batch),[1,2,1,1,2,1,1,2]);
  await visit('role=1');
  assert.doesNotMatch(await page.$eval('body',n=>n.innerText),/Bulk reassignment/);
  await visit('role=0&readonly');
  assert.equal(await page.$$eval('[aria-label="Bulk coordinator changes"] button:enabled',els=>els.length),0);
  assert.deepEqual(errors,[]);
});
