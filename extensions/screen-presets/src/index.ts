import type { HostDeviceInfo, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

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

function densityBucket(dpi: number): string {
  if (dpi <= 120) return "ldpi";
  if (dpi <= 160) return "mdpi";
  if (dpi <= 240) return "hdpi";
  if (dpi <= 320) return "xhdpi";
  if (dpi <= 480) return "xxhdpi";
  return "xxxhdpi";
}

function formatDisplayBlock(info: HostDeviceInfo | null): {
  summaryLine: string;
  markdownLines: string[];
  badge: string;
} {
  if (!info || !info.screenWidth || !info.screenHeight) {
    return {
      summaryLine: "Display metrics unavailable",
      badge: "Display",
      markdownLines: ["- _Live display metrics are currently unavailable._"],
    };
  }

  const w = info.screenWidth;
  const h = info.screenHeight;
  const dpi = info.densityDpi || 160;
  const scale = dpi / 160;
  const dpW = Math.round(w / scale);
  const dpH = Math.round(h / scale);
  const divisor = gcd(w, h);
  const ratioW = Math.round(w / divisor);
  const ratioH = Math.round(h / divisor);
  const ratioLabel = ratioW <= 32 && ratioH <= 32 ? `${ratioW}:${ratioH}` : `${(w / h).toFixed(2)}:1`;
  const orientation = w >= h ? "Landscape" : "Portrait";
  const bucket = densityBucket(dpi);

  return {
    summaryLine: `${w} × ${h} px · ${dpi} dpi (${bucket}) · ${dpW} × ${dpH} dp · ${orientation}`,
    badge: `${w}×${h}`,
    markdownLines: [
      `- **Resolution:** \`${w} × ${h} px\` (${ratioLabel}, ${orientation})`,
      `- **Logical Viewport:** \`${dpW} × ${dpH} dp\``,
      `- **Pixel Density:** \`${dpi} dpi\` (${scale.toFixed(2)}x · \`${bucket}\`)`,
      `- **Device:** ${info.deviceModel} (Android ${info.androidVersion})`,
    ],
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  let info: HostDeviceInfo | null = null;
  try {
    info = await host.system.getDeviceInfo();
  } catch {
    info = null;
  }

  const display = formatDisplayBlock(info);
  const query = context.query.trim().toLowerCase();

  const presets: (ListItem & { keywords: string })[] = [
    {
      id: "preset-display-brightness",
      keywords: "display brightness adaptive screen resolution refresh rate",
      title: "Display & Brightness",
      subtitle: "Adjust brightness slider, adaptive brightness, and refresh rate",
      accessories: ["Brightness", "↵"],
      detailMarkdown: [
        "# Display & Brightness",
        "",
        "Opens Android **Display Settings** (`android.settings.DISPLAY_SETTINGS`).",
        "",
        "### Live Display Info",
        "",
        ...display.markdownLines,
      ].join("\n"),
      actions: [
        {
          title: "Open Display & Brightness",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.DISPLAY_SETTINGS",
          },
        },
        {
          title: "Open Night Light",
          shortcut: "Ctrl+N",
          onAction: {
            type: "intent",
            action: "android.settings.NIGHT_DISPLAY_SETTINGS",
          },
        },
      ],
    },
    {
      id: "preset-night-light",
      keywords: "night light reading comfort blue filter warm eyes evening",
      title: "Night Light / Reading Comfort",
      subtitle: "Warm screen color temperature to reduce eye strain at night",
      accessories: ["Comfort"],
      detailMarkdown: [
        "# Night Light & Reading Comfort",
        "",
        "Opens `android.settings.NIGHT_DISPLAY_SETTINGS` to toggle Night Light, adjust warmth intensity, or schedule sunset-to-sunrise filtering.",
        "",
        "### Live Display Info",
        "",
        ...display.markdownLines,
      ].join("\n"),
      actions: [
        {
          title: "Open Night Light Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.NIGHT_DISPLAY_SETTINGS",
          },
        },
        {
          title: "Open Display Settings",
          shortcut: "Ctrl+D",
          onAction: {
            type: "intent",
            action: "android.settings.DISPLAY_SETTINGS",
          },
        },
      ],
    },
    {
      id: "preset-cast-monitor",
      keywords: "cast external monitor wireless display mirror hdmi tv screen share",
      title: "Cast / External Monitor",
      subtitle: "Connect to a wireless display, TV, or external monitor",
      accessories: ["Cast"],
      detailMarkdown: [
        "# Cast & External Display",
        "",
        "Opens `android.settings.CAST_SETTINGS` to cast your screen or manage external monitor connections.",
        "",
        "### Current Panel",
        "",
        ...display.markdownLines,
      ].join("\n"),
      actions: [
        {
          title: "Open Cast Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.CAST_SETTINGS",
          },
        },
        {
          title: "Open Display Settings",
          shortcut: "Ctrl+D",
          onAction: {
            type: "intent",
            action: "android.settings.DISPLAY_SETTINGS",
          },
        },
      ],
    },
    {
      id: "preset-dark-accessibility",
      keywords: "dark theme accessibility high contrast color inversion font size extra dim",
      title: "Dark Theme & Accessibility",
      subtitle: "Extra dim, color correction, bold text, display zoom, and contrast",
      accessories: ["Accessibility"],
      detailMarkdown: [
        "# Dark Theme & Accessibility",
        "",
        "Opens `android.settings.ACCESSIBILITY_SETTINGS` for **Extra Dim**, **High Contrast Text**, **Color Correction**, and **Text & Display Size**.",
        "",
        "Use the secondary action to jump straight to Display Settings for the system Dark Theme toggle.",
        "",
        "### Live Display Info",
        "",
        ...display.markdownLines,
      ].join("\n"),
      actions: [
        {
          title: "Open Accessibility Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.ACCESSIBILITY_SETTINGS",
          },
        },
        {
          title: "Open Display Settings (Dark Theme)",
          shortcut: "Ctrl+D",
          onAction: {
            type: "intent",
            action: "android.settings.DISPLAY_SETTINGS",
          },
        },
      ],
    },
    {
      id: "preset-timeout-awake",
      keywords: "screen timeout sleep keep awake stay awake lock screensaver dream",
      title: "Screen Timeout / Keep Awake",
      subtitle: "Change auto-sleep timeout, screen saver, or stay awake preferences",
      accessories: ["Timeout"],
      detailMarkdown: [
        "# Screen Timeout & Keep Awake",
        "",
        "- **Enter:** Opens Display Settings (`android.settings.DISPLAY_SETTINGS`) to adjust **Screen timeout** and **Screen attention**.",
        "- **Ctrl+S:** Opens Screen Saver (`android.settings.DREAM_SETTINGS`).",
        "- **Ctrl+D:** Opens Developer Options (`android.settings.APPLICATION_DEVELOPMENT_SETTINGS`) for **Stay awake while charging**.",
        "",
        "### Live Display Info",
        "",
        ...display.markdownLines,
      ].join("\n"),
      actions: [
        {
          title: "Open Screen Timeout (Display Settings)",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.DISPLAY_SETTINGS",
          },
        },
        {
          title: "Open Screen Saver Settings",
          shortcut: "Ctrl+S",
          onAction: {
            type: "intent",
            action: "android.settings.DREAM_SETTINGS",
          },
        },
        {
          title: "Open Developer Options (Stay Awake)",
          shortcut: "Ctrl+D",
          onAction: {
            type: "intent",
            action: "android.settings.APPLICATION_DEVELOPMENT_SETTINGS",
          },
        },
      ],
    },
    {
      id: "live-display-info",
      keywords: "live display info resolution dpi specs density viewport aspect ratio",
      title: `Live Display Info: ${display.badge}`,
      subtitle: display.summaryLine,
      accessories: [info ? `${info.densityDpi} dpi` : "Live"],
      detailMarkdown: [
        "# Live Display Readout",
        "",
        ...display.markdownLines,
        "",
        "---",
        "Press **Enter** to open Android Display Settings.",
      ].join("\n"),
      actions: [
        {
          title: "Open Display Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.DISPLAY_SETTINGS",
          },
        },
        {
          title: "Open Night Light",
          shortcut: "Ctrl+N",
          onAction: {
            type: "intent",
            action: "android.settings.NIGHT_DISPLAY_SETTINGS",
          },
        },
      ],
    },
  ];

  const filtered = presets
    .filter(
      (p) =>
        query.length === 0 ||
        p.title.toLowerCase().includes(query) ||
        (p.subtitle && p.subtitle.toLowerCase().includes(query)) ||
        p.keywords.includes(query)
    )
    .map(({ keywords: _kw, ...item }) => item);

  return {
    type: "list",
    placeholder: "Filter display presets (night, cast, dark, timeout, info)...",
    items: filtered.length > 0 ? filtered : presets.map(({ keywords: _kw, ...item }) => item),
  };
}
