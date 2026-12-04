// Default time zone for the announcement date on the reset card.
export const RESET_HEADLINE_TIME_ZONE = "America/Los_Angeles";

const justReset = {
  en: "Just reset!", es: "¡Recién reiniciado!",
  "zh-CN": "刚刚重置！", "zh-TW": "剛剛重置！",
  ja: "リセット直後！", ko: "방금 초기화!",
  ar: "أُعيد الضبط للتو!",
};
const HOUR = 3600000;
const DAY = 24 * HOUR;

function elapsedAge(announcedAt, now) {
  const announced = Date.parse(announcedAt);
  if (!Number.isFinite(announced) || !Number.isFinite(now) || now < announced) return null;
  return now - announced;
}

export function isHeroJustReset(announcedAt, now) {
  const age = elapsedAge(announcedAt, now);
  return age !== null && age < HOUR;
}

// All headlines follow the same elapsed clock as the timer. Calendar dates,
// Pacific midnight and daylight saving changes never alter the thresholds.
export function heroResetHeadline(announcedAt, now, language) {
  const age = elapsedAge(announcedAt, now);
  if (age === null) return "—";
  if (age < HOUR) return justReset[language] ?? justReset.en;
  const unit = age < DAY ? "hour" : "day";
  const count = Math.floor(age / (unit === "hour" ? HOUR : DAY));
  return new Intl.RelativeTimeFormat(language, { numeric: "always" }).format(-count, unit);
}
