import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface SnippetEntry {
  id: string;
  title: string;
  content: string;
  category: string;
  updatedAt: string;
}

const STORAGE_KEY = "text_snippets_v1";

function createStarterSnippets(): SnippetEntry[] {
  const now = new Date().toISOString();
  return [
    {
      id: "starter-meeting-followup",
      title: "Meeting Follow-Up",
      category: "Email",
      updatedAt: now,
      content: [
        "Hi team,",
        "",
        "Thanks for joining today's sync ({{date}}). Here is a quick recap of our discussion:",
        "",
        "Key Decisions:",
        "- [Decision 1]",
        "- [Decision 2]",
        "",
        "Action Items:",
        "- [Owner]: [Task] — Due [Date]",
        "",
        "Please let me know if I missed anything!",
      ].join("\n"),
    },
    {
      id: "starter-email-signoff",
      title: "Email Sign-Off",
      category: "Email",
      updatedAt: now,
      content: [
        "Best regards,",
        "[Your Name]",
        "[Role / Team]",
        "[Phone / Handle]",
      ].join("\n"),
    },
    {
      id: "starter-address-template",
      title: "Address Template",
      category: "Personal",
      updatedAt: now,
      content: [
        "[Full Name]",
        "[Street Address, Apt/Suite]",
        "[City, State ZIP]",
        "[Country]",
      ].join("\n"),
    },
    {
      id: "starter-markdown-table",
      title: "Markdown Table",
      category: "Markdown",
      updatedAt: now,
      content: [
        "| Column 1 | Column 2 | Column 3 |",
        "| :--- | :---: | ---: |",
        "| Value A | Value B | Value C |",
        "| Value D | Value E | Value F |",
      ].join("\n"),
    },
    {
      id: "starter-bug-report",
      title: "Bug Report Template",
      category: "Engineering",
      updatedAt: now,
      content: [
        "## Summary",
        "[Brief description of the issue]",
        "",
        "## Steps to Reproduce",
        "1. ",
        "2. ",
        "",
        "## Expected Behavior",
        "",
        "## Actual Behavior",
        "",
        "## Environment",
        "- Date: {{date}}",
        "- Version: ",
      ].join("\n"),
    },
    {
      id: "starter-pr-checklist",
      title: "PR Review Checklist",
      category: "Engineering",
      updatedAt: now,
      content: [
        "- [ ] Changes are scoped and clearly described",
        "- [ ] Unit/integration tests added or updated",
        "- [ ] Edge cases and error handling verified",
        "- [ ] No leftover debug logs or secrets",
      ].join("\n"),
    },
  ];
}

async function loadSnippets(): Promise<SnippetEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (raw === null) {
    const starters = createStarterSnippets();
    await saveSnippets(starters);
    return starters;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is SnippetEntry =>
        typeof s === "object" &&
        s !== null &&
        typeof s.id === "string" &&
        typeof s.title === "string" &&
        typeof s.content === "string" &&
        typeof s.category === "string" &&
        typeof s.updatedAt === "string"
    );
  } catch {
    return [];
  }
}

async function saveSnippets(snippets: SnippetEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(snippets));
}

function makeId(): string {
  return `snip_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5).toString(36)}`;
}

function todayIsoDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function expandPlaceholders(content: string): string {
  return content.replace(/\{\{date\}\}/g, todayIsoDate());
}

function singleLine(text: string, maxLen = 64): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean;
}

function buildSnippetDetail(snippet: SnippetEntry): string {
  const expanded = expandPlaceholders(snippet.content);
  const hasPlaceholders = snippet.content.includes("{{date}}");
  const lines = snippet.content.split("\n").length;

  return [
    `# ${snippet.title}`,
    "",
    `- **Category:** ${snippet.category}`,
    `- **Size:** ${snippet.content.length} chars · ${lines} ${lines === 1 ? "line" : "lines"}`,
    ...(hasPlaceholders ? [`- **Dynamic Placeholder:** \`{{date}}\` expands to \`${todayIsoDate()}\``] : []),
    "",
    "---",
    "",
    "```text",
    expanded,
    "```",
  ].join("\n");
}

