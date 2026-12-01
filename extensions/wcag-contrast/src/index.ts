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

interface ParsedColor {
  rgb: RGB;
  hex: string;
  label: string;
}

interface ShadeFix {
  hex: string;
  rgb: RGB;
  ratio: number;
  direction: "darker" | "lighter";
  deltaL: number;
}

interface ContrastEvaluation {
  fg: ParsedColor;
  bg: ParsedColor;
  ratio: number;
  fgLum: number;
  bgLum: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  badge: string;
  fixAALarge: ShadeFix | null;
  fixAA: ShadeFix | null;
  fixAAA: ShadeFix | null;
}

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#FFFFFF",
  red: "#EF4444",
  crimson: "#DC143C",
  rose: "#F43F5E",
  pink: "#EC4899",
  coral: "#FF7F50",
  orange: "#F97316",
  amber: "#F59E0B",
  gold: "#FFD700",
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
  zinc: "#71717A",
  neutral: "#737373",
  stone: "#78716C",
  charcoal: "#1F2937",
  obsidian: "#0F172A",
  silver: "#CBD5E1",
  ivory: "#FFFFF0",
  cream: "#FEFCE8",
  sand: "#E7E5E4",
};

const REFERENCE_BACKGROUNDS: Array<{ name: string; hex: string }> = [
  { name: "Pure White", hex: "#FFFFFF" },
  { name: "Slate 50", hex: "#F8FAFC" },
  { name: "Gray 900", hex: "#111827" },
  { name: "Pure Black", hex: "#000000" },
];

