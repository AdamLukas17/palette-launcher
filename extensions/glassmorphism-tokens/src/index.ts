import type {
  Action,
  ListItem,
  PluginContext,
  ViewResult,
} from "@gbook-launcher/api";

interface GlassRecipe {
  id: string;
  name: string;
  tone: string;
  badge: string;
  summary: string;
  blurPx: number;
  saturationPct: number;
  backgroundCss: string;
  borderCss: string;
  highlightCss: string;
  radiusPx: number;
  tailwindClasses: string;
  composeFillHex: string;
  composeBorderTopHex: string;
  composeBorderBottomHex: string;
  keywords: string[];
}

interface ConcentricInput {
  outer: number;
  padding: number | null;
}

const GLASS_RECIPES: GlassRecipe[] = [
  {
    id: "liquid-glass-light",
    name: "Liquid Glass Light",
    tone: "Light Surface",
    badge: "24px Blur",
    summary: "Luminous Apple-style frosted pane with high saturation and specular top rim",
    blurPx: 24,
    saturationPct: 180,
    backgroundCss: "rgba(255, 255, 255, 0.58)",
    borderCss: "1px solid rgba(255, 255, 255, 0.72)",
    highlightCss: "inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 12px 32px rgba(15, 23, 42, 0.08)",
    radiusPx: 24,
    tailwindClasses:
      "bg-white/60 backdrop-blur-xl backdrop-saturate-[180%] border border-white/70 rounded-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_rgba(15,23,42,0.08)]",
    composeFillHex: "0x94FFFFFF",
    composeBorderTopHex: "0xCCFFFFFF",
    composeBorderBottomHex: "0x40FFFFFF",
    keywords: ["liquid", "light", "apple", "macos", "ios", "white", "frosted", "card"],
  },
  {
    id: "frosted-dark",
    name: "Frosted Dark",
    tone: "Dark Surface",
    badge: "24px Blur",
    summary: "Deep obsidian smoked glass for command palettes, sheets, and dark-mode overlays",
    blurPx: 24,
    saturationPct: 160,
    backgroundCss: "rgba(15, 23, 42, 0.68)",
    borderCss: "1px solid rgba(255, 255, 255, 0.14)",
    highlightCss: "inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 20px 44px rgba(0, 0, 0, 0.42)",
    radiusPx: 24,
    tailwindClasses:
      "bg-slate-900/70 backdrop-blur-xl backdrop-saturate-[160%] border border-white/15 rounded-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_20px_44px_rgba(0,0,0,0.42)]",
    composeFillHex: "0xAD0F172A",
    composeBorderTopHex: "0x33FFFFFF",
    composeBorderBottomHex: "0x0FFFFFFF",
    keywords: ["frosted", "dark", "night", "obsidian", "slate", "palette", "modal", "sheet"],
  },
  {
    id: "crystal-pill",
    name: "Crystal Pill",
    tone: "Refractive Pill",
    badge: "16px Blur",
    summary: "High-saturation capsule glass for floating nav bars, chips, and segmented controls",
    blurPx: 16,
    saturationPct: 200,
    backgroundCss: "rgba(255, 255, 255, 0.42)",
    borderCss: "1px solid rgba(255, 255, 255, 0.65)",
    highlightCss: "inset 0 1px 1px rgba(255, 255, 255, 0.90), 0 8px 24px rgba(15, 23, 42, 0.10)",
    radiusPx: 9999,
    tailwindClasses:
      "bg-white/40 backdrop-blur-lg backdrop-saturate-200 border border-white/65 rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_8px_24px_rgba(15,23,42,0.1)]",
    composeFillHex: "0x6BFFFFFF",
    composeBorderTopHex: "0xD9FFFFFF",
    composeBorderBottomHex: "0x4DFFFFFF",
    keywords: ["crystal", "pill", "capsule", "nav", "chip", "toolbar", "badge", "round"],
  },
  {
    id: "tinted-aurora",
    name: "Tinted Aurora",
    tone: "Iridescent",
    badge: "28px Blur",
    summary: "Subtle indigo-to-cyan chromatic wash over deep frosted glass for hero accents",
    blurPx: 28,
    saturationPct: 190,
    backgroundCss:
      "linear-gradient(135deg, rgba(99, 102, 241, 0.24) 0%, rgba(14, 165, 233, 0.18) 100%)",
    borderCss: "1px solid rgba(199, 210, 254, 0.34)",
    highlightCss: "inset 0 1px 0 rgba(255, 255, 255, 0.32), 0 16px 36px rgba(30, 27, 75, 0.24)",
    radiusPx: 20,
    tailwindClasses:
      "bg-gradient-to-br from-indigo-500/25 to-sky-500/20 backdrop-blur-[28px] backdrop-saturate-[190%] border border-indigo-200/35 rounded-[20px]",
    composeFillHex: "0x3D6366F1",
    composeBorderTopHex: "0x57C7D2FE",
    composeBorderBottomHex: "0x1E38BDF8",
    keywords: ["tinted", "aurora", "gradient", "indigo", "cyan", "color", "hero", "accent"],
  },
  {
    id: "subtle-hud",
    name: "Subtle HUD",
    tone: "Minimal Overlay",
    badge: "12px Blur",
    summary: "Low-noise translucent heads-up bar for video players, canvas tools, and media controls",
    blurPx: 12,
    saturationPct: 130,
    backgroundCss: "rgba(15, 23, 42, 0.48)",
    borderCss: "1px solid rgba(255, 255, 255, 0.10)",
    highlightCss: "inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 6px 18px rgba(0, 0, 0, 0.24)",
    radiusPx: 14,
    tailwindClasses:
      "bg-slate-900/50 backdrop-blur-md backdrop-saturate-[130%] border border-white/10 rounded-[14px]",
    composeFillHex: "0x7A0F172A",
    composeBorderTopHex: "0x24FFFFFF",
    composeBorderBottomHex: "0x0AFFFFFF",
    keywords: ["subtle", "hud", "overlay", "player", "media", "minimal", "compact", "controls"],
  },
];

