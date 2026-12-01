import type {
  HostRecentFile,
  ListItem,
  PluginContext,
  ViewResult,
} from "@gbook-launcher/api";

const ACTION_PICK_IMAGE_COLOR = "com.droid.gbooklauncher.ACTION_PICK_IMAGE_COLOR";

const SUPPORTED_IMAGE_EXTS = new Set([
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "svg",
  "avif",
  "heic",
]);

interface OptimizationAdvice {
  status: "Optimize" | "Tip" | "Web-Ready" | "Vector";
  headline: string;
  tips: string[];
  flagKeywords: string[];
}

function extractExtensionLower(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx <= 0 || idx === name.length - 1) return "";
  return name.slice(idx + 1).toLowerCase();
}

function isSupportedImage(file: HostRecentFile): boolean {
  const ext = extractExtensionLower(file.name);
  if (SUPPORTED_IMAGE_EXTS.has(ext)) return true;
  const mime = (file.mimeType || "").toLowerCase();
  return (
    mime === "image/png" ||
    mime === "image/jpeg" ||
    mime === "image/webp" ||
    mime === "image/gif" ||
    mime === "image/svg+xml" ||
    mime === "image/avif" ||
    mime === "image/heic"
  );
}

function resolveFormatBadge(file: HostRecentFile): string {
  const ext = extractExtensionLower(file.name);
  if (ext === "jpeg") return "JPG";
  if (ext) return ext.toUpperCase();
  const mime = (file.mimeType || "").toLowerCase();
  if (mime.includes("svg")) return "SVG";
  if (mime.includes("png")) return "PNG";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "JPG";
  if (mime.includes("webp")) return "WEBP";
  if (mime.includes("avif")) return "AVIF";
  if (mime.includes("gif")) return "GIF";
  if (mime.includes("heic")) return "HEIC";
  return "IMG";
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

function formatRelativeAge(timestampMs: number): string {
  if (!timestampMs || timestampMs <= 0) return "Unknown date";
  const diffMs = Date.now() - timestampMs;
  if (diffMs < 0) return "Just now";
  const secs = Math.floor(diffMs / 1000);
  if (secs < 60) return "Just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

function formatAbsoluteDate(timestampMs: number): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const mins = String(date.getMinutes()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day} ${hours}:${mins}`;
}

function extractRelativeLocation(file: HostRecentFile): string {
  const rel = (file.relativePath || "").replace(/\/+$/, "").trim();
  if (rel) return rel;
  const slashIdx = file.path.lastIndexOf("/");
  if (slashIdx > 0) {
    const parent = file.path.slice(0, slashIdx);
    const segments = parent.split("/").filter(Boolean);
    return segments.slice(-2).join("/") || parent;
  }
  return "Storage";
}

function analyzeOptimization(file: HostRecentFile): OptimizationAdvice {
  const ext = extractExtensionLower(file.name);
  const bytes = Number.isFinite(file.sizeBytes) ? file.sizeBytes : 0;
  const kb = bytes / 1024;
  const mb = kb / 1024;

  if (ext === "png") {
    if (mb >= 1.0) {
      return {
        status: "Optimize",
        headline: `Heavy PNG (${formatBytes(bytes)}) — convert to WebP or AVIF for 60–80% smaller payloads`,
        tips: [
          "PNGs over 1 MB slow down web LCP and bloat Android APKs.",
          "Convert screenshots or photos to **WebP** (`cwebp -q 82`) or **AVIF**.",
          "If lossless PNG is required for UI art, run `oxipng` or `pngquant` to cut size by ~50%.",
        ],
        flagKeywords: ["heavy", "large", "optimize", "warn", "webp", "compress"],
      };
    }
    if (kb >= 400) {
      return {
        status: "Tip",
        headline: `Mid-size PNG (${formatBytes(bytes)}) — lossless WebP or pngquant can trim 35–60%`,
        tips: [
          "Consider exporting as **WebP** for web/Android (supports full alpha transparency).",
          "Strip EXIF/color-profile metadata before shipping.",
        ],
        flagKeywords: ["tip", "optimize", "webp", "compress"],
      };
    }
    return {
      status: "Web-Ready",
      headline: "Compact PNG with crisp transparency — ready for UI icons and badges",
      tips: [
        "File size is lightweight for UI assets.",
        "For high-DPI screens, consider SVG if this graphic is purely geometric.",
      ],
      flagKeywords: ["optimal", "compact", "ready"],
    };
  }

  if (ext === "jpg" || ext === "jpeg") {
    if (mb >= 0.8) {
      return {
        status: "Optimize",
        headline: `Heavy JPEG (${formatBytes(bytes)}) — resize to 2× display width & export as WebP/AVIF`,
        tips: [
          "Re-encoding at 80–85% quality or converting to **WebP/AVIF** typically saves 30–55%.",
          "Use responsive `srcset` widths (`640w`, `1280w`, `1920w`) so mobile users avoid downloading desktop originals.",
        ],
        flagKeywords: ["heavy", "large", "optimize", "warn", "webp", "compress"],
      };
    }
    return {
      status: "Web-Ready",
      headline: "Well-sized JPEG photo — WebP/AVIF can still shave ~25% for web delivery",
      tips: [
        "Size is reasonable for photographic content.",
        "Add explicit `width`, `height`, and `loading=\"lazy\"` in HTML to prevent CLS.",
      ],
      flagKeywords: ["optimal", "ready"],
    };
  }

  if (ext === "gif") {
    if (kb >= 500) {
      return {
        status: "Optimize",
        headline: `Heavy GIF (${formatBytes(bytes)}) — convert to animated WebP or MP4/WebM (~85% smaller)`,
        tips: [
          "GIF is limited to 256 colors and poor inter-frame compression.",
          "Replace with looping muted `<video>` (MP4/WebM) or animated **WebP**.",
        ],
        flagKeywords: ["heavy", "large", "optimize", "warn", "video", "animated"],
      };
    }
    return {
      status: "Tip",
      headline: "Small GIF — animated WebP offers smoother gradients and alpha transparency",
      tips: [
        "File size is compact, though animated WebP gives better color fidelity.",
      ],
      flagKeywords: ["tip", "animated"],
    };
  }

  if (ext === "heic") {
    return {
      status: "Optimize",
      headline: "HEIC photo — convert to WebP, AVIF, or JPEG before publishing to the web",
      tips: [
        "HEIC has limited browser support outside Safari.",
        "Export to **WebP** or **AVIF** for universal web + Android compatibility.",
      ],
      flagKeywords: ["optimize", "warn", "convert", "heic", "apple"],
    };
  }

  if (ext === "svg") {
    if (kb >= 100) {
      return {
        status: "Optimize",
        headline: `Large SVG (${formatBytes(bytes)}) — run SVGO to strip editor metadata & simplify paths`,
        tips: [
          "SVGs above 100 KB often contain embedded rasters or unsimplified Figma/Illustrator paths.",
          "Run **SVGO** or convert complex photographic artwork to WebP.",
        ],
        flagKeywords: ["heavy", "large", "optimize", "vector", "svgo"],
      };
    }
    return {
      status: "Vector",
      headline: "Resolution-independent SVG vector — sharp at every DPI",
      tips: [
        "Keep paths optimized with SVGO and set an explicit `viewBox`.",
        "Convert to Android VectorDrawable (XML) for crisp Jetpack Compose icons.",
      ],
      flagKeywords: ["vector", "optimal", "ready", "svg"],
    };
  }

  if (ext === "webp" || ext === "avif") {
    if (mb >= 1.5) {
      return {
        status: "Tip",
        headline: `Modern ${ext.toUpperCase()} format, but ${formatBytes(bytes)} is still large — check pixel dimensions`,
        tips: [
          "Downscale source resolution to match maximum rendered container size (2× max).",
        ],
        flagKeywords: ["heavy", "large", "tip", "modern"],
      };
    }
    return {
      status: "Web-Ready",
      headline: `Modern ${ext.toUpperCase()} format — optimal compression for web & Android`,
      tips: [
        "Great format choice! Pair with `loading=\"lazy\"` and `decoding=\"async\"` for fast page loads.",
      ],
      flagKeywords: ["optimal", "modern", "ready", "webp", "avif"],
    };
  }

  return {
    status: "Web-Ready",
    headline: "Image asset ready for inspection",
    tips: ["Use Ctrl+P to sample exact pixel colors in Palette's Eyedropper."],
    flagKeywords: ["ready"],
  };
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildAltText(fileName: string): string {
  const dotIdx = fileName.lastIndexOf(".");
  const base = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
  const cleaned = base
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Image";
  return cleaned[0].toUpperCase() + cleaned.slice(1);
}

