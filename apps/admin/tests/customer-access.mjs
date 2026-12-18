// Run from apps/admin with node --test tests/customer-access.mjs.
// Real application, router and Supabase SDK. All external HTTP is intercepted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'vite';
import puppeteer from 'puppeteer';

const host = 'https://fixture.supabase.co';
const customer = { id:'00000000-0000-4000-a000-000000000003', email:'buyer@example.invalid', role:'sa_app' };
const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
const session = {
  access_token: [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub:customer.id, role:customer.role, exp:Math.floor(Date.now()/1000)+3600 }), 'ZmFrZQ'].join('.'),
  refresh_token:'fixture-only', expires_in:3600, user:customer, token_type:'bearer',
};
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

test('ScottOne email gate, password, mobile-width codes and staff links', {timeout:120000}, async t => {
  const server = await createServer({
    envDir:false,
    define:Object.fromEntries(Object.entries({ VITE_SUPABASE_URL_PRODUCTION:host, VITE_SUPABASE_ANON_KEY_PRODUCTION:'fixture', VITE_SUPABASE_URL:host, VITE_SUPABASE_URL_STAGING:host, VITE_SUPABASE_ANON_KEY:'fixture', VITE_SUPABASE_ANON_KEY_STAGING:'fixture' }).map(([k,v])=>['import.meta.env.'+k, JSON.stringify(v)])),
    server:{host:'127.0.0.1',port:0,strictPort:false},
  });
  t.after(()=>server.close());
  await server.listen();
  const base = server.resolvedUrls.local[0];
  const browser = await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH || (existsSync(chrome)?chrome:undefined)});
  t.after(()=>browser.close());
  const errors = [], calls = [];
  let pendingApproval = false;
  const page = await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.setRequestInterception(true);
  page.on('request',req=>{
    const url = new URL(req.url());
    if(url.origin===new URL(base).origin || url.protocol==='data:')return void req.continue();
    if(url.origin!==host){errors.push('Unexpected origin '+url.origin);return void req.abort();}
    const reply=(data,status=200)=>req.respond({
      status,contentType:'application/json',
      headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,GET,OPTIONS'},
      body:JSON.stringify(data),
    });
    if(req.method()==='OPTIONS')return void reply({});
    const body=JSON.parse(req.postData()||'{}');
    calls.push({path:url.pathname,body});
    switch(url.pathname){
      case '/functions/v1/squad-auth-discover': {
        const local = body.email.split('@')[0];
        if(local==='down')return void reply({error:'SERVICE_UNAVAILABLE'},503);
        if(local==='limited')return void reply({error:'RATE_LIMITED'},429);
        return void reply({next:({missing:'not_found',staff:'staff',pending:'get_help',code:'code_only'})[local]||'sign_in'});
      }
      case '/functions/v1/squad-account/login/request':return void reply({accepted:true,retry_after:2});
      case '/functions/v1/squad-account/login/verify':
        if(body.ticket==='1'.repeat(64)||body.code==='01234567')return void reply({access_token:session.access_token,refresh_token:session.refresh_token});
        return void reply({error:'INVALID_OR_EXPIRED_CODE'},400);
      case '/functions/v1/squad-account/recovery/link-complete':return void reply({completed:true});
      case '/auth/v1/token':return void reply({error:'invalid_grant'},400);
      case '/auth/v1/user':return void reply(customer);
      case '/rest/v1/rpc/v1_self_account_status':return void reply({state:'pending_approval'});
      case '/rest/v1/rpc/v1_me':
        if(pendingApproval)return void reply({code:'28000',message:'Session ineligible'},403);
        return void reply({id:'3',role:3,auth_id:customer.id,capabilities:{},version:'1'});
      case '/rest/v1/rpc/v1_app_bootstrap':return void reply({api_version:1,update_required:false});
      default:return void reply({data:[]});
    }
  });
  const open=async(path='')=>{await page.goto(base+path,{waitUntil:'domcontentloaded'});await page.waitForSelector('#access-title',{timeout:30000});};
  async function click(label){
    await page.waitForFunction(s=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()===s&&!b.disabled),{},label);
    await page.evaluate(s=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===s&&!b.disabled).click(),label);
  }
  const wait=word=>page.waitForFunction(s=>document.body.innerText.includes(s),{},word);
  const fill=async(selector,value)=>{
    await page.waitForSelector(selector+':enabled');
    await page.click(selector,{clickCount:3});
    await page.keyboard.press('Backspace');await page.keyboard.type(value);
  };
  const discover=async(address)=>{await fill('#login-email',address);await page.keyboard.press('Enter');};
  async function checkLayout(label){
    assert.equal(await page.evaluate(()=>[document.documentElement,document.querySelector('main')].some(el=>el.scrollWidth>el.clientWidth)),false);
    if(process.env.CUSTOMER_ACCESS_SCREENSHOTS)await page.screenshot({path:process.env.CUSTOMER_ACCESS_SCREENSHOTS+'/'+label+'.png'});
  }
  await page.setViewport({width:1280,height:860});
  await open();await checkLayout('email');
  await click('I forgot my email');await wait('info@scottinternational.com');await click('Back to sign in');
  await discover('bad');await wait('Enter a valid');assert.equal(calls.length,0);
  for(const [name,text] of [['missing','find an account'],['down','check your email'],['limited','Too many'],['pending','Check your invitation']]){
    await discover(name+'@example.invalid');await wait(text);
    assert.equal(await page.$('#login-password'),null);
    assert.equal(await page.$('#account-email'),null);
  }
  await discover('staff@example.invalid');await wait('Printing Tracker staff password help');
  assert.equal((await page.content()).includes('Email me a sign-in code'),false);
  await click('Printing Tracker staff password help');
  await wait('Request password reset');
  assert.equal(await page.$('#login-password'),null);
  assert.equal(await page.$eval('#login-email',el=>el.value),'staff@example.invalid');
  await click('Back to sign in');await wait('I forgot my email');
  await discover('BUYER@EXAMPLE.INVALID');await wait('Welcome back');
  assert.deepEqual(calls.at(-1).body,{email:customer.email,surface:'web'});
  await checkLayout('password');
  await fill('#login-password','wrong-password');await click('Sign in');await wait('Check your password');
  await click('Reset password');await page.waitForSelector('#account-email');
  assert.equal(await page.$eval('#account-email',el=>el.value),customer.email);
  await click('Back to sign in');
  await page.setViewport({width:360,height:680});
  await discover('code@example.invalid');await wait('Welcome back');assert.equal(await page.$('#login-password'),null);
  await click('I already have a code');await wait('Enter your code');await click('Change');
  assert.equal(calls.filter(c=>c.path.endsWith('login/request')).length,0);
  await discover(customer.email);await click('Email me a sign-in code');await wait('Enter your code');
  await checkLayout('code');
  await fill('#login-code','00000000');await click('Verify and sign in');await wait('incorrect or expired');
  await click('Resend code');await wait('Request another code');
  assert.equal(calls.filter(c=>c.path.endsWith('login/request')).length,2);
  await fill('#login-code','0123 4567');await click('Verify and sign in');
  await page.waitForFunction(()=>location.pathname==='/squad/home');
  await open('account/sign-in-link#ticket='+'1'.repeat(64));await wait('already signed in');
  await page.evaluate(()=>localStorage.clear());
  await open('account/reset-link#ticket='+'2'.repeat(64));
  assert.equal(new URL(page.url()).hash,'');await checkLayout('reset');
  await fill('#link-password','12 characters');await fill('#link-confirm','not matching');await click('Update password');await wait('Check both fields');
  assert.equal(calls.filter(c=>c.path.endsWith('link-complete')).length,0);
  await fill('#link-confirm','12 characters');await click('Update password');await wait('Password updated');
  assert.equal(calls.at(-1).body.ticket,'2'.repeat(64));
  await open('account/sign-in-link#ticket=bad');await wait('Link unavailable');
  await open('account/sign-in-link#ticket='+'0'.repeat(64));
  await click('Continue to ScottOne');await wait('Link unavailable');
  await open('account/sign-in-link#ticket='+'1'.repeat(64));
  await wait('Continue to ScottOne');await checkLayout('sign-in-link');assert.equal(new URL(page.url()).hash,'');
  assert.equal(calls.some(c=>c.body.ticket==='1'.repeat(64)),false);
  await click('Continue to ScottOne');await page.waitForFunction(()=>location.pathname==='/squad/home');
  assert.equal(calls.filter(c=>c.body.ticket==='1'.repeat(64)).length,1);
  pendingApproval=true;
  await page.reload({waitUntil:'domcontentloaded'});
  await wait('awaiting approval');
  assert.equal(await page.$('.squad-app'),null);
  assert.deepEqual(errors,[]);
});
