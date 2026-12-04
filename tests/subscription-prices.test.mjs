import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPriceRanking, convertPrice } from "../lib/subscription-prices.mjs";
const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const prices = read("../content/gemini-prices.json");
const snapshot = read("../content/subscription-exchange-rates.json");

test("conversions preserve native prices and use cross rates without early rounding", () => {
  const rates = { USD: 1, EUR: 0.8, JPY: 160, CNY: 7 };
  assert.equal(convertPrice(19.99, "USD", "USD", rates), 19.99);
  assert.equal(convertPrice(80, "EUR", "JPY", rates), 16000);
  assert.equal(convertPrice(0, "USD", "CNY", rates), 0);
  for (const [amount, from, to, values] of [[-1,"USD","EUR",rates],[NaN,"USD","EUR",rates],[1,"BAD","EUR",rates],[1,"USD","BAD",rates],[1,"USD","EUR",{USD:1,EUR:0}]]) assert.throws(() => convertPrice(amount, from, to, values));
});

test("each available currency covers all 33 regions and shares a stable, unrounded ranking", () => {
  const currencies = Object.keys(snapshot.rates);
  const rows = buildPriceRanking(prices.prices, snapshot.rates, currencies);
  assert.equal(rows.length, 33);
  assert.equal(new Set(rows.map(row => row.region)).size, 33);
  assert.equal(rows[0].region, "BR");
  assert.equal(rows.find(row => row.region === "US").converted.USD, 19.99);
  for (const code of currencies) {
    for (let i = 0; i < rows.length; i++) {
      assert.ok(Number.isFinite(rows[i].converted[code]) && rows[i].converted[code] > 0);
      if (i) assert.ok(rows[i].converted[code] >= rows[i-1].converted[code]);
    }
  }
  const br = rows[0];
  assert.equal(br.converted.BRL, 96.9);
  assert.ok(Math.abs(br.savingPercent - (1-br.usd/19.99)*100) < 1e-10);
  const ar = rows.find(row => row.region === "AR");
  assert.equal(ar.savingPercent, 0);
});

test("missing rates, a missing reference, and duplicate regions fail rather than invent prices", () => {
  assert.throws(() => buildPriceRanking(prices.prices, { USD: 1 }, ["USD"]));
  assert.throws(() => buildPriceRanking(prices.prices.filter(p => p.region !== "US"), snapshot.rates, ["USD"]));
  assert.throws(() => buildPriceRanking([...prices.prices, prices.prices[0]], snapshot.rates, ["USD"]));
});
