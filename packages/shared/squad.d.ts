/** Decimal database IDs are strings to avoid JavaScript integer truncation. */
export type EntityId = string;
export interface LegacyImportHistory {id:EntityId;legacy:true;kind:'airtable'|'prices';source_state:'pending'|'processing'|'completed'|'failed'|'unknown';created_at:string|null;updated_at:string|null;sync_time?:string|null;has_errors:boolean;resumable:false;total_rows?:number|null;inserted_rows?:number|null;updated_rows?:number|null;skipped_rows?:number|null;duplicate_rows?:number|null;failed_rows?:number|null;source_file_present?:boolean}
export interface IntegrationProgress {id:string;job_id:string;provider:'dashboard'|'unicommerce';scope:'orders'|'inventory'|'all';generation:string;state:'queued'|'running'|'completed'|'failed'|'expired';enumeration_done:boolean;processed:number;total:number;pending:number;errors:number;changed:number;created_at:string;completed_at:string|null}
export interface CutoverPreview {ready:boolean;version:string;checks:Record<string,boolean>;blockers:string[];facts:Record<string,unknown>;acceptance:Record<string,unknown>|null;as_of:string}
export type Version = `${number}:${number}`;
/** Media versions append a server-generated SHA-256 target fingerprint. */
export type MediaVersion = `${number}:${number}:${string}`;
export interface WarehouseSchedule {enabled:boolean;owner_user_id:EntityId|null;generation:string|null;current_generation:string;provider:'dashboard'|'unicommerce'|null;inventory_interval_seconds:120;orders_interval_seconds:300;next_inventory_at:string|null;next_orders_at:string|null;inventory_overdue_seconds:number;orders_overdue_seconds:number;error_code:string|null;version:Version;runs:Array<{id:string;scope:'inventory'|'orders';started_at:string;state:'queued'|'running'|'completed'|'failed'|'expired';processed:string;errors:string;completed_at:string|null}>}
export interface WeeklyTailorSchedule {enabled:boolean;owner_user_id:EntityId|null;generation:string|null;current_generation:string;next_week_start:string|null;timezone:'Asia/Kolkata';schedule:'Saturday 00:01';error_code:string|null;version:Version;runs:Array<{id:string;generation:string;week_start:string;week_end:string;state:'running'|'queued';queued:number;created_at:string;completed_at:string|null}>}
export type MailPurpose='price_alert'|'bulk_price_result'|'tailor_weekly';
export interface MailSetting {kind:MailPurpose;recipient_ids:EntityId[];configured:boolean;version:Version}
export type Persona = 0|1|2|3|4|7|8|9|10|11|12;
export interface RegistrationProfile {first_name:string;last_name:string;company_name:string;phone:string;gst_no?:string|null;addresses:Array<{address:string;state:string;city:string;zip_code:string}>}
/** Keep this request ID for completion and retries; never persist/log the code or password. */
export interface AccountProof {requestId:string;email:string;code:string;password:string}
export interface AccountProofRequest {request_id:string;accepted:true;expires_in:number}
export interface AccountProofResult {completed:true;user_id:EntityId;email_confirmed:true;login_allowed:boolean;next:'sign_in'|'await_approval'}
export interface EmailChangeRequestResult {state:'queued'|'unknown'}
export interface EmailChangeCompletionResult {state:'committed'|'invalid'|'unknown'}
export interface Command { expectedVersion: Version; idempotencyKey: string }
export interface MediaCommand { expectedVersion: MediaVersion; idempotencyKey: string }
export interface CreateCommand { expectedVersion?: null; idempotencyKey: string }
export interface SavedEntity { id: EntityId; version: Version }
export interface PageRequest { cursor?: string|null; limit?: number }
export interface Page<T> { data: T[]; next_cursor: string|null }
export interface Person {
  id: EntityId; name: string|null; role: number; company_name: string|null;
  first_name: string|null; last_name: string|null; approved: boolean|null;
  onboarded: boolean; disabled: boolean; version: Version;
  /** Present only in an authorized contact projection. */
  email?: string|null; phone?: string|null; factory_id?: EntityId|null;
}
export interface FeatureGrant {key:'1'|'2'|'3';checked:boolean|'true'|'false';children?:Array<{key:'3.1'|'3.2'|'3.3'|'3.4';checked:boolean|'true'|'false'}>}
export interface PersonFields extends ProfileFields {
  email?:string;gst_no?:string|null;designation?:string|null;features?:FeatureGrant[];
  factory_id?:EntityId;manager_id?:EntityId;parent_tailor_id?:EntityId;
}
export interface PersonSaved extends SavedEntity {role:number;account:'queued'|'existing'|'managed_subject';account_request_id:string|null}
export interface AddressFields {address?:string;state?:string;city?:string;zip_code?:string;is_primary?:boolean}
export interface Address extends SavedEntity {warehouse_primary?:boolean;address:string|null;state:string|null;city:string|null;zip_code:string|null;is_primary:boolean;used_on_orders:boolean}
export interface AddressSaved extends SavedEntity {
  person_version:Version;addresses:Address[];
  commercial_rules:{zone_id:EntityId|null;price_type_id:EntityId|null;candidate_dealer_ids:EntityId[];dealer_link_mode:'additive_legacy';basis:'registered_dealer'|'primary_city'};
}
export interface PersonDetail extends Person {
  can_place_order?:boolean;coverage_owner_id?:string;coverage_owner_name?:string|null;
  /** Scoped exact Distributor price-type classification; absent on older deployments. */
  dealer_price_type?:boolean|null;
  can_manage:boolean;can_edit_photo:boolean;
  brand_ids?:EntityId[];
  designation:string|null;manager_id?:EntityId|null;parent_tailor_id?:EntityId|null;features?:FeatureGrant[];
  addresses?:Address[];gst_no?:string|null;coordinator_id?:EntityId|null;zone_id?:EntityId|null;price_type_id?:EntityId|null;
  direct_deal?:boolean;auto_approve_customers?:boolean;stock_visibility_percentage?:number;registered_by?:number;dealer_ids?:EntityId[];
  linked_dealers?:Array<{id:EntityId;name:string|null;phone:string|null}>;
  coordinator_contact?:{id:EntityId;name:string|null;phone:string|null;profile_image?:MediaReference}|null;
  email_confirmed?:boolean;invitation_required?:boolean;archive_dependencies?:string[];account_request?:null|{id:string;state:'queued'|'processing'|'ready'|'blocked'|'failed'|'discarded';error_code:string|null};
}
export type DirectoryOrderCounts=Record<EntityId,{pending:number;completed:number;overdue:number}>;
export interface PeopleFilters {
  unassigned?:true;
  order_activity?:true;
  role?:number;search?:string;approved?:Array<boolean|null>;onboarded?:boolean;disabled?:boolean;direct?:boolean;
  coordinator_id?:EntityId;dealer_id?:EntityId;zone_id?:EntityId;price_type_id?:EntityId;registered_by?:Array<0|1|2|3>;
  factory_id?:EntityId;manager_id?:EntityId;parent_tailor_id?:EntityId;
}
export type CoordinatorCustomerFilters = Omit<PeopleFilters, 'unassigned'|'order_activity'|'role'|'coordinator_id'|'factory_id'|'manager_id'|'parent_tailor_id'> & {
  can_place_order?:boolean;assignment?:CoordinatorCustomer['assignment']|'all';customer_type?:'all'|'regular'|'end';
};
export interface CoordinatorCustomer extends Person {
  can_place_order?:boolean;
  assignment:'mine'|'other'|'unassigned';price_type:string|null;
  coordinator_id?:EntityId|null;coordinator_name?:string|null;order_counts?:DirectoryOrderCounts[EntityId]|null;
}
export type CoordinatorHistoryFilter = {coverage?:true;state?:Exclude<OrderFilters['state'],'completed_including_cancelled'>; type?:OrderFilters['type'];search?:string};
export interface CoordinatorHistory {
  customer: CoordinatorCustomer & Pick<PersonDetail,'addresses'|'designation'|'gst_no'|'direct_deal'> & {can_manage:false;can_edit_photo:false;dealers:string[];profile_image?:MediaReference};
  orders: Page<OrderSummary>;
  stats: Required<Pick<OrderStats,'total_orders'|'pending'|'completed'|'cancelled'|'critical'|'overdue'|'total_value'|'total_pieces'>> & {partially_dispatched?:number};
}
export interface Reassignment {people:Array<SavedEntity & {previous_coordinator_id:EntityId|null;coordinator_id:EntityId}>;updated_pending_orders:number;completed_history_preserved:true}
export type PaymentInstructions = {project_ref:string;auth_id:string;actor_id:EntityId;generation:string;order_id:EntityId} & ({state:'unavailable'}|{state:'available';revision:string;release_sha256:string;account_name:string;bank_name:string;account_number:string;ifsc:string;branch?:string;upi_id?:string;qr:null|{content_type:'image/png';base64:string;sha256:string;width:number;height:number}});
export interface CoordinatorRequest extends SavedEntity {customer_id:EntityId;requested_coordinator_id:EntityId;state:'pending'|'approved'|'rejected'}
export interface CoordinatorRequestDetail extends CoordinatorRequest {customer_version:Version;created_at:string;reason:string|null;decision_reason:string|null}
export interface CommercialRules {price_type_id?:EntityId|null;stock_visibility_percentage?:number;brand_ids?:EntityId[]}
export interface OrderFilters {
  sort?:'id_desc'|'created_desc'|'due_asc';
  state?: 'pending'|'partially_dispatched'|'completed'|'cancelled'|'overdue'|'critical'|'completed_including_cancelled';
  type?: 0|1|2; prime?: boolean; criteria?: 0|1; assigned?: boolean;
  assignment_kind?: 'factory'|'job_worker'|'unassigned'|'ambiguous';
  customer_id?: EntityId;manager_id?:EntityId;coordinator_id?:EntityId;producer_id?:EntityId;worker_id?:EntityId; created_from?: string; created_before?: string;
  due_before?: string; search?: string; worker_status?: 0|1;
}
export interface OrderIntegration {
  stock_at_submission?:'short'|'available'|'unknown'|null;
  state:'confirmed'|'legacy_linked'|'queued'|'submitting'|'pending_customer'|'rejected'|'needs_attention'|'blocked_configuration'|'reconciliation_required'|'force_completed_locally'|'not_required'|'not_tracked';
  provider:string|null;reason:string|null;external_code:string|null;provider_status:string|null;updated_at:string|null;
}
export type OrderSearchMatch = {kind:string;value:string};
export interface OrderSummary {
  search_matches?:OrderSearchMatch[]|null;
  coverage?:{owner_id:string;owner_name:string;credited_id:string;credited_name:string;handler_id:string;handler_name:string;current_owner_id:string|null;current_owner_name:string|null;can_process:boolean;can_handoff:boolean};
  /** Admin detail only. The order owner can differ from the current customer relationship. */
  order_coordinator_id?:EntityId|null;
  order_number?:string;
  customer_name?:string|null; customer_company_name?:string|null; rating_score?:number|null;
  customer_role?:number; customer_dealer_id?:EntityId|null; dealer_name?:string|null; dealer_company_name?:string|null;
  id: EntityId; customer_id: EntityId; status: number; provider_status: string;
  created_at: string; created_on: string|null; due_on: string|null; delivered_on: string|null;
  type: 0|1|2; total_quantity: number; cut_quantity: number; sewn_quantity: number;
  /** Verified Uniware quantities. The archived feed does not own local fulfilment. */
  dispatch_cancelled_quantity?: number;
  legacy_dispatch_at?: string;
  dispatch_balance_closed?: boolean;
  dispatched_quantity: number; cutting_status: number; stitching_status: number;
  dispatch_status: number; criteria_status: number; worker_status: number;
  is_prime: boolean; force_completed: boolean; version: Version;
  /** Decimal strings; absent when this persona cannot read commercial data. */
  total_amount?: string; sub_total_amount?: string; branding_amount?: string;
  cgst_amount?: string; sgst_amount?: string; igst_amount?: string;
  payment_status?: number; paid_amount?: string|null;
  factory_manager_id?: EntityId|null; worker_id?: EntityId|null; worker_due_change_allowed?:boolean;
}
export interface OrderItem {
  order_number?:string;
  id: EntityId; order_id:EntityId; type: number; product_id: EntityId|null; rmp_class_id: EntityId|null;
  rmp_brand_id: EntityId|null; size_type:string|null; total_quantity: number; sample_order: boolean|null;
  worker_stage_changed_at: string|null; worker_stage: number|null; cut: number; sewn: number; dispatched: number; version: Version;
  quantities: ItemSize[]; quantities_next_cursor:string|null;
  assigned:number;comment:string|null;comment_truncated:boolean|null;provider_status:string;
  progress:{cutting:number;sample_cutting:number;sample_cut:number;tailor:number;inspection:number;dispatch:number;jobsheet_assigned:boolean;jobsheet_due_at:string|null;jobsheet_completed_at:string|null};
  fabric_consumption?:{per_piece:string;total:string;basis:'stored_order_item'};
  unit_amount?: string; total_amount?: string; worker_unit_cost?: string|null; worker_total_cost?: string|null;
}
export interface WorkerCommitment {worker_id:EntityId;due_at:string|null;original_due_at:string|null;baseline_basis:'assignment'|'first_observed_change'|'not_recorded_in_source';reason:string|null;reason_truncated:boolean|null;changed_at:string|null;reason_basis:'recorded_change'|'legacy_current_value'|'not_recorded'}
export interface OrderSections {
 backorders:{id:EntityId;order_number?:string;direction:'purchase'|'demand'|'ambiguous';status:number;type:number;total_quantity:number;due_at:string|null;created_at:string;version:Version};
 worker_history:{id:EntityId;occurred_at:string;before:string|null;after:string|null;original_due_at:string|null;baseline_basis:string|null;reason:string|null;reason_truncated:boolean|null};
}
export interface ItemSize {id:EntityId;size_id:EntityId;size_name:string|null;quantity:number;cut:number;assigned:number;completed:number;dispatched:number}
export interface ItemSections {
  quantities:ItemSize;
  bulk_plan:{id:EntityId;size_id:EntityId;size_name:string|null;quantity:number};
  brandings:SavedEntity & {type:number;side:string;area:string|null;dimension:string|null;width:string;height:string;unit:string;comment:string|null;parent_id:EntityId|null;image:MediaReference;mockup_image:MediaReference;attachment:MediaReference};
  criteria:{id:EntityId;criteria_id:EntityId;name:string|null;checked:boolean;checked_by_id:EntityId|null;unchecked_by_id:EntityId|null;updated_by_id:EntityId|null;updated_at:string};
  parts:{id:EntityId;part_id:EntityId;name:string|null;color_link_id:EntityId|null;color_id:EntityId|null;color_name:string|null;color_hex:string|null};
  addons:{id:EntityId;product_part_id:EntityId;addon_id:EntityId;name:string|null;color_link_id:EntityId|null;color_id:EntityId|null;color_name:string|null;color_hex:string|null;image:MediaReference};
  images:{id:EntityId;comment:string|null;image:MediaReference};
  source_images:{id:EntityId;image:MediaReference & {pointer:string}};
  variants:{id:EntityId;sku_id:EntityId|null;size_id:EntityId|null;quantity:number;unit_amount?:string;subtotal?:string};
}
export type ItemSection=keyof ItemSections;
export interface ItemProduct {
  id:EntityId;name:string|null;master_basis:'current_referenced_records';style_number?:string|null;comment?:string|null;
  category?:{id:EntityId|null;name:string|null};base_product?:{id:EntityId|null;name:string|null;image:MediaReference};
  fabric?:{id:EntityId|null;name:string|null;type:number|null;uom:string|null;image:MediaReference};color?:{id:EntityId|null;name:string|null;hex:string|null};
  color_id?:EntityId|null;brand_name?:string|null;category_name?:string|null;images?:MediaReference[];video?:MediaReference;
}
export type OrderItemDetail<S extends ItemSection> = Omit<OrderItem,'quantities'|'quantities_next_cursor'> & {product:ItemProduct|null;section:S;records:Page<ItemSections[S]> & {basis?:'accepted_quote'|'not_recorded_in_source'};accepted_pricing_available:boolean};
export interface OrderAmendment extends SavedEntity {state:'applied'|'queued';execution?:'background';amendment_id?:string;request_id?:string;provider_confirmation_required?:boolean;total_amount?:string;proposed_total_amount?:string;paid_amount?:string;items?:Array<{item_id:EntityId;line:number}>}
export interface Dashboard {
  orders: number; pending: number; completed: number; cancelled: number;
  quantity: number; dispatched: number; as_of: string; total_amount?: string;
}
export interface Task extends SavedEntity {
  search_matches?:OrderSearchMatch[]|null;

