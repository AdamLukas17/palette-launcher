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

interface GradientStop {
  hex: string;
  rgb: RGB;
  positionPct: number;
}

interface GradientSpec {
  id: string;
  name: string;
  kind: "linear" | "radial";
  angleDeg: number;
  stops: GradientStop[];
  tags: string;
}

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
  charcoal: "#1F2937",
  obsidian: "#0F172A",
  black: "#000000",
  white: "#FFFFFF",
  peach: "#FDBA74",
  sand: "#FDE68A",
};

const CURATED_PRESETS: Array<{
  id: string;
  name: string;
  kind: "linear" | "radial";
  angleDeg: number;
  colors: string[];
  tags: string;
}> = [
  {
    id: "aurora",
    name: "Aurora",
    kind: "linear",
    angleDeg: 135,
    colors: ["#00C6FF", "#0072FF", "#7F00FF"],
    tags: "cyan blue violet neon hero",
  },
  {
    id: "sunset",
    name: "Sunset",
    kind: "linear",
    angleDeg: 135,
    colors: ["#FF512F", "#F09819", "#FF6B9D"],
    tags: "warm orange coral pink glow",
  },
  {
    id: "liquid-glass",
    name: "Liquid Glass",
    kind: "linear",
    angleDeg: 135,
    colors: ["#E0F2FE", "#BAE6FD", "#DDD6FE", "#F5D0FE"],
    tags: "frosted pastel translucent acrylic ui",
  },
  {
    id: "mesh-indigo",
    name: "Mesh Indigo",
    kind: "linear",
    angleDeg: 120,
    colors: ["#312E81", "#4F46E5", "#06B6D4"],
    tags: "deep indigo cyan modern saas",
  },
  {
    id: "obsidian-steel",
    name: "Obsidian Steel",
    kind: "linear",
    angleDeg: 160,
    colors: ["#090D16", "#1E293B", "#334155"],
    tags: "dark metallic slate surface charcoal",
  },
  {
    id: "peach-mist",
    name: "Peach Mist",
    kind: "linear",
    angleDeg: 135,
    colors: ["#FFE4E6", "#FDBA74", "#FDA4AF"],
    tags: "soft rose warm pastel editorial",
  },
  {
    id: "emerald-ocean",
    name: "Emerald Ocean",
    kind: "linear",
    angleDeg: 135,
    colors: ["#064E3B", "#10B981", "#0EA5E9"],
    tags: "green teal aqua nature fresh",
  },
  {
    id: "warm-sand",
    name: "Warm Sand",
    kind: "linear",
    angleDeg: 145,
    colors: ["#FEF3C7", "#F59E0B", "#D97706"],
    tags: "amber gold desert beige warm",
  },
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

function parseColor(raw: string): RGB | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;

  if (NAMED_COLORS[q]) {
    return parseColor(NAMED_COLORS[q]);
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

  const hslMatch = q.match(/^hsla?\s*\(\s*(\d{1,3})(?:deg)?\s*[,\s]\s*(\d{1,3})%?\s*[,\s]\s*(\d{1,3})%?\s*\)$/);
  if (hslMatch) {
    return hslToRgb({ h: Number(hslMatch[1]), s: Number(hslMatch[2]), l: Number(hslMatch[3]) });
  }

  return null;
}

function buildStops(rgbs: RGB[]): GradientStop[] {
  const n = rgbs.length;
  return rgbs.map((rgb, i) => ({
    hex: rgbToHex(rgb),
    rgb,
    positionPct: n === 1 ? 0 : Math.round((i / (n - 1)) * 100),
  }));
}

function makePresetSpec(p: (typeof CURATED_PRESETS)[number]): GradientSpec {
  const rgbs = p.colors.map((c) => parseColor(c)!);
  return {
    id: p.id,
    name: p.name,
    kind: p.kind,
    angleDeg: p.angleDeg,
    stops: buildStops(rgbs),
    tags: p.tags,
  };
}

function buildCssGradientValue(spec: GradientSpec): string {
  const stopList = spec.stops.map((s) => `${s.hex} ${s.positionPct}%`).join(", ");
  if (spec.kind === "radial") {
    return `radial-gradient(circle at center, ${stopList})`;
  }
  return `linear-gradient(${spec.angleDeg}deg, ${stopList})`;
}

function buildCssDeclaration(spec: GradientSpec): string {
  return `background: ${buildCssGradientValue(spec)};`;
}

function angleToTailwindDir(deg: number): string | null {
  const norm = ((Math.round(deg) % 360) + 360) % 360;
  const map: Record<number, string> = {
    0: "bg-gradient-to-t",
    45: "bg-gradient-to-tr",
    90: "bg-gradient-to-r",
    135: "bg-gradient-to-br",
    180: "bg-gradient-to-b",
    225: "bg-gradient-to-bl",
    270: "bg-gradient-to-l",
    315: "bg-gradient-to-tl",
  };
  return map[norm] || null;
}

function buildTailwindClass(spec: GradientSpec): string {
  if (spec.kind === "radial") {
    const stops = spec.stops.map((s) => `${s.hex}_${s.positionPct}%`).join(",");
    return `bg-[radial-gradient(circle_at_center,${stops})]`;
  }

  const dir = angleToTailwindDir(spec.angleDeg);
  if (dir && spec.stops.length === 2) {
    return `${dir} from-[${spec.stops[0].hex}] to-[${spec.stops[1].hex}]`;
  }
  if (dir && spec.stops.length === 3) {
    return `${dir} from-[${spec.stops[0].hex}] via-[${spec.stops[1].hex}] to-[${spec.stops[2].hex}]`;
  }
  const stops = spec.stops.map((s) => `${s.hex}_${s.positionPct}%`).join(",");
  return `bg-[linear-gradient(${spec.angleDeg}deg,${stops})]`;
}

function buildComposeSnippet(spec: GradientSpec): string {
  const colorList = spec.stops.map((s) => `    ${rgbToCompose(s.rgb)}`).join(",\n");
  if (spec.kind === "radial") {
    return [
      "Brush.radialGradient(",
      "  colors = listOf(",
      colorList,
      "  )",
      ")",
    ].join("\n");
  }

  const rad = ((spec.angleDeg - 90) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const dirComment = `// ${spec.angleDeg}deg (unit vector: x=${dx.toFixed(2)}, y=${dy.toFixed(2)})`;

  return [
    dirComment,
    "Brush.linearGradient(",
    "  colors = listOf(",
    colorList,
    "  )",
    ")",
  ].join("\n");
}

function buildDetailMarkdown(spec: GradientSpec): string {
  const cssDecl = buildCssDeclaration(spec);
  const tw = buildTailwindClass(spec);
  const compose = buildComposeSnippet(spec);
  const typeLabel = spec.kind === "radial" ? "Radial (circle)" : `Linear (${spec.angleDeg}deg)`;

  const stopRows = spec.stops.map(
    (s, idx) =>
      `| Stop ${idx + 1} | ${s.positionPct}% | \`${s.hex}\` | \`rgb(${s.rgb.r}, ${s.rgb.g}, ${s.rgb.b})\` | \`${rgbToCompose(s.rgb)}\` |`
  );

  return [
    `# ${spec.name}`,
    `_${typeLabel}  •  ${spec.stops.length} color stops_`,
    "",
    "### Color Stops",
    "| Stop | Position | HEX | RGB | Compose |",
    "| --- | --- | --- | --- | --- |",
    ...stopRows,
    "",
    "### CSS",
    "```css",
    cssDecl,
    "```",
    "",
    "### Tailwind CSS",
    "```html",
    `class="${tw}"`,
    "```",
    "",
    "### Jetpack Compose",
    "```kotlin",
    compose,
    "```",
  ].join("\n");
}

function buildGradientActions(spec: GradientSpec): Action[] {
  const cssDecl = buildCssDeclaration(spec);
  const compose = buildComposeSnippet(spec);
  const tw = buildTailwindClass(spec);
  const hexes = spec.stops.map((s) => s.hex).join(", ");

  return [
    {
      title: "Copy CSS background",
      shortcut: "Enter",
      onAction: { type: "copy", text: cssDecl },
    },
    {
      title: "Copy Jetpack Compose Brush",
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: compose },
    },
    {
      title: "Copy Tailwind Utility Classes",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: tw },
    },
    {
      title: `Copy Stop HEX Codes (${spec.stops.length})`,
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: hexes },
    },
  ];
}

