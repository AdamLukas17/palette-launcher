import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface GridSpec {
  width: number;
  cols: number;
  gutter: number;
  margin: number;
}

interface GridPreset extends GridSpec {
  id: string;
  name: string;
  subtitle: string;
  tags: string;
}

interface SpacingToken {
  px: number;
  token: string;
  tshirt: string;
  tailwind: string;
  scale: "4pt" | "8pt";
  usage: string;
}

const GRID_PRESETS: GridPreset[] = [
  {
    id: "desktop-1440",
    name: "Desktop 1440 — 12 Columns",
    subtitle: "Standard web app / marketing desktop frame",
    width: 1440,
    cols: 12,
    gutter: 24,
    margin: 72,
    tags: "desktop 1440 12col web wide standard",
  },
  {
    id: "laptop-1280",
    name: "Laptop 1280 — 12 Columns",
    subtitle: "Compact laptop & Chromebook viewport",
    width: 1280,
    cols: 12,
    gutter: 24,
    margin: 64,
    tags: "laptop 1280 12col chromebook macbook compact",
  },
  {
    id: "tablet-834",
    name: "Tablet 834 — 8 Columns",
    subtitle: "iPad 11\" / Android tablet portrait grid",
    width: 834,
    cols: 8,
    gutter: 20,
    margin: 32,
    tags: "tablet 834 8col ipad medium",
  },
  {
    id: "mobile-390",
    name: "Mobile 390 — 4 Columns",
    subtitle: "Phone portrait layout (Material / HIG)",
    width: 390,
    cols: 4,
    gutter: 16,
    margin: 16,
    tags: "mobile 390 4col phone ios android compact",
  },
];

const SPACING_TOKENS: SpacingToken[] = [
  { px: 4, token: "--space-1", tshirt: "2xs", tailwind: "1", scale: "4pt", usage: "Micro gaps, icon-to-label nudge, hairline inset" },
  { px: 8, token: "--space-2", tshirt: "xs", tailwind: "2", scale: "8pt", usage: "Tight element spacing, chip padding, inline items" },
  { px: 12, token: "--space-3", tshirt: "sm", tailwind: "3", scale: "4pt", usage: "Compact card inner padding, input gaps" },
  { px: 16, token: "--space-4", tshirt: "md", tailwind: "4", scale: "8pt", usage: "Default mobile margin, standard gutter, card padding" },
  { px: 24, token: "--space-6", tshirt: "lg", tailwind: "6", scale: "8pt", usage: "Desktop gutter, section group spacing, modal padding" },
  { px: 32, token: "--space-8", tshirt: "xl", tailwind: "8", scale: "8pt", usage: "Tablet margin, major block separation" },
  { px: 48, token: "--space-12", tshirt: "2xl", tailwind: "12", scale: "8pt", usage: "Feature band separation, header rhythm" },
  { px: 64, token: "--space-16", tshirt: "3xl", tailwind: "16", scale: "8pt", usage: "Laptop margin, hero vertical breathing room" },
  { px: 96, token: "--space-24", tshirt: "4xl", tailwind: "24", scale: "8pt", usage: "Landing page section breaks, display whitespace" },
];

function fmt(n: number, decimals = 2): string {
  const r = Number(n.toFixed(decimals));
  return Number.isInteger(r) ? String(r) : String(r);
}

interface ComputedGrid {
  spec: GridSpec;
  contentWidth: number;
  totalMargins: number;
  totalGutters: number;
  availableForCols: number;
  colWidth: number;
  isExact: boolean;
  flooredColWidth: number;
  remainderPx: number;
  nearestCleanMargin: number | null;
  nearestCleanWidth: number | null;
  cssGrid: string;
  cssFlex: string;
  figmaSpec: string;
}

