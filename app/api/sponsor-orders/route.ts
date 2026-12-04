import { env } from "cloudflare:workers";
import { z } from "zod";
import { confirmedPayment } from "@/lib/sponsor-store";
import { readLimitedBody } from '@/lib/sponsor-core.mjs';

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const schema = z.object({
  sessionId: z.string().max(190),
  name: z.string().trim().min(1).max(32),
  description: z.string().trim().min(1).max(56),
  url: z.string().url().max(2048).refine(value => {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
  }),

  logo: z.string().max(350000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/),

  language: z.enum(["en", "zh-CN", "zh-TW", "es", "ja", "ko", "ar"]),
});

function validLogo(logo: string) {
  const [header, data] = logo.split(",");
  try {
    const bytes = atob(data);
    if (bytes.length > 256 * 1024) return false;
    if (header === "data:image/png;base64") return bytes.startsWith("\x89PNG\r\n\x1a\n");
    if (header === "data:image/jpeg;base64") return bytes.startsWith("\xff\xd8\xff");
    return bytes.startsWith("RIFF") && bytes.slice(8, 12) === "WEBP";
  } catch { return false; }
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "Invalid origin" }, { status: 403, headers });
  }
  let input;
  try { input = schema.parse(JSON.parse(await readLimitedBody(request, 360000))); }
  catch { return Response.json({ error: "Invalid submission" }, { status: 400, headers }); }
  if (!validLogo(input.logo)) return Response.json({ error: "Invalid logo" }, { status: 400, headers });
  try {
    const paid = await confirmedPayment(input.sessionId);
    if (!paid) return Response.json({ error: "Payment not confirmed" }, { status: 403, headers });
    if (!env.DB) throw Error();
    await env.DB.prepare(`INSERT INTO sponsor_orders
      (id, name, description, destination_url, logo, email, plan, language, created_at, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid_materials_received') ON CONFLICT(id) DO UPDATE SET
      name=excluded.name, description=excluded.description, destination_url=excluded.destination_url,
      logo=excluded.logo, language=excluded.language, status='paid_materials_received', review_note=''
      WHERE sponsor_orders.status='changes_requested'`).bind(
      paid.id, input.name, input.description, input.url, input.logo, paid.email,
      paid.plan, input.language, new Date().toISOString(),
    ).run();
    return Response.json({ received: true }, { headers });
  } catch {
    return Response.json({ error: "Could not save order" }, { status: 503, headers });
  }
}
