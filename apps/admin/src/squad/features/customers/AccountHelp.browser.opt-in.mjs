// Run with node --test from apps/admin. The browser uses only isolated fixture data.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {existsSync} from 'node:fs';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';

const fixture = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {SquadContext} from '/src/squad/data/hooks.js';
import AccountHelp from '/src/squad/features/customers/AccountHelp.jsx';
import '/src/index.css';

const person={id:'15',version:'1:1',name:'Test',company_name:'Riverstone Textiles',email:'store@riverstone.invalid',role:3};
const role=Number(new URL(location.href).searchParams.get('role'));
const calls=window.calls=[];
const sdk={
  async coordinatorCustomers(filters, page) {
    calls.push(['search', filters, page]);
    return {data:[{...person,id:'16',assignment:'other',coordinator_name:'Tara'},{...person,id:'17',assignment:'unassigned',company_name:'Riverstone Two'}]};
  },
  async sendCustomerAccessEmail(...args) {calls.push(['send', ...args]);return {state:'queued',receipt_id:'q1'};},
  async customerAccessEmailStatus(...args){calls.push(['check', ...args]);return {state:'accepted',receipt_id:'q1'};},
};
createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={new QueryClient()}>
   <SquadContext.Provider value={{identity:{role},scope:'fixture',sdk,canWrite:true}}>
    <AccountHelp/><AccountHelp person={person}/><AccountHelp person={{...person,role:10,name:'Dealer'}}/>
   </SquadContext.Provider>
  </QueryClientProvider>
);
`;

test('account help from directory, across assignments, or as admin',async t=>{
 const root=fileURLToPath(new URL('../../../../',import.meta.url));
 const server=await createServer({root,appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{
  name:'access-browser-test',
  resolveId(id){if(id==='/fixture.jsx')return root+'fixture.jsx'},
  load(id){if(id===root+'fixture.jsx')return fixture},
  configureServer(server){
   server.middlewares.use((req,res,next)=>{
    if(!req.url.startsWith('/fixture?'))return next();
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><meta charset="utf-8"><main id="root"></main><script type="module" src="/fixture.jsx"></script>');
   });
  }
 }]});
 t.after(()=>server.close());
 await server.listen();
 const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH || (existsSync(chrome)?chrome:undefined)});
 t.after(()=>browser.close());
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const visit=async role=>{await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/fixture?role='+role,{waitUntil:'networkidle0'});assert.deepEqual(errors,[])};
 page.setDefaultTimeout(8000);
 const click=async text=>page.locator('::-p-text('+text+')').click();
 await visit(1);
 assert.equal(await page.$$eval('#root button',list=>list.length),2);
 await page.click('[aria-label="Account help for any customer"]');
 await page.type('[aria-label="Find a customer"]','Riverstone');
 await page.keyboard.press('Enter');
 await click('Tara');
 await page.waitForSelector('input[type=radio]');
 assert.equal(await page.evaluate(()=>window.calls.length),1);
 assert.match(await page.$eval('[role=dialog]',el=>el.innerText),/s•••@riverstone.invalid/);
 assert.doesNotMatch(await page.$eval('[role=dialog]',el=>el.innerText),/store@/);
 if(process.env.ACCESS_UI_SHOTS)await page.screenshot({path:process.env.ACCESS_UI_SHOTS+'/desktop.png'});
 await page.focus('input[type=radio]:checked');
 await page.keyboard.press('ArrowDown');
 await click('Send reset link');
 await click('Check status');
 await page.waitForSelector('::-p-text(Email accepted for delivery)');
 const calls=await page.evaluate(()=>window.calls);
 assert.deepEqual(calls[0][1],{assignment:'all',search:'Riverstone'});
 assert.deepEqual(calls[1].slice(0,3),['send','16','reset']);
 assert.equal(calls[1].length,4);
 assert.deepEqual(calls[2],['check','q1']);
 await click('Done');
 await page.setViewport({width:360,height:640});
 await visit(0);
 assert.equal(await page.$$eval('#root button',list=>list.length),1);
 await page.click('[aria-label="Account help for Riverstone Textiles"]');
 await page.waitForSelector('input[type=radio]');
 await page.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));
 assert.equal(await page.$eval('[role=dialog]',el=>el.scrollWidth<=el.clientWidth),true);
 if(process.env.ACCESS_UI_SHOTS)await page.screenshot({path:process.env.ACCESS_UI_SHOTS+'/narrow.png'});
 await click('Send sign-in link');
 await page.waitForSelector('::-p-text(Email queued)');
 assert.deepEqual(await page.evaluate(()=>window.calls[0].slice(0,3)),['send','15','login']);
 await visit(10);
 assert.equal(await page.$$eval('#root button',list=>list.length),0);
});
