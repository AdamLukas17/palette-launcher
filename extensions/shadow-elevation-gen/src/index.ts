import type {
  Action,
  ListItem,
  PluginContext,
  ViewResult,
} from "@gbook-launcher/api";

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface ShadowLayer {
  role: string;
  inset?: boolean;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
}

interface ShadowPreset {
  id: string;
  name: string;
  category: string;
  badge: string;
  summary: string;
  elevationDp: number;
  cornerRadiusDp: number;
  keywords: string[];
  layers: ShadowLayer[];
  composeNote?: string;
  composeOverride?: string;
  accentHex?: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function toHexByte(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
}

function rgbToHex(rgb: RGB): string {
  return `#${toHexByte(rgb.r)}${toHexByte(rgb.g)}${toHexByte(rgb.b)}`;
}

function rgba(rgb: RGB, alpha: number): string {
  const a = Number(clamp(alpha, 0, 1).toFixed(2));
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a})`;
}

function parseHexToken(token: string): RGB | null {
  const cleaned = token.trim();
  const match = cleaned.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!match) return null;
  const body = match[1];
  // Require '#' for 3-char hex unless unambiguous, or allow 6-char hex with or without '#'
  if (body.length === 3 && !cleaned.startsWith("#")) return null;
  if (body.length === 3) {
    return {
      r: parseInt(body[0] + body[0], 16),
      g: parseInt(body[1] + body[1], 16),
      b: parseInt(body[2] + body[2], 16),
    };
  }
  return {
    r: parseInt(body.slice(0, 2), 16),
    g: parseInt(body.slice(2, 4), 16),
    b: parseInt(body.slice(4, 6), 16),
  };
}

function extractCustomHex(query: string): { rgb: RGB; hex: string; rest: string } | null {
  const parts = query.trim().split(/\s+/).filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const rgb = parseHexToken(parts[i]);
    if (rgb) {
      const rest = parts.filter((_, idx) => idx !== i).join(" ");
      return { rgb, hex: rgbToHex(rgb), rest };
    }
  }
  return null;
}

function formatPx(n: number): string {
  return n === 0 ? "0" : `${n}px`;
}

function formatCssLayer(layer: ShadowLayer): string {
  const prefix = layer.inset ? "inset " : "";
  const spreadPart = layer.spread !== 0 ? ` ${formatPx(layer.spread)}` : "";
  return `${prefix}${formatPx(layer.x)} ${formatPx(layer.y)} ${formatPx(layer.blur)}${spreadPart} ${layer.color}`;
}

function buildCssValue(layers: ShadowLayer[]): string {
  return layers.map(formatCssLayer).join(", ");
}

function buildCssDeclaration(layers: ShadowLayer[]): string {
  if (layers.length === 1) {
    return `box-shadow: ${formatCssLayer(layers[0])};`;
  }
  const indented = layers.map((l) => `  ${formatCssLayer(l)}`).join(",\n");
  return `box-shadow:\n${indented};`;
}

function buildTailwindClass(layers: ShadowLayer[]): string {
  const raw = layers
    .map((layer) => {
      const prefix = layer.inset ? "inset_" : "";
      const spreadPart = layer.spread !== 0 ? `_${formatPx(layer.spread)}` : "";
      const compactColor = layer.color.replace(/\s+/g, "");
      return `${prefix}${formatPx(layer.x)}_${formatPx(layer.y)}_${formatPx(layer.blur)}${spreadPart}_${compactColor}`;
    })
    .join(",");
  return `shadow-[${raw}]`;
}

function buildComposeSnippet(preset: ShadowPreset): string {
  if (preset.composeOverride) {
    return preset.composeOverride;
  }
  const colorHex = preset.accentHex
    ? `0xFF${preset.accentHex.slice(1)}`
    : "0xFF0F172A";
  const spotLine = preset.accentHex
    ? `\n    ambientColor = Color(${colorHex}).copy(alpha = 0.45f),\n    spotColor = Color(${colorHex}).copy(alpha = 0.65f),`
    : `\n    ambientColor = Color(${colorHex}).copy(alpha = 0.28f),\n    spotColor = Color(${colorHex}).copy(alpha = 0.36f),`;
  return [
    "Modifier.shadow(",
    `    elevation = ${preset.elevationDp}.dp,`,
    `    shape = RoundedCornerShape(${preset.cornerRadiusDp}.dp),${spotLine}`,
    ")",
  ].join("\n");
}

function buildPresetDetailMarkdown(preset: ShadowPreset): string {
  const cssDecl = buildCssDeclaration(preset.layers);
  const tailwind = buildTailwindClass(preset.layers);
  const compose = buildComposeSnippet(preset);

  const layerRows = preset.layers.map((l) => {
    const typeLabel = l.inset ? `${l.role} (inset)` : l.role;
    return `| ${typeLabel} | \`${l.x}px / ${l.y}px\` | \`${l.blur}px\` | \`${l.spread}px\` | \`${l.color}\` |`;
  });

  const lines = [
    `# ${preset.name}`,
    `_${preset.category} · ${preset.summary}_`,
    "",
    "### Shadow Layers",
    "| Layer | Offset (X / Y) | Blur | Spread | Color |",
    "| :--- | :--- | :--- | :--- | :--- |",
    ...layerRows,
    "",
    "### CSS `box-shadow`",
    "```css",
    cssDecl,
    "```",
    "",
    "### Tailwind CSS",
    "```html",
    tailwind,
    "```",
    "",
    "### Jetpack Compose",
    "```kotlin",
    compose,
    "```",
  ];

  if (preset.composeNote) {
    lines.push("", `> ${preset.composeNote}`);
  }

  lines.push(
    "",
    "---",
    "_Tip: Type any hex color (e.g. `#3B82F6` or `#EC4899`) to synthesize custom Colored Accent Glows & Neo-Brutalist shadows._"
  );

  return lines.join("\n");
}

