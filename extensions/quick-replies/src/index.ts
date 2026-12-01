import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface ReplyTemplate {
  id: string;
  title: string;
  category: string;
  body: string;
}

const STORAGE_KEY = "quick_replies_v1";

const DEFAULT_REPLIES: ReplyTemplate[] = [
  {
    id: "tpl_late_5",
    title: "Running 5 Minutes Late",
    category: "Schedule",
    body: "Hi! Running about 5 minutes behind schedule — on my way now and will be right there. Thanks for your patience!",
  },
  {
    id: "tpl_followup",
    title: "Meeting Follow-Up",
    category: "Work",
    body: "Thanks so much for your time today! Here is a quick recap of our next steps:\n\n- Action item 1:\n- Action item 2:\n\nPlease let me know if I missed anything or if you'd like to adjust the timeline.",
  },
  {
    id: "tpl_decline",
    title: "Polite Decline",
    category: "Etiquette",
    body: "Thank you so much for thinking of me and reaching out. Unfortunately, my schedule is full right now so I'll have to pass this time, but I'd love to stay in touch for future opportunities!",
  },
  {
    id: "tpl_thank_you",
    title: "Thank You Note",
    category: "Personal",
    body: "Just wanted to send a quick note to say thank you! I really appreciate your help and generosity — it made a big difference.",
  },
  {
    id: "tpl_ooo",
    title: "Out of Office",
    category: "Email",
    body: "Thanks for your message! I am currently out of the office with limited access to email and will respond when I return. If this is urgent, please reach out to my team directly.",
  },
  {
    id: "tpl_contact",
    title: "Address / Contact Card",
    category: "Info",
    body: "Here are my contact details:\nName: [Your Name]\nEmail: [you@example.com]\nPhone: [(555) 123-4567]\nAddress: [Street, City, State ZIP]",
  },
];

