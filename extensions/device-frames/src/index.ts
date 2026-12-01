import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

type FrameCategory = "Device" | "Social" | "Store";

interface FrameSpec {
  id: string;
  name: string;
  category: FrameCategory;
  widthPx: number;
  heightPx: number;
  logicalWidth?: number;
  logicalHeight?: number;
  logicalUnit?: "dp" | "pt";
  scale?: string;
  aspectRatio: string;
  cssAspectRatio: string;
  safeArea: string;
  notes: string;
  tags: string;
}

const FRAME_SPECS: FrameSpec[] = [
  // Devices
  {
    id: "pixel-9-pro",
    name: "Pixel 9 Pro",
    category: "Device",
    widthPx: 1280,
    heightPx: 2856,
    logicalWidth: 427,
    logicalHeight: 952,
    logicalUnit: "dp",
    scale: "3× (~495 ppi)",
    aspectRatio: "20:9",
    cssAspectRatio: "1280 / 2856",
    safeArea: "Top 48dp (camera cutout + status bar), Bottom 24dp (gesture nav pill)",
    notes: "6.3\" Super Actua LTPO OLED display. Design in 427×952 dp (or 412dp reference).",
    tags: "pixel 9 pro android phone google mobile device oled",
  },
  {
    id: "iphone-16-pro",
    name: "iPhone 16 Pro",
    category: "Device",
    widthPx: 1206,
    heightPx: 2622,
    logicalWidth: 402,
    logicalHeight: 874,
    logicalUnit: "pt",
    scale: "3× (460 ppi)",
    aspectRatio: "19.5:9",
    cssAspectRatio: "402 / 874",
    safeArea: "Top 62pt (Dynamic Island + status bar), Bottom 34pt (Home Indicator)",
    notes: "6.3\" Super Retina XDR display. iPhone 16 Pro Max is 1320×2868 px (440×956 pt).",
    tags: "iphone 16 pro ios apple phone mobile device dynamic island",
  },
  {
    id: "ipad-pro-13",
    name: "iPad Pro 13\" (M4)",
    category: "Device",
    widthPx: 2064,
    heightPx: 2752,
    logicalWidth: 1032,
    logicalHeight: 1376,
    logicalUnit: "pt",
    scale: "2× (264 ppi)",
    aspectRatio: "3:4",
    cssAspectRatio: "3 / 4",
    safeArea: "Top 24pt (status bar), Bottom 20pt (Home Indicator); landscape 1376×1032 pt",
    notes: "Tandem OLED Ultra Retina XDR. Supports Stage Manager and Split View.",
    tags: "ipad pro 13 tablet apple ios device portrait landscape",
  },
  {
    id: "macbook-pro-14",
    name: "MacBook Pro 14\"",
    category: "Device",
    widthPx: 3024,
    heightPx: 1964,
    logicalWidth: 1512,
    logicalHeight: 982,
    logicalUnit: "pt",
    scale: "2× Retina (254 ppi)",
    aspectRatio: "14:9",
    cssAspectRatio: "1512 / 982",
    safeArea: "Top 38pt (camera notch & menu bar) — usable canvas 1512×944 pt",
    notes: "Default scaled Retina viewport is 1512×982 CSS px.",
    tags: "macbook pro 14 laptop macos apple desktop retina device",
  },
  {
    id: "macbook-pro-16",
    name: "MacBook Pro 16\"",
    category: "Device",
    widthPx: 3456,
    heightPx: 2234,
    logicalWidth: 1728,
    logicalHeight: 1117,
    logicalUnit: "pt",
    scale: "2× Retina (254 ppi)",
    aspectRatio: "14:9",
    cssAspectRatio: "1728 / 1117",
    safeArea: "Top 38pt (camera notch & menu bar) — usable canvas 1728×1079 pt",
    notes: "Default scaled Retina viewport is 1728×1117 CSS px.",
    tags: "macbook pro 16 laptop macos apple desktop retina device",
  },
  {
    id: "googlebook-14",
    name: "Googlebook / Chromebook 14\"",
    category: "Device",
    widthPx: 1920,
    heightPx: 1200,
    logicalWidth: 1280,
    logicalHeight: 800,
    logicalUnit: "dp",
    scale: "1.5× (or 1× @ 1920×1200)",
    aspectRatio: "16:10",
    cssAspectRatio: "16 / 10",
    safeArea: "Top 32dp (window header), Bottom 48dp (OS shelf / taskbar)",
    notes: "WUXGA 16:10 productivity panel. Ideal for split-window web & Android laptop apps.",
    tags: "googlebook chromebook 14 laptop chromeos android desktop 16:10 device",
  },
  {
    id: "desktop-1080p",
    name: "Desktop 1080p (Full HD)",
    category: "Device",
    widthPx: 1920,
    heightPx: 1080,
    logicalWidth: 1920,
    logicalHeight: 1080,
    logicalUnit: "dp",
    scale: "1×",
    aspectRatio: "16:9",
    cssAspectRatio: "16 / 9",
    safeArea: "Typical browser viewport ~1920×940 px after OS taskbar and address bar",
    notes: "Most common external monitor baseline for desktop web designs.",
    tags: "desktop 1080p fhd full hd monitor web screen 16:9 device",
  },
  {
    id: "desktop-1440p",
    name: "Desktop 1440p (QHD)",
    category: "Device",
    widthPx: 2560,
    heightPx: 1440,
    logicalWidth: 2560,
    logicalHeight: 1440,
    logicalUnit: "dp",
    scale: "1× (or 1.25× @ 2048×1152)",
    aspectRatio: "16:9",
    cssAspectRatio: "16 / 9",
    safeArea: "Typical browser viewport ~2560×1300 px; center max-width 1280–1440px content",
    notes: "27\" QHD workstation monitor standard.",
    tags: "desktop 1440p qhd 2k monitor web screen 16:9 device",
  },
  {
    id: "desktop-4k",
    name: "Desktop 4K (UHD)",
    category: "Device",
    widthPx: 3840,
    heightPx: 2160,
    logicalWidth: 1920,
    logicalHeight: 1080,
    logicalUnit: "dp",
    scale: "2× HiDPI",
    aspectRatio: "16:9",
    cssAspectRatio: "16 / 9",
    safeArea: "At 200% OS scaling matches 1920×1080 logical px; export @2x bitmap assets",
    notes: "Ultra HD 27\"–32\" monitor. Crisp vector/SVG and @2x photography recommended.",
    tags: "desktop 4k uhd 2160p monitor hidpi screen 16:9 device",
  },
  {
    id: "wear-os-round",
    name: "Wear OS Round Watch (45mm)",
    category: "Device",
    widthPx: 450,
    heightPx: 450,
    logicalWidth: 225,
    logicalHeight: 225,
    logicalUnit: "dp",
    scale: "2× (320 dpi)",
    aspectRatio: "1:1",
    cssAspectRatio: "1 / 1",
    safeArea: "Circular mask: inscribed square safe box is 14.6% inset (~318×318 px / 159×159 dp)",
    notes: "Pixel Watch 3 (45mm: 456×456 px; 41mm: 408×408 px). Use curved time text at top.",
    tags: "wear os pixel watch android round smartwatch wearable 1:1 device",
  },
  {
    id: "apple-watch-46",
    name: "Apple Watch Series 10 (46mm)",
    category: "Device",
    widthPx: 416,
    heightPx: 496,
    logicalWidth: 208,
    logicalHeight: 248,
    logicalUnit: "pt",
    scale: "2× (326 ppi)",
    aspectRatio: "26:31",
    cssAspectRatio: "416 / 496",
    safeArea: "Top 28pt (status clock), curved corner radius inset 10pt",
    notes: "Apple Watch Ultra 2 is 410×502 px (205×251 pt @2x).",
    tags: "apple watch ultra series 10 smartwatch watchos wearable device",
  },

  // Social & Marketing
  {
    id: "youtube-thumbnail",
    name: "YouTube Thumbnail",
    category: "Social",
    widthPx: 1280,
    heightPx: 720,
    aspectRatio: "16:9",
    cssAspectRatio: "16 / 9",
    safeArea: "Keep bottom-right 160×56 px clear for video duration badge",
    notes: "Minimum width 640px, max file size 2 MB (PNG or JPG). Check legibility at 320×180.",
    tags: "youtube thumbnail yt video cover 1280x720 16:9 social",
  },
  {
    id: "instagram-post-portrait",
    name: "Instagram Portrait Post (4:5)",
    category: "Social",
    widthPx: 1080,
    heightPx: 1350,
    aspectRatio: "4:5",
    cssAspectRatio: "4 / 5",
    safeArea: "Keep focal content inside center 1080×1080 square for 1:1 profile previews; 60px edge margin",
    notes: "Highest vertical feed real estate for carousel and photo posts.",
    tags: "instagram ig post feed portrait carousel 1080x1350 4:5 social",
  },
  {
    id: "reel-tiktok-shorts",
    name: "Instagram Reel / TikTok / Shorts",
    category: "Social",
    widthPx: 1080,
    heightPx: 1920,
    aspectRatio: "9:16",
    cssAspectRatio: "9 / 16",
    safeArea: "Top 250px (header), Bottom 420px (caption/CTA), Right 160px (buttons). Safe box ~900×1250 px",
    notes: "Full-screen vertical 9:16 video & Stories frame.",
    tags: "instagram reel reels tiktok youtube shorts story stories vertical 1080x1920 9:16 social",
  },
  {
    id: "twitter-x-header",
    name: "X / Twitter Header Banner",
    category: "Social",
    widthPx: 1500,
    heightPx: 500,
    aspectRatio: "3:1",
    cssAspectRatio: "3 / 1",
    safeArea: "Bottom-left ~400×200 px occluded by avatar; avoid top/bottom 60px on mobile crop",
    notes: "Export high-contrast PNG or JPG under 5 MB.",
    tags: "x twitter header banner cover profile 1500x500 3:1 social",
  },
  {
    id: "linkedin-banner",
    name: "LinkedIn Personal Banner",
    category: "Social",
    widthPx: 1584,
    heightPx: 396,
    aspectRatio: "4:1",
    cssAspectRatio: "4 / 1",
    safeArea: "Bottom-left ~520×220 px covered by profile avatar on desktop; align text center-right",
    notes: "Company page cover is 1128×191 px.",
    tags: "linkedin banner header cover profile 1584x396 4:1 social",
  },
  {
    id: "open-graph-card",
    name: "Open Graph / Link Preview Card",
    category: "Social",
    widthPx: 1200,
    heightPx: 630,
    aspectRatio: "1.91:1",
    cssAspectRatio: "40 / 21",
    safeArea: "Keep logos & headlines inside center 1040×520 px for X, Slack, Discord & iMessage crops",
    notes: "Standard og:image & twitter:image (summary_large_image). Target < 300 KB.",
    tags: "open graph og image meta link preview card share seo 1200x630 social",
  },

  // App Stores
  {
    id: "google-play-feature-graphic",
    name: "Google Play Feature Graphic",
    category: "Store",
    widthPx: 1024,
    heightPx: 500,
    aspectRatio: "2.05:1",
    cssAspectRatio: "256 / 125",
    safeArea: "Keep key art & typography inside 15% horizontal & vertical inset; no text near bottom edge",
    notes: "Required Play Console store listing banner (PNG or 24-bit JPG, no alpha).",
    tags: "google play store feature graphic banner android listing 1024x500 store",
  },
  {
    id: "google-play-icon",
    name: "Google Play Store App Icon",
    category: "Store",
    widthPx: 512,
    heightPx: 512,
    aspectRatio: "1:1",
    cssAspectRatio: "1 / 1",
    safeArea: "Play applies ~20% corner radius & drop shadow automatically; keep glyph inside center 340×340 px (66%)",
    notes: "32-bit PNG, max 1024 KB, full-bleed square (do not pre-round corners).",
    tags: "google play store app icon launcher android 512x512 1:1 store",
  },
  {
    id: "app-store-6-9",
    name: "App Store 6.9\" iPhone Screenshot",
    category: "Store",
    widthPx: 1320,
    heightPx: 2868,
    logicalWidth: 440,
    logicalHeight: 956,
    logicalUnit: "pt",
    scale: "3×",
    aspectRatio: "19.5:9",
    cssAspectRatio: "440 / 956",
    safeArea: "Top 186px (Dynamic Island), Bottom 102px (Home Indicator)",
    notes: "Required flagship iPhone screenshot size in App Store Connect (sRGB PNG/JPG, no alpha).",
    tags: "app store apple ios iphone 6.9 screenshot 1320x2868 store",
  },
];

