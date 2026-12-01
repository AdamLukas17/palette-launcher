import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface WorkspaceEntry {
  id: string;
  name: string;
  urls: string[];
  description?: string;
  isStarter?: boolean;
}

interface StoredWorkspaces {
  initialized: boolean;
  workspaces: WorkspaceEntry[];
}

const STORAGE_KEY = "app_workspaces_v1";

const STARTER_WORKSPACES: WorkspaceEntry[] = [
  {
    id: "ws-morning-focus",
    name: "Morning Focus",
    description: "Email, schedule, and daily documents",
    urls: [
      "https://mail.google.com",
      "https://calendar.google.com",
      "https://docs.google.com",
    ],
    isStarter: true,
  },
  {
    id: "ws-research-reading",
    name: "Research & Reading",
    description: "Reference lookup, papers, and cloud notes",
    urls: [
      "https://en.wikipedia.org",
      "https://scholar.google.com",
      "https://drive.google.com",
    ],
    isStarter: true,
  },
  {
    id: "ws-media-chill",
    name: "Media & Chill",
    description: "Video streaming and background music",
    urls: ["https://www.youtube.com", "https://open.spotify.com"],
    isStarter: true,
  },
];

function makeId(): string {
  return `ws_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/[^\s]*)?$/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

function extractHostLabel(url: string): string {
  const match = url.match(/^https?:\/\/([^/?#]+)/i);
  if (!match) return url;
  return match[1].replace(/^www\./i, "");
}

function parseAddSyntax(query: string): {
  isAddCommand: boolean;
  name: string;
  urls: string[];
  invalidParts: string[];
} {
  const trimmed = query.trim();
  if (!/^add\b/i.test(trimmed)) {
    return { isAddCommand: false, name: "", urls: [], invalidParts: [] };
  }
  const rest = trimmed.replace(/^add\b/i, "").trim();
  const pipeIndex = rest.indexOf("|");
  if (pipeIndex === -1) {
    return { isAddCommand: true, name: rest, urls: [], invalidParts: [] };
  }
  const name = rest.slice(0, pipeIndex).trim();
  const rawUrls = rest
    .slice(pipeIndex + 1)
    .split(/[,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const urls: string[] = [];
  const invalidParts: string[] = [];
  for (const part of rawUrls) {
    const normalized = normalizeUrl(part);
    if (normalized) {
      if (!urls.includes(normalized)) {
        urls.push(normalized);
      }
    } else {
      invalidParts.push(part);
    }
  }
  return { isAddCommand: true, name, urls, invalidParts };
}

async function loadWorkspaces(): Promise<WorkspaceEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) {
    const initial: StoredWorkspaces = {
      initialized: true,
      workspaces: STARTER_WORKSPACES.map((w) => ({ ...w, urls: [...w.urls] })),
    };
    await host.storage.set(STORAGE_KEY, JSON.stringify(initial));
    return initial.workspaces;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredWorkspaces> | WorkspaceEntry[];
    if (Array.isArray(parsed)) {
      return parsed.filter(isValidWorkspace);
    }
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.workspaces)) {
      return parsed.workspaces.filter(isValidWorkspace);
    }
  } catch {
    // Fall through to starter defaults on corrupted JSON
  }

  return STARTER_WORKSPACES.map((w) => ({ ...w, urls: [...w.urls] }));
}

function isValidWorkspace(entry: unknown): entry is WorkspaceEntry {
  if (typeof entry !== "object" || entry === null) return false;
  const candidate = entry as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    Array.isArray(candidate.urls) &&
    candidate.urls.every((u) => typeof u === "string")
  );
}

async function saveWorkspaces(workspaces: WorkspaceEntry[]): Promise<void> {
  const payload: StoredWorkspaces = {
    initialized: true,
    workspaces,
  };
  await host.storage.set(STORAGE_KEY, JSON.stringify(payload));
}

function buildWorkspaceMarkdown(ws: WorkspaceEntry): string {
  const lines = [
    `# ${ws.name}`,
    "",
    ws.description ? `> ${ws.description}` : "> Custom saved workspace bundle",
    "",
    `### Tabs (${ws.urls.length})`,
    "",
    ...ws.urls.map((u, i) => `${i + 1}. **${extractHostLabel(u)}** — \`${u}\``),
    "",
    "---",
    "",
    "- Press **Enter** to launch all tabs together.",
    "- Press **Ctrl+D** to delete this workspace.",
  ];
  return lines.join("\n");
}

