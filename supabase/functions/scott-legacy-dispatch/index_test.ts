import { handler, inspectOrder } from "./index.ts";
import type { WarehouseAdapter } from "../squad-jobs/warehouse-types.ts";
function check(ok: boolean) {
  if (!ok) throw new Error("check failed");
}
const code = "P-12345";
function fake(status: string[], duplicate = false): WarehouseAdapter {
  return {
    run: async (intent) => {
      check(
        intent.operation === "inspect" && intent.order_code === code &&
          intent.provider_order_id === code,
      );
      return {
        code: "OBSERVED",
        status: "PROCESSING",
        external_id: code,
        external_code: code,
        proof: {
          source: "saleorder_get",
          items: status.map((s, i) => ({
            code: "P-" + (duplicate ? 1 : i + 1) + "-200-700",
            status: s,
            facility_code: "WH1",
            selling_price: 300,
          })),
        },
      };
    },
  };
}
Deno.test("only shipped pieces advance the total and item data contains no prices", async () => {
  const r = await inspectOrder(
    fake([
      "UNFULFILLABLE",
      "FULFILLABLE",
      "PICKING_FOR_INVOICING",
      "DISPATCHED",
      "DELIVERED",
      "CANCELLED",
    ]),
    code,
    new AbortController().signal,
  );
  check(
    r.total === 6 && r.sent === 2 && r.cancelled === 1 &&
      JSON.stringify(r.lines) === '{"200-700":[6,2,1]}',
  );
});
Deno.test("a duplicated unit cannot double dispatch a quantity", async () => {
  let rejected = false;
  try {
    await inspectOrder(
      fake(["DISPATCHED", "DISPATCHED"], true),
      code,
      new AbortController().signal,
    );
  } catch {
    rejected = true;
  }
  check(rejected);
});
Deno.test("only authenticated archive reads are allowed, never current S orders or caller actions", async () => {
  const key = "x".repeat(45);
  const env: Record<string, string> = {
    SQUAD_JOBS_SECRET: key,
    SUPABASE_URL: "https://levwrmvqdntngeasrtnb.supabase.co",
    SQUAD_WAREHOUSE_READ_CHECK_ENABLED: "true",
  };
  for (
    const [auth, body, status] of [
      ["", [code], 401],
      ["Bearer " + key, ["S-28"], 400],
      ["Bearer " + key, { operation: "submit" }, 400],
      ["Bearer " + key, Array(13).fill(code), 400],
    ] as const
  ) {
    const r = await handler(
      new Request("https://test", {
        method: "POST",
        headers: { Authorization: auth },
        body: JSON.stringify(body),
      }),
      (k) => env[k],
    );
    check(r.status === status);
  }
});

import { WarehouseError } from "../squad-jobs/warehouse-types.ts";
Deno.test("an explicit missing order allows an exact-code WH2 read and a timeout does not", async () => {
  const sites: string[] = [];
  const reader: WarehouseAdapter = {
    run: async (intent) => {
      sites.push(intent.facility_code);
      if (intent.facility_code === "WH1") {
        throw new WarehouseError(
          "RECONCILIATION_REQUIRED",
          "PROVIDER_ORDER_NOT_FOUND",
        );
      }
      const reply = await fake(["UNFULFILLABLE", "DISPATCHED"]).run(
        intent,
        new AbortController().signal,
      );
      for (
        const unit of reply.proof!.items as { facility_code: string }[]
      ) unit.facility_code = "WH2";
      return reply;
    },
  };
  const r = await inspectOrder(reader, code, new AbortController().signal);
  check(r.sent === 1 && r.total === 2 && sites.join(",") === "WH1,WH2");
  let n = 0;
  await inspectOrder(
    {
      run: () => {
        n++;
        throw new Error("timeout");
      },
    },
    code,
    new AbortController().signal,
  ).catch(() => {});
  check(n === 1);
});
