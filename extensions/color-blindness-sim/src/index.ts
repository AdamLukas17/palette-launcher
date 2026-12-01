import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface Lab {
  L: number;
  a: number;
  b: number;
}

type CvdId =
  | "protanopia"
  | "deuteranopia"
  | "tritanopia"
  | "protanomaly"
  | "deuteranomaly"
  | "achromatopsia";

interface CvdProfile {
  id: CvdId;
  name: string;
  prevalence: string;
  mechanism: string;
}

interface SingleSimResult {
  profile: CvdProfile;
  simRgb: RGB;
  simHex: string;
  deltaE: number;
  contrastVsWhiteOrig: number;
  contrastVsWhiteSim: number;
}

interface PairSimResult {
  profile: CvdProfile;
  simA: RGB;
  simB: RGB;
  hexA: string;
  hexB: string;
  deltaE: number;
  contrastOrig: number;
  contrastSim: number;
  risk: "Safe" | "Caution" | "Collision";
}

type Matrix3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number]
];

const NAMED_COLORS: Record<string, string> = {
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
  magenta: "#D946EF",
  slate: "#64748B",
  gray: "#6B7280",
  grey: "#6B7280",
  charcoal: "#1F2937",
  obsidian: "#0F172A",
  black: "#000000",
  white: "#FFFFFF",
};

const CVD_PROFILES: CvdProfile[] = [
  {
    id: "protanopia",
    name: "Protanopia",
    prevalence: "~1.0% males",
    mechanism: "Missing L-cones (red-blind)",
  },
  {
    id: "deuteranopia",
    name: "Deuteranopia",
    prevalence: "~1.1% males",
    mechanism: "Missing M-cones (green-blind)",
  },
  {
    id: "tritanopia",
    name: "Tritanopia",
    prevalence: "~0.002% all",
    mechanism: "Missing S-cones (blue-yellow blind)",
  },
  {
    id: "protanomaly",
    name: "Protanomaly",
    prevalence: "~1.0% males",
    mechanism: "Shifted L-cones (red-weak)",
  },
  {
    id: "deuteranomaly",
    name: "Deuteranomaly",
    prevalence: "~4.9% males",
    mechanism: "Shifted M-cones (green-weak, most common)",
  },
  {
    id: "achromatopsia",
    name: "Achromatopsia",
    prevalence: "~0.003% all",
    mechanism: "No functional cones (monochromacy)",
  },
];

// Viénot (1999) linear sRGB dichromacy matrices (rows sum to 1.0)
const MAT_PROTANOPIA: Matrix3 = [
  [0.152286, 1.052583, -0.204868],
  [0.114503, 0.786281, 0.099216],
  [-0.003882, -0.048116, 1.051998],
];

const MAT_DEUTERANOPIA: Matrix3 = [
  [0.367322, 0.860646, -0.227968],
  [0.280085, 0.672501, 0.047413],
  [-0.01182, 0.04294, 0.968881],
];

// Brettel (1997) two-plane linear sRGB projection for Tritanopia
const MAT_TRITANOPIA_PLANE_1: Matrix3 = [
  [1.01354, 0.14268, -0.15622],
  [-0.01181, 0.87561, 0.13619],
  [0.07707, 0.81208, 0.11085],
];

const MAT_TRITANOPIA_PLANE_2: Matrix3 = [
  [0.93337, 0.19999, -0.13336],
  [0.05809, 0.82565, 0.11626],
  [-0.37923, 1.13825, 0.24098],
];

// 60% severity anomalous trichromacy (linear sRGB interpolation toward dichromacy)
const MAT_PROTANOMALY: Matrix3 = [
  [0.491372, 0.63155, -0.122921],
  [0.068702, 0.871769, 0.05953],
  [-0.002329, -0.02887, 1.031199],
];

const MAT_DEUTERANOMALY: Matrix3 = [
  [0.620393, 0.516388, -0.136781],
  [0.168051, 0.803501, 0.028448],
  [-0.007092, 0.025764, 0.981329],
];

const OKABE_ITO_SAFE_PAIRS: Array<{ name: string; a: string; b: string; use: string }> = [
  { name: "Okabe-Ito Blue & Vermilion", a: "#0072B2", b: "#D55E00", use: "Error vs Primary / Chart series" },
  { name: "Okabe-Ito Sky & Orange", a: "#56B4E9", b: "#E69F00", use: "High-visibility status tags" },
  { name: "Indigo & Amber", a: "#1D4ED8", b: "#F59E0B", use: "UI badges & action contrast" },
  { name: "Teal & Magenta", a: "#009E73", b: "#CC79A7", use: "Positive vs Highlight states" },
];

