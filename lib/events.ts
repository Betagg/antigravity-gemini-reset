export interface ResetEvent {
  id: string; announcedAt: string; sourceUrl: string; text: string; models: string[];
  product: string; author: string; verified: boolean;
}
export interface MonitorState {
  state: "offline" | "healthy" | "stale" | "error" | "unavailable";
  lastCheckAt: string | null; lastSuccessAt: string | null; intervalSeconds: number;
}
export const seedEvent: ResetEvent = {
  id: "2111220356178751860", announcedAt: "2026-10-16T22:18:52.000Z",
  sourceUrl: "https://x.com/_mohansolo/status/2111220356178751860",
  text: "Resetting Argon and Gemini model quotas for everyone. Keep building through the weekend!",
  models: ["Gemini", "Argon"], product: "Antigravity", author: "_mohansolo", verified: true,
};
export const initialMonitor: MonitorState = { state: "offline", lastCheckAt: null, lastSuccessAt: null, intervalSeconds: 240 };
