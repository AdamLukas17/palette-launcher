import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface CopyPreset {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  primaryText: string;
  altTitle?: string;
  altText?: string;
  jsonText?: string;
  tags: string[];
}

const FULL_NAMES: string[] = [
  "Maya Lin",
  "Devon Alverez",
  "Priya Nair",
  "Jonas Lindqvist",
  "Tessa Okafor",
  "Kenji Takahashi",
  "Elena Rossi",
  "Marcus Vance",
  "Nadia Benali",
  "Liam Gallagher",
  "Hannah Park",
  "Mateo Silva",
];

const JOB_TITLES_COMPANIES: Array<{ role: string; company: string }> = [
  { role: "Staff Product Designer", company: "Northstar Labs" },
  { role: "Principal Frontend Engineer", company: "Kestrel Cloud" },
  { role: "VP of Design Systems", company: "Vela Systems" },
  { role: "Lead UX Researcher", company: "Cinder Health" },
  { role: "Head of Product", company: "Meridian Pay" },
  { role: "Design Engineer", company: "Foundry AI" },
  { role: "Senior Brand Designer", company: "Studio Solis" },
  { role: "Director of Engineering", company: "Harbor Data" },
  { role: "Product Manager, Growth", company: "Looma Commerce" },
  { role: "Creative Technologist", company: "Aperture Works" },
];

const WORK_EMAILS: string[] = [
  "maya.lin@northstarlabs.example",
  "devon.alverez@kestrelcloud.example",
  "priya.nair@velasystems.example",
  "jonas.lindqvist@cinderhealth.example",
  "tessa.okafor@meridianpay.example",
  "kenji.takahashi@foundryai.example",
  "elena.rossi@studiosolis.example",
  "marcus.vance@harbordata.example",
  "nadia.benali@loomacommerce.example",
  "hannah.park@apertureworks.example",
];

const PHONE_NUMBERS: string[] = [
  "+1 (415) 555-0148",
  "+1 (212) 555-0192",
  "+1 (206) 555-0137",
  "+1 (512) 555-0184",
  "+44 20 7946 0183",
  "+49 30 5557 0129",
  "+1 (312) 555-0165",
  "+1 (617) 555-0114",
];

const STREET_ADDRESSES: string[] = [
  "742 Valencia St, Suite 4B, San Francisco, CA 94110",
  "218 Mercer St, Floor 6, New York, NY 10012",
  "1405 NW Everett St, Portland, OR 97209",
  "812 Congress Ave, Suite 900, Austin, TX 78701",
  "48 Redchurch St, Shoreditch, London E2 7DP, UK",
  "Torstrasse 114, 10119 Berlin, Germany",
  "350 N Clark St, Suite 1200, Chicago, IL 60654",
  "95 Boylston St, Boston, MA 02116",
];

const SAAS_KPIS: Array<{ label: string; value: string; delta: string }> = [
  { label: "Monthly Recurring Revenue", value: "$148,920", delta: "+14.2% MoM" },
  { label: "Net Revenue Retention", value: "118.4%", delta: "+3.1 pts" },
  { label: "Active Workspaces", value: "12,480", delta: "+9.8% vs last 30d" },
  { label: "Trial-to-Paid Conversion", value: "24.6%", delta: "+2.4 pts" },
  { label: "Median API Latency (P50)", value: "38 ms", delta: "-11 ms faster" },
  { label: "Monthly Logo Churn", value: "1.12%", delta: "-0.34 pts" },
  { label: "Weekly Active Teams", value: "4,312", delta: "+18.5% QoQ" },
  { label: "Support First Response", value: "6m 14s", delta: "99.2% SLA met" },
];

