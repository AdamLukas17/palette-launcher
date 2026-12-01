import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

const STORAGE_KEY_MEASUREMENTS = "recent_measurements";
const ACTION_MEASURE_SCREEN = "com.droid.gbooklauncher.ACTION_MEASURE_SCREEN";
const MAX_HISTORY = 30;

interface MeasurementEntry {
  widthPx: number;
  heightPx: number;
  widthDp?: number;
  heightDp?: number;
  diagonalPx?: number;
  aspectRatio?: string;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  measuredAt?: number;
}

interface NormalizedMeasurement {
  widthPx: number;
  heightPx: number;
  widthDp: number;
  heightDp: number;
  diagonalPx: number;
  aspectRatio: string;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  measuredAt?: number;
}

function roundSmart(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Number(value.toFixed(decimals));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function computeAspectRatio(w: number, h: number): string {
  if (w <= 0 || h <= 0) return w > 0 ? "Horizontal" : h > 0 ? "Vertical" : "0:0";
  const scaledW = Math.round(w * 100);
  const scaledH = Math.round(h * 100);
  const d = gcd(scaledW, scaledH);
  const rw = scaledW / d;
  const rh = scaledH / d;
  if (rw <= 64 && rh <= 64) {
    return `${rw}:${rh}`;
  }
  return `${roundSmart(w / h, 2)}:1`;
}

function normalizeEntry(raw: MeasurementEntry): NormalizedMeasurement {
  const widthPx = Math.max(0, Number(raw.widthPx) || 0);
  const heightPx = Math.max(0, Number(raw.heightPx) || 0);
  const widthDp =
    typeof raw.widthDp === "number" && Number.isFinite(raw.widthDp)
      ? raw.widthDp
      : Number((widthPx / 2).toFixed(1));
  const heightDp =
    typeof raw.heightDp === "number" && Number.isFinite(raw.heightDp)
      ? raw.heightDp
      : Number((heightPx / 2).toFixed(1));
  const diagonalPx =
    typeof raw.diagonalPx === "number" && Number.isFinite(raw.diagonalPx)
      ? raw.diagonalPx
      : Number(Math.hypot(widthPx, heightPx).toFixed(1));
  const aspectRatio =
    typeof raw.aspectRatio === "string" && raw.aspectRatio.trim() !== ""
      ? raw.aspectRatio.trim()
      : computeAspectRatio(widthPx, heightPx);

  return {
    widthPx,
    heightPx,
    widthDp,
    heightDp,
    diagonalPx,
    aspectRatio,
    x1: typeof raw.x1 === "number" ? raw.x1 : undefined,
    y1: typeof raw.y1 === "number" ? raw.y1 : undefined,
    x2: typeof raw.x2 === "number" ? raw.x2 : undefined,
    y2: typeof raw.y2 === "number" ? raw.y2 : undefined,
    measuredAt: typeof raw.measuredAt === "number" ? raw.measuredAt : undefined,
  };
}

function formatRelativeTime(timestampMs?: number): string {
  if (!timestampMs || timestampMs <= 0) return "Saved";
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

async function loadHistory(): Promise<MeasurementEntry[]> {
  try {
    const raw = await host.storage.get(STORAGE_KEY_MEASUREMENTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveHistory(entries: MeasurementEntry[]): Promise<void> {
  await host.storage.set(
    STORAGE_KEY_MEASUREMENTS,
    JSON.stringify(entries.slice(0, MAX_HISTORY))
  );
}

interface ParsedInlineDimensions {
  widthPx: number;
  heightPx: number;
  isOneDimensional: boolean;
}

function parseInlineDimensions(query: string): ParsedInlineDimensions | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  // Match pairs like "120 48", "320x240", "320×240", "320*240", "320, 240", "320px x 240px", "320 by 240"
  const pairMatch = q.match(
    /^(\d+(?:\.\d+)?)\s*(?:px)?\s*(?:[x×*,]|by|\s)\s*(\d+(?:\.\d+)?)\s*(?:px)?$/
  );
  if (pairMatch) {
    const w = Number(pairMatch[1]);
    const h = Number(pairMatch[2]);
    if (Number.isFinite(w) && Number.isFinite(h) && (w > 0 || h > 0)) {
      return { widthPx: w, heightPx: h, isOneDimensional: false };
    }
  }

  // Match single distance like "48" or "120px"
  const singleMatch = q.match(/^(\d+(?:\.\d+)?)\s*(?:px)?$/);
  if (singleMatch) {
    const dist = Number(singleMatch[1]);
    if (Number.isFinite(dist) && dist > 0) {
      return { widthPx: dist, heightPx: 0, isOneDimensional: true };
    }
  }

  return null;
}

function buildCssSnippet(w: number, h: number): string {
  if (h <= 0) {
    return `width: ${roundSmart(w)}px;`;
  }
  return `width: ${roundSmart(w)}px; height: ${roundSmart(h)}px;`;
}

function buildMeasurementMarkdown(
  m: NormalizedMeasurement,
  title: string,
  meta?: string
): string {
  const wStr = roundSmart(m.widthPx);
  const hStr = roundSmart(m.heightPx);
  const wDpStr = roundSmart(m.widthDp, 1);
  const hDpStr = roundSmart(m.heightDp, 1);
  const diagStr = roundSmart(m.diagonalPx, 2);
  const area = roundSmart(m.widthPx * m.heightPx, 0);
  const perimeter = roundSmart(2 * (m.widthPx + m.heightPx), 1);
  const css = buildCssSnippet(m.widthPx, m.heightPx);
  const is1D = m.heightPx <= 0;

  const lines: string[] = [
    `# ${title}`,
    meta ? `_${meta}_` : "",
    "",
    "| Metric | Value |",
    "| --- | --- |",
    `| **Pixels** | \`${is1D ? `${wStr} px` : `${wStr} × ${hStr} px`}\` |`,
    `| **Device DP** | \`${is1D ? `${wDpStr} dp` : `${wDpStr} × ${hDpStr} dp`}\` |`,
  ];

  if (!is1D) {
    lines.push(
      `| **Diagonal** | \`${diagStr} px\` |`,
      `| **Aspect Ratio** | \`${m.aspectRatio}\` (${m.heightPx > 0 ? roundSmart(m.widthPx / m.heightPx, 3) : "—"}) |`,
      `| **Area / Perimeter** | \`${area} px²\` • \`${perimeter} px\` |`
    );
  }

  if (
    m.x1 !== undefined &&
    m.y1 !== undefined &&
    m.x2 !== undefined &&
    m.y2 !== undefined
  ) {
    lines.push(
      `| **Coordinates** | \`(${roundSmart(m.x1, 0)}, ${roundSmart(m.y1, 0)}) → (${roundSmart(m.x2, 0)}, ${roundSmart(m.y2, 0)})\` |`
    );
  }

  lines.push(
    "",
    "### DP Equivalents by Screen Density",
    "| Density | Scale | Equivalent DP |",
    "| --- | --- | --- |",
    `| **mdpi** | 1× | \`${is1D ? `${roundSmart(m.widthPx, 1)} dp` : `${roundSmart(m.widthPx, 1)} × ${roundSmart(m.heightPx, 1)} dp`}\` |`,
    `| **hdpi** | 1.5× | \`${is1D ? `${roundSmart(m.widthPx / 1.5, 1)} dp` : `${roundSmart(m.widthPx / 1.5, 1)} × ${roundSmart(m.heightPx / 1.5, 1)} dp`}\` |`,
    `| **xhdpi** | 2× | \`${is1D ? `${roundSmart(m.widthPx / 2, 1)} dp` : `${roundSmart(m.widthPx / 2, 1)} × ${roundSmart(m.heightPx / 2, 1)} dp`}\` |`,
    `| **xxhdpi** | 3× | \`${is1D ? `${roundSmart(m.widthPx / 3, 1)} dp` : `${roundSmart(m.widthPx / 3, 1)} × ${roundSmart(m.heightPx / 3, 1)} dp`}\` |`,
    `| **xxxhdpi** | 4× | \`${is1D ? `${roundSmart(m.widthPx / 4, 1)} dp` : `${roundSmart(m.widthPx / 4, 1)} × ${roundSmart(m.heightPx / 4, 1)} dp`}\` |`,
    "",
    "### Code Snippets",
    `- **CSS**: \`${css}\``,
    is1D
      ? `- **Compose**: \`Modifier.width(${wDpStr}.dp)\``
      : `- **Compose**: \`Modifier.size(width = ${wDpStr}.dp, height = ${hDpStr}.dp)\``
  );

  return lines.filter((line) => line !== undefined).join("\n");
}

function buildMeasurementActions(
  m: NormalizedMeasurement,
  options: { historyIndex?: number }
): Action[] {
  const is1D = m.heightPx <= 0;
  const wStr = roundSmart(m.widthPx);
  const hStr = roundSmart(m.heightPx);
  const wDpStr = roundSmart(m.widthDp, 1);
  const hDpStr = roundSmart(m.heightDp, 1);
  const pxLabel = is1D ? `${wStr} px` : `${wStr} × ${hStr} px`;
  const dpLabel = is1D ? `${wDpStr} dp` : `${wDpStr} × ${hDpStr} dp`;
  const css = buildCssSnippet(m.widthPx, m.heightPx);
  const compact = is1D ? `${wStr}px` : `${wStr}x${hStr}`;

  const actions: Action[] = [
    {
      title: `Copy ${pxLabel}`,
      shortcut: "Enter",
      onAction: { type: "copy", text: pxLabel },
    },
    {
      title: `Copy ${dpLabel}`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: dpLabel },
    },
    {
      title: `Copy CSS (${css})`,
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: css },
    },
    {
      title: `Copy Compact (${compact})`,
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: compact },
    },
  ];

  if (options.historyIndex !== undefined) {
    actions.push({
      title: "Delete Measurement",
      shortcut: "Ctrl+D",
      onAction: { type: "callback", handlerId: `delete:${options.historyIndex}` },
    });
  } else {
    actions.push({
      title: "Save to Measurement History",
      shortcut: "Ctrl+S",
      onAction: { type: "callback", handlerId: `save:${m.widthPx}:${m.heightPx}` },
    });
  }

  return actions;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();
  const lower = query.toLowerCase();
  const history = await loadHistory();
  const items: ListItem[] = [];

  const parsedInline = parseInlineDimensions(query);

  // 1. Primary native Pixel Ruler launcher (always top when empty or matching ruler keywords)
  const matchesLauncher =
    !query ||
    "measure screen spacing dimensions pixel ruler overlay distance box".includes(
      lower
    );

  const launcherItem: ListItem = {
    id: "action-measure-screen",
    title: "Measure Screen Spacing & Dimensions (Pixel Ruler)",
    subtitle:
      "Drag across any UI element on screen to measure px, dp, diagonal & aspect ratio",
    accessories: ["Overlay", "px / dp"],
    detailMarkdown: [
      "# Live Screen Pixel Ruler",
      "",
      "Launch an interactive full-screen ruler overlay to inspect exact spacing, padding, card dimensions, and alignment on your display.",
      "",
      "### Controls",
      "- **Drag**: Draw a measurement box or axis guide between any two points",
      "- **Keyboard**: Arrow keys nudge 1px (`Shift+Arrows` 10px), `Enter` saves & copies, `Esc` cancels",
      "- **History**: Every completed measurement is saved automatically to **Recent Measurements** below",
      "",
      "### Inline Math Tip",
      "You can also type dimensions directly here — e.g. `120 48` or `320x240` — to inspect aspect ratio, diagonal, CSS, and `1× / 2× / 3×` dp equivalents without leaving Palette.",
    ].join("\n"),
    actions: [
      {
        title: "Launch Pixel Ruler Overlay",
        shortcut: "Enter",
        onAction: { type: "intent", action: ACTION_MEASURE_SCREEN },
      },
    ],
  };

  if (!parsedInline && matchesLauncher) {
    items.push(launcherItem);
  }

  // 2. Inline math dimension inspector
  if (parsedInline) {
    const entry = normalizeEntry({
      widthPx: parsedInline.widthPx,
      heightPx: parsedInline.heightPx,
      widthDp: Number((parsedInline.widthPx / 2).toFixed(1)),
      heightDp: Number((parsedInline.heightPx / 2).toFixed(1)),
    });
    const wStr = roundSmart(entry.widthPx);
    const hStr = roundSmart(entry.heightPx);
    const title = parsedInline.isOneDimensional
      ? `${wStr} px  •  1× ${roundSmart(entry.widthPx, 1)}dp  •  2× ${roundSmart(entry.widthPx / 2, 1)}dp  •  3× ${roundSmart(entry.widthPx / 3, 1)}dp`
      : `${wStr} × ${hStr} px  •  Ratio ${entry.aspectRatio}  •  ⟋ ${roundSmart(entry.diagonalPx, 1)} px`;
    const subtitle = parsedInline.isOneDimensional
      ? `4× ${roundSmart(entry.widthPx / 4, 1)}dp  •  1.5× ${roundSmart(entry.widthPx / 1.5, 1)}dp  •  Enter to copy`
      : `2× ${roundSmart(entry.widthPx / 2, 1)}×${roundSmart(entry.heightPx / 2, 1)} dp  •  3× ${roundSmart(entry.widthPx / 3, 1)}×${roundSmart(entry.heightPx / 3, 1)} dp  •  Enter to copy`;

    items.push({
      id: `inline-${wStr}x${hStr}`,
      title,
      subtitle,
      accessories: [parsedInline.isOneDimensional ? "1D Math" : entry.aspectRatio, "Inline"],
      detailMarkdown: buildMeasurementMarkdown(
        entry,
        parsedInline.isOneDimensional ? `${wStr} px Spacing` : `${wStr} × ${hStr} px`,
        `Inline calculation from "${query}" (dp preview defaults to 2× xhdpi; see table for 1×–4×)`
      ),
      actions: buildMeasurementActions(entry, {}),
    });

    // Keep overlay launcher reachable below inline result
    items.push(launcherItem);
  }

  // 3. Recent measurements from native overlay / saved inline calculations
  history.forEach((rawEntry, index) => {
    const entry = normalizeEntry(rawEntry);
    const is1D = entry.heightPx <= 0;
    const wStr = roundSmart(entry.widthPx);
    const hStr = roundSmart(entry.heightPx);
    const wDpStr = roundSmart(entry.widthDp, 1);
    const hDpStr = roundSmart(entry.heightDp, 1);
    const title = is1D ? `${wStr} px` : `${wStr} × ${hStr} px`;
    const subtitle = is1D
      ? `${wDpStr} dp  •  ${buildCssSnippet(entry.widthPx, entry.heightPx)}`
      : `${wDpStr} × ${hDpStr} dp  •  ⟋ ${roundSmart(entry.diagonalPx, 1)} px  •  ${entry.aspectRatio}`;

    if (query && !parsedInline) {
      const hay = `${title} ${subtitle} ${wStr}x${hStr} ${entry.aspectRatio}`.toLowerCase();
      if (!hay.includes(lower)) return;
    }

    const timeLabel = formatRelativeTime(entry.measuredAt);
    items.push({
      id: `measurement-${index}-${entry.measuredAt || index}`,
      title,
      subtitle,
      accessories: [entry.aspectRatio, timeLabel],
      detailMarkdown: buildMeasurementMarkdown(
        entry,
        title,
        `Measured ${timeLabel}`
      ),
      actions: buildMeasurementActions(entry, { historyIndex: index }),
    });
  });

  if (history.length > 0 && (!query || "clear history reset delete".includes(lower))) {
    items.push({
      id: "action-clear-measurements",
      title: `Clear Measurement History (${history.length})`,
      subtitle: "Remove all saved screen ruler measurements",
      accessories: ["Reset"],
      actions: [
        {
          title: "Clear All Measurements",
          shortcut: "Enter",
          onAction: { type: "callback", handlerId: "clear_history" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Press Enter to measure screen, or type dimensions like 320x240 or 120 48...",
    items,
  };
}

export async function onAction(
  handlerId: string,
  ctx: PluginContext
): Promise<ViewResult | void> {
  if (handlerId === "clear_history") {
    await saveHistory([]);
    host.toast("Cleared measurement history", "success");
    return search(ctx);
  }

  if (handlerId.startsWith("delete:")) {
    const idx = Number(handlerId.slice("delete:".length));
    const history = await loadHistory();
    if (Number.isInteger(idx) && idx >= 0 && idx < history.length) {
      const next = history.filter((_, i) => i !== idx);
      await saveHistory(next);
      host.toast("Removed measurement", "success");
    }
    return search(ctx);
  }

  if (handlerId.startsWith("save:")) {
    const parts = handlerId.slice("save:".length).split(":");
    const w = Number(parts[0]);
    const h = Number(parts[1]);
    if (!Number.isFinite(w) || !Number.isFinite(h) || (w <= 0 && h <= 0)) {
      host.toast("Invalid dimensions", "failure");
      return;
    }
    const history = await loadHistory();
    const entry: MeasurementEntry = {
      widthPx: w,
      heightPx: h,
      widthDp: Number((w / 2).toFixed(1)),
      heightDp: Number((h / 2).toFixed(1)),
      diagonalPx: Number(Math.hypot(w, h).toFixed(1)),
      aspectRatio: computeAspectRatio(w, h),
      measuredAt: Date.now(),
    };
    await saveHistory([entry, ...history]);
    host.toast(`Saved ${roundSmart(w)} × ${roundSmart(h)} px`, "success");
    return search(ctx);
  }
}
