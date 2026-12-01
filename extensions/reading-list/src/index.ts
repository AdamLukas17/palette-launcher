import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface ReadingEntry {
  id: string;
  url: string;
  title: string;
  domain: string;
  savedAt: string;
}

const STORAGE_KEY = "reading_list_v1";

function makeId(): string {
  return `rl_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/[^\s]*)?$/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

function extractDomain(url: string): string {
  const match = url.match(/^https?:\/\/([^/?#]+)/i);
  if (!match) return url;
  return match[1].replace(/^www\./i, "");
}

function inferTitleFromUrl(url: string): string {
  const domain = extractDomain(url);
  const pathMatch = url.match(/^https?:\/\/[^/?#]+(\/[^?#]*)/i);
  if (!pathMatch || !pathMatch[1] || pathMatch[1] === "/") {
    return domain;
  }
  const segments = pathMatch[1]
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return domain;
  const last = segments[segments.length - 1]
    .replace(/\.(html?|php|aspx?|md)$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  if (!last || last.length < 2) return domain;
  try {
    const decoded = decodeURIComponent(last);
    return decoded.charAt(0).toUpperCase() + decoded.slice(1);
  } catch {
    return last.charAt(0).toUpperCase() + last.slice(1);
  }
}

function formatSavedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

async function loadEntries(): Promise<ReadingEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ReadingEntry =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.url === "string" &&
        typeof item.title === "string" &&
        typeof item.domain === "string" &&
        typeof item.savedAt === "string"
    );
  } catch {
    return [];
  }
}

async function saveEntries(entries: ReadingEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(entries));
}

function parseDirectSaveQuery(query: string): {
  url: string;
  title: string;
} | null {
  const trimmed = query.trim().replace(/^add\s+/i, "");
  if (!trimmed) return null;

  const pipeIdx = trimmed.indexOf("|");
  if (pipeIdx !== -1) {
    const rawUrl = trimmed.slice(0, pipeIdx).trim();
    const rawTitle = trimmed.slice(pipeIdx + 1).trim();
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) return null;
    return {
      url: normalized,
      title: rawTitle || inferTitleFromUrl(normalized),
    };
  }

  const normalized = normalizeUrl(trimmed);
  if (normalized) {
    return {
      url: normalized,
      title: inferTitleFromUrl(normalized),
    };
  }
  return null;
}

function buildEntryMarkdown(entry: ReadingEntry): string {
  return [
    `# ${entry.title}`,
    "",
    `> Saved **${formatSavedDate(entry.savedAt)}** from **${entry.domain}**`,
    "",
    `| Field | Value |`,
    `| :--- | :--- |`,
    `| **Domain** | ${entry.domain} |`,
    `| **URL** | \`${entry.url}\` |`,
    "",
    "---",
    "",
    "- Press **Enter** to open in browser.",
    "- Press **Ctrl+C** to copy the link.",
    "- Press **Ctrl+D** to mark as read & archive.",
  ].join("\n");
}

