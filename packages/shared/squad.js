/** Shared RPC transport for mobile and web. It never exposes a table interface. */
/** Validate banner IDs as decimal strings without losing integer precision. */
export function parseBannerDestination(destination) {
  const result={categoryId:null,brandId:null,classId:null};let count=0;
  for(const [source,target] of [['brand_id','brandId'],['category_id','categoryId'],['class_id','classId']]){
    const value=destination?.[source];
    if(value!=null){const id=String(value);if(!/^[1-9]\d*$/.test(id))return null;result[target]=id;count++;}
  }
  return count?result:null;
}

export class SquadError extends Error {
  constructor(error) {
    super(error.message || "The request could not be completed.");
    this.name = "SquadError";
    this.code = error.code || "TRANSPORT_ERROR";
    this.kind = ({"28000":"session", "42501":"forbidden", "PT409":"conflict", "40001":"conflict",
      "22023":"validation", "22P02":"validation", "22007":"validation", "23P01":"validation", "23505":"conflict", "54000":"validation", "P0002":"not_found", "55000":"unavailable", "SESSION_REQUIRED":"session", "FORBIDDEN":"forbidden", "NOT_FOUND":"not_found", "INVALID_REQUEST":"validation", "REQUEST_TOO_LARGE":"validation", "VERSION_CONFLICT":"conflict", "WRITE_UNAVAILABLE":"unavailable", "UPLOAD_NOT_FOUND":"conflict", "QUOTA_EXCEEDED":"unavailable", "INVALID_MEDIA":"validation", "INVALID_CSV":"validation", "TRANSFER_UNAVAILABLE":"unavailable", "MEDIA_UNAVAILABLE":"unavailable", "SERVICE_UNAVAILABLE":"unavailable", "INVALID_OR_EXPIRED_CODE":"validation", "ACCOUNT_REQUEST_CONFLICT":"conflict", "ACCOUNT_REQUEST_BUSY":"unavailable", "PROVIDER_UNAVAILABLE":"unavailable", "IDENTITY_CONFLICT":"conflict", "ACCOUNT_UNAVAILABLE":"unavailable"})[this.code] || "unexpected";
  }
}

// Positive list: binding a query signal must never make a command cancellable.
const CANCELLABLE_READS=new Set(`v1_dispatch_queue_search v1_push_health v1_sc_order_buyer v1_milestone_orders v1_coverage_audit v1_cache_validate v1_cache_revision v1_home_catalog v1_me v1_app_bootstrap v1_audit_list v1_base_product_get v1_banners_list v1_catalog_options v1_catalog_search_options v1_category_brands v1_catalog_tree v1_configuration_quote v1_configurator_options v1_coordinator_requests v1_coordinator_request_receipt v1_cutting_detail v1_cutting_queue v1_dashboard v1_order_stats v1_people_order_counts v1_dealer_cancel_eligibility v1_dealer_customer_item_get v1_dealer_stock v1_deliveries_list v1_delivery_failures v1_dispatch_detail v1_dispatch_queue v1_dispatch_queue_filtered v1_document_get v1_documents_list v1_factories_list v1_factory_queue v1_import_status v1_integration_get v1_job_get v1_jobs_list v1_jobsheets_list v1_mail_settings_read v1_milestones_list v1_milestone_progress v1_notifications_list v1_operational_items v1_order_get v1_order_item_get v1_checkout_quote_status v1_order_placement_receipt v1_orders_list v1_filter_counts v1_people_list v1_coordinator_customers v1_coordinator_customer_read v1_dealer_customer_count v1_person_get v1_payment_instructions v1_presets_list v1_product_images v1_production_progress v1_promotions_list v1_ratings_list v1_relationship_options v1_responsibilities_list v1_responsibility_get v1_rmp_detail v1_rmp_share v1_rmp_search v1_rmp_variants v1_sales_coordinator_metrics v1_sales_report v1_settings_read v1_tailor_earnings v1_tailor_leaderboard v1_tailor_work v1_task_assignees v1_task_get v1_tasks_list v1_work_metrics v1_warehouse_schedule_status v1_weekly_tailor_schedule_status v1_airtable_reports_status`.split(' '));
// React Native's AbortController polyfill may not provide throwIfAborted or reason.
function checkAborted(signal){
  if(!signal?.aborted)return;
  if(signal.reason!==undefined)throw signal.reason;
  const error=new Error('The operation was aborted');error.name='AbortError';throw error;
}

