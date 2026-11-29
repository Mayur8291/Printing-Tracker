# Database

## Repeat order templates (`order_templates`)

**Purpose:** Saved repeat-order forms for Printing Orders.

**RLS:** SELECT any authenticated user (`order templates read authenticated`, migration `20261013064231_order_templates_shared_read.sql`). INSERT `user_id = auth.uid()`. UPDATE/DELETE owner or `jwt_user_is_admin()`. Applied on staging and production.

**Query:** list `order by updated_at desc`. Images in public bucket `order-template-images`.

**Rollback:** restore SELECT `auth.uid() = user_id or jwt_user_is_admin()`.

## Daily ops briefing

**Purpose:** Per-user follow-up queue and one open task per source. Migration `20261009102008_ops_daily_briefing.sql` — applied on staging and production.

### Views (security_invoker)

| View | Rows |
|------|------|
| `rpt_ops_my_open_jobs` | Incomplete `orders` where `created_by = auth.uid()`. Flags overdue / due soon / open 7+ days. |
| `rpt_ops_my_production` | Same user, `is_production_order` and not complete. |
| `rpt_ops_my_pending_pay` | Job-sheet pending amount on those orders; admins also AR they own from `ar_invoice_outstanding_view`. |

### `ops_followup_task_link`

| Column | Type | Purpose |
|--------|------|---------|
| `assignee_id` | uuid | Task owner (`auth.uid()`) |
| `source_kind` | text | `open_job` / `production` / `pending_pay` / `ar_invoice` |
| `source_id` | text | Order pk or invoice uuid |
| `task_id` | uuid | FK `user_goal_tasks` |

Unique `(assignee_id, source_kind, source_id)`. RLS: read/insert/delete own.

### `ops_briefing_notifications`

| Column | Type | Purpose |
|--------|------|---------|
| `recipient_user_id` | uuid | Who sees the nag |
| `briefing_date` | date | IST calendar day |
| `open_jobs_count` / `production_count` / `pending_pay_count` | int | Snapshot counts |

Unique `(recipient_user_id, briefing_date)`. Select own. Insert via `ops_insert_daily_briefings` (cron).

### RPCs

- `ops_create_followup_task(p_source_kind, p_source_id, p_title, p_description)` — security definer; must own the queue row.
- `ops_insert_daily_briefings()` — postgres/cron only. Schedule `30 3 * * *` UTC.

**Rollback:** unschedule cron; drop functions, views, tables.

## Asset Management register

Company IT assets from Tools → Asset Management → **Add asset** / **New asset**. List lives in **Assets**.

### `hr_assets`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `tag` | text unique | Sequential `IT-00001`+ barcode id |
| `name` | text | Asset name (required) |
| `category` | text | Laptop, Monitor, Phone, … |
| `manufacturer` | text | Optional |
| `model` | text | Optional |
| `serial_number` | text | Optional |
| `purchase_date` | text | Optional free text from the form |
| `location` | text | Home location |
| `status` | text | `Available`, `Checked out`, `Maintenance`, `Retired` |
| `assignee_user_id` | uuid | FK → `profiles.id` when checked out; null when available |
| `assignee_name` | text | Name snapshot |
| `notes` | text | Optional |
| `charger_included` | boolean | Form Yes/No |
| `created_by` | uuid | FK → `profiles.id` (`auth.uid()` on insert) |
| `created_at` | timestamptz | Insert time |
| `updated_at` | timestamptz | Assign / check-in / row touch |

**Indexes:** unique `tag`; `created_at desc`; `(status, created_at desc)`.

**Constraints:** name not empty; tag `IT-` + digits; assignee set ⇔ status `Checked out`.

**RLS:** Select authenticated. Insert `created_by = auth.uid()`. Update authenticated. No delete. Realtime publication on.

**Migration:** `20260903090955_hr_assets.sql` — **staging only** (`scvojtvgnkmbupvyslmb`). Not on production until an explicit release.

**Query pattern:** List `order by created_at desc`. Insert from Save asset (client allocates next tag, retries on unique clash). Assign / check-in update `status` + assignee fields.

**Rollback:** drop trigger, function, policies, then `hr_assets`.

## Step 5 Uniware bridge — One Source of Truth (2026-09-02)

Uniware owns ecom-facility on-hand. The platform stores a **read-only mirror**. Migration `20260902180000_step5_uniware_bridge.sql`, applied on **staging**. Contract: [UNIWARE_BOUNDARY.md](./UNIWARE_BOUNDARY.md).

| Object | Purpose |
|---|---|
| `uni_settings` | Singleton: default entity, Uniware marker location, optional facility code. Admin RLS write. |
| `uni_sync_log` | Per-feed run log (`inventory`, `sale_orders`, `shipments`, `invoices`, `returns`, `adjust_out`). Watermark on success. |
| `uni_inventory_mirror` | Facility × SKU × inventory_type from Uniware snapshot. `qty` = available; `qty_blocked` / `qty_open_sale` / `qty_putaway` since `20260904093145`. No client write. |
| `uni_sale_order` / `uni_shipment` / `uni_invoice` / `uni_return` | Idempotent upserts keyed on Uniware code. Not `so_order`. `uni_sale_order` holds **all Uniware channels** from Sync orders (Amazon / Flipkart / Not Funny / CUSTOM B2B). New platform B2B stays on `so_order`. |
| `uni_sale_order_line` | Exact Uniware `saleOrderItems` from `saleorder/get` (1 row ≈ 1 pc). `facility_code` since `20260905104510`. Used for Sold + DRR. Never package summaries. |
| `uni_item_sku` | Uniware item-type catalog codes so Sync inventory can resume past 1000-row pages. `uni_settings.catalog_search_start` / `catalog_complete`. Migration `20260905090157`. |
| `uni_transfer` | Draft → posted (platform ledger) → `api_ok` / `api_failed`. Number `UTR/<FY>/nnnn`. |
| `uni_feed_health_view` | Last finished run per feed; `stale` if missing, error, or older than 2 hours. `security_invoker`. |
| `core_location` `UNIWARE-ECOM` | Seeded virtual `uniware_facility` marker (`owner_system=uniware`). Never counted as platform stock. |

**Functions** (`ops_assert_admin()` except `uni_finish_sync`):

- `uni_begin_sync(feed)` / `uni_finish_sync(log, ok, rows, error)` — edge bookkeeping.
- `uni_drr_by_sku(p_from date, p_days int, p_facility text default null)` — Sold qty + DRR from exact Uniware items in sold/invoiced statuses (`DISPATCHED`, `DELIVERED`, `INVOICED`, …). Optional facility. Empty-status package rows are not sales.
- `uni_post_transfer(id)` — posts `inv_post_movement` only when from/to `owner_system` matches direction. Does **not** call Uniware.
- `uni_mark_transfer_api(id, ok, ref, error)` — records the adjust API result.

**RLS:** authenticated SELECT on all `uni_*`. Admin write on `uni_settings` + `uni_transfer` only. Mirror tables: edge service role.

**Rollback:** drop `uni_*` tables/views/functions; keep `UNIWARE-ECOM` location or mark inactive.

## Step 4 billing & receivables — One Source of Truth (2026-09-02)

Invoices generated from dispatch; money is a document (law 3). Migration `20260902170000_step4_billing_receivables.sql`, applied on **staging**. Money tables have **no direct write policies** — `bill_generate_from_dispatch`, `ar_issue_credit_note`, `ar_record_receipt` are the only doors. Documents are immutable once numbered (`bill_block_change`; totals write uses `ops.allow_status_change`).

| Object | Purpose |
|---|---|
| `ops_next_gstin_doc_no(entity, gstin, doc_type, date)` | Gapless sequence per entity × GSTIN × FY (law). Prefix `INV/` / `CN/`. Internal (no authenticated grant). |
| `bill_invoice` | One row per dispatch (`unique dispatch_id`). GSTIN, place of supply (2-digit), intra_state, credit_days snapshot, due_date, owner (from party, overridable), GST split totals. `invoice_no` unique. |
| `bill_invoice_line` | One row per dispatch line (`unique dispatch_line_id`): HSN, qty, rate, taxable, gst_rate, IGST or CGST+SGST, line_total. Paisa-safe CGST/SGST split (halves sum to tax). |
| `bill_credit_note` | Correction document; amount capped at invoice outstanding under lock. |
| `ar_receipt` / `ar_allocation` | Receipt (mode bank/upi/cash/cheque/adjustment, UTR) + allocations. Unique (receipt, invoice). Unallocated remainder = advance. |
| `ar_followup` | Collections working document (admin RLS write): next_date, note, outcome, open/done/cancelled. |
| `ar_invoice_outstanding_view` | total − credits − allocations; bucket NOT_DUE / 0-30 / 31-60 / 61-90 / 90+ / PAID; days_past_due. `security_invoker`. |
| `ar_customer_ledger_view` | invoiced − credited − received (receipt totals, so advances count). |

**Functions** (`ops_assert_admin()`):

- `bill_generate_from_dispatch(dispatch, gstin, pos, date, owner, note)` → numbers the invoice, copies dispatch lines × order rates, GST split, rolls `so_order` to `invoiced` when every dispatch of a fully-dispatched order is invoiced.
- `ar_issue_credit_note(invoice, amount, reason, date)` — reason required; amount ≤ outstanding.
- `ar_record_receipt(customer, entity, amount, date, mode, utr, note, allocations jsonb)` — allocation customer must match; amount ≤ outstanding; sum(alloc) ≤ receipt.
- `ar_credit_check(customer)` → `{credit_limit, outstanding, over_limit, oldest_overdue_days}` (soft warning for confirm).
- `ar_invoice_outstanding_locked` — internal, `FOR UPDATE`.

**RLS:** read authenticated; no write on money tables; admin write on `ar_followup` only. Audit on invoice, credit note, receipt, follow-up.

**Smoke-tested on staging** (rolled back): 10×₹200 @ 12% intra-state = ₹2240 (CGST 120); 2×₹100 @ 18% inter-state = ₹236 IGST; order status `invoiced`; edit/dup/over-CN/over-alloc blocked.

**Rollback:** reversing migration dropping `bill_`/`ar_` tables, views, functions. Posted staging documents would be lost.

## Internal Support issues

Staff-raised tickets from Tools → Internal Support Platform → Open Tickets → **Raise an Issue**. Open Tickets: admin sees every non-Resolved submit; non-admin sees only their own.

