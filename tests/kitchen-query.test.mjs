// Run with Node 22.13+; the fixtures are isolated and never connect to Neon.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const exports = {};
vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../app/dashboard/cafe/[cafeId]/kitchen/kitchen-query.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports, URLSearchParams });
const { buildKitchenOrdersQuery, parseKitchenPages, kitchenPageHref, kitchenStatuses, KITCHEN_PAGE_SIZE } = exports;

function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE cafe_member (cafe_id TEXT, user_id TEXT, role TEXT);
    CREATE TABLE cafe_table (id TEXT, cafe_id TEXT, table_number INTEGER);
    CREATE TABLE cafe_order (
      id TEXT PRIMARY KEY, cafe_id TEXT, status TEXT, order_source TEXT,
      order_type TEXT, created_at INTEGER, table_id TEXT
    );
    INSERT INTO cafe_member VALUES ('cafe-a', 'owner', 'owner'), ('cafe-a', 'staff', 'staff'),
      ('cafe-a', 'cook', 'kitchen'), ('cafe-b', 'other', 'owner');
    INSERT INTO cafe_table VALUES ('table-a', 'cafe-a', 7);
  `);
  const insert = db.prepare("INSERT INTO cafe_order VALUES (?, ?, ?, 'online', 'dine_in', ?, 'table-a')");
  for (const status of kitchenStatuses) {
    for (let i = 0; i < 65; i++) {
      // Equal timestamps exercise the deterministic ID tie-breaker too.
      insert.run(`${status}-${String(i).padStart(3, "0")}`, "cafe-a", status, 1);
    }
    insert.run(`foreign-${status}`, "cafe-b", status, 0);
  }
  insert.run("completed", "cafe-a", "completed", 0);
  return db;
}
function query(db, status, page = 1, userId = "owner", cafeId = "cafe-a") {
  const request = buildKitchenOrdersQuery(cafeId, userId, status, page);
  // Execute the production query logic, removing PostgreSQL-only text casts.
  const sql = request.text.replaceAll("::text", "");
  const bindings = Object.fromEntries(request.values.map((value, index) => [`$${index + 1}`, value]));
  return db.prepare(sql).all(bindings);
}

test("65 accepted and 65 preparing orders cannot hide the ready queue", () => {
  const db = fixture();
  try {
    for (const status of kitchenStatuses) {
      const rows = query(db, status);
      assert.equal(rows.length, KITCHEN_PAGE_SIZE + 1, "each queue has its own page and overflow row");
      assert.ok(rows.every((row) => row.status === status));
      assert.equal(rows[0].id, `${status}-000`);
      assert.equal(rows[0].table_number, 7);
    }
  } finally { db.close(); }
});

test("every order is reachable on its status pages, including tied timestamps", () => {
  const db = fixture();
  try {
    for (const status of kitchenStatuses) {
      const first = query(db, status).slice(0, KITCHEN_PAGE_SIZE);
      const second = query(db, status, 2);
      assert.equal(second.length, 15);
      assert.equal(first.length + second.length, 65);
      assert.equal(new Set([...first, ...second].map((row) => row.id)).size, 65);
      assert.equal(second[0].id, `${status}-050`);
      assert.equal(query(db, status, 3).length, 0);
    }
  } finally { db.close(); }
});

test("kitchen queries preserve tenant isolation and permitted roles", () => {
  const db = fixture();
  try {
    for (const userId of ["owner", "staff", "cook"]) {
      assert.equal(query(db, "ready", 1, userId)[0].id, "ready-000");
    }
    for (const userId of ["other", "unknown"]) assert.equal(query(db, "ready", 1, userId).length, 0);
    assert.equal(query(db, "ready", 1, "owner", "cafe-b").length, 0);
  } finally { db.close(); }
});

test("page links change only the selected queue and retain other queue positions", () => {
  const pages = { accepted: 2, preparing: 3, ready: 1 };
  const url = new URL(kitchenPageHref("cafe-a", pages, "ready", 2), "https://example.com");
  assert.equal(url.searchParams.get("acceptedPage"), "2");
  assert.equal(url.searchParams.get("preparingPage"), "3");
  assert.equal(url.searchParams.get("readyPage"), "2");
  assert.equal(pages.ready, 1, "the existing state must not be mutated");
  assert.equal(kitchenPageHref("cafe-a", { accepted: 1, preparing: 1, ready: 2 }, "ready", 1), "/dashboard/cafe/cafe-a/kitchen");
});

test("invalid page parameters fall back independently to page one", () => {
  for (const invalid of ["0", "-1", "1.5", "Infinity", "999999999999999999", ["2", "3"]]) {
    const pages = parseKitchenPages({ acceptedPage: invalid, preparingPage: "2", readyPage: "3" });
    assert.equal(pages.accepted, 1);
    assert.equal(pages.preparing, 2);
    assert.equal(pages.ready, 3);
  }
});
