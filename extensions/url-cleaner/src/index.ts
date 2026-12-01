import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface RemovedParam {
  key: string;
  value: string;
}

interface CleanResult {
  originalUrl: string;
  cleanUrl: string;
  openableUrl: string;
  domain: string;
  removed: RemovedParam[];
  keptCount: number;
  charsSaved: number;
}

const TRACKING_EXACT_KEYS = new Set<string>([
  "fbclid",
  "gclid",
  "si",
  "igshid",
  "mc_cid",
  "mc_eid",
  "ref",
  "ref_src",
  "spm",
  "yclid",
  "_hsenc",
  "_hsmi",
  "mkt_tok",
  "feature",
  "dclid",
  "msclkid",
  "ttclid",
  "ref_url",
]);

function isTrackingKey(rawKey: string): boolean {
  let decoded = rawKey;
  try {
    decoded = decodeURIComponent(rawKey);
  } catch {
    decoded = rawKey;
  }
  const lower = decoded.trim().toLowerCase();
  if (lower.startsWith("utm_")) return true;
  return TRACKING_EXACT_KEYS.has(lower);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function looksLikeUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) return true;
  return /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/[^\s]*)?(\?[^\s]*)?(#[^\s]*)?$/.test(
    trimmed
  );
}

function extractDomain(url: string): string {
  const match = url.match(/^(?:https?:\/\/)?([^/?#]+)/i);
  if (!match) return url;
  return match[1].replace(/^www\./i, "");
}

function cleanUrlString(input: string): CleanResult {
  const trimmed = input.trim();
  const hasScheme = /^https?:\/\//i.test(trimmed);
  const originalUrl = trimmed;

  // Pure ES2020 URL decomposition: base + ?query + #hash
  let work = trimmed;
  let hash = "";
  const hashIdx = work.indexOf("#");
  if (hashIdx !== -1) {
    hash = work.slice(hashIdx);
    work = work.slice(0, hashIdx);
  }

  let base = work;
  let queryStr = "";
  const queryIdx = work.indexOf("?");
  if (queryIdx !== -1) {
    base = work.slice(0, queryIdx);
    queryStr = work.slice(queryIdx + 1);
  }

  const keptPairs: string[] = [];
  const removed: RemovedParam[] = [];

  if (queryStr.length > 0) {
    const parts = queryStr.split("&");
    for (const part of parts) {
      if (part === "") continue;
      const eqIdx = part.indexOf("=");
      const rawKey = eqIdx === -1 ? part : part.slice(0, eqIdx);
      const rawVal = eqIdx === -1 ? "" : part.slice(eqIdx + 1);

      if (isTrackingKey(rawKey)) {
        removed.push({
          key: safeDecode(rawKey),
          value: safeDecode(rawVal),
        });
      } else {
        keptPairs.push(part);
      }
    }
  }

  const rebuiltQuery = keptPairs.length > 0 ? `?${keptPairs.join("&")}` : "";
  const cleanUrl = `${base}${rebuiltQuery}${hash}`;
  const openableUrl = hasScheme ? cleanUrl : `https://${cleanUrl}`;
  const charsSaved = Math.max(0, originalUrl.length - cleanUrl.length);

  return {
    originalUrl,
    cleanUrl,
    openableUrl,
    domain: extractDomain(cleanUrl),
    removed,
    keptCount: keptPairs.length,
    charsSaved,
  };
}

function escapePipe(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function buildDiffMarkdown(result: CleanResult, sourceLabel: string): string {
  const lines: string[] = [
    result.removed.length > 0
      ? `# Cleaned URL (−${result.removed.length} ${
          result.removed.length === 1 ? "tracker" : "trackers"
        })`
      : "# URL Already Clean",
    "",
    `> Source: **${sourceLabel}** · Saved **${result.charsSaved}** chars · Kept **${result.keptCount}** query ${
      result.keptCount === 1 ? "param" : "params"
    }`,
    "",
    "### Before",
    "```text",
    result.originalUrl,
    "```",
    "",
    "### After",
    "```text",
    result.cleanUrl,
    "```",
  ];

  if (result.removed.length > 0) {
    lines.push(
      "",
      `### Removed Parameters (${result.removed.length})`,
      "",
      "| Parameter | Stripped Value |",
      "| :--- | :--- |",
      ...result.removed.map(
        (r) =>
          `| \`${escapePipe(r.key)}\` | ${
            r.value ? `\`${escapePipe(r.value.slice(0, 64))}\`` : "_(empty)_"
          } |`
      )
    );
  } else {
    lines.push(
      "",
      "No known tracking parameters (`utm_*`, `fbclid`, `gclid`, `si`, `igshid`, `ref`, etc.) were found."
    );
  }

  return lines.join("\n");
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const typed = context.query.trim();
  let candidate = typed;
  let sourceLabel = "Typed Query";

  if (!candidate) {
    try {
      const clip = (await host.clipboard.readText()).trim();
      if (clip) {
        candidate = clip;
        sourceLabel = "Clipboard";
      }
    } catch {
      candidate = "";
    }
  }

  if (!candidate || !looksLikeUrl(candidate)) {
    const items: ListItem[] = [
      {
        id: "clean-empty",
        title: candidate
          ? "No valid URL detected in input or clipboard"
          : "Paste or type a URL to strip tracking parameters",
        subtitle:
          "Removes utm_*, fbclid, gclid, si, igshid, mc_cid, ref, spm, yclid, _hsenc, mkt_tok, feature...",
        accessories: ["Waiting"],
        detailMarkdown: [
          "# URL Cleaner",
          "",
          "Copy any noisy link to your clipboard and run `clean`, or type/paste a URL directly after `clean `.",
          "",
          "### Stripped Parameters",
          "- **Analytics:** `utm_*` (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, …)",
          "- **Ad Click IDs:** `fbclid`, `gclid`, `yclid`, `dclid`, `msclkid`, `ttclid`",
          "- **Social & Sharing:** `si`, `igshid`, `ref`, `ref_src`, `ref_url`, `feature`, `spm`",
          "- **Email & CRM:** `mc_cid`, `mc_eid`, `_hsenc`, `_hsmi`, `mkt_tok`",
        ].join("\n"),
        actions: [],
      },
    ];
    return {
      type: "list",
      placeholder: "Paste a URL or press Enter with a URL in your clipboard...",
      items,
    };
  }

  const result = cleanUrlString(candidate);
  const diffMarkdown = buildDiffMarkdown(result, sourceLabel);
  const badge =
    result.removed.length > 0
      ? `-${result.removed.length} ${
          result.removed.length === 1 ? "param" : "params"
        }`
      : "Already Clean";

  const items: ListItem[] = [
    {
      id: "clean-copy",
      title:
        result.removed.length > 0
          ? `Copy Clean URL (${result.domain})`
          : `Copy URL — Already Clean (${result.domain})`,
      subtitle: result.cleanUrl,
      accessories: [badge, "Copy ↵"],
      detailMarkdown: diffMarkdown,
      actions: [
        {
          title: "Copy Clean URL",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: result.cleanUrl,
          },
        },
        {
          title: "Open Clean URL",
          shortcut: "Ctrl+O",
          onAction: {
            type: "openUrl",
            url: result.openableUrl,
          },
        },
        {
          title: "Copy Markdown Link",
          shortcut: "Ctrl+M",
          onAction: {
            type: "copy",
            text: `[${result.domain}](${result.openableUrl})`,
          },
        },
      ],
    },
    {
      id: "clean-open",
      title: `Open Clean URL in Browser`,
      subtitle: result.openableUrl,
      accessories: [result.domain, "Open ↵"],
      detailMarkdown: diffMarkdown,
      actions: [
        {
          title: "Open Clean URL",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: result.openableUrl,
          },
        },
        {
          title: "Copy Clean URL",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: result.cleanUrl,
          },
        },
      ],
    },
  ];

  return {
    type: "list",
    placeholder: "Paste or type a URL to clean tracking parameters...",
    items,
  };
}