function buildListView(workspaces: WorkspaceEntry[], query: string): ViewResult {
  const trimmed = query.trim();
  const items: ListItem[] = [];

  const parsedAdd = parseAddSyntax(trimmed);
  if (parsedAdd.isAddCommand) {
    const ready = parsedAdd.name.length > 0 && parsedAdd.urls.length > 0;
    const previewMarkdown = [
      "# Create Custom Workspace",
      "",
      `- **Name:** ${parsedAdd.name || "_Waiting for workspace name..._"}`,
      `- **Valid URLs (${parsedAdd.urls.length}):**`,
      ...(parsedAdd.urls.length > 0
        ? parsedAdd.urls.map((u) => `  - \`${u}\``)
        : ["  - _Add comma-separated URLs after `|`_"]),
      ...(parsedAdd.invalidParts.length > 0
        ? ["", `> Ignored invalid entries: ${parsedAdd.invalidParts.join(", ")}`]
        : []),
      "",
      "**Syntax:** `ws add <Name> | <url1>, <url2>`",
      "",
      "**Example:** `ws add Deep Work | docs.google.com, linear.app, calendar.google.com`",
    ].join("\n");

    items.push({
      id: "ws-create-preview",
      title: ready
        ? `Create Workspace: "${parsedAdd.name}" (${parsedAdd.urls.length} ${
            parsedAdd.urls.length === 1 ? "tab" : "tabs"
          })`
        : "Create Workspace: ws add <Name> | <url1>, <url2>",
      subtitle: ready
        ? parsedAdd.urls.map(extractHostLabel).join(" · ")
        : "Separate workspace name and comma-separated URLs with |",
      accessories: [ready ? "Save ↵" : "Draft"],
      detailMarkdown: previewMarkdown,
      actions: ready
        ? [
            {
              title: "Save Workspace",
              shortcut: "↵",
              onAction: {
                type: "callback",
                handlerId: `create:${JSON.stringify({
                  name: parsedAdd.name,
                  urls: parsedAdd.urls,
                })}`,
              },
            },
          ]
        : [],
    });
  }

  const tokens =
    parsedAdd.isAddCommand
      ? []
      : trimmed
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);

  const matching =
    tokens.length === 0
      ? workspaces
      : workspaces.filter((ws) => {
          const hay = `${ws.name} ${ws.description ?? ""} ${ws.urls.join(" ")}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        });

  for (const ws of matching) {
    const hostSummary = ws.urls.map(extractHostLabel).join(" · ");
    items.push({
      id: ws.id,
      title: ws.name,
      subtitle: hostSummary,
      accessories: [
        `${ws.urls.length} ${ws.urls.length === 1 ? "tab" : "tabs"}`,
        "↵",
      ],
      detailMarkdown: buildWorkspaceMarkdown(ws),
      actions: [
        {
          title: `Launch "${ws.name}" (${ws.urls.length} tabs)`,
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `launch:${ws.id}`,
          },
        },
        ...(ws.urls.length > 0
          ? [
              {
                title: `Open First Tab (${extractHostLabel(ws.urls[0])})`,
                shortcut: "Ctrl+O",
                onAction: {
                  type: "openUrl" as const,
                  url: ws.urls[0],
                },
              },
            ]
          : []),
        {
          title: "Delete Workspace",
          shortcut: "Ctrl+D",
          onAction: {
            type: "callback",
            handlerId: `delete:${ws.id}`,
          },
        },
      ],
    });
  }

  if (trimmed.toLowerCase() === "reset" || workspaces.length === 0) {
    items.push({
      id: "ws-restore-starters",
      title: "Restore Starter Workspaces",
      subtitle: "Add Morning Focus, Research & Reading, and Media & Chill",
      accessories: ["Defaults"],
      detailMarkdown: [
        "# Restore Starter Workspaces",
        "",
        "Restores the 3 built-in starter bundles while keeping any custom workspaces you created:",
        "",
        ...STARTER_WORKSPACES.map(
          (w) => `- **${w.name}** (${w.urls.map(extractHostLabel).join(", ")})`
        ),
      ].join("\n"),
      actions: [
        {
          title: "Restore Starters",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: "restore_starters",
          },
        },
      ],
    });
  }

  if (!parsedAdd.isAddCommand && trimmed.length === 0) {
    items.push({
      id: "ws-help-add",
      title: "Create Custom Workspace…",
      subtitle: "Type: ws add <Name> | <url1>, <url2>",
      accessories: ["Guide"],
      detailMarkdown: [
        "# Create a Custom Workspace",
        "",
        "Type the following in the command bar:",
        "",
        "```text",
        "ws add Design Sprint | figma.com, docs.google.com, linear.app",
        "```",
        "",
        "- Prefixing `https://` is optional — domains are normalized automatically.",
        "- Type `ws reset` anytime to restore starter workspaces.",
      ].join("\n"),
      actions: [
        {
          title: "Copy Workspace Syntax Example",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: "ws add Design Sprint | figma.com, docs.google.com, linear.app",
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Launch a workspace or type 'add Name | url1, url2'...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const workspaces = await loadWorkspaces();
  return buildListView(workspaces, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const workspaces = await loadWorkspaces();

  if (handlerId.startsWith("launch:")) {
    const id = handlerId.slice(7);
    const target = workspaces.find((w) => w.id === id);
    if (!target) {
      host.toast("Workspace not found", "failure");
      return buildListView(workspaces, context.query);
    }
    try {
      await host.system.openUrls(target.urls);
      host.toast(
        `Launched "${target.name}" (${target.urls.length} tabs)`,
        "success"
      );
    } catch {
      host.toast(`Failed to launch "${target.name}"`, "failure");
    }
    return buildListView(workspaces, context.query);
  }

  if (handlerId.startsWith("create:")) {
    try {
      const payload = JSON.parse(handlerId.slice(7)) as {
        name?: string;
        urls?: string[];
      };
      const name = (payload.name ?? "").trim();
      const urls = Array.isArray(payload.urls)
        ? payload.urls.map(normalizeUrl).filter((u): u is string => u !== null)
        : [];
      if (!name || urls.length === 0) {
        host.toast("Provide a name and at least one valid URL", "failure");
        return buildListView(workspaces, context.query);
      }
      const created: WorkspaceEntry = {
        id: makeId(),
        name,
        urls,
      };
      const updated = [created, ...workspaces];
      await saveWorkspaces(updated);
      host.toast(`Saved workspace "${name}"`, "success");
      return buildListView(updated, "");
    } catch {
      host.toast("Could not save workspace", "failure");
      return buildListView(workspaces, context.query);
    }
  }

  if (handlerId.startsWith("delete:")) {
    const id = handlerId.slice(7);
    const target = workspaces.find((w) => w.id === id);
    const updated = workspaces.filter((w) => w.id !== id);
    await saveWorkspaces(updated);
    host.toast(
      target ? `Deleted "${target.name}"` : "Workspace deleted",
      "success"
    );
    return buildListView(updated, context.query);
  }

  if (handlerId === "restore_starters") {
    const existingIds = new Set(workspaces.map((w) => w.id));
    const missingStarters = STARTER_WORKSPACES.filter(
      (s) => !existingIds.has(s.id)
    ).map((w) => ({ ...w, urls: [...w.urls] }));
    const updated = [...workspaces, ...missingStarters];
    await saveWorkspaces(updated);
    host.toast("Restored starter workspaces", "success");
    return buildListView(updated, "");
  }

  return buildListView(workspaces, context.query);
}
