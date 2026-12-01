import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface Bookmark {
  id: string;
  title: string;
  url: string;
  createdAt: string;
}

const STORAGE_KEY = "quick_bookmarks_v1";

const DEFAULT_BOOKMARKS: Bookmark[] = [
  {
    id: "bm-docs",
    title: "Google Docs",
    url: "https://docs.google.com",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bm-gmail",
    title: "Gmail",
    url: "https://mail.google.com",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bm-drive",
    title: "Google Drive",
    url: "https://drive.google.com",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bm-calendar",
    title: "Google Calendar",
    url: "https://calendar.google.com",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bm-youtube",
    title: "YouTube",
    url: "https://www.youtube.com",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bm-github",
    title: "GitHub",
    url: "https://github.com",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bm-localhost",
    title: "Localhost 3000",
    url: "http://localhost:3000",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

async function loadBookmarks(): Promise<Bookmark[]> {
  try {
    const raw = await host.storage.get(STORAGE_KEY);
    if (raw === null) {
      await host.storage.set(STORAGE_KEY, JSON.stringify(DEFAULT_BOOKMARKS));
      return DEFAULT_BOOKMARKS.slice();
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_BOOKMARKS.slice();
    return parsed.filter(
      (b): b is Bookmark =>
        typeof b === "object" &&
        b !== null &&
        typeof b.id === "string" &&
        typeof b.title === "string" &&
        typeof b.url === "string"
    );
  } catch {
    return DEFAULT_BOOKMARKS.slice();
  }
}

async function saveBookmarks(bookmarks: Bookmark[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(bookmarks));
}

function makeId(): string {
  return `bm_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    return trimmed;
  }
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?(\/|$)/i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  return `https://${trimmed}`;
}

function extractDomain(url: string): string {
  const match = url.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/([^/?#]+)/);
  if (!match) return url;
  return match[1].replace(/^www\./i, "");
}

function deriveTitleFromUrl(url: string): string {
  const domain = extractDomain(url);
  if (!domain) return url;
  const hostOnly = domain.split(":")[0];
  const parts = hostOnly.split(".");
  const base = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function parseAddQuery(query: string): { title: string; url: string } | null {
  const match = query.trim().match(/^add\s+(.+)$/i);
  if (!match) return null;
  const rest = match[1].trim();
  if (!rest) return null;

  const pipeIdx = rest.indexOf("|");
  if (pipeIdx !== -1) {
    const title = rest.slice(0, pipeIdx).trim();
    const rawUrl = rest.slice(pipeIdx + 1).trim();
    if (!rawUrl) return null;
    const url = normalizeUrl(rawUrl);
    return { title: title || deriveTitleFromUrl(url), url };
  }

  // Allow `bm add https://example.com` directly
  if (/^(https?:\/\/|localhost|[\w.-]+\.[a-z]{2,})/i.test(rest) && !rest.includes(" ")) {
    const url = normalizeUrl(rest);
    return { title: deriveTitleFromUrl(url), url };
  }

  return null;
}

function fuzzyScore(text: string, query: string): number {
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  if (!q) return 1;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  const idx = t.indexOf(q);
  if (idx !== -1) return 60 - Math.min(idx, 30);

  // Subsequence fuzzy match
  let qi = 0;
  let consecutive = 0;
  let score = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi += 1;
      consecutive += 1;
      score += 2 + consecutive;
    } else {
      consecutive = 0;
    }
  }
  return qi === q.length ? score : 0;
}

function buildBookmarkMarkdown(bm: Bookmark): string {
  const domain = extractDomain(bm.url);
  return [
    `# ${bm.title}`,
    "",
    `- **URL:** ${bm.url}`,
    `- **Host:** \`${domain}\``,
    "",
    "## Markdown Link",
    "```markdown",
    `[${bm.title}](${bm.url})`,
    "```",
  ].join("\n");
}

function buildListView(bookmarks: Bookmark[], query: string): ViewResult {
  const trimmed = query.trim();
  const items: ListItem[] = [];

  const addSpec = parseAddQuery(trimmed);
  if (addSpec) {
    items.push({
      id: "bm-action-add",
      title: `Add Bookmark: ${addSpec.title}`,
      subtitle: addSpec.url,
      accessories: ["Add", "↵"],
      detailMarkdown: [
        "# Save New Bookmark",
        "",
        `- **Title:** ${addSpec.title}`,
        `- **URL:** ${addSpec.url}`,
        "",
        "Press **Enter** to persist this bookmark to local storage.",
      ].join("\n"),
      actions: [
        {
          title: "Save Bookmark",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `add:${addSpec.title}|${addSpec.url}`,
          },
        },
        {
          title: "Open URL Now",
          shortcut: "Ctrl+O",
          onAction: { type: "openUrl", url: addSpec.url },
        },
      ],
    });
  } else if (/^add\b/i.test(trimmed)) {
    items.push({
      id: "bm-add-hint",
      title: "Format: bm add <Title> | <URL>",
      subtitle: "Example: bm add Hacker News | https://news.ycombinator.com",
      accessories: ["Syntax"],
      detailMarkdown: [
        "# Add a Bookmark",
        "",
        "Use either format:",
        "",
        "- `bm add My Site | https://example.com`",
        "- `bm add https://example.com` *(auto-titles from domain)*",
        "- Or press **Enter** to save a URL currently in your clipboard.",
      ].join("\n"),
      actions: [
        {
          title: "Save Clipboard URL as Bookmark",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: "save_clipboard" },
        },
      ],
    });
  }

  if (trimmed.length === 0) {
    items.push({
      id: "bm-save-clipboard",
      title: "Save Clipboard URL as Bookmark",
      subtitle: "Capture the URL in your clipboard into Quick Bookmarks",
      accessories: ["Clipboard"],
      detailMarkdown: [
        "# Quick Bookmarks",
        "",
        `- **Saved Bookmarks:** ${bookmarks.length}`,
        "- Type anything to fuzzy-filter by title or domain.",
        "- Type `bm add <Title> | <URL>` to add a bookmark manually.",
        "- Press **Enter** here to bookmark a URL from your clipboard.",
      ].join("\n"),
      actions: [
        {
          title: "Save Clipboard URL",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: "save_clipboard" },
        },
        {
          title: "Restore Default Bookmarks",
          shortcut: "Ctrl+Shift+R",
          onAction: { type: "callback", handlerId: "restore_defaults" },
        },
      ],
    });
  }

  const filterQuery = /^add\b/i.test(trimmed) ? "" : trimmed;
  const matched =
    filterQuery.length === 0
      ? bookmarks
      : bookmarks
          .map((bm) => ({
            bm,
            score: Math.max(
              fuzzyScore(bm.title, filterQuery),
              fuzzyScore(extractDomain(bm.url), filterQuery),
              fuzzyScore(bm.url, filterQuery)
            ),
          }))
          .filter((entry) => entry.score > 0)
          .sort((a, b) => b.score - a.score)
          .map((entry) => entry.bm);

  for (const bm of matched) {
    items.push({
      id: bm.id,
      title: bm.title,
      subtitle: bm.url,
      accessories: [extractDomain(bm.url)],
      detailMarkdown: buildBookmarkMarkdown(bm),
      actions: [
        {
          title: "Open Bookmark",
          shortcut: "↵",
          onAction: { type: "openUrl", url: bm.url },
        },
        {
          title: "Copy URL",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: bm.url },
        },
        {
          title: "Copy as Markdown Link",
          shortcut: "Ctrl+M",
          onAction: { type: "copy", text: `[${bm.title}](${bm.url})` },
        },
        {
          title: "Delete Bookmark",
          shortcut: "Ctrl+D",
          onAction: { type: "callback", handlerId: `delete:${bm.id}` },
        },
      ],
    });
  }

  if (matched.length === 0 && !addSpec && !/^add\b/i.test(trimmed)) {
    const looksLikeUrl = /^(https?:\/\/|localhost|[\w.-]+\.[a-z]{2,})/i.test(
      trimmed
    );
    const normalized = looksLikeUrl ? normalizeUrl(trimmed) : "";
    items.push({
      id: "bm-no-match",
      title: looksLikeUrl
        ? `Save & Open "${trimmed}"`
        : `No bookmarks match "${trimmed}"`,
      subtitle: looksLikeUrl
        ? `Press Enter to add ${normalized} to Quick Bookmarks`
        : "Type `bm add <Title> | <URL>` to add a new bookmark",
      accessories: [looksLikeUrl ? "Quick Add" : "0 matches"],
      actions: looksLikeUrl
        ? [
            {
              title: "Save Bookmark",
              shortcut: "↵",
              onAction: {
                type: "callback",
                handlerId: `add:${deriveTitleFromUrl(normalized)}|${normalized}`,
              },
            },
            {
              title: "Open URL Without Saving",
              shortcut: "Ctrl+O",
              onAction: { type: "openUrl", url: normalized },
            },
          ]
        : [
            {
              title: "Save Clipboard URL as Bookmark",
              shortcut: "↵",
              onAction: { type: "callback", handlerId: "save_clipboard" },
            },
          ],
    });
  }

  if (trimmed.length === 0 && bookmarks.length > 0) {
    const markdownExport = bookmarks
      .map((b) => `- [${b.title}](${b.url})`)
      .join("\n");
    items.push({
      id: "bm-export-all",
      title: `Export All Bookmarks (${bookmarks.length})`,
      subtitle: "Copy your entire bookmark list as Markdown links",
      accessories: ["Markdown"],
      detailMarkdown: `# Exported Bookmarks\n\n${markdownExport}`,
      actions: [
        {
          title: "Copy Markdown List",
          shortcut: "↵",
          onAction: { type: "copy", text: markdownExport },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Search bookmarks or type 'bm add Title | https://...'...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const bookmarks = await loadBookmarks();
  return buildListView(bookmarks, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const bookmarks = await loadBookmarks();

  if (handlerId.startsWith("add:")) {
    const payload = handlerId.slice(4);
    const pipeIdx = payload.indexOf("|");
    if (pipeIdx === -1) {
      host.toast("Invalid bookmark format", "failure");
      return buildListView(bookmarks, context.query);
    }
    const title = payload.slice(0, pipeIdx).trim();
    const url = normalizeUrl(payload.slice(pipeIdx + 1).trim());
    if (!url) {
      host.toast("Bookmark URL cannot be empty", "failure");
      return buildListView(bookmarks, context.query);
    }
    const entry: Bookmark = {
      id: makeId(),
      title: title || deriveTitleFromUrl(url),
      url,
      createdAt: new Date().toISOString(),
    };
    const updated = [entry, ...bookmarks];
    await saveBookmarks(updated);
    host.toast(`Bookmarked "${entry.title}"`, "success");
    return buildListView(updated, "");
  }

  if (handlerId === "save_clipboard") {
    let clip = "";
    try {
      clip = (await host.clipboard.readText()).trim();
    } catch {
      clip = "";
    }
    if (!clip) {
      host.toast("Clipboard is empty", "failure");
      return buildListView(bookmarks, context.query);
    }
    if (!/^(https?:\/\/|localhost|[\w.-]+\.[a-z]{2,})/i.test(clip)) {
      host.toast("Clipboard does not look like a URL", "failure");
      return buildListView(bookmarks, context.query);
    }
    const url = normalizeUrl(clip);
    const entry: Bookmark = {
      id: makeId(),
      title: deriveTitleFromUrl(url),
      url,
      createdAt: new Date().toISOString(),
    };
    const updated = [entry, ...bookmarks];
    await saveBookmarks(updated);
    host.toast(`Saved clipboard URL: ${entry.title}`, "success");
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("delete:")) {
    const targetId = handlerId.slice(7);
    const updated = bookmarks.filter((b) => b.id !== targetId);
    await saveBookmarks(updated);
    host.toast("Bookmark deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId === "restore_defaults") {
    const existingUrls = new Set(bookmarks.map((b) => b.url));
    const merged = [
      ...bookmarks,
      ...DEFAULT_BOOKMARKS.filter((d) => !existingUrls.has(d.url)),
    ];
    await saveBookmarks(merged);
    host.toast("Default bookmarks restored", "success");
    return buildListView(merged, "");
  }

  return buildListView(bookmarks, context.query);
}
