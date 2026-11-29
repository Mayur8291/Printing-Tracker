# Architecture

## System boundaries

| Layer | Responsibility | Technology |
|-------|----------------|------------|
| **Presentation** | UI, forms, charts, realtime subscriptions | React 18 + Vite, Tailwind, Radix |
| **Client SDK** | Auth session, HTTP to Supabase | `@supabase/supabase-js` |
| **API (implicit)** | REST over tables/views/RPCs | PostgREST (Supabase) |
| **Privileged API** | Admin user ops, release automation, partner stock API | Supabase Edge Functions (Deno) |
| **Data** | Business entities, RLS, triggers | PostgreSQL |
| **Files** | Designs, invoices, media | Supabase Storage |
| **Realtime** | Chat, notifications, live updates | Supabase Realtime |
| **Static hosting** | Built SPA assets | Netlify CDN (and Vercel Linux builds). No OS-only native packages in `dependencies`. |

There is **no application server** in-repo between the browser and Supabase (except Edge Functions for admin).

The Ops Platform sidebar screens are not mounted. Workspace Billing, Inventory, Purchase Order, and the Scott API tabs stay. Step 0–5 tables stay in Postgres.

## Dependency direction

```text
Netlify (static) ── serves ──> React SPA
React SPA ──depends on──> supabase-js ──> Supabase Cloud
Edge Functions ──depends on──> Supabase service APIs + GitHub (promote)
Migrations ──apply to──> PostgreSQL (via CLI / GitHub Actions)
```

Frontend must **not** depend on Edge Functions for core CRUD (only admin/promote).

## Communication patterns

| Pattern | Used for | Example |
|---------|----------|---------|
| **Direct table access** | CRUD on orders, profiles | `supabase.from('orders').select()` |
| **RPC** | Multi-step or security-definer logic | `get_or_create_direct_conversation` |
| **Storage upload** | Binary assets | `supabase.storage.from('...').upload()` |
| **Realtime subscribe** | Live chat, notifications, dashboard data sync | `subscribePostgresChanges()` in `src/realtimeUtils.js` |
| **Client ids** | Storage path suffixes, temp message ids, UI keys | `uuid()` from `src/lib/uuid.js` — never bare `crypto.randomUUID()` (secure-context only; breaks on `http://LAN-ip`) |

## Dashboard realtime (2026-07-09)

Cross-user updates propagate without manual refresh:

1. **Publication** — `supabase_realtime` includes orders, inventory, dispatch, goals, masters, profiles, contacts, dealers, printing dept (see `DATABASE.md` migrations).
2. **Helper** — `subscribePostgresChanges({ channelName, tables, onEvent })` debounces burst events (400ms).
3. **App shell** — `orders-live`, masters, profiles, admin permissions, global search extras.
4. **Feature panels** — each major tab subscribes to its tables and silent-refetches (dispatch, goals, inventory, etc.).
5. **Fallback** — orders poll every 120s when tab visible if Realtime disconnects.

Notifications (bell/toasts) remain separate INSERT subscriptions; they alert users but do not replace source-panel refetch.

| **Edge Function invoke** | Admin-only | `supabase.functions.invoke('admin-create-user')`, `uniware-bridge` (Step 5 Uniware sync/adjust) |
| **Partner HTTP API** | Scott International stock sync | `dashboard-stock-api` (Bearer API key, service role DB) |

## Dashboard Stock API (2026-07-10)

External Scott backend calls Edge Function `dashboard-stock-api` (not browser):

1. **Auth** — Bearer `DASHBOARD_API_KEY` or hashed `dashboard_api_keys` (no Supabase JWT). Hashed key is checked first so Ready Stock can stamp the linked channel.
2. **Data** — `inventory_facility_stock` (on_hand / reserved per facility + SKU), reservations, adjustments. Order create also snapshots `scott_orders.channel_*`.
3. **Webhooks** — mutations enqueue `dashboard_webhook_outbox`; edge function POSTs HMAC-signed payloads to Scott server when secrets set.
4. **RLS** — API tables have RLS enabled with **no** anon/authenticated policies; only `service_role` (edge function) can access. Authenticated users read `scott_orders` snapshots and `rpt_ready_stock_channel_utilization`.