  order_number?:string|null;
  note:string; state:0|1|2; deadline:string; creator_id:EntityId; order_id:EntityId|null;
  assignee_ids:EntityId[]; assignees?:Array<{id:EntityId;name:string|null}>; updated_at:string;
}
export interface TaskInput { id?:EntityId; note:string; deadline:string; orderId?:EntityId|null; assigneeIds:EntityId[] }
export interface Responsibility extends SavedEntity { subject_id:EntityId;kind:0|1|2;note:string;completed:boolean }
export interface ResponsibilityInput { id?:EntityId;subject_id:EntityId;kind:0|1|2;note:string;expected_version?:Version }
export type CoverageAuditFilters = {
  from?:string;before?:string;owner?:string;credited?:string;handler?:string;number?:string;
  state?:'all'|'placed'|'completed'|'excluded';
};
export type CoverageAuditOrder = Omit<MilestoneOrder,'covered'|'can_open'> & {
  search_matches?:OrderSearchMatch[]|null;

  owner_id:string;credited_id:string;handler_id:string|null;creator_id:string;customer_id:string;
  creator_name:string|null;current_owner_name:string|null;current_owner_id:string|null;
  target:string|null;provider_status:string|null;placed_at:string;deleted:boolean;
};
export interface MilestoneOrder {
  id:string;order_number:string|null;customer_name:string;created_on:string;total_amount:string;
  contribution:'placed'|'completed'|'excluded';covered:boolean;owner_name:string|null;
  handler_name:string|null;credited_name:string|null;can_open:boolean;
}
export interface Milestone extends SavedEntity {
  subject_id:EntityId;name:string;start:string;end:string;target_amount:string;
  placed_amount:string;completed_amount:string;order_count:number;achieved:boolean;current:boolean;
}
export interface MilestoneInput { id?:EntityId;subjectId:EntityId;start:string;end:string;amount:string;name:string }
export interface MilestoneProgress {
  id:EntityId;subject_id:EntityId;target_amount:string;placed_amount:string;completed_amount:string;
  order_count:number;year_to_date_placed:string;year_to_date_completed:string;
  period_start_utc:string;period_end_exclusive_utc:string;as_of:string;
}
export interface ProfileFields {
  name?: string; phone?: string|null; company_name?: string|null;
  first_name?: string|null; last_name?: string|null;
  /** Customer self-profile only. New nonempty values are normalized to uppercase and must be 15 alphanumeric characters. */
  gst_no?: string|null;
}
export interface Me {
  distributor_payment_prompt?: boolean;
  profile_image?: MediaReference;
  write_state?: {mode:'mirror'|'test'|'native'|'refresh';allowed:boolean;expires_at:string|null;generation:string};
  id: EntityId; auth_id: string; role: Persona; name: string|null; email: string;
  phone: string|null; company_name: string|null; first_name: string|null; last_name: string|null;
  gst_no?: string|null;
  approved: boolean|null; onboarded: boolean; version: Version;
  capabilities: Record<'notes'|'goals'|'catalogue'|'configure'|'documents'|'promotions'|'place_orders',boolean> & {coverage_orders?:boolean};
}
export interface MediaMutation {resource:string;record_id:EntityId;field:string;status:'ready'|'empty';version:string;entity_version:string}
export interface MediaReference { resource:string;record_id:EntityId;field:string;pointer?:string;variant?:'original'|'thumb'|'card'|'detail';status:'ready'|'pending'|'missing'|'external'|'empty' }
/** Request inputs omit server-owned status and other descriptor fields. */
export type MediaReferenceInput = Pick<MediaReference,'resource'|'record_id'|'field'|'pointer'|'variant'>;
export interface CatalogueOption {
  id:EntityId;name:string;position?:number|null;image?:MediaReference;
  base_type_id?:EntityId|null;size_type_id?:EntityId|null;branding_sides?:string|null;
  /** Cost properties only appear for an authorized cost-breakdown capability. */
  costs?:Record<string,string|null>;price?:string;gsm?:string;of?:string;sn?:string;
  type?:number;uom?:string;order_criteria?:string;hex?:string;has_color?:boolean;
  asset?:MediaReference;offset_x?:string|null;offset_y?:string|null;mirror_offset_x?:string|null;height_ratio?:string|null;part_id?:EntityId|null;addon_id?:EntityId|null;
  selection_type?:0|1;group?:string;layer_sort?:number;main_category?:string;authorized_brand_id?:EntityId;
}
export interface CatalogueSearchOption extends CatalogueOption {destination:{category_id:EntityId;brand_id:EntityId}|null}
export interface CommercialContext { customer_id:EntityId|null;price_type_id:EntityId|null;basis:'regular'|'zone'|'assigned';stock_visibility_percentage:number;generation:number }
export interface CatalogueFilters {base_type_id?:EntityId;category_id?:EntityId;search?:string}
export interface ReadyMadeFilters {brand_id?:EntityId;category_id?:EntityId;color_id?:EntityId;search?:string}
/** Complete means all matching SKU rows are included, not that quantities are fresh. */
export interface ReadyMadeShareStock {state:'complete'|'unavailable';generation:string;items:{sku_id:EntityId;size_id:EntityId;size_name:string|null;availability:ReadyMadeVariant['availability']}[]}
export interface ReadyMadeShare {stock?:ReadyMadeShareStock;class_id:EntityId;class_name:string|null;brand_id:EntityId;brand_name:string|null;category_id:EntityId;category_name:string|null;color_id:EntityId;color_name:string|null;image:MediaReference|null}
export type HomeProduct = ReadyMadeClass & {brand_id:EntityId;category_id:EntityId;brand_name:string;category_name:string};
export type HomeCategory = {id:EntityId;name:string;total_count:number;products:HomeProduct[]};
export type HomeBrand = {id:EntityId;name:string;image:MediaReference};
export type HomePage = Page<HomeBrand | HomeCategory | HomeProduct> & {context:CommercialContext};
export interface ReadyMadeClass {id:EntityId;name:string;color_id:EntityId;position:number|null;images:MediaReference[];video:MediaReference;min_price?:string|null;min_mrp?:string|null;color_name?:string|null;color_code?:string|null;availability?:ReadyMadeVariant['availability']}
export interface Price {price_id:EntityId;unit_price:string;mrp:string|null;price_type_id:EntityId;fallback:boolean}
export interface ReadyMadeVariant {
  id:EntityId;name:string;size_id:EntityId;size_name:string;size_position:number|null;brand_id:EntityId;category_id:EntityId;price:Price|null;
  availability:{status:'ready'|'partial'|'stale'|'not_loaded';one_day:number|null;three_day:number|null;as_of:string|null};
}
export type ConfiguratorKind='categories'|'fabrics'|'fabric_colors'|'parts'|'part_colors'|'addons'|'addon_colors'|'size_types'|'sizes'|'assets';
export interface SavedPresetBranding extends BrandingInput {
  design_id:EntityId;design_version:Version;comment:string|null;print_area:string|null;
  media:{image:{ref:MediaReference;sha256:string;version:string};mockup_image:{ref:MediaReference;sha256:string;version:string}|null;attachment:{ref:MediaReference;sha256:string;version:string}|null};
}
export type SavedPresetReuse={status:'complete';preset_id:EntityId;preset_version:Version;brandings:SavedPresetBranding[];fingerprint:string}|{status:'unavailable'};
export interface Preset extends SavedEntity {can_delete?:boolean;name:string;style_number:string;base_product_id:EntityId;fabric_id:EntityId;category_id:EntityId;branding_enabled:boolean;comment?:string;configuration?:Configuration;reuse?:SavedPresetReuse}
export interface ProductImage extends SavedEntity {comment:string|null;comment_truncated:boolean;image:MediaReference}
export interface Configuration {
  base_product_id:EntityId;fabric_id:EntityId;fabric_color_id:EntityId;category_id:EntityId;
  parts?:Array<{part_id:EntityId;color_id:EntityId;addons?:Array<{addon_id:EntityId;color_id?:EntityId|null}>}>;
}
export interface SizeQuantity {size_id:EntityId;quantity:number}
export interface NormalizedQuantities {quantities:SizeQuantity[];total_quantity:number;sample:SizeQuantity|null;sample_order:boolean}
export interface BrandingInput {type:'print'|'embroidery';side:string;width:string;height:string;unit:'inch';design_id?:EntityId;design_version?:Version}
export interface BrandingSaveInput {id?:EntityId;productId?:EntityId|null;spec:Omit<BrandingInput,'design_id'|'design_version'> & {comment?:string;print_area?:string}}
export interface OrderPlacementDetails {
  due_at:string;comment?:string;
  line_settings?:Record<string,{product_id?:EntityId;comment?:string;size_type_id?:EntityId}>;
  payment?:{status:'paid'|'unpaid'|'partial';paid_amount?:string};
}
export interface OrderPlacement {
  quote_id:string;total_amount:string;paid_amount:string;
  orders:Array<SavedEntity & {order_number?:string;items:Array<{line:number;item_id:EntityId}>;total_amount:string;paid_amount:string;rounding_adjustment:string;integration_status:'queued'}>;
}
/** Historical command provenance. A committed receipt does not describe provider completion. */
export type OrderPlacementReceipt = { state:'unknown' } | {
  state:'committed'; quote_id:string; scope_changed?:true;
  orders:Array<{ id:EntityId; items:Array<{ line:number; item_id:EntityId }> }>;
};
export interface WorkItemSaved extends SavedEntity {order_version:Version}
export type WorkerStage=0|1|2|3|4|5;
export type ProductionPhase='unassigned'|'criteria'|'cutting'|'sewing'|'dispatch'|'completed';
export interface FactoryQueueItem extends SavedEntity {
  order_id:EntityId;product_id:EntityId|null;manager_id:EntityId|null;cutter_id:EntityId|null;due_at:string|null;
  prime:boolean;sample:boolean;planned_quantity:number;work_quantity:number;cut:number;assigned:number;sewn:number;dispatched:number;held:boolean;
}
export interface ProductionProgress extends SavedEntity {
  status:0|1;provider_status:string;as_of:string;item_count:number;custom_count:number;rmp_count:number;
  cut:number;assigned:number;sewn:number;dispatched:number;cut_complete:boolean;sewn_complete:boolean;assigned_complete:boolean;job_complete:boolean;
  dispatch_complete:boolean;all_dispatch_complete:boolean;worker_complete:boolean;criteria_complete:boolean;
}
export interface WorkQuantityInput {quantity_id:EntityId;quantity:number}
export interface WorkAllocationInput extends WorkQuantityInput {tailor_id:EntityId}
export interface WorkInspectionInput {item_tailor_quantity_id:EntityId;quantity:number}
export interface WorkProgress {required:number;cut:number;assigned:number;sewn:number;dispatched:number;order_completed:boolean}
export interface WorkRecorded extends WorkItemSaved {history_id:EntityId;progress:WorkProgress}
/** received counts newly inserted receipt records, not pieces. */
export interface StockReceipt {received:number;dealer_id?:EntityId;state?:'ready'|'awaiting_completion'}
export type StockEvidenceVersion = `${number}:${string}`;
export interface StockReconciliationRow {id:EntityId;dealer_id:EntityId;order_id:EntityId|null;item_id:EntityId|null;size_id:EntityId|null;kind:'rmp'|'custom'|'invalid';received:number|null;source_quantity:number|null;consumed:number;counter:number|null;usage_count:number;issues:string[];status:'ready'|'needs_reconciliation';available:number|null;group_needs_reconciliation:boolean;safe_action:'rebuild_counter'|null;version:StockEvidenceVersion}
export interface StockCounterRepair {receipt_id:EntityId;correction_id:EntityId;before:number|null;after:number}
export interface StockCounterHistory {id:EntityId;receipt_id:EntityId;before:number|null;after:number;reason:string;generation:string;created_at:string}
export interface StockAllocation {id:EntityId;receipt_id:EntityId;quantity:number}
export interface DispatchRecorded extends WorkRecorded {stock_receipt:StockReceipt;stock_allocations:StockAllocation[]}
export interface DealerAvailability {stock_status:'ready'|'partial'|'waiting_stock'|'needs_reconciliation'|'complete';available_to_dispatch:number|null;remaining_quantity:number}
export interface DealerStockFilters {kind?:'custom'|'rmp';product_id?:EntityId;rmp_class_id?:EntityId;rmp_brand_id?:EntityId;size_id?:EntityId}
export interface DealerStockBalance {
 id:EntityId;key:string;kind:'rmp'|'custom';size_id:EntityId;product_id:EntityId|null;
 rmp_class_id:EntityId|null;rmp_brand_id:EntityId|null;rmp_category_id:EntityId|null;
 status:'ready'|'needs_reconciliation';available:number|null;
 size_name:string|null;product_name:string|null;brand_name:string|null;
 /** Only dealers receive physical ledger totals. Customers receive the configured display percentage. */
 received?:number;consumed?:number;receipt_count?:number;
}
export interface BackorderPreview {
 preview_id:string;version:Version;expires_at:string;eligible_order_ids:EntityId[];
 excluded:Array<{order_id:EntityId;reason:'closed'|'already_linked'|'assigned_to_production'|'pending_change'}>;
 requirements:Array<{key:string;kind:'custom'|'rmp';size_id:EntityId;product_id:EntityId|null;class_id:EntityId|null;brand_id:EntityId|null;category_id:EntityId|null;required:number;available:number|null;shortage:number|null;purchase_quantity?:number;received:number;consumed:number;needs_reconciliation:boolean}>;
 lines:QuoteLineInput[];status:'ready'|'no_shortage'|'needs_reconciliation';stock_reservation:'none';quote:Quote|null;
}
export type DispatchMode='not_defined'|'customer'|'ho'|'makali_factory';
export interface DispatchDestination {mode:DispatchMode|'unknown';address:null|{id:EntityId;address:string|null;state:string|null;city:string|null;zip_code:string|null}}
export interface Delivery {id:EntityId;item_id:EntityId;order_id:EntityId;customer_id:EntityId;occurred_at:string|null;quantity:number;size_rows:number;order_state:'pending'|'completed'|'cancelled';history_state:'recorded';destination:DispatchDestination;destination_basis:'dispatch_snapshot'|'current_order_only'}
export interface TailorEarning {id:EntityId;item_id:EntityId;tailor_id:EntityId;base_product_id:EntityId|null;product_name:string|null;assigned:number;completed:number;pending:number;of_rate:string;sn_rate:string;unit_rate:string;amount:string|null;status:'calculated'|'needs_reconciliation'}
export interface TailorEarnings extends Page<TailorEarning> {
 summary:{rows:number;assigned:number;completed:number;pending:number;amount:string|null;calculated_subtotal:string;needs_reconciliation:boolean};
 period:{week_start:string;week_end:string;start_utc:string;end_exclusive_utc:string;timezone:'Asia/Kolkata'};
 basis:{formula:'legacy-tailor-v1';rates:'current_master';addons:'all_linked_base_addons';period:'assignment_date';completion:'current_at_read'};as_of:string;
}
export interface WorkHistoryRow {id:EntityId;history_id:EntityId;quantity_id:EntityId;remaining_before:number;quantity:number;occurred_at:string}
export interface WorkSize {id:EntityId;size_id:EntityId|null;size_name:string|null;quantity:number;cut:number;assigned:number;inspected:number;picked:number;dispatched:number;remaining:number}
export interface WorkDetail extends SavedEntity {order_number?:string|null;order_id:EntityId;product_id:EntityId|null;sample:boolean|null;planned_quantity:number;quantities:Page<WorkSize>;history:Page<WorkHistoryRow>}
export interface WorkQueueItem extends SavedEntity {
  search_matches?:OrderSearchMatch[]|null;
order_number?:string|null;order_id:EntityId;product_id:EntityId|null;cutter_id:EntityId|null;sample:boolean|null;cut:number;assigned:number;inspected:number;dispatched:number;due_at:string|null;prime:boolean;held:boolean}
export interface OperationalItemRow {id:EntityId;order_id:EntityId;product_name:string|null;quantity:number;tailor_id:EntityId|null;assigned:number;inspected:number;completed:boolean;needs_reconciliation:boolean;due_at:string|null;created_at:string|null;version:Version}
export interface JobsheetRow {id:EntityId;item_id:EntityId;quantity_id:EntityId;item_tailor_id:EntityId;tailor_id:EntityId;assignment_id:EntityId;assigned:number;inspected:number;picked:number;occurred_at:string}
export interface TailorWorkRow {id:EntityId;item_id:EntityId;tailor_id:EntityId;item_tailor_quantity_id:EntityId;quantity_id:EntityId;assigned?:number;remaining_before?:number;inspected:number;picked:number;occurred_at:string|null}
export interface WorkDetailPages {quantityCursor?:string;historyCursor?:string;limit?:number}
export type QuoteLineInput = ({kind:'custom';quantities:SizeQuantity[];sample?:SizeQuantity|null;brandings?:BrandingInput[]} & ({configuration:Configuration;preset_id?:never;preset_reuse_fingerprint?:never}|{preset_id:EntityId;preset_reuse_fingerprint?:string;configuration?:never}))
  | {kind:'rmp';skus:Array<{sku_id:EntityId;quantity:number}>;brandings?:BrandingInput[]};
