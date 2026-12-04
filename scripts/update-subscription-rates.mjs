// Explicit maintenance command; deployment and page visits never start a poller.
import { writeFile } from "node:fs/promises";
import prices from "../content/gemini-prices.json" with { type: "json" };
const url = "https://open.er-api.com/v6/latest/USD";
const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
if (!response.ok) throw new Error(`Exchange rate request failed: ${response.status}`);
const data = await response.json();
const currencies = [...new Set(["USD", "CNY", "EUR", "GBP", "HKD", "TWD", "JPY", "KRW", "SGD", "CAD", "AUD", ...prices.prices.map(p => p.currency)])];
if (data.result !== "success" || data.base_code !== "USD" || data.rates?.USD !== 1 || !Number.isFinite(data.time_last_update_unix)) throw new Error("Invalid exchange rate response");
const updated = data.time_last_update_unix * 1000;
if (updated > Date.now() + 60000 || Date.now() - updated > 7 * 86400000) throw new Error("Exchange rate timestamp is outside the expected range");
const rates = Object.fromEntries(currencies.map(code => {
  if (!Number.isFinite(data.rates[code]) || data.rates[code] <= 0) throw new Error(`Missing exchange rate: ${code}`);
  return [code, data.rates[code]];
}));
await writeFile(new URL("../content/subscription-exchange-rates.json", import.meta.url), JSON.stringify({ source: "ExchangeRate-API", sourceUrl: "https://www.exchangerate-api.com", apiUrl: url, base: "USD", updatedAt: new Date(updated).toISOString(), rates }, null, 2) + "\n");
console.log(`Saved ${currencies.length} currencies, dated ${new Date(updated).toISOString()}.`);