### `internal_support_issues`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `raised_by` | uuid | FK → `profiles.id` — who submitted (`auth.uid()` on insert) |
| `raised_by_name` | text | Name snapshot at submit (`profiles.full_name` or email) |
| `issue_types` | text[] | One or more issue Buttons (Internet, Food, …) |
| `floor` | text | Optional. Null when Food / Asset / Biometric / Lost belongings only |
| `comment` | text | Detail they typed |
| `status` | text | `Open`, `In Progress`, `Resolved`, `Closed` |
| `created_at` | timestamptz | Issue raised date |
| `updated_at` | timestamptz | Status / row touch |

**Indexes:** `created_at desc`; `(status, created_at desc)`; `(raised_by, created_at desc)`.

**RLS:** Select `raised_by = auth.uid()` or `jwt_user_is_admin()`. Insert only `raised_by = auth.uid()`. Update admin only and only when current `status <> 'Resolved'`. No delete. Realtime publication on.

**Migration:** `20260902044605_internal_support_issues.sql` (table), `20260902051939_internal_support_issues_rls_own_and_admin.sql` (own/admin RLS), `20260902054226_internal_support_issues_lock_resolved_status.sql` (lock Resolved) — **staging only** (`scvojtvgnkmbupvyslmb`). Not on production until an explicit release.

**Query pattern:** History `order by created_at desc`. Non-admin query adds `raised_by = session user`. Insert from Raise an Issue. Admin Status Select updates `status`.

**Rollback:** drop trigger, function, policies, then `internal_support_issues`.

## Step 3 sales orders — One Source of Truth (2026-09-02)

Orders that reserve stock, dispatch against reservations, job work, SLA (roadmap Step 3). Migration `20260902150000_step3_sales_orders.sql`, applied on **staging**. Same discipline as Step 2: drafting is admin RLS; numbering, reservations, stock moves and status flips only through SECURITY DEFINER functions guarded by triggers + the `ops.allow_status_change` transaction-local flag.

| Object | Purpose |
|---|---|
| `so_order` | Order header: customer (`crm_party`), entity, channel (b2b/counter/distributor/enquiry/ecom_uniware), fulfilment `location_id` (reservations + dispatches run against it), promised date, branding flag. Status machine draft → confirmed → in_production → ready → partially_dispatched → dispatched → invoiced → closed, + cancelled. Stage timestamps (`confirmed_at`, `production_started_at`, `ready_at`, `dispatched_at`) feed the SLA view. `so_no` assigned at confirm (`SO/<FY>/nnnn`). Commercial fields freeze after draft. |
| `so_line` | One row per SKU (per size) — never "LABEL-QTY" strings. qty/rate/tax + function-maintained counters `qty_reserved` (active) and `qty_dispatched`. Unique (so_id, sku_id). |
| `so_dispatch` / `so_dispatch_line` | Dispatch document: transporter, LR no, boxes, weight, e-way bill no, POD url. **Append-only** (block triggers, no direct write policies) — written only by `so_post_dispatch`. |
| `jw_job` / `jw_job_line` | Job work: kind (printing/embroidery/sublimation/stitching/other), worker party or in-house, source + worker locations (must differ), lines split input/output with qty_planned/qty_moved. Status draft → issued → received → closed, + cancelled (draft only). |
| `sla_policy` | Stage target hours per channel × stage (confirm_to_production / production_to_ready / ready_to_dispatch), unique per pair, admin-editable. |

**Functions** (SECURITY DEFINER, `ops_assert_admin()` gate):

- `so_confirm(so)` → assigns the gapless number, then `so_allocate`.
- `so_allocate(so)` → per line under lock: available = `inv_balance` (good) − active `inv_reservation`; reserves `least(need, available)` (partial OK, re-runnable after production/new stock). Returns qty newly reserved.
- `so_set_status(so, status, reason)` → transition matrix; **ready blocked unless every line has qty_reserved + qty_dispatched ≥ qty** (roadmap rule). Sets stage timestamps.
- `so_cancel(so, reason)` → only before any dispatch; releases active reservations, zeroes counters.
- `so_post_dispatch(so, lines jsonb, …)` → order must be ready/partially_dispatched; per line under lock: qty ≤ `qty_reserved` (roadmap rule) and ≤ open qty; consumes reservations FIFO via `so_consume_reservation` (partial rows split so every grain stays auditable), posts `dispatch` movements (ref `so_dispatch`), updates counters, rolls status to partially_dispatched/dispatched. Returns `DISP/<FY>/nnnn`. |
- `jw_issue(job)` → challan out: transfer movements source → worker location for input lines; assigns `JW/<FY>/nnnn`.
- `jw_receive(job, outputs jsonb, consumed jsonb, note)` → outputs must be declared lines (hard error otherwise); `production_out` into the source location, `consumption` burns inputs at the worker location. Leftover worker-location balance = pending/loss, visible in Stock Ledger.
- `jw_close(job)` (received only) / `jw_cancel(job, reason)` (draft only — issued jobs must receive/return stock).
- `ops_business_hours_between(from, to)` → business hours Mon–Sat 09:30–18:30 IST (Sundays off), used by the SLA view.

**Views** (`security_invoker = true`): `so_open_view` (qty ordered/reserved/dispatched, value, days overdue vs promised) and `so_sla_view` (order × applicable stage: elapsed business hours vs `sla_policy` target, `stage_done`, `breached`; open stages measure against `now()`).

**RLS:** read authenticated everywhere; admin write on drafting tables (`so_order`, `so_line`, `jw_job`, `jw_job_line`, `sla_policy`); **no write policies** on `so_dispatch`/`so_dispatch_line`. Audit triggers (law 4) on `so_order`, `so_dispatch`, `jw_job`, `sla_policy`. `so_consume_reservation` has no authenticated grant (internal).

**Smoke-tested on staging** (rolled-back transaction): 20 in stock → order 1 (15) fully reserved, order 2 (10) got only the remaining 5; ready blocked on the short order; two-part dispatch rolled partially_dispatched → dispatched; over-dispatch, direct status flips, dispatch edits and undeclared job outputs all blocked; cancel released reservations; job work round trip left exact balances; business hours = 2.00 for a 2-hour Tuesday window; drift 0.

**Rollback:** reversing migration dropping `so_`/`jw_`/`sla_` tables, views and functions. Posted staging documents would be lost.

## Step 2 procurement — One Source of Truth (2026-09-02)

PO lifecycle → GRN → QC → payables (law 3: money is a document). Migration `20260902120000_step2_procurement.sql`, applied on **staging**. Drafting documents are admin-writable via RLS; everything that moves stock/money or flips a status goes through SECURITY DEFINER functions. Status columns are protected by guard triggers + a transaction-local flag (`ops.allow_status_change`) only the functions set.

| Object | Purpose |
|---|---|
| `po_settings` | Singleton (id=1), admin-editable: `over_receipt_tolerance_pct` (default 5), `rate_variance_tolerance_pct` (default 2), `msme_due_cap_days` (default 45). |
| `crm_vendor_item.over_receipt_pct` | New column: per vendor-item tolerance override (beats the global setting). |
| `po_purchase_order` | PO header. Status machine: draft → approved → partially_received → fulfilled → closed; short_closed from approved/partially; cancelled from draft/approved with no receipts. `po_no` assigned at approval (gapless, per entity × FY, prefix `PO/<FY>/`). Commercial fields freeze after draft. Roadmap's sent/open deferred (see DECISIONS). |
| `po_line` | sku, qty_ordered, rate, tax_pct + counters qty_received/qty_rejected/qty_cancelled (function-maintained; frozen fields guarded after draft). Unique (po_id, sku_id). |
| `po_grn` / `po_grn_line` | Goods receipt working paper (draft) → posted by `po_post_grn` (grn_no `GRN/<FY>/0001`). Posted GRNs immutable except QC counters on lines. |
| `ap_bill` / `ap_bill_line` | Vendor bill. `unique (vendor_id, bill_no)` blocks double entry; `unique (grn_line_id)` on lines makes double billing structurally impossible. Approved bills immutable — corrections are debit notes. |
| `ap_debit_note` | Rejections / shortages / rate corrections (open/settled/cancelled), admin-writable. |
| `ap_payment` / `ap_payment_allocation` | Append-only (block triggers, **no** direct write policies) — written only by `ap_record_payment`. |

**Functions** (all SECURITY DEFINER, `ops_assert_admin()` gate = admin app users or server contexts):

- `po_approve(po)` → assigns number via `ops_next_doc_no` (auto-provisions the `core_sequence` row, then `core_next_sequence` under lock).
- `po_cancel(po, reason)` / `po_short_close(po, reason)` (kills pending qty) / `po_close(po)`.
- `po_post_grn(grn)` → per line under `FOR UPDATE`: vendor match, PO open, over-receipt check (pending + tolerance% of ordered; vendor-item override wins), QC routing (`qc_exempt` → good, else qc_hold), `inv_post_movement`, PO counters + status (only **positive** pending counts toward fulfilment).
- `po_record_qc(grn_line, pass, fail, note)` → same-location state-change movements (qc_hold→good / qc_hold→damaged); fail requires a note and bumps `po_line.qty_rejected`.
- `ap_approve_bill(bill, override_reason)` → three-way match: billed qty > received = hard stop; rate variance beyond tolerance needs override (recorded as `match_status='override'` + reason). Computes totals and due date: vendor credit days, capped at `msme_due_cap_days` for micro/small vendors (`msme_capped` flag).
- `ap_cancel_bill(bill, reason)` (draft only), `ap_record_payment(vendor, entity, amount, …, allocations jsonb)` (validates per-bill outstanding under lock).
- Helpers: `ops_assert_admin`, `ops_fy_label` (Apr–Mar), `ops_next_doc_no`, `ops_status_change_allowed`.

**Views** (`security_invoker = true`): `po_active_view` (pending qty/value, days overdue), `ap_bill_outstanding_view` (paid/outstanding/overdue), `ap_vendor_ledger_view` (billed − open debit notes − paid), `po_vendor_performance_view` (rejection %, on-time %).

**Step 1 ledger change:** `inv_movement.to_state` added; the old `from ≠ to` check became `from ≠ to OR to_state <> state` (constraint `inv_movement_loc_or_state_check`), `inv_post_movement` gained `p_to_state` (11th arg, default null = same state), `inv_recompute_drift` credits the destination with `coalesce(to_state, state)`.

**RLS:** read authenticated on all `po_`/`ap_` tables; admin write on drafting documents; no write policies at all on payments/allocations. Audit triggers (law 4) on `po_settings`, `po_purchase_order`, `po_grn`, `ap_bill`, `ap_debit_note`, `ap_payment`.

**Rollback:** drop the `po_`/`ap_` tables + views + functions, drop `inv_movement.to_state` and restore the old constraint/function — but only via a reversing migration; posted documents on staging would be lost.

## Step 1 stock ledger — One Source of Truth (2026-09-01)