function computeGrid(spec: GridSpec): ComputedGrid {
  const totalMargins = spec.margin * 2;
  const contentWidth = spec.width - totalMargins;
  const totalGutters = Math.max(0, spec.cols - 1) * spec.gutter;
  const availableForCols = contentWidth - totalGutters;
  const colWidth = spec.cols > 0 ? availableForCols / spec.cols : 0;
  const isExact = availableForCols > 0 && Math.abs(colWidth - Math.round(colWidth)) < 1e-6;
  const flooredColWidth = Math.floor(colWidth);
  const remainderPx = availableForCols - flooredColWidth * spec.cols;

  let nearestCleanMargin: number | null = null;
  let nearestCleanWidth: number | null = null;

  if (!isExact && availableForCols > 0) {
    // Check if adjusting margin keeps exact integer column width
    const roundedCol = Math.max(1, Math.round(colWidth));
    const exactContent = roundedCol * spec.cols + totalGutters;
    const neededMargins = spec.width - exactContent;
    if (neededMargins >= 0 && neededMargins % 2 === 0) {
      nearestCleanMargin = neededMargins / 2;
    } else if (neededMargins >= 0) {
      // Try floor column width if rounding produced odd margin sum
      const altContent = flooredColWidth * spec.cols + totalGutters;
      const altMargins = spec.width - altContent;
      if (altMargins >= 0 && altMargins % 2 === 0) {
        nearestCleanMargin = altMargins / 2;
      }
    }
    nearestCleanWidth = exactContent + totalMargins;
  }

  const cssGrid = [
    ".grid-container {",
    `  max-width: ${fmt(spec.width, 0)}px;`,
    "  margin-inline: auto;",
    `  padding-inline: ${fmt(spec.margin, 0)}px;`,
    "  display: grid;",
    `  grid-template-columns: repeat(${spec.cols}, minmax(0, 1fr));`,
    `  gap: ${fmt(spec.gutter, 0)}px;`,
    "}",
  ].join("\n");

  const cssFlex = [
    ".flex-grid {",
    `  max-width: ${fmt(spec.width, 0)}px;`,
    "  margin-inline: auto;",
    `  padding-inline: ${fmt(spec.margin, 0)}px;`,
    "  display: flex;",
    "  flex-wrap: wrap;",
    `  gap: ${fmt(spec.gutter, 0)}px;`,
    "}",
    ".flex-col {",
    `  flex: 0 0 calc((100% - ${fmt(totalGutters, 0)}px) / ${spec.cols});`,
    "}",
  ].join("\n");

  const figmaSpec = `${spec.cols} cols • Stretch • Width ${fmt(spec.width, 0)}px • Margin ${fmt(spec.margin, 0)}px • Gutter ${fmt(spec.gutter, 0)}px (Col ${fmt(colWidth, 2)}px)`;

  return {
    spec,
    contentWidth,
    totalMargins,
    totalGutters,
    availableForCols,
    colWidth,
    isExact,
    flooredColWidth,
    remainderPx,
    nearestCleanMargin,
    nearestCleanWidth,
    cssGrid,
    cssFlex,
    figmaSpec,
  };
}

function buildGridMarkdown(g: ComputedGrid, heading: string, note?: string): string {
  const { spec } = g;
  const statusLine =
    g.availableForCols <= 0
      ? "⚠️ **Overflow**: Gutters and margins exceed container width!"
      : g.isExact
        ? `✅ **Pixel-Exact**: \`${fmt(g.colWidth, 0)}px\` per column (0px remainder)`
        : `⚠️ **Subpixel Warning**: \`${g.colWidth.toFixed(2)}px\` per column (${fmt(g.remainderPx, 2)}px remainder over ${g.flooredColWidth}px base)` +
          (g.nearestCleanMargin !== null
            ? ` — try margin \`${g.nearestCleanMargin}px\``
            : "") +
          (g.nearestCleanWidth !== null
            ? ` or width \`${g.nearestCleanWidth}px\``
            : "");

  const lines: string[] = [
    `# ${heading}`,
    note ? `_${note}_` : "",
    "",
    statusLine,
    "",
    "| Metric | Value |",
    "| --- | --- |",
    `| **Container Width** | \`${fmt(spec.width, 0)} px\` |`,
    `| **Content Width** | \`${fmt(g.contentWidth, 0)} px\` (Margins: \`2 × ${fmt(spec.margin, 0)} px\`) |`,
    `| **Columns** | \`${spec.cols}\` |`,
    `| **Column Width** | \`${fmt(g.colWidth, 2)} px\` |`,
    `| **Gutter** | \`${fmt(spec.gutter, 0)} px\` (Total: \`${fmt(g.totalGutters, 0)} px\`) |`,
  ];

  if (g.availableForCols > 0) {
    lines.push("", "### Multi-Column Span Widths", "| Span | Width (px) | % of Content |", "| --- | --- | --- |");
    const maxSpans = Math.min(spec.cols, 12);
    for (let k = 1; k <= maxSpans; k++) {
      const spanW = k * g.colWidth + (k - 1) * spec.gutter;
      const pct = g.contentWidth > 0 ? (spanW / g.contentWidth) * 100 : 0;
      lines.push(`| ${k} col${k > 1 ? "s" : ""} | \`${fmt(spanW, 1)} px\` | ${pct.toFixed(1)}% |`);
    }
  }

  lines.push(
    "",
    "### CSS Grid",
    "```css",
    g.cssGrid,
    "```",
    "",
    "### Flexbox Equivalent",
    "```css",
    g.cssFlex,
    "```"
  );

  return lines.filter((l) => l !== undefined).join("\n");
}