export interface QuoteRequest {coverage_version?:string;coverage_owner_id?:string;coverage_order_id?:string;customer_id?:EntityId;address_id:EntityId;lines:QuoteLineInput[]}
export interface QuoteVariant {calculated_unit_price?:string;unit_price:string;quantity:number;sample_rate_applied?:boolean;sku_id?:EntityId;size_id?:EntityId;class_id?:EntityId;brand_id?:EntityId;category_id?:EntityId;price?:Price;display_unit_price?:string}
export interface QuoteLine {
  line:number;kind:'custom'|'rmp';preset_id?:EntityId;preset_reuse_fingerprint?:string;configuration:Configuration|null;quantities:NormalizedQuantities|null;
  variants:QuoteVariant[];branding:{unit_price:string;placements:Array<BrandingInput & {unit_price:string}>};
  quantity:number;subtotal:string;branding_total:string;cgst:string;sgst:string;igst:string;total:string;
  costs?:Record<string,string>;consumption?:string;
}
export interface QuoteCalculation {tax_state:string|null;currency:'INR';pricing_version:string;tax_included:boolean;context:CommercialContext;address_id:EntityId|null;lines:QuoteLine[];quantity:number;subtotal:string;branding_total:string;cgst:string;sgst:string;igst:string;total:string}
export interface Quote extends QuoteCalculation {quote_id:string;version:Version;expires_at:string;fingerprint:string}
export interface Markup {kind:'percentage'|'fixed';value:string}

