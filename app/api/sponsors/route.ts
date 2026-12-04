import { getActiveSponsors, getSponsorInventory } from '@/lib/sponsor-store';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const result = new URL(request.url).searchParams.get('inventory') === '1'
    ? await getSponsorInventory()
    : { ads: await getActiveSponsors() };
  return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