const PRODUCT_CARDS: Array<{ title: string; badge: string; description: string }> = [
  {
    title: "Instant Design Tokens Sync",
    badge: "Design Ops",
    description:
      "Publish color, spacing, and typography updates directly from your workspace to CSS and Compose with zero manual handoff.",
  },
  {
    title: "Branching & Visual Diffs",
    badge: "Workflow",
    description:
      "Review layout changes side-by-side before merging so your team ships pixel-accurate updates without breaking shared components.",
  },
  {
    title: "Offline-First Command Bar",
    badge: "Performance",
    description:
      "Jump to any file, preset, or inspection tool in under 15 milliseconds with keyboard-first shortcuts and zero cloud latency.",
  },
  {
    title: "Automated Contrast Guardrails",
    badge: "Accessibility",
    description:
      "Catch WCAG AA and AAA contrast regressions early while editing theme palettes across light, dark, and high-contrast surfaces.",
  },
  {
    title: "Real-Time Telemetry Canvas",
    badge: "Analytics",
    description:
      "Track adoption, activation funnels, and retention cohorts in a single unified view built for product and design teams.",
  },
  {
    title: "Role-Based Approval Gates",
    badge: "Security",
    description:
      "Protect production releases with granular workspace permissions, audit logs, and one-click rollback snapshots.",
  },
];

const TESTIMONIALS: Array<{ quote: string; author: string; role: string }> = [
  {
    quote:
      "We cut our design-to-engineering handoff time in half during the first sprint. Every spacing token and type scale matches production out of the box.",
    author: "Maya Lin",
    role: "Staff Product Designer, Northstar Labs",
  },
  {
    quote:
      "Having realistic microcopy and contrast checks directly in our launcher keeps our team in flow—we rarely leave the keyboard anymore.",
    author: "Jonas Lindqvist",
    role: "VP of Design Systems, Vela Systems",
  },
  {
    quote:
      "Our onboarding conversion jumped 19% after tightening empty-state copy and streamlining our checkout hierarchy using these templates.",
    author: "Tessa Okafor",
    role: "Head of Product, Meridian Pay",
  },
  {
    quote:
      "Clean, fast, and thoughtfully crafted. It feels like software built by people who actually care about typography and craft.",
    author: "Kenji Takahashi",
    role: "Design Engineer, Foundry AI",
  },
  {
    quote:
      "We migrated 40+ legacy dashboards in three weeks. Developers love the copy-ready tokens and designers love the consistency.",
    author: "Elena Rossi",
    role: "Director of Product Design, Studio Solis",
  },
  {
    quote:
      "No fluff, no bloated menus—just crisp data and instant feedback whenever we iterate on a new release.",
    author: "Marcus Vance",
    role: "Director of Engineering, Harbor Data",
  },
];

const EMPTY_STATES: Array<{ context: string; heading: string; body: string; cta: string }> = [
  {
    context: "Projects",
    heading: "No projects yet",
    body: "Create your first workspace project to organize designs, tokens, and release milestones in one place.",
    cta: "New Project",
  },
  {
    context: "Search Results",
    heading: "No matching items",
    body: "Try a broader keyword, check your spelling, or clear active filters to view everything in this workspace.",
    cta: "Clear Filters",
  },
  {
    context: "Notifications",
    heading: "You're all caught up",
    body: "Mentions, review requests, and deployment updates will appear here as your team collaborates.",
    cta: "Notification Settings",
  },
  {
    context: "Analytics",
    heading: "Waiting for first events",
    body: "Connect your app SDK or send a test event to start tracking live sessions and conversion trends.",
    cta: "View Setup Guide",
  },
  {
    context: "Team Members",
    heading: "Invite your teammates",
    body: "Collaborate faster by adding designers, engineers, and reviewers with role-based workspace access.",
    cta: "Invite Members",
  },
  {
    context: "Saved Items",
    heading: "Nothing bookmarked yet",
    body: "Star components, palettes, or specs you revisit often to keep them pinned for quick keyboard access.",
    cta: "Browse Library",
  },
];

const ERROR_TOASTS: string[] = [
  "Couldn't save changes. Check your connection and try again.",
  "Upload failed — file exceeds the 25 MB limit.",
  "Session expired. Sign in again to keep editing.",
  "That email is already linked to another workspace.",
  "Permission denied. Ask a workspace admin for edit access.",
  "Rate limit reached. Please wait 30 seconds before retrying.",
];