export interface RpcTransport {
  schema(schema: string): {
    rpc(name: string,args: Record<string,unknown>): PromiseLike<{
      data: unknown; error: null|{message?: string;code?: string}
    }>
  }
}
export class SquadError extends Error {
  code: string; kind: 'session'|'forbidden'|'conflict'|'validation'|'not_found'|'unavailable'|'unexpected';
  constructor(error: {message?: string;code?: string});
}
export interface ReportPeriodRequest {from?:string;before?:string}
export interface ReportPeriod {from:string;before:string;start_utc:string;end_exclusive_utc:string;timezone:'Asia/Kolkata'}
export type SalesReportKind='customers'|'unique_customers'|'brands'|'classes'|'coordinators'|'customer_directory'|'order_items'|'custom_items'|'rmp_items';
export interface SalesReportFilters {status?:'all'|'pending'|'overdue'|'failed'|'completed';customer_id?:EntityId;customer_role?:3|10;zone_id?:EntityId;brand_id?:EntityId;class_id?:EntityId;coordinator_id?:EntityId;order_id?:EntityId;item_id?:EntityId;no_orders?:boolean;comparison?:'previous_period'|'weekly'|'monthly'|'quarterly'|'yearly'}
export interface SalesAggregate {id:EntityId;name:string|null;orders:number;quantity:number|null;subtotal:string|null;branding:string|null;tax:string|null;gross:string|null;closed_quantity:number|null;closed_subtotal:string|null;fill_rate:string|null;dealer_quantity:number|null;dealer_subtotal:string|null;dealer_closed_quantity:number|null;dealer_fill_rate:string|null;customer_quantity:number|null;customer_subtotal:string|null;customer_closed_quantity:number|null;customer_fill_rate:string|null;last_order_at:string;needs_reconciliation:boolean;previous_needs_reconciliation?:boolean;previous_quantity?:number|null;previous_subtotal?:string|null;quantity_difference?:number|null;subtotal_difference?:string|null;quantity_growth_percent?:string|null;subtotal_growth_percent?:string|null;growth_basis?:string}
export interface SalesItem {id:EntityId;order_id:EntityId;order_number?:string;kind:0|1;order_kind:0|1|2;ordered_at:string;due_at:string|null;delivered_at:string|null;dispatched_at:string|null;status:number;provider_status:string;customer:{id:EntityId;name:string|null;phone:string|null;role:number;price_type:string|null};coordinator:{id:EntityId|null;name:string|null};created_by:{id:EntityId|null;name:string|null};address:{city:string|null;state:string|null};brand:{id:EntityId|null;name:string|null};class:{id:EntityId|null;name:string|null};color:string|null;category:string|null;quantity:number;size_quantity:number|null;sizes:{id:EntityId;size_id:EntityId;name:string|null;quantity:number|null}[];size_rows:number;sizes_truncated:boolean;quantity_needs_reconciliation:boolean;subtotal:string|null;branding:string|null;tax:string|null;gross:string|null;unit_subtotal:string|null;stored_unit_price:string|null;order_amounts:{subtotal:string|null;branding:string|null;tax:string|null;gross:string|null;line_gross:string|null;difference:string|null;accepted_rounding_adjustment:string|null;basis:'order_header_not_additive_per_item'};remark:string|null;remark_truncated:boolean|null;source_record_id:string|null;feedback:{id:EntityId;rating:string|null;positive_comments:string|null;negative_comments:string|null}|null;product:{id:EntityId;name:string|null;description:string|null}|null;current_master_costs:Record<string,string|number|null>|null;sku:{basis:'inferred_from_legacy_size_name_not_accepted_variant';data:{size_id:EntityId;sku_id:EntityId;name:string;archived:boolean;candidate_count:number}[]}|null}
export interface SalesCustomer {id:EntityId;name:string|null;email:string;phone:string|null;first_name:string|null;last_name:string|null;company_name:string|null;registered_by:number|null;approved:boolean|null;onboarded:boolean|null;gst_no:string|null;source_record_id:string|null;coordinator:{id:EntityId;name:string|null;email:string}|null;first_dealer:{id:EntityId;name:string|null;email:string}|null;dealer_count:number;zone:{id:EntityId|null;name:string|null};price_type:{id:EntityId|null;name:string|null};address:{address:string|null;state:string|null;city:string|null;zip_code:string|null}|null;last_order_at:string|null}
export type SalesReportRow<K extends SalesReportKind>=K extends 'customer_directory'?SalesCustomer:K extends 'order_items'|'custom_items'|'rmp_items'?SalesItem:K extends 'unique_customers'?never:SalesAggregate;
export type SalesReport<K extends SalesReportKind>=Page<SalesReportRow<K>> & {report:K;period:ReportPeriod;as_of:string;basis:Record<string,string>;summary:Record<string,string|number|boolean|null>;previous_period?:ReportPeriod|null};
export interface SalesCoordinatorMetrics {subject_id:EntityId;customers:{current:number;dealers:number|null;pending_approval:number;pending_onboarding:number;new_in_period:number};orders:{total:number;completed:number;cancelled:number;pending:number;unique_customers:number};backlog:{pending:number;pending_criteria:number;overdue:number;critical:number};feedback:{count:number;average:string|null;invalid_source_count:number};sales?:{placed:string|null;completed:string|null;needs_reconciliation:boolean};targets?:Page<Milestone>;target_basis?:string;period:ReportPeriod;as_of:string;basis:Record<string,string>}
export interface TailorRank {id:EntityId;name:string;role:5|6;parent_tailor_id:EntityId|null;position:number;rank:number;assigned:number;completed:number|null;amount?:string|null;needs_reconciliation:boolean}
export interface WorkMetrics {
  cohort:{orders:number;completed:number;cancelled:number;pending:number;completed_on_time:number;completed_with_dates:number;on_time_percent:string|null};
  backlog:{pending_orders:number;overdue_orders:number;critical_orders:number;worker_original_due_overdue:number;worker_original_due_unknown:number;worker_original_due_basis:string};
  factory_balances:{items:number;needs_reconciliation:boolean;invalid_items:number;remaining_cut:number|null;remaining_assignment:number|null;remaining_inspection:number|null;remaining_dispatch:number|null};
  work_in_period:{cut:number;assigned:number;inspected:number;dispatched:number};
  worker_stages:{not_started:number;in_progress:number;completed:number;unknown:number};
  feedback:{count:number;average:string|null;invalid_source_count:number;scope:'visible_received_feedback'};
  period:ReportPeriod;as_of:string;basis:Record<string,string>;
}
export type FeedbackEntity='Order'|'Item';
export interface RatingFields {score:string;positive_comments?:string|null;negative_comments?:string|null}
export interface Rating extends SavedEntity {score:string|null;from_id:EntityId;to_id:EntityId;from_name:string|null;to_name:string|null;from_role:string|null;to_role:string|null;entity_kind:FeedbackEntity;entity_id:EntityId;positive_comments:string|null;negative_comments:string|null;archived:boolean;moderation_reason?:string|null;created_at:string;updated_at:string}
export interface RatingSummary {count:number;valid_count:number;average:string|null;invalid_source_count:number;scope:'visible_feedback_on_entity'}
export type AppPlatform='android'|'ios'|'web';
export interface AppBootstrap {api_version:1;client:'squad';platform:AppPlatform;minimum_version:string|null;recommended_version:string|null;update_url:string|null;update_required:boolean;update_available:boolean;version_check:'unknown_client_version'|'no_minimum_configured'|'checked'}
export interface AppRelease {platform:AppPlatform;minimum_version:string|null;recommended_version:string|null;update_url:string|null;version:Version}
export type SettingsGroup='app_releases'|'integrations'|'cities'|'zones'|'criteria';
export interface IntegrationPreferences {version:Version;airtable_enabled:boolean;warehouse_provider:'dashboard'|'unicommerce';warehouse_provider_mutable:false;imported_airtable_enabled:boolean;provider_configuration:'server_only'}
export interface SettingsMaster extends SavedEntity {name:string;parent_id:EntityId|null;archived:boolean}
export interface Promotion {id:EntityId;name:string|null;category:string|null;upload_date:string|null;file_size:string|null;thumbnail:MediaReference|null;content:null|{kind:'external';url:string;provider:'youtube'|'google_drive'|'vimeo'}|{kind:'file';media:MediaReference|null};updated_at:string}
export interface Banner {id:EntityId;title:string|null;status:string|null;position:number|null;image:MediaReference|null;destination:{brand_id:EntityId|null;category_id:EntityId|null;class_id:EntityId|null};availability:{state:'not_loaded'}}
export interface BannerDestination {categoryId:EntityId|null;brandId:EntityId|null;classId:EntityId|null}
/** Returns validated exact decimal strings, or null when absent or invalid. */
export function parseBannerDestination(destination:unknown):BannerDestination|null;
export type JobState='pending'|'leased'|'done'|'dead';
export interface BackgroundJob {
 id:string;event:string;kind:string;entity_id:EntityId;state:JobState;attempts:number;
 available_at:string;created_at:string;completed_at:string|null;error_code:string|null;
 generation:string;version:Version;handler:string;handler_available:boolean;progress:0|100;
}
export interface JobAttempt {attempt:number;started_at:string;finished_at:string|null;state:'leased'|'done'|'failed'|'expired';error_code:string|null;}
export interface AuditEntry {id:EntityId;actor_id:string;legacy_user_id:EntityId|null;operation:string;kind:string;entity_id:EntityId|null;generation:string;created_at:string;}
export function createSquadClient(supabase: RpcTransport): Readonly<{
  /** Per-query cancellation. This client rejects mutation methods before transport. */
  withSignal(signal:AbortSignal):ReturnType<typeof createSquadClient>;
  bootstrap(platform:AppPlatform,version?:string|null):Promise<AppBootstrap>;
  saveCapabilities(id:EntityId,features:FeatureGrant[],reason:string,command:Command):Promise<SavedEntity & {features:FeatureGrant[];capabilities:Record<string,boolean>}>;
  promotions(filters?:{mode?:'assets';category?:string;upload_date?:string},page?:PageRequest):Promise<Page<Promotion>>;
  promotions(filters:{mode:'categories'},page?:PageRequest):Promise<Page<{category:string}>>;
  banners(page?:PageRequest):Promise<Page<Banner>>;
  settings(group:'app_releases',page?:PageRequest):Promise<Page<AppRelease> & {legacy_flutter_version:string|null;legacy_version_applied_to_squad:false}>;
  settings(group:'integrations',page?:PageRequest):Promise<IntegrationPreferences>;
  settings(group:'cities'|'zones'|'criteria',page?:PageRequest):Promise<Page<SettingsMaster>>;
  saveSettings(group:'app_releases',id:null,fields:Omit<AppRelease,'version'>,reason:string,command:Command):Promise<AppRelease>;
  saveSettings(group:'integrations',id:null,fields:{airtable_enabled:boolean},reason:string,command:Command):Promise<IntegrationPreferences>;
  saveSettings(group:'cities'|'zones'|'criteria',id:EntityId|null,fields:{name?:string;zone_id?:EntityId;archive?:boolean},reason:string,command:Command|CreateCommand):Promise<SavedEntity & {name:string;archived:boolean}>;
  jobs(state?:JobState|null,page?:PageRequest):Promise<Page<BackgroundJob>>;
  job(id:string):Promise<BackgroundJob & {recent_attempts:JobAttempt[]}>;
  retryJob(id:string,reason:string,command:Command):Promise<BackgroundJob>;
  audit(filters?:{kind?:string;entityId?:EntityId},page?:PageRequest):Promise<Page<AuditEntry>>;
  discoverLogin(email:string,surface:'native'|'web'):Promise<{next:'sign_in'|'not_found'|'code_only'|'get_help'|'staff'}>;
  requestLoginCode(email:string,requestId:string):Promise<{accepted:true;retry_after:number}>;
  verifyLoginCode(email:string,code:string):Promise<void>;
  verifyLoginLink(ticket:string):Promise<void>;
  completeResetLink(ticket:string,password:string,requestId:string):Promise<{completed:true}>;
  sendCustomerAccessEmail(customerId:string,purpose:'login'|'reset',requestId:string):Promise<AccessEmailReceipt>;
  customerAccessEmailStatus(receiptId:string):Promise<AccessEmailReceipt>;
  discoverAccount(email:string):Promise<{next:'sign_in'|'register'}>;
  requestRegistration(email:string,profile:RegistrationProfile,requestId:string):Promise<AccountProofRequest>;
  completeRegistration(proof:AccountProof):Promise<AccountProofResult>;
  requestConfirmation(email:string,requestId:string):Promise<AccountProofRequest>;
  completeConfirmation(proof:AccountProof):Promise<AccountProofResult>;
  requestRecovery(email:string,requestId:string):Promise<AccountProofRequest>;
  completeRecovery(proof:AccountProof):Promise<AccountProofResult>;
  invitePerson(id:EntityId,requestId:string):Promise<AccountProofRequest>;
  acceptInvitation(proof:AccountProof):Promise<AccountProofResult>;
  requestEmailChange(flowId:string,destination:string,expectedVersion:Version):Promise<EmailChangeRequestResult>;
  completeEmailChange(flowId:string,requestKey:string,code:string):Promise<EmailChangeCompletionResult>;
  saveDevice(installationId:string,platform:"android"|"ios"|"web",token:string,command:Command|CreateCommand):Promise<DeviceBinding>;
  removeDevice(id:string,command:Command):Promise<DeviceBinding>;
  notifications(id?:EntityId|null,page?:PageRequest):Promise<Page<InboxNotification> & {generation:string}>;
  observePush(id:string,generation:string,kind:'foreground'|'opened'):Promise<boolean>;
  pushHealth(days:1|2|7):Promise<PushHealth>;
  notificationFromPush(payload:unknown,projectRef:string):Promise<InboxNotification|null>;
  reserveTransferUpload(kind:CsvImportKind,resource:string|null,file:{filename:string;bytes:string|number},idempotencyKey:string):Promise<{id:string;state:'reserved'|'verified'|'used';upload_url?:string;bytes?:string;content_type?:'text/csv';expires_at?:string}>;
  verifyTransferUpload(id:string):Promise<{id:string;state:'verified'|'used'}>;
  requestImport(kind:'airtable',request:{action:'validate'}|{action:'apply'|'cancel';id:string;version:Version},idempotencyKey:string):Promise<Transfer>;
  requestImport(kind:CsvImportKind,request:ImportRequest,idempotencyKey:string):Promise<Transfer>;
  transfers(page?:PageRequest):Promise<Page<Transfer> & {generation:string;as_of:string}>;
  legacyImportHistory(kind:'airtable'|'prices',page?:PageRequest):Promise<Page<LegacyImportHistory> & {generation:string;as_of:string;origin:'legacy_snapshot';timestamp_basis:'legacy_naive'}>;
  transfer(id:string,page?:PageRequest):Promise<Transfer & {rows:Page<TransferRow>;as_of:string}>;
  requestExport(resource:string,request:ExportRequest,idempotencyKey:string):Promise<Transfer>;
  downloadTransfer(id:string):Promise<{id:string;url:string;expires_in:120;generation:string;bytes:string;sha256:string}>;
  reviewStock(dealerId:EntityId,filters?:{receipt_id?:EntityId;order_id?:EntityId;item_id?:EntityId;size_id?:EntityId},page?:PageRequest):Promise<Page<StockReconciliationRow> & {as_of:string;data_revision:string;dealer_id:EntityId;summary_scope:'current_page';requires_review:number}>;
  rebuildStockCounters(dealerId:EntityId,receipts:Array<{id:EntityId;expectedVersion:StockEvidenceVersion}>,reason:string,idempotencyKey:string):Promise<{dealer_id:EntityId;state:'completed';repairs:StockCounterRepair[];data_revision:string}>;
  stockReconciliationHistory(dealerId:EntityId,receiptId?:EntityId|null,page?:PageRequest):Promise<Page<StockCounterHistory> & {as_of:string}>;
  reconcileIntegration(provider:'dashboard'|'unicommerce',scope:'orders'|'inventory'|'all',idempotencyKey:string,cursor?:string|null):Promise<{id:string;job_id:string;provider:'dashboard'|'unicommerce';scope:'orders'|'inventory'|'all';state:'queued'}>;
  integrationProgress(id:string):Promise<IntegrationProgress>;
  mailSettings():Promise<{data:MailSetting[]}>;
  saveMailSettings(kind:MailPurpose,recipientIds:EntityId[],command:Command):Promise<Omit<MailSetting,'configured'>>;
  warehouseSchedule():Promise<WarehouseSchedule>;
  configureWarehouseSchedule(enabled:boolean,command:Command):Promise<WarehouseSchedule>;
  weeklyTailorSchedule():Promise<WeeklyTailorSchedule>;
  configureWeeklyTailorSchedule(enabled:boolean,command:Command):Promise<WeeklyTailorSchedule>;
  airtableReports():Promise<{enabled:boolean;version:string;provider_configuration_required:true}>;
  configureAirtableReports(enabled:boolean,command:Command):Promise<{enabled:boolean;version:string}>;
  requestAirtableReports(family:'order'|'item'|'customer'|'tailor_pick',ids:EntityId[],idempotencyKey:string):Promise<{id:string;state:'queued';requested:number}>;
  previewCutover(acceptanceId?:string|null):Promise<CutoverPreview>;
  commitCutover(acceptanceId:string,expectedVersion:string,idempotencyKey:string):Promise<{id:string;environment:'staging'|'production';owned:true;generation:string;activated_at:string;source_run_id:string;source_watermark:string;acceptance_id:string;old_source_refresh_enabled:false}>;
  requestDocument<K extends DocumentKind>(kind:K,request:DocumentRequestByKind[K],idempotencyKey:string):Promise<{id:string;kind:K;state:'queued';generation:string}>;
  documents(filters?:{kind?:DocumentKind;state?:DocumentState;legacy?:boolean},page?:PageRequest):Promise<Page<GeneratedDocument>>;
  document(id:string):Promise<GeneratedDocument>;
  reserveDocumentAttachment(file:{filename:string;bytes:number;content_type:'application/pdf'|'image/png'|'image/jpeg'|'text/plain'|'application/msword'},idempotencyKey:string):Promise<{upload_id:string;state:string;expected_version:string;upload_url?:string;expires_at?:string;bytes:string;content_type:string}>;
  verifyDocumentAttachment(uploadId:string,command:Command):Promise<{upload_id:string;state:'verified'|'attached';sha256:string;bytes:string;content_type:string}>;
  /** Optional legacy-DOC capability; unavailable until the dedicated server route is enabled. */
  verifyLegacyDocumentAttachment(uploadId:string,command:Command):Promise<{upload_id:string;state:'verified'|'attached';sha256:string;bytes:string;content_type:string}>;
  finalizeDocumentAttachment(uploadId:string,command:Command):Promise<MediaReference & {status:'ready'}>;
  retryCatalogueEmail(id:string):Promise<{id:string;delivery_state:'pending'|'sent'}>;
  downloadDocument(id:string):Promise<{id:string;url:string;expires_in:120;generation:string;bytes:string;sha256:string}>;
  deliveryFailures(page?:PageRequest):Promise<Page<BackgroundJob>>;
  me(): Promise<Me>;
  /** Customer self-only; requires a recent actual password sign-in session. */
  closeAccount(confirmation:'DELETE MY ACCOUNT',command:Command):Promise<SavedEntity & {state:'closed';sessions_revoked:true;account_reconciliation:'queued'}>;
  reserveMediaUpload(target:{resource:string;record_id:EntityId|null;field:string},file:{filename:string;bytes:string;content_type:string},command:MediaCommand):Promise<{upload_id:string;state:string;upload_url?:string;expires_at?:string;bytes?:string;content_type?:string}>;
  verifyMediaUpload(uploadId:string,command:MediaCommand):Promise<{upload_id:string;state:'verified'|'attached';sha256:string;bytes:string;content_type:string}>;
  setAccountStatus(id:EntityId,action:'enable'|'disable'|'archive',reason:string,command:Command):Promise<{id:EntityId;version:string;state:'enabled'|'disabled'|'archived';account_reconciliation:'queued'}>;
  finalizeMediaUpload(uploadId:string,command:MediaCommand):Promise<MediaMutation>;
  detachMedia(target:{resource:string;record_id:EntityId;field:string},reason:string,command:MediaCommand):Promise<MediaMutation>;
  subscribeMutations(listener:()=>void):()=>void;
  validateCache(queries:readonly {name:string;args:Record<string,unknown>;hash:string}[]):Promise<{changed:boolean}[]>;
  cacheRevision():Promise<{revision:string;generation:string;as_of:string;manifest?:boolean;renditions?:boolean;query_validation?:boolean;media_revision?:string}>;
  mediaManifest(references:MediaReferenceInput[]):ReturnType<ReturnType<typeof createSquadClient>['mediaGrants']>;
  mediaGrants(references:Array<Pick<MediaReference,'resource'|'record_id'|'field'|'pointer'|'variant'>>,options?:{download?:boolean}):Promise<{references:Array<Omit<MediaReference,'status'> & {status:MediaReference['status']|'unavailable'|'external_unavailable';url?:string;expires_in?:number;bytes?:string;content_type?:string;sha256?:string;version?:string;original_filename?:string|null}>;generation:string;as_of:string}>;
  saveProfile(fields: ProfileFields,command: Command): Promise<Me>;
  coordinatorCustomers(filters?:CoordinatorCustomerFilters,page?:PageRequest):Promise<Page<CoordinatorCustomer>>;
  coordinatorCustomerHistory(customerId:EntityId,filters?:CoordinatorHistoryFilter,page?:PageRequest):Promise<CoordinatorHistory>;
  coordinatorCustomerOrder(customerId:EntityId,orderId:EntityId,page?:PageRequest):ReturnType<ReturnType<typeof createSquadClient>['order']>;
  coordinatorCustomerItem<S extends ItemSection='quantities'>(customerId:EntityId,orderId:EntityId,itemId:EntityId,section?:S,page?:PageRequest):Promise<OrderItemDetail<S> & {customer_id:EntityId}>;
  filterCounts(queries:readonly {key:string;source:string;args:object}[]):Promise<Record<string,string>>;
  people(filters?:PeopleFilters,page?:PageRequest):Promise<Page<Person> & {total_count?:number;order_counts?:DirectoryOrderCounts}>;
  person(id: EntityId): Promise<PersonDetail>;
  savePerson(id:EntityId|null,role:Persona,fields:PersonFields,command:Command|CreateCommand):Promise<PersonSaved>;
  saveFactoryTeam(id:EntityId|null,role:7|8|9,fields:PersonFields,command:Command|CreateCommand):Promise<PersonSaved>;
  saveTailor(id:EntityId|null,fields:Omit<PersonFields,'email'>,command:Command|CreateCommand):Promise<PersonSaved>;
  saveSubtailor(id:EntityId|null,fields:Omit<PersonFields,'email'>,command:Command|CreateCommand):Promise<PersonSaved>;
  archivePerson(id:EntityId,reason:string,command:Command):Promise<SavedEntity & {state:'archived';dependencies:string[]}>;
  factories(search?:string,page?:PageRequest):Promise<Page<SavedEntity & {name:string}>>;
  saveFactory(id:EntityId|null,name:string,command:Command|CreateCommand):Promise<SavedEntity & {name:string}>;
  saveAddress(id:EntityId|null,userId:EntityId,fields:AddressFields,command:Command|CreateCommand):Promise<AddressSaved>;
  completeCheckoutAddress(customerId:EntityId,ownerId:EntityId,personVersion:Version,address:Address|null,fields:AddressFields,key:string):Promise<SavedEntity & {person_version:Version}>;
  createAddressGuarded(userId:EntityId,fields:AddressFields,command:{idempotencyKey:string;expectedPersonVersion:Version}):Promise<AddressSaved>;
  addressSavedReceipt(userId:EntityId,fields:AddressFields,command:{idempotencyKey:string;expectedPersonVersion:Version}):Promise<{state:'unknown'}|{state:'committed';receipt:AddressSaved}>;
  archiveAddress(id:EntityId,userId:EntityId,command:Command):Promise<AddressSaved>;
  requestCustomerEmailChange(id:EntityId,newEmail:string,reason:string,expectedVersion:string):Promise<{request_id:string}>;
  confirmCustomerEmailChange(id:EntityId,requestId:string,adminCode:string,customerCode:string):Promise<{changed:true}>;
  reviewCustomer(id:EntityId,fields:{approved?:boolean;onboarded?:boolean;registration_terms?:{coordinator_id?:EntityId;direct?:boolean;dealer_ids?:EntityId[];price_type_id?:EntityId|null}},reason:string,command:Command):Promise<SavedEntity & {approved:boolean|null;onboarded:boolean;account_reconciliation:'queued';commercial_rules:AddressSaved['commercial_rules']}>;
  saveCustomerLinks(id:EntityId,links:{coordinatorId:EntityId;dealerIds:EntityId[];direct:boolean},reason:string,command:Command):Promise<SavedEntity & {coordinator_id:EntityId;dealer_ids:EntityId[];direct:boolean;rerouted_pending_orders:number;integration:'queued'|'unchanged';commercial_rules:Omit<AddressSaved['commercial_rules'],'dealer_link_mode'> & {dealer_link_mode:'explicit'}}>;
  saveDealerRules(id:EntityId,fields:{auto_approve_customers?:boolean;zone_id?:EntityId|null},reason:string,command:Command):Promise<SavedEntity & {rules:{auto_approve_customers?:boolean;zone_id?:EntityId|null};applies_to:'future_onboarding'}>;
  saveCommercialRules(id:EntityId,fields:CommercialRules,reason:string,command:Command):Promise<SavedEntity & {rules:CommercialRules;pricing_applies_to:'future_quotes'}>;
  assignmentExport(input:{coordinator_id?:string;search?:string;ids?:string[]}):Promise<{ref:string;expires_at:string;rows:AssignmentRow[];coordinators:{sc_id:string;sc_name:string}[]}>;
  assignmentReview(input:{ref:string;rows:(AssignmentRow & {new_sc_id:string})[]}):Promise<AssignmentReview>;
  assignmentStatus(id:string):Promise<AssignmentReview>;
  assignmentApply(input:{id:string;batch:number;reason:string}):Promise<AssignmentReview>;
  assignmentHistory():Promise<{id:string;state:string;created_at:string;applied:number;total:number}[]>;
  reassignCustomers(customers:Array<SavedEntity>,coordinatorId:EntityId,reason:string,idempotencyKey:string):Promise<Reassignment>;
  dealerCustomerCount(search?:string):Promise<{actor_id:EntityId;auth_id:string;generation:string;search:string;count:string}>;
  paymentInstructions(orderId:EntityId,generation:string,includeUpi?:boolean):Promise<PaymentInstructions>;
  requestCoordinator(coordinatorId:EntityId,reason:string,idempotencyKey:string):Promise<CoordinatorRequest>;
  coordinatorRequestReceipt(coordinatorId:EntityId,reason:string,idempotencyKey:string):Promise<{state:'unknown'}|{state:'committed';receipt:CoordinatorRequest}>;
  coordinatorRequests(filters?:{state?:'pending'|'approved'|'rejected'|'all';customerId?:EntityId},page?:PageRequest):Promise<Page<CoordinatorRequestDetail>>;
  decideCoordinatorRequest(id:EntityId,decision:'approved'|'rejected',reason:string,customerVersion:Version,command:Command):Promise<SavedEntity & {state:'approved'|'rejected';assignment:Reassignment|null}>;
  relationshipOptions(kind:'customer_types'|'distributor_type'|'coordinators'|'dealers'|'cities'|'zones'|'price_types'|'brands',context?:{customerId?:EntityId;search?:string},page?:PageRequest):Promise<Page<{id:EntityId;name:string;parent_id:EntityId|null}>>;
  orders(filters?: OrderFilters,page?: PageRequest): Promise<Page<OrderSummary>>;
  order(id: EntityId,items?: PageRequest): Promise<OrderSummary & {integration?:OrderIntegration|null;comment:string|null;dispatch_destination:DispatchDestination;items:Page<OrderItem>;pending_change:null|{id:string;kind:'cancel'|'delete'|'edit';state:'queued'|'running';created_at:string}}>;
  orderSection<S extends keyof OrderSections>(id:EntityId,section:S,page?:PageRequest):Promise<Page<OrderSections[S]> & {section:S;order_id:EntityId;version:Version;commitment?:WorkerCommitment|null}>;
  ratings(kind:FeedbackEntity,id:EntityId,filters?:{fromId?:EntityId;toId?:EntityId;includeArchived?:boolean},page?:PageRequest):Promise<Page<Rating> & {summary:RatingSummary}>;
  saveRating(id:EntityId|null,kind:FeedbackEntity,entityId:EntityId,toId:EntityId|null,fields:RatingFields,command:Command|CreateCommand):Promise<Rating & {summary:RatingSummary}>;
  archiveRating(id:EntityId,reason:string,command:Command):Promise<SavedEntity & {archived:true;summary:RatingSummary}>;
  dashboard(filters?: OrderFilters): Promise<Dashboard>;
  orderStats(filters?: OrderFilters, subject?: OrderStatsSubject | null): Promise<OrderStats>;
  peopleOrderCounts(kind: OrderStatsSubjectKind, ids: EntityId[]): Promise<DirectoryOrderCounts>;
  dealerStock(filters?:DealerStockFilters,context?:{dealerId?:EntityId;customerId?:EntityId},page?:PageRequest):Promise<Page<DealerStockBalance> & {context:{dealer_id:EntityId;customer_id:EntityId;physical:boolean;visibility_percentage:number}}>;
  previewBackorder(orderIds:EntityId[],addressId:EntityId,quantities?:Array<{key:string;size_id:EntityId;quantity:number}>):Promise<BackorderPreview>;
  placeBackorder(previewId:string,dueAt:string,command:Command):Promise<OrderPlacement & {preview_id:string;linked_order_versions:Record<EntityId,Version>;stock_reservation:'none'}>;
  backorderPlacementReceipt(previewId:string,quoteId:string,dueAt:string,command:Command):Promise<{state:'unknown'}|{state:'committed';receipt:OrderPlacement & {preview_id:string;linked_order_versions:Record<EntityId,Version>;stock_reservation:'none'}}>;
  saveDispatchDestination(id:EntityId,destination:DispatchMode,reason:string,command:Command):Promise<SavedEntity & {destination:DispatchDestination}>;
  deliveries(filters?:{from?:string;before?:string;order_id?:EntityId;customer_id?:EntityId},page?:PageRequest):Promise<Page<Delivery>>;
  salesReport<K extends SalesReportKind>(kind:K,period?:ReportPeriodRequest,filters?:SalesReportFilters,page?:PageRequest):Promise<SalesReport<K>>;
  salesCoordinatorMetrics(subjectId?:EntityId|null,period?:ReportPeriodRequest):Promise<SalesCoordinatorMetrics>;
  workMetrics(period?:ReportPeriodRequest,scope?:{subjectId?:EntityId;factoryId?:EntityId}):Promise<WorkMetrics>;
  tailorLeaderboard(factoryId?:EntityId|null,period?:ReportPeriodRequest,page?:PageRequest):Promise<Page<TailorRank> & {summary:{subjects:number;completed:number;needs_reconciliation:boolean};period:ReportPeriod;as_of:string;basis:Record<string,string>}>;
  tailorEarnings(tailorId:EntityId,period?:{weekStart?:string;includeTeam?:boolean},page?:PageRequest):Promise<TailorEarnings>;
  catalogue(kind?:'types'|'categories'|'products',filters?:CatalogueFilters,page?:PageRequest):Promise<Page<CatalogueOption>>;
  baseProduct(id:EntityId):Promise<CatalogueOption>;
  catalogueOptions(kind?:'brands'|'categories'|'sizes'|'price_type'|'main_categories',customerId?:EntityId|null,page?:PageRequest):Promise<Page<CatalogueOption> & {context:CommercialContext}>;
  searchCatalogueOptions(kind:'categories'|'brands',search:string,customerId?:EntityId|null,page?:PageRequest):Promise<Page<CatalogueSearchOption> & {context:CommercialContext}>;
  homeCatalogue(brandId?:EntityId|null,categoryId?:EntityId|null,page?:PageRequest):Promise<HomePage>;
  categoryBrands(categoryId:EntityId,customerId?:EntityId|null,page?:PageRequest):Promise<Page<CatalogueOption> & {context:CommercialContext}>;
  readyMade(filters?:ReadyMadeFilters,customerId?:EntityId|null,page?:PageRequest):Promise<Page<ReadyMadeClass> & {context:CommercialContext}>;
  readyMadeDetail(id:EntityId,customerId?:EntityId|null):Promise<ReadyMadeClass & {context:CommercialContext}>;
  readyMadeShare(classId:EntityId,brandId:EntityId,categoryId:EntityId,customerId?:EntityId|null):Promise<ReadyMadeShare>;
  readyMadeVariants(classId:EntityId,customerId?:EntityId|null,filters?:ReadyMadeFilters,page?:PageRequest):Promise<Page<ReadyMadeVariant> & {context:CommercialContext}>;
  configuratorOptions(baseId:EntityId,kind:'sizes',selection?:{parentId?:EntityId;partId?:EntityId},page?:PageRequest):Promise<Page<{id:EntityId|null;sc_size_id:EntityId;name:string;position:number|null;available:boolean}>>;
  configuratorOptions(baseId:EntityId,kind:Exclude<ConfiguratorKind,'sizes'>,selection?:{parentId?:EntityId;partId?:EntityId},page?:PageRequest):Promise<Page<CatalogueOption>>;
  validateQuantities(quantities:SizeQuantity[],sample?:SizeQuantity|null):Promise<NormalizedQuantities>;
  previewCustomPrices(request:CustomPricePreviewRequest):Promise<CustomPricePreview>;
  calculateQuote(request:{lines:QuoteLineInput[]}):Promise<QuoteCalculation & {purpose:'configuration_display_only'}>;
  resolveConfigurationSize(baseId:EntityId,scSizeId:EntityId,idempotencyKey:string):Promise<{id:EntityId;sc_size_id:EntityId;name:string}>;
  quote(request:QuoteRequest):Promise<Quote>;
  catalogueQuote(request:Omit<QuoteRequest,'address_id'>,markup?:Markup):Promise<QuoteCalculation & {markup:Markup;purpose:'catalogue_display_only'}>;
  configureProduct(configuration:Configuration,name:string,comment:string,idempotencyKey:string):Promise<SavedEntity & {style_number:string;fingerprint:string;reused:boolean}>;
  createCustomProduct(configuration:Configuration,name:string,comment:string,idempotencyKey:string):Promise<SavedEntity & {style_number:string;fingerprint:string;reused:boolean}>;
  presets(filters?:{id?:EntityId;base_product_id?:EntityId;style_number?:string;search?:string},page?:PageRequest):Promise<Page<Preset>>;
  /** The version is shared with product media mutations; can_edit requires exact ownership. */
  productImages(productId:EntityId,page?:PageRequest):Promise<Page<ProductImage> & {product_id:EntityId;version:Version;can_edit:boolean}>;
  saveProductImageComment(imageId:EntityId,comment:string,command:Command):Promise<ProductImage & {product_id:EntityId}>;
  deletePresets(presets:Array<{id:EntityId;version:Version}>,idempotencyKey:string):Promise<{deleted:EntityId[]}>;
  renamePreset(id:EntityId,name:string,command:Command):Promise<SavedEntity>;
  saveColor(targetKind:'fabric'|'part'|'addon',targetId:EntityId,name:string,hex:string,idempotencyKey:string):Promise<SavedEntity & {name:string;hex:string;reused:boolean}>;
  overrideQuote(quoteId:string,line:number,unitPrice:string,reason:string,command:Command):Promise<Quote>;
  saveBranding(design:BrandingSaveInput,command:Command|CreateCommand):Promise<SavedEntity & {product_id:EntityId|null}>;
  placeOrder(quoteId:string,details:OrderPlacementDetails,command:Command):Promise<OrderPlacement>;
  checkoutQuoteStatus(quoteId:string,key:string,customerId:string,version:string):Promise<{state:'expired-unused';quote_id:string;key:string;customer_id:string;version:string}|{state:'active';expires_at:string}|{state:'unknown'}>;
  orderPlacementReceipt(idempotencyKey:string,quoteId:string):Promise<OrderPlacementReceipt>;
  editOrder(id:EntityId,quoteId:string,quoteVersion:Version,details:OrderPlacementDetails,reason:string,command:Command):Promise<OrderAmendment>;
  orderItem<S extends ItemSection='quantities'>(id:EntityId,section?:S,page?:PageRequest):Promise<OrderItemDetail<S>>;
  dealerCustomerOrderItem<S extends ItemSection='quantities'>(customerId:EntityId,orderId:EntityId,itemId:EntityId,section?:S,page?:PageRequest):Promise<OrderItemDetail<S> & {context:{customer_id:EntityId;dealer_id:EntityId;order_id:EntityId}}>;
  saveOrderPriority(id:EntityId,prime:boolean,reason:string,command:Command):Promise<SavedEntity & {is_prime:boolean}>;
  saveOrderDue(id:EntityId,dueAt:string,reason:string,command:Command):Promise<SavedEntity & {due_at:string}>;
  recordOrderPayment(id:EntityId,status:'paid'|'unpaid'|'partial',paidAmount:string,reference:string,command:Command):Promise<SavedEntity & {payment_status:0|1|2;paid_amount:string}>;
  dealerCancelEligibility(id:EntityId):Promise<SavedEntity & {eligible:boolean}>;
  dealerFulfillmentCancel(id:EntityId,reason:string,command:Command):Promise<SavedEntity & {state:'queued'|'cancelled';request_id:string|null}>;
  cancelOrder(id:EntityId,kind:'cancel'|'delete',reason:string,command:Command):Promise<SavedEntity & {state:'queued'|'cancelled'|'deleted';request_id:string|null}>;
  forceCompleteOrder(id:EntityId,reason:string,command:Command):Promise<SavedEntity & {status:1;force_completed:true}>;
  assignFactory(id:EntityId,managerId:EntityId|null,reason:string,command:Command):Promise<SavedEntity & {manager_id:EntityId|null;factory_id:EntityId|null}>;
  assignWorker(id:EntityId,workerId:EntityId,dueAt:string,reason:string,command:Command):Promise<SavedEntity & {worker_id:EntityId;due_at:string}>;
  assignCutter(id:EntityId,cutterId:EntityId|null,reason:string,command:Command):Promise<WorkItemSaved & {cutter_id:EntityId|null}>;
  saveCriteria(id:EntityId,checks:Array<{id:EntityId;checked:boolean}>,command:Command):Promise<WorkItemSaved & {criteria_complete:boolean}>;
  saveWorkerCost(id:EntityId,unitCost:string,reason:string,command:Command):Promise<WorkItemSaved & {unit_cost:string;total_cost:string}>;
  saveWorkerStage(id:EntityId,stage:WorkerStage,reason:string,command:Command):Promise<WorkItemSaved & {stage:WorkerStage;order_completed:boolean;stock_receipt:StockReceipt}>;
  saveWorkerDue(id:EntityId,dueAt:string,reason:string,command:Command):Promise<SavedEntity & {due_at:string;original_due_at:string;baseline_basis:'assignment'|'first_observed_change';delta_days:number}>;
  factoryQueue(filters?:{factoryId?:EntityId;phase?:ProductionPhase},page?:PageRequest):Promise<Page<FactoryQueueItem>>;
  recordCutting(id:EntityId,quantities:WorkQuantityInput[],occurredAt:string|null,command:Command):Promise<WorkRecorded>;
  inspectJobsheet(id:EntityId,quantities:WorkInspectionInput[],occurredAt:string|null,command:Command):Promise<WorkRecorded>;
  recordDispatch(id:EntityId,quantities:WorkQuantityInput[],occurredAt:string|null,command:Command):Promise<DispatchRecorded>;
  assignJobsheet(id:EntityId,allocations:WorkAllocationInput[],dueAt:string,completionBy:string,command:Command):Promise<WorkRecorded>;
  cuttingDetail(id:EntityId,pages?:WorkDetailPages):Promise<WorkDetail>;
  dispatchDetail(id:EntityId,pages?:WorkDetailPages):Promise<WorkDetail & Partial<DealerAvailability>>;
  cuttingQueue(filters?:{completed?:boolean;orderId?:EntityId},page?:PageRequest):Promise<Page<WorkQueueItem>>;
  dispatchQueueFiltered(filters?:{completed?:boolean;orderId?:EntityId;search?:string;type?:'all'|'custom'|'ready_made';sort?:'created'|'due'},page?:PageRequest):Promise<Page<WorkQueueItem & Partial<DealerAvailability>>>;
  dispatchQueue(filters?:{completed?:boolean;orderId?:EntityId},page?:PageRequest):Promise<Page<WorkQueueItem & Partial<DealerAvailability>>>;
  jobsheets(filters?:{itemId?:EntityId;tailorId?:EntityId},page?:PageRequest):Promise<Page<JobsheetRow>>;
  operationalItems(filters?:{tailorId?:EntityId;completed?:boolean|null;itemId?:EntityId;orderId?:EntityId},page?:PageRequest):Promise<Page<OperationalItemRow>&{status_basis:"item_inspection"|"selected_tailor_assignment"}>;
  tailorWork(filters?:{itemId?:EntityId;tailorId?:EntityId;history?:boolean},page?:PageRequest):Promise<Page<TailorWorkRow>>;
  productionProgress(orderId:EntityId):Promise<ProductionProgress>;
  tasks(filters?: {state?:0|1|2;orderId?:EntityId;query?:string|null;assignment?:'all'|'by_me'|'to_me'},page?:PageRequest):Promise<Page<Task>>;
  task(id:EntityId):Promise<Task>;
  taskAssignees(page?:PageRequest,filters?:{query?:string|null;role?:number|null}):Promise<Page<{id:EntityId;name:string;role:number}>>;
  saveTask(task:TaskInput,command:Command|CreateCommand):Promise<SavedEntity>;
  transitionTask(id:EntityId,state:0|1|2,command:Command):Promise<SavedEntity & {state:0|1|2}>;
  responsibility(id:EntityId):Promise<Responsibility>;
  responsibilities(filters?:{subjectId?:EntityId;kind?:0|1|2;completed?:boolean},page?:PageRequest):Promise<Page<Responsibility>>;
  saveResponsibilities(items:ResponsibilityInput[],idempotencyKey:string):Promise<{items:Array<SavedEntity & {subject_id:EntityId}>}>;
  transitionResponsibility(id:EntityId,state:'pending'|'completed'|'archived',reason:string|null,command:Command):Promise<SavedEntity & {state:string}>;
  milestones(subjectId?:EntityId,page?:PageRequest,state?:"all"|"pending"|"achieved"|"current"):Promise<Page<Milestone> & {year_completed?:string}>;
  createMilestones(subjectId:EntityId,targets:Array<{name:string;start:string;end:string;amount:string}>,idempotencyKey:string):Promise<{data:SavedEntity[];created:number}>;
  orderBuyer(customerId:EntityId,orderId?:EntityId):Promise<PersonDetail>;
  handoffCoveredOrder(id:EntityId,handlerId:EntityId,reason:string,command:Command):Promise<SavedEntity & {handler_id:string;credited_id:string}>;
  coverageAudit(filters:CoverageAuditFilters,page?:PageRequest):Promise<Page<CoverageAuditOrder> & {
    placed_amount:string;completed_amount:string;count:number;period:{from:string;before:string}
  }>;
  milestoneOrders(id:string,filter:'all'|'covered'|'other'|'excluded',page?:PageRequest):Promise<Page<MilestoneOrder> & {subject_id:string;placed_amount:string;completed_amount:string;count:number}>;
  milestoneProgress(id:EntityId):Promise<MilestoneProgress>;
  saveMilestone(target:MilestoneInput,command:Command|CreateCommand):Promise<SavedEntity>;
  archiveMilestone(id:EntityId,reason:string,command:Command):Promise<SavedEntity & {archived:true}>;
}>;

