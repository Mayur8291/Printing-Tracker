/** Coordinated DOC contract for the two reviewed Squad targets only.
 * This permits terms-only MIME handling; server role/write/idempotency gates
 * remain authoritative. It does not enable mail, push, cutover or business writes.
 * Environment variables cannot widen this exact-target MIME extension. */
export const CATALOGUE_DOC_RELEASE_CODE_READY:boolean=true;
const reviewedTargets:Readonly<Record<string,boolean>>=Object.freeze({
  'https://scvojtvgnkmbupvyslmb.supabase.co':true,
  'https://levwrmvqdntngeasrtnb.supabase.co':true,
});
export function catalogueDocReleaseEnabled(url:string):boolean{
  return CATALOGUE_DOC_RELEASE_CODE_READY&&Object.prototype.hasOwnProperty.call(reviewedTargets,url)&&reviewedTargets[url]===true;
}