const SUCCESS_TOASTS: string[] = [
  "Changes saved and synced across your workspace.",
  "Invite sent to 3 team members.",
  "Design tokens exported to clipboard.",
  "Project archived. You can restore it anytime from Settings.",
  "Webhook verified and active.",
  "Password updated successfully.",
];

const BUTTON_GROUPS: Array<{ group: string; labels: string[] }> = [
  {
    group: "Primary Actions",
    labels: [
      "Create Workspace",
      "Save Changes",
      "Publish Update",
      "Continue to Checkout",
      "Start Free Trial",
      "Export Tokens",
    ],
  },
  {
    group: "Secondary Actions",
    labels: [
      "Save as Draft",
      "Preview Layout",
      "Duplicate Item",
      "Download CSV",
      "Reset to Defaults",
      "Skip for Now",
    ],
  },
  {
    group: "Destructive Actions",
    labels: [
      "Delete Project",
      "Revoke API Key",
      "Remove Member",
      "Discard Draft",
      "Cancel Subscription",
      "Clear History",
    ],
  },
  {
    group: "Onboarding & Empty States",
    labels: [
      "Get Started",
      "Connect GitHub",
      "Import from Figma",
      "Invite Teammates",
      "Explore Templates",
      "Book a Demo",
    ],
  },
];

const LOREM_SENTENCES: string[] = [
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
  "Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
  "Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam.",
  "Eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.",
  "Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores.",
  "Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet, consectetur, adipisci velit.",
  "Ut enim ad minima veniam, quis nostrum exercitationem ullam corporis suscipit laboriosam, nisi ut aliquid ex ea commodi.",
  "Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae consequatur.",
];

const LOREM_PARAGRAPHS: string[] = [
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
  "Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo. Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit.",
  "At vero eos et accusamus et iusto odio dignissimos ducimus qui blanditiis praesentium voluptatum deleniti atque corrupti quos dolores et quas molestias excepturi sint occaecati cupiditate non provident, similique sunt in culpa qui officia deserunt mollitia animi.",
  "Temporibus autem quibusdam et aut officiis debitis aut rerum necessitatibus saepe eveniet ut et voluptates repudiandae sint et molestiae non recusandae. Itaque earum rerum hic tenetur a sapiente delectus, ut aut reiciendis voluptatibus maiores alias consequatur.",
  "Nam libero tempore, cum soluta nobis est eligendi optio cumque nihil impedit quo minus id quod maxime placeat facere possimus, omnis voluptas assumenda est, omnis dolor repellendus. Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae.",
];

function takeCycling<T>(arr: T[], count: number): T[] {
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    out.push(arr[i % arr.length]);
  }
  return out;
}

function generateLoremParagraphs(count: number): string {
  const n = Math.max(1, Math.min(10, count));
  return takeCycling(LOREM_PARAGRAPHS, n).join("\n\n");
}

function generateLoremSentences(count: number): string {
  const n = Math.max(1, Math.min(15, count));
  return takeCycling(LOREM_SENTENCES, n).join(" ");
}

function previewSnippet(text: string): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > 82 ? `${oneLine.slice(0, 82)}…` : oneLine;
}

function buildDetailMarkdown(
  title: string,
  category: string,
  body: string,
  extra?: string
): string {
  return [
    `# ${title}`,
    `**Category:** ${category} · **Length:** ${body.length} chars`,
    extra ? `_${extra}_` : "",
    "",
    "```text",
    body,
    "```",
    "",
    "Press **Enter** to copy immediately.",
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}

function buildPresetListItem(preset: CopyPreset): ListItem {
  const actions: Action[] = [
    {
      title: `Copy ${preset.title}`,
      shortcut: "Enter",
      onAction: { type: "copy", text: preset.primaryText },
    },
  ];
  if (preset.altTitle && preset.altText) {
    actions.push({
      title: preset.altTitle,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: preset.altText },
    });
  }
  if (preset.jsonText) {
    actions.push({
      title: "Copy as JSON",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: preset.jsonText },
    });
  }

  return {
    id: preset.id,
    title: preset.title,
    subtitle: preset.subtitle,
    accessories: [preset.category, "Copy ↵"],
    detailMarkdown: buildDetailMarkdown(preset.title, preset.category, preset.primaryText),
    actions,
  };
}