export interface DeviceBinding {id:string;installation_id:string;platform:"android"|"ios"|"web";active:boolean;version:Version;expires_at:string}
export interface InboxNotification {id:EntityId;title:string;body:string;topic:string;created_at:string;delivery_status:0|1|2;push_state:"inbox_only"|"accepted"|"validated"|"skipped"|"pending"|null;target:{kind:string;id:EntityId}|null}

export type DocumentKind='catalogue'|'delivery_challan'|'tailor_weekly';
export type DocumentState='queued'|'rendering'|'ready'|'failed'|'expired'|'legacy_pending';
export interface CatalogueDocumentRequest {
 selection?:{category_ids?:EntityId[];brand_ids?:EntityId[];class_ids?:EntityId[];exclude_category_ids?:EntityId[];exclude_brand_ids?:EntityId[];exclude_class_ids?:EntityId[];parent_category?:string};
 grid_columns?:2|3|4;markup?:Markup;company_name?:string;company_desc?:string;display_stock?:boolean;bank_details?:boolean;full_name?:string;account_no?:string;ifsc?:string;
 display_address?:boolean;building_name?:string;area?:string;remarks?:string;terms?:string;terms_reference?:MediaReferenceInput;delivery?:'download'|'email';
}
export interface DocumentRequestByKind {catalogue:CatalogueDocumentRequest;delivery_challan:{item_id:EntityId;dispatch_id:EntityId;delivery?:'download'|'email'};tailor_weekly:{tailor_id:EntityId;week_start?:string;include_team?:boolean;delivery?:'download'|'email'}}
export type DocumentRequest=DocumentRequestByKind[DocumentKind];
export interface GeneratedDocument {id:string;kind:DocumentKind;state:DocumentState;job_id?:string;generation:string;created_at:string;captured_at?:string|null;completed_at?:string|null;expires_at?:string|null;pages?:number|null;bytes?:string|null;error_code?:string|null;snapshot_hash?:string|null;delivery?:'download'|'email';delivery_state?:'not_requested'|'pending'|'sent'|'failed';completed_parts?:number;total_parts?:number|null;product_count?:number|null;processed_products?:number|null;recipient_email?:string|null;media_reference?:MediaReference|null}