function buildListView(
  entries: ReadingEntry[],
  query: string,
  clipboardUrl: string | null
): ViewResult {
  const trimmed = query.trim();
  const items: ListItem[] = [];

  const directSave = parseDirectSaveQuery(trimmed);
  if (directSave) {
    const domain = extractDomain(directSave.url);
    items.push({
      id: "rl-save-query",
      title: `Save to Reading List: "${directSave.title}"`,
      subtitle: `${domain} — ${directSave.url}`,
      accessories: ["Save ↵"],
      detailMarkdown: [
        "# Save Link to Reading List",
        "",
        `- **Title:** ${directSave.title}`,
        `- **Domain:** ${domain}`,
        `- **URL:** \`${directSave.url}\``,
        "",
        "Tip: Append `| Custom Title` after the URL to give it a custom name.",
      ].join("\n"),
      actions: [
        {
          title: "Save to Reading List",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `save:${JSON.stringify(directSave)}`,
          },
        },
        {
          title: "Open URL Without Saving",
          shortcut: "Ctrl+O",
          onAction: {
            type: "openUrl",
            url: directSave.url,
          },
        },
      ],
    });
  } else if (trimmed.length === 0) {
    items.push({
      id: "rl-save-clipboard",
      title: clipboardUrl
        ? `Save Clipboard Link: ${inferTitleFromUrl(clipboardUrl)}`
        : "Save Clipboard URL to Reading List",
      subtitle: clipboardUrl
        ? clipboardUrl
        : "Reads the current URL from your clipboard and saves it locally",
      accessories: [clipboardUrl ? "Clipboard ↵" : "Clipboard"],
      detailMarkdown: [
        "# Reading List",
        "",
        `- **Unread Articles:** ${entries.length}`,
        clipboardUrl
          ? `- **Detected Clipboard URL:** \`${clipboardUrl}\``
          : "- Copy any article URL and press **Enter** to save it here.",
        "- Or type `read <url> | <title>` to save directly with a custom title.",
      ].join("\n"),
      actions: [
        {
          title: "Save Clipboard URL",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: "save_clipboard",
          },
        },
      ],
    });
  }

  const tokens =
    directSave || trimmed.length === 0
      ? []
      : trimmed
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);

  const matching =
    tokens.length === 0
      ? entries
      : entries.filter((entry) => {
          const hay = `${entry.title} ${entry.domain} ${entry.url}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        });

  for (const entry of matching) {
    items.push({
      id: entry.id,
      title: entry.title,
      subtitle: `${entry.domain} · ${formatSavedDate(entry.savedAt)}`,
      accessories: [entry.domain, "↵"],
      detailMarkdown: buildEntryMarkdown(entry),
      actions: [
        {
          title: "Open Article",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: entry.url,
          },
        },
        {
          title: "Copy URL",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: entry.url,
          },
        },
        {
          title: "Copy as Markdown Link",
          shortcut: "Ctrl+M",
          onAction: {
            type: "copy",
            text: `[${entry.title}](${entry.url})`,
          },
        },
        {
          title: "Mark as Read (Archive)",
          shortcut: "Ctrl+D",
          onAction: {
            type: "callback",
            handlerId: `delete:${entry.id}`,
          },
        },
      ],
    });
  }

  if (entries.length > 0 && trimmed.length === 0) {
    const markdownExport = entries
      .map((e) => `- [${e.title}](${e.url}) (${e.domain})`)
      .join("\n");
    items.push({
      id: "rl-export-markdown",
      title: `Export Reading List (${entries.length} ${
        entries.length === 1 ? "link" : "links"
      })`,
      subtitle: "Copy all saved links as a formatted Markdown list",
      accessories: ["Markdown"],
      detailMarkdown: ["# Reading List Export", "", markdownExport].join("\n"),
      actions: [
        {
          title: "Copy Reading List as Markdown",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: markdownExport,
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Search saved articles or type '<url> | <title>' to save...",
    items,
  };
}

async function readClipboardUrlSafely(): Promise<string | null> {
  try {
    const raw = (await host.clipboard.readText()).trim();
    return normalizeUrl(raw);
  } catch {
    return null;
  }
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const [entries, clipboardUrl] = await Promise.all([
    loadEntries(),
    context.query.trim().length === 0
      ? readClipboardUrlSafely()
      : Promise.resolve(null),
  ]);
  return buildListView(entries, context.query, clipboardUrl);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const entries = await loadEntries();

  if (handlerId === "save_clipboard") {
    const clipUrl = await readClipboardUrlSafely();
    if (!clipUrl) {
      host.toast("No valid URL found in clipboard", "failure");
      return buildListView(entries, context.query, null);
    }
    const existing = entries.find((e) => e.url === clipUrl);
    if (existing) {
      host.toast("Link is already in your Reading List", "success");
      return buildListView(entries, "", clipUrl);
    }
    const newEntry: ReadingEntry = {
      id: makeId(),
      url: clipUrl,
      title: inferTitleFromUrl(clipUrl),
      domain: extractDomain(clipUrl),
      savedAt: new Date().toISOString(),
    };
    const updated = [newEntry, ...entries];
    await saveEntries(updated);
    host.toast(`Saved "${newEntry.title}"`, "success");
    return buildListView(updated, "", clipUrl);
  }

  if (handlerId.startsWith("save:")) {
    try {
      const payload = JSON.parse(handlerId.slice(5)) as {
        url?: string;
        title?: string;
      };
      const normalized = payload.url ? normalizeUrl(payload.url) : null;
      if (!normalized) {
        host.toast("Invalid URL", "failure");
        return buildListView(entries, context.query, null);
      }
      const title =
        (payload.title ?? "").trim() || inferTitleFromUrl(normalized);
      const filtered = entries.filter((e) => e.url !== normalized);
      const newEntry: ReadingEntry = {
        id: makeId(),
        url: normalized,
        title,
        domain: extractDomain(normalized),
        savedAt: new Date().toISOString(),
      };
      const updated = [newEntry, ...filtered];
      await saveEntries(updated);
      host.toast(`Saved "${title}"`, "success");
      const clipUrl = await readClipboardUrlSafely();
      return buildListView(updated, "", clipUrl);
    } catch {
      host.toast("Could not save link", "failure");
      return buildListView(entries, context.query, null);
    }
  }

  if (handlerId.startsWith("delete:")) {
    const targetId = handlerId.slice(7);
    const target = entries.find((e) => e.id === targetId);
    const updated = entries.filter((e) => e.id !== targetId);
    await saveEntries(updated);
    host.toast(
      target ? `Archived "${target.title}"` : "Marked as read",
      "success"
    );
    const clipUrl =
      context.query.trim().length === 0
        ? await readClipboardUrlSafely()
        : null;
    return buildListView(updated, context.query, clipUrl);
  }

  return buildListView(entries, context.query, null);
}