function buildHtmlImgSnippet(file: HostRecentFile): string {
  const rel = (file.relativePath || "").replace(/^\/+|\/+$/g, "").trim();
  const src = rel ? `${rel}/${file.name}` : file.name;
  const alt = buildAltText(file.name);
  return `<img src="${escapeHtmlAttr(src)}" alt="${escapeHtmlAttr(alt)}" loading="lazy" />`;
}

function buildImageMarkdown(file: HostRecentFile, advice: OptimizationAdvice): string {
  const format = resolveFormatBadge(file);
  const location = extractRelativeLocation(file);
  const htmlSnippet = buildHtmlImgSnippet(file);

  const lines = [
    `# ${file.name}`,
    `_${advice.status} · ${advice.headline}_`,
    "",
    "| Property | Value |",
    "| :--- | :--- |",
    `| **Format** | \`${format}\` (\`${file.mimeType || "image/*"}\`) |`,
    `| **File Size** | **${formatBytes(file.sizeBytes)}** |`,
    `| **Relative Path** | \`${location}\` |`,
    `| **Age** | ${formatRelativeAge(file.lastModifiedMs)} (${formatAbsoluteDate(file.lastModifiedMs)}) |`,
    `| **Full Path** | \`${file.path}\` |`,
    "",
    "### Optimization Tips",
    ...advice.tips.map((tip) => `- ${tip}`),
    "",
    "### HTML Embed Snippet",
    "```html",
    htmlSnippet,
    "```",
    "",
    "---",
    "- **Enter**: Open image in default viewer",
    "- **Ctrl+P**: Pick colors in Palette's Eyedropper",
    "- **Ctrl+C**: Copy `<img>` HTML snippet",
    "- **Ctrl+F**: Copy full file path",
  ];

  return lines.join("\n");
}

