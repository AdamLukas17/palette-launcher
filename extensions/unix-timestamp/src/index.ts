import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function pad3(n: number): string {
  return String(n).padStart(3, "0");
}

function formatUtcHuman(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())} UTC`;
}

function formatLocalHuman(d: Date): string {
  const offsetMin = -d.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const tzLabel = `UTC${sign}${pad2(Math.floor(abs / 60))}:${pad2(abs % 60)}`;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())} (${tzLabel})`;
}

function formatRelative(targetMs: number, nowMs: number): string {
  const diffSec = Math.round((targetMs - nowMs) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 5) return "just now";

  const formatUnit = (val: number, unit: string) =>
    `${val} ${unit}${val === 1 ? "" : "s"}`;

  let phrase: string;
  if (abs < 60) {
    phrase = formatUnit(abs, "second");
  } else if (abs < 3600) {
    phrase = formatUnit(Math.floor(abs / 60), "minute");
  } else if (abs < 86400) {
    const hrs = Math.floor(abs / 3600);
    const remMin = Math.floor((abs % 3600) / 60);
    phrase = remMin > 0 && hrs < 12 ? `${formatUnit(hrs, "hour")} ${formatUnit(remMin, "minute")}` : formatUnit(hrs, "hour");
  } else if (abs < 86400 * 30) {
    phrase = formatUnit(Math.floor(abs / 86400), "day");
  } else if (abs < 86400 * 365) {
    phrase = formatUnit(Math.floor(abs / (86400 * 30)), "month");
  } else {
    const yrs = (abs / (86400 * 365.25)).toFixed(1).replace(/\.0$/, "");
    phrase = `${yrs} ${yrs === "1" ? "year" : "years"}`;
  }

  return diffSec < 0 ? `${phrase} ago` : `in ${phrase}`;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function dayOfYearUtc(d: Date): number {
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const cur = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.floor((cur - start) / 86_400_000) + 1;
}

interface ParsedDateResult {
  date: Date;
  interpretation: string;
}

function parseTimestampQuery(raw: string, nowMs: number): ParsedDateResult | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === "now") {
    return { date: new Date(nowMs), interpretation: "Current time" };
  }

  // Relative offset shorthand: +1d, -3h, +30m, -2w, +45s
  const relMatch = trimmed.match(/^([+-])\s*(\d+(?:\.\d+)?)\s*(s|sec|m|min|h|hr|d|day|w|wk)s?$/i);
  if (relMatch) {
    const sign = relMatch[1] === "+" ? 1 : -1;
    const val = parseFloat(relMatch[2]);
    const unit = relMatch[3].toLowerCase();
    let multMs = 1000;
    if (unit.startsWith("m")) multMs = 60_000;
    else if (unit.startsWith("h")) multMs = 3_600_000;
    else if (unit.startsWith("d")) multMs = 86_400_000;
    else if (unit.startsWith("w")) multMs = 604_800_000;
    const targetMs = Math.round(nowMs + sign * val * multMs);
    return { date: new Date(targetMs), interpretation: `Relative offset (${trimmed})` };
  }

  // Numeric Unix epoch (seconds, ms, us, ns)
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return null;
    const absIntDigits = String(Math.floor(Math.abs(num))).length;
    if (trimmed.includes(".")) {
      const ms = Math.round(num * 1000);
      const d = new Date(ms);
      return Number.isNaN(d.getTime()) ? null : { date: d, interpretation: "Unix epoch (fractional seconds)" };
    }
    if (absIntDigits <= 10) {
      const d = new Date(num * 1000);
      return Number.isNaN(d.getTime()) ? null : { date: d, interpretation: "Unix epoch (seconds)" };
    }
    if (absIntDigits <= 13) {
      const d = new Date(num);
      return Number.isNaN(d.getTime()) ? null : { date: d, interpretation: "Unix epoch (milliseconds)" };
    }
    if (absIntDigits <= 16) {
      const d = new Date(Math.floor(num / 1000));
      return Number.isNaN(d.getTime()) ? null : { date: d, interpretation: "Unix epoch (microseconds)" };
    }
    if (absIntDigits <= 19) {
      const d = new Date(Math.floor(num / 1_000_000));
      return Number.isNaN(d.getTime()) ? null : { date: d, interpretation: "Unix epoch (nanoseconds)" };
    }
    return null;
  }

  // Date-only YYYY-MM-DD (or YYYY/MM/DD)
  const dateOnly = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (dateOnly) {
    const y = Number(dateOnly[1]);
    const m = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (m >= 1 && m <= 12 && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(y, m - 1, day, 0, 0, 0));
      if (!Number.isNaN(d.getTime()) && d.getUTCMonth() === m - 1 && d.getUTCDate() === day) {
        return { date: d, interpretation: "Date string (UTC midnight)" };
      }
    }
  }

  // Date + time without timezone: YYYY-MM-DD HH:MM(:SS)
  const dateTime = trimmed.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,3}))?$/
  );
  if (dateTime) {
    const y = Number(dateTime[1]);
    const m = Number(dateTime[2]);
    const day = Number(dateTime[3]);
    const h = Number(dateTime[4]);
    const min = Number(dateTime[5]);
    const sec = dateTime[6] ? Number(dateTime[6]) : 0;
    const ms = dateTime[7] ? Number(dateTime[7].padEnd(3, "0")) : 0;
    if (m >= 1 && m <= 12 && day >= 1 && day <= 31 && h <= 23 && min <= 59 && sec <= 59) {
      const d = new Date(Date.UTC(y, m - 1, day, h, min, sec, ms));
      if (!Number.isNaN(d.getTime())) {
        return { date: d, interpretation: "Date/time string (interpreted as UTC)" };
      }
    }
  }

  // Standard ISO-8601 or JS Date.parse fallback
  const parsedMs = Date.parse(trimmed);
  if (!Number.isNaN(parsedMs)) {
    return { date: new Date(parsedMs), interpretation: "Parsed date string" };
  }

  return null;
}

