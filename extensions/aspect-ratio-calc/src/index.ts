import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface RatioPreset {
  id: string;
  label: string;
  w: number;
  h: number;
  name: string;
  useCase: string;
  tags: string;
  sampleWidths: number[];
}

const RATIO_PRESETS: RatioPreset[] = [
  {
    id: "16-9",
    label: "16:9",
    w: 16,
    h: 9,
    name: "Widescreen HD",
    useCase: "YouTube, 1080p/4K video, monitors, presentations",
    tags: "16:9 widescreen hd fhd 4k youtube video monitor tv",
    sampleWidths: [640, 1280, 1600, 1920, 2560, 3840],
  },
  {
    id: "4-5",
    label: "4:5",
    w: 4,
    h: 5,
    name: "Social Portrait",
    useCase: "Instagram feed portrait, editorial cards, posters",
    tags: "4:5 instagram portrait social feed post vertical",
    sampleWidths: [480, 720, 1080, 1440, 1920, 2160],
  },
  {
    id: "9-16",
    label: "9:16",
    w: 9,
    h: 16,
    name: "Vertical Video",
    useCase: "Reels, TikTok, YouTube Shorts, Stories, mobile full-screen",
    tags: "9:16 vertical reels tiktok shorts story stories mobile",
    sampleWidths: [540, 720, 1080, 1440, 2160],
  },
  {
    id: "1-1",
    label: "1:1",
    w: 1,
    h: 1,
    name: "Square",
    useCase: "Avatars, album covers, app icons, square thumbnails",
    tags: "1:1 square icon avatar cover instagram",
    sampleWidths: [256, 512, 800, 1080, 1500, 2048],
  },
  {
    id: "21-9",
    label: "21:9",
    w: 21,
    h: 9,
    name: "Ultrawide Cinema",
    useCase: "Ultrawide monitors (3440×1440), cinematic banners",
    tags: "21:9 ultrawide cinema wide banner",
    sampleWidths: [1280, 1920, 2560, 3440, 3840, 5120],
  },
  {
    id: "3-2",
    label: "3:2",
    w: 3,
    h: 2,
    name: "Classic Photo (35mm)",
    useCase: "DSLR / mirrorless photography, 6×4 prints, editorial hero",
    tags: "3:2 photo dslr camera 35mm print surface",
    sampleWidths: [600, 900, 1200, 1500, 1800, 2400, 3000],
  },
  {
    id: "4-3",
    label: "4:3",
    w: 4,
    h: 3,
    name: "Classic Display / Tablet",
    useCase: "iPad landscape, classic presentations, medium-format web cards",
    tags: "4:3 ipad tablet classic presentation",
    sampleWidths: [640, 800, 1024, 1280, 1600, 2048],
  },
  {
    id: "16-10",
    label: "16:10",
    w: 16,
    h: 10,
    name: "Laptop Widescreen",
    useCase: "Chromebooks, MacBooks, productivity displays",
    tags: "16:10 laptop macbook chromebook display",
    sampleWidths: [1280, 1440, 1680, 1920, 2560, 2880],
  },
  {
    id: "golden",
    label: "1.618:1",
    w: 1.6180339887,
    h: 1,
    name: "Golden Ratio (φ)",
    useCase: "Balanced editorial layouts, hero proportions, typography scales",
    tags: "1.618 golden ratio phi fibonacci aesthetic layout",
    sampleWidths: [640, 800, 1000, 1200, 1440, 1618, 1920],
  },
];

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

function fmtNum(n: number, decimals = 2): string {
  const r = Number(n.toFixed(decimals));
  return Number.isInteger(r) ? String(r) : String(r);
}

function simplifyRatio(w: number, h: number): { rw: number; rh: number; label: string; cssValue: string } {
  const sw = Math.round(w * 1000);
  const sh = Math.round(h * 1000);
  const d = gcd(sw, sh);
  const rw = sw / d;
  const rh = sh / d;
  if (rw <= 100 && rh <= 100) {
    return { rw, rh, label: `${rw}:${rh}`, cssValue: `${rw} / ${rh}` };
  }
  const dec = Number((w / h).toFixed(3));
  return { rw: dec, rh: 1, label: `${fmtNum(dec, 3)}:1`, cssValue: `${fmtNum(w, 0)} / ${fmtNum(h, 0)}` };
}

