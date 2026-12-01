import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface TaskItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
  completedAt?: string;
}

const STORAGE_KEY = "quick_tasks_v1";

async function loadTasks(): Promise<TaskItem[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is TaskItem =>
        typeof t === "object" &&
        t !== null &&
        typeof t.id === "string" &&
        typeof t.text === "string" &&
        typeof t.done === "boolean" &&
        typeof t.createdAt === "string"
    );
  } catch {
    return [];
  }
}

async function saveTasks(tasks: TaskItem[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(tasks));
}

function makeId(): string {
  return `task_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5).toString(36)}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildProgressBar(done: number, total: number): string {
  if (total === 0) return "No tasks yet";
  const pct = Math.round((done / total) * 100);
  const filled = Math.round((done / total) * 10);
  const bar = "█".repeat(filled) + "░".repeat(10 - filled);
  return `\`${bar}\` ${done}/${total} (${pct}%)`;
}

function buildTaskMarkdown(task: TaskItem, doneCount: number, totalCount: number): string {
  return [
    task.done ? "# [x] Completed Task" : "# [ ] Open Task",
    "",
    `> ${task.text}`,
    "",
    `- **Status:** ${task.done ? "Completed" : "Pending"}`,
    `- **Created:** ${formatDate(task.createdAt)}`,
    ...(task.completedAt ? [`- **Completed:** ${formatDate(task.completedAt)}`] : []),
    `- **Checklist Progress:** ${buildProgressBar(doneCount, totalCount)}`,
    "",
    "Press **Enter** to toggle status, or open the action menu to delete.",
  ].join("\n");
}

function sortTasks(tasks: TaskItem[]): TaskItem[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}

function buildListView(tasks: TaskItem[], query: string): ViewResult {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const sorted = sortTasks(tasks);
  const doneCount = tasks.filter((t) => t.done).length;
  const openCount = tasks.length - doneCount;

  const items: ListItem[] = [];

  if (trimmed.length > 0) {
    items.push({
      id: "action-add-task",
      title: `Add Task: "${trimmed}"`,
      subtitle: "Press Enter to add to your persistent checklist",
      accessories: ["New Task", "↵"],
      detailMarkdown: [
        "# Add New Task",
        "",
        `- [ ] ${trimmed}`,
        "",
        `**Current Progress:** ${buildProgressBar(doneCount, tasks.length)}`,
      ].join("\n"),
      actions: [
        {
          title: "Add Task",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: `add:${trimmed}` },
        },
        {
          title: "Copy Text",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: trimmed },
        },
      ],
    });
  }

  const matching = lower
    ? sorted.filter((t) => t.text.toLowerCase().includes(lower))
    : sorted;

  for (const task of matching) {
    const prefix = task.done ? "[x]" : "[ ]";
    items.push({
      id: task.id,
      title: `${prefix} ${task.text}`,
      subtitle: task.done && task.completedAt
        ? `Done · ${formatDate(task.completedAt)}`
        : `Created ${formatDate(task.createdAt)}`,
      accessories: [task.done ? "Done" : "Open"],
      detailMarkdown: buildTaskMarkdown(task, doneCount, tasks.length),
      actions: [
        {
          title: task.done ? "Mark as Open" : "Mark as Done",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: `toggle:${task.id}` },
        },
        {
          title: "Copy Task",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: `- ${prefix} ${task.text}` },
        },
        {
          title: "Delete Task",
          shortcut: "Ctrl+D",
          onAction: { type: "callback", handlerId: `delete:${task.id}` },
        },
      ],
    });
  }

  if (doneCount > 0 && (lower === "" || "clear completed".includes(lower))) {
    items.push({
      id: "action-clear-completed",
      title: `Clear Completed (${doneCount})`,
      subtitle: `Remove ${doneCount} completed ${doneCount === 1 ? "task" : "tasks"} and keep ${openCount} open`,
      accessories: ["Cleanup"],
      detailMarkdown: [
        "# Clear Completed Tasks",
        "",
        `- **Completed to remove:** ${doneCount}`,
        `- **Open tasks kept:** ${openCount}`,
      ].join("\n"),
      actions: [
        {
          title: "Clear Completed Tasks",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: "clear_completed" },
        },
      ],
    });
  }

  if (tasks.length > 0 && trimmed.length === 0) {
    const markdownExport = sorted
      .map((t) => `- [${t.done ? "x" : " "}] ${t.text}`)
      .join("\n");
    items.push({
      id: "action-export-markdown",
      title: `Copy Checklist as Markdown (${openCount} open, ${doneCount} done)`,
      subtitle: "Copy all tasks as GitHub-flavored Markdown checkboxes",
      accessories: ["Export"],
      detailMarkdown: ["# Checklist Export", "", markdownExport].join("\n"),
      actions: [
        {
          title: "Copy Markdown Checklist",
          shortcut: "↵",
          onAction: { type: "copy", text: markdownExport },
        },
      ],
    });
  }

  if (items.length === 0) {
    items.push({
      id: "todo-empty",
      title: "No tasks yet — type after 'todo ' to add one",
      subtitle: "Example: todo Buy groceries",
      accessories: ["0 tasks"],
      detailMarkdown: [
        "# Quick Tasks",
        "",
        "Stay focused with a lightweight persistent checklist:",
        "",
        "- Type `todo <task>` and press **Enter** to add a task",
        "- Press **Enter** on any task to toggle `[ ]` / `[x]`",
        "- Use **Clear Completed** to archive finished work",
      ].join("\n"),
      actions: [
        {
          title: "Add Sample Task",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: "add:Review today's top 3 priorities" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: `Type a task to add or filter (${openCount} open, ${doneCount} done)...`,
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const tasks = await loadTasks();
  return buildListView(tasks, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const tasks = await loadTasks();

  if (handlerId.startsWith("add:")) {
    const text = handlerId.slice("add:".length).trim();
    if (!text) {
      host.toast("Task cannot be empty", "failure");
      return buildListView(tasks, context.query);
    }
    const newTask: TaskItem = {
      id: makeId(),
      text,
      done: false,
      createdAt: new Date().toISOString(),
    };
    const updated = [newTask, ...tasks];
    await saveTasks(updated);
    host.toast("Task added", "success");
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("toggle:")) {
    const id = handlerId.slice("toggle:".length);
    let toggledDone = false;
    const updated = tasks.map((t) => {
      if (t.id !== id) return t;
      toggledDone = !t.done;
      return {
        ...t,
        done: toggledDone,
        completedAt: toggledDone ? new Date().toISOString() : undefined,
      };
    });
    await saveTasks(updated);
    host.toast(toggledDone ? "Task completed" : "Task reopened", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId.startsWith("delete:")) {
    const id = handlerId.slice("delete:".length);
    const updated = tasks.filter((t) => t.id !== id);
    await saveTasks(updated);
    host.toast("Task deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId === "clear_completed") {
    const remaining = tasks.filter((t) => !t.done);
    const removed = tasks.length - remaining.length;
    await saveTasks(remaining);
    host.toast(`Cleared ${removed} completed ${removed === 1 ? "task" : "tasks"}`, "success");
    return buildListView(remaining, "");
  }

  return buildListView(tasks, context.query);
}
