/** Prepared server-only target binding. No production factory imports this yet.
 * The probe must be supplied by a reviewed server adapter, never request JSON or
 * environment booleans. This checks observed evidence, not deployment authority.
 * SQL still owns atomic writer/session fences; this is not a transaction lock. */
export type EmailChangeTarget={
 /** releaseSha256 is the generated forward SQL byte SHA, not the review manifest SHA. */
 projectRef:string;releaseSha256:string;migrationSha256:string;catalogSha256:string;
 writerGraphSha256:string;ownershipSha256:string;grantsSha256:string;
};
export type EmailChangeTargetObservation=EmailChangeTarget&{
 observedAt:number;expiresAt:number;sourceCutover:boolean;entryAllowed:boolean;
};
export type EmailChangeTargetProbe=(signal:AbortSignal)=>Promise<unknown>;
const keys=['projectRef','releaseSha256','migrationSha256','catalogSha256','writerGraphSha256','ownershipSha256','grantsSha256'] as const;
const digest=/^[a-f0-9]{64}$/;
function validTarget(value:unknown):value is EmailChangeTarget{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const r=value as Record<string,unknown>;
 return (r.projectRef==='scvojtvgnkmbupvyslmb'||r.projectRef==='levwrmvqdntngeasrtnb')&&keys.slice(1).every(k=>typeof r[k]==='string'&&digest.test(r[k] as string));
}
/** Pin expected evidence in reviewed server composition. No cached success:
 * every operation obtains a fresh bounded observation. Probe errors are opaque.
 * In-flight/ambiguous operations remain recoverable through existing journals. */
export function emailChangeTargetGuard(expected:EmailChangeTarget,probe:EmailChangeTargetProbe,now:()=>number=Date.now){
 if(!validTarget(expected))throw Error('email_change_target_unavailable');
 const pinned=Object.freeze(Object.fromEntries(keys.map(k=>[k,expected[k]]))) as EmailChangeTarget;
 return async()=>{
  const abort=new AbortController();let expired=false;
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
   // A non-cooperative probe cannot hold this operation open. Its late result
   // is consumed by the race but can never authorize the guarded operation.
   const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{expired=true;abort.abort();reject(Error('email_change_target_unavailable'));},3000)});
   const value=await Promise.race([Promise.resolve().then(()=>probe(abort.signal)),timeout]);
   if(expired||abort.signal.aborted||!validTarget(value))throw Error();
   const r=value as EmailChangeTargetObservation,t=now();
   if(!Number.isSafeInteger(t)||!Number.isSafeInteger(r.observedAt)||!Number.isSafeInteger(r.expiresAt)
    ||r.observedAt>t||t-r.observedAt>30000||r.expiresAt<=t||r.expiresAt-r.observedAt>30000
    ||r.sourceCutover!==true||r.entryAllowed!==true||!keys.every(k=>r[k]===pinned[k]))throw Error();
  }catch{throw Error('email_change_target_unavailable');}finally{if(timer!==undefined)clearTimeout(timer);abort.abort();}
 };
}