function buildGlassCss(recipe: GlassRecipe): string {
  const radius = recipe.radiusPx >= 9999 ? "9999px" : `${recipe.radiusPx}px`;
  return [
    `background: ${recipe.backgroundCss};`,
    `backdrop-filter: blur(${recipe.blurPx}px) saturate(${recipe.saturationPct}%);`,
    `-webkit-backdrop-filter: blur(${recipe.blurPx}px) saturate(${recipe.saturationPct}%);`,
    `border: ${recipe.borderCss};`,
    `border-radius: ${radius};`,
    `box-shadow: ${recipe.highlightCss};`,
  ].join("\n");
}

function buildGlassCompose(recipe: GlassRecipe): string {
  const shapeExpr =
    recipe.radiusPx >= 9999 ? "CircleShape" : `RoundedCornerShape(${recipe.radiusPx}.dp)`;
  return [
    `val glassShape = ${shapeExpr}`,
    "Modifier",
    "    .clip(glassShape)",
    `    .background(Color(${recipe.composeFillHex}))`,
    "    .border(",
    "        width = 1.dp,",
    "        brush = Brush.verticalGradient(",
    `            colors = listOf(Color(${recipe.composeBorderTopHex}), Color(${recipe.composeBorderBottomHex}))`,
    "        ),",
    "        shape = glassShape",
    "    )",
    `// Apply backdrop blur (${recipe.blurPx}.dp) on underlying layer via RenderEffect / Haze on Android 12+`,
  ].join("\n");
}

function buildGlassDetailMarkdown(recipe: GlassRecipe): string {
  const radiusLabel = recipe.radiusPx >= 9999 ? "9999px (Full Pill)" : `${recipe.radiusPx}px`;
  return [
    `# ${recipe.name}`,
    `_${recipe.tone} · ${recipe.summary}_`,
    "",
    "| Token | Spec |",
    "| :--- | :--- |",
    `| **Backdrop Blur** | \`${recipe.blurPx}px\` |`,
    `| **Saturation** | \`${recipe.saturationPct}%\` |`,
    `| **Surface Fill** | \`${recipe.backgroundCss}\` |`,
    `| **Specular Border** | \`${recipe.borderCss}\` |`,
    `| **Corner Radius** | \`${radiusLabel}\` |`,
    "",
    "### CSS `backdrop-filter` Recipe",
    "```css",
    buildGlassCss(recipe),
    "```",
    "",
    "### Jetpack Compose `Modifier`",
    "```kotlin",
    buildGlassCompose(recipe),
    "```",
    "",
    "### Tailwind CSS",
    "```html",
    recipe.tailwindClasses,
    "```",
  ].join("\n");
}