function buildPresetActions(preset: ShadowPreset): Action[] {
  const cssDecl = buildCssDeclaration(preset.layers);
  const cssValue = buildCssValue(preset.layers);
  const tailwind = buildTailwindClass(preset.layers);
  const compose = buildComposeSnippet(preset);

  return [
    {
      title: "Copy CSS box-shadow",
      shortcut: "Enter",
      onAction: { type: "copy", text: cssDecl },
    },
    {
      title: "Copy Tailwind Arbitrary Class",
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: tailwind },
    },
    {
      title: "Copy Jetpack Compose Snippet",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: compose },
    },
    {
      title: "Copy Raw CSS Value Only",
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: cssValue },
    },
  ];
}

function buildColoredGlowPresets(rgb: RGB, hex: string, isCustom: boolean): ShadowPreset[] {
  const labelPrefix = isCustom ? `Custom Glow (${hex})` : `Colored Accent Glow (${hex})`;
  const softGlow: ShadowPreset = {
    id: `glow-soft-${hex}`,
    name: labelPrefix,
    category: "Accent Glow",
    badge: hex,
    summary: "Layered luminous ambient halo + crisp key lift for primary CTAs and active cards",
    elevationDp: 10,
    cornerRadiusDp: 16,
    accentHex: hex,
    keywords: ["glow", "accent", "color", "colored", "neon", "cta", "button", "halo", hex.toLowerCase()],
    layers: [
      { role: "Hairline Rim", x: 0, y: 0, blur: 0, spread: 1, color: rgba(rgb, 0.22) },
      { role: "Tight Key", x: 0, y: 4, blur: 12, spread: -2, color: rgba(rgb, 0.36) },
      { role: "Ambient Halo", x: 0, y: 14, blur: 32, spread: -4, color: rgba(rgb, 0.42) },
    ],
  };

  if (!isCustom) {
    return [softGlow];
  }

  const brutalistColor: ShadowPreset = {
    id: `brutal-${hex}`,
    name: `Neo-Brutalist Hard Shadow (${hex})`,
    category: "Neo-Brutalist",
    badge: "0px Blur",
    summary: "Zero-blur graphic offset shadow tinted with your custom accent color",
    elevationDp: 0,
    cornerRadiusDp: 8,
    accentHex: hex,
    keywords: ["brutal", "brutalist", "hard", "retro", "offset", "comic", hex.toLowerCase()],
    layers: [
      { role: "Solid Border", x: 0, y: 0, blur: 0, spread: 2, color: "#0F172A" },
      { role: "Hard Offset", x: 5, y: 5, blur: 0, spread: 0, color: hex },
    ],
    composeOverride: [
      `// Neo-Brutalist hard offset (${hex})`,
      "Modifier",
      `    .drawBehind {`,
      `        drawRoundRect(`,
      `            color = Color(0xFF${hex.slice(1)}),`,
      `            topLeft = Offset(5.dp.toPx(), 5.dp.toPx()),`,
      `            cornerRadius = CornerRadius(8.dp.toPx())`,
      `        )`,
      `    }`,
      `    .border(2.dp, Color(0xFF0F172A), RoundedCornerShape(8.dp))`,
    ].join("\n"),
    composeNote: "Compose's built-in shadow always blurs; use drawBehind for zero-blur Neo-Brutalist offsets.",
  };

  return [softGlow, brutalistColor];
}

