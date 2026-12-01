import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface TimerPreset {
  id: string;
  label: string;
  seconds: number;
  category: string;
  description: string;
  custom?: boolean;
}

const SAVED_KEY = "pomodoro_custom_timers_v1";

const BUILTIN_PRESETS: TimerPreset[] = [
  {
    id: "preset-pomodoro",
    label: "Pomodoro Focus",
    seconds: 25 * 60,
    category: "Focus",
    description: "Classic 25-minute deep concentration interval",
  },
  {
    id: "preset-short-break",
    label: "Short Break",
    seconds: 5 * 60,
    category: "Break",
    description: "Quick 5-minute recharge between Pomodoro sprints",
  },
  {
    id: "preset-long-break",
    label: "Long Break",
    seconds: 15 * 60,
    category: "Break",
    description: "15-minute recovery after 4 focus intervals",
  },
  {
    id: "preset-deep-work",
    label: "Deep Work",
    seconds: 50 * 60,
    category: "Focus",
    description: "Extended 50-minute uninterrupted flow block",
  },
  {
    id: "preset-sprint",
    label: "Quick Sprint",
    seconds: 10 * 60,
    category: "Focus",
    description: "10-minute micro-session to beat procrastination",
  },
  {
    id: "preset-stretch",
    label: "Stretch & Hydrate",
    seconds: 2 * 60,
    category: "Wellness",
    description: "2-minute posture reset and water break",
  },
];

async function loadSavedTimers(): Promise<TimerPreset[]> {
  const raw = await host.storage.get(SAVED_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is TimerPreset =>
        typeof t === "object" &&
        t !== null &&
        typeof t.id === "string" &&
        typeof t.label === "string" &&
        typeof t.seconds === "number" &&
        t.seconds > 0
    );
  } catch {
    return [];
  }
}

async function saveCustomTimers(timers: TimerPreset[]): Promise<void> {
  await host.storage.set(SAVED_KEY, JSON.stringify(timers));
}