function buildAllPresets(requestedCount?: number): CopyPreset[] {
  const nList = requestedCount ? Math.max(1, Math.min(12, requestedCount)) : 6;
  const nShort = requestedCount ? Math.max(1, Math.min(6, requestedCount)) : 3;

  const namesSlice = takeCycling(FULL_NAMES, nList);
  const rolesSlice = takeCycling(JOB_TITLES_COMPANIES, nList);
  const emailsSlice = takeCycling(WORK_EMAILS, nList);
  const phonesSlice = takeCycling(PHONE_NUMBERS, nList);
  const addrSlice = takeCycling(STREET_ADDRESSES, Math.min(nList, 8));
  const kpiSlice = takeCycling(SAAS_KPIS, nList);
  const cardsSlice = takeCycling(PRODUCT_CARDS, nShort);
  const testiSlice = takeCycling(TESTIMONIALS, nShort);

  const presets: CopyPreset[] = [
    {
      id: "names-list",
      category: "People",
      title: `Realistic Full Names (${namesSlice.length})`,
      subtitle: namesSlice.slice(0, 4).join(" · "),
      primaryText: namesSlice.join("\n"),
      altTitle: "Copy Single Name",
      altText: namesSlice[0],
      jsonText: JSON.stringify(namesSlice, null, 2),
      tags: ["name", "names", "person", "people", "user", "avatar", "profile"],
    },
    {
      id: "jobs-companies",
      category: "People",
      title: `Job Titles & Companies (${rolesSlice.length})`,
      subtitle: `${rolesSlice[0].role} · ${rolesSlice[0].company}`,
      primaryText: rolesSlice.map((r) => `${r.role} · ${r.company}`).join("\n"),
      altTitle: "Copy Single Role & Company",
      altText: `${rolesSlice[0].role} at ${rolesSlice[0].company}`,
      jsonText: JSON.stringify(rolesSlice, null, 2),
      tags: ["job", "jobs", "title", "titles", "role", "company", "companies", "work", "bio"],
    },
    {
      id: "work-emails",
      category: "Contact",
      title: `Work Email Addresses (${emailsSlice.length})`,
      subtitle: emailsSlice.slice(0, 2).join(" · "),
      primaryText: emailsSlice.join("\n"),
      altTitle: "Copy Single Work Email",
      altText: emailsSlice[0],
      jsonText: JSON.stringify(emailsSlice, null, 2),
      tags: ["email", "emails", "mail", "contact", "login", "form"],
    },
    {
      id: "phone-numbers",
      category: "Contact",
      title: `Phone Numbers (${phonesSlice.length})`,
      subtitle: phonesSlice.slice(0, 3).join(" · "),
      primaryText: phonesSlice.join("\n"),
      altTitle: "Copy Single Phone Number",
      altText: phonesSlice[0],
      jsonText: JSON.stringify(phonesSlice, null, 2),
      tags: ["phone", "phones", "tel", "mobile", "number", "contact"],
    },
    {
      id: "street-addresses",
      category: "Contact",
      title: `Street Addresses (${addrSlice.length})`,
      subtitle: addrSlice[0],
      primaryText: addrSlice.join("\n"),
      altTitle: "Copy Single Address",
      altText: addrSlice[0],
      jsonText: JSON.stringify(addrSlice, null, 2),
      tags: ["address", "addresses", "street", "shipping", "billing", "location", "city"],
    },
    {
      id: "saas-kpis",
      category: "SaaS",
      title: `SaaS KPIs & Dashboard Metrics (${kpiSlice.length})`,
      subtitle: kpiSlice
        .slice(0, 3)
        .map((k) => `${k.label}: ${k.value} (${k.delta})`)
        .join(" · "),
      primaryText: kpiSlice.map((k) => `${k.label}: ${k.value} (${k.delta})`).join("\n"),
      altTitle: "Copy Top KPI Line",
      altText: `${kpiSlice[0].label}: ${kpiSlice[0].value} (${kpiSlice[0].delta})`,
      jsonText: JSON.stringify(kpiSlice, null, 2),
      tags: ["saas", "kpi", "kpis", "metric", "metrics", "dashboard", "stats", "revenue", "mrr"],
    },
    {
      id: "product-cards",
      category: "Product",
      title: `Product Card Titles & Descriptions (${cardsSlice.length})`,
      subtitle: `${cardsSlice[0].title} — ${previewSnippet(cardsSlice[0].description)}`,
      primaryText: cardsSlice
        .map((c) => `${c.title} [${c.badge}]\n${c.description}`)
        .join("\n\n"),
      altTitle: "Copy Single Feature Card",
      altText: `${cardsSlice[0].title}\n${cardsSlice[0].description}`,
      jsonText: JSON.stringify(cardsSlice, null, 2),
      tags: ["product", "card", "cards", "feature", "features", "saas", "landing", "bento"],
    },
    {
      id: "testimonials",
      category: "Social Proof",
      title: `Customer Testimonials (${testiSlice.length})`,
      subtitle: `"${previewSnippet(testiSlice[0].quote)}" — ${testiSlice[0].author}`,
      primaryText: testiSlice
        .map((t) => `"${t.quote}"\n— ${t.author}, ${t.role}`)
        .join("\n\n"),
      altTitle: "Copy Single Testimonial",
      altText: `"${testiSlice[0].quote}" — ${testiSlice[0].author}, ${testiSlice[0].role}`,
      jsonText: JSON.stringify(testiSlice, null, 2),
      tags: ["testimonial", "testimonials", "quote", "quotes", "review", "reviews", "customer"],
    },
    {
      id: "empty-states",
      category: "UX Microcopy",
      title: `Empty-State Microcopy (${EMPTY_STATES.length} screens)`,
      subtitle: `${EMPTY_STATES[0].heading} — ${previewSnippet(EMPTY_STATES[0].body)}`,
      primaryText: EMPTY_STATES.map(
        (e) => `[${e.context}]\n${e.heading}\n${e.body}\nCTA: ${e.cta}`
      ).join("\n\n"),
      altTitle: "Copy Single Empty State",
      altText: `${EMPTY_STATES[0].heading}\n${EMPTY_STATES[0].body}\n[${EMPTY_STATES[0].cta}]`,
      jsonText: JSON.stringify(EMPTY_STATES, null, 2),
      tags: ["empty", "empty-state", "microcopy", "ux", "zero", "placeholder", "onboarding"],
    },
    {
      id: "error-toasts",
      category: "UX Microcopy",
      title: `Error Toast Messages (${ERROR_TOASTS.length})`,
      subtitle: ERROR_TOASTS[0],
      primaryText: ERROR_TOASTS.join("\n"),
      altTitle: "Copy Single Error Message",
      altText: ERROR_TOASTS[0],
      jsonText: JSON.stringify(ERROR_TOASTS, null, 2),
      tags: ["error", "errors", "toast", "toasts", "alert", "validation", "warning", "microcopy"],
    },
    {
      id: "success-toasts",
      category: "UX Microcopy",
      title: `Success Toast Messages (${SUCCESS_TOASTS.length})`,
      subtitle: SUCCESS_TOASTS[0],
      primaryText: SUCCESS_TOASTS.join("\n"),
      altTitle: "Copy Single Success Toast",
      altText: SUCCESS_TOASTS[0],
      jsonText: JSON.stringify(SUCCESS_TOASTS, null, 2),
      tags: ["success", "toast", "toasts", "confirmation", "saved", "alert", "microcopy"],
    },
    {
      id: "button-labels",
      category: "UX Microcopy",
      title: "Button & CTA Labels (Primary / Secondary / Destructive)",
      subtitle: BUTTON_GROUPS[0].labels.slice(0, 4).join(" · "),
      primaryText: BUTTON_GROUPS.map(
        (g) => `${g.group}:\n${g.labels.map((l) => `- ${l}`).join("\n")}`
      ).join("\n\n"),
      altTitle: "Copy Primary CTA Labels Only",
      altText: BUTTON_GROUPS[0].labels.join("\n"),
      jsonText: JSON.stringify(BUTTON_GROUPS, null, 2),
      tags: ["button", "buttons", "cta", "label", "labels", "action", "microcopy"],
    },
  ];

  return presets;
}

