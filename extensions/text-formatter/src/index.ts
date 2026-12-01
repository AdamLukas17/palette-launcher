import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

const MINOR_TITLE_WORDS = new Set<string>([
  "a",
  "an",
  "the",
  "and",
  "but",
  "or",
  "nor",
  "for",
  "so",
  "yet",
  "at",
  "by",
  "in",
  "of",
  "on",
  "to",
  "up",
  "via",
  "as",
  "per",
  "with",
  "from",
]);

function toTitleCase(input: string): string {
  return input
    .split("\n")
    .map((line) => {
      const words = line.split(/(\s+)/);
      const wordIndices: number[] = [];
      for (let i = 0; i < words.length; i++) {
        if (words[i].trim().length > 0) wordIndices.push(i);
      }
      const firstIdx = wordIndices[0];
      const lastIdx = wordIndices[wordIndices.length - 1];

      return words
        .map((token, idx) => {
          if (token.trim().length === 0) return token;
          const lower = token.toLowerCase();
          const stripped = lower.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, "");
          const isEdge = idx === firstIdx || idx === lastIdx;
          if (!isEdge && MINOR_TITLE_WORDS.has(stripped)) {
            return lower;
          }
          return lower.replace(
            /(^|[-/'“"(\[])([a-z])/g,
            (_, prefix: string, ch: string) => prefix + ch.toUpperCase()
          );
        })
        .join("");
    })
    .join("\n");
}

function toSentenceCase(input: string): string {
  const lower = input.toLowerCase();
  return lower.replace(
    /(^\s*|[.!?]\s+|\n\s*)([a-z])/g,
    (_, lead: string, ch: string) => lead + ch.toUpperCase()
  );
}

function cleanPdfLineBreaks(input: string): string {
  const normalized = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) return "";

  const paragraphs = normalized.split(/\n{2,}/);
  const cleanedParagraphs = paragraphs.map((para) => {
    const rawLines = para
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (rawLines.length === 0) return "";

    const outLines: string[] = [];
    for (const line of rawLines) {
      const isBullet = /^([-*•–—]|\d+[.)])\s+/.test(line);
      if (outLines.length === 0 || isBullet) {
        outLines.push(line);
      } else {
        const prev = outLines[outLines.length - 1];
        if (/[a-zA-Z]-$/.test(prev) && /^[a-z]/.test(line)) {
          outLines[outLines.length - 1] = prev.slice(0, -1) + line;
        } else {
          outLines[outLines.length - 1] = `${prev} ${line}`;
        }
      }
    }
    return outLines.join("\n");
  });

  return cleanedParagraphs
    .filter((p) => p.length > 0)
    .join("\n\n")
    .replace(/[ \t]{2,}/g, " ");
}

function trimAndCollapseWhitespace(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function sortLinesAZ(input: string): string {
  const lines = input
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);
  lines.sort((a, b) => {
    const cmp = a.toLowerCase().localeCompare(b.toLowerCase());
    return cmp !== 0 ? cmp : a.localeCompare(b);
  });
  return lines.join("\n");
}

function removeDuplicateLines(input: string): {
  result: string;
  removedCount: number;
} {
  const lines = input
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n");
  const seen = new Set<string>();
  const unique: string[] = [];
  let removedCount = 0;

  for (const line of lines) {
    if (seen.has(line)) {
      removedCount += 1;
    } else {
      seen.add(line);
      unique.push(line);
    }
  }
  return { result: unique.join("\n"), removedCount };
}

function toMarkdownBulletList(input: string): string {
  const lines = input
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((l) => l.replace(/^([-*•–—]|\d+[.)])\s+/, ""));
  return lines.map((l) => `- ${l}`).join("\n");
}

interface TextStats {
  words: number;
  chars: number;
  charsNoSpaces: number;
  lines: number;
  paragraphs: number;
  sentences: number;
  avgWordLen: string;
  readingTime: string;
  speakingTime: string;
}

