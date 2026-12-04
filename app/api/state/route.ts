import { getState } from "@/lib/state";
export const dynamic = "force-dynamic";
export async function GET() {
  try { return Response.json(await getState(), { headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ error: "State unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