function buildDynamicLoremItems(count: number, unit: "paragraphs" | "sentences" | "both"): ListItem[] {
  const items: ListItem[] = [];
  if (unit === "paragraphs" || unit === "both") {
    const pText = generateLoremParagraphs(count);
    const label = `${count} ${count === 1 ? "Paragraph" : "Paragraphs"} of Lorem Ipsum`;
    items.push({
      id: `lorem-p-${count}`,
      title: label,
      subtitle: previewSnippet(pText),
      accessories: [`${count}p`, `${pText.split(/\s+/).length}w`, "Copy ↵"],
      detailMarkdown: buildDetailMarkdown(label, "Lorem Ipsum", pText),
      actions: [
        {
          title: `Copy ${count} ${count === 1 ? "Paragraph" : "Paragraphs"}`,
          shortcut: "Enter",
          onAction: { type: "copy", text: pText },
        },
        {
          title: "Copy as HTML <p> Tags",
          shortcut: "Ctrl+1",
          onAction: {
            type: "copy",
            text: pText
              .split("\n\n")
              .map((p) => `<p>${p}</p>`)
              .join("\n"),
          },
        },
      ],
    });
  }
  if (unit === "sentences" || unit === "both") {
    const sText = generateLoremSentences(count);
    const label = `${count} ${count === 1 ? "Sentence" : "Sentences"} of Lorem Ipsum`;
    items.push({
      id: `lorem-s-${count}`,
      title: label,
      subtitle: previewSnippet(sText),
      accessories: [`${count}s`, `${sText.split(/\s+/).length}w`, "Copy ↵"],
      detailMarkdown: buildDetailMarkdown(label, "Lorem Ipsum", sText),
      actions: [
        {
          title: `Copy ${count} ${count === 1 ? "Sentence" : "Sentences"}`,
          shortcut: "Enter",
          onAction: { type: "copy", text: sText },
        },
      ],
    });
  }
  return items;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const raw = (ctx.query || "").trim();
  const lower = raw.toLowerCase();
  const items: ListItem[] = [];

  // Parse leading/embedded count like "3 paragraphs", "2p", "4 sentences", "5s", "5 names", or "3"
  const countUnitMatch = lower.match(/^(\d{1,2})\s*(p|para|paras|paragraph|paragraphs|s|sent|sentence|sentences)?$/);
  if (countUnitMatch) {
    const count = Math.max(1, Math.min(10, Number(countUnitMatch[1])));
    const unitToken = countUnitMatch[2] || "";
    const unit =
      unitToken.startsWith("p")
        ? "paragraphs"
        : unitToken.startsWith("s")
          ? "sentences"
          : "both";
    items.push(...buildDynamicLoremItems(count, unit));
    return {
      type: "list",
      placeholder: "Try '3 paragraphs', 'names', 'saas', 'email', 'address', 'testimonial', 'error', 'button'...",
      items,
    };
  }

  // Extract optional leading count for category queries e.g. "5 names", "4 emails"
  let requestedCount: number | undefined;
  let searchText = lower;
  const countPrefix = lower.match(/^(\d{1,2})\s+(.+)$/);
  if (countPrefix) {
    requestedCount = Number(countPrefix[1]);
    searchText = countPrefix[2].trim();
  }

  // Handle "paragraph" / "sentence" / "ipsum" searches without explicit number
  const isLoremQuery =
    !searchText ||
    ["lorem", "ipsum", "para", "paragraph", "paragraphs", "sentence", "sentences", "text"].some(
      (k) => searchText.includes(k)
    );

  const presets = buildAllPresets(requestedCount);
  const tokens = searchText ? searchText.split(/\s+/).filter(Boolean) : [];

  const matchedPresets = presets.filter((p) => {
    if (tokens.length === 0) return true;
    const hay = `${p.title} ${p.category} ${p.subtitle} ${p.tags.join(" ")}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });

  // If user specifically asked for individual items inside a single matched category, add them
  for (const preset of matchedPresets) {
    items.push(buildPresetListItem(preset));
  }

  // Expand single-category matches with individual pickable cards for Testimonials / Empty States / Product Cards
  if (matchedPresets.length === 1 && tokens.length > 0) {
    const id = matchedPresets[0].id;
    if (id === "empty-states") {
      for (const e of EMPTY_STATES) {
        const text = `${e.heading}\n${e.body}\n[${e.cta}]`;
        items.push({
          id: `empty-${e.context.toLowerCase().replace(/\s+/g, "-")}`,
          title: `Empty State: ${e.context} — "${e.heading}"`,
          subtitle: `${e.body} (${e.cta})`,
          accessories: [e.cta, "Copy ↵"],
          detailMarkdown: buildDetailMarkdown(`Empty State · ${e.context}`, "UX Microcopy", text),
          actions: [
            { title: "Copy Heading + Body + CTA", shortcut: "Enter", onAction: { type: "copy", text } },
            { title: "Copy Body Only", shortcut: "Ctrl+1", onAction: { type: "copy", text: e.body } },
          ],
        });
      }
    } else if (id === "testimonials") {
      for (let i = 0; i < TESTIMONIALS.length; i++) {
        const t = TESTIMONIALS[i];
        const full = `"${t.quote}" — ${t.author}, ${t.role}`;
        items.push({
          id: `testimonial-${i}`,
          title: `${t.author} (${t.role})`,
          subtitle: previewSnippet(t.quote),
          accessories: ["Quote", "Copy ↵"],
          detailMarkdown: buildDetailMarkdown(t.author, "Testimonial", full),
          actions: [
            { title: "Copy Quote + Attribution", shortcut: "Enter", onAction: { type: "copy", text: full } },
            { title: "Copy Quote Only", shortcut: "Ctrl+1", onAction: { type: "copy", text: t.quote } },
          ],
        });
      }
    } else if (id === "product-cards") {
      for (let i = 0; i < PRODUCT_CARDS.length; i++) {
        const c = PRODUCT_CARDS[i];
        const full = `${c.title}\n${c.description}`;
        items.push({
          id: `card-${i}`,
          title: `${c.title}`,
          subtitle: c.description,
          accessories: [c.badge, "Copy ↵"],
          detailMarkdown: buildDetailMarkdown(c.title, c.badge, full),
          actions: [
            { title: "Copy Title + Description", shortcut: "Enter", onAction: { type: "copy", text: full } },
            { title: "Copy Description Only", shortcut: "Ctrl+1", onAction: { type: "copy", text: c.description } },
          ],
        });
      }
    }
  }

  // Add Classic Lorem Ipsum quick presets when empty query or lorem-related query
  if (isLoremQuery) {
    const counts = requestedCount ? [requestedCount] : [1, 3, 5];
    if (searchText.includes("sent")) {
      for (const c of counts) {
        items.push(...buildDynamicLoremItems(c, "sentences"));
      }
    } else if (searchText.includes("para")) {
      for (const c of counts) {
        items.push(...buildDynamicLoremItems(c, "paragraphs"));
      }
    } else {
      items.push(...buildDynamicLoremItems(requestedCount ?? 1, "paragraphs"));
      items.push(...buildDynamicLoremItems(requestedCount ?? 3, "paragraphs"));
      items.push(...buildDynamicLoremItems(requestedCount ?? 2, "sentences"));
    }
  }

  if (items.length === 0) {
    items.push({
      id: "lorem-no-match",
      title: `No placeholder copy matching "${raw}"`,
      subtitle:
        "Try: names, jobs, email, phone, address, saas, product, testimonial, empty, error, success, button, or '3 paragraphs'",
      accessories: ["Help"],
      actions: [
        {
          title: "Copy 1 Paragraph Lorem Ipsum",
          shortcut: "Enter",
          onAction: { type: "copy", text: generateLoremParagraphs(1) },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Try '3 paragraphs', 'names', 'saas', 'email', 'address', 'testimonial', 'error', 'button'...",
    items,
  };
}