export type CsvImportKind='masters'|'prices'|'zones';
export type ImportRequest={action?:'validate';upload_id:string;options?:{mapping?:Record<string,string>;match_field?:string;replace_all?:boolean}}|{action:'apply'|'cancel';id:string;version:Version};
export interface ExportRequest {columns?:string[];include_inactive?:boolean;search?:string;filters?:Record<string,string|number|boolean|null>}
export type TransferState='queued'|'validating'|'invalid'|'validated'|'applying'|'exporting'|'completed'|'failed'|'cancelled'|'expired';
export interface Transfer {id:string;direction:'import'|'export';kind:CsvImportKind|'airtable'|'export';resource:string|null;state:TransferState;job_id:string|null;version:Version;generation:string;total_rows:number;valid_rows:number;invalid_rows:number;applied_rows:number;error_code:string|null;created_at:string;completed_at:string|null;expires_at:string;download_ready:boolean;result:Record<string,unknown>}
export interface TransferRow {row:number;state:'pending'|'valid'|'invalid'|'applied'|'failed';errors:unknown[];result_id:EntityId|null}

export type OrderStatsSubjectKind = 'sales_coordinator' | 'production_coordinator' | 'factory' | 'customer' | 'job_worker';
export interface OrderStatsSubject { kind: OrderStatsSubjectKind; id: EntityId }
/** Flutter-parity counters. `completed` includes cancelled (legacy definition); see `completed_excl_cancelled`. */
export interface OrderStats {
  role: number; as_of: string; total_orders: number; pending: number; overdue: number; critical: number;
  completed: number; completed_excl_cancelled: number; cancelled?: number; pending_criteria?: number;
  /** Decimal string; present only for roles allowed to see order value (0,1,3,10). */
  total_value?: string;
  /** Sales Coordinator only. */
  total_pieces?: number;
  /** Job worker only. */
  efficiency?: number; amount_earned?: string;
}