function buildFrameMarkdown(f: FrameSpec): string {
  const cssDims = `width: ${f.widthPx}px; height: ${f.heightPx}px;`;
  const cssRatio = `aspect-ratio: ${f.cssAspectRatio};`;

  const lines: string[] = [
    `# ${f.name}`,
    `_${f.category} Frame Specification_`,
    "",
    "| Specification | Value |",
    "| --- | --- |",
    `| **Pixels** | \`${f.widthPx} × ${f.heightPx} px\` |`,
  ];

  if (f.logicalWidth && f.logicalHeight && f.logicalUnit) {
    lines.push(
      `| **Logical (${f.logicalUnit})** | \`${f.logicalWidth} × ${f.logicalHeight} ${f.logicalUnit}\`${f.scale ? ` (${f.scale})` : ""} |`
    );
  }

  lines.push(
    `| **Aspect Ratio** | \`${f.aspectRatio}\` (${(f.widthPx / f.heightPx).toFixed(3)}:1) |`,
    `| **CSS Dimensions** | \`${cssDims}\` |`,
    `| **CSS Ratio** | \`${cssRatio}\` |`,
    "",
    "### Safe Area & Crop Guidelines",
    f.safeArea,
    "",
    "### Notes",
    f.notes
  );

  return lines.join("\n");
}

