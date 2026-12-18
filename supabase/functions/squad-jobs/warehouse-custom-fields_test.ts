import { unicommerceWarehouse, uniwareCreatePayload } from "./warehouse-unicommerce.ts";
import { uniwarePayload } from "./warehouse-payload.ts";
import { WarehouseError, type WarehouseIntent } from "./warehouse-types.ts";
const id = "00000000-0000-4000-8000-000000000001";
const config = {
  projectRef: "scvojtvgnkmbupvyslmb",
  environment: "staging" as const,
  enabled: true,
  writesEnabled: true,
  facilities: ["ONE"],
  tenant: "isolated-test",
  username: "fixture_user",
  password: "fixture_password",
  clientId: "my-trusted-client",
  boundEnvironment: "staging" as const,
};
const address = {
  id: "1",
  name: "Customer",
  addressLine1: "One street",
  city: "City",
  state: "KA",
  country: "IN",
  pincode: "560001",
  phone: "9000000000",
  email: "fixture@example.invalid",
};
const saleOrder = {
  code: "S-1",
  displayOrderCode: "S-1",
  customerCode: "S-2",
  customerName: "Customer",
  channel: "Custom",
  cashOnDelivery: true,
  paymentInstrument: "CASH",
  addresses: [address],
  billingAddress: { referenceId: "1" },
  shippingAddress: { referenceId: "1" },
  totalCashOnDeliveryCharges: 0,
  customFieldValues: [{ name: "Customer_Details", value: "Company" }, {
    name: "PICKUPDATE",
    value: "03/12/26",
  }, { name: "Comment", value: "First, second" }],
  saleOrderItems: [{
    code: "S-1-1-1",
    itemSku: "SKU",
    shippingMethodCode: "STD",
    giftWrap: false,
    facilityCode: "ONE",
    totalPrice: 105,
    sellingPrice: 105,
    prepaidAmount: 0,
    discount: 0,
    shippingCharges: 0,
    customFieldValues: [{ name: "Comment", value: " : First" }],
  }],
};
const intent: WarehouseIntent = {
  state: "prepared",
  provider: "unicommerce",
  operation: "submit",
  intent_id: id,
  request_key: "warehouse_" + id,
  project_ref: config.projectRef,
  environment: "staging",
  facility_code: "ONE",
  order_code: "S-1",
  payload: { saleOrder },
  attempted: false,
};
function dto() {
  return {
    ...structuredClone(saleOrder),
    cod: true,
    status: "CREATED",
    updated: 1794132000000,
    saleOrderItems: saleOrder.saleOrderItems.map((x) => ({
      ...structuredClone(x),
      statusCode: "CREATED",
    })),
  };
}
function fixture(body: unknown, create = false) {
  const calls: { path: string; body: unknown }[] = [];
  let reads = 0;
  const adapter = unicommerceWarehouse(config, async (url, init) => {
    const path = new URL(String(url)).pathname;
    calls.push({
      path,
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return new Response(
      JSON.stringify(
        path === "/oauth/token"
          ? {
            access_token: "fixture_access",
            refresh_token: "fixture_refresh",
            expires_in: 3600,
          }
          : path.endsWith("/saleorder/get")
          ? (create && reads++ === 0
            ? { successful: false, errors: [{ code: 40005 }] }
            : { successful: true, saleOrderDTO: body })
          : { successful: true },
      ),
    );
  });
  return {
    calls,
    run: (i = intent) => adapter.run(i, new AbortController().signal),
  };
}
function assert(v: unknown) {
  if (!v) throw new Error("assertion failed");
}
async function rejects(work: () => unknown | Promise<unknown>, code: string) {
  try {
    await work();
  } catch (e) {
    assert(e instanceof WarehouseError && e.error_code === code);
    return;
  }
  throw new Error("accepted invalid metadata");
}
Deno.test("Uniware matching order and piece metadata adopts without writing", async () => {
  const f = fixture(dto());
  const r = await f.run();
  assert(r.code === "CONFIRMED" && f.calls.length === 2);
  assert(f.calls.every((x) => !x.path.endsWith("/saleOrder/create")));
});
Deno.test("Uniware metadata subset permits provider extras and reordered expected names", async () => {
  const d = dto();
  d.customFieldValues.reverse();
  d.customFieldValues.push({ name: "ProviderInternal", value: "extra" });
  d.saleOrderItems[0].customFieldValues.push({
    name: "Extra",
    value: "provider",
  });
  assert((await fixture(d).run()).code === "CONFIRMED");
});
Deno.test("Uniware confirms actual fieldName/fieldValue response shape without weakening metadata comparison", async () => {
  const d: any = dto();
  for (const row of [d, ...d.saleOrderItems]) row.customFieldValues = row.customFieldValues.map((field: {name:string;value:string}) => ({fieldName:field.name,fieldValue:field.value,valueType:"STRING"}));
  assert((await fixture(d).run()).code === "CONFIRMED");
  d.customFieldValues[0].fieldValue = "Different company";
  await rejects(() => fixture(d).run(), "PROVIDER_CUSTOM_FIELDS_MISMATCH");
});
Deno.test("Uniware rejects duplicate or conflicting response custom-field aliases", async () => {
  for (const kind of ["duplicate", "name", "value"]) {
    const d: any = dto();
    if (kind === "duplicate") d.customFieldValues.push({fieldName:"Comment",fieldValue:"First, second"});
    else if (kind === "name") d.customFieldValues[0].fieldName = "Comment";
    else d.customFieldValues[0].fieldValue = "Conflicting value";
    await rejects(() => fixture(d).run(), "PROVIDER_CUSTOM_FIELDS_MISMATCH");
  }
});
Deno.test("Uniware permits only empty optional fields to be omitted by the provider", async () => {
  const p = structuredClone(saleOrder);p.customFieldValues[2].value="";p.saleOrderItems[0].customFieldValues[0].value="";
  const d: any = dto();d.customFieldValues.pop();d.saleOrderItems[0].customFieldValues=[];
  assert((await fixture(d).run({...intent,payload:{saleOrder:p}})).code === "CONFIRMED");
  await rejects(() => fixture(d).run(), "PROVIDER_CUSTOM_FIELDS_MISSING");
});
Deno.test("Uniware masked PII read adopts only exact core identity and records the verification limitation", async () => {
  const p={...structuredClone(saleOrder),notificationEmail:address.email,notificationMobile:address.phone,displayOrderDateTime:"2026-11-27T12:12:15.441634+00:00",fulfillmentTat:"2026-11-27T23:00:00+00:00"};
  const d:any={...dto(),notificationEmail:"********",notificationMobile:"********",displayOrderDateTime:Date.parse("2026-11-27T12:12:15Z"),fulfillmentTat:Date.parse(p.fulfillmentTat)};
  for(const key of ["name","addressLine1","phone","email"])d.addresses[0][key]="********";
  const f=fixture(d), result=await f.run({...intent,attempted:true,payload:{saleOrder:p}});
  assert(result.code==="CONFIRMED"&&result.proof?.pii_values_verified===false);
  assert(JSON.stringify(result.proof?.masked_fields)===JSON.stringify(["addresses.addressLine1","addresses.email","addresses.name","addresses.phone","notificationEmail","notificationMobile"]));
  assert(f.calls.length===2&&!f.calls.some(x=>x.path.endsWith('/create')));
});
Deno.test("Uniware mask handling never accepts wrong visible contact data, partial masks or altered identity and amounts", async () => {
  const p={...structuredClone(saleOrder),notificationEmail:address.email,notificationMobile:address.phone};
  for(const kind of ["visible_email","partial_mask","seven_stars","nine_stars","postal_mask","customer_mask","wrong_price","wrong_code"]){
    const d:any={...dto(),notificationEmail:"********",notificationMobile:"********"};
    if(kind==="visible_email")d.notificationEmail="different@example.invalid";
    if(kind==="partial_mask")d.notificationEmail="a***@example.invalid";
    if(kind==="seven_stars")d.notificationEmail="*******";
    if(kind==="nine_stars")d.notificationEmail="*********";
    if(kind==="postal_mask")d.addresses[0].pincode="********";
    if(kind==="customer_mask")d.customerCode="********";
    if(kind==="wrong_price")d.saleOrderItems[0].sellingPrice=106;
    if(kind==="wrong_code")d.code="S-another";
    const f=fixture(d);
    await rejects(()=>f.run({...intent,attempted:true,payload:{saleOrder:p}}),kind==="wrong_code"?"PROVIDER_IDENTITY_MISMATCH":"PROVIDER_ADOPTION_MISMATCH");
    assert(f.calls.length===2&&!f.calls.some(x=>x.path.endsWith('/create')));
  }
});
Deno.test("Uniware second precision never accepts timestamp drift into a different second", async () => {
  const p={...saleOrder,displayOrderDateTime:"2026-11-27T12:12:15.441634+00:00"};
  for(const delta of [-1000,1000,5500]){
    const d={...dto(),displayOrderDateTime:Date.parse("2026-11-27T12:12:15Z")+delta};
    await rejects(()=>fixture(d).run({...intent,attempted:true,payload:{saleOrder:p}}),"PROVIDER_ADOPTION_MISMATCH");
  }
});
Deno.test("Uniware adoption rejects differing customer details pickup date and aggregate comment", async () => {
  for (let index = 0; index < 3; index++) {
    const d = dto();
    d.customFieldValues[index].value = "different";
    const f = fixture(d);
    await rejects(() => f.run(), "PROVIDER_CUSTOM_FIELDS_MISMATCH");
    assert(f.calls.length === 2);
  }
});
Deno.test("Uniware adoption rejects differing piece comment", async () => {
  const d = dto();
  d.saleOrderItems[0].customFieldValues[0].value = " : wrong";
  await rejects(() => fixture(d).run(), "PROVIDER_CUSTOM_FIELDS_MISMATCH");
});
Deno.test("Uniware adoption requires every expected field exactly once", async () => {
  for (const kind of ["absent", "missing", "duplicate", "null"]) {
    const d: any = dto();
    if (kind === "absent") delete d.customFieldValues;
    else if (kind === "missing") d.customFieldValues.pop();
    else if (kind === "duplicate") {
      d.customFieldValues.push({ ...d.customFieldValues[0] });
    } else d.customFieldValues[0].value = null;
    await rejects(
      () => fixture(d).run(),
      kind === "absent" || kind === "missing"
        ? "PROVIDER_CUSTOM_FIELDS_MISSING"
        : "PROVIDER_CUSTOM_FIELDS_MISMATCH",
    );
  }
  const d: any = dto();
  delete d.saleOrderItems[0].customFieldValues;
  await rejects(() => fixture(d).run(), "PROVIDER_CUSTOM_FIELDS_MISSING");
});
Deno.test("Uniware create verifies persisted metadata after one mutation and never fabricates success", async () => {
  const good = fixture(dto(), true);
  assert((await good.run()).code === "CONFIRMED");
  assert(
    good.calls.filter((x) => x.path.endsWith("/saleOrder/create")).length === 1,
  );
  const d = dto();
  d.customFieldValues[2].value = "lost comments";
  const bad = fixture(d, true);
  await rejects(() => bad.run(), "PROVIDER_CUSTOM_FIELDS_MISMATCH");
  assert(
    bad.calls.filter((x) => x.path.endsWith("/saleOrder/create")).length === 1,
  );
});
Deno.test("Uniware sends PostgreSQL microsecond timestamps as provider millisecond ISO without changing the frozen intent", async () => {
  const p = { ...structuredClone(saleOrder),
    displayOrderDateTime: "2026-11-27T12:12:15.441634+00:00",
    fulfillmentTat: "2026-11-28T04:30:00+05:30" };
  const i = { ...intent, payload: { saleOrder: p } };
  const before = JSON.stringify(i);
  const observed = { ...dto(),
    displayOrderDateTime: Date.parse(p.displayOrderDateTime),
    fulfillmentTat: Date.parse(p.fulfillmentTat) };
  const f = fixture(observed, true);
  assert((await f.run(i)).code === "CONFIRMED");
  const writes = f.calls.filter(x => x.path.endsWith("/saleOrder/create"));
  assert(writes.length === 1);
  const sent = (writes[0].body as { saleOrder: typeof p }).saleOrder;
  assert(sent.displayOrderDateTime === "2026-11-27T12:12:15.441Z");
  assert(sent.fulfillmentTat === "2026-11-27T23:00:00.000Z");
  assert(JSON.stringify(sent.saleOrderItems) === JSON.stringify(p.saleOrderItems));
  assert(JSON.stringify(i) === before);
});
Deno.test("Uniware timestamp normalization keeps invalid contracts out of transport", async () => {
  for (const value of ["not-a-date", null, 1795781535441]) {
    const i = { ...intent, payload: { saleOrder: { ...saleOrder, displayOrderDateTime: value } } };
    await rejects(() => uniwareCreatePayload(i), "WAREHOUSE_CONTRACT_INVALID");
  }
});
Deno.test("Uniware aggregate accepts actual50-line command bound with Unicode codepoint semantics", () => {
  const p = structuredClone(saleOrder);
  p.customFieldValues[2].value = Array(50).fill("x".repeat(4000)).join(", ");
  assert(p.customFieldValues[2].value.length === 200098);
  uniwarePayload(p);
  p.customFieldValues[2].value = "😀".repeat(200098);
  uniwarePayload(p);
  p.saleOrderItems[0].customFieldValues[0].value = "😀".repeat(350);
  uniwarePayload(p);
});
Deno.test("Uniware aggregate and piece overflow fail without silent truncation", async () => {
  const p = structuredClone(saleOrder);
  p.customFieldValues[2].value = "😀".repeat(200099);
  await rejects(() => uniwarePayload(p), "WAREHOUSE_CONTRACT_INVALID");
  p.customFieldValues[2].value = "valid";
  p.saleOrderItems[0].customFieldValues[0].value = "😀".repeat(351);
  await rejects(() => uniwarePayload(p), "WAREHOUSE_CONTRACT_INVALID");
});
Deno.test("Uniware overall2MiB bound still applies to individually valid piece comments", async () => {
  const p = structuredClone(saleOrder);
  p.saleOrderItems = Array.from(
    { length: 2000 },
    (_, i) => ({
      ...structuredClone(saleOrder.saleOrderItems[0]),
      code: "S-piece-" + i,
      customFieldValues: [{ name: "Comment", value: "😀".repeat(350) }],
    }),
  );
  const f = fixture({});
  await rejects(
    () => f.run({ ...intent, payload: { saleOrder: p } }),
    "WAREHOUSE_LIMIT",
  );
  assert(f.calls.length === 0);
});

Deno.test("Uniware adopts the exact rounded second and case-normalized SKU without creating another order", async () => {
  const stamp = "2026-12-15T06:20:21.954684+00:00";
  const p = { ...saleOrder, displayOrderDateTime: stamp };
  const d = { ...dto(), displayOrderDateTime: Date.parse("2026-12-15T06:20:22Z") };
  d.saleOrderItems[0].itemSku = "sKu";
  const retry = { ...intent, attempted: true, payload: { saleOrder: p } };
  const f = fixture(d);
  assert((await f.run(retry)).code === "CONFIRMED");
  assert(f.calls.length === 2 && f.calls[1].path.endsWith("/saleorder/get"));
  for (const delta of [1, 1000, -2000]) {
    const mismatch = fixture({ ...d, displayOrderDateTime: d.displayOrderDateTime + delta });
    await rejects(() => mismatch.run(retry), "PROVIDER_ADOPTION_MISMATCH");
    assert(mismatch.calls.length === 2);
  }
  const late = fixture({ ...d, fulfillmentTat: d.displayOrderDateTime });
  await rejects(() => late.run({ ...retry, payload: { saleOrder: { ...p, fulfillmentTat: stamp } } }), "PROVIDER_ADOPTION_MISMATCH");
  d.saleOrderItems[0].sellingPrice++;
  await rejects(() => fixture(d).run(retry), "PROVIDER_ADOPTION_MISMATCH");
});

Deno.test("Uniware refuses ambiguous SKU aliases and never creates on an absent recovery lookup", async () => {
  const p = structuredClone(saleOrder);
  p.saleOrderItems.push({ ...p.saleOrderItems[0], code: "S-1-1-2", itemSku: "sku" });
  const d = dto();
  d.saleOrderItems.push({ ...d.saleOrderItems[0], code: "S-1-1-2" });
  await rejects(() => fixture(d).run({ ...intent, attempted: true, payload: {saleOrder:p} }), "PROVIDER_ADOPTION_MISMATCH");
  const absent = fixture(dto(), true);
  await rejects(() => absent.run({ ...intent, attempted: true }), "PROVIDER_CREATE_UNCERTAIN");
  assert(absent.calls.length === 2 && absent.calls[1].path.endsWith("/saleorder/get"));
});

Deno.test("Uniware 1000-piece reads allow large order details with a hard cap", async () => {
  const p = structuredClone(saleOrder), d = dto();
  p.saleOrderItems = Array.from({ length: 1000 }, (_, n) => ({ ...p.saleOrderItems[0], code: "S-" + (n+1) + "-1-1" }));
  d.saleOrderItems = p.saleOrderItems.map(x => ({ ...x, statusCode:"DISPATCHED", metadata:"x".repeat(2400) }));
  const retry = { ...intent, attempted: true, payload: {saleOrder:p} };
  assert((await fixture(d).run(retry)).code === "CONFIRMED");
  await rejects(() => fixture({ ...d, extra:"x".repeat(12*1024*1024) }).run(retry), "PROVIDER_RESPONSE_LIMIT");
});

Deno.test("Uniware accepts the Indian Andhra Pradesh AD to AP alias only, preserving PIN and city", async () => {
  const p = structuredClone(saleOrder);
  p.addresses[0].state = "AD";
  const retry = { ...intent, attempted: true, payload: { saleOrder: p } };
  const d = dto();
  d.addresses[0].state = "AP";
  assert((await fixture(d).run(retry)).code === "CONFIRMED");
  for (const change of [{state:"KA"}, {pincode:"560002"}, {city:"Other"}, {country:"US"}]) {
    const bad = { ...d, addresses: [{ ...d.addresses[0], ...change }] };
    await rejects(() => fixture(bad).run(retry), "PROVIDER_ADOPTION_MISMATCH");
  }
  p.addresses[0].country = d.addresses[0].country = "US";
  await rejects(() => fixture(d).run(retry), "PROVIDER_ADOPTION_MISMATCH");
});

Deno.test("Scott open pickup windows tolerate only the exact 1 ms carry on create and lookup", async () => {
  for (const time of ["07:30", "10:30", "13:00", "13:01"]) {
    const end = Date.parse("2026-12-16T" + time + ":00Z");
    for (const delta of [1, 2, 1000]) {
      const payload = { saleOrder: { ...saleOrder, fulfillmentTat: new Date(end - delta).toISOString() } };
      for (const attempted of [true, false]) {
        const f = fixture({ ...dto(), fulfillmentTat: end }, !attempted);
        const run = () => f.run({ ...intent, attempted, payload });
        if (delta === 1 && time !== "13:01") {
          const r = await run();
          assert(r.code === "CONFIRMED" && r.proof?.pickup_rounding_ms === 1);
        } else await rejects(run, "PROVIDER_ADOPTION_MISMATCH");
        assert(f.calls.filter(x => x.path.endsWith("/create")).length === (attempted ? 0 : 1));
      }
    }
  }
});

Deno.test("only a matching complete order comment can cover uniformly omitted piece comments", async () => {
  const p = structuredClone(saleOrder);
  p.customFieldValues[2].value = "First";
  p.saleOrderItems.push({ ...structuredClone(p.saleOrderItems[0]), code: "S-2-1-1" });
  const d = { ...dto(), customFieldValues: structuredClone(p.customFieldValues),
    saleOrderItems: p.saleOrderItems.map(x => ({ ...x, statusCode: "CREATED", customFieldValues: [] as {name:string;value:string}[] })) };
  const run = () => fixture(d).run({ ...intent, payload: {saleOrder:p}, attempted:true });
  const r = await run();
  assert(r.code === "CONFIRMED" && r.proof?.piece_comment_source === "verified_order_comment");
  d.saleOrderItems[0].customFieldValues = [{name:"Comment",value:"different"}];
  await rejects(run, "PROVIDER_CUSTOM_FIELDS_MISMATCH");
  d.saleOrderItems[0].customFieldValues = [];
  d.customFieldValues[2].value = "Changed";
  await rejects(run, "PROVIDER_CUSTOM_FIELDS_MISMATCH");
  d.customFieldValues[2].value = "First";
  p.saleOrderItems[1].customFieldValues[0].value = " : Another";
  await rejects(run, "PROVIDER_CUSTOM_FIELDS_MISSING");
});
