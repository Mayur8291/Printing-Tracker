import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ImagePreviewModal from "./components/ImagePreviewModal";
import OrderHistoryModal from "./components/OrderHistoryModal";
import ProductReceiptControl from "./components/orders/ProductReceiptControl";
import { subscribePostgresChanges } from "./realtimeUtils";
import {
  clearSidebarTabMarker,
  subscribeSidebarTabActivity
} from "./sidebarTabActivity";
import MockupStudio from "./MockupStudio";
import CoordinatorReportPanel from "./CoordinatorReportPanel";
import ProductRevenuePanel from "./ProductRevenuePanel";
import OrderDetailPanel from "./OrderDetailPanel";
import MonthlyArchivePanel from "./MonthlyArchivePanel";
import LinkedOrdersTabPanel from "./LinkedOrdersTabPanel";
import { SampleJobSheetDueInCell } from "./SampleJobSheetDueIn";
import { SampleJobSheetSlaProvider } from "./SampleJobSheetSlaContext";
import SampleJobSheetSlaSettingsControl from "./SampleJobSheetSlaSettingsDialog";
import ProductionTrackerPanel, {
  PRODUCTION_TRACKER_MODULES,
  SAMPLING_SUBTAB,
  TRACKER_LIST_ACTIVE,
  TRACKER_LIST_COMPLETE,
  TRACKER_MODULE_DASHBOARD,
  TRACKER_MODULE_JOBSHEETS,
  TRACKER_MODULE_PRODUCTION,
  TRACKER_MODULE_SAMPLES
} from "./ProductionTrackerPanel";
import ProductionTrackerSettings from "./ProductionTrackerSettings";
import ProductionTrackerSummary from "./ProductionTrackerSummary";
import {
  filterTrackerJobsBySearch,
  productionTrackerMetrics
} from "./productionTrackerMetrics";
import TeamChatPanel from "./TeamChatPanel";
import { usePublishDashboardPresence } from "./dashboardPresence";
import ContactBookPanel from "./ContactBookPanel";
import InternalSupportPlatformPanel from "./InternalSupportPlatformPanel";
import GoalTrackerPanel from "./GoalTrackerPanel";
import AdminRolesGoalsPanel from "./AdminRolesGoalsPanel";
import AdminPasswordResetRequestsPanel from "./AdminPasswordResetRequestsPanel";
import HomeGoalTrackerPanel from "./components/goals/HomeGoalTrackerPanel";
import OpsBriefingPanel from "./OpsBriefingPanel";
import AssetManagementPanel from "./AssetManagementPanel";
import ReceptionPanel from "./ReceptionPanel";
import HomeStatusPanel from "./components/home/HomeStatusPanel";
import { Dialog, DialogContent } from "./components/ui/dialog";
import CreateOrderModal from "./components/orders/CreateOrderModal";
import PrintingOrderProductField from "./components/orders/PrintingOrderProductField";
import MasterListSelectField from "./components/admin/MasterListSelectField";
import { fetchInventoryProductsForPicker } from "./inventory/inventoryProductPickerUtils";
import LoginPage from "./components/auth/LoginPage";
import {
  checkPasswordResetStatus,
  completePasswordReset,
  requestPasswordReset
} from "./passwordResetUtils";
import DashboardShell from "./components/layout/DashboardShell";
import ThemeToggleButton from "./components/layout/ThemeToggleButton";
import { Button } from "./components/ui/button";
import { DatePicker } from "./components/ui/date-picker";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { TooltipProvider } from "./components/ui/tooltip";
import { Theme } from "@radix-ui/themes";
import { cn } from "./lib/utils";
import { uuid } from "./lib/uuid";
import SharedLinksPanel from "./SharedLinksPanel";
import ReadyStockOrdersPanel from "./ReadyStockOrdersPanel";
import EnquiryPanel from "./EnquiryPanel";
import PurchaseOrderPanel from "./PurchaseOrderPanel";
import AdminIntegrationsPanel from "./AdminIntegrationsPanel";
import PrintingDepartmentPanel from "./PrintingDepartmentPanel";
import BillingTabPanel from "./BillingTabPanel";
import DispatchTabPanel from "./DispatchTabPanel";
import GlobalSearchBox from "./GlobalSearchBox";
import DevEnvironmentIndicator from "./components/DevEnvironmentIndicator";
import EnvironmentSwitcherPopover from "./components/EnvironmentSwitcherPopover";
import { clearEnvironmentOverride, getRuntimeEnv } from "./runtimeEnv";
import { OC_SELECT_FIELDS } from "./outwardChallanUtils";
import { OrdersPagination, OrdersPerPageControl, usePagination } from "./orderPagination";
import OrdersListFilters from "./components/orders/OrdersListFilters";
import OrdersListSummary from "./components/orders/OrdersListSummary";
import OrderIdBadges from "./components/orders/OrderIdBadges";
import OrderListStatusCell from "./components/orders/OrderListStatusCell";
import { orderListRowClassName } from "./components/orders/orderTableUtils";
import { Label } from "./components/ui/label";
import { Badge } from "./components/ui/badge";
import { Skeleton } from "./components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "./components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "./components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "./components/ui/select";
import {
  ADMIN_DASHBOARD_TAB,
  DASHBOARD_GRANTABLE_SIDEBAR,
  DASHBOARD_SIDEBAR,
  DASHBOARD_SIDEBAR_FOOTER,
  DASHBOARD_SIDEBAR_MAIN,
  DASHBOARD_SIDEBAR_MAIN_SECTIONS,
  DASHBOARD_SIDEBAR_SOON_TAB_IDS,
  dashboardTabLabel,
  PRINTING_QUEUE_SUBTAB
} from "./dashboardSidebarConfig";
import { DashboardSidebarIcon } from "./dashboardSidebarIcons";
import SidebarTabPermissionFields from "./SidebarTabPermissionFields";
import OrderFieldPermissionFields from "./OrderFieldPermissionFields";
import OrderViewActionCell from "./components/orders/OrderViewActionCell";
import CancelOrderDialog from "./components/orders/CancelOrderDialog";
import OrderChangeRequestDialog from "./components/orders/OrderChangeRequestDialog";
import OrderChangeRequestQueue from "./components/orders/OrderChangeRequestQueue";
import PrintingOrdersMobile from "./components/orders/PrintingOrdersMobile";
import MobileAppNav from "./components/layout/MobileAppNav";
import HoldOrderDialog from "./components/orders/HoldOrderDialog";
import {
  createPendingPrintingOrder,
  createPendingProductionOrder,
  createPendingSampleJobSheet,
  mergePendingOrders
} from "./orderPendingUtils";
import ViewerUserEditModal from "./ViewerUserEditModal";
import { Calculator, Pencil, Trash2 } from "lucide-react";
import PrintCalculatorModal from "./printCalculator/PrintCalculatorModal";
import { filterViewerProfiles, formatProfileAccessLabel, profileAccessRole, viewerIsActive } from "./viewerUserListUtils";
import { fetchSupportAdminIds, setSupportAdminMember } from "./supportAdminUtils";
import AssignmentToastStack from "./AssignmentToastStack";
import NotificationBellButton from "./NotificationBellButton";
import NotificationsPanel from "./NotificationsPanel";
import { NOTIFICATIONS_DASHBOARD_TAB, formatOrderStatusCode } from "./notificationsUtils";
import MacStyleColorPicker from "./MacStyleColorPicker";
import {
  isCssColorString,
  swatchBackgroundForColor
} from "./orderColorUtils";
import CreateJobSheetForm from "./CreateJobSheetForm";
import CreateStickerOrderForm from "./CreateStickerOrderForm";
import StickerOrderIdBadge from "./StickerOrderIdBadge";
import JobSheetOrderIdBadge from "./JobSheetOrderIdBadge";
import SamplingOrderIdBadge from "./SamplingOrderIdBadge";
import {
  computeNextSamplingOrderId,
  emptySamplingOrderForm,
  formatSamplingOrderIdDisplay,
  samplingSizeToBreakdown
} from "./samplingOrderUtils";
import {
  emptyStickerOrderForm,
  formatStickerQtyDisplay,
  formatStickerSizeDisplay,
  isAllowedStickerAsset,
  isSamplingOrder,
  isStickerOrder
} from "./stickerOrderUtils";
import DistributorTabPanel from "./DistributorTabPanel";
import InventoryTabPanel from "./InventoryTabPanel";
import ScottCustomersTabPanel from "./scott/ScottCustomersTabPanel";
import ScottReportsTabPanel from "./scott/ScottReportsTabPanel";
import DataRefreshPage from "./canto/DataRefreshPage";
import ScottMastersTabPanel from "./scott/ScottMastersTabPanel";
import {
  computeNextJobSheetOrderId,
  emptyJobSheetForm,
  isJobSheetOrder,
  jobSheetFormFromOrder,
  jobSheetFormFromPrintingOrderForm,
  jobSheetSizesToBreakdown,
  parseJobSheetRate,
  parseJobSheetSizeQty,
  isJobSheetDeliveryDateAllowed,
  serializeJobSheetRegularStockItems,
  sumJobSheetSizes
} from "./jobSheetUtils";
import {
  SAMPLE_JOB_SHEET_ORDER_KIND,
  fetchNextSampleJobSheetOrderId,
  isSampleJobSheetOrder,
  isSampleJobSheetOrderIdConflict
} from "./sampleJobSheetUtils";
import {
  SAMPLE_JOB_SHEET_COMPLETE_STATUS,
  sampleJobSheetIsClosed
} from "./sampleJobSheetStages";
import {
  calcJobSheetBalanceAmount,
  calcJobSheetPendingAmount,
  calcJobSheetTotalAmount,
  jobSheetFullPaidMissingPaymentProof,
  parseJobSheetMoney
} from "./jobSheetPaymentUtils";
import AdminDeployPanel from "./AdminDeployPanel";
import { getDeployEnvironment, shouldShowAdminDeployTools } from "./deployEnvironmentUtils";
import {
  buildProfileLookupList,
  createCoordinatorSelectOptions,
  profileDisplayName
} from "./coordinatorSelectUtils";
import { insertOrderAssignmentNotification } from "./orderAssignmentNotificationUtils";
import {
  DELIVERY_METHODS,
  PAYMENT_METHODS,
  deliveryMethodLabel,
  filterBillingOrders,
  filterDispatchOrders,
  filterOrdersBySearch,
  isDispatchVerificationFailed,
  filterOrdersInDateRange,
  filterPrintingTabOrders,
  isProductionTrackerOrder,
  filterProductionTrackerOrders,
  filterSampleJobSheetOrders,
  parsePaymentProofUrls,
  paymentMethodLabel,
  paymentMethodRequiresProof,
  serializePaymentProofUrls,
  sortOrdersNewestFirst
} from "./orderTabUtils";
import { invokeAdminEdgeFunction } from "./edgeFunctionUtils";
import { profileAvatarPublicUrl, setProfilePresetAvatar, uploadProfileAvatar } from "./avatarUtils";
import { profileNotificationTonePublicUrl } from "./notificationToneUtils";
import {
  playChatMessageTone,
  playNotificationTone,
  playOrderStatusChangeTone,
  playReadyDispatchOverdueTone,
  primeNotificationTonesFromUserGesture,
  setMuteStatusTones,
  setUserNotificationToneUrl,
  TONE_DEFAULT_STATUS
} from "./notificationTonePlayer";
import { PersonAvatar } from "./components/ui/person-avatar";
import ProfileAvatarPicker from "./components/profile/ProfileAvatarPicker";
import UserProfileSettingsDialog from "./components/profile/UserProfileSettingsDialog";
import { activeSupabaseRef, supabase } from "./supabaseClient";
import { ChatIncomingToastStack } from "./components/chat/ChatIncomingToastStack";
import { conversationPreviewText, fetchMyConversations } from "./teamChatService";
import {
  shouldNotifyIncomingChatMessage,
  sumConversationUnread
} from "./teamChatNotificationUtils";
import { messageAuthorDisplayName } from "./teamChatUtils";
import {
  isMissingPostgrestTableError,
  isSchemaCacheError,
  waitForSchemaCacheRetry
} from "./supabaseErrorUtils";
import {
  buildAdminOrderDraftFromOrder,
  buildAdminOrderFieldsPayload
} from "./orderAdminEditUtils";
import {
  downloadLocalFile,
  uploadOrderCustomerAssets
} from "./orderCustomerAssets";
import {
  allowedDashboardTabsFromFlags,
  defaultSidebarTabFlags,
  editableDashboardTabsFromFlags,
  filterSidebarItemsForViewer,
  firstAllowedDashboardTabId,
  hydrateSidebarEditTabFlagsFromPermission,
  hydrateSidebarTabFlagsFromPermission,
  viewerCanAccessDashboardTab,
  viewerMayReachTab,
  viewerCanEditDashboardTab
} from "./dashboardSidebarPermissions";
import {
  EDITABLE_FIELD_OPTIONS,
  ORDER_SIZE_COLUMNS,
  POST_DESIGN_REVIEW,
  STAGES,
  STAGE_LABEL,
  STAGE_OPTION_ICON,
  effectivePostDesignReviewStatus,
  filesFromImageInput,
  formatDeliveryDate,
  formatReceivedAtDisplay,
  formatSizeBreakdownSummary,
  mergeDesignUrlLists,
  mergeOrdersPreservingDesignImages,
  parseDesignUrls,
  receivedAtToDatetimeLocalValue,
  serializeDesignUrls,
  userIsSalesReviewer
} from "./orderViewUtils";
import {
  ORDERS_FULL_SELECT,
  ORDERS_LIST_SELECT
} from "./orderQueryFields";
import { JOB_SHEET_PRODUCTION_STAGE_ICON } from "./jobSheetProductionStages";
import { SAMPLE_JOB_SHEET_STAGE_ICON } from "./sampleJobSheetStages";

const STAGE_ICON = {
  new: "🆕",
  approval_pending: "📋",
  in_production: "🧵",
  printing: "🖨️",
  fusing: "🟧",
  ironing: "/icons/ironing.png",
  packing: "📦",
  pending: "/icons/pending.png",
  on_hold: null,
  ready: "✅",
  sent_to_dispatch: "🚚",
  dispatch_fail: "⛔",
  dispatched: "📤",
  ...JOB_SHEET_PRODUCTION_STAGE_ICON,
  ...SAMPLE_JOB_SHEET_STAGE_ICON
};

/**
 * New → pending: 12h for all jobs; 10min when delivery date is same day or next day as order date.
 * Sent to Dispatch → Complete (`is_complete`) after 10 minutes.
 * (see DB `promote_stale_new_orders_to_pending` + cron; client also polls every 30s).
 */
const SLA_NEW_TO_PENDING_MS = 12 * 60 * 60 * 1000;

function staticAssetUrl(relPath) {
  const base = import.meta.env.BASE_URL ?? "/";
  const b = base.endsWith("/") ? base : `${base}/`;
  return `${b}${relPath.replace(/^\//, "")}`;
}

const READY_DISPATCH_SLA_MS = 48 * 60 * 60 * 1000;
const READY_OVERDUE_TONE_INTERVAL_MS = 5 * 60 * 1000;

/** Status changed while tab hidden — play once when user returns. */
let pendingStatusTone = false;
let pendingStatusToneReady = false;

function orderReadyOver48h(order) {
  if (order.is_complete || order.status !== "ready") return false;
  const readyAt = order.status_ready_at ? new Date(order.status_ready_at).getTime() : NaN;
  if (!Number.isFinite(readyAt)) return false;
  return Date.now() - readyAt >= READY_DISPATCH_SLA_MS;
}

function anyOrderReadyOver48h(orderList) {
  return orderList.some(orderReadyOver48h);
}

/** Rounded warning triangle with “!” — red, matches on-hold styling. */
function OnHoldWarningIcon({ className = "" }) {
  return (
    <svg
      className={`on-hold-warning-icon ${className}`}
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden
    >
      <path
        fill="#dc2626"
        d="M12 2.25c-.55 0-1.05.32-1.28.82L2.28 17.82A1.5 1.5 0 003.5 20h17a1.5 1.5 0 001.22-2.18L13.28 3.07c-.23-.5-.73-.82-1.28-.82z"
      />
      <rect x="11" y="8" width="2" height="6" rx="1" fill="#fff8f0" />
      <circle cx="12" cy="17.25" r="1.2" fill="#fff8f0" />
    </svg>
  );
}

/** Local calendar date YYYY-MM-DD for the device (used as order date on create). */
function todayLocalISODate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function emptySizesForm() {
  return Object.fromEntries(ORDER_SIZE_COLUMNS.map(({ key }) => [key, ""]));
}

