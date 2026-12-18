/** Unwired cryptographic prerequisite for a future verified email flow.
 * This does not authorize sending mail or changing an identity. The caller must
 * enforce proof attempts, ownership, sessions, generation and one-use in DB. */
export type EmailChangeProofBinding = Readonly<{
 requestId:string; attemptId:string; authId:string; sessionId:string; customerId:string;
 generation:string; ownershipEpoch:string; personVersion:string; oldEmail:string; newEmail:string; expiresAt:number;
}>;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const uint=/^(?:0|[1-9][0-9]{0,18})$/;
const positive=/^[1-9][0-9]{0,18}$/;
const email=/^[^\s\x00-\x1f\x7f<>;,"@]+@[^\s\x00-\x1f\x7f<>;,"@]+\.[^\s\x00-\x1f\x7f<>;,"@]+$/;
const maxBigint=9223372036854775807n;
const utf8=new TextEncoder();
const fields=['requestId','attemptId','authId','sessionId','customerId','generation','ownershipEpoch','personVersion','oldEmail','newEmail','expiresAt'] as const;
function validUint(value:unknown, nonzero=false):value is string {
 return typeof value==='string' && (nonzero?positive:uint).test(value) && BigInt(value)<=maxBigint;
}
function canonicalEmail(value:unknown):value is string {
 return typeof value==='string' && value.length<=254 && /^[\x21-\x7e]+$/.test(value) && value===value.trim().toLowerCase() && email.test(value);
}
function encode(binding:EmailChangeProofBinding,code:string):Uint8Array<ArrayBuffer> {
 if (!binding || typeof binding!=='object' || Array.isArray(binding) || Object.keys(binding).length!==fields.length
  || fields.some(field=>!Object.hasOwn(binding,field)) || ![binding.requestId,binding.attemptId,binding.authId,binding.sessionId].every(value=>typeof value==='string'&&uuid.test(value))
  || !validUint(binding.customerId,true) || !validUint(binding.generation) || !validUint(binding.ownershipEpoch,true) || typeof binding.personVersion!=='string'
  || !/^(?:0|[1-9][0-9]{0,18}):(?:0|[1-9][0-9]{0,18})$/.test(binding.personVersion)
  || !binding.personVersion.startsWith(binding.generation+':') || !validUint(binding.personVersion.split(':')[1])
  || !canonicalEmail(binding.oldEmail) || !canonicalEmail(binding.newEmail) || binding.oldEmail===binding.newEmail
  || !Number.isSafeInteger(binding.expiresAt) || binding.expiresAt<=0 || !/^\d{8}$/.test(code)) throw new Error('invalid_email_change_proof');
 return utf8.encode(JSON.stringify(['squad-email-change-destination-proof-v1',...fields.map(field=>binding[field]),code]));
}
function toHex(value:ArrayBuffer):string{return Array.from(new Uint8Array(value),n=>n.toString(16).padStart(2,'0')).join('');}
function fromHex(value:string):Uint8Array<ArrayBuffer>{return Uint8Array.from(value.match(/../g)!,part=>parseInt(part,16));}
export function emailChangeProof(secret:string){
 if(typeof secret!=='string'||utf8.encode(secret).byteLength<32)throw new Error('email_change_proof_unconfigured');
 const key=crypto.subtle.digest('SHA-256',utf8.encode('squad-email-change-key-v1\0'+secret)).then(raw=>crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']));
 return {
  async sign(binding:EmailChangeProofBinding,code:string,now:number):Promise<string>{
   const payload=encode(binding,code);
   if(!Number.isSafeInteger(now)||now<0||binding.expiresAt<=now||binding.expiresAt-now>15*60*1000)throw new Error('invalid_email_change_proof');
   return toHex(await crypto.subtle.sign('HMAC',await key,payload));
  },
  async verify(binding:EmailChangeProofBinding,code:string,tag:string,now:number):Promise<boolean>{
   try {
    const payload=encode(binding,code);
    if(!Number.isSafeInteger(now)||now<0||binding.expiresAt<=now||typeof tag!=='string'||!/^[0-9a-f]{64}$/.test(tag))return false;
    return await crypto.subtle.verify('HMAC',await key,fromHex(tag),payload);
   } catch {return false;}
  },
 };
}
