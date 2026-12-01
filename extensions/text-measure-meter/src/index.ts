import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface TruncationSlot {
  label: string;
  limit: number;
  fits: boolean;
  delta: number;
}

interface MeasureAnalysis {
  sourceLabel: string;
  rawText: string;
  totalChars: number;
  charsNoSpaces: number;
  words: number;
  sentences: number;
  lines: number;
  nonEmptyLines: number;
  avgLineLength: number;
  maxLineLength: number;
  measureStatus: "Optimal (45–75 ch)" | "Too Narrow (<45 ch)" | "Slightly Wide (76–95 ch)" | "Too Wide (>95 ch)";
  measureAdvice: string;
  readingTime: string;
  speakingTime: string;
  syllables: number;
  fleschEase: number;
  fleschGrade: number;
  readabilityLabel: string;
  slots: TruncationSlot[];
}

const SAMPLE_DESIGN_COPY =
  "Good typography establishes a clear visual hierarchy, guides the reader smoothly from headline to body copy, and keeps line lengths comfortably between 45 and 75 characters.";

function countWordSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 0;
  if (clean.length <= 3) return 1;

  let trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  trimmed = trimmed.replace(/^y/, "");
  const vowelGroups = trimmed.match(/[aeiouy]{1,2}/g);
  const count = vowelGroups ? vowelGroups.length : 1;
  return Math.max(1, count);
}

