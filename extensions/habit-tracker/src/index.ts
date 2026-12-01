import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface HabitEntry {
  id: string;
  name: string;
  createdAt: string;
  checkIns: string[];
}

const STORAGE_KEY = "habit_tracker_v1";

const STARTER_HABITS = ["Drink Water", "Exercise", "Read 20 mins"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, deltaDays: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  next.setDate(next.getDate() + deltaDays);
  return next;
}

function getTodayKey(): string {
  return toDateKey(new Date());
}

function makeHabitId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  return `h_${slug || "habit"}_${Date.now().toString(36)}_${Math.floor(Math.random() * 1000).toString(36)}`;
}

async function loadHabits(): Promise<HabitEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (raw === null) {
    const nowIso = new Date().toISOString();
    const seeded: HabitEntry[] = STARTER_HABITS.map((name, idx) => ({
      id: `starter_${idx + 1}`,
      name,
      createdAt: nowIso,
      checkIns: [],
    }));
    await saveHabits(seeded);
    return seeded;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is HabitEntry =>
          typeof item === "object" &&
          item !== null &&
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          Array.isArray(item.checkIns)
      )
      .map((item) => ({
        id: item.id,
        name: item.name,
        createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
        checkIns: Array.from(
          new Set(item.checkIns.filter((d): d is string => typeof d === "string"))
        ).sort(),
      }));
  } catch {
    return [];
  }
}

async function saveHabits(habits: HabitEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(habits));
}

