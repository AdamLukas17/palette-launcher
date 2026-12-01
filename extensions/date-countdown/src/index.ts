import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface CountdownEntry {
  id: string;
  title: string;
  isoDate: string; // YYYY-MM-DD
}

const STORAGE_KEY = "date_countdown_v1";

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTH_LOOKUP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function makeLocalDate(year: number, monthIndex: number, day: number): Date {
  return new Date(year, monthIndex, day, 12, 0, 0, 0);
}

function getTodayLocal(): Date {
  const now = new Date();
  return makeLocalDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatReadableDate(d: Date): string {
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getDayOfYear(d: Date): number {
  const start = Date.UTC(d.getFullYear(), 0, 1);
  const current = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.floor((current - start) / 86400000) + 1;
}

function getIsoWeekNumber(d: Date): { week: number; weekYear: number } {
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week, weekYear: utc.getUTCFullYear() };
}

function diffCalendarDays(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86400000);
}

function countBusinessDays(start: Date, end: Date): number {
  const a = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const b = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const minMs = Math.min(a, b);
  const maxMs = Math.max(a, b);
  const totalDays = Math.round((maxMs - minMs) / 86400000);
  if (totalDays > 20000) {
    return Math.round((totalDays * 5) / 7);
  }
  let count = 0;
  const cursor = new Date(minMs);
  for (let i = 0; i < totalDays; i++) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) count += 1;
  }
  return count;
}

function addOffset(base: Date, amount: number, unit: string): Date {
  const next = makeLocalDate(base.getFullYear(), base.getMonth(), base.getDate());
  const u = unit.toLowerCase();
  if (u.startsWith("day")) {
    next.setDate(next.getDate() + amount);
  } else if (u.startsWith("week") || u === "wk" || u === "wks") {
    next.setDate(next.getDate() + amount * 7);
  } else if (u.startsWith("month") || u === "mo" || u === "mos") {
    next.setMonth(next.getMonth() + amount);
  } else if (u.startsWith("year") || u === "yr" || u === "yrs") {
    next.setFullYear(next.getFullYear() + amount);
  }
  return next;
}

function parseFlexibleDate(raw: string, preferFutureIfNoYear: boolean): Date | null {
  const text = raw.trim().replace(/,/g, " ").replace(/\s+/g, " ");
  if (!text) return null;

  const today = getTodayLocal();
  const lower = text.toLowerCase();
  if (lower === "today" || lower === "now") return today;
  if (lower === "tomorrow") return addOffset(today, 1, "days");
  if (lower === "yesterday") return addOffset(today, -1, "days");

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10) - 1;
    const d = parseInt(isoMatch[3], 10);
    const dt = makeLocalDate(y, m, d);
    if (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) return dt;
    return null;
  }

  // MM/DD/YYYY or MM/DD
  const slashMatch = text.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (slashMatch) {
    const m = parseInt(slashMatch[1], 10) - 1;
    const d = parseInt(slashMatch[2], 10);
    let y = slashMatch[3] ? parseInt(slashMatch[3], 10) : today.getFullYear();
    let dt = makeLocalDate(y, m, d);
    if (dt.getMonth() !== m || dt.getDate() !== d) return null;
    if (!slashMatch[3] && preferFutureIfNoYear && diffCalendarDays(today, dt) < 0) {
      dt = makeLocalDate(y + 1, m, d);
    }
    return dt;
  }

  // "Dec 25" or "December 25 2026"
  const monthFirst = text.match(/^([a-zA-Z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(\d{4}))?$/);
  if (monthFirst) {
    const m = MONTH_LOOKUP[monthFirst[1].toLowerCase()];
    if (m === undefined) return null;
    const d = parseInt(monthFirst[2], 10);
    let y = monthFirst[3] ? parseInt(monthFirst[3], 10) : today.getFullYear();
    let dt = makeLocalDate(y, m, d);
    if (dt.getMonth() !== m || dt.getDate() !== d) return null;
    if (!monthFirst[3] && preferFutureIfNoYear && diffCalendarDays(today, dt) < 0) {
      dt = makeLocalDate(y + 1, m, d);
    }
    return dt;
  }

  // "25 Dec" or "25 December 2026"
  const dayFirst = text.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-zA-Z]+)(?:\s+(\d{4}))?$/);
  if (dayFirst) {
    const m = MONTH_LOOKUP[dayFirst[2].toLowerCase()];
    if (m === undefined) return null;
    const d = parseInt(dayFirst[1], 10);
    let y = dayFirst[3] ? parseInt(dayFirst[3], 10) : today.getFullYear();
    let dt = makeLocalDate(y, m, d);
    if (dt.getMonth() !== m || dt.getDate() !== d) return null;
    if (!dayFirst[3] && preferFutureIfNoYear && diffCalendarDays(today, dt) < 0) {
      dt = makeLocalDate(y + 1, m, d);
    }
    return dt;
  }

  return null;
}