function frameToListItem(f: FrameSpec): ListItem {
  const compact = `${f.widthPx}x${f.heightPx}`;
  const cssDims = `width: ${f.widthPx}px; height: ${f.heightPx}px;`;
  const cssRatio = `aspect-ratio: ${f.cssAspectRatio};`;
  const logicalStr =
    f.logicalWidth && f.logicalHeight && f.logicalUnit
      ? `${f.logicalWidth}×${f.logicalHeight} ${f.logicalUnit}`
      : null;

  const actions: Action[] = [
    {
      title: `Copy Dimensions (${compact})`,
      shortcut: "Enter",
      onAction: { type: "copy", text: compact },
    },
    {
      title: `Copy CSS (${cssDims})`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: cssDims },
    },
    {
      title: `Copy Aspect Ratio (${cssRatio})`,
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: cssRatio },
    },
  ];

  if (logicalStr) {
    actions.push({
      title: `Copy Logical (${logicalStr})`,
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: logicalStr },
    });
  } else {
    actions.push({
      title: `Copy Ratio Label (${f.aspectRatio})`,
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: f.aspectRatio },
    });
  }

  const subtitleParts = [
    `${f.widthPx} × ${f.heightPx} px`,
    logicalStr ? `${logicalStr}` : null,
    f.aspectRatio,
    f.safeArea,
  ].filter(Boolean);

  return {
    id: `frame-${f.id}`,
    title: `${f.name}  —  ${f.widthPx} × ${f.heightPx}`,
    subtitle: subtitleParts.join("  •  "),
    accessories: [f.category, f.aspectRatio],
    detailMarkdown: buildFrameMarkdown(f),
    actions,
  };
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim().toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);

  const filtered = FRAME_SPECS.filter((f) => {
    if (terms.length === 0) return true;
    const hay = [
      f.name,
      f.category,
      `${f.widthPx}x${f.heightPx}`,
      `${f.widthPx}`,
      `${f.heightPx}`,
      f.logicalWidth ? `${f.logicalWidth}x${f.logicalHeight}` : "",
      f.aspectRatio,
      f.safeArea,
      f.notes,
      f.tags,
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((t) => hay.includes(t));
  });

  const items: ListItem[] = filtered.map(frameToListItem);

  if (items.length === 0) {
    items.push({
      id: "frames-empty",
      title: `No frame presets matching "${ctx.query}"`,
      subtitle: "Try: pixel, iphone, ipad, macbook, 4k, youtube, reel, og, play store, or 1080",
      accessories: ["Search"],
      actions: [
        {
          title: "Copy 1920x1080",
          shortcut: "Enter",
          onAction: { type: "copy", text: "1920x1080" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Search devices, social, or store sizes (e.g. pixel, reel, youtube, play, 4k)...",
    items,
  };
}