function makeReplyId(): string {
  return `rep_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

async function loadReplies(): Promise<ReplyTemplate[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (raw === null) {
    await saveReplies(DEFAULT_REPLIES);
    return DEFAULT_REPLIES;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (r): r is ReplyTemplate =>
          typeof r === "object" &&
          r !== null &&
          typeof r.id === "string" &&
          typeof r.title === "string" &&
          typeof r.body === "string"
      )
      .map((r) => ({
        id: r.id,
        title: r.title,
        category: typeof r.category === "string" ? r.category : "Custom",
        body: r.body,
      }));
  } catch {
    return [];
  }
}

async function saveReplies(templates: ReplyTemplate[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(templates));
}

function previewText(body: string): string {
  const single = body.replace(/\s+/g, " ").trim();
  return single.length > 74 ? `${single.slice(0, 74)}…` : single;
}

function buildListView(templates: ReplyTemplate[], query: string): ViewResult {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const items: ListItem[] = [];

  // Parse "add <Title> | <Message>"
  const addMatch = trimmed.match(/^add\s+([^|]+?)\s*\|\s*([\s\S]+)$/i);
  if (addMatch) {
    const title = addMatch[1].trim();
    const body = addMatch[2].trim();
    if (title && body) {
      items.push({
        id: "action-add-reply",
        title: `Save Quick Reply: "${title}"`,
        subtitle: previewText(body),
        accessories: ["New Reply", "↵"],
        detailMarkdown: [
          `# New Quick Reply: ${title}`,
          "",
          "Press **Enter** to save this template:",
          "",
          "---",
          "",
          body,
        ].join("\n"),
        actions: [
          {
            title: "Save Quick Reply",
            shortcut: "↵",
            onAction: {
              type: "callback",
              handlerId: `add:${title}|${body}`,
            },
          },
          {
            title: "Copy Draft Text",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: body },
          },
          {
            title: "Share Draft Now",
            shortcut: "Ctrl+S",
            onAction: {
              type: "intent",
              action: "android.intent.action.SEND",
              mimeType: "text/plain",
              extras: {
                "android.intent.extra.SUBJECT": title,
                "android.intent.extra.TEXT": body,
              },
            },
          },
        ],
      });
    }
  } else if (/^add(?:\s|$)/i.test(trimmed)) {
    items.push({
      id: "hint-add-reply",
      title: "Add a Custom Quick Reply",
      subtitle: "Syntax: reply add <Title> | <Message>",
      accessories: ["Format"],
      detailMarkdown: [
        "# Create a Custom Reply Template",
        "",
        "Use a vertical bar `|` to separate the title and message:",
        "",
        "```",
        "reply add On My Way | Heading out now, ETA 15 minutes!",
        "```",
        "",
        "Once saved, press **Enter** to copy or **Ctrl+S** to share directly via SMS, chat, or email.",
      ].join("\n"),
      actions: [
        {
          title: "Copy Example Command",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: "reply add On My Way | Heading out now, ETA 15 minutes!",
          },
        },
      ],
    });
  }

  const matching =
    lower.length === 0 || addMatch
      ? templates
      : templates.filter(
          (t) =>
            t.title.toLowerCase().includes(lower) ||
            t.body.toLowerCase().includes(lower) ||
            t.category.toLowerCase().includes(lower)
        );

  for (const tpl of matching) {
    const wordCount = tpl.body.trim().split(/\s+/).filter(Boolean).length;
    items.push({
      id: tpl.id,
      title: tpl.title,
      subtitle: previewText(tpl.body),
      accessories: [tpl.category, `${wordCount}w`],
      detailMarkdown: [
        `# ${tpl.title}`,
        "",
        `> Category: **${tpl.category}** · ${wordCount} words`,
        "",
        "---",
        "",
        tpl.body,
        "",
        "---",
        "_Press **Enter** to Copy, or **Ctrl+S** to Send via Share / Email._",
      ].join("\n"),
      actions: [
        {
          title: "Copy Reply",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: tpl.body,
          },
        },
        {
          title: "Send via Share / Email",
          shortcut: "Ctrl+S",
          onAction: {
            type: "intent",
            action: "android.intent.action.SEND",
            mimeType: "text/plain",
            extras: {
              "android.intent.extra.SUBJECT": tpl.title,
              "android.intent.extra.TEXT": tpl.body,
            },
          },
        },
        {
          title: "Delete Reply",
          shortcut: "Ctrl+D",
          onAction: {
            type: "callback",
            handlerId: `delete:${tpl.id}`,
          },
        },
      ],
    });
  }

  if (trimmed.length === 0) {
    items.push({
      id: "action-manage-replies",
      title: "Add Custom Reply or Restore Defaults",
      subtitle: "Type 'reply add <Title> | <Message>' to save a new template",
      accessories: [`${templates.length} saved`],
      detailMarkdown: [
        "# Quick Replies Tips",
        "",
        "- **Copy:** Press **Enter** on any reply template.",
        "- **Share / Email:** Press **Ctrl+S** to launch Android Share sheet (`android.intent.action.SEND`).",
        "- **Add Custom:** Type `reply add <Title> | <Message>`.",
        "- **Delete:** Press **Ctrl+D** on any template.",
      ].join("\n"),
      actions: [
        {
          title: "Restore Missing Default Replies",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: "restore_defaults",
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Search replies or type 'add <Title> | <Message>'...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const templates = await loadReplies();
  return buildListView(templates, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const templates = await loadReplies();

  if (handlerId.startsWith("add:")) {
    const payload = handlerId.slice(4);
    const sep = payload.indexOf("|");
    if (sep < 0) {
      host.toast("Invalid reply format", "failure");
      return buildListView(templates, context.query);
    }
    const title = payload.slice(0, sep).trim();
    const body = payload.slice(sep + 1).trim();
    if (!title || !body) {
      host.toast("Title and message cannot be empty", "failure");
      return buildListView(templates, context.query);
    }

    const newReply: ReplyTemplate = {
      id: makeReplyId(),
      title,
      category: "Custom",
      body,
    };
    const updated = [newReply, ...templates];
    await saveReplies(updated);
    host.toast(`Saved reply "${title}"`, "success");
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("delete:")) {
    const targetId = handlerId.slice(7);
    const updated = templates.filter((t) => t.id !== targetId);
    await saveReplies(updated);
    host.toast("Reply deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId === "restore_defaults") {
    const existingTitles = new Set(templates.map((t) => t.title.toLowerCase()));
    const missing = DEFAULT_REPLIES.filter(
      (d) => !existingTitles.has(d.title.toLowerCase())
    );
    const updated = [...templates, ...missing];
    await saveReplies(updated);
    host.toast(
      missing.length > 0
        ? `Restored ${missing.length} default reply template(s)`
        : "All default templates are already present",
      "success"
    );
    return buildListView(updated, "");
  }

  return buildListView(templates, context.query);
}