function describeDayDelta(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow (in 1 day)";
  if (days === -1) return "Yesterday (1 day ago)";
  const abs = Math.abs(days);
  const weeks = Math.floor(abs / 7);
  const rem = abs % 7;
  const weekStr =
    weeks > 0 ? ` (${weeks}w${rem > 0 ? ` ${rem}d` : ""})` : "";
  return days > 0 ? `In ${abs} days${weekStr}` : `${abs} days ago${weekStr}`;
}

function buildDateDetailMarkdown(heading: string, target: Date, today: Date, extraLines: string[] = []): string {
  const iso = toIsoDate(target);
  const dayOfYear = getDayOfYear(target);
  const daysInYear = isLeapYear(target.getFullYear()) ? 366 : 365;
  const isoWeek = getIsoWeekNumber(target);
  const delta = diffCalendarDays(today, target);
  const businessDays = countBusinessDays(today, target);

  return [
    `# ${heading}`,
    "",
    `> **${formatReadableDate(target)}** (\`${iso}\`)`,
    "",
    ...extraLines,
    "### Calendar Details",
    "",
    `- **Weekday:** ${WEEKDAYS[target.getDay()]}`,
    `- **ISO Week Number:** Week ${isoWeek.week} (${isoWeek.weekYear})`,
    `- **Day of Year:** Day ${dayOfYear} of ${daysInYear} (${daysInYear - dayOfYear} days left in ${target.getFullYear()})`,
    `- **Relative to Today:** ${describeDayDelta(delta)}`,
    ...(delta !== 0 ? [`- **Weekdays Between Today & Target:** ${businessDays} business days`] : []),
    `- **Leap Year:** ${isLeapYear(target.getFullYear()) ? "Yes (366 days)" : "No (365 days)"}`,
  ].join("\n");
}

