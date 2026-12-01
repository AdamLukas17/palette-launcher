import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface HSL {
  h: number;
  s: number;
  l: number;
}

interface ShadeStop {
  step: number;
  hex: string;
  rgb: RGB;
  hsl: HSL;
  isSeed: boolean;
}

interface HarmonySwatch {
  role: string;
  angle: string;
  hex: string;
  rgb: RGB;
  hsl: HSL;
}

interface HarmonySet {
  id: string;
  name: string;
  description: string;
  swatches: HarmonySwatch[];
}

const NAMED_COLORS: Record<string, string> = {
  red: "#EF4444",
  crimson: "#DC143C",
  rose: "#F43F5E",
  pink: "#EC4899",
  coral: "#FF7F50",
  orange: "#F97316",
  amber: "#F59E0B",
  gold: "#EAB308",
  yellow: "#EAB308",
  lime: "#84CC16",
  green: "#22C55E",
  emerald: "#10B981",
  mint: "#3EB489",
  teal: "#14B8A6",
  cyan: "#06B6D4",
  sky: "#0EA5E9",
  blue: "#3B82F6",
  cobalt: "#2563EB",
  navy: "#1E3A8A",
  indigo: "#6366F1",
  violet: "#8B5CF6",
  purple: "#A855F7",
  rebeccapurple: "#663399",
  magenta: "#D946EF",
  slate: "#64748B",
  gray: "#6B7280",
  grey: "#6B7280",
  charcoal: "#1F2937",
  obsidian: "#0F172A",
  black: "#000000",
  white: "#FFFFFF",
};

const CURATED_SEEDS: Array<{ name: string; slug: string; hex: string; mood: string }> = [
  { name: "Electric Indigo", slug: "indigo", hex: "#6366F1", mood: "Modern SaaS & AI" },
  { name: "Ocean Sky", slug: "ocean", hex: "#0EA5E9", mood: "Clean Editorial & Cloud" },
  { name: "Emerald Craft", slug: "emerald", hex: "#10B981", mood: "Fintech & Wellness" },
  { name: "Sunset Rose", slug: "rose", hex: "#F43F5E", mood: "Creative & Consumer" },
  { name: "Warm Amber", slug: "amber", hex: "#F59E0B", mood: "Energy & Highlights" },
  { name: "Violet Studio", slug: "violet", hex: "#8B5CF6", mood: "Design Systems" },
  { name: "Slate Graphite", slug: "slate", hex: "#475569", mood: "Neutral Architecture" },
];

const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const TARGET_LIGHTNESS = [97, 93, 86, 75, 62, 50, 41, 33, 25, 18, 11] as const;
const SATURATION_FACTORS = [0.78, 0.86, 0.92, 0.97, 1.0, 1.0, 0.98, 0.94, 0.88, 0.82, 0.76] as const;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function toHexByte(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
}

function rgbToHex(c: RGB): string {
  return `#${toHexByte(c.r)}${toHexByte(c.g)}${toHexByte(c.b)}`;
}

function rgbToCompose(c: RGB): string {
  return `Color(0xFF${toHexByte(c.r)}${toHexByte(c.g)}${toHexByte(c.b)})`;
}