function specToListItem(spec: GradientSpec): ListItem {
  const stopFlow = spec.stops.map((s) => s.hex).join(" → ");
  const badge = spec.kind === "radial" ? "Radial" : `${spec.angleDeg}°`;
  return {
    id: `grad-${spec.id}`,
    title: `${spec.name}  —  ${stopFlow}`,
    subtitle: `${buildCssDeclaration(spec)}`,
    accessories: [badge, `${spec.stops.length} stops`],
    detailMarkdown: buildDetailMarkdown(spec),
    actions: buildGradientActions(spec),
  };
}

function tokenizeQuery(query: string): string[] {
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
  return tokens;
}

function parseCustomGradientQuery(query: string): {
  kind: "linear" | "radial";
  explicitKind: boolean;
  angleDeg: number;
  explicitAngle: boolean;
  colors: RGB[];
} {
  const tokens = tokenizeQuery(query);
  let kind: "linear" | "radial" = "linear";
  let explicitKind = false;
  let angleDeg = 135;
  let explicitAngle = false;
  const colors: RGB[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    const lower = raw.toLowerCase();

    if (lower === "radial" || lower === "circle") {
      kind = "radial";
      explicitKind = true;
      continue;
    }
    if (lower === "linear") {
      kind = "linear";
      explicitKind = true;
      continue;
    }
    if (lower === "horizontal" || lower === "right") {
      angleDeg = 90;
      explicitAngle = true;
      continue;
    }
    if (lower === "vertical" || lower === "down" || lower === "bottom") {
      angleDeg = 180;
      explicitAngle = true;
      continue;
    }
    if (lower === "to" || lower === "->" || lower === "-") {
      continue;
    }

    const degMatch = lower.match(/^(-?\d{1,3})deg$/);
    if (degMatch) {
      angleDeg = ((Number(degMatch[1]) % 360) + 360) % 360;
      explicitAngle = true;
      continue;
    }

    const color = parseColor(raw);
    if (color) {
      colors.push(color);
      continue;
    }

    // Bare angle like "135" or "45" if not parsed as hex
    const bareAngle = lower.match(/^(\d{1,3})$/);
    if (bareAngle && Number(bareAngle[1]) <= 360) {
      angleDeg = Number(bareAngle[1]) % 360;
      explicitAngle = true;
    }
  }

  return { kind, explicitKind, angleDeg, explicitAngle, colors };
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();

  if (!query) {
    const items = CURATED_PRESETS.map((p) => specToListItem(makePresetSpec(p)));
    return {
      type: "list",
      placeholder: "Browse presets or type e.g. 135deg #3B82F6 #8B5CF6 or radial #F43F5E #F59E0B...",
      items,
    };
  }

  const parsed = parseCustomGradientQuery(query);
  const items: ListItem[] = [];

  if (parsed.colors.length >= 2) {
    const stops = buildStops(parsed.colors);
    const primarySpec: GradientSpec = {
      id: "custom-primary",
      name: parsed.kind === "radial" ? "Custom Radial Gradient" : `Custom Linear (${parsed.angleDeg}deg)`,
      kind: parsed.kind,
      angleDeg: parsed.angleDeg,
      stops,
      tags: "custom",
    };
    items.push(specToListItem(primarySpec));

    // Also offer quick alternative orientations when not locked down
    if (parsed.kind === "linear") {
      const altAngles = [90, 135, 180, 45].filter((a) => a !== parsed.angleDeg).slice(0, 2);
      for (const alt of altAngles) {
        items.push(
          specToListItem({
            id: `custom-angle-${alt}`,
            name: `Linear Variant (${alt}deg)`,
            kind: "linear",
            angleDeg: alt,
            stops,
            tags: "variant",
          })
        );
      }
      items.push(
        specToListItem({
          id: "custom-radial-variant",
          name: "Radial Variant",
          kind: "radial",
          angleDeg: 0,
          stops,
          tags: "variant radial",
        })
      );
    } else {
      items.push(
        specToListItem({
          id: "custom-linear-135",
          name: "Linear Variant (135deg)",
          kind: "linear",
          angleDeg: 135,
          stops,
          tags: "variant linear",
        })
      );
    }

    return {
      type: "list",
      placeholder: "Try 135deg #3B82F6 #8B5CF6, radial #F43F5E #F59E0B, or preset name...",
      items,
    };
  }

  // If 1 color was typed, synthesize harmonious gradients from that seed
  if (parsed.colors.length === 1) {
    const seed = parsed.colors[0];
    const hsl = rgbToHsl(seed);
    const analogousEnd = hslToRgb({ h: (hsl.h + 38) % 360, s: clamp(hsl.s + 6, 15, 100), l: clamp(hsl.l - 8, 12, 88) });
    const midGlow = hslToRgb({ h: (hsl.h + 18) % 360, s: clamp(hsl.s + 4, 15, 100), l: clamp(hsl.l + 6, 14, 92) });
    const deepShade = hslToRgb({ h: (hsl.h - 14 + 360) % 360, s: clamp(hsl.s * 0.9, 10, 95), l: clamp(hsl.l - 26, 8, 80) });

    items.push(
      specToListItem({
        id: "seed-analogous",
        name: `Analogous Sweep (${rgbToHex(seed)})`,
        kind: parsed.kind,
        angleDeg: parsed.angleDeg,
        stops: buildStops([seed, analogousEnd]),
        tags: "generated",
      }),
      specToListItem({
        id: "seed-tri-glow",
        name: `Luminous 3-Stop (${rgbToHex(seed)})`,
        kind: parsed.kind,
        angleDeg: parsed.angleDeg,
        stops: buildStops([seed, midGlow, analogousEnd]),
        tags: "generated",
      }),
      specToListItem({
        id: "seed-monochrome",
        name: `Depth Fade (${rgbToHex(seed)})`,
        kind: "linear",
        angleDeg: 160,
        stops: buildStops([seed, deepShade]),
        tags: "generated",
      })
    );
  }

  // Match curated presets by name, tag, or radial/linear keyword
  const lower = query.toLowerCase();
  const matchedPresets = CURATED_PRESETS.filter((p) =>
    `${p.name} ${p.id} ${p.tags} ${p.colors.join(" ")}`.toLowerCase().includes(lower)
  );

  for (const preset of matchedPresets) {
    const spec = makePresetSpec(preset);
    if (parsed.explicitKind && parsed.kind === "radial") {
      items.push(specToListItem({ ...spec, id: `${spec.id}-radial`, kind: "radial", name: `${spec.name} (Radial)` }));
    } else {
      items.push(specToListItem(spec));
    }
  }

  if (items.length === 0) {
    items.push({
      id: "grad-help",
      title: `No preset or colors matched "${query}"`,
      subtitle: "Try: aurora • liquid glass • 135deg #3B82F6 #8B5CF6 • radial #F43F5E #F59E0B",
      accessories: ["Help"],
      detailMarkdown: [
        "# CSS & Compose Gradient Builder",
        "",
        "### Examples",
        "- `135deg #3B82F6 #8B5CF6` — Custom linear gradient",
        "- `radial #F43F5E #F59E0B` — Custom radial gradient",
        "- `cyan indigo violet` — Multi-stop named color gradient",
        "- `aurora`, `sunset`, `liquid glass`, `obsidian` — Curated presets",
      ].join("\n"),
      actions: [
        {
          title: "Copy Example CSS Gradient",
          shortcut: "Enter",
          onAction: { type: "copy", text: "background: linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%);" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Try 135deg #3B82F6 #8B5CF6, radial #F43F5E #F59E0B, or a preset name...",
    items,
  };
}
