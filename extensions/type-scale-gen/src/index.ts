import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface ModularRatio {
  id: string;
  name: string;
  ratio: number;
  ratioLabel: string;
  bestFor: string;
  tags: string[];
}

interface ScaleStepDef {
  token: string;
  label: string;
  power: number;
  weight: number;
  composeRole: string;
}

interface ComputedStep {
  token: string;
  label: string;
  px: number;
  rem: number;
  lineHeight: number;
  letterSpacingEm: number;
  weight: number;
  composeRole: string;
}

const MODULAR_RATIOS: ModularRatio[] = [
  {
    id: "minor-second",
    name: "Minor Second",
    ratio: 1.067,
    ratioLabel: "1.067 (15:16)",
    bestFor: "Dense dashboards, compact toolbars, data tables",
    tags: ["minor", "second", "compact", "dense", "dashboard", "1.067"],
  },
  {
    id: "major-second",
    name: "Major Second",
    ratio: 1.125,
    ratioLabel: "1.125 (8:9)",
    bestFor: "Mobile apps, documentation, subtle web hierarchy",
    tags: ["major", "second", "mobile", "docs", "subtle", "1.125"],
  },
  {
    id: "minor-third",
    name: "Minor Third",
    ratio: 1.2,
    ratioLabel: "1.200 (5:6)",
    bestFor: "SaaS interfaces, Material-style apps, balanced UI",
    tags: ["minor", "third", "material", "m3", "saas", "ui", "balanced", "1.2", "1.200"],
  },
  {
    id: "major-third",
    name: "Major Third",
    ratio: 1.25,
    ratioLabel: "1.250 (4:5)",
    bestFor: "Modern marketing sites, blogs, product landing pages",
    tags: ["major", "third", "web", "blog", "marketing", "default", "1.25", "1.250"],
  },
  {
    id: "perfect-fourth",
    name: "Perfect Fourth",
    ratio: 1.333,
    ratioLabel: "1.333 (3:4)",
    bestFor: "Strong visual contrast, editorial articles, hero sections",
    tags: ["perfect", "fourth", "editorial", "strong", "contrast", "1.333"],
  },
  {
    id: "augmented-fourth",
    name: "Augmented Fourth",
    ratio: 1.414,
    ratioLabel: "1.414 (1:√2)",
    bestFor: "Geometric Swiss layouts, ISO paper proportions, magazines",
    tags: ["augmented", "fourth", "tritone", "sqrt2", "swiss", "iso", "1.414"],
  },
  {
    id: "perfect-fifth",
    name: "Perfect Fifth",
    ratio: 1.5,
    ratioLabel: "1.500 (2:3)",
    bestFor: "Expressive portfolios, brand storytelling, wide displays",
    tags: ["perfect", "fifth", "display", "portfolio", "brand", "1.5", "1.500"],
  },
  {
    id: "golden-ratio",
    name: "Golden Ratio",
    ratio: 1.618,
    ratioLabel: "1.618 (φ)",
    bestFor: "Dramatic editorial posters, luxury hero typography",
    tags: ["golden", "ratio", "phi", "luxury", "dramatic", "poster", "1.618"],
  },
];

const SCALE_STEPS: ScaleStepDef[] = [
  { token: "display", label: "Display", power: 5, weight: 700, composeRole: "displayLarge" },
  { token: "h1", label: "H1", power: 4, weight: 700, composeRole: "headlineLarge" },
  { token: "h2", label: "H2", power: 3, weight: 700, composeRole: "headlineMedium" },
  { token: "h3", label: "H3", power: 2, weight: 600, composeRole: "headlineSmall" },
  { token: "h4", label: "H4", power: 1, weight: 600, composeRole: "titleLarge" },
  { token: "h5", label: "H5", power: 0.5, weight: 600, composeRole: "titleMedium" },
  { token: "h6", label: "H6", power: 0, weight: 600, composeRole: "titleSmall" },
  { token: "body", label: "Body", power: 0, weight: 400, composeRole: "bodyLarge" },
  { token: "caption", label: "Caption", power: -1, weight: 400, composeRole: "bodySmall" },
];

const DEFAULT_BASE_PX = 16;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function recommendedLineHeight(px: number, token: string): number {
  if (token === "body") return 1.55;
  if (token === "caption") return 1.4;
  if (px >= 56) return 1.06;
  if (px >= 40) return 1.12;
  if (px >= 30) return 1.18;
  if (px >= 22) return 1.25;
  if (px >= 18) return 1.32;
  return 1.4;
}

