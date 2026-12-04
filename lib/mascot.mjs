export function resetPhase(announcedAt, now) {
  const age = Math.max(0, now - Date.parse(announcedAt));
  if (!Number.isFinite(age)) return "rest";
  return age < 86400000 ? "sprint" : age < 259200000 ? "cruise" : "rest";
}

export function pedalLegPath(angle, sprint = false) {
  const hip = { x: sprint ? 163 : 161, y: 143 };
  const foot = { x: 182 + 25 * Math.cos(angle), y: 214 + 25 * Math.sin(angle) };
  const dx = foot.x - hip.x, dy = foot.y - hip.y;
  const distance = Math.hypot(dx, dy);
  const along = (62 ** 2 - 66 ** 2 + distance ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, 62 ** 2 - along ** 2));
  const knee = { x: hip.x + along * dx / distance + height * dy / distance, y: hip.y + along * dy / distance - height * dx / distance };
  return `M${hip.x} ${hip.y} L${knee.x.toFixed(2)} ${knee.y.toFixed(2)} L${foot.x.toFixed(2)} ${foot.y.toFixed(2)} l12 1`;
}