Append-only stock ledger (law 2). Migration `20260901191500_step1_stock_ledger.sql`, applied on **staging**. All mutations go through SECURITY DEFINER functions with `FOR UPDATE` locks — no client code ever writes these tables. Role gate v1: admin app users + server contexts (`inv_assert_can_post`); department roles later.

| Object | Purpose |
|---|---|
| `inv_movement` | Append-only ledger: sku, from/to location, qty>0, state (good/qc_hold/damaged), reason (grn, qc_pass, qc_fail, putaway, transfer, pick, dispatch, return_in, adjustment, kit_build, kit_break, consumption, production_out, cycle_count), ref, lot, note, actor. UPDATE/DELETE blocked by trigger — corrections are reversing movements. |
| `inv_balance` | sku × location × state → qty (≥ 0), maintained only by `inv_apply_balance()` under row lock. |
| `inv_reservation` | Active reservations; available = balance − active reservations. |
| `inv_count_session` / `inv_count_line` | Cycle counts; `expected_qty` snapshots from balance on line insert (trigger); posting turns variances into `cycle_count` movements. Admin may write these two directly (working documents). |
| `inv_drift_alert` | Ledger-vs-balance mismatches found by the nightly recompute. |
| `inv_post_movement(...)` | The only door for stock changes. Validates qty/locations, requires a note for adjustments/cycle counts, applies balances under lock (never negative), inserts the ledger row. Returns movement id. |
| `inv_reserve` / `inv_release_reservation` | Reservation under lock against available; idempotent release. |
| `inv_kit_build` / `inv_kit_break` | Paired movements from `cat_kit` sharing one ref. |
| `inv_count_post(session)` | Posts count variances as movements, marks session posted. |
| `inv_recompute_drift()` | Full ledger recompute vs balances → `inv_drift_alert` rows. pg_cron `inv-drift-nightly` at 21:00 UTC (02:30 IST). |

**RLS:** select for `authenticated` on all; **no direct write policies** on movement/balance/reservation (functions only); count tables admin-write; drift admin-update. Function grants: `authenticated` may execute the public functions; `inv_apply_balance` and `inv_recompute_drift` are internal (no authenticated grant).

**Smoke-tested on staging** (rolled-back transaction): GRN → transfer → kit build → cycle count produced exact balances; over-issue, note-less adjustment, over-reserve and ledger UPDATE all blocked; drift = 0.

**Rollback:** drop the 6 `inv_*` tables + 9 functions, `cron.unschedule('inv-drift-nightly')`.

## Step 0 masters — One Source of Truth (2026-09-01)

Foundation masters for the Scott Ops Platform roadmap ([ONE_SOURCE_OF_TRUTH_ROADMAP.md](./ONE_SOURCE_OF_TRUTH_ROADMAP.md), laws in [laws.md](./laws.md)). Migration `20260901180000_step0_masters_and_entities.sql`, applied on **staging**. No UI yet; no data loaded except the 8 seeded brands. Scott API tables untouched.

| Table | Purpose |
|---|---|
| `core_entity` / `core_gstin` | Legal entities and every seller GSTIN (15). Every future document carries `entity_id` + `gstin_id`. |
| `core_sequence` | Gapless doc numbering per entity × gstin × doc type × FY. Allocate **only** via `core_next_sequence()` (SECURITY DEFINER, `FOR UPDATE` row lock, raises if no sequence configured). |
| `core_location` | Warehouses, zones, bins, virtual locations (`qc_hold`, `damaged`, `in_transit`, `job_worker`, `amazon_fc`, `distributor`, `uniware_facility`); `owner_system` = platform \| uniware \| external (law 5); `party_id` links job-worker/distributor locations. Check: `kind='virtual'` ⇔ `virtual_kind` set. |
| `cat_brand` → `cat_style` → `cat_colour` → `cat_sku` | Catalog. `cat_sku.sku_code` unique, **inherited as-is** (incl. Scott integration codes). `colour_id` nullable until legacy import is structured (must be filled before Step 1 go-live). `item_kind` finished_good \| raw_material \| packaging \| consumable. |
| `cat_gst_slab` | GST rate by price band as data, with effective dates. |
| `cat_kit` | Kit SKU → component SKUs × qty (kit ≠ component, qty > 0). |
| `cat_channel_listing` | SKU ↔ channel + ASIN/FSN/seller-SKU + entity. Unique (sku, channel, entity). |
| `crm_party` | One party master: customer \| vendor \| job_worker \| transporter \| principal. Owner, credit days/limit, PAN, `parent_id` (branches), `merged_into_id` (dedupe keeps history), MSME/Udyam fields, lead time, payment terms, `default_qc_required`. Unique normalized name per kind among unmerged rows. |
| `crm_party_gstin` / `crm_address` / `crm_contact` | Party detail rows (cascade delete with party). |
| `crm_party_bank` | Bank details, **admin-only RLS** (even select). |
| `crm_vendor_item` | Vendor × SKU: last rate, MOQ, lead time, `qc_exempt`, preferred rank. Rate history comes in Step 2. |
| `hr_employee` | People master linked to `profiles`; department, tier 1–6, manager, in-time, status. |
| `audit_log` | Who/when/what for every master change, written by `audit_row_change()` trigger (SECURITY DEFINER) on all Step 0 tables except `core_sequence`. Admin-only read; no direct writes. |

**RLS pattern:** select for `authenticated`; insert/update/delete admin-only via `jwt_user_is_admin()`. Exceptions: `crm_party_bank` (admin-only everything), `audit_log` (admin read only).

**Triggers:** `set_updated_at()` before update on all; `audit_row_change()` after insert/update/delete on all except `core_sequence` (a number allocation per document would flood the log — the documents are the trail).

**Rollback:** drop the 19 tables + `core_next_sequence`, `audit_row_change`, `set_updated_at`. No existing table was altered.

**UI:** The Platform Masters screen was removed from the sidebar. The tables remain. CSV import lived on that screen (see FLOWS.md → Platform Masters).

## Enquiries

Customer/product enquiries logged in the dashboard; admin assigns team members to follow up.

### `enquiries`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `enquiry_code` | text | `ENQ-#####` for enquiries, `CS-#####` for complaints. App allocates the prefix on insert (old trigger still stamps ENQ if the code is empty). Staging migration `20260819100000` adds `complaint_code_seq` and relabels leftover complaint ENQ rows. |
| `ticket_kind` | text | `enquiry` or `complaint` — Support tab split |
| `customer_name` | text | Required |
| `customer_phone` / `customer_email` | text | Optional contact |
| `product_details` | text | What customer asked for |
| `source` | text | Free text. Form offers Facebook, WhatsApp, Insta Reel, Insta Post, Google, Distributor, Walk-in, Reference. Reference saves as `Reference - <name>`. Old rows may still hold Phone / Email / Website / Other. |
| `notes` | text | Internal notes |
| `status` | text | `new`, `assigned`, `opened`, `in_progress`, `resolved`, `closed`. `opened` = worker viewed the ticket, no action yet (migration `20261005063756_enquiry_opened_status.sql`). |
| `opened_at` | timestamptz | First time assignee / tag holder / SLA fallback opened the detail. Null when admin-only views. |
| `last_reached_out_at` / `last_reached_out_comment` / `last_reached_out_by` | timestamptz / text / uuid | Latest staff reach-out to the customer. Comment required. FK `last_reached_out_by` → `profiles.id`. Migration `20261005074841_support_admins_and_reach_out.sql`. |
| `priority` | text | `low`, `normal`, `high`, `urgent` |
| `order_id` | text | Optional linked order code (Ready Stock or tracker) |
| `order_type` | text | `regular` or `customized` |
| `help_topic` | text | `enquiry`, `product_issue`, `regular` |
| `ownership_verified` | boolean | Phone last-10 match vs order customer phone |
| `assigned_because_unknown` | boolean | True when admin chose “I don’t know AM” → Gargi |
| `picked_at` | timestamptz | First Verified / Contacted / Close (or in_progress+) |
| `sla_escalated_at` / `escalated_to_id` | timestamptz / uuid | 2-hour unpicked escalation (usually Gargi) |
| `closed_at` | timestamptz | First Close |
| `feedback_rating` / `feedback_comment` / `feedback_at` | text / text / timestamptz | Customer feedback after Close (simulator or staff form) |
| `feedback_requested_at` | timestamptz | Set on first Close (survey queued) |
| `attachments` | jsonb | Photo objects `{path,name,mime,size}` |
| `assignee_id` | uuid | FK → `profiles.id` — who works on it |
| `assigned_by` / `assigned_at` | uuid / timestamptz | Admin assignment audit |
| `created_by` | uuid | FK → `profiles.id` — who logged enquiry |
| `tag_id` | uuid | FK → `enquiry_tags.id` (nullable, `on delete set null`). Enquiries only; complaints stay null. Index `enquiries_tag_idx`. |
| `customer_city` / `customer_state` | text | Enquiry contact location. City from `src/indianCities.js`; state derived client-side at save (`stateForCity`). Nullable. Migration `20261005063356_enquiry_customer_city_state.sql`. Rollback: drop both columns. |
| `created_at` / `updated_at` | timestamptz | Audit. Bulk CSV import may set `created_at` from the sheet's Date column (client-side cap: not after tomorrow). |

**RLS:** Admin full access; assignee and creator can read; SLA fallback (`escalated_to_id`) can read/update; **tag holder** (`enquiry_tag_visible(tag_id)`) can read/update; assignee can update status/notes on own rows **but cannot change assignee fields or `tag_id`**; creator can update own rows (photos after insert); insert: any authenticated as creator; **non-admin insert cannot set assignee_id**. Trigger `enquiries_guard_assignee_change` blocks non-admin assignee edits and non-admin tag changes. Migration `20260819120000_enquiries_creator_update.sql`, `20261005062316_enquiry_tags.sql`.

**Migration:** `20260817130922_add_enquiries_dashboard.sql`, Concierge desk `20260818082754_enquiry_concierge_desk.sql`, admin-assign + activity `20260818100000_enquiry_admin_assign_activity.sql`, close survey `20260818113000_enquiry_close_survey_message.sql`, code prefixes `20260819100000_enquiry_complaint_code_prefixes.sql` (staging: `ticket_kind`, `complaint_code_seq`, relabel complaint `ENQ-` → `CS-`), tags `20261005062316_enquiry_tags.sql`, city/state `20261005063356_enquiry_customer_city_state.sql`, opened status `20261005063756_enquiry_opened_status.sql` (rollback: drop `opened_at`, restore 5-value check after moving `opened` rows to `assigned`, recreate old index), support admin + reach-out `20261005074841_support_admins_and_reach_out.sql`.

