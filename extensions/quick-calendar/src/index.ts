import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface ParsedEvent {
  title: string;
  beginTime: number;
  endTime: number;
  durationMinutes: number;
  dayLabel: string;
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTH_MAP: Record<string, number> = {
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

const MONTH_SHORT = [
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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseClockTime(
  hourRaw: number,
  minuteRaw: number,
  ampm?: string
): { hour: number; minute: number } | null {
  if (minuteRaw < 0 || minuteRaw > 59) return null;
  let hour = hourRaw;
  if (ampm) {
    const meridiem = ampm.toLowerCase();
    if (hour < 1 || hour > 12) return null;
    if (meridiem === "am") {
      hour = hour === 12 ? 0 : hour;
    } else if (meridiem === "pm") {
      hour = hour === 12 ? 12 : hour + 12;
    }
  } else {
    if (hour < 0 || hour > 23) return null;
  }
  return { hour, minute: minuteRaw };
}

function formatHumanTime(date: Date): string {
  const h24 = date.getHours();
  const mins = pad2(date.getMinutes());
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins} ${suffix}`;
}

function formatHumanDate(date: Date, now: Date): string {
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime();
  const diffDays = Math.round((startOfTarget - startOfToday) / 86400000);
  const datePart = `${WEEKDAY_NAMES[date.getDay()]}, ${
    MONTH_SHORT[date.getMonth()]
  } ${date.getDate()}`;
  if (diffDays === 0) return `Today (${datePart})`;
  if (diffDays === 1) return `Tomorrow (${datePart})`;
  return datePart;
}

function formatGoogleCalendarUtc(ms: number): string {
  const d = new Date(ms);
  return (
    String(d.getUTCFullYear()) +
    pad2(d.getUTCMonth() + 1) +
    pad2(d.getUTCDate()) +
    "T" +
    pad2(d.getUTCHours()) +
    pad2(d.getUTCMinutes()) +
    pad2(d.getUTCSeconds()) +
    "Z"
  );
}

function buildGoogleCalendarTemplateUrl(ev: ParsedEvent): string {
  const dates = `${formatGoogleCalendarUtc(ev.beginTime)}/${formatGoogleCalendarUtc(ev.endTime)}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    ev.title
  )}&dates=${encodeURIComponent(dates)}`;
}

function parseNaturalEvent(query: string, now: Date): ParsedEvent {
  let working = ` ${query.trim()} `;

  let targetYear = now.getFullYear();
  let targetMonth = now.getMonth();
  let targetDate = now.getDate();
  let hasExplicitDay = false;

  // 1. Explicit ISO date YYYY-MM-DD
  const isoMatch = working.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      targetYear = y;
      targetMonth = m;
      targetDate = d;
      hasExplicitDay = true;
      working = working.replace(isoMatch[0], " ");
    }
  }

  // 2. Month name + day (e.g., "Dec 15", "January 3rd")
  if (!hasExplicitDay) {
    const monthRegex =
      /\b(?:on\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i;
    const monthMatch = working.match(monthRegex);
    if (monthMatch) {
      const m = MONTH_MAP[monthMatch[1].toLowerCase()];
      const d = Number(monthMatch[2]);
      if (m !== undefined && d >= 1 && d <= 31) {
        const candidate = new Date(now.getFullYear(), m, d);
        const startToday = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate()
        );
        targetYear =
          candidate.getTime() < startToday.getTime()
            ? now.getFullYear() + 1
            : now.getFullYear();
        targetMonth = m;
        targetDate = d;
        hasExplicitDay = true;
        working = working.replace(monthMatch[0], " ");
      }
    }
  }

  // 3. Relative day keywords: today, tomorrow, day after tomorrow
  if (!hasExplicitDay) {
    const dayAfterMatch = working.match(/\bday\s+after\s+tomorrow\b/i);
    if (dayAfterMatch) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
      targetYear = d.getFullYear();
      targetMonth = d.getMonth();
      targetDate = d.getDate();
      hasExplicitDay = true;
      working = working.replace(dayAfterMatch[0], " ");
    }
  }

  if (!hasExplicitDay) {
    const tmrwMatch = working.match(/\b(tomorrow|tmrw|tmr|tom)\b/i);
    if (tmrwMatch) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      targetYear = d.getFullYear();
      targetMonth = d.getMonth();
      targetDate = d.getDate();
      hasExplicitDay = true;
      working = working.replace(tmrwMatch[0], " ");
    }
  }

  if (!hasExplicitDay) {
    const todayMatch = working.match(/\btoday\b/i);
    if (todayMatch) {
      hasExplicitDay = true;
      working = working.replace(todayMatch[0], " ");
    }
  }

  // 4. Weekday names (e.g., "Friday", "next Monday", "on Wed")
  if (!hasExplicitDay) {
    const wdRegex =
      /\b(?:(next|this|on)\s+)?(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)\b/i;
    const wdMatch = working.match(wdRegex);
    if (wdMatch) {
      const qualifier = (wdMatch[1] ?? "").toLowerCase();
      const targetWd = WEEKDAYS[wdMatch[2].toLowerCase()];
      let delta = (targetWd - now.getDay() + 7) % 7;
      if (delta === 0) {
        delta = 7;
      } else if (qualifier === "next" && delta < 7) {
        delta += 7;
      }
      const d = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + delta
      );
      targetYear = d.getFullYear();
      targetMonth = d.getMonth();
      targetDate = d.getDate();
      hasExplicitDay = true;
      working = working.replace(wdMatch[0], " ");
    }
  }

  // 5. Duration (e.g., "for 30m", "90min", "1.5h", "2 hours")
  let durationMinutes = 60;
  let hasExplicitDuration = false;
  const durationRegex =
    /\b(?:for\s+)?(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/i;
  const durMatch = working.match(durationRegex);
  if (durMatch) {
    const num = Number(durMatch[1]);
    const unit = durMatch[2].toLowerCase();
    if (!Number.isNaN(num) && num > 0) {
      durationMinutes = unit.startsWith("h")
        ? Math.round(num * 60)
        : Math.round(num);
      hasExplicitDuration = true;
      working = working.replace(durMatch[0], " ");
    }
  }

  // 6. Time range (e.g., "2pm-3:30pm" or "14:00 to 15:30")
  let startHour: number | null = null;
  let startMinute = 0;
  let endHour: number | null = null;
  let endMinute = 0;

  const rangeRegex =
    /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;
  const rangeMatch = working.match(rangeRegex);
  if (rangeMatch && (rangeMatch[2] || rangeMatch[3] || rangeMatch[5] || rangeMatch[6])) {
    const inferredStartAmPm = rangeMatch[3] || rangeMatch[6];
    const startParsed = parseClockTime(
      Number(rangeMatch[1]),
      rangeMatch[2] ? Number(rangeMatch[2]) : 0,
      inferredStartAmPm
    );
    const endParsed = parseClockTime(
      Number(rangeMatch[4]),
      rangeMatch[5] ? Number(rangeMatch[5]) : 0,
      rangeMatch[6] || rangeMatch[3]
    );
    if (startParsed && endParsed) {
      startHour = startParsed.hour;
      startMinute = startParsed.minute;
      endHour = endParsed.hour;
      endMinute = endParsed.minute;
      working = working.replace(rangeMatch[0], " ");
    }
  }

  // 7. Single time: "noon", "midnight", "2pm", "12:30pm", "14:30"
  if (startHour === null) {
    const noonMatch = working.match(/\b(?:at\s+)?(noon|midnight)\b/i);
    if (noonMatch) {
      startHour = noonMatch[1].toLowerCase() === "noon" ? 12 : 0;
      startMinute = 0;
      working = working.replace(noonMatch[0], " ");
    }
  }

  if (startHour === null) {
    const ampmRegex = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i;
    const ampmMatch = working.match(ampmRegex);
    if (ampmMatch) {
      const parsed = parseClockTime(
        Number(ampmMatch[1]),
        ampmMatch[2] ? Number(ampmMatch[2]) : 0,
        ampmMatch[3]
      );
      if (parsed) {
        startHour = parsed.hour;
        startMinute = parsed.minute;
        working = working.replace(ampmMatch[0], " ");
      }
    }
  }

  if (startHour === null) {
    const h24Regex = /\b(?:at\s+)?(\d{1,2}):(\d{2})\b/i;
    const h24Match = working.match(h24Regex);
    if (h24Match) {
      const parsed = parseClockTime(
        Number(h24Match[1]),
        Number(h24Match[2]),
        undefined
      );
      if (parsed) {
        startHour = parsed.hour;
        startMinute = parsed.minute;
        working = working.replace(h24Match[0], " ");
      }
    }
  }

  // Default start time if omitted
  let beginDate: Date;
  if (startHour === null) {
    if (hasExplicitDay) {
      beginDate = new Date(targetYear, targetMonth, targetDate, 9, 0, 0, 0);
    } else {
      beginDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        now.getHours() + 1,
        0,
        0,
        0
      );
    }
  } else {
    beginDate = new Date(
      targetYear,
      targetMonth,
      targetDate,
      startHour,
      startMinute,
      0,
      0
    );
    // If no explicit day was specified and time already passed today, schedule tomorrow
    if (!hasExplicitDay && beginDate.getTime() <= now.getTime()) {
      beginDate = new Date(
        targetYear,
        targetMonth,
        targetDate + 1,
        startHour,
        startMinute,
        0,
        0
      );
    }
  }

  let endDate: Date;
  if (endHour !== null && !hasExplicitDuration) {
    endDate = new Date(
      beginDate.getFullYear(),
      beginDate.getMonth(),
      beginDate.getDate(),
      endHour,
      endMinute,
      0,
      0
    );
    if (endDate.getTime() <= beginDate.getTime()) {
      endDate = new Date(endDate.getTime() + 12 * 3600000);
      if (endDate.getTime() <= beginDate.getTime()) {
        endDate = new Date(beginDate.getTime() + 60 * 60000);
      }
    }
    durationMinutes = Math.max(
      15,
      Math.round((endDate.getTime() - beginDate.getTime()) / 60000)
    );
  } else {
    endDate = new Date(beginDate.getTime() + durationMinutes * 60000);
  }

  // Clean remaining title tokens
  const cleanTitle = working
    .replace(/\b(at|on|from)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  return {
    title: cleanTitle || "New Event",
    beginTime: beginDate.getTime(),
    endTime: endDate.getTime(),
    durationMinutes,
    dayLabel: formatHumanDate(beginDate, now),
  };
}

function buildEventMarkdown(ev: ParsedEvent): string {
  const start = new Date(ev.beginTime);
  const end = new Date(ev.endTime);
  return [
    `# ${ev.title}`,
    "",
    "| Field | Value |",
    "| :--- | :--- |",
    `| **Date** | ${ev.dayLabel} |`,
    `| **Time** | ${formatHumanTime(start)} – ${formatHumanTime(end)} |`,
    `| **Duration** | ${ev.durationMinutes} min |`,
    `| **Intent** | \`android.intent.action.INSERT\` |`,
    `| **URI** | \`content://com.android.calendar/events\` |`,
    "",
    "- Press **Enter** to open Android Calendar prefilled with this event.",
    "- Press **Ctrl+G** to open prefilled in **Google Calendar Web**.",
  ].join("\n");
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const trimmed = context.query.trim();
  const now = new Date();
  const items: ListItem[] = [];

  if (trimmed.length > 0) {
    const parsed = parseNaturalEvent(trimmed, now);
    const startStr = formatHumanTime(new Date(parsed.beginTime));
    const endStr = formatHumanTime(new Date(parsed.endTime));
    const webTemplateUrl = buildGoogleCalendarTemplateUrl(parsed);
    const summaryText = `${parsed.title} — ${parsed.dayLabel}, ${startStr}–${endStr}`;

    items.push({
      id: "cal-create-native",
      title: `Create Event: "${parsed.title}"`,
      subtitle: `${parsed.dayLabel} · ${startStr} – ${endStr} (${parsed.durationMinutes}m)`,
      accessories: ["Calendar App", "↵"],
      detailMarkdown: buildEventMarkdown(parsed),
      actions: [
        {
          title: "Create in Calendar App",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.intent.action.INSERT",
            data: "content://com.android.calendar/events",
            extras: {
              title: parsed.title,
              beginTime: parsed.beginTime,
              endTime: parsed.endTime,
            },
          },
        },
        {
          title: "Create in Google Calendar Web",
          shortcut: "Ctrl+G",
          onAction: {
            type: "openUrl",
            url: webTemplateUrl,
          },
        },
        {
          title: "Copy Event Summary",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: summaryText,
          },
        },
      ],
    });
  } else {
    const nextHour = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      now.getHours() + 1,
      0,
      0,
      0
    );
    const nextHourEnd = new Date(nextHour.getTime() + 30 * 60000);

    items.push({
      id: "cal-quick-next-hour",
      title: "Quick 30m Event (Next Hour)",
      subtitle: `Today · ${formatHumanTime(nextHour)} – ${formatHumanTime(
        nextHourEnd
      )} — or type e.g. "cal Dentist tomorrow 2pm"`,
      accessories: ["Quick Add", "↵"],
      detailMarkdown: [
        "# Quick Calendar",
        "",
        "Type natural language after `cal ` to parse an event automatically:",
        "",
        "- `cal Dentist tomorrow 2pm`",
        "- `cal Team Sync 3pm`",
        "- `cal Lunch Friday 12:30pm`",
        "- `cal Sprint Review next monday 10am 90m`",
        "- `cal Dinner 6pm-8pm`",
        "",
        "Press **Enter** now to create a 30-minute event starting at the next hour.",
      ].join("\n"),
      actions: [
        {
          title: "Create 30m Event in Calendar App",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.intent.action.INSERT",
            data: "content://com.android.calendar/events",
            extras: {
              title: "Quick Meeting",
              beginTime: nextHour.getTime(),
              endTime: nextHourEnd.getTime(),
            },
          },
        },
      ],
    });
  }

  items.push(
    {
      id: "cal-open-google",
      title: "Open Google Calendar",
      subtitle: "calendar.google.com — View your schedule and upcoming events",
      accessories: ["Web", "↵"],
      detailMarkdown: [
        "# Open Google Calendar",
        "",
        "Opens your full schedule at `https://calendar.google.com`.",
      ].join("\n"),
      actions: [
        {
          title: "Open Google Calendar",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://calendar.google.com",
          },
        },
        {
          title: "Copy Calendar URL",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: "https://calendar.google.com",
          },
        },
      ],
    },
    {
      id: "cal-create-web",
      title: "Create Event in Web Calendar",
      subtitle: "cal.new — Open a blank Google Calendar event composer",
      accessories: ["cal.new", "↵"],
      detailMarkdown: [
        "# Create Event in Web Calendar",
        "",
        "Opens `https://cal.new` to compose a new Google Calendar invite in your browser.",
      ].join("\n"),
      actions: [
        {
          title: "Open cal.new",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://cal.new",
          },
        },
        {
          title: "Copy cal.new URL",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: "https://cal.new",
          },
        },
      ],
    }
  );

  return {
    type: "list",
    placeholder: "e.g. Dentist tomorrow 2pm, Team Sync 3pm, Lunch Friday 12:30pm...",
    items,
  };
}