function formatDuration(minutesFloat: number): string {
  if (minutesFloat <= 0) return "0s";
  const totalSec = Math.max(1, Math.round(minutesFloat * 60));
  if (totalSec < 60) return `${totalSec}s`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

function readabilityBand(ease: number): string {
  if (ease >= 90) return "Very Easy (5th grade)";
  if (ease >= 80) return "Easy (6th grade)";
  if (ease >= 70) return "Fairly Easy (7th grade)";
  if (ease >= 60) return "Plain English (8th–9th grade)";
  if (ease >= 50) return "Fairly Difficult (10th–12th grade)";
  if (ease >= 30) return "Difficult (College)";
  return "Very Difficult (Graduate)";
}

function clampTextAtLimit(text: string, maxChars: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= maxChars) return flat;
  const slice = flat.slice(0, Math.max(1, maxChars - 1));
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > maxChars * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:!?\-\s]+$/, "")}…`;
}

function wrapTextToMeasure(text: string, width: number): string {
  const paragraphs = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split(/\n\s*\n/);
  const wrappedParagraphs = paragraphs.map((para) => {
    const words = para.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    if (words.length === 0) return "";
    const lines: string[] = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      if (current.length + 1 + words[i].length <= width) {
        current += ` ${words[i]}`;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines.join("\n");
  });
  return wrappedParagraphs.filter(Boolean).join("\n\n");
}

function analyzeText(rawInput: string, sourceLabel: string): MeasureAnalysis {
  const normalized = rawInput.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const trimmed = normalized.trim();
  const totalChars = trimmed.length;
  const charsNoSpaces = trimmed.replace(/\s/g, "").length;
  const wordList = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const words = wordList.length;

  const sentenceList = trimmed
    ? trimmed
        .split(/[.!?]+(?:\s+|$)/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const sentences = Math.max(words > 0 ? 1 : 0, sentenceList.length);

  const allLines = trimmed ? trimmed.split("\n") : [];
  const nonEmpty = allLines.map((l) => l.trim()).filter((l) => l.length > 0);
  const totalLineChars = nonEmpty.reduce((sum, l) => sum + l.length, 0);
  const avgLineLength = nonEmpty.length > 0 ? Math.round((totalLineChars / nonEmpty.length) * 10) / 10 : 0;
  const maxLineLength = nonEmpty.reduce((m, l) => Math.max(m, l.length), 0);

  let measureStatus: MeasureAnalysis["measureStatus"];
  let measureAdvice: string;
  if (avgLineLength < 45) {
    measureStatus = "Too Narrow (<45 ch)";
    measureAdvice = "Short measure works well for UI labels, sidebars, or mobile cards; expand width for longform prose.";
  } else if (avgLineLength <= 75) {
    measureStatus = "Optimal (45–75 ch)";
    measureAdvice = "Ideal Bringhurst reading rhythm (45–75 ch). Comfortable eye return with minimal fatigue.";
  } else if (avgLineLength <= 95) {
    measureStatus = "Slightly Wide (76–95 ch)";
    measureAdvice = "Slightly above ideal measure. Constrain container with `max-width: 65ch` for improved scanability.";
  } else {
    measureStatus = "Too Wide (>95 ch)";
    measureAdvice = "Long lines strain eye tracking. Wrap copy or apply `max-width: 65ch` (≈550–680px at 16px).";
  }

  const syllables = wordList.reduce((sum, w) => sum + countWordSyllables(w), 0);
  const wordsPerSentence = sentences > 0 ? words / sentences : 0;
  const syllablesPerWord = words > 0 ? syllables / words : 0;

  const rawEase = words > 0 ? 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord : 0;
  const fleschEase = Math.max(0, Math.min(100, Math.round(rawEase * 10) / 10));
  const rawGrade = words > 0 ? 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59 : 0;
  const fleschGrade = Math.max(1, Math.min(18, Math.round(rawGrade * 10) / 10));

  const slotDefs = [
    { label: "Mobile Button / Badge", limit: 16 },
    { label: "Card Title", limit: 38 },
    { label: "Ideal Measure Cap", limit: 65 },
    { label: "SEO Meta Description", limit: 155 },
    { label: "Social Post / Tweet", limit: 280 },
  ];

  const flatLen = trimmed.replace(/\s+/g, " ").length;
  const slots: TruncationSlot[] = slotDefs.map((s) => ({
    label: s.label,
    limit: s.limit,
    fits: flatLen <= s.limit,
    delta: flatLen - s.limit,
  }));

  return {
    sourceLabel,
    rawText: trimmed,
    totalChars,
    charsNoSpaces,
    words,
    sentences,
    lines: allLines.length,
    nonEmptyLines: nonEmpty.length,
    avgLineLength,
    maxLineLength,
    measureStatus,
    measureAdvice,
    readingTime: formatDuration(words / 225),
    speakingTime: formatDuration(words / 130),
    syllables,
    fleschEase,
    fleschGrade,
    readabilityLabel: words > 0 ? readabilityBand(fleschEase) : "N/A",
    slots,
  };
}

function buildMarkdownReport(a: MeasureAnalysis): string {
  const slotRows = a.slots.map((s) => {
    const status = s.fits
      ? `✅ Fits (${s.limit - (s.limit + s.delta)} ch spare)`
      : `⚠️ Over by +${s.delta} ch`;
    return `| **${s.label}** | ${s.limit} ch | ${status} |`;
  });

  return [
    "# Typographic Measure & Readability Report",
    `> Source: **${a.sourceLabel}** · Measure Verdict: **${a.measureStatus}**`,
    "",
    "### Core Metrics",
    "| Metric | Value |",
    "| :--- | :--- |",
    `| **Characters (with spaces)** | ${a.totalChars} |`,
    `| **Characters (no spaces)** | ${a.charsNoSpaces} |`,
    `| **Words** | ${a.words} |`,
    `| **Sentences** | ${a.sentences} |`,
    `| **Avg Line Length** | **${a.avgLineLength} ch** (ideal: 45–75 ch) |`,
    `| **Longest Line** | ${a.maxLineLength} ch (${a.nonEmptyLines} non-empty lines) |`,
    `| **Reading Time (~225 WPM)** | ${a.readingTime} |`,
    `| **Speaking Time (~130 WPM)** | ${a.speakingTime} |`,
    `| **Flesch Reading Ease** | **${a.fleschEase} / 100** — ${a.readabilityLabel} |`,
    `| **Flesch-Kincaid Grade** | Grade ${a.fleschGrade} |`,
    "",
    `> **Typographic Guidance:** ${a.measureAdvice}`,
    "",
    "### UI Truncation Fit",
    "| Slot | Limit | Status |",
    "| :--- | :---: | :--- |",
    ...slotRows,
  ].join("\n");
}

function buildCompactSummary(a: MeasureAnalysis): string {
  return `${a.totalChars} ch · ${a.words} words · avg ${a.avgLineLength} ch/line (${a.measureStatus}) · ${a.readingTime} read · Flesch ${a.fleschEase} (Grade ${a.fleschGrade})`;
}

function buildAnalysisItems(a: MeasureAnalysis): ListItem[] {
  const reportMd = buildMarkdownReport(a);
  const compact = buildCompactSummary(a);
  const clamped60 = clampTextAtLimit(a.rawText, 60);
  const clamped120 = clampTextAtLimit(a.rawText, 120);
  const clamped155 = clampTextAtLimit(a.rawText, 155);
  const wrapped65 = wrapTextToMeasure(a.rawText, 65);

  const fittingCount = a.slots.filter((s) => s.fits).length;
  const truncationPreview = a.slots
    .map((s) => `${s.limit}ch: ${s.fits ? "OK" : `+${s.delta}`}`)
    .join(" · ");

  const items: ListItem[] = [
    {
      id: "measure-overview",
      title: `Measure: ${a.avgLineLength} ch/line — ${a.measureStatus}`,
      subtitle: `${a.totalChars} chars · ${a.words} words · ${a.readingTime} read · Flesch ${a.fleschEase} (Grade ${a.fleschGrade})`,
      accessories: [a.sourceLabel, `${a.avgLineLength}ch`, "Report ↵"],
      detailMarkdown: reportMd,
      actions: [
        {
          title: "Copy Markdown Report",
          shortcut: "Enter",
          onAction: { type: "copy", text: reportMd },
        },
        {
          title: "Copy Compact Summary Line",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: compact },
        },
        {
          title: "Analyze Current Clipboard",
          shortcut: "Ctrl+2",
          onAction: { type: "callback", handlerId: "analyze_clipboard" },
        },
      ],
    },
    {
      id: "measure-truncation",
      title: `UI Truncation Fit (${fittingCount}/${a.slots.length} slots fit)`,
      subtitle: truncationPreview,
      accessories: [`${a.totalChars}ch`, "Slots"],
      detailMarkdown: [
        "# UI Truncation Fit Matrix",
        "",
        "| UI Surface | Limit | Status |",
        "| :--- | :---: | :--- |",
        ...a.slots.map(
          (s) =>
            `| **${s.label}** | ${s.limit} ch | ${
              s.fits ? `✅ Fits (${-s.delta} ch remaining)` : `⚠️ Exceeds by +${s.delta} ch`
            } |`
        ),
        "",
        "### Clamped Previews",
        `- **16 ch (Badge):** \`${clampTextAtLimit(a.rawText, 16)}\``,
        `- **38 ch (Card Title):** \`${clampTextAtLimit(a.rawText, 38)}\``,
        `- **155 ch (Meta Desc):** \`${clamped155}\``,
      ].join("\n"),
      actions: [
        {
          title: "Copy Card-Title Clamp (38 ch)",
          shortcut: "Enter",
          onAction: { type: "copy", text: clampTextAtLimit(a.rawText, 38) },
        },
        {
          title: "Copy Mobile Badge Clamp (16 ch)",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: clampTextAtLimit(a.rawText, 16) },
        },
        {
          title: "Copy SEO Meta Clamp (155 ch)",
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: clamped155 },
        },
      ],
    },
    {
      id: "measure-readability",
      title: `Readability: Flesch ${a.fleschEase} — ${a.readabilityLabel}`,
      subtitle: `Grade ${a.fleschGrade} · ${a.words} words · ${a.sentences} sentences · ~${a.syllables} syllables · ${a.readingTime} read`,
      accessories: [`Grade ${a.fleschGrade}`, a.readingTime],
      detailMarkdown: [
        "# Readability Estimate",
        "",
        `- **Flesch Reading Ease:** **${a.fleschEase} / 100** (${a.readabilityLabel})`,
        `- **Flesch-Kincaid Grade Level:** **Grade ${a.fleschGrade}**`,
        `- **Reading Time (~225 WPM):** ${a.readingTime}`,
        `- **Speaking Time (~130 WPM):** ${a.speakingTime}`,
        `- **Words / Sentence:** ${a.sentences > 0 ? (a.words / a.sentences).toFixed(1) : "0.0"}`,
        `- **Syllables / Word:** ${a.words > 0 ? (a.syllables / a.words).toFixed(2) : "0.00"}`,
        "",
        "> Aim for **60–80 Flesch Ease** (Grade 6–9) for clear product UI, onboarding, and marketing copy.",
      ].join("\n"),
      actions: [
        {
          title: "Copy Readability Summary",
          shortcut: "Enter",
          onAction: {
            type: "copy",
            text: `Flesch ${a.fleschEase}/100 (${a.readabilityLabel}, Grade ${a.fleschGrade}) · ${a.words} words · ${a.readingTime} read`,
          },
        },
      ],
    },
    {
      id: "measure-clamp-60",
      title: `Clamped Copy — 60 ch (${clamped60.length} ch)`,
      subtitle: clamped60,
      accessories: ["60ch", "Copy ↵"],
      detailMarkdown: [
        "# Clamped to 60 Characters",
        "",
        "```text",
        clamped60,
        "```",
      ].join("\n"),
      actions: [
        {
          title: "Copy 60ch Clamped Text",
          shortcut: "Enter",
          onAction: { type: "copy", text: clamped60 },
        },
      ],
    },
    {
      id: "measure-clamp-120",
      title: `Clamped Copy — 120 ch (${clamped120.length} ch)`,
      subtitle: clamped120,
      accessories: ["120ch", "Copy ↵"],
      detailMarkdown: [
        "# Clamped to 120 Characters",
        "",
        "```text",
        clamped120,
        "```",
      ].join("\n"),
      actions: [
        {
          title: "Copy 120ch Clamped Text",
          shortcut: "Enter",
          onAction: { type: "copy", text: clamped120 },
        },
        {
          title: "Copy 155ch Meta Clamped Text",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: clamped155 },
        },
      ],
    },
    {
      id: "measure-wrap-65",
      title: "Wrap Text to Ideal 65 ch Measure",
      subtitle: `${wrapped65.split("\n").length} wrapped lines at ≤65 ch per line`,
      accessories: ["65ch Wrap", "Copy ↵"],
      detailMarkdown: [
        "# Wrapped at Ideal 65 ch Measure",
        "",
        "```text",
        wrapped65,
        "```",
      ].join("\n"),
      actions: [
        {
          title: "Copy 65ch Wrapped Text",
          shortcut: "Enter",
          onAction: { type: "copy", text: wrapped65 },
        },
      ],
    },
    {
      id: "measure-analyze-clipboard",
      title: "Analyze Clipboard Text",
      subtitle: "Read your current clipboard and open a full typographic measure report",
      accessories: ["Clipboard", "Run ↵"],
      actions: [
        {
          title: "Analyze Clipboard Now",
          shortcut: "Enter",
          onAction: { type: "callback", handlerId: "analyze_clipboard" },
        },
      ],
    },
  ];

  return items;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const typed = (ctx.query || "").trim();

  if (typed.length > 0) {
    const analysis = analyzeText(typed, "Typed Query");
    return {
      type: "list",
      placeholder: "Paste or type copy to check line length (45–75ch), truncation fit & readability...",
      items: buildAnalysisItems(analysis),
    };
  }

  // Try clipboard automatically when query is empty
  let clipText = "";
  try {
    clipText = (await host.clipboard.readText()) || "";
  } catch {
    clipText = "";
  }

  if (clipText.trim().length > 0) {
    const analysis = analyzeText(clipText, "Clipboard");
    return {
      type: "list",
      placeholder: "Analyzing clipboard — or type/paste text to measure...",
      items: buildAnalysisItems(analysis),
    };
  }

  const sampleAnalysis = analyzeText(SAMPLE_DESIGN_COPY, "Sample Copy");
  const items: ListItem[] = [
    {
      id: "measure-clipboard-trigger",
      title: "Analyze Clipboard Text",
      subtitle: "Copy any headline, paragraph, or UI string, then press Enter to inspect its measure",
      accessories: ["Clipboard", "Run ↵"],
      detailMarkdown: [
        "# Line-Length & Readability Meter",
        "",
        "Type or paste text directly after `measure `, or press **Enter** to inspect your clipboard.",
        "",
        "### What It Measures",
        "- **Typographic Measure:** Average & longest line length vs the ideal **45–75 ch** band",
        "- **UI Truncation Fit:** Mobile Badge (`16 ch`), Card Title (`38 ch`), Meta Description (`155 ch`), Social (`280 ch`)",
        "- **Readability:** Flesch Reading Ease (0–100), Flesch-Kincaid Grade Level, and reading/speaking time",
        "- **Quick Copy:** Word-safe clamped copy (`60 ch` / `120 ch` / `155 ch`), `65 ch` wrapped text, and full Markdown report",
      ].join("\n"),
      actions: [
        {
          title: "Analyze Clipboard Now",
          shortcut: "Enter",
          onAction: { type: "callback", handlerId: "analyze_clipboard" },
        },
      ],
    },
    ...buildAnalysisItems(sampleAnalysis).slice(0, 2),
  ];

  return {
    type: "list",
    placeholder: "Type or paste text to check measure (45–75ch), truncation fit & readability...",
    items,
  };
}