function makeCountdownId(): string {
  return `cd_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

async function loadCountdowns(): Promise<CountdownEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (raw === null) {
    const today = getTodayLocal();
    const nextNewYear = `${today.getFullYear() + 1}-01-01`;
    const seeded: CountdownEntry[] = [
      { id: "starter_newyear", title: `New Year ${today.getFullYear() + 1}`, isoDate: nextNewYear },
    ];
    await saveCountdowns(seeded);
    return seeded;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is CountdownEntry =>
        typeof c === "object" &&
        c !== null &&
        typeof c.id === "string" &&
        typeof c.title === "string" &&
        typeof c.isoDate === "string"
    );
  } catch {
    return [];
  }
}

async function saveCountdowns(entries: CountdownEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(entries));
}

function evaluateQuery(query: string, today: Date): ListItem | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  // 1. Add countdown: "add Birthday | 2026-12-20"
  const addMatch = trimmed.match(/^add\s+(.+?)\s*\|\s*(.+)$/i);
  if (addMatch) {
    const title = addMatch[1].trim();
    const rawDate = addMatch[2].trim();
    const parsed = parseFlexibleDate(rawDate, true);
    if (parsed && title.length > 0) {
      const iso = toIsoDate(parsed);
      const delta = diffCalendarDays(today, parsed);
      return {
        id: "action-add-countdown",
        title: `Pin Countdown: ${title} (${iso})`,
        subtitle: `${describeDayDelta(delta)} · ${formatReadableDate(parsed)}`,
        accessories: ["Save", "↵"],
        detailMarkdown: buildDateDetailMarkdown(`Pin "${title}"`, parsed, today, [
          "Press **Enter** to pin this personal countdown.",
          "",
        ]),
        actions: [
          {
            title: "Save Pinned Countdown",
            shortcut: "↵",
            onAction: {
              type: "callback",
              handlerId: `add:${title}|${iso}`,
            },
          },
          {
            title: "Copy ISO Date",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: iso },
          },
        ],
      };
    }
    return {
      id: "hint-add-countdown",
      title: `Could not parse date "${rawDate}"`,
      subtitle: "Try: date add Birthday | 2026-12-20 or date add Holiday | Dec 25",
      accessories: ["Format"],
      detailMarkdown: [
        "# Pin a Personal Countdown",
        "",
        "Use `date add <Title> | <Date>` with any supported date format:",
        "- `date add Birthday | 2026-12-20`",
        "- `date add Vacation | Jul 15`",
        "- `date add Launch | 03/01/2027`",
      ].join("\n"),
      actions: [
        {
          title: "Copy Example",
          shortcut: "↵",
          onAction: { type: "copy", text: "date add Birthday | 2026-12-20" },
        },
      ],
    };
  }

  // 2. Between two dates: "between 2026-01-01 and 2026-12-31" or "2026-01-01 to 2026-12-31"
  const betweenMatch =
    trimmed.match(/^(?:days\s+)?between\s+(.+?)\s+and\s+(.+)$/i) ||
    trimmed.match(/^(.+?)\s+(?:to|until|-)\s+(.+)$/i);
  if (betweenMatch) {
    const start = parseFlexibleDate(betweenMatch[1], false);
    const end = parseFlexibleDate(betweenMatch[2], false);
    if (start && end) {
      const days = diffCalendarDays(start, end);
      const absDays = Math.abs(days);
      const weeks = Math.floor(absDays / 7);
      const remDays = absDays % 7;
      const approxMonths = (absDays / 30.4375).toFixed(1);
      const bizDays = countBusinessDays(start, end);
      const startIso = toIsoDate(start);
      const endIso = toIsoDate(end);
      const startWeek = getIsoWeekNumber(start);
      const endWeek = getIsoWeekNumber(end);
      const summary = `${absDays} days (${weeks}w ${remDays}d) between ${startIso} and ${endIso}`;

      return {
        id: "calc-between",
        title: `${absDays} days (${weeks} weeks, ${remDays} days)`,
        subtitle: `${formatReadableDate(start)} → ${formatReadableDate(end)}`,
        accessories: [`${bizDays} workdays`],
        detailMarkdown: [
          `# ${absDays} Calendar Days`,
          "",
          `- **From:** ${formatReadableDate(start)} (\`${startIso}\`, W${startWeek.week}, Day ${getDayOfYear(start)})`,
          `- **To:** ${formatReadableDate(end)} (\`${endIso}\`, W${endWeek.week}, Day ${getDayOfYear(end)})`,
          `- **Exact Difference:** ${days >= 0 ? "+" : ""}${days} days`,
          `- **Weeks & Days:** ${weeks} weeks, ${remDays} days`,
          `- **Business Days (Mon–Fri):** ${bizDays} days`,
          `- **Approx. Months:** ~${approxMonths} months`,
          `- **Hours:** ${(absDays * 24).toLocaleString()} hours`,
        ].join("\n"),
        actions: [
          {
            title: "Copy Date Range Summary",
            shortcut: "↵",
            onAction: { type: "copy", text: summary },
          },
          {
            title: "Copy Day Count",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: String(absDays) },
          },
        ],
      };
    }
  }

  // 3. Relative offset: "45 days from now", "3 weeks ago", "in 10 days", "+30 days"
  const relMatch =
    trimmed.match(/^(\d+)\s+(days?|weeks?|wks?|months?|mos?|years?|yrs?)\s+(from now|later|ahead|ago|before)$/i) ||
    trimmed.match(/^(in|\+|-)\s*(\d+)\s+(days?|weeks?|wks?|months?|mos?|years?|yrs?)$/i);
  if (relMatch) {
    let amount: number;
    let unit: string;
    let isPast: boolean;

    if (relMatch[1].toLowerCase() === "in" || relMatch[1] === "+" || relMatch[1] === "-") {
      amount = parseInt(relMatch[2], 10);
      unit = relMatch[3];
      isPast = relMatch[1] === "-";
    } else {
      amount = parseInt(relMatch[1], 10);
      unit = relMatch[2];
      const dir = relMatch[3].toLowerCase();
      isPast = dir === "ago" || dir === "before";
    }

    const signed = isPast ? -amount : amount;
    const result = addOffset(today, signed, unit);
    const iso = toIsoDate(result);
    const readable = formatReadableDate(result);
    const isoWeek = getIsoWeekNumber(result);
    const doy = getDayOfYear(result);

    return {
      id: "calc-relative",
      title: readable,
      subtitle: `${iso} · Week ${isoWeek.week} · Day ${doy}`,
      accessories: [iso],
      detailMarkdown: buildDateDetailMarkdown(
        `${amount} ${unit} ${isPast ? "ago" : "from now"}`,
        result,
        today
      ),
      actions: [
        {
          title: "Copy Readable Date",
          shortcut: "↵",
          onAction: { type: "copy", text: readable },
        },
        {
          title: "Copy ISO Date",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: iso },
        },
        {
          title: "Pin as Countdown",
          shortcut: "Ctrl+S",
          onAction: {
            type: "callback",
            handlerId: `add:${amount} ${unit} ${isPast ? "ago" : "from now"}|${iso}`,
          },
        },
      ],
    };
  }

  // 4. Days until / since: "days until Dec 25", "until 2027-01-01", "days since 2020-01-01"
  const untilMatch = trimmed.match(/^(?:days\s+)?(until|til|till|to|since)\s+(.+)$/i);
  if (untilMatch) {
    const keyword = untilMatch[1].toLowerCase();
    const targetRaw = untilMatch[2].trim();
    const preferFuture = keyword !== "since";
    const target = parseFlexibleDate(targetRaw, preferFuture);
    if (target) {
      const delta = diffCalendarDays(today, target);
      const iso = toIsoDate(target);
      const headline =
        delta === 0
          ? "Today!"
          : delta > 0
            ? `${delta} ${delta === 1 ? "day" : "days"} until ${MONTHS_SHORT[target.getMonth()]} ${target.getDate()}, ${target.getFullYear()}`
            : `${Math.abs(delta)} ${Math.abs(delta) === 1 ? "day" : "days"} since ${MONTHS_SHORT[target.getMonth()]} ${target.getDate()}, ${target.getFullYear()}`;

      return {
        id: "calc-until",
        title: headline,
        subtitle: `${formatReadableDate(target)} · ${iso}`,
        accessories: [delta >= 0 ? `${delta}d left` : `${Math.abs(delta)}d ago`],
        detailMarkdown: buildDateDetailMarkdown(headline, target, today),
        actions: [
          {
            title: "Copy Countdown Summary",
            shortcut: "↵",
            onAction: { type: "copy", text: `${headline} (${formatReadableDate(target)})` },
          },
          {
            title: "Pin as Personal Countdown",
            shortcut: "Ctrl+S",
            onAction: {
              type: "callback",
              handlerId: `add:${targetRaw}|${iso}`,
            },
          },
          {
            title: "Copy ISO Date",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: iso },
          },
        ],
      };
    }
  }

  // 5. Direct date inspection: "2026-12-25" or "Dec 25 2026"
  const direct = parseFlexibleDate(trimmed, true);
  if (direct) {
    const iso = toIsoDate(direct);
    const delta = diffCalendarDays(today, direct);
    const isoWeek = getIsoWeekNumber(direct);
    return {
      id: "calc-direct",
      title: formatReadableDate(direct),
      subtitle: `${describeDayDelta(delta)} · Week ${isoWeek.week} · Day ${getDayOfYear(direct)}`,
      accessories: [iso],
      detailMarkdown: buildDateDetailMarkdown(formatReadableDate(direct), direct, today),
      actions: [
        {
          title: "Copy Readable Date",
          shortcut: "↵",
          onAction: { type: "copy", text: formatReadableDate(direct) },
        },
        {
          title: "Copy ISO Date",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: iso },
        },
        {
          title: "Pin as Countdown",
          shortcut: "Ctrl+S",
          onAction: {
            type: "callback",
            handlerId: `add:${formatReadableDate(direct)}|${iso}`,
          },
        },
      ],
    };
  }

  return null;
}

