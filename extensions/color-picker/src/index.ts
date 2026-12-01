import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

const STORAGE_KEY_HISTORY = "picked_colors";
const ACTION_PICK_SCREEN = "com.droid.gbooklauncher.ACTION_PICK_SCREEN_COLOR";
const ACTION_PICK_IMAGE = "com.droid.gbooklauncher.ACTION_PICK_IMAGE_COLOR";
const MAX_HISTORY = 30;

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

interface PickedColorEntry {
  hex: string;
  r: number;
  g: number;
  b: number;
  rgb: string;
  hsl: string;
  source?: string;
  pickedAt?: number;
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
  rebeccapurple: "#663399",
  magenta: "#D946EF",
  slate: "#64748B",
  gray: "#6B7280",
  charcoal: "#1F2937",
  obsidian: "#0F172A",
  black: "#000000",
  white: "#FFFFFF",
  ivory: "#FFFFF0",
  sand: "#E7E5E4",
};

const QUICK_SWATCHES: Array<{ name: string; hex: string; group: string }> = [
  { name: "Material Blue", hex: "#3B82F6", group: "Primary" },
  { name: "Indigo Pulse", hex: "#6366F1", group: "Primary" },
  { name: "Emerald Mint", hex: "#10B981", group: "Accent" },
  { name: "Amber Glow", hex: "#F59E0B", group: "Accent" },
  { name: "Rose Coral", hex: "#F43F5E", group: "Accent" },
  { name: "Slate Ink", hex: "#0F172A", group: "Neutral" },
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
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

function hslToString(hsl: HSL): string {
  return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
}

function relativeLuminance(c: RGB): number {
  const lin = (v: number): number => {
    const s = clamp(v, 0, 255) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function wcagBadge(ratio: number): string {
  if (ratio >= 7.0) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3.0) return "AA Large";
  return "Fail";
}

function parseColorInput(raw: string): RGB | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;

  if (NAMED_COLORS[q]) {
    return parseColorInput(NAMED_COLORS[q]);
  }

  // 0xFFRRGGBB or #RRGGBB or #RGB
  const composeMatch = q.match(/^(?:color\s*\(\s*)?0x[0-9a-f]{2}([0-9a-f]{6})\)?$/i);
  if (composeMatch) {
    const hex = composeMatch[1];
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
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

  // rgb(r, g, b) or r, g, b
  const rgbMatch = q.match(/^(?:rgba?\s*\(\s*)?(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.%]+)?\s*\)?$/);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      return { r, g, b };
    }
  }

  // hsl(h, s%, l%)
  const hslMatch = q.match(/^hsla?\s*\(\s*(\d{1,3})(?:deg)?\s*[,\s]\s*(\d{1,3})%?\s*[,\s]\s*(\d{1,3})%?(?:\s*[,/]\s*[\d.%]+)?\s*\)$/);
  if (hslMatch) {
    return hslToRgb({
      h: Number(hslMatch[1]),
      s: Number(hslMatch[2]),
      l: Number(hslMatch[3]),
    });
  }

  return null;
}

function buildColorDetailMarkdown(label: string, rgb: RGB, meta?: string): string {
  const hex = rgbToHex(rgb);
  const hsl = rgbToHsl(rgb);
  const rgbStr = rgbToString(rgb);
  const hslStr = hslToString(hsl);
  const composeStr = rgbToCompose(rgb);

  const onWhite = contrastRatio(rgb, { r: 255, g: 255, b: 255 });
  const onBlack = contrastRatio(rgb, { r: 0, g: 0, b: 0 });

  const tint20 = rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: clamp(hsl.l + 18, 0, 98) }));
  const tint40 = rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: clamp(hsl.l + 34, 0, 98) }));
  const shade20 = rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: clamp(hsl.l - 18, 4, 100) }));
  const shade40 = rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: clamp(hsl.l - 34, 4, 100) }));
  const complement = rgbToHex(hslToRgb({ h: (hsl.h + 180) % 360, s: hsl.s, l: hsl.l }));

  const lines = [
    `# ${label}`,
    meta ? `_${meta}_` : "",
    "",
    "| Format | Value |",
    "| --- | --- |",
    `| **HEX** | \`${hex}\` |`,
    `| **RGB** | \`${rgbStr}\` |`,
    `| **HSL** | \`${hslStr}\` |`,
    `| **Compose** | \`${composeStr}\` |`,
    `| **CSS Var** | \`--color-accent: ${hex};\` |`,
    "",
    "### WCAG Contrast",
    `- On White (\`#FFFFFF\`): **${onWhite.toFixed(2)}:1** (${wcagBadge(onWhite)})`,
    `- On Black (\`#000000\`): **${onBlack.toFixed(2)}:1** (${wcagBadge(onBlack)})`,
    "",
    "### Shades & Harmony",
    `| Step | HEX |`,
    `| --- | --- |`,
    `| Lighter (+34%) | \`${tint40}\` |`,
    `| Light (+18%) | \`${tint20}\` |`,
    `| **Base** | \`${hex}\` |`,
    `| Dark (-18%) | \`${shade20}\` |`,
    `| Darker (-34%) | \`${shade40}\` |`,
    `| Complement | \`${complement}\` |`,
  ];

  return lines.filter((line) => line !== undefined).join("\n");
}

