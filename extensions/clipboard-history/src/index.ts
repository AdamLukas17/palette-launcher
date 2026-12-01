import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface ClipEntry {
  id: string;
  text: string;
  createdAt: string;
  pinned: boolean;
}

const STORAGE_KEY = "clipboard_history_v1";
const MAX_ENTRIES = 40;
const UNPINNED_TTL_MS = 24 * 60 * 60 * 1000; // Auto-expire unpinned clips after 24h

function looksLikeSecret(text: string): boolean {
  const t = text.trim();
  if (t.length < 8) return false;
  if (/^(ghp_|github_pat_|AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{16,}|xox[baprs]-|Bearer\s+\S{16,})/.test(t)) {
    return true;
  }
  if (t.includes("-----BEGIN ") && t.includes("PRIVATE KEY-----")) {
    return true;
  }
  return false;
}

function pruneExpired(entries: ClipEntry[]): ClipEntry[] {
  const cutoff = Date.now() - UNPINNED_TTL_MS;
  return entries.filter((e) => {
    if (e.pinned) return true;
    const ts = Date.parse(e.createdAt);
    return Number.isNaN(ts) || ts >= cutoff;
  });
}

async function loadHistory(): Promise<ClipEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is ClipEntry =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.text === "string" &&
        typeof item.createdAt === "string" &&
        typeof item.pinned === "boolean"
    );
    const pruned = pruneExpired(valid);
    if (pruned.length !== valid.length) {
      await saveHistory(pruned);
    }
    return pruned;
  } catch {
    return [];
  }
}

async function saveHistory(entries: ClipEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(entries));
}

function makeId(): string {
  return `clip_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

function trimToLimit(entries: ClipEntry[]): ClipEntry[] {
  if (entries.length <= MAX_ENTRIES) return entries;
  const pinned = entries.filter((e) => e.pinned);
  const unpinned = entries.filter((e) => !e.pinned);
  const allowedUnpinned = Math.max(0, MAX_ENTRIES - pinned.length);
  const kept = [...pinned, ...unpinned.slice(0, allowedUnpinned)];
  kept.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return kept;
}

function upsertClip(entries: ClipEntry[], text: string): { entries: ClipEntry[]; changed: boolean } {
  const trimmedCheck = text.trim();
  if (!trimmedCheck) return { entries, changed: false };

  const existingIdx = entries.findIndex((e) => e.text === text);
  if (existingIdx === 0) {
    return { entries, changed: false };
  }

  const nowIso = new Date().toISOString();
  let updated: ClipEntry[];
  if (existingIdx > 0) {
    const existing = entries[existingIdx];
    const moved: ClipEntry = {
      ...existing,
      createdAt: nowIso,
    };
    updated = [moved, ...entries.slice(0, existingIdx), ...entries.slice(existingIdx + 1)];
  } else {
    const fresh: ClipEntry = {
      id: makeId(),
      text,
      createdAt: nowIso,
      pinned: false,
    };
    updated = trimToLimit([fresh, ...entries]);
  }
  return { entries: updated, changed: true };
}

async function captureClipboard(entries: ClipEntry[]): Promise<ClipEntry[]> {
  try {
    const clip = await host.clipboard.readText();
    if (!clip || clip.trim().length === 0) return entries;
    if (looksLikeSecret(clip)) return entries;
    const { entries: next, changed } = upsertClip(entries, clip);
    if (changed) {
      await saveHistory(next);
    }
    return next;
  } catch {
    return entries;
  }
}

function detectTypeTag(text: string): string | null {
  const t = text.trim();
  if (/^https?:\/\/\S+$/i.test(t)) return "URL";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "Email";
  if ((t.startsWith("{") && t.endsWith("}")) || (t.startsWith("[") && t.endsWith("]"))) {
    try {
      JSON.parse(t);
      return "JSON";
    } catch {
      // ignore
    }
  }
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(t)) return "Color";
  if (t.includes("\n") && /[;{}()=>]/.test(t)) return "Code";
  return null;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatRelative(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function singleLinePreview(text: string, maxLen = 72): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  return collapsed.length > maxLen ? `${collapsed.slice(0, maxLen)}…` : collapsed;
}

function buildDetailMarkdown(entry: ClipEntry, typeTag: string | null): string {
  const lines = entry.text.split("\n").length;
  const words = entry.text.trim().split(/\s+/).filter(Boolean).length;
  const fenceLang = typeTag === "JSON" ? "json" : typeTag === "Code" ? "text" : "";
  const previewBlock =
    lines > 1 || typeTag === "JSON" || typeTag === "Code"
      ? `\`\`\`${fenceLang}\n${entry.text.slice(0, 4000)}\n\`\`\``
      : `> ${entry.text.slice(0, 4000)}`;

  return [
    entry.pinned ? "# 📌 Pinned Clipboard Item" : "# Clipboard Item",
    "",
    `- **Captured:** ${formatTimestamp(entry.createdAt)} (${formatRelative(entry.createdAt)})`,
    `- **Stats:** ${entry.text.length} chars · ${words} ${words === 1 ? "word" : "words"} · ${lines} ${lines === 1 ? "line" : "lines"}`,
    ...(typeTag ? [`- **Detected Type:** ${typeTag}`] : []),
    "",
    "---",
    "",
    previewBlock,
  ].join("\n");
}