function buildGridItem(id: string, title: string, g: ComputedGrid, note?: string): ListItem {
  const colText = g.availableForCols <= 0
    ? "Overflow"
    : g.isExact
      ? `${fmt(g.colWidth, 0)}px col`
      : `${g.colWidth.toFixed(2)}px col (!subpx)`;

  const actions: Action[] = [
    {
      title: "Copy CSS Grid Snippet",
      shortcut: "Enter",
      onAction: { type: "copy", text: g.cssGrid },
    },
    {
      title: `Copy Spec (${colText})`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: g.figmaSpec },
    },
    {
      title: "Copy Flexbox Snippet",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: g.cssFlex },
    },
    {
      title: `Copy Column Width (${fmt(g.colWidth, 2)}px)`,
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: `${fmt(g.colWidth, 2)}px` },
    },
  ];

  return {
    id,
    title,
    subtitle: `${colText}  •  Content ${fmt(g.contentWidth, 0)}px  •  ${g.spec.cols} cols / ${fmt(g.spec.gutter, 0)}px gutter / ${fmt(g.spec.margin, 0)}px margin`,
    accessories: [g.isExact ? "Exact" : g.availableForCols <= 0 ? "Overflow" : "Subpixel", `${g.spec.cols} cols`],
    detailMarkdown: buildGridMarkdown(g, title, note),
    actions,
  };
}

function parseGridQuery(query: string): { spec: GridSpec; inferredNote?: string } | null {
  const cleaned = query
    .trim()
    .toLowerCase()
    .replace(/px/g, "")
    .replace(/cols?/g, "")
    .replace(/[,/]+/g, " ");
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length < 2 || parts.length > 4) return null;
  if (!parts.every((p) => /^\d+(?:\.\d+)?$/.test(p))) return null;

  const nums = parts.map(Number);
  const width = nums[0];
  const cols = Math.round(nums[1]);
  if (width <= 0 || cols <= 0 || cols > 48) return null;

  let gutter: number;
  let margin: number;
  const notes: string[] = [];

  if (nums.length >= 3) {
    gutter = nums[2];
  } else {
    gutter = width <= 600 || cols <= 6 ? 16 : 24;
    notes.push(`default gutter ${gutter}px`);
  }

  if (nums.length === 4) {
    margin = nums[3];
  } else {
    margin = 0;
    notes.push("default margin 0px");
  }

  return {
    spec: { width, cols, gutter, margin },
    inferredNote: notes.length > 0 ? `Inferred ${notes.join(", ")}` : undefined,
  };
}

function buildSpacingScaleCss(): string {
  const body = SPACING_TOKENS.map(
    (t) => `  ${t.token}: ${t.px}px; /* ${fmt(t.px / 16, 4)}rem */`
  ).join("\n");
  return `:root {\n${body}\n}`;
}

function buildSpacingScaleMarkdown(): string {
  const rows = [
    "# 4pt / 8pt Spacing Token Scale",
    "",
    "| Token | Size | `rem` | Android `dp` | Tailwind | Recommended Usage |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const t of SPACING_TOKENS) {
    rows.push(
      `| \`${t.token}\` (\`${t.tshirt}\`) | \`${t.px}px\` | \`${fmt(t.px / 16, 4)}rem\` | \`${t.px}dp\` | \`p-${t.tailwind}\` / \`gap-${t.tailwind}\` | ${t.usage} |`
    );
  }
  rows.push("", "### CSS Custom Properties", "```css", buildSpacingScaleCss(), "```");
  return rows.join("\n");
}