**Drift note (2026-10-05):** staging `enquiries` has **no** `ticket_kind` column and no `enquiries update creator` policy — `20260819100000` / `20260819120000` never ran there. App reads kind from `help_topic` via its legacy select fallback. Reconcile before production release.

### `enquiry_tags`

Admin-managed topic list for enquiries (seed: Pets, HR, Corporate Giftings, End customer, Event).

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | PK |
| `name` | text | Unique case-insensitive (`lower(btrim(name))`) |
| `sort_order` | integer | Form order; admin adds get `last + 10` |
| `is_active` | boolean | `false` hides the tag from **New enquiry**; existing rows keep it |
| `created_by` | uuid | FK → `profiles.id` |
| `created_at` | timestamptz | Audit |

**RLS:** any authenticated reads; admin (`jwt_user_is_admin()`) writes. In `supabase_realtime`.

### `enquiry_tag_members`

Which users hold which tag. A tagged enquiry is visible to its tag holders.

| Column | Type | Purpose |
|--------|------|---------|
| `tag_id` | uuid | FK → `enquiry_tags.id` cascade |
| `user_id` | uuid | FK → `profiles.id` cascade |
| `created_at` | timestamptz | Audit |

PK `(tag_id, user_id)`. Index on `user_id`. **RLS:** admin reads/writes all; a user reads only their own rows. In `supabase_realtime`.

**Function:** `enquiry_tag_visible(uuid) → boolean`, security definer, stable: true when `auth.uid()` holds that tag. Used by `enquiries select scoped` and `enquiries update tag member`.

### `support_admins`

Who may admin Support without `profiles.role = admin`.

| Column | Type | Purpose |
|--------|------|---------|
| `user_id` | uuid | PK, FK → `profiles.id` cascade |
| `granted_by` | uuid | Platform admin who granted |
| `granted_at` | timestamptz | When |

**RLS:** any authenticated reads; only `jwt_user_is_admin()` writes. In `supabase_realtime`.

**Functions:** `jwt_user_is_support_admin()`, `jwt_user_can_admin_enquiries()` (`admin OR support_admin`). Enquiry select/update-admin/delete/insert-assign, tag write, activity select, SLA select use `jwt_user_can_admin_enquiries()`.

### `support_admin_audit`

Grant/revoke log. Platform admin reads and inserts (`actor_id = auth.uid()`).

**Rollback:** restore policies to `jwt_user_is_admin()`; restore previous guard body; drop reach-out columns; drop both tables and both functions.

**Rollback:** drop policy `enquiries update tag member`; recreate `enquiries select scoped` without the tag clause; restore the previous `enquiries_guard_assignee_change` body; `alter table enquiries drop column tag_id`; drop `enquiry_tag_members`, `enquiry_tags`, `enquiry_tag_visible`.

### `enquiry_sla_escalations`

One row per enquiry after 2 hours unpicked. Admin and `recipient_user_id` (Gargi) can read. Insert by admin/assignee/creator of the enquiry.

| Column | Type | Purpose |
|--------|------|---------|
| `enquiry_id` | uuid | FK → `enquiries.id` (unique) |
| `enquiry_code` / `customer_name` / `order_id` | text | Banner copy |
| `assignee_id` / `assignee_name` | uuid / text | Who missed the pick |
| `recipient_user_id` | uuid | Gargi (or first admin if no Gargi profile) |
| `message` | text | `{Name} has not picked ENQ-#####.` |

**Storage bucket:** `enquiry-attachments` (public URLs, authenticated upload to `{auth.uid()}/…`).

**Query pattern:** list newest 500 enquiries; unpicked SLA partial index `(created_at) WHERE picked_at IS NULL AND status IN ('new','assigned','opened')`.

**Rollback:** drop new columns / table / bucket policies; restore prior `enquiries select scoped` policy (no `escalated_to_id`).

### `enquiry_activity_log`

Staff/admin actions on an enquiry so admin can see pick, status, notes, close.

| Column | Type | Purpose |
|--------|------|---------|
| `enquiry_id` | uuid | FK → `enquiries.id` |
| `actor_id` | uuid | Who did the action |
| `action` | text | `created`, `assigned`, `opened`, `verified`, `contacted`, `reached_out`, `closed`, `status`, `details`, `feedback` |
| `detail` | text | Extra (status value, code) |
| `created_at` | timestamptz | When |

**RLS:** Platform admin + Support admin read all; actor reads own; assignee/creator/SLA fallback/tag holder read for that enquiry. Insert only as self (`actor_id = auth.uid()`).

**Migration:** `20260818100000_enquiry_admin_assign_activity.sql`

### `enquiry_outbound_messages`

Queued customer texts for the WhatsApp simulator.

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `enquiry_id` | uuid | FK → `enquiries.id` (nullable). Close survey rows have an enquiry; delay-alert rows are `null` |
| `phone` | text | Customer phone |
| `kind` | text | `buttons`, `delay_alert`, or `production_status` |
| `text` | text | Concierge copy |
| `buttons` | jsonb | Close: Feedback. Delay/status: Help / Access |
| `created_at` | timestamptz | When queued |

**Unique:** one outbound row per non-null `enquiry_id` (close survey). Delay rows skip that unique because `enquiry_id` is null.

**Triggers:** `enquiries_mark_feedback_requested` (BEFORE UPDATE) sets `feedback_requested_at`. `enquiries_queue_close_survey` (AFTER UPDATE, security definer) inserts the close-survey row if phone is present and no outbound row exists for that enquiry. It must **not** use `ON CONFLICT (enquiry_id)` after the delay-alert partial unique index. Survey insert errors are swallowed so Close still saves.

**RLS:** Admin / assignee / creator / SLA fallback can select and insert rows tied to an enquiry. Rows with `enquiry_id` null (delay alerts) are readable and insertable by any authenticated user.

**Rollback:** drop triggers/functions/table; drop `enquiries.feedback_requested_at`. Restore `enquiry_id` NOT NULL only after delay rows are gone.

**Realtime:** table added to `supabase_realtime`.

**Migrations:** `20260818113000_enquiry_close_survey_message.sql`, `20260818180000_support_delay_alerts.sql` (nullable `enquiry_id`), `20260819062942_fix_close_survey_conflict.sql`, `20260819113000_production_status_whatsapp.sql`.

### `support_delay_alerts`

Production delay notices sent from Support (admin and staff).

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `order_id` | text | Order number shown in the customer text |
| `customer_name` | text | Optional; used in greeting |
| `phone` | text | Queue key for the WhatsApp simulator |
| `old_delivery_date` | date | Optional old date |
| `new_delivery_date` | date | Required new date |
| `reason` | text | Default `Production delay` |
| `message` | text | Full Concierge delay copy |
| `sent_by` | uuid | FK → `profiles.id` |
| `created_at` | timestamptz | When sent |

**RLS:** Authenticated select all. Insert only when `sent_by = auth.uid()`.

**Realtime:** table added to `supabase_realtime`.

**Rollback:** drop table; restore previous outbound unique/NOT NULL if no delay rows remain.

**Migration:** `20260818180000_support_delay_alerts.sql` (staging).

### `support_production_status_alerts`

Automatic Concierge texts when `orders.status` changes.

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `order_uuid` | uuid | FK → `orders.id` |
| `order_id` | text | Human order code |
| `customer_name` | text | Greeting name |
| `phone` | text | Null when skipped |
| `old_status` / `new_status` | text | Stage keys |
| `message` | text | Queued Concierge copy |
| `skipped_reason` | text | Set when no phone found |
| `created_at` | timestamptz | When production updated |

**Trigger:** `orders_queue_production_status_whatsapp` AFTER UPDATE OF `status` on `orders`. Security definer. Phone from enquiry Order ID, contact book name, or `scott_orders.customer`.

**RLS:** Authenticated select all. Inserts only from the trigger.

**Realtime:** table added to `supabase_realtime`.

**Rollback:** drop trigger/function/table.

**Migration:** `20260819113000_production_status_whatsapp.sql` (staging).

### `enquiry_assignment_notifications`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `recipient_user_id` | uuid | Assignee inbox |
| `enquiry_id` | uuid | FK → `enquiries.id` |
| `enquiry_code` / `customer_name` | text | Denormalized for notification list |
| `assigned_by_user_id` | uuid | Actor who caused the event (`auth.uid()` via RPC) |
| `kind` | text | `created`, `assigned`, `status`, `details`, `reached_out`, `verified`, `contacted`, `closed`, `feedback` (default `assigned`) |
| `summary` | text | Short inbox line (what changed) |
| `created_at` | timestamptz | When |

**Who receives:** assignee + assigned_by + all platform admins + all `support_admins`, minus the actor. Written by RPC `notify_enquiry_watchers(enquiry_id, kind, summary)` (security definer). RLS: recipient reads own rows; insert normally `assigned_by_user_id = auth.uid()` (RPC bypasses RLS).

**Migration:** `20260817130922_add_enquiries_dashboard.sql`, kinds `20261005085620_enquiry_update_notifications.sql`. Realtime publication enabled.

## Password reset requests

Admin-approved forgot-password flow from login screen.

### `password_reset_requests`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `user_id` | uuid | FK → `profiles.id` |
| `email` | text | Requester email (denormalized for admin list) |
| `requester_role` | text | `viewer` or `admin` |
| `routing` | text | `panel_admin` (any admin approves) or `main_admin` (only `admin@scott.com`) |
| `status` | text | `pending`, `approved`, `rejected`, `completed` |
| `admin_note` | text | Optional reviewer note |
| `requested_at` | timestamptz | When user submitted |
| `reviewed_by` | uuid | FK → `profiles.id` — approving admin |
| `reviewed_at` | timestamptz | When approved/rejected |
| `approved_expires_at` | timestamptz | User must set password before this (7 days after approve) |
| `completed_at` | timestamptz | When user finished password change |

**Migration:** `20260710160000_add_password_reset_requests.sql` — table + RLS (admin select/update only; public writes via Edge Functions).

## Print calculator settings

Singleton config for the Printing orders **Print calculator** modal (DTF cost).

### `print_calculator_settings`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | int | Always `1` (singleton) |
| `rate_per_sq_in` | numeric | Legacy ₹ per square inch. Seed only. New quotes do not read this column. |
| `internal_rate_1_10` | numeric | Internal team ₹ per square inch, copies 1–10 |
| `internal_rate_11_200` | numeric | Internal team ₹ per square inch, copies 11–200 |
| `internal_rate_201_1000` | numeric | Internal team ₹ per square inch, copies 201–1000 (also above 1000) |
| `customer_rate_1_10` | numeric | Customer ₹ per square inch, copies 1–10 |
| `customer_rate_11_200` | numeric | Customer ₹ per square inch, copies 11–200 |
| `customer_rate_201_1000` | numeric | Customer ₹ per square inch, copies 201–1000 (also above 1000) |
| `updated_at` | timestamptz | Last change |
| `updated_by` | uuid | Admin who saved rates |