function buildListView(snippets: SnippetEntry[], query: string): ViewResult {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const items: ListItem[] = [];

  if (/^add\s+/i.test(trimmed)) {
    const rest = trimmed.replace(/^add\s+/i, "").trim();
    const pipeIdx = rest.indexOf("|");
    if (pipeIdx > 0) {
      const title = rest.slice(0, pipeIdx).trim();
      const body = rest.slice(pipeIdx + 1).trim();
      if (title && body) {
        items.push({
          id: "action-add-snippet",
          title: `Add Snippet: "${title}"`,
          subtitle: singleLine(body),
          accessories: ["New Snippet", "↵"],
          detailMarkdown: [
            `# Create Snippet: ${title}`,
            "",
            "Press **Enter** to save this reusable template:",
            "",
            "```text",
            body,
            "```",
          ].join("\n"),
          actions: [
            {
              title: "Save Snippet",
              shortcut: "↵",
              onAction: {
                type: "callback",
                handlerId: `add:${JSON.stringify({ title, content: body })}`,
              },
            },
            {
              title: "Copy Body",
              shortcut: "Ctrl+C",
              onAction: { type: "copy", text: body },
            },
          ],
        });
      }
    } else if (rest.length > 0) {
      items.push({
        id: "action-add-from-clip",
        title: `Save Clipboard as Snippet "${rest}"`,
        subtitle: "Or type 'snip add <title> | <content>' to enter body inline",
        accessories: ["From Clipboard", "↵"],
        detailMarkdown: [
          `# Create Snippet: ${rest}`,
          "",
          "- Press **Enter** to save your current clipboard text under this title.",
          "- Or append `| <your snippet text>` to define the content inline.",
        ].join("\n"),
        actions: [
          {
            title: "Save Clipboard as Snippet",
            shortcut: "↵",
            onAction: {
              type: "callback",
              handlerId: `save_clip:${rest}`,
            },
          },
        ],
      });
    }
  } else if (trimmed.length === 0) {
    items.push({
      id: "action-save-clip-default",
      title: "Save Clipboard as New Snippet",
      subtitle: "Or type 'snip add <title> | <content>' to create a custom template",
      accessories: ["Clipboard"],
      detailMarkdown: [
        "# Text Snippets",
        "",
        `- **Saved Snippets:** ${snippets.length}`,
        "- **Create inline:** `snip add Standup | Yesterday / Today / Blockers`",
        "- **Save clipboard with title:** `snip add My Template`",
        "- **Tip:** Use `{{date}}` in any snippet to auto-fill today's date when copying.",
      ].join("\n"),
      actions: [
        {
          title: "Save Clipboard as Snippet",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: "save_clip:" },
        },
      ],
    });
  }

  const matching = lower
    ? snippets.filter(
        (s) =>
          s.title.toLowerCase().includes(lower) ||
          s.content.toLowerCase().includes(lower) ||
          s.category.toLowerCase().includes(lower)
      )
    : snippets;

  for (const snippet of matching) {
    const expanded = expandPlaceholders(snippet.content);
    const hasPlaceholder = snippet.content !== expanded;
    const actions: ListItem["actions"] = [
      {
        title: hasPlaceholder ? "Copy Snippet (Date Expanded)" : "Copy Snippet",
        shortcut: "↵",
        onAction: { type: "copy", text: expanded },
      },
    ];
    if (hasPlaceholder) {
      actions.push({
        title: "Copy Raw Template",
        shortcut: "Ctrl+R",
        onAction: { type: "copy", text: snippet.content },
      });
    }
    actions.push({
      title: "Delete Snippet",
      shortcut: "Ctrl+D",
      onAction: { type: "callback", handlerId: `delete:${snippet.id}` },
    });

    items.push({
      id: snippet.id,
      title: snippet.title,
      subtitle: singleLine(snippet.content),
      accessories: [snippet.category, `${snippet.content.length} chars`],
      detailMarkdown: buildSnippetDetail(snippet),
      actions,
    });
  }

  if (snippets.length === 0 && trimmed.length === 0) {
    items.push({
      id: "action-restore-starters",
      title: "Restore Starter Snippets",
      subtitle: "Re-add the 6 built-in starter templates",
      accessories: ["Reset"],
      detailMarkdown: "Restore the default starter snippets (Meeting Follow-Up, Email Sign-Off, Address Template, Markdown Table, Bug Report, PR Checklist).",
      actions: [
        {
          title: "Restore Starter Snippets",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: "restore_starters" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Search snippets or type 'add <title> | <content>'...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const snippets = await loadSnippets();
  return buildListView(snippets, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const snippets = await loadSnippets();

  if (handlerId.startsWith("add:")) {
    try {
      const payload = JSON.parse(handlerId.slice("add:".length)) as {
        title: string;
        content: string;
      };
      const title = payload.title.trim();
      const content = payload.content.trim();
      if (!title || !content) {
        host.toast("Snippet title and content are required", "failure");
        return buildListView(snippets, context.query);
      }
      const entry: SnippetEntry = {
        id: makeId(),
        title,
        content,
        category: "Custom",
        updatedAt: new Date().toISOString(),
      };
      const updated = [entry, ...snippets];
      await saveSnippets(updated);
      host.toast(`Saved snippet "${title}"`, "success");
      return buildListView(updated, "");
    } catch {
      host.toast("Could not save snippet", "failure");
      return buildListView(snippets, context.query);
    }
  }

  if (handlerId.startsWith("save_clip:")) {
    const customTitle = handlerId.slice("save_clip:".length).trim();
    const clip = (await host.clipboard.readText()).trim();
    if (!clip) {
      host.toast("Clipboard is empty", "failure");
      return buildListView(snippets, context.query);
    }
    const title = customTitle || singleLine(clip, 36);
    const entry: SnippetEntry = {
      id: makeId(),
      title,
      content: clip,
      category: "Clipboard",
      updatedAt: new Date().toISOString(),
    };
    const updated = [entry, ...snippets];
    await saveSnippets(updated);
    host.toast(`Saved clipboard as "${title}"`, "success");
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("delete:")) {
    const id = handlerId.slice("delete:".length);
    const updated = snippets.filter((s) => s.id !== id);
    await saveSnippets(updated);
    host.toast("Snippet deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId === "restore_starters") {
    const starters = createStarterSnippets();
    await saveSnippets(starters);
    host.toast("Restored starter snippets", "success");
    return buildListView(starters, "");
  }

  return buildListView(snippets, context.query);
}