function buildSummaryMarkdown(d: Date, nowMs: number, interpretation: string): string {
  const ms = d.getTime();
  const sec = Math.floor(ms / 1000);
  const iso = d.toISOString();
  const utc = formatUtcHuman(d);
  const local = formatLocalHuman(d);
  const relative = formatRelative(ms, nowMs);
  const weekday = WEEKDAYS[d.getUTCDay()];
  const doy = dayOfYearUtc(d);

  return [
    `# ${iso}`,
    "",
    `- **Input Type:** ${interpretation}`,
    `- **Unix Seconds:** \`${sec}\``,
    `- **Unix Milliseconds:** \`${ms}\``,
    `- **UTC:** \`${utc}\``,
    `- **Local:** \`${local}\``,
    `- **Relative:** ${relative}`,
    `- **Calendar (UTC):** ${weekday}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()} · Day ${doy}/${isLeapYear(d.getUTCFullYear()) ? 366 : 365}`,
  ].join("\n");
}

function buildConvertedItems(d: Date, nowMs: number, interpretation: string): ListItem[] {
  const ms = d.getTime();
  const sec = Math.floor(ms / 1000);
  const iso = d.toISOString();
  const utc = formatUtcHuman(d);
  const local = formatLocalHuman(d);
  const relative = formatRelative(ms, nowMs);
  const rfc2822 = d.toUTCString();
  const md = buildSummaryMarkdown(d, nowMs, interpretation);

  return [
    {
      id: "ts-epoch-sec",
      title: `${sec}`,
      subtitle: `Unix Timestamp (Seconds) · ${relative}`,
      accessories: ["Seconds", "↵"],
      detailMarkdown: md,
      actions: [
        { title: "Copy Epoch Seconds", shortcut: "↵", onAction: { type: "copy", text: String(sec) } },
        { title: "Copy Epoch Milliseconds", shortcut: "Ctrl+M", onAction: { type: "copy", text: String(ms) } },
        { title: "Copy ISO-8601", shortcut: "Ctrl+I", onAction: { type: "copy", text: iso } },
      ],
    },
    {
      id: "ts-epoch-ms",
      title: `${ms}`,
      subtitle: `Unix Timestamp (Milliseconds) · .${pad3(d.getUTCMilliseconds())}ms`,
      accessories: ["Milliseconds"],
      detailMarkdown: md,
      actions: [
        { title: "Copy Epoch Milliseconds", shortcut: "↵", onAction: { type: "copy", text: String(ms) } },
        { title: "Copy Epoch Seconds", shortcut: "Ctrl+S", onAction: { type: "copy", text: String(sec) } },
      ],
    },
    {
      id: "ts-iso",
      title: iso,
      subtitle: `ISO-8601 UTC · ${relative}`,
      accessories: ["ISO-8601"],
      detailMarkdown: md,
      actions: [
        { title: "Copy ISO-8601", shortcut: "↵", onAction: { type: "copy", text: iso } },
        { title: "Copy RFC-2822", shortcut: "Ctrl+R", onAction: { type: "copy", text: rfc2822 } },
      ],
    },
    {
      id: "ts-utc-human",
      title: utc,
      subtitle: `Local: ${local}`,
      accessories: ["UTC & Local"],
      detailMarkdown: md,
      actions: [
        { title: "Copy UTC String", shortcut: "↵", onAction: { type: "copy", text: utc } },
        { title: "Copy Local String", shortcut: "Ctrl+L", onAction: { type: "copy", text: local } },
      ],
    },
    {
      id: "ts-relative",
      title: `Relative: ${relative}`,
      subtitle: `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()} (UTC) · Day ${dayOfYearUtc(d)}`,
      accessories: ["Calendar"],
      detailMarkdown: md,
      actions: [
        { title: "Copy Relative Time", shortcut: "↵", onAction: { type: "copy", text: relative } },
        { title: "Copy RFC-2822", shortcut: "Ctrl+R", onAction: { type: "copy", text: rfc2822 } },
      ],
    },
  ];
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const nowMs = Date.now();
  const trimmed = context.query.trim();
  const parsed = parseTimestampQuery(trimmed, nowMs);

  if (!parsed) {
    return {
      type: "list",
      placeholder: "Enter Unix epoch (sec/ms), ISO date (2026-12-25), or offset (+7d)...",
      items: [
        {
          id: "ts-invalid",
          title: `Could not parse "${trimmed}" as a timestamp or date`,
          subtitle: "Try a 10-digit/13-digit epoch, ISO date like '2026-12-25', or '+24h'",
          accessories: ["Invalid"],
          detailMarkdown: [
            "# Supported Formats",
            "",
            "- **Unix Seconds:** `1700000000`",
            "- **Unix Milliseconds:** `1700000000000`",
            "- **ISO Date:** `2026-12-25` or `2026-12-25T15:30:00Z`",
            "- **Date & Time:** `2026-12-25 14:30:00`",
            "- **Relative Offset:** `+1d`, `-2h`, `+30m`, `+2w`",
          ].join("\n"),
          actions: [
            {
              title: "Copy Current Epoch Seconds",
              shortcut: "↵",
              onAction: { type: "copy", text: String(Math.floor(nowMs / 1000)) },
            },
          ],
        },
      ],
    };
  }

  const items = buildConvertedItems(parsed.date, nowMs, parsed.interpretation);

  // When query is empty, also append quick reference epoch landmarks
  if (trimmed.length === 0) {
    const nowDate = new Date(nowMs);
    const startOfDayUtc = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate());
    const plus24h = nowMs + 86_400_000;
    const plus7d = nowMs + 7 * 86_400_000;

    items.push({
      id: "ts-landmarks",
      title: `Quick Landmarks — Start of Today UTC: ${Math.floor(startOfDayUtc / 1000)}`,
      subtitle: `+24h: ${Math.floor(plus24h / 1000)} · +7d: ${Math.floor(plus7d / 1000)}`,
      accessories: ["Shortcuts"],
      detailMarkdown: [
        "# Useful Epoch Landmarks",
        "",
        `| Landmark | Epoch Seconds | ISO-8601 UTC |`,
        `| :--- | :--- | :--- |`,
        `| Start of Today (UTC) | \`${Math.floor(startOfDayUtc / 1000)}\` | \`${new Date(startOfDayUtc).toISOString()}\` |`,
        `| +24 Hours | \`${Math.floor(plus24h / 1000)}\` | \`${new Date(plus24h).toISOString()}\` |`,
        `| +7 Days | \`${Math.floor(plus7d / 1000)}\` | \`${new Date(plus7d).toISOString()}\` |`,
      ].join("\n"),
      actions: [
        {
          title: "Copy Start of Today (UTC sec)",
          shortcut: "↵",
          onAction: { type: "copy", text: String(Math.floor(startOfDayUtc / 1000)) },
        },
        {
          title: "Copy +24h Epoch Seconds",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: String(Math.floor(plus24h / 1000)) },
        },
        {
          title: "Copy +7d Epoch Seconds",
          shortcut: "Ctrl+7",
          onAction: { type: "copy", text: String(Math.floor(plus7d / 1000)) },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Current epoch — or type a timestamp (1700000000), date (2026-12-25), or +7d...",
    items,
  };
}