const DEFAULT_ACCENT: RGB = { r: 59, g: 130, b: 246 }; // #3B82F6

const BASE_PRESETS: ShadowPreset[] = [
  {
    id: "soft-apple-card",
    name: "Soft Apple / Floating Card",
    category: "Apple HIG",
    badge: "3-Layer",
    summary: "Ultra-soft floating card with 1px hairline ring, tight contact, and diffused ambient shadow",
    elevationDp: 6,
    cornerRadiusDp: 20,
    keywords: ["apple", "ios", "macos", "soft", "floating", "card", "clean", "subtle"],
    layers: [
      { role: "Hairline Ring", x: 0, y: 0, blur: 0, spread: 1, color: "rgba(15, 23, 42, 0.05)" },
      { role: "Contact Key", x: 0, y: 2, blur: 6, spread: -1, color: "rgba(15, 23, 42, 0.06)" },
      { role: "Diffused Ambient", x: 0, y: 12, blur: 28, spread: -4, color: "rgba(15, 23, 42, 0.10)" },
    ],
  },
  {
    id: "m3-elevation-1",
    name: "Material 3 — Elevation 1",
    category: "Material 3",
    badge: "1dp",
    summary: "Resting elevated card, assistive chip, or tonal container",
    elevationDp: 1,
    cornerRadiusDp: 12,
    keywords: ["material", "m3", "elevation", "level 1", "1dp", "card", "chip", "low"],
    layers: [
      { role: "Key Shadow", x: 0, y: 1, blur: 2, spread: 0, color: "rgba(0, 0, 0, 0.30)" },
      { role: "Ambient Shadow", x: 0, y: 1, blur: 3, spread: 1, color: "rgba(0, 0, 0, 0.15)" },
    ],
  },
  {
    id: "m3-elevation-2",
    name: "Material 3 — Elevation 2",
    category: "Material 3",
    badge: "3dp",
    summary: "Elevated button, hovered card, or floating toolbar",
    elevationDp: 3,
    cornerRadiusDp: 12,
    keywords: ["material", "m3", "elevation", "level 2", "3dp", "button", "toolbar"],
    layers: [
      { role: "Key Shadow", x: 0, y: 1, blur: 2, spread: 0, color: "rgba(0, 0, 0, 0.30)" },
      { role: "Ambient Shadow", x: 0, y: 2, blur: 6, spread: 2, color: "rgba(0, 0, 0, 0.15)" },
    ],
  },
  {
    id: "m3-elevation-3",
    name: "Material 3 — Elevation 3",
    category: "Material 3",
    badge: "6dp",
    summary: "Floating Action Button (FAB), search bar, or dropdown menu",
    elevationDp: 6,
    cornerRadiusDp: 16,
    keywords: ["material", "m3", "elevation", "level 3", "6dp", "fab", "search", "menu"],
    layers: [
      { role: "Key Shadow", x: 0, y: 4, blur: 8, spread: 3, color: "rgba(0, 0, 0, 0.15)" },
      { role: "Ambient Shadow", x: 0, y: 1, blur: 3, spread: 0, color: "rgba(0, 0, 0, 0.30)" },
    ],
  },
  {
    id: "m3-elevation-4",
    name: "Material 3 — Elevation 4",
    category: "Material 3",
    badge: "8dp",
    summary: "Hovered FAB, navigation drawer, or anchored popover",
    elevationDp: 8,
    cornerRadiusDp: 16,
    keywords: ["material", "m3", "elevation", "level 4", "8dp", "drawer", "popover"],
    layers: [
      { role: "Key Shadow", x: 0, y: 6, blur: 10, spread: 4, color: "rgba(0, 0, 0, 0.15)" },
      { role: "Ambient Shadow", x: 0, y: 2, blur: 3, spread: 0, color: "rgba(0, 0, 0, 0.30)" },
    ],
  },
  {
    id: "m3-elevation-5",
    name: "Material 3 — Elevation 5",
    category: "Material 3",
    badge: "12dp",
    summary: "Modal dialog, bottom sheet, or top-level floating overlay",
    elevationDp: 12,
    cornerRadiusDp: 24,
    keywords: ["material", "m3", "elevation", "level 5", "12dp", "dialog", "sheet", "high"],
    layers: [
      { role: "Key Shadow", x: 0, y: 8, blur: 12, spread: 6, color: "rgba(0, 0, 0, 0.15)" },
      { role: "Ambient Shadow", x: 0, y: 4, blur: 4, spread: 0, color: "rgba(0, 0, 0, 0.30)" },
    ],
  },
  {
    id: "crisp-popover",
    name: "Crisp Popover",
    category: "Overlays",
    badge: "Popover",
    summary: "Defined 1px contour ring with crisp mid-depth drop for context menus and tooltips",
    elevationDp: 8,
    cornerRadiusDp: 12,
    keywords: ["crisp", "popover", "tooltip", "dropdown", "menu", "context"],
    layers: [
      { role: "Contour Ring", x: 0, y: 0, blur: 0, spread: 1, color: "rgba(15, 23, 42, 0.08)" },
      { role: "Near Key", x: 0, y: 4, blur: 8, spread: -2, color: "rgba(15, 23, 42, 0.10)" },
      { role: "Mid Ambient", x: 0, y: 12, blur: 20, spread: -4, color: "rgba(15, 23, 42, 0.12)" },
    ],
  },
  {
    id: "deep-modal",
    name: "Deep Modal",
    category: "Overlays",
    badge: "Modal",
    summary: "High-altitude 4-layer shadow for dialogs, spotlights, and command palettes",
    elevationDp: 24,
    cornerRadiusDp: 24,
    keywords: ["deep", "modal", "dialog", "command", "palette", "spotlight", "heavy"],
    layers: [
      { role: "Outer Ring", x: 0, y: 0, blur: 0, spread: 1, color: "rgba(15, 23, 42, 0.10)" },
      { role: "Contact Key", x: 0, y: 4, blur: 6, spread: -2, color: "rgba(15, 23, 42, 0.08)" },
      { role: "Mid Diffusion", x: 0, y: 16, blur: 32, spread: -6, color: "rgba(15, 23, 42, 0.18)" },
      { role: "Deep Ambient", x: 0, y: 32, blur: 64, spread: -12, color: "rgba(15, 23, 42, 0.28)" },
    ],
  },
  {
    id: "subtle-inner-inset",
    name: "Subtle Inner Inset",
    category: "Recessed",
    badge: "Inset",
    summary: "Soft recessed shadow for text fields, toggle tracks, and pressed wells",
    elevationDp: 0,
    cornerRadiusDp: 10,
    keywords: ["inner", "inset", "recessed", "input", "field", "pressed", "well", "subtle"],
    layers: [
      { role: "Top Recess", inset: true, x: 0, y: 2, blur: 4, spread: 0, color: "rgba(15, 23, 42, 0.08)" },
      { role: "Inner Rim", inset: true, x: 0, y: 0, blur: 0, spread: 1, color: "rgba(15, 23, 42, 0.06)" },
      { role: "Bottom Specular", inset: true, x: 0, y: -1, blur: 0, spread: 0, color: "rgba(255, 255, 255, 0.65)" },
    ],
    composeOverride: [
      "// Recessed inner inset effect",
      "Modifier",
      "    .clip(RoundedCornerShape(10.dp))",
      "    .background(Color(0x0D0F172A))",
      "    .border(",
      "        width = 1.dp,",
      "        brush = Brush.verticalGradient(",
      "            listOf(Color(0x1F0F172A), Color(0x0A0F172A))",
      "        ),",
      "        shape = RoundedCornerShape(10.dp)",
      "    )",
    ].join("\n"),
    composeNote: "Compose Modifier.shadow renders outer elevation only; combine a subtle vertical gradient border + tonal fill for recessed wells.",
  },
  ...buildColoredGlowPresets(DEFAULT_ACCENT, "#3B82F6", false),
  {
    id: "neo-brutalist-hard",
    name: "Neo-Brutalist Hard Shadow",
    category: "Neo-Brutalist",
    badge: "0px Blur",
    summary: "Sharp 0px blur solid offset shadow with bold ink outline",
    elevationDp: 0,
    cornerRadiusDp: 8,
    keywords: ["neo", "brutalist", "hard", "sharp", "flat", "solid", "retro", "offset"],
    layers: [
      { role: "Ink Outline", x: 0, y: 0, blur: 0, spread: 2, color: "#0F172A" },
      { role: "Hard Offset", x: 4, y: 4, blur: 0, spread: 0, color: "#0F172A" },
    ],
    composeOverride: [
      "// Neo-Brutalist 4dp hard offset shadow",
      "Modifier",
      "    .drawBehind {",
      "        drawRoundRect(",
      "            color = Color(0xFF0F172A),",
      "            topLeft = Offset(4.dp.toPx(), 4.dp.toPx()),",
      "            cornerRadius = CornerRadius(8.dp.toPx())",
      "        )",
      "    }",
      "    .border(2.dp, Color(0xFF0F172A), RoundedCornerShape(8.dp))",
    ].join("\n"),
    composeNote: "Use drawBehind with a fixed Offset for crisp, zero-blur Neo-Brutalist shadows in Compose.",
  },
];

