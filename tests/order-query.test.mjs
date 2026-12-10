// Run with Node 22.13+ (node:sqlite); no live database or credentials are used.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const exports = {};
const source = readFileSync(new URL("../app/dashboard/cafe/[cafeId]/orders/order-query.ts", import.meta.url), "utf8");
vm.runInNewContext(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports, URLSearchParams });
const { buildOrdersQuery, parseOrderFilters, orderListHref, ORDER_PAGE_SIZE } = exports;

function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE cafe_member (cafe_id TEXT, user_id TEXT, role TEXT);
    CREATE TABLE cafe_table (id TEXT, cafe_id TEXT, table_number INTEGER);
    CREATE TABLE cafe_order (
      id TEXT PRIMARY KEY, cafe_id TEXT, customer_name TEXT, customer_phone TEXT,
      status TEXT, total TEXT, order_source TEXT, order_type TEXT, created_at INTEGER, table_id TEXT
    );
    INSERT INTO cafe_member VALUES ('cafe-a', 'owner', 'owner'), ('cafe-a', 'staff', 'staff'),
      ('cafe-a', 'cook', 'kitchen'), ('cafe-b', 'other', 'owner');
    INSERT INTO cafe_table VALUES ('table-a', 'cafe-a', 7);
  `);
  // SQLite executes the same query logic. Adapt PostgreSQL's text casts and STRPOS only.
  db.function("STRPOS", (text, query) => text.indexOf(query) + 1);
  const insert = db.prepare("INSERT INTO cafe_order VALUES (?, ?, ?, ?, ?, '120.00', 'online', ?, ?, ?)");
  insert.run("old-pending", "cafe-a", "Old customer", "9812345678", "pending", "pickup", 1, null);
  insert.run("old-ready", "cafe-a", "Ready customer", "9812345679", "ready", "dine_in", 2, "table-a");
  for (let i = 0; i < 60; i++) {
    insert.run(`completed-${i}`, "cafe-a", "History", null, "completed", "pickup", 200 + i, null);
  }
  for (let i = 0; i < 65; i++) {
    insert.run(`pending-${i}`, "cafe-a", "Queue", null, "pending", "pickup", 10 + i, null);
  }
  insert.run("foreign-order", "cafe-b", "Old customer", null, "ready", "pickup", 0, null);
  return db;
}
function query(db, filters = {}, userId = "owner", cafeId = "cafe-a") {
  const request = buildOrdersQuery(cafeId, userId, parseOrderFilters(filters));
  const sql = request.text.replaceAll("::text", "");
  const bindings = Object.fromEntries(request.values.map((value, index) => [`$${index + 1}`, value]));
  return db.prepare(sql).all(bindings);
}

test("old pending and ready orders remain visible after 60 newer completed orders", () => {
  const db = fixture();
  try {
    const rows = query(db);
    assert.equal(rows[0].id, "old-pending");
    assert.equal(rows[1].id, "old-ready");
    assert.equal(rows.length, ORDER_PAGE_SIZE + 1);
    assert.ok(rows.every((row) => row.status !== "completed"));
  } finally { db.close(); }
});

test("pagination reaches every active order, with no duplicated page boundary", () => {
  const db = fixture();
  try {
    const first = query(db).slice(0, ORDER_PAGE_SIZE);
    const second = query(db, { page: "2" });
    assert.equal(first.length + second.length, 67);
    assert.equal(new Set([...first, ...second].map((row) => row.id)).size, 67);
  } finally { db.close(); }
});

test("status and search filter the entire history before limiting results", () => {
  const db = fixture();
  try {
    assert.equal(query(db, { status: "ready" })[0].id, "old-ready");
    assert.equal(query(db, { status: "all", q: "OLD CUSTOMER" })[0].id, "old-pending");
    assert.equal(query(db, { status: "all", q: "Table 7" })[0].id, "old-ready");
    assert.equal(query(db, { status: "all", q: "9812345678" })[0].id, "old-pending");
    assert.equal(query(db, { status: "all", q: "%' OR 1=1 --" }).length, 0);
    assert.equal(query(db, { status: "all" })[0].id, "completed-59");
  } finally { db.close(); }
});

test("queries retain tenant isolation and owner/staff authorization", () => {
  const db = fixture();
  try {
    assert.equal(query(db, {}, "staff")[0].id, "old-pending");
    for (const userId of ["cook", "other", "unknown"]) assert.equal(query(db, {}, userId).length, 0);
    assert.equal(query(db, {}, "owner", "cafe-b").length, 0);
    assert.ok(query(db, { status: "all" }).every((row) => row.id !== "foreign-order"));
  } finally { db.close(); }
});

test("invalid parameters cannot break pagination; page links preserve filters", () => {
  for (const page of ["0", "-1", "Infinity", "1.5", "999999999999999999", ["2", "3"]]) {
    assert.equal(parseOrderFilters({ page }).page, 1);
  }
  assert.equal(parseOrderFilters({ status: "bogus" }).status, "active");
  const link = orderListHref("cafe-a", { status: "ready", query: "name & phone", page: 2 });
  const url = new URL(link, "https://example.com");
  assert.equal(url.searchParams.get("status"), "ready");
  assert.equal(url.searchParams.get("q"), "name & phone");
  assert.equal(url.searchParams.get("page"), "2");
});
