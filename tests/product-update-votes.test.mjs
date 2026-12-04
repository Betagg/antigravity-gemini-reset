import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { insertProductUpdateVote, productUpdateVoteTotals } from "../lib/product-update-votes.mjs";

test("each browser has one permanent choice per update, isolated from reset forecasts", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(readFileSync(new URL("../drizzle/0008_futuristic_junta.sql", import.meta.url), "utf8"));
    const insert = db.prepare(insertProductUpdateVote);
    const first = "product-update:v1:2026-11-27";
    insert.run(first, "visitor-a", 1, "now");
    insert.run(first, "visitor-a", 0, "later");
    insert.run(first, "visitor-b", 0, "now");
    insert.run("product-update:v1:2026-11-23", "visitor-a", 0, "now");
    insert.run("week:2026-11-23:start", "visitor-a", 1, "now");
    const rows = db.prepare(productUpdateVoteTotals).all("visitor-a").map(row => ({ ...row }));
    assert.deepEqual(rows.find(row => row.day === first), { day: first, applause: 1, confused: 1, mine: 1 });
    assert.equal(rows.length, 2);
  } finally { db.close(); }
});