function parseConcentricInput(query: string): ConcentricInput | null {
  const q = query.trim();
  if (!q) return null;

  // Match two numbers: "24 8", "32px 12px", "24, 8", "24/8", "radius 24 pad 8"
  const pairMatch = q.match(
    /^(?:(?:r|rad|radius|outer|concentric)\s+)?(\d+(?:\.\d+)?)\s*(?:px|dp)?\s*(?:[,/\s]+(?:(?:p|pad|padding|gap)\s+)?)\s*(\d+(?:\.\d+)?)\s*(?:px|dp)?$/i
  );
  if (pairMatch) {
    const outer = Number(pairMatch[1]);
    const padding = Number(pairMatch[2]);
    if (Number.isFinite(outer) && Number.isFinite(padding) && outer >= 0 && padding >= 0) {
      return { outer, padding };
    }
  }

  // Match single number: "24" or "24px" -> show common concentric padding pairings
  const singleMatch = q.match(/^(?:(?:r|rad|radius|outer|concentric)\s+)?(\d+(?:\.\d+)?)\s*(?:px|dp)?$/i);
  if (singleMatch) {
    const outer = Number(singleMatch[1]);
    if (Number.isFinite(outer) && outer > 0 && outer <= 512) {
      return { outer, padding: null };
    }
  }

  return null;
}

function formatNum(n: number): string {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

function buildConcentricCss(outer: number, padding: number, inner: number): string {
  const o = formatNum(outer);
  const p = formatNum(padding);
  const i = formatNum(inner);
  return [
    ":root {",
    `  --radius-outer: ${o}px;`,
    `  --container-padding: ${p}px;`,
    `  --radius-inner: ${i}px; /* max(0, ${o}px - ${p}px) */`,
    "}",
    "",
    ".glass-card {",
    "  border-radius: var(--radius-outer);",
    "  padding: var(--container-padding);",
    "}",
    "",
    ".glass-card__inner {",
    "  border-radius: var(--radius-inner);",
    "}",
  ].join("\n");
}

function buildConcentricCompose(outer: number, padding: number, inner: number): string {
  const o = formatNum(outer);
  const p = formatNum(padding);
  const i = formatNum(inner);
  return [
    `val outerRadius = ${o}.dp`,
    `val containerPadding = ${p}.dp`,
    `val innerRadius = (outerRadius - containerPadding).coerceAtLeast(0.dp) // ${i}.dp`,
    "",
    "Box(",
    "    modifier = Modifier",
    "        .clip(RoundedCornerShape(outerRadius))",
    "        .padding(containerPadding)",
    ") {",
    "    Box(modifier = Modifier.clip(RoundedCornerShape(innerRadius)))",
    "}",
  ].join("\n");
}

function buildConcentricTailwind(outer: number, padding: number, inner: number): string {
  return `rounded-[${formatNum(outer)}px] p-[${formatNum(padding)}px]  /* inner child: */  rounded-[${formatNum(inner)}px]`;
}

function buildConcentricItem(outer: number, padding: number, idSuffix: string): ListItem {
  const inner = Math.max(0, outer - padding);
  const deepInner = Math.max(0, inner - padding);
  const outerStr = formatNum(outer);
  const padStr = formatNum(padding);
  const innerStr = formatNum(inner);
  const clampedWarning =
    padding >= outer
      ? `Padding (${padStr}px) >= outer radius (${outerStr}px), so inner radius clamps to 0px. For soft nested corners, increase outer radius to ${formatNum(padding + 8)}px+ or reduce padding.`
      : `Visually concentric! Both arcs share the exact same center point (${innerStr}px + ${padStr}px = ${outerStr}px).`;

  const cssSnippet = buildConcentricCss(outer, padding, inner);
  const composeSnippet = buildConcentricCompose(outer, padding, inner);
  const tailwindSnippet = buildConcentricTailwind(outer, padding, inner);

  const actions: Action[] = [
    {
      title: `Copy Inner Radius (${innerStr}px)`,
      shortcut: "Enter",
      onAction: { type: "copy", text: `${innerStr}px` },
    },
    {
      title: "Copy CSS Concentric Variables",
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: cssSnippet },
    },
    {
      title: "Copy Jetpack Compose Modifier",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: composeSnippet },
    },
    {
      title: "Copy Tailwind Classes",
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: tailwindSnippet },
    },
  ];

  return {
    id: `concentric-${idSuffix}`,
    title: `Inner Radius: ${innerStr}px  (Outer ${outerStr}px − Padding ${padStr}px)`,
    subtitle: `Formula: max(0, ${outerStr} - ${padStr}) = ${innerStr}px · Enter to copy ${innerStr}px`,
    accessories: ["Concentric", `${innerStr}px`],
    detailMarkdown: [
      `# Concentric Radius: ${outerStr}px → ${innerStr}px`,
      `_${clampedWarning}_`,
      "",
      "| Level | Calculation | Radius |",
      "| :--- | :--- | :--- |",
      `| **Outer Container** | Base | \`${outerStr}px\` / \`${outerStr}.dp\` |`,
      `| **Container Padding** | Gap | \`${padStr}px\` / \`${padStr}.dp\` |`,
      `| **Nested Child (Level 2)** | \`max(0, ${outerStr} - ${padStr})\` | **\`${innerStr}px\`** / **\`${innerStr}.dp\`** |`,
      `| **Deep Child (Level 3)** | \`max(0, ${innerStr} - ${padStr})\` | \`${formatNum(deepInner)}px\` / \`${formatNum(deepInner)}.dp\` |`,
      "",
      "### CSS Custom Properties",
      "```css",
      cssSnippet,
      "```",
      "",
      "### Jetpack Compose",
      "```kotlin",
      composeSnippet,
      "```",
      "",
      "### Tailwind",
      "```html",
      tailwindSnippet,
      "```",
    ].join("\n"),
    actions,
  };
}