function buildListView(countdowns: CountdownEntry[], query: string): ViewResult {
  const today = getTodayLocal();
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const items: ListItem[] = [];

  const evalItem = evaluateQuery(trimmed, today);
  if (evalItem) {
    items.push(evalItem);
  }

  // Today's overview when query is empty
  if (trimmed.length === 0) {
    const todayIso = toIsoDate(today);
    const todayWeek = getIsoWeekNumber(today);
    const todayDoy = getDayOfYear(today);
    const daysInYear = isLeapYear(today.getFullYear()) ? 366 : 365;
    const pctYear = Math.round((todayDoy / daysInYear) * 100);

    items.push({
      id: "today-card",
      title: `Today: ${formatReadableDate(today)}`,
      subtitle: `ISO Week ${todayWeek.week} · Day ${todayDoy}/${daysInYear} (${pctYear}% of ${today.getFullYear()})`,
      accessories: [todayIso, `W${todayWeek.week}`],
      detailMarkdown: [
        `# ${formatReadableDate(today)}`,
        "",
        `- **ISO Date:** \`${todayIso}\``,
        `- **Weekday:** ${WEEKDAYS[today.getDay()]}`,
        `- **ISO Week Number:** Week ${todayWeek.week} (${todayWeek.weekYear})`,
        `- **Day of Year:** ${todayDoy} / ${daysInYear} (${daysInYear - todayDoy} days remaining)`,
        `- **Month:** ${MONTHS_FULL[today.getMonth()]}`,
        "",
        "### Natural Date Math Examples",
        "",
        "- `date 45 days from now`",
        "- `date 3 weeks ago`",
        "- `date days until Dec 25`",
        "- `date days until 2027-01-01`",
        "- `date between 2026-01-01 and 2026-12-31`",
        "- `date add Birthday | 2026-12-20`",
      ].join("\n"),
      actions: [
        {
          title: "Copy ISO Date",
          shortcut: "↵",
          onAction: { type: "copy", text: todayIso },
        },
        {
          title: "Copy Full Date",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: formatReadableDate(today) },
        },
      ],
    });
  }

  // Pinned countdowns sorted by closest upcoming first
  const enriched = countdowns
    .map((cd) => {
      const dt = parseFlexibleDate(cd.isoDate, false);
      if (!dt) return null;
      return { cd, dt, delta: diffCalendarDays(today, dt) };
    })
    .filter((x): x is { cd: CountdownEntry; dt: Date; delta: number } => x !== null)
    .sort((a, b) => {
      const aPast = a.delta < 0 ? 1 : 0;
      const bPast = b.delta < 0 ? 1 : 0;
      if (aPast !== bPast) return aPast - bPast;
      return Math.abs(a.delta) - Math.abs(b.delta);
    });

  const matchingCountdowns =
    lower.length === 0 || evalItem !== null
      ? enriched
      : enriched.filter(
          (x) =>
            x.cd.title.toLowerCase().includes(lower) ||
            x.cd.isoDate.includes(lower)
        );

  for (const { cd, dt, delta } of matchingCountdowns) {
    const badge =
      delta === 0 ? "Today!" : delta > 0 ? `${delta}d left` : `${Math.abs(delta)}d ago`;
    const summary = `${cd.title}: ${describeDayDelta(delta)} (${formatReadableDate(dt)})`;

    items.push({
      id: cd.id,
      title: `${cd.title}`,
      subtitle: `${describeDayDelta(delta)} · ${formatReadableDate(dt)}`,
      accessories: [badge, cd.isoDate],
      detailMarkdown: buildDateDetailMarkdown(cd.title, dt, today),
      actions: [
        {
          title: "Copy Countdown",
          shortcut: "↵",
          onAction: { type: "copy", text: summary },
        },
        {
          title: "Copy ISO Date",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: cd.isoDate },
        },
        {
          title: "Delete Countdown",
          shortcut: "Ctrl+D",
          onAction: {
            type: "callback",
            handlerId: `delete:${cd.id}`,
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "e.g. '45 days from now', 'days until Dec 25', 'add Birthday | 2026-12-20'",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const countdowns = await loadCountdowns();
  return buildListView(countdowns, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const countdowns = await loadCountdowns();

  if (handlerId.startsWith("add:")) {
    const payload = handlerId.slice(4);
    const sep = payload.indexOf("|");
    if (sep < 0) {
      host.toast("Invalid countdown format", "failure");
      return buildListView(countdowns, context.query);
    }
    const title = payload.slice(0, sep).trim();
    const isoDate = payload.slice(sep + 1).trim();
    if (!title || !parseFlexibleDate(isoDate, false)) {
      host.toast("Invalid title or date", "failure");
      return buildListView(countdowns, context.query);
    }
    const entry: CountdownEntry = {
      id: makeCountdownId(),
      title,
      isoDate,
    };
    const updated = [entry, ...countdowns];
    await saveCountdowns(updated);
    host.toast(`Pinned "${title}" (${isoDate})`, "success");
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("delete:")) {
    const targetId = handlerId.slice(7);
    const updated = countdowns.filter((c) => c.id !== targetId);
    await saveCountdowns(updated);
    host.toast("Countdown removed", "success");
    return buildListView(updated, context.query);
  }

  return buildListView(countdowns, context.query);
}