const CURATED_PAIRS: Array<{ title: string; fg: string; bg: string; note: string }> = [
  { title: "Slate 800 on White", fg: "#1E293B", bg: "#FFFFFF", note: "Crisp light-mode body text" },
  { title: "Blue 500 on White", fg: "#3B82F6", bg: "#FFFFFF", note: "Fails AA normal — auto-fix suggested" },
  { title: "Amber 500 on White", fg: "#F59E0B", bg: "#FFFFFF", note: "Warning accent needing darker shade" },
  { title: "Indigo 600 on Slate 50", fg: "#4F46E5", bg: "#F8FAFC", note: "Primary CTA button text/surface" },
  { title: "Emerald 400 on Slate 950", fg: "#34D399", bg: "#020617", note: "High-contrast dark-mode status" },
  { title: "Slate 400 on Gray 900", fg: "#94A3B8", bg: "#111827", note: "Muted secondary copy in dark theme" },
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

function rgbToString(c: RGB): string {
  return `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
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
    h: ((h % 360) + 360) % 360,
    s: s * 100,
    l: l * 100,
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

function hslToString(hsl: HSL): string {
  return `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`;
}

/**
 * WCAG 2.1 relative luminance (IEC 61966-2-1 sRGB threshold 0.04045).
 */
function relativeLuminance(c: RGB): number {
  const linearize = (channel: number): number => {
    const s = clamp(channel, 0, 255) / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(c.r) + 0.7152 * linearize(c.g) + 0.0722 * linearize(c.b);
}

function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseSingleColor(raw: string): ParsedColor | null {
  const trimmed = raw.trim();
  const q = trimmed.toLowerCase();
  if (!q) return null;

  if (NAMED_COLORS[q]) {
    const parsed = parseSingleColor(NAMED_COLORS[q]);
    if (!parsed) return null;
    return { rgb: parsed.rgb, hex: parsed.hex, label: `${trimmed} (${parsed.hex})` };
  }

  const composeMatch = q.match(/^(?:color\s*\(\s*)?0x[0-9a-f]{2}([0-9a-f]{6})\)?$/i);
  if (composeMatch) {
    const hexBody = composeMatch[1];
    const rgb: RGB = {
      r: parseInt(hexBody.slice(0, 2), 16),
      g: parseInt(hexBody.slice(2, 4), 16),
      b: parseInt(hexBody.slice(4, 6), 16),
    };
    const hex = rgbToHex(rgb);
    return { rgb, hex, label: hex };
  }

  const hexMatch = q.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    const body = hexMatch[1];
    const rgb: RGB =
      body.length === 3
        ? {
            r: parseInt(body[0] + body[0], 16),
            g: parseInt(body[1] + body[1], 16),
            b: parseInt(body[2] + body[2], 16),
          }
        : {
            r: parseInt(body.slice(0, 2), 16),
            g: parseInt(body.slice(2, 4), 16),
            b: parseInt(body.slice(4, 6), 16),
          };
    const hex = rgbToHex(rgb);
    return { rgb, hex, label: hex };
  }

  const rgbMatch = q.match(
    /^rgba?\s*\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.%]+)?\s*\)$/
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      const rgb: RGB = { r, g, b };
      const hex = rgbToHex(rgb);
      return { rgb, hex, label: hex };
    }
  }

  const hslMatch = q.match(
    /^hsla?\s*\(\s*(\d{1,3})(?:deg)?\s*[,\s]\s*(\d{1,3})%?\s*[,\s]\s*(\d{1,3})%?(?:\s*[,/]\s*[\d.%]+)?\s*\)$/
  );
  if (hslMatch) {
    const rgb = hslToRgb({
      h: Number(hslMatch[1]),
      s: Number(hslMatch[2]),
      l: Number(hslMatch[3]),
    });
    const hex = rgbToHex(rgb);
    return { rgb, hex, label: hex };
  }

  return null;
}

/**
 * Extracts 1 or 2 color tokens from a query like:
 * "#1E293B #FFFFFF", "3b82f6 white", "#0F172A on #F8FAFC", "rgb(15, 23, 42) vs white"
 */
function extractColorsFromQuery(query: string): ParsedColor[] {
  const whole = parseSingleColor(query);
  if (whole) return [whole];

  const tokens: string[] = [];
  let current = "";
  let depth = 0;

  for (let i = 0; i < query.length; i++) {
    const ch = query[i];
    if (ch === "(") {
      depth++;
      current += ch;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (depth === 0 && /[\s,;/|]/.test(ch)) {
      if (current.trim()) tokens.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) tokens.push(current.trim());

  const connectors = new Set(["on", "vs", "over", "against", "with", "bg", "fg", "to", "->", "-"]);
  const colors: ParsedColor[] = [];
  for (const tok of tokens) {
    if (connectors.has(tok.toLowerCase())) continue;
    const parsed = parseSingleColor(tok);
    if (parsed) {
      colors.push(parsed);
      if (colors.length === 2) break;
    }
  }
  return colors;
}

/**
 * Binary-searches HSL lightness in both darker and lighter directions to find
 * the closest foreground shade (preserving hue and saturation) meeting targetRatio.
 */
function findClosestPassingShade(fg: RGB, bg: RGB, targetRatio: number): ShadeFix | null {
  if (contrastRatio(fg, bg) >= targetRatio) return null;

  const baseHsl = rgbToHsl(fg);
  const candidates: ShadeFix[] = [];

  // Search darker direction [0, baseHsl.l]
  const darkestRgb = hslToRgb({ h: baseHsl.h, s: baseHsl.s, l: 0 });
  if (contrastRatio(darkestRgb, bg) >= targetRatio) {
    let lo = 0;
    let hi = baseHsl.l;
    let bestRgb = darkestRgb;
    let bestL = 0;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const cand = hslToRgb({ h: baseHsl.h, s: baseHsl.s, l: mid });
      if (contrastRatio(cand, bg) >= targetRatio) {
        bestRgb = cand;
        bestL = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const ratio = contrastRatio(bestRgb, bg);
    if (ratio >= targetRatio) {
      candidates.push({
        hex: rgbToHex(bestRgb),
        rgb: bestRgb,
        ratio,
        direction: "darker",
        deltaL: Math.abs(baseHsl.l - bestL),
      });
    }
  }

  // Search lighter direction [baseHsl.l, 100]
  const lightestRgb = hslToRgb({ h: baseHsl.h, s: baseHsl.s, l: 100 });
  if (contrastRatio(lightestRgb, bg) >= targetRatio) {
    let lo = baseHsl.l;
    let hi = 100;
    let bestRgb = lightestRgb;
    let bestL = 100;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const cand = hslToRgb({ h: baseHsl.h, s: baseHsl.s, l: mid });
      if (contrastRatio(cand, bg) >= targetRatio) {
        bestRgb = cand;
        bestL = mid;
        hi = mid;
      } else {
        lo = mid;
      }
    }
    const ratio = contrastRatio(bestRgb, bg);
    if (ratio >= targetRatio) {
      candidates.push({
        hex: rgbToHex(bestRgb),
        rgb: bestRgb,
        ratio,
        direction: "lighter",
        deltaL: Math.abs(bestL - baseHsl.l),
      });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.deltaL - b.deltaL);
  return candidates[0];
}

function evaluatePair(fg: ParsedColor, bg: ParsedColor): ContrastEvaluation {
  const fgLum = relativeLuminance(fg.rgb);
  const bgLum = relativeLuminance(bg.rgb);
  const ratio = (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);
  const aaNormal = ratio >= 4.5;
  const aaLarge = ratio >= 3.0;
  const aaaNormal = ratio >= 7.0;
  const aaaLarge = ratio >= 4.5;
  const badge = aaaNormal ? "AAA" : aaNormal ? "AA" : aaLarge ? "AA Large" : "Fail";

  return {
    fg,
    bg,
    ratio,
    fgLum,
    bgLum,
    aaNormal,
    aaLarge,
    aaaNormal,
    aaaLarge,
    badge,
    fixAALarge: aaLarge ? null : findClosestPassingShade(fg.rgb, bg.rgb, 3.0),
    fixAA: aaNormal ? null : findClosestPassingShade(fg.rgb, bg.rgb, 4.5),
    fixAAA: aaaNormal ? null : findClosestPassingShade(fg.rgb, bg.rgb, 7.0),
  };
}

function buildSummaryText(ev: ContrastEvaluation): string {
  const parts = [
    `WCAG 2.1 Contrast: ${ev.fg.hex} on ${ev.bg.hex} = ${ev.ratio.toFixed(2)}:1 (${ev.badge})`,
    `Normal AA: ${ev.aaNormal ? "PASS" : "FAIL"} | Large AA: ${ev.aaLarge ? "PASS" : "FAIL"} | Normal AAA: ${ev.aaaNormal ? "PASS" : "FAIL"} | Large AAA: ${ev.aaaLarge ? "PASS" : "FAIL"}`,
  ];
  if (ev.fixAA) {
    parts.push(`Closest AA (4.5:1) shade: ${ev.fixAA.hex} (${ev.fixAA.ratio.toFixed(2)}:1)`);
  }
  if (ev.fixAAA) {
    parts.push(`Closest AAA (7.0:1) shade: ${ev.fixAAA.hex} (${ev.fixAAA.ratio.toFixed(2)}:1)`);
  }
  return parts.join("\n");
}

function buildDetailMarkdown(ev: ContrastEvaluation, heading?: string): string {
  const ratioStr = `${ev.ratio.toFixed(2)}:1`;
  const statusIcon = (pass: boolean): string => (pass ? "PASS" : "FAIL");
  const fgHsl = rgbToHsl(ev.fg.rgb);
  const bgHsl = rgbToHsl(ev.bg.rgb);

  const lines: string[] = [
    `# ${heading || `${ev.fg.hex} on ${ev.bg.hex}`}`,
    `### Contrast Ratio: **${ratioStr}** — **${ev.badge}**`,
    "",
    "### WCAG 2.1 Compliance",
    "| Criterion | Threshold | Result |",
    "| --- | --- | --- |",
    `| **Normal Text AA** | ≥ 4.50:1 | **${statusIcon(ev.aaNormal)}** |`,
    `| **Large Text / UI AA** | ≥ 3.00:1 | **${statusIcon(ev.aaLarge)}** |`,
    `| **Normal Text AAA** | ≥ 7.00:1 | **${statusIcon(ev.aaaNormal)}** |`,
    `| **Large Text AAA** | ≥ 4.50:1 | **${statusIcon(ev.aaaLarge)}** |`,
    "",
    "### Color Metrics",
    "| Role | HEX | RGB | HSL | Luminance |",
    "| --- | --- | --- | --- | --- |",
    `| **Foreground** | \`${ev.fg.hex}\` | \`${rgbToString(ev.fg.rgb)}\` | \`${hslToString(fgHsl)}\` | \`${ev.fgLum.toFixed(4)}\` |`,
    `| **Background** | \`${ev.bg.hex}\` | \`${rgbToString(ev.bg.rgb)}\` | \`${hslToString(bgHsl)}\` | \`${ev.bgLum.toFixed(4)}\` |`,
  ];

  if (ev.fixAALarge || ev.fixAA || ev.fixAAA) {
    lines.push("", "### Closest Passing Foreground Shades");
    lines.push("| Target Level | Suggested HEX | Direction | Resulting Ratio |");
    lines.push("| --- | --- | --- | --- |");
    if (ev.fixAALarge) {
      lines.push(
        `| **AA Large (3.0:1)** | \`${ev.fixAALarge.hex}\` | ${ev.fixAALarge.direction} | **${ev.fixAALarge.ratio.toFixed(2)}:1** |`
      );
    }
    if (ev.fixAA) {
      lines.push(
        `| **AA Normal (4.5:1)** | \`${ev.fixAA.hex}\` | ${ev.fixAA.direction} | **${ev.fixAA.ratio.toFixed(2)}:1** |`
      );
    }
    if (ev.fixAAA) {
      lines.push(
        `| **AAA Normal (7.0:1)** | \`${ev.fixAAA.hex}\` | ${ev.fixAAA.direction} | **${ev.fixAAA.ratio.toFixed(2)}:1** |`
      );
    }
  } else {
    lines.push("", "_Passes all WCAG 2.1 AA and AAA requirements with no shade adjustment needed._");
  }

  lines.push(
    "",
    "### CSS Snippet",
    "```css",
    `.element {\n  color: ${ev.fixAA ? ev.fixAA.hex : ev.fg.hex};\n  background-color: ${ev.bg.hex};\n}`,
    "```"
  );

  return lines.join("\n");
}