function buildGlassListItem(recipe: GlassRecipe): ListItem {
  const css = buildGlassCss(recipe);
  const compose = buildGlassCompose(recipe);
  return {
    id: recipe.id,
    title: recipe.name,
    subtitle: `${recipe.summary} · blur(${recipe.blurPx}px) saturate(${recipe.saturationPct}%)`,
    accessories: [recipe.tone, recipe.badge],
    detailMarkdown: buildGlassDetailMarkdown(recipe),
    actions: [
      {
        title: "Copy CSS backdrop-filter Recipe",
        shortcut: "Enter",
        onAction: { type: "copy", text: css },
      },
      {
        title: "Copy Jetpack Compose Modifier",
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: compose },
      },
      {
        title: "Copy Tailwind Glass Classes",
        shortcut: "Ctrl+2",
        onAction: { type: "copy", text: recipe.tailwindClasses },
      },
    ],
  };
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();
  const items: ListItem[] = [];

  // 1. Live Concentric Border Radius Calculator
  const concentric = parseConcentricInput(query);
  if (concentric) {
    if (concentric.padding !== null) {
      items.push(buildConcentricItem(concentric.outer, concentric.padding, "exact"));
    } else {
      const commonPads = [4, 6, 8, 12, 16];
      for (const pad of commonPads) {
        items.push(buildConcentricItem(concentric.outer, pad, `${concentric.outer}-${pad}`));
      }
    }
    return {
      type: "list",
      placeholder: "Type <outerRadius> <padding> (e.g. 24 8) or filter glass recipes...",
      items,
    };
  }

  // 2. Filter Curated Frosted-Glass Recipes
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matchingRecipes = GLASS_RECIPES.filter((r) => {
    if (tokens.length === 0) return true;
    const hay = `${r.name} ${r.tone} ${r.badge} ${r.summary} ${r.keywords.join(" ")}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });

  for (const recipe of matchingRecipes) {
    items.push(buildGlassListItem(recipe));
  }

  // 3. Concentric Radius Guide / Quick Pairings when empty or searching "radius"/"concentric"
  const wantsRadiusGuide =
    tokens.length === 0 ||
    tokens.some((t) => "concentric radius corner nested padding inner outer".includes(t));

  if (wantsRadiusGuide) {
    items.push(buildConcentricItem(24, 8, "preset-24-8"));
    if (tokens.length > 0) {
      items.push(buildConcentricItem(32, 12, "preset-32-12"));
      items.push(buildConcentricItem(20, 6, "preset-20-6"));
      items.push(buildConcentricItem(16, 4, "preset-16-4"));
    }
  }

  if (items.length === 0) {
    items.push({
      id: "glass-empty",
      title: `No glass recipe matching "${query}"`,
      subtitle: "Try: liquid, dark, pill, aurora, hud — or type '<outer> <padding>' like '24 8'",
      accessories: ["Hint"],
      detailMarkdown: [
        "# Glassmorphism & Concentric Radius",
        "",
        "### Curated Glass Recipes",
        "- `liquid` — Liquid Glass Light",
        "- `dark` — Frosted Dark",
        "- `pill` — Crystal Pill",
        "- `aurora` — Tinted Aurora",
        "- `hud` — Subtle HUD",
        "",
        "### Live Concentric Radius Calculator",
        "Type `<outerRadius> <padding>` (for example `24 8` or `32 12`) to compute `inner = max(0, outer - padding)` with CSS & Compose snippets.",
      ].join("\n"),
      actions: [],
    });
  }

  return {
    type: "list",
    placeholder: "Search glass recipes (liquid, dark, pill, aurora, hud) or type '24 8' for concentric radius...",
    items,
  };
}
