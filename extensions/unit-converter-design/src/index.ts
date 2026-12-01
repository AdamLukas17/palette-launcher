import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

type DesignUnit = "px" | "dp" | "sp" | "rem" | "em" | "pt" | "in" | "mm" | "cm";

interface DensitySpec {
  bucket: string;
  scale: number;
  dpi: number;
}

const ANDROID_DENSITIES: DensitySpec[] = [
  { bucket: "mdpi", scale: 1, dpi: 160 },
  { bucket: "hdpi", scale: 1.5, dpi: 240 },
  { bucket: "xhdpi", scale: 2, dpi: 320 },
  { bucket: "xxhdpi", scale: 3, dpi: 480 },
  { bucket: "xxxhdpi", scale: 4, dpi: 640 },
];

const QUICK_REFERENCE_VALUES = [4, 8, 12, 14, 16, 20, 24, 32, 48, 64];

interface ParsedUnitQuery {
  value: number;
  unit: DesignUnit | "bare";
  remBase: number;
}

function fmt(n: number, maxDecimals = 4): string {
  if (!Number.isFinite(n)) return "0";
  const rounded = Number(n.toFixed(maxDecimals));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function parseUnitQuery(raw: string): ParsedUnitQuery | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;

  // Optional custom rem base suffix: e.g., "24px /14" or "1.5rem base 14"
  let remBase = 16;
  let main = q;
  const baseMatch = q.match(/^(.*?)\s+(?:\/|base\s*=?\s*|@)(\d+(?:\.\d+)?)\s*(?:px)?$/);
  if (baseMatch) {
    const parsedBase = Number(baseMatch[2]);
    if (Number.isFinite(parsedBase) && parsedBase > 0) {
      remBase = parsedBase;
      main = baseMatch[1].trim();
    }
  }

  const m = main.match(
    /^(-?\d+(?:\.\d+)?)\s*(px|dp|dip|sp|rem|em|pt|in|inch|inches|mm|cm)?$/
  );
  if (!m) return null;

  const value = Number(m[1]);
  if (!Number.isFinite(value) || value < 0) return null;

  const rawUnit = m[2];
  if (!rawUnit) {
    return { value, unit: "bare", remBase };
  }

  let unit: DesignUnit;
  if (rawUnit === "dip") unit = "dp";
  else if (rawUnit === "inch" || rawUnit === "inches") unit = "in";
  else unit = rawUnit as DesignUnit;

  return { value, unit, remBase };
}

interface ConversionBundle {
  inputLabel: string;
  logicalPx: number; // CSS reference px (96 DPI) / Android 1x dp
  rem: number;
  remBase: number;
  pt: number; // 72 pt/in
  screenIn: number; // at 96 CSS DPI
  screenMm: number; // at 96 CSS DPI
  printIn300: number; // at 300 DPI
  printMm300: number; // at 300 DPI
  printPx300: number; // pixels needed for print physical size at 300 DPI
  isPhysicalPrintInput: boolean;
  isDpInput: boolean;
}

function computeConversions(parsed: ParsedUnitQuery): ConversionBundle {
  const { value, unit, remBase } = parsed;
  let logicalPx = value;
  let printIn300 = value / 300;
  let printMm300 = (value / 300) * 25.4;
  let printPx300 = value;
  let isPhysicalPrintInput = false;
  let isDpInput = false;

  switch (unit) {
    case "bare":
    case "px":
      logicalPx = value;
      printPx300 = value;
      printIn300 = value / 300;
      printMm300 = printIn300 * 25.4;
      break;
    case "dp":
    case "sp":
      isDpInput = true;
      logicalPx = value;
      printPx300 = value;
      printIn300 = value / 300;
      printMm300 = printIn300 * 25.4;
      break;
    case "rem":
    case "em":
      logicalPx = value * remBase;
      printPx300 = logicalPx;
      printIn300 = logicalPx / 300;
      printMm300 = printIn300 * 25.4;
      break;
    case "pt":
      // 1 pt = 1/72 in; at 96 CSS dpi -> 4/3 px; at 300 print dpi -> 300/72 px
      logicalPx = (value * 96) / 72;
      printIn300 = value / 72;
      printMm300 = printIn300 * 25.4;
      printPx300 = printIn300 * 300;
      isPhysicalPrintInput = true;
      break;
    case "in":
      logicalPx = value * 96;
      printIn300 = value;
      printMm300 = value * 25.4;
      printPx300 = value * 300;
      isPhysicalPrintInput = true;
      break;
    case "mm":
      printMm300 = value;
      printIn300 = value / 25.4;
      logicalPx = printIn300 * 96;
      printPx300 = printIn300 * 300;
      isPhysicalPrintInput = true;
      break;
    case "cm":
      printMm300 = value * 10;
      printIn300 = printMm300 / 25.4;
      logicalPx = printIn300 * 96;
      printPx300 = printIn300 * 300;
      isPhysicalPrintInput = true;
      break;
  }

  const rem = logicalPx / remBase;
  const pt = (logicalPx * 72) / 96;
  const screenIn = logicalPx / 96;
  const screenMm = screenIn * 25.4;
  const inputLabel =
    unit === "bare" ? `${fmt(value)} (px / dp)` : `${fmt(value)}${unit}`;

  return {
    inputLabel,
    logicalPx,
    rem,
    remBase,
    pt,
    screenIn,
    screenMm,
    printIn300,
    printMm300,
    printPx300,
    isPhysicalPrintInput,
    isDpInput,
  };
}