function presetToListItem(preset: ShadowPreset): ListItem {
  const compactCss = buildCssValue(preset.layers);
  const subtitlePreview =
    compactCss.length > 74 ? `${compactCss.slice(0, 71)}...` : compactCss;
  return {
    id: preset.id,
    title: preset.name,
    subtitle: `${preset.summary}  ·  ${subtitlePreview}`,
    accessories: [preset.category, preset.badge],
    detailMarkdown: buildPresetDetailMarkdown(preset),
    actions: buildPresetActions(preset),
  };
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();
  const customHex = extractCustomHex(query);

  const items: ListItem[] = [];

  if (customHex) {
    const customPresets = buildColoredGlowPresets(customHex.rgb, customHex.hex, true);
    for (const p of customPresets) {
      items.push(presetToListItem(p));
    }
  }

  const filterText = (customHex ? customHex.rest : query).trim().toLowerCase();
  const tokens = filterText.split(/\s+/).filter(Boolean);

  const matchingBase = BASE_PRESETS.filter((preset) => {
    // Avoid showing the default #3B82F6 glow right under a custom hex glow unless explicitly queried
    if (customHex && preset.id.startsWith("glow-soft-")) return false;
    if (tokens.length === 0) return true;
    const hay = `${preset.name} ${preset.category} ${preset.badge} ${preset.summary} ${preset.keywords.join(" ")}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });

  for (const preset of matchingBase) {
    items.push(presetToListItem(preset));
  }

  if (items.length === 0) {
    items.push({
      id: "shadow-empty",
      title: `No shadow preset matching "${query}"`,
      subtitle: "Try: apple, m3, elevation 3, popover, modal, inset, glow, brutalist, or #3B82F6",
      accessories: ["Hint"],
      detailMarkdown: [
        "# Shadow & Elevation Generator",
        "",
        `No presets matched \`${query}\`.`,
        "",
        "### Supported Queries",
        "- **Presets**: `apple`, `m3`, `elevation 1`–`5`, `popover`, `modal`, `inset`, `glow`, `brutalist`",
        "- **Custom Accent Glow**: Type any `#HEX` color like `#3B82F6`, `#EC4899`, or `#10B981`",
      ].join("\n"),
      actions: [],
    });
  }

  return {
    type: "list",
    placeholder: "Search presets (apple, m3, modal, inset, brutalist) or type #HEX for glow...",
    items,
  };
}