const CURATED_TESTS: Array<{ label: string; colors: [string, string] | [string]; note: string }> = [
  { label: "Error Red vs Success Green", colors: ["#EF4444", "#22C55E"], note: "Classic red-green CVD collision test" },
  { label: "Okabe-Ito Blue vs Vermilion", colors: ["#0072B2", "#D55E00"], note: "Gold-standard CVD-safe UI pair" },
  { label: "Violet vs Teal", colors: ["#8B5CF6", "#14B8A6"], note: "Modern dashboard chart pair" },
  { label: "Amber vs Lime", colors: ["#F59E0B", "#84CC16"], note: "High-risk deuteranopia overlap" },
  { label: "Single Color: Rose 500", colors: ["#F43F5E"], note: "Inspect all 6 CVD simulations" },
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

function srgbToLinear(c255: number): number {
  const s = clamp(c255, 0, 255) / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function linearToSrgb(lin: number): number {
  const c = clamp(lin, 0, 1);
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clamp(Math.round(s * 255), 0, 255);
}

function applyLinearMatrix(lin: [number, number, number], m: Matrix3): RGB {
  const r = m[0][0] * lin[0] + m[0][1] * lin[1] + m[0][2] * lin[2];
  const g = m[1][0] * lin[0] + m[1][1] * lin[1] + m[1][2] * lin[2];
  const b = m[2][0] * lin[0] + m[2][1] * lin[1] + m[2][2] * lin[2];
  return {
    r: linearToSrgb(r),
    g: linearToSrgb(g),
    b: linearToSrgb(b),
  };
}

function simulateCvd(rgb: RGB, type: CvdId): RGB {
  const lin: [number, number, number] = [
    srgbToLinear(rgb.r),
    srgbToLinear(rgb.g),
    srgbToLinear(rgb.b),
  ];

  switch (type) {
    case "protanopia":
      return applyLinearMatrix(lin, MAT_PROTANOPIA);
    case "deuteranopia":
      return applyLinearMatrix(lin, MAT_DEUTERANOPIA);
    case "tritanopia": {
      const sep = lin[0] * 0.34478 - lin[1] * 0.65518 + lin[2] * 0.31039;
      return applyLinearMatrix(lin, sep >= 0 ? MAT_TRITANOPIA_PLANE_1 : MAT_TRITANOPIA_PLANE_2);
    }
    case "protanomaly":
      return applyLinearMatrix(lin, MAT_PROTANOMALY);
    case "deuteranomaly":
      return applyLinearMatrix(lin, MAT_DEUTERANOMALY);
    case "achromatopsia": {
      const y = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
      const v = linearToSrgb(y);
      return { r: v, g: v, b: v };
    }
  }
}

function relativeLuminance(c: RGB): number {
  return 0.2126 * srgbToLinear(c.r) + 0.7152 * srgbToLinear(c.g) + 0.0722 * srgbToLinear(c.b);
}

function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/**
 * Converts sRGB to CIE L*a*b* (D65) to measure perceptual Delta-E.
 */
function rgbToLab(c: RGB): Lab {
  const r = srgbToLinear(c.r);
  const g = srgbToLinear(c.g);
  const b = srgbToLinear(c.b);

  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;

  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

function deltaE(c1: RGB, c2: RGB): number {
  const lab1 = rgbToLab(c1);
  const lab2 = rgbToLab(c2);
  const dL = lab1.L - lab2.L;
  const da = lab1.a - lab2.a;
  const db = lab1.b - lab2.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

function parseSingleColor(raw: string): RGB | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;

  if (NAMED_COLORS[q]) {
    return parseSingleColor(NAMED_COLORS[q]);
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

function extractColors(query: string): RGB[] {
  const single = parseSingleColor(query);
  if (single) return [single];

  const tokens: string[] = [];
  let cur = "";
  let depth = 0;
  for (let i = 0; i < query.length; i++) {
    const ch = query[i];
    if (ch === "(") {
      depth++;
      cur += ch;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
      cur += ch;
    } else if (depth === 0 && /[\s,;/|]/.test(ch)) {
      if (cur.trim()) tokens.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) tokens.push(cur.trim());

  const skip = new Set(["on", "vs", "and", "with", "over", "&", "+", "->"]);
  const found: RGB[] = [];
  for (const tok of tokens) {
    if (skip.has(tok.toLowerCase())) continue;
    const c = parseSingleColor(tok);
    if (c) {
      found.push(c);
      if (found.length === 2) break;
    }
  }
  return found;
}

function evaluateSingleColor(rgb: RGB): SingleSimResult[] {
  const white: RGB = { r: 255, g: 255, b: 255 };
  const origVsWhite = contrastRatio(rgb, white);
  return CVD_PROFILES.map((profile) => {
    const simRgb = simulateCvd(rgb, profile.id);
    return {
      profile,
      simRgb,
      simHex: rgbToHex(simRgb),
      deltaE: deltaE(rgb, simRgb),
      contrastVsWhiteOrig: origVsWhite,
      contrastVsWhiteSim: contrastRatio(simRgb, white),
    };
  });
}

function evaluateColorPair(a: RGB, b: RGB): PairSimResult[] {
  const origContrast = contrastRatio(a, b);
  return CVD_PROFILES.map((profile) => {
    const simA = simulateCvd(a, profile.id);
    const simB = simulateCvd(b, profile.id);
    const dE = deltaE(simA, simB);
    const simContrast = contrastRatio(simA, simB);
    const risk: "Safe" | "Caution" | "Collision" =
      dE < 14 && simContrast < 2.2 ? "Collision" : dE < 24 ? "Caution" : "Safe";

    return {
      profile,
      simA,
      simB,
      hexA: rgbToHex(simA),
      hexB: rgbToHex(simB),
      deltaE: dE,
      contrastOrig: origContrast,
      contrastSim: simContrast,
      risk,
    };
  });
}

function buildSingleDetailMarkdown(origHex: string, results: SingleSimResult[]): string {
  const rows = results.map((r) => {
    const shift = r.contrastVsWhiteSim - r.contrastVsWhiteOrig;
    const shiftSign = shift >= 0 ? "+" : "";
    return `| **${r.profile.name}** | \`${r.simHex}\` | ${r.deltaE.toFixed(1)} | ${r.contrastVsWhiteSim.toFixed(2)}:1 (${shiftSign}${shift.toFixed(2)}) | ${r.profile.prevalence} |`;
  });

  return [
    `# CVD Simulation — ${origHex}`,
    "_Viénot (1999) / Brettel (1997) linearized sRGB simulation_",
    "",
    "| Vision Profile | Simulated HEX | Perceptual ΔE | Contrast vs White (Shift) | Prevalence |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    "### Interpreting ΔE Shift",
    "- **ΔE < 10**: Color looks nearly identical to original.",
    "- **ΔE 10–30**: Noticeable hue/luminance shift; check contrast against adjacent accents.",
    "- **ΔE > 30**: Strong perceived shift — avoid relying on color alone for meaning.",
  ].join("\n");
}

function buildPairDetailMarkdown(
  hexA: string,
  hexB: string,
  origDeltaE: number,
  origContrast: number,
  results: PairSimResult[],
  title?: string
): string {
  const rows = results.map((r) => {
    const shift = r.contrastSim - r.contrastOrig;
    const sign = shift >= 0 ? "+" : "";
    return `| **${r.profile.name}** | \`${r.hexA}\` vs \`${r.hexB}\` | ${r.deltaE.toFixed(1)} | ${r.contrastSim.toFixed(2)}:1 (${sign}${shift.toFixed(2)}) | **${r.risk}** |`;
  });

  const hasRisk = results.some((r) => r.profile.id !== "achromatopsia" && r.risk !== "Safe");
  const safeRows = OKABE_ITO_SAFE_PAIRS.map(
    (p) => `| **${p.name}** | \`${p.a}\` + \`${p.b}\` | ${p.use} |`
  );

  const lines: string[] = [
    `# ${title || `Pair CVD Analysis: ${hexA} vs ${hexB}`}`,
    `Original separation: **ΔE ${origDeltaE.toFixed(1)}**  •  WCAG Contrast: **${origContrast.toFixed(2)}:1**`,
    "",
    "| Vision Profile | Simulated Pair | Pair ΔE | Contrast (Shift) | Status |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    hasRisk
      ? "### Recommendation: Pair Collides Under Red-Green / Blue-Yellow CVD\nPair hues with different **luminance** (contrast ≥ 3:1) plus icons/patterns, or switch to a CVD-safe palette below:"
      : "### Recommendation: CVD-Distinguishable Pair\nThis pair maintains strong perceptual separation across trichromatic and dichromatic vision.",
    "",
    "### CVD-Safe Reference Pairs (Okabe-Ito & High-Separation)",
    "| Palette Pair | HEX Pair | Ideal Usage |",
    "| --- | --- | --- |",
    ...safeRows,
  ];

  return lines.join("\n");
}

function buildSingleReportItems(rgb: RGB): ListItem[] {
  const origHex = rgbToHex(rgb);
  const results = evaluateSingleColor(rgb);
  const fullMd = buildSingleDetailMarkdown(origHex, results);
  const summaryCopy = results
    .map((r) => `${r.profile.name}: ${r.simHex} (ΔE ${r.deltaE.toFixed(1)})`)
    .join("\n");

  const items: ListItem[] = [
    {
      id: `cvd-overview-${origHex}`,
      title: `All 6 CVD Simulations for ${origHex}`,
      subtitle: results.slice(0, 3).map((r) => `${r.profile.name.slice(0, 4)}: ${r.simHex}`).join("  •  "),
      accessories: ["Overview", origHex],
      detailMarkdown: fullMd,
      actions: [
        {
          title: "Copy Full Simulation Summary",
          shortcut: "Enter",
          onAction: { type: "copy", text: `${origHex} CVD Simulation:\n${summaryCopy}` },
        },
        {
          title: "Copy Markdown Table",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: fullMd },
        },
      ],
    },
  ];

  for (const r of results) {
    items.push({
      id: `cvd-${r.profile.id}-${origHex}`,
      title: `${r.profile.name}: ${r.simHex}`,
      subtitle: `${r.profile.mechanism}  •  ΔE ${r.deltaE.toFixed(1)}  •  ${r.profile.prevalence}`,
      accessories: [`ΔE ${r.deltaE.toFixed(0)}`, r.simHex],
      detailMarkdown: fullMd,
      actions: [
        {
          title: `Copy Simulated HEX (${r.simHex})`,
          shortcut: "Enter",
          onAction: { type: "copy", text: r.simHex },
        },
        {
          title: `Copy Original → Simulated (${origHex} → ${r.simHex})`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: `${r.profile.name}: ${origHex} -> ${r.simHex} (ΔE ${r.deltaE.toFixed(1)})` },
        },
      ],
    });
  }

  return items;
}

function buildPairReportItems(a: RGB, b: RGB, heading?: string): ListItem[] {
  const hexA = rgbToHex(a);
  const hexB = rgbToHex(b);
  const origDE = deltaE(a, b);
  const origContrast = contrastRatio(a, b);
  const results = evaluateColorPair(a, b);
  const fullMd = buildPairDetailMarkdown(hexA, hexB, origDE, origContrast, results, heading);

  const nonMono = results.filter((r) => r.profile.id !== "achromatopsia");
  const collisions = nonMono.filter((r) => r.risk === "Collision").length;
  const cautions = nonMono.filter((r) => r.risk === "Caution").length;
  const overallBadge = collisions > 0 ? `${collisions} Collision` : cautions > 0 ? "Caution" : "CVD Safe";

  const summaryText = [
    `CVD Pair Check: ${hexA} vs ${hexB} (Original ΔE ${origDE.toFixed(1)}, Contrast ${origContrast.toFixed(2)}:1)`,
    ...results.map(
      (r) => `${r.profile.name}: ${r.hexA} vs ${r.hexB} | ΔE ${r.deltaE.toFixed(1)} | ${r.contrastSim.toFixed(2)}:1 | ${r.risk}`
    ),
  ].join("\n");

  const items: ListItem[] = [
    {
      id: `pair-overview-${hexA}-${hexB}`,
      title: `${heading || `${hexA} vs ${hexB}`}  —  ${overallBadge}`,
      subtitle: `Original ΔE ${origDE.toFixed(1)}  •  Contrast ${origContrast.toFixed(2)}:1  •  Enter copies report`,
      accessories: [overallBadge, `${origContrast.toFixed(1)}:1`],
      detailMarkdown: fullMd,
      actions: [
        {
          title: "Copy Pair CVD Report",
          shortcut: "Enter",
          onAction: { type: "copy", text: summaryText },
        },
        {
          title: "Copy Markdown Table",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: fullMd },
        },
        {
          title: "Copy Safe Replacement Pair (#0072B2 / #D55E00)",
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: "#0072B2 #D55E00" },
        },
      ],
    },
  ];

  for (const r of results) {
    items.push({
      id: `pair-${r.profile.id}-${hexA}-${hexB}`,
      title: `${r.profile.name}: ${r.hexA} vs ${r.hexB}  —  ${r.risk}`,
      subtitle: `Pair ΔE ${r.deltaE.toFixed(1)}  •  Contrast ${r.contrastSim.toFixed(2)}:1  •  ${r.profile.mechanism}`,
      accessories: [r.risk, `ΔE ${r.deltaE.toFixed(0)}`],
      detailMarkdown: fullMd,
      actions: [
        {
          title: `Copy Simulated Pair (${r.hexA}, ${r.hexB})`,
          shortcut: "Enter",
          onAction: { type: "copy", text: `${r.hexA} ${r.hexB}` },
        },
        {
          title: `Copy First Simulated HEX (${r.hexA})`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: r.hexA },
        },
        {
          title: `Copy Second Simulated HEX (${r.hexB})`,
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: r.hexB },
        },
      ],
    });
  }

  return items;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();

  if (!query) {
    const items: ListItem[] = CURATED_TESTS.map((test) => {
      if (test.colors.length === 2) {
        const a = parseSingleColor(test.colors[0])!;
        const b = parseSingleColor(test.colors[1])!;
        const results = evaluateColorPair(a, b);
        const origDE = deltaE(a, b);
        const origContrast = contrastRatio(a, b);
        const nonMono = results.filter((r) => r.profile.id !== "achromatopsia");
        const collisions = nonMono.filter((r) => r.risk === "Collision").length;
        const badge = collisions > 0 ? "Collision" : nonMono.some((r) => r.risk === "Caution") ? "Caution" : "CVD Safe";
        const md = buildPairDetailMarkdown(test.colors[0], test.colors[1], origDE, origContrast, results, test.label);
        return {
          id: `curated-${test.colors[0]}-${test.colors[1]}`,
          title: `${test.label} (${test.colors[0]} vs ${test.colors[1]})`,
          subtitle: `${test.note}  •  Original ΔE ${origDE.toFixed(1)}`,
          accessories: [badge, `${origContrast.toFixed(1)}:1`],
          detailMarkdown: md,
          actions: [
            {
              title: "Copy Pair HEX Codes",
              shortcut: "Enter",
              onAction: { type: "copy", text: `${test.colors[0]} ${test.colors[1]}` },
            },
            {
              title: "Copy Markdown Analysis",
              shortcut: "Ctrl+1",
              onAction: { type: "copy", text: md },
            },
          ],
        };
      }

      const rgb = parseSingleColor(test.colors[0])!;
      const results = evaluateSingleColor(rgb);
      const md = buildSingleDetailMarkdown(test.colors[0], results);
      return {
        id: `curated-${test.colors[0]}`,
        title: `${test.label} (${test.colors[0]})`,
        subtitle: `${test.note}  •  Protan: ${results[0].simHex}  •  Deutan: ${results[1].simHex}`,
        accessories: ["6 Profiles", test.colors[0]],
        detailMarkdown: md,
        actions: [
          {
            title: "Copy Markdown Simulation",
            shortcut: "Enter",
            onAction: { type: "copy", text: md },
          },
        ],
      };
    });

    return {
      type: "list",
      placeholder: "Enter 1 color (#EF4444) or 2 colors (#EF4444 #22C55E, red green) to test CVD...",
      items,
    };
  }

  const colors = extractColors(query);

  if (colors.length >= 2) {
    return {
      type: "list",
      placeholder: "Enter 1 or 2 colors (e.g. #EF4444 #22C55E or blue orange)...",
      items: buildPairReportItems(colors[0], colors[1]),
    };
  }

  if (colors.length === 1) {
    return {
      type: "list",
      placeholder: "Add a second color to test pair distinguishability (e.g. red green)...",
      items: buildSingleReportItems(colors[0]),
    };
  }

  return {
    type: "list",
    placeholder: "Enter 1 color (#EF4444) or 2 colors (#EF4444 #22C55E)...",
    items: [
      {
        id: "cvd-help",
        title: `Could not parse color(s) from "${query}"`,
        subtitle: "Examples: #EF4444 • #EF4444 #22C55E • red green • #0072B2 vs #D55E00",
        accessories: ["Help"],
        detailMarkdown: [
          "# Color Blindness Simulator (CVD)",
          "",
          "Simulates **Protanopia**, **Deuteranopia**, **Tritanopia**, **Protanomaly**, **Deuteranomaly**, and **Achromatopsia** using linearized sRGB Viénot/Brettel matrices.",
          "",
          "### Usage",
          "- **Single Color**: `#EF4444` or `emerald`",
          "- **Color Pair Distinguishability**: `#EF4444 #22C55E` or `red vs green`",
        ].join("\n"),
        actions: [
          {
            title: "Copy Example Pair (#EF4444 #22C55E)",
            shortcut: "Enter",
            onAction: { type: "copy", text: "#EF4444 #22C55E" },
          },
        ],
      },
    ],
  };
}
