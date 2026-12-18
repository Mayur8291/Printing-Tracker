# Flows

## Login environment

1. **Trigger:** Someone opens the dashboard link, or signs out.
2. **Credentials:** The app uses the production Supabase URL and anon key (`levwrmvqdntngeasrtnb`). A staging choice saved in an older visit is ignored.
3. **Admin switch:** After an admin signs in, the header switch can select Staging. The app reloads and that tab uses staging credentials. Production asks for confirmation before switching back.
4. **End:** Closing the tab, opening the link in a new tab, or signing out returns the next login to production. A refresh in the same tab keeps the admin's staging choice.

## Reception

1. **Trigger:** Sidebar **Reception**, under Workspace, below Dispatch. On a phone it is in More.
2. **Who sees it:** An admin always. A viewer whose tab list is unset (all tabs) also sees it. A viewer with a saved tab list sees it after an admin turns on Reception in that person's access.
3. **Fetch:** `reception_app_orders()` on staging, newest first, limit 500. That reads Order API rows and the sales persona (app role 1) linked by `sa_orders.customer_sc_id`. Printing orders created in the dashboard are not included. If the function is not on the connected database, the page still lists `scott_orders` and the coordinator cell stays blank. A live subscription reloads the list when an app order is inserted or updated.
4. **Page:** Order id (`order_code`, else the `ord_*` id), customer name, the sales coordinator's name, and placed time. Search matches those three. Refresh reloads the list.
5. **Empty:** No app orders yet, the search matches none, or the read fails and the error text is shown.
6. **Exit:** Choose another sidebar item.

## Production tracker modules

1. **Trigger:** Sidebar **Production tracker**.
2. **Entry:** A module list on the left: Dashboard, Jobsheets, Sample Cards, Production, Procurement, Billing & Invoices, Dispatch & Logistics, Follow-ups, Reports & Analytics, Settings.
3. **Dashboard:** Date range and the live job counts.
4. **Jobsheets:** Production job list, search, and Create Job sheet. **Production** is the same list with status updates and no create button. **Sample Cards** is the sample job sheet list.
5. **Procurement, billing, dispatch:** Purchase orders, billing, and dispatch. Billing inside this tracker lists only production job sheets (`is_production_order`, not a sample card). The main Billing tab still lists every order. A person who cannot open that main tab does not see the module.
6. **Follow-ups:** The home briefing, including creating a follow-up task. **Reports** is the admin printing report and product revenue. **Settings** is the sample-card SLA. Only an admin can save it.
7. **Exit:** Choosing a job still opens the existing view-order screen. Header search for a job or sample opens Jobsheets or Sample Cards.

## Production tracker counts and customer PO

1. **Trigger:** Sidebar **Production tracker**.
2. **Entry:** `ProductionTrackerSummary` reads the orders already loaded for the date range. The list below is the same production job sheets, filtered by the search box.
3. **Counts:** Total, new (`quotation_approval`), in production (inward through QC), sourcing, packaging, ready, completed (`is_complete`), and delayed (due date before today and not complete). Pending samples are open `sample_job_sheet` rows. Cancelled rows are left out. There is no separate printing count. Printing stays on Printing orders.
4. **Search:** Job ID, customer, product, brand, and customer PO. Sampling search uses the same fields for sample ID, customer, and product. Header search also matches the PO.
5. **Create:** Create Job sheet. Customer PO number is optional. Save writes `orders.customer_po_number`. A duplicate PO is rejected by `orders_customer_po_number_uidx`.
6. **Database:** `orders` only. No new jobs table.
7. **Failure:** Duplicate PO shows an alert and the job is not saved. A blank PO is stored as null.
8. **Exit:** The new job appears on All orders with the PO under the customer name. Opening it uses the existing view-order screen.

## Asset Management (IT register)

1. **Trigger:** sidebar Tools → **Asset Management** (`dashboardTab === "asset_management"`).
2. **Entry:** `AssetManagementPanel` loads `hr_assets` on mount. Default screen is Dashboard. **Assets** is the register list. **Add asset** / header **New asset** is the form.
3. **Auth:** signed-in user. Insert needs `created_by = auth.uid()` and a `profiles` row. Select is any authenticated user. Production has no table until an explicit release.
4. **Logic:** Fill Asset name (required), category, optional manufacturer/model/serial/purchase date, location, optional assignee, charger, notes. **Save asset** inserts `hr_assets` with next `IT-#####` tag (client + unique retry). Status `Checked out` if assignee set, else `Available`. Then the panel opens **Assets**. Click a row → detail overlay on the same list (list stays mounted). **Back to assets** clears the selected tag and any check-in/out dialog. Assign / check-in on detail updates the same row. Check-in/out Dialog mounts only while that modal is open.
5. **Database:** insert/select/update `hr_assets`. No delete.
6. **Failure:** missing name or missing session → Alert on the form. RLS / missing table → `[hr-assets] insert failed` / list error Alert. Leave tab unmounts the panel; reload reads the table so the row stays.
7. **Edge:** two saves at once may clash on tag; insert retries a new tag. Empty name blocked. Unassigned + Checked out blocked by DB check.
8. **Exit:** Assets table shows the new Tag / name / status. Refresh or leave tab and return still shows it.

## Ops Platform sidebar (removed)

The **Ops Platform** group is gone: Platform Masters, Stock Ledger, Procurement, Sales Orders, Billing & AR, Uniware Bridge. Those screens are not in the sidebar and are not mounted. Workspace **Billing**, **Inventory**, **Purchase Order**, and the Scott API tabs stay. The Step 0–5 tables stay. The sections below describe the screens that were removed.

## Uniware Bridge (Step 5, One Source of Truth)

Admin-only tab **Uniware Bridge** (`ops_uniware`, Ops Platform). Distinct from Inventory and Stock Ledger. Boundary: [UNIWARE_BOUNDARY.md](./UNIWARE_BOUNDARY.md).

1. **Trigger:** admin opens Uniware Bridge (`UniwareBridgePanel`). Loads feed health, inventory mirror, Uniware sale orders (all channels), transfers, settings, locations/entities/SKUs, plus edge `status`.
2. **Sync inventory:** Sync inventory → page all `inventory_skus` (not first 1000) → resume `itemType/search` into `uni_item_sku` → snapshot each facility → upsert `uni_inventory_mirror`. UI pages all mirror rows. **Sold** is exact Uniware `saleOrderItems` in the DRR period (dispatched / delivered / invoiced). DRR is **pcs/day** (sold ÷ days); Sort DRR high/low. Changing Days/Months/Years shows a spinner until that window’s Sold/DRR reload (and a Uniware pull if lines are missing). **Export xls** writes the on-screen table only (same filters and sort). Qty never enter Inventory on-hand. Click Sync inventory again if toast says catalog still paging.
3. **Sync orders:** Short header refresh (last 3 days if headers already exist) → `uni_orders_missing_lines` → `POST /oms/saleorder/get` (lowercase) → replace that order’s `uni_sale_order_line` with exact `saleOrderItems` only (never package summaries). Sold + DRR follow the UI period. Click again until the incomplete banner is gone. New dashboard B2B still lives on `so_order`.
4. **Transfer:** pick direction, SKU code, qty, from/to locations → draft `uni_transfer` → `uni_post_transfer` (owner_system must match direction) → edge `adjust` (`ADD` or `REMOVE`). Ledger posts even if the API fails (`api_failed` + message).
5. **Settings:** default entity + Uniware marker location. API login is edge secrets only.
6. **Failure:** missing secrets → banner, tables still load. Stale feed (no success in 2 hours) → amber badge. Transfer location mismatch → DB exception.

## Billing & Receivables (Step 4, One Source of Truth)

Admin-only tab **Billing & AR** (`ops_ar`, Ops Platform). Distinct from the existing Workspace **Billing** tab, which stays as-is.

1. **Trigger:** admin opens Billing & AR (`BillingArPanel`); parallel load of invoices, uninvoiced dispatches, credit notes, receipts, `ar_invoice_outstanding_view`, `ar_customer_ledger_view`, follow-ups, entities (+ GSTINs).
2. **Generate invoice:** pick an uninvoiced dispatch + the billing GSTIN + optional place-of-supply state code (blank = GSTIN state) → RPC `bill_generate_from_dispatch`. Lines/rates/HSN/GST come from the dispatch + order + SKU. Number `INV/<FY>/nnnn` is gapless per GSTIN. Document is immutable. When the order is fully dispatched and every dispatch is invoiced, `so_order.status` becomes `invoiced`.
3. **Credit note:** invoice detail → amount + reason → `ar_issue_credit_note`. Capped at outstanding. Number `CN/<FY>/nnnn`.
4. **Receipt:** customer + entity + amount + mode/UTR → optional allocations against that customer's open invoices → `ar_record_receipt`. DB blocks over-allocation. Unallocated remainder is an advance (still reduces customer exposure).
5. **Ageing:** same view everywhere — buckets Not due / 0–30 / 31–60 / 61–90 / 90+; due date = invoice date + party credit days (snapshotted on the invoice). Customer ledger: invoiced − credited − received.
6. **Follow-ups:** next date + note, optional invoice; mark done. Admin RLS writes.
7. **Credit warning on confirm:** Sales Order detail (draft) calls `ar_credit_check`. Soft amber warning if over limit or any overdue — confirm still allowed. Hard block waits for department roles.
8. **Failure cases:** every money rule is in the DB (immutability, one invoice per dispatch, credit/receipt caps, GSTIN/entity match). UI surfaces the raised message.

## Sales Orders (Step 3, One Source of Truth)

Admin-only tab **Sales Orders** (`ops_sales`, sidebar group "Ops Platform"). Counter sales use the same screen with channel = Counter sale.

1. **Trigger:** admin opens Sales Orders (`SalesOrdersPanel`); parallel load of orders (+lines), dispatches, job-work orders, SLA policies + `so_sla_view`, and parties/entities/locations/SKUs from the Step 0 masters.
2. **New order:** dialog (customer, channel, entity, fulfilment location, promised date, lines by SKU code — one row per SKU/size) → draft rows in `so_order`/`so_line` (admin RLS). Drafts have no number.
3. **Confirm & reserve:** order detail → Confirm → RPC `so_confirm` assigns the gapless `SO/<FY>/nnnn` and runs `so_allocate`: reserves whatever is available (balance − active reservations) per line. Shortfall stays visible as Reserved < Ordered.
4. **Allocate again:** after production or new receipts, Allocate stock re-runs `so_allocate` and reports the newly reserved pieces.
5. **Stage moves:** Start production / Mark ready → `so_set_status`. **Ready is blocked by the DB until reservations cover every line.** Stage timestamps recorded for the SLA clock.
6. **Dispatch:** ready/partially dispatched only → dialog pre-fills each line at min(reserved, open), caps at reserved (DB enforces too) → `so_post_dispatch` consumes reservations FIFO, posts `dispatch` movements from the order's location, writes the append-only `so_dispatch` document (`DISP/<FY>/nnnn`), rolls status to partially_dispatched or dispatched. Partial dispatch allowed; repeat until done.
7. **Cancel:** reason required; only before any dispatch. Releases all active reservations.
8. **Job work:** New job (kind, worker party or in-house, source + worker locations, input/output lines) → Issue = `jw_issue` (challan out: transfers inputs to the worker location, assigns `JW/<FY>/nnnn`) → Receive = `jw_receive` (outputs into the source location as `production_out`, consumed inputs burned at the worker location) → Close. Leftover input at the worker location is the loss, visible in the Stock Ledger.
9. **SLA:** targets per channel × stage in business hours (Mon–Sat 09:30–18:30 IST) saved to `sla_policy`; the tab lists breaches (or all measured stages) from `so_sla_view` — elapsed vs target, still-open stages measured against now.
10. **Failure cases:** every rule lives in the DB (ready gate, dispatch cap, immutable documents, status matrix, undeclared job outputs) — the UI surfaces the raised messages inline.

## Procurement (Step 2, One Source of Truth)

Admin-only tab **Procurement** (`ops_procurement`, sidebar group "Ops Platform") — distinct from the existing Purchase Order voucher tab, which keeps running unchanged.