function buildColorActions(rgb: RGB, options?: { isSaved?: boolean }): Action[] {
  const hex = rgbToHex(rgb);
  const rgbStr = rgbToString(rgb);
  const hslStr = hslToString(rgbToHsl(rgb));
  const composeStr = rgbToCompose(rgb);

  const actions: Action[] = [
    {
      title: `Copy HEX (${hex})`,
      shortcut: "Enter",
      onAction: { type: "copy", text: hex },
    },
    {
      title: `Copy RGB (${rgbStr})`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: rgbStr },
    },
    {
      title: `Copy HSL (${hslStr})`,
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: hslStr },
    },
    {
      title: `Copy Compose (${composeStr})`,
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: composeStr },
    },
  ];

  if (options?.isSaved) {
    actions.push({
      title: "Remove from History",
      shortcut: "Ctrl+D",
      onAction: { type: "callback", handlerId: `delete:${hex}` },
    });
  } else {
    actions.push({
      title: "Save to Color History",
      shortcut: "Ctrl+S",
      onAction: { type: "callback", handlerId: `save:${hex}` },
    });
  }

  return actions;
}

async function loadHistory(): Promise<PickedColorEntry[]> {
  try {
    const raw = await host.storage.get(STORAGE_KEY_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveHistory(entries: PickedColorEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY_HISTORY, JSON.stringify(entries.slice(0, MAX_HISTORY)));
}

function formatRelativeTime(timestampMs?: number): string {
  if (!timestampMs || timestampMs <= 0) return "Saved";
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();
  const lower = query.toLowerCase();
  const history = await loadHistory();
  const items: ListItem[] = [];

  // 1. If user typed a valid color expression (#HEX, rgb(), hsl(), CSS name), inspect it first
  const parsedColor = parseColorInput(query);
  if (parsedColor) {
    const hex = rgbToHex(parsedColor);
    const hslStr = hslToString(rgbToHsl(parsedColor));
    items.push({
      id: `parsed-${hex}`,
      title: `${hex}  •  ${rgbToString(parsedColor)}`,
      subtitle: `${hslStr}  •  Press Enter to copy HEX`,
      accessories: ["Parsed", hex],
      detailMarkdown: buildColorDetailMarkdown(hex, parsedColor, `Parsed from "${query}"`),
      actions: buildColorActions(parsedColor, { isSaved: false }),
    });
  }

  // 2. Primary Eyedropper Actions (always at top when empty or matching pick/screen/eye/drop)
  const matchesScreenPicker =
    !query ||
    "pick color from screen eyedropper dropper capture hex pixel".includes(lower);

  if (matchesScreenPicker) {
    items.push({
      id: "action-pick-screen",
      title: "Pick Color from Screen (Eyedropper)",
      subtitle: "Instant capture on active monitor, zoom with 11×11 loupe, click to copy HEX",
      accessories: ["Instant", "HEX"],
      detailMarkdown: [
        "# Screen Eyedropper",
        "",
        "Automatically captures a single temporary frame in RAM on whichever display Palette is active on (never saved to disk) and opens a full-screen magnifying loupe.",
        "",
        "### Zero-Prompt Instant Mode",
        "- Enable **Palette Color Picker** once in **Android Accessibility Settings** to launch straight into the eyedropper with **no Display/Share dialog**.",
        "- If you prefer not to enable Accessibility, you can still use the one-time Share dialog anytime.",
        "",
        "### Controls",
        "- **Mouse**: Hover anywhere to inspect pixels, **Left-click** to copy `#HEX` (Right-click cancels)",
        "- **Touch**: Drag to aim the loupe, release to copy `#HEX`",
        "- **Keyboard**: **Arrow keys** nudge 1px (`Shift+Arrows` 10px), **Tab** switches `HEX / RGB / HSL`, **Enter** copies, **Esc** cancels",
        "",
        "Every color you pick is automatically added to your **Recent Picked Colors** below.",
      ].join("\n"),
      actions: [
        {
          title: "Start Screen Eyedropper",
          shortcut: "Enter",
          onAction: { type: "intent", action: ACTION_PICK_SCREEN },
        },
        {
          title: "Pick Color from Image File",
          shortcut: "Ctrl+I",
          onAction: { type: "intent", action: ACTION_PICK_IMAGE },
        },
      ],
    });
  }

  const matchesImagePicker =
    !query || "pick color from image photo screenshot file picture".includes(lower);
  if (matchesImagePicker) {
    items.push({
      id: "action-pick-image",
      title: "Pick Color from Image / Screenshot",
      subtitle: "Open any image from device storage in the pixel-zoom loupe",
      accessories: ["Image"],
      detailMarkdown: [
        "# Image Color Picker",
        "",
        "Choose any PNG, JPG, or screenshot from your files and sample exact pixel colors with the magnifying loupe.",
        "",
        "No screen-capture prompt is needed when sampling from a saved image.",
      ].join("\n"),
      actions: [
        {
          title: "Choose Image & Pick Color",
          shortcut: "Enter",
          onAction: { type: "intent", action: ACTION_PICK_IMAGE },
        },
      ],
    });
  }

  // 3. Recent Picked Color History
  const filteredHistory = history.filter((entry) => {
    if (!query || parsedColor) return true;
    const hay = `${entry.hex} ${entry.rgb} ${entry.hsl} ${entry.source || ""}`.toLowerCase();
    return hay.includes(lower);
  });

  for (const entry of filteredHistory) {
    const rgb: RGB = { r: entry.r, g: entry.g, b: entry.b };
    const sourceLabel = entry.source === "image" ? "Image" : entry.source === "manual" ? "Saved" : "Screen";
    const timeLabel = formatRelativeTime(entry.pickedAt);
    items.push({
      id: `hist-${entry.hex}`,
      title: entry.hex,
      subtitle: `${entry.rgb}  •  ${entry.hsl}`,
      accessories: [sourceLabel, timeLabel],
      detailMarkdown: buildColorDetailMarkdown(entry.hex, rgb, `Picked from ${sourceLabel} • ${timeLabel}`),
      actions: buildColorActions(rgb, { isSaved: true }),
    });
  }

  if (history.length > 0 && (!query || "clear history reset".includes(lower))) {
    items.push({
      id: "action-clear-history",
      title: `Clear Picked Color History (${history.length})`,
      subtitle: "Remove all saved swatches from Color Picker",
      accessories: ["Reset"],
      actions: [
        {
          title: "Clear All History",
          shortcut: "Enter",
          onAction: { type: "callback", handlerId: "clear_history" },
        },
      ],
    });
  }

  // 4. Quick Curated Swatches (when history is empty or user searches by color name)
  const matchingSwatches = QUICK_SWATCHES.filter((s) => {
    if (!query) return history.length === 0;
    return `${s.name} ${s.hex} ${s.group}`.toLowerCase().includes(lower);
  });

  for (const swatch of matchingSwatches) {
    const rgb = parseColorInput(swatch.hex)!;
    items.push({
      id: `swatch-${swatch.hex}`,
      title: `${swatch.name} (${swatch.hex})`,
      subtitle: `${rgbToString(rgb)}  •  ${hslToString(rgbToHsl(rgb))}`,
      accessories: [swatch.group],
      detailMarkdown: buildColorDetailMarkdown(`${swatch.name} — ${swatch.hex}`, rgb, `${swatch.group} Swatch`),
      actions: buildColorActions(rgb, { isSaved: false }),
    });
  }

  return {
    type: "list",
    placeholder: "Pick from screen (Enter) or type #HEX, rgb(), hsl(), or color name...",
    items,
  };
}

export async function onAction(
  handlerId: string,
  ctx: PluginContext
): Promise<ViewResult | void> {
  if (handlerId === "clear_history") {
    await saveHistory([]);
    host.toast("Cleared color picker history", "success");
    return search(ctx);
  }

  if (handlerId.startsWith("delete:")) {
    const hex = handlerId.slice("delete:".length).toUpperCase();
    const history = await loadHistory();
    await saveHistory(history.filter((e) => e.hex.toUpperCase() !== hex));
    host.toast(`Removed ${hex}`, "success");
    return search(ctx);
  }

  if (handlerId.startsWith("save:")) {
    const hex = handlerId.slice("save:".length).toUpperCase();
    const rgb = parseColorInput(hex);
    if (!rgb) {
      host.toast("Invalid color", "failure");
      return;
    }
    const history = await loadHistory();
    const entry: PickedColorEntry = {
      hex,
      r: rgb.r,
      g: rgb.g,
      b: rgb.b,
      rgb: rgbToString(rgb),
      hsl: hslToString(rgbToHsl(rgb)),
      source: "manual",
      pickedAt: Date.now(),
    };
    const next = [entry, ...history.filter((e) => e.hex.toUpperCase() !== hex)];
    await saveHistory(next);
    host.toast(`Saved ${hex} to history`, "success");
    return search(ctx);
  }
}