export async function onAction(
  handlerId: string,
  _ctx: PluginContext
): Promise<ViewResult | void> {
  if (handlerId === "analyze_clipboard") {
    let clip = "";
    try {
      clip = (await host.clipboard.readText()) || "";
    } catch {
      clip = "";
    }

    if (!clip.trim()) {
      host.toast("Clipboard is empty — copy some text first", "failure");
      return {
        type: "toast",
        style: "failure",
        title: "Clipboard is empty — copy text first",
      };
    }

    const analysis = analyzeText(clip, "Clipboard");
    const reportMd = buildMarkdownReport(analysis);
    const clamped60 = clampTextAtLimit(analysis.rawText, 60);
    const clamped120 = clampTextAtLimit(analysis.rawText, 120);
    const wrapped65 = wrapTextToMeasure(analysis.rawText, 65);

    const actions: Action[] = [
      {
        title: "Copy Markdown Report",
        shortcut: "Enter",
        onAction: { type: "copy", text: reportMd },
      },
      {
        title: "Copy 60ch Clamped Text",
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: clamped60 },
      },
      {
        title: "Copy 120ch Clamped Text",
        shortcut: "Ctrl+2",
        onAction: { type: "copy", text: clamped120 },
      },
      {
        title: "Copy 65ch Wrapped Text",
        shortcut: "Ctrl+3",
        onAction: { type: "copy", text: wrapped65 },
      },
    ];

    host.toast(`Analyzed ${analysis.totalChars} chars (${analysis.measureStatus})`, "success");
    return {
      type: "detail",
      markdown: reportMd,
      actions,
    };
  }
}