Copies and uploaded prints are not stored. They live only while the modal is open. Billed area is `(width in + 1) × (height in + 1)` square inches.

RLS: all authenticated **read**; **write** admin only (`jwt_user_is_admin()`).

**Migrations:** `20260731140000_print_calculator_settings.sql`, `20261014115203_print_calculator_qty_price_lists.sql`, `20261014115752_print_calculator_rates_per_sq_inch.sql` (staging `scvojtvgnkmbupvyslmb`). Slabs are ₹ per square inch. A short-lived square-meter seed is put back to `rate_per_sq_in` when it is still untouched.

## Goal tracker

Annual goals, assignable tasks, and timestamped status remarks.

### `user_annual_goals`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `user_id` | uuid | FK → `profiles.id` — goal owner |
| `year` | integer | Calendar year (annual cycle) |
| `title` | text | Goal title |
| `description` | text | Optional detail |
| `ownership` | text | Grouping label (e.g. Sales, Operations). Null = uncategorized until user assigns in UI |
| `priority` | text | `P0`, `P1`, `P2` (default `P2`) — same scale as tasks |
| `status` | text | `not_started`, `in_progress`, `completed`, `on_hold` |
| `created_by` | uuid | Admin who created the goal |
| `created_at` / `updated_at` | timestamptz | Audit |
| `completed_at` | timestamptz | When owner/admin marked complete |
| `admin_verified_at` / `admin_verified_by` | timestamptz / uuid | Admin verification |

### `user_goal_tasks`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `goal_id` | uuid | Optional FK → `user_annual_goals.id` |
| `assignee_id` | uuid | FK → `profiles.id` |
| `assigned_by` | uuid | FK → `profiles.id` |
| `title` | text | Task title |
| `description` | text | Optional |
| `deadline_date` | date | Due date |
| `priority` | text | `P0` (top) … `P2` (least, default) |
| `status` | text | `pending`, `in_progress`, `completed`, `cancelled` |
| `completed_at` | timestamptz | When marked complete (checkbox or status) |
| `admin_verified_at` / `admin_verified_by` | timestamptz / uuid | Admin verification of completion |

### `user_goal_status_remarks`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `goal_id` / `task_id` | uuid | One of them required |
| `author_id` | uuid | Who updated status |
| `previous_status` | text | Before change |
| `new_status` | text | After change |
| `remark` | text | Required for non-admin updates |
| `created_at` | timestamptz | Timestamp of remark |

### Migration

| Migration | Change |
|-----------|--------|
| `20260706180000_add_goal_tracker.sql` | Tables, RLS, realtime publication |
| `20260707130000_add_goal_task_and_order_status_notifications.sql` | Task assignment + order status notification tables, `orders_status_notify` trigger |
| `20260707140000_goal_task_completion_verification.sql` | Completion timestamps + verification columns |
| `20260707150000_goal_assigner_verification_rls.sql` | Assignee/owner completion verify RLS; nullable task_id on notifications |
| `20260709190000_orders_realtime.sql` | Add `orders` + `order_customer_assets` to `supabase_realtime` publication for live status/asset sync |
| `20260709200000_dashboard_realtime_publication.sql` | Add dispatch, masters, profiles, contacts, shared links, dealers, inventory, printing dept tables to realtime |
| `20260709120000_goal_assign_link_visibility.sql` | RPC `get_goals_for_task_assignment`; task insert may link assignee-owned goals |
| `20260709130000_fix_goal_task_insert_rls.sql` | Task insert uses `jwt_user_owns_goal(goal_id, assignee_id)` |
| `20260709140000_task_verification_by_assigner.sql` | Task verify RLS: `assigned_by` not assignee |
| `20260709150000_add_task_priority.sql` | `user_goal_tasks.priority` P0–P2 + assignee priority index |
| `20260709160000_remove_task_priority_p3.sql` | Drop P3; migrate existing P3 → P2; default P2 |
| `20260710140000_add_goal_ownership.sql` | `ownership` column on goals; RPC returns ownership |
| `20260710150000_add_goal_priority.sql` | `priority` P0–P2 on goals; RPC updated |
| `20260709170000_add_profile_notification_tones.sql` | `profiles.notification_tone_path`; `notification-tones` storage bucket |

### `profiles.avatar_path`

| Value pattern | Meaning |
|---------------|---------|
| `preset:avatar-XX` | Built-in character from `/public/avatars/presets/` (no storage upload) |
| `{userId}/{uuid}-filename` | Uploaded photo in `profile-avatars` Supabase bucket |

Resolved for display by `profileAvatarPublicUrl()` in `src/avatarUtils.js`. Preset catalog: `src/presetAvatars.js`.

### `get_goals_for_task_assignment(p_assignee_id, p_year)`

Security-definer RPC for **Assign task → Link to goal**. Returns annual goals for the assignee/year so any authenticated assigner can populate the dropdown without broadening `user_annual_goals` SELECT RLS. Requires assignee to exist in `profiles`.

### `user_goal_task_notifications`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `recipient_user_id` | uuid | Assignee (FK → `profiles.id`) |
| `task_id` | uuid | FK → `user_goal_tasks.id` |
| `task_title` / `goal_title` | text | Snapshot for notification display |
| `goal_id` | uuid | Optional FK → `user_annual_goals.id` |
| `assigned_by_user_id` | uuid | Who assigned the task |
| `deadline_date` | date | Optional due date |
| `created_at` | timestamptz | When notification was created |

**RLS:** Recipient can read own rows; assigner can insert (skips self-assign in app).

### `order_status_notifications`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | bigint | Primary key |
| `recipient_user_id` | uuid | Coordinator or order creator |
| `order_id` | bigint | FK → `orders.id` |
| `order_display_id` | text | Human-readable order ref |
| `previous_status` / `new_status` | text | Status transition |
| `changed_by_user_id` | uuid | User who changed status (excluded from recipients) |
| `note` | text | On hold stores the reason. Null for other status changes. |
| `created_at` | timestamptz | When notification was created |

**Trigger:** `orders_status_notify` on `orders.status` UPDATE — notifies coordinator (name match on `profiles.full_name`) and `created_by`, excluding the actor. On hold always notifies `created_by` (even if that person is the coordinator) and copies `on_hold_reason` into `note`. Migration `20261102082914_on_hold_creator_alert_and_util_dates.sql` on staging.

A product issue uses the same table. `log_product_receipt` inserts one row for `orders.created_by` when `product_received_issue` is new or changed. `new_status` is `product_issue` (not an order status). `note` is the reason. The actor is skipped. Applied on staging and, on 2026-11-19, on production `levwrmvqdntngeasrtnb`.

**Rollback:** drop `note`. Restore the previous `notify_order_status_change` body from `20260707130000_add_goal_task_and_order_status_notifications.sql`.

## Team chat

Conversation-scoped messaging: direct (1:1), groups, org-wide channels, GIF URLs, file attachments. Legacy wall messages live in **General** group.

### `team_chat_conversations`

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `kind` | text | `direct`, `group`, or `channel` |
| `title` | text | Group/channel name (null for direct) |
| `created_by` | uuid | FK → `profiles.id` |
| `last_message_at` | timestamptz | Inbox sort |
| `created_at` | timestamptz | Created time |
| `avatar_path` | text | Group photo in `team-chat-group-avatars` (null = icon) |

### `team_chat_conversation_members`

| Column | Type | Purpose |
|--------|------|---------|
| `conversation_id` | uuid | FK → `team_chat_conversations.id` |
| `user_id` | uuid | FK → `profiles.id` |
| `role` | text | `admin` or `member`. Group creator is `admin`. |
| `joined_at` | timestamptz | Join time |
| `last_read_at` | timestamptz | Unread + delivery ticks. Opening a thread (and a 4s heartbeat while it stays open) sets this. Peer `last_read_at` ≥ message `created_at` = seen. |

**Realtime:** `REPLICA IDENTITY FULL` so other members receive `last_read_at` updates. Migration `20260905105000_team_chat_member_read_realtime.sql` (staging). Rollback: `alter table … replica identity default`.

**PK:** `(conversation_id, user_id)`.

### `hr_user_presence`

| Column | Type | Purpose |
|--------|------|---------|
| `user_id` | uuid | PK, FK → `profiles.id` |
| `client_state` | text | `online` or `away` from this browser |
| `last_seen_at` | timestamptz | Last heartbeat |
| `updated_at` | timestamptz | Row touch |

Display status is derived: no row or seen ≥ 2 hours → Offline. Seen &lt; 5 minutes → Online. Else Away. `last_seen_at` only updates on `online` heartbeats.

**RLS:** Authenticated SELECT. Writes only via `set_my_dashboard_presence`.

**Migration:** `20260904112200_hr_user_presence.sql` (staging). Rollback: drop function + table.

### `team_chat_messages` (extended)

| Column | Type | Purpose |
|--------|------|---------|
| `conversation_id` | uuid | FK → `team_chat_conversations.id` (required for new messages) |
| `gif_url` | text | External GIF URL (Giphy search or preset) |
| `attachment_*` | text/bigint | File in `team-chat-files` bucket (images, office, PDF, audio/video). No 15 MB app cap. Staging bucket `file_size_limit` 10 GB (`20260907110000_team_chat_files_no_size_cap.sql`). |
| `mentioned_user_ids` / `mentioned_order_ids` | uuid[] / bigint[] | @user and #order tokens |
| `reply_to_message_id` | bigint | Optional FK to the quoted message |
| `forwarded_from_message_id` | bigint | Source message when forwarded |
| `deleted_at` / `deleted_by` | timestamptz / uuid | Soft delete (author only) |
| `pinned_at` / `pinned_by` | timestamptz / uuid | Pin toggle for members |

**RLS:** SELECT/INSERT only when `jwt_user_in_conversation(conversation_id)`. Delete/pin/react go through RPCs.

### `team_chat_message_reactions`

| Column | Type | Purpose |
|--------|------|---------|
| `message_id` | bigint | FK → `team_chat_messages.id` |
| `user_id` | uuid | Who reacted |
| `emoji` | text | One emoji per user per message |
| `created_at` | timestamptz | When set |

**PK:** `(message_id, user_id)`.

**Migration:** `20260904110500_team_chat_message_actions.sql` — staging first. Soft-delete, not hard delete. Rollback: drop RPCs/table/columns.

### RPCs