export type CustomPriceScenario = {quantity:number;sample?:boolean} & ({configuration:Configuration;brandings?:BrandingInput[];preset_id?:never;preset_reuse_fingerprint?:never}|{preset_id:EntityId;preset_reuse_fingerprint?:string;configuration?:never;brandings?:never});
export interface CustomPricePreviewRequest {customer_id?:EntityId;scenarios:CustomPriceScenario[];include_volume?:boolean}
export interface CustomVolumePrice {quantity:number;unit_price:string;branding_unit_price:string;sample_rate_applied:boolean;rate_available:boolean;subtotal:string;branding_total:string;total:string}
export interface CustomPricePreview {purpose:'custom_price_preview';currency:'INR';tax_included:false;context:QuoteCalculation['context'];pricing_version:string;scenarios:{index:number;selection:CustomPriceScenario;prices:CustomVolumePrice[];preset_version:string|null;preset_reuse_fingerprint:string|null}[]}

export type PushHealth={
 since:string;checked:string;unrouted_registrations:number;sent_devices:number;invalid_devices:number;
 observations:{foreground:number;opened:number};
 devices:Array<{platform:string;active:number;accounts:number}>;
 totals:Array<{role_id:number|null;intended:number;accepted:number;inbox_only:number;failed:number;pending:number}>;
};

export interface AccessEmailReceipt {receipt_id:string;state:'queued'|'accepted'|'failed'|'unavailable'|'limited';retry_after?:number}

export interface AssignmentRow {customer_id:string;customer_name:string;current_sc_id:string;current_sc_name:string}
export interface AssignmentReview {
 id:string;state:'invalid'|'validated'|'applying'|'completed'|'conflict';next_batch:number|null;batches:number;reason?:string;expires_at:string;omitted:number;
 rows:(AssignmentRow & {row:number;new_sc_id:string;new_sc_name:string;pending:number;coverage:number;status:'invalid'|'unchanged'|'proposed'|'applied'|'conflict';error?:string})[];
}
