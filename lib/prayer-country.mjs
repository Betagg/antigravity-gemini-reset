// ISO 3166-1 alpha-2 only. Edge pseudo-codes (XX, T1) and missing
// locations remain unknown; browser language/timezone never imply a country.
const countries = new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));
export function normalizeCountry(value) {
  return typeof value === 'string' && countries.has(value) ? value : null;
}
export function prayerCountry(request) {
  // Cloudflare supplies cf.country. CF-IPCountry is the edge geolocation
  // header on deployments that forward a standard Request to the app router.
  return normalizeCountry(request.cf?.country ?? request.headers.get('CF-IPCountry'));
}
export function countryFlagSrc(code) {
  return normalizeCountry(code) ? `/flags/${code.toLowerCase()}.svg` : '';
}

// Bundled flags with substantial white area reaching the outer edge.
const whiteEdgeFlags = new Set('AR AS AT BG BH BI BL BQ CA CI CL CR CY CZ DJ DK DO DZ EE EG FI FO FR GB GE GF GG GI GL GP GR GT HN HR HU ID IE IL IN IO IQ IR IT JE JP KR LB LR LS LU MC MF MG MT MX MY NE NF NG NI NL OM PA PE PF PH PK PL PM PY QA RE RS RU SG SH SI SK SL SM SV SY TH TJ UM US UY UZ VA VI WF YE YT'.split(' '));
export function countryFlagNeedsOutline(code) {
  return whiteEdgeFlags.has(code);
}

// Derive both totals from the same grouped database read, including nulls.
export function prayerCountryTotals(rows) {
  let count = 0, unknownCount = 0;
  const countries = [];
  for (const row of rows) {
    count += row.count;
    if (normalizeCountry(row.country)) countries.push(row);
    else unknownCount += row.count;
  }
  return { count, countries, unknownCount };
}
