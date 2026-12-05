// Actual catalogue integration with an explicit local SDK. No hosted data/session or writes.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.SQUAD_WEB_TEST_URL||'http://localhost:5183';assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module">
import RefreshRuntime from '/@react-refresh';RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>(type)=>type;window.__vite_plugin_react_preamble_installed__=true;
const React=await import('/node_modules/.vite/deps/react.js'),ReactDOM=await import('/node_modules/.vite/deps/react-dom_client.js');await import('/src/styles.css');await import('/src/index.css');await import('/src/squad/squad.css');
const source=await(await fetch('/src/squad/features/catalogue/CataloguePage.jsx')).text(),hooksUrl=source.match(/from \"([^\"]*hooks[^\"]*)\"/)[1],hooksSource=await(await fetch(hooksUrl)).text(),queryUrl=hooksSource.match(/from \"([^\"]*tanstack_react-query[^\"]*)\"/)[1];const{QueryClient,QueryClientProvider}=await import(queryUrl),{SquadContext}=await import(hooksUrl),{default:CataloguePage}=await import('/src/squad/features/catalogue/CataloguePage.jsx');
const h=React.default.createElement,origin='https://scvojtvgnkmbupvyslmb.supabase.co',products=['Everyday polo','Crew tee','Training top'].map((name,i)=>({id:String(i+1),name,images:[{resource:'rmp_classes',record_id:String(i+1),field:'images',pointer:'/0',status:'ready'}]}));window.__calls=[];
const sdk={readyMadeShare:async(id,b,c)=>({class_id:id,brand_id:b,category_id:c,class_name:'Polo '+id,brand_name:'Scott',category_name:'Everyday',color_name:'Grey',image:null,stock:{state:'complete',items:[]}}),readyMadeDetail:async id=>({id,name:'Polo '+id,images:[{resource:'rmp_classes',record_id:id,field:'image_2',status:'ready'}]}),categoryBrands:async()=>({data:[{id:"8",name:"Scott"}]}),readyMadeVariants:async()=>({data:[]}),readyMade:async(filters,customer,page)=>{window.__calls.push({filters,customer,page});return{data:Array.from({length:21},(_,i)=>({...products[i%3],id:String(i+1)})),next_cursor:null};},catalogueOptions:async kind=>({data:kind==='brands'?[{id:'8',name:'Scott'}]:[{id:'9',name:'Everyday'}],next_cursor:null}),mediaGrants:async refs=>({references:refs.map(ref=>({...ref,status:'ready',content_type:'image/png',url:origin+'/storage/v1/object/sign/canto-media/integration.png?token=local'}))})};
function Fixture(){const[id,setId]=React.default.useState('3');window.__switchIdentity=setId;const identity={id,role:3,capabilities:{catalogue:true,configure:true,place_orders:true}};return h(SquadContext.Provider,{value:{sdk,identity,scope:'fixture:'+id,canWrite:false,environment:'staging'}},h('main',{className:'squad-app p-4'},h(CataloguePage,{sdk,identity,environment:'staging',canWrite:false,search:'?type=ready-made',onNavigate:()=>{}})));}ReactDOM.default.createRoot(document.getElementById('root')).render(h(QueryClientProvider,{client:new QueryClient()},h(Fixture)));
</script></body></html>`;
const browser=await puppeteer.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:390,height:844});await page.setRequestInterception(true);page.on('request',r=>r.url().includes('/__catalogue-share')?r.respond({status:200,contentType:'text/html',body:html}):r.url().includes('/integration.png')?r.respond({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:fs.readFileSync(new URL('../../apps/admin/public/brand-logo.png',import.meta.url))}):r.continue());await page.goto(base+'/__catalogue-share');
 const click=async text=>{await page.waitForFunction(text=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()===text&&!b.disabled),{},text);await page.evaluate(text=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===text&&!b.disabled).click(),text);};
 await page.waitForSelector('.rm-grid .rm-card');
 await page.click('.rm-grid .rm-card');
 const checkbox='.rm-collection-header input[type=checkbox]';
 await page.waitForSelector('.rm-check');await page.click('.rm-check');
 const count=n=>page.waitForFunction(n=>document.querySelector('.rm-selection strong')?.textContent===n+' selected',{},n);
 await count(1);await page.click(checkbox);await count(21);await page.click(checkbox);await count(0);
 await click('Undo');await count(21);await click('Quick Share');
 await page.waitForSelector('[role=dialog]');
 await page.waitForSelector('a[download="product-photos-and-details.zip"]');
 const bytes=await page.$eval('a[download]',async el=>new Uint8Array(await (await fetch(el.href)).arrayBuffer()).slice(0,2).join(','));
 assert.equal(bytes,'80,75');
 await click('Continue to product details');await page.waitForSelector('a[download="product-details.txt"]');
 assert.match(await page.$eval('.rm-share-text',n=>n.textContent),/Stock by size/);
 await click('Next batch');await page.waitForFunction(()=>document.body.textContent.includes('Products 21–21 of 21'));
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('[role=dialog]'));
 await page.screenshot({path:'/tmp/squad-catalogue-sharing-mobile.png'});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.evaluate(()=>window.__switchIdentity('4'));
 await page.waitForFunction(()=>!document.querySelector('.rm-selection'));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,checks:['accessible_individual_selection','whole_collection_toggle_and_undo','selection_over_twenty','share_batches','zip_bytes','identity_change_clears_selection','mobile_no_overflow']}));
}finally{await browser.close();}