1. **Trigger:** admin opens Procurement (`ProcurementPanel`); parallel load of POs (+lines), bills (+lines), outstanding/ledger/performance views, payments, `po_settings`, plus parties/entities/locations/SKUs from the Step 0 masters. Missing tables → inline message naming migration `20260902120000`.
2. **New PO:** dialog (vendor → prefills credit days, entity, delivery location, lines by SKU code resolved against masters) → draft rows in `po_purchase_order`/`po_line` (admin RLS). Drafts have no number.
3. **Approve:** PO detail → Approve → RPC `po_approve` (admin gate) assigns the gapless `PO/<FY>/nnnn` and locks commercial fields (guard trigger).
4. **Receive goods:** detail → Receive goods → per-line quantities → `receiveGrn` creates a draft GRN + lines then calls `po_post_grn`: over-receipt tolerance check (vendor-item override or `po_settings`), stock posted through `inv_post_movement` (QC-required → `qc_hold`, exempt → `good`), PO counters/status roll forward, `GRN/<FY>/nnnn` assigned. Failure (e.g. tolerance) deletes the draft GRN and surfaces the DB error.
5. **QC:** detail shows a QC queue for posted, QC-required GRN lines with remaining hold qty → pass/fail/note → `po_record_qc` → same-location state-change movements; fails require a note and bump `qty_rejected`.
6. **Short close / cancel / close:** reason-gated function calls; short close kills pending qty per line.
7. **Record bill:** Bills tab → dialog: vendor → unbilled posted GRN lines (billed ones filtered via `ap_bill_line`), qty/rate/tax prefilled from GRN/PO → draft `ap_bill` + lines. Duplicate vendor invoice numbers rejected by the DB.
8. **Approve bill:** `ap_approve_bill` runs the three-way match. Variance error → dialog switches to override mode (reason required, recorded on the document). Due date = credit days, MSME-capped (badge in UI).
9. **Payment:** Payments & ledger tab → dialog: vendor, entity, amount, mode/UTR, optional allocations against outstanding bills → `ap_record_payment` (all-or-nothing, allocation ≤ outstanding under lock). Payments append-only.
10. **Ledger & ageing:** vendor ledger view (billed − debits − paid), outstanding bills with overdue days, payment history.
11. **Settings:** editable tolerances (`po_settings`) — apply to the next GRN / bill approval.
12. **Failure cases:** every business rule lives in the DB (tolerance, match, statuses, duplicates, allocations) — the UI just surfaces the raised messages inline.

## Platform Masters (Step 0, One Source of Truth)

Admin-only tab **Platform Masters** (`ops_masters`, sidebar group "Ops Platform" — distinct from the frozen Scott API "Masters" tab).

1. **Trigger:** admin opens sidebar → Platform Masters (`MastersPanel`). Non-admin never sees the tab (`DASHBOARD_ADMIN_ONLY_TAB_IDS`) and render is `isAdmin`-guarded.
2. **Fetch:** parallel load of `crm_party` (unmerged, 2000), `cat_sku` (5000), `core_entity` + nested `core_gstin`, `core_location`. Missing tables → inline message naming migration `20260901180000`.
3. **Tabs:** Parties (search + kind filter), SKUs (search), Entities & GSTINs, Locations — shadcn Tabs/Table/Dialog throughout.
4. **Create/edit:** dialogs write through `mastersUtils.js` (`saveParty`, `saveSku`, `saveEntity`, `addGstin`, `saveLocation`). RLS: writes admin-only; DB unique indexes reject duplicate normalized names / codes and surface as inline errors.
5. **CSV import (Parties, SKUs):** template download → file parse (standalone quoted-CSV parser) → **dedupe report** classifying each row `New` / `Already in masters` / `Duplicate in file` / `Invalid` (law 1) → import writes only `New` rows, chunked 100 with per-row fallback so one bad row fails alone → failed rows listed with reasons.
6. **Edge cases:** header missing (`legal_name`/`sku_code`) → parse error, no import; GSTIN must be 15 chars; virtual location requires `virtual_kind`; SKU code is immutable on edit (inherited codes never renamed); zero-ready file disables the import button.
7. **Exit:** panel refetches after import; row edits update in place.

## Stock Ledger (Step 1, One Source of Truth)

Admin-only tab **Stock Ledger** (`ops_stock`, sidebar group "Ops Platform"). Distinct from the existing Inventory tab and the Scott stock integration — those keep running unchanged.

1. **Trigger:** admin opens Stock Ledger (`StockLedgerPanel`); loads balances, latest 200 movements, active reservations, unresolved drift alerts, plus SKU/location masters for the dialog.
2. **Views:** Stock by location (on-hand / reserved / available per sku × location × state, search + state filter) and Movements (ledger rows with from→to, reason, note/ref).
3. **Post movement:** dialog types — Receive (GRN), Transfer, Issue/dispatch, Return in, Adjustment ± (note required). SKU typed by code and resolved against masters; calls RPC `inv_post_movement` — the DB function validates, locks balances, blocks negatives, writes the ledger row.
4. **Guarantees (DB, not UI):** ledger is append-only (UPDATE/DELETE raise); balance can never go below zero; adjustments without a note are rejected; non-admin app users are rejected by `inv_assert_can_post`.
5. **Drift:** nightly `inv_recompute_drift` (pg_cron 02:30 IST) compares ledger sums to balances; unresolved alerts render as a destructive banner in the panel.
6. **Failure:** missing migration → inline message naming `20260901191500`; RPC errors (insufficient stock, missing note) surface in the dialog; page never blanks.
7. **Deferred:** cycle-count screens and reservation UI (functions exist; UI lands with the barcode/scanner flow). Uniware mirror is Step 5 (`ops_uniware`).

## Dashboard Stock API (Scott International)

External order backend ↔ Scott Dashboard inventory (M2M, not browser).

### Stock snapshot

1. **Trigger:** Scott backend needs available qty before checkout or allocation.
2. **Entry:** `GET /functions/v1/dashboard-stock-api/api/v1/stock/snapshot?skus=...&facility=...`
3. **Auth:** `Authorization: Bearer <DASHBOARD_API_KEY>`
4. **Logic:** Edge function loads `inventory_facility_stock` joined to `inventory_skus`; available = `on_hand_qty - reserved_qty`.
5. **Response:** `{ snapshot: { "SCOTT_1DAY_01:SKU-COTTON-WHT-M": 120 } }`
6. **Failure:** `401` bad key; `400` missing `skus`.

### Reserve → fulfill / release

1. **Reserve:** Customer places RMP order → `POST .../stock/reserve` with `order_code`, `facility_code`, `items[]`.
2. **Check:** Each line compared to available; `409 INSUFFICIENT_STOCK` if short.
3. **Success:** Row in `inventory_stock_reservations` + items; `reserved_qty` increased on `inventory_facility_stock`; webhook `stock.level_changed` enqueued.
4. **Cancel / edit:** `DELETE .../stock/reserve/:id?reason=CANCELLED` — idempotent if already released; reserved qty restored.
5. **Dispatch:** `POST .../stock/fulfill/:id` — deducts `on_hand_qty` and `reserved_qty`; writes `inventory_stock_movements`; syncs `inventory_skus.stock_qty`.
6. **Edge cases:** Unknown SKU → treated as zero available on reserve; expired reservations not auto-released yet (24h `expires_at` stored for future cron).

### Manual adjust

1. **Trigger:** Damage, return, count correction.
2. **Entry:** `POST .../stock/adjust` with `facility_code`, `reason`, `items[{ sku_code, delta }]`.
3. **Logic:** Updates `on_hand_qty`; rejects if result would leave `on_hand < reserved`.
4. **Webhooks:** `stock.level_changed`; if available &lt; `reorder_point`, also `stock.low_threshold`.

See [DASHBOARD_STOCK_API.md](./DASHBOARD_STOCK_API.md).

### Order lifecycle (Scott RMP orders)

