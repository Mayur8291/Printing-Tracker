/** Inactive server adapter. Verifies only the original token identity for an
 * exact, server-owned committed receipt lookup. Never authorizes a write or
 * replaces live-session checks. No private key, client token log or getUser call.
 * This adapter deliberately supports reviewed asymmetric ES256 projects only. */
type OriginalIdentity={authId:string;sessionId:string;expiresAt:number};
type Options={projectRef:string;fetch?:typeof fetch;now?:()=>number;crypto?:Crypto};
const projects=new Set(['scvojtvgnkmbupvyslmb','levwrmvqdntngeasrtnb']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function bytes(value:string){if(!value||!/^[A-Za-z0-9_-]+$/.test(value)||value.length%4===1)throw Error('Invalid token');const raw=atob(value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'='));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
function object(value:string){const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes(value)));if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid token');return data as Record<string,unknown>;}
export function createOriginalEmailReceiptVerifier(options:Options){
 if(!projects.has(options.projectRef))throw Error('Receipt verification configuration unavailable');
 const issuer=`https://${options.projectRef}.supabase.co/auth/v1`,endpoint=`${issuer}/.well-known/jwks.json`,request=options.fetch??fetch,now=options.now??Date.now,crypt=options.crypto??crypto;
 let cached:{until:number;keys:Map<string,CryptoKey>}|null=null,pending:Promise<Map<string,CryptoKey>>|null=null;
 async function readKeys(){
  if(cached&&cached.until>now())return cached.keys;
  if(pending)return pending;
  pending=(async()=>{const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000);try{
   const response=await request(endpoint,{method:'GET',redirect:'error',credentials:'omit',headers:{accept:'application/json'},signal:controller.signal});
   if(response.status!==200||!response.body||(response.url&&response.url!==endpoint))throw Error('Keys unavailable');
   const reader=response.body.getReader(),chunks:Uint8Array[]=[];let length=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>65536)throw Error('Keys unavailable');chunks.push(value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
   const body=new Uint8Array(length);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.byteLength}
   const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body));if(!data||!Array.isArray(data.keys)||data.keys.length<1||data.keys.length>16)throw Error('Keys unavailable');
   const keys=new Map<string,CryptoKey>(),seen=new Set<string>();
   for(const raw of data.keys){if(!raw||typeof raw!=='object'||Array.isArray(raw)||typeof raw.kid!=='string'||!raw.kid||raw.kid.length>200||seen.has(raw.kid))throw Error('Keys unavailable');seen.add(raw.kid);
    if(raw.alg!=='ES256')continue;
    if(raw.kty!=='EC'||raw.crv!=='P-256'||raw.d!==undefined||(raw.use!==undefined&&raw.use!=='sig')||(raw.key_ops!==undefined&&(!Array.isArray(raw.key_ops)||raw.key_ops.length!==1||raw.key_ops[0]!=='verify'))||typeof raw.x!=='string'||typeof raw.y!=='string'||bytes(raw.x).length!==32||bytes(raw.y).length!==32)throw Error('Keys unavailable');
    keys.set(raw.kid,await crypt.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:raw.x,y:raw.y,ext:true,key_ops:['verify']},{name:'ECDSA',namedCurve:'P-256'},false,['verify']));
   }
   if(!keys.size)throw Error('Keys unavailable');cached={until:now()+60000,keys};return keys;
  }finally{clearTimeout(timeout)}})();
  const work=pending;try{return await work}finally{if(pending===work)pending=null}
 }
 return {async verify(authorization:string):Promise<OriginalIdentity|null>{try{
  if(typeof authorization!=='string'||!authorization.startsWith('Bearer ')||authorization.length>16391)return null;
  const parts=authorization.slice(7).split('.');if(parts.length!==3)return null;
  const header=object(parts[0]),payload=object(parts[1]);
  if(Object.keys(header).some(k=>!['alg','kid','typ'].includes(k))||header.alg!=='ES256'||typeof header.kid!=='string'||!header.kid||header.kid.length>200||(header.typ!==undefined&&header.typ!=='JWT'))return null;
  const time=Math.floor(now()/1000);
  if(payload.iss!==issuer||payload.aud!=='authenticated'||payload.role!=='sa_app'||typeof payload.sub!=='string'||!uuid.test(payload.sub)||typeof payload.session_id!=='string'||!uuid.test(payload.session_id)||typeof payload.exp!=='number'||!Number.isSafeInteger(payload.exp)||payload.exp<=time||typeof payload.iat!=='number'||!Number.isSafeInteger(payload.iat)||payload.iat<0||payload.iat>time+30||payload.exp<=payload.iat||(payload.nbf!==undefined&&(typeof payload.nbf!=='number'||!Number.isSafeInteger(payload.nbf)||payload.nbf>time)))return null;
  const signature=bytes(parts[2]);if(signature.length!==64)return null;
  const key=(await readKeys()).get(header.kid);if(!key)return null;
  const valid=await crypt.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature,new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  // Key retrieval can outlast the original token. Recheck expiry after awaits.
  if(!valid||payload.exp<=Math.floor(now()/1000))return null;
  return {authId:payload.sub,sessionId:payload.session_id,expiresAt:payload.exp};
 }catch{return null}}};
}
