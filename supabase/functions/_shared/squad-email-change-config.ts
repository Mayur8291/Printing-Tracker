/** Release code switch remains off. Environment configuration alone cannot
 * activate a writer. A later reviewed release may change this constant only
 * after target/ownership/ACL/provider prerequisites and validation pass. */
import type {EmailChangeTarget} from './squad-email-change-target.ts';
export const EMAIL_CHANGE_RELEASE_CODE_READY:boolean=false;
export type EmailChangeReleaseConfig={target:EmailChangeTarget;proofSecret:string};
export function preparedEmailRelease(get:(name:string)=>string|undefined):EmailChangeReleaseConfig|undefined{
 if(!EMAIL_CHANGE_RELEASE_CODE_READY||get('SQUAD_EMAIL_CHANGE_ENABLED')!=='true')return undefined;
 try{
  const raw=get('SQUAD_EMAIL_CHANGE_TARGET');if(!raw||raw.length>2048)return undefined;
  const target=JSON.parse(raw) as EmailChangeTarget;
  if(!target||typeof target!=='object'||Array.isArray(target)||Object.keys(target).sort().join(',')!=='catalogSha256,grantsSha256,migrationSha256,ownershipSha256,projectRef,releaseSha256,writerGraphSha256'
   ||!['scvojtvgnkmbupvyslmb','levwrmvqdntngeasrtnb'].includes(target.projectRef)
   ||Object.entries(target).some(([key,value])=>key!=='projectRef'&&(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value))))return undefined;
  const proofSecret=get('SQUAD_EMAIL_CHANGE_PROOF_SECRET');if(!proofSecret||proofSecret.length<32||proofSecret.length>4096)return undefined;
  return {target:Object.freeze({...target}),proofSecret};
 }catch{return undefined}
}