function rgbToHsl(c: RGB): HSL {
  const r = clamp(c.r, 0, 255) / 255;
  const g = clamp(c.g, 0, 255) / 255;
  const b = clamp(c.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  return {
    h: Math.round(((h % 360) + 360) % 360) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToRgb(hsl: HSL): RGB {
  const h = ((hsl.h % 360) + 360) % 360;
  const s = clamp(hsl.s, 0, 100) / 100;
  const l = clamp(hsl.l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return {
    r: clamp(Math.round((rp + m) * 255), 0, 255),
    g: clamp(Math.round((gp + m) * 255), 0, 255),
    b: clamp(Math.round((bp + m) * 255), 0, 255),
  };
}

function relativeLuminance(c: RGB): number {
  const lin = (v: number): number => {
    const s = clamp(v, 0, 255) / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseColor(raw: string): RGB | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;

  if (NAMED_COLORS[q]) {
    return parseColor(NAMED_COLORS[q]);
  }

  const composeMatch = q.match(/^(?:color\s*\(\s*)?0x[0-9a-f]{2}([0-9a-f]{6})\)?$/i);
  if (composeMatch) {
    const body = composeMatch[1];
    return {
      r: parseInt(body.slice(0, 2), 16),
      g: parseInt(body.slice(2, 4), 16),
      b: parseInt(body.slice(4, 6), 16),
    };
  }

  const hexMatch = q.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    const body = hexMatch[1];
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

  const rgbMatch = q.match(
    /^(?:rgba?\s*\(\s*)?(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.%]+)?\s*\)?$/
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) return { r, g, b };
  }

  const hslMatch = q.match(
    /^hsla?\s*\(\s*(\d{1,3})(?:deg)?\s*[,\s]\s*(\d{1,3})%?\s*[,\s]\s*(\d{1,3})%?(?:\s*[,/]\s*[\d.%]+)?\s*\)$/
  );
  if (hslMatch) {
    return hslToRgb({
      h: Number(hslMatch[1]),
      s: Number(hslMatch[2]),
      l: Number(hslMatch[3]),
    });
  }

  return null;
}

/**
 * Generates a balanced 50–950 shade scale anchored precisely on the seed color
 * at its nearest perceptual lightness stop.
 */
function generateShadeScale(seedRgb: RGB): ShadeStop[] {
  const seedHsl = rgbToHsl(seedRgb);
  let anchorIdx = 5;
  let minDiff = Infinity;
  for (let i = 0; i < TARGET_LIGHTNESS.length; i++) {
    const diff = Math.abs(TARGET_LIGHTNESS[i] - seedHsl.l);
    if (diff < minDiff) {
      minDiff = diff;
      anchorIdx = i;
    }
  }

  return SHADE_STEPS.map((step, idx) => {
    if (idx === anchorIdx) {
      return {
        step,
        hex: rgbToHex(seedRgb),
        rgb: seedRgb,
        hsl: seedHsl,
        isSeed: true,
      };
    }

    let targetL: number;
    if (idx < anchorIdx) {
      const t = (anchorIdx - idx) / Math.max(1, anchorIdx);
      targetL = seedHsl.l + (TARGET_LIGHTNESS[0] - seedHsl.l) * Math.pow(t, 0.92);
    } else {
      const remaining = SHADE_STEPS.length - 1 - anchorIdx;
      const t = (idx - anchorIdx) / Math.max(1, remaining);
      targetL = seedHsl.l - (seedHsl.l - TARGET_LIGHTNESS[TARGET_LIGHTNESS.length - 1]) * Math.pow(t, 0.95);
    }

    const sat = clamp(Math.round(seedHsl.s * SATURATION_FACTORS[idx]), 0, 100);
    // Subtle warm/cool hue drift at extremes for natural perceived depth
    const hueShift = idx < anchorIdx ? -2 : idx > anchorIdx ? 2 : 0;
    const hsl: HSL = {
      h: (seedHsl.h + hueShift + 360) % 360,
      s: sat,
      l: clamp(Math.round(targetL), 5, 98),
    };
    const rgb = hslToRgb(hsl);
    return {
      step,
      hex: rgbToHex(rgb),
      rgb,
      hsl,
      isSeed: false,
    };
  });
}

function makeHarmonySwatch(role: string, angle: string, hsl: HSL): HarmonySwatch {
  const normalized: HSL = {
    h: ((Math.round(hsl.h) % 360) + 360) % 360,
    s: clamp(Math.round(hsl.s), 0, 100),
    l: clamp(Math.round(hsl.l), 6, 95),
  };
  const rgb = hslToRgb(normalized);
  return { role, angle, hex: rgbToHex(rgb), rgb, hsl: normalized };
}

function generateHarmonies(seedRgb: RGB): HarmonySet[] {
  const base = rgbToHsl(seedRgb);
  const seedHex = rgbToHex(seedRgb);
  const baseSwatch: HarmonySwatch = {
    role: "Seed",
    angle: "0°",
    hex: seedHex,
    rgb: seedRgb,
    hsl: base,
  };

  return [
    {
      id: "complementary",
      name: "Complementary",
      description: "High-contrast opposite pair across the color wheel (180°)",
      swatches: [
        baseSwatch,
        makeHarmonySwatch("Complement", "+180°", { h: base.h + 180, s: base.s, l: base.l }),
        makeHarmonySwatch("Seed Tint", "0° (+22% L)", { h: base.h, s: base.s * 0.9, l: clamp(base.l + 22, 12, 94) }),
        makeHarmonySwatch("Complement Shade", "+180° (-18% L)", {
          h: base.h + 180,
          s: base.s * 0.92,
          l: clamp(base.l - 18, 12, 90),
        }),
      ],
    },
    {
      id: "analogous",
      name: "Analogous",
      description: "Smooth, cohesive neighboring hues (-30°, 0°, +30°)",
      swatches: [
        makeHarmonySwatch("Cool Neighbor", "-30°", { h: base.h - 30, s: base.s, l: base.l }),
        makeHarmonySwatch("Near Left", "-15°", { h: base.h - 15, s: base.s, l: base.l }),
        baseSwatch,
        makeHarmonySwatch("Near Right", "+15°", { h: base.h + 15, s: base.s, l: base.l }),
        makeHarmonySwatch("Warm Neighbor", "+30°", { h: base.h + 30, s: base.s, l: base.l }),
      ],
    },
    {
      id: "triadic",
      name: "Triadic",
      description: "Vibrant balanced triad spaced evenly at 120° intervals",
      swatches: [
        baseSwatch,
        makeHarmonySwatch("Triad 2", "+120°", { h: base.h + 120, s: base.s, l: base.l }),
        makeHarmonySwatch("Triad 3", "+240°", { h: base.h + 240, s: base.s, l: base.l }),
      ],
    },
    {
      id: "split-complementary",
      name: "Split-Complementary",
      description: "Strong visual tension with softer balance (+150°, +210°)",
      swatches: [
        baseSwatch,
        makeHarmonySwatch("Split Left", "+150°", { h: base.h + 150, s: base.s, l: base.l }),
        makeHarmonySwatch("Split Right", "+210°", { h: base.h + 210, s: base.s, l: base.l }),
      ],
    },
    {
      id: "monochromatic",
      name: "Monochromatic",
      description: "Single-hue tonal family across highlight, midtone, and deep ink",
      swatches: [
        makeHarmonySwatch("Whisper", "L 92%", { h: base.h, s: base.s * 0.78, l: 92 }),
        makeHarmonySwatch("Soft", "L 76%", { h: base.h, s: base.s * 0.9, l: 76 }),
        baseSwatch,
        makeHarmonySwatch("Deep", "L 36%", { h: base.h, s: base.s * 0.95, l: 36 }),
        makeHarmonySwatch("Ink", "L 18%", { h: base.h, s: base.s * 0.85, l: 18 }),
      ],
    },
  ];
}

function buildCssVariables(slug: string, scale: ShadeStop[]): string {
  const lines = scale.map((s) => `  --color-${slug}-${s.step}: ${s.hex};`);
  return `:root {\n${lines.join("\n")}\n}`;
}

function buildTailwindJson(slug: string, scale: ShadeStop[]): string {
  const entries = scale.map((s) => `    "${s.step}": "${s.hex}"`);
  return `{\n  "${slug}": {\n${entries.join(",\n")}\n  }\n}`;
}

function buildComposeTokens(slug: string, scale: ShadeStop[]): string {
  const prefix = slug.charAt(0).toUpperCase() + slug.slice(1).replace(/[^a-zA-Z0-9]/g, "");
  const lines = scale.map((s) => `val ${prefix}${s.step} = ${rgbToCompose(s.rgb)}`);
  return lines.join("\n");
}

function buildScaleDetailMarkdown(label: string, slug: string, seedHex: string, scale: ShadeStop[]): string {
  const white: RGB = { r: 255, g: 255, b: 255 };
  const black: RGB = { r: 0, g: 0, b: 0 };

  const rows = scale.map((s) => {
    const onW = contrastRatio(s.rgb, white).toFixed(1);
    const onB = contrastRatio(s.rgb, black).toFixed(1);
    const tag = s.isSeed ? " **(Seed)**" : "";
    return `| **${s.step}**${tag} | \`${s.hex}\` | \`hsl(${s.hsl.h}, ${s.hsl.s}%, ${s.hsl.l}%)\` | ${onW}:1 / ${onB}:1 |`;
  });

  return [
    `# ${label} — 50–950 Shade Scale`,
    `Seed color: \`${seedHex}\``,
    "",
    "| Stop | HEX | HSL | On White / Black |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
    "### CSS Custom Properties",
    "```css",
    buildCssVariables(slug, scale),
    "```",
  ].join("\n");
}

function buildHarmonyDetailMarkdown(harmony: HarmonySet, seedHex: string): string {
  const rows = harmony.swatches.map(
    (sw) =>
      `| **${sw.role}** | ${sw.angle} | \`${sw.hex}\` | \`hsl(${sw.hsl.h}, ${sw.hsl.s}%, ${sw.hsl.l}%)\` | \`${rgbToCompose(sw.rgb)}\` |`
  );

  const cssVars = harmony.swatches
    .map((sw, idx) => `  --harmony-${harmony.id}-${idx + 1}: ${sw.hex};`)
    .join("\n");

  return [
    `# ${harmony.name} Harmony`,
    `${harmony.description} — Seed \`${seedHex}\``,
    "",
    "| Role | Shift | HEX | HSL | Compose |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    "### CSS Variables",
    "```css",
    `:root {\n${cssVars}\n}`,
    "```",
  ].join("\n");
}

function buildScaleActions(slug: string, scale: ShadeStop[]): Action[] {
  const css = buildCssVariables(slug, scale);
  const tw = buildTailwindJson(slug, scale);
  const compose = buildComposeTokens(slug, scale);
  const hexList = scale.map((s) => `${s.step}: ${s.hex}`).join("\n");

  return [
    {
      title: "Copy CSS :root Variables",
      shortcut: "Enter",
      onAction: { type: "copy", text: css },
    },
    {
      title: "Copy Tailwind Config JSON",
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: tw },
    },
    {
      title: "Copy Compose Kotlin Tokens",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: compose },
    },
    {
      title: "Copy All HEX Codes",
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: hexList },
    },
  ];
}

