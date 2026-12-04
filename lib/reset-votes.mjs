import { clientIp } from './prayer-like-identity.mjs';

export function voteWindow(now = new Date(), events = []) {
  const timeZone = 'America/Los_Angeles';
  const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const value = type => dateParts.find(part => part.type === type).value;
  const local = new Date(`${value('year')}-${value('month')}-${value('day')}T00:00:00Z`);
  local.setUTCDate(local.getUTCDate() - (local.getUTCDay() + 6) % 7);
  const week = local.toISOString().slice(0, 10);
  const pacificMidnight = date => {
    const day = date.toISOString().slice(0, 10);
    const noon = new Date(`${day}T12:00:00Z`);
    const offset = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }).formatToParts(noon).find(part => part.type === 'timeZoneName').value.replace('GMT', '');
    return new Date(`${day}T00:00:00${offset}`).toISOString();
  };
  const weekStart = pacificMidnight(local);
  const nextWeek = new Date(local.getTime() + 7 * 86400000);
  const end = pacificMidnight(nextWeek);
  const latest = events.filter(e => Date.parse(e.announcedAt) >= Date.parse(weekStart) && Date.parse(e.announcedAt) <= now.getTime())
    .sort((a,b) => Date.parse(b.announcedAt)-Date.parse(a.announcedAt) || String(b.id).localeCompare(String(a.id)))[0];
  // A new announcement starts a fresh "another reset this week" ballot.
  // Weekly keys cannot reuse or relabel any historical daily votes.
  const day = `week:${week}:${latest ? latest.id : "start"}`;
  const start = latest ? new Date(Date.parse(latest.announcedAt) + 1).toISOString() : weekStart;
  return { day, start, end, weekStart, repeat: !!latest };
}
export function votePercentage(yes, no) {
  return yes + no > 0 ? Math.round(yes / (yes + no) * 100) : null;
}
export async function voteIdentity(request, secret, day) {
  const ip = clientIp(request);
  if (!ip || !secret) return null;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const hash = await crypto.subtle.sign('HMAC', key, encoder.encode(`reset-vote:v1:${day}:${ip}`));
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const voteSnapshotSql = `SELECT
  COALESCE(SUM(choice = 1), 0) AS yes,
  COALESCE(SUM(choice = 0), 0) AS no,
  MAX(CASE WHEN ip_hash = ? THEN choice END) AS mine,
  EXISTS(SELECT 1 FROM reset_events WHERE julianday(announced_at) >= julianday(?) AND julianday(announced_at) < julianday(?)) AS closed
  FROM reset_votes WHERE day = ?`;
// Atomic upsert: retries and switching sides never increase a person's vote count.
// The database also blocks writes if another reset arrives during this round.
export const upsertVoteSql = `INSERT INTO reset_votes(day, ip_hash, choice, updated_at)
  SELECT ?, ?, ?, ? WHERE NOT EXISTS
    (SELECT 1 FROM reset_events WHERE julianday(announced_at) >= julianday(?) AND julianday(announced_at) < julianday(?))
  ON CONFLICT(day, ip_hash) DO UPDATE SET choice = excluded.choice, updated_at = excluded.updated_at`;
export const removeVoteSql = `DELETE FROM reset_votes WHERE day = ? AND ip_hash = ? AND NOT EXISTS
  (SELECT 1 FROM reset_events WHERE julianday(announced_at) >= julianday(?) AND julianday(announced_at) < julianday(?))`;