function recommendedTrackingEm(px: number, token: string): number {
  if (token === "caption") return 0.02;
  if (token === "h6") return 0.01;
  if (token === "body") return 0;
  if (px >= 56) return -0.03;
  if (px >= 36) return -0.025;
  if (px >= 24) return -0.018;
  if (px >= 18) return -0.01;
  return 0;
}

function computeScale(basePx: number, ratio: number): ComputedStep[] {
  return SCALE_STEPS.map((step) => {
    const rawPx = basePx * Math.pow(ratio, step.power);
    const px = round2(rawPx);
    const rem = round3(px / 16);
    const lineHeight = recommendedLineHeight(px, step.token);
    const letterSpacingEm = recommendedTrackingEm(px, step.token);
    return {
      token: step.token,
      label: step.label,
      px,
      rem,
      lineHeight,
      letterSpacingEm,
      weight: step.weight,
      composeRole: step.composeRole,
    };
  });
}

function formatTrackingCss(em: number): string {
  if (em === 0) return "0em";
  return `${em > 0 ? "+" : ""}${em.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}em`;
}

function buildCssRoot(name: string, basePx: number, ratio: number, steps: ComputedStep[]): string {
  const lines: string[] = [
    `/* Type Scale: ${name} (${basePx}px base, ${ratio.toFixed(3)} ratio) */`,
    ":root {",
    `  --type-base: ${basePx}px;`,
    `  --type-ratio: ${ratio.toFixed(3)};`,
    "",
  ];
  for (const s of steps) {
    lines.push(
      `  --text-${s.token}: ${s.rem}rem; /* ${s.px}px */`
    );
    lines.push(
      `  --leading-${s.token}: ${s.lineHeight};`
    );
    lines.push(
      `  --tracking-${s.token}: ${formatTrackingCss(s.letterSpacingEm)};`
    );
  }
  lines.push("}");
  return lines.join("\n");
}

function buildComposeTypography(
  name: string,
  basePx: number,
  ratio: number,
  steps: ComputedStep[]
): string {
  const weightName = (w: number): string => {
    if (w >= 700) return "FontWeight.Bold";
    if (w >= 600) return "FontWeight.SemiBold";
    if (w >= 500) return "FontWeight.Medium";
    return "FontWeight.Normal";
  };

  const lines: string[] = [
    `// Type Scale: ${name} (${basePx}px base, ${ratio.toFixed(3)} ratio)`,
    "import androidx.compose.material3.Typography",
    "import androidx.compose.ui.text.TextStyle",
    "import androidx.compose.ui.text.font.FontWeight",
    "import androidx.compose.ui.unit.em",
    "import androidx.compose.ui.unit.sp",
    "",
    "val AppTypography = Typography(",
  ];

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const lineHeightSp = round2(s.px * s.lineHeight);
    const comma = i < steps.length - 1 ? "," : "";
    lines.push(`    ${s.composeRole} = TextStyle(`);
    lines.push(`        fontWeight = ${weightName(s.weight)},`);
    lines.push(`        fontSize = ${s.px}.sp,`);
    lines.push(`        lineHeight = ${lineHeightSp}.sp,`);
    lines.push(`        letterSpacing = ${s.letterSpacingEm}.em,`);
    lines.push(`    )${comma}`);
  }

  lines.push(")");
  return lines.join("\n");
}

function buildTailwindConfig(name: string, basePx: number, ratio: number, steps: ComputedStep[]): string {
  const lines: string[] = [
    `// Tailwind fontSize — ${name} (${basePx}px / ${ratio.toFixed(3)})`,
    "fontSize: {",
  ];
  for (const s of steps) {
    lines.push(
      `  "${s.token}": ["${s.rem}rem", { lineHeight: "${s.lineHeight}", letterSpacing: "${formatTrackingCss(s.letterSpacingEm)}", fontWeight: "${s.weight}" }],`
    );
  }
  lines.push("},");
  return lines.join("\n");
}

function buildScaleMarkdown(
  name: string,
  basePx: number,
  ratio: number,
  bestFor: string,
  steps: ComputedStep[]
): string {
  const rows = steps.map(
    (s) =>
      `| **${s.label}** | \`${s.px}px\` | \`${s.rem}rem\` | ${s.lineHeight.toFixed(2)} | \`${formatTrackingCss(s.letterSpacingEm)}\` | ${s.weight} |`
  );

  return [
    `# ${name} — ${basePx}px × ${ratio.toFixed(3)}`,
    `_${bestFor}_`,
    "",
    "| Role | Size (px) | Size (rem) | Line-Height | Tracking | Weight |",
    "| :--- | :---: | :---: | :---: | :---: | :---: |",
    ...rows,
    "",
    "### Quick Copy",
    "- **Enter**: CSS `:root` custom properties",
    "- **Ctrl+1**: Jetpack Compose `Typography`",
    "- **Ctrl+2**: Tailwind CSS `fontSize` config",
  ].join("\n");
}