1. **Create:** Partner backend → `POST .../api/v1/orders` (`order_code`, `facility_code`, `customer`, `shipping_address`, `payment`, `items[]`, optional `channel_code` / `channel`).
2. **Logic:** duplicate open `order_code` → `409 ORDER_EXISTS`; stock held via idempotent reservation (`reserveStockIdempotent` — reuses existing `RESERVED` row for same `order_code` + `facility_code` if partner already called `/stock/reserve`); duplicate SKU lines in one payload are merged; `409 INSUFFICIENT_STOCK` if short; row in `scott_orders` + items with `reservation_id`. **Channel snapshot:** optional body `channel_code`/`channel` (enabled `dashboard_channels` row) → else channel linked to the hashed API key → else `UNKNOWN`. Cancel / FAILED release **all** open holds for that order at the facility.
3. **Edit:** `PATCH .../orders/:id` — terminal status → `409 ORDER_NOT_EDITABLE`. Item replace checks feasibility crediting the order's own held stock, then releases the old reservation and creates a new one; items table replaced.
4. **Cancel:** `DELETE .../orders/:id?reason=...` — idempotent for already-cancelled; releases the reservation, sets `CANCELLED` + `cancel_reason`.
5. **Progress:** dashboard-internal `POST .../orders/:id/status` — `PROCESSING` (from PENDING), `COMPLETE` (fulfills reservation: on-hand deducted, movements written, `stock_qty` synced, `dispatched_at` + items' `dispatched_quantity` set), `FAILED` (releases reservation). **Dashboard UI:** Ready Stock Order detail → **Update status (syncs to app)** dropdown calls edge function `scott-order-update-status` (same transitions + cancel); webhooks fire via `scott_orders` trigger.
6. **Read:** `GET .../orders/:id` returns status + channel snapshot + items with `dispatched_quantity`.
7. **Webhooks:** DB trigger on `scott_orders` INSERT/UPDATE enqueues `order.status_changed` — INSERT sends `status: CREATED` (`previous_status: null`); updates send `PENDING` / `PROCESSING` / `COMPLETE` / `CANCELLED` / `FAILED` with `previous_status` set. `dispatched_at` included when new status is COMPLETE. Delivered via `dashboard_webhook_outbox` (HMAC `X-Dashboard-Signature`). Stock changes additionally fire `stock.level_changed`.

See [DASHBOARD_ORDER_API.md](./DASHBOARD_ORDER_API.md).

### Admin Integrations (API keys / Channels / Facilities)

1. **Entry:** Admin Panel → "Integrations" tab (`AdminIntegrationsPanel`, admin-only).
2. **API keys:** generate → random `scott_*` key created in the browser, SHA-256 hashed, hash+prefix inserted into `dashboard_api_keys`, plaintext shown once with copy. Disable/enable/delete rows; the edge function checks the hash on every M2M request and bumps `last_used_at`.
3. **Channels:** add/enable/disable/delete rows in `dashboard_channels` (code, type, linked API key, default facility). Connector status badge derived from enabled + linked-key state. Linked key stamps that channel on new Ready Stock orders created with the key.
4. **Facilities:** inline edit of `inventory_warehouses.facility_code` (sanitized uppercase; duplicate code error shown inline). Same field the Stock/Order API keys on.
5. **Failure:** RLS rejects non-admins; errors shown inline, page never blanks.

### Inventory → Warehouses — Edit + Layout

1. **Trigger:** Inventory → Warehouses → select a warehouse → **Edit** or **Layout**.
2. **Edit:** `EditWarehouseModal` → `editWarehouse` → `updateWarehouse` patches name/city/type/capacity/`facility_code`. Internal warehouse id is read-only.
3. **Facility rename:** DB trigger `inventory_warehouses_propagate_facility_code` updates facility stock, open reservations, open Scott orders, and channel defaults so Stock/Order APIs keep working with the new code (no API contract change). Availability map is reloaded after save.
4. **Layout:** `WarehouseLayoutModal` saves `{ zones: [{ name, rows, cols }] }` to `inventory_warehouses.layout`; bin map on the page renders from that layout (default A 8×10). Layout does not affect stock APIs.
5. **Failure:** duplicate facility code → inline error; page never blanks.

### Ready Stock Order tab (app orders in the dashboard)

1. **Trigger:** user opens sidebar → "Ready Stock Order" (`dashboardTab === "regular"` → `ReadyStockOrdersPanel`).
2. **Fetch:** `scott_orders` (newest first, limit 500, includes channel snapshot) + `scott_order_items` for those ids + SKU display names from `inventory_skus` + `rpt_ready_stock_channel_utilization` (authenticated read-only policies).
3. **Display:** one Card. Header is one row (title left; channel Select, search, Refresh right, no wrap). **Channel utilization** is a closed outline button; click shows totals + SKU qty under the button (grouped by channel, no repeated channel badge). Status tabs, then order table — order code/id, placed, facility, **channel badge**, customer, status, payment, items, due/dispatched.
4. **Realtime:** subscription on `scott_orders` + `scott_order_items` (publication via `20260720130000`) → silent refetch, so an order placed in the app appears without refresh.
5. **Order detail:** click order code → `ReadyStockOrderDetailDialog` (ORDER ITEMS tab; SHIPMENTS/INVOICES/RETURNS/ACTIVITIES placeholders disabled).
6. **Generate picklist:** button on detail header → `scott-order-generate-picklist` edge function (authenticated JWT). First run assigns `picklist_no` (`PK#####`), sets `picklist_generated_at`, moves `PENDING` → `PROCESSING`. Client maps response to `PicklistData` and `POST /api/picklist/pdf` (Puppeteer) → PDF opens in new tab + downloads `{picklistNo}.pdf`. Reprint when already PROCESSING returns same picklist without status change.
7. **Failure:** load error shows inline message; picklist pop-up blocked → alert; picklist API not running → start `npm run dev:all`; edge function not deployed → surfaced deploy hint; page never blanks.

### Ready Stock picklist generation

1. **Trigger:** user clicks **Generate Picklist** on order detail (Ready Stock Order tab).
2. **Auth:** browser POST `scott-order-generate-picklist` with Supabase session JWT.
3. **Order server:** service role loads order + items + SKU names/bin; if no picklist yet → unique `PK#####`, update order (`PROCESSING` if was `PENDING`); DB trigger enqueues `order.status_changed`; `deliverPendingWebhooks` drains outbox.
4. **PDF server:** client maps to `PicklistData` → `POST /api/picklist/pdf` on local picklist API (`server/index.js`, port 3001; Vite dev proxy `/api/picklist`).
5. **Render:** `buildPicklistHtml.js` + `picklist.css`; Code128 via `bwip-js` PNG data URI; Puppeteer A4 PDF with print CSS (`@page 12mm`, repeating thead, unbreakable rows).
6. **Preview (dev):** `/#/picklist-preview` (React + sample data) or `GET /api/picklist/preview` / `GET /api/picklist/pdf/sample`.
7. **Edge cases:** terminal orders cannot generate; empty items → 400; pop-up blocked → alert; picklist API down → error with start hint.

### Purchase Order tab

1. **Trigger:** user opens sidebar → **Purchase Order** (`dashboardTab === "purchase_order"` → `PurchaseOrderPanel`).
2. **Auth:** same dashboard session. Admin always sees the tab. Viewers need `purchase_order` in `allowed_dashboard_tabs` (or null = all tabs).
2b. **Sub-tabs:** Header row — **Purchase Order** on the left, shadcn Tabs on the right as separate buttons (gap, not one attached pill): **All PO Orders** (default), **Create new PO**, **PO History**. Open the panel on **All PO Orders** (Pending / PO sent / PO Approved). Click **Create new PO** to mount the A4 heading + table sheet. Click **PO History** for Completed rows only (backend sets Completed). Inactive view unmounts. Create sheet title is **PURCHASE ORDER**. Under the sheet (own section): **Generate PO** and **Print**. Print uses `window.print()` and the same full A4 sheet (210mm × 297mm, `@page` margin 0) so the C table fills the paper. C13 stays the full words row (height like R2). Print-only **C23** sits in the C13 bottom-right. C23 is hidden on screen (`@media screen`).
2c. **Generate PO:** First checks mandatory fields: **Supplier (Bill form)**, **Description of Goods**, **Due on**, **Quantity**, **Quantity unit**, **Rate** on every goods line. If any empty → stop, show only **Mandatory details are Missing** (no field list), paint those cells red. After they are filled, reads the live sheet snapshot (voucher, R12 Dated, R3 bold supplier name, C42 qty, line fields). Updates that reserved `dashboard_purchase_orders` row: `generated_at`, `supplier_name`, `coordinator_name` (signed-in `profiles` display name), `po_date`, `quantity`, `status=po_sent`, `sheet_snapshot`. Then allocates the next voucher and switches to **All PO Orders**. All PO Orders lists generated rows in Pending / PO sent / PO Approved. **PO History** lists only `completed` after the backend updates status.
2d. **All PO Orders / PO History tables:** Same filter bar: **From** / **To** date pickers (inclusive on `po_date` / Dated), **Clear** (wipes From and To only), **Search** (exact trim + case-insensitive match on the voucher token after the last `/`, or the full PO Number, or supplier name, or coordinator name), **Coordinator** dropdown (names from generated rows, plus **All coordinators**), **View N / page** (numeric, default 10, saved in localStorage). Then columns **PO** (paper print + clickable **View PO**), **PO Number** (voucher value only), **Supplier** (bold R3 name), **Status** (All PO Orders: admin Select is icon + name, same list Pending / PO sent / PO Approved / Completed; non-admin see icon + name with no picker. History: **Completed** icon + name only — no picker for anyone), **Coordinator**, **PO date** (Dated face), **Quantity** (C42). View PO dialog shows the saved A4 print (**PURCHASE ORDER** heading + table). Its **Print** button uses the same rules as Create new PO Print: `window.print()`, full 210mm × 297mm sheet, print-only **C23**. Dialog chrome is hidden. Realtime refresh on `dashboard_purchase_orders`.

3. **Display:** Fixed A4 shadcn **Card** (`210mm × 297mm`). Compact `11px` type. **R1 / R2 / R3** are the wide left cells (stretch right); they hug their text, stack flush (R2 under R1, `gap-0`), and do not scroll. After R3 supplier pick, the right 4×2 does not stretch — no empty band between tiles. **R1** Invoice To. **R2** Consignee. **R3** heading **Supplier (Bill form)** + dropdown of Inventory supplier names; after pick, stored supplier details (no extra labels). **R11** first line **Voucher No.** (normal) then bold `PO/{yy}-{yy+1}/{seq}` (example `PO/26-27/392`). **R12** first line **Dated** (normal) then bold create day `DD-Mmm-YY` (example `21-Aug-26`). **R22** first line **Mode/terms of Payment** (normal) then bold **30 days**. **R31** first line **Reference No. & date.** (normal) then the same bold voucher as R11. **R32** **Other References** (normal) plus type box (typed words bold, cell grows, no scroll). **R41** **Dispatched through** same. **R42** **Destination** same. **R21B** first line **Terms of Delivery** then a short shadcn Textarea. Sheet cells sit flush (`gap-0`). Below that, **C** table (C1–C8 / C11–C81 / C12–C82 / long **C13** under C12–C82). Top row: **Sl No.**, **Description of Goods**, **Due on**, **Quantity**, **Rate**, **per**, **Disc %**, **Amount**. Quantity line: readable number (no box) + unit on the right (normal text); Rate same open number as `450.00`; Amount = qty × rate (`1350.00`); per shows that unit as text. C12–C82 stay 8 tiles. **C82** is ` ₹ ` + the Amount-column total. New bottom row **C13**: **Amount Chargable (in words):** (reads C82; height matches R2; words blank until C82 has a number). Print-only **C23** sits in the C13 bottom-right (width C42–C82, height R22): top **for SCOTT INTERNATIONAL**, bottom **Authorised Signatory**. Hidden until Print. Never print the C-codes. Plus button on the card. Not Inventory POs.
4. **Cell ids:** stored in `purchaseOrderLayout.js` / `data-po-cell`. Fill later by id. Sketch labeled the large bottom-right **R21**; code uses **R21B** so it does not clash with small **R21**. Second table ids are **C1–C8**, **C11 C21 C31 C41 C51 C61 C71 C81**, **C12–C82**, then **C13** under that row (amount in words; C82 is the amount source), then print-only **C23** (signature). Never print those strings.
5. **Icon:** Lucide `FileSpreadsheet` in the shadcn sidebar; matching document SVG in `dashboardSidebarIcons.jsx`.
6. **Exit:** switch to another sidebar tab.
7. **R3 supplier:** `fetchInventorySuppliers()` reads `inventory_suppliers` (same columns as Inventory). Dropdown items are **name** only. On change, R3 prints name (bold) then address, contact, gstin, city/country, payment terms — values only.
8. **R11 voucher:** `allocatePurchaseOrderVoucher()` in `purchaseOrderVoucherUtils.js`. Indian FY 1 Apr–31 Mar in `Asia/Kolkata`. Code `PO/26-27/392` means FY 2026-27 serial 392. First open of the sheet in a browser session reserves a number. Plus reserves the next (`seq+1`) and clears R3, R21B, R32, R41, R42, extra C11–C81 lines, and Description of Goods text. FY 26-27 starts at 392 if empty; a new FY starts at 1 (`PO/27-28/1` from 1 Apr 2027). Insert `dashboard_purchase_orders`. Unique `(fy_code, seq)` with retry. If the table is missing, localStorage keeps the sequence until the staging migration is applied.
9. **R12 dated:** PO-create day, always **today** in `Asia/Kolkata` as `DD-Mmm-YY` (`formatPurchaseOrderDated(new Date())`). Not the voucher reserve `created_at`. Sheet left open past midnight IST flips to the new day (checked every minute). Generate copies that today into History `po_date`.
10. **R31 reference:** Same voucher string as R11 (not a new number). Heading **Reference No. & date.** Value bold.
11. **R22 payment:** Fixed copy **Mode/terms of Payment** / bold **30 days**.
12. **R21B delivery terms:** Cell opposite Consignee, narrower than R2/R3. Heading **Terms of Delivery**. Compact Textarea (`rows={4}`, min-height 4.5rem) so the A4 sheet stays short. Plus clears it.
13. **R32 / R41 / R42 type fields:** Heading normal. Type area under it. Typed text bold. Textarea grows with words (`overflow: hidden`, height = scrollHeight). No scrollbar. Plus clears them.
14. **C table:** Attached under the R sheet, flush (`gap-0`). 8 columns (col 2 wide). Rows: header / C11–C81 (and optional extra lines) / C12–C82 / long C13 / print-only C23. C1–C8 headings: Sl No., Description of Goods, Due on, Quantity, Rate, per, Disc %, Amount. C12–C82 stay eight tiles; **C22** is bold **Total**. **C13** under them: heading **Amount Chargable (in words):**, then bold Indian words from C82 (`purchaseOrderAmountInWords`). C13 height matches Consignee (R2). If the sheet is tight, C11–C81 shrinks. **C82** shows the sum of every goods-line Amount as ` ₹ 1000.00` (2 decimals). Words stay blank until that total exists. Never print the C-codes.
15. **C11–C81 sub-rows:** The Sl No. column (`C11`) prints **1.** on the first line, then **2.** **3.** for extra lines (`purchaseOrderSlNoText`), aligned to the top of the cell. Insert or delete in the middle renumbers in order. **C21** on every goods line is typeable (the whole cell, normal text, not bold). **C31** Due on: calendar icon only (no inner box). Selected date shows at the top as **14-Aug -26** on one line. Due on column is wider (`minmax(5.5rem,1.2fr)`) so that text does not wrap. Calendar allows today (IST) and future days only. **C41** Quantity: whole numbers only (no decimal). Readable 11px text with **no box** (outline/border off). No `___` line. Small unit Select sits on the right of that top row (PCS, Kg, Mtr, Nos, Roll, Set) as **normal** visible text. Unit is mandatory on Generate. Every extra line uses the same pair. **C51** Rate: same open number Input as Quantity. Numbers only, at most 2 decimals. Leave the field → face like **450.00**. Extra lines have their own rate. **C61** per: same unit as plain top text (no box, no quantity number). **C81** Amount: Quantity × Rate, 2 decimals (example 3 × 450.00 → **1350.00**). Normal top text, no box. Blank if qty or rate empty. Extra lines each compute their own. Disc % not used yet. **C42** (under Quantity, Total row): bold sum of Quantity numbers (whole numbers only). Empty if no qty. **C82** sums those Amounts as bold one-line ` ₹ 1350.00` (or more rows added together). C13 words follow C82. Card Plus and extra-row delete clear that line’s description, due date, qty, unit, and rate. Default one tall line. The goods band splits equally across current lines. Hover anywhere on the left outline → blue circle **+** follows the pointer. Click inserts a new 8-cell row after the line under the pointer (so you can add between rows). Near an extra-row join, **−** sits only at the left end of that join (not along the rest of the hover). New rows use the same cell border as the rest of the sheet. The first C11–C81 row cannot be deleted. Card Plus clears extra rows. Cap `PURCHASE_ORDER_C_MAX_EXTRA_LINES` (8). Extra cell ids like `C21:L2` live in `data-po-cell` only.
16. **Failure:** empty dropdown → no supplier rows or RLS. Add a vendor in Inventory → Suppliers. Select realtime refreshes when that table changes. Voucher stuck / duplicate → apply `20260821064834_dashboard_purchase_order_vouchers.sql` on staging. Generate fails / History empty → apply `20260822104145_dashboard_purchase_order_history.sql` on staging and `NOTIFY pgrst, 'reload schema'`. Generate with empty Supplier / Description / Due on / Quantity / Quantity unit / Rate → **Mandatory details are Missing** and red cells; no History row.

### Support dashboard (Enquiry data)

1. **Trigger:** user opens sidebar → **Support** (`dashboardTab === "enquiry"` → `EnquiryPanel`). Default sub-tab is **Enquiry**.
2. **Sub-tabs:** **Enquiry** → **Complaints** → **Delay alert** → **Order status** → **Report**. Desks use `SupportTicketDesk`. Whole row tint follows priority. Delay form and production-status log are their own tabs (after Complaints, before Report). Report stays blank.
3. **Fetch:** `enquiries` (newest first, limit 500) — RLS returns all rows for admin; assignee sees assigned rows; creator sees rows they logged; Gargi sees SLA-escalated rows (`escalated_to_id`); **tag holders see enquiries carrying their tag**. Panel also loads `enquiry_tags` + `enquiry_tag_members` (live via realtime) and decorates enquiry rows with `tag_name`.
4. **Display (Enquiry):** `ticket_kind=enquiry` / Help with order → Customized → Enquiries (also when `ticket_kind` is missing). Codes `ENQ-#####`. Columns: Code, Customer, **Enquiry requirement**, Source, **Tag**, Status, Priority, Assigned to, Created (no Order ID). Table pages with Prev/Next (default 10). Complaints desk uses `support-complaints`. Row click opens a **full-page** detail. **Back** / Escape returns to the list. Detail has no Help path and no Ownership. **Mark verified** adds a green tick beside the customer name and disables that button. **Activity** button on the case opens a sheet (what changed, who, when). **Priority** and **Tag** sit immediately beside **Enquiry requirement** in a compact `w-56` column (not stretched to the far edge of the page). **Internal note** (team-only) sits beside customer reach-out, each `max-w-md`. Assign and Status stay in a `max-w-md` column.
4a. **Tags (admin):** **Tags** button on the Enquiry desk → `EnquiryTagSettingsDialog`. Left: tag list + **Add tag** (unique name, `sort_order = last + 10`), Switch to show/hide in the form. Right: Checkbox per active user = holds the tag. Every tick writes `enquiry_tag_members` immediately. Admin can also change a tag on an existing enquiry in detail → **Save priority / tag**. Fetch/update keep `tag_id` even when `ticket_kind` is missing on staging (strip only the missing column). Non-admin re-tag is blocked by trigger.
5. **Display (Complaints):** Help with order → **Regular Order** (`order_type=regular`, `help_topic=regular`) and Help with order → **Customized → Concerns** (`product_issue`). Codes `CS-#####`. Columns: Code, Customer, **Order ID**, **Concerns**, Source, Status, Priority, Assigned to, Created. No Track / Access / Delay / Enquiries tickets.
6. **Create:** **New enquiry** on Enquiry tab; **New complaint** on Complaints. Enquiry form: customer, phone, email, **City** (Select from `INDIAN_CITIES`) with read-only **State** beside it (auto from `stateForCity`), source, priority, details, **Tag** (active tags, optional), notes — no Order ID, no Help path, no photos. Save writes `customer_city` + `customer_state`; detail shows **Location**. Complaint form keeps Order ID, Order type, Help path, photos; ownership check when order ID present. **Source** list: Facebook, WhatsApp, Insta Reel, Insta Post, Google, Distributor, Walk-in, Reference. Picking **Reference** shows a required **Reference name** input; saved as `Reference - <name>` in `enquiries.source` (no extra column). The WhatsApp simulator button was removed from Support (2026-10-05); `EnquiryWhatsAppSimulator.jsx` is no longer mounted.
6a. **Bulk upload (Excel / CSV):** Enquiry desk → **Bulk upload** → `EnquiryBulkUploadDialog`. **Download Excel template** builds `enquiries-template.xlsx` in the browser (`buildEnquiryXlsxTemplate`, lazy `exceljs`): sheet `Enquiries` with headers `Customer name, Concerns, Source, Tag, Date, Phone, Email, City`, very-hidden sheet `Lists`, dropdown validation on Source (warn), Tag (stop), City (stop) rows 2–1000. Upload takes `.xlsx` or `.csv` → `parseEnquiryFile` → `parseEnquiryMatrix` maps headers by alias, normalises Source / Tag / City / Date, builds one enquiry form per row, flags notes, skips rows with no name+phone+email. Preview → **Import N** → `importEnquiryRows` calls `createEnquiry` per row sequentially (unique `ENQ-` code, activity "created"), progress shown, failures listed by row. Sheet Date → `created_at`. Imported rows prepend to the desk; tag holders see tagged rows via RLS as usual.
7. **Assign (platform admin or Support admin):** full-page detail → pick team member. Same for both desks. A Support admin is a viewer granted the privilege on Admin → Edit user; they see every ticket and can assign/tag. They do **not** get the Admin tab. Grant/revoke writes `support_admin_audit`. After assign (and after every later update: status, details, reach-out, pick, close, feedback) `notify_enquiry_watchers` inserts inbox rows for the assignee and all admins / Support admins. Notifications tab → **Support** filter. Click **View Enquiry** → Support tab. Bulk import does not notify.
7b. **Reach-out (admin / Support admin only):** **Save reach-out** with a required comment. Writes `last_reached_out_*`, activity `reached_out`, sets `picked_at`, and moves `new`/`assigned`/`opened` → `in_progress`. Beside it, **Internal note** saves `enquiries.notes` (team-only, customer never sees). Assigned staff do **not** see these controls.
7a. **Opened (auto):** Assignee / tag holder / SLA fallback opens the detail of a `new` or `assigned` ticket → `markEnquiryOpened` sets `status = opened`, `opened_at`, logs "Opened enquiry". Admin opening does nothing. Not a pick; SLA still counts (`ENQUIRY_UNWORKED_STATUSES = new, assigned, opened`). Admin desk shows Opened badge + Opened count card so "seen but no action" is visible.
7c. **Assigned staff detail:** Non-admin sees only phone, case text (plus Order ID on complaints), **Contact history** (list + add event → activity `contact`), and **Status**. No Mark verified / Mark contacted / Close pick / notes / tag / assign. Status change still sets `picked_at` on `in_progress` / `resolved` / `closed`. Per-status checklist before Update status is stubbed in `enquiryStatusChecklist.js` (empty until the next prompt).
8. **Pick (admin / Support admin):** Mark verified (→ Assigned, also from Opened) / contacted (→ In progress) / Close, internal note, assign, status. **Concerns** / enquiry details and **customer feedback** are read-only after receive. Each action writes `enquiry_activity_log`. Admin list refreshes live; admin detail **Activity** shows who did what.
9. **SLA:** unpicked = still `new`/`assigned`/`opened` and no `picked_at`. 1 hour → waiting item. 2 hours → escalate to Gargi, customer not told. Client pass on Support tab load writes `enquiry_sla_escalations` once. Desk **always** shows a **bell** next to Refresh (staging with no overdue tickets used to hide it). Badge = count; empty popover says none waiting. Alert list is a fixed-height `ScrollArea` (`h-72`) so long production lists scroll. Click a row to open the enquiry. No stacked banners.
10. **Realtime:** `enquiries` + `enquiry_sla_escalations` + `enquiry_activity_log` + `enquiry_outbound_messages` → silent refetch so admin sees staff work without refresh. Separate channel `enquiry-tags-live` on `enquiry_tags` + `enquiry_tag_members` reloads tags.
11. **Close survey:** First Close still queues Concierge copy into `enquiry_outbound_messages` (Feedback button). The enquiry detail page no longer shows the WhatsApp-simulator hint above the pick buttons. If staging still has `ON CONFLICT (enquiry_id)`, the app Close path blanks phone for one save so the trigger skips, restores the phone, then inserts the survey row. No Meta Cloud API send from this SPA.
12. **Production delay alert:** Support sub-tab **Delay alert** (after Complaints). Order number + phone + new date required. Lookup fills name/phone/old date from Ready Stock or tracker. Insert `support_delay_alerts` plus two outbound rows (apology text + Help / Access). Simulator with that phone shows the copy. Live Meta WhatsApp is not sent from this SPA.
13. **Production status texts:** Backend trigger `orders_queue_production_status_whatsapp` on `orders.status` change. Queues Concierge copy if a phone is found (enquiry Order ID match, contact book name, or Ready Stock customer JSON). Support sub-tab **Order status** lists recent sends/skips. No Track Order button in the simulator.
14. **Not copied from Concierge:** live WhatsApp Cloud API.
15. **Failure:** missing Concierge migration → inline message with `20260818082754_enquiry_concierge_desk.sql`; code prefixes missing → apply `20260819100000_enquiry_complaint_code_prefixes.sql`; Close fails with ON CONFLICT → apply `20260819062942_fix_close_survey_conflict.sql`; close survey missing → apply `20260818113000_enquiry_close_survey_message.sql`; delay send fails on missing table → apply `20260818180000_support_delay_alerts.sql`; production status texts missing → apply `20260819113000_production_status_whatsapp.sql` on staging then `NOTIFY pgrst, 'reload schema'`; RLS deny → error in panel; page never blanks.

### Support production delay alert

1. **Trigger:** Admin or staff opens **Support** → **Delay alert**.
2. **Lookup:** Blur Order number → `lookupOrderForEnquiry` (Ready Stock then tracker). Tracker `due_date` fills old date when present.
3. **Required:** order number, customer phone, new delivery date. Name and old date optional.
4. **Database:** insert `support_delay_alerts` (`sent_by = auth.uid()`). Insert two `enquiry_outbound_messages` with `enquiry_id` null: `kind=delay_alert` text, then next-step buttons.
5. **Customer view:** WhatsApp simulator open with the **same phone** shows the Concierge delay copy and Help / Access.
6. **Realtime:** `support_delay_alerts` refreshes Recent sent. `enquiry_outbound_messages` pushes into the simulator.
7. **Failure:** empty phone/new date → form error. Schema cache stale → apply delay migration + reload schema. Simulator closed or different phone → text is queued but not shown until that phone is used.

### Production status WhatsApp (automatic)

1. **Trigger:** Production (or any staff) changes `orders.status` on Printing Orders / Production tracker / job sheet.
2. **Backend:** AFTER UPDATE trigger `queue_production_status_customer_message` (security definer).
3. **Phone lookup:** latest enquiry with the same Order ID and a phone; else contact book name match; else Ready Stock `scott_orders.customer` phone.
4. **Send:** If phone found, insert `support_production_status_alerts` + two `enquiry_outbound_messages` rows (`production_status` text + Help / Access). If no phone, log the row with `skipped_reason` and do not queue WhatsApp.
5. **Customer view:** WhatsApp simulator with that phone shows the status copy. Support **Order status** tab lists queued vs skipped. Live Meta WhatsApp is not sent from this SPA.
6. **Failure:** Migration `20260819113000_production_status_whatsapp.sql` not on staging → no automatic text. Tracker orders have no phone of their own — link an enquiry or contact book first.

### Enquiry WhatsApp simulator (temporary)

1. **Trigger:** Support → Enquiry or Complaints → **WhatsApp simulator** (admin or tab editor).
2. **UI:** Right sheet, fake WhatsApp phone. Default customer John / `+919876543210`.
3. **Enquiry path:** Home → Help with order → Customized → Enquiries. Bot collects name, phone, optional Order ID (Skip allowed), then enquiry details. Saves `ticket_kind=enquiry` and replies with `ENQ-#####`. Row shows on the Enquiry tab. Admin assigns later from the desk (same role rules as Complaints).
4. **Complaint path:** Regular Order or Customized → Concerns still require Order ID (+ photos for product issues). Customer tap **Done** files the ticket (`CS-#####`) as New. Admin assigns later from Complaints. Chat never asks the customer to pick an account manager. **New member** — no welcome text, no home buttons.
5. **Test bypass (default on):** If order/phone does not match on complaint paths, still continue so the desk can be tested. Turn off to mimic live Concierge deny copy. There is no Track Order menu — production status texts arrive automatically.
6. **Exit:** Enquiry lands on Enquiry tab as New. Complaint lands on Complaints as New. Admin assigns from the desk.
7. **Close survey:** Keep the sheet open (same chat phone). When AM taps Close, bot sends “I hope your issue has been resolved…” + Feedback. Customer taps Feedback → stars → optional comment or Skip. That writes `feedback_rating` on the enquiry.
8. **Delay alert:** Keep the sheet open with the delay-alert phone. Support send queues apology text + next-step buttons into the same chat.
9. **Production status:** Keep the sheet open with the enquiry/contact phone. When production changes that order’s status, the bot shows the automatic update.
10. **Failure:** Photo type/size errors stay in chat. Close with empty phone → no survey text. Delay send with empty phone → form blocks send. Enquiry path with short details → bot asks for more. Status change with no phone → Support Order status tab shows skipped. Ticket save with no returning row used to show PostgREST “Cannot coerce…” — photos now upload before insert; chat shows a short retry line instead of the raw error.

### Enquiry Concierge ownership lookup

- **Trigger:** create form Order ID blur, or save.
- **Services:** `lookupOrderForEnquiry` → `scott_orders.order_code` / `id`, else `orders.order_id`.
- **Business logic:** staff see whether the order exists. `ownership_verified` true only when order has a phone and last-10 digits match enquiry phone.
- **Edge:** tracker `orders` often have no phone → not verified even if code matches. Empty Order ID → skip lookup.

### Inventory UI availability (Reserved / Available)

1. **Trigger:** Inventory tab mounts (`InventoryDataContext`).
2. **Fetch:** `inventory_sku_availability` view (paged 1000/req, authenticated read via `20260716120000`), aggregated per `sku_code` + per-facility breakdown → `availabilityBySku`.
3. **Display:** Inventory list shows **Reserved** (amber, tooltip "Held for open orders — not available to sell") and **Available** (= on_hand − reserved) next to On hand; low-stock status, stock bar, alerts, and overview KPIs compare against **available**.
4. **Realtime:** subscription on `inventory_facility_stock` (publication via `20260716130000`) refetches availability when the Stock API reserves/releases/fulfills. `refresh()` (including silent Adjust/SKU events) **awaits** that map so the list cannot keep the old qty.
5. **Adjust:** IN/OUT/ADJUST write `adjust_sku_facility_stock` at the warehouse the user picked (OUT/ADJUST use `fromWh`). **Transfer** shows From + To warehouses and calls `transfer_sku_facility_stock` (deduct from, add to, one `TRANSFER` movement). Then silent refresh + availability reload. This is **not** the Ops Stock Ledger.
6. **Failure:** query error → console warning, `availabilityBySku = null`, UI falls back to `stock_qty` (Reserved 0, Available = On hand); page never blanks.

### Inventory bulk Excel upload (stock + DOC, warehouse-scoped)

1. **Trigger:** Inventory → **Warehouses** → select warehouse → **Upload Bulk**.
2. **Template:** **Download template** → `inventory-stock-adjust-template.xlsx` (SKU Code required; Stock Qty, DOC, Storage Location, Reason optional). Stock Qty = on-hand **at that warehouse only**. DRR excluded — computed from Ready Stock order lines. Duplicate SKUs in one file are merged (last row wins per field).
3. **Upload:** user fills template → selects file → app loads **all** SKUs from DB → preview shows stock delta at the selected warehouse, DOC/storage changes, breakdown counts, and skipped rows; **Download skipped rows** exports full CSV with reasons.
4. **Apply:** `bulkImportStockAdjust` — stock rows batched via RPC `bulk_adjust_sku_facility_stock` (100 per transaction, wraps `adjust_sku_facility_stock`); DOC/bin via `updateSkuFields`; movements reference `BULK-EXCEL`. Confirm if zero stock rows but valid DOC/storage rows. Since `20260806110948`, apparel `extra.sizes` auto-syncs with `stock_qty` (SKU drawer **Stock by size** matches **On hand**); `warehouse_id` set when previously null.
5. **DRR (read-only):** `inventoryDrrUtils` sets DRR on inventory load = Σ order item qty (last 30 days, non-cancelled Scott orders) ÷ 30; updates live when orders change.
6. **Exit:** toast with stock adjusted / DOC updated / failed counts; inventory refreshes; movements appear on Movements tab.
7. **Failure:** missing SKU Code column → parse error; empty file → no rows; target below reserved qty → RPC error per row (batch continues); partial failures logged to console.

### Inventory list — warehouse locations

1. **Display:** **Warehouses** column shows name + on-hand per facility (tooltip when SKU spans multiple warehouses). Facility code shown when mapped.
2. **Filter:** Warehouse cycle filter shows SKUs with stock at that facility (or home `warehouse_id` fallback).
3. **Overview:** Warehouse dropdown filters **all** overview widgets (KPIs, fabric chart, movements, critical alerts, incoming POs). When one warehouse is selected, data is scoped to that facility; **All warehouses** shows combined data with warehouse name on each movement / PO row where applicable. Inventory Value still shows total-all-warehouses subline when filtered.

### Inventory SKU create (flat list)

1. **Trigger:** Inventory list → **New SKU** (or Overview shortcut).
2. **Form:** Single SKU code + name per row for fabric, trim, and apparel — no parent/sub grouping in UI. **Warehouse** + **Storage location** (`bin_location`, e.g. `A-12-03`) on same row.
3. **Save:** `insertSku` writes `inventory_skus` with `parent_style_id = null` and optional `bin_location`; opening stock logs movement type **IN**.
4. **List:** Apparel, fabrics, and trims render as flat paginated tables (search/sort/filter unchanged).
5. **API:** Scott Stock/Order APIs use `sku_code` only — parent removal is dashboard-only; legacy `inventory_style_parents` rows remain in DB.

### Inventory apparel SKU import (Excel)

1. **Trigger:** Inventory → Apparel list → **Import SKUs**.
2. **Template:** **Download template** → `inventory-apparel-sku-import-template.xlsx` (SKU, Size, Class Name, Color, Brand, Category). Delete example rows before upload.
3. **Upload:** user selects filled `.xlsx` → preview shows new vs duplicate SKUs (duplicates skipped if `sku_code` already exists).
4. **Apply:** `importSkus('apparel', records)` inserts new rows via `insertSku` batch; supplier left blank for later edit.
5. **Exit:** toast with import count; list refreshes.
6. **Failure:** missing required column → parse error; empty file → no rows; duplicate SKU in file → second row ignored.

### Inventory SKU pricing import (Excel, separate from Import SKUs)

1. **Trigger:** Inventory → Apparel / Fabrics / Trims list → **Import metrics and pricings**.
2. **Template:** **Download template** → `inventory-sku-pricing-import-template.xlsx` (SKU Code required; Unit Cost, Sale Price, Reorder Point, DOC optional). Fill only columns to update — blank columns leave existing values unchanged. DRR excluded (auto from orders).
3. **Upload:** user selects filled `.xlsx` → app loads all SKUs → preview shows per-field update counts, sample rows, and skipped rows (unknown SKU, no change, negative values).
4. **Apply:** `bulkImportSkuMetrics` batches via RPC `bulk_update_sku_metrics` (100 per transaction); only present JSON keys are patched on `inventory_skus`.
5. **Exit:** toast with updated / failed counts; list refreshes with new cost, sale price, reorder, DOC.
6. **Failure:** missing SKU Code column → parse error; row with no metric columns → ignored; SKU not in DB → skipped with CSV reason.

### Internal Support Platform (Tools)

1. **Trigger:** sidebar Tools → **Internal Support Platform** (`dashboardTab === "internal_support"`). LifeBuoy symbol.
2. **Entry:** `InternalSupportPlatformPanel` (shadcn Tabs + Card). Tabs **Open Tickets** (default) and **Resolved**. **Raise an Issue** is a button on Open Tickets, not a tab. Not the Inventory **Support** tab (`enquiry`).
3. **Auth:** same as other Tools. Admin always sees it. Viewer needs `internal_support` in allowed tabs (or all-tabs null). Submit needs a signed-in `profiles` row (`sessionUserId`). Name = `profileDisplayName(profile)`. Open Tickets and Resolved: admin reads all rows. Non-admin reads only `raised_by = auth.uid()`. Status update is admin only (`jwt_user_is_admin()`) and only while status is not Resolved.
4. **Logic:** Open **Raise an Issue** Dialog from the Open Tickets button. Heading **Facing an issue? Select the option below that best describes your problem.** Then shadcn Buttons: Internet, Power Cut, Water Issue, Machinery, Food, Issue with Asset, Lift not working, Issue with Biometric, Floor Hygeine, Lost Personnal Belongings. Click toggles that option on/off. Many can stay selected. **Select your Floor** only appears if any picked issue needs a location (not Food / Issue with Asset / Issue with Biometric / Lost Personnal Belongings). Those four show **Comment** only. Mix (Food + Internet) shows Floor and requires it before Comment. Submit writes `internal_support_issues` (`status=Open`) then thank-you Alert in the Dialog. **Open Tickets** lists Open / In Progress / Closed. **Resolved** lists `status = Resolved` (admin and non-admin). Admin Status Select on Open Tickets can set Resolved; the row then leaves Open Tickets. Resolved tab Status is a Badge only. Both list tabs: From, To, Clear, Search, View / page. **Name** filter is admin only. Table: **Name**; **Status**; **Issue** = type + floor then **View Issue** on the same line (`Power Cut - 2nd Floor → View Issue`) → View Issue dialog; **Date** = `created_at`. Newest first.
5. **Failure:** empty comment → FieldError. Floor-required mix with no floor → Floor shown, Comment hidden. Insert/list/status errors → destructive Alert. RLS: insert only as self; select own or admin; update admin and only if current status is not Resolved. Non-admin status pick is hidden. Zero issues → Floor and Comment hidden.
6. **Exit:** close the Raise Dialog, switch sidebar tab, or Open Tickets / Resolved.

### Contact Book add / edit contact

1. **Trigger:** sidebar **Contact Book** → **+ Add contact** (or Edit on a card).
2. **Entry:** `ContactBookPanel` shows New contact / Edit contact. The contact grid hides while the form is open.
3. **Scroll:** Photo, fields, and Address sit in `.contact-book-form-scroll` (`overflow-y: auto`). Header and Save stay. The panel itself is `overflow: hidden` so the page cannot clip the form.
4. **Save:** writes `contact_book_entries`. Photo goes to `contact-photos`. Cancel / ✕ returns to the list.
5. **Failure:** empty name → error. RLS / missing table → error on the form.

### Production Tracker tabs

1. **Trigger:** user opens sidebar **Production tracker** (`dashboardTab === "production_tracker"`).
2. **Tracker switch:** **Production Tracker** and **Sampling Tracker** use the same muted pill as **All orders** / **Complete orders** (no green / orange, not apart).
3. **List tabs (common, below the switch):** Printing-style pill **All orders** | **Complete orders**. Each tracker keeps its own list tab. Production Complete = `is_complete` production job sheets. Sampling Complete = `is_complete` **or** status **Dispatched Successfully**. Lists never mix kinds.
4. **Production Tracker:** existing `LinkedOrdersTabPanel` (job sheets, filters, Create Job sheet on All, status). Complete hides Create Job sheet. **Delivery required on** calendar is today or later (past days disabled).
5. **Sampling Tracker:** same table. Only `sample_job_sheet` rows. All = open samples. Complete = closed samples. Picking **Dispatched Successfully** or admin **Mark as complete** (View Sample Order) moves the row to Complete, forces status **Dispatched Successfully**, and locks Status (badge only). **From / To / Clear** filter `order_date`. **Create Sample Jobsheet** sits far right on All, yellow (`variant="yellow"`). Hidden on Complete. IDs SA-####, no Total quantity, status Pattern Making. Pay block is only **Sampling required on** (optional, today or later), Mode of payment (Cash, UPI, Bank transfer, NEFT, Card, payment pending), Total amount, Payment proof. No advance / full paid / city / transport / approval fields. List words: View Sample Order, Sample Order, Order date, **Due In**. No count, Qty, or Handover. Sampling status pipeline.
6. **Sample SLA:** if **Sampling required on** (`orders.due_date`) is filled, deadline is end of that local day. If blank, deadline is save time (`orders.created_at`) plus the admin SLA from **SLA settings** (default 2 days). Admin-only Settings button on Sampling Tracker writes `sample_job_sheet_settings` (days, extra hours, warn/urgent hours). Create Sample Jobsheet does not require the date; Production job sheet still requires **Delivery required on**. **Due In** column sits after Order date on Sampling **All orders** only. Sampling **Complete orders** has no Due In column. Same clock in View Sample Order while the job is still open. While open and before deadline: live `HH:MM Hrs Left` (Badge: plenty = secondary, under warn hours = default, under urgent hours = destructive). Open and past deadline (status not Dispatched Successfully): **SLA Breached** in red, timer removed (list Badge, view Alert). Closed / Dispatched Successfully: view hides Due In. Fallback start = `order_date` midnight if `created_at` missing and no due date. Uses the browser clock. No SLA on Production Tracker.
7. **Mark as complete:** admin on View order. Sample job → Sampling Complete + Dispatched Successfully. Production job sheet → Production Complete. Printing jobs still go to Printing Complete. **The list tab does not switch** — stay on All orders (or whatever list was open). The completed row leaves All because `is_complete` is true.
8. **Exit:** switch sidebar tab.

### Printing orders — product received

1. **Trigger:** Printing orders list, or Print Queue, **Product status** column. View order also shows the same state and the proof link.
2. **Not received:** Amber exclamation. Tooltip: product not yet reached printing.
3. **Mark received:** Dialog lists the order number, customer, product, and a color box for each order color (the hex code is not shown). Then each size. A short size is flagged **Short**. An extra size is flagged **Extra**. **Color matches the job** is checked when the color is right; otherwise history says **Color issue**. **Product mismatch** is checked only when the product itself is wrong. **No picklist — rejected by printing** marks an order the printing team rejects because it arrived without a picklist. A remark is still required unless everything matches, and the remark is stored as the person wrote it. When the result is not a full match and this tab is on staging, **Informed to inventory** sits above the mark button. Checking it stores that fact. Leaving it unchecked stores nothing about inventory. The box is hidden while the tab is on production, because that database does not have the column yet.
4. **Share:** **Share** sits beside the save button. It draws a PNG of the order number, customer, coordinator, the short and extra lines, and the remark. The red heading is **Shortage** when only short sizes are present, **Extra** when only extra sizes are present, and **Shortage and extra** when both are present. On a phone it opens the share sheet so the person can pick WhatsApp or another app. It does not download the file into Safari’s preview. If the phone will not show the sheet, the image opens in a new tab with a Share button and a Back button. Back closes that tab and returns to the order. Nothing is written to the order until the save button is used.
5. **Proof:** File goes to storage bucket `product-receipts`. A later save can keep the existing proof.
6. **Attention:** A short size or an unconfirmed color paints the row red. Extra pieces on a size, with the color confirmed, paints the row yellow. A full match leaves the row untinted and shows a green check. The list headings are **Product status** and **Order status**.
7. **Creator alert:** A short size, an extra size, or an unconfirmed color inserts `order_status_notifications` for `orders.created_by`. `note` includes the size lines, the color result, and the remark. The person who saved it is skipped. Saving the same sizes, color, and remark again does not send another alert.
8. **Who can save:** Admin, or a viewer who can edit status or the received-at-printing time. Cancelled rows and the Cancelled tab stay read-only. The database trigger rejects a viewer who has neither permission.
9. **History:** The row is a short list, one fact per line: each size as `M: 8 out of 12 — short 4` or `— extra 1`, then `Color issue` or `Color matches`, then `Product mismatch` only when that box is checked, then `No picklist — rejected by printing` when that option is used, then `Remark:` with the typed note, then `Informed to inventory` only when that box was checked. The row time is the date and time stamp. The share image uses the same “out of” wording and the same inventory line.
10. **Failure:** A blank size, a fractional size, a missing remark when something does not match, or a missing proof stays in the dialog. These columns are on staging and production.

### Printing orders — list load and Jobs processed

1. **Trigger:** Sign-in loads orders. The same load runs again on refresh and realtime.
2. **Fetch:** `orders` is read in pages of 1000 (`created_at` desc, then `id`), until a short page. One request stops at 1000 and drops older rows.
3. **Complete orders count:** **Jobs processed** is how many loaded rows are `is_complete`, not cancelled, not on hold, and not a job sheet or sample job sheet. Search, coordinator, and From/To (`order_date`) shrink that number. It is not the page size and not total qty.
4. **Sent to Dispatch:** those jobs count as processed after the 10-minute auto-complete sets `is_complete`.

### Printing orders — status edit and Sent to Dispatch auto-complete

1. **Trigger:** Printing Orders → **All orders** Status column, or View order Status.
2. **Who can edit:** Admin always. Viewer needs `can_edit_status` (default on). Status stays editable even if they opened the job from a tab they cannot otherwise edit. Complete orders list is badge-only.
3. **UI:** `OrderListStatusCell` (Select). Current status is injected if it is missing from the option list so Radix Select does not break.
4. **Sent to Dispatch → Complete:** status `sent_to_dispatch` stamps `orders.status_sent_to_dispatch_at`. Existing poll/cron RPC `promote_stale_new_orders_to_pending` sets `is_complete = true` 10 minutes later. Job then appears on **Complete orders**. Client poll is every 30s while signed in; pg_cron every 10 min.
5. **Failure:** Viewer cannot set `is_complete` from the app (trigger). Auto-complete uses a transaction GUC so the RPC write is allowed. Console `Auto status promote failed` if the RPC errors.
6. **Automatic history:** that same RPC sets `app.activity_by_system`. `log_order_activity` then stores actor **System**. The history line reads **Updated by system**. A manual status change still stores the signed-in name. Older rows written before this fix keep the name they already have.
7. **Quantity history:** an admin qty save writes **Quantity increased by N** or **Quantity decreased by N**, then the old total and the new total. If sizes moved in the same save, the same line adds **Sizes:** with each size, old qty, new qty, and the change, for example `M 30 → 32 (+2)`. A size-only save uses that same size line. Older history rows stay as `Quantity updated: 62 → 64`.

### Printing orders — phone layout

1. **Trigger:** A signed-in person opens Printing Orders on a screen narrower than 768px.
2. **What they see:** One app bar (Scott logo, Printing Orders, the environment pill for an admin, and the notification bell) and four counts in a single row from the loaded printing orders in the current date range: total, pending (`status = pending` and not complete), ready to dispatch (`ready` or `sent_to_dispatch`), and completed (`is_complete`). Below 768px the phone window scrolls, so Home and this list move together. The bottom bar stays fixed. At 768px and wider the page scrolls inside the window.
3. **List:** Each order is a card: order number, customer, product, product-status dot, order-status badge, coordinator, delivery date, quantity, and sizes when the order has them. The desktop table is not rendered at this width.
4. **Search:** The same search as the desktop list. It matches order number, customer, and coordinator on the loaded rows.
5. **Tabs:** All Orders, Complete, Cancelled, On Hold, Pending, and Print Queue when that person can open the print queue. Pending keeps the desktop tab on All Orders and only filters the cards to `status = pending`.
6. **Filter sheet:** Date range, order status, product status, and coordinator. Date, search, and coordinator are the same state the desktop list uses, so widening the window keeps those filters.
7. **Open a card:** The existing order screen, full screen on a phone. Edit, save, designs, mockups, billing, and remarks stay on that screen and follow the same field permissions.
8. **Actions:** The three-dot menu opens a bottom sheet: view, edit, change status, request change, history, mockup/files, repeat, and cancel. Each item calls the existing handler. Hidden when that person cannot do it, or when the row is still saving.
9. **Change status:** Bottom sheet. Pending, On Hold, In Production, Ready to Dispatch, Completed (admin only), Cancelled. Confirm update asks again, then saves. On hold and cancel open the existing reason dialogs. Other statuses use `persistOrderStatus`. An optional remark writes `orders.remarks` when that person may edit remarks. The card updates from the same order list refresh.
10. **Bottom bar:** Home, Orders, Create, Inventory, More. Create opens the existing create-order form and is enabled only when that person may create printing orders. More lists the other tabs they can already open.
11. **Desktop:** At 768px and wider the table, tabs, and toolbar are the ones that were already there. The bottom bar is hidden.

### Printing orders — request a change

1. **Trigger:** Printing orders row → **Request change**. Hidden while the row is still saving, and hidden on a cancelled order.
2. **Who can ask:** Any signed-in person who can open the printing list. They edit each size (`M: 8 → 12`), and can also change delivery date, product name, or remarks, plus a note. The new total is shown and recorded when the sizes add up differently. An order with no sizes uses one qty field. Coordinator and order status are not on this form. At least one field must differ.
3. **Save:** `submit_order_change_request` stores one pending row in `order_change_requests` and writes order history: **Change requested**, one line per field (`Qty: 38 → 40`), then **Note:**. A second request is blocked while one is waiting.
4. **Who can decide:** Admin always. A viewer only after admin turns on **Accept or deny order changes** in Edit user access. That person cannot accept or deny their own request.
5. **Accept:** The order is updated only if those fields still match the values in the request. History gets **Change accepted** plus the same lines. The normal field history (qty, status, and so on) is also written.
6. **Deny:** A review note is required. The order stays as it is. History gets **Change denied**, the requested lines, and the review note.
7. **Queue:** Reviewers see **Change requests** above the printing list. Accept and deny are there too.
8. **Failure:** A missing note, an unchanged form, a drifted order, or a missing review right stays in the dialog. The order is not half-updated.

### Printing orders — order history from the list

1. **Trigger:** Printing orders row → **View order history**. Shown on All orders, On hold, Complete orders, and Cancelled orders. Hidden while that row is still saving.
2. **Open:** Same `openOrderHistory` path as the **Order history** button inside View order. Loads `order_activity_log` for that order, newest first, and skips `mockups_uploaded`.
3. **What it shows:** Status changes, quantity changes, and product receipt lines (each size, color, product mismatch, no picklist, remark) with the time and who recorded it.
4. **Close:** Click the backdrop or the close control. The list stays on the same tab. Opening history does not open View order.
5. **Failure:** A missing activity table or a read error stays in the history dialog. An order with no rows shows the empty history state.

### Printing orders — cancel

1. **Trigger:** Printing **All orders** row, **On hold** row, or View order footer → **Cancel order**. Same people who can edit status (admin, or viewer with `can_edit_status`). Hidden on job sheets, sample job sheets, complete jobs, and jobs already cancelled. A job on hold can be cancelled from the **On hold** tab.
2. **Reason:** Dialog textarea. Empty reason is blocked in the dialog and by `orders_cancellation_reason_check`.
3. **Save:** `status = cancelled`, `cancellation_reason`, `cancelled_at`, `cancelled_by`. Hold columns are cleared so the job leaves **On hold**. Status is not in the normal status dropdown, so cancel cannot skip the reason.
4. **Lists:** **Cancelled orders** shows `status = cancelled`. **All orders**, **On hold**, and **Complete orders** hide those rows. The list switches to Cancelled orders after a successful cancel.
5. **History:** message `Order cancelled. Reason: …` and **By {name}** of the person who cancelled.
6. **Failure:** DB error stays in an alert and the dialog stays open. Production does not have these columns until a production release.

### Printing orders — on hold

1. **Trigger:** Status select on a printing order (list or View order) → **On hold**.
2. **Reason:** Dialog textarea. Empty reason does not save. The database check `orders_on_hold_reason_check` requires a non-empty `on_hold_reason` while status is `on_hold`.
3. **Save:** `status = on_hold`, `on_hold_reason`, `on_hold_at`, `on_hold_by`. The list switches to **On hold**.
4. **Lists:** **On hold** shows those jobs and an **On hold reason** column. **All orders**, **Complete orders**, and the print queue hide them. Moving the status off hold clears the reason columns. History keeps `Put on hold. Reason: …` and **By** the person who held it.
5. **Who sees it:** Anyone who can open Printing orders. Changing status still needs status edit permission.
6. **Creator alert:** Trigger `notify_order_status_change` writes `order_status_notifications` for `orders.created_by` (not the person who clicked Put on hold). The row `note` is the reason. Bell, toast, and the notification list say **Order on hold** and **Reason:**. A tone plays when status tones are on. If the creator is also the coordinator, they still get that one alert. No `created_by` means no creator alert.
7. **Failure:** DB error stays in an alert and the dialog stays open. The status select stays on the previous status if the dialog is closed. Production does not have these columns until a production release.

### Printing Utilization date filter

1. **Trigger:** Printing orders → **Printing Utilization**.
2. **Filter:** **From** and **To** compare the entry's local calendar date (`created_at`). Blank From means no start. Blank To means no end. **Clear** removes both. Totals and the table use the filtered rows.
3. **Export:** Admin **Export** writes only the filtered rows to Excel. The file name includes the dates when a filter is set.
4. **Failure:** A range with no rows shows "No utilization entries in this date range." Export stays disabled.

### Printing Utilization make entry

1. **Trigger:** Printing orders → **Printing Utilization** → **Make entry**. Needs the printing department edit permission or admin.
2. **Fields:** **Printing mtrs** (greater than 0) and **Number of pcs fused** (whole number greater than 0). Both start empty each time the dialog opens.
3. **Swap check:** If printing mtrs is larger than pcs fused, the dialog shows a red notice naming both numbers and the button reads **Save anyway**. Editing either number clears the notice. Real entries run about 1–80 pcs per metre, so metres above pcs usually means the two numbers were typed into each other's boxes.
4. **Save:** Insert into `printing_utilization_entries` with `created_by` = the signed-in user. Saved rows cannot be edited, and no code path deletes them.
5. **Failure:** A database error stays in the dialog. The list reloads through realtime after a save.

### Print cost calculator (DTF cost)

1. **Trigger:** Printing orders tab → **Print cost calculator**, with **Inventory** and **Printing Utilization** on the same row (people who can open Print Queue). Inventory opens the printing-department stock view. Printing Utilization opens the utilization sheet. **Print Queue** still opens the queue list. The old Queue / Inventory / Printing Utilization pill under the queue is hidden while those buttons are on the row.
2. **Entry:** `PrintCalculatorModal`. Drop or click to upload **one or many** PNG/JPG/WebP prints. **Add more prints** appends another batch. The dialog body scrolls; the total bar stays put.
3. **Quantity:** One number at the top. It multiplies **every** print and picks the slab: 1–10 → **0–10**, 11–200 → **10–200**, 201–1000 and above → **200–1000**. Toggle **Internal team** or **Customer**. The quote does not list the three rates or the slab rules. Admin opens **Pricing settings** to see and edit them.
4. **Size:** Width and height in inches. Empty size is guessed at **150 DPI**. **Remove background** crops to opaque pixels and replaces inches from that PNG.
5. **Formula:** billed area = `(width + 1) × (height + 1)` square inches. **Single pc** = billed square inches × slab rate. **Line cost** = single pc × the shared quantity. Paise rounded on the single pc, then on the line, then summed.
6. **Footer:** print count, the shared quantity, billed square inches, list name, total ₹. **Copy quote** writes the same breakdown. Closing the modal drops the artworks and resets quantity to 1 (not saved on the order).
7. **Admin:** **Pricing settings** edits all six rates (two lists × three slabs) and **Save pricing** writes `print_calculator_settings` (admin RLS). Totals keep the last saved rates until save succeeds.
8. **Failure:** any rate ≤ 0 blocked on save; missing tier falls back to legacy `rate_per_sq_in`; quantity blank or below 1 makes every line ₹0; background removal errors show an alert (network / ~40MB model download). Clipboard denied → short footer note. If the print card is cut off, scroll the middle of the dialog (the total bar does not scroll away).

## Home tab

### Admin home

1. **Trigger:** Admin opens **Home**.
2. **Display:** **Order counts by status** grid (pipeline overview), **Goals & Tasks** widget, printing coordinator report, other admin widgets.
3. **Refresh:** Status counts update live via `orders-live` Realtime; manual refresh button still available.

### Normal user home

1. **Trigger:** Viewer opens **Home**.
2. **Display:** **Goals & Tasks** widget only (no order status count grid, no admin reports).
3. **Live sync:** Goals widget refetches on `user_annual_goals` / `user_goal_tasks` changes.
4. **Exit:** Links to **Goals & Tasks** tab for full panel.

## Dashboard live sync (all tabs)

1. **Trigger:** Any user INSERT/UPDATE/DELETE on a published table while another user has the app open.
2. **Database:** Row change replicated through Supabase Realtime (`postgres_changes`).
3. **Client:** Matching panel channel fires → debounced silent refetch (no full-page reload).
4. **Coverage:** Orders, printing queue, billing, dispatch inward/outward, inventory, goals, contact book, shared links, dealer report, printing dept inventory/utilization, masters, team directory, admin user permissions.
5. **Failure:** If Realtime disconnected, orders still poll every 120s; reopen tab or use panel Refresh where shown.

## Sidebar tab activity markers

1. **Trigger:** Realtime `postgres_changes` on a table mapped to a sidebar tab (e.g. `orders` → **Printing Orders** only, not Home).
2. **Routing:** `orders` use `order_kind` — printing/sticker/sampling → Printing Orders; `job_sheet` / `sample_job_sheet` → Production tracker; `regular_stock` → Ready Stock Order. Goals tables → Goals & Tasks only.
3. **UI:** Small primary dot on the tab label (right side), same area as Chat unread count.
4. **Clear:** User opens that tab → dot removed.
5. **Skip:** No dot on the tab you are currently viewing (you already see live data there).
6. **Chat:** Still uses numeric badge for unread messages, not the activity dot.

## Daily ops briefing (Home Today)

1. **Trigger:** signed-in user opens **Home**. `OpsBriefingPanel` loads `rpt_ops_my_open_jobs`, `rpt_ops_my_production`, `rpt_ops_my_pending_pay` (each row `created_by = auth.uid()`; admin pending pay also includes owned AR).
2. **Make task:** button calls RPC `ops_create_followup_task`. Inserts `user_goal_tasks` (self-assigned, deadline today IST, P1) and `ops_followup_task_link`. If an open task already exists for that source, returns it. Completed links can be replaced.
3. **Morning nag:** `pg_cron` `ops-daily-briefing` at 03:30 UTC (09:00 IST) runs `ops_insert_daily_briefings`. One `ops_briefing_notifications` row per active profile with a non-empty queue, unique per user × date. Does **not** auto-insert tasks.
4. **Notifications:** kind `ops_briefing` under Tasks. Click **Open Today** → Home.
5. **Ask AI:** Home **Ask AI** Sheet. Large Textarea for Wispr Flow. Edge `ops-ai-chat` (user JWT). Tool `create_followup_task` only. No Anthropic key → “Briefing works. Chat off until API key.” Claude Max is not used.
6. **Failure:** missing views → empty lists. Duplicate Make task → same open task. AI cannot insert `orders` or invoices.
7. **Exit:** Tasks show on Goals & Tasks. User still creates printing job sheets by hand.

## Notifications

Unified bell + **Notifications** sidebar tab. `fetchUserNotifications()` merges assignment, enquiry, inward, printing inventory, goal tasks, order status, and ops briefing, sorted by `created_at`.

**Tab UI (`NotificationsPanel`):** shadcn chips All / Orders / Tasks / Inventory / Mentions + time Select (All time / Today / Last 7 days / Last 30 days). Counts follow the time range. Mentions = `inward` tags (no mention table). Unread tint uses the seen timestamp from before this visit (bell still clears the badge). **View Order / Task / Inventory / Inward** and more-menu **Open** call `handleOpenDashboardNotification`. Order IDs in the body are link buttons. Empty = shadcn `Empty`. Loading = `Skeleton`.

| Kind | Trigger | Recipient | Open action |
|------|---------|-----------|-------------|
| `assignment` | Order saved with coordinator name | Matched profile | Open order |
| `order_status` | `orders.status` updated | Coordinator + `created_by` (not actor) | Open order |
| `goal_task` | `createGoalTask()` | Assignee (not self) | Goals & Tasks tab |
| `ops_briefing` | Morning cron `ops_insert_daily_briefings` | User with a non-empty Today queue | Home Today |
| `inward` | User tagged on inward entry | Tagged user | Inward entry |
| `printing_inventory` | Stock below threshold | Subscribed users | Printing inventory |

**Realtime:** `subscribeUserNotifications()` + dedicated toast channels in `App.jsx` for each table.

## Repeat order templates

1. **Trigger:** Printing Orders → Repeat order (admin or viewer who can create orders).
2. **Fetch:** `order_templates` SELECT for any authenticated user. Admin-created rows now show for staff.
3. **Use:** fills the create-order form. Does not change write rules.
4. **Save / edit / delete:** insert `user_id = auth.uid()`. Update/delete only owner or admin. Other users see **Use** only.
5. **Failure:** empty list used to mean “no templates” when RLS hid admin rows.
6. **Exit:** close the picker; new order is still unsaved until the user submits.

## Printing order create — product SKU → colors

1. **Trigger:** User opens Create order and picks a product from inventory (`PrintingOrderProductField`).
2. **Selection:** Picker stores inventory SKU by `_uuid` (not product name alone — many SKUs share one name).
3. **Color sync:** `colorsFromInventoryProduct()` resolves hex in order: SKU `color` field → SKU code segment (e.g. `BL` → black) → combined label → non-placeholder `hex_color`.
4. **UI:** `orderForm.colors` updates automatically; Colors trigger shows swatch via `swatchBackgroundForColor()`.
5. **Edge cases:** Custom product name clears inventory link; user can still edit colors manually in Mac-style picker without overwrite until another SKU is picked.

### Profile settings (sidebar footer)

1. **Trigger:** User clicks **name/avatar** in sidebar footer → **Profile settings** dialog (`UserProfileSettingsDialog`).
2. **Profile photo:** Grid of 50 preset characters or **Upload photo** → **Save photo** → `profiles.avatar_path` (`preset:avatar-XX` or storage path).
3. **Notification tone:** MP3 upload (max 2 MB) → `profiles.notification_tone_path`; **Preview** / **Use default** below avatar section in same dialog.
4. **Admin create/edit user:** Avatar picker also on **Create user** and **Edit user access** modals.
5. **Notifications tab:** Alert list with category/time filters — no profile/tone cards.

### Custom notification tone (MP3)

1. **Trigger:** Sidebar **Profile settings** dialog → **Notification tone** section (not Notifications tab).
2. **Upload:** MP3 up to 2 MB → `uploadProfileNotificationTone()` → `notification-tones` bucket → `profiles.notification_tone_path`.
3. **Playback:** `notificationTonePlayer.js` uses custom public URL for all alert sounds when set; otherwise built-in `sounds/tone-01.mp3` (and Tone-02/03 for order status variants).
4. **Preview / reset:** **Preview** plays current tone; **Use default** clears path and deletes storage file.
5. **Requirement:** `status_tones_enabled` must be true (admin user-mgmt toggle) or no sound plays.

### Task assigned notification

1. **Trigger:** Any user clicks **Assign task** and picks another user.
2. **Services:** `createGoalTask()` → insert `user_goal_tasks` → `insertGoalTaskNotification()`.
3. **Display:** Bell badge, toast, Notifications list — title + goal + deadline.
4. **Exit:** Click notification → **Goals & Tasks** tab.

### Order status notification

1. **Trigger:** Order status changed (list inline edit, View order, or API update).
2. **Database:** Trigger `notify_order_status_change()` inserts rows for coordinator (name match) and order creator. On hold also stores the reason in `note` and still alerts the creator when they are the coordinator.
3. **Realtime:** `orders` table on `supabase_realtime` — all clients refetch on `postgres_changes` (channel `orders-live`).
4. **Display:** Toast shows `previous → new` with human-readable labels via `formatOrderStatusCode()`. On hold toast title is **Order on hold** and the body includes the reason.
5. **Exit:** Click notification → open that order.

### View order — mockups & designs

1. **Trigger:** User opens **View order** → **Designs** / **Mockups** section.
2. **Hydration:** `openViewOrder()` always fetches `ORDERS_FULL_SELECT` (includes `approved_design_url`, approved images, payment proof).
3. **Live refresh:** List refetch uses lightweight columns; `mergeOrderDetailAssets()` keeps mockup URLs on the open order so thumbnails do not vanish during realtime sync or after approved-image upload patches.
4. **Preview:** Click thumbnail or customer-asset **View** → `openPreview()` → `ImagePreviewModal` overlay **inside** the View order Dialog (not a body portal).
5. **Exit preview:** **Close** or Esc. View order stays open. Closing View order also clears preview.

### View order — customer assets

1. **Trigger:** View order panel open for a job with rows in `order_customer_assets`.
2. **Services:** `fetchOrderCustomerAssetsWithUrls()` — DB rows + `createSignedUrl` for view/download (authenticated storage).
3. **Realtime:** While panel open, subscribe to `order_customer_assets` filtered by `order_id` → reload list on insert/delete.
4. **UI:** **View** (images inline preview; PDF in new tab); **Download** (signed URL with filename).
5. **Retention:** Files auto-purged after 48 hours (`purge_expired_order_customer_assets` cron).
6. **Failure:** Expired/missing object → buttons show **Unavailable**; check storage path and cron.

## Team chat

WhatsApp-style inbox: sidebar conversation list + thread view. Data layer: `src/teamChatService.js`. UI: `TeamChatPanel.jsx` + `src/components/chat/*`.

### Inbox tabs (Chats / Groups / Channels)

1. **Trigger:** User opens **Chat**. Default tab is **Chats**.
2. **Entry:** Bottom of the left inbox is a shadcn `TabsList` with three equal names: **Chats**, **Groups**, **Channels**. A Badge shows unopened text-message count beside a tab when &gt; 0. List heading stays at the top of that tab.
3. **Chats:** Search glass left of **New chat**. Same conversation rows as before (avatar, name, time, preview, unread). List is `kind=direct` only. Thread on this tab is DMs only.
4. **Groups:** Search glass left of **New group**. Same row format. List is `kind=group` only (including **General**). New group lands here. Thread on this tab is groups only.
4a. **Inbox search:** Click the glass. Type letters. Chats lists team names (starts-with first, then contains). Click a name → open that DM if it exists, else the compose screen. Groups lists group titles the same way. Click a title → open that group. Empty query shows everyone / every group you can see. Send from that thread pins it: the message goes to that person and the page stays on that person. Inbox reload cannot switch to the previous chat. Click another inbox row to leave.
5. **Channels:** Same row format (`kind=channel`). **New Channel** shows only for `profiles.role = admin`. Everyone on the dashboard is a member. Admins post with the same composer as Chats/Groups. Non-admins see no composer; they may react (emoji + count), copy, and forward.
6. **Switch tabs:** Only the name list and action swap. Inbox width and thread pane stay.
7. **Edge:** Inactive `TabsContent` must not use always-on `flex` (it fights Radix `hidden` and leaves a blank hole at the top). Phone (`max-sm`) still hides the list until Back. From `sm` up, inbox and thread stay side by side so Groups never vanish on open.
8. **Tab pick:** Opening **Groups** selects the current group, or the first group if the open thread is a DM. Same for Channels. Chats stay on a DM. If a conversation id is already chosen (search or first send) and that row is not in the list yet, Chats do not fall back to the first DM. A refresh does not jump Groups over to a DM.

### Open chat / General group

1. **Trigger:** User opens **Chat** tab.
2. **Services:** `fetchMyConversations()` — memberships + last message preview.
3. **Default:** First direct chat if one exists. **General** lives on the **Groups** tab only.
4. **Exit:** Select conversation → load messages via `fetchConversationMessages()`.

### Direct message (any user → any user)

1. **Trigger:** **New chat** or inbox search → pick team member (compose screen opens — no DB conversation yet).
2. **First send:** RPC `get_or_create_direct_conversation(other_user_id)` then insert message — only then both users see the chat in inbox. The panel pins that conversation id before inbox reload. If the list has not caught up, it keeps a local stub so the thread does not jump to another DM.
3. **Empty DMs:** Direct conversations with zero messages are hidden from both inboxes (no ghost chats). An open first-send thread is the exception until the message exists.
4. **Send:** `sendChatMessage()` with `conversation_id`; marks read for sender.
5. **Bubble wrap:** Thread body uses `whitespace-pre-wrap` plus `overflow-wrap: anywhere`. Long text and URLs wrap **inside** the bubble on new lines (`break-all` / `word-break` on the link). Full string stays visible — no clip, no overlap onto other rows. Same on Groups. `http`/`https` is a clickable link (new tab). Clicking the link does not toggle select. The link Button overrides shadcn `whitespace-nowrap` so a long URL can wrap.
6. **Pane size:** Chat tab is full-bleed (`FULL_BLEED_TABS`). The card fills the dashboard content area (`h-full`, overflow hidden). Inbox stays on screen from `sm` up; thread is a normal `overflow-y-auto` box (not Radix table scroll). Phone (`max-sm`): list or thread, not both. Long messages wrap inside the bubble. History stays visible; open thread scrolls to the newest.
7. **History load:** `fetchConversationMessages` takes the newest 200 (`created_at` desc) then reverses to oldest-first.
8. **RLS:** Only conversation members see messages (`jwt_user_in_conversation`).

### Create channel (admin)

1. **Trigger:** Admin on Channels tab → **New Channel** → name only.
2. **Services:** RPC `create_channel_conversation(title)` — requires `jwt_user_is_admin()`. Inserts `kind=channel` and adds every `profiles` row as a member.
3. **New users:** Trigger `team_chat_profile_join_channels` adds a new profile to all existing channels.
4. **Post:** Insert policy `jwt_user_can_post_in_conversation` — channel posts require admin. Non-admin insert is rejected.
5. **Viewer actions:** React / copy / forward only. No reply, pin, delete, or composer.
6. **Admin actions:** Full composer (text, emoji, GIF, file, voice, paste) plus reply, react, pin, copy, forward, delete (any post).
7. **Reactions:** Chips show each emoji and how many people used it.
8. **Wrap:** Channel body uses the same multi-line wrap as Chats/Groups.
9. **Exit:** Channel appears on the Channels tab for everyone after refresh/realtime.

### Create group

1. **Trigger:** Groups tab → **New group** → name + member checkboxes.
2. **Services:** RPC `create_group_conversation(title, member_ids[])` — creator is **group admin**. Others start as member.
3. **Exit:** Group appears on the **Groups** tab only; all members can read/write. Panel switches to Groups.

### Group / Chat header details

1. **Trigger:** Open a Chat or Group thread. Click anywhere on the **name line** (name stays normal text, not a button). Channels do not open this.
2. **Chat:** Sheet shows the other person's photo and both people. No add/remove.
3. **Group:** Sheet lists every member. Group admin can Change photo, **Add people**, **Make admin**, **Remove**.
4. **Services:** same group admin RPCs as before. Photo goes to `team-chat-group-avatars/{conversation_id}/…`.
5. **Guards:** Cannot remove yourself. Cannot remove the last admin. Members see the list only.

### Shared media (Chat and Groups)

1. **Trigger:** **Media** on the right of the name line.
2. **Tabs:** **Photos/Videos** (images, GIFs, video files), **Documents** (PDF, Excel, voice notes, other files), **Links** (http/https in message text).
3. **Services:** `fetchConversationSharedMedia` — non-deleted messages with an attachment, GIF, or `http` in the body.
4. **Exit:** Open a file/link in a new tab. Empty tab says none yet. The same `http`/`https` strings are also clickable inside the message bubble.

### Chat presence (Online / Away / Offline)

1. **Trigger:** Signed-in user has the dashboard open. `usePublishDashboardPresence` in `App.jsx` heartbeats every 25s.
2. **Online:** Browser tab is visible and focused. RPC `set_my_dashboard_presence('online')`. List avatar = green dot. Open DM subtitle = **Online**.
3. **Leave dashboard tab:** Stay **Online** for 5 minutes (`last_seen_at` does not move). Then **Away** (yellow + Away). Switching Inventory/Chat inside the dashboard stays Online.
4. **Offline:** No presence row (never opened the dashboard), or `last_seen_at` older than 2 hours. List = red dot. Open DM = **Offline**.
5. **Same source:** List and thread both read `presenceFromRow` so they cannot disagree.
6. **Realtime:** `hr_user_presence` postgres changes refresh the map. A 15s tick flips Online → Away at 5 minutes.

### Delivery ticks (Chats and Groups only)

1. **Trigger:** You send any message (text, photo, GIF, voice). Ticks sit on **your** bubble only. Channels have no ticks.
2. **Seen:** Other member opened that thread (`last_read_at` ≥ that message `created_at`). Online / Away does **not** change ticks.
3. **Chats:** Peer has not opened and is **Online** (dashboard active) → **2 grey**. Peer has not opened and is Away/Offline → **1 grey**. Peer opened → **2 blue**.
4. **Groups:** Nobody opened → **1 grey**. At least one other member opened, but not all → **2 grey**. Every other member opened → **2 blue**.
5. **Read wins:** After all others have seen it, ticks stay blue even if they later go offline.
6. **Realtime:** Member `UPDATE` patches `member_reads` immediately. Open Chat/Group also polls reads every 4s. Staging table uses `REPLICA IDENTITY FULL` so RLS realtime can send peer `last_read_at`.
7. **Open = seen:** While a Chat/Group/Channel thread is open, the viewer heartbeats `mark_conversation_read` every 4s so new text/photo/GIF/file/voice is marked seen without closing and reopening.
8. **All types:** Ticks sit on every own Chat/Group send (text, photo, document, GIF, emoji, voice). Bubble is a `div` so nested download links do not drop the ticks.

### Group viewers list

1. **Trigger:** Sender selects **one** of their group messages. Info icon appears on the action bar.
2. **Dialog:** **Seen** = members whose `last_read_at` covers that post. **Not seen** = the rest. Sender is not listed.
3. **Edge:** Only the author sees Info. Multi-select hides it. DMs and channels have no viewers list.

### Select message actions (Chats and Groups)

1. **Trigger:** Click anywhere on that message’s full horizontal row (empty strip, avatar, name, or bubble). Your messages or others. Deleted rows stay unselectable. Links / download / react / order chips use `stopPropagation` so they do not toggle select.
2. **Selected look:** That row (not the bubble) gets a full-width light sky-blue bar (`bg-sky-100`). One or many selected rows all show it. Bubble color stays the same.
3. **One selected:** Header shows icon-only Reply, React, Pin, Copy, Forward, Clear. Group sender also gets Info (viewers). Delete only if that message is yours.
4. **Several selected:** Header shows icon-only Copy, Forward, Clear. Delete only if every selected message is yours. Mix of own + others, or only others → no Delete.
5. **Reply:** Composer quotes that message; send stores `reply_to_message_id`.
6. **React:** Emoji picker; RPC `set_team_chat_message_reaction` (one emoji per user; same emoji again removes it).
7. **Pin:** RPC `toggle_team_chat_message_pin` for conversation members.
8. **Delete:** Icon hidden unless every selected row is yours (Chats/Groups). Channel admin still sees Delete for any selected posts. RPC `soft_delete_team_chat_messages` only sets `deleted_at` on own rows.
9. **Forward:** Dialog pick another conversation; copies body/attachment/GIF with `forwarded_from_message_id`.
10. **Copy:** Writes selected bodies to the clipboard (full text). Empty body uses GIF / Voice note / Photo / file name. Several messages join with a blank line. Browser must allow clipboard write.
11. **Edge:** Deleted bubbles are not selectable. Switching chat or tab clears selection.

### Send GIF / attachment

1. **GIF:** **GIF** button → **Quick GIFs** presets, or **Search** tab (Giphy search + trending). The public Giphy client key is bundled in `giphyGifApi.js` and `netlify.toml`, so Search works on local, staging, and production with the same key. **Enter** sends message; **Shift+Enter** new line.
2. **File:** Paperclip → image, video, audio, PDF, Word, Excel, PowerPoint, CSV, zip, txt. No app size cap. Upload to `team-chat-files` (staging bucket limit 10 GB). Browser or project Storage settings can still fail a huge upload.
2a. **Download:** Arrow icon beside the attachment or GIF (not beside typed `http` links). Fetches the file and opens the system save dialog. Same icon on Media photos/docs.
3. **Voice note:** Mic in the composer action row (after paperclip) on Chats and Groups. Browser `getUserMedia` + `MediaRecorder`. Stop button appears only while recording (same slot). After stop, preview + Send uploads audio (webm/mp4/ogg) as an attachment. Cap 5 minutes. Mic deny or empty clip shows an error. Voice-only does not increment the text unread badge. The bubble is a full native player (play + seek). No `Voice note.webm` label. Download arrow sits under the player so it does not crush the control.
4. **Composer layout:** Full-width box on top (1 line, grows to ~5, then scrolls). Under it: emoji, GIF, paperclip, mic, paste left; Send right. **Enter** still sends; **Shift+Enter** new line. After Send, the thread stays on screen (refresh does not swap in “Loading messages…”). Cursor returns to the box so the next line can be typed without a click. The bubble appears at once (optimistic). Inbox reload runs in the background so the tab does not wait ~1s.
5. **Paste:** Paste icon reads the clipboard and inserts at the cursor. Deny clipboard → error; **Ctrl+V** still works in the box.
6. **Constraint:** Message needs body, attachment, or GIF (empty text-only blocked).

### Realtime

`TeamChatPanel` subscribes to `team_chat_messages`, `team_chat_conversations`, `team_chat_message_reactions`, and **all** `team_chat_conversation_members` postgres changes (not only the current user); refreshes inbox + active thread so peer `last_read_at` updates ticks.

**Unread:** Opening a thread calls `mark_conversation_read` — row and inbox-tab badges clear for that conversation. Count is unopened text messages only. Sidebar **Chat** tab sums the same counts.

**Sound + toast:** Every incoming Chat / Group / Channel message (not your own) plays `public/sounds/chat-message.mp3` and shows a bottom-right card: **name**, then the message (or Photo / GIF / Voice note). Card stays 45 seconds or until X. Sound plays even if another browser tab is focused, as long as Scott Dashboard is still open and the browser already primed audio after a click. Status mute does not block this chat sound.

### Admin views all user goals and tasks

1. **Trigger:** Admin → **Admin Panel** → **Roles & goals** tab (or Goals & Tasks → **All team tasks**).
2. **Cards:** Each user shows name, job role, goal count, progress %, open tasks.
3. **Detail:** Click card → goals with progress bars, tasks assigned to them, tasks they assigned to others, remarks.
4. **Database:** Admin RLS on `user_annual_goals` / `user_goal_tasks` via `jwt_user_is_admin()`.

### User creates own goal

1. **Trigger:** Goals & Tasks → **My goals** → **Create my goal**.
2. **Form:** **Ownership** (required) → title → optional description.
3. **Services:** `createAnnualGoal()` with `ownership`, `user_id = created_by = auth.uid()` (owner insert RLS).
4. **Display:** Goals group under ownership headings (**Ownership → Goal → Tasks**). Legacy goals with null `ownership` show under **Uncategorized** until owner clicks **Set ownership**.
5. **Exit:** Goal appears in My goals; user can **Add task** on their goal.

## Goal tracker

### Admin sets annual goal

1. **Trigger:** Admin opens sidebar **Goals & Tasks** → **Manage User Goals** tab.
2. **Entry:** Select user + year → **Create goal for user** (ownership + title required). Tab lists **all** goals for that user (active and completed) grouped by ownership, with tasks on each goal.
3. **Services:** `createAnnualGoal()` → `user_annual_goals` insert (admin RLS).
4. **Tasks:** Admin adds tasks on goal with deadline via **Add task** → `user_goal_tasks`.
5. **Exit:** Goal visible on user homepage widget and **My goals** tab.

### User updates goal/task status

1. **Trigger:** Goal owner or task assignee clicks **Update status**.
2. **Input:** New status + remark (required for non-admin).
3. **Services:** `updateGoalStatusWithRemark()` / `updateTaskStatusWithRemark()` — updates row + inserts `user_goal_status_remarks`.
4. **Failure:** Empty remark for viewer → client error before save.

### User marks task or goal complete (checkbox)

1. **Trigger:** Assignee checks task checkbox, or goal owner checks goal checkbox on **My tasks** / **My goals** / goal card.
2. **Services:** `setTaskCompleted()` / `setGoalCompleted()` — status → `completed`, `completed_at` set, verification cleared.
3. **Exit (tasks):** Task **stays on goal card** and task list tabs with **Pending verification** badge. Does **not** move to **Completed** tab.
4. **Exit (goals):** Goal leaves **My goals** active list; appears under **Completed** tab with **Pending verification** until owner confirms.

### Assignee confirms task or goal completion

1. **Trigger:** Assignee marks task complete, or goal owner marks goal complete.
2. **Services:** `setTaskCompleted()` / `setGoalCompleted()` — status `completed`, verification cleared; notifier ping **assigner** (task) or **goal owner** (goal).
3. **Verify:** **Assigner** (who assigned the task) or **goal owner** (for goals) clicks **Verify complete** or **Not complete** on the goal card / task row / **Assigned by me** tab.
4. **Not complete:** Assigner/owner required remark → `user_goal_status_remarks` + task/goal status back to `in_progress`. Remark shows **below the task** on goal card until verified.
5. **Exit:** Verified tasks show strikethrough + **Verified** badge on goal card. Verified goals show **Verified** on **Completed** tab.

### Admin verifies completion

**Removed** — replaced by assignee/owner confirmation above.

### Admin deletes goal or task

1. **Trigger:** Admin clicks **Delete** on a goal card, task row, or in **Admin panel → Roles & goals** user detail.
2. **Confirm:** Dialog warns goal delete removes linked tasks too.
3. **Services:** `deleteAnnualGoal()` / `deleteGoalTask()` — RLS `jwt_user_is_admin()` only.
4. **Exit:** List refreshes; removed for assignee and on home widget.

### Any user assigns task

1. **Trigger:** **Assign task** button (sidebar panel or from goal card).
2. **Input:** Title, assignee, **priority** (P0–P2), optional goal link, deadline.
3. **Services:** `fetchGoalsForTaskAssignment(assigneeId, year)` via RPC `get_goals_for_task_assignment` (bypasses goal SELECT RLS for assign-task linking only). `createGoalTask()` — `assigned_by = auth.uid()`; may link to assignee-owned goal; stores `priority`.
4. **Exit:** Task appears in assignee **My tasks** (sorted P0 first, filterable by priority) and assigner **Assigned by me** with colored priority badge.

### Homepage widget

1. **Trigger:** User opens **Home** tab.
2. **Services:** `fetchGoalsForUser()` + `fetchMyAssignedTasks()` for current year.
3. **Display:** Counts (goals, open tasks, overdue) + upcoming deadlines; link to full panel.

## Password reset (admin-approved)

### User requests reset (login screen)

1. **Trigger:** User clicks **Forgot password?** on login.
2. **Input:** Email → **Request password reset** (or **Check status** if already submitted).
3. **Services:** Edge `request-password-reset` → row in `password_reset_requests` (`pending`). Admin users route to `main_admin` (only `admin@scott.com` may approve).
4. **Exit:** Message that admin will review; status **pending**.

### Admin approves or rejects

1. **Trigger:** Admin opens **Admin panel → Password resets**.
2. **Services:** Edge `admin-review-password-reset` with `approve` or `reject`. Approve sets `approved_expires_at` (+7 days).
3. **Failure:** Non–main-admin cannot approve `main_admin` routing requests.
4. **Exit:** User may set password on login when status is **approved**.

### User sets new password (login screen only)

1. **Trigger:** User returns to login → **Forgot password?** → enter email → **Check status** (or auto-check on blur).
2. **When approved:** New password + confirm fields appear.
3. **Services:** Edge `complete-password-reset` → `auth.admin.updateUserById` + request `completed`.
4. **Exit:** User signs in with new password on same login screen.