| Function | Purpose |
|----------|---------|
| `get_or_create_direct_conversation(p_other_user_id)` | Find or create 1:1 chat |
| `create_group_conversation(p_title, p_member_ids)` | New group; creator is admin |
| `mark_conversation_read(p_conversation_id)` | Sets `last_read_at` for current user |
| `jwt_user_in_conversation(conversation_id)` | RLS helper |
| `list_team_chat_directory()` | Mention picker profiles |
| `soft_delete_team_chat_messages(p_ids)` | Soft-delete own messages |
| `toggle_team_chat_message_pin(p_id)` | Pin / unpin |
| `set_team_chat_message_reaction(p_id, p_emoji)` | Set or clear own reaction |
| `jwt_user_can_react_to_message(p_id)` | Reaction RLS helper |
| `set_my_dashboard_presence(p_client_state)` | Upsert own `hr_user_presence` |
| `jwt_user_is_group_admin(p_conversation_id)` | True if current user is a group admin |
| `add_group_conversation_members(p_conversation_id, p_member_ids)` | Admin adds people as members |
| `remove_group_conversation_member(p_conversation_id, p_user_id)` | Admin removes one person (not self / last admin) |
| `set_group_conversation_member_role(p_conversation_id, p_user_id, p_role)` | Admin promotes a member to admin |
| `set_group_conversation_avatar(p_conversation_id, p_avatar_path)` | Admin sets group photo path |

### Migrations

| Migration | Change |
|-----------|--------|
| `20260526120000_add_team_chat.sql` | Initial messages table |
| `20260706130000_team_chat_directory_avatars.sql` | Directory RPC + avatars |
| `20260709180000_team_chat_conversations.sql` | Conversations, members, GIF, member RLS, General migration |
| `20260904110500_team_chat_message_actions.sql` | Reply, reactions, soft-delete, forward, pin (staging) |
| `20260904124757_team_chat_channels.sql` | `kind=channel`, admin create/post RPCs, new-profile join trigger (staging) |
| `20260905105000_team_chat_member_read_realtime.sql` | Members `REPLICA IDENTITY FULL` so peer `last_read_at` Realtime works (staging) |
| `20260905153000_team_chat_group_admin.sql` | Group `avatar_path`, admin RPCs, `team-chat-group-avatars` bucket (staging) |
| `20260904112200_hr_user_presence.sql` | Dashboard Online/Away heartbeat (staging) |
| `20260904113100_hr_presence_online_grace.sql` | Away write does not bump `last_seen_at` (5 min Online grace) |

## `inward_grn_entries`

Multiple GRN rows per inward entry. Labels print per GRN row.

| Column | Type | Purpose |
|--------|------|---------|
| `id` | bigint | Primary key |
| `inward_entry_id` | bigint | FK → `inward_entries.id` |
| `grn_no` | text | GRN number |
| `for_whom` | text | Recipient / department |
| `supplier` | text | Supplier name |
| `invoice_no` | text | Supplier invoice |
| `qty_received` | text | Total qty (pieces for apparel, kg for fabric) |
| `bora_carton_unit` | text | Bora count (apparel) or lot count (fabric) |
| `location_rack` | text | Storage location |
| `received_by` | text | Person who received goods |
| `remark` | text | Optional note |
| `size_breakdown` | jsonb | Aggregated size totals (apparel) for labels |
| `grn_entry_detail` | jsonb | Full form: `type`, `header`, `boras[]`, `fabrics[]` |
| `created_by` | uuid | Auth user |
| `created_at` | timestamptz | Insert time |

### `grn_entry_detail` shape

```json
{
  "version": 1,
  "type": "apparel",
  "header": { "date": "2026-06-22", "forWhom": "", "receivedBy": "", "remark": "" },
  "boras": [{ "id": "…", "label": "Bora 1", "products": [{ "id": "…", "name": "…", "S": "12", "M": "24", "L": "24", "XL": "18", "XXL": "6" }] }],
  "fabrics": [{ "id": "…", "ftype": "…", "color": "…", "gsm": "180", "rolls": "4", "kgs": "96.5", "lot": "LOT-7781" }]
}
```

### Migrations

| Migration | Change |
|-----------|--------|
| `20260619120000_add_inward_grn_entries.sql` | Create table, RLS, legacy data move |
| `20260630120000_add_grn_entry_detail.sql` | Add `grn_entry_detail` jsonb |

## Inventory

### `inventory_style_parents` (legacy)

Parent style table from an earlier dashboard grouping feature. **No longer used by the UI** — kept for historical rows only. New SKUs do not link to parents (`parent_style_id` is null).

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `parent_sku_code` | text | Unique parent code (e.g. `STY-1`) |
| `style_name` | text | Display style name |
| `kind` | text | `fabric`, `trim`, or `apparel` |
| `created_by` | uuid | Auth user |
| `created_at` | timestamptz | Insert time |

### `dashboard_purchase_orders`

Scott Dashboard Purchase Order sheet vouchers (cell **R11**) and create day (cell **R12**). After **Generate PO**, the same row holds History fields. Not Inventory POs.

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `voucher_code` | text | Unique display code, e.g. `PO/26-27/392` |
| `fy_code` | text | Indian FY `YY-YY+1` (1 Apr–31 Mar) |
| `seq` | integer | Serial in that FY. Unique with `fy_code` |
| `created_by` | uuid | Auth user, nullable |
| `created_at` | timestamptz | Voucher reserve time. R12 Dated no longer uses this — Create sheet shows today |
| `generated_at` | timestamptz | Set on Generate PO. History lists only non-null |
| `supplier_name` | text | Bold R3 Supplier (Bill form) name |
| `coordinator_name` | text | Signed-in profile name at generate |
| `po_date` | text | R12 Dated face at Generate (`DD-Mmm-YY`, today IST) |
| `quantity` | integer | C42 quantity total |
| `status` | text | `pending` \| `po_sent` \| `po_approved` \| `completed` (default `pending`) |
| `sheet_snapshot` | jsonb | Sheet fields at generate for View PO |

**Query pattern:** max `seq` for current `fy_code`, then insert `seq+1`. First FY `26-27` starts at 392 if the table is empty. Later FYs start at 1. History: `generated_at IS NOT NULL` order `generated_at desc`. Generate: UPDATE that voucher.

**Migrations:** `20260821064834_dashboard_purchase_order_vouchers.sql` (create). `20260822104145_dashboard_purchase_order_history.sql` (history columns + authenticated UPDATE). Staging first. Rollback history: drop the new columns and UPDATE policy. Rollback vouchers: drop table (loses reserved numbers).

### `inventory_suppliers`

Vendor master used by Inventory → Suppliers and Purchase Order **R3** (`fetchInventorySuppliers`). Select: `id, name, country, city, lead_days, rating, contact, payment_terms, gstin, address, supplier_type`.

### `inventory_skus`

Master SKU records (flat list — one row per `sku_code`).

| Column | Type | Purpose |
|--------|------|---------|
| `id` | uuid | Primary key |
| `sku_code` | text | Unique SKU code |
| `kind` | text | `fabric`, `trim`, or `apparel` |
| `name` | text | Style or material name |
| `parent_style_id` | uuid | **Legacy** FK → `inventory_style_parents.id` (nullable; unused for new SKUs) |
| `unit_cost` | numeric | Cost per unit |
| `retail_price` | numeric | Sale price (all kinds) |
| `reorder_point` | numeric | Low-stock threshold |
| `doc` | numeric | Days of cover |
| `drr` | numeric | Daily run rate — **computed in UI** from `scott_order_items` (last 30 days ÷ 30); column kept for export/display sync, not manually edited |
| `stock_qty` | numeric | On-hand quantity |
| `bin_location` | text | Storage location within warehouse (e.g. aisle/bin code); set on create SKU form or bulk upload |
| `warehouse_id` | uuid | FK → `inventory_warehouses.id` (home warehouse) |
| `extra` | jsonb | Kind-specific fields (sizes, GSM, etc.) |

### Migrations (inventory)

| Migration | Change |
|-----------|--------|
| `20260620120000_add_inventory_tables.sql` | Core inventory tables |
| `20260708120000_inventory_sku_parent_pricing_doc_drr.sql` | Parent styles, `doc`, `drr`, `parent_style_id` |
| `20260710120000_dashboard_stock_api.sql` | Facility stock, reservations, adjustments, webhook outbox, `inventory_warehouses.facility_code` |
| `20260725180000_bulk_adjust_facility_stock.sql` | RPC `bulk_adjust_sku_facility_stock` for Excel bulk upload |
| `20260806110948_sync_apparel_sizes_with_stock.sql` | Trigger `inventory_skus_sync_apparel_sizes` — sync `extra.sizes` with `stock_qty`; backfill; warehouse_id on bulk adjust |
| `20260806120436_cleanup_default_facility_stock.sql` | Remove legacy `DEFAULT` facility stock rows; sync trigger skips unassigned warehouses; Stock API never returns `DEFAULT:` keys |

### `inventory_warehouses.facility_code`

| Column | Type | Purpose |
|--------|------|---------|
| `facility_code` | text | External facility id for Stock API snapshot keys (e.g. `SCOTT_1DAY_01`). Unique when set. |
| `layout` | jsonb | Bin map for the warehouse page: `{ "zones": [{ "name": "A", "rows": 8, "cols": 10 }] }` (since `20260720150000_warehouse_edit_layout.sql`). |

**Facility code rename:** trigger `inventory_warehouses_propagate_facility_code` rewrites `inventory_facility_stock`, open reservations (`status = RESERVED`), open Scott orders (`PENDING`/`PROCESSING`), and `dashboard_channels.default_facility_code` when the warehouse facility code changes. Stock/Order API request/response shapes are unchanged — callers keep sending `facility_code`; only the value moves. Editable from Inventory → Warehouses → Edit, and Admin → Integrations → Facilities.

### `inventory_facility_stock`

Per-facility on-hand and reserved qty. **Available** = `on_hand_qty - reserved_qty`.

| Column | Type | Purpose |
|--------|------|---------|
| `sku_id` | uuid | FK → `inventory_skus.id` |
| `facility_code` | text | External facility code |
| `on_hand_qty` | numeric | Physical stock |
| `reserved_qty` | numeric | Held for open reservations |
| `updated_at` | timestamptz | Last mutation |

Constraint: `reserved_qty <= on_hand_qty`.

