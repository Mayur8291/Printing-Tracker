import {drainPdf} from './drain.ts';
import {thumb} from './thumb.ts';
import {guarded,privateRpc} from '../_shared/scott-worker.ts';
import {catalogueDocReleaseEnabled} from '../_shared/squad-catalogue-doc-config.ts';
import {documentWorker,documentStorage} from '../squad-jobs/documents.ts';
const url=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const rpc=privateRpc(url,key);
const allow=catalogueDocReleaseEnabled(url);
const render=documentWorker(rpc,documentStorage(url,key,fetch,allow),allow,thumb);
Deno.serve(guarded(Deno.env.get('SQUAD_JOBS_SECRET'),()=>drainPdf(
 ()=>rpc('scott_claim_pdf',{}),render,undefined,Deno.env.get('SCOTT_PDF_SINGLE_CLAIM')!=='1')));
