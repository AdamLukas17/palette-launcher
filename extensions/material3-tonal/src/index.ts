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

interface ColorRoleMap {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  outline: string;
  outlineVariant: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
}

interface TonalRamp {
  name: string;
  tones: Record<number, string>;
}

interface Material3Theme {
  seedHex: string;
  seedName: string;
  light: ColorRoleMap;
  dark: ColorRoleMap;
  ramps: {
    primary: TonalRamp;
    secondary: TonalRamp;
    tertiary: TonalRamp;
    neutral: TonalRamp;
    neutralVariant: TonalRamp;
    error: TonalRamp;
  };
}

const NAMED_COLORS: Record<string, string> = {
  red: "#B3261E",
  crimson: "#DC143C",
  rose: "#E11D48",
  pink: "#DB2777",
  coral: "#EA580C",
  orange: "#D97706",
  amber: "#B45309",
  gold: "#825500",
  yellow: "#CA8A04",
  lime: "#4D7C0F",
  green: "#386A20",
  sage: "#386A20",
  emerald: "#059669",
  teal: "#006A6A",
  cyan: "#0284C7",
  sky: "#0EA5E9",
  blue: "#1A73E8",
  cobalt: "#2563EB",
  navy: "#1E3A8A",
  indigo: "#3F51B5",
  violet: "#6750A4",
  purple: "#6750A4",
  magenta: "#A21CAF",
  slate: "#475569",
  gray: "#52525B",
  charcoal: "#27272A",
};

const CURATED_SEEDS: Array<{ name: string; hex: string; note: string }> = [
  { name: "Google Blue", hex: "#1A73E8", note: "Crisp Material You productivity blue" },
  { name: "Material Baseline", hex: "#6750A4", note: "Official Material 3 reference purple" },
  { name: "Pixel Sage", hex: "#386A20", note: "Organic Android botanical green" },
  { name: "Ocean Teal", hex: "#006A6A", note: "Calm high-clarity teal surfaces" },
  { name: "Terracotta", hex: "#9C413B", note: "Warm editorial clay & rose tones" },
  { name: "Golden Ochre", hex: "#825500", note: "Warm amber & sunlit neutral canvas" },
  { name: "Indigo Slate", hex: "#3F51B5", note: "Enterprise & developer console palette" },
];

const KEY_TONES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100] as const;

