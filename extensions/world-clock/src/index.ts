import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

type DstRule = "none" | "us" | "eu" | "au";

interface CityZone {
  id: string;
  city: string;
  country: string;
  iana: string;
  stdOffsetMin: number;
  dstOffsetMin: number;
  dstRule: DstRule;
  stdAbbr: string;
  dstAbbr: string;
  aliases: string[];
}

interface ResolvedZone {
  label: string;
  abbr: string;
  offsetMin: number;
  city?: CityZone;
}

const PINS_STORAGE_KEY = "world_clock_pins_v1";

const CITIES: CityZone[] = [
  {
    id: "new-york",
    city: "New York",
    country: "United States",
    iana: "America/New_York",
    stdOffsetMin: -300,
    dstOffsetMin: -240,
    dstRule: "us",
    stdAbbr: "EST",
    dstAbbr: "EDT",
    aliases: ["nyc", "ny", "new york", "eastern", "est", "edt", "boston", "miami", "toronto"],
  },
  {
    id: "san-francisco",
    city: "San Francisco",
    country: "United States",
    iana: "America/Los_Angeles",
    stdOffsetMin: -480,
    dstOffsetMin: -420,
    dstRule: "us",
    stdAbbr: "PST",
    dstAbbr: "PDT",
    aliases: ["sf", "san francisco", "la", "los angeles", "seattle", "pacific", "pst", "pdt"],
  },
  {
    id: "london",
    city: "London",
    country: "United Kingdom",
    iana: "Europe/London",
    stdOffsetMin: 0,
    dstOffsetMin: 60,
    dstRule: "eu",
    stdAbbr: "GMT",
    dstAbbr: "BST",
    aliases: ["london", "uk", "britain", "bst"],
  },
  {
    id: "paris",
    city: "Paris",
    country: "France",
    iana: "Europe/Paris",
    stdOffsetMin: 60,
    dstOffsetMin: 120,
    dstRule: "eu",
    stdAbbr: "CET",
    dstAbbr: "CEST",
    aliases: ["paris", "france", "fr", "cet", "cest"],
  },
  {
    id: "berlin",
    city: "Berlin",
    country: "Germany",
    iana: "Europe/Berlin",
    stdOffsetMin: 60,
    dstOffsetMin: 120,
    dstRule: "eu",
    stdAbbr: "CET",
    dstAbbr: "CEST",
    aliases: ["berlin", "germany", "de", "munich", "amsterdam"],
  },
  {
    id: "tokyo",
    city: "Tokyo",
    country: "Japan",
    iana: "Asia/Tokyo",
    stdOffsetMin: 540,
    dstOffsetMin: 540,
    dstRule: "none",
    stdAbbr: "JST",
    dstAbbr: "JST",
    aliases: ["tokyo", "japan", "jp", "jst", "osaka"],
  },
  {
    id: "singapore",
    city: "Singapore",
    country: "Singapore",
    iana: "Asia/Singapore",
    stdOffsetMin: 480,
    dstOffsetMin: 480,
    dstRule: "none",
    stdAbbr: "SGT",
    dstAbbr: "SGT",
    aliases: ["singapore", "sg", "sgt", "hong kong", "hk", "taipei"],
  },
  {
    id: "sydney",
    city: "Sydney",
    country: "Australia",
    iana: "Australia/Sydney",
    stdOffsetMin: 600,
    dstOffsetMin: 660,
    dstRule: "au",
    stdAbbr: "AEST",
    dstAbbr: "AEDT",
    aliases: ["sydney", "australia", "au", "melbourne", "aest", "aedt"],
  },
  {
    id: "mumbai",
    city: "Mumbai",
    country: "India",
    iana: "Asia/Kolkata",
    stdOffsetMin: 330,
    dstOffsetMin: 330,
    dstRule: "none",
    stdAbbr: "IST",
    dstAbbr: "IST",
    aliases: ["mumbai", "india", "in", "ist", "delhi", "bangalore", "bengaluru", "kolkata"],
  },
  {
    id: "utc",
    city: "UTC",
    country: "Coordinated Universal Time",
    iana: "UTC",
    stdOffsetMin: 0,
    dstOffsetMin: 0,
    dstRule: "none",
    stdAbbr: "UTC",
    dstAbbr: "UTC",
    aliases: ["utc", "z", "zulu", "gmt", "universal"],
  },
  {
    id: "dubai",
    city: "Dubai",
    country: "United Arab Emirates",
    iana: "Asia/Dubai",
    stdOffsetMin: 240,
    dstOffsetMin: 240,
    dstRule: "none",
    stdAbbr: "GST",
    dstAbbr: "GST",
    aliases: ["dubai", "uae", "gst", "abu dhabi"],
  },
  {
    id: "sao-paulo",
    city: "Sao Paulo",
    country: "Brazil",
    iana: "America/Sao_Paulo",
    stdOffsetMin: -180,
    dstOffsetMin: -180,
    dstRule: "none",
    stdAbbr: "BRT",
    dstAbbr: "BRT",
    aliases: ["sao paulo", "são paulo", "brazil", "br", "brt", "rio"],
  },
];