function buildScaleActions(
  name: string,
  basePx: number,
  ratio: number,
  steps: ComputedStep[]
): Action[] {
  const cssRoot = buildCssRoot(name, basePx, ratio, steps);
  const composeCode = buildComposeTypography(name, basePx, ratio, steps);
  const tailwindCode = buildTailwindConfig(name, basePx, ratio, steps);
  const mdTable = buildScaleMarkdown(name, basePx, ratio, `Base ${basePx}px · Ratio ${ratio.toFixed(3)}`, steps);

  return [
    {
      title: "Copy CSS :root Type Scale",
      shortcut: "Enter",
      onAction: { type: "copy", text: cssRoot },
    },
    {
      title: "Copy Jetpack Compose Typography",
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: composeCode },
    },
    {
      title: "Copy Tailwind fontSize Config",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: tailwindCode },
    },
    {
      title: "Copy Markdown Table",
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: mdTable },
    },
  ];
}

function buildSingleStepItem(
  step: ComputedStep,
  basePx: number,
  ratio: number
): ListItem {
  const cssRule = [
    `.text-${step.token} {`,
    `  font-size: ${step.rem}rem; /* ${step.px}px */`,
    `  line-height: ${step.lineHeight};`,
    `  letter-spacing: ${formatTrackingCss(step.letterSpacingEm)};`,
    `  font-weight: ${step.weight};`,
    "}",
  ].join("\n");

  const composeSnippet = `${step.composeRole} = TextStyle(fontSize = ${step.px}.sp, lineHeight = ${round2(step.px * step.lineHeight)}.sp, letterSpacing = ${step.letterSpacingEm}.em)`;

  return {
    id: `step-${step.token}-${basePx}-${ratio}`,
    title: `${step.label}  —  ${step.px}px / ${step.rem}rem`,
    subtitle: `line-height: ${step.lineHeight} · tracking: ${formatTrackingCss(step.letterSpacingEm)} · weight: ${step.weight}`,
    accessories: [`${step.px}px`, `${step.rem}rem`],
    detailMarkdown: [
      `# ${step.label} (${step.px}px / ${step.rem}rem)`,
      "",
      "```css",
      cssRule,
      "```",
      "",
      "### Jetpack Compose",
      "```kotlin",
      composeSnippet,
      "```",
    ].join("\n"),
    actions: [
      {
        title: `Copy .text-${step.token} CSS`,
        shortcut: "Enter",
        onAction: { type: "copy", text: cssRule },
      },
      {
        title: `Copy ${step.rem}rem`,
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: `${step.rem}rem` },
      },
      {
        title: `Copy Compose ${step.composeRole}`,
        shortcut: "Ctrl+2",
        onAction: { type: "copy", text: composeSnippet },
      },
    ],
  };
}

interface ParsedQuery {
  customBase?: number;
  customRatio?: number;
  searchTerm: string;
}

function parseTypeQuery(raw: string): ParsedQuery {
  const q = raw.trim();
  if (!q) return { searchTerm: "" };

  // Two numeric arguments: "<basePx> <ratio>" e.g. "16 1.25" or "18px 1.333"
  const pairMatch = q.match(/^(\d+(?:\.\d+)?)\s*(?:px)?\s+[,x×/]?\s*(\d+(?:\.\d+)?)$/i);
  if (pairMatch) {
    const a = Number(pairMatch[1]);
    const b = Number(pairMatch[2]);
    if (a >= 8 && a <= 48 && b >= 1.02 && b <= 2.5) {
      return { customBase: a, customRatio: b, searchTerm: "" };
    }
    if (b >= 8 && b <= 48 && a >= 1.02 && a <= 2.5) {
      return { customBase: b, customRatio: a, searchTerm: "" };
    }
  }

  // Single number: either base px (8..48) or ratio (1.02..2.5)
  const singleNum = q.match(/^(\d+(?:\.\d+)?)\s*(px)?$/i);
  if (singleNum) {
    const val = Number(singleNum[1]);
    const hasPx = Boolean(singleNum[2]);
    if (hasPx || (val >= 8 && val <= 48)) {
      return { customBase: Math.max(8, Math.min(48, val)), searchTerm: "" };
    }
    if (val >= 1.02 && val <= 2.5) {
      return { customBase: DEFAULT_BASE_PX, customRatio: val, searchTerm: "" };
    }
  }

  // Base px + keyword e.g. "18 golden" or "14px fourth"
  const baseAndWord = q.match(/^(\d+(?:\.\d+)?)\s*(?:px)?\s+([a-zA-Z].*)$/);
  if (baseAndWord) {
    const val = Number(baseAndWord[1]);
    if (val >= 8 && val <= 48) {
      return { customBase: val, searchTerm: baseAndWord[2].trim().toLowerCase() };
    }
  }

  return { searchTerm: q.toLowerCase() };
}

