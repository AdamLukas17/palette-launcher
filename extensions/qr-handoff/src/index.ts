import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface PayloadInfo {
  kind: "URL" | "Wi-Fi" | "Email" | "Phone" | "Text";
  isUrl: boolean;
  normalizedUrl?: string;
}

function classifyPayload(text: string): PayloadInfo {
  const trimmed = text.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return { kind: "URL", isUrl: true, normalizedUrl: trimmed };
  }
  if (/^WIFI:/i.test(trimmed)) {
    return { kind: "Wi-Fi", isUrl: false };
  }
  if (/^mailto:|^[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) {
    return { kind: "Email", isUrl: false };
  }
  if (/^tel:|^\+?[\d\s\-()]{7,20}$/.test(trimmed)) {
    return { kind: "Phone", isUrl: false };
  }
  return { kind: "Text", isUrl: false };
}

function truncateTitle(text: string, max = 56): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  return singleLine.length > max ? `${singleLine.slice(0, max)}…` : singleLine;
}

/**
 * Pure-JS on-device visual QR-style matrix preview (100% local — never sends
 * private URLs, notes, or Wi-Fi credentials to any third-party QR server).
 */
function renderLocalVisualMatrix(payload: string): string {
  const size = 15;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );

  // Draw standard 3 corner finder patterns (5x5)
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        grid[r0 + r][c0 + c] = border || center;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);

  // Deterministic hash-seeded data modules for local visual fingerprint
  let h1 = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h1 ^= payload.charCodeAt(i);
    h1 = Math.imul(h1, 16777619);
  }
  let state = h1 >>> 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 6 && c < 6) ||
        (r < 6 && c >= size - 6) ||
        (r >= size - 6 && c < 6);
      if (inFinder) continue;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      grid[r][c] = ((state >>> 24) & 1) === 1;
    }
  }

  // Pack two vertical rows per Unicode half-block line for crisp compact rendering
  const lines: string[] = [];
  for (let r = 0; r < size; r += 2) {
    let row = "";
    for (let c = 0; c < size; c++) {
      const top = grid[r][c];
      const bot = r + 1 < size ? grid[r + 1][c] : false;
      if (top && bot) row += "█";
      else if (top) row += "▀";
      else if (bot) row += "▄";
      else row += " ";
    }
    lines.push(row);
  }
  return lines.join("\n");
}

function buildHandoffMarkdown(
  payload: string,
  info: PayloadInfo,
  sourceLabel: string
): string {
  const safeDisplay =
    info.kind === "Wi-Fi"
      ? payload.replace(/(P:)([^;]*)/i, "$1••••••")
      : payload;
  const matrix = renderLocalVisualMatrix(payload);
  return [
    `# Local Device Handoff (${info.kind})`,
    "",
    `- **Source:** ${sourceLabel}`,
    `- **Privacy:** 100% On-Device (zero third-party servers)`,
    `- **Length:** ${payload.length} characters`,
    "",
    "```",
    matrix,
    "```",
    "",
    "## Payload",
    "```",
    safeDisplay.slice(0, 600),
    "```",
    "",
    "Press **Enter** to hand off via Android **Quick Share / Nearby Share**.",
  ].join("\n");
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const typed = context.query.trim();
  let payload = typed;
  let sourceLabel: "Typed Input" | "Clipboard" = "Typed Input";

  if (!payload) {
    try {
      const clip = (await host.clipboard.readText()).trim();
      if (clip.length > 0) {
        payload = clip;
        sourceLabel = "Clipboard";
      }
    } catch {
      payload = "";
    }
  }

  if (!payload) {
    return {
      type: "list",
      placeholder: "Type a URL or message to share locally, or copy first...",
      items: [
        {
          id: "qr-empty",
          title: "Ready for Private Device Handoff",
          subtitle: "Type a URL or note after `qr ` to share via Nearby / Quick Share",
          accessories: ["On-Device"],
          detailMarkdown: [
            "# Private Device Handoff",
            "",
            "Send links, notes, or Wi-Fi configs directly to your phone using Android's native **Quick Share / Share Sheet** — zero third-party QR servers.",
            "",
            "## Examples",
            "- `qr https://developer.android.com`",
            "- `qr Meet at 3pm in room 4B`",
            "- `qr WIFI:T:WPA;S:StudioWiFi;P:password;;`",
          ].join("\n"),
          actions: [
            {
              title: "Copy Wi-Fi Config Template",
              shortcut: "↵",
              onAction: {
                type: "copy",
                text: "WIFI:T:WPA;S:NetworkName;P:Password;;",
              },
            },
          ],
        },
      ],
    };
  }

  const info = classifyPayload(payload);
  const detailMd = buildHandoffMarkdown(payload, info, sourceLabel);

  const items: ListItem[] = [
    {
      id: "qr-share-nearby",
      title: `Share to Phone / Nearby: ${truncateTitle(payload, 44)}`,
      subtitle: `${sourceLabel} · Native Android Quick Share (100% private)`,
      accessories: [info.kind, "On-Device"],
      detailMarkdown: detailMd,
      actions: [
        {
          title: "Share via Quick Share / Share Sheet",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.intent.action.SEND",
            mimeType: "text/plain",
            extras: {
              "android.intent.extra.TEXT": payload,
              "android.intent.extra.SUBJECT": `Palette Handoff (${info.kind})`,
            },
          },
        },
        {
          title: "Copy Payload",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: payload,
          },
        },
      ],
    },
    {
      id: "qr-copy",
      title: "Copy Payload to Clipboard",
      subtitle: `${payload.length} chars · ${info.kind}`,
      accessories: ["Copy"],
      detailMarkdown: detailMd,
      actions: [
        {
          title: "Copy Payload",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: payload,
          },
        },
      ],
    },
  ];

  if (info.isUrl && info.normalizedUrl) {
    items.push({
      id: "qr-open-url",
      title: "Open URL in Browser",
      subtitle: info.normalizedUrl,
      accessories: ["URL"],
      detailMarkdown: detailMd,
      actions: [
        {
          title: "Open URL",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: info.normalizedUrl,
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Type URL or text to hand off privately...",
    items,
  };
}
