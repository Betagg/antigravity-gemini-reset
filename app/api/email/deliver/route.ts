import { env } from "cloudflare:workers";
import { drainEmails } from "@/lib/email-service";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!env.MONITOR_INGEST_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.MONITOR_INGEST_TOKEN}`) return Response.json({error:"Unauthorized"},{status:401});
  try { await drainEmails(env); return Response.json({ok:true,enabled:!!(env.RESEND_API_KEY && env.EMAIL_FROM)}); } catch { return Response.json({error:"Delivery unavailable"},{status:503}); }
}