const ROLE_ORDER: Array<keyof ColorRoleMap> = [
  "primary",
  "onPrimary",
  "primaryContainer",
  "onPrimaryContainer",
  "secondary",
  "onSecondary",
  "secondaryContainer",
  "onSecondaryContainer",
  "tertiary",
  "onTertiary",
  "tertiaryContainer",
  "onTertiaryContainer",
  "background",
  "onBackground",
  "surface",
  "onSurface",
  "surfaceVariant",
  "onSurfaceVariant",
  "surfaceContainerLowest",
  "surfaceContainerLow",
  "surfaceContainer",
  "surfaceContainerHigh",
  "surfaceContainerHighest",
  "outline",
  "outlineVariant",
  "error",
  "onError",
  "errorContainer",
  "onErrorContainer",
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function toHexByte(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
}

function rgbToHex(c: RGB): string {
  return `#${toHexByte(c.r)}${toHexByte(c.g)}${toHexByte(c.b)}`;
}

function hexToCompose(hex: string): string {
  return `Color(0xFF${hex.replace("#", "").toUpperCase()})`;
}

function srgbToLinear(c255: number): number {
  const s = clamp(c255, 0, 255) / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Computes perceptual CIE L* (0..100), identical to Material 3 HCT's Tone axis.
 */
function rgbToToneLStar(c: RGB): number {
  const y = 0.2126 * srgbToLinear(c.r) + 0.7152 * srgbToLinear(c.g) + 0.0722 * srgbToLinear(c.b);
  const f = y > 0.008856 ? Math.cbrt(y) : 7.787 * y + 16 / 116;
  return clamp(116 * f - 16, 0, 100);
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
  return { h: ((h % 360) + 360) % 360, s: s * 100, l: l * 100 };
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

/**
 * Generates an exact sRGB hex for a given Hue, target Saturation, and Material 3 Tone (CIE L* 0..100).
 */
function toneHex(hue: number, baseSat: number, tone: number): string {
  if (tone <= 0) return "#000000";
  if (tone >= 100) return "#FFFFFF";

  // Material 3 gently tapers chroma near pure black/white so surfaces remain clean
  const extremeDamp = tone < 15 ? 0.65 + (tone / 15) * 0.35 : tone > 90 ? 0.55 + ((100 - tone) / 10) * 0.45 : 1.0;
  const s = clamp(baseSat * extremeDamp, 0, 96);

  let lo = 0;
  let hi = 100;
  let bestRgb: RGB = { r: 128, g: 128, b: 128 };
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const cand = hslToRgb({ h: hue, s, l: mid });
    const lStar = rgbToToneLStar(cand);
    bestRgb = cand;
    if (lStar < tone) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return rgbToHex(bestRgb);
}

function buildRamp(name: string, hue: number, sat: number): TonalRamp {
  const tones: Record<number, string> = {};
  for (const t of KEY_TONES) {
    tones[t] = toneHex(hue, sat, t);
  }
  return { name, tones };
}

function generateMaterial3Theme(seedRgb: RGB, seedName: string): Material3Theme {
  const seedHsl = rgbToHsl(seedRgb);
  const seedHex = rgbToHex(seedRgb);

  const primaryHue = seedHsl.h;
  const primarySat = clamp(Math.max(seedHsl.s, 48), 28, 86);
  const secondaryHue = seedHsl.h;
  const secondarySat = clamp(seedHsl.s * 0.36, 12, 32);
  const tertiaryHue = (seedHsl.h + 60) % 360;
  const tertiarySat = clamp(seedHsl.s * 0.56, 22, 54);
  const neutralHue = seedHsl.h;
  const neutralSat = clamp(seedHsl.s * 0.1, 4, 10);
  const neutralVariantSat = clamp(seedHsl.s * 0.2, 8, 18);
  const errorHue = 4;
  const errorSat = 76;

  const p = (t: number): string => toneHex(primaryHue, primarySat, t);
  const s = (t: number): string => toneHex(secondaryHue, secondarySat, t);
  const te = (t: number): string => toneHex(tertiaryHue, tertiarySat, t);
  const n = (t: number): string => toneHex(neutralHue, neutralSat, t);
  const nv = (t: number): string => toneHex(neutralHue, neutralVariantSat, t);
  const e = (t: number): string => toneHex(errorHue, errorSat, t);

  const light: ColorRoleMap = {
    primary: p(40),
    onPrimary: p(100),
    primaryContainer: p(90),
    onPrimaryContainer: p(10),
    secondary: s(40),
    onSecondary: s(100),
    secondaryContainer: s(90),
    onSecondaryContainer: s(10),
    tertiary: te(40),
    onTertiary: te(100),
    tertiaryContainer: te(90),
    onTertiaryContainer: te(10),
    background: n(98),
    onBackground: n(10),
    surface: n(98),
    onSurface: n(10),
    surfaceVariant: nv(90),
    onSurfaceVariant: nv(30),
    surfaceContainerLowest: n(100),
    surfaceContainerLow: n(96),
    surfaceContainer: n(94),
    surfaceContainerHigh: n(92),
    surfaceContainerHighest: n(90),
    outline: nv(50),
    outlineVariant: nv(80),
    error: e(40),
    onError: e(100),
    errorContainer: e(90),
    onErrorContainer: e(10),
  };

  const dark: ColorRoleMap = {
    primary: p(80),
    onPrimary: p(20),
    primaryContainer: p(30),
    onPrimaryContainer: p(90),
    secondary: s(80),
    onSecondary: s(20),
    secondaryContainer: s(30),
    onSecondaryContainer: s(90),
    tertiary: te(80),
    onTertiary: te(20),
    tertiaryContainer: te(30),
    onTertiaryContainer: te(90),
    background: n(6),
    onBackground: n(90),
    surface: n(6),
    onSurface: n(90),
    surfaceVariant: nv(30),
    onSurfaceVariant: nv(80),
    surfaceContainerLowest: n(4),
    surfaceContainerLow: n(10),
    surfaceContainer: n(12),
    surfaceContainerHigh: n(17),
    surfaceContainerHighest: n(22),
    outline: nv(60),
    outlineVariant: nv(30),
    error: e(80),
    onError: e(20),
    errorContainer: e(30),
    onErrorContainer: e(90),
  };

  return {
    seedHex,
    seedName,
    light,
    dark,
    ramps: {
      primary: buildRamp("Primary", primaryHue, primarySat),
      secondary: buildRamp("Secondary", secondaryHue, secondarySat),
      tertiary: buildRamp("Tertiary", tertiaryHue, tertiarySat),
      neutral: buildRamp("Neutral", neutralHue, neutralSat),
      neutralVariant: buildRamp("Neutral Variant", neutralHue, neutralVariantSat),
      error: buildRamp("Error", errorHue, errorSat),
    },
  };
}

function buildComposeSchemeCode(fnName: "lightColorScheme" | "darkColorScheme", varName: string, roles: ColorRoleMap): string {
  const entries = ROLE_ORDER.map((role) => `    ${role} = ${hexToCompose(roles[role])}`);
  return `val ${varName} = ${fnName}(\n${entries.join(",\n")}\n)`;
}

function buildFullComposeCode(theme: Material3Theme): string {
  return [
    `// Material 3 Color Schemes generated from seed ${theme.seedHex}`,
    buildComposeSchemeCode("lightColorScheme", "LightColorScheme", theme.light),
    "",
    buildComposeSchemeCode("darkColorScheme", "DarkColorScheme", theme.dark),
  ].join("\n");
}

function toKebabCase(camel: string): string {
  return camel.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

function buildCssTokens(theme: Material3Theme): string {
  const lightVars = ROLE_ORDER.map((r) => `  --md-sys-color-${toKebabCase(r)}: ${theme.light[r]};`).join("\n");
  const darkVars = ROLE_ORDER.map((r) => `  --md-sys-color-${toKebabCase(r)}: ${theme.dark[r]};`).join("\n");
  return [
    `/* Material 3 Tokens — Seed ${theme.seedHex} */`,
    `:root {\n${lightVars}\n}`,
    "",
    `@media (prefers-color-scheme: dark) {\n  :root {\n${darkVars.replace(/^  /gm, "    ")}\n  }\n}`,
  ].join("\n");
}

function buildJsonTokens(theme: Material3Theme): string {
  return JSON.stringify(
    {
      seed: theme.seedHex,
      light: theme.light,
      dark: theme.dark,
    },
    null,
    2
  );
}

function buildSchemeDetailMarkdown(theme: Material3Theme, mode: "both" | "light" | "dark"): string {
  const rows = ROLE_ORDER.map((role) => {
    if (mode === "light") {
      return `| \`${role}\` | \`${theme.light[role]}\` | \`${hexToCompose(theme.light[role])}\` |`;
    }
    if (mode === "dark") {
      return `| \`${role}\` | \`${theme.dark[role]}\` | \`${hexToCompose(theme.dark[role])}\` |`;
    }
    return `| \`${role}\` | \`${theme.light[role]}\` | \`${theme.dark[role]}\` |`;
  });

  const header =
    mode === "both"
      ? "| Role | Light | Dark |\n| --- | --- | --- |"
      : `| Role | ${mode === "light" ? "Light" : "Dark"} HEX | Compose |\n| --- | --- | --- |`;

  const codePreview =
    mode === "light"
      ? buildComposeSchemeCode("lightColorScheme", "LightColorScheme", theme.light)
      : mode === "dark"
      ? buildComposeSchemeCode("darkColorScheme", "DarkColorScheme", theme.dark)
      : buildFullComposeCode(theme);

  return [
    `# Material 3 ${mode === "both" ? "Light & Dark Schemes" : mode === "light" ? "Light Color Scheme" : "Dark Color Scheme"}`,
    `Seed: **${theme.seedName}** (\`${theme.seedHex}\`)`,
    "",
    header,
    ...rows,
    "",
    "### Jetpack Compose",
    "```kotlin",
    codePreview,
    "```",
  ].join("\n");
}

function buildTonalRampMarkdown(theme: Material3Theme): string {
  const displayTones = [10, 20, 30, 40, 60, 80, 90, 95];
  const rampList = [
    theme.ramps.primary,
    theme.ramps.secondary,
    theme.ramps.tertiary,
    theme.ramps.neutral,
    theme.ramps.neutralVariant,
    theme.ramps.error,
  ];

  const header = `| Palette | ${displayTones.map((t) => `T${t}`).join(" | ")} |`;
  const sep = `| --- | ${displayTones.map(() => "---").join(" | ")} |`;
  const rows = rampList.map(
    (ramp) => `| **${ramp.name}** | ${displayTones.map((t) => `\`${ramp.tones[t]}\``).join(" | ")} |`
  );

  return [
    `# Material 3 Tonal Palettes — ${theme.seedHex}`,
    "_Calibrated to CIE L* (HCT Tone axis 0–100)_",
    "",
    header,
    sep,
    ...rows,
  ].join("\n");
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

  const rgbMatch = q.match(/^rgba?\s*\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)$/);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) return { r, g, b };
  }

  return null;
}

