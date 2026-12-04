// Keep subscription cards separate from the reset tracker's existing artwork.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";
const runtime = resolve(".sites-runtime/pricing-social");
await mkdir(runtime, { recursive: true });
const portrait = (await sharp(await readFile("public/images/site-logo-varun-v3.webp")).png().toBuffer()).toString("base64");
const titles = {
  en: ["Gemini", "Subscription prices", "Compare regions. Choose your currency."],
  "zh-CN": ["Gemini", "订阅比价", "比较地区价格，选择你的货币。"],
  "zh-TW": ["Gemini", "訂閱比價", "比較地區價格，選擇你的貨幣。"],
  es: ["Gemini", "Precios de suscripción", "Compara regiones. Elige tu moneda."],
  ja: ["Gemini", "サブスクリプション比較", "地域別の価格を、選んだ通貨で。"],
  ko: ["Gemini", "구독 가격 비교", "지역별 가격을 원하는 통화로 비교하세요."],
};
const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
for (const [language, [name, title, subtitle]] of Object.entries(titles)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#fff"/>
  <image href="data:image/png;base64,${portrait}" x="74" y="55" width="51" height="51"/>
  <text x="142" y="91" font-size="33" fill="#191919">Antigravity Reset</text>
  <path d="M76 133Q420 137 1124 133" fill="none" stroke="#d9d7d2" stroke-width="2"/>
  <text x="76" y="252" font-size="83" font-weight="700" fill="#191919">${name}</text>
  <text x="76" y="339" font-size="${language === "ja" ? 48 : 60}" font-weight="700" fill="#191919">${escape(title)}</text>
  <text x="80" y="405" font-size="29" fill="#76736f">${escape(subtitle)}</text>
  <g transform="translate(900 199)" fill="none" stroke="#b68a35" stroke-width="3" stroke-linecap="round"><rect width="205" height="205" rx="24"/><path d="M32 56h141M32 103h141M32 150h141"/><path d="M32 56h32M32 103h72M32 150h113" stroke="#191919" stroke-width="9"/></g>
  <text x="80" y="550" font-size="27" fill="#76736f">App Store · USD / CNY / EUR / JPY</text>
  <text x="1120" y="550" font-size="27" fill="#76736f" text-anchor="end">reset.example</text>
  </svg>`;
  const source = `design/social/gemini-pricing-${language}.svg`;
  await writeFile(source, svg);
  const outlined = `${runtime}/${language}.svg`;
  execFileSync("python3", ["scripts/outline-social-text.py", source, outlined], { stdio: "inherit" });
  const output = `public/social/gemini-pricing-${language}-v1.png`;
  const result = await sharp(await readFile(outlined)).png().toFile(output);
  console.log(`${language}: ${result.width}×${result.height}, ${result.size} bytes`);
}