See [DASHBOARD_STOCK_API.md](./DASHBOARD_STOCK_API.md) and migration `20260710120000_dashboard_stock_api.sql`.

## Module map (frontend)

| Module | Path | Depends on |
|--------|------|------------|
| Shell / routing | `App.jsx` | Most feature panels |
| Print cost calculator | `src/printCalculator/PrintCalculatorModal.jsx`, `printCalculatorUtils.js`, `printCalculatorDb.js` | Printing orders button. Reads six ₹/sq in columns on `print_calculator_settings` (internal and customer × three qty slabs). Prints, copies, and the list toggle stay in modal state. |
| Printing cancel + history | `App.jsx`, `OrderDetailPanel.jsx`, `CancelOrderDialog.jsx`, `orderHistoryUtils.js` | Cancel writes `orders.status = cancelled` plus a reason. Auto status RPC sets `app.activity_by_system` so history actor is System. |
| Printing department shortcuts | `App.jsx`, `PrintingDepartmentPanel.jsx` | **Inventory** and **Printing Utilization** sit beside **Print cost calculator** and set the Print Queue subview. |
| Printing on hold | `App.jsx`, `HoldOrderDialog.jsx`, `notificationsUtils.js` | Status `on_hold` requires `orders.on_hold_reason`. The **On hold** tab lists those jobs. `notify_order_status_change` alerts `created_by` with the reason in `order_status_notifications.note`. |
| Printing utilization filter | `PrintingUtilizationPanel.jsx`, `printingUtilizationExport.js` | From/To filter `created_at`. Admin export writes the filtered rows. |
| Production tracker | `ProductionTrackerPanel.jsx`, `ProductionTrackerSummary.jsx`, `ProductionTrackerSettings.jsx`, `productionTrackerMetrics.js`, `LinkedOrdersTabPanel.jsx`, `sampleJobSheetUtils.js`, `sampleJobSheetStages.js`, `sampleJobSheetSlaUtils.js`, `SampleJobSheetDueIn.jsx` | Sidebar `production_tracker`, then a module list: Dashboard, Jobsheets, Sample Cards, Production, Procurement, Billing & Invoices, Dispatch & Logistics, Follow-ups, Reports & Analytics, Settings. Counts and search read the loaded `orders` rows. A job sheet may store `customer_po_number`. Sample history (`SA-####`, Order date, Due In). Due In from `due_date` end of day when set, else `created_at` plus the sample SLA. |
| Support desk | `EnquiryPanel.jsx`, `SupportTicketDesk.jsx`, `enquiryConciergeUtils.js`, `SupportDelayAlertCard.jsx`, `SupportProductionStatusCard.jsx` | Enquiry + Complaints desks; Delay alert and Order status tabs after Complaints; Report blank |
| Asset Management | `AssetManagementPanel.jsx`, `hrAssetUtils.js` | Tools tab `asset_management`; Add/Save writes staging `hr_assets`; Assets list loads that table; assign/check-in update; not Inventory SKUs |
| Internal Support Platform | `InternalSupportPlatformPanel.jsx`, `internalSupportIssueUtils.js` | Tools tab `internal_support`; Open Tickets + Resolved; Raise an Issue Dialog from button; staging table `internal_support_issues`; History RLS own-or-admin; status update admin-only until Resolved; not Enquiry |
| Purchase Order | `PurchaseOrderPanel.jsx`, `PurchaseOrderLayoutGrid.jsx`, `PurchaseOrderHistoryTable.jsx`, `PurchaseOrderHistoryFilters.jsx`, `PurchaseOrderPrintSheet.jsx`, `purchaseOrderLayout.js`, `purchaseOrderVoucherUtils.js`, `purchaseOrderHistoryUtils.js`, `purchaseOrderAmountWords.js` | Main sidebar tab `purchase_order`; FileSpreadsheet icon; A4 unlabeled sheet; Generate PO stamps `generated_at` + `status=po_sent`; All PO Orders vs History (Completed); View PO print; print-only C23 signature |
| Inventory | `src/inventory/*` | `inventoryDbUtils`, Supabase |
| Ready Stock Order | `ReadyStockOrdersPanel.jsx`, `ReadyStockOrderDetailDialog.jsx`, `readyStockChannelUtils.js` | `scott_orders` channel snapshot + `rpt_ready_stock_channel_utilization` |
| Chat | `TeamChatPanel`, `teamChatService.js`, `teamChatReceipts.js`, `dashboardPresence.js` | Supabase + Storage. Chat tab is `FULL_BLEED_TABS` — panel owns scroll; card is `h-full overflow-hidden`. Presence heartbeat from App. Message actions via RPCs. Delete icon only when every selected Chats/Groups row is the current user. `http`/`https` in the bubble is a clickable link. Inbox tab badges sum unopened text `unread_count` by conversation kind. Voice notes upload as audio attachments. Channels are org-wide; only admins create and post. Delivery ticks on own DM posts use `last_read_at` plus Online presence (active dashboard + not seen = 2 grey). Group ticks use `last_read_at` only. Group admin RPCs mutate membership and `avatar_path`. Photos in `team-chat-group-avatars`. Incoming messages toast from `App.jsx` realtime with `sounds/chat-message.mp3`. |
| Goals | `GoalTrackerPanel`, `goalTrackerUtils.js` | Supabase RPC/tables |
| Daily ops briefing | `OpsBriefingPanel.jsx`, `opsBriefingUtils.js`, `ops-ai-chat` | Home Today views + `ops_create_followup_task`; optional Anthropic via Edge |
| Layout | `components/layout/*` | Sidebar config. Workspace includes `reception` under Dispatch. |
| Reception | `ReceptionPanel.jsx` | Tab `reception`. Calls `reception_app_orders()` for the order code, customer name, and sales persona (role 1). Falls back to `scott_orders` when that function is absent. |
| Auth/profile | `supabaseClient.js`, `avatarUtils.js` | Supabase Auth |

