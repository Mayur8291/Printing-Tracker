// Historic P-series orders have no checkout intent. Use the existing warehouse
// adapter in inspect-only mode. Return no customer, price or shipping fields.
import { warehouseAdapters } from "../squad-jobs/warehouse.ts";
import {
  type WarehouseAdapter,
  WarehouseError,
} from "../squad-jobs/warehouse-types.ts";

const production = "levwrmvqdntngeasrtnb";
const reference = /^P-[1-9]\d{3,4}(-[1-9]\d{0,3})?$/;
async function validKey(value: string, secret: string) {
  const digest = async (s: string) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    );
  const [a, b] = await Promise.all([digest(value), digest(secret)]);
  return a.reduce((v, n, i) => v | (n ^ b[i]), 0) === 0;
}

async function inspectSite(
  adapter: WarehouseAdapter,
  code: string,
  signal: AbortSignal,
  facility: "WH1" | "WH2" = "WH1",
) {
  if (!reference.test(code)) throw new Error("reference");
  const id = crypto.randomUUID();
  const result = await adapter.run({
    state: "prepared",
    intent_id: id,
    request_key: "archive_" + id,
    operation: "inspect",
    provider: "unicommerce",
    environment: "production",
    project_ref: production,
    facility_code: facility,
    attempted: false,
    payload: {},
    provider_order_id: code,
    order_code: code,
  }, signal).catch((error) => {
    if (
      facility === "WH1" && error instanceof WarehouseError &&
      error.error_code === "PROVIDER_ORDER_NOT_FOUND"
    ) return null;
    throw error;
  });
  if (!result) return null;
  const items = result.proof?.items;
  if (
    result.code !== "OBSERVED" || result.external_id !== code ||
    result.external_code !== code ||
    result.proof?.source !== "saleorder_get" || !Array.isArray(items) ||
    !items.length ||
    !["PROCESSING", "COMPLETE", "CANCELLED"].includes(result.status ?? "")
  ) throw new Error("unverified");
  const seen = new Set<string>();
  const lines: Record<string, number[]> = {};
  let sent = 0, cancelled = 0;
  for (const item of items) {
    const matched = /^P-\d+-(\d+)-(\d+)$/.exec(item.code);
    if (
      !matched || seen.has(item.code) || item.facility_code !== facility ||
      !item.status
    ) throw new Error("item");
    seen.add(item.code);
    const line = lines[matched[1] + "-" + matched[2]] ??= [0, 0, 0];
    line[0]++;
    if (item.status === "DISPATCHED" || item.status === "DELIVERED") {
      sent++;
      line[1]++;
    }
    if (item.status === "CANCELLED" || item.status === "CANCELED") {
      cancelled++;
      line[2]++;
    }
  }
  return { state: result.status, total: items.length, sent, cancelled, lines };
}

// The API can report "not found" when a historic order belongs to the
// other facility. A timeout or a conflicting response never permits fallback.
export async function inspectOrder(
  adapter: WarehouseAdapter,
  code: string,
  signal: AbortSignal,
) {
  const result = await inspectSite(adapter, code, signal, "WH1") ??
    await inspectSite(adapter, code, signal, "WH2");
  if (!result) throw new Error("unverified");
  return result;
}
export async function handler(
  req: Request,
  get: (key: string) => string | undefined,
  request: typeof fetch = fetch,
) {
  const key = get("SQUAD_JOBS_SECRET");
  if (
    req.method !== "POST" || !key || key.length < 32 ||
    !await validKey(req.headers.get("authorization") ?? "", "Bearer " + key)
  ) return new Response(null, { status: 401 });
  if (
    get("SUPABASE_URL") !== "https://" + production + ".supabase.co" ||
    get("SQUAD_WAREHOUSE_READ_CHECK_ENABLED") !== "true"
  ) return new Response(null, { status: 403 });
  const codes = await req.json().catch(() => null);
  if (
    !Array.isArray(codes) || !codes.length || codes.length > 12 ||
    new Set(codes).size !== codes.length ||
    !codes.every((c) => typeof c === "string" && reference.test(c))
  ) return new Response(null, { status: 400 });
  const config = (name: string) =>
    name === "SQUAD_WAREHOUSE_WRITES_ENABLED" ? "false" : get(name);
  const tenant = config("SQUAD_UNIWARE_CONFIG_SOURCE") === "legacy_bridge"
    ? config("UNIWARE_BASE_URL")?.match(
      /^https:\/\/([a-z0-9-]+)\.unicommerce\.com\/?$/,
    )?.[1]
    : config("SQUAD_UNIWARE_TENANT");
  if (tenant !== "scottinternational") {
    return new Response(null, { status: 403 });
  }
  const adapter = warehouseAdapters(config, request, (dto) => {
    if (
      dto.displayOrderCode !== dto.code ||
      String(dto.channel).toUpperCase() !== "CUSTOM"
    ) throw new Error("wrong channel");
  }).unicommerce;
  if (!adapter) return new Response(null, { status: 503 });
  const orders: Record<string, unknown> = {};
  const signal = AbortSignal.timeout(40000);
  for (const c of codes) {
    if (signal.aborted) break;
    try {
      orders[c] = await inspectOrder(adapter, c, signal);
    } catch {
      orders[c] = null;
    }
  }
  return Response.json({ orders }, {
    headers: { "Cache-Control": "no-store" },
  });
}
if (import.meta.main) Deno.serve((req) => handler(req, (k) => Deno.env.get(k)));