Sync (since `20260716140000_sync_sku_stock_to_facility.sql`): trigger `inventory_skus_sync_facility_stock` mirrors dashboard-UI `stock_qty` changes into this table (SKU's warehouse facility, `DEFAULT` fallback). Service-role writes are excluded — the `dashboard-stock-api` edge function maintains this table directly and writes back `stock_qty` on fulfill/adjust; syncing those again would double-count.

**Apparel `extra.sizes` sync (since `20260806110948_sync_apparel_sizes_with_stock.sql`):** Bulk warehouse upload and facility adjust update `stock_qty` and `inventory_facility_stock` but previously left `extra.sizes` at import defaults (`0`). UI **Stock by size** reads `extra.sizes`; **On hand** reads `stock_qty`. Trigger `sync_apparel_sizes_on_stock_change` runs BEFORE insert/update of `stock_qty` on apparel rows and rewrites `extra.sizes` via `build_apparel_sizes_for_stock()`.

**Warehouse-scoped adjust (since `20260722180000_warehouse_facility_stock_adjust.sql`):** RPC `adjust_sku_facility_stock(sku_id, warehouse_id, target_on_hand, reason, reference, user_id)` — sets on-hand for one facility, recomputes SKU total from all facilities, logs movement. Used by manual Adjust when a warehouse is selected. Trigger skip flag `app.skip_facility_sync` prevents double-count on total recompute. Since `20260806110948`, also sets `warehouse_id = coalesce(warehouse_id, p_warehouse_id)`.

**Facility transfer (since `20260902193000_transfer_sku_facility_stock.sql`):** RPC `transfer_sku_facility_stock(sku_id, from_warehouse_id, to_warehouse_id, qty, reason, reference, user_id)` — locks both facility rows, deducts available qty at from (blocks if qty > on_hand − reserved), adds the same qty at to, recomputes SKU total (unchanged), logs one `TRANSFER` movement. Same facility code on both warehouses is rejected. Staging only until a production release.

**Bulk batch adjust (since `20260725180000_bulk_adjust_facility_stock.sql`):** RPC `bulk_adjust_sku_facility_stock(warehouse_id, adjustments jsonb, user_id)` — applies many `{sku_id, target_on_hand, reason, reference}` entries in one transaction (used by Warehouses → Upload Bulk in batches of 100). Returns `{applied, failed, results[]}`.

**Bulk pricing metrics (since `20260730220000_bulk_update_sku_metrics.sql`):** RPC `bulk_update_sku_metrics(updates jsonb, user_id)` — applies many `{sku_id, unit_cost?, retail_price?, reorder_point?, doc?}` patches in one transaction (Inventory → Import metrics and pricings, batches of 100). Only keys present in each object are updated. DRR unchanged (auto from orders).

### `inventory_stock_reservations` / `inventory_stock_reservation_items`

RMP order holds from external backend. Status: `RESERVED` → `RELEASED` or `FULFILLED`.

### `inventory_stock_adjustments` / `inventory_stock_adjustment_items`

Audit log for manual +/- deltas via `POST /api/v1/stock/adjust`.

### `dashboard_webhook_outbox`

Outbound webhook queue (`stock.level_changed`, `stock.low_threshold`, `order.status_changed`). Edge function delivers with HMAC; failed rows stay `pending` for retry on next mutation.

### `scott_orders` / `scott_order_items` (since `20260720120000_scott_orders.sql`)

Scott International RMP orders — the external order lifecycle (`order-api-requirements.html`), **not** the internal printing-tracker `orders` table.

| Column (scott_orders) | Notes |
|--------|-------|
| `id` | `ord_*` text pk, returned as `dashboard_order_id` |
| `order_code` | Scott's code; partial unique index allows one open (PENDING/PROCESSING/COMPLETE) order per code |
| `status` | `PENDING` / `PROCESSING` / `COMPLETE` / `CANCELLED` / `FAILED` (check constraint) |
| `facility_code`, `due_on`, `customer`, `shipping_address`, `payment`, `comment` | Order payload (JSON columns for the nested objects) |
| `reservation_id` | FK → `inventory_stock_reservations` (the stock hold; `on delete set null`) |
| `cancel_reason`, `cancelled_at`, `dispatched_at` | Lifecycle metadata |
| `picklist_no`, `picklist_generated_at` | Warehouse picklist (since `20260722120000`); unique index on `picklist_no` when set |
| `channel_id` | Optional FK → `dashboard_channels.id` (`on delete set null`) |
| `channel_code` / `channel_name` / `channel_type` | Snapshot at create (defaults `UNKNOWN` / `Unknown` / `OTHER`). Index on `channel_code`. `channel_type` check matches `dashboard_channels`. |

`scott_order_items`: `order_id` (cascade), `item_code`, `sku_code`, `quantity`, `unit_price`, `dispatched_quantity` (set to `quantity` on COMPLETE).

**Channel stamp (since `20260904065942_ready_stock_order_channel.sql`):** Order API writes the snapshot so the Ready Stock list and reports do not need an admin-only join to `dashboard_channels`. Seeded fallback channels: `UNKNOWN`, `SCOTT_APP`. Existing rows backfilled as `UNKNOWN`.

**Report view `rpt_ready_stock_channel_utilization` (`security_invoker`):** `channel_code`, `channel_name`, `channel_type`, `sku_code`, `ordered_qty`, `dispatched_qty`, `order_count`. Source: `scott_orders` + `scott_order_items` where status is PENDING/PROCESSING/COMPLETE. SELECT granted to `authenticated`.

**Rollback:** drop view; drop index/constraint/columns on `scott_orders`; keep or delete seeded `UNKNOWN`/`SCOTT_APP` channel rows.

Trigger `scott_orders_status_changed` enqueues `order.status_changed` into the outbox on **INSERT** (`status: CREATED`, `previous_status: null`) and on **UPDATE** when `status` changes (`PENDING`, `PROCESSING`, `COMPLETE`, `CANCELLED`, `FAILED`). Includes `dispatched_at` when new status is COMPLETE. Order API mutations use `service_role` via `dashboard-stock-api`; picklist generation uses `scott-order-generate-picklist` (authenticated JWT → service role update). `authenticated` has read-only SELECT on orders/items.

**Reception sales coordinator (staging, `20261129221500_reception_sales_coordinator.sql`):** `public.reception_app_orders()` returns the latest 500 Order API rows with `coordinator_name` from the app user at `sa_orders.customer_sc_id` when that user is role 1 (sales persona). Match is `scott_orders.id = sa_orders.uc_order_id`. Signed-in users only. The function is security definer because the dashboard role cannot read the snapshot. It does not exist on production yet. Rollback: `DROP FUNCTION public.reception_app_orders();`

### `dashboard_api_keys` / `dashboard_channels` (since `20260720140000_admin_integrations.sql`)

Admin Panel → Integrations.

- `dashboard_api_keys`: M2M keys for `dashboard-stock-api`. `key_hash` (SHA-256 hex, unique) + `key_prefix` for display — **plaintext never stored**. `status` active/disabled, `last_used_at` bumped by the edge function on successful auth. RLS: all ops require `jwt_user_is_admin()`; service_role has select/update.
- `dashboard_channels`: order-source registry — unique `code`, `channel_type` (CUSTOM/MOBILE_APP/SHOPIFY/AMAZON/FLIPKART/MYNTRA/JIOMART/OTHER check), `enabled`, optional `api_key_id` FK and `default_facility_code`. RLS: admin-only, service_role read. Linking `api_key_id` is how Ready Stock create stamps the channel when the partner does not send `channel_code`. Seeded `UNKNOWN` + `SCOTT_APP` since `20260904065942`.

### RPC (stock API)

| Function | Purpose |
|----------|---------|
| `facility_stock_available(sku_id, facility_code)` | Available qty helper |
| `inventory_sku_id_by_code(sku_code)` | Resolve SKU uuid |
| `enqueue_dashboard_webhook(event_type, payload)` | Insert outbox row |

### `inventory_sku_availability` (view)

Per-SKU, per-facility availability for the frontend (`security_invoker`): `sku_id`, `sku_code`, `facility_code`, `on_hand_qty`, `reserved_qty`, `available_qty` (= `greatest(0, on_hand − reserved)`), `updated_at`. SELECT granted to `authenticated`.

Access (since `20260716120000_facility_stock_read_access.sql`): mutations `service_role` only (edge function); **read-only SELECT** for `authenticated` on `inventory_facility_stock`, `inventory_stock_reservations`, `inventory_stock_reservation_items`, and the view. Adjustments/outbox stay `service_role` only. The migration also rewrites backfilled `facility_code` values that fell back to the warehouse id (e.g. `WH-01`) to the warehouse's real `facility_code` (merges quantities on collision).

## `orders` — job sheet payment / delivery / approval

Production tracker job sheets store payment and approval data on the same `orders` row (`is_production_order = true`).

| Column | Type | Purpose |
|--------|------|---------|
| `order_cost` | numeric | Total amount |
| `job_sheet_payment_mode` | text | Mode of payment (cash, UPI, bank transfer, etc.) |
| `job_sheet_advance_amount` | numeric | Advance received |
| `job_sheet_advance_payment_date` | date | Date advance was received |
| `job_sheet_advance_proof_url` | text | JSON array of transaction proof URLs (`payment-screenshots` bucket) |
| `job_sheet_balance_amount` | numeric | Total minus advance (snapshot at save) |
| `job_sheet_pending_amount` | numeric | Balance when not full paid; 0 when full paid |
| `job_sheet_full_paid` | boolean | Whether order is fully paid |
| `job_sheet_payment_closure_at` | timestamptz | Auto-set when full paid = yes |
| `job_sheet_payment_proof_url` | text | JSON array of final payment proof URLs |
| `job_sheet_delivery_city` | text | Delivery city (India) |
| `job_sheet_transport_charges` | numeric | Transport charges |
| `job_sheet_approval_date` | date | Approval date |
| `job_sheet_approval_image_url` | text | Approval image URL (`approved-designs` bucket) |
| `job_sheet_approved_by` | text | Approver name |
| `job_sheet_regular_stock` | boolean | Whether regular stock items are used |
| `job_sheet_regular_stock_items` | jsonb | Array of `{ sku_uuid, sku_code, name, color, qty }` from inventory |

### Migrations (job sheet payment)

| Migration | Change |
|-----------|--------|
| `20260703160000_add_job_sheet_payment_delivery_approval.sql` | Add columns above |
| `20260703180000_add_job_sheet_regular_stock.sql` | Regular stock flag + items jsonb |

## `orders.order_kind` — job sheet

| Value | Purpose |
|-------|---------|
| `printing` | Standard printing floor order |
| `job_sheet` | Production tracker job sheet only — **excluded** from Printing orders tab |
| `sticker`, `sampling`, `regular_stock` | Other specialized flows |
| `sample_job_sheet` | Sampling Tracker history list. Order ID `SA-0001`, `SA-0002`, … sequential. Not listed on Production Tracker or Printing Orders. Date column is `order_date`. SLA: `due_date` end of day when set, else `created_at` + admin `sample_job_sheet_settings` duration. |

### `sample_job_sheet_settings`

Singleton (`id = 1`). Admin tweaks Sampling Due In fallback.

| Column | Purpose |
|--------|---------|
| `default_sla_days` | 1–30. Default 2. Used when Sampling required on is empty. |
| `default_sla_hours` | 0–23 extra hours after the days. |
| `warn_hours` / `urgent_hours` | Badge thresholds (1–168). Defaults 24 / 12. |
| `updated_at` / `updated_by` | Last admin save. |

**RLS:** authenticated SELECT. Write `jwt_user_is_admin()` only.

**Migration:** `20260908121033_sample_job_sheet_sla_settings.sql` — staging.

**Rollback:** drop table. Due In falls back to 2 days in code.

Job sheets: `order_kind = job_sheet`, `is_production_order = true`. Listed in **Production tracker** only (`filterProductionTrackerOrders`). Printing tab uses `filterPrintingTabOrders` to exclude `job_sheet` and `sample_job_sheet`.

`orders.customer_po_number` is the customer's own PO on a job sheet. Empty for other order kinds. Unique index `orders_customer_po_number_uidx` on the trimmed lowercase value when it is not blank. Migration `20261117101239_customer_po_on_orders.sql`, applied on staging only. Rollback: drop the index, then drop the column. Existing job sheets keep a null PO.

### Printing `sent_to_dispatch` auto-complete

| Column / object | Purpose |
|-----------------|--------|
| `orders.status_sent_to_dispatch_at` | Set when status becomes `sent_to_dispatch`; cleared when status leaves it. |
| Trigger `trg_track_status_sent_to_dispatch_at` | BEFORE insert/update of `status`. |
| RPC `promote_stale_new_orders_to_pending` | Also `SET is_complete = true` when that timestamp (else `created_at`) is ≥ 10 minutes old. Uses GUC `app.auto_complete_sent_to_dispatch` so `trg_enforce_order_update_scope` allows the write. |

| Migration | Change |
|-----------|--------|
| `20260903125154_sent_to_dispatch_auto_complete.sql` | Column, stamp trigger, RPC complete path, inject GUC bypass into live `enforce_order_update_scope`. |

**Rollback:** drop trigger/function `track_status_sent_to_dispatch_at`, drop column, restore previous `promote_stale_new_orders_to_pending` body. Re-deploy prior `enforce_order_update_scope` if the GUC inject must be removed.

### Printing cancel and system history

| Column / object | Purpose |
|-----------------|--------|
| `orders.cancellation_reason` | Required when `status = cancelled`. |
| `orders.cancelled_at` | When it was cancelled. |
| `orders.cancelled_by` | User who cancelled. Null on automatic history. |
| `orders.status` value `cancelled` | In `orders_status_check`. `status_label` returns Cancelled. |
| GUC `app.activity_by_system` | Set inside `promote_stale_new_orders_to_pending`. `log_order_activity` then stores actor label System. Cancelled status messages include the reason. |

| Migration | Change |
|-----------|--------|
| `20261102081635_printing_cancel_order_and_system_history.sql` | Columns, status check, system actor, RPC GUC. Applied on staging. |
| `20261102081843_cancel_history_includes_reason.sql` | History message includes the cancellation reason (CRLF function body). Applied on staging. |

**Rollback:** drop the three columns and the reason check, remove `cancelled` from `orders_status_check`, restore prior `status_label`, `log_order_activity`, and `promote_stale_new_orders_to_pending`. Do not drop columns while rows are `cancelled`.

### Printing on hold reason

| Column / object | Purpose |
|-----------------|--------|
| `orders.on_hold_reason` | Required when `status = on_hold`. |
| `orders.on_hold_at` | When it was put on hold. |
| `orders.on_hold_by` | User who put it on hold. |
| Check `orders_on_hold_reason_check` | Status `on_hold` must have a non-empty reason. |

| Migration | Change |
|-----------|--------|
| `20261102082515_printing_on_hold_reason.sql` | Columns, check, history message `Put on hold. Reason: …`. Applied on staging. |

**Rollback:** move any `on_hold` rows to another status, drop the check and columns, restore the prior `log_order_activity` body.

| Migration | Change |
|-----------|--------|
| `20260703200000_add_order_kind_job_sheet.sql` | Add `job_sheet` to check constraint; backfill existing job sheet rows |
| `20260831060510_add_order_kind_sample_job_sheet.sql` | Add `sample_job_sheet`; unique `order_id` among sample job sheets |

## Job sheet production status (`orders.status`)

Garment pipeline for Production tracker (`order_kind = job_sheet`). Updated by production users with **Status** field permission in View order.

| Code | Label |
|------|-------|
| `quotation_approval` | Quotation approval |
| `sampling` | Sampling |
| `sourcing` | Sourcing |
| `sourcing_in_transit` | Sourcing in transit |
| `inward` | Inward |
| `cutting` | Cutting |
| `stitching` | Stitching |
| `trimming` | Trimming |
| `ironing` | Ironing |
| `qc` | QC |
| `packing` | Packing |
| `ready` | Ready to Dispatch |

| Migration | Change |
|-----------|--------|
| `20260703183000_job_sheet_production_stages.sql` | Extend `orders_status_check`; update `status_label()`; backfill `new` → `quotation_approval` for job sheets |

## Sample job sheet status (`orders.status`)

Sampling Tracker pipeline (`order_kind = sample_job_sheet`). Same Status Select UI as Production Tracker; different options. New rows start at `pattern_making`. `qc` and `ready` are shared codes with Production (same labels). `dispatched_successfully` is sampling-only so rows do not enter Dispatch.

| Code | Label |
|------|-------|
| `pattern_making` | Pattern Making |
| `sample_cutting` | Sample Cutting |
| `sample_stitching` | Sample Stitching |
| `trim_iron` | Trim + Iron |
| `branding` | Branding |
| `qc` | QC |
| `packaging` | Packaging |
| `ready` | Ready to Dispatch |
| `dispatched_successfully` | Dispatched Successfully |

Sampling Complete lists rows with `is_complete` **or** `status = dispatched_successfully`. Closed samples always display that status; Status is not editable. Admin Mark as complete also writes `is_complete` and this status.

| Migration | Change |
|-----------|--------|
| `20260831065000_sample_job_sheet_statuses.sql` | Add sampling status codes; update `status_label()`; backfill sample rows to `pattern_making` |

## `order_activity_log`

Append-only timeline for printing orders and production job sheets (same `orders` row, `is_production_order` distinguishes type).

| Column | Type | Purpose |
|--------|------|---------|
| `id` | bigint | Primary key |
| `order_id` | bigint | FK → `orders.id` |
| `event_type` | text | Event key (see below) |
| `message` | text | Human-readable summary |
| `meta` | jsonb | Structured before/after or snapshot |
| `actor_id` | uuid | Auth user (nullable) |
| `actor_label` | text | Display name at time of event. `System` when the write set `app.activity_by_system`. |
| `created_at` | timestamptz | Event time |

**Trigger:** `trg_log_order_activity` on `orders` INSERT/UPDATE calls `log_order_activity()`.

**Printing event types:** `order_created`, `status_changed`, `marked_complete`, design review events, `remarks_updated`, `qty_updated`, `due_date_updated`, `coordinator_updated`, `printing_mtrs_updated`, `received_at_printing_updated`, `product_received`, `product_received_issue`, `product_received_short`, `product_received_extra`, `order_change_requested`, `order_change_accepted`, `order_change_denied`.

**Order change requests (staging and production):** `order_change_requests` stores one pending request per printing order. `changes` is json of field to `{from, to}` for delivery date, product name, and remarks. Quantity is size by size: `sizes.from` and `sizes.to` are size to pieces, and `qty` is the total when that sum changes. An order with no sizes stores `qty` only. Coordinator and order status are not requested. `note` is the requester's reason. `summary` is the readable line list. `profile_order_permissions.can_review_order_changes` lets a viewer accept or deny. Admin can always review. Accept applies the `to` values only when the live order still matches `from`, and only while `app.order_change_apply` lets the update guard through. Deny does not change the order.

**Product receipt (staging and production):** `orders.product_received_at`, `product_received_by`, `product_received_proof_url`, `product_received_issue` (the remark), `product_received_qty` (sum of the sizes), `product_received_sizes` (json object of size to pieces, added 2026-11-26), and `product_received_color_ok`. Check `orders_product_received_check`: all of those null, or a time, a user, a non-blank proof, a remark that is null or non-blank, a quantity that is null or zero or more, and sizes that are null or a json object. Older receipts may have null sizes and a null color flag. History trigger `trg_log_product_receipt` writes one row per real change. `product_received_product_ok` is false for a product mismatch. `product_received_no_picklist` is true when printing rejects the order because it arrived without a picklist. History lines are separate: size, color issue, product mismatch, no picklist, then the remark, then `Informed to inventory` when `product_received_informed_inventory` is true. A size line reads `S: 8 out of 12 — short 4`. Each line is added with `array_append`. `product_received_informed_inventory` is on staging. Production does not have that column yet. Concatenating a sentence onto the text array makes Postgres treat the sentence as an array literal and the save fails.

**Job sheet event types (added 20260703190000):** `job_sheet_created`, `sales_incharge_updated`, `product_name_updated`, `colors_updated`, `size_type_updated`, `gender_updated`, `product_type_updated`, `rate_per_piece_updated`, `size_breakdown_updated`, `brand_updated`, `fabric_type_updated`, `gsm_updated`, `branding_updated`, `atta_updated`, `expected_handover_updated`, `job_sheet_payment_updated`, `job_sheet_advance_proof_uploaded`, `job_sheet_payment_proof_uploaded`, `job_sheet_delivery_updated`, `job_sheet_approval_updated`, `job_sheet_regular_stock_updated`.

**Quantity message:** `qty_updated` says increased or decreased by the difference, then old total → new total. When `size_breakdown` changed on that same save, the message appends each size that moved (`M 30 → 32 (+2)`). `order_size_adjustment_text` builds that size line. Rows written before `20261105133000` keep the short `Quantity updated` text.

**UI labels:** `src/orderHistoryUtils.js` maps `event_type` → display label; modal title is **Job sheet history** when `is_production_order`.

### Migrations (activity log)

| Migration | Change |
|-----------|--------|
| `20260520180000_add_order_activity_log.sql` | Table + initial trigger |
| `20260703190000_job_sheet_activity_log.sql` | Job sheet field logging in trigger |
| `20261105133000_qty_history_names_sizes.sql` | Qty history names the increase and the sizes. Applied on staging. |