## Security architecture

1. **JWT** from Supabase Auth on every request.
2. **RLS** enforces tenant/user scope in PostgreSQL.
3. **UI permissions** (`profile_order_permissions`) hide fields/tabs — not a substitute for RLS.
4. **Service role** only in Edge Functions / CI — never in browser or mobile app.

## Target architecture (mobile + scale)

See [PLATFORM_OVERVIEW.md](./PLATFORM_OVERVIEW.md) Section 8:

```mermaid
flowchart LR
  Web[React SPA]
  Mobile[Mobile apps]
  BFF[API Gateway / BFF]
  PG[(PostgreSQL)]
  Web -->|supabase-js today| PG
  Mobile --> BFF
  BFF --> PG
```

Recommended: introduce **BFF** before mobile production launch; keep RLS as last line of defense.

## Background jobs

Today: **PostgreSQL triggers** (notifications, status change, Enquiry close-survey queue, production-status WhatsApp queue), **pg_cron** (`ops-daily-briefing` 09:00 IST), **scheduled purge** RPCs (chat attachment expiry), **GitHub Actions** (prod migrations + optional Netlify hook). Enquiry **2-hour SLA** is a **client pass** when the Support tab loads (same timings as Scott Concierge; no WhatsApp to Gargi from this app). Close survey, delay alerts, and production status texts are queued in Postgres; the temporary WhatsApp simulator displays them.

Future: dedicated **worker service** for Uniware sync, reports, bulk imports.

## Caching

- Frontend: browser state; no Redis.
- CDN: Netlify caches static assets.
- DB: no application-level query cache today.

## Event flows

Documented in [FLOWS.md](./FLOWS.md). Significant flows: order status, notifications, chat, goals, inventory alerts, release automation.

## Related docs

- [PLATFORM_OVERVIEW.md](./PLATFORM_OVERVIEW.md) — full platform brief
- [DATABASE.md](./DATABASE.md) — schema
- [ENVIRONMENTS.md](./ENVIRONMENTS.md) — deployment contexts