// Explicit fixed timezone abbreviations for conversion queries (e.g. "3pm PST to Tokyo")
const FIXED_ABBRS: Record<string, { label: string; abbr: string; offsetMin: number }> = {
  utc: { label: "UTC", abbr: "UTC", offsetMin: 0 },
  gmt: { label: "GMT", abbr: "GMT", offsetMin: 0 },
  z: { label: "UTC", abbr: "UTC", offsetMin: 0 },
  est: { label: "Eastern Standard Time", abbr: "EST", offsetMin: -300 },
  edt: { label: "Eastern Daylight Time", abbr: "EDT", offsetMin: -240 },
  cst: { label: "Central Standard Time", abbr: "CST", offsetMin: -360 },
  cdt: { label: "Central Daylight Time", abbr: "CDT", offsetMin: -300 },
  mst: { label: "Mountain Standard Time", abbr: "MST", offsetMin: -420 },
  mdt: { label: "Mountain Daylight Time", abbr: "MDT", offsetMin: -360 },
  pst: { label: "Pacific Standard Time", abbr: "PST", offsetMin: -480 },
  pdt: { label: "Pacific Daylight Time", abbr: "PDT", offsetMin: -420 },
  akst: { label: "Alaska Standard Time", abbr: "AKST", offsetMin: -540 },
  hst: { label: "Hawaii Standard Time", abbr: "HST", offsetMin: -600 },
  bst: { label: "British Summer Time", abbr: "BST", offsetMin: 60 },
  cet: { label: "Central European Time", abbr: "CET", offsetMin: 60 },
  cest: { label: "Central European Summer Time", abbr: "CEST", offsetMin: 120 },
  eet: { label: "Eastern European Time", abbr: "EET", offsetMin: 120 },
  ist: { label: "India Standard Time", abbr: "IST", offsetMin: 330 },
  gst: { label: "Gulf Standard Time", abbr: "GST", offsetMin: 240 },
  sgt: { label: "Singapore Time", abbr: "SGT", offsetMin: 480 },
  hkt: { label: "Hong Kong Time", abbr: "HKT", offsetMin: 480 },
  jst: { label: "Japan Standard Time", abbr: "JST", offsetMin: 540 },
  kst: { label: "Korea Standard Time", abbr: "KST", offsetMin: 540 },
  aest: { label: "Australian Eastern Standard Time", abbr: "AEST", offsetMin: 600 },
  aedt: { label: "Australian Eastern Daylight Time", abbr: "AEDT", offsetMin: 660 },
  nzst: { label: "New Zealand Standard Time", abbr: "NZST", offsetMin: 720 },
  brt: { label: "Brasilia Time", abbr: "BRT", offsetMin: -180 },
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function nthWeekdayOfMonthUtcDay(year: number, month0: number, weekday: number, nth: number): number {
  const firstDow = new Date(Date.UTC(year, month0, 1)).getUTCDay();
  const offset = (weekday - firstDow + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

function lastWeekdayOfMonthUtcDay(year: number, month0: number, weekday: number): number {
  const lastDate = new Date(Date.UTC(year, month0 + 1, 0));
  const lastDay = lastDate.getUTCDate();
  const lastDow = lastDate.getUTCDay();
  const diff = (lastDow - weekday + 7) % 7;
  return lastDay - diff;
}

function isDstActive(utcMs: number, rule: DstRule, stdOffsetMin: number): boolean {
  if (rule === "none") return false;
  const year = new Date(utcMs).getUTCFullYear();

  if (rule === "us") {
    // 2nd Sunday of March at 02:00 local standard time -> 1st Sunday of November at 02:00 local DST
    const startDay = nthWeekdayOfMonthUtcDay(year, 2, 0, 2);
    const endDay = nthWeekdayOfMonthUtcDay(year, 10, 0, 1);
    const startUtcMs = Date.UTC(year, 2, startDay, 2, 0, 0) - stdOffsetMin * 60_000;
    const endUtcMs = Date.UTC(year, 10, endDay, 2, 0, 0) - (stdOffsetMin + 60) * 60_000;
    return utcMs >= startUtcMs && utcMs < endUtcMs;
  }

  if (rule === "eu") {
    // Last Sunday of March at 01:00 UTC -> Last Sunday of October at 01:00 UTC
    const startDay = lastWeekdayOfMonthUtcDay(year, 2, 0);
    const endDay = lastWeekdayOfMonthUtcDay(year, 9, 0);
    const startUtcMs = Date.UTC(year, 2, startDay, 1, 0, 0);
    const endUtcMs = Date.UTC(year, 9, endDay, 1, 0, 0);
    return utcMs >= startUtcMs && utcMs < endUtcMs;
  }

  if (rule === "au") {
    // 1st Sunday of October 02:00 standard -> 1st Sunday of April 03:00 DST (Southern Hemisphere)
    const aprEndDay = nthWeekdayOfMonthUtcDay(year, 3, 0, 1);
    const octStartDay = nthWeekdayOfMonthUtcDay(year, 9, 0, 1);
    const aprEndUtcMs = Date.UTC(year, 3, aprEndDay, 3, 0, 0) - (stdOffsetMin + 60) * 60_000;
    const octStartUtcMs = Date.UTC(year, 9, octStartDay, 2, 0, 0) - stdOffsetMin * 60_000;
    return utcMs < aprEndUtcMs || utcMs >= octStartUtcMs;
  }

  return false;
}

function tryIntlOffsetMin(iana: string, utcMs: number): number | null {
  try {
    if (typeof Intl === "undefined" || typeof Intl.DateTimeFormat !== "function") {
      return null;
    }
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: iana,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(new Date(utcMs));
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type !== "literal") {
        map[p.type] = Number(p.value);
      }
    }
    if (
      Number.isFinite(map.year) &&
      Number.isFinite(map.month) &&
      Number.isFinite(map.day) &&
      Number.isFinite(map.hour) &&
      Number.isFinite(map.minute)
    ) {
      const hour = map.hour === 24 ? 0 : map.hour;
      const zonedAsUtc = Date.UTC(map.year, map.month - 1, map.day, hour, map.minute, map.second || 0);
      const roundedUtc = Math.floor(utcMs / 1000) * 1000;
      const diffMin = Math.round((zonedAsUtc - roundedUtc) / 60_000);
      if (diffMin >= -720 && diffMin <= 840) {
        return diffMin;
      }
    }
  } catch {
    // QuickJS may lack full ICU timezone data; fallback handles it cleanly.
  }
  return null;
}

function getCityZoneState(city: CityZone, utcMs: number): { offsetMin: number; abbr: string; dst: boolean } {
  const intlOffset = tryIntlOffsetMin(city.iana, utcMs);
  if (intlOffset !== null) {
    const dst = city.dstRule !== "none" && intlOffset === city.dstOffsetMin;
    return {
      offsetMin: intlOffset,
      abbr: dst ? city.dstAbbr : city.stdAbbr,
      dst,
    };
  }
  const dst = isDstActive(utcMs, city.dstRule, city.stdOffsetMin);
  return {
    offsetMin: dst ? city.dstOffsetMin : city.stdOffsetMin,
    abbr: dst ? city.dstAbbr : city.stdAbbr,
    dst,
  };
}

function formatOffset(offsetMin: number): string {
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const h = String(Math.floor(abs / 60)).padStart(2, "0");
  const m = String(abs % 60).padStart(2, "0");
  return `UTC${sign}${h}:${m}`;
}

interface FormattedClock {
  time12: string;
  time24: string;
  dateStr: string;
  isoWithOffset: string;
  hour24: number;
  daySerial: number;
  dayEmoji: string;
}

function formatAtOffset(utcMs: number, offsetMin: number): FormattedClock {
  const shifted = new Date(utcMs + offsetMin * 60_000);
  const year = shifted.getUTCFullYear();
  const month0 = shifted.getUTCMonth();
  const day = shifted.getUTCDate();
  const dow = shifted.getUTCDay();
  const hour24 = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();

  const pad = (n: number) => String(n).padStart(2, "0");
  const ampm = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  const sign = offsetMin >= 0 ? "+" : "-";
  const absOff = Math.abs(offsetMin);
  const offStr = `${sign}${pad(Math.floor(absOff / 60))}:${pad(absOff % 60)}`;

  const daySerial = Math.floor(Date.UTC(year, month0, day) / 86_400_000);
  const dayEmoji = hour24 >= 6 && hour24 < 18 ? "☀️" : "🌙";

  return {
    time12: `${hour12}:${pad(minute)} ${ampm}`,
    time24: `${pad(hour24)}:${pad(minute)}`,
    dateStr: `${WEEKDAYS[dow]}, ${MONTHS[month0]} ${day}, ${year}`,
    isoWithOffset: `${year}-${pad(month0 + 1)}-${pad(day)}T${pad(hour24)}:${pad(minute)}:${pad(second)}${offStr}`,
    hour24,
    daySerial,
    dayEmoji,
  };
}

function resolveZoneToken(token: string, nowMs: number): ResolvedZone | null {
  const clean = token.trim().toLowerCase().replace(/\s+/g, " ");
  if (!clean) return null;

  // Explicit UTC/GMT offset like UTC+5:30 or GMT-4
  const offsetMatch = clean.match(/^(?:utc|gmt)\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?$/);
  if (offsetMatch) {
    const sign = offsetMatch[1] === "+" ? 1 : -1;
    const hrs = Number(offsetMatch[2]);
    const mins = offsetMatch[3] ? Number(offsetMatch[3]) : 0;
    if (hrs <= 14 && mins < 60) {
      const offsetMin = sign * (hrs * 60 + mins);
      const label = formatOffset(offsetMin);
      return { label, abbr: label, offsetMin };
    }
  }

  // Exact fixed abbreviation first (so "EST" stays UTC-5, "PDT" stays UTC-7, etc.)
  if (FIXED_ABBRS[clean]) {
    return FIXED_ABBRS[clean];
  }

  // Exact city name or alias match
  for (const city of CITIES) {
    if (city.city.toLowerCase() === clean || city.aliases.includes(clean)) {
      const state = getCityZoneState(city, nowMs);
      return {
        label: city.city,
        abbr: state.abbr,
        offsetMin: state.offsetMin,
        city,
      };
    }
  }

  // Substring city match
  for (const city of CITIES) {
    if (
      city.city.toLowerCase().startsWith(clean) ||
      city.aliases.some((a) => a.startsWith(clean))
    ) {
      const state = getCityZoneState(city, nowMs);
      return {
        label: city.city,
        abbr: state.abbr,
        offsetMin: state.offsetMin,
        city,
      };
    }
  }

  return null;
}

interface ParsedConversion {
  sourceHour: number;
  sourceMinute: number;
  sourceZone: ResolvedZone;
  targetZone: ResolvedZone;
}

function parseConversionQuery(query: string, nowMs: number): ParsedConversion | null {
  const trimmed = query.trim();
  const match = trimmed.match(
    /^(noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s+([a-z0-9\s:+-]+?)\s+(?:to|in)\s+([a-z0-9\s:+-]+)$/i
  );
  if (!match) return null;

  const timeRaw = match[1].trim().toLowerCase();
  const srcRaw = match[2].trim();
  const dstRaw = match[3].trim();

  let hour = 0;
  let minute = 0;
  if (timeRaw === "noon") {
    hour = 12;
  } else if (timeRaw === "midnight") {
    hour = 0;
  } else {
    const tm = timeRaw.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
    if (!tm) return null;
    hour = Number(tm[1]);
    minute = tm[2] ? Number(tm[2]) : 0;
    const ampm = tm[3]?.toLowerCase();
    if (minute > 59) return null;
    if (ampm) {
      if (hour < 1 || hour > 12) return null;
      if (ampm === "pm" && hour !== 12) hour += 12;
      if (ampm === "am" && hour === 12) hour = 0;
    } else if (hour > 23) {
      return null;
    }
  }

  const sourceZone = resolveZoneToken(srcRaw, nowMs);
  const targetZone = resolveZoneToken(dstRaw, nowMs);
  if (!sourceZone || !targetZone) return null;

  return {
    sourceHour: hour,
    sourceMinute: minute,
    sourceZone,
    targetZone,
  };
}

async function loadPins(): Promise<string[]> {
  const raw = await host.storage.get(PINS_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

async function savePins(pins: string[]): Promise<void> {
  await host.storage.set(PINS_STORAGE_KEY, JSON.stringify(pins));
}

function buildConversionItems(conv: ParsedConversion, nowMs: number): ListItem[] {
  // Anchor on today's date in the source timezone
  const srcToday = new Date(nowMs + conv.sourceZone.offsetMin * 60_000);
  const srcAsUtc = Date.UTC(
    srcToday.getUTCFullYear(),
    srcToday.getUTCMonth(),
    srcToday.getUTCDate(),
    conv.sourceHour,
    conv.sourceMinute,
    0
  );
  const instantUtcMs = srcAsUtc - conv.sourceZone.offsetMin * 60_000;

  const srcClock = formatAtOffset(instantUtcMs, conv.sourceZone.offsetMin);
  const dstClock = formatAtOffset(instantUtcMs, conv.targetZone.offsetMin);

  const dayDiff = dstClock.daySerial - srcClock.daySerial;
  const dayTag =
    dayDiff === 0 ? "Same day" : dayDiff > 0 ? `+${dayDiff} day` : `${dayDiff} day`;
  const diffHours = (conv.targetZone.offsetMin - conv.sourceZone.offsetMin) / 60;
  const diffLabel = `${diffHours >= 0 ? "+" : ""}${Number.isInteger(diffHours) ? diffHours : diffHours.toFixed(1)}h`;

  const tableRows = CITIES.map((c) => {
    const st = getCityZoneState(c, instantUtcMs);
    const cl = formatAtOffset(instantUtcMs, st.offsetMin);
    return `| ${cl.dayEmoji} ${c.city} | **${cl.time12}** (${cl.time24}) | ${st.abbr} (${formatOffset(st.offsetMin)}) |`;
  });

  const summaryLine = `${srcClock.time12} ${conv.sourceZone.abbr} = ${dstClock.time12} ${conv.targetZone.abbr} (${conv.targetZone.label}, ${dayTag})`;

  const items: ListItem[] = [
    {
      id: "tz-conversion-result",
      title: `${dstClock.dayEmoji} ${dstClock.time12} (${dstClock.time24}) in ${conv.targetZone.label}`,
      subtitle: `${srcClock.time12} ${conv.sourceZone.label} (${conv.sourceZone.abbr}) → ${conv.targetZone.abbr} · ${dayTag} (${diffLabel})`,
      accessories: [conv.targetZone.abbr, dayTag],
      detailMarkdown: [
        `# ${dstClock.dayEmoji} ${dstClock.time12} ${conv.targetZone.abbr}`,
        "",
        `- **From:** ${srcClock.time12} (${srcClock.time24}) · ${conv.sourceZone.label} (${formatOffset(conv.sourceZone.offsetMin)}) · ${srcClock.dateStr}`,
        `- **To:** ${dstClock.time12} (${dstClock.time24}) · ${conv.targetZone.label} (${formatOffset(conv.targetZone.offsetMin)}) · ${dstClock.dateStr}`,
        `- **Difference:** ${diffLabel} · ${dayTag}`,
        "",
        "## Same Instant Around the World",
        "",
        "| City | Time | Zone |",
        "| :--- | :--- | :--- |",
        ...tableRows,
      ].join("\n"),
      actions: [
        {
          title: "Copy Converted Time",
          shortcut: "↵",
          onAction: { type: "copy", text: summaryLine },
        },
        {
          title: "Copy 24h Time",
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: `${dstClock.time24} ${conv.targetZone.abbr}` },
        },
        {
          title: "Copy ISO-8601",
          shortcut: "Ctrl+I",
          onAction: { type: "copy", text: dstClock.isoWithOffset },
        },
      ],
    },
  ];

  return items;
}

function buildWorldClockView(pins: string[], query: string): ViewResult {
  const nowMs = Date.now();
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const items: ListItem[] = [];

  const conv = parseConversionQuery(trimmed, nowMs);
  if (conv) {
    items.push(...buildConversionItems(conv, nowMs));
  }

  const orderedCities = [...CITIES].sort((a, b) => {
    const aPin = pins.includes(a.id) ? 0 : 1;
    const bPin = pins.includes(b.id) ? 0 : 1;
    return aPin - bPin;
  });

  const matchingCities =
    !lower || conv
      ? orderedCities
      : orderedCities.filter((c) => {
          const st = getCityZoneState(c, nowMs);
          return (
            c.city.toLowerCase().includes(lower) ||
            c.country.toLowerCase().includes(lower) ||
            st.abbr.toLowerCase().includes(lower) ||
            c.aliases.some((a) => a.includes(lower))
          );
        });

  const localOffsetMin = -new Date(nowMs).getTimezoneOffset();

  for (const city of matchingCities) {
    const state = getCityZoneState(city, nowMs);
    const clock = formatAtOffset(nowMs, state.offsetMin);
    const isPinned = pins.includes(city.id);
    const relHours = (state.offsetMin - localOffsetMin) / 60;
    const relLabel =
      relHours === 0
        ? "Same as local"
        : `${relHours > 0 ? "+" : ""}${Number.isInteger(relHours) ? relHours : relHours.toFixed(1)}h vs local`;

    const formattedCopy = `${city.city}: ${clock.time12} ${state.abbr} (${clock.dateStr})`;

    items.push({
      id: `city-${city.id}`,
      title: `${isPinned ? "📌 " : ""}${clock.dayEmoji} ${city.city} — ${clock.time12}`,
      subtitle: `${clock.dateStr} · ${clock.time24} · ${relLabel}`,
      accessories: [state.abbr, formatOffset(state.offsetMin)],
      detailMarkdown: [
        `# ${clock.dayEmoji} ${city.city}, ${city.country}`,
        "",
        `## ${clock.time12}  (${clock.time24})`,
        "",
        `- **Date:** ${clock.dateStr}`,
        `- **Timezone:** ${state.abbr} (${formatOffset(state.offsetMin)}) · \`${city.iana}\``,
        `- **DST Active:** ${state.dst ? "Yes" : "No"}`,
        `- **Relative to Device:** ${relLabel}`,
        `- **ISO-8601:** \`${clock.isoWithOffset}\``,
        "",
        "> Tip: Convert times with queries like `3pm PST to Tokyo` or `14:00 UTC to EST`.",
      ].join("\n"),
      actions: [
        {
          title: "Copy Formatted Time",
          shortcut: "↵",
          onAction: { type: "copy", text: formattedCopy },
        },
        {
          title: "Copy ISO-8601",
          shortcut: "Ctrl+I",
          onAction: { type: "copy", text: clock.isoWithOffset },
        },
        {
          title: isPinned ? "Unpin City" : "Pin City to Top",
          shortcut: "Ctrl+P",
          onAction: { type: "callback", handlerId: `toggle_pin:${city.id}` },
        },
      ],
    });
  }

  if (items.length === 0) {
    items.push({
      id: "tz-no-match",
      title: `No city or conversion found for "${trimmed}"`,
      subtitle: "Try a city name (Tokyo, London, Mumbai) or '3pm PST to Tokyo'",
      accessories: ["World Clock"],
      detailMarkdown: [
        "# World Clock Help",
        "",
        "**Examples:**",
        "- `tz tokyo` — Filter cities",
        "- `tz 3pm PST to Tokyo` — Convert 12h time",
        "- `tz 14:00 UTC to EST` — Convert 24h time",
        "- `tz noon London to Sydney` — Convert noon/midnight",
      ].join("\n"),
      actions: [
        {
          title: "Copy Example Query",
          shortcut: "↵",
          onAction: { type: "copy", text: "3pm PST to Tokyo" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Search cities or convert (e.g. '3pm PST to Tokyo', '14:00 UTC to EST')...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const pins = await loadPins();
  return buildWorldClockView(pins, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const pins = await loadPins();

  if (handlerId.startsWith("toggle_pin:")) {
    const cityId = handlerId.slice("toggle_pin:".length);
    const exists = pins.includes(cityId);
    const updated = exists ? pins.filter((p) => p !== cityId) : [cityId, ...pins];
    await savePins(updated);
    host.toast(exists ? "City unpinned" : "City pinned to top", "success");
    return buildWorldClockView(updated, context.query);
  }

  return buildWorldClockView(pins, context.query);
}