function buildPairActions(ev: ContrastEvaluation): Action[] {
  const ratioText = `${ev.ratio.toFixed(2)}:1`;
  const summaryText = buildSummaryText(ev);
  const actions: Action[] = [];

  if (!ev.aaNormal && ev.fixAA) {
    actions.push({
      title: `Copy Closest Passing AA HEX (${ev.fixAA.hex})`,
      shortcut: "Enter",
      onAction: { type: "copy", text: ev.fixAA.hex },
    });
    actions.push({
      title: `Copy WCAG Summary (${ratioText})`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: summaryText },
    });
  } else {
    actions.push({
      title: `Copy WCAG Summary (${ratioText})`,
      shortcut: "Enter",
      onAction: { type: "copy", text: summaryText },
    });
    actions.push({
      title: `Copy Contrast Ratio (${ratioText})`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: ratioText },
    });
  }

  if (ev.fixAA && ev.aaNormal === false) {
    actions.push({
      title: `Copy Contrast Ratio (${ratioText})`,
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: ratioText },
    });
  }

  if (ev.fixAAA) {
    actions.push({
      title: `Copy Closest Passing AAA HEX (${ev.fixAAA.hex})`,
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: ev.fixAAA.hex },
    });
  }

  actions.push({
    title: `Copy CSS Pair (${ev.fg.hex} / ${ev.bg.hex})`,
    shortcut: "Ctrl+4",
    onAction: {
      type: "copy",
      text: `color: ${ev.fg.hex};\nbackground-color: ${ev.bg.hex};`,
    },
  });

  return actions;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();
  const items: ListItem[] = [];

  if (!query) {
    for (const preset of CURATED_PAIRS) {
      const fg = parseSingleColor(preset.fg)!;
      const bg = parseSingleColor(preset.bg)!;
      const ev = evaluatePair(fg, bg);
      const fixNote = ev.fixAA ? `  •  Fix AA: ${ev.fixAA.hex}` : "";
      items.push({
        id: `preset-${fg.hex}-${bg.hex}`,
        title: `${preset.title}  —  ${ev.ratio.toFixed(2)}:1 (${ev.badge})`,
        subtitle: `${fg.hex} on ${bg.hex}  •  ${preset.note}${fixNote}`,
        accessories: [`${ev.ratio.toFixed(2)}:1`, ev.badge],
        detailMarkdown: buildDetailMarkdown(ev, preset.title),
        actions: buildPairActions(ev),
      });
    }

    return {
      type: "list",
      placeholder: "Type 1 or 2 colors, e.g. #1E293B #FFFFFF, 3b82f6 white, or #0F172A on #F8FAFC...",
      items,
    };
  }

  const parsedColors = extractColorsFromQuery(query);

  if (parsedColors.length >= 2) {
    const [fg, bg] = parsedColors;
    const ev = evaluatePair(fg, bg);
    const ratioStr = `${ev.ratio.toFixed(2)}:1`;
    const subtitleParts = [
      `AA: ${ev.aaNormal ? "Pass" : "Fail"}`,
      `Large AA: ${ev.aaLarge ? "Pass" : "Fail"}`,
      `AAA: ${ev.aaaNormal ? "Pass" : "Fail"}`,
    ];
    if (ev.fixAA) subtitleParts.push(`Suggested AA: ${ev.fixAA.hex}`);

    items.push({
      id: `pair-${fg.hex}-${bg.hex}`,
      title: `${fg.hex} on ${bg.hex}  —  ${ratioStr} (${ev.badge})`,
      subtitle: subtitleParts.join("  •  "),
      accessories: [ratioStr, ev.badge],
      detailMarkdown: buildDetailMarkdown(ev),
      actions: buildPairActions(ev),
    });

    if (ev.fixAA) {
      const fixedFg: ParsedColor = { rgb: ev.fixAA.rgb, hex: ev.fixAA.hex, label: ev.fixAA.hex };
      const fixedEv = evaluatePair(fixedFg, bg);
      items.push({
        id: `fix-aa-${ev.fixAA.hex}`,
        title: `Closest Passing AA Shade: ${ev.fixAA.hex} (${ev.fixAA.ratio.toFixed(2)}:1)`,
        subtitle: `${ev.fixAA.direction === "darker" ? "Darkened" : "Lightened"} from ${fg.hex} to pass WCAG AA Normal (4.5:1)`,
        accessories: ["AA Fix", ev.fixAA.hex],
        detailMarkdown: buildDetailMarkdown(fixedEv, `Suggested AA Shade: ${ev.fixAA.hex} on ${bg.hex}`),
        actions: [
          {
            title: `Copy Passing AA HEX (${ev.fixAA.hex})`,
            shortcut: "Enter",
            onAction: { type: "copy", text: ev.fixAA.hex },
          },
          {
            title: `Copy Ratio (${ev.fixAA.ratio.toFixed(2)}:1)`,
            shortcut: "Ctrl+1",
            onAction: { type: "copy", text: `${ev.fixAA.ratio.toFixed(2)}:1` },
          },
        ],
      });
    }

    if (ev.fixAAA && (!ev.fixAA || ev.fixAAA.hex !== ev.fixAA.hex)) {
      const fixedFg: ParsedColor = { rgb: ev.fixAAA.rgb, hex: ev.fixAAA.hex, label: ev.fixAAA.hex };
      const fixedEv = evaluatePair(fixedFg, bg);
      items.push({
        id: `fix-aaa-${ev.fixAAA.hex}`,
        title: `Closest Passing AAA Shade: ${ev.fixAAA.hex} (${ev.fixAAA.ratio.toFixed(2)}:1)`,
        subtitle: `${ev.fixAAA.direction === "darker" ? "Darkened" : "Lightened"} from ${fg.hex} to pass WCAG AAA Normal (7.0:1)`,
        accessories: ["AAA Fix", ev.fixAAA.hex],
        detailMarkdown: buildDetailMarkdown(fixedEv, `Suggested AAA Shade: ${ev.fixAAA.hex} on ${bg.hex}`),
        actions: [
          {
            title: `Copy Passing AAA HEX (${ev.fixAAA.hex})`,
            shortcut: "Enter",
            onAction: { type: "copy", text: ev.fixAAA.hex },
          },
          {
            title: `Copy Ratio (${ev.fixAAA.ratio.toFixed(2)}:1)`,
            shortcut: "Ctrl+1",
            onAction: { type: "copy", text: `${ev.fixAAA.ratio.toFixed(2)}:1` },
          },
        ],
      });
    }

    // Also include swapped fg/bg check for convenience (same ratio, different suggested shade)
    const swappedEv = evaluatePair(bg, fg);
    items.push({
      id: `swapped-${bg.hex}-${fg.hex}`,
      title: `Reversed: ${bg.hex} on ${fg.hex}  —  ${swappedEv.ratio.toFixed(2)}:1 (${swappedEv.badge})`,
      subtitle: swappedEv.fixAA
        ? `If using ${fg.hex} as background, adjust foreground to ${swappedEv.fixAA.hex} for AA`
        : `Foreground and background swapped — passes AA`,
      accessories: ["Swapped", swappedEv.badge],
      detailMarkdown: buildDetailMarkdown(swappedEv, `Reversed: ${bg.hex} on ${fg.hex}`),
      actions: buildPairActions(swappedEv),
    });

    return {
      type: "list",
      placeholder: "Type 2 colors (e.g. #1E293B #FFFFFF) or 1 color to test against light & dark...",
      items,
    };
  }

  if (parsedColors.length === 1) {
    const fg = parsedColors[0];
    for (const ref of REFERENCE_BACKGROUNDS) {
      const bg = parseSingleColor(ref.hex)!;
      const ev = evaluatePair(fg, bg);
      const fixSuffix = ev.fixAA ? `  •  AA Fix: ${ev.fixAA.hex}` : ev.fixAAA ? `  •  AAA Fix: ${ev.fixAAA.hex}` : "";
      items.push({
        id: `ref-${fg.hex}-${bg.hex}`,
        title: `${fg.hex} on ${ref.name} (${ref.hex})  —  ${ev.ratio.toFixed(2)}:1`,
        subtitle: `AA: ${ev.aaNormal ? "Pass" : "Fail"}  •  Large AA: ${ev.aaLarge ? "Pass" : "Fail"}  •  AAA: ${ev.aaaNormal ? "Pass" : "Fail"}${fixSuffix}`,
        accessories: [`${ev.ratio.toFixed(2)}:1`, ev.badge],
        detailMarkdown: buildDetailMarkdown(ev, `${fg.hex} on ${ref.name} (${ref.hex})`),
        actions: buildPairActions(ev),
      });
    }

    return {
      type: "list",
      placeholder: "Add a second color to compare (e.g. #3B82F6 on #0F172A)...",
      items,
    };
  }

  // Fallback when query doesn't parse as color(s)
  items.push({
    id: "usage-hint",
    title: "Enter 1 or 2 colors to check WCAG 2.1 contrast",
    subtitle: "Examples: #1E293B #FFFFFF • 3b82f6 white • #0F172A on #F8FAFC • rgb(59,130,246) black",
    accessories: ["Help"],
    detailMarkdown: [
      "# WCAG 2.1 Contrast Checker",
      "",
      `Could not parse a color from \`${query}\`.`,
      "",
      "### Supported Formats",
      "- **HEX**: `#1E293B`, `3b82f6`, `#fff`",
      "- **RGB / HSL**: `rgb(15, 23, 42)`, `hsl(217, 91%, 60%)`",
      "- **Named Colors**: `white`, `black`, `slate`, `indigo`, `emerald`, `amber`, `rose`",
      "- **Single Color**: Checks automatically against `#FFFFFF`, `#F8FAFC`, `#111827`, and `#000000`",
      "- **Color Pair**: `#0F172A on #F8FAFC`, `3b82f6 white`, `#F59E0B / #111827`",
    ].join("\n"),
    actions: [
      {
        title: "Copy Example Query (#1E293B #FFFFFF)",
        shortcut: "Enter",
        onAction: { type: "copy", text: "#1E293B #FFFFFF" },
      },
    ],
  });

  return {
    type: "list",
    placeholder: "Type 1 or 2 colors, e.g. #1E293B #FFFFFF, 3b82f6 white, or #0F172A on #F8FAFC...",
    items,
  };
}