function parseSizeQtyInput(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return 0;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function newExtraSizeRow() {
  return {
    id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    label: "",
    qty: ""
  };
}

function sumSizeForm(sizes, extraSizes = []) {
  let total = ORDER_SIZE_COLUMNS.reduce((acc, { key }) => acc + parseSizeQtyInput(sizes?.[key]), 0);
  if (Array.isArray(extraSizes)) {
    for (const row of extraSizes) {
      total += parseSizeQtyInput(row?.qty);
    }
  }
  return total;
}

/** Build DB object: only positive integer counts (standard + custom size names). */
function sizesFormToBreakdown(sizes, extraSizes = []) {
  const out = {};
  for (const { key } of ORDER_SIZE_COLUMNS) {
    const n = parseSizeQtyInput(sizes?.[key]);
    if (n > 0) out[key] = n;
  }
  if (Array.isArray(extraSizes)) {
    for (const row of extraSizes) {
      const label = String(row?.label ?? "").trim().toUpperCase();
      if (!label) continue;
      const n = parseSizeQtyInput(row?.qty);
      if (n > 0) out[label] = (out[label] ?? 0) + n;
    }
  }
  return out;
}

/** Inverse of sizesFormToBreakdown: rebuild form rows from a saved order's size_breakdown. */
function sizeBreakdownToForm(breakdown) {
  const sizes = emptySizesForm();
  const extraSizes = [];
  if (!breakdown || typeof breakdown !== "object") return { sizes, extraSizes };
  const standardKeys = new Set(ORDER_SIZE_COLUMNS.map((c) => c.key));
  for (const [key, val] of Object.entries(breakdown)) {
    const n = parseSizeQtyInput(val);
    if (n <= 0) continue;
    if (standardKeys.has(key)) {
      sizes[key] = String(n);
    } else {
      extraSizes.push({
        id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        label: String(key),
        qty: String(n)
      });
    }
  }
  return { sizes, extraSizes };
}

function datetimeLocalToIsoOrNull(localStr) {
  const t = String(localStr ?? "").trim();
  if (!t) return null;
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

const emptyOrder = {
  order_id: "",
  order_ids: [],
  order_kind: "printing",
  due_date: "",
  owner_name: "",
  customer_name: "",
  coordinator_name: "",
  sizes: emptySizesForm(),
  extraSizes: [],
  product_name: "",
  colors: [],
  printing_mtrs: "0.00",
  order_cost: "",
  printing_cost: "",
  remarks: "",
  is_production_order: false,
  expected_handover_to_printing: "",
  payment_method: "",
  delivery_method: ""
};

function parseMoneyInput(raw) {
  const s = String(raw ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number.parseFloat(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

function normalizeOrderIdToken(raw) {
  const onlyDigits = String(raw ?? "").replace(/\D/g, "");
  return onlyDigits.trim();
}

function parseOrderIdTokens(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return [];
  const parts = s.split(/[\s,;]+/g).map(normalizeOrderIdToken).filter(Boolean);
  // keep order, dedupe
  const seen = new Set();
  const out = [];
  for (const p of parts) {
    if (seen.has(p)) continue;
    seen.add(p);
    out.push(p);
  }
  return out;
}

function OrderColorsCell({ colors }) {
  if (!Array.isArray(colors) || !colors.length) return "-";
  return (
    <span className="order-colors-cell" role="list" aria-label="Colors">
      {colors.map((c, i) => (
        <span
          key={`${c}-${i}`}
          className="order-colors-cell__item"
          role="listitem"
          title={String(c)}
        >
          <span
            className="order-colors-cell__dot"
            style={{ backgroundColor: swatchBackgroundForColor(c) }}
            aria-hidden
          />
          <span className="order-colors-cell__sr-only">{String(c)}</span>
        </span>
      ))}
    </span>
  );
}

const DASHBOARD_TAB_STORAGE_KEY = "printing-tracker-dashboard-tab";

/** Tabs whose panel owns its own padding + scrolling (shadcn-only, no legacy-ui wrapper). */
const FULL_BLEED_TABS = new Set([
  "asset_management",
  "internal_support",
  "inventory",
  "chat",
  "scott_customers",
  "scott_reports",
  "scott_masters",
  "canto_refresh"
]);

const PRINTING_ORDERS_TAB_STORAGE_KEY = "printing-orders-tab";

function readStoredOrdersTab() {
  try {
    const dash = sessionStorage.getItem(DASHBOARD_TAB_STORAGE_KEY);
    if (dash === "printing_department") return "print_queue";
    const sub = sessionStorage.getItem(PRINTING_ORDERS_TAB_STORAGE_KEY);
    if (sub === "active" || sub === "complete" || sub === "cancelled" || sub === "on_hold" || sub === "print_queue") return sub;
  } catch {
    /* ignore */
  }
  return "active";
}

function readStoredDashboardTab() {
  try {
    const stored = sessionStorage.getItem(DASHBOARD_TAB_STORAGE_KEY);
    if (stored === "printing_department") return "printing";
    if (stored && (stored === ADMIN_DASHBOARD_TAB.id || DASHBOARD_SIDEBAR.some((item) => item.id === stored))) {
      return stored;
    }
  } catch {
    /* ignore */
  }
  return "home";
}

function resolveDashboardTabForUser(tabId, permissions, isAdmin) {
  if (tabId === ADMIN_DASHBOARD_TAB.id) return isAdmin ? tabId : "home";
  if (tabId === NOTIFICATIONS_DASHBOARD_TAB.id) return tabId;
  if (tabId === "printing_department") {
    if (isAdmin || viewerCanAccessDashboardTab(permissions, "printing_department")) {
      return "printing";
    }
    return firstAllowedDashboardTabId(DASHBOARD_SIDEBAR, permissions, isAdmin) ?? "home";
  }
  if (viewerMayReachTab(permissions, tabId, isAdmin)) return tabId;
  const fallback = firstAllowedDashboardTabId(DASHBOARD_SIDEBAR, permissions, isAdmin);
  return fallback ?? "home";
}

const DEFAULT_NEW_USER_PERMISSIONS = {
  can_edit_status: true,
  can_edit_remarks: false,
  can_edit_due_date: false,
  can_edit_qty: false,
  can_edit_coordinator_name: false,
  can_edit_printing_mtrs: false,
  can_edit_approved_design_images: true,
  can_edit_received_at_printing: false,
  can_edit_payment_method: false,
  can_create_orders: false,
  can_review_order_changes: false
};

function defaultNewUserPermissions() {
  const viewTabs = defaultSidebarTabFlags(DASHBOARD_GRANTABLE_SIDEBAR);
  return {
    ...DEFAULT_NEW_USER_PERMISSIONS,
    sidebar_tabs: viewTabs,
    sidebar_edit_tabs: { ...viewTabs }
  };
}

function hydrateDraftFromPermission(p) {
  const hasStored =
    p &&
    typeof p === "object" &&
    (Object.keys(p).some((k) => k.startsWith("can_edit_")) ||
      Object.prototype.hasOwnProperty.call(p, "can_create_orders") ||
      Object.prototype.hasOwnProperty.call(p, "allowed_dashboard_tabs") ||
      Object.prototype.hasOwnProperty.call(p, "editable_dashboard_tabs"));
  const orderDefaults = hasStored
    ? {
        can_edit_status: p.can_edit_status !== false,
        can_edit_remarks: Boolean(p.can_edit_remarks),
        can_edit_due_date: Boolean(p.can_edit_due_date),
        can_edit_qty: Boolean(p.can_edit_qty),
        can_edit_coordinator_name: Boolean(p.can_edit_coordinator_name),
        can_edit_printing_mtrs: Boolean(p.can_edit_printing_mtrs),
        can_edit_approved_design_images: p.can_edit_approved_design_images !== false,
        can_edit_received_at_printing: Boolean(p.can_edit_received_at_printing),
        can_edit_payment_method: Boolean(p.can_edit_payment_method),
        can_create_orders: Boolean(p.can_create_orders),
        can_review_order_changes: Boolean(p.can_review_order_changes)
      }
    : { ...DEFAULT_NEW_USER_PERMISSIONS };
  const sidebar_tabs = hydrateSidebarTabFlagsFromPermission(p, DASHBOARD_GRANTABLE_SIDEBAR);
  return {
    ...orderDefaults,
    sidebar_tabs,
    sidebar_edit_tabs: hydrateSidebarEditTabFlagsFromPermission(p, DASHBOARD_GRANTABLE_SIDEBAR)
  };
}

function permissionRowFromDraft(draft) {
  const sidebarTabs = draft.sidebar_tabs ?? defaultSidebarTabFlags(DASHBOARD_GRANTABLE_SIDEBAR);
  const sidebarEditTabs = draft.sidebar_edit_tabs ?? { ...sidebarTabs };
  return {
    can_edit_status: draft.can_edit_status !== false,
    can_edit_remarks: Boolean(draft.can_edit_remarks),
    can_edit_due_date: Boolean(draft.can_edit_due_date),
    can_edit_qty: Boolean(draft.can_edit_qty),
    can_edit_coordinator_name: Boolean(draft.can_edit_coordinator_name),
    can_edit_printing_mtrs: Boolean(draft.can_edit_printing_mtrs),
    can_edit_approved_design_images: draft.can_edit_approved_design_images !== false,
    can_edit_received_at_printing: Boolean(draft.can_edit_received_at_printing),
    can_edit_payment_method: Boolean(draft.can_edit_payment_method),
    can_create_orders: Boolean(draft.can_create_orders),
    can_review_order_changes: Boolean(draft.can_review_order_changes),
    allowed_dashboard_tabs: allowedDashboardTabsFromFlags(sidebarTabs, DASHBOARD_GRANTABLE_SIDEBAR),
    editable_dashboard_tabs: editableDashboardTabsFromFlags(
      sidebarEditTabs,
      sidebarTabs,
      DASHBOARD_GRANTABLE_SIDEBAR
    )
  };
}

/** Align with DB: status allowed unless `can_edit_status` is explicitly false. */
function viewerMayEditOrderField(permissions, field) {
  if (field === "status") {
    const keys = Object.keys(permissions).filter((k) => k.startsWith("can_edit_"));
    if (keys.length === 0) return true;
    return permissions.can_edit_status !== false;
  }
  if (field === "approved_design_images") {
    return permissions.can_edit_approved_design_images !== false;
  }
  return Boolean(permissions[`can_edit_${field}`]);
}

function viewerHasAnyOrderFieldEdit(permissions) {
  return EDITABLE_FIELD_OPTIONS.some((opt) => viewerMayEditOrderField(permissions, opt.key));
}

function userDisplayInitials(name, email) {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function DashboardSidebarItem({ item, isActive, onSelect, showSoon }) {
  return (
    <button
      type="button"
      className={isActive ? "dashboard-sidebar-item is-active" : "dashboard-sidebar-item"}
      aria-current={isActive ? "page" : undefined}
      onClick={() => onSelect(item.id)}
    >
      <span className="dashboard-sidebar-item-leading">
        <DashboardSidebarIcon tabId={item.id} />
        <span className="dashboard-sidebar-item-label">{item.label}</span>
      </span>
      {showSoon ? <span className="dashboard-sidebar-soon">Soon</span> : null}
    </button>
  );
}

function formatHomeLastUpdated(timestampMs) {
  const elapsedSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (elapsedSec < 45) return "Just now";
  const elapsedMin = Math.floor(elapsedSec / 60);
  if (elapsedMin < 60) return elapsedMin === 1 ? "1 min ago" : `${elapsedMin} min ago`;
  const elapsedHr = Math.floor(elapsedMin / 60);
  if (elapsedHr < 24) return elapsedHr === 1 ? "1 hr ago" : `${elapsedHr} hr ago`;
  return new Date(timestampMs).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function App({ staffRecoveryEmail = "", onExitRecovery } = {}) {
  function renderStageIcon(stage, altLabel) {
    if (stage === "on_hold") {
      return (
        <span className="stage-icon stage-icon-on-hold" title={altLabel}>
          <OnHoldWarningIcon />
        </span>
      );
    }
    const icon = STAGE_ICON[stage];
    if (typeof icon === "string" && icon.startsWith("/")) {
      return <img className="stage-icon-img" src={icon} alt={`${altLabel} icon`} />;
    }
    return <span className="stage-icon">{icon}</span>;
  }

  const [session, setSession] = useState(null);
  usePublishDashboardPresence(session?.user?.id);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const isAdminUser = (profile?.role ?? "").trim().toLowerCase() === "admin";
  const [supportAdminIds, setSupportAdminIds] = useState([]);
  const [supportAdminDrafts, setSupportAdminDrafts] = useState({});
  const supportAdminIdSet = useMemo(() => new Set(supportAdminIds), [supportAdminIds]);
  const isSupportAdminUser = isAdminUser || supportAdminIdSet.has(session?.user?.id);

  const statusTonesEnabled = profile?.status_tones_enabled !== false;
  useEffect(() => {
    setMuteStatusTones(!statusTonesEnabled);
    if (!statusTonesEnabled) {
      pendingStatusTone = false;
      pendingStatusToneReady = false;
    }
  }, [statusTonesEnabled]);

  useEffect(() => {
    setUserNotificationToneUrl(profileNotificationTonePublicUrl(profile?.notification_tone_path));
  }, [profile?.notification_tone_path]);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersLoadError, setOrdersLoadError] = useState(null);
  const [email, setEmail] = useState(staffRecoveryEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loginMode, setLoginMode] = useState(onExitRecovery ? "forgot" : "signIn");
  const [forgotStatus, setForgotStatus] = useState("none");
  const [forgotInfo, setForgotInfo] = useState("");
  const [forgotBusy, setForgotBusy] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    return window.localStorage.getItem("printing-tracker-theme") === "dark" ? "dark" : "light";
  });
  const [homeRefreshedAt, setHomeRefreshedAt] = useState(() => Date.now());
  const [homeRefreshTick, setHomeRefreshTick] = useState(0);
  const [homeRefreshing, setHomeRefreshing] = useState(false);
  const [orderForm, setOrderForm] = useState(emptyOrder);
  const [orderIdDraft, setOrderIdDraft] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  /** "printing" = full create-order form; "job_sheet" = production job sheet (placeholder until dedicated fields). */
  const [createFormMode, setCreateFormMode] = useState("printing");
  const [assignmentToasts, setAssignmentToasts] = useState([]);
  const [chatIncomingToasts, setChatIncomingToasts] = useState([]);
  const [chatUnreadTotal, setChatUnreadTotal] = useState(0);
  const [sidebarTabMarkers, setSidebarTabMarkers] = useState({});
  const chatMemberConvIdsRef = useRef(new Set());
  const [repeatOrderPickerOpen, setRepeatOrderPickerOpen] = useState(false);
  const [orderTemplates, setOrderTemplates] = useState([]);
  const [loadingOrderTemplates, setLoadingOrderTemplates] = useState(false);
  const [templateEditingId, setTemplateEditingId] = useState(null);
  const [templateDraft, setTemplateDraft] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateColorPickerOpen, setTemplateColorPickerOpen] = useState(false);
  const templateColorPickerRef = useRef(null);
  const [designFiles, setDesignFiles] = useState([]);
  const [paymentScreenshotFiles, setPaymentScreenshotFiles] = useState([]);
  const [jobSheetAdvanceProofFiles, setJobSheetAdvanceProofFiles] = useState([]);
  const [jobSheetPaymentProofFiles, setJobSheetPaymentProofFiles] = useState([]);
  const [jobSheetApprovalImageFile, setJobSheetApprovalImageFile] = useState(null);
  const [customerAssetFiles, setCustomerAssetFiles] = useState([]);
  const [stickerOrderForm, setStickerOrderForm] = useState(emptyStickerOrderForm);
  const [samplingOrderForm, setSamplingOrderForm] = useState(emptySamplingOrderForm);
  const [samplingMockupFiles, setSamplingMockupFiles] = useState([]);
  const [savingStickerOrder, setSavingStickerOrder] = useState(false);
  const [savingSamplingOrder, setSavingSamplingOrder] = useState(false);
  const [uploadingPaymentProofOrderId, setUploadingPaymentProofOrderId] = useState(null);
  const [owners, setOwners] = useState([]);
  const [coordinators, setCoordinators] = useState([]);
  const [newOwnerName, setNewOwnerName] = useState("");
  const [newCoordinatorName, setNewCoordinatorName] = useState("");
  const [salesIncharges, setSalesIncharges] = useState([]);
  const [newSalesInchargeName, setNewSalesInchargeName] = useState("");
  const [inventoryProducts, setInventoryProducts] = useState([]);
  const [loadingInventoryProducts, setLoadingInventoryProducts] = useState(false);
  const [jobSheetForm, setJobSheetForm] = useState(() => emptyJobSheetForm());
  const [savingJobSheet, setSavingJobSheet] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [pendingOrders, setPendingOrders] = useState([]);
  const orderSubmitLockRef = useRef(false);
  const jobSheetFromPrintingFormRef = useRef(false);
  const inventoryProductsRefreshTimerRef = useRef(null);
  /** Set when job sheet saved from create printing order form — keeps production UI + success message. */
  const [printingFormJobSheetStatus, setPrintingFormJobSheetStatus] = useState(null);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);
  const [masterListView, setMasterListView] = useState("list");
  const [showMockupStudio, setShowMockupStudio] = useState(false);
  const [printCalculatorOpen, setPrintCalculatorOpen] = useState(false);
  const [masterTableMissing, setMasterTableMissing] = useState(false);
  const [salesInchargeTableMissing, setSalesInchargeTableMissing] = useState(false);
  const [teamProfiles, setTeamProfiles] = useState([]);
  const [viewerProfiles, setViewerProfiles] = useState([]);
  const [viewerPermissions, setViewerPermissions] = useState({});
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  /** none = server order (created_at desc); asc/desc = coordinator name */
  const [orderSortCoordinator, setOrderSortCoordinator] = useState("none");
  const [ordersTab, setOrdersTab] = useState(readStoredOrdersTab);
  const [ordersSearchQuery, setOrdersSearchQuery] = useState("");
  const [globalSearchQuery, setGlobalSearchQuery] = useState("");
  const [globalSearchOutwardChallans, setGlobalSearchOutwardChallans] = useState([]);
  const [globalSearchContacts, setGlobalSearchContacts] = useState([]);
  const [globalSearchExtrasLoading, setGlobalSearchExtrasLoading] = useState(false);
  const [pendingDispatchSubview, setPendingDispatchSubview] = useState(null);
  const [pendingOutwardOcId, setPendingOutwardOcId] = useState(null);
  const [pendingInwardEntryId, setPendingInwardEntryId] = useState(null);
  const [printingDeptSubview, setPrintingDeptSubview] = useState("queue");
  const [dashboardTab, setDashboardTab] = useState(readStoredDashboardTab);
  const [trackerModule, setTrackerModule] = useState(TRACKER_MODULE_DASHBOARD);
  const [productionListTab, setProductionListTab] = useState(TRACKER_LIST_ACTIVE);
  const [samplingListTab, setSamplingListTab] = useState(TRACKER_LIST_ACTIVE);
  const [productionSearchQuery, setProductionSearchQuery] = useState("");
  const [samplingSearchQuery, setSamplingSearchQuery] = useState("");
  const dashboardTabRef = useRef(readStoredDashboardTab());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [statusUpdates, setStatusUpdates] = useState({});
  const [remarksUpdates, setRemarksUpdates] = useState({});
  const [qtyUpdates, setQtyUpdates] = useState({});
  const [dueDateUpdates, setDueDateUpdates] = useState({});
  const [printingMtrsUpdates, setPrintingMtrsUpdates] = useState({});
  const [coordinatorUpdates, setCoordinatorUpdates] = useState({});
  const [receivedAtPrintingUpdates, setReceivedAtPrintingUpdates] = useState({});
  const [adminOrderDrafts, setAdminOrderDrafts] = useState({});
  const [previewImages, setPreviewImages] = useState([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [viewerNameDrafts, setViewerNameDrafts] = useState({});
  const [viewerDepartmentDrafts, setViewerDepartmentDrafts] = useState({});
  const [viewerJobRoleDrafts, setViewerJobRoleDrafts] = useState({});
  const [viewerEmployeeIdDrafts, setViewerEmployeeIdDrafts] = useState({});
  const [viewerActiveDrafts, setViewerActiveDrafts] = useState({});
  const [viewerToneDrafts, setViewerToneDrafts] = useState({});
  const [viewerListSearch, setViewerListSearch] = useState("");
  const [viewerListStatusFilter, setViewerListStatusFilter] = useState("all");
  const [viewerListAccessFilter, setViewerListAccessFilter] = useState("all");
  const [editingViewerId, setEditingViewerId] = useState(null);
  const [permissionDrafts, setPermissionDrafts] = useState({});
  const [createUserInnerTab, setCreateUserInnerTab] = useState("details");
  const [newUserForm, setNewUserForm] = useState(() => ({
    email: "",
    password: "",
    full_name: "",
    department: "",
    job_role: "",
    employee_id: "",
    role: "viewer",
    status_tones_enabled: true,
    permissions: defaultNewUserPermissions()
  }));
  const [creatingUser, setCreatingUser] = useState(false);
  const [createUserError, setCreateUserError] = useState("");
  const [createUserSuccess, setCreateUserSuccess] = useState("");
  const [newUserAvatarFile, setNewUserAvatarFile] = useState(null);
  const [newUserAvatarPreview, setNewUserAvatarPreview] = useState("");
  const [newUserPresetAvatarId, setNewUserPresetAvatarId] = useState(null);
  const [editingViewerAvatarFile, setEditingViewerAvatarFile] = useState(null);
  const [editingViewerAvatarPreview, setEditingViewerAvatarPreview] = useState("");
  const [editingViewerPresetAvatarId, setEditingViewerPresetAvatarId] = useState(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  /** Map of viewer.id -> draft new password (string) or undefined when picker closed. */
  const [resetPasswordDrafts, setResetPasswordDrafts] = useState({});
  const [resettingPasswordFor, setResettingPasswordFor] = useState(null);
  const [removingUserId, setRemovingUserId] = useState(null);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const colorPickerRef = useRef(null);
  const [uploadingPostDesignOrderId, setUploadingPostDesignOrderId] = useState(null);
  const [archivingPostDesignOrderId, setArchivingPostDesignOrderId] = useState(null);
  const [designReviewNoteOpen, setDesignReviewNoteOpen] = useState({});
  const [designReviewNoteDrafts, setDesignReviewNoteDrafts] = useState({});
  const [savingDesignReviewOrderId, setSavingDesignReviewOrderId] = useState(null);
  const [orderHistoryTarget, setOrderHistoryTarget] = useState(null);
  const [orderHistoryEntries, setOrderHistoryEntries] = useState([]);
  const [orderHistoryLoading, setOrderHistoryLoading] = useState(false);
  const [orderHistoryError, setOrderHistoryError] = useState("");
  const [viewOrderTarget, setViewOrderTarget] = useState(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState(null);
  const [changeRequestOrder, setChangeRequestOrder] = useState(null);
  const [mobileStatusOrder, setMobileStatusOrder] = useState(null);
  const [cancelOrderSaving, setCancelOrderSaving] = useState(false);
  const [holdOrderTarget, setHoldOrderTarget] = useState(null);
  const [holdOrderSaving, setHoldOrderSaving] = useState(false);
  const [viewOrderFromTab, setViewOrderFromTab] = useState(null);
  /** Map order id -> last known status (for new→pending tone). */
  const prevOrderStatusesRef = useRef(null);
  /** Recent approved-design saves — avoids realtime refetch wiping thumbnails. */
  const recentImagePatchRef = useRef({});

  useEffect(() => {
    document.documentElement.classList.toggle("theme-dark", theme === "dark");
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem("printing-tracker-theme", theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    try {
      sessionStorage.setItem(DASHBOARD_TAB_STORAGE_KEY, dashboardTab);
    } catch {
      /* ignore */
    }
  }, [dashboardTab]);

  useEffect(() => {
    dashboardTabRef.current = dashboardTab;
    clearSidebarTabMarker(setSidebarTabMarkers, dashboardTab);
  }, [dashboardTab]);

  useEffect(() => {
    try {
      sessionStorage.setItem(PRINTING_ORDERS_TAB_STORAGE_KEY, ordersTab);
    } catch {
      /* ignore */
    }
  }, [ordersTab]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.body.classList.add("mobile-nav-open");
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("mobile-nav-open");
    };
  }, [mobileNavOpen]);

  const fetchOrders = useCallback(async (opts) => {
    const silent = opts?.silent === true;
    if (!silent) setLoadingOrders(true);
    try {
      // PostgREST returns at most 1000 rows per request. One select hid older
      // completed jobs, so Complete orders showed a short count (974 of 1059).
      const pageSize = 1000;
      const rows = [];
      for (let from = 0; from < pageSize * 50; from += pageSize) {
        const { data, error } = await supabase
          .from("orders")
          .select(ORDERS_LIST_SELECT)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, from + pageSize - 1);

        if (error) {
          console.error(error.message);
          const hint = /column .* does not exist/i.test(error.message)
            ? `${error.message} — run pending Supabase migrations (see supabase/migrations/).`
            : error.message;
          setOrdersLoadError(hint);
          return false;
        }
        const chunk = data ?? [];
        rows.push(...chunk);
        if (chunk.length < pageSize) break;
      }
      setOrdersLoadError(null);
      setOrders((prev) => {
        const next = mergeOrdersPreservingDesignImages(prev, rows, recentImagePatchRef.current);
        setViewOrderTarget((viewPrev) => {
          if (!viewPrev) return viewPrev;
          return next.find((o) => String(o.id) === String(viewPrev.id)) ?? viewPrev;
        });
        return next;
      });
      // Select uses statusUpdates[id] ?? order.status — stale keys hide remote changes until full reload.
      setStatusUpdates(Object.fromEntries(rows.map((o) => [o.id, o.status])));
      setReceivedAtPrintingUpdates(
        Object.fromEntries(rows.map((o) => [o.id, receivedAtToDatetimeLocalValue(o.received_at_printing)]))
      );
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(msg);
      setOrdersLoadError(msg);
      return false;
    } finally {
      if (!silent) setLoadingOrders(false);
    }
  }, []);

  const loadGlobalSearchExtras = useCallback(async () => {
    setGlobalSearchExtrasLoading(true);
    try {
      const [ocRes, contactRes] = await Promise.all([
        supabase
          .from("outward_challans")
          .select(OC_SELECT_FIELDS)
          .order("created_at", { ascending: false })
          .limit(400),
        supabase
          .from("contact_book_entries")
          .select(
            "id, name, email, department, designation, contact_number, alternate_contact_number"
          )
          .order("name", { ascending: true })
      ]);
      if (!ocRes.error) setGlobalSearchOutwardChallans(ocRes.data ?? []);
      if (!contactRes.error) setGlobalSearchContacts(contactRes.data ?? []);
    } finally {
      setGlobalSearchExtrasLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    const deferId = window.setTimeout(() => {
      loadGlobalSearchExtras();
    }, 2500);
    return () => window.clearTimeout(deferId);
  }, [session?.user?.id, loadGlobalSearchExtras]);

  useEffect(() => {
    if (!colorPickerOpen) return;
    function handlePointerDown(e) {
      if (!colorPickerRef.current?.contains(e.target)) {
        setColorPickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [colorPickerOpen]);

  useEffect(() => {
    if (!templateColorPickerOpen) return;
    function handlePointerDown(e) {
      if (!templateColorPickerRef.current?.contains(e.target)) {
        setTemplateColorPickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [templateColorPickerOpen]);

  useEffect(() => {
    if (!templateDraft) {
      setTemplateColorPickerOpen(false);
    }
  }, [templateDraft]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) setShowPassword(false);
  }, [session]);

  useEffect(() => {
    if (!session?.user) {
      setProfile(null);
      setProfileLoading(false);
      setProfileError(null);
      return;
    }
    fetchProfile(session.user);
  }, [session?.user?.id]);

  useEffect(() => {
    if (shouldShowAdminDeployTools()) return;
    setMasterListView((current) => (current === "deploy" ? "list" : current));
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setOrders([]);
      setOwners([]);
      setCoordinators([]);
      setInventoryProducts([]);
      return;
    }
    fetchOrders();
    fetchMasters();

    const ordersChannel = supabase
      .channel("orders-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => fetchOrders({ silent: true })
      )
      .subscribe();

    const pollMs = 120000;
    const pollId = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchOrders({ silent: true });
      }
    }, pollMs);

    return () => {
      clearInterval(pollId);
      supabase.removeChannel(ordersChannel);
    };
  }, [session?.user?.id, fetchOrders]);

  /** Prime Web Audio after login so status-change tones can play (browser autoplay rules). */
  useEffect(() => {
    if (!session?.user || profileLoading) return undefined;
    let done = false;
    const prime = () => {
      if (done) return;
      done = true;
      window.removeEventListener("pointerdown", prime, true);
      window.removeEventListener("keydown", prime, true);
      primeNotificationTonesFromUserGesture();
    };
    window.addEventListener("pointerdown", prime, { capture: true, passive: true });
    window.addEventListener("keydown", prime, { capture: true, passive: true });
    return () => {
      done = true;
      window.removeEventListener("pointerdown", prime, true);
      window.removeEventListener("keydown", prime, true);
    };
  }, [session?.user?.id, profileLoading, isAdminUser]);

  useEffect(() => {
    const myUserId = session?.user?.id ?? null;
    if (!myUserId) {
      prevOrderStatusesRef.current = null;
      return;
    }
    if (profileLoading) return;
    if (!orders.length) {
      prevOrderStatusesRef.current = null;
      return;
    }
    const prev = prevOrderStatusesRef.current;
    const nextMap = Object.fromEntries(orders.map((o) => [String(o.id), o.status]));
    if (prev && typeof prev === "object" && Object.keys(prev).length) {
      let changedToReady = false;
      let anyStatusChanged = false;
      let skippedNotCreator = 0;
      for (const o of orders) {
        const key = String(o.id);
        const was = prev[key];
        if (was === undefined || was === o.status) continue;
        if (String(o.created_by ?? "") !== String(myUserId)) {
          skippedNotCreator += 1;
          continue;
        }
        anyStatusChanged = true;
        if (o.status === "ready") changedToReady = true;
      }
      if (anyStatusChanged) {
        if (typeof document !== "undefined" && document.visibilityState === "visible") {
          console.debug("[tone] status change → playing", { changedToReady, muted: !statusTonesEnabled });
          playOrderStatusChangeTone(changedToReady);
        } else {
          console.debug("[tone] status change deferred (tab hidden)");
          pendingStatusTone = true;
          pendingStatusToneReady = changedToReady;
        }
      } else if (skippedNotCreator > 0) {
        console.debug(
          `[tone] ${skippedNotCreator} status change(s) skipped — current user is not the creator`
        );
      }
    }
    prevOrderStatusesRef.current = nextMap;
  }, [session?.user?.id, orders, profileLoading]);

  /** Play deferred status tone when tab becomes visible (hidden-tab throttling). */
  useEffect(() => {
    if (!session?.user) return undefined;
    const flush = () => {
      if (typeof document === "undefined" || document.visibilityState !== "visible") return;
      if (!pendingStatusTone) return;
      pendingStatusTone = false;
      playOrderStatusChangeTone(pendingStatusToneReady);
      pendingStatusToneReady = false;
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("focus", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("focus", flush);
    };
  }, [session?.user?.id, isAdminUser]);

  /** Tone-03 every 5 min while any order created by current user is Ready to Dispatch > 48h. */
  useEffect(() => {
    const myUserId = session?.user?.id ?? null;
    if (!myUserId || profileLoading) return undefined;

    const tick = () => {
      if (typeof document === "undefined" || document.visibilityState !== "visible") return;
      const myOrders = orders.filter(
        (o) => String(o.created_by ?? "") === String(myUserId)
      );
      if (anyOrderReadyOver48h(myOrders)) playReadyDispatchOverdueTone();
    };

    const id = window.setInterval(tick, READY_OVERDUE_TONE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [session?.user?.id, orders, profileLoading]);

  useEffect(() => {
    if (!session?.user) return undefined;

    async function promoteStaleNewOrdersToPending() {
      const { data: count, error } = await supabase.rpc("promote_stale_new_orders_to_pending");
      if (error) {
        console.error("Auto status promote failed:", error.message);
        return;
      }
      const promoted = typeof count === "number" ? count : 0;
      if (promoted > 0) {
        await fetchOrders({ silent: true });
      }
    }

    const run = () => {
      promoteStaleNewOrdersToPending().catch((e) => console.error(e));
    };
    const t0 = setTimeout(run, 5000);
    const intervalId = setInterval(run, 30000);
    const onVis = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(t0);
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [session?.user?.id, fetchOrders]);

  useEffect(() => {
    if (!session?.user) {
      setTeamProfiles([]);
      setSupportAdminIds([]);
      return;
    }
    fetchTeamProfiles();
    void loadSupportAdmins();
  }, [session?.user?.id]);

  useEffect(() => {
    if (dashboardTab === "chat" && session?.user) {
      fetchTeamProfiles();
    }
  }, [dashboardTab, session?.user?.id]);

  useEffect(() => {
    if (!session?.user || !profile?.role) return;
    fetchViewersAndPermissions();
  }, [session?.user?.id, profile?.role]);

  useEffect(() => {
    if (dashboardTab !== ADMIN_DASHBOARD_TAB.id) return;
    const next = {};
    viewerProfiles.forEach((v) => {
      next[v.id] = hydrateDraftFromPermission(viewerPermissions[v.id] ?? {});
    });
    setPermissionDrafts(next);
    // Intentionally omit viewerPermissions: refetches after partial saves must not wipe other rows' drafts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashboardTab, viewerProfiles]);

  async function fetchProfile(sessionUser, attempt = 0) {
    setProfileLoading(true);
    if (attempt === 0) setProfileError(null);

    const networkHint =
      "Cannot reach Supabase. Check your internet connection, VPN or firewall, and that VITE_SUPABASE_URL in .env is your project URL (https://….supabase.co). Open that URL in the browser or Supabase dashboard to confirm the project is running.";

    try {
      const email = sessionUser.email?.trim() || "";

      const [{ data: adminRow, error: adminErr }, profileResult] = await Promise.all([
        supabase
          .from("admin_emails")
          .select("email")
          .ilike("email", email || "__no_email__")
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("id, full_name, email, role, department, status_tones_enabled, avatar_path, notification_tone_path")
          .eq("id", sessionUser.id)
          .maybeSingle()
      ]);

      if (adminErr) {
        console.error(adminErr.message);
      }

      let { data: prof, error: profErr } = profileResult;

      if (profErr) {
        if (isSchemaCacheError(profErr.message) && attempt < 4) {
          await waitForSchemaCacheRetry(attempt);
          return fetchProfile(sessionUser, attempt + 1);
        }
        const msg = profErr.message || "";
        setProfileError(
          isSchemaCacheError(msg)
            ? "Database schema is reloading. Wait a few seconds and refresh the page."
            : /failed to fetch|network|socket|load failed/i.test(msg)
              ? networkHint
              : profErr.message
        );
        setProfile(null);
        return;
      }

      if (!prof) {
        const role = adminRow ? "admin" : "viewer";
        const { error: insErr } = await supabase.from("profiles").insert({
          id: sessionUser.id,
          email: email ? email.toLowerCase() : null,
          full_name: sessionUser.user_metadata?.full_name || email || "",
          role
        });
        if (insErr && insErr.code !== "23505") {
          const msg = insErr.message || "";
          setProfileError(
            /failed to fetch|network|socket|load failed/i.test(msg) ? networkHint : insErr.message
          );
          setProfile(null);
          return;
        }
        const again = await supabase
          .from("profiles")
          .select("id, full_name, email, role, department, status_tones_enabled, avatar_path, notification_tone_path")
          .eq("id", sessionUser.id)
          .maybeSingle();
        prof = again.data;
      }

      if (!prof) {
        setProfileError("Could not load or create your profile. Run the latest supabase/schema.sql in Supabase.");
        setProfile(null);
        return;
      }

      if (adminRow && prof.role !== "admin") {
        const { error: upErr } = await supabase.from("profiles").update({ role: "admin" }).eq("id", sessionUser.id);
        if (!upErr) {
          const { data: promoted } = await supabase
            .from("profiles")
            .select("id, full_name, email, role, department, status_tones_enabled, avatar_path, notification_tone_path")
            .eq("id", sessionUser.id)
            .maybeSingle();
          if (promoted) prof = promoted;
        }
      }

      setProfile(prof);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(msg);
      setProfileError(/fetch|network|socket|failed to connect|load failed/i.test(msg) ? networkHint : msg);
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
  }

  async function fetchMasters(attempt = 0) {
    if (attempt === 0) {
      setMasterTableMissing(false);
      setSalesInchargeTableMissing(false);
    }

    const [
      { data: ownersData, error: ownersError },
      { data: coordinatorsData, error: coordinatorsError },
      { data: salesInchargesData, error: salesInchargesError }
    ] = await Promise.all([
      supabase.from("owners").select("id, name").order("name", { ascending: true }),
      supabase.from("coordinators").select("id, name").order("name", { ascending: true }),
      supabase.from("sales_incharges").select("id, name").order("name", { ascending: true })
    ]);

    const schemaCacheFailure = [ownersError, coordinatorsError, salesInchargesError].some((err) =>
      isSchemaCacheError(err?.message)
    );
    if (schemaCacheFailure && attempt < 4) {
      await waitForSchemaCacheRetry(attempt);
      return fetchMasters(attempt + 1);
    }

    if (ownersError) {
      console.error(ownersError.message);
      if (isMissingPostgrestTableError(ownersError.message)) {
        setMasterTableMissing(true);
      }
    } else {
      setOwners(ownersData ?? []);
    }

    if (coordinatorsError) {
      console.error(coordinatorsError.message);
      if (isMissingPostgrestTableError(coordinatorsError.message)) {
        setMasterTableMissing(true);
      }
    } else {
      setCoordinators(coordinatorsData ?? []);
    }

    if (salesInchargesError) {
      console.error(salesInchargesError.message);
      if (isMissingPostgrestTableError(salesInchargesError.message)) {
        setSalesInchargeTableMissing(true);
        setSalesIncharges([]);
      }
    } else {
      setSalesIncharges(salesInchargesData ?? []);
    }
  }

  const fetchInventoryProducts = useCallback(async ({ silent = false } = {}) => {
    if (!session?.user) {
      setInventoryProducts([]);
      return;
    }
    if (!silent) setLoadingInventoryProducts(true);
    try {
      const rows = await fetchInventoryProductsForPicker(supabase);
      setInventoryProducts(rows);
    } catch (err) {
      console.error("Inventory products:", err instanceof Error ? err.message : err);
      if (!silent) setInventoryProducts([]);
    } finally {
      if (!silent) setLoadingInventoryProducts(false);
    }
  }, [session?.user?.id]);

  const scheduleInventoryProductsRefresh = useCallback(() => {
    if (inventoryProductsRefreshTimerRef.current) {
      clearTimeout(inventoryProductsRefreshTimerRef.current);
    }
    inventoryProductsRefreshTimerRef.current = window.setTimeout(() => {
      inventoryProductsRefreshTimerRef.current = null;
      void fetchInventoryProducts({ silent: true });
    }, 400);
  }, [fetchInventoryProducts]);

  useEffect(() => {
    if (!session?.user) return undefined;

    const inventorySkusChannel = supabase
      .channel("inventory-skus-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "inventory_skus" },
        () => scheduleInventoryProductsRefresh()
      )
      .subscribe();

    return () => {
      if (inventoryProductsRefreshTimerRef.current) {
        clearTimeout(inventoryProductsRefreshTimerRef.current);
        inventoryProductsRefreshTimerRef.current = null;
      }
      supabase.removeChannel(inventorySkusChannel);
    };
  }, [session?.user?.id, scheduleInventoryProductsRefresh]);

  useEffect(() => {
    if (!session?.user) {
      setInventoryProducts([]);
      return;
    }
    void fetchInventoryProducts();
  }, [session?.user?.id, fetchInventoryProducts]);

  async function fetchTeamProfiles() {
    const { data: rpcData, error: rpcError } = await supabase.rpc("list_team_chat_directory");
    if (!rpcError && rpcData?.length) {
      setTeamProfiles(rpcData);
      return;
    }
    if (rpcError) {
      console.warn("Team chat directory RPC:", rpcError.message);
    }
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, department, role, avatar_path")
      .order("full_name", { ascending: true });
    if (error) {
      console.error("Team profiles:", error.message);
      return;
    }
    setTeamProfiles(data ?? []);
  }

  async function loadSupportAdmins() {
    try {
      setSupportAdminIds(await fetchSupportAdminIds());
    } catch (e) {
      console.warn("support admins:", e.message || e);
      setSupportAdminIds([]);
    }
  }

  async function fetchViewersAndPermissions() {
    const role = (profile?.role ?? "").trim().toLowerCase();
    if (role === "admin") {
      const [{ data: viewersData, error: viewersError }, { data: permissionsData, error: permissionsError }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id, full_name, email, department, job_role, employee_id, is_active, role, status_tones_enabled, avatar_path")
            .in("role", ["viewer", "admin"])
            .order("full_name", { ascending: true }),
          supabase.from("profile_order_permissions").select("*")
        ]);

      if (viewersError) {
        console.error(viewersError.message);
        return null;
      }
      if (permissionsError) {
        console.error(permissionsError.message);
        return null;
      }

      const viewers = viewersData ?? [];
      const nextPermissions = {};
      (permissionsData ?? []).forEach((item) => {
        nextPermissions[item.user_id] = item;
      });
      setViewerProfiles(viewers);
      setViewerPermissions(nextPermissions);
      return { viewerProfiles: viewers, viewerPermissions: nextPermissions };
    }

    const { data: ownPermissions, error } = await supabase
      .from("profile_order_permissions")
      .select("*")
      .eq("user_id", session.user.id)
      .maybeSingle();

    if (error) {
      console.error(error.message);
      return null;
    }
    const uid = session.user.id;
    const nextPerms = ownPermissions ? { [uid]: ownPermissions } : {};
    setViewerProfiles([]);
    setViewerPermissions(nextPerms);
    return { viewerProfiles: [], viewerPermissions: nextPerms };
  }

  useEffect(() => {
    if (!session?.user?.id || !profile?.role) return undefined;
    const uid = session.user.id;
    const isAdminRole = (profile?.role ?? "").trim().toLowerCase() === "admin";
    const channel = supabase.channel(
      isAdminRole ? `profile-order-permissions-admin-${uid}` : `profile-order-permissions-self-${uid}`
    );
    if (isAdminRole) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profile_order_permissions" },
        () => {
          void fetchViewersAndPermissions();
        }
      );
    } else {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "profile_order_permissions",
          filter: `user_id=eq.${uid}`
        },
        () => {
          void fetchViewersAndPermissions();
        }
      );
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, profile?.role]);

  /** Live sync: order form master lists. */
  useEffect(() => {
    if (!session?.user?.id) return undefined;
    return subscribePostgresChanges({
      channelName: `dashboard-masters-${session.user.id}`,
      tables: ["owners", "coordinators", "sales_incharges"],
      onEvent: () => {
        void fetchMasters();
      }
    });
  }, [session?.user?.id]);

  /** Live sync: team directory + admin user lists when profiles change. */
  useEffect(() => {
    if (!session?.user?.id || !profile?.role) return undefined;
    const isAdminRole = (profile?.role ?? "").trim().toLowerCase() === "admin";
    return subscribePostgresChanges({
      channelName: `dashboard-profiles-${session.user.id}`,
      tables: ["profiles", "support_admins"],
      onEvent: () => {
        void fetchTeamProfiles();
        void loadSupportAdmins();
        if (isAdminRole) void fetchViewersAndPermissions();
      }
    });
  }, [session?.user?.id, profile?.role]);

  /** Live sync: global search (outward challans + contacts). */
  useEffect(() => {
    if (!session?.user?.id) return undefined;
    return subscribePostgresChanges({
      channelName: `dashboard-search-${session.user.id}`,
      tables: ["outward_challans", "contact_book_entries"],
      onEvent: () => {
        void loadGlobalSearchExtras();
      }
    });
  }, [session?.user?.id, loadGlobalSearchExtras]);

  /** Sidebar tab activity dots (new order, task update, etc.) on tabs user is not viewing. */
  useEffect(() => {
    if (!session?.user?.id) {
      setSidebarTabMarkers({});
      return undefined;
    }
    const uid = session.user.id;
    return subscribeSidebarTabActivity({
      channelName: `sidebar-tab-activity-${uid}`,
      getCurrentTab: () => dashboardTabRef.current,
      setMarkers: setSidebarTabMarkers
    });
  }, [session?.user?.id]);

  /** Refresh own profile when admin toggles tone (or other profile fields) live. */
  useEffect(() => {
    if (!session?.user?.id) return undefined;
    const uid = session.user.id;
    const channel = supabase
      .channel(`profile-self-${uid}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${uid}`
        },
        (payload) => {
          const next = payload.new;
          if (next && typeof next === "object") {
            setProfile((prev) => (prev ? { ...prev, ...next } : prev));
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id || profileLoading || profile?.id !== session.user.id) return;
    const role = (profile?.role ?? "").trim().toLowerCase();
    const isAdminRole = role === "admin";
    const perms = viewerPermissions[session.user.id] ?? {};
    const resolved = resolveDashboardTabForUser(dashboardTab, perms, isAdminRole);
    if (resolved !== dashboardTab) setDashboardTab(resolved);
  }, [session?.user?.id, profile?.role, profileLoading, viewerPermissions, dashboardTab]);

  useEffect(() => {
    if (!session?.user?.id || profileLoading || profile?.id !== session.user.id) return;
    const role = (profile?.role ?? "").trim().toLowerCase();
    const isAdminRole = role === "admin";
    const perms = viewerPermissions[session.user.id] ?? {};
    if (
      ordersTab === "print_queue" &&
      !isAdminRole &&
      !viewerCanAccessDashboardTab(perms, "printing_department")
    ) {
      setOrdersTab("active");
    }
  }, [session?.user?.id, profile?.role, profileLoading, viewerPermissions, ordersTab]);

  async function handleSignIn(e) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
    setAuthLoading(false);
  }

  function resetForgotFlow() {
    setLoginMode("signIn");
    setForgotStatus("none");
    setForgotInfo("");
    setAuthError("");
    setNewPassword("");
    setConfirmPassword("");
  }

  async function handleCheckForgotStatus(e) {
    e?.preventDefault?.();
    const trimmed = String(email ?? "").trim();
    if (!trimmed) {
      setAuthError("Enter your email first.");
      return;
    }
    setForgotBusy(true);
    setAuthError("");
    setForgotInfo("");
    try {
      const result = await checkPasswordResetStatus(trimmed);
      const status = result?.status ?? "none";
      setForgotStatus(status);
      if (result?.message) setForgotInfo(result.message);
      else if (status === "pending") {
        setForgotInfo("Your request is waiting for admin approval.");
      } else if (status === "approved") {
        setForgotInfo("Approved. Enter and confirm your new password below.");
      } else if (status === "none") {
        setForgotInfo("No open request. Submit a new password reset request.");
      }
    } catch (err) {
      setAuthError(err.message || "Could not check reset status.");
    } finally {
      setForgotBusy(false);
    }
  }

  async function handleRequestPasswordReset(e) {
    e?.preventDefault?.();
    const trimmed = String(email ?? "").trim();
    if (!trimmed) {
      setAuthError("Enter your email first.");
      return;
    }
    setForgotBusy(true);
    setAuthError("");
    setForgotInfo("");
    try {
      const result = await requestPasswordReset(trimmed);
      const status = result?.status ?? "pending";
      setForgotStatus(status === "approved" ? "approved" : "pending");
      setForgotInfo(result?.message || "Request submitted. An admin will review it.");
    } catch (err) {
      setAuthError(err.message || "Could not submit reset request.");
    } finally {
      setForgotBusy(false);
    }
  }

  async function handleCompletePasswordReset(e) {
    e?.preventDefault?.();
    const trimmed = String(email ?? "").trim();
    if (!trimmed) {
      setAuthError("Enter your email first.");
      return;
    }
    setForgotBusy(true);
    setAuthError("");
    setForgotInfo("");
    try {
      const result = await completePasswordReset(trimmed, newPassword, confirmPassword);
      setForgotInfo(result?.message || "Password updated. You can sign in now.");
      setNewPassword("");
      setConfirmPassword("");
      setForgotStatus("none");
      if (onExitRecovery) onExitRecovery(trimmed);
      else setLoginMode("signIn");
      setPassword("");
    } catch (err) {
      setAuthError(err.message || "Could not update password.");
    } finally {
      setForgotBusy(false);
    }
  }

  async function handleSignOut() {
    const returnToProduction = getRuntimeEnv().env === "staging";
    clearEnvironmentOverride();
    await supabase.auth.signOut();
    if (returnToProduction) window.location.assign("/");
  }

  function onOrderFormChange(e) {
    const { name, value } = e.target;
    setOrderForm((prev) => ({ ...prev, [name]: value }));
    if (name === "payment_method" && !paymentMethodRequiresProof(value)) {
      setPaymentScreenshotFiles([]);
    }
  }

  function addOrderIdsFromRaw(raw) {
    const tokens = parseOrderIdTokens(raw);
    if (!tokens.length) return;
    setOrderForm((prev) => {
      const cur = Array.isArray(prev.order_ids) ? prev.order_ids : [];
      const seen = new Set(cur);
      const next = [...cur];
      for (const t of tokens) {
        if (seen.has(t)) continue;
        seen.add(t);
        next.push(t);
      }
      return { ...prev, order_ids: next, order_id: next.join(", ") };
    });
  }

  function removeOrderIdToken(token) {
    setOrderForm((prev) => {
      const cur = Array.isArray(prev.order_ids) ? prev.order_ids : [];
      const next = cur.filter((t) => t !== token);
      return { ...prev, order_ids: next, order_id: next.join(", ") };
    });
  }

  function clearAllOrderIds() {
    setOrderForm((prev) => ({ ...prev, order_ids: [], order_id: "" }));
    setOrderIdDraft("");
  }

  function resetCreateOrderFormFields() {
    setOrderForm(emptyOrder);
    setStickerOrderForm(emptyStickerOrderForm());
    setSamplingOrderForm(emptySamplingOrderForm());
    setJobSheetForm(emptyJobSheetForm());
    setPrintingFormJobSheetStatus(null);
    setOrderIdDraft("");
    setDesignFiles([]);
    setPaymentScreenshotFiles([]);
    setJobSheetAdvanceProofFiles([]);
    setJobSheetPaymentProofFiles([]);
    setJobSheetApprovalImageFile(null);
    setCustomerAssetFiles([]);
    setSamplingMockupFiles([]);
  }

  function removePendingOrder(clientKey) {
    if (!clientKey) return;
    setPendingOrders((prev) => prev.filter((row) => row.clientKey !== clientKey));
  }

  function closeCreateOrderForm() {
    jobSheetFromPrintingFormRef.current = false;
    setShowCreateForm(false);
    setCreateFormMode("printing");
    resetCreateOrderFormFields();
    closeOrderHistory();
  }

  function cancelJobSheetForm() {
    if (jobSheetFromPrintingFormRef.current) {
      jobSheetFromPrintingFormRef.current = false;
      setCreateFormMode("printing");
      setJobSheetForm(emptyJobSheetForm());
      return;
    }
    closeCreateOrderForm();
  }

  async function openCreateJobSheetFromPrintingForm() {
    if (printingFormJobSheetStatus?.jobSheetOrderId) return;

    const handover = String(orderForm.expected_handover_to_printing ?? "").trim();
    if (!handover) {
      alert("Please set expected product handover to printing date first.");
      return;
    }

    jobSheetFromPrintingFormRef.current = true;

    const today = todayLocalISODate();
    let nextOrderId = computeNextJobSheetOrderId([]);
    const { data: existingRows, error: idError } = await supabase
      .from("orders")
      .select("order_id")
      .eq("is_production_order", true);
    if (!idError && existingRows?.length) {
      nextOrderId = computeNextJobSheetOrderId(existingRows.map((r) => r.order_id));
    }

    setJobSheetForm(jobSheetFormFromPrintingOrderForm(orderForm, { nextOrderId, orderDate: today }));
    void fetchInventoryProducts();
    setCreateFormMode("job_sheet");
  }

  function onCustomerAssetsSelected(e) {
    const picked = Array.from(e.target.files ?? []);
    if (!picked.length) return;
    setCustomerAssetFiles((prev) => [...prev, ...picked]);
    e.target.value = "";
  }

  function removeCustomerAssetFile(index) {
    setCustomerAssetFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function onSamplingMockupsSelected(e) {
    const picked = Array.from(e.target.files ?? []);
    if (!picked.length) return;
    setSamplingMockupFiles((prev) => [...prev, ...picked]);
    e.target.value = "";
  }

  function removeSamplingMockupFile(index) {
    setSamplingMockupFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleCreateOrder(e) {
    e.preventDefault();
    if (orderSubmitLockRef.current) return;
    if (!designFiles.length) {
      alert("At least one mockup image is required.");
      return;
    }
    if (!orderForm.colors.length) {
      alert("Please pick at least one color from the palette.");
      return;
    }
    if (!orderForm.owner_name) {
      alert("Please select Owner.");
      return;
    }
    if (!orderForm.coordinator_name) {
      alert("Please select Coordinator.");
      return;
    }
    if (!orderForm.due_date) {
      alert("Please set the delivery date.");
      return;
    }
    if (!orderForm.payment_method) {
      alert("Please select a payment method.");
      return;
    }
    if (!orderForm.delivery_method) {
      alert("Please select a delivery method.");
      return;
    }
    if (paymentMethodRequiresProof(orderForm.payment_method) && paymentScreenshotFiles.length === 0) {
      alert("Please upload at least one payment proof image for the selected payment method.");
      return;
    }
    if (orderForm.is_production_order && !printingFormJobSheetStatus?.jobSheetOrderId) {
      const h = String(orderForm.expected_handover_to_printing ?? "").trim();
      if (!h) {
        alert("Please set expected product handover to printing (date) for production orders.");
        return;
      }
    }
    for (const row of orderForm.extraSizes ?? []) {
      const label = String(row?.label ?? "").trim().toUpperCase();
      const n = parseSizeQtyInput(row?.qty);
      if (n > 0 && !label) {
        alert("Enter a size name for each extra size that has a quantity.");
        return;
      }
    }

    const formSnapshot = { ...orderForm };
    const jobSheetStatusSnapshot = printingFormJobSheetStatus;
    const designFilesSnapshot = [...designFiles];
    const paymentFilesSnapshot = [...paymentScreenshotFiles];
    const customerAssetsSnapshot = [...customerAssetFiles];
    const sizeBreakdown = sizesFormToBreakdown(formSnapshot.sizes, formSnapshot.extraSizes);
    const qtyTotal = sumSizeForm(formSnapshot.sizes, formSnapshot.extraSizes);
    const orderIdJoined =
      Array.isArray(formSnapshot.order_ids) && formSnapshot.order_ids.length
        ? formSnapshot.order_ids.join(", ")
        : String(formSnapshot.order_id ?? "").trim();

    orderSubmitLockRef.current = true;
    setSavingOrder(true);

    const pendingRow = createPendingPrintingOrder({
      orderId: orderIdJoined,
      customerName: formSnapshot.customer_name,
      productName: formSnapshot.product_name,
      coordinatorName: formSnapshot.coordinator_name,
      dueDate: formSnapshot.due_date,
      qty: qtyTotal,
      status: "new",
      orderKind: formSnapshot.order_kind || "printing"
    });
    const { clientKey } = pendingRow;

    setPendingOrders((prev) => [pendingRow, ...prev]);
    resetCreateOrderFormFields();
    setShowCreateForm(false);
    setCreateFormMode("printing");
    setOrdersTab("active");

    try {
      const uploadedUrls = [];
      for (const file of designFilesSnapshot) {
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
        const uploadPath = `${session.user.id}/${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("approved-designs")
          .upload(uploadPath, file, { upsert: false });

        if (uploadError) {
          alert(uploadError.message);
          return;
        }
        const { data: publicUrlData } = supabase.storage
          .from("approved-designs")
          .getPublicUrl(uploadPath);
        uploadedUrls.push(publicUrlData.publicUrl);
      }

      let paymentScreenshotUrl = null;
      if (paymentMethodRequiresProof(formSnapshot.payment_method) && paymentFilesSnapshot.length > 0) {
        const proofUrls = [];
        for (const file of paymentFilesSnapshot) {
          const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
          const paymentPath = `${session.user.id}/${safeName}`;
          const { error: paymentUploadError } = await supabase.storage
            .from("payment-screenshots")
            .upload(paymentPath, file, { upsert: false });
          if (paymentUploadError) {
            alert(paymentUploadError.message);
            return;
          }
          const { data: paymentUrlData } = supabase.storage
            .from("payment-screenshots")
            .getPublicUrl(paymentPath);
          proofUrls.push(paymentUrlData.publicUrl);
        }
        paymentScreenshotUrl = serializePaymentProofUrls(proofUrls);
      }

      const rawMtrs = String(formSnapshot.printing_mtrs ?? "").trim().replace(",", ".");
      const parsedMtrs = Number.parseFloat(rawMtrs);
      const printingMtrs = Number.isFinite(parsedMtrs) && parsedMtrs >= 0 ? parsedMtrs : 0;

      const printingOnlyAfterJobSheet = Boolean(jobSheetStatusSnapshot?.jobSheetOrderId);
      const payload = {
        order_date: todayLocalISODate(),
        order_id: orderIdJoined || null,
        order_kind: formSnapshot.order_kind || "printing",
        due_date: formSnapshot.due_date,
        owner_name: formSnapshot.owner_name,
        customer_name: formSnapshot.customer_name,
        coordinator_name: formSnapshot.coordinator_name,
        qty: qtyTotal,
        size_breakdown: sizeBreakdown,
        product_name: formSnapshot.product_name,
        colors: formSnapshot.colors,
        approved_design_url: JSON.stringify(uploadedUrls),
        approved_design_images: null,
        printing_mtrs: printingMtrs,
        order_cost: parseMoneyInput(formSnapshot.order_cost),
        printing_cost: parseMoneyInput(formSnapshot.printing_cost),
        status: "new",
        remarks: formSnapshot.remarks || null,
        created_by: session.user.id,
        is_production_order: printingOnlyAfterJobSheet
          ? false
          : Boolean(formSnapshot.is_production_order),
        expected_handover_to_printing: printingOnlyAfterJobSheet
          ? null
          : formSnapshot.is_production_order
            ? String(formSnapshot.expected_handover_to_printing).trim() || null
            : null,
        payment_method: formSnapshot.payment_method,
        payment_screenshot_url: paymentScreenshotUrl,
        delivery_method: formSnapshot.delivery_method
      };

      const { data: insertedOrder, error } = await supabase
        .from("orders")
        .insert(payload)
        .select("id")
        .single();
      if (error) {
        alert(error.message);
        return;
      }

      if (customerAssetsSnapshot.length > 0 && insertedOrder?.id) {
        try {
          await uploadOrderCustomerAssets(
            supabase,
            insertedOrder.id,
            customerAssetsSnapshot,
            session.user.id
          );
        } catch (assetErr) {
          alert(
            `Job saved, but customer file upload failed: ${
              assetErr instanceof Error ? assetErr.message : String(assetErr)
            }`
          );
        }
      }

      if (insertedOrder?.id) {
        await insertOrderAssignmentNotification(supabase, {
          coordinatorName: payload.coordinator_name,
          orderId: insertedOrder.id,
          orderDisplayId: orderIdJoined,
          assignedByUserId: session.user.id,
          profileLookup: profileLookupForAssignments
        });
      }

      await fetchOrders({ silent: true });
    } finally {
      removePendingOrder(clientKey);
      orderSubmitLockRef.current = false;
      setSavingOrder(false);
    }
  }

  async function handleCreateStickerOrder(e) {
    e.preventDefault();
    if (orderSubmitLockRef.current) return;
    const customer = String(stickerOrderForm.customer_name ?? "").trim();
    if (!customer) {
      alert("Please enter customer name.");
      return;
    }
    if (!stickerOrderForm.due_date) {
      alert("Please set the delivery date.");
      return;
    }
    if (customerAssetFiles.length === 0) {
      alert("Please upload at least one asset.");
      return;
    }
    for (const file of customerAssetFiles) {
      if (!isAllowedStickerAsset(file)) {
        alert(`File type not allowed: ${file.name}. Use PNG, PDF, JPEG, AI, CDR, or PSD.`);
        return;
      }
    }

    const formSnapshot = { ...stickerOrderForm };
    const customerAssetsSnapshot = [...customerAssetFiles];
    const qtyRaw = String(formSnapshot.qty ?? "").trim();
    const qtyParsed = qtyRaw === "" ? 0 : Number.parseInt(qtyRaw, 10);
    const qty = Number.isFinite(qtyParsed) && qtyParsed >= 0 ? qtyParsed : 0;
    const sizeText = String(formSnapshot.size ?? "").trim();
    const coordinatorName = profileDisplayName(profile) || "—";

    orderSubmitLockRef.current = true;
    setSavingStickerOrder(true);

    const pendingRow = createPendingPrintingOrder({
      customerName: customer,
      productName: sizeText || "Applicable",
      coordinatorName,
      dueDate: formSnapshot.due_date,
      qty,
      status: "pending",
      orderKind: "sticker"
    });
    const { clientKey } = pendingRow;

    setPendingOrders((prev) => [pendingRow, ...prev]);
    resetCreateOrderFormFields();
    setShowCreateForm(false);
    setCreateFormMode("printing");
    setOrdersTab("active");

    try {
      const payload = {
        order_date: todayLocalISODate(),
        order_id: null,
        order_kind: "sticker",
        due_date: formSnapshot.due_date,
        owner_name: "",
        customer_name: customer,
        coordinator_name: coordinatorName,
        qty,
        size_breakdown: {},
        product_name: sizeText || "Applicable",
        colors: [],
        approved_design_url: "[]",
        approved_design_images: null,
        printing_mtrs: 0,
        status: "pending",
        remarks: null,
        created_by: session.user.id,
        is_production_order: false,
        expected_handover_to_printing: null,
        payment_method: null,
        payment_screenshot_url: null,
        delivery_method: null
      };

      const { data: insertedOrder, error } = await supabase
        .from("orders")
        .insert(payload)
        .select("id")
        .single();
      if (error) {
        alert(error.message);
        return;
      }

      if (customerAssetsSnapshot.length > 0 && insertedOrder?.id) {
        try {
          await uploadOrderCustomerAssets(
            supabase,
            insertedOrder.id,
            customerAssetsSnapshot,
            session.user.id
          );
        } catch (assetErr) {
          alert(
            `Sticker order saved, but asset upload failed: ${
              assetErr instanceof Error ? assetErr.message : String(assetErr)
            }`
          );
        }
      }

      if (insertedOrder?.id) {
        await insertOrderAssignmentNotification(supabase, {
          coordinatorName,
          orderId: insertedOrder.id,
          orderDisplayId: "Sticker order",
          assignedByUserId: session.user.id,
          profileLookup: profileLookupForAssignments
        });
      }

      await fetchOrders({ silent: true });
    } finally {
      removePendingOrder(clientKey);
      orderSubmitLockRef.current = false;
      setSavingStickerOrder(false);
    }
  }

  async function handleCreateSamplingOrder(e) {
    e.preventDefault();
    if (orderSubmitLockRef.current) return;
    const customer = String(samplingOrderForm.customer_name ?? "").trim();
    const productName = String(samplingOrderForm.product_name ?? "").trim();
    if (!customer) {
      alert("Please enter customer name.");
      return;
    }
    if (!productName) {
      alert("Please enter product name.");
      return;
    }
    if (!samplingOrderForm.due_date) {
      alert("Please set the delivery date.");
      return;
    }
    if (samplingMockupFiles.length === 0) {
      alert("Please upload at least one mockup image.");
      return;
    }
    if (customerAssetFiles.length === 0) {
      alert("Please upload at least one asset.");
      return;
    }
    for (const file of customerAssetFiles) {
      if (!isAllowedStickerAsset(file)) {
        alert(`File type not allowed: ${file.name}. Use PNG, PDF, JPEG, AI, CDR, or PSD.`);
        return;
      }
    }

    const formSnapshot = { ...samplingOrderForm };
    const mockupFilesSnapshot = [...samplingMockupFiles];
    const customerAssetsSnapshot = [...customerAssetFiles];
    const qtyRaw = String(formSnapshot.qty ?? "").trim();
    const qtyParsed = qtyRaw === "" ? 0 : Number.parseInt(qtyRaw, 10);
    const qty = Number.isFinite(qtyParsed) && qtyParsed >= 0 ? qtyParsed : 0;
    const sizeText = String(formSnapshot.size ?? "").trim();
    const coordinatorName = profileDisplayName(profile) || "—";
    const samplingOrderId =
      String(formSnapshot.order_id ?? "").trim() || computeNextSamplingOrderId([]);

    orderSubmitLockRef.current = true;
    setSavingSamplingOrder(true);

    const pendingRow = createPendingPrintingOrder({
      orderId: samplingOrderId,
      customerName: customer,
      productName,
      coordinatorName,
      dueDate: formSnapshot.due_date,
      qty,
      status: "pending",
      orderKind: "sampling"
    });
    const { clientKey } = pendingRow;

    setPendingOrders((prev) => [pendingRow, ...prev]);
    resetCreateOrderFormFields();
    setShowCreateForm(false);
    setCreateFormMode("printing");
    setOrdersTab("active");

    try {
      const mockupUrls = [];
      for (const file of mockupFilesSnapshot) {
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
        const uploadPath = `${session.user.id}/${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("approved-designs")
          .upload(uploadPath, file, { upsert: false });
        if (uploadError) {
          alert(uploadError.message);
          return;
        }
        const { data: publicUrlData } = supabase.storage
          .from("approved-designs")
          .getPublicUrl(uploadPath);
        mockupUrls.push(publicUrlData.publicUrl);
      }

      const payload = {
        order_date: todayLocalISODate(),
        order_id: samplingOrderId,
        order_kind: "sampling",
        due_date: formSnapshot.due_date,
        owner_name: "",
        customer_name: customer,
        coordinator_name: coordinatorName,
        qty,
        size_breakdown: samplingSizeToBreakdown(sizeText),
        product_name: productName,
        colors: [],
        approved_design_url: JSON.stringify(mockupUrls),
        approved_design_images: null,
        printing_mtrs: 0,
        status: "pending",
        remarks: null,
        created_by: session.user.id,
        is_production_order: false,
        expected_handover_to_printing: null,
        payment_method: null,
        payment_screenshot_url: null,
        delivery_method: null
      };

      const { data: insertedOrder, error } = await supabase
        .from("orders")
        .insert(payload)
        .select("id")
        .single();
      if (error) {
        const msg = String(error.message || "");
        if (msg.includes("orders_order_kind_check")) {
          alert(
            `Could not save sampling order (database ${activeSupabaseRef}).\n\nHard-refresh the page (Cmd+Shift+R) and try again. If it persists, tell admin to run the latest DB migration.\n\n${msg}`
          );
        } else {
          alert(msg);
        }
        return;
      }

      if (!insertedOrder?.id) {
        alert("Could not save sampling order.");
        return;
      }

      if (customerAssetsSnapshot.length > 0) {
        try {
          await uploadOrderCustomerAssets(
            supabase,
            insertedOrder.id,
            customerAssetsSnapshot,
            session.user.id
          );
        } catch (assetErr) {
          alert(
            `Sampling order saved, but asset upload failed: ${
              assetErr instanceof Error ? assetErr.message : String(assetErr)
            }`
          );
        }
      }

      try {
        await insertOrderAssignmentNotification(supabase, {
          coordinatorName,
          orderId: insertedOrder.id,
          orderDisplayId: formatSamplingOrderIdDisplay(samplingOrderId) || "Sampling order",
          assignedByUserId: session.user.id,
          profileLookup: profileLookupForAssignments
        });
      } catch (notifyErr) {
        console.warn("Assignment notification skipped:", notifyErr);
      }

      await fetchOrders({ silent: true });
    } finally {
      removePendingOrder(clientKey);
      orderSubmitLockRef.current = false;
      setSavingSamplingOrder(false);
    }
  }

  function blankTemplateDraft() {
    return {
      name: "",
      owner_name: "",
      customer_name: "",
      coordinator_name: "",
      product_name: "",
      colors: [],
      sizes: emptySizesForm(),
      extraSizes: [],
      printing_mtrs: "0.00",
      order_cost: "",
      printing_cost: "",
      remarks: "",
      is_production_order: false,
      expected_handover_to_printing: "",
      payment_method: "",
      delivery_method: "",
      existingImagePaths: [],
      newImageFiles: []
    };
  }

  function openCreateOrderForm() {
    const defaultName = profileDisplayName(profile);
    setCreateFormMode("printing");
    setOrderForm((prev) => ({
      ...emptyOrder,
      coordinator_name: defaultName || prev.coordinator_name
    }));
    setOrderIdDraft("");
    setDesignFiles([]);
    setPaymentScreenshotFiles([]);
    setCustomerAssetFiles([]);
    setShowCreateForm(true);
    void fetchInventoryProducts();
  }

  function openCreateStickerOrderForm() {
    setCreateFormMode("sticker");
    setStickerOrderForm(emptyStickerOrderForm());
    setCustomerAssetFiles([]);
    setShowCreateForm(true);
  }

  async function openCreateSamplingOrderForm() {
    setCreateFormMode("sampling");
    setCustomerAssetFiles([]);
    setSamplingMockupFiles([]);

    let nextOrderId = computeNextSamplingOrderId([]);
    const { data: existingRows, error: idError } = await supabase
      .from("orders")
      .select("order_id")
      .eq("order_kind", "sampling");
    if (!idError && existingRows?.length) {
      nextOrderId = computeNextSamplingOrderId(existingRows.map((r) => r.order_id));
    }

    setSamplingOrderForm({
      ...emptySamplingOrderForm(),
      order_id: nextOrderId
    });
    setShowCreateForm(true);
  }

  async function openCreateProductionJobSheet(sourceOrder = null) {
    setCreateFormMode("job_sheet");
    setTrackerModule(TRACKER_MODULE_JOBSHEETS);
    setOrderForm(emptyOrder);
    setOrderIdDraft("");
    setDesignFiles([]);
    setPaymentScreenshotFiles([]);
    setCustomerAssetFiles([]);

    const today = todayLocalISODate();
    let nextOrderId = computeNextJobSheetOrderId([]);
    const { data: existingRows, error: idError } = await supabase
      .from("orders")
      .select("order_id")
      .eq("is_production_order", true);
    if (!idError && existingRows?.length) {
      nextOrderId = computeNextJobSheetOrderId(existingRows.map((r) => r.order_id));
    }

    setJobSheetForm(
      sourceOrder
        ? jobSheetFormFromOrder(sourceOrder, { nextOrderId, orderDate: today })
        : {
            ...emptyJobSheetForm(),
            order_id: nextOrderId,
            order_date: today
          }
    );
    void fetchInventoryProducts();
    setShowCreateForm(true);
  }

  async function openCreateSampleJobSheet() {
    setCreateFormMode("sample_job_sheet");
    setTrackerModule(TRACKER_MODULE_SAMPLES);
    setOrderForm(emptyOrder);
    setOrderIdDraft("");
    setDesignFiles([]);
    setPaymentScreenshotFiles([]);
    setCustomerAssetFiles([]);
    setJobSheetAdvanceProofFiles([]);
    setJobSheetPaymentProofFiles([]);
    setJobSheetApprovalImageFile(null);

    const today = todayLocalISODate();
    let nextOrderId = "SA-0001";
    try {
      nextOrderId = await fetchNextSampleJobSheetOrderId(supabase);
    } catch (e) {
      console.error(e);
    }

    setJobSheetForm({
      ...emptyJobSheetForm(),
      order_id: nextOrderId,
      order_date: today
    });
    void fetchInventoryProducts();
    setShowCreateForm(true);
  }

  async function handleCreateJobSheet(e) {
    e.preventDefault();
    if (orderSubmitLockRef.current) return;
    if (!jobSheetForm.sales_incharge_name) {
      alert("Please select sales incharge.");
      return;
    }
    if (!jobSheetForm.customer_name.trim()) {
      alert("Please enter customer name.");
      return;
    }
    if (!jobSheetForm.gender || !jobSheetForm.size_type) {
      alert("Please select gender and size type.");
      return;
    }
    if (jobSheetForm.gender !== "pets" && !jobSheetForm.product_type) {
      alert("Please select product type.");
      return;
    }
    if (!jobSheetForm.product_name.trim()) {
      alert("Please enter product name.");
      return;
    }
    if (createFormMode !== "sample_job_sheet" && !jobSheetForm.delivery_required_on) {
      alert("Please set delivery required on date.");
      return;
    }
    if (
      jobSheetForm.delivery_required_on &&
      !isJobSheetDeliveryDateAllowed(jobSheetForm.delivery_required_on)
    ) {
      alert(
        createFormMode === "sample_job_sheet"
          ? "Sampling required on must be today or a future date."
          : "Delivery required on must be today or a future date."
      );
      return;
    }
    for (const row of jobSheetForm.extraSizes ?? []) {
      const label = String(row?.label ?? "").trim().toUpperCase();
      const n = parseJobSheetSizeQty(row?.qty);
      if (n > 0 && !label) {
        alert("Enter a size name for each additional size that has a quantity.");
        return;
      }
    }
    if (jobSheetForm.regular_stock === "yes") {
      const stockItems = jobSheetForm.regularStockItems ?? [];
      if (!stockItems.length) {
        alert("Please add at least one inventory product for regular stock.");
        return;
      }
      for (const row of stockItems) {
        const qty = parseJobSheetSizeQty(row?.qty);
        if (qty <= 0) {
          alert(`Enter quantity for ${String(row?.name ?? "each regular stock product").trim() || "each product"}.`);
          return;
        }
      }
    }

    const isSampleJobSheet = createFormMode === "sample_job_sheet";
    const formSnapshot = { ...jobSheetForm };
    const fromPrintingForm = jobSheetFromPrintingFormRef.current;
    const sizeBreakdown = jobSheetSizesToBreakdown(
      formSnapshot.sizes,
      formSnapshot.extraSizes,
      formSnapshot.size_type,
      formSnapshot.gender
    );
    const fromSizes = sumJobSheetSizes(
      formSnapshot.sizes,
      formSnapshot.extraSizes,
      formSnapshot.size_type,
      formSnapshot.gender
    );
    const qty = fromSizes;
    if (qty <= 0) {
      alert("Please enter quantities in at least one size.");
      return;
    }

    const colorText = String(formSnapshot.color ?? "").trim();
    const totalAmount = calcJobSheetTotalAmount(formSnapshot.rate_per_piece, qty);
    const advanceAmount = isSampleJobSheet
      ? null
      : parseJobSheetMoney(formSnapshot.advance_amount);
    const transportCharges = isSampleJobSheet
      ? null
      : parseJobSheetMoney(formSnapshot.transport_charges);
    if (
      !isSampleJobSheet &&
      advanceAmount != null &&
      totalAmount != null &&
      advanceAmount > totalAmount
    ) {
      alert("Advance amount cannot exceed total amount.");
      return;
    }
    const totalAmountStr = totalAmount != null ? String(totalAmount) : "";
    const balanceAmount = isSampleJobSheet
      ? null
      : calcJobSheetBalanceAmount(totalAmountStr, formSnapshot.advance_amount);
    const pendingAmount = isSampleJobSheet
      ? null
      : calcJobSheetPendingAmount(
          totalAmountStr,
          formSnapshot.advance_amount,
          formSnapshot.full_paid
        );
    const fullPaid = !isSampleJobSheet && formSnapshot.full_paid === "yes";
    if (fullPaid && jobSheetPaymentProofFiles.length === 0) {
      alert("Please upload payment proof when marking the job as full paid.");
      return;
    }
    const paymentClosureAt = fullPaid
      ? formSnapshot.payment_closure_at || new Date().toISOString()
      : null;
    const advanceFilesSnapshot = [...jobSheetAdvanceProofFiles];
    const paymentFilesSnapshot = [...jobSheetPaymentProofFiles];
    const approvalFileSnapshot = jobSheetApprovalImageFile;

    const payload = {
      order_date: formSnapshot.order_date || todayLocalISODate(),
      order_id: formSnapshot.order_id,
      order_kind: isSampleJobSheet ? SAMPLE_JOB_SHEET_ORDER_KIND : "job_sheet",
      is_production_order: !isSampleJobSheet,
      status: isSampleJobSheet ? "pattern_making" : "quotation_approval",
      customer_name: formSnapshot.customer_name.trim(),
      customer_po_number: String(formSnapshot.customer_po_number ?? "").trim() || null,
      sales_incharge_name: formSnapshot.sales_incharge_name,
      coordinator_name: formSnapshot.sales_incharge_name,
      owner_name: "",
      size_type: formSnapshot.size_type,
      gender: formSnapshot.gender,
      product_type: formSnapshot.product_type,
      rate_per_piece: parseJobSheetRate(formSnapshot.rate_per_piece),
      qty,
      size_breakdown: sizeBreakdown,
      product_name: formSnapshot.product_name.trim(),
      brand: String(formSnapshot.brand ?? "").trim() || null,
      colors: colorText ? [colorText] : [],
      fabric_type: String(formSnapshot.fabric_type ?? "").trim() || null,
      branding: formSnapshot.branding === "yes",
      branding_type:
        formSnapshot.branding === "yes"
          ? String(formSnapshot.branding_type ?? "").trim() || null
          : null,
      gsm: String(formSnapshot.gsm ?? "").trim() || null,
      atta: formSnapshot.atta === "yes",
      job_sheet_regular_stock: formSnapshot.regular_stock === "yes",
      job_sheet_regular_stock_items:
        formSnapshot.regular_stock === "yes"
          ? serializeJobSheetRegularStockItems(formSnapshot.regularStockItems)
          : [],
      remarks: String(formSnapshot.comments ?? "").trim() || null,
      due_date: String(formSnapshot.delivery_required_on ?? "").trim() || null,
      order_cost: totalAmount,
      job_sheet_payment_mode: String(formSnapshot.payment_mode ?? "").trim() || null,
      job_sheet_advance_amount: advanceAmount,
      job_sheet_advance_payment_date: isSampleJobSheet
        ? null
        : String(formSnapshot.advance_payment_date ?? "").trim() || null,
      job_sheet_balance_amount: balanceAmount,
      job_sheet_pending_amount: pendingAmount,
      job_sheet_full_paid: fullPaid,
      job_sheet_payment_closure_at: paymentClosureAt,
      job_sheet_delivery_city: isSampleJobSheet
        ? null
        : String(formSnapshot.delivery_city ?? "").trim() || null,
      job_sheet_transport_charges: transportCharges,
      job_sheet_approval_date: isSampleJobSheet
        ? null
        : String(formSnapshot.approval_date ?? "").trim() || null,
      job_sheet_approved_by: isSampleJobSheet
        ? null
        : String(formSnapshot.approved_by ?? "").trim() || null,
      approved_design_url: "[]",
      printing_mtrs: 0,
      created_by: session.user.id
    };

    orderSubmitLockRef.current = true;
    setSavingJobSheet(true);

    const pendingRow = isSampleJobSheet
      ? createPendingSampleJobSheet({
          orderId: payload.order_id,
          customerName: payload.customer_name,
          productName: payload.product_name,
          coordinatorName: payload.coordinator_name,
          orderDate: payload.order_date,
          dueDate: payload.due_date,
          qty: payload.qty
        })
      : createPendingProductionOrder({
          orderId: payload.order_id,
          customerName: payload.customer_name,
          customerPoNumber: payload.customer_po_number,
          productName: payload.product_name,
          coordinatorName: payload.coordinator_name,
          dueDate: payload.due_date,
          qty: payload.qty,
          handoverDate: formSnapshot.delivery_required_on
        });
    const clientKey = pendingRow?.clientKey;

    if (pendingRow) {
      setPendingOrders((prev) => [pendingRow, ...prev]);
    }
    if (!fromPrintingForm) {
      resetCreateOrderFormFields();
      setShowCreateForm(false);
      setCreateFormMode("printing");
      setDashboardTab("production_tracker");
      setTrackerModule(isSampleJobSheet ? TRACKER_MODULE_SAMPLES : TRACKER_MODULE_JOBSHEETS);
      if (!isSampleJobSheet) setOrdersTab("active");
    }

    try {
      const orderIdToken = String(formSnapshot.order_id ?? "job-sheet").replace(/\s+/g, "-");

      async function uploadJobSheetProofFiles(bucket, files) {
        const proofUrls = [];
        for (const file of files) {
          const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
          const storagePath = `${session.user.id}/job-sheet-${orderIdToken}-${safeName}`;
          const { error: uploadError } = await supabase.storage
            .from(bucket)
            .upload(storagePath, file, { upsert: false });
          if (uploadError) {
            throw new Error(uploadError.message);
          }
          const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
          if (urlData?.publicUrl) proofUrls.push(urlData.publicUrl);
        }
        return serializePaymentProofUrls(proofUrls);
      }

      if (!isSampleJobSheet && advanceFilesSnapshot.length > 0) {
        payload.job_sheet_advance_proof_url = await uploadJobSheetProofFiles(
          "payment-screenshots",
          advanceFilesSnapshot
        );
      }

      if (paymentFilesSnapshot.length > 0) {
        payload.job_sheet_payment_proof_url = await uploadJobSheetProofFiles(
          "payment-screenshots",
          paymentFilesSnapshot
        );
      }

      if (!isSampleJobSheet && approvalFileSnapshot) {
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${approvalFileSnapshot.name.replace(/\s+/g, "-")}`;
        const storagePath = `${session.user.id}/job-sheet-${orderIdToken}-approval-${safeName}`;
        const { error: approvalUploadError } = await supabase.storage
          .from("approved-designs")
          .upload(storagePath, approvalFileSnapshot, { upsert: false });
        if (approvalUploadError) {
          throw new Error(approvalUploadError.message);
        }
        const { data: approvalUrlData } = supabase.storage
          .from("approved-designs")
          .getPublicUrl(storagePath);
        payload.job_sheet_approval_image_url = approvalUrlData?.publicUrl ?? null;
      }

      let insertedOrder = null;
      let insertError = null;
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const { data, error } = await supabase.from("orders").insert(payload).select("id").single();
        if (!error) {
          insertedOrder = data;
          insertError = null;
          break;
        }
        insertError = error;
        if (isSampleJobSheet && isSampleJobSheetOrderIdConflict(error.message)) {
          payload.order_id = await fetchNextSampleJobSheetOrderId(supabase);
          continue;
        }
        break;
      }

      if (insertError) {
        if (insertError.message?.includes("orders_customer_po_number_uidx")) {
          alert("That customer PO number is already used on another job. Enter a different PO.");
        } else if (insertError.message?.includes("orders_order_kind_check")) {
          alert(
            isSampleJobSheet
              ? "Sample job sheet order type is not enabled on the database. Apply migration 20260831060510_add_order_kind_sample_job_sheet.sql on staging."
              : "Job sheet order type is not enabled on the database. Apply migration 20260703200000_add_order_kind_job_sheet.sql."
          );
        } else {
          alert(insertError.message);
        }
        return;
      }

      if (insertedOrder?.id) {
        await insertOrderAssignmentNotification(supabase, {
          coordinatorName: payload.coordinator_name,
          orderId: insertedOrder.id,
          orderDisplayId: payload.order_id,
          assignedByUserId: session.user.id,
          profileLookup: profileLookupForAssignments
        });
      }

      await fetchOrders({ silent: true });
      closeOrderHistory();

      if (fromPrintingForm) {
        jobSheetFromPrintingFormRef.current = false;
        setJobSheetForm(emptyJobSheetForm());
        setJobSheetAdvanceProofFiles([]);
        setJobSheetPaymentProofFiles([]);
        setJobSheetApprovalImageFile(null);
        setCreateFormMode("printing");
        setPrintingFormJobSheetStatus({ jobSheetOrderId: payload.order_id });
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      if (clientKey) removePendingOrder(clientKey);
      orderSubmitLockRef.current = false;
      setSavingJobSheet(false);
    }
  }

  function openRepeatOrderPicker() {
    setTemplateEditingId(null);
    setTemplateDraft(null);
    setRepeatOrderPickerOpen(true);
    void fetchOrderTemplates();
  }

  function closeRepeatOrderPicker() {
    setRepeatOrderPickerOpen(false);
    setTemplateEditingId(null);
    setTemplateDraft(null);
  }

  async function fetchOrderTemplates() {
    if (!session?.user?.id) {
      setOrderTemplates([]);
      return;
    }
    setLoadingOrderTemplates(true);
    try {
      const { data, error } = await supabase
        .from("order_templates")
        .select(
          "id, user_id, name, owner_name, customer_name, coordinator_name, product_name, colors, size_breakdown, printing_mtrs, order_cost, printing_cost, remarks, is_production_order, expected_handover_to_printing, payment_method, delivery_method, image_paths, updated_at"
        )
        .order("updated_at", { ascending: false });
      if (error) throw new Error(error.message);
      setOrderTemplates(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingOrderTemplates(false);
    }
  }

  function startNewTemplate() {
    setTemplateEditingId("new");
    setTemplateDraft(blankTemplateDraft());
  }

  function startEditTemplate(template) {
    const { sizes, extraSizes } = sizeBreakdownToForm(template.size_breakdown);
    setTemplateEditingId(template.id);
    setTemplateDraft({
      name: template.name ?? "",
      owner_name: template.owner_name ?? "",
      customer_name: template.customer_name ?? "",
      coordinator_name: template.coordinator_name ?? "",
      product_name: template.product_name ?? "",
      colors: Array.isArray(template.colors) ? [...template.colors] : [],
      sizes,
      extraSizes,
      printing_mtrs:
        template.printing_mtrs != null && template.printing_mtrs !== ""
          ? String(template.printing_mtrs)
          : "0.00",
      order_cost:
        template.order_cost != null && template.order_cost !== ""
          ? String(template.order_cost)
          : "",
      printing_cost:
        template.printing_cost != null && template.printing_cost !== ""
          ? String(template.printing_cost)
          : "",
      remarks: template.remarks ?? "",
      is_production_order: Boolean(template.is_production_order),
      expected_handover_to_printing: template.expected_handover_to_printing ?? "",
      payment_method: template.payment_method ?? "",
      delivery_method: template.delivery_method ?? "",
      existingImagePaths: Array.isArray(template.image_paths)
        ? [...template.image_paths]
        : [],
      newImageFiles: []
    });
  }

  function cancelTemplateDraft() {
    setTemplateEditingId(null);
    setTemplateDraft(null);
  }

  function updateTemplateDraft(patch) {
    setTemplateDraft((prev) => ({ ...(prev ?? blankTemplateDraft()), ...patch }));
  }

  function updateTemplateDraftSize(key, value) {
    setTemplateDraft((prev) => ({
      ...(prev ?? blankTemplateDraft()),
      sizes: { ...(prev?.sizes ?? emptySizesForm()), [key]: value }
    }));
  }

  function addTemplateExtraSize() {
    setTemplateDraft((prev) => ({
      ...(prev ?? blankTemplateDraft()),
      extraSizes: [...(prev?.extraSizes ?? []), newExtraSizeRow()]
    }));
  }

  function updateTemplateExtraSize(id, patch) {
    setTemplateDraft((prev) => ({
      ...(prev ?? blankTemplateDraft()),
      extraSizes: (prev?.extraSizes ?? []).map((row) =>
        row.id === id ? { ...row, ...patch } : row
      )
    }));
  }

  function removeTemplateExtraSize(id) {
    setTemplateDraft((prev) => ({
      ...(prev ?? blankTemplateDraft()),
      extraSizes: (prev?.extraSizes ?? []).filter((row) => row.id !== id)
    }));
  }

  function handleTemplateImageFiles(files) {
    const incoming = Array.from(files ?? []).filter((f) => f && f.type?.startsWith("image/"));
    if (!incoming.length) return;
    setTemplateDraft((prev) => ({
      ...(prev ?? blankTemplateDraft()),
      newImageFiles: [...(prev?.newImageFiles ?? []), ...incoming]
    }));
  }

  function removeTemplateNewImage(index) {
    setTemplateDraft((prev) => ({
      ...(prev ?? blankTemplateDraft()),
      newImageFiles: (prev?.newImageFiles ?? []).filter((_, i) => i !== index)
    }));
  }

  function removeTemplateExistingImage(path) {
    setTemplateDraft((prev) => ({
      ...(prev ?? blankTemplateDraft()),
      existingImagePaths: (prev?.existingImagePaths ?? []).filter((p) => p !== path)
    }));
  }

  function templateImagePublicUrl(path) {
    if (!path) return null;
    const { data } = supabase.storage.from("order-template-images").getPublicUrl(path);
    return data?.publicUrl ?? null;
  }

  async function handleSaveTemplate(e) {
    e?.preventDefault?.();
    const draft = templateDraft;
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) {
      alert("Give the template a name (e.g. customer + product).");
      return;
    }
    const uid = session?.user?.id;
    if (!uid) {
      alert("You must be signed in to save a template.");
      return;
    }
    const colors = Array.isArray(draft.colors) ? draft.colors.filter(Boolean) : [];
    const size_breakdown = sizesFormToBreakdown(draft.sizes, draft.extraSizes);
    const mtrsNum = Number.parseFloat(String(draft.printing_mtrs).replace(",", "."));
    const printing_mtrs = Number.isFinite(mtrsNum) ? mtrsNum : 0;
    const expectedDate = draft.is_production_order
      ? String(draft.expected_handover_to_printing ?? "").trim() || null
      : null;
    const payload = {
      name,
      owner_name: draft.owner_name.trim() || null,
      customer_name: draft.customer_name.trim() || null,
      coordinator_name: draft.coordinator_name.trim() || null,
      product_name: draft.product_name.trim() || null,
      colors,
      size_breakdown,
      printing_mtrs,
      order_cost: parseMoneyInput(draft.order_cost),
      printing_cost: parseMoneyInput(draft.printing_cost),
      remarks: draft.remarks.trim() || null,
      is_production_order: Boolean(draft.is_production_order),
      expected_handover_to_printing: expectedDate,
      payment_method: draft.payment_method || null,
      delivery_method: draft.delivery_method || null
    };

    setSavingTemplate(true);
    try {
      let templateRow;
      if (templateEditingId && templateEditingId !== "new") {
        const { data, error } = await supabase
          .from("order_templates")
          .update(payload)
          .eq("id", templateEditingId)
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        templateRow = data;
      } else {
        const { data, error } = await supabase
          .from("order_templates")
          .insert({ ...payload, user_id: uid })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        templateRow = data;
      }

      const templateId = templateRow?.id;
      const existingPaths = draft.existingImagePaths ?? [];
      const originalTemplate = orderTemplates.find((t) => t.id === templateEditingId);
      const originalPaths = Array.isArray(originalTemplate?.image_paths)
        ? originalTemplate.image_paths
        : [];
      const removedPaths = originalPaths.filter((p) => !existingPaths.includes(p));
      if (removedPaths.length) {
        await supabase.storage.from("order-template-images").remove(removedPaths);
      }

      const uploadedPaths = [];
      for (const file of draft.newImageFiles ?? []) {
        if (!file) continue;
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
        const path = `${uid}/${templateId}/${safeName}`;
        const { error: upErr } = await supabase.storage
          .from("order-template-images")
          .upload(path, file, { upsert: false });
        if (upErr) throw new Error(upErr.message);
        uploadedPaths.push(path);
      }

      const finalImagePaths = [...existingPaths, ...uploadedPaths];
      if (
        finalImagePaths.length !== originalPaths.length ||
        finalImagePaths.some((p, i) => p !== originalPaths[i])
      ) {
        const { error: updErr } = await supabase
          .from("order_templates")
          .update({ image_paths: finalImagePaths })
          .eq("id", templateId);
        if (updErr) throw new Error(updErr.message);
      }

      await fetchOrderTemplates();
      setTemplateEditingId(null);
      setTemplateDraft(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleDeleteTemplate(template) {
    if (!template?.id) return;
    if (!window.confirm(`Delete template "${template.name}"? This cannot be undone.`)) return;
    try {
      const paths = Array.isArray(template.image_paths) ? template.image_paths : [];
      if (paths.length) {
        await supabase.storage.from("order-template-images").remove(paths);
      }
      const { error } = await supabase
        .from("order_templates")
        .delete()
        .eq("id", template.id);
      if (error) throw new Error(error.message);
      await fetchOrderTemplates();
      if (templateEditingId === template.id) {
        setTemplateEditingId(null);
        setTemplateDraft(null);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleUseTemplate(template) {
    if (!template) return;
    const { sizes, extraSizes } = sizeBreakdownToForm(template.size_breakdown);
    setOrderForm({
      ...emptyOrder,
      owner_name: template.owner_name ?? "",
      customer_name: template.customer_name ?? "",
      coordinator_name: template.coordinator_name ?? "",
      sizes,
      extraSizes,
      product_name: template.product_name ?? "",
      colors: Array.isArray(template.colors) ? template.colors : [],
      printing_mtrs:
        template.printing_mtrs != null && template.printing_mtrs !== ""
          ? String(template.printing_mtrs)
          : "0.00",
      order_cost:
        template.order_cost != null && template.order_cost !== ""
          ? String(template.order_cost)
          : "",
      printing_cost:
        template.printing_cost != null && template.printing_cost !== ""
          ? String(template.printing_cost)
          : "",
      remarks: template.remarks ?? "",
      is_production_order: Boolean(template.is_production_order),
      expected_handover_to_printing: template.expected_handover_to_printing ?? "",
      payment_method: template.payment_method ?? "",
      delivery_method: template.delivery_method ?? ""
    });
    setDesignFiles([]);
    setPaymentScreenshotFiles([]);

    const paths = Array.isArray(template.image_paths) ? template.image_paths : [];
    if (paths.length) {
      try {
        const fetched = await Promise.all(
          paths.map(async (path) => {
            const url = templateImagePublicUrl(path);
            if (!url) return null;
            const res = await fetch(url);
            if (!res.ok) return null;
            const blob = await res.blob();
            const baseName = path.split("/").pop() || `template-image-${Date.now()}`;
            return new File([blob], baseName, { type: blob.type || "image/png" });
          })
        );
        setCustomerAssetFiles(fetched.filter(Boolean));
      } catch {
        setCustomerAssetFiles([]);
      }
    } else {
      setCustomerAssetFiles([]);
    }

    setRepeatOrderPickerOpen(false);
    setTemplateEditingId(null);
    setTemplateDraft(null);
    setCreateFormMode("printing");
    setShowCreateForm(true);
  }

  async function addMasterListEntry(table, name, { missingTableMessage } = {}) {
    const trimmed = String(name ?? "").trim();
    if (!trimmed) return { error: "Name is required." };
    const { data, error } = await supabase.from(table).insert({ name: trimmed }).select("id, name").single();
    if (error) {
      if (error.message?.includes("Could not find the table") && !isSchemaCacheError(error.message)) {
        if (missingTableMessage) alert(missingTableMessage);
        if (table === "sales_incharges") setSalesInchargeTableMissing(true);
        else setMasterTableMissing(true);
      }
      return { error: error.message };
    }
    await fetchMasters();
    return { value: data.name, name: data.name, id: data.id };
  }

  async function handleAddOwner() {
    const result = await addMasterListEntry("owners", newOwnerName, {
      missingTableMessage:
        "Owners/Coordinators tables are missing in Supabase. Please run the updated supabase/schema.sql first."
    });
    if (result.error) {
      if (!result.error.includes("Could not find the table")) alert(result.error);
      return;
    }
    setNewOwnerName("");
  }

  async function handleDeleteOwner(owner) {
    const ok = window.confirm(`Remove owner "${owner.name}"?`);
    if (!ok) return;
    const { error } = await supabase.from("owners").delete().eq("id", owner.id);
    if (error) {
      alert(error.message);
      return;
    }
    fetchMasters();
  }

  async function handleAddCoordinator() {
    const result = await addMasterListEntry("coordinators", newCoordinatorName, {
      missingTableMessage:
        "Owners/Coordinators tables are missing in Supabase. Please run the updated supabase/schema.sql first."
    });
    if (result.error) {
      if (!result.error.includes("Could not find the table")) alert(result.error);
      return;
    }
    setNewCoordinatorName("");
  }

  async function handleDeleteCoordinator(coordinator) {
    const ok = window.confirm(`Remove coordinator "${coordinator.name}"?`);
    if (!ok) return;
    const { error } = await supabase.from("coordinators").delete().eq("id", coordinator.id);
    if (error) {
      alert(error.message);
      return;
    }
    fetchMasters();
  }

  async function handleAddSalesIncharge() {
    const result = await addMasterListEntry("sales_incharges", newSalesInchargeName, {
      missingTableMessage:
        "Sales incharges table is missing. Run supabase/migrations/20260613120000_add_job_sheet_fields.sql on your project."
    });
    if (result.error) {
      if (!result.error.includes("Could not find the table")) alert(result.error);
      return;
    }
    setNewSalesInchargeName("");
  }

  const addOwnerFromDropdown = useCallback(
    (name) =>
      addMasterListEntry("owners", name, {
        missingTableMessage:
          "Owners/Coordinators tables are missing in Supabase. Please run the updated supabase/schema.sql first."
      }),
    []
  );

  const addCoordinatorFromDropdown = useCallback(
    (name) =>
      addMasterListEntry("coordinators", name, {
        missingTableMessage:
          "Owners/Coordinators tables are missing in Supabase. Please run the updated supabase/schema.sql first."
      }),
    []
  );

  const addSalesInchargeFromDropdown = useCallback(
    (name) =>
      addMasterListEntry("sales_incharges", name, {
        missingTableMessage:
          "Sales incharges table is missing. Run supabase/migrations/20260613120000_add_job_sheet_fields.sql on your project."
      }),
    []
  );

  async function handleDeleteSalesIncharge(row) {
    const ok = window.confirm(`Remove sales incharge "${row.name}"?`);
    if (!ok) return;
    const { error } = await supabase.from("sales_incharges").delete().eq("id", row.id);
    if (error) {
      alert(error.message);
      return;
    }
    fetchMasters();
  }

  function isInSelectedDateRange(orderDate) {
    if (!dateFrom && !dateTo) return true;
    if (!orderDate) return false;
    if (dateFrom && orderDate < dateFrom) return false;
    if (dateTo && orderDate > dateTo) return false;
    return true;
  }

  function toCsvValue(value) {
    const raw = value == null ? "" : String(value);
    const escaped = raw.replace(/"/g, '""');
    return `"${escaped}"`;
  }

  function formatDateForCsv(value) {
    if (!value) return "";
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-GB");
  }

  function updatePermissionDraft(viewerId, fieldKey, checked) {
    setPermissionDrafts((prev) => {
      const base = prev[viewerId] ?? hydrateDraftFromPermission(viewerPermissions[viewerId] ?? {});
      return {
        ...prev,
        [viewerId]: { ...base, [fieldKey]: checked }
      };
    });
  }

  function updateSidebarTabDraft(viewerId, tabId, checked) {
    setPermissionDrafts((prev) => {
      const base = prev[viewerId] ?? hydrateDraftFromPermission(viewerPermissions[viewerId] ?? {});
      const sidebar_tabs = {
        ...(base.sidebar_tabs ?? defaultSidebarTabFlags(DASHBOARD_GRANTABLE_SIDEBAR)),
        [tabId]: checked
      };
      const sidebar_edit_tabs = {
        ...(base.sidebar_edit_tabs ?? base.sidebar_tabs ?? defaultSidebarTabFlags(DASHBOARD_GRANTABLE_SIDEBAR)),
        [tabId]: checked ? base.sidebar_edit_tabs?.[tabId] !== false : false
      };
      if (checked && base.sidebar_edit_tabs?.[tabId] !== false) {
        sidebar_edit_tabs[tabId] = true;
      }
      return {
        ...prev,
        [viewerId]: { ...base, sidebar_tabs, sidebar_edit_tabs }
      };
    });
  }

  function updateSidebarEditTabDraft(viewerId, tabId, checked) {
    setPermissionDrafts((prev) => {
      const base = prev[viewerId] ?? hydrateDraftFromPermission(viewerPermissions[viewerId] ?? {});
      return {
        ...prev,
        [viewerId]: {
          ...base,
          sidebar_edit_tabs: {
            ...(base.sidebar_edit_tabs ?? base.sidebar_tabs ?? defaultSidebarTabFlags(DASHBOARD_GRANTABLE_SIDEBAR)),
            [tabId]: checked
          }
        }
      };
    });
  }

  function updateNewUserSidebarTab(tabId, checked) {
    setNewUserForm((prev) => {
      const sidebar_tabs = {
        ...(prev.permissions.sidebar_tabs ?? defaultSidebarTabFlags(DASHBOARD_GRANTABLE_SIDEBAR)),
        [tabId]: checked
      };
      const sidebar_edit_tabs = {
        ...(prev.permissions.sidebar_edit_tabs ?? prev.permissions.sidebar_tabs ?? defaultSidebarTabFlags(DASHBOARD_GRANTABLE_SIDEBAR)),
        [tabId]: checked ? prev.permissions.sidebar_edit_tabs?.[tabId] !== false : false
      };
      if (checked) sidebar_edit_tabs[tabId] = true;
      return {
        ...prev,
        permissions: { ...prev.permissions, sidebar_tabs, sidebar_edit_tabs }
      };
    });
  }

  function updateNewUserSidebarEditTab(tabId, checked) {
    setNewUserForm((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        sidebar_edit_tabs: {
          ...(prev.permissions.sidebar_edit_tabs ?? prev.permissions.sidebar_tabs ?? defaultSidebarTabFlags(DASHBOARD_GRANTABLE_SIDEBAR)),
          [tabId]: checked
        }
      }
    }));
  }

  async function handleSaveViewerRow(viewerId) {
    const viewer = viewerProfiles.find((v) => v.id === viewerId);
    const rawName =
      viewerNameDrafts[viewerId] !== undefined ? viewerNameDrafts[viewerId] : (viewer?.full_name ?? "");
    const fullName = String(rawName).trim();
    const rawDept =
      viewerDepartmentDrafts[viewerId] !== undefined
        ? viewerDepartmentDrafts[viewerId]
        : (viewer?.department ?? "");
    const department = String(rawDept).trim();
    const rawJobRole =
      viewerJobRoleDrafts[viewerId] !== undefined
        ? viewerJobRoleDrafts[viewerId]
        : (viewer?.job_role ?? "");
    const job_role = String(rawJobRole).trim();
    const rawEmployeeId =
      viewerEmployeeIdDrafts[viewerId] !== undefined
        ? viewerEmployeeIdDrafts[viewerId]
        : (viewer?.employee_id ?? "");
    const employee_id = String(rawEmployeeId).trim();
    const draft = permissionDrafts[viewerId] ?? hydrateDraftFromPermission(viewerPermissions[viewerId] ?? {});
    const toneEnabled =
      viewerToneDrafts[viewerId] !== undefined
        ? Boolean(viewerToneDrafts[viewerId])
        : viewer?.status_tones_enabled !== false;
    const isActive =
      viewerActiveDrafts[viewerId] !== undefined
        ? Boolean(viewerActiveDrafts[viewerId])
        : viewerIsActive(viewer);

    const { error: nameErr } = await supabase
      .from("profiles")
      .update({
        full_name: fullName || null,
        department: department || null,
        job_role: job_role || null,
        employee_id: employee_id || null,
        is_active: isActive,
        status_tones_enabled: toneEnabled
      })
      .eq("id", viewerId);
    if (nameErr) {
      alert(nameErr.message);
      return;
    }

    if (editingViewerAvatarFile) {
      setAvatarUploading(true);
      try {
        await uploadProfileAvatar(viewerId, editingViewerAvatarFile);
        setEditingViewerAvatarFile(null);
        setEditingViewerAvatarPreview("");
        setEditingViewerPresetAvatarId(null);
        if (viewerId === session?.user?.id) {
          await fetchProfile(session.user);
        }
      } catch (avatarErr) {
        alert(avatarErr instanceof Error ? avatarErr.message : String(avatarErr));
        setAvatarUploading(false);
        return;
      }
      setAvatarUploading(false);
    } else if (editingViewerPresetAvatarId) {
      setAvatarUploading(true);
      try {
        await setProfilePresetAvatar(viewerId, editingViewerPresetAvatarId);
        setEditingViewerPresetAvatarId(null);
        if (viewerId === session?.user?.id) {
          await fetchProfile(session.user);
        }
      } catch (avatarErr) {
        alert(avatarErr instanceof Error ? avatarErr.message : String(avatarErr));
        setAvatarUploading(false);
        return;
      }
      setAvatarUploading(false);
    }

    if (profileAccessRole(viewer) !== "admin") {
      const nextSupportAdmin =
        supportAdminDrafts[viewerId] !== undefined
          ? Boolean(supportAdminDrafts[viewerId])
          : supportAdminIdSet.has(viewerId);
      if (nextSupportAdmin !== supportAdminIdSet.has(viewerId)) {
        try {
          await setSupportAdminMember({
            userId: viewerId,
            member: nextSupportAdmin,
            grantedBy: session?.user?.id
          });
        } catch (saErr) {
          alert(saErr instanceof Error ? saErr.message : String(saErr));
          return;
        }
      }
      const { error: permErr } = await supabase.from("profile_order_permissions").upsert(
        {
          user_id: viewerId,
          ...permissionRowFromDraft(draft),
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_id" }
      );
      if (permErr) {
        alert(permErr.message);
        return;
      }
    }

    setViewerNameDrafts((prev) => {
      const next = { ...prev };
      delete next[viewerId];
      return next;
    });
    setViewerDepartmentDrafts((prev) => {
      const next = { ...prev };
      delete next[viewerId];
      return next;
    });
    setViewerJobRoleDrafts((prev) => {
      const next = { ...prev };
      delete next[viewerId];
      return next;
    });
    setViewerEmployeeIdDrafts((prev) => {
      const next = { ...prev };
      delete next[viewerId];
      return next;
    });
    setViewerActiveDrafts((prev) => {
      const next = { ...prev };
      delete next[viewerId];
      return next;
    });
    setViewerToneDrafts((prev) => {
      const next = { ...prev };
      delete next[viewerId];
      return next;
    });
    setSupportAdminDrafts((prev) => {
      const next = { ...prev };
      delete next[viewerId];
      return next;
    });
    await loadSupportAdmins();
    const refreshed = await fetchViewersAndPermissions();
    if (dashboardTab === ADMIN_DASHBOARD_TAB.id && refreshed?.viewerPermissions) {
      setPermissionDrafts((prev) => ({
        ...prev,
        [viewerId]: hydrateDraftFromPermission(refreshed.viewerPermissions[viewerId] ?? {})
      }));
    }
    if (editingViewerId === viewerId) {
      closeViewerEdit();
    }
  }

  function openViewerEdit(viewer) {
    if (!viewer?.id) return;
    const id = viewer.id;
    setEditingViewerId(id);
    setEditingViewerAvatarFile(null);
    setEditingViewerAvatarPreview("");
    setEditingViewerPresetAvatarId(null);
    const presetFromPath = viewer.avatar_path?.startsWith("preset:")
      ? viewer.avatar_path.slice("preset:".length)
      : null;
    setEditingViewerPresetAvatarId(presetFromPath);
    setViewerNameDrafts((prev) => ({ ...prev, [id]: prev[id] ?? viewer.full_name ?? "" }));
    setViewerEmployeeIdDrafts((prev) => ({ ...prev, [id]: prev[id] ?? viewer.employee_id ?? "" }));
    setViewerDepartmentDrafts((prev) => ({ ...prev, [id]: prev[id] ?? viewer.department ?? "" }));
    setViewerJobRoleDrafts((prev) => ({ ...prev, [id]: prev[id] ?? viewer.job_role ?? "" }));
    setViewerToneDrafts((prev) => ({
      ...prev,
      [id]: prev[id] !== undefined ? Boolean(prev[id]) : viewer.status_tones_enabled !== false
    }));
    setViewerActiveDrafts((prev) => ({
      ...prev,
      [id]: prev[id] !== undefined ? Boolean(prev[id]) : viewerIsActive(viewer)
    }));
    setSupportAdminDrafts((prev) => ({
      ...prev,
      [id]: prev[id] !== undefined ? Boolean(prev[id]) : supportAdminIdSet.has(id)
    }));
    setPermissionDrafts((prev) => ({
      ...prev,
      [id]: prev[id] ?? hydrateDraftFromPermission(viewerPermissions[id] ?? {})
    }));
  }

  function closeViewerEdit() {
    setEditingViewerId(null);
    setEditingViewerAvatarFile(null);
    setEditingViewerAvatarPreview("");
    setEditingViewerPresetAvatarId(null);
  }

  async function handleResetViewerPermissions(userId) {
    const ok = window.confirm(
      "Reset saved permissions for this user? Order field access, sidebar view/edit access will return to defaults until set again."
    );
    if (!ok) return;
    const { error } = await supabase.from("profile_order_permissions").delete().eq("user_id", userId);
    if (error) {
      alert(error.message);
      return;
    }
    const refreshed = await fetchViewersAndPermissions();
    if (dashboardTab === ADMIN_DASHBOARD_TAB.id && refreshed?.viewerPermissions) {
      setPermissionDrafts((prev) => ({
        ...prev,
        [userId]: hydrateDraftFromPermission(refreshed.viewerPermissions[userId] ?? {})
      }));
    }
  }

  function updateNewUserPermission(fieldKey, checked) {
    setNewUserForm((prev) => ({
      ...prev,
      permissions: { ...prev.permissions, [fieldKey]: checked }
    }));
  }

  function resetNewUserForm() {
    setCreateUserInnerTab("details");
    setNewUserForm({
      email: "",
      password: "",
      full_name: "",
      department: "",
      job_role: "",
      employee_id: "",
      role: "viewer",
      status_tones_enabled: true,
      permissions: defaultNewUserPermissions()
    });
    setNewUserAvatarFile(null);
    setNewUserAvatarPreview("");
    setNewUserPresetAvatarId(null);
  }

  async function handleCreateUser(e) {
    e?.preventDefault?.();
    setCreateUserError("");
    setCreateUserSuccess("");

    const email = newUserForm.email.trim().toLowerCase();
    const password = newUserForm.password;
    const fullName = newUserForm.full_name.trim();
    const department = newUserForm.department.trim();
    const job_role = newUserForm.job_role.trim();
    const employee_id = newUserForm.employee_id.trim();
    const role = newUserForm.role === "admin" ? "admin" : "viewer";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCreateUserError("Enter a valid email.");
      return;
    }
    if (!password || password.length < 6) {
      setCreateUserError("Password must be at least 6 characters.");
      return;
    }

    setCreatingUser(true);
    try {
      const result = await invokeAdminEdgeFunction("admin-create-user", {
        email,
        password,
        full_name: fullName,
        department,
        job_role,
        employee_id,
        role,
        status_tones_enabled: newUserForm.status_tones_enabled !== false,
        permissions: role === "viewer" ? permissionRowFromDraft(newUserForm.permissions) : {}
      });
      if (newUserAvatarFile && result?.user_id) {
        setAvatarUploading(true);
        try {
          await uploadProfileAvatar(result.user_id, newUserAvatarFile);
        } catch (avatarErr) {
          setCreateUserError(
            avatarErr instanceof Error ? avatarErr.message : String(avatarErr)
          );
        } finally {
          setAvatarUploading(false);
        }
      } else if (newUserPresetAvatarId && result?.user_id) {
        setAvatarUploading(true);
        try {
          await setProfilePresetAvatar(result.user_id, newUserPresetAvatarId);
        } catch (avatarErr) {
          setCreateUserError(
            avatarErr instanceof Error ? avatarErr.message : String(avatarErr)
          );
        } finally {
          setAvatarUploading(false);
        }
      }
      if (result?.recovered) {
        setCreateUserSuccess(
          `Recovered ${email}: linked missing profile and set password. User should now appear in the list.`
        );
      } else if (result?.updated) {
        setCreateUserSuccess(`Updated existing user ${email} (password and profile refreshed).`);
      } else {
        setCreateUserSuccess(`User ${email} created as ${role}.`);
      }
      resetNewUserForm();
      await fetchViewersAndPermissions();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/already|in use|registered/i.test(msg)) {
        setCreateUserError(
          `${msg}\n\nIf this user should appear in the viewer list, submit Create user again with the same email and a new password — the server will link the missing profile. Ensure you are on production (not staging).`
        );
      } else {
        setCreateUserError(msg);
      }
    } finally {
      setCreatingUser(false);
    }
  }

  function openResetPassword(userId) {
    setResetPasswordDrafts((prev) => ({ ...prev, [userId]: "" }));
  }

  function cancelResetPassword(userId) {
    setResetPasswordDrafts((prev) => {
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  }

  async function handleResetPassword(userId) {
    const newPassword = String(resetPasswordDrafts[userId] ?? "");
    if (newPassword.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }
    const ok = window.confirm("Reset password for this user? They will need to use the new password to sign in.");
    if (!ok) return;
    setResettingPasswordFor(userId);
    try {
      await invokeAdminEdgeFunction("admin-reset-password", {
        user_id: userId,
        password: newPassword
      });
      cancelResetPassword(userId);
      alert("Password updated.");
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setResettingPasswordFor(null);
    }
  }

  async function handleRemoveUser(viewer) {
    if (!viewer?.id) return;
    if (viewer.id === session?.user?.id) {
      alert("You cannot remove your own account while signed in.");
      return;
    }
    const targetEmail = (viewer.email ?? "").trim();
    const promptMsg = targetEmail
      ? `Type the user's email to confirm removal:\n${targetEmail}\n\nThis will revoke their access and delete their profile and field permissions. Orders they created will stay but no longer be linked to a user.`
      : `Type "DELETE" to confirm removing this user. This will revoke their access and delete their profile and field permissions.`;
    const expected = targetEmail || "DELETE";
    const typed = window.prompt(promptMsg, "");
    if (typed == null) return;
    if (typed.trim().toLowerCase() !== expected.toLowerCase()) {
      alert("Confirmation did not match — user was not removed.");
      return;
    }
    setRemovingUserId(viewer.id);
    try {
      await invokeAdminEdgeFunction("admin-delete-user", { user_id: viewer.id });
      await fetchViewersAndPermissions();
      if (editingViewerId === viewer.id) {
        closeViewerEdit();
      }
      alert(`User ${targetEmail || viewer.id} removed.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setRemovingUserId(null);
    }
  }

  function handleExportCsv() {
    if (!dateFrom || !dateTo) {
      alert("Please select both From and To dates for export.");
      return;
    }
    if (sortedFilteredOrders.length === 0) {
      alert("No data available for selected date range.");
      return;
    }

    const headers = [
      "Order Date",
      "Order ID",
      "Delivery Date",
      "Owner",
      "Customer Name",
      "Coordinator",
      "Qty",
      "Sizes (XS–3XL)",
      "Product Name",
      "Colors",
      "Approved design images",
      "Printing Mtrs",
      "Production order",
      "Expected Handover to Printing",
      "Payment method",
      "Delivery",
      "Received date & time to printing",
      "Status",
      "Remarks"
    ];

    const rows = sortedFilteredOrders.map((order) => [
      formatDateForCsv(order.order_date),
      order.order_id ?? "",
      formatDateForCsv(order.due_date),
      order.owner_name,
      order.customer_name,
      order.coordinator_name,
      order.qty,
      formatSizeBreakdownSummary(order.size_breakdown),
      order.product_name,
      Array.isArray(order.colors) ? order.colors.join(" | ") : "",
      parseDesignUrls(order.approved_design_images).join(" | "),
      order.printing_mtrs,
      order.is_production_order ? "Yes" : "No",
      order.is_production_order && order.expected_handover_to_printing
        ? formatDateForCsv(order.expected_handover_to_printing)
        : "",
      paymentMethodLabel(order.payment_method),
      deliveryMethodLabel(order.delivery_method),
      order.received_at_printing ? new Date(order.received_at_printing).toISOString() : "",
      STAGE_LABEL[order.status] ?? order.status,
      order.remarks ?? ""
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map((value) => toCsvValue(value)).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `printing-orders-${dateFrom}-to-${dateTo}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleDeleteOrder(order) {
    const ok = window.confirm(
      `Permanently delete this job?\n${order.customer_name} · ${order.order_date} · Qty ${order.qty}`
    );
    if (!ok) return;
    const { error } = await supabase.from("orders").delete().eq("id", order.id);
    if (error) {
      alert(error.message);
      return;
    }
    setOrders((prev) => prev.filter((o) => o.id !== order.id));
    if (viewOrderTarget?.id === order.id) closeViewOrder();
    fetchOrders();
  }

  async function openOrderHistory(order) {
    setOrderHistoryTarget(order);
    setOrderHistoryEntries([]);
    setOrderHistoryError("");
    setOrderHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from("order_activity_log")
        .select("id, event_type, message, meta, actor_label, created_at")
        .eq("order_id", order.id)
        .neq("event_type", "mockups_uploaded")
        .order("created_at", { ascending: false });
      if (error) {
        if (error.message?.includes("order_activity_log") || error.code === "42P01") {
          setOrderHistoryError(
            "Activity log table not found. Run migration supabase/migrations/20260520180000_add_order_activity_log.sql in Supabase SQL Editor."
          );
        } else {
          setOrderHistoryError(error.message);
        }
        return;
      }
      setOrderHistoryEntries(data ?? []);
    } finally {
      setOrderHistoryLoading(false);
    }
  }

  function closeOrderHistory() {
    setOrderHistoryTarget(null);
    setOrderHistoryEntries([]);
    setOrderHistoryError("");
  }

  function openViewOrder(order) {
    if (order?._isPending) return;
    if (showCreateForm) {
      setShowCreateForm(false);
      setCreateFormMode("printing");
    }
    setViewOrderTarget(order);
    setViewOrderFromTab(dashboardTab);
    if (order?.id) {
      void hydrateOrderDetail(order.id);
    }
  }

  async function hydrateOrderDetail(orderId) {
    const { data, error } = await supabase
      .from("orders")
      .select(ORDERS_FULL_SELECT)
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) {
      if (error) console.error(error.message);
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (String(o.id) === String(orderId) ? { ...o, ...data } : o))
    );
    setViewOrderTarget((prev) =>
      prev && String(prev.id) === String(orderId) ? { ...prev, ...data } : prev
    );
  }

  async function handleNotificationAssignmentOpen(item) {
    if (!item?.order_id) return;
    let order = orders.find((o) => o.id === item.order_id);
    if (!order) {
      const { data } = await supabase
        .from("orders")
        .select(ORDERS_FULL_SELECT)
        .eq("id", item.order_id)
        .maybeSingle();
      order = data ?? null;
    }
    if (!order) return;
    selectDashboardTab("printing");
    window.setTimeout(() => openViewOrder(order), 60);
  }

  async function handleNotificationInwardOpen(item) {
    if (!item?.inward_entry_id) return;
    selectDashboardTab("dispatch");
    setPendingDispatchSubview("inward");
    setPendingInwardEntryId(item.inward_entry_id);
  }

  function handleNotificationPrintingInventoryOpen() {
    selectDashboardTab("printing");
    setOrdersTab("print_queue");
    setPrintingDeptSubview("inventory");
  }

  function handleOpenDashboardNotification(item) {
    if (!item) return;
    if (item.kind === "ops_briefing") {
      selectDashboardTab("home");
      return;
    }
    if (item.kind === "goal_task") {
      selectDashboardTab("goals");
      return;
    }
    if (item.kind === "order_status") {
      void handleNotificationAssignmentOpen({ order_id: item.order_id });
      return;
    }
    if (item.kind === "inward") {
      void handleNotificationInwardOpen(item);
      return;
    }
    if (item.kind === "printing_inventory") {
      handleNotificationPrintingInventoryOpen();
      return;
    }
    if (item.kind === "enquiry") {
      selectDashboardTab("enquiry");
      return;
    }
    void handleNotificationAssignmentOpen(item);
  }

  function closeViewOrder() {
    closePreview();
    setViewOrderTarget(null);
    setViewOrderFromTab(null);
    closeOrderHistory();
  }

  async function refreshOrderHistory() {
    if (!orderHistoryTarget) return;
    await openOrderHistory(orderHistoryTarget);
  }

  async function handleMarkComplete(order, options = {}) {
    if (!isAdminUser || order.is_complete) return false;
    if (!options.skipConfirm) {
      const ok = window.confirm(
        `Mark this job as complete?\n${order.customer_name} · ${order.order_date} · Qty ${order.qty}`
      );
      if (!ok) return false;
    }
    const completeSample = isSampleJobSheetOrder(order);
    const payload = completeSample
      ? { is_complete: true, status: SAMPLE_JOB_SHEET_COMPLETE_STATUS }
      : { is_complete: true };
    const { error } = await supabase.from("orders").update(payload).eq("id", order.id);
    if (error) {
      alert(error.message);
      return false;
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, ...payload } : o))
    );
    if (completeSample) {
      setStatusUpdates((prev) => ({ ...prev, [order.id]: SAMPLE_JOB_SHEET_COMPLETE_STATUS }));
    }
    if (viewOrderTarget?.id === order.id) closeViewOrder();
    fetchOrders();
    return true;
  }

  function openPreview(urls, index) {
    const list = Array.isArray(urls) ? urls.filter(Boolean) : [];
    if (!list.length) return;
    setPreviewImages(list);
    setPreviewIndex(Math.min(Math.max(Number(index) || 0, 0), list.length - 1));
  }

  function closePreview() {
    setPreviewImages([]);
    setPreviewIndex(0);
  }

  function nextPreview() {
    setPreviewIndex((prev) => (prev + 1) % previewImages.length);
  }

  function prevPreview() {
    setPreviewIndex((prev) => (prev - 1 + previewImages.length) % previewImages.length);
  }

  const activePipelineOrders = useMemo(
    () => orders.filter((o) => !o.is_complete),
    [orders]
  );

  const summary = useMemo(
    () =>
      STAGES.map((key) => ({
        key,
        label: STAGE_LABEL[key],
        count: activePipelineOrders.filter((o) => o.status === key).length
      })),
    [activePipelineOrders]
  );

  const homeLastUpdatedLabel = useMemo(() => {
    void homeRefreshTick;
    return formatHomeLastUpdated(homeRefreshedAt);
  }, [homeRefreshedAt, homeRefreshTick]);

  useEffect(() => {
    if (dashboardTab !== "home") return undefined;
    const id = window.setInterval(() => setHomeRefreshTick((t) => t + 1), 30000);
    return () => window.clearInterval(id);
  }, [dashboardTab]);

  useEffect(() => {
    if (session?.user && !loadingOrders) {
      setHomeRefreshedAt(Date.now());
    }
  }, [session?.user?.id, loadingOrders]);

  async function refreshHomeStatus() {
    if (homeRefreshing) return;
    setHomeRefreshing(true);
    try {
      const ok = await fetchOrders({ silent: true });
      if (ok) {
        setHomeRefreshedAt(Date.now());
        setHomeRefreshTick((t) => t + 1);
      }
    } finally {
      setHomeRefreshing(false);
    }
  }

  const ordersInDateRange = useMemo(
    () => orders.filter((order) => isInSelectedDateRange(order.order_date)),
    [orders, dateFrom, dateTo]
  );

  const filteredOrders = useMemo(() => {
    if (ordersTab === "print_queue") return [];
    const tabbed = ordersInDateRange.filter((o) => {
      const cancelled = o.status === "cancelled";
      const onHold = o.status === "on_hold";
      if (ordersTab === "cancelled") return cancelled;
      if (ordersTab === "on_hold") return onHold;
      if (ordersTab === "complete") return o.is_complete && !cancelled && !onHold;
      return !o.is_complete && !cancelled && !onHold;
    });
    return filterPrintingTabOrders(tabbed);
  }, [ordersInDateRange, ordersTab]);

  const coordinatorFilterOptions = useMemo(() => {
    const names = new Set();
    for (const c of coordinators) {
      const n = (c.name ?? "").trim();
      if (n) names.add(n);
    }
    for (const o of filteredOrders) {
      const n = String(coordinatorUpdates[o.id] ?? o.coordinator_name ?? "").trim();
      if (n) names.add(n);
    }
    return [...names].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [coordinators, filteredOrders, coordinatorUpdates]);

  const createFormCoordinatorOptions = useMemo(
    () =>
      createCoordinatorSelectOptions({
        coordinators,
        viewerProfiles,
        isAdmin: isAdminUser,
        currentUserName: profileDisplayName(profile)
      }),
    [coordinators, viewerProfiles, isAdminUser, profile?.full_name, profile?.email]
  );

  const profileLookupForAssignments = useMemo(
    () => buildProfileLookupList(teamProfiles, viewerProfiles, profile ? [profile] : []),
    [teamProfiles, viewerProfiles, profile]
  );

  const pushAssignmentToast = useCallback((row) => {
    const id = row?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setAssignmentToasts((prev) => [
      ...prev,
      {
        id,
        kind: "assignment",
        orderId: row?.order_id,
        orderDisplayId: row?.order_display_id ?? "",
        coordinatorName: row?.coordinator_name ?? ""
      }
    ]);
  }, []);

  const pushInwardToast = useCallback((row) => {
    const id = row?.id != null ? `inward-${row.id}` : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setAssignmentToasts((prev) => [
      ...prev,
      {
        id,
        kind: "inward",
        inwardEntryId: row?.inward_entry_id,
        productMaterial: row?.product_material ?? "",
        department: row?.department ?? "",
        grnNo: row?.grn_no ?? ""
      }
    ]);
  }, []);

  const pushPrintingInventoryToast = useCallback((row) => {
    const id = row?.id != null ? `printing-inv-${row.id}` : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setAssignmentToasts((prev) => [
      ...prev,
      {
        id,
        kind: "printing_inventory",
        materialKey: row?.material_key ?? "",
        materialLabel: row?.material_label ?? "",
        currentStock: row?.current_stock,
        thresholdQty: row?.threshold_qty
      }
    ]);
  }, []);

  const pushGoalTaskToast = useCallback((row) => {
    const id = row?.id != null ? `goal-task-${row.id}` : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setAssignmentToasts((prev) => [
      ...prev,
      {
        id,
        kind: "goal_task",
        taskTitle: row?.task_title ?? "",
        goalTitle: row?.goal_title ?? ""
      }
    ]);
  }, []);

  const pushOrderStatusToast = useCallback((row) => {
    const id = row?.id != null ? `order-status-${row.id}` : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setAssignmentToasts((prev) => [
      ...prev,
      {
        id,
        kind: "order_status",
        orderId: row?.order_id,
        orderDisplayId: row?.order_display_id ?? "",
        previousStatusLabel: formatOrderStatusCode(row?.previous_status),
        newStatus: row?.new_status ?? "",
        newStatusLabel: formatOrderStatusCode(row?.new_status),
        holdReason: row?.note ?? ""
      }
    ]);
  }, []);

  const dismissAssignmentToast = useCallback((id) => {
    setAssignmentToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissChatIncomingToast = useCallback((id) => {
    setChatIncomingToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushChatIncomingToast = useCallback((row) => {
    if (!row || typeof row !== "object") return;
    const author = teamProfiles.find((p) => String(p.id) === String(row.author_id));
    const name = messageAuthorDisplayName(row, author) || "Someone";
    const body = conversationPreviewText(row) || "New message";
    const id = `chat-${row.id ?? uuid()}`;
    setChatIncomingToasts((prev) => {
      const next = prev.filter((t) => t.id !== id);
      return [...next, { id, name, body }].slice(-6);
    });
  }, [teamProfiles]);

  const refreshChatUnread = useCallback(async () => {
    const uid = session?.user?.id;
    if (!uid) {
      setChatUnreadTotal(0);
      chatMemberConvIdsRef.current = new Set();
      return;
    }
    try {
      const rows = await fetchMyConversations(uid);
      chatMemberConvIdsRef.current = new Set(rows.map((row) => row.id));
      setChatUnreadTotal(sumConversationUnread(rows));
    } catch {
      /* ignore — chat migration may be pending */
    }
  }, [session?.user?.id]);

  function handleAssignmentToastActivate(toast) {
    if (!toast) return;
    dismissAssignmentToast(toast.id);
    if (toast.kind === "inward") {
      void handleNotificationInwardOpen({ inward_entry_id: toast.inwardEntryId });
      return;
    }
    if (toast.kind === "printing_inventory") {
      handleNotificationPrintingInventoryOpen();
      return;
    }
    if (toast.kind === "goal_task") {
      selectDashboardTab("goals");
      return;
    }
    if (toast.kind === "order_status") {
      void handleNotificationAssignmentOpen({ order_id: toast.orderId });
      return;
    }
    void handleNotificationAssignmentOpen({ order_id: toast.orderId });
  }

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return undefined;
    const channel = supabase
      .channel(`order-assignment-notifications-${uid}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_assignment_notifications",
          filter: `recipient_user_id=eq.${uid}`
        },
        (payload) => {
          const row = payload.new;
          if (row && typeof row === "object") {
            pushAssignmentToast(row);
            if (statusTonesEnabled) {
              playNotificationTone(TONE_DEFAULT_STATUS);
            }
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, pushAssignmentToast, statusTonesEnabled]);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return undefined;
    const channel = supabase
      .channel(`inward-entry-notifications-${uid}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "inward_entry_notifications",
          filter: `recipient_user_id=eq.${uid}`
        },
        (payload) => {
          const row = payload.new;
          if (!row || typeof row !== "object") return;
          pushInwardToast(row);
          if (statusTonesEnabled) {
            playNotificationTone(TONE_DEFAULT_STATUS);
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, pushInwardToast, statusTonesEnabled]);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return undefined;
    const channel = supabase
      .channel(`printing-dept-inventory-notifications-${uid}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "printing_dept_inventory_notifications",
          filter: `recipient_user_id=eq.${uid}`
        },
        (payload) => {
          const row = payload.new;
          if (!row || typeof row !== "object") return;
          pushPrintingInventoryToast(row);
          if (statusTonesEnabled) {
            playNotificationTone(TONE_DEFAULT_STATUS);
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, pushPrintingInventoryToast, statusTonesEnabled]);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return undefined;
    const channel = supabase
      .channel(`goal-task-notifications-${uid}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_goal_task_notifications",
          filter: `recipient_user_id=eq.${uid}`
        },
        (payload) => {
          const row = payload.new;
          if (!row || typeof row !== "object") return;
          pushGoalTaskToast(row);
          if (statusTonesEnabled) {
            playNotificationTone(TONE_DEFAULT_STATUS);
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, pushGoalTaskToast, statusTonesEnabled]);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return undefined;
    const channel = supabase
      .channel(`order-status-notifications-${uid}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "order_status_notifications",
          filter: `recipient_user_id=eq.${uid}`
        },
        (payload) => {
          const row = payload.new;
          if (!row || typeof row !== "object") return;
          pushOrderStatusToast(row);
          if (statusTonesEnabled) {
            playNotificationTone(TONE_DEFAULT_STATUS);
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, pushOrderStatusToast, statusTonesEnabled]);

  useEffect(() => {
    void refreshChatUnread();
  }, [refreshChatUnread]);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return undefined;

    const channel = supabase
      .channel(`team-chat-unread-${uid}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "team_chat_messages" },
        (payload) => {
          const row = payload.new;
          if (!row || typeof row !== "object") return;
          if (row.author_id === uid) {
            void refreshChatUnread();
            return;
          }
          if (!chatMemberConvIdsRef.current.has(row.conversation_id)) return;
          if (shouldNotifyIncomingChatMessage(row, uid)) {
            playChatMessageTone();
            pushChatIncomingToast(row);
          }
          void refreshChatUnread();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "team_chat_conversation_members",
          filter: `user_id=eq.${uid}`
        },
        () => {
          void refreshChatUnread();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, refreshChatUnread, pushChatIncomingToast]);

  useEffect(() => {
    if (!showCreateForm || profileLoading) return;
    const defaultName = profileDisplayName(profile);
    if (!defaultName) return;
    setOrderForm((prev) => {
      if (String(prev.coordinator_name ?? "").trim()) return prev;
      return { ...prev, coordinator_name: defaultName };
    });
  }, [showCreateForm, profileLoading, profile?.full_name, profile?.email]);

  const sortedFilteredOrders = useMemo(() => {
    const base = filterOrdersBySearch(filteredOrders, ordersSearchQuery);
    const coordName = (o) =>
      String(coordinatorUpdates[o.id] ?? o.coordinator_name ?? "").trim();
    if (orderSortCoordinator === "none") return base;
    if (orderSortCoordinator.startsWith("coord:")) {
      const target = orderSortCoordinator.slice(6);
      return base.filter((o) => coordName(o) === target);
    }
    return base;
  }, [filteredOrders, ordersSearchQuery, orderSortCoordinator, coordinatorUpdates]);

  const ordersSearchTrimmed = ordersSearchQuery.trim();

  const printingOrdersSource = useMemo(
    () => mergePendingOrders(pendingOrders, sortedFilteredOrders, "printing"),
    [pendingOrders, sortedFilteredOrders]
  );
  const printingMobileStatsOrders = useMemo(
    () => filterPrintingTabOrders(ordersInDateRange),
    [ordersInDateRange]
  );

  const printingPaginationKey = `${ordersTab}|${dateFrom}|${dateTo}|${orderSortCoordinator}|${ordersSearchTrimmed}|pending:${pendingOrders.filter((p) => p.targetTab === "printing").length}`;
  const {
    visible: printingVisibleOrders,
    total: printingTotalOrders,
    page: printingPage,
    setPage: setPrintingPage,
    pageSize: printingPageSize,
    setPageSize: setPrintingPageSize,
    totalPages: printingTotalPages
  } = usePagination(printingOrdersSource, "printing", printingPaginationKey);

  const ordersInDateRangeAll = useMemo(
    () => filterOrdersInDateRange(orders, dateFrom, dateTo),
    [orders, dateFrom, dateTo]
  );

  const productionTrackerOrders = useMemo(
    () =>
      sortOrdersNewestFirst(
        filterProductionTrackerOrders(ordersInDateRangeAll, productionListTab)
      ),
    [ordersInDateRangeAll, productionListTab]
  );

  const productionTrackerOrdersWithPending = useMemo(
    () =>
      filterTrackerJobsBySearch(
        productionListTab === TRACKER_LIST_COMPLETE
          ? productionTrackerOrders
          : mergePendingOrders(pendingOrders, productionTrackerOrders, "production_tracker"),
        productionSearchQuery
      ),
    [pendingOrders, productionTrackerOrders, productionListTab, productionSearchQuery]
  );

  const productionTrackerSummary = useMemo(
    () => productionTrackerMetrics(ordersInDateRangeAll, todayLocalISODate()),
    [ordersInDateRangeAll]
  );

  const sampleJobSheetOrders = useMemo(
    () =>
      sortOrdersNewestFirst(filterSampleJobSheetOrders(ordersInDateRangeAll, samplingListTab)),
    [ordersInDateRangeAll, samplingListTab]
  );

  const sampleJobSheetOrdersWithPending = useMemo(
    () =>
      filterTrackerJobsBySearch(
        samplingListTab === TRACKER_LIST_COMPLETE
          ? sampleJobSheetOrders
          : mergePendingOrders(pendingOrders, sampleJobSheetOrders, "sampling_tracker"),
        samplingSearchQuery
      ),
    [pendingOrders, sampleJobSheetOrders, samplingListTab, samplingSearchQuery]
  );

  const billingOrders = useMemo(
    () => sortOrdersNewestFirst(filterBillingOrders(ordersInDateRangeAll)),
    [ordersInDateRangeAll]
  );

  const productionBillingOrders = useMemo(
    () =>
      sortOrdersNewestFirst(ordersInDateRangeAll.filter((order) => isProductionTrackerOrder(order))),
    [ordersInDateRangeAll]
  );

  const dispatchOrders = useMemo(
    () => sortOrdersNewestFirst(filterDispatchOrders(ordersInDateRangeAll)),
    [ordersInDateRangeAll]
  );

  const ordersProcessedSummary = useMemo(() => {
    const count = sortedFilteredOrders.length;
    const totalQty = sortedFilteredOrders.reduce((sum, o) => sum + (Number(o.qty) || 0), 0);
    const summaryLabel =
      ordersTab === "complete"
        ? "Jobs processed"
        : ordersTab === "cancelled"
          ? "Cancelled"
          : ordersTab === "on_hold"
            ? "On hold"
            : "Pending";
    const filterBits = [];
    if (ordersTab === "complete") filterBits.push("Complete orders");
    else if (ordersTab === "cancelled") filterBits.push("Cancelled orders");
    else if (ordersTab === "on_hold") filterBits.push("On hold orders");
    else filterBits.push("Pending");
    if (dateFrom && dateTo) filterBits.push(`${dateFrom} → ${dateTo}`);
    else if (dateFrom) filterBits.push(`From ${dateFrom}`);
    else if (dateTo) filterBits.push(`To ${dateTo}`);
    if (orderSortCoordinator.startsWith("coord:")) {
      filterBits.push(orderSortCoordinator.slice(6));
    }
    if (ordersSearchTrimmed) filterBits.push(`Search: “${ordersSearchTrimmed}”`);
    const hasFilters =
      ordersTab === "complete" ||
      ordersTab === "cancelled" ||
      ordersTab === "on_hold" ||
      Boolean(dateFrom || dateTo) ||
      orderSortCoordinator.startsWith("coord:") ||
      Boolean(ordersSearchTrimmed);
    return { count, totalQty, filterBits, hasFilters, summaryLabel };
  }, [sortedFilteredOrders, ordersTab, dateFrom, dateTo, orderSortCoordinator, ordersSearchTrimmed]);

  const activeViewOrder = useMemo(() => {
    if (!viewOrderTarget) return null;
    return (
      orders.find((o) => String(o.id) === String(viewOrderTarget.id)) ?? viewOrderTarget
    );
  }, [orders, viewOrderTarget]);

  function patchOrderInClient(orderId, patch, opts) {
    const idKey = String(orderId);
    setOrders((prev) => {
      const current = prev.find((o) => String(o.id) === idKey);
      if (opts?.rememberImagePatch && patch.approved_design_images && current) {
        recentImagePatchRef.current[idKey] = {
          at: Date.now(),
          approved_design_images: patch.approved_design_images,
          fields: {
            ...patch,
            approved_design_url: current.approved_design_url,
            approved_design_images_archive: current.approved_design_images_archive,
            payment_screenshot_url: current.payment_screenshot_url
          }
        };
      }
      return prev.map((o) => (String(o.id) === idKey ? { ...o, ...patch } : o));
    });
    setViewOrderTarget((prev) =>
      prev && String(prev.id) === idKey ? { ...prev, ...patch } : prev
    );
  }

  useEffect(() => {
    if (!session?.user || profileLoading || profileError) return;
    const role = (profile?.role ?? "").trim().toLowerCase();
    if (ordersTab === "coordinator_report" || ordersTab === "product_revenue") {
      setOrdersTab("active");
    }
  }, [session?.user?.id, profile?.role, profileLoading, profileError, ordersTab]);

  const canAccessDashboardTabForSearch = useCallback(
    (tabId) => {
      if (!session?.user) return false;
      if (isAdminUser) return true;
      const perms = viewerPermissions[session.user.id] ?? {};
      return viewerCanAccessDashboardTab(perms, tabId);
    },
    [session?.user?.id, isAdminUser, viewerPermissions]
  );

  const patchAdminOrderDraft = useCallback((orderId, patch) => {
    setAdminOrderDrafts((prev) => {
      const orderRow = orders.find((o) => o.id === orderId);
      const base = prev[orderId] ?? buildAdminOrderDraftFromOrder(orderRow ?? {});
      const next = { ...base, ...patch };
      if (patch.sizes) {
        next.sizes = { ...base.sizes, ...patch.sizes };
      }
      return { ...prev, [orderId]: next };
    });
  }, [orders]);

  const filteredViewerProfiles = useMemo(
    () =>
      filterViewerProfiles(
        viewerProfiles.map((v) => ({ ...v, is_support_admin: supportAdminIdSet.has(v.id) })),
        viewerListSearch,
        viewerListStatusFilter,
        viewerListAccessFilter
      ),
    [viewerProfiles, viewerListSearch, viewerListStatusFilter, viewerListAccessFilter, supportAdminIdSet]
  );

  const viewerListPaginationKey = `${viewerListSearch}|${viewerListStatusFilter}|${viewerListAccessFilter}`;

  const {
    visible: visibleViewerProfiles,
    total: totalFilteredViewers,
    page: viewerListPage,
    setPage: setViewerListPage,
    pageSize: viewerListPageSize,
    setPageSize: setViewerListPageSize,
    totalPages: viewerListTotalPages
  } = usePagination(filteredViewerProfiles, "admin-viewer-users", viewerListPaginationKey);

  const editingViewer =
    editingViewerId != null ? viewerProfiles.find((v) => v.id === editingViewerId) ?? null : null;

  if (!session) {
    return (
      <LoginPage
        mode={loginMode}
        email={email}
        password={password}
        newPassword={newPassword}
        confirmPassword={confirmPassword}
        showPassword={showPassword}
        showNewPassword={showNewPassword}
        showConfirmPassword={showConfirmPassword}
        authError={authError}
        infoMessage={forgotInfo}
        forgotStatus={forgotStatus}
        signingIn={authLoading}
        forgotBusy={forgotBusy}
        onEmailChange={(e) => setEmail(e.target.value)}
        onPasswordChange={(e) => setPassword(e.target.value)}
        onNewPasswordChange={(e) => setNewPassword(e.target.value)}
        onConfirmPasswordChange={(e) => setConfirmPassword(e.target.value)}
        onTogglePassword={() => setShowPassword((v) => !v)}
        onToggleNewPassword={() => setShowNewPassword((v) => !v)}
        onToggleConfirmPassword={() => setShowConfirmPassword((v) => !v)}
        onSubmit={handleSignIn}
        onForgotPassword={() => {
          setLoginMode("forgot");
          setAuthError("");
          setForgotInfo("");
          setForgotStatus("none");
        }}
        onBackToSignIn={onExitRecovery ? () => onExitRecovery(email) : resetForgotFlow}
        onCheckForgotStatus={handleCheckForgotStatus}
        onRequestPasswordReset={handleRequestPasswordReset}
        onCompletePasswordReset={handleCompletePasswordReset}
        themeToggle={
          <ThemeToggleButton
            theme={theme}
            onToggle={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            className="absolute right-4 top-4"
          />
        }
      />
    );
  }

  const normalizedRole = (profile?.role ?? "").trim().toLowerCase();
  const isAdmin = isAdminUser;
  const showAdminDeployTools = shouldShowAdminDeployTools();
  const isSalesReviewer = userIsSalesReviewer(profile, isAdmin);
  const isViewer = normalizedRole === "viewer";
  const currentUserPermissions = viewerPermissions[session?.user?.id] ?? {};
  const viewerCanCreateOrders =
    isViewer &&
    Boolean(currentUserPermissions.can_create_orders) &&
    viewerCanEditDashboardTab(currentUserPermissions, "printing");
  const viewerCanEditCurrentTab =
    isAdmin || viewerCanEditDashboardTab(currentUserPermissions, dashboardTab);
  const canAccessPrintQueue =
    isAdmin || viewerCanAccessDashboardTab(currentUserPermissions, "printing_department");
  const canEditPrintQueue =
    isAdmin || viewerCanEditDashboardTab(currentUserPermissions, "printing_department");
  const viewOrderTabCanEdit =
    isAdmin ||
    (viewOrderFromTab
      ? viewerCanEditDashboardTab(currentUserPermissions, viewOrderFromTab)
      : viewerCanEditCurrentTab);
  const viewerMayUpdateOrders =
    isAdmin || (isViewer && viewerHasAnyOrderFieldEdit(currentUserPermissions) && viewOrderTabCanEdit);
  const visibleSidebarMain = filterSidebarItemsForViewer(
    DASHBOARD_SIDEBAR_MAIN,
    currentUserPermissions,
    isAdmin
  );
  const visibleSidebarFooterWithChat = filterSidebarItemsForViewer(
    DASHBOARD_SIDEBAR_FOOTER,
    currentUserPermissions,
    isAdmin
  );
  const visibleSidebarMainById = new Map(visibleSidebarMain.map((item) => [item.id, item]));
  const visibleSidebarMainBySection = DASHBOARD_SIDEBAR_MAIN_SECTIONS.map((section) => ({
    label: section.label,
    items: section.ids.map((id) => visibleSidebarMainById.get(id)).filter(Boolean)
  })).filter((section) => section.items.length > 0);
  const mobileMoreSections = [
    ...visibleSidebarMainBySection
      .map((section) => ({
        label: section.label,
        items: section.items.filter((item) => !["home", "printing", "inventory"].includes(item.id))
      }))
      .filter((section) => section.items.length > 0),
    ...(visibleSidebarFooterWithChat.length
      ? [{ label: "More", items: visibleSidebarFooterWithChat }]
      : []),
    ...(isAdmin ? [{ label: "Admin", items: [ADMIN_DASHBOARD_TAB] }] : [])
  ];
  function canOpenMobileTab(tabId) {
    if (tabId === ADMIN_DASHBOARD_TAB.id) return isAdmin;
    return (
      visibleSidebarMain.some((item) => item.id === tabId) ||
      visibleSidebarFooterWithChat.some((item) => item.id === tabId)
    );
  }
  const currentDashboardTabLabel =
    dashboardTab === ADMIN_DASHBOARD_TAB.id
      ? ADMIN_DASHBOARD_TAB.label
      : dashboardTab === NOTIFICATIONS_DASHBOARD_TAB.id
        ? NOTIFICATIONS_DASHBOARD_TAB.label
        : dashboardTabLabel(dashboardTab);

  function openAdminPanel(view = "list") {
    setMasterListView(view);
    selectDashboardTab(ADMIN_DASHBOARD_TAB.id);
  }

  function selectDashboardTab(tabId) {
    if (tabId === "printing_department") {
      setDashboardTab("printing");
      setOrdersTab("print_queue");
      setMobileNavOpen(false);
      return;
    }
    if (tabId === "printing" && dashboardTab !== "printing") {
      setOrdersTab("active");
    }
    setDashboardTab(tabId);
    setMobileNavOpen(false);
  }

  function clearGlobalSearchNavigation() {
    setPendingDispatchSubview(null);
    setPendingOutwardOcId(null);
    setPendingInwardEntryId(null);
  }

  function handleGlobalSearchSelect(item) {
    if (!item?.tabId) return;
    if (item.tabId === "printing_department") {
      setDashboardTab("printing");
      setOrdersTab("print_queue");
    } else {
      selectDashboardTab(item.tabId);
    }
    if (item.productionSubTab) {
      setTrackerModule(
        item.productionSubTab === SAMPLING_SUBTAB ? TRACKER_MODULE_SAMPLES : TRACKER_MODULE_JOBSHEETS
      );
    } else if (item.tabId === "production_tracker") {
      setTrackerModule(TRACKER_MODULE_JOBSHEETS);
    }
    if (item.trackerListTab === TRACKER_LIST_COMPLETE) {
      if (item.productionSubTab === SAMPLING_SUBTAB) {
        setSamplingListTab(TRACKER_LIST_COMPLETE);
      } else {
        setProductionListTab(TRACKER_LIST_COMPLETE);
      }
    } else if (item.tabId === "production_tracker") {
      if (item.productionSubTab === SAMPLING_SUBTAB) {
        setSamplingListTab(TRACKER_LIST_ACTIVE);
      } else {
        setProductionListTab(TRACKER_LIST_ACTIVE);
      }
    }
    if (item.dispatchSubview) {
      setPendingDispatchSubview(item.dispatchSubview);
    }
    if (item.kind === "outward_challan" && item.outwardChallan?.id != null) {
      setPendingOutwardOcId(item.outwardChallan.id);
      setPendingDispatchSubview("outward");
    }
    if (item.kind === "order" && item.order) {
      window.setTimeout(() => openViewOrder(item.order), 60);
    }
    setGlobalSearchQuery("");
  }

  const canCurrentUserEdit = (field) => {
    if (isAdmin) return true;
    if (!isViewer) return false;
    if (!viewerMayEditOrderField(currentUserPermissions, field)) return false;
    if (field === "status") return true;
    if (!viewOrderTabCanEdit) return false;
    return true;
  };

  const canUseOrderControls = !profileLoading && !profileError && (isAdmin || isViewer);

  async function persistOrderStatus(order, newStatus) {
    if (!canCurrentUserEdit("status") || !newStatus) return false;
    if (isSampleJobSheetOrder(order) && sampleJobSheetIsClosed(order)) return false;
    if (newStatus === order.status) return false;
    if (newStatus === "on_hold") {
      setHoldOrderTarget(order);
      return true;
    }

    const orderId = order.id;
    const previousStatus = order.status;
    const previousComplete = order.is_complete;
    const previousHoldReason = order.on_hold_reason ?? null;
    const previousHoldAt = order.on_hold_at ?? null;
    const previousHoldBy = order.on_hold_by ?? null;
    const closingSample =
      isSampleJobSheetOrder(order) && newStatus === SAMPLE_JOB_SHEET_COMPLETE_STATUS;
    const payload =
      closingSample && isAdmin
        ? { status: newStatus, is_complete: true }
        : { status: newStatus };
    if (previousStatus === "on_hold") {
      payload.on_hold_reason = null;
      payload.on_hold_at = null;
      payload.on_hold_by = null;
    }

    setStatusUpdates((prev) => ({ ...prev, [orderId]: newStatus }));
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, ...payload } : o))
    );

    const { error } = await supabase.from("orders").update(payload).eq("id", orderId);
    if (error) {
      setStatusUpdates((prev) => ({ ...prev, [orderId]: previousStatus }));
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: previousStatus,
                is_complete: previousComplete,
                on_hold_reason: previousHoldReason,
                on_hold_at: previousHoldAt,
                on_hold_by: previousHoldBy
              }
            : o
        )
      );
      alert(error.message);
      return false;
    }
    fetchOrders();
    return true;
  }

  async function applyMobileOrderStatus(order, nextStatus, remarks) {
    if (!order || !nextStatus) return false;
    if (nextStatus === "cancelled") {
      setCancelOrderTarget(order);
      return true;
    }
    if (nextStatus === "completed") {
      const completed = await handleMarkComplete(order, { skipConfirm: true });
      if (!completed) return false;
    } else if (nextStatus === "on_hold") {
      return persistOrderStatus(order, "on_hold");
    } else if (nextStatus !== (statusUpdates[order.id] ?? order.status)) {
      const saved = await persistOrderStatus(order, nextStatus);
      if (!saved) return false;
    }
    const note = String(remarks ?? "").trim();
    if (!note || !canCurrentUserEdit("remarks") || note === String(order.remarks ?? "").trim()) return true;
    const { error } = await supabase.from("orders").update({ remarks: note }).eq("id", order.id);
    if (error) {
      alert(error.message);
      return false;
    }
    setOrders((prev) => prev.map((row) => (row.id === order.id ? { ...row, remarks: note } : row)));
    fetchOrders();
    return true;
  }

  function canCancelPrintingOrder(order) {
    if (!order || order._isPending) return false;
    if (!canCurrentUserEdit("status")) return false;
    if (isJobSheetOrder(order) || isSampleJobSheetOrder(order)) return false;
    if (order.is_complete || order.status === "cancelled") return false;
    return true;
  }

  async function confirmCancelOrder(reason) {
    const order = cancelOrderTarget;
    if (!order || cancelOrderSaving) return;
    const text = String(reason ?? "").trim();
    if (!text) return;
    setCancelOrderSaving(true);
    const cancelledAt = new Date().toISOString();
    const { error } = await supabase
      .from("orders")
      .update({
        status: "cancelled",
        cancellation_reason: text,
        cancelled_at: cancelledAt,
        cancelled_by: session?.user?.id ?? null,
        on_hold_reason: null,
        on_hold_at: null,
        on_hold_by: null
      })
      .eq("id", order.id);
    setCancelOrderSaving(false);
    if (error) {
      alert(error.message);
      return;
    }
    setCancelOrderTarget(null);
    setStatusUpdates((prev) => ({ ...prev, [order.id]: "cancelled" }));
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: "cancelled",
              cancellation_reason: text,
              cancelled_at: cancelledAt,
              cancelled_by: session?.user?.id ?? null,
              on_hold_reason: null,
              on_hold_at: null,
              on_hold_by: null
            }
          : o
      )
    );
    setOrdersTab("cancelled");
    fetchOrders();
  }

  async function confirmHoldOrder(reason) {
    const order = holdOrderTarget;
    if (!order || holdOrderSaving) return;
    const text = String(reason ?? "").trim();
    if (!text) return;
    const heldAt = new Date().toISOString();
    setHoldOrderSaving(true);
    const { error } = await supabase
      .from("orders")
      .update({
        status: "on_hold",
        on_hold_reason: text,
        on_hold_at: heldAt,
        on_hold_by: session?.user?.id ?? null
      })
      .eq("id", order.id);
    setHoldOrderSaving(false);
    if (error) {
      alert(error.message);
      return;
    }
    setHoldOrderTarget(null);
    setStatusUpdates((prev) => ({ ...prev, [order.id]: "on_hold" }));
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: "on_hold",
              on_hold_reason: text,
              on_hold_at: heldAt,
              on_hold_by: session?.user?.id ?? null
            }
          : o
      )
    );
    setOrdersTab("on_hold");
    fetchOrders();
  }

  async function handleViewerUpdate(orderId) {
    const orderRow = orders.find((o) => o.id === orderId);
    if (jobSheetFullPaidMissingPaymentProof(orderRow, parsePaymentProofUrls)) {
      alert(
        "This job sheet is marked full paid but has no payment proof. Upload payment proof before making other changes."
      );
      return;
    }

    const nextStatus = statusUpdates[orderId];
    const nextRemarks = remarksUpdates[orderId];
    const nextQty = qtyUpdates[orderId];
    const nextDueDate = dueDateUpdates[orderId];
    const nextPrintingMtrs = printingMtrsUpdates[orderId];
    const nextCoordinator = coordinatorUpdates[orderId];
    const nextReceivedAtLocal = receivedAtPrintingUpdates[orderId];
    const payload = {};

    if (isSampleJobSheetOrder(orderRow) && sampleJobSheetIsClosed(orderRow)) {
      /* Status locked after sample complete. */
    } else if (canCurrentUserEdit("status") && nextStatus) {
      payload.status = nextStatus;
      if (
        isSampleJobSheetOrder(orderRow) &&
        nextStatus === SAMPLE_JOB_SHEET_COMPLETE_STATUS &&
        isAdmin
      ) {
        payload.is_complete = true;
      }
    }
    if (canCurrentUserEdit("remarks") && typeof nextRemarks === "string") {
      payload.remarks = nextRemarks.trim() || null;
    }
    if (canCurrentUserEdit("qty") && nextQty != null && nextQty !== "") {
      const n = Number(nextQty);
      if (!Number.isNaN(n) && n >= 0) payload.qty = n;
    }
    if (canCurrentUserEdit("due_date") && typeof nextDueDate === "string" && nextDueDate) {
      payload.due_date = nextDueDate;
    }
    if (canCurrentUserEdit("coordinator_name") && typeof nextCoordinator === "string" && nextCoordinator.trim()) {
      payload.coordinator_name = nextCoordinator.trim();
    }
    if (canCurrentUserEdit("printing_mtrs") && nextPrintingMtrs != null && nextPrintingMtrs !== "") {
      const n = Number(nextPrintingMtrs);
      if (!Number.isNaN(n) && n >= 0) payload.printing_mtrs = n;
    }
    if (canCurrentUserEdit("received_at_printing")) {
      const orderRow = orders.find((o) => o.id === orderId);
      const localVal =
        nextReceivedAtLocal !== undefined
          ? nextReceivedAtLocal
          : receivedAtToDatetimeLocalValue(orderRow?.received_at_printing ?? null);
      payload.received_at_printing = datetimeLocalToIsoOrNull(localVal);
    }

    if (isAdmin && adminOrderDrafts[orderId]) {
      const orderRow = orders.find((o) => o.id === orderId);
      const draft = adminOrderDrafts[orderId];
      const adminPayload = buildAdminOrderFieldsPayload(draft, orderRow ?? {});
      if (draft.isJobSheetRow) {
        const advance = adminPayload.job_sheet_advance_amount;
        const total = adminPayload.order_cost ?? orderRow?.order_cost;
        if (advance != null && total != null && advance > total) {
          alert("Advance amount cannot exceed total amount.");
          return;
        }
        if (adminPayload.job_sheet_full_paid && jobSheetFullPaidMissingPaymentProof(orderRow, parsePaymentProofUrls)) {
          alert("Upload full payment proof before marking the job as full paid.");
          return;
        }
      }
      Object.assign(payload, adminPayload);
    }

    if (!Object.keys(payload).length) return;
    const { error } = await supabase.from("orders").update(payload).eq("id", orderId);
    if (error) {
      alert(error.message);
      return;
    }

    // Instant UI reflection without waiting for realtime subscription.
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: payload.status ?? order.status,
              remarks: Object.prototype.hasOwnProperty.call(payload, "remarks")
                ? payload.remarks
                : order.remarks,
              qty: payload.qty ?? order.qty,
              due_date: payload.due_date ?? order.due_date,
              coordinator_name: payload.coordinator_name ?? order.coordinator_name,
              printing_mtrs: Object.prototype.hasOwnProperty.call(payload, "printing_mtrs")
                ? payload.printing_mtrs
                : order.printing_mtrs,
              received_at_printing: Object.prototype.hasOwnProperty.call(payload, "received_at_printing")
                ? payload.received_at_printing
                : order.received_at_printing,
              order_date: payload.order_date ?? order.order_date,
              order_id: payload.order_id ?? order.order_id,
              owner_name: payload.owner_name ?? order.owner_name,
              customer_name: payload.customer_name ?? order.customer_name,
              product_name: payload.product_name ?? order.product_name,
              colors: payload.colors ?? order.colors,
              size_breakdown: payload.size_breakdown ?? order.size_breakdown,
              delivery_method: payload.delivery_method ?? order.delivery_method,
              order_cost: Object.prototype.hasOwnProperty.call(payload, "order_cost")
                ? payload.order_cost
                : order.order_cost,
              printing_cost: Object.prototype.hasOwnProperty.call(payload, "printing_cost")
                ? payload.printing_cost
                : order.printing_cost,
              is_production_order: Object.prototype.hasOwnProperty.call(payload, "is_production_order")
                ? payload.is_production_order
                : order.is_production_order,
              expected_handover_to_printing: Object.prototype.hasOwnProperty.call(
                payload,
                "expected_handover_to_printing"
              )
                ? payload.expected_handover_to_printing
                : order.expected_handover_to_printing,
              rate_per_piece: Object.prototype.hasOwnProperty.call(payload, "rate_per_piece")
                ? payload.rate_per_piece
                : order.rate_per_piece,
              job_sheet_payment_mode: Object.prototype.hasOwnProperty.call(payload, "job_sheet_payment_mode")
                ? payload.job_sheet_payment_mode
                : order.job_sheet_payment_mode,
              job_sheet_advance_amount: Object.prototype.hasOwnProperty.call(
                payload,
                "job_sheet_advance_amount"
              )
                ? payload.job_sheet_advance_amount
                : order.job_sheet_advance_amount,
              job_sheet_advance_payment_date: Object.prototype.hasOwnProperty.call(
                payload,
                "job_sheet_advance_payment_date"
              )
                ? payload.job_sheet_advance_payment_date
                : order.job_sheet_advance_payment_date,
              job_sheet_balance_amount: Object.prototype.hasOwnProperty.call(
                payload,
                "job_sheet_balance_amount"
              )
                ? payload.job_sheet_balance_amount
                : order.job_sheet_balance_amount,
              job_sheet_pending_amount: Object.prototype.hasOwnProperty.call(
                payload,
                "job_sheet_pending_amount"
              )
                ? payload.job_sheet_pending_amount
                : order.job_sheet_pending_amount,
              job_sheet_full_paid: Object.prototype.hasOwnProperty.call(payload, "job_sheet_full_paid")
                ? payload.job_sheet_full_paid
                : order.job_sheet_full_paid,
              job_sheet_payment_closure_at: Object.prototype.hasOwnProperty.call(
                payload,
                "job_sheet_payment_closure_at"
              )
                ? payload.job_sheet_payment_closure_at
                : order.job_sheet_payment_closure_at,
              job_sheet_delivery_city: Object.prototype.hasOwnProperty.call(
                payload,
                "job_sheet_delivery_city"
              )
                ? payload.job_sheet_delivery_city
                : order.job_sheet_delivery_city,
              job_sheet_transport_charges: Object.prototype.hasOwnProperty.call(
                payload,
                "job_sheet_transport_charges"
              )
                ? payload.job_sheet_transport_charges
                : order.job_sheet_transport_charges,
              job_sheet_approval_date: Object.prototype.hasOwnProperty.call(
                payload,
                "job_sheet_approval_date"
              )
                ? payload.job_sheet_approval_date
                : order.job_sheet_approval_date,
              job_sheet_approved_by: Object.prototype.hasOwnProperty.call(payload, "job_sheet_approved_by")
                ? payload.job_sheet_approved_by
                : order.job_sheet_approved_by
            }
          : order
      )
    );

    // Keep local selectors in sync after save.
    setStatusUpdates((prev) => ({ ...prev, [orderId]: payload.status ?? prev[orderId] }));
    if (Object.prototype.hasOwnProperty.call(payload, "remarks")) {
      setRemarksUpdates((prev) => ({ ...prev, [orderId]: payload.remarks ?? "" }));
    }
    if (Object.prototype.hasOwnProperty.call(payload, "qty")) {
      setQtyUpdates((prev) => ({ ...prev, [orderId]: String(payload.qty) }));
    }
    if (Object.prototype.hasOwnProperty.call(payload, "due_date")) {
      setDueDateUpdates((prev) => ({ ...prev, [orderId]: payload.due_date }));
    }
    if (Object.prototype.hasOwnProperty.call(payload, "coordinator_name")) {
      setCoordinatorUpdates((prev) => ({ ...prev, [orderId]: payload.coordinator_name }));
      const orderRow = orders.find((o) => o.id === orderId);
      void insertOrderAssignmentNotification(supabase, {
        coordinatorName: payload.coordinator_name,
        orderId,
        orderDisplayId: orderRow?.order_id,
        assignedByUserId: session.user.id,
        profileLookup: profileLookupForAssignments
      });
    }
    if (Object.prototype.hasOwnProperty.call(payload, "printing_mtrs")) {
      setPrintingMtrsUpdates((prev) => ({ ...prev, [orderId]: String(payload.printing_mtrs) }));
    }
    if (Object.prototype.hasOwnProperty.call(payload, "received_at_printing")) {
      setReceivedAtPrintingUpdates((prev) => ({
        ...prev,
        [orderId]: receivedAtToDatetimeLocalValue(payload.received_at_printing)
      }));
    }
    if (isAdmin) {
      setAdminOrderDrafts((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    }

    // Fallback sync in case realtime event is delayed/disabled.
    fetchOrders();
  }

  async function updatePostDesignReview(order, { status, note }) {
    if (!session?.user) return;
    const payload = {
      post_approved_design_review_status: status,
      post_approved_design_changes_note:
        status === POST_DESIGN_REVIEW.NEEDS_CHANGES ? (note ?? "").trim() || null : null,
      post_approved_design_reviewed_by: session.user.id,
      post_approved_design_reviewed_at: new Date().toISOString()
    };
    const { error } = await supabase.from("orders").update(payload).eq("id", order.id);
    if (error) {
      alert(error.message);
      return false;
    }
    patchOrderInClient(order.id, payload);
    if (status !== POST_DESIGN_REVIEW.NEEDS_CHANGES) {
      setDesignReviewNoteOpen((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
      setDesignReviewNoteDrafts((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
    }
    fetchOrders({ silent: true });
    return true;
  }

  async function handleApprovePostDesign(order) {
    if (!isSalesReviewer) {
      alert("Only sales users can approve designs.");
      return;
    }
    setSavingDesignReviewOrderId(order.id);
    try {
      await updatePostDesignReview(order, { status: POST_DESIGN_REVIEW.APPROVED, note: null });
    } finally {
      setSavingDesignReviewOrderId(null);
    }
  }

  function openPostDesignChangesInput(order) {
    if (!isSalesReviewer) {
      alert("Only sales users can request design changes.");
      return;
    }
    setDesignReviewNoteOpen((prev) => ({ ...prev, [order.id]: true }));
    setDesignReviewNoteDrafts((prev) => ({
      ...prev,
      [order.id]: prev[order.id] ?? order.post_approved_design_changes_note ?? ""
    }));
  }

  async function handleSubmitPostDesignChanges(order) {
    if (!isSalesReviewer) {
      alert("Only sales users can request design changes.");
      return;
    }
    const note = String(designReviewNoteDrafts[order.id] ?? "").trim();
    if (!note) {
      alert("Describe the changes needed before submitting.");
      return;
    }
    setSavingDesignReviewOrderId(order.id);
    try {
      const ok = await updatePostDesignReview(order, {
        status: POST_DESIGN_REVIEW.NEEDS_CHANGES,
        note
      });
      if (ok) {
        setDesignReviewNoteOpen((prev) => {
          const next = { ...prev };
          delete next[order.id];
          return next;
        });
      }
    } finally {
      setSavingDesignReviewOrderId(null);
    }
  }

  async function handleUpdatePaymentMethod(order, newMethod) {
    if (!session?.user || !canCurrentUserEdit("payment_method")) return;
    const method = String(newMethod ?? "").trim();
    if (!method || method === order.payment_method) return;

    const orderId = order.id;
    const { error } = await supabase.from("orders").update({ payment_method: method }).eq("id", orderId);
    if (error) {
      alert(error.message);
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payment_method: method } : o))
    );
    await fetchOrders({ silent: true });
  }

  async function handleAppendPaymentProof(order, fileList) {
    const files = filesFromImageInput(fileList);
    if (!files.length) {
      alert("Please choose an image file (PNG, JPG, WEBP, etc.).");
      return;
    }
    if (!session?.user || !canCurrentUserEdit("payment_method")) {
      alert("You do not have permission to update payment proof.");
      return;
    }
    const orderId = order.id;
    const idKey = String(orderId);
    const freshOrder = orders.find((o) => String(o.id) === idKey) ?? order;
    setUploadingPaymentProofOrderId(orderId);
    try {
      const existing = parsePaymentProofUrls(freshOrder.payment_screenshot_url);
      const nextUrls = [...existing];
      for (const file of files) {
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
        const paymentPath = `${orderId}/${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("payment-screenshots")
          .upload(paymentPath, file, { upsert: true });
        if (uploadError) {
          alert(uploadError.message);
          return;
        }
        const { data: urlData } = supabase.storage.from("payment-screenshots").getPublicUrl(paymentPath);
        if (urlData?.publicUrl) nextUrls.push(urlData.publicUrl);
      }
      const serialized = serializePaymentProofUrls(nextUrls);
      const { error: saveError } = await supabase
        .from("orders")
        .update({ payment_screenshot_url: serialized })
        .eq("id", orderId);
      if (saveError) {
        alert(saveError.message);
        await fetchOrders({ silent: true });
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, payment_screenshot_url: serialized } : o))
      );
    } finally {
      setUploadingPaymentProofOrderId(null);
    }
  }

  async function handleAppendJobSheetPaymentProof(order, fileList) {
    const files = Array.from(fileList ?? []).filter((f) => f instanceof File);
    if (!files.length) {
      alert("Please choose an image or PDF file.");
      return;
    }
    if (!session?.user) return;
    const orderId = order.id;
    const idKey = String(orderId);
    const freshOrder = orders.find((o) => String(o.id) === idKey) ?? order;
    setUploadingPaymentProofOrderId(orderId);
    try {
      const existing = parsePaymentProofUrls(freshOrder.job_sheet_payment_proof_url);
      const nextUrls = [...existing];
      for (const file of files) {
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
        const paymentPath = `${orderId}/job-sheet-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("payment-screenshots")
          .upload(paymentPath, file, { upsert: true });
        if (uploadError) {
          alert(uploadError.message);
          return;
        }
        const { data: urlData } = supabase.storage.from("payment-screenshots").getPublicUrl(paymentPath);
        if (urlData?.publicUrl) nextUrls.push(urlData.publicUrl);
      }
      const serialized = serializePaymentProofUrls(nextUrls);
      const { error: saveError } = await supabase
        .from("orders")
        .update({ job_sheet_payment_proof_url: serialized })
        .eq("id", orderId);
      if (saveError) {
        alert(saveError.message);
        await fetchOrders({ silent: true });
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, job_sheet_payment_proof_url: serialized } : o))
      );
    } finally {
      setUploadingPaymentProofOrderId(null);
    }
  }

  async function handleAppendJobSheetAdvanceProof(order, fileList) {
    const files = Array.from(fileList ?? []).filter((f) => f instanceof File);
    if (!files.length) {
      alert("Please choose an image or PDF file.");
      return;
    }
    if (!session?.user) return;
    const orderId = order.id;
    const idKey = String(orderId);
    const freshOrder = orders.find((o) => String(o.id) === idKey) ?? order;
    setUploadingPaymentProofOrderId(orderId);
    try {
      const existing = parsePaymentProofUrls(freshOrder.job_sheet_advance_proof_url);
      const nextUrls = [...existing];
      for (const file of files) {
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
        const paymentPath = `${orderId}/job-sheet-advance-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("payment-screenshots")
          .upload(paymentPath, file, { upsert: true });
        if (uploadError) {
          alert(uploadError.message);
          return;
        }
        const { data: urlData } = supabase.storage.from("payment-screenshots").getPublicUrl(paymentPath);
        if (urlData?.publicUrl) nextUrls.push(urlData.publicUrl);
      }
      const serialized = serializePaymentProofUrls(nextUrls);
      const { error: saveError } = await supabase
        .from("orders")
        .update({ job_sheet_advance_proof_url: serialized })
        .eq("id", orderId);
      if (saveError) {
        alert(saveError.message);
        await fetchOrders({ silent: true });
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, job_sheet_advance_proof_url: serialized } : o))
      );
    } finally {
      setUploadingPaymentProofOrderId(null);
    }
  }

  async function handleAppendJobSheetApprovalImage(order, file) {
    if (!(file instanceof File)) {
      alert("Please choose an image file.");
      return;
    }
    if (!session?.user) return;
    const orderId = order.id;
    setUploadingPaymentProofOrderId(orderId);
    try {
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
      const storagePath = `${orderId}/job-sheet-approval-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("approved-designs")
        .upload(storagePath, file, { upsert: true });
      if (uploadError) {
        alert(uploadError.message);
        return;
      }
      const { data: urlData } = supabase.storage.from("approved-designs").getPublicUrl(storagePath);
      const publicUrl = urlData?.publicUrl ?? null;
      const { error: saveError } = await supabase
        .from("orders")
        .update({ job_sheet_approval_image_url: publicUrl })
        .eq("id", orderId);
      if (saveError) {
        alert(saveError.message);
        await fetchOrders({ silent: true });
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, job_sheet_approval_image_url: publicUrl } : o))
      );
    } finally {
      setUploadingPaymentProofOrderId(null);
    }
  }

  async function handleArchiveApprovedDesignImages(order, removeUrls) {
    if (!session?.user) return;
    if (!canCurrentUserEdit("approved_design_images")) {
      alert("You do not have permission to update approved design images.");
      return;
    }
    if (effectivePostDesignReviewStatus(order) !== POST_DESIGN_REVIEW.NEEDS_CHANGES) {
      alert("Images can only be replaced while the job is in Need changes review.");
      return;
    }
    const orderId = order.id;
    const idKey = String(orderId);
    const freshOrder = orders.find((o) => String(o.id) === idKey) ?? order;
    const current = parseDesignUrls(freshOrder.approved_design_images);
    if (!current.length) return;

    const toRemove =
      removeUrls === "all"
        ? current
        : current.filter((url) => removeUrls.includes(url));
    if (!toRemove.length) return;

    const remaining = current.filter((url) => !toRemove.includes(url));
    const archived = mergeDesignUrlLists(freshOrder.approved_design_images_archive, toRemove);
    const payload = {
      approved_design_images: serializeDesignUrls(remaining),
      approved_design_images_archive: serializeDesignUrls(archived)
    };

    setArchivingPostDesignOrderId(orderId);
    try {
      patchOrderInClient(orderId, payload, {
        rememberImagePatch: Boolean(payload.approved_design_images)
      });
      const { error } = await supabase.from("orders").update(payload).eq("id", orderId);
      if (error) {
        alert(error.message);
        await fetchOrders({ silent: true });
        return;
      }
      if (!payload.approved_design_images) {
        delete recentImagePatchRef.current[idKey];
      }
    } finally {
      setArchivingPostDesignOrderId(null);
    }
  }

  async function handleAppendPostApprovedDesignImages(order, fileList) {
    const files = filesFromImageInput(fileList);
    if (!files.length) {
      alert("Please choose an image file (PNG, JPG, WEBP, etc.).");
      return;
    }
    if (!session?.user) return;
    if (!canCurrentUserEdit("approved_design_images")) {
      alert("You do not have permission to add approved design images.");
      return;
    }
    const orderId = order.id;
    const idKey = String(orderId);
    const freshOrder = orders.find((o) => String(o.id) === idKey) ?? order;
    setUploadingPostDesignOrderId(orderId);
    try {
      const existing = parseDesignUrls(freshOrder.approved_design_images);
      const nextUrls = [...existing];
      for (const file of files) {
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/\s+/g, "-")}`;
        const paths = [
          `post-approved/${orderId}/${safeName}`,
          `${session.user.id}/post-approved-${orderId}-${safeName}`
        ];
        let publicUrl = null;
        let lastUploadError = null;
        for (const uploadPath of paths) {
          const { error: uploadError } = await supabase.storage
            .from("approved-designs")
            .upload(uploadPath, file, { upsert: true });
          if (uploadError) {
            lastUploadError = uploadError;
            continue;
          }
          const { data: publicUrlData } = supabase.storage
            .from("approved-designs")
            .getPublicUrl(uploadPath);
          publicUrl = publicUrlData?.publicUrl ?? null;
          if (publicUrl) break;
        }
        if (!publicUrl) {
          alert(
            lastUploadError?.message ??
              "Could not upload image. Check storage permissions for the approved-designs bucket."
          );
          return;
        }
        nextUrls.push(publicUrl);
      }
      const serialized = JSON.stringify(nextUrls);
      const reviewWasApproved =
        effectivePostDesignReviewStatus(freshOrder) === POST_DESIGN_REVIEW.APPROVED;
      const clientPatch = {
        approved_design_images: serialized,
        ...(reviewWasApproved
          ? {}
          : {
              post_approved_design_review_status: POST_DESIGN_REVIEW.PENDING,
              post_approved_design_changes_note: null,
              post_approved_design_reviewed_by: null,
              post_approved_design_reviewed_at: null
            })
      };
      patchOrderInClient(orderId, clientPatch, { rememberImagePatch: true });

      const savePayload = reviewWasApproved
        ? { approved_design_images: serialized }
        : {
            approved_design_images: serialized,
            post_approved_design_review_status: POST_DESIGN_REVIEW.PENDING,
            post_approved_design_changes_note: null,
            post_approved_design_reviewed_by: null,
            post_approved_design_reviewed_at: null
          };

      const { error: saveError } = await supabase.from("orders").update(savePayload).eq("id", orderId);

      if (saveError) {
        delete recentImagePatchRef.current[idKey];
        alert(
          saveError.message.includes("approved_design_images")
            ? `${saveError.message}\n\nRun the latest Supabase migrations (approved design + fix upload SQL) if this persists.`
            : saveError.message
        );
        await fetchOrders({ silent: true });
        return;
      }

      setDesignReviewNoteOpen((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
      setDesignReviewNoteDrafts((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
      await hydrateOrderDetail(orderId);
    } finally {
      setUploadingPostDesignOrderId(null);
    }
  }

  const headerUserName = profileLoading
    ? "Loading…"
    : profileError
      ? "—"
      : profile?.full_name?.trim() || profile?.email?.trim() || "User";
  const headerUserInitials = profileLoading
    ? "…"
    : userDisplayInitials(profile?.full_name, profile?.email);
  const productionTrackerNav = PRODUCTION_TRACKER_MODULES.filter((item) => {
    if (item.id === "procurement") {
      return isAdmin || viewerCanAccessDashboardTab(currentUserPermissions, "purchase_order");
    }
    if (item.id === "billing") {
      return isAdmin || viewerCanAccessDashboardTab(currentUserPermissions, "billing");
    }
    if (item.id === "dispatch") {
      return isAdmin || viewerCanAccessDashboardTab(currentUserPermissions, "dispatch");
    }
    if (item.id === "reports") return isAdmin;
    return true;
  });
  const activeTrackerModule = productionTrackerNav.some((item) => item.id === trackerModule)
    ? trackerModule
    : TRACKER_MODULE_DASHBOARD;
  const trackerListIsSamples = activeTrackerModule === TRACKER_MODULE_SAMPLES;

  return (
    <Theme
      appearance={theme === "dark" ? "dark" : "light"}
      accentColor="gray"
      radius="medium"
      hasBackground={false}
    >
    <SampleJobSheetSlaProvider>
    <TooltipProvider delayDuration={200}>
    <div className="page app-layout flex h-full min-h-0 max-h-full flex-col overflow-hidden bg-background">
      <DashboardShell
        topbarTitle={currentDashboardTabLabel}
        mainSections={visibleSidebarMainBySection}
        footerItems={visibleSidebarFooterWithChat}
        adminTab={ADMIN_DASHBOARD_TAB}
        isAdmin={isAdmin}
        dashboardTab={dashboardTab}
        onSelectTab={selectDashboardTab}
        soonTabIds={DASHBOARD_SIDEBAR_SOON_TAB_IDS}
        tabBadges={{ chat: chatUnreadTotal }}
        tabMarkers={sidebarTabMarkers}
        userName={headerUserName}
        userDept={!profileLoading && !profileError ? profile?.department?.trim() || "" : ""}
        userInitials={headerUserInitials}
        userAvatarUrl={profileAvatarPublicUrl(profile?.avatar_path)}
        onOpenProfileSettings={() => setProfileSettingsOpen(true)}
        sidebarFooterSlot={
          <div className="flex items-center gap-1 group-data-[collapsible=icon]:hidden">
            <NotificationBellButton
              userId={session?.user?.id}
              active={dashboardTab === NOTIFICATIONS_DASHBOARD_TAB.id}
              onOpen={() => selectDashboardTab(NOTIFICATIONS_DASHBOARD_TAB.id)}
            />
            <ThemeToggleButton
              theme={theme}
              onToggle={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            />
          </div>
        }
        mobileActions={
          <>
            {isAdmin ? <EnvironmentSwitcherPopover /> : null}
            <NotificationBellButton
              userId={session?.user?.id}
              active={dashboardTab === NOTIFICATIONS_DASHBOARD_TAB.id}
              onOpen={() => selectDashboardTab(NOTIFICATIONS_DASHBOARD_TAB.id)}
            />
          </>
        }
        topbarActions={
          <>
            <DevEnvironmentIndicator />
            <EnvironmentSwitcherPopover showAdminTools={isAdmin} />
            <GlobalSearchBox
              query={globalSearchQuery}
              onQueryChange={setGlobalSearchQuery}
              orders={orders}
              outwardChallans={globalSearchOutwardChallans}
              contacts={globalSearchContacts}
              canAccessTab={canAccessDashboardTabForSearch}
              onSelect={handleGlobalSearchSelect}
              loadingExtras={globalSearchExtrasLoading}
              className="max-w-none lg:max-w-xs xl:max-w-sm"
            />
            {isAdmin ? (
              <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setShowArchiveModal(true)}>
                Archive
              </Button>
            ) : null}
            <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={handleSignOut}>
              Logout
            </Button>
          </>
        }
        fullBleed={FULL_BLEED_TABS.has(dashboardTab)}
      >
          {profileError && (
            <Alert variant="destructive" className="mb-4">
              <AlertTitle>{profileError.startsWith("Cannot reach Supabase") ? "Connection" : "Account setup"}</AlertTitle>
              <AlertDescription>
                {profileError}{" "}
                {!profileError.startsWith("Cannot reach Supabase") && (
                  <>
                    If you are an admin, add your email to <code>admin_emails</code> and run the latest{" "}
                    <code>supabase/schema.sql</code> in Supabase (RLS + profile rules).
                  </>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col",
              FULL_BLEED_TABS.has(dashboardTab) ? "overflow-hidden" : "gap-4",
              !FULL_BLEED_TABS.has(dashboardTab) && "legacy-ui"
            )}
          >
          {isAdmin && masterTableMissing && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>
                Supabase tables for <strong>owners</strong> or <strong>coordinators</strong> are missing. Run{" "}
                <code>supabase/migrations/20260613140000_repair_master_directory_tables.sql</code> in the SQL Editor (or{" "}
                <code>supabase db push</code>).
              </AlertDescription>
            </Alert>
          )}
          {isAdmin && salesInchargeTableMissing && !masterTableMissing && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>
                <strong>Sales incharges</strong> table is missing (job sheet dropdown). Run{" "}
                <code>supabase/migrations/20260613140000_repair_master_directory_tables.sql</code> in the SQL Editor, then
                refresh.
              </AlertDescription>
            </Alert>
          )}

          {dashboardTab === "home" && (
            <div className="space-y-6">
            {isAdmin ? (
              <HomeStatusPanel
                summary={summary}
                refreshing={homeRefreshing}
                onRefresh={() => void refreshHomeStatus()}
                lastUpdatedLabel={homeLastUpdatedLabel}
                renderStageIcon={renderStageIcon}
              />
            ) : null}

            {session?.user ? (
              <OpsBriefingPanel
                userId={session.user.id}
                onOpenGoalsTab={() => selectDashboardTab("goals")}
              />
            ) : null}

            {session?.user ? (
              <HomeGoalTrackerPanel
                userId={session.user.id}
                onOpenGoalsTab={() => selectDashboardTab("goals")}
              />
            ) : null}

            {isAdmin ? (
                <section
                  className="home-printing-report-card"
                  aria-labelledby="home-printing-report-title"
                >
                  <header className="home-printing-report-head">
                    <h2 id="home-printing-report-title" className="home-printing-report-title">
                      Report of printing orders
                    </h2>
                  </header>
                  <CoordinatorReportPanel orders={orders} coordinators={coordinators} />
                </section>
              ) : null}

              {isAdmin ? (
                <section
                  className="home-printing-report-card"
                  aria-labelledby="home-product-revenue-title"
                >
                  <header className="home-printing-report-head">
                    <h2 id="home-product-revenue-title" className="home-printing-report-title">
                      Product revenue
                    </h2>
                  </header>
                  <ProductRevenuePanel orders={orders} />
                </section>
              ) : null}
            </div>
          )}

          {dashboardTab === "printing" && (
            <div className="min-w-0 space-y-4">
              <PrintingOrdersMobile
                statsOrders={printingMobileStatsOrders}
                orders={printingOrdersSource}
                loading={loadingOrders}
                error={ordersLoadError}
                ordersTab={ordersTab}
                onOrdersTabChange={(value) => {
                  setOrdersTab(value);
                  if (value === "print_queue") setPrintingDeptSubview("queue");
                }}
                canAccessPrintQueue={canAccessPrintQueue}
                searchQuery={ordersSearchQuery}
                onSearchQueryChange={setOrdersSearchQuery}
                dateFrom={dateFrom}
                dateTo={dateTo}
                onDateFromChange={setDateFrom}
                onDateToChange={setDateTo}
                onClearDates={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                coordinatorFilter={orderSortCoordinator}
                onCoordinatorFilterChange={setOrderSortCoordinator}
                coordinatorOptions={coordinatorFilterOptions}
                statusUpdates={statusUpdates}
                coordinatorUpdates={coordinatorUpdates}
                onOpenOrder={openViewOrder}
                onOpenHistory={openOrderHistory}
                onRequestChange={setChangeRequestOrder}
                onCancel={setCancelOrderTarget}
                onRepeat={openRepeatOrderPicker}
                canRepeat={isAdmin || viewerCanCreateOrders}
                canEditStatus={canUseOrderControls && canCurrentUserEdit("status")}
                canCancelOrder={canCancelPrintingOrder}
                canEditRemarks={canCurrentUserEdit("remarks")}
                isAdmin={isAdmin}
                onApplyStatus={applyMobileOrderStatus}
                statusOrder={mobileStatusOrder}
                onStatusOrderChange={setMobileStatusOrder}
                productReceipt={{
                  canEdit: (order) =>
                    canUseOrderControls && order.status !== "cancelled" && ordersTab !== "cancelled",
                  userId: session?.user?.id,
                  onSaved: (patch) => patchOrderInClient(patch.id, patch)
                }}
                showList={ordersTab !== "print_queue"}
              />
              <div className="hidden flex-wrap items-center justify-between gap-3 md:flex">
                <Tabs
                  value={ordersTab}
                  onValueChange={(value) => {
                    setOrdersTab(value);
                    if (value === "print_queue") setPrintingDeptSubview("queue");
                  }}
                  aria-label="Printing orders views"
                >
                  <TabsList>
                    <TabsTrigger value="active">All orders</TabsTrigger>
                    <TabsTrigger value="complete">Complete orders</TabsTrigger>
                    <TabsTrigger value="cancelled">Cancelled orders</TabsTrigger>
                    <TabsTrigger value="on_hold">On hold</TabsTrigger>
                    {canAccessPrintQueue ? (
                      <TabsTrigger value="print_queue" onClick={() => setPrintingDeptSubview("queue")}>
                        {PRINTING_QUEUE_SUBTAB.label}
                      </TabsTrigger>
                    ) : null}
                  </TabsList>
                </Tabs>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setPrintCalculatorOpen(true)}
                  >
                    <Calculator className="size-4" aria-hidden />
                    Print cost calculator
                  </Button>
                  {canAccessPrintQueue ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          ordersTab === "print_queue" && printingDeptSubview === "inventory"
                            ? "default"
                            : "outline"
                        }
                        onClick={() => {
                          setPrintingDeptSubview("inventory");
                          setOrdersTab("print_queue");
                        }}
                      >
                        Inventory
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          ordersTab === "print_queue" && printingDeptSubview === "utilization"
                            ? "default"
                            : "outline"
                        }
                        onClick={() => {
                          setPrintingDeptSubview("utilization");
                          setOrdersTab("print_queue");
                        }}
                      >
                        Printing Utilization
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>

              {ordersTab === "print_queue" ? (
                <div className="min-w-0 max-md:overflow-x-auto">
                <PrintingDepartmentPanel
                  orders={orders}
                  loadingOrders={loadingOrders}
                  onViewOrder={openViewOrder}
                  renderStageIcon={renderStageIcon}
                  sessionUserId={session?.user?.id}
                  onReceiptSaved={(patch) => patchOrderInClient(patch.id, patch)}
                  canEdit={canEditPrintQueue}
                  isAdmin={isAdmin}
                  teamProfiles={teamProfiles}
                  subview={printingDeptSubview}
                  onSubviewChange={setPrintingDeptSubview}
                  embedded
                />
                </div>
              ) : (
                <div className="hidden space-y-4 md:block">
                  <OrdersListFilters
                    idPrefix="printing-orders"
                    dateFrom={dateFrom}
                    dateTo={dateTo}
                    onDateFromChange={setDateFrom}
                    onDateToChange={setDateTo}
                    onClearDates={() => {
                      setDateFrom("");
                      setDateTo("");
                    }}
                    clearDatesLabel="Clear"
                    showSearch
                    searchQuery={ordersSearchQuery}
                    onSearchQueryChange={setOrdersSearchQuery}
                    onClearSearch={() => setOrdersSearchQuery("")}
                    pageSize={printingPageSize}
                    onPageSizeChange={setPrintingPageSize}
                    extraActions={
                      <div className="grid gap-1.5">
                        <Label htmlFor="printing-coordinator-filter">Coordinator</Label>
                        <Select value={orderSortCoordinator} onValueChange={setOrderSortCoordinator}>
                          <SelectTrigger id="printing-coordinator-filter" className="min-w-[10.5rem]">
                            <SelectValue placeholder="All coordinators" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">All coordinators</SelectItem>
                            {coordinatorFilterOptions.map((name) => (
                              <SelectItem key={name} value={`coord:${name}`}>
                                {name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    }
                  />
                  {session ? (
                    <div className="flex flex-wrap justify-end gap-2">
                      <OrderChangeRequestQueue
                        orders={orders}
                        canReview={isAdmin || Boolean(currentUserPermissions.can_review_order_changes)}
                        isAdmin={isAdmin}
                        userId={session?.user?.id}
                        onChanged={fetchOrders}
                      />
                      <Button type="button" variant="outline" onClick={() => setShowMockupStudio(true)}>
                        Create Mockup
                      </Button>
                      {(isAdmin || viewerCanCreateOrders) && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={openRepeatOrderPicker}
                            title="Create a new order pre-filled from an existing one"
                          >
                            Repeat Order
                          </Button>
                          {!showCreateForm && (
                            <>
                              <Button type="button" onClick={openCreateOrderForm}>
                                Create New Order
                              </Button>
                              <Button type="button" variant="secondary" onClick={openCreateStickerOrderForm}>
                                Place Sticker Order
                              </Button>
                              <Button type="button" variant="secondary" onClick={openCreateSamplingOrderForm}>
                                Create Sampling Order
                              </Button>
                            </>
                          )}
                          {isAdmin && (
                            <Button type="button" variant="outline" onClick={handleExportCsv}>
                              Export
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  ) : null}
                  {ordersLoadError ? (
                    <Alert variant="destructive" className="mb-4">
                      <AlertTitle>Orders could not load</AlertTitle>
                      <AlertDescription>{ordersLoadError}</AlertDescription>
                    </Alert>
                  ) : null}
                  {loadingOrders ? (
                    <div className="space-y-3">
                      <Skeleton className="h-20 w-full rounded-xl" />
                      <Skeleton className="h-64 w-full rounded-xl" />
                    </div>
                  ) : (
                    <>
                      <OrdersListSummary
                        label={ordersProcessedSummary.summaryLabel}
                        count={ordersProcessedSummary.count}
                        totalQty={ordersProcessedSummary.totalQty}
                        filterBits={ordersProcessedSummary.hasFilters ? ordersProcessedSummary.filterBits : []}
                      />
                      <div className="rounded-xl border bg-card shadow-sm">
                        <Table data-orders-table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-[10.5rem]" />
                              <TableHead>Order number</TableHead>
                              <TableHead>Customer</TableHead>
                              <TableHead>Product name</TableHead>
                              <TableHead className="w-[8.5rem] whitespace-nowrap">
                                <span className="flex w-full justify-center">Product status</span>
                              </TableHead>
                              <TableHead className="whitespace-nowrap">Order status</TableHead>
                              {ordersTab === "on_hold" ? <TableHead>On hold reason</TableHead> : null}
                              <TableHead>Coordinator</TableHead>
                              <TableHead>Delivery date</TableHead>
                              <TableHead className="text-right">Qty</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {printingVisibleOrders.map((order) => {
                              return (
                                <TableRow
                                  key={order.clientKey ?? order.id}
                                  className={cn(orderListRowClassName(order), order._isPending && "opacity-70")}
                                >
                                  <TableCell>
                                    <div className="flex flex-col items-start gap-1">
                                      <OrderViewActionCell order={order} onViewOrder={openViewOrder} />
                                      {!order._isPending ? (
                                        <Button
                                          type="button"
                                          variant="link"
                                          className="h-auto whitespace-nowrap px-0"
                                          onClick={() => openOrderHistory(order)}
                                        >
                                          View order history
                                        </Button>
                                      ) : null}
                                      {!order._isPending && order.status !== "cancelled" ? (
                                        <Button
                                          type="button"
                                          variant="link"
                                          className="h-auto whitespace-nowrap px-0"
                                          onClick={() => setChangeRequestOrder(order)}
                                        >
                                          Request change
                                        </Button>
                                      ) : null}
                                      {(ordersTab === "active" || ordersTab === "on_hold") &&
                                      canCancelPrintingOrder(order) ? (
                                        <Button
                                          type="button"
                                          variant="link"
                                          className="h-auto px-0 text-destructive"
                                          onClick={() => setCancelOrderTarget(order)}
                                        >
                                          Cancel order
                                        </Button>
                                      ) : null}
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {isJobSheetOrder(order) ? (
                                        <JobSheetOrderIdBadge />
                                      ) : isStickerOrder(order) ? (
                                        <StickerOrderIdBadge />
                                      ) : isSamplingOrder(order) ? (
                                        <SamplingOrderIdBadge orderId={order.order_id} />
                                      ) : (
                                        <OrderIdBadges orderId={order.order_id} />
                                      )}
                                      {isDispatchVerificationFailed(order) ? (
                                        <Badge variant="destructive" className="text-[10px] uppercase">
                                          Fail
                                        </Badge>
                                      ) : null}
                                    </div>
                                  </TableCell>
                                  <TableCell className="max-w-[12rem] truncate">
                                    {order.customer_name?.trim() ? order.customer_name : "—"}
                                  </TableCell>
                                  <TableCell className="max-w-[12rem] truncate">
                                    {isSamplingOrder(order)
                                      ? order.product_name?.trim() || "—"
                                      : isStickerOrder(order)
                                        ? formatStickerSizeDisplay(order.product_name)
                                        : order.product_name?.trim()
                                          ? order.product_name
                                          : "—"}
                                  </TableCell>
                                  <TableCell>
                                    {order._isPending ? (
                                      <span className="flex w-full justify-center">—</span>
                                    ) : (
                                      <ProductReceiptControl
                                        order={order}
                                        coordinatorName={coordinatorUpdates?.[order.id] ?? order.coordinator_name}
                                        canEdit={
                                          canUseOrderControls &&
                                          order.status !== "cancelled" &&
                                          ordersTab !== "cancelled"
                                        }
                                        userId={session?.user?.id}
                                        onSaved={(patch) => patchOrderInClient(patch.id, patch)}
                                      />
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <OrderListStatusCell
                                      order={order}
                                      canEdit={
                                        ordersTab !== "complete" &&
                                        ordersTab !== "cancelled" &&
                                        canUseOrderControls &&
                                        canCurrentUserEdit("status")
                                      }
                                      isAdmin={isAdmin}
                                      statusUpdates={statusUpdates}
                                      renderStageIcon={(status, label) =>
                                        renderStageIcon(status, label)
                                      }
                                      onStatusChange={persistOrderStatus}
                                    />
                                  </TableCell>
                                  {ordersTab === "on_hold" ? (
                                    <TableCell className="max-w-[18rem] whitespace-normal text-sm">
                                      {order.on_hold_reason?.trim() || "—"}
                                    </TableCell>
                                  ) : null}
                                  <TableCell>{order.coordinator_name || "—"}</TableCell>
                                  <TableCell>{formatDeliveryDate(order.due_date)}</TableCell>
                                  <TableCell className="text-right tabular-nums">
                                    {isStickerOrder(order) || isSamplingOrder(order)
                                      ? formatStickerQtyDisplay(order.qty)
                                      : order.qty}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                            {printingTotalOrders === 0 && (
                              <TableRow>
                                <TableCell colSpan={ordersTab === "on_hold" ? 9 : 8} className="h-24 text-center text-muted-foreground">
                                  {ordersSearchTrimmed
                                    ? "No orders match your search."
                                    : ordersTab === "complete"
                                      ? "No completed orders in the selected date range."
                                      : ordersTab === "cancelled"
                                        ? "No cancelled orders in the selected date range."
                                        : ordersTab === "on_hold"
                                          ? "No orders on hold in the selected date range."
                                          : "No orders found for selected date range."}
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                      <OrdersPagination
                        page={printingPage}
                        totalPages={printingTotalPages}
                        onPageChange={setPrintingPage}
                        total={printingTotalOrders}
                        pageSize={printingPageSize}
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {dashboardTab === "regular" && <ReadyStockOrdersPanel />}

          {dashboardTab === "shared_links" && (
            <SharedLinksPanel isAdmin={isAdmin} canEdit={viewerCanEditCurrentTab} />
          )}

          {dashboardTab === "contact_book" && (
            <ContactBookPanel
              isAdmin={isAdmin}
              canEdit={viewerCanEditCurrentTab}
              sessionUserId={session?.user?.id}
            />
          )}

          {dashboardTab === "asset_management" && (
            <AssetManagementPanel isAdmin={isAdmin} sessionUserId={session?.user?.id} />
          )}

          {dashboardTab === "internal_support" && (
            <InternalSupportPlatformPanel
              isAdmin={isAdmin}
              sessionUserId={session?.user?.id}
              raiserName={profileDisplayName(profile)}
            />
          )}

          {dashboardTab === "reception" && <ReceptionPanel />}

          {dashboardTab === "audit" && (
            <section className="panel table-panel dashboard-card">
              <div className="dashboard-placeholder">
                <h3>Audit</h3>
                <p>Coming soon — feature will be wired up later.</p>
              </div>
            </section>
          )}

          {dashboardTab === "distributor" && (
            <DistributorTabPanel
              canEdit={viewerCanEditCurrentTab}
              isAdmin={isAdmin}
              sessionUserId={session?.user?.id}
            />
          )}

          {dashboardTab === "enquiry" && session?.user && (
            <EnquiryPanel
              isAdmin={isAdmin || isSupportAdminUser}
              canEdit={viewerCanEditCurrentTab}
              sessionUserId={session.user.id}
              teamProfiles={teamProfiles}
            />
          )}

          {dashboardTab === "purchase_order" && (
            <PurchaseOrderPanel isAdmin={isAdmin} />
          )}

          {dashboardTab === NOTIFICATIONS_DASHBOARD_TAB.id && session?.user && (
            <NotificationsPanel
              userId={session.user.id}
              onOpenNotification={handleOpenDashboardNotification}
            />
          )}

          {dashboardTab === "goals" && session?.user && (
            <GoalTrackerPanel
              sessionUserId={session.user.id}
              isAdmin={isAdmin}
              teamProfiles={teamProfiles}
              adminProfiles={viewerProfiles}
            />
          )}

          {dashboardTab === "chat" && session?.user && (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-3 md:p-4">
              <TeamChatPanel
                sessionUserId={session.user.id}
                currentUserProfile={profile}
                teamProfiles={teamProfiles}
                orders={orders}
                onOpenOrder={openViewOrder}
                onUnreadTotalChange={setChatUnreadTotal}
              />
            </div>
          )}

          {dashboardTab === "production_tracker" && (
            <ProductionTrackerPanel
              module={activeTrackerModule}
              onModuleChange={setTrackerModule}
              modules={productionTrackerNav}
              showListTabs={
                activeTrackerModule === TRACKER_MODULE_JOBSHEETS ||
                activeTrackerModule === TRACKER_MODULE_SAMPLES ||
                activeTrackerModule === TRACKER_MODULE_PRODUCTION
              }
              listTab={trackerListIsSamples ? samplingListTab : productionListTab}
              onListTabChange={(next) => {
                if (trackerListIsSamples) setSamplingListTab(next);
                else setProductionListTab(next);
              }}
            >
              {activeTrackerModule === TRACKER_MODULE_DASHBOARD ? (
                <div className="space-y-4">
                  <OrdersListFilters
                    idPrefix="production-tracker-dashboard"
                    dateFrom={dateFrom}
                    dateTo={dateTo}
                    onDateFromChange={setDateFrom}
                    onDateToChange={setDateTo}
                    onClearDates={() => {
                      setDateFrom("");
                      setDateTo("");
                    }}
                    showPerPage={false}
                  />
                  <ProductionTrackerSummary metrics={productionTrackerSummary} />
                </div>
              ) : null}
              {activeTrackerModule === TRACKER_MODULE_SAMPLES ? (
                <LinkedOrdersTabPanel
                  tabTitle="Sampling Tracker"
                  paginationKey={`sampling-tracker-${samplingListTab}`}
                  summaryLabel={
                    samplingListTab === TRACKER_LIST_COMPLETE
                      ? "Complete sample orders"
                      : "Sample orders"
                  }
                  orders={sampleJobSheetOrdersWithPending}
                  loadingOrders={loadingOrders}
                  showSearch
                  searchQuery={samplingSearchQuery}
                  onSearchQueryChange={setSamplingSearchQuery}
                  searchPlaceholder="Sample ID, customer, product…"
                  dateFrom={dateFrom}
                  dateTo={dateTo}
                  onDateFromChange={setDateFrom}
                  onDateToChange={setDateTo}
                  onClearDates={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                  showSummary={false}
                  showQty={false}
                  dateColumnLabel="Order date"
                  getDateValue={(order) => formatDeliveryDate(order.order_date)}
                  extraColumn={
                    samplingListTab === TRACKER_LIST_COMPLETE
                      ? undefined
                      : {
                          header: "Due In",
                          render: (order) => <SampleJobSheetDueInCell order={order} />
                        }
                  }
                  viewOrderLabel="View Sample Order"
                  emptyMessage={
                    samplingListTab === TRACKER_LIST_COMPLETE
                      ? "No complete sample orders."
                      : "No sample orders."
                  }
                  onViewOrder={openViewOrder}
                  renderStageIcon={renderStageIcon}
                  canCreateJobSheet={
                    samplingListTab !== TRACKER_LIST_COMPLETE &&
                    (isAdmin || viewerCanCreateOrders)
                  }
                  createJobSheetLabel="Create Sample Jobsheet"
                  createJobSheetAlign="end"
                  createJobSheetVariant="yellow"
                  onCreateJobSheet={openCreateSampleJobSheet}
                  toolbarActions={
                    <SampleJobSheetSlaSettingsControl isAdmin={isAdmin} userId={session?.user?.id} />
                  }
                  canEditStatus={
                    samplingListTab !== TRACKER_LIST_COMPLETE &&
                    canUseOrderControls &&
                    canCurrentUserEdit("status")
                  }
                  isAdmin={isAdmin}
                  statusUpdates={statusUpdates}
                  onStatusChange={persistOrderStatus}
                />
              ) : null}
              {activeTrackerModule === TRACKER_MODULE_JOBSHEETS ||
              activeTrackerModule === TRACKER_MODULE_PRODUCTION ? (
              <LinkedOrdersTabPanel
                tabTitle={
                  activeTrackerModule === TRACKER_MODULE_PRODUCTION ? "Production" : "Jobsheets"
                }
                paginationKey={`production-tracker-${productionListTab}-${productionSearchQuery.trim()}`}
                showSearch
                searchQuery={productionSearchQuery}
                onSearchQueryChange={setProductionSearchQuery}
                searchPlaceholder="Job ID, customer, product, PO…"
                summaryLabel={
                  productionListTab === TRACKER_LIST_COMPLETE
                    ? "Complete production jobs"
                    : "Production jobs"
                }
                orders={productionTrackerOrdersWithPending}
                loadingOrders={loadingOrders}
                dateFrom={dateFrom}
                dateTo={dateTo}
                onDateFromChange={setDateFrom}
                onDateToChange={setDateTo}
                onClearDates={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                extraColumn={{
                  header: "Handover to printing",
                  render: (order) => {
                    if (isJobSheetOrder(order)) {
                      return order.due_date ? formatDeliveryDate(order.due_date) : "—";
                    }
                    return order.expected_handover_to_printing
                      ? formatDeliveryDate(order.expected_handover_to_printing)
                      : "—";
                  }
                }}
                emptyMessage={
                  productionListTab === TRACKER_LIST_COMPLETE
                    ? "No complete production orders."
                    : "No production orders."
                }
                onViewOrder={openViewOrder}
                renderStageIcon={renderStageIcon}
                canCreateJobSheet={
                  activeTrackerModule === TRACKER_MODULE_JOBSHEETS &&
                  productionListTab !== TRACKER_LIST_COMPLETE &&
                  (isAdmin || viewerCanCreateOrders)
                }
                onCreateJobSheet={openCreateProductionJobSheet}
                canEditStatus={canUseOrderControls && canCurrentUserEdit("status")}
                isAdmin={isAdmin}
                statusUpdates={statusUpdates}
                onStatusChange={persistOrderStatus}
              />
              ) : null}
              {activeTrackerModule === "procurement" ? (
                <PurchaseOrderPanel isAdmin={isAdmin} />
              ) : null}
              {activeTrackerModule === "billing" ? (
                <BillingTabPanel
                  orders={productionBillingOrders}
                  listKey="production-tracker-billing"
                  scopeLabel="Production orders"
                  loadingOrders={loadingOrders}
                  dateFrom={dateFrom}
                  dateTo={dateTo}
                  onDateFromChange={setDateFrom}
                  onDateToChange={setDateTo}
                  onClearDates={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                  onViewOrder={openViewOrder}
                  onInvoiceUpdated={() => fetchOrders({ silent: true })}
                  renderStageIcon={renderStageIcon}
                  canEdit={isAdmin || viewerCanEditDashboardTab(currentUserPermissions, "billing")}
                />
              ) : null}
              {activeTrackerModule === "dispatch" ? (
                <DispatchTabPanel
                  orders={dispatchOrders}
                  loadingOrders={loadingOrders}
                  dateFrom={dateFrom}
                  dateTo={dateTo}
                  onDateFromChange={setDateFrom}
                  onDateToChange={setDateTo}
                  onClearDates={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                  onViewOrder={openViewOrder}
                  onVerificationUpdated={() => fetchOrders({ silent: true })}
                  renderStageIcon={renderStageIcon}
                  canEdit={isAdmin || viewerCanEditDashboardTab(currentUserPermissions, "dispatch")}
                  isAdmin={isAdmin}
                  sessionUserId={session?.user?.id}
                  teamProfiles={teamProfiles}
                  initialDispatchSubview={pendingDispatchSubview}
                  pendingOutwardOcId={pendingOutwardOcId}
                  pendingInwardEntryId={pendingInwardEntryId}
                  onNavigateConsumed={clearGlobalSearchNavigation}
                />
              ) : null}
              {activeTrackerModule === "followups" && session?.user ? (
                <OpsBriefingPanel
                  userId={session.user.id}
                  onOpenGoalsTab={() => selectDashboardTab("goals")}
                />
              ) : null}
              {activeTrackerModule === "reports" && isAdmin ? (
                <div className="space-y-6">
                  <CoordinatorReportPanel orders={orders} coordinators={coordinators} />
                  <ProductRevenuePanel orders={orders} />
                </div>
              ) : null}
              {activeTrackerModule === "settings" ? (
                <ProductionTrackerSettings isAdmin={isAdmin} userId={session?.user?.id} />
              ) : null}
            </ProductionTrackerPanel>
          )}

          {dashboardTab === "billing" && (
            <BillingTabPanel
                orders={billingOrders}
                loadingOrders={loadingOrders}
                dateFrom={dateFrom}
                dateTo={dateTo}
                onDateFromChange={setDateFrom}
                onDateToChange={setDateTo}
                onClearDates={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                onViewOrder={openViewOrder}
                onInvoiceUpdated={() => fetchOrders({ silent: true })}
                renderStageIcon={renderStageIcon}
                canEdit={viewerCanEditCurrentTab}
              />
          )}

          {dashboardTab === "dispatch" && (
            <div className="space-y-4">
              <DispatchTabPanel
                orders={dispatchOrders}
                loadingOrders={loadingOrders}
                dateFrom={dateFrom}
                dateTo={dateTo}
                onDateFromChange={setDateFrom}
                onDateToChange={setDateTo}
                onClearDates={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                onViewOrder={openViewOrder}
                onVerificationUpdated={() => fetchOrders({ silent: true })}
                renderStageIcon={renderStageIcon}
                canEdit={viewerCanEditCurrentTab}
                isAdmin={isAdmin}
                sessionUserId={session?.user?.id}
                teamProfiles={teamProfiles}
                initialDispatchSubview={pendingDispatchSubview}
                pendingOutwardOcId={pendingOutwardOcId}
                pendingInwardEntryId={pendingInwardEntryId}
                onNavigateConsumed={clearGlobalSearchNavigation}
              />
            </div>
          )}
          {dashboardTab === "inventory" && (
            <InventoryTabPanel session={session} />
          )}
          {/* Scott tabs are admin-only (DASHBOARD_ADMIN_ONLY_TAB_IDS): the Scott proxy 403s
              non-admins, so guard the render too — sessionStorage can otherwise restore a
              Scott tab for a user who has since lost admin. */}
          {dashboardTab === "scott_customers" && isAdmin && (
            <ScottCustomersTabPanel
              isAdmin={isAdmin}
              canEdit={viewerCanEditCurrentTab}
              sessionUserId={session?.user?.id}
            />
          )}
          {dashboardTab === "scott_reports" && isAdmin && (
            <ScottReportsTabPanel
              isAdmin={isAdmin}
              canEdit={viewerCanEditCurrentTab}
              sessionUserId={session?.user?.id}
            />
          )}
          {dashboardTab === "canto_refresh" && isAdmin && <DataRefreshPage />}
          {dashboardTab === "scott_masters" && isAdmin && (
            <ScottMastersTabPanel
              isAdmin={isAdmin}
              canEdit={viewerCanEditCurrentTab}
              sessionUserId={session?.user?.id}
            />
          )}
          {dashboardTab === "admin" && isAdmin && (
            <section className="panel table-panel dashboard-card dashboard-card--flat">
              <div className="master-list-panel master-list-modal-wide">
                <div className="master-list-head">
                  <h3>Owners, coordinators & viewer users</h3>
                </div>

                  <div className="master-view-tabs" role="tablist" aria-label="Master view">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={masterListView === "create"}
                      className={masterListView === "create" ? "master-view-tab is-active" : "master-view-tab"}
                      onClick={() => {
                        setMasterListView("create");
                        setCreateUserError("");
                        setCreateUserSuccess("");
                      }}
                    >
                      Create user
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={masterListView === "list"}
                      className={masterListView === "list" ? "master-view-tab is-active" : "master-view-tab"}
                      onClick={() => setMasterListView("list")}
                    >
                      List users and permissions
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={masterListView === "roles_goals"}
                      className={masterListView === "roles_goals" ? "master-view-tab is-active" : "master-view-tab"}
                      onClick={() => setMasterListView("roles_goals")}
                    >
                      Roles &amp; goals
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={masterListView === "password_reset"}
                      className={masterListView === "password_reset" ? "master-view-tab is-active" : "master-view-tab"}
                      onClick={() => setMasterListView("password_reset")}
                    >
                      Password resets
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={masterListView === "integrations"}
                      className={masterListView === "integrations" ? "master-view-tab is-active" : "master-view-tab"}
                      onClick={() => setMasterListView("integrations")}
                    >
                      Integrations
                    </button>
                    {showAdminDeployTools && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={masterListView === "deploy"}
                        className={masterListView === "deploy" ? "master-view-tab is-active" : "master-view-tab"}
                        onClick={() => setMasterListView("deploy")}
                      >
                        Test &amp; deploy
                      </button>
                    )}
                  </div>

                  {showAdminDeployTools && masterListView === "deploy" && (
                    <section className="admin-user-mgmt-card admin-deploy-card">
                      <div className="user-mgmt-header">
                        <h4 className="admin-user-mgmt-title">Test &amp; deploy</h4>
                      </div>
                      <AdminDeployPanel />
                    </section>
                  )}

                  {masterListView === "integrations" && <AdminIntegrationsPanel />}

                  {masterListView === "create" && (
                  <div className="create-user-section">
                    <div className="create-user-section-head">
                      <div>
                        <h4>Create new user</h4>
                      </div>
                    </div>
                    <form className="create-user-form" onSubmit={handleCreateUser}>
                      <div
                        className="create-user-inner-tabs"
                        role="tablist"
                        aria-label="Create user sections"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={createUserInnerTab === "details"}
                          className={
                            createUserInnerTab === "details"
                              ? "create-user-inner-tab is-active"
                              : "create-user-inner-tab"
                          }
                          onClick={() => setCreateUserInnerTab("details")}
                        >
                          User details
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={createUserInnerTab === "permissions"}
                          className={
                            createUserInnerTab === "permissions"
                              ? "create-user-inner-tab is-active"
                              : "create-user-inner-tab"
                          }
                          onClick={() => setCreateUserInnerTab("permissions")}
                        >
                          Permissions &amp; field access
                        </button>
                      </div>

                      {createUserInnerTab === "details" ? (
                        <div className="create-user-tab-panel" role="tabpanel">
                          <div className="mb-4">
                            <ProfileAvatarPicker
                              name={newUserForm.full_name}
                              email={newUserForm.email}
                              selectedPresetId={newUserPresetAvatarId}
                              uploadPreviewUrl={newUserAvatarPreview}
                              onPresetSelect={(id) => {
                                setNewUserAvatarFile(null);
                                setNewUserAvatarPreview("");
                                setNewUserPresetAvatarId(id);
                              }}
                              onUploadPick={(file) => {
                                setNewUserPresetAvatarId(null);
                                setNewUserAvatarFile(file);
                                setNewUserAvatarPreview(URL.createObjectURL(file));
                              }}
                              onError={setCreateUserError}
                              disabled={creatingUser || avatarUploading}
                              size="xl"
                            />
                          </div>
                          <div className="create-user-grid">
                            <label>
                              Email
                              <input
                                type="email"
                                autoComplete="off"
                                placeholder="user@example.com"
                                value={newUserForm.email}
                                onChange={(e) =>
                                  setNewUserForm((prev) => ({ ...prev, email: e.target.value }))
                                }
                                required
                              />
                            </label>
                            <label>
                              Password
                              <input
                                type="text"
                                autoComplete="new-password"
                                placeholder="Min 6 characters"
                                value={newUserForm.password}
                                onChange={(e) =>
                                  setNewUserForm((prev) => ({ ...prev, password: e.target.value }))
                                }
                                required
                              />
                            </label>
                            <label>
                              Full name
                              <input
                                type="text"
                                placeholder="Display name"
                                value={newUserForm.full_name}
                                onChange={(e) =>
                                  setNewUserForm((prev) => ({ ...prev, full_name: e.target.value }))
                                }
                              />
                            </label>
                            <label>
                              Employee ID
                              <input
                                type="text"
                                placeholder="e.g. EMP001"
                                value={newUserForm.employee_id}
                                onChange={(e) =>
                                  setNewUserForm((prev) => ({ ...prev, employee_id: e.target.value }))
                                }
                              />
                            </label>
                            <label>
                              Department
                              <input
                                type="text"
                                placeholder="e.g. Stores"
                                value={newUserForm.department}
                                onChange={(e) =>
                                  setNewUserForm((prev) => ({ ...prev, department: e.target.value }))
                                }
                              />
                            </label>
                            <label>
                              Job role
                              <input
                                type="text"
                                placeholder="e.g. Store Keeper"
                                value={newUserForm.job_role}
                                onChange={(e) =>
                                  setNewUserForm((prev) => ({ ...prev, job_role: e.target.value }))
                                }
                              />
                            </label>
                            <label>
                              System role
                              <select
                                value={newUserForm.role}
                                onChange={(e) =>
                                  setNewUserForm((prev) => ({ ...prev, role: e.target.value }))
                                }
                              >
                                <option value="viewer">Viewer</option>
                                <option value="admin">Admin</option>
                              </select>
                            </label>
                          </div>
                          <label
                            className="viewer-tone-toggle viewer-tone-toggle--inline"
                            title="Play status-change tones on this user's dashboard"
                          >
                            <input
                              type="checkbox"
                              role="switch"
                              checked={newUserForm.status_tones_enabled !== false}
                              onChange={(e) =>
                                setNewUserForm((prev) => ({
                                  ...prev,
                                  status_tones_enabled: e.target.checked
                                }))
                              }
                            />
                            <span className="viewer-tone-toggle-track" aria-hidden="true">
                              <span className="viewer-tone-toggle-thumb" />
                            </span>
                            <span className="viewer-tone-toggle-label">
                              Status tone {newUserForm.status_tones_enabled !== false ? "ON" : "OFF"}
                            </span>
                          </label>
                        </div>
                      ) : (
                        <div className="create-user-tab-panel" role="tabpanel">
                          {newUserForm.role === "viewer" ? (
                            <div className="create-user-perms">
                              <p className="create-user-perms-title">Order field access</p>
                              <OrderFieldPermissionFields
                                idPrefix="new-user"
                                permissionDraft={newUserForm.permissions}
                                onPermissionChange={updateNewUserPermission}
                              />
                              <SidebarTabPermissionFields
                                idPrefix="new-user"
                                tabFlags={newUserForm.permissions.sidebar_tabs}
                                editFlags={newUserForm.permissions.sidebar_edit_tabs}
                                onViewChange={updateNewUserSidebarTab}
                                onEditChange={updateNewUserSidebarEditTab}
                              />
                            </div>
                          ) : null}
                        </div>
                      )}

                      {createUserError ? <p className="create-user-error">{createUserError}</p> : null}
                      {createUserSuccess ? (
                        <p className="create-user-success">{createUserSuccess}</p>
                      ) : null}
                      <div className="create-user-actions">
                        <button type="submit" className="btn-save-green" disabled={creatingUser}>
                          {creatingUser ? "Creating…" : "Create user"}
                        </button>
                        <button
                          type="button"
                          className="btn-admin-secondary"
                          onClick={() => {
                            resetNewUserForm();
                            setCreateUserError("");
                            setCreateUserSuccess("");
                          }}
                          disabled={creatingUser}
                        >
                          Clear
                        </button>
                      </div>
                    </form>
                  </div>
                  )}

                  {masterListView === "roles_goals" && (
                    <AdminRolesGoalsPanel profiles={viewerProfiles} teamProfiles={teamProfiles} />
                  )}

                  {masterListView === "password_reset" && (
                    <AdminPasswordResetRequestsPanel profile={profile} />
                  )}

                  {masterListView === "list" && (
                  <>
                  <section className="admin-user-mgmt-card viewer-users-section viewer-users-section-top">
                    <div className="user-mgmt-header">
                      <div>
                        <h4 className="admin-user-mgmt-title">User management</h4>
                      </div>
                      <button
                        type="button"
                        className="btn-admin-add btn-admin-add--header"
                        onClick={() => setMasterListView("create")}
                      >
                        + Create user
                      </button>
                    </div>

                    <div className="user-mgmt-toolbar">
                      <label className="user-mgmt-search">
                        <span className="user-mgmt-search-icon" aria-hidden>
                          ⌕
                        </span>
                        <input
                          type="search"
                          placeholder="Search by name, email or ID…"
                          value={viewerListSearch}
                          onChange={(e) => setViewerListSearch(e.target.value)}
                        />
                      </label>
                      <label className="user-mgmt-status-filter">
                        <span className="sr-only">Filter by status</span>
                        <select
                          value={viewerListStatusFilter}
                          onChange={(e) => setViewerListStatusFilter(e.target.value)}
                        >
                          <option value="all">All Status</option>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </label>
                      <label className="user-mgmt-status-filter">
                        <span className="sr-only">Filter by access</span>
                        <select
                          value={viewerListAccessFilter}
                          onChange={(e) => setViewerListAccessFilter(e.target.value)}
                        >
                          <option value="all">All access</option>
                          <option value="admin">Admin only</option>
                          <option value="support_admin">Support admin</option>
                          <option value="viewer">Viewer only</option>
                        </select>
                      </label>
                    </div>

                    {viewerProfiles.length ? (
                      <>
                        <div className="users-access-table-wrap users-access-table-wrap--compact">
                          <table className="users-access-table users-access-table--compact">
                            <thead>
                              <tr>
                                <th>#</th>
                                <th className="user-mgmt-avatar-col" aria-label="Avatar" />
                                <th>User name</th>
                                <th>Employee ID</th>
                                <th>Department</th>
                                <th>Job title</th>
                                <th>Access</th>
                                <th>Status</th>
                                <th>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {visibleViewerProfiles.map((viewer, index) => {
                                const rowNum = (viewerListPage - 1) * viewerListPageSize + index + 1;
                                const active = viewerIsActive(viewer);
                                const isAdminAccount = profileAccessRole(viewer) === "admin";
                                return (
                                  <tr key={viewer.id}>
                                    <td className="admin-master-index">{rowNum}</td>
                                    <td className="user-mgmt-avatar-cell">
                                      <PersonAvatar
                                        name={viewer.full_name}
                                        email={viewer.email}
                                        imageUrl={profileAvatarPublicUrl(viewer.avatar_path)}
                                        size="sm"
                                        className="mx-auto"
                                      />
                                    </td>
                                    <td className="user-mgmt-name-cell">
                                      <span>{viewer.full_name?.trim() || "—"}</span>
                                      {viewer.email?.trim() ? (
                                        <span className="user-mgmt-email-sub">{viewer.email.trim()}</span>
                                      ) : null}
                                    </td>
                                    <td>{viewer.employee_id?.trim() || "—"}</td>
                                    <td>{viewer.department?.trim() || "—"}</td>
                                    <td>{viewer.job_role?.trim() || "—"}</td>
                                    <td>
                                      <span
                                        className={
                                          isAdminAccount
                                            ? "user-access-pill user-access-pill--admin"
                                            : "user-access-pill user-access-pill--viewer"
                                        }
                                      >
                                        {formatProfileAccessLabel(viewer, supportAdminIdSet.has(viewer.id))}
                                      </span>
                                    </td>
                                    <td>
                                      <span
                                        className={
                                          active
                                            ? "user-status-pill user-status-pill--active"
                                            : "user-status-pill user-status-pill--inactive"
                                        }
                                      >
                                        {active ? "Active" : "Inactive"}
                                      </span>
                                    </td>
                                    <td>
                                      <div className="user-mgmt-icon-actions">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          className="size-9 shrink-0 border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-700"
                                          title="Edit user & permissions"
                                          aria-label={`Edit ${viewer.full_name || viewer.email}`}
                                          onClick={() => openViewerEdit(viewer)}
                                        >
                                          <Pencil className="size-[18px]" strokeWidth={2} />
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          className="size-9 shrink-0 border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700"
                                          title="Remove user"
                                          aria-label={`Remove ${viewer.full_name || viewer.email}`}
                                          disabled={removingUserId === viewer.id}
                                          onClick={() => handleRemoveUser(viewer)}
                                        >
                                          <Trash2 className="size-[18px]" strokeWidth={2} />
                                        </Button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                              {visibleViewerProfiles.length === 0 ? (
                                <tr>
                                  <td colSpan={9} className="user-mgmt-empty-row">
                                    No users match this search or filter.
                                  </td>
                                </tr>
                              ) : null}
                            </tbody>
                          </table>
                        </div>
                        <div className="user-mgmt-footer">
                          <OrdersPagination
                            page={viewerListPage}
                            totalPages={viewerListTotalPages}
                            onPageChange={setViewerListPage}
                            total={totalFilteredViewers}
                            pageSize={viewerListPageSize}
                          />
                          <OrdersPerPageControl
                            idPrefix="admin-viewers-per-page"
                            pageSize={viewerListPageSize}
                            onPageSizeChange={setViewerListPageSize}
                          />
                        </div>
                      </>
                    ) : (
                      <p className="master-empty">No users yet.</p>
                    )}
                  </section>

                  {editingViewer ? (
                    <ViewerUserEditModal
                      open={Boolean(editingViewer)}
                      viewer={editingViewer}
                      nameValue={
                        viewerNameDrafts[editingViewer.id] !== undefined
                          ? viewerNameDrafts[editingViewer.id]
                          : editingViewer.full_name ?? ""
                      }
                      employeeIdValue={
                        viewerEmployeeIdDrafts[editingViewer.id] !== undefined
                          ? viewerEmployeeIdDrafts[editingViewer.id]
                          : editingViewer.employee_id ?? ""
                      }
                      departmentValue={
                        viewerDepartmentDrafts[editingViewer.id] !== undefined
                          ? viewerDepartmentDrafts[editingViewer.id]
                          : editingViewer.department ?? ""
                      }
                      jobRoleValue={
                        viewerJobRoleDrafts[editingViewer.id] !== undefined
                          ? viewerJobRoleDrafts[editingViewer.id]
                          : editingViewer.job_role ?? ""
                      }
                      toneEnabled={
                        viewerToneDrafts[editingViewer.id] !== undefined
                          ? Boolean(viewerToneDrafts[editingViewer.id])
                          : editingViewer.status_tones_enabled !== false
                      }
                      isActive={
                        viewerActiveDrafts[editingViewer.id] !== undefined
                          ? Boolean(viewerActiveDrafts[editingViewer.id])
                          : viewerIsActive(editingViewer)
                      }
                      permissionDraft={
                        permissionDrafts[editingViewer.id] ??
                        hydrateDraftFromPermission(viewerPermissions[editingViewer.id] ?? {})
                      }
                      avatarPreviewUrl={editingViewerAvatarPreview}
                      avatarFile={editingViewerAvatarFile}
                      selectedPresetAvatarId={editingViewerPresetAvatarId}
                      onAvatarPick={(file) => {
                        setEditingViewerPresetAvatarId(null);
                        setEditingViewerAvatarFile(file);
                        setEditingViewerAvatarPreview(URL.createObjectURL(file));
                      }}
                      onPresetAvatarSelect={(id) => {
                        setEditingViewerAvatarFile(null);
                        setEditingViewerAvatarPreview("");
                        setEditingViewerPresetAvatarId(id);
                      }}
                      onAvatarError={(msg) => alert(msg)}
                      avatarSaving={avatarUploading}
                      onNameChange={(v) =>
                        setViewerNameDrafts((prev) => ({ ...prev, [editingViewer.id]: v }))
                      }
                      onEmployeeIdChange={(v) =>
                        setViewerEmployeeIdDrafts((prev) => ({ ...prev, [editingViewer.id]: v }))
                      }
                      onDepartmentChange={(v) =>
                        setViewerDepartmentDrafts((prev) => ({ ...prev, [editingViewer.id]: v }))
                      }
                      onJobRoleChange={(v) =>
                        setViewerJobRoleDrafts((prev) => ({ ...prev, [editingViewer.id]: v }))
                      }
                      onToneChange={(v) =>
                        setViewerToneDrafts((prev) => ({ ...prev, [editingViewer.id]: v }))
                      }
                      onActiveChange={(v) =>
                        setViewerActiveDrafts((prev) => ({ ...prev, [editingViewer.id]: v }))
                      }
                      onPermissionChange={(fieldKey, checked) =>
                        updatePermissionDraft(editingViewer.id, fieldKey, checked)
                      }
                      onSidebarViewChange={(tabId, checked) =>
                        updateSidebarTabDraft(editingViewer.id, tabId, checked)
                      }
                      onSidebarEditChange={(tabId, checked) =>
                        updateSidebarEditTabDraft(editingViewer.id, tabId, checked)
                      }
                      resetPasswordDraft={resetPasswordDrafts[editingViewer.id]}
                      onOpenResetPassword={() => openResetPassword(editingViewer.id)}
                      onResetPasswordDraftChange={(v) =>
                        setResetPasswordDrafts((prev) => ({ ...prev, [editingViewer.id]: v }))
                      }
                      onCancelResetPassword={() => cancelResetPassword(editingViewer.id)}
                      onResetPassword={() => handleResetPassword(editingViewer.id)}
                      resettingPassword={resettingPasswordFor === editingViewer.id}
                      onSave={() => handleSaveViewerRow(editingViewer.id)}
                      onResetPermissions={() => handleResetViewerPermissions(editingViewer.id)}
                      onRemove={() => handleRemoveUser(editingViewer)}
                      removing={removingUserId === editingViewer.id}
                      isAdminAccount={profileAccessRole(editingViewer) === "admin"}
                      isSupportAdmin={
                        supportAdminDrafts[editingViewer.id] !== undefined
                          ? Boolean(supportAdminDrafts[editingViewer.id])
                          : supportAdminIdSet.has(editingViewer.id)
                      }
                      onSupportAdminChange={(v) =>
                        setSupportAdminDrafts((prev) => ({ ...prev, [editingViewer.id]: Boolean(v) }))
                      }
                      onClose={closeViewerEdit}
                    />
                  ) : null}

                  <section className="admin-user-mgmt-card admin-master-directory-card">
                    <div className="user-mgmt-header">
                      <div>
                        <h4 className="admin-user-mgmt-title">Owners, coordinators &amp; sales incharges</h4>
                      </div>
                    </div>
                    <div className="admin-master-toolbar">
                      <div className="admin-master-add-inline">
                        <input
                          type="text"
                          className="admin-master-input"
                          placeholder="Owner name"
                          value={newOwnerName}
                          onChange={(e) => setNewOwnerName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddOwner();
                            }
                          }}
                        />
                        <button type="button" className="btn-admin-add" onClick={handleAddOwner}>
                          Add owner
                        </button>
                      </div>
                      <div className="admin-master-add-inline">
                        <input
                          type="text"
                          className="admin-master-input"
                          placeholder="Coordinator name"
                          value={newCoordinatorName}
                          onChange={(e) => setNewCoordinatorName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCoordinator();
                            }
                          }}
                        />
                        <button type="button" className="btn-admin-add" onClick={handleAddCoordinator}>
                          Add coordinator
                        </button>
                      </div>
                      <div className="admin-master-add-inline">
                        <input
                          type="text"
                          className="admin-master-input"
                          placeholder="Sales incharge name"
                          value={newSalesInchargeName}
                          onChange={(e) => setNewSalesInchargeName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddSalesIncharge();
                            }
                          }}
                        />
                        <button type="button" className="btn-admin-add" onClick={handleAddSalesIncharge}>
                          Add sales incharge
                        </button>
                      </div>
                    </div>
                    {owners.length || coordinators.length || salesIncharges.length ? (
                      <div className="users-access-table-wrap users-access-table-wrap--compact users-access-table-wrap--master-scroll">
                        <table className="users-access-table users-access-table--compact">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Name</th>
                              <th>Type</th>
                              <th className="user-mgmt-action-col">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {owners.map((owner, index) => (
                              <tr key={`owner-${owner.id}`}>
                                <td className="admin-master-index">{index + 1}</td>
                                <td className="user-mgmt-name-cell">
                                  <span className="admin-master-name">{owner.name}</span>
                                </td>
                                <td>
                                  <span className="admin-master-type-pill admin-master-type-pill--owner">
                                    Owner
                                  </span>
                                </td>
                                <td>
                                  <div className="user-mgmt-icon-actions">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      className="size-9 shrink-0 border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700"
                                      title="Remove owner"
                                      aria-label={`Remove owner ${owner.name}`}
                                      onClick={() => handleDeleteOwner(owner)}
                                    >
                                      <Trash2 className="size-[18px]" strokeWidth={2} />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                            {coordinators.map((coordinator, index) => (
                              <tr key={`coord-${coordinator.id}`}>
                                <td className="admin-master-index">{owners.length + index + 1}</td>
                                <td className="user-mgmt-name-cell">
                                  <span className="admin-master-name">{coordinator.name}</span>
                                </td>
                                <td>
                                  <span className="admin-master-type-pill admin-master-type-pill--coordinator">
                                    Coordinator
                                  </span>
                                </td>
                                <td>
                                  <div className="user-mgmt-icon-actions">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      className="size-9 shrink-0 border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700"
                                      title="Remove coordinator"
                                      aria-label={`Remove coordinator ${coordinator.name}`}
                                      onClick={() => handleDeleteCoordinator(coordinator)}
                                    >
                                      <Trash2 className="size-[18px]" strokeWidth={2} />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                            {salesIncharges.map((row, index) => (
                              <tr key={`sales-${row.id}`}>
                                <td className="admin-master-index">
                                  {owners.length + coordinators.length + index + 1}
                                </td>
                                <td className="user-mgmt-name-cell">
                                  <span className="admin-master-name">{row.name}</span>
                                </td>
                                <td>
                                  <span className="admin-master-type-pill admin-master-type-pill--sales">
                                    Sales incharge
                                  </span>
                                </td>
                                <td>
                                  <div className="user-mgmt-icon-actions">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="icon"
                                      className="size-9 shrink-0 border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700"
                                      title="Remove sales incharge"
                                      aria-label={`Remove sales incharge ${row.name}`}
                                      onClick={() => handleDeleteSalesIncharge(row)}
                                    >
                                      <Trash2 className="size-[18px]" strokeWidth={2} />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="master-empty">No owners, coordinators, or sales incharges yet.</p>
                    )}
                  </section>
                  </>
                  )}
              </div>
            </section>
          )}
          </div>
      </DashboardShell>
      <MobileAppNav
        dashboardTab={dashboardTab}
        onSelectTab={selectDashboardTab}
        onCreate={() => {
          selectDashboardTab("printing");
          openCreateOrderForm();
        }}
        canCreate={isAdmin || viewerCanCreateOrders}
        canOpen={canOpenMobileTab}
        moreSections={mobileMoreSections}
        soonTabIds={DASHBOARD_SIDEBAR_SOON_TAB_IDS}
        renderSearch={(closeMore) => (
          <GlobalSearchBox
            query={globalSearchQuery}
            onQueryChange={setGlobalSearchQuery}
            orders={orders}
            outwardChallans={globalSearchOutwardChallans}
            contacts={globalSearchContacts}
            canAccessTab={canAccessDashboardTabForSearch}
            onSelect={(item) => {
              closeMore();
              handleGlobalSearchSelect(item);
            }}
            loadingExtras={globalSearchExtrasLoading}
            className="max-w-none"
          />
        )}
        onArchive={isAdmin ? () => setShowArchiveModal(true) : null}
        onLogout={handleSignOut}
      />

      {repeatOrderPickerOpen && (isAdmin || viewerCanCreateOrders) && (
        <div
          className="image-modal-backdrop repeat-order-modal-backdrop"
          onClick={closeRepeatOrderPicker}
        >
          <div
            className="repeat-order-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="repeat-order-modal-title"
          >
            <div className="repeat-order-modal-head">
              <h2 id="repeat-order-modal-title">Repeat order templates</h2>
              <button
                type="button"
                className="order-detail-close"
                aria-label="Close repeat order"
                onClick={closeRepeatOrderPicker}
              >
                ×
              </button>
            </div>
            <div className="repeat-order-templates">
              <div className="repeat-order-templates-head">
                <h3>Saved templates</h3>
                {templateDraft ? null : (
                  <button
                    type="button"
                    className="btn-repeat-order repeat-order-add-btn"
                    onClick={startNewTemplate}
                  >
                    + New template
                  </button>
                )}
              </div>
              {loadingOrderTemplates ? (
                <p className="repeat-order-empty">Loading templates…</p>
              ) : orderTemplates.length === 0 ? (
                <p className="repeat-order-empty">No templates yet.</p>
              ) : (
                <ul className="repeat-order-template-grid">
                  {orderTemplates.map((tpl) => {
                    const qty =
                      tpl.size_breakdown && typeof tpl.size_breakdown === "object"
                        ? Object.values(tpl.size_breakdown).reduce(
                            (sum, v) => sum + (Number.parseInt(v, 10) || 0),
                            0
                          )
                        : 0;
                    const coverPath = Array.isArray(tpl.image_paths) ? tpl.image_paths[0] : null;
                    const coverUrl = coverPath ? templateImagePublicUrl(coverPath) : null;
                    const imageCount = Array.isArray(tpl.image_paths) ? tpl.image_paths.length : 0;
                    return (
                      <li key={tpl.id} className="repeat-order-template-card">
                        <div className="repeat-order-template-card-head">
                          <div className="repeat-order-template-name">{tpl.name}</div>
                          {imageCount > 1 ? (
                            <span className="repeat-order-template-image-count">
                              +{imageCount - 1} more
                            </span>
                          ) : null}
                        </div>
                        <div
                          className={`repeat-order-template-card-image ${
                            coverUrl ? "has-image" : "is-empty"
                          }`}
                        >
                          {coverUrl ? (
                            <img src={coverUrl} alt={`Reference for ${tpl.name}`} loading="lazy" />
                          ) : (
                            <span className="repeat-order-template-image-placeholder">
                              Reference image
                            </span>
                          )}
                        </div>
                        <div className="repeat-order-template-meta">
                          {tpl.customer_name ? <span>{tpl.customer_name}</span> : null}
                          {tpl.product_name ? <span>{tpl.product_name}</span> : null}
                          {qty > 0 ? <span>Qty {qty}</span> : null}
                        </div>
                        <div className="repeat-order-template-actions">
                          <button
                            type="button"
                            className="btn-repeat-order"
                            onClick={() => handleUseTemplate(tpl)}
                          >
                            Use
                          </button>
                          {isAdmin || String(tpl.user_id ?? "") === String(session?.user?.id ?? "") ? (
                            <>
                              <button
                                type="button"
                                className="repeat-order-template-btn"
                                onClick={() => startEditTemplate(tpl)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="repeat-order-template-btn repeat-order-template-btn--danger"
                                onClick={() => handleDeleteTemplate(tpl)}
                              >
                                Delete
                              </button>
                            </>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {templateDraft ? (
              <form className="repeat-order-template-form" onSubmit={handleSaveTemplate}>
                <h3>
                  {templateEditingId === "new" ? "New template" : "Edit template"}
                </h3>
                <div className="repeat-order-form-grid">
                  <label>
                    Template name
                    <input
                      type="text"
                      required
                      placeholder="e.g. Acme weekly cotton tee"
                      value={templateDraft.name}
                      onChange={(e) => updateTemplateDraft({ name: e.target.value })}
                    />
                  </label>
                  <label>
                    Customer
                    <input
                      type="text"
                      value={templateDraft.customer_name}
                      onChange={(e) => updateTemplateDraft({ customer_name: e.target.value })}
                    />
                  </label>
                  <label>
                    Owner
                    <MasterListSelectField
                      id="template-owner-name"
                      value={templateDraft.owner_name}
                      onValueChange={(next) => updateTemplateDraft({ owner_name: next })}
                      options={owners.map((o) => ({ value: o.name, label: o.name }))}
                      onAdd={isAdminUser ? addOwnerFromDropdown : undefined}
                      placeholder="—"
                      addPlaceholder="Owner name"
                      allowEmptyOption
                    />
                  </label>
                  <label>
                    Coordinator
                    <MasterListSelectField
                      id="template-coordinator-name"
                      value={templateDraft.coordinator_name}
                      onValueChange={(next) => updateTemplateDraft({ coordinator_name: next })}
                      options={createFormCoordinatorOptions.map((opt) => ({
                        value: opt.name,
                        label: opt.name
                      }))}
                      onAdd={isAdminUser ? addCoordinatorFromDropdown : undefined}
                      placeholder="—"
                      addPlaceholder="Coordinator name"
                      allowEmptyOption
                    />
                  </label>
                  <label className="repeat-order-form-wide">
                    Product name
                    <input
                      type="text"
                      value={templateDraft.product_name}
                      onChange={(e) => updateTemplateDraft({ product_name: e.target.value })}
                    />
                  </label>
                  <div
                    className="repeat-order-form-wide repeat-order-colors-field colors-field"
                    ref={templateColorPickerRef}
                  >
                    <span className="repeat-order-colors-label">Colors</span>
                    <button
                      type="button"
                      className={`color-field-trigger ${templateColorPickerOpen ? "is-open" : ""}`}
                      aria-label="Colors"
                      aria-expanded={templateColorPickerOpen}
                      aria-haspopup="dialog"
                      aria-controls="template-color-picker-popover"
                      onClick={() => setTemplateColorPickerOpen((o) => !o)}
                    >
                      <span className="color-field-trigger__value">
                        {(templateDraft.colors ?? []).length === 0 ? (
                          <span className="color-field-placeholder">Click to choose colors…</span>
                        ) : (
                          templateDraft.colors.map((c, i) => (
                            <span
                              key={`${c}-${i}`}
                              className="color-field-trigger__dot"
                              style={{
                                backgroundColor: swatchBackgroundForColor(c),
                                backgroundImage: "none"
                              }}
                              title={c}
                              aria-hidden
                            />
                          ))
                        )}
                      </span>
                      <span className="color-field-trigger__chevron" aria-hidden>
                        {templateColorPickerOpen ? "▲" : "▼"}
                      </span>
                    </button>
                    {templateColorPickerOpen ? (
                      <MacStyleColorPicker
                        popoverId="template-color-picker-popover"
                        open={templateColorPickerOpen}
                        colors={templateDraft.colors ?? []}
                        onChange={(nextColors) =>
                          updateTemplateDraft({ colors: nextColors })
                        }
                        onClose={() => setTemplateColorPickerOpen(false)}
                      />
                    ) : null}
                  </div>
                  <label>
                    Printing mtrs
                    <input
                      type="text"
                      inputMode="decimal"
                      value={templateDraft.printing_mtrs}
                      onChange={(e) => updateTemplateDraft({ printing_mtrs: e.target.value })}
                    />
                  </label>
                  <label>
                    Order cost
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={templateDraft.order_cost}
                      onChange={(e) => updateTemplateDraft({ order_cost: e.target.value })}
                    />
                  </label>
                  <label>
                    Printing cost
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={templateDraft.printing_cost}
                      onChange={(e) => updateTemplateDraft({ printing_cost: e.target.value })}
                    />
                  </label>
                  <label>
                    Payment method
                    <select
                      value={templateDraft.payment_method}
                      onChange={(e) => updateTemplateDraft({ payment_method: e.target.value })}
                    >
                      <option value="">—</option>
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Delivery method
                    <select
                      value={templateDraft.delivery_method}
                      onChange={(e) => updateTemplateDraft({ delivery_method: e.target.value })}
                    >
                      <option value="">—</option>
                      {DELIVERY_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="repeat-order-form-check">
                    <input
                      type="checkbox"
                      checked={Boolean(templateDraft.is_production_order)}
                      onChange={(e) =>
                        updateTemplateDraft({ is_production_order: e.target.checked })
                      }
                    />
                    Production order
                  </label>
                  {templateDraft.is_production_order ? (
                    <label>
                      Expected handover to printing
                      <DatePicker
                        id="template-draft-handover"
                        value={templateDraft.expected_handover_to_printing ?? ""}
                        onChange={(next) =>
                          updateTemplateDraft({ expected_handover_to_printing: next })
                        }
                      />
                    </label>
                  ) : null}
                </div>

                <fieldset className="repeat-order-sizes">
                  <legend>Default size breakdown (qty per size)</legend>
                  <div className="repeat-order-sizes-grid">
                    {ORDER_SIZE_COLUMNS.map(({ key, label }) => (
                      <label key={key}>
                        {label}
                        <input
                          type="text"
                          inputMode="numeric"
                          value={templateDraft.sizes?.[key] ?? ""}
                          onChange={(e) => updateTemplateDraftSize(key, e.target.value)}
                        />
                      </label>
                    ))}
                  </div>
                  {(templateDraft.extraSizes ?? []).map((row) => (
                    <div className="repeat-order-extra-size" key={row.id}>
                      <input
                        type="text"
                        placeholder="Custom size (e.g. 4XL)"
                        value={row.label}
                        onChange={(e) =>
                          updateTemplateExtraSize(row.id, { label: e.target.value })
                        }
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Qty"
                        value={row.qty}
                        onChange={(e) => updateTemplateExtraSize(row.id, { qty: e.target.value })}
                      />
                      <button
                        type="button"
                        className="repeat-order-template-btn repeat-order-template-btn--danger"
                        onClick={() => removeTemplateExtraSize(row.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="repeat-order-template-btn"
                    onClick={addTemplateExtraSize}
                  >
                    + Add custom size
                  </button>
                </fieldset>

                <label className="repeat-order-form-wide repeat-order-form-textarea">
                  Remarks
                  <textarea
                    rows={2}
                    value={templateDraft.remarks}
                    onChange={(e) => updateTemplateDraft({ remarks: e.target.value })}
                  />
                </label>

                <fieldset className="repeat-order-images">
                  <legend>Reference images</legend>
                  <div className="repeat-order-image-grid">
                    {(templateDraft.existingImagePaths ?? []).map((path) => {
                      const url = templateImagePublicUrl(path);
                      return (
                        <div key={path} className="repeat-order-image-thumb">
                          {url ? <img src={url} alt="Saved reference" /> : null}
                          <button
                            type="button"
                            className="repeat-order-image-remove"
                            aria-label="Remove saved image"
                            onClick={() => removeTemplateExistingImage(path)}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                    {(templateDraft.newImageFiles ?? []).map((file, idx) => {
                      const url = URL.createObjectURL(file);
                      return (
                        <div
                          key={`${file.name}-${idx}`}
                          className="repeat-order-image-thumb repeat-order-image-thumb--pending"
                        >
                          <img
                            src={url}
                            alt="New reference"
                            onLoad={() => URL.revokeObjectURL(url)}
                          />
                          <span className="repeat-order-image-pending-badge">Pending upload</span>
                          <button
                            type="button"
                            className="repeat-order-image-remove"
                            aria-label="Remove pending image"
                            onClick={() => removeTemplateNewImage(idx)}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      handleTemplateImageFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </fieldset>

                <div className="repeat-order-form-actions">
                  <button type="button" onClick={cancelTemplateDraft} disabled={savingTemplate}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-repeat-order"
                    disabled={savingTemplate}
                  >
                    {savingTemplate
                      ? "Saving…"
                      : templateEditingId === "new"
                        ? "Save template"
                        : "Update template"}
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      )}
      <CreateOrderModal
        open={
          showCreateForm &&
          (dashboardTab === "printing" || dashboardTab === "production_tracker") &&
          (isAdmin || viewerCanCreateOrders)
        }
        onOpenChange={(open) => {
          if (!open) closeCreateOrderForm();
        }}
        title={
          createFormMode === "sample_job_sheet"
            ? "Create Sample Jobsheet"
            : createFormMode === "job_sheet"
            ? "Create Job sheet"
            : createFormMode === "sticker"
              ? isAdmin
                ? "Place Sticker Order (Master Admin)"
                : "Place Sticker Order"
              : createFormMode === "sampling"
                ? isAdmin
                  ? "Create Sampling Order (Master Admin)"
                  : "Create Sampling Order"
                : isAdmin
                  ? "Create New Order (Master Admin)"
                  : "Create New Order"
        }
      >
              {createFormMode === "job_sheet" || createFormMode === "sample_job_sheet" ? (
                <CreateJobSheetForm
                  form={jobSheetForm}
                  onChange={setJobSheetForm}
                  salesIncharges={salesIncharges}
                  onAddSalesIncharge={isAdminUser ? addSalesInchargeFromDropdown : undefined}
                  saving={savingJobSheet}
                  onSubmit={handleCreateJobSheet}
                  onCancel={cancelJobSheetForm}
                  advanceProofFiles={jobSheetAdvanceProofFiles}
                  onAdvanceProofFilesChange={setJobSheetAdvanceProofFiles}
                  paymentProofFiles={jobSheetPaymentProofFiles}
                  onPaymentProofFilesChange={setJobSheetPaymentProofFiles}
                  approvalImageFile={jobSheetApprovalImageFile}
                  onApprovalImageFileChange={setJobSheetApprovalImageFile}
                  inventoryProducts={inventoryProducts}
                  loadingInventoryProducts={loadingInventoryProducts}
                  hideTotalQuantity={createFormMode === "sample_job_sheet"}
                  hideCommerceExtras={createFormMode === "sample_job_sheet"}
                  requireDeliveryDate={createFormMode !== "sample_job_sheet"}
                  deliveryDateLabel={
                    createFormMode === "sample_job_sheet"
                      ? "Sampling required on"
                      : "Delivery required on"
                  }
                />
              ) : createFormMode === "sticker" ? (
                <CreateStickerOrderForm
                  form={stickerOrderForm}
                  onChange={setStickerOrderForm}
                  orderDate={todayLocalISODate()}
                  customerAssetFiles={customerAssetFiles}
                  onCustomerAssetsSelected={onCustomerAssetsSelected}
                  removeCustomerAssetFile={removeCustomerAssetFile}
                  saving={savingStickerOrder}
                  onSubmit={handleCreateStickerOrder}
                  onCancel={closeCreateOrderForm}
                  variant="sticker"
                />
              ) : createFormMode === "sampling" ? (
                <CreateStickerOrderForm
                  form={samplingOrderForm}
                  onChange={setSamplingOrderForm}
                  orderDate={todayLocalISODate()}
                  customerAssetFiles={customerAssetFiles}
                  onCustomerAssetsSelected={onCustomerAssetsSelected}
                  removeCustomerAssetFile={removeCustomerAssetFile}
                  mockupFiles={samplingMockupFiles}
                  onMockupsSelected={onSamplingMockupsSelected}
                  removeMockupFile={removeSamplingMockupFile}
                  saving={savingSamplingOrder}
                  onSubmit={handleCreateSamplingOrder}
                  onCancel={closeCreateOrderForm}
                  variant="sampling"
                />
              ) : (
              <form className="create-order-form" onSubmit={handleCreateOrder}>
            <div className="order-form-cell">
              <label htmlFor="create-order-date">Order date</label>
              <input
                id="create-order-date"
                type="text"
                readOnly
                className="order-form-readonly-input"
                value={todayLocalISODate()}
              />
            </div>
            <div className="order-form-cell order-form-orderid-multi">
              <label htmlFor="create-order-external-id">Order IDs</label>
              <div className="order-id-multi">
                <div className="order-id-multi-field" role="group" aria-label="Order IDs">
                  {Array.isArray(orderForm.order_ids) && orderForm.order_ids.length ? (
                    <div className="order-id-multi-chips" aria-label="Selected order ids">
                      {orderForm.order_ids.map((id) => (
                        <span key={id} className="order-id-chip">
                          <span className="order-id-chip-value">{id}</span>
                          <button
                            type="button"
                            className="order-id-chip-remove"
                            aria-label={`Remove ${id}`}
                            onClick={() => removeOrderIdToken(id)}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <input
                    id="create-order-external-id"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder={
                      Array.isArray(orderForm.order_ids) && orderForm.order_ids.length
                        ? "Add another…"
                        : "Type order id and press Enter (e.g. 01323)"
                    }
                    value={orderIdDraft}
                    onChange={(e) => setOrderIdDraft(e.target.value.replace(/\D/g, ""))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addOrderIdsFromRaw(orderIdDraft);
                        setOrderIdDraft("");
                      }
                      if (e.key === "," || e.key === ";") {
                        e.preventDefault();
                        addOrderIdsFromRaw(orderIdDraft);
                        setOrderIdDraft("");
                      }
                      if (e.key === "Backspace" && !orderIdDraft) {
                        const cur = orderForm.order_ids ?? [];
                        const last = cur[cur.length - 1];
                        if (last) removeOrderIdToken(last);
                      }
                    }}
                    onBlur={() => {
                      if (orderIdDraft.trim()) {
                        addOrderIdsFromRaw(orderIdDraft);
                        setOrderIdDraft("");
                      }
                    }}
                    onPaste={(e) => {
                      const text = e.clipboardData?.getData("text") ?? "";
                      const digitsOnly = String(text).replace(/\D/g, "");
                      const tokens = parseOrderIdTokens(text);
                      if (tokens.length > 1) {
                        e.preventDefault();
                        addOrderIdsFromRaw(text);
                        setOrderIdDraft("");
                        return;
                      }
                      // single token paste: just keep digits in the input
                      if (digitsOnly !== text) {
                        e.preventDefault();
                        setOrderIdDraft(digitsOnly);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="order-id-multi-add"
                    onClick={() => {
                      addOrderIdsFromRaw(orderIdDraft);
                      setOrderIdDraft("");
                    }}
                    aria-label="Add order id"
                    title="Add"
                  >
                    +
                  </button>
                  {Array.isArray(orderForm.order_ids) && orderForm.order_ids.length ? (
                    <button
                      type="button"
                      className="order-id-multi-clear"
                      onClick={clearAllOrderIds}
                      title="Clear all"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="order-form-cell">
              <label htmlFor="create-order-due-date">Delivery Date</label>
              <DatePicker
                id="create-order-due-date"
                value={orderForm.due_date}
                onChange={(next) => setOrderForm((prev) => ({ ...prev, due_date: next }))}
                required
              />
            </div>
            <div className="order-form-cell order-form-span-3 order-form-production-block">
              <div className="order-form-production-row">
                <div className="order-form-production-left">
                  <span className="order-form-label" id="create-production-legend">
                    Production order
                  </span>
                  <div className="order-form-radio-row" role="group" aria-labelledby="create-production-legend">
                    <label className="order-form-radio-label">
                      <input
                        type="radio"
                        name="is_production_order"
                        checked={!orderForm.is_production_order}
                        onChange={() => {
                          setPrintingFormJobSheetStatus(null);
                          setOrderForm((prev) => ({
                            ...prev,
                            is_production_order: false,
                            expected_handover_to_printing: ""
                          }));
                        }}
                      />
                      No
                    </label>
                    <label className="order-form-radio-label">
                      <input
                        type="radio"
                        name="is_production_order"
                        checked={orderForm.is_production_order}
                        onChange={() => setOrderForm((prev) => ({ ...prev, is_production_order: true }))}
                      />
                      Yes
                    </label>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Currently:{" "}
                    <span className="font-medium text-foreground">
                      {orderForm.is_production_order ? "Production order" : "Printing order only"}
                    </span>
                  </p>
                </div>
                {orderForm.is_production_order ? (
                  <div className="order-form-handover-field">
                    <label htmlFor="create-order-handover">Expected product handover to printing</label>
                    <div className="order-form-handover-actions">
                      <DatePicker
                        id="create-order-handover"
                        value={orderForm.expected_handover_to_printing}
                        onChange={(next) =>
                          setOrderForm((prev) => ({
                            ...prev,
                            expected_handover_to_printing: next
                          }))
                        }
                        required={!printingFormJobSheetStatus?.jobSheetOrderId}
                      />
                      {!printingFormJobSheetStatus?.jobSheetOrderId ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          onClick={() => void openCreateJobSheetFromPrintingForm()}
                        >
                          Create job sheet
                        </Button>
                      ) : null}
                    </div>
                    {printingFormJobSheetStatus?.jobSheetOrderId ? (
                      <Alert className="mt-2 border-emerald-500/40 bg-emerald-500/10">
                        <AlertTitle className="text-emerald-700 dark:text-emerald-300">
                          Job sheet created
                        </AlertTitle>
                        <AlertDescription className="text-emerald-800 dark:text-emerald-200">
                          Job sheet #{printingFormJobSheetStatus.jobSheetOrderId} has been created
                          successfully for this order. Production tracker has this job. When you save
                          this form, the printing order will be saved as{" "}
                          <strong>printing order only</strong> (not production).
                        </AlertDescription>
                      </Alert>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="order-form-cell order-form-cell--full">
              <label htmlFor="create-payment-method">Payment method</label>
              <select
                id="create-payment-method"
                name="payment_method"
                value={orderForm.payment_method}
                onChange={onOrderFormChange}
                required
              >
                <option value="">Select payment method</option>
                {PAYMENT_METHODS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {paymentMethodRequiresProof(orderForm.payment_method) ? (
                <div className="order-form-payment-screenshot">
                  <label htmlFor="create-payment-screenshot">
                    Payment proof <span className="order-form-required">(required)</span>
                  </label>
                  <input
                    id="create-payment-screenshot"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => setPaymentScreenshotFiles(Array.from(e.target.files ?? []))}
                    required
                  />
                  {paymentScreenshotFiles.length > 0 ? (
                    <p className="order-form-file-name">
                      Selected: {paymentScreenshotFiles.map((f) => f.name).join(", ")}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="order-form-cell">
              <label htmlFor="create-delivery-method">Delivery</label>
              <select
                id="create-delivery-method"
                name="delivery_method"
                value={orderForm.delivery_method}
                onChange={onOrderFormChange}
                required
              >
                <option value="">Select delivery</option>
                {DELIVERY_METHODS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="order-form-cell">
              <MasterListSelectField
                id="create-owner-name"
                label="Owner"
                value={orderForm.owner_name}
                onValueChange={(next) => setOrderForm((prev) => ({ ...prev, owner_name: next }))}
                options={owners.map((owner) => ({ value: owner.name, label: owner.name }))}
                onAdd={isAdminUser ? addOwnerFromDropdown : undefined}
                placeholder="Select Owner"
                addPlaceholder="Owner name"
                required
              />
            </div>
            <div className="order-form-cell">
              <label htmlFor="create-customer-name">Customer Name</label>
            <input
              id="create-customer-name"
              name="customer_name"
              placeholder="Customer Name"
              value={orderForm.customer_name}
              onChange={onOrderFormChange}
              required
            />
            </div>
            <div className="order-form-cell">
              <MasterListSelectField
                id="create-coordinator-name"
                label="Coordinator"
                value={orderForm.coordinator_name}
                onValueChange={(next) => setOrderForm((prev) => ({ ...prev, coordinator_name: next }))}
                options={createFormCoordinatorOptions.map((opt) => ({
                  value: opt.name,
                  label: opt.name
                }))}
                onAdd={isAdminUser ? addCoordinatorFromDropdown : undefined}
                placeholder="Select Coordinator"
                addPlaceholder="Coordinator name"
                required
              />
            </div>
            <div className="order-form-cell order-form-span-3 order-form-product-colors">
              <div className="order-form-product-block order-form-cell">
                <PrintingOrderProductField
                  id="create-product-name"
                  products={inventoryProducts}
                  loading={loadingInventoryProducts}
                  productName={orderForm.product_name}
                  onProductNameChange={(next) =>
                    setOrderForm((prev) => ({ ...prev, product_name: next }))
                  }
                  onColorsChange={(nextColors) =>
                    setOrderForm((prev) => ({ ...prev, colors: nextColors }))
                  }
                  required
                />
              </div>
              <div className="order-form-colors-block colors-field order-form-cell" ref={colorPickerRef}>
                <label htmlFor="color-picker-trigger">Colors</label>
                <button
                  type="button"
                  id="color-picker-trigger"
                  className={`color-field-trigger ${colorPickerOpen ? "is-open" : ""}`}
                  aria-label="Colors"
                  aria-expanded={colorPickerOpen}
                  aria-haspopup="dialog"
                  aria-controls="color-picker-popover"
                  onClick={() => setColorPickerOpen((o) => !o)}
                >
                  <span className="color-field-trigger__value">
                    {orderForm.colors.length === 0 ? (
                      <span className="color-field-placeholder">Click to choose colors…</span>
                    ) : (
                      orderForm.colors.map((c, i) => (
                        <span
                          key={`${c}-${i}`}
                          className="color-field-trigger__dot"
                          style={{
                            backgroundColor: swatchBackgroundForColor(c),
                            backgroundImage: "none"
                          }}
                          title={c}
                          aria-hidden
                        />
                      ))
                    )}
                  </span>
                  <span className="color-field-trigger__chevron" aria-hidden>
                    {colorPickerOpen ? "▲" : "▼"}
                  </span>
                </button>
                {colorPickerOpen ? (
                  <MacStyleColorPicker
                    popoverId="color-picker-popover"
                    open={colorPickerOpen}
                    colors={orderForm.colors}
                    onChange={(nextColors) =>
                      setOrderForm((prev) => ({ ...prev, colors: nextColors }))
                    }
                    onClose={() => setColorPickerOpen(false)}
                  />
                ) : null}
              </div>
            </div>
            <div className="order-form-cell">
              <label htmlFor="create-printing-mtrs">Printing Mtrs</label>
            <input
              id="create-printing-mtrs"
              name="printing_mtrs"
              type="number"
              min="0"
              step="0.01"
              placeholder="Printing Mtrs"
              value={orderForm.printing_mtrs}
              onChange={onOrderFormChange}
            />
            </div>
            <div className="order-form-cell">
              <label htmlFor="create-order-order-cost">Order cost</label>
              <input
                id="create-order-order-cost"
                name="order_cost"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={orderForm.order_cost}
                onChange={onOrderFormChange}
              />
            </div>
            <div className="order-form-cell">
              <label htmlFor="create-order-printing-cost">Printing cost</label>
              <input
                id="create-order-printing-cost"
                name="printing_cost"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={orderForm.printing_cost}
                onChange={onOrderFormChange}
              />
            </div>
            <div className="order-form-cell order-form-span-2 order-sizes-remarks-pair">
              <div className="order-size-compact" aria-labelledby="order-size-heading">
                <span id="order-size-heading" className="order-size-compact-heading">
                  Quantities by size
                </span>
                <div className="order-size-grid" role="group" aria-label="Pieces per size">
                  {ORDER_SIZE_COLUMNS.map(({ key, label }) => (
                    <div key={key} className="order-size-grid-cell">
                      <span className="order-size-grid-label">{label}</span>
                      <input
                        className="order-size-grid-input"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={5}
                        placeholder="0"
                        aria-label={`Quantity ${label}`}
                        value={orderForm.sizes[key] ?? ""}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, "");
                          setOrderForm((prev) => ({
                            ...prev,
                            sizes: { ...prev.sizes, [key]: v }
                          }));
                        }}
                      />
                    </div>
                  ))}
                </div>
                {orderForm.extraSizes.length > 0 ? (
                  <div className="order-size-extra-list" role="group" aria-label="Extra sizes">
                    {orderForm.extraSizes.map((row) => (
                      <div key={row.id} className="order-size-extra-row">
                        <input
                          className="order-size-extra-label"
                          type="text"
                          placeholder="Size name (e.g. 4XL, 28)"
                          aria-label="Extra size name"
                          autoCapitalize="characters"
                          spellCheck={false}
                          value={row.label}
                          onChange={(e) => {
                            const label = e.target.value.toUpperCase();
                            setOrderForm((prev) => ({
                              ...prev,
                              extraSizes: prev.extraSizes.map((r) =>
                                r.id === row.id ? { ...r, label } : r
                              )
                            }));
                          }}
                        />
                        <input
                          className="order-size-grid-input order-size-extra-qty"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={5}
                          placeholder="0"
                          aria-label={`Quantity ${row.label || "extra size"}`}
                          value={row.qty}
                          onChange={(e) => {
                            const qty = e.target.value.replace(/\D/g, "");
                            setOrderForm((prev) => ({
                              ...prev,
                              extraSizes: prev.extraSizes.map((r) =>
                                r.id === row.id ? { ...r, qty } : r
                              )
                            }));
                          }}
                        />
                        <button
                          type="button"
                          className="order-size-extra-remove"
                          aria-label="Remove extra size"
                          onClick={() =>
                            setOrderForm((prev) => ({
                              ...prev,
                              extraSizes: prev.extraSizes.filter((r) => r.id !== row.id)
                            }))
                          }
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
                <button
                  type="button"
                  className="btn-add-extra-sizes"
                  onClick={() =>
                    setOrderForm((prev) => ({
                      ...prev,
                      extraSizes: [...prev.extraSizes, newExtraSizeRow()]
                    }))
                  }
                >
                  Add extra sizes
                </button>
                <p className="order-size-total">
                  Total: <strong>{sumSizeForm(orderForm.sizes, orderForm.extraSizes)}</strong>
                </p>
              </div>
              <div className="order-remarks-in-pair">
                <label htmlFor="create-order-remarks">Remarks (optional)</label>
                <textarea
                  id="create-order-remarks"
                  name="remarks"
                  placeholder="Notes for production, shipping, etc."
                  value={orderForm.remarks}
                  onChange={onOrderFormChange}
                />
              </div>
            </div>
            <div className="order-form-cell order-form-cell--full order-form-customer-assets">
              <label htmlFor="create-customer-assets">Asset</label>
              <input
                id="create-customer-assets"
                type="file"
                multiple
                className="order-form-asset-input"
                onChange={onCustomerAssetsSelected}
              />
              {customerAssetFiles.length > 0 ? (
                <ul className="order-form-asset-list">
                  {customerAssetFiles.map((file, index) => (
                    <li key={`${file.name}-${file.size}-${index}`} className="order-form-asset-item">
                      <span className="order-form-asset-name" title={file.name}>
                        {file.name}
                      </span>
                      <span className="order-form-asset-meta">
                        {file.type || "file"}
                        {file.size ? ` · ${Math.round(file.size / 1024)} KB` : ""}
                      </span>
                      <div className="order-form-asset-actions">
                        <button type="button" onClick={() => downloadLocalFile(file)}>
                          Download
                        </button>
                        <button
                          type="button"
                          className="order-form-asset-remove"
                          onClick={() => removeCustomerAssetFile(index)}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <div className="order-form-cell order-form-cell--full">
              <label htmlFor="create-order-mockups">Mockups</label>
              <input
                id="create-order-mockups"
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setDesignFiles(Array.from(e.target.files ?? []))}
                required
              />
            </div>
            <div className="order-form-actions order-form-span-3">
              <Button type="button" variant="destructive" onClick={closeCreateOrderForm}>
                Cancel
              </Button>
              <Button type="submit" variant="success" disabled={savingOrder}>
                {savingOrder ? "Saving…" : "Save Job"}
              </Button>
            </div>
          </form>
              )}
      </CreateOrderModal>

      <MockupStudio open={showMockupStudio} onClose={() => setShowMockupStudio(false)} />
      <PrintCalculatorModal
        open={printCalculatorOpen}
        onClose={() => setPrintCalculatorOpen(false)}
        isAdmin={isAdmin}
        userId={session?.user?.id}
      />
      {activeViewOrder && (
        <Dialog
          open
          modal={!orderHistoryTarget && !mobileStatusOrder && !changeRequestOrder}
          onOpenChange={(open) => {
            if (!open) {
              closePreview();
              closeViewOrder();
            }
          }}
        >
          <DialogContent
            data-mobile-fullscreen=""
            className="flex max-h-[92vh] w-[min(820px,96vw)] max-w-[820px] flex-col gap-0 overflow-hidden border bg-background p-0 shadow-lg sm:max-w-[820px] max-md:rounded-none [&>button:last-child]:hidden"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => {
              if (previewImages.length > 0) {
                e.preventDefault();
                closePreview();
              }
              if (mobileStatusOrder || changeRequestOrder) e.preventDefault();
            }}
            onInteractOutside={(e) => {
              if (previewImages.length > 0 || mobileStatusOrder || changeRequestOrder) e.preventDefault();
            }}
          >
            <div className="relative min-h-0 flex-1 overflow-y-auto max-md:flex max-md:h-full max-md:flex-col max-md:overflow-hidden">
            <OrderDetailPanel
              order={activeViewOrder}
              onClose={closeViewOrder}
              profileLoading={profileLoading}
              profileError={profileError}
              isAdmin={isAdmin}
              isSalesReviewer={isSalesReviewer}
              canUseOrderControls={canUseOrderControls}
              viewerMayUpdateOrders={viewerMayUpdateOrders}
              canCurrentUserEdit={canCurrentUserEdit}
              coordinators={coordinators}
              viewerProfiles={viewerProfiles}
              owners={owners}
              adminOrderDrafts={adminOrderDrafts}
              patchAdminOrderDraft={patchAdminOrderDraft}
              statusUpdates={statusUpdates}
              remarksUpdates={remarksUpdates}
              qtyUpdates={qtyUpdates}
              dueDateUpdates={dueDateUpdates}
              printingMtrsUpdates={printingMtrsUpdates}
              coordinatorUpdates={coordinatorUpdates}
              receivedAtPrintingUpdates={receivedAtPrintingUpdates}
              setCoordinatorUpdates={setCoordinatorUpdates}
              setQtyUpdates={setQtyUpdates}
              setDueDateUpdates={setDueDateUpdates}
              setRemarksUpdates={setRemarksUpdates}
              setPrintingMtrsUpdates={setPrintingMtrsUpdates}
              setReceivedAtPrintingUpdates={setReceivedAtPrintingUpdates}
              designReviewNoteOpen={designReviewNoteOpen}
              designReviewNoteDrafts={designReviewNoteDrafts}
              setDesignReviewNoteDrafts={setDesignReviewNoteDrafts}
              setDesignReviewNoteOpen={setDesignReviewNoteOpen}
              savingDesignReviewOrderId={savingDesignReviewOrderId}
              uploadingPostDesignOrderId={uploadingPostDesignOrderId}
              archivingPostDesignOrderId={archivingPostDesignOrderId}
              persistOrderStatus={persistOrderStatus}
              handleViewerUpdate={handleViewerUpdate}
              handleAppendPostApprovedDesignImages={handleAppendPostApprovedDesignImages}
              handleAppendPaymentProof={handleAppendPaymentProof}
              handleAppendJobSheetPaymentProof={handleAppendJobSheetPaymentProof}
              handleAppendJobSheetAdvanceProof={handleAppendJobSheetAdvanceProof}
              handleAppendJobSheetApprovalImage={handleAppendJobSheetApprovalImage}
              handleUpdatePaymentMethod={handleUpdatePaymentMethod}
              uploadingPaymentProofOrderId={uploadingPaymentProofOrderId}
              handleArchiveApprovedDesignImages={handleArchiveApprovedDesignImages}
              handleApprovePostDesign={handleApprovePostDesign}
              openPostDesignChangesInput={openPostDesignChangesInput}
              handleSubmitPostDesignChanges={handleSubmitPostDesignChanges}
              openOrderHistory={openOrderHistory}
              handleMarkComplete={handleMarkComplete}
              handleDeleteOrder={handleDeleteOrder}
              onCancelOrder={
                canCancelPrintingOrder(activeViewOrder) ? () => setCancelOrderTarget(activeViewOrder) : null
              }
              onRequestChange={
                activeViewOrder.status !== "cancelled" && !activeViewOrder._isPending
                  ? () => setChangeRequestOrder(activeViewOrder)
                  : null
              }
              onRepeatOrder={isAdmin || viewerCanCreateOrders ? openRepeatOrderPicker : null}
              onChangeStatus={
                canUseOrderControls && canCurrentUserEdit("status") && activeViewOrder.status !== "cancelled"
                  ? () => setMobileStatusOrder(activeViewOrder)
                  : null
              }
              openPreview={openPreview}
              renderStageIcon={renderStageIcon}
              OrderColorsCell={OrderColorsCell}
              onAddOwner={isAdmin ? addOwnerFromDropdown : undefined}
              onAddCoordinator={isAdmin ? addCoordinatorFromDropdown : undefined}
            />
            <ImagePreviewModal
              images={previewImages}
              index={previewIndex}
              onClose={closePreview}
              onPrev={prevPreview}
              onNext={nextPreview}
              alt="Mockup preview"
            />
            </div>
          </DialogContent>
        </Dialog>
      )}
      {orderHistoryTarget ? (
        <OrderHistoryModal
          order={orderHistoryTarget}
          entries={orderHistoryEntries}
          loading={orderHistoryLoading}
          error={orderHistoryError}
          onClose={closeOrderHistory}
          onRefresh={refreshOrderHistory}
        />
      ) : null}
      <OrderChangeRequestDialog
        order={changeRequestOrder}
        open={Boolean(changeRequestOrder)}
        canReview={isAdmin || Boolean(currentUserPermissions.can_review_order_changes)}
        isAdmin={isAdmin}
        userId={session?.user?.id}
        onClose={() => setChangeRequestOrder(null)}
        onChanged={fetchOrders}
      />
      <CancelOrderDialog
        order={cancelOrderTarget}
        open={Boolean(cancelOrderTarget)}
        saving={cancelOrderSaving}
        onClose={() => {
          if (!cancelOrderSaving) setCancelOrderTarget(null);
        }}
        onConfirm={confirmCancelOrder}
      />
      <HoldOrderDialog
        order={holdOrderTarget}
        open={Boolean(holdOrderTarget)}
        saving={holdOrderSaving}
        onClose={() => {
          if (!holdOrderSaving) setHoldOrderTarget(null);
        }}
        onConfirm={confirmHoldOrder}
      />
      {session?.user ? (
        <UserProfileSettingsDialog
          open={profileSettingsOpen}
          onOpenChange={setProfileSettingsOpen}
          userId={session.user.id}
          userName={profile?.full_name ?? session.user.email ?? ""}
          userEmail={profile?.email ?? session.user.email ?? ""}
          avatarPath={profile?.avatar_path}
          tonePath={profile?.notification_tone_path}
          tonesEnabled={statusTonesEnabled}
          onAvatarPathChange={(patch) => {
            setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
            void fetchViewersAndPermissions();
          }}
          onTonePathChange={(patch) => {
            setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
          }}
        />
      ) : null}
      {showArchiveModal && (
        <div className="image-modal-backdrop" onClick={() => setShowArchiveModal(false)}>
          <div className="archive-modal" onClick={(e) => e.stopPropagation()}>
            <div className="archive-modal-head">
              <h3>Monthly cloud archive</h3>
              <button type="button" onClick={() => setShowArchiveModal(false)}>
                x
              </button>
            </div>
            <MonthlyArchivePanel
              inModal
              orders={orders}
              onPurged={() => {
                fetchOrders();
                setShowArchiveModal(false);
              }}
            />
          </div>
        </div>
      )}
      <AssignmentToastStack
        toasts={assignmentToasts}
        onDismiss={dismissAssignmentToast}
        onActivate={handleAssignmentToastActivate}
      />
      <ChatIncomingToastStack toasts={chatIncomingToasts} onDismiss={dismissChatIncomingToast} />
    </div>
    </TooltipProvider>
    </SampleJobSheetSlaProvider>
    </Theme>
  );
}

export default App;