function findClosestPreset(ratio: number): { preset: RatioPreset; diffPct: number } {
  let best = RATIO_PRESETS[0];
  let bestDiff = Infinity;
  for (const p of RATIO_PRESETS) {
    const pr = p.w / p.h;
    const diff = Math.abs(ratio - pr) / pr;
    if (diff < bestDiff) {
      bestDiff = diff;
      best = p;
    }
  }
  return { preset: best, diffPct: bestDiff * 100 };
}

function cssSnippet(wPart: string | number, hPart: string | number): string {
  return `aspect-ratio: ${wPart} / ${hPart};`;
}

function orientationLabel(w: number, h: number): string {
  if (Math.abs(w - h) < 0.001) return "Square";
  return w > h ? "Landscape" : "Portrait";
}

function parseRatioToken(token: string): { w: number; h: number; label: string } | null {
  const clean = token.trim().toLowerCase();
  if (clean === "golden" || clean === "phi" || clean === "1.618" || clean === "1.618:1") {
    return { w: 1.6180339887, h: 1, label: "1.618:1" };
  }
  const colonMatch = clean.match(/^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/);
  if (colonMatch) {
    const rw = Number(colonMatch[1]);
    const rh = Number(colonMatch[2]);
    if (rw > 0 && rh > 0) {
      return { w: rw, h: rh, label: `${fmtNum(rw, 3)}:${fmtNum(rh, 3)}` };
    }
  }
  return null;
}

function buildScaledTable(rw: number, rh: number, widths: number[]): string {
  const rows = [
    "| Width (px) | Height (px) | Exact? |",
    "| --- | --- | --- |",
  ];
  for (const w of widths) {
    const exactH = (w * rh) / rw;
    const roundedH = Math.round(exactH);
    const isExact = Math.abs(exactH - roundedH) < 0.01;
    rows.push(`| \`${w}\` | \`${roundedH}\` | ${isExact ? "Exact" : `≈ ${exactH.toFixed(1)}`} |`);
  }
  return rows.join("\n");
}

function buildRatioDetailMarkdown(
  title: string,
  rw: number,
  rh: number,
  cssVal: string,
  widths: number[],
  extraNotes?: string[]
): string {
  const decimal = rw / rh;
  const paddingPct = (rh / rw) * 100;
  const lines = [
    `# ${title}`,
    "",
    "| Property | Value |",
    "| --- | --- |",
    `| **Orientation** | ${orientationLabel(rw, rh)} |`,
    `| **Decimal Ratio** | \`${decimal.toFixed(4)} : 1\` |`,
    `| **CSS \`aspect-ratio\`** | \`aspect-ratio: ${cssVal};\` |`,
    `| **Padding-Top Hack** | \`padding-top: ${paddingPct.toFixed(2)}%;\` |`,
  ];

  if (extraNotes && extraNotes.length > 0) {
    lines.push("", ...extraNotes);
  }

  lines.push("", "### Common Export Resolutions", buildScaledTable(rw, rh, widths));
  return lines.join("\n");
}

function buildCropResultItem(
  id: string,
  w: number,
  h: number,
  ratioLabel: string,
  cssVal: string,
  anchorDesc: string
): ListItem {
  const rw = Math.round(w);
  const rh = Math.round(h);
  const exactNote =
    Math.abs(w - rw) > 0.01 || Math.abs(h - rh) > 0.01
      ? `Exact: ${w.toFixed(2)} × ${h.toFixed(2)} px`
      : "Exact integer pixels";
  const css = `width: ${rw}px; height: ${rh}px; aspect-ratio: ${cssVal};`;
  const ratioCss = `aspect-ratio: ${cssVal};`;

  return {
    id,
    title: `${rw} × ${rh} px`,
    subtitle: `${anchorDesc} at ${ratioLabel}  •  ${exactNote}`,
    accessories: [ratioLabel, orientationLabel(rw, rh)],
    detailMarkdown: buildRatioDetailMarkdown(
      `${rw} × ${rh} px (${ratioLabel})`,
      rw,
      rh,
      cssVal,
      [640, 1080, 1280, 1440, 1920, 2560, 3840],
      [
        `### Crop Details`,
        `- **Mode**: ${anchorDesc}`,
        `- **Precision**: ${exactNote}`,
        `- **CSS Box**: \`${css}\``,
      ]
    ),
    actions: [
      {
        title: `Copy Dimensions (${rw}x${rh})`,
        shortcut: "Enter",
        onAction: { type: "copy", text: `${rw}x${rh}` },
      },
      {
        title: `Copy Display (${rw} × ${rh} px)`,
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: `${rw} × ${rh} px` },
      },
      {
        title: `Copy CSS (${ratioCss})`,
        shortcut: "Ctrl+2",
        onAction: { type: "copy", text: ratioCss },
      },
      {
        title: "Copy CSS Box Snippet",
        shortcut: "Ctrl+3",
        onAction: { type: "copy", text: css },
      },
    ],
  };
}

