import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface CreatorShortcut {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  category: string;
  keywords: string[];
  details: string;
}

const CREATORS: CreatorShortcut[] = [
  {
    id: "new-google-doc",
    title: "New Google Doc",
    subtitle: "docs.new — Create a blank Google Document",
    url: "https://docs.new",
    category: "Google Workspace",
    keywords: ["doc", "docs", "document", "write", "writer", "word", "google"],
    details: "Opens a fresh blank **Google Doc** directly in your active Google account.",
  },
  {
    id: "new-google-sheet",
    title: "New Google Sheet",
    subtitle: "sheets.new — Create a blank Google Spreadsheet",
    url: "https://sheets.new",
    category: "Google Workspace",
    keywords: ["sheet", "sheets", "spreadsheet", "excel", "table", "csv", "data", "google"],
    details: "Opens a fresh blank **Google Sheet** ready for formulas, tables, and charts.",
  },
  {
    id: "new-google-slides",
    title: "New Google Slides",
    subtitle: "slides.new — Create a blank Google Slides presentation",
    url: "https://slides.new",
    category: "Google Workspace",
    keywords: ["slide", "slides", "deck", "presentation", "ppt", "powerpoint", "google"],
    details: "Creates a new **Google Slides** presentation deck in one keystroke.",
  },
  {
    id: "new-google-meet",
    title: "New Google Meet",
    subtitle: "meet.new — Start an instant Google Meet video call",
    url: "https://meet.new",
    category: "Google Workspace",
    keywords: ["meet", "meeting", "video", "call", "conference", "zoom", "google"],
    details: "Starts an instant **Google Meet** room with a shareable meeting link.",
  },
  {
    id: "new-google-form",
    title: "New Google Form",
    subtitle: "forms.new — Create a survey, quiz, or questionnaire",
    url: "https://forms.new",
    category: "Google Workspace",
    keywords: ["form", "forms", "survey", "quiz", "poll", "questionnaire", "google"],
    details: "Opens a blank **Google Form** for collecting responses and feedback.",
  },
  {
    id: "new-calendar-event",
    title: "New Calendar Event",
    subtitle: "cal.new — Schedule a new Google Calendar event",
    url: "https://cal.new",
    category: "Google Workspace",
    keywords: ["cal", "calendar", "event", "schedule", "appointment", "invite", "google"],
    details: "Opens the **Google Calendar** event composer to schedule a meeting or reminder.",
  },
  {
    id: "new-google-keep",
    title: "New Google Keep Note",
    subtitle: "keep.new — Capture a quick note or checklist in Keep",
    url: "https://keep.new",
    category: "Google Workspace",
    keywords: ["keep", "note", "notes", "memo", "checklist", "todo", "google"],
    details: "Opens **Google Keep** with a new note composer focused and ready.",
  },
  {
    id: "new-google-site",
    title: "New Google Site",
    subtitle: "sites.new — Build a new Google Sites webpage",
    url: "https://sites.new",
    category: "Google Workspace",
    keywords: ["site", "sites", "web", "website", "page", "intranet", "google"],
    details: "Launches a blank **Google Sites** project for wikis, portfolios, or team hubs.",
  },
  {
    id: "new-google-drawing",
    title: "New Drawing",
    subtitle: "drawings.new — Create a diagram or sketch in Google Drawings",
    url: "https://drawings.new",
    category: "Google Workspace",
    keywords: ["drawing", "drawings", "draw", "diagram", "sketch", "canvas", "google"],
    details: "Opens a blank **Google Drawings** canvas for quick diagrams and flowcharts.",
  },
  {
    id: "new-figma-file",
    title: "New Figma File",
    subtitle: "figma.new — Create a new Figma design canvas",
    url: "https://figma.new",
    category: "Design",
    keywords: ["figma", "design", "ui", "ux", "wireframe", "mockup", "prototype"],
    details: "Creates a new blank **Figma** design file in your browser.",
  },
  {
    id: "new-github-repo",
    title: "New GitHub Repo",
    subtitle: "repo.new — Initialize a new GitHub repository",
    url: "https://repo.new",
    category: "Developer",
    keywords: ["github", "repo", "repository", "git", "code", "project"],
    details: "Opens GitHub's **Create a new repository** form immediately.",
  },
  {
    id: "new-notion-page",
    title: "New Notion Page",
    subtitle: "notion.new — Create a new page in your Notion workspace",
    url: "https://notion.new",
    category: "Productivity",
    keywords: ["notion", "wiki", "page", "doc", "notes", "workspace"],
    details: "Creates a fresh page directly inside your **Notion** workspace.",
  },
];

function buildDetailMarkdown(item: CreatorShortcut): string {
  return [
    `# ${item.title}`,
    "",
    item.details,
    "",
    "| Field | Value |",
    "| :--- | :--- |",
    `| **Category** | ${item.category} |`,
    `| **Shortcut URL** | \`${item.url}\` |`,
    "",
    "- Press **Enter** to open immediately.",
    "- Press **Ctrl+C** to copy the `.new` shortcut URL.",
  ].join("\n");
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const tokens = context.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered =
    tokens.length === 0
      ? CREATORS
      : CREATORS.filter((item) => {
          const hay = `${item.title} ${item.subtitle} ${item.category} ${item.url} ${item.keywords.join(" ")}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        });

  const items: ListItem[] = filtered.map((item) => ({
    id: item.id,
    title: item.title,
    subtitle: item.subtitle,
    accessories: [item.category, "↵"],
    detailMarkdown: buildDetailMarkdown(item),
    actions: [
      {
        title: `Open ${item.title}`,
        shortcut: "↵",
        onAction: {
          type: "openUrl",
          url: item.url,
        },
      },
      {
        title: "Copy Shortcut URL",
        shortcut: "Ctrl+C",
        onAction: {
          type: "copy",
          text: item.url,
        },
      },
    ],
  }));

  if (items.length === 0) {
    items.push({
      id: "new-no-match",
      title: `No creator matching "${context.query.trim()}"`,
      subtitle: "Try: doc, sheet, slides, meet, form, cal, keep, site, drawing, figma, repo, notion",
      accessories: ["Tip"],
      detailMarkdown: [
        "# Workspace Create",
        "",
        "Supported `.new` shortcuts:",
        "",
        ...CREATORS.map((c) => `- **${c.title}** — \`${c.url}\``),
      ].join("\n"),
      actions: [
        {
          title: "Open New Google Doc",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://docs.new",
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Create new Doc, Sheet, Slides, Meet, Figma, Repo, Notion...",
    items,
  };
}
