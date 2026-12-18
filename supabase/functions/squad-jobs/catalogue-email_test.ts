import {catalogueEmail} from './catalogue-email.ts';
const assert=(v:unknown)=>{if(!v)throw Error('assertion failed')};
Deno.test('catalogue email is responsive, escaped, private and includes the exact expiry and download link',()=>{
 const m=catalogueEmail({company_name:'Northstar <script> & Co',pages:271,bytes:10*1048576,product_count:677,expires_at:'2026-11-27T03:39:00Z',download_url:'https://levwrmvqdntngeasrtnb.supabase.co/storage/v1/object/sign/squad-documents/g0/owner/doc/document.pdf?token=example'},false);
 assert(m.html.includes('max-width:560px')&&m.html.includes('Northstar &lt;script&gt; &amp; Co'));assert(!m.html.includes('<script>'));assert(m.text.includes('677 products')&&m.text.includes('27 Nov 2026'));assert(m.html.includes('Download catalogue'));assert(!m.text.includes('margin'));
});
Deno.test('catalogue emails never embed arbitrary download hosts or unsafe subjects',()=>{
 let failed=false;try{catalogueEmail({pages:1,bytes:100,download_url:'https://evil.example/file'},false)}catch{failed=true}assert(failed);
 const m=catalogueEmail({company_name:'Acme\r\nBcc: nobody',pages:1,bytes:100},true);assert(!m.subject.includes('\n'));assert(m.text.includes('attached'));
});
