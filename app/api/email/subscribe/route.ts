import { env } from "cloudflare:workers";
import { subscribeEmail } from "@/lib/email-service";
export const dynamic = "force-dynamic";
export async function POST(request: Request) { try { return await subscribeEmail(request, env); } catch { return Response.json({error:"Email unavailable"},{status:503}); } }

export async function GET() { return Response.json({enabled:!!(env.DB && env.MONITOR_INGEST_TOKEN && env.RESEND_API_KEY && env.EMAIL_FROM)},{headers:{"Cache-Control":"no-store"}}); }
