import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
function load(path, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports, require(name) {
    if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return exports;
}
const storageCode = load("../lib/pending-order-storage.ts");
const validators = load("../lib/order-recovery.ts", { "./pending-order-storage": storageCode });
const customerValidation = load("../lib/customer-validation.ts");
const { savePendingOrder, clearPendingOrder, decodePendingOrder } = storageCode;
const cafeId = "10000000-0000-4000-8000-000000000001";
const requestId = "20000000-0000-4000-8000-000000000001";
const itemId = "30000000-0000-4000-8000-000000000001";
const tableId = "40000000-0000-4000-8000-000000000001";
const online = { cafeId, requestId, customerName: "Test Customer", customerPhone: "9812345678", tableId: null, tableNumber: null, items: [{ id: itemId, quantity: 2 }] };
function storage() {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
}

// Execute the real server actions with an isolated transaction stub, never Neon.
function server(kind) {
  const orders = new Map();
  let itemInserts = 0;
  let signedIn = true;
  const client = { release() {}, async query(sql, values = []) {
    if (/^(BEGIN|COMMIT|ROLLBACK)/.test(sql)) return { rows: [] };
    if (sql.includes("FROM cafe_member")) return { rows: [{ user_id: "staff" }] };
    if (sql.includes("INSERT INTO cafe_order")) {
      if (orders.has(values[1])) return { rows: [] };
      const order = { id: "order-one", tracking_token: "private-token", total: "0.00" };
      orders.set(values[1], order);
      return { rows: [order] };
    }
    if (sql.includes("SELECT id, total")) return { rows: [orders.get(values[1])] };
    if (sql.includes("FROM cafe_table")) return { rows: [{ id: tableId }] };
    if (sql.includes("FROM menu_item")) return { rows: [{ id: itemId, name: "Coffee", price: "120.00", is_available: true }] };
    if (sql.includes("INSERT INTO order_item")) { itemInserts++; return { rows: [] }; }
    if (sql.includes("UPDATE cafe_order")) { orders.get(requestId).total = values[0]; return { rows: [] }; }
    throw new Error(`Unexpected query: ${sql}`);
  } };
  const actions = load(kind === "online" ? "../app/menu/[cafeId]/actions.ts" : "../app/dashboard/cafe/[cafeId]/pos/actions.ts", {
    "@/lib/db": { db: { connect: async () => client } },
    "@/lib/customer-validation": customerValidation,
    "next/headers": { headers: async () => ({}) },
    "@/lib/auth": { auth: { api: { getSession: async () => signedIn ? { user: { id: "staff" } } : null } } },
  });
  return { submit: actions.placeOrder ?? actions.createPosOrder, orders, get itemInserts() { return itemInserts; }, signOut() { signedIn = false; } };
}

for (const kind of ["online", "pos"]) {
  test(`${kind}: reload after a lost success response retries the original order once`, async () => {
    const browserStorage = storage();
    const key = `pending:${kind}:${cafeId}`;
    const request = kind === "online" ? online : { cafeId, requestId, tableId, tableNumber: 7, orderType: "dine_in", items: online.items };
    const validate = kind === "online" ? validators.isOnlineRequest : validators.isPosRequest;
    const backend = server(kind);
    savePendingOrder(browserStorage, key, request);
    const firstResult = await backend.submit(request); // Committed, but pretend the response never reached the browser.
    assert.equal(firstResult.error, undefined);
    // All component memory is discarded: only storage is available after reload.
    const restored = decodePendingOrder(browserStorage.getItem(key), validate);
    assert.equal(JSON.stringify(restored), JSON.stringify(request));
    savePendingOrder(browserStorage, key, restored);
    const retryResult = await backend.submit(restored);
    assert.equal(retryResult.orderId, firstResult.orderId);
    assert.equal(retryResult.total, "240.00");
    if (kind === "online") assert.equal(retryResult.trackingToken, firstResult.trackingToken);
    assert.equal(backend.orders.size, 1);
    assert.equal(backend.itemInserts, 1);
    clearPendingOrder(browserStorage, key, restored.requestId);
    assert.equal(decodePendingOrder(browserStorage.getItem(key), validate), null);
  });
}

test("an unresolved request cannot be overwritten or cleared by a different request", () => {
  const memory = storage();
  savePendingOrder(memory, "online", online);
  const other = { ...online, requestId: "20000000-0000-4000-8000-000000000002" };
  assert.throws(() => savePendingOrder(memory, "online", other));
  assert.throws(() => clearPendingOrder(memory, "online", other.requestId));
  assert.equal(decodePendingOrder(memory.getItem("online"), validators.isOnlineRequest).requestId, requestId);
});

test("storage failure prevents submission; malformed data is preserved and rejected", () => {
  let submissions = 0;
  const blocked = { getItem() { return null; }, setItem() { throw new Error("Storage blocked"); } };
  assert.throws(() => { savePendingOrder(blocked, "key", online); submissions++; });
  assert.equal(submissions, 0);
  assert.throws(() => decodePendingOrder("not-json", validators.isOnlineRequest));
  assert.throws(() => decodePendingOrder('{"version":1,"request":{}}', validators.isOnlineRequest));
});

test("separate café/user storage keys do not recover each other's orders", () => {
  const memory = storage();
  savePendingOrder(memory, "pos:alice:cafe-a", online);
  assert.equal(memory.getItem("pos:bob:cafe-a"), null);
  assert.equal(memory.getItem("pos:alice:cafe-b"), null);
});

test("POS session expiry leaves the saved request available for recovery", async () => {
  const backend = server("pos");
  const memory = storage();
  const request = { cafeId, requestId, tableId: null, tableNumber: null, orderType: "takeaway", items: online.items };
  savePendingOrder(memory, "pos:staff:cafe-a", request);
  await backend.submit(request);
  backend.signOut();
  const result = await backend.submit(request);
  assert.ok(result.error);
  assert.notEqual(result.retryable, false, "an authentication error must not claim the order was rolled back");
  assert.equal(decodePendingOrder(memory.getItem("pos:staff:cafe-a"), validators.isPosRequest).requestId, requestId);
});
