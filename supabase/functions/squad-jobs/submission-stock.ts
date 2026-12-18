/** Non-blocking availability at submission. No prices, customer details or
 * order identifiers go to the snapshot endpoint. A sale line is one piece. */
import type { WarehouseAdapter, WarehouseIntent } from "./warehouse-types.ts";

type Reading = "available" | "short" | "unknown";

export async function submissionStock(
  intent: WarehouseIntent,
  adapter: WarehouseAdapter,
  budgetMs = 2500,
): Promise<Reading> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<Reading>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve("unknown");
    }, budgetMs);
  });
  try {
    return await Promise.race([deadline, check(intent, adapter, controller.signal)]);
  } catch {
    return "unknown";
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function check(intent: WarehouseIntent, adapter: WarehouseAdapter, signal: AbortSignal): Promise<Reading> {
  if (intent.provider !== "unicommerce" || intent.operation !== "submit" || intent.attempted) return "unknown";
  const order = intent.payload.saleOrder as { saleOrderItems?: unknown };
  const lines = order?.saleOrderItems;
  if (!Array.isArray(lines) || !lines.length || lines.length > 2000) return "unknown";
  const pieces = new Map<string, number>();
  const codes = new Map<string, string>();
  for (const line of lines) {
    const code = line?.itemSku;
    if (typeof code !== "string" || !code.trim() || line.facilityCode !== intent.facility_code) return "unknown";
    const key = code.toLowerCase();
    if (codes.has(key) && codes.get(key) !== code) return "unknown";
    codes.set(key, code);
    pieces.set(key, (pieces.get(key) ?? 0) + 1);
  }
  const list = [...codes.values()];
  let uncertain = false;
  for (let start = 0; start < list.length; start += 100) {
    if (signal.aborted) return "unknown";
    const skus = list.slice(start, start + 100);
    const result = await adapter.run({
      state: "prepared", provider: intent.provider, operation: "inventory",
      intent_id: intent.intent_id, request_key: intent.request_key,
      project_ref: intent.project_ref, environment: intent.environment,
      facility_code: intent.facility_code, attempted: false, payload: { skus },
    }, signal);
    if (result.code !== "CONFIRMED" || !Array.isArray(result.inventory) ||
        result.proof?.facility_code !== intent.facility_code) return "unknown";
    const seen = new Set<string>();
    let short = false;
    for (const item of result.inventory) {
      if (!skus.includes(item.sku_code) || seen.has(item.sku_code)) return "unknown";
      seen.add(item.sku_code);
      if (!item.known || item.available === null || !Number.isFinite(item.available)) uncertain = true;
      else if (item.available < pieces.get(item.sku_code.toLowerCase())!) short = true;
    }
    if (short) return "short";
    if (seen.size !== skus.length) uncertain = true;
  }
  return uncertain ? "unknown" : "available";
}