function buildFullMarkdownTable(b: ConversionBundle): string {
  const lines: string[] = [
    `# Unit Conversion — ${b.inputLabel}`,
    "",
    "### Core Digital & Typography Units",
    "| Unit | Value | Notes |",
    "| --- | --- | --- |",
    `| **CSS \`px\`** | \`${fmt(b.logicalPx, 2)}px\` | Reference pixel (96 DPI / 1×) |`,
    `| **CSS \`rem\`** | \`${fmt(b.rem, 4)}rem\` | Root base \`${fmt(b.remBase)}px\` |`,
    `| **Typography \`pt\`** | \`${fmt(b.pt, 2)}pt\` | 72 pt/in (\`1pt = 1.333px\`) |`,
    `| **Android \`dp\` (1×)** | \`${fmt(b.logicalPx, 2)}dp\` | Density-independent pixel |`,
    "",
    "### Android Density Buckets (`dp` ↔ Physical `px`)",
    "| Bucket | Scale | DPI | If input is `px` → `dp` | If input is `dp` → `px` |",
    "| --- | --- | --- | --- | --- |",
  ];

  for (const d of ANDROID_DENSITIES) {
    const pxToDp = fmt(b.logicalPx / d.scale, 2);
    const dpToPx = fmt(b.logicalPx * d.scale, 1);
    lines.push(
      `| **${d.bucket}** | ${d.scale}× | ${d.dpi} dpi | \`${pxToDp}dp\` | \`${dpToPx}px\` |`
    );
  }

  lines.push(
    "",
    "### Print & Physical Dimensions",
    "| Context | Inches (`in`) | Millimeters (`mm`) | Pixels (`px`) |",
    "| --- | --- | --- | --- |",
    `| **Print (300 DPI)** | \`${fmt(b.printIn300, 4)}in\` | \`${fmt(b.printMm300, 2)}mm\` | \`${fmt(b.printPx300, 1)}px\` |`,
    `| **Screen (96 DPI)** | \`${fmt(b.screenIn, 4)}in\` | \`${fmt(b.screenMm, 2)}mm\` | \`${fmt(b.logicalPx, 2)}px\` |`
  );

  return lines.join("\n");
}

