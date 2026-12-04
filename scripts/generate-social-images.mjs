// Black-and-white social artwork. Fonts are self-hosted and licensed under OFL.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
const runtime = resolve(".sites-runtime/social-fonts");
await mkdir(runtime, { recursive: true });
const config = `${runtime}/fonts.conf`;
await writeFile(config, `<?xml version="1.0"?><fontconfig><dir>${resolve("design/fonts")}</dir><dir>/System/Library/Fonts</dir><cachedir>${runtime}/cache</cachedir></fontconfig>`);
process.env.FONTCONFIG_FILE = config;
const { default: sharp } = await import("sharp");

const copy = {
  en: { purpose: "Public quota reset tracker" },
  es: { purpose: "Monitor de reinicios de cuota" },
  "zh-CN": { purpose: "公开额度重置追踪" },
  "zh-TW": { purpose: "公開額度重置追蹤" },
  ja: { purpose: "公開リセットを追跡" },
  ko: { purpose: "공개 사용량 초기화 추적" },
};
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
await mkdir("public/social", { recursive: true });
await mkdir("design/social", { recursive: true });
const mascotPng = (await readFile("public/images/mascot-rest-redrawn-v2.png")).toString("base64");
const mascot = `<image width="390" height="285" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${mascotPng}"/>`;
for (const [language, text] of Object.entries(copy)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#fff"/>
  <g fill="#191919">
    <text x="91" y="246" font-size="96" font-weight="700">Antigravity</text>
    <text x="91" y="341" font-size="96" font-weight="700">Reset</text>
    <text x="96" y="415" font-size="34" fill="#65615d">${esc(text.purpose)}</text>
    <g transform="translate(738 188)">${mascot}</g>
    <text x="96" y="553" font-size="27" fill="#77736d">reset.example</text>
  </g></svg>`;
  await writeFile(`design/social/antigravity-reset-${language}.svg`, svg);
  const outlined = `${runtime}/${language}-outlined.svg`;
  execFileSync(process.env.SOCIAL_PYTHON || "python3", ["scripts/outline-social-text.py", `design/social/antigravity-reset-${language}.svg`, outlined], { stdio: "inherit" });
  const result = await sharp(await readFile(outlined)).png().toFile(`public/social/antigravity-reset-${language}-v4.png`);
  console.log(`${language}: ${result.width}×${result.height}, ${result.size} bytes`);
}