async function buildListView(query: string): Promise<ViewResult> {
  let recentFiles: HostRecentFile[] = [];
  try {
    recentFiles = await host.system.getRecentFiles(50);
  } catch {
    return {
      type: "list",
      placeholder: "Filter recent images by name, format (png, webp, svg), folder, or 'heavy'...",
      items: [
        {
          id: "img-permission-error",
          title: "Unable to read recent images",
          subtitle: "Ensure local storage access permission is granted for Palette",
          accessories: ["Permission"],
          detailMarkdown: [
            "# Storage Access Needed",
            "",
            "Could not query recent images from Downloads, Screenshots, and Pictures.",
            "",
            "Check Android file access permissions in System Settings and try again.",
          ].join("\n"),
          actions: [],
        },
      ],
    };
  }

  const images = recentFiles.filter(isSupportedImage);
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const enriched = images.map((file) => ({
    file,
    format: resolveFormatBadge(file),
    location: extractRelativeLocation(file),
    advice: analyzeOptimization(file),
  }));

  const matching =
    tokens.length === 0
      ? enriched
      : enriched.filter(({ file, format, location, advice }) => {
          const ext = extractExtensionLower(file.name);
          const hay = [
            file.name,
            ext,
            `.${ext}`,
            format,
            location,
            file.path,
            file.mimeType,
            advice.status,
            advice.headline,
            advice.flagKeywords.join(" "),
          ]
            .join(" ")
            .toLowerCase();
          return tokens.every((t) => hay.includes(t));
        });

  const items: ListItem[] = matching.map(({ file, format, location, advice }, idx) => {
    const sizeLabel = formatBytes(file.sizeBytes);
    const ageLabel = formatRelativeAge(file.lastModifiedMs);
    const htmlSnippet = buildHtmlImgSnippet(file);
    const openPayload = JSON.stringify({
      p: file.path,
      m: file.mimeType || undefined,
      n: file.name,
    });

    const accessories: string[] = [format, sizeLabel];
    if (advice.status === "Optimize") {
      accessories.push("Optimize");
    }

    return {
      id: `img-${idx}-${file.name}`,
      title: file.name,
      subtitle: `${location} · ${ageLabel} · ${advice.headline}`,
      accessories,
      detailMarkdown: buildImageMarkdown(file, advice),
      actions: [
        {
          title: `Open ${file.name}`,
          shortcut: "Enter",
          onAction: {
            type: "callback",
            handlerId: `open:${openPayload}`,
          },
        },
        {
          title: "Pick Colors in Eyedropper",
          shortcut: "Ctrl+P",
          onAction: {
            type: "intent",
            action: ACTION_PICK_IMAGE_COLOR,
          },
        },
        {
          title: "Copy <img> HTML Snippet",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: htmlSnippet,
          },
        },
        {
          title: "Copy File Path",
          shortcut: "Ctrl+F",
          onAction: {
            type: "copy",
            text: file.path,
          },
        },
      ],
    };
  });

  if (items.length === 0) {
    items.push({
      id: "img-empty",
      title:
        images.length === 0
          ? "No recent images found"
          : `No recent images matching "${query.trim()}"`,
      subtitle:
        images.length === 0
          ? "PNG, JPG, WebP, GIF, SVG, AVIF, and HEIC files from Downloads, Screenshots & Pictures appear here"
          : `Scanned ${images.length} images out of ${recentFiles.length} recent files`,
      accessories: ["Empty"],
      detailMarkdown: [
        "# Image & Export Inspector",
        "",
        images.length === 0
          ? "No supported image files (`png`, `jpg`, `jpeg`, `webp`, `gif`, `svg`, `avif`, `heic`) were found in your 50 most recent local files."
          : `No images matched \`${query.trim()}\`. Try filtering by format (\`png\`, \`webp\`, \`svg\`, \`jpg\`), folder (\`screenshots\`, \`downloads\`), or flag (\`heavy\`, \`optimize\`).`,
      ].join("\n"),
      actions: [
        {
          title: "Pick Color from Any Image (Eyedropper)",
          shortcut: "Ctrl+P",
          onAction: {
            type: "intent",
            action: ACTION_PICK_IMAGE_COLOR,
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Filter recent images (png, webp, svg, screenshots, heavy, optimize)...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  return buildListView(context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  if (handlerId.startsWith("open:")) {
    try {
      const payload = JSON.parse(handlerId.slice(5)) as {
        p?: string;
        m?: string;
        n?: string;
      };
      if (!payload.p) {
        host.toast("Missing image path", "failure");
        return buildListView(context.query);
      }
      await host.system.openLocalFile(payload.p, payload.m);
      host.toast(`Opening ${payload.n ?? "image"}`, "success");
    } catch {
      host.toast("Could not open image file", "failure");
    }
  }
  return buildListView(context.query);
}