function presetToListItem(p: RatioPreset): ListItem {
  const cssVal = p.id === "golden" ? "1.618 / 1" : `${p.w} / ${p.h}`;
  const cssLine = cssSnippet(p.id === "golden" ? "1.618" : p.w, p.h);
  const heroW = p.sampleWidths[Math.min(2, p.sampleWidths.length - 1)];
  const heroH = Math.round((heroW * p.h) / p.w);
  const paddingCss = `padding-top: ${((p.h / p.w) * 100).toFixed(2)}%;`;

  const actions: Action[] = [
    {
      title: `Copy CSS (${cssLine})`,
      shortcut: "Enter",
      onAction: { type: "copy", text: cssLine },
    },
    {
      title: `Copy Ratio (${p.label})`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: p.label },
    },
    {
      title: `Copy Export Size (${heroW}x${heroH})`,
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: `${heroW}x${heroH}` },
    },
    {
      title: `Copy Padding Fallback (${paddingCss})`,
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: paddingCss },
    },
  ];

  return {
    id: `preset-${p.id}`,
    title: `${p.label}  —  ${p.name}`,
    subtitle: `${p.useCase}  •  e.g. ${heroW}×${heroH}`,
    accessories: [orientationLabel(p.w, p.h), `${(p.w / p.h).toFixed(2)}:1`],
    detailMarkdown: buildRatioDetailMarkdown(
      `${p.label} — ${p.name}`,
      p.w,
      p.h,
      cssVal,
      p.sampleWidths,
      [`_${p.useCase}_`]
    ),
    actions,
  };
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();
  const lower = query.toLowerCase();
  const items: ListItem[] = [];

  if (query) {
    // Pattern A: "<size> <ratio>" or "<ratio> <size>" (e.g. "1920 4:5", "1080 16:9", "1200 1.618", "16:9 1080")
    const sizeThenRatio = query.match(
      /^(\d+(?:\.\d+)?)\s*(?:px)?\s+(?:(?:at|to|in)\s+)?(golden|phi|1\.618(?::1)?|\d+(?:\.\d+)?\s*[:/]\s*\d+(?:\.\d+)?)$/i
    );
    const ratioThenSize = query.match(
      /^(golden|phi|1\.618(?::1)?|\d+(?:\.\d+)?\s*[:/]\s*\d+(?:\.\d+)?)\s+(?:(?:at|for|w|h)\s+)?(\d+(?:\.\d+)?)\s*(?:px)?$/i
    );

    if (sizeThenRatio || ratioThenSize) {
      const sizeVal = Number(sizeThenRatio ? sizeThenRatio[1] : ratioThenSize![2]);
      const ratioStr = sizeThenRatio ? sizeThenRatio[2] : ratioThenSize![1];
      const parsedRatio = parseRatioToken(ratioStr);

      if (parsedRatio && sizeVal > 0) {
        const cssVal =
          parsedRatio.label === "1.618:1"
            ? "1.618 / 1"
            : `${fmtNum(parsedRatio.w, 3)} / ${fmtNum(parsedRatio.h, 3)}`;

        // Width-anchored: given width -> compute height
        const heightFromWidth = (sizeVal * parsedRatio.h) / parsedRatio.w;
        items.push(
          buildCropResultItem(
            `crop-w-${sizeVal}`,
            sizeVal,
            heightFromWidth,
            parsedRatio.label,
            cssVal,
            `Width = ${fmtNum(sizeVal, 0)} px`
          )
        );

        // Height-anchored: given height -> compute width (skip duplicate for 1:1)
        if (Math.abs(parsedRatio.w - parsedRatio.h) > 0.001) {
          const widthFromHeight = (sizeVal * parsedRatio.w) / parsedRatio.h;
          items.push(
            buildCropResultItem(
              `crop-h-${sizeVal}`,
              widthFromHeight,
              sizeVal,
              parsedRatio.label,
              cssVal,
              `Height = ${fmtNum(sizeVal, 0)} px`
            )
          );
        }

        // CSS snippet quick item
        const cssRule = `aspect-ratio: ${cssVal};`;
        items.push({
          id: `crop-css-${parsedRatio.label}`,
          title: cssRule,
          subtitle: `Padding-top fallback: ${((parsedRatio.h / parsedRatio.w) * 100).toFixed(2)}%`,
          accessories: ["CSS"],
          actions: [
            {
              title: `Copy ${cssRule}`,
              shortcut: "Enter",
              onAction: { type: "copy", text: cssRule },
            },
            {
              title: `Copy Ratio (${parsedRatio.label})`,
              shortcut: "Ctrl+1",
              onAction: { type: "copy", text: parsedRatio.label },
            },
          ],
        });

        return {
          type: "list",
          placeholder: "Type 1920x1080, 1920 4:5, 1080 16:9, or a ratio preset...",
          items,
        };
      }
    }

    // Pattern B: "<width>x<height>" or "<width> <height>" (e.g. "1920x1080", "1440 900")
    const dimsMatch = query.match(
      /^(\d+(?:\.\d+)?)\s*(?:px)?\s*(?:[x×*,]|by|\s)\s*(\d+(?:\.\d+)?)\s*(?:px)?$/i
    );
    if (dimsMatch) {
      const w = Number(dimsMatch[1]);
      const h = Number(dimsMatch[2]);
      if (w > 0 && h > 0) {
        const simplified = simplifyRatio(w, h);
        const decimal = w / h;
        const closest = findClosestPreset(decimal);
        const nearNote =
          closest.diffPct < 0.05
            ? `Matches standard **${closest.preset.label}** (${closest.preset.name})`
            : `Closest standard preset: **${closest.preset.label}** (${closest.preset.name}, Δ ${closest.diffPct.toFixed(2)}%)`;
        const cssRule = `aspect-ratio: ${simplified.cssValue};`;
        const scaledWidths = [640, 800, 1080, 1280, 1440, 1920, 2560, 3840];

        items.push({
          id: `simplified-${w}x${h}`,
          title: `${simplified.label}  (${decimal.toFixed(3)}:1)  •  ${fmtNum(w, 0)} × ${fmtNum(h, 0)}`,
          subtitle: `${cssRule}  •  ${closest.diffPct < 0.05 ? closest.preset.name : `Closest: ${closest.preset.label}`}`,
          accessories: [simplified.label, orientationLabel(w, h)],
          detailMarkdown: buildRatioDetailMarkdown(
            `${fmtNum(w, 0)} × ${fmtNum(h, 0)} → ${simplified.label}`,
            w,
            h,
            simplified.cssValue,
            scaledWidths,
            [nearNote]
          ),
          actions: [
            {
              title: `Copy Ratio (${simplified.label})`,
              shortcut: "Enter",
              onAction: { type: "copy", text: simplified.label },
            },
            {
              title: `Copy CSS (${cssRule})`,
              shortcut: "Ctrl+1",
              onAction: { type: "copy", text: cssRule },
            },
            {
              title: `Copy Dimensions (${fmtNum(w, 0)}x${fmtNum(h, 0)})`,
              shortcut: "Ctrl+2",
              onAction: { type: "copy", text: `${fmtNum(w, 0)}x${fmtNum(h, 0)}` },
            },
            {
              title: `Copy Padding-Top (${((h / w) * 100).toFixed(2)}%)`,
              shortcut: "Ctrl+3",
              onAction: { type: "copy", text: `padding-top: ${((h / w) * 100).toFixed(2)}%;` },
            },
          ],
        });

        // Scaled matching sizes for one-tap copy
        const scaleFactors = [0.5, 0.75, 1.5, 2];
        for (const scale of scaleFactors) {
          const sw = Math.round(w * scale);
          const sh = Math.round(h * scale);
          if (sw <= 0 || sh <= 0) continue;
          items.push({
            id: `scale-${scale}`,
            title: `${sw} × ${sh} px  (${scale}× scale)`,
            subtitle: `Scaled from ${fmtNum(w, 0)}×${fmtNum(h, 0)} preserving ${simplified.label}`,
            accessories: [`${scale}×`, simplified.label],
            actions: [
              {
                title: `Copy ${sw}x${sh}`,
                shortcut: "Enter",
                onAction: { type: "copy", text: `${sw}x${sh}` },
              },
              {
                title: `Copy CSS width/height`,
                shortcut: "Ctrl+1",
                onAction: { type: "copy", text: `width: ${sw}px; height: ${sh}px;` },
              },
            ],
          });
        }

        return {
          type: "list",
          placeholder: "Type 1920x1080, 1920 4:5, 1080 16:9, or a ratio preset...",
          items,
        };
      }
    }

    // Pattern C: Custom ratio token (e.g., "5:4", "2.39:1", "7:3")
    const customRatio = parseRatioToken(query);
    if (customRatio) {
      const exactPreset = RATIO_PRESETS.find(
        (p) => Math.abs(p.w / p.h - customRatio.w / customRatio.h) < 0.002
      );
      if (exactPreset) {
        items.push(presetToListItem(exactPreset));
      } else {
        const cssVal = `${fmtNum(customRatio.w, 3)} / ${fmtNum(customRatio.h, 3)}`;
        const cssRule = `aspect-ratio: ${cssVal};`;
        const widths = [640, 800, 1080, 1280, 1440, 1920, 2560, 3840];
        items.push({
          id: `custom-ratio-${customRatio.label}`,
          title: `${customRatio.label}  —  Custom Aspect Ratio`,
          subtitle: `${cssRule}  •  Decimal ${(customRatio.w / customRatio.h).toFixed(3)}:1`,
          accessories: [orientationLabel(customRatio.w, customRatio.h), "Custom"],
          detailMarkdown: buildRatioDetailMarkdown(
            `${customRatio.label} Custom Ratio`,
            customRatio.w,
            customRatio.h,
            cssVal,
            widths
          ),
          actions: [
            {
              title: `Copy CSS (${cssRule})`,
              shortcut: "Enter",
              onAction: { type: "copy", text: cssRule },
            },
            {
              title: `Copy Ratio (${customRatio.label})`,
              shortcut: "Ctrl+1",
              onAction: { type: "copy", text: customRatio.label },
            },
          ],
        });
      }

      // Add quick export resolutions for this ratio
      const sampleWidths = [1080, 1280, 1920, 2560];
      for (const sw of sampleWidths) {
        const sh = Math.round((sw * customRatio.h) / customRatio.w);
        items.push({
          id: `export-${sw}`,
          title: `${sw} × ${sh} px`,
          subtitle: `Export resolution for ${customRatio.label}`,
          accessories: [customRatio.label],
          actions: [
            {
              title: `Copy ${sw}x${sh}`,
              shortcut: "Enter",
              onAction: { type: "copy", text: `${sw}x${sh}` },
            },
            {
              title: `Copy CSS width/height`,
              shortcut: "Ctrl+1",
              onAction: { type: "copy", text: `width: ${sw}px; height: ${sh}px;` },
            },
          ],
        });
      }

      return {
        type: "list",
        placeholder: "Type 1920x1080, 1920 4:5, 1080 16:9, or a ratio preset...",
        items,
      };
    }
  }

  // Preset browsing / keyword search
  const terms = lower.split(/\s+/).filter(Boolean);
  const filtered = RATIO_PRESETS.filter((p) => {
    if (terms.length === 0) return true;
    const hay = `${p.label} ${p.name} ${p.useCase} ${p.tags}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });

  for (const preset of filtered) {
    items.push(presetToListItem(preset));
  }

  if (items.length === 0) {
    items.push({
      id: "hint-empty",
      title: `No ratio matching "${query}"`,
      subtitle: "Try 1920x1080, 1920 4:5, 1080 16:9, 21:9, or 1.618",
      accessories: ["Help"],
      actions: [
        {
          title: "Copy Example Query (1920 4:5)",
          shortcut: "Enter",
          onAction: { type: "copy", text: "1920 4:5" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Type 1920x1080, 1920 4:5, 1080 16:9, or a ratio preset...",
    items,
  };
}
