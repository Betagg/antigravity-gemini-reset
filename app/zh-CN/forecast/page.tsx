import { getState } from "@/lib/state";
import { weeklyCurve } from "@/lib/weekly-curve";
import { ForecastChart } from "@/components/forecast-chart";
export const dynamic = "force-dynamic";
export const metadata = { title: "每周重置预测 · Antigravity Reset", robots: { index: false } };
export default async function Page() {
  const { events, monitor } = await getState();
  return <ForecastChart weeks={weeklyCurve(events)} offline={monitor.state !== "healthy"} />;
}