/** Keep a command's key and payload unchanged when retrying an uncertain response. */
export function createSquadClient(supabase, options = {}) {
  let discoveryCooldown;
  const readSignal=options.readSignal;
  const mutations=options.mutations??new Set();
  const features=options.features??{renditions:false,manifest:false};
  const changed=()=>{for(const listener of mutations){try{listener()}catch{}}};
  if(readSignal!==undefined && !(readSignal instanceof AbortSignal))throw new TypeError('A query AbortSignal is required.');
  const api = supabase.schema("canto_api");
  async function call(name, args = {}) {
    if(readSignal){
      if(!CANCELLABLE_READS.has(name)&&!(name==='v1_stock_reconciliation'&&['review','history'].includes(args.p_action)))throw new TypeError('Commands cannot run through a signal-bound read client.');
      checkAborted(readSignal);
    }
    const request=api.rpc(name,args);
    const { data, error } = await (readSignal?request.abortSignal(readSignal):request);
    checkAborted(readSignal);
    if (error) throw new SquadError(error);
    if(!CANCELLABLE_READS.has(name)&&name!=='v1_push_observe')changed();
    if(data&&typeof data==='object'&&['v1_home_catalog','v1_catalog_options','v1_category_brands','v1_rmp_search','v1_banners_list','v1_presets_list'].includes(name))Object.defineProperty(data,'__scottQuery',{value:{name,args},configurable:true});
    return data;
  }
  async function customerEmail(body) {
    if(readSignal)throw new TypeError('Commands cannot run through a signal-bound read client.');
    const {data,error}=await supabase.functions.invoke('scott-customer-email',{body});
    const messages={
      denied:'Sign in again as an administrator.',
      conflict:'This account has changed. Reopen the customer and check the registered email.',
      unavailable:'This account requires an identity review before its email can change.',
      taken:'This email is already in use. Check the address with the customer.',
      invalid:'Check the email address and reason.',
      limited:'Too many requests. Wait before requesting new codes.',
      delivery:'Could not send verification emails. Check the addresses and try again.',
      expired:'Verification has expired. Start again with new codes.',
      incorrect:'The codes did not match. Check both emails and try again.'
    };
    if(!error && (body.action==='request'?typeof data?.request_id==='string':data?.changed===true)){
      if(data.changed)changed();
      return data;
    }
    let code=data?.error;
    try { if(error)code=(await error.context.clone().json()).error; }catch{}
    if(Object.prototype.hasOwnProperty.call(messages,code))throw Object.assign(new Error(messages[code]),{kind:'email_change'});
    throw new Error('Check the current registered email before trying again.');
  }
  async function account(path, body) {
    if(readSignal){if(!['media/grants','media/manifest','documents/download'].includes(path))throw new TypeError('Commands cannot run through a signal-bound read client.');checkAborted(readSignal);}
    const {data,error}=await supabase.functions.invoke(`squad-account/${path}`,{body,...(readSignal?{signal:readSignal}:{})});
    checkAborted(readSignal);
    if(error){
      let code=error.code;
      try { code=(await error.context.clone().json()).error || code; } catch { /* Network errors have no HTTP body. */ }
      throw new SquadError({code:code||"TRANSPORT_ERROR",message:"The account request could not be completed."});
    }
    if(!['media/grants','media/manifest','documents/download','users/access-email/status','login/request','login/verify'].includes(path))changed();
    return data;
  }
  async function discover(email,surface) {
      const address=email.trim().toLowerCase();
      if(discoveryCooldown && Date.now()>=discoveryCooldown.until)discoveryCooldown=undefined;
      if(discoveryCooldown?.address===address)throw new SquadError({code:'DISCOVERY_LIMIT'});
      const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);
      let response;
      try {
        response=await supabase.functions.invoke('squad-auth-discover',{body:{email,surface},signal:abort.signal});
      } catch {
        throw new SquadError({code:abort.signal.aborted?'DISCOVERY_TIMEOUT':'DISCOVERY_NETWORK'});
      } finally {clearTimeout(timer)}
      const {data,error}=response;
      if(error?.context?.status===429){
        const now=Date.now();
        const retry=error.context.headers?.get?.('retry-after')?.trim();
        const ms=retry && /^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry||'')-now;
        discoveryCooldown={address,until:now+(Number.isFinite(ms)&&ms>0?ms:60000)};
        throw new SquadError({code:'DISCOVERY_LIMIT'});
      }
      if(abort.signal.aborted)throw new SquadError({code:'DISCOVERY_TIMEOUT'});
      if(error?.name==='FunctionsFetchError')throw new SquadError({code:'DISCOVERY_NETWORK'});
      if(error || !data || !(surface?['sign_in','code_only','not_found','get_help','staff']:['sign_in','register']).includes(data.next))throw new SquadError({code:'DISCOVERY_UNAVAILABLE',message:'Please try again.'});
      return {next:data.next};
  }
  async function login(body) {
    const current=await supabase.auth.getSession();
    if(current.error || current.data.session)throw new SquadError({code:'ACCOUNT_REQUEST_CONFLICT'});
    const result=await account('login/verify',body);
    if(!result?.access_token||!result.refresh_token)throw new SquadError({code:'INVALID_OR_EXPIRED_CODE'});
    const before=await supabase.auth.getSession();
    if(before.error||before.data.session)throw new SquadError({code:'ACCOUNT_REQUEST_CONFLICT'});
    const installed=await supabase.auth.setSession({access_token:result.access_token,refresh_token:result.refresh_token});
    if(installed.error||!installed.data.session)throw new SquadError({code:'SESSION_REQUIRED'});
  }
  async function mediaRead(path,references,settings={}) {
    if(path==='media/manifest'&&!features.manifest)path='media/grants';
    const input=references.map(({resource,record_id,field,pointer,variant})=>({resource,record_id,field,...(pointer!==undefined?{pointer}:{}),...(features.renditions&&variant&&!settings.download?{variant}:{})}));
    let result;
    try {result=await account(path,{references:input,...(path==='media/grants'?{download:settings.download??false}:{})});}
    catch(error){
      if(!['NOT_FOUND','INVALID_REQUEST','PGRST202'].includes(error.code))throw error;
      features.manifest=false;features.renditions=false;
      result=await account('media/grants',{references:input.map(({variant,...ref})=>ref),download:settings.download??false});
    }
    return {...result,references:result.references.map((ref,index)=>({...ref,...(references[index]?.variant?{variant:references[index].variant}:{})}))};
  }
  return Object.freeze({
    subscribeMutations: listener => {mutations.add(listener);return()=>mutations.delete(listener);},
    /** A new immutable client for this query only; the original remains unbound. */
    withSignal: (signal) => {if(!(signal instanceof AbortSignal))throw new TypeError('A query AbortSignal is required.');return createSquadClient(supabase,{readSignal:signal,mutations,features});},
    discoverAccount: email=>discover(email),
    discoverLogin: (email,surface)=>discover(email,surface),
    requestLoginCode: (email,requestId)=>account('login/request',{email,request_id:requestId}),
    verifyLoginCode: (email,code)=>login({email,code}),
    verifyLoginLink: ticket=>login({ticket}),
    completeResetLink: (ticket,password,requestId)=>account('recovery/link-complete',{ticket,password,request_id:requestId}),
    sendCustomerAccessEmail: (customerId,purpose,requestId)=>account('users/access-email',{customer_id:customerId,purpose,request_id:requestId}),
    customerAccessEmailStatus: receiptId=>account('users/access-email/status',{receipt_id:receiptId}),
    requestRegistration: (email,profile,requestId) => account("register",{action:"request",request_id:requestId,email,profile}),
    completeRegistration: (proof) => account("register",{action:"complete",request_id:proof.requestId,email:proof.email,code:proof.code,password:proof.password}),
    requestConfirmation: (email,requestId) => account("confirm",{action:"request",request_id:requestId,email}),
    completeConfirmation: (proof) => account("confirm",{action:"complete",request_id:proof.requestId,email:proof.email,code:proof.code,password:proof.password}),
    requestRecovery: (email,requestId) => account("recovery",{action:"request",request_id:requestId,email}),
    completeRecovery: (proof) => account("recovery",{action:"complete",request_id:proof.requestId,email:proof.email,code:proof.code,password:proof.password}),
    invitePerson: (id,requestId) => account("users/invite",{action:"request",request_id:requestId,user_id:id}),
    acceptInvitation: (proof) => account("users/invite",{action:"complete",request_id:proof.requestId,email:proof.email,code:proof.code,password:proof.password}),
    requestEmailChange: (flowId,destination,expectedVersion) => account("email-change/request",{flow_id:flowId,destination,expected_version:expectedVersion}),
    completeEmailChange: (flowId,requestKey,code) => account("email-change/complete",{flow_id:flowId,request_key:requestKey,code}),
    me: () => call("v1_me"),
    closeAccount: (confirmation,command) => call("v1_account_close",{p_confirmation:confirmation,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    saveDevice: (installationId,platform,token,command) => call("v1_device_save",{p_installation_id:installationId,p_platform:platform,p_token:token,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    removeDevice: (id,command) => call("v1_device_remove",{p_id:id,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    notifications: (id = null,page = {}) => call("v1_notifications_list",{p_id:id,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    observePush: (id,generation,kind) => call('v1_push_observe',{p_id:id,p_generation:generation,p_kind:kind}),
    pushHealth: days => call('v1_push_health',{p_days:days}),
    notificationFromPush: async (payload,projectRef) => {
      if(!payload || payload.project_ref!==projectRef || !["scvojtvgnkmbupvyslmb","levwrmvqdntngeasrtnb"].includes(projectRef)
        || typeof payload.notification_id!=="string" || !/^[1-9][0-9]{0,18}$/.test(payload.notification_id)
        || typeof payload.generation!=="string" || !/^[0-9]{1,19}$/.test(payload.generation)
        || (payload.notification_id.length===19&&payload.notification_id>"9223372036854775807") || (payload.generation.length===19&&payload.generation>"9223372036854775807"))return null;
      try {
        const page=await call("v1_notifications_list",{p_id:payload.notification_id,p_cursor:null,p_limit:1,p_generation:payload.generation});
        return page.data[0]??null;
      } catch(error) { if(error instanceof SquadError&&["PT409","40001"].includes(error.code))return null;throw error; }
    },
    reserveTransferUpload: (kind,resource,file,idempotencyKey) => account("transfers/uploads",{kind,resource,file,idempotency_key:idempotencyKey}),
    verifyTransferUpload: (id) => account("transfers/verify",{id}),
    requestImport: (kind,request,idempotencyKey) => call("v1_import_request",{p_kind:kind,p_request:request,p_idempotency_key:idempotencyKey}),
    transfers: (page = {}) => call("v1_import_status",{p_id:null,p_cursor:page.cursor??null,p_limit:page.limit??25}),
    legacyImportHistory: (kind,page = {}) => call("v1_import_status",{p_id:null,p_cursor:page.cursor??null,p_limit:page.limit??25,p_legacy_kind:kind}),
    transfer: (id,page = {}) => call("v1_import_status",{p_id:id,p_cursor:page.cursor??null,p_limit:page.limit??25}),
    requestExport: (resource,request,idempotencyKey) => call("v1_export_request",{p_resource:resource,p_request:request,p_idempotency_key:idempotencyKey}),
    downloadTransfer: (id) => account("transfers/download",{id}),
    reviewStock: (dealerId,filters = {},page = {}) => call("v1_stock_reconciliation",{p_dealer_id:dealerId,p_action:"review",p_request:filters,p_cursor:page.cursor??null,p_limit:page.limit??25}),
    rebuildStockCounters: (dealerId,receipts,reason,idempotencyKey) => call("v1_stock_reconciliation",{p_dealer_id:dealerId,p_action:"rebuild",p_request:{receipts:receipts.map(r=>({id:r.id,expected_version:r.expectedVersion})),reason,idempotency_key:idempotencyKey},p_cursor:null,p_limit:25}),
    stockReconciliationHistory: (dealerId,receiptId = null,page = {}) => call("v1_stock_reconciliation",{p_dealer_id:dealerId,p_action:"history",p_request:receiptId?{receipt_id:receiptId}:{},p_cursor:page.cursor??null,p_limit:page.limit??25}),
    reconcileIntegration: (provider,scope,idempotencyKey,cursor = null) => call("v1_integration_reconcile",{p_provider:provider,p_scope:scope,p_cursor:cursor,p_idempotency_key:idempotencyKey}),
    integrationProgress: (id) => call("v1_integration_get",{p_id:id}),
    previewCutover: (acceptanceId = null) => call("v1_cutover_preview",{p_acceptance_id:acceptanceId}),
    commitCutover: (acceptanceId,expectedVersion,idempotencyKey) => call("v1_cutover_commit",{p_acceptance_id:acceptanceId,p_expected_version:expectedVersion,p_idempotency_key:idempotencyKey}),
    mailSettings: () => call("v1_mail_settings_read"),
    saveMailSettings: (kind,recipientIds,command) => call("v1_mail_settings_save",{p_kind:kind,p_recipient_ids:recipientIds,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    warehouseSchedule: () => call("v1_warehouse_schedule_status"),
    configureWarehouseSchedule: (enabled,command) => call("v1_warehouse_schedule_configure",{p_enabled:enabled,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    weeklyTailorSchedule: () => call("v1_weekly_tailor_schedule_status"),
    configureWeeklyTailorSchedule: (enabled,command) => call("v1_weekly_tailor_schedule_configure",{p_enabled:enabled,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    airtableReports: () => call("v1_airtable_reports_status"),
    configureAirtableReports: (enabled,command) => call("v1_airtable_reports_configure",{p_enabled:enabled,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    requestAirtableReports: (family,ids,idempotencyKey) => call("v1_airtable_reports_request",{p_family:family,p_ids:ids,p_idempotency_key:idempotencyKey}),
    requestDocument: (kind,request,idempotencyKey) => call("v1_document_request",{p_kind:kind,p_request:request,p_idempotency_key:idempotencyKey}),
    documents: (filters = {},page = {}) => call("v1_documents_list",{p_kind:filters.kind??null,p_state:filters.state??null,p_legacy:filters.legacy??false,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    document: (id) => call("v1_document_get",{p_id:id}),
    reserveDocumentAttachment: (file,idempotencyKey) => account("documents/attachments",{file,idempotency_key:idempotencyKey}),
    verifyDocumentAttachment: (uploadId,command) => account("media/verify",{upload_id:uploadId,expected_version:command.expectedVersion,idempotency_key:command.idempotencyKey}),
    verifyLegacyDocumentAttachment: (uploadId,command) => account("documents/attachments/verify",{upload_id:uploadId,expected_version:command.expectedVersion,idempotency_key:command.idempotencyKey}),
    finalizeDocumentAttachment: (uploadId,command) => account("documents/attachments/finalize",{upload_id:uploadId,expected_version:command.expectedVersion,idempotency_key:command.idempotencyKey}),
    retryCatalogueEmail: (id) => call("v1_catalogue_email_retry",{p_id:id}),
    downloadDocument: (id) => account("documents/download",{id}),
    deliveryFailures: (page = {}) => call("v1_delivery_failures",{p_cursor:page.cursor??null,p_limit:page.limit??30}),
    reserveMediaUpload: (target,file,command) => account("media/uploads",{target,file,expected_version:command.expectedVersion,idempotency_key:command.idempotencyKey}),
    verifyMediaUpload: (uploadId,command) => account("media/verify",{upload_id:uploadId,expected_version:command.expectedVersion,idempotency_key:command.idempotencyKey}),
    setAccountStatus: (id,action,reason,command) => account("users/status",{user_id:id,action,reason,expected_version:command.expectedVersion,idempotency_key:command.idempotencyKey}),
    finalizeMediaUpload: (uploadId,command) => account("media/finalize",{upload_id:uploadId,expected_version:command.expectedVersion,idempotency_key:command.idempotencyKey}),
    detachMedia: (target,reason,command) => call("v1_media_detach",{p_target:target,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    validateCache: queries => call('v1_cache_validate',{p_queries:queries}),
    cacheRevision: async () => {const result=await call('v1_cache_revision');features.renditions=result.renditions===true;features.manifest=result.manifest===true;return result;},
    mediaManifest: (references) => mediaRead('media/manifest',references),
    mediaGrants: (references,options={}) => mediaRead('media/grants',references,options),
    jobs: (state = null,page = {}) => call("v1_jobs_list", {p_state:state,p_cursor:page.cursor??null,p_limit:page.limit??25}),
    job: (id) => call("v1_job_get", {p_id:id}),
    retryJob: (id,reason,command) => call("v1_job_retry", {p_id:id,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    audit: (filters = {},page = {}) => call("v1_audit_list", {p_kind:filters.kind??null,p_entity_id:filters.entityId??null,p_cursor:page.cursor??null,p_limit:page.limit??25}),
    bootstrap: (platform,version = null) => call("v1_app_bootstrap", {p_platform:platform,p_version:version}),
    saveCapabilities: (id,features,reason,command) => call("v1_person_capabilities_save", {p_id:id,p_features:features,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    promotions: (filters = {},page = {}) => call("v1_promotions_list", {p_filters:filters,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    banners: (page = {}) => call("v1_banners_list", {p_cursor:page.cursor??null,p_limit:page.limit??30}),
    settings: (group,page = {}) => call("v1_settings_read", {p_group:group,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    saveSettings: (group,id,fields,reason,command) => call("v1_settings_save", {p_group:group,p_id:id,p_fields:fields,p_reason:reason,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    saveProfile: (fields, command) => call("v1_profile_save", {
      p_fields: fields, p_expected_version: command.expectedVersion,
      p_idempotency_key: command.idempotencyKey
    }),
    coordinatorCustomers: (filters = {}, page = {}) => call("v1_coordinator_customers", {
      p_filters: filters, p_cursor: page.cursor ?? null, p_limit: page.limit ?? 30
    }),
    coordinatorCustomerHistory: (customerId, filters = {}, page = {}) => call("v1_coordinator_customer_read", {
      p_customer_id:customerId, p_order_id:null, p_item_id:null, p_section:null,
      p_filters:filters, p_cursor:page.cursor ?? null, p_limit:page.limit ?? 15
    }),
    coordinatorCustomerOrder: (customerId, orderId, page = {}) => call("v1_coordinator_customer_read", {
      p_customer_id:customerId, p_order_id:orderId, p_item_id:null, p_section:null,
      p_filters:{}, p_cursor:page.cursor ?? null, p_limit:page.limit ?? 12
    }),
    coordinatorCustomerItem: (customerId, orderId, itemId, section = "quantities", page = {}) => call("v1_coordinator_customer_read", {
      p_customer_id:customerId, p_order_id:orderId, p_item_id:itemId, p_section:section,
      p_filters:{}, p_cursor:page.cursor ?? null, p_limit:page.limit ?? 30
    }),
    async filterCounts(queries) {
      // Equal options across rails share a query. Large selectors are read sequentially.
      const pending=new Map(), result=Object.create(null);
      for (const {source,args,key} of queries) {
        const id=JSON.stringify([source,args]);
        if (!pending.has(id)) pending.set(id,{source,args,key,keys:[]});
        pending.get(id).keys.push(key);
      }
      const unique=Array.from(pending.values());
      for (let i=0;i<unique.length;i+=20) {
        const batch=unique.slice(i,i+20);
        const {counts}=await call("v1_filter_counts",{p_queries:batch.map(({source,args,key})=>({source,args,key}))});
        for (const {key,keys} of batch) {
          const value=counts?.[key];
          if (typeof value==="string" && /^[0-9]+$/.test(value)) for (const alias of keys) result[alias]=value;
        }
      }
      return result;
    },
    people: (filters = {}, page = {}) => call("v1_people_list", {
      p_role: filters.role ?? null, p_search: filters.search ?? "",
      p_cursor: page.cursor ?? null, p_limit: page.limit ?? 30,
      p_filters:Object.fromEntries(Object.entries(filters).filter(([key])=>key!=="role"&&key!=="search"))
    }),
    person: (id) => call("v1_person_get", { p_id: id }),
    savePerson: (id,role,fields,command) => call("v1_person_save", {p_id:id,p_role:role,p_fields:fields,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    saveFactoryTeam: (id,role,fields,command) => call("v1_factory_team_save", {p_id:id,p_role:role,p_fields:fields,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    saveTailor: (id,fields,command) => call("v1_tailor_save", {p_id:id,p_fields:fields,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    saveSubtailor: (id,fields,command) => call("v1_subtailor_save", {p_id:id,p_fields:fields,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    archivePerson: (id,reason,command) => call("v1_person_archive", {p_id:id,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    factories: (search = "",page = {}) => call("v1_factories_list", {p_search:search,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    saveFactory: (id,name,command) => call("v1_factory_save", {p_id:id,p_name:name,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    saveAddress: (id,userId,fields,command) => call("v1_address_save", {p_id:id,p_user_id:userId,p_fields:fields,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    completeCheckoutAddress: (customerId,ownerId,personVersion,address,fields,key) => call('v1_sc_complete_address',{
      p_customer_id:customerId,p_owner_id:ownerId,p_person_version:personVersion,
      p_address_id:address?.id??null,p_address_version:address?.version??null,p_fields:fields,p_idempotency_key:key,
    }),
    createAddressGuarded: (userId,fields,command) => call("v1_address_save", {p_id:null,p_user_id:userId,p_fields:fields,p_expected_version:null,p_idempotency_key:command.idempotencyKey,p_expected_person_version:command.expectedPersonVersion}),
    addressSavedReceipt: (userId,fields,command) => call("v1_address_saved_receipt", {p_key:command.idempotencyKey,p_user_id:userId,p_fields:fields,p_expected_person_version:command.expectedPersonVersion}),
    archiveAddress: (id,userId,command) => call("v1_address_archive", {p_id:id,p_user_id:userId,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    requestCustomerEmailChange:(id,email,reason,version)=>customerEmail({action:'request',id,email,reason,version,identity_verified:true}),
    confirmCustomerEmailChange:(id,request_id,admin_code,customer_code)=>customerEmail({action:'confirm',id,request_id,admin_code,customer_code}),
    reviewCustomer: (id,fields,reason,command) => call("v1_customer_review", {p_id:id,p_fields:fields,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    saveCustomerLinks: (id,links,reason,command) => call("v1_customer_links_save", {p_id:id,p_coordinator_id:links.coordinatorId,p_dealer_ids:links.dealerIds,p_direct:links.direct,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    saveDealerRules: (id,fields,reason,command) => call("v1_dealer_rules_save", {p_id:id,p_fields:fields,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    saveCommercialRules: (id,fields,reason,command) => call("v1_customer_commercial_rules_save", {p_id:id,p_fields:fields,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    assignmentExport: input => call("v1_assignment_transfer",{p_action:"export",p_input:input}),
    assignmentReview: input => call("v1_assignment_transfer",{p_action:"review",p_input:input}),
    assignmentStatus: id => call("v1_assignment_transfer",{p_action:"status",p_input:{id}}),
    assignmentApply: input => call("v1_assignment_transfer",{p_action:"apply",p_input:input}),
    assignmentHistory: () => call("v1_assignment_transfer",{p_action:"history",p_input:{}}),
    reassignCustomers: (customers,coordinatorId,reason,idempotencyKey) => call("v1_customers_reassign", {p_customers:customers,p_coordinator_id:coordinatorId,p_reason:reason,p_idempotency_key:idempotencyKey}),
    dealerCustomerCount: (search = "") => call("v1_dealer_customer_count", {p_search:search}),
    paymentInstructions: (orderId,generation,includeUpi=false) => call("v1_payment_instructions", {p_order_id:orderId,p_expected_generation:generation,...(includeUpi?{p_include_upi:true}:{})}),
    requestCoordinator: (coordinatorId,reason,idempotencyKey) => call("v1_coordinator_change_request", {p_coordinator_id:coordinatorId,p_reason:reason,p_idempotency_key:idempotencyKey}),
    coordinatorRequestReceipt: (coordinatorId,reason,idempotencyKey) => call("v1_coordinator_request_receipt", {p_key:idempotencyKey,p_coordinator_id:coordinatorId,p_reason:reason}),
    coordinatorRequests: (filters = {},page = {}) => call("v1_coordinator_requests", {p_state:filters.state??"pending",p_customer_id:filters.customerId??null,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    decideCoordinatorRequest: (id,decision,reason,customerVersion,command) => call("v1_coordinator_change_decide", {p_id:id,p_decision:decision,p_reason:reason,p_customer_expected_version:customerVersion,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    relationshipOptions: (kind,context = {},page = {}) => call("v1_relationship_options", {p_kind:kind,p_customer_id:context.customerId??null,p_search:context.search??"",p_cursor:page.cursor??null,p_limit:page.limit??30}),
    orders: (filters = {}, page = {}) => call("v1_orders_list", {
      p_filters: filters, p_cursor: page.cursor ?? null, p_limit: page.limit ?? 30
    }),
    order: (id, items = {}) => call("v1_order_get", {
      p_id: id, p_item_cursor: items.cursor ?? null, p_item_limit: items.limit ?? 50
    }),
    orderSection: (id,section,page = {}) => call("v1_order_get", {p_id:id,p_item_cursor:page.cursor??null,p_item_limit:page.limit??25,p_section:section}),
    ratings: (kind,id,filters = {},page = {}) => call("v1_ratings_list", {p_entity_kind:kind,p_entity_id:id,p_from_id:filters.fromId??null,p_to_id:filters.toId??null,p_include_archived:filters.includeArchived??false,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    saveRating: (id,kind,entityId,toId,fields,command) => call("v1_rating_save", {p_id:id,p_entity_kind:kind,p_entity_id:entityId,p_to_id:toId,p_fields:fields,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey}),
    archiveRating: (id,reason,command) => call("v1_rating_archive", {p_id:id,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey}),
    dashboard: (filters = {}) => call("v1_dashboard", { p_filters: filters }),
    orderStats: (filters = {}, subject = null) => call("v1_order_stats", { p_filters: filters, p_subject_kind: subject?.kind ?? null, p_subject_id: subject?.id ?? null }),
    peopleOrderCounts: (kind, ids) => call("v1_people_order_counts", { p_kind: kind, p_ids: ids }),
    dealerStock: (filters = {}, context = {}, page = {}) => call("v1_dealer_stock", {
      p_dealer_id:context.dealerId??null,p_customer_id:context.customerId??null,
      p_filters:filters,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    previewBackorder: (orderIds,addressId,quantities) => call("v1_backorder_preview", {p_order_ids:orderIds,p_address_id:addressId,...(quantities===undefined?{}:{p_quantities:quantities})}),
    backorderPlacementReceipt: (previewId,quoteId,dueAt,command) => call("v1_backorder_placement_receipt", {p_key:command.idempotencyKey,p_preview_id:previewId,p_quote_id:quoteId,p_due_at:dueAt,p_expected_version:command.expectedVersion}),
    placeBackorder: (previewId,dueAt,command) => call("v1_backorder_place", {
      p_preview_id:previewId,p_due_at:dueAt,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    saveDispatchDestination: (id,destination,reason,command) => call("v1_dispatch_destination_save", {
      p_id:id,p_destination:destination,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    deliveries: (filters = {},page = {}) => call("v1_deliveries_list", {p_filters:filters,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    salesReport: (kind,period = {},filters = {},page = {}) => call("v1_sales_report", {p_kind:kind,p_from:period.from??null,p_before:period.before??null,p_filters:filters,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    salesCoordinatorMetrics: (subjectId = null,period = {}) => call("v1_sales_coordinator_metrics", {p_subject_id:subjectId,p_from:period.from??null,p_before:period.before??null}),
    workMetrics: (period = {},scope = {}) => call("v1_work_metrics", {p_from:period.from??null,p_before:period.before??null,p_subject_id:scope.subjectId??null,p_factory_id:scope.factoryId??null}),
    tailorLeaderboard: (factoryId = null,period = {},page = {}) => call("v1_tailor_leaderboard", {p_factory_id:factoryId,p_from:period.from??null,p_before:period.before??null,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    tailorEarnings: (tailorId,period = {},page = {}) => call("v1_tailor_earnings", {
      p_tailor_id:tailorId,p_week_start:period.weekStart??null,p_include_team:period.includeTeam??false,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    catalogue: (kind = "products", filters = {}, page = {}) => call("v1_catalog_tree", {
      p_kind:kind,p_filters:filters,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    baseProduct: (id) => call("v1_base_product_get", {p_id:id}),
    catalogueOptions: (kind = "brands", customerId = null, page = {}) => call("v1_catalog_options", {
      p_kind:kind,p_customer_id:customerId,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    searchCatalogueOptions: (kind, search, customerId = null, page = {}) => call("v1_catalog_search_options", {
      p_kind:kind,p_search:search,p_customer_id:customerId,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    homeCatalogue: (brandId = null, categoryId = null, page = {}) => call("v1_home_catalog", {p_brand_id:brandId,p_category_id:categoryId,p_cursor:page.cursor??null,p_limit:page.limit??12}),
    categoryBrands: (categoryId, customerId = null, page = {}) => call("v1_category_brands", {
      p_category_id:categoryId,p_customer_id:customerId,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    readyMade: (filters = {}, customerId = null, page = {}) => call("v1_rmp_search", {
      p_filters:filters,p_customer_id:customerId,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    readyMadeDetail: (id,customerId = null) => call("v1_rmp_detail", {p_id:id,p_customer_id:customerId}),
    readyMadeShare: (classId,brandId,categoryId,customerId = null) => call("v1_rmp_share", {p_class_id:classId,p_brand_id:brandId,p_category_id:categoryId,p_customer_id:customerId}),
    readyMadeVariants: (classId,customerId = null,filters = {},page = {}) => call("v1_rmp_variants", {
      p_class_id:classId,p_customer_id:customerId,p_filters:filters,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    configuratorOptions: (baseId,kind,selection = {},page = {}) => call("v1_configurator_options", {
      p_base_id:baseId,p_kind:kind,p_parent_id:selection.parentId??null,p_part_id:selection.partId??null,
      p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    validateQuantities: (quantities,sample = null) => call("v1_item_quantity_validate", {p_quantities:quantities,p_sample:sample}),
    quote: (request) => call("v1_quote", {p_request:request}),
    previewCustomPrices: (request) => call("v1_configuration_quote", {p_request:request}),
    calculateQuote: (request) => call("v1_configuration_quote", {p_request:request}),
    resolveConfigurationSize: (baseId,scSizeId,idempotencyKey) => call("v1_configuration_size_resolve", {p_base_id:baseId,p_sc_size_id:scSizeId,p_idempotency_key:idempotencyKey}),
    catalogueQuote: (request,markup = {kind:"percentage",value:"0"}) => call("v1_catalogue_quote", {p_request:request,p_markup:markup}),
    createCustomProduct: (configuration,name,comment,idempotencyKey) => call("v1_custom_design_create", {
      p_configuration:configuration,p_name:name,p_comment:comment??null,p_idempotency_key:idempotencyKey
    }),
    configureProduct: (configuration,name,comment,idempotencyKey) => call("v1_product_configure", {
      p_configuration:configuration,p_name:name,p_comment:comment,p_idempotency_key:idempotencyKey
    }),
    presets: (filters = {},page = {}) => call("v1_presets_list", {p_filters:filters,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    productImages: (productId,page = {}) => call("v1_product_images", {p_product_id:productId,p_cursor:page.cursor??null,p_limit:page.limit??30}),
    saveProductImageComment: (imageId,comment,command) => call("v1_product_image_comment", {
      p_image_id:imageId,p_comment:comment,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    deletePresets: (presets,idempotencyKey) => call("v1_presets_delete",{p_presets:presets,p_idempotency_key:idempotencyKey}),
    renamePreset: (id,name,command) => call("v1_preset_rename", {
      p_id:id,p_name:name,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    saveColor: (targetKind,targetId,name,hex,idempotencyKey) => call("v1_color_save", {
      p_target_kind:targetKind,p_target_id:targetId,p_name:name,p_hex:hex,p_idempotency_key:idempotencyKey
    }),
    overrideQuote: (quoteId,line,unitPrice,reason,command) => call("v1_quote_override", {
      p_quote_id:quoteId,p_line:line,p_unit_price:unitPrice,p_reason:reason,
      p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    saveBranding: (design,command) => call("v1_branding_save", {
      p_id:design.id??null,p_product_id:design.productId??null,p_spec:design.spec,
      p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey
    }),
    orderItem: (id,section = "quantities",page = {}) => call("v1_order_item_get", {
      p_id:id,p_section:section,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    dealerCustomerOrderItem: (customerId,orderId,itemId,section = "quantities",page = {}) => call("v1_dealer_customer_item_get", {
      p_customer_id:customerId,p_order_id:orderId,p_item_id:itemId,p_section:section,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    editOrder: (id,quoteId,quoteVersion,details,reason,command) => call("v1_order_edit", {
      p_id:id,p_quote_id:quoteId,p_quote_version:quoteVersion,p_details:details,p_reason:reason,
      p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    placeOrder: (quoteId,details,command) => call("v1_order_place", {
      p_quote_id:quoteId,p_details:details,p_expected_version:command.expectedVersion,
      p_idempotency_key:command.idempotencyKey
    }),
    checkoutQuoteStatus: (quoteId,key,customerId,version) => call("v1_checkout_quote_status", {
      p_quote_id:quoteId,p_key:key,p_customer_id:customerId,p_version:version
    }),
    orderPlacementReceipt: (idempotencyKey,quoteId) => call("v1_order_placement_receipt", {
      p_key:idempotencyKey,p_quote_id:quoteId
    }),
    saveOrderPriority: (id,prime,reason,command) => call("v1_order_priority_save", {
      p_id:id,p_prime:prime,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    saveOrderDue: (id,dueAt,reason,command) => call("v1_order_due_save", {
      p_id:id,p_due_at:dueAt,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    recordOrderPayment: (id,status,paidAmount,reference,command) => call("v1_order_payment_record", {
      p_id:id,p_status:status,p_paid_amount:paidAmount,p_reference:reference,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    dealerCancelEligibility: (id) => call("v1_dealer_cancel_eligibility", {p_id:id}),
    dealerFulfillmentCancel: (id,reason,command) => call("v1_dealer_fulfillment_cancel", {
      p_id:id,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    cancelOrder: (id,kind,reason,command) => call("v1_order_cancel", {
      p_id:id,p_kind:kind,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    forceCompleteOrder: (id,reason,command) => call("v1_order_force_complete", {
      p_id:id,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    assignFactory: (id,managerId,reason,command) => call("v1_order_assign_factory", {
      p_id:id,p_manager_id:managerId,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    assignWorker: (id,workerId,dueAt,reason,command) => call("v1_order_assign_worker", {
      p_id:id,p_worker_id:workerId,p_due_at:dueAt,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    assignCutter: (id,cutterId,reason,command) => call("v1_item_assign_cutter", {
      p_id:id,p_cutter_id:cutterId,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    saveCriteria: (id,checks,command) => call("v1_item_criteria_save", {
      p_id:id,p_checks:checks,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    saveWorkerCost: (id,unitCost,reason,command) => call("v1_worker_cost_save", {
      p_id:id,p_unit_cost:unitCost,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    saveWorkerStage: (id,stage,reason,command) => call("v1_worker_stage_save", {
      p_id:id,p_stage:stage,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    saveWorkerDue: (id,dueAt,reason,command) => call("v1_worker_due_save", {
      p_id:id,p_due_at:dueAt,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    factoryQueue: (filters = {},page = {}) => call("v1_factory_queue", {
      p_factory_id:filters.factoryId??null,p_phase:filters.phase??null,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    recordCutting: (id,quantities,occurredAt,command) => call("v1_cutting_record", {
      p_id:id,p_quantities:quantities,p_occurred_at:occurredAt??null,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    inspectJobsheet: (id,quantities,occurredAt,command) => call("v1_jobsheet_inspect", {
      p_id:id,p_quantities:quantities,p_occurred_at:occurredAt??null,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    recordDispatch: (id,quantities,occurredAt,command) => call("v1_dispatch_record", {
      p_id:id,p_quantities:quantities,p_occurred_at:occurredAt??null,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    assignJobsheet: (id,allocations,dueAt,completionBy,command) => call("v1_jobsheet_assign", {
      p_id:id,p_allocations:allocations,p_due_at:dueAt,p_completion_by:completionBy,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    cuttingDetail: (id,pages = {}) => call("v1_cutting_detail", {
      p_id:id,p_quantity_cursor:pages.quantityCursor??null,p_history_cursor:pages.historyCursor??null,p_limit:pages.limit??30
    }),
    cuttingQueue: (filters = {},page = {}) => call("v1_cutting_queue", {
      p_completed:filters.completed??false,p_order_id:filters.orderId??null,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    dispatchDetail: (id,pages = {}) => call("v1_dispatch_detail", {
      p_id:id,p_quantity_cursor:pages.quantityCursor??null,p_history_cursor:pages.historyCursor??null,p_limit:pages.limit??30
    }),
    dispatchQueue: (filters = {},page = {}) => call("v1_dispatch_queue", {
      p_completed:filters.completed??false,p_order_id:filters.orderId??null,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    dispatchQueueFiltered: (filters = {},page = {}) => call(filters.search?"v1_dispatch_queue_search":"v1_dispatch_queue_filtered", {p_completed:filters.completed??false,...(filters.search?{p_search:filters.search}:{p_order_id:filters.orderId??null}),p_type:filters.type??"all",p_sort:filters.sort??"created",p_cursor:page.cursor??null,p_limit:page.limit??30}),
    jobsheets: (filters = {},page = {}) => call("v1_jobsheets_list", {
      p_item_id:filters.itemId??null,p_tailor_id:filters.tailorId??null,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    operationalItems: (filters = {},page = {}) => call("v1_operational_items", {
      p_tailor_id:filters.tailorId??null,p_completed:filters.completed===undefined?false:filters.completed,
      p_item_id:filters.itemId??null,p_order_id:filters.orderId??null,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    tailorWork: (filters = {},page = {}) => call("v1_tailor_work", {
      p_item_id:filters.itemId??null,p_tailor_id:filters.tailorId??null,p_history:filters.history??false,p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    productionProgress: (orderId) => call("v1_production_progress", {p_order_id:orderId}),
    tasks: (filters = {}, page = {}) => call("v1_tasks_list", {
      p_state: filters.state ?? null, p_order_id: filters.orderId ?? null,
      p_cursor: page.cursor ?? null, p_limit: page.limit ?? 30,
      ...(filters.query!==undefined?{p_query:filters.query}:{}),
      ...(filters.assignment!==undefined?{p_assignment:filters.assignment}:{})
    }),
    task: (id) => call("v1_task_get", {p_id:id}),
    taskAssignees: (page = {}, filters = {}) => call("v1_task_assignees", {
      p_cursor:page.cursor??null,p_limit:page.limit??30,
      ...(filters.query!==undefined?{p_query:filters.query}:{}),
      ...(filters.role!==undefined?{p_role:filters.role}:{})
    }),
    saveTask: (task, command) => call("v1_task_save", {
      p_id:task.id??null,p_note:task.note,p_deadline:task.deadline,p_order_id:task.orderId??null,
      p_assignee_ids:task.assigneeIds,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey
    }),
    transitionTask: (id,state,command) => call("v1_task_transition", {
      p_id:id,p_state:state,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    responsibility: (id) => call("v1_responsibility_get", {p_id:id}),
    responsibilities: (filters = {},page = {}) => call("v1_responsibilities_list", {
      p_subject_id:filters.subjectId??null,p_kind:filters.kind??null,p_completed:filters.completed??null,
      p_cursor:page.cursor??null,p_limit:page.limit??30
    }),
    saveResponsibilities: (items,idempotencyKey) => call("v1_responsibility_save", {p_items:items,p_idempotency_key:idempotencyKey}),
    transitionResponsibility: (id,state,reason,command) => call("v1_responsibility_transition", {
      p_id:id,p_state:state,p_reason:reason??null,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    milestones: (subjectId,page = {},state) => call("v1_milestones_list", {p_subject_id:subjectId??null,p_cursor:page.cursor??null,p_limit:page.limit??30,...(state&&state!=="all"?{p_state:state}:{})}),
    createMilestones: (subjectId,targets,idempotencyKey) => call("v1_milestones_create", {p_subject_id:subjectId,p_targets:targets,p_idempotency_key:idempotencyKey}),
    orderBuyer: (customerId,orderId) => call('v1_sc_order_buyer',{p_customer_id:customerId,p_order_id:orderId??null}),
    handoffCoveredOrder: (id,handlerId,reason,command) => call('v1_coverage_handoff',{
      p_id:id,p_handler_id:handlerId,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    }),
    coverageAudit: (filters,page={}) => call('v1_coverage_audit',{p_filters:filters,p_cursor:page.cursor??null,p_limit:page.limit??25}),
    milestoneOrders: (id,filter,page={}) => call('v1_milestone_orders',{p_id:id,p_filter:filter,p_cursor:page.cursor??null,p_limit:page.limit??25}),
    milestoneProgress: (id) => call("v1_milestone_progress", {p_id:id}),
    saveMilestone: (target,command) => call("v1_milestone_save", {
      p_id:target.id??null,p_subject_id:target.subjectId,p_start:target.start,p_end:target.end,
      p_amount:target.amount,p_name:target.name,p_expected_version:command.expectedVersion??null,p_idempotency_key:command.idempotencyKey
    }),
    archiveMilestone: (id,reason,command) => call("v1_milestone_archive", {
      p_id:id,p_reason:reason,p_expected_version:command.expectedVersion,p_idempotency_key:command.idempotencyKey
    })
  });
}