function buildSeedResultItems(label: string, slug: string, seedRgb: RGB): ListItem[] {
  const seedHex = rgbToHex(seedRgb);
  const scale = generateShadeScale(seedRgb);
  const harmonies = generateHarmonies(seedRgb);
  const items: ListItem[] = [];

  // 1. Primary 50–950 Scale item
  items.push({
    id: `scale-${seedHex}`,
    title: `${label} (${seedHex}) — 50–950 Shade Scale`,
    subtitle: `${scale[0].hex} → ${scale[5].hex} → ${scale[10].hex}  •  Enter copies CSS :root`,
    accessories: ["50–950", seedHex],
    detailMarkdown: buildScaleDetailMarkdown(label, slug, seedHex, scale),
    actions: buildScaleActions(slug, scale),
  });

  // 2. Five Color Harmonies
  for (const harmony of harmonies) {
    const hexSummary = harmony.swatches.map((s) => s.hex).join(" • ");
    const cssVars = `:root {\n${harmony.swatches
      .map((s, idx) => `  --${slug}-${harmony.id}-${idx + 1}: ${s.hex};`)
      .join("\n")}\n}`;
    const composeVars = harmony.swatches
      .map((s, idx) => `val ${harmony.name.replace(/[^a-zA-Z]/g, "")}${idx + 1} = ${rgbToCompose(s.rgb)}`)
      .join("\n");
    const twJson = JSON.stringify(
      Object.fromEntries(harmony.swatches.map((s) => [s.role.toLowerCase().replace(/\s+/g, "-"), s.hex])),
      null,
      2
    );

    items.push({
      id: `harmony-${harmony.id}-${seedHex}`,
      title: `${harmony.name} Harmony`,
      subtitle: hexSummary,
      accessories: [`${harmony.swatches.length} colors`, "Harmony"],
      detailMarkdown: buildHarmonyDetailMarkdown(harmony, seedHex),
      actions: [
        {
          title: `Copy ${harmony.name} HEX List`,
          shortcut: "Enter",
          onAction: { type: "copy", text: harmony.swatches.map((s) => s.hex).join(", ") },
        },
        {
          title: "Copy CSS :root Variables",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: cssVars },
        },
        {
          title: "Copy Tailwind JSON",
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: twJson },
        },
        {
          title: "Copy Compose Kotlin Tokens",
          shortcut: "Ctrl+3",
          onAction: { type: "copy", text: composeVars },
        },
      ],
    });
  }

  // 3. Individual Shade Stops (50–950) for one-click HEX copying
  for (const stop of scale) {
    const compose = rgbToCompose(stop.rgb);
    items.push({
      id: `stop-${seedHex}-${stop.step}`,
      title: `${slug}-${stop.step}  —  ${stop.hex}${stop.isSeed ? " (Seed)" : ""}`,
      subtitle: `hsl(${stop.hsl.h}, ${stop.hsl.s}%, ${stop.hsl.l}%)  •  ${compose}`,
      accessories: [`${stop.step}`, stop.hex],
      detailMarkdown: buildScaleDetailMarkdown(label, slug, seedHex, scale),
      actions: [
        {
          title: `Copy HEX (${stop.hex})`,
          shortcut: "Enter",
          onAction: { type: "copy", text: stop.hex },
        },
        {
          title: `Copy CSS Var (--color-${slug}-${stop.step})`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: `--color-${slug}-${stop.step}: ${stop.hex};` },
        },
        {
          title: `Copy Compose (${compose})`,
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: compose },
        },
      ],
    });
  }

  return items;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();

  if (!query) {
    const items: ListItem[] = CURATED_SEEDS.map((preset) => {
      const rgb = parseColor(preset.hex)!;
      const scale = generateShadeScale(rgb);
      return {
        id: `preset-${preset.slug}`,
        title: `${preset.name} (${preset.hex})`,
        subtitle: `${preset.mood}  •  ${scale[1].hex} → ${scale[5].hex} → ${scale[9].hex}`,
        accessories: ["Preset", preset.hex],
        detailMarkdown: buildScaleDetailMarkdown(preset.name, preset.slug, preset.hex, scale),
        actions: buildScaleActions(preset.slug, scale),
      };
    });

    return {
      type: "list",
      placeholder: "Enter a seed color (#6366F1, rgb(16,185,129), coral) or browse presets...",
      items,
    };
  }

  const parsed = parseColor(query);
  if (parsed) {
    const lower = query.toLowerCase();
    const slug = NAMED_COLORS[lower] ? lower : "brand";
    const label = NAMED_COLORS[lower]
      ? lower.charAt(0).toUpperCase() + lower.slice(1)
      : rgbToHex(parsed);

    return {
      type: "list",
      placeholder: "Enter any HEX, RGB, HSL, or named color...",
      items: buildSeedResultItems(label, slug, parsed),
    };
  }

  // Fuzzy match curated presets by name/mood
  const lower = query.toLowerCase();
  const matchedPresets = CURATED_SEEDS.filter((p) =>
    `${p.name} ${p.slug} ${p.hex} ${p.mood}`.toLowerCase().includes(lower)
  );

  if (matchedPresets.length === 1) {
    const p = matchedPresets[0];
    return {
      type: "list",
      placeholder: "Enter any HEX, RGB, HSL, or named color...",
      items: buildSeedResultItems(p.name, p.slug, parseColor(p.hex)!),
    };
  }

  if (matchedPresets.length > 1) {
    const items: ListItem[] = matchedPresets.map((preset) => {
      const rgb = parseColor(preset.hex)!;
      const scale = generateShadeScale(rgb);
      return {
        id: `preset-${preset.slug}`,
        title: `${preset.name} (${preset.hex})`,
        subtitle: `${preset.mood}  •  ${scale[1].hex} → ${scale[5].hex} → ${scale[9].hex}`,
        accessories: ["Preset", preset.hex],
        detailMarkdown: buildScaleDetailMarkdown(preset.name, preset.slug, preset.hex, scale),
        actions: buildScaleActions(preset.slug, scale),
      };
    });

    return {
      type: "list",
      placeholder: "Enter any HEX, RGB, HSL, or named color...",
      items,
    };
  }

  return {
    type: "list",
    placeholder: "Enter any HEX (#3B82F6), RGB, HSL, or named color...",
    items: [
      {
        id: "pal-help",
        title: `No color parsed from "${query}"`,
        subtitle: "Try #3B82F6, 10b981, rgb(244, 63, 94), hsl(240, 84%, 67%), or indigo",
        accessories: ["Help"],
        detailMarkdown: [
          "# Palette & Harmony Generator",
          "",
          "Type any valid seed color to generate:",
          "- **50–950 Shade Scale** (Tailwind & Material ready)",
          "- **Complementary, Analogous, Triadic, Split-Complementary, Monochromatic** harmonies",
          "- One-key exports to **CSS `:root`**, **Tailwind JSON**, and **Jetpack Compose Kotlin**",
        ].join("\n"),
        actions: [
          {
            title: "Copy Example Seed (#6366F1)",
            shortcut: "Enter",
            onAction: { type: "copy", text: "#6366F1" },
          },
        ],
      },
    ],
  };
}
