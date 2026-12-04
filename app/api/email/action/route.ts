import { env } from "cloudflare:workers";
import { emailAction } from "@/lib/email-service";
export const dynamic = "force-dynamic";
async function action(request: Request) { try { return await emailAction(request, env); } catch { return new Response("Email unavailable",{status:503}); } }
export const GET=action; export const POST=action;
