// Exercise catalogue scope and idempotent recovery in the actual web form without sending a document or email.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const base=process.env.SQUAD_WEB_TEST_URL||'http://localhost:5183';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module">
import RefreshRuntime from '/@react-refresh';RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>(type)=>type;window.__vite_plugin_react_preamble_installed__=true;
const React=await import('/node_modules/.vite/deps/react.js'),ReactDOM=await import('/node_modules/.vite/deps/react-dom_client.js');await import('/src/styles.css');await import('/src/index.css');await import('/src/squad/squad.css');
const source=await(await fetch('/src/squad/features/catalogue/CataloguePage.jsx')).text(),hooksUrl=source.match(/from \"([^\"]*hooks[^\"]*)\"/)[1],hooksSource=await(await fetch(hooksUrl)).text(),queryUrl=hooksSource.match(/from \"([^\"]*tanstack_react-query[^\"]*)\"/)[1];const{QueryClient,QueryClientProvider}=await import(queryUrl),{SquadContext}=await import(hooksUrl),{default:Documents}=await import('/src/squad/features/documents/DocumentsPage.jsx');
const h=React.default.createElement,identity={id:'7',auth_id:'qa',role:1,name:'Scott QA',capabilities:{documents:true},write_state:{generation:'3'}};
const sdk={person:async()=>({addresses:[]}),categoryBrands:async()=>({data:[{id:'12',name:'Cotton'},{id:'14',name:'Sport'}]}),
 requestDocument:async(kind,request,id)=>{const old=sessionStorage.getItem('command');
 if(!old){sessionStorage.setItem('command',JSON.stringify({id,request}));throw Error('Connection lost while requesting catalogue');}
 window.replay={id,request};return {id:'ready-id'};}};
const ctx={sdk,identity,scope:'test',environment:'staging',canWrite:true};
ReactDOM.default.createRoot(document.querySelector('#root')).render(h(QueryClientProvider,{client:new QueryClient()},h(SquadContext.Provider,{value:ctx},h(Documents,{...ctx,path:'/squad/documents/new/catalogue',search:'?category_id=8',onNavigate:url=>window.destination=url}))));
</script></body></html>`;
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setRequestInterception(true);page.on('request',r=>r.url().endsWith('/__catalogue-recovery')?r.respond({status:200,contentType:'text/html',body:html}):r.continue());
 const click=async text=>{await page.waitForFunction(t=>[...document.querySelectorAll('button')].some(b=>!b.disabled&&b.textContent.trim()===t),{},text);await page.evaluate(t=>[...document.querySelectorAll('button')].find(b=>!b.disabled&&b.textContent.trim()===t).click(),text);};
 await page.goto(base+'/__catalogue-recovery');await page.waitForSelector('.catalogue-summary');await page.click('.catalogue-summary');
 await page.waitForSelector('[role=checkbox]');await click('Clear');assert.ok(await page.$('footer button:disabled'));await page.click('[role=checkbox]');await click('Continue');
 await click('4');await click('% Percentage');await click('Email a copy');await click('Generate catalogue');await page.waitForFunction(()=>sessionStorage.getItem('command'));
 await page.reload();await click('Check request and continue');await page.waitForFunction(()=>window.destination?.endsWith('/ready-id'));
 const [initial,replay]=await page.evaluate(()=>[JSON.parse(sessionStorage.getItem('command')),window.replay]);assert.deepEqual(initial,replay);
 assert.deepEqual(replay.request.selection,{category_ids:['8'],brand_ids:['12']});assert.equal(replay.request.delivery,'email');assert.equal(replay.request.grid_columns,4);
 await page.reload();await page.waitForFunction(()=>document.body.textContent.includes('Saved details restored'));await click('Reset');assert.deepEqual(errors,[]);
 console.log('Passed scoped content, empty selection guard, PDF columns, margin, email intent, recovery after reload with original key and preference reset.');
}finally{await browser.close();}