function computeCurrentStreak(checkIns: string[], today: Date): number {
  const set = new Set(checkIns);
  const todayKey = toDateKey(today);
  const yesterdayKey = toDateKey(addDays(today, -1));

  let cursor = set.has(todayKey)
    ? new Date(today.getFullYear(), today.getMonth(), today.getDate())
    : set.has(yesterdayKey)
      ? addDays(today, -1)
      : null;

  if (!cursor) return 0;

  let streak = 0;
  while (set.has(toDateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function computeBestStreak(checkIns: string[]): number {
  if (checkIns.length === 0) return 0;
  const sorted = Array.from(new Set(checkIns)).sort();
  let best = 1;
  let current = 1;

  for (let i = 1; i < sorted.length; i++) {
    const prevParts = sorted[i - 1].split("-").map(Number);
    const currParts = sorted[i].split("-").map(Number);
    if (prevParts.length !== 3 || currParts.length !== 3) continue;
    const prevDate = new Date(prevParts[0], prevParts[1] - 1, prevParts[2]);
    const expectedNext = toDateKey(addDays(prevDate, 1));
    if (sorted[i] === expectedNext) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

function buildSevenDayGrid(checkIns: string[], today: Date): {
  strip: string;
  table: string;
  last7Count: number;
} {
  const set = new Set(checkIns);
  const days: { label: string; dateStr: string; done: boolean; isToday: boolean }[] = [];

  for (let offset = -6; offset <= 0; offset++) {
    const d = addDays(today, offset);
    const key = toDateKey(d);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    days.push({
      label: DAY_SHORT[d.getDay()],
      dateStr: `${mm}/${dd}`,
      done: set.has(key),
      isToday: offset === 0,
    });
  }

  const strip = days.map((d) => (d.done ? "■" : "□")).join(" ");
  const headerRow = `| ${days.map((d) => (d.isToday ? `**${d.label}**` : d.label)).join(" | ")} |`;
  const sepRow = `| ${days.map(() => ":---:").join(" | ")} |`;
  const boxRow = `| ${days.map((d) => (d.done ? "■" : "□")).join(" | ")} |`;
  const dateRow = `| ${days.map((d) => d.dateStr).join(" | ")} |`;
  const last7Count = days.filter((d) => d.done).length;

  return {
    strip,
    table: [headerRow, sepRow, boxRow, dateRow].join("\n"),
    last7Count,
  };
}

function buildHabitMarkdown(habit: HabitEntry, today: Date): string {
  const todayKey = toDateKey(today);
  const doneToday = habit.checkIns.includes(todayKey);
  const streak = computeCurrentStreak(habit.checkIns, today);
  const bestStreak = computeBestStreak(habit.checkIns);
  const grid = buildSevenDayGrid(habit.checkIns, today);
  const rate7 = Math.round((grid.last7Count / 7) * 100);

  return [
    `# ${doneToday ? "■" : "□"} ${habit.name}`,
    "",
    `> **Today (${todayKey}):** ${doneToday ? "Completed" : "Not yet checked in"}`,
    "",
    "### 7-Day Check-In Grid",
    "",
    grid.table,
    "",
    "### Stats",
    "",
    `- **Current Streak:** ${streak} ${streak === 1 ? "day" : "days"}`,
    `- **Best Streak:** ${bestStreak} ${bestStreak === 1 ? "day" : "days"}`,
    `- **Last 7 Days:** ${grid.last7Count}/7 (${rate7}%)`,
    `- **Total Check-Ins:** ${habit.checkIns.length}`,
    "",
    "_Press **Enter** to toggle today's check-in._",
  ].join("\n");
}

function buildSummaryMarkdown(habits: HabitEntry[], today: Date): string {
  const todayKey = toDateKey(today);
  const completedCount = habits.filter((h) => h.checkIns.includes(todayKey)).length;
  const total = habits.length;
  const pct = total === 0 ? 0 : Math.round((completedCount / total) * 100);

  const rows = habits.map((h) => {
    const done = h.checkIns.includes(todayKey);
    const streak = computeCurrentStreak(h.checkIns, today);
    const grid = buildSevenDayGrid(h.checkIns, today);
    return `| ${done ? "■" : "□"} ${h.name} | \`${grid.strip}\` | ${streak}d |`;
  });

  return [
    `# Daily Habit Summary (${todayKey})`,
    "",
    `**Today's Progress:** ${completedCount} / ${total} habits (${pct}%)`,
    "",
    ...(rows.length > 0
      ? ["| Habit | Last 7 Days | Streak |", "| :--- | :---: | :---: |", ...rows]
      : ["No habits yet. Type `habit <name>` to add your first habit."]),
    "",
    "---",
    "- Type `habit <new name>` to add a new habit.",
    "- Press **Enter** on any habit to check in or undo today.",
  ].join("\n");
}

function buildListView(habits: HabitEntry[], query: string): ViewResult {
  const today = new Date();
  const todayKey = toDateKey(today);
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const items: ListItem[] = [];

  if (trimmed.length > 0) {
    const alreadyExists = habits.some((h) => h.name.toLowerCase() === lower);
    if (!alreadyExists) {
      items.push({
        id: "action-add-habit",
        title: `Add Habit: "${trimmed}"`,
        subtitle: "Create a new daily habit and start tracking streaks",
        accessories: ["New Habit", "↵"],
        detailMarkdown: [
          `# Add New Habit`,
          "",
          `Press **Enter** to create **${trimmed}** in your daily tracker.`,
          "",
          "- Starts with a clean 7-day grid (`□ □ □ □ □ □ □`)",
          "- Press **Enter** on it anytime to log your daily check-in",
        ].join("\n"),
        actions: [
          {
            title: "Add Habit",
            shortcut: "↵",
            onAction: {
              type: "callback",
              handlerId: `add:${trimmed}`,
            },
          },
          {
            title: "Add & Check In Today",
            shortcut: "Ctrl+Enter",
            onAction: {
              type: "callback",
              handlerId: `add_done:${trimmed}`,
            },
          },
        ],
      });
    }
  }

  const matching =
    lower.length === 0
      ? habits
      : habits.filter((h) => h.name.toLowerCase().includes(lower));

  for (const habit of matching) {
    const doneToday = habit.checkIns.includes(todayKey);
    const streak = computeCurrentStreak(habit.checkIns, today);
    const grid = buildSevenDayGrid(habit.checkIns, today);

    items.push({
      id: habit.id,
      title: `${doneToday ? "■" : "□"} ${habit.name}`,
      subtitle: `${grid.strip}  ·  ${doneToday ? "Done today" : "Tap Enter to check in"}`,
      accessories: [
        streak > 0 ? `${streak}d streak` : "0d",
        `${grid.last7Count}/7`,
      ],
      detailMarkdown: buildHabitMarkdown(habit, today),
      actions: [
        {
          title: doneToday ? "Undo Today's Check-In" : "Check In for Today",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `toggle:${habit.id}`,
          },
        },
        {
          title: "Toggle Yesterday's Check-In",
          shortcut: "Ctrl+Y",
          onAction: {
            type: "callback",
            handlerId: `toggle_yesterday:${habit.id}`,
          },
        },
        {
          title: "Reset Habit History",
          shortcut: "Ctrl+R",
          onAction: {
            type: "callback",
            handlerId: `reset:${habit.id}`,
          },
        },
        {
          title: "Delete Habit",
          shortcut: "Ctrl+D",
          onAction: {
            type: "callback",
            handlerId: `delete:${habit.id}`,
          },
        },
      ],
    });
  }

  if (trimmed.length === 0) {
    const completedCount = habits.filter((h) => h.checkIns.includes(todayKey)).length;
    items.push({
      id: "summary-overview",
      title: `Today's Overview: ${completedCount}/${habits.length} Completed`,
      subtitle: "View 7-day grid across all habits or check in all remaining",
      accessories: [
        habits.length > 0 ? `${Math.round((completedCount / habits.length) * 100)}%` : "0%",
      ],
      detailMarkdown: buildSummaryMarkdown(habits, today),
      actions: [
        {
          title: "Check In All Habits for Today",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: "check_all_today",
          },
        },
        {
          title: "Restore Starter Habits",
          shortcut: "Ctrl+R",
          onAction: {
            type: "callback",
            handlerId: "restore_starters",
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Toggle a habit or type a new habit name to add...",
    items,
  };
}

function toggleDateOnHabit(habit: HabitEntry, dateKey: string): { updated: HabitEntry; added: boolean } {
  const exists = habit.checkIns.includes(dateKey);
  const nextCheckIns = exists
    ? habit.checkIns.filter((d) => d !== dateKey)
    : [...habit.checkIns, dateKey].sort();
  return {
    updated: { ...habit, checkIns: nextCheckIns },
    added: !exists,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const habits = await loadHabits();
  return buildListView(habits, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const habits = await loadHabits();
  const today = new Date();
  const todayKey = toDateKey(today);
  const yesterdayKey = toDateKey(addDays(today, -1));

  if (handlerId.startsWith("add:") || handlerId.startsWith("add_done:")) {
    const checkInNow = handlerId.startsWith("add_done:");
    const name = handlerId.slice(checkInNow ? 9 : 4).trim();
    if (!name) {
      host.toast("Habit name cannot be empty", "failure");
      return buildListView(habits, context.query);
    }
    const newHabit: HabitEntry = {
      id: makeHabitId(name),
      name,
      createdAt: new Date().toISOString(),
      checkIns: checkInNow ? [todayKey] : [],
    };
    const updated = [newHabit, ...habits];
    await saveHabits(updated);
    host.toast(
      checkInNow ? `Added "${name}" & checked in` : `Added habit "${name}"`,
      "success"
    );
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("toggle:")) {
    const targetId = handlerId.slice(7);
    let toggledName = "";
    let added = false;
    const updated = habits.map((h) => {
      if (h.id !== targetId) return h;
      toggledName = h.name;
      const res = toggleDateOnHabit(h, todayKey);
      added = res.added;
      return res.updated;
    });
    await saveHabits(updated);
    if (toggledName) {
      host.toast(
        added ? `Checked in: ${toggledName}` : `Unchecked: ${toggledName}`,
        "success"
      );
    }
    return buildListView(updated, context.query);
  }

  if (handlerId.startsWith("toggle_yesterday:")) {
    const targetId = handlerId.slice(17);
    let toggledName = "";
    let added = false;
    const updated = habits.map((h) => {
      if (h.id !== targetId) return h;
      toggledName = h.name;
      const res = toggleDateOnHabit(h, yesterdayKey);
      added = res.added;
      return res.updated;
    });
    await saveHabits(updated);
    if (toggledName) {
      host.toast(
        added
          ? `Marked yesterday done: ${toggledName}`
          : `Cleared yesterday: ${toggledName}`,
        "success"
      );
    }
    return buildListView(updated, context.query);
  }

  if (handlerId.startsWith("reset:")) {
    const targetId = handlerId.slice(6);
    const updated = habits.map((h) =>
      h.id === targetId ? { ...h, checkIns: [] } : h
    );
    await saveHabits(updated);
    host.toast("Habit history reset", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId.startsWith("delete:")) {
    const targetId = handlerId.slice(7);
    const updated = habits.filter((h) => h.id !== targetId);
    await saveHabits(updated);
    host.toast("Habit deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId === "check_all_today") {
    const updated = habits.map((h) =>
      h.checkIns.includes(todayKey)
        ? h
        : { ...h, checkIns: [...h.checkIns, todayKey].sort() }
    );
    await saveHabits(updated);
    host.toast("All habits checked in for today", "success");
    return buildListView(updated, "");
  }

  if (handlerId === "restore_starters") {
    const existingNames = new Set(habits.map((h) => h.name.toLowerCase()));
    const nowIso = new Date().toISOString();
    const toAdd: HabitEntry[] = STARTER_HABITS.filter(
      (name) => !existingNames.has(name.toLowerCase())
    ).map((name) => ({
      id: makeHabitId(name),
      name,
      createdAt: nowIso,
      checkIns: [],
    }));
    const updated = [...habits, ...toAdd];
    await saveHabits(updated);
    host.toast(
      toAdd.length > 0 ? `Restored ${toAdd.length} starter habit(s)` : "Starter habits already present",
      "success"
    );
    return buildListView(updated, "");
  }

  return buildListView(habits, context.query);
}