function buildConversionItems(parsed: ParsedUnitQuery): ListItem[] {
  const b = computeConversions(parsed);
  const fullMd = buildFullMarkdownTable(b);
  const items: ListItem[] = [];

  const pxStr = `${fmt(b.logicalPx, 2)}px`;
  const remStr = `${fmt(b.rem, 4)}rem`;
  const ptStr = `${fmt(b.pt, 2)}pt`;
  const dp1x = `${fmt(b.logicalPx, 2)}dp`;
  const dp2x = `${fmt(b.logicalPx / 2, 2)}dp`;
  const dp3x = `${fmt(b.logicalPx / 3, 2)}dp`;
  const mm300 = `${fmt(b.printMm300, 2)}mm`;
  const in300 = `${fmt(b.printIn300, 4)}in`;
  const px300 = `${fmt(b.printPx300, 0)}px`;

  // 1. All-in-one overview card
  const summaryTitle =
    parsed.unit === "pt"
      ? `${b.inputLabel}  =  ${pxStr} @96dpi  •  ${remStr}  •  ${px300} @300dpi`
      : b.isPhysicalPrintInput
        ? `${b.inputLabel}  =  ${px300} @300dpi  •  ${pxStr} @96dpi  •  ${ptStr}`
        : b.isDpInput
          ? `${b.inputLabel}  =  ${fmt(b.logicalPx * 2, 1)}px @2×  •  ${fmt(b.logicalPx * 3, 1)}px @3×  •  ${remStr}`
          : parsed.unit === "rem" || parsed.unit === "em"
            ? `${b.inputLabel}  =  ${pxStr}  •  ${ptStr}  •  ${dp2x} @2×  •  ${dp3x} @3×`
            : `${b.inputLabel}  =  ${remStr}  •  ${ptStr}  •  ${dp2x} @2×  •  ${dp3x} @3×`;

  const primaryCopy =
    parsed.unit === "rem" || parsed.unit === "em" || parsed.unit === "pt"
      ? pxStr
      : parsed.unit === "in" || parsed.unit === "mm" || parsed.unit === "cm"
        ? px300
        : remStr;

  items.push({
    id: "overview",
    title: summaryTitle,
    subtitle: `Print @300dpi: ${mm300} (${in300})  •  Base ${fmt(b.remBase)}px  •  Enter to copy ${primaryCopy}`,
    accessories: ["All Units", b.inputLabel],
    detailMarkdown: fullMd,
    actions: [
      {
        title: `Copy ${primaryCopy}`,
        shortcut: "Enter",
        onAction: { type: "copy", text: primaryCopy },
      },
      {
        title: `Copy CSS px (${pxStr})`,
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: pxStr },
      },
      {
        title: `Copy CSS rem (${remStr})`,
        shortcut: "Ctrl+2",
        onAction: { type: "copy", text: remStr },
      },
      {
        title: `Copy pt (${ptStr})`,
        shortcut: "Ctrl+3",
        onAction: { type: "copy", text: ptStr },
      },
    ],
  });

  // 2. CSS rem / px item
  items.push({
    id: "css-rem",
    title: `${remStr}  (CSS rem @ ${fmt(b.remBase)}px base)`,
    subtitle: `CSS px: ${pxStr}  •  font-size: ${remStr};`,
    accessories: ["CSS", "rem"],
    detailMarkdown: fullMd,
    actions: [
      {
        title: `Copy ${remStr}`,
        shortcut: "Enter",
        onAction: { type: "copy", text: remStr },
      },
      {
        title: `Copy ${pxStr}`,
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: pxStr },
      },
      {
        title: `Copy font-size: ${remStr};`,
        shortcut: "Ctrl+2",
        onAction: { type: "copy", text: `font-size: ${remStr};` },
      },
    ],
  });

  // 3. Android DP across densities
  if (b.isDpInput) {
    const pxAt = ANDROID_DENSITIES.map(
      (d) => `${d.bucket} (${d.scale}×): ${fmt(b.logicalPx * d.scale, 1)}px`
    );
    items.push({
      id: "android-dp-to-px",
      title: `Android Physical Pixels: ${fmt(b.logicalPx, 1)} / ${fmt(b.logicalPx * 1.5, 1)} / ${fmt(b.logicalPx * 2, 1)} / ${fmt(b.logicalPx * 3, 1)} / ${fmt(b.logicalPx * 4, 1)} px`,
      subtitle: pxAt.join("  •  "),
      accessories: ["Android", "dp → px"],
      detailMarkdown: fullMd,
      actions: [
        {
          title: `Copy xxhdpi 3× (${fmt(b.logicalPx * 3, 1)}px)`,
          shortcut: "Enter",
          onAction: { type: "copy", text: `${fmt(b.logicalPx * 3, 1)}px` },
        },
        {
          title: `Copy xhdpi 2× (${fmt(b.logicalPx * 2, 1)}px)`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: `${fmt(b.logicalPx * 2, 1)}px` },
        },
        {
          title: `Copy hdpi 1.5× (${fmt(b.logicalPx * 1.5, 1)}px)`,
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: `${fmt(b.logicalPx * 1.5, 1)}px` },
        },
        {
          title: `Copy xxxhdpi 4× (${fmt(b.logicalPx * 4, 1)}px)`,
          shortcut: "Ctrl+3",
          onAction: { type: "copy", text: `${fmt(b.logicalPx * 4, 1)}px` },
        },
      ],
    });
  } else {
    const dpAt = ANDROID_DENSITIES.map(
      (d) => `${d.bucket} (${d.scale}×): ${fmt(b.logicalPx / d.scale, 2)}dp`
    );
    items.push({
      id: "android-px-to-dp",
      title: `Android DP: ${dp1x} (1×) • ${fmt(b.logicalPx / 1.5, 2)}dp (1.5×) • ${dp2x} (2×) • ${dp3x} (3×) • ${fmt(b.logicalPx / 4, 2)}dp (4×)`,
      subtitle: dpAt.join("  •  "),
      accessories: ["Android", "px → dp"],
      detailMarkdown: fullMd,
      actions: [
        {
          title: `Copy xhdpi 2× (${dp2x})`,
          shortcut: "Enter",
          onAction: { type: "copy", text: dp2x },
        },
        {
          title: `Copy xxhdpi 3× (${dp3x})`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: dp3x },
        },
        {
          title: `Copy mdpi 1× (${dp1x})`,
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: dp1x },
        },
        {
          title: `Copy Compose (${fmt(b.logicalPx / 2, 1)}.dp)`,
          shortcut: "Ctrl+3",
          onAction: { type: "copy", text: `${fmt(b.logicalPx / 2, 1)}.dp` },
        },
      ],
    });
  }

  // 4. Typography pt (72 dpi)
  items.push({
    id: "typography-pt",
    title: `${ptStr}  (Typography Points @ 72 DPI)`,
    subtitle: `iOS/Print points  •  1pt = 1.333 CSS px  •  ${pxStr}`,
    accessories: ["Type", "72 DPI"],
    detailMarkdown: fullMd,
    actions: [
      {
        title: `Copy ${ptStr}`,
        shortcut: "Enter",
        onAction: { type: "copy", text: ptStr },
      },
      {
        title: `Copy ${pxStr}`,
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: pxStr },
      },
    ],
  });

  // 5. Print mm / in at 300 DPI
  items.push({
    id: "print-300dpi",
    title: b.isPhysicalPrintInput
      ? `${px300} @ 300 DPI Print  (${mm300} / ${in300})`
      : `${mm300}  /  ${in300}  (Print @ 300 DPI)`,
    subtitle: `Screen @ 96 DPI: ${fmt(b.screenMm, 2)}mm (${fmt(b.screenIn, 4)}in)`,
    accessories: ["Print", "300 DPI"],
    detailMarkdown: fullMd,
    actions: [
      {
        title: b.isPhysicalPrintInput ? `Copy ${px300}` : `Copy ${mm300}`,
        shortcut: "Enter",
        onAction: { type: "copy", text: b.isPhysicalPrintInput ? px300 : mm300 },
      },
      {
        title: `Copy Inches (${in300})`,
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: in300 },
      },
      {
        title: `Copy Millimeters (${mm300})`,
        shortcut: "Ctrl+2",
        onAction: { type: "copy", text: mm300 },
      },
    ],
  });

  return items;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();

  if (query) {
    const parsed = parseUnitQuery(query);
    if (parsed) {
      return {
        type: "list",
        placeholder: "Type 16px, 24dp, 1.5rem, 12pt, 2in, 10mm, or any number like 48...",
        items: buildConversionItems(parsed),
      };
    }

    return {
      type: "list",
      placeholder: "Type 16px, 24dp, 1.5rem, 12pt, 2in, 10mm, or any number like 48...",
      items: [
        {
          id: "invalid-unit",
          title: `Could not parse "${query}"`,
          subtitle: "Supported units: px, dp, sp, rem, em, pt, in, mm, cm (or bare numbers like 48)",
          accessories: ["Syntax"],
          detailMarkdown: [
            "# Supported Design Unit Queries",
            "",
            "- **Pixels**: `16px`, `48`, `120px`",
            "- **Android DP / SP**: `24dp`, `16sp`, `48dip`",
            "- **CSS REM / EM**: `1.5rem`, `0.875rem`, `24px /14` (custom root base)",
            "- **Typography Points**: `12pt`, `18pt`",
            "- **Print / Physical**: `2in`, `10mm`, `2.5cm` (converts at both 300 DPI print and 96 DPI screen)",
          ].join("\n"),
          actions: [
            {
              title: "Copy Example (24dp)",
              shortcut: "Enter",
              onAction: { type: "copy", text: "24dp" },
            },
          ],
        },
      ],
    };
  }

  // Empty query: Quick UI scale reference table
  const items: ListItem[] = QUICK_REFERENCE_VALUES.map((val) => {
    const parsed: ParsedUnitQuery = { value: val, unit: "px", remBase: 16 };
    const b = computeConversions(parsed);
    const remStr = `${fmt(b.rem, 4)}rem`;
    const ptStr = `${fmt(b.pt, 2)}pt`;
    const dp2x = `${fmt(val / 2, 2)}dp`;
    const dp3x = `${fmt(val / 3, 2)}dp`;

    const actions: Action[] = [
      {
        title: `Copy ${remStr}`,
        shortcut: "Enter",
        onAction: { type: "copy", text: remStr },
      },
      {
        title: `Copy ${val}px`,
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: `${val}px` },
      },
      {
        title: `Copy ${val}dp`,
        shortcut: "Ctrl+2",
        onAction: { type: "copy", text: `${val}dp` },
      },
      {
        title: `Copy ${ptStr}`,
        shortcut: "Ctrl+3",
        onAction: { type: "copy", text: ptStr },
      },
    ];

    return {
      id: `quick-${val}`,
      title: `${val}px  =  ${remStr}  •  ${ptStr}`,
      subtitle: `Android dp: ${val}dp (1×) • ${dp2x} (2×) • ${dp3x} (3×)  •  300dpi: ${fmt(b.printMm300, 2)}mm`,
      accessories: [`${val}px`, remStr],
      detailMarkdown: buildFullMarkdownTable(b),
      actions,
    };
  });

  return {
    type: "list",
    placeholder: "Type 16px, 24dp, 1.5rem, 12pt, 2in, 10mm, or any number like 48...",
    items,
  };
}