function formatDurationHuman(totalSec: number): string {
  const s = Math.max(1, Math.round(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const parts: string[] = [];
  if (hrs > 0) parts.push(`${hrs}h`);
  if (mins > 0) parts.push(`${mins}m`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
  return parts.join(" ");
}

function formatClockDuration(totalSec: number): string {
  const s = Math.max(1, Math.round(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function formatFinishTime(seconds: number): string {
  const end = new Date(Date.now() + seconds * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const h24 = end.getHours();
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad(end.getMinutes())}:${pad(end.getSeconds())} ${ampm}`;
}

interface ParsedTimer {
  seconds: number;
  label: string;
}

function parseNaturalTimer(query: string): ParsedTimer | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const durationRegex =
    /(\d+(?:\.\d+)?)\s*(hours?|hrs?|hr|h|minutes?|mins?|min|m|seconds?|secs?|sec|s)\b/gi;

  let totalSeconds = 0;
  let matchedAny = false;
  const labelParts: string[] = [];
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = durationRegex.exec(trimmed)) !== null) {
    matchedAny = true;
    const before = trimmed.slice(lastIndex, match.index).trim();
    if (before) labelParts.push(before);
    lastIndex = match.index + match[0].length;

    const value = parseFloat(match[1]);
    const unit = match[2].toLowerCase();
    if (unit.startsWith("h")) {
      totalSeconds += value * 3600;
    } else if (unit.startsWith("m")) {
      totalSeconds += value * 60;
    } else {
      totalSeconds += value;
    }
  }

  if (matchedAny) {
    const tail = trimmed.slice(lastIndex).trim();
    if (tail) labelParts.push(tail);
    const rounded = Math.round(totalSeconds);
    if (rounded <= 0 || rounded > 86400 * 7) return null;
    const rawLabel = labelParts
      .join(" ")
      .replace(/^(for|to|-|:)\s+/i, "")
      .trim();
    return {
      seconds: rounded,
      label: rawLabel || `${formatDurationHuman(rounded)} Timer`,
    };
  }

  // Support bare number like "10 tea" or "25" -> default minutes
  const bareMatch = trimmed.match(/^(\d+(?:\.\d+)?)(?:\s+(.+))?$/);
  if (bareMatch) {
    const mins = parseFloat(bareMatch[1]);
    const seconds = Math.round(mins * 60);
    if (seconds > 0 && seconds <= 86400) {
      const label = bareMatch[2]?.trim() || `${formatDurationHuman(seconds)} Timer`;
      return { seconds, label };
    }
  }

  return null;
}

function makeSetTimerAction(
  seconds: number,
  label: string,
  skipUi: boolean,
  title: string,
  shortcut?: string
): Action {
  return {
    title,
    shortcut,
    onAction: {
      type: "intent",
      action: "android.intent.action.SET_TIMER",
      extras: {
        "android.intent.extra.alarm.LENGTH": seconds,
        "android.intent.extra.alarm.MESSAGE": label,
        "android.intent.extra.alarm.SKIP_UI": skipUi,
      },
    },
  };
}

function buildTimerDetail(label: string, seconds: number, description: string): string {
  return [
    `# ⏱ ${label}`,
    "",
    `## ${formatClockDuration(seconds)}  (${formatDurationHuman(seconds)})`,
    "",
    `- **Duration:** ${seconds} seconds`,
    `- **Finishes Around:** ${formatFinishTime(seconds)}`,
    `- **Notes:** ${description}`,
    "",
    "---",
    "",
    "Launches Android's native `SET_TIMER` Clock intent.",
  ].join("\n");
}

function buildListView(savedTimers: TimerPreset[], query: string): ViewResult {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const items: ListItem[] = [];

  const parsed = parseNaturalTimer(trimmed);
  if (parsed) {
    const durationHuman = formatDurationHuman(parsed.seconds);
    items.push({
      id: "timer-custom-parsed",
      title: `Start ${durationHuman} Timer — "${parsed.label}"`,
      subtitle: `Finishes around ${formatFinishTime(parsed.seconds)} · ${parsed.seconds}s`,
      accessories: [formatClockDuration(parsed.seconds), "↵"],
      detailMarkdown: buildTimerDetail(
        parsed.label,
        parsed.seconds,
        `Custom countdown parsed from "${trimmed}"`
      ),
      actions: [
        makeSetTimerAction(parsed.seconds, parsed.label, true, "Start Timer Immediately", "↵"),
        makeSetTimerAction(parsed.seconds, parsed.label, false, "Open Timer in Clock App", "Ctrl+Enter"),
        {
          title: "Save as Preset",
          shortcut: "Ctrl+S",
          onAction: {
            type: "callback",
            handlerId: `save:${JSON.stringify({ label: parsed.label, seconds: parsed.seconds })}`,
          },
        },
      ],
    });
  }

  const allPresets = [...savedTimers, ...BUILTIN_PRESETS];
  const matching =
    !lower || parsed
      ? allPresets
      : allPresets.filter(
          (p) =>
            p.label.toLowerCase().includes(lower) ||
            p.category.toLowerCase().includes(lower) ||
            formatDurationHuman(p.seconds).toLowerCase().includes(lower)
        );

  for (const preset of matching) {
    const actions: Action[] = [
      makeSetTimerAction(preset.seconds, preset.label, true, "Start Timer Immediately", "↵"),
      makeSetTimerAction(preset.seconds, preset.label, false, "Open Timer in Clock App", "Ctrl+Enter"),
    ];
    if (preset.custom) {
      actions.push({
        title: "Delete Saved Preset",
        shortcut: "Ctrl+D",
        onAction: { type: "callback", handlerId: `delete:${preset.id}` },
      });
    }

    items.push({
      id: preset.id,
      title: `${formatDurationHuman(preset.seconds)} — ${preset.label}`,
      subtitle: `${preset.description} · Ends ~${formatFinishTime(preset.seconds)}`,
      accessories: [preset.custom ? "Saved" : preset.category, formatClockDuration(preset.seconds)],
      detailMarkdown: buildTimerDetail(preset.label, preset.seconds, preset.description),
      actions,
    });
  }

  return {
    type: "list",
    placeholder: "Pick a Pomodoro preset or type e.g. '10m tea', '90s planks', '1h laundry'...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const saved = await loadSavedTimers();
  return buildListView(saved, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const saved = await loadSavedTimers();

  if (handlerId.startsWith("save:")) {
    try {
      const payload = JSON.parse(handlerId.slice("save:".length)) as {
        label: string;
        seconds: number;
      };
      const entry: TimerPreset = {
        id: `custom_${Date.now().toString(36)}`,
        label: payload.label,
        seconds: payload.seconds,
        category: "Saved",
        description: "User-saved custom timer preset",
        custom: true,
      };
      const updated = [entry, ...saved].slice(0, 15);
      await saveCustomTimers(updated);
      host.toast(`Saved "${entry.label}" timer`, "success");
      return buildListView(updated, "");
    } catch {
      host.toast("Could not save timer preset", "failure");
      return buildListView(saved, context.query);
    }
  }

  if (handlerId.startsWith("delete:")) {
    const id = handlerId.slice("delete:".length);
    const updated = saved.filter((t) => t.id !== id);
    await saveCustomTimers(updated);
    host.toast("Saved timer removed", "success");
    return buildListView(updated, context.query);
  }

  return buildListView(saved, context.query);
}