function buildSpacingTokenItems(): ListItem[] {
  const fullScaleMd = buildSpacingScaleMarkdown();
  const cssVars = buildSpacingScaleCss();
  const items: ListItem[] = [
    {
      id: "spacing-scale-all",
      title: "4pt / 8pt Spacing Scale (4, 8, 12, 16, 24, 32, 48, 64, 96)",
      subtitle: "Press Enter to copy full :root CSS spacing tokens",
      accessories: ["4pt / 8pt", "CSS Vars"],
      detailMarkdown: fullScaleMd,
      actions: [
        {
          title: "Copy :root CSS Tokens",
          shortcut: "Enter",
          onAction: { type: "copy", text: cssVars },
        },
        {
          title: "Copy Scale Numbers",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: SPACING_TOKENS.map((t) => `${t.px}px`).join(", ") },
        },
      ],
    },
  ];

  for (const t of SPACING_TOKENS) {
    const remStr = `${fmt(t.px / 16, 4)}rem`;
    items.push({
      id: `token-${t.px}`,
      title: `${t.px}px  (${t.token} • ${t.tshirt})`,
      subtitle: `${remStr}  •  ${t.px}dp  •  Tailwind ${t.tailwind}  •  ${t.usage}`,
      accessories: [t.scale, remStr],
      detailMarkdown: fullScaleMd,
      actions: [
        {
          title: `Copy ${t.px}px`,
          shortcut: "Enter",
          onAction: { type: "copy", text: `${t.px}px` },
        },
        {
          title: `Copy var(${t.token})`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: `var(${t.token})` },
        },
        {
          title: `Copy ${remStr}`,
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: remStr },
        },
        {
          title: `Copy ${t.px}.dp`,
          shortcut: "Ctrl+3",
          onAction: { type: "copy", text: `${t.px}.dp` },
        },
      ],
    });
  }

  return items;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();
  const lower = query.toLowerCase();
  const items: ListItem[] = [];

  // 1. Custom grid math: "<width> <cols> [gutter] [margin]"
  if (query) {
    const parsed = parseGridQuery(query);
    if (parsed) {
      const computed = computeGrid(parsed.spec);
      const heading = `${fmt(parsed.spec.width, 0)}px Grid — ${parsed.spec.cols} Columns`;
      items.push(
        buildGridItem("custom-grid", heading, computed, parsed.inferredNote)
      );

      // Quick copy cards for CSS Grid, Flexbox, and Clean Margin suggestion
      if (!computed.isExact && computed.nearestCleanMargin !== null) {
        const cleanSpec: GridSpec = {
          ...parsed.spec,
          margin: computed.nearestCleanMargin,
        };
        const cleanComputed = computeGrid(cleanSpec);
        items.push(
          buildGridItem(
            "custom-grid-clean-margin",
            `Exact Alternative: Margin ${cleanSpec.margin}px → ${fmt(cleanComputed.colWidth, 0)}px Columns`,
            cleanComputed,
            "Zero subpixel remainder by adjusting side margin"
          )
        );
      }

      items.push({
        id: "custom-grid-flex",
        title: "Copy Flexbox Grid Code",
        subtitle: `flex: 0 0 calc((100% - ${fmt(computed.totalGutters, 0)}px) / ${parsed.spec.cols});`,
        accessories: ["Flexbox"],
        detailMarkdown: buildGridMarkdown(computed, `${heading} (Flexbox)`),
        actions: [
          {
            title: "Copy Flexbox CSS",
            shortcut: "Enter",
            onAction: { type: "copy", text: computed.cssFlex },
          },
          {
            title: "Copy CSS Grid",
            shortcut: "Ctrl+1",
            onAction: { type: "copy", text: computed.cssGrid },
          },
        ],
      });

      return {
        type: "list",
        placeholder: "Type <width> <cols> [gutter] [margin] (e.g. 1440 12 24 80) or 4pt / 8pt...",
        items,
      };
    }
  }

  // 2. Searching specifically for 4pt / 8pt spacing scale
  const wantsSpacingOnly =
    query !== "" &&
    /(4pt|8pt|spac|token|scale|rhythm|padding|margin)/.test(lower);

  if (wantsSpacingOnly) {
    const tokenItems = buildSpacingTokenItems();
    const filtered = tokenItems.filter((item) => {
      if (lower === "4pt") {
        return item.id === "spacing-scale-all" || true; // 4pt base includes all multiples of 4
      }
      if (lower === "8pt") {
        if (item.id === "spacing-scale-all") return true;
        const pxVal = Number(item.id.replace("token-", ""));
        return Number.isFinite(pxVal) && pxVal % 8 === 0;
      }
      return true;
    });
    return {
      type: "list",
      placeholder: "Type <width> <cols> [gutter] [margin] (e.g. 1440 12 24 80) or 4pt / 8pt...",
      items: filtered,
    };
  }

  // 3. Responsive layout grid presets + 4pt/8pt spacing scale summary
  const terms = lower.split(/\s+/).filter(Boolean);
  const matchingPresets = GRID_PRESETS.filter((p) => {
    if (terms.length === 0) return true;
    const hay = `${p.name} ${p.subtitle} ${p.tags} ${p.width} ${p.cols}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });

  for (const preset of matchingPresets) {
    const computed = computeGrid(preset);
    items.push(buildGridItem(`preset-${preset.id}`, preset.name, computed, preset.subtitle));
  }

  // Include 4pt/8pt scale overview when empty or matching
  if (!query || "4pt 8pt spacing token scale".includes(lower)) {
    const [overview, ...tokens] = buildSpacingTokenItems();
    items.push(overview);
    if (!query) {
      for (const t of tokens) {
        items.push(t);
      }
    }
  }

  if (items.length === 0) {
    items.push({
      id: "grid-help",
      title: `No grid preset matching "${query}"`,
      subtitle: "Try: 1440 12 24 80, 390 4 16 16, desktop, tablet, mobile, or 8pt",
      accessories: ["Help"],
      actions: [
        {
          title: "Copy Example Query (1440 12 24 80)",
          shortcut: "Enter",
          onAction: { type: "copy", text: "1440 12 24 80" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Type <width> <cols> [gutter] [margin] (e.g. 1440 12 24 80) or 4pt / 8pt...",
    items,
  };
}