function sortEntries(entries: ClipEntry[]): ClipEntry[] {
  return [...entries].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}

function buildListView(entries: ClipEntry[], query: string): ViewResult {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const sorted = sortEntries(entries);
  const matching = lower
    ? sorted.filter((e) => e.text.toLowerCase().includes(lower))
    : sorted;

  const items: ListItem[] = [];

  for (const entry of matching) {
    const typeTag = detectTypeTag(entry.text);
    const lines = entry.text.split("\n").length;
    const accessories: string[] = [];
    if (entry.pinned) accessories.push("Pinned");
    if (typeTag) accessories.push(typeTag);
    accessories.push(`${entry.text.length} chars`);

    const actions: ListItem["actions"] = [
      {
        title: "Copy to Clipboard",
        shortcut: "↵",
        onAction: { type: "copy", text: entry.text },
      },
      {
        title: entry.pinned ? "Unpin Entry" : "Pin Entry",
        shortcut: "Ctrl+P",
        onAction: { type: "callback", handlerId: `toggle_pin:${entry.id}` },
      },
      {
        title: "Delete Entry",
        shortcut: "Ctrl+D",
        onAction: { type: "callback", handlerId: `delete:${entry.id}` },
      },
    ];

    if (typeTag === "URL") {
      actions.splice(1, 0, {
        title: "Open URL",
        shortcut: "Ctrl+O",
        onAction: { type: "openUrl", url: entry.text.trim() },
      });
    }

    items.push({
      id: entry.id,
      title: `${entry.pinned ? "📌 " : ""}${singleLinePreview(entry.text)}`,
      subtitle: `${formatRelative(entry.createdAt)} · ${lines > 1 ? `${lines} lines` : formatTimestamp(entry.createdAt)}`,
      accessories,
      detailMarkdown: buildDetailMarkdown(entry, typeTag),
      actions,
    });
  }

  const unpinnedCount = entries.filter((e) => !e.pinned).length;
  const pinnedCount = entries.length - unpinnedCount;

  if (unpinnedCount > 0 && (lower === "" || "clear unpinned history".includes(lower))) {
    items.push({
      id: "action-clear-unpinned",
      title: `Clear Unpinned History (${unpinnedCount})`,
      subtitle:
        pinnedCount > 0
          ? `Removes ${unpinnedCount} unpinned entries and preserves ${pinnedCount} pinned`
          : `Removes all ${unpinnedCount} clipboard entries`,
      accessories: ["Cleanup"],
      detailMarkdown: [
        "# Clear Unpinned History",
        "",
        `- **Unpinned entries to remove:** ${unpinnedCount}`,
        `- **Pinned entries preserved:** ${pinnedCount}`,
        `- **Capacity:** ${entries.length} / ${MAX_ENTRIES}`,
      ].join("\n"),
      actions: [
        {
          title: "Clear Unpinned Entries",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: "clear_unpinned" },
        },
      ],
    });
  }

  if (items.length === 0) {
    items.push({
      id: "clip-empty",
      title: trimmed ? `No clipboard entries match "${trimmed}"` : "Clipboard History is Empty",
      subtitle: trimmed
        ? "Try a shorter keyword or clear the search query"
        : "Copy any text anywhere on your device, then open 'clip' to capture it automatically",
      accessories: [`0 / ${MAX_ENTRIES}`],
      detailMarkdown: [
        "# Clipboard History",
        "",
        "Clipboard entries are captured automatically each time you open `clip`.",
        "",
        "- Deduplicated up to **40 items**",
        "- Pin important snippets with **Ctrl+P** so they are never evicted",
        "- Search instantly across all saved clips",
      ].join("\n"),
      actions: [
        {
          title: "Refresh Clipboard",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: "refresh" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: `Search ${entries.length} clipboard ${entries.length === 1 ? "entry" : "entries"}...`,
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const existing = await loadHistory();
  const updated = await captureClipboard(existing);
  return buildListView(updated, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const entries = await loadHistory();

  if (handlerId.startsWith("toggle_pin:")) {
    const id = handlerId.slice("toggle_pin:".length);
    let nowPinned = false;
    const updated = entries.map((e) => {
      if (e.id !== id) return e;
      nowPinned = !e.pinned;
      return { ...e, pinned: nowPinned };
    });
    await saveHistory(updated);
    host.toast(nowPinned ? "Entry pinned" : "Entry unpinned", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId.startsWith("delete:")) {
    const id = handlerId.slice("delete:".length);
    const updated = entries.filter((e) => e.id !== id);
    await saveHistory(updated);
    host.toast("Clipboard entry deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId === "clear_unpinned") {
    const pinnedOnly = entries.filter((e) => e.pinned);
    const removed = entries.length - pinnedOnly.length;
    await saveHistory(pinnedOnly);
    host.toast(`Cleared ${removed} unpinned ${removed === 1 ? "entry" : "entries"}`, "success");
    return buildListView(pinnedOnly, "");
  }

  if (handlerId === "refresh") {
    const updated = await captureClipboard(entries);
    host.toast("Clipboard checked", "success");
    return buildListView(updated, context.query);
  }

  return buildListView(entries, context.query);
}
