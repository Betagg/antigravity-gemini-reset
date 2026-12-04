/**
 * Convert through the same USD snapshot; never round before ranking.
 * @param {number} amount
 * @param {string} from
 * @param {string} to
 * @param {Record<string, number>} rates
 */
export function convertPrice(amount, from, to, rates) {
  if (!Number.isFinite(amount) || amount < 0 ||
      !Number.isFinite(rates[from]) || rates[from] <= 0 ||
      !Number.isFinite(rates[to]) || rates[to] <= 0) throw new Error("Invalid subscription price or exchange rate");
  return from === to ? amount : amount / rates[from] * rates[to];
}

/**
 * Return only converted product prices, not a redistributable rates endpoint.
 * @param {{region: string, currency: string, amount: number}[]} prices
 * @param {Record<string, number>} rates
 * @param {string[]} currencies
 */
export function buildPriceRanking(prices, rates, currencies) {
  if (!prices.length || new Set(prices.map(p => p.region)).size !== prices.length) throw new Error("Invalid price regions");
  const baseline = prices.find(p => p.region === "US");
  if (!baseline) throw new Error("Missing US comparison price");
  return prices.map(p => ({
    ...p,
    converted: Object.fromEntries(currencies.map(currency => [currency, convertPrice(p.amount, p.currency, currency, rates)])),
    usd: convertPrice(p.amount, p.currency, "USD", rates),
    savingPercent: (1 - convertPrice(p.amount, p.currency, "USD", rates) / convertPrice(baseline.amount, baseline.currency, "USD", rates)) * 100,
  })).sort((a, b) => a.usd - b.usd || (a.region === "US" ? -1 : b.region === "US" ? 1 : a.region.localeCompare(b.region)));
}