function findMatchingRatioName(ratio: number): string {
  for (const r of MODULAR_RATIOS) {
    if (Math.abs(r.ratio - ratio) < 0.002) return r.name;
  }
  return "Custom Modular Scale";
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const parsed = parseTypeQuery(ctx.query || "");
  const basePx = parsed.customBase ?? DEFAULT_BASE_PX;
  const items: ListItem[] = [];

  // 1. Custom exact base + ratio mode
  if (parsed.customRatio !== undefined) {
    const ratio = parsed.customRatio;
    const scaleName = findMatchingRatioName(ratio);
    const steps = computeScale(basePx, ratio);
    const h1 = steps.find((s) => s.token === "h1")!;
    const display = steps.find((s) => s.token === "display")!;
    const caption = steps.find((s) => s.token === "caption")!;

    items.push({
      id: `custom-${basePx}-${ratio}`,
      title: `${scaleName} (${basePx}px · ×${ratio.toFixed(3)})`,
      subtitle: `Display ${display.px}px · H1 ${h1.px}px · Body ${basePx}px · Caption ${caption.px}px`,
      accessories: [`${basePx}px`, `×${ratio.toFixed(3)}`, "CSS ↵"],
      detailMarkdown: buildScaleMarkdown(
        scaleName,
        basePx,
        ratio,
        `Custom modular scale with ${basePx}px base and ${ratio.toFixed(3)} ratio`,
        steps
      ),
      actions: buildScaleActions(scaleName, basePx, ratio, steps),
    });

    for (const step of steps) {
      items.push(buildSingleStepItem(step, basePx, ratio));
    }

    return {
      type: "list",
      placeholder: "Type '16 1.25', base size '18px', or ratio name ('fourth', 'golden', 'material')...",
      items,
    };
  }

  // 2. Standard modular ratios filtered by searchTerm
  const matched = MODULAR_RATIOS.filter((r) => {
    if (!parsed.searchTerm) return true;
    const hay = `${r.name} ${r.ratioLabel} ${r.bestFor} ${r.tags.join(" ")}`.toLowerCase();
    return parsed.searchTerm
      .split(/\s+/)
      .every((tok) => hay.includes(tok));
  });

  for (const mod of matched) {
    const steps = computeScale(basePx, mod.ratio);
    const display = steps.find((s) => s.token === "display")!;
    const h1 = steps.find((s) => s.token === "h1")!;
    const h3 = steps.find((s) => s.token === "h3")!;
    const caption = steps.find((s) => s.token === "caption")!;

    items.push({
      id: `ratio-${mod.id}-${basePx}`,
      title: `${mod.name}  —  ${mod.ratioLabel}`,
      subtitle: `Display ${display.px}px · H1 ${h1.px}px · H3 ${h3.px}px · Body ${basePx}px · Caption ${caption.px}px`,
      accessories: [`${basePx}px`, `×${mod.ratio.toFixed(3)}`],
      detailMarkdown: buildScaleMarkdown(mod.name, basePx, mod.ratio, mod.bestFor, steps),
      actions: buildScaleActions(mod.name, basePx, mod.ratio, steps),
    });
  }

  // If user narrowed to exactly 1 modular ratio, also show its individual steps for quick copy
  if (matched.length === 1 && parsed.searchTerm) {
    const mod = matched[0];
    const steps = computeScale(basePx, mod.ratio);
    for (const step of steps) {
      items.push(buildSingleStepItem(step, basePx, mod.ratio));
    }
  }

  if (items.length === 0) {
    items.push({
      id: "type-empty",
      title: `No type scale matching "${ctx.query}"`,
      subtitle: "Try '16 1.25', '18px', 'fourth', 'golden', 'minor third', or 'material'",
      accessories: ["Help"],
      actions: [],
    });
  }

  return {
    type: "list",
    placeholder: "Type '16 1.25', base size '18px', or ratio ('fourth', 'golden', 'material')...",
    items,
  };
}