function formatDurationMinutes(minutesFloat: number): string {
  if (minutesFloat <= 0) return "0s";
  const totalSeconds = Math.max(1, Math.round(minutesFloat * 60));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function computeStats(input: string): TextStats {
  const normalized = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const trimmed = normalized.trim();
  const wordMatches = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const words = wordMatches.length;
  const chars = normalized.length;
  const charsNoSpaces = normalized.replace(/\s/g, "").length;
  const lines = trimmed ? normalized.split("\n").length : 0;
  const paragraphs = trimmed
    ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
    : 0;
  const sentences = trimmed
    ? trimmed
        .split(/[.!?]+(?:\s+|$)/)
        .map((s) => s.trim())
        .filter(Boolean).length
    : 0;
  const totalWordChars = wordMatches.reduce(
    (acc, w) => acc + w.replace(/[^a-zA-Z0-9]/g, "").length,
    0
  );
  const avgWordLen = words > 0 ? (totalWordChars / words).toFixed(1) : "0.0";

  return {
    words,
    chars,
    charsNoSpaces,
    lines,
    paragraphs,
    sentences,
    avgWordLen,
    readingTime: formatDurationMinutes(words / 225),
    speakingTime: formatDurationMinutes(words / 130),
  };
}

function singleLinePreview(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > 76 ? `${flat.slice(0, 76)}…` : flat;
}

function wrapMarkdownPreview(
  title: string,
  sourceLabel: string,
  output: string,
  extraNote?: string
): string {
  const truncated =
    output.length > 1600
      ? `${output.slice(0, 1600)}\n… (${output.length - 1600} more chars)`
      : output;
  return [
    `# ${title}`,
    "",
    `> Source: **${sourceLabel}** · Output: **${output.length}** chars${
      extraNote ? ` · ${extraNote}` : ""
    }`,
    "",
    "### Preview",
    "```text",
    truncated,
    "```",
    "",
    "Press **Enter** to copy the formatted text to your clipboard.",
  ].join("\n");
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const hasTyped = context.query.trim().length > 0;
  let input = hasTyped ? context.query : "";
  let sourceLabel = "Typed Query";

  if (!hasTyped) {
    try {
      const clip = await host.clipboard.readText();
      if (clip && clip.trim().length > 0) {
        input = clip;
        sourceLabel = "Clipboard";
      }
    } catch {
      input = "";
    }
  }

  if (!input || input.trim().length === 0) {
    return {
      type: "list",
      placeholder: "Type text to format or copy text to clipboard first...",
      items: [
        {
          id: "fmt-empty",
          title: "No text in query or clipboard",
          subtitle:
            "Copy any text or type after 'fmt ' to transform case, clean PDF breaks, sort, deduplicate, and inspect stats",
          accessories: ["Waiting"],
          detailMarkdown: [
            "# Text Formatter",
            "",
            "Reads your typed query automatically, or falls back to your **clipboard** when the query is empty.",
            "",
            "### Included Transformations",
            "1. **Title Case**",
            "2. **Sentence case**",
            "3. **UPPERCASE**",
            "4. **lowercase**",
            "5. **Clean PDF Line Breaks**",
            "6. **Trim & Collapse Whitespace**",
            "7. **Sort Lines A–Z**",
            "8. **Remove Duplicate Lines**",
            "9. **Markdown Bullet List**",
            "10. **Word / Character / Reading Time Stats**",
          ].join("\n"),
          actions: [],
        },
      ],
    };
  }

  const titleCase = toTitleCase(input);
  const sentenceCase = toSentenceCase(input);
  const upperCase = input.toUpperCase();
  const lowerCase = input.toLowerCase();
  const pdfCleaned = cleanPdfLineBreaks(input);
  const collapsedWs = trimAndCollapseWhitespace(input);
  const sortedLines = sortLinesAZ(input);
  const dedup = removeDuplicateLines(input);
  const bulletList = toMarkdownBulletList(input);
  const stats = computeStats(input);

  const statsSummary = `${stats.words} words · ${stats.chars} chars (${stats.charsNoSpaces} no spaces) · ${stats.lines} lines · ${stats.paragraphs} paragraphs · ~${stats.readingTime} read`;
  const statsMarkdown = [
    "# Word / Character / Reading Time Stats",
    "",
    `> Source: **${sourceLabel}**`,
    "",
    "| Metric | Value |",
    "| :--- | :--- |",
    `| **Words** | ${stats.words} |`,
    `| **Characters (with spaces)** | ${stats.chars} |`,
    `| **Characters (no spaces)** | ${stats.charsNoSpaces} |`,
    `| **Lines** | ${stats.lines} |`,
    `| **Paragraphs** | ${stats.paragraphs} |`,
    `| **Sentences** | ${stats.sentences} |`,
    `| **Avg Word Length** | ${stats.avgWordLen} chars |`,
    `| **Reading Time (~225 WPM)** | ${stats.readingTime} |`,
    `| **Speaking Time (~130 WPM)** | ${stats.speakingTime} |`,
    "",
    "Press **Enter** to copy the compact stats summary.",
  ].join("\n");

  const items: ListItem[] = [
    {
      id: "fmt-title-case",
      title: "Title Case",
      subtitle: singleLinePreview(titleCase),
      accessories: [sourceLabel, "Copy ↵"],
      detailMarkdown: wrapMarkdownPreview("Title Case", sourceLabel, titleCase),
      actions: [
        {
          title: "Copy Title Case",
          shortcut: "↵",
          onAction: { type: "copy", text: titleCase },
        },
      ],
    },
    {
      id: "fmt-sentence-case",
      title: "Sentence case",
      subtitle: singleLinePreview(sentenceCase),
      accessories: ["Case", "Copy ↵"],
      detailMarkdown: wrapMarkdownPreview(
        "Sentence case",
        sourceLabel,
        sentenceCase
      ),
      actions: [
        {
          title: "Copy Sentence case",
          shortcut: "↵",
          onAction: { type: "copy", text: sentenceCase },
        },
      ],
    },
    {
      id: "fmt-uppercase",
      title: "UPPERCASE",
      subtitle: singleLinePreview(upperCase),
      accessories: ["Case", "Copy ↵"],
      detailMarkdown: wrapMarkdownPreview("UPPERCASE", sourceLabel, upperCase),
      actions: [
        {
          title: "Copy UPPERCASE",
          shortcut: "↵",
          onAction: { type: "copy", text: upperCase },
        },
      ],
    },
    {
      id: "fmt-lowercase",
      title: "lowercase",
      subtitle: singleLinePreview(lowerCase),
      accessories: ["Case", "Copy ↵"],
      detailMarkdown: wrapMarkdownPreview("lowercase", sourceLabel, lowerCase),
      actions: [
        {
          title: "Copy lowercase",
          shortcut: "↵",
          onAction: { type: "copy", text: lowerCase },
        },
      ],
    },
    {
      id: "fmt-clean-pdf",
      title: "Clean PDF Line Breaks",
      subtitle: singleLinePreview(pdfCleaned),
      accessories: ["Unwrap", "Copy ↵"],
      detailMarkdown: wrapMarkdownPreview(
        "Clean PDF Line Breaks",
        sourceLabel,
        pdfCleaned,
        "Unwraps hard newlines & hyphenated words while keeping paragraphs"
      ),
      actions: [
        {
          title: "Copy Unwrapped Paragraphs",
          shortcut: "↵",
          onAction: { type: "copy", text: pdfCleaned },
        },
      ],
    },
    {
      id: "fmt-collapse-ws",
      title: "Trim & Collapse Whitespace",
      subtitle: singleLinePreview(collapsedWs),
      accessories: ["Whitespace", "Copy ↵"],
      detailMarkdown: wrapMarkdownPreview(
        "Trim & Collapse Whitespace",
        sourceLabel,
        collapsedWs
      ),
      actions: [
        {
          title: "Copy Cleaned Whitespace",
          shortcut: "↵",
          onAction: { type: "copy", text: collapsedWs },
        },
      ],
    },
    {
      id: "fmt-sort-lines",
      title: "Sort Lines A–Z",
      subtitle: singleLinePreview(sortedLines),
      accessories: [`${stats.lines} lines`, "Copy ↵"],
      detailMarkdown: wrapMarkdownPreview(
        "Sort Lines A–Z",
        sourceLabel,
        sortedLines
      ),
      actions: [
        {
          title: "Copy Sorted Lines",
          shortcut: "↵",
          onAction: { type: "copy", text: sortedLines },
        },
      ],
    },
    {
      id: "fmt-dedupe-lines",
      title: "Remove Duplicate Lines",
      subtitle:
        dedup.removedCount > 0
          ? `Removed ${dedup.removedCount} duplicate ${
              dedup.removedCount === 1 ? "line" : "lines"
            } — ${singleLinePreview(dedup.result)}`
          : `No duplicate lines found — ${singleLinePreview(dedup.result)}`,
      accessories: [
        dedup.removedCount > 0 ? `-${dedup.removedCount} dupes` : "Unique",
        "Copy ↵",
      ],
      detailMarkdown: wrapMarkdownPreview(
        "Remove Duplicate Lines",
        sourceLabel,
        dedup.result,
        `Removed ${dedup.removedCount} duplicate lines`
      ),
      actions: [
        {
          title: "Copy Deduplicated Lines",
          shortcut: "↵",
          onAction: { type: "copy", text: dedup.result },
        },
      ],
    },
    {
      id: "fmt-markdown-bullets",
      title: "Markdown Bullet List",
      subtitle: singleLinePreview(bulletList),
      accessories: ["Markdown", "Copy ↵"],
      detailMarkdown: wrapMarkdownPreview(
        "Markdown Bullet List",
        sourceLabel,
        bulletList
      ),
      actions: [
        {
          title: "Copy Markdown Bullet List",
          shortcut: "↵",
          onAction: { type: "copy", text: bulletList },
        },
      ],
    },
    {
      id: "fmt-stats",
      title: "Word / Character / Reading Time Stats",
      subtitle: statsSummary,
      accessories: [`${stats.words}w · ${stats.readingTime}`, "Copy ↵"],
      detailMarkdown: statsMarkdown,
      actions: [
        {
          title: "Copy Stats Summary",
          shortcut: "↵",
          onAction: { type: "copy", text: statsSummary },
        },
      ],
    },
  ];

  return {
    type: "list",
    placeholder: "Type text to transform (or leave blank to format clipboard)...",
    items,
  };
}