function buildThemeActions(theme: Material3Theme): Action[] {
  return [
    {
      title: "Copy Compose Light + Dark Schemes",
      shortcut: "Enter",
      onAction: { type: "copy", text: buildFullComposeCode(theme) },
    },
    {
      title: "Copy Compose lightColorScheme(...)",
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: buildComposeSchemeCode("lightColorScheme", "LightColorScheme", theme.light) },
    },
    {
      title: "Copy Compose darkColorScheme(...)",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: buildComposeSchemeCode("darkColorScheme", "DarkColorScheme", theme.dark) },
    },
    {
      title: "Copy CSS Custom Properties",
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: buildCssTokens(theme) },
    },
    {
      title: "Copy JSON Design Tokens",
      shortcut: "Ctrl+4",
      onAction: { type: "copy", text: buildJsonTokens(theme) },
    },
  ];
}

function buildThemeItems(theme: Material3Theme): ListItem[] {
  const lightCompose = buildComposeSchemeCode("lightColorScheme", "LightColorScheme", theme.light);
  const darkCompose = buildComposeSchemeCode("darkColorScheme", "DarkColorScheme", theme.dark);
  const cssCode = buildCssTokens(theme);
  const jsonCode = buildJsonTokens(theme);

  return [
    {
      id: `m3-full-${theme.seedHex}`,
      title: `Compose Light & Dark ColorSchemes (${theme.seedHex})`,
      subtitle: `Primary ${theme.light.primary} / ${theme.dark.primary}  •  Surface ${theme.light.surface} / ${theme.dark.surface}`,
      accessories: ["Compose", "M3"],
      detailMarkdown: buildSchemeDetailMarkdown(theme, "both"),
      actions: buildThemeActions(theme),
    },
    {
      id: `m3-light-${theme.seedHex}`,
      title: `Light Color Scheme — Primary ${theme.light.primary}`,
      subtitle: `Container ${theme.light.primaryContainer}  •  Surface ${theme.light.surface}  •  SurfaceHigh ${theme.light.surfaceContainerHigh}`,
      accessories: ["Light", theme.light.primary],
      detailMarkdown: buildSchemeDetailMarkdown(theme, "light"),
      actions: [
        {
          title: "Copy Compose lightColorScheme(...)",
          shortcut: "Enter",
          onAction: { type: "copy", text: lightCompose },
        },
        {
          title: "Copy Light JSON Tokens",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: JSON.stringify(theme.light, null, 2) },
        },
      ],
    },
    {
      id: `m3-dark-${theme.seedHex}`,
      title: `Dark Color Scheme — Primary ${theme.dark.primary}`,
      subtitle: `Container ${theme.dark.primaryContainer}  •  Surface ${theme.dark.surface}  •  SurfaceHigh ${theme.dark.surfaceContainerHigh}`,
      accessories: ["Dark", theme.dark.primary],
      detailMarkdown: buildSchemeDetailMarkdown(theme, "dark"),
      actions: [
        {
          title: "Copy Compose darkColorScheme(...)",
          shortcut: "Enter",
          onAction: { type: "copy", text: darkCompose },
        },
        {
          title: "Copy Dark JSON Tokens",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: JSON.stringify(theme.dark, null, 2) },
        },
      ],
    },
    {
      id: `m3-css-${theme.seedHex}`,
      title: `CSS Custom Properties (--md-sys-color-*)`,
      subtitle: "Complete light :root and prefers-color-scheme: dark CSS variables",
      accessories: ["CSS", "29 roles"],
      detailMarkdown: `# Material 3 CSS Variables (${theme.seedHex})\n\n\`\`\`css\n${cssCode}\n\`\`\``,
      actions: [
        {
          title: "Copy CSS Custom Properties",
          shortcut: "Enter",
          onAction: { type: "copy", text: cssCode },
        },
      ],
    },
    {
      id: `m3-json-${theme.seedHex}`,
      title: `JSON Design Tokens (${theme.seedHex})`,
      subtitle: "Structured light & dark Material 3 token map for Figma / Style Dictionary",
      accessories: ["JSON", "Tokens"],
      detailMarkdown: `# Material 3 JSON Tokens (${theme.seedHex})\n\n\`\`\`json\n${jsonCode}\n\`\`\``,
      actions: [
        {
          title: "Copy JSON Design Tokens",
          shortcut: "Enter",
          onAction: { type: "copy", text: jsonCode },
        },
      ],
    },
    {
      id: `m3-ramps-${theme.seedHex}`,
      title: `Tonal Palettes (T0–T100) — Primary, Secondary, Tertiary, Neutral`,
      subtitle: `P40 ${theme.ramps.primary.tones[40]}  •  S40 ${theme.ramps.secondary.tones[40]}  •  T40 ${theme.ramps.tertiary.tones[40]}`,
      accessories: ["Tonal", "6 ramps"],
      detailMarkdown: buildTonalRampMarkdown(theme),
      actions: [
        {
          title: "Copy Tonal Palette JSON",
          shortcut: "Enter",
          onAction: {
            type: "copy",
            text: JSON.stringify(
              {
                seed: theme.seedHex,
                primary: theme.ramps.primary.tones,
                secondary: theme.ramps.secondary.tones,
                tertiary: theme.ramps.tertiary.tones,
                neutral: theme.ramps.neutral.tones,
                neutralVariant: theme.ramps.neutralVariant.tones,
                error: theme.ramps.error.tones,
              },
              null,
              2
            ),
          },
        },
      ],
    },
  ];
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();

  if (!query) {
    const items: ListItem[] = CURATED_SEEDS.map((preset) => {
      const theme = generateMaterial3Theme(parseColor(preset.hex)!, preset.name);
      return {
        id: `seed-${preset.hex}`,
        title: `${preset.name} (${preset.hex})`,
        subtitle: `${preset.note}  •  Light ${theme.light.primary} / Dark ${theme.dark.primary}`,
        accessories: ["Material 3", preset.hex],
        detailMarkdown: buildSchemeDetailMarkdown(theme, "both"),
        actions: buildThemeActions(theme),
      };
    });

    return {
      type: "list",
      placeholder: "Enter any brand seed HEX (#1A73E8, #6750A4, sage) or pick a Material You preset...",
      items,
    };
  }

  const parsed = parseColor(query);
  if (parsed) {
    const lower = query.toLowerCase();
    const label = NAMED_COLORS[lower]
      ? lower.charAt(0).toUpperCase() + lower.slice(1)
      : rgbToHex(parsed);
    const theme = generateMaterial3Theme(parsed, label);

    return {
      type: "list",
      placeholder: "Enter any brand seed HEX, RGB, or named color...",
      items: buildThemeItems(theme),
    };
  }

  const lower = query.toLowerCase();
  const matched = CURATED_SEEDS.filter((s) =>
    `${s.name} ${s.hex} ${s.note}`.toLowerCase().includes(lower)
  );

  if (matched.length === 1) {
    const p = matched[0];
    const theme = generateMaterial3Theme(parseColor(p.hex)!, p.name);
    return {
      type: "list",
      placeholder: "Enter any brand seed HEX, RGB, or named color...",
      items: buildThemeItems(theme),
    };
  }

  if (matched.length > 1) {
    return {
      type: "list",
      placeholder: "Enter any brand seed HEX, RGB, or named color...",
      items: matched.map((preset) => {
        const theme = generateMaterial3Theme(parseColor(preset.hex)!, preset.name);
        return {
          id: `seed-${preset.hex}`,
          title: `${preset.name} (${preset.hex})`,
          subtitle: `${preset.note}  •  Light ${theme.light.primary} / Dark ${theme.dark.primary}`,
          accessories: ["Material 3", preset.hex],
          detailMarkdown: buildSchemeDetailMarkdown(theme, "both"),
          actions: buildThemeActions(theme),
        };
      }),
    };
  }

  return {
    type: "list",
    placeholder: "Enter any brand seed HEX (#1A73E8, #6750A4) or preset name...",
    items: [
      {
        id: "m3-help",
        title: `Could not parse seed color "${query}"`,
        subtitle: "Try #1A73E8, #6750A4, 386a20, rgb(0, 106, 106), or sage",
        accessories: ["Help"],
        detailMarkdown: [
          "# Material 3 Tonal Palette Generator",
          "",
          "Generates complete **Light & Dark** Material 3 schemes (`primary`, `onPrimary`, `primaryContainer`, `secondary`, `tertiary`, `surface`, `surfaceContainerLow/High/Highest`, `outline`, `error`) and exports directly to:",
          "- **Jetpack Compose** (`lightColorScheme(...)` / `darkColorScheme(...)`)",
          "- **CSS Custom Properties** (`--md-sys-color-*`)",
          "- **JSON Design Tokens**",
        ].join("\n"),
        actions: [
          {
            title: "Copy Example Seed (#6750A4)",
            shortcut: "Enter",
            onAction: { type: "copy", text: "#6750A4" },
          },
        ],
      },
    ],
  };
}
