import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface CommonRegex {
  id: string;
  name: string;
  pattern: string;
  flags: string;
  description: string;
  matches: string[];
  nonMatches: string[];
}

const COMMON_PATTERNS: CommonRegex[] = [
  {
    id: "re-email",
    name: "Email Address",
    pattern: "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$",
    flags: "i",
    description: "Matches standard RFC-style email addresses.",
    matches: ["alex@example.com", "dev.ops+tag@sub.domain.org"],
    nonMatches: ["missing-at.com", "user@.com"],
  },
  {
    id: "re-url",
    name: "URL (HTTP / HTTPS)",
    pattern: "https?:\\/\\/[\\w.-]+(?:\\.[a-zA-Z]{2,})(?::\\d+)?(?:\\/[^\\s]*)?",
    flags: "gi",
    description: "Finds HTTP or HTTPS URLs with optional port and path.",
    matches: ["https://example.com/docs?q=1", "http://localhost:8080/api"],
    nonMatches: ["ftp://files.local", "not a url"],
  },
  {
    id: "re-ipv4",
    name: "IPv4 Address",
    pattern: "\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b",
    flags: "g",
    description: "Validates strict 0–255 dotted-quad IPv4 addresses.",
    matches: ["192.168.1.1", "10.0.0.255"],
    nonMatches: ["999.1.1.1", "192.168.1"],
  },
  {
    id: "re-hex-color",
    name: "Hex Color",
    pattern: "#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b",
    flags: "g",
    description: "Matches CSS 3-digit, 6-digit, and 8-digit RGBA hex colors.",
    matches: ["#fff", "#4285F4", "#1A2B3C80"],
    nonMatches: ["#12345", "#GGGGGG"],
  },
  {
    id: "re-semver",
    name: "Semantic Version (Semver)",
    pattern: "^v?(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)?$",
    flags: "",
    description: "Captures major, minor, patch, plus optional prerelease and build metadata.",
    matches: ["1.4.2", "v2.0.0-beta.1+build.42"],
    nonMatches: ["01.2.3", "1.2"],
  },
  {
    id: "re-iso-date",
    name: "ISO-8601 Date (YYYY-MM-DD)",
    pattern: "\\b(\\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])\\b",
    flags: "g",
    description: "Extracts year, month, and day capture groups from ISO dates.",
    matches: ["2026-12-25", "2024-02-29"],
    nonMatches: ["2026-13-01", "25-12-2026"],
  },
  {
    id: "re-phone",
    name: "Phone Number (US / International)",
    pattern: "(?:\\+?\\d{1,3}[\\s.-]?)?(?:\\(\\d{3}\\)|\\d{3})[\\s.-]?\\d{3}[\\s.-]?\\d{4}",
    flags: "g",
    description: "Matches common international and North American phone formats.",
    matches: ["+1 (415) 555-0199", "212-555-0148"],
    nonMatches: ["12345", "abc-def-ghij"],
  },
  {
    id: "re-uuid",
    name: "UUID (v1–v5)",
    pattern: "\\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}\\b",
    flags: "gi",
    description: "Matches canonical RFC 4122 UUID strings.",
    matches: ["550e8400-e29b-41d4-a716-446655440000"],
    nonMatches: ["550e8400-e29b-91d4-a716-446655440000"],
  },
  {
    id: "re-slug",
    name: "URL Slug",
    pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
    flags: "",
    description: "Matches lowercase hyphen-separated slugs without leading/trailing dashes.",
    matches: ["gbook-launcher-v2", "hello-world"],
    nonMatches: ["-leading-dash", "Has_Spaces"],
  },
  {
    id: "re-md-link",
    name: "Markdown Link",
    pattern: "\\[([^\\]]+)\\]\\((https?:\\/\\/[^)\\s]+)\\)",
    flags: "g",
    description: "Captures link text (group 1) and URL (group 2) from Markdown.",
    matches: ["[Palette](https://example.com)"],
    nonMatches: ["[broken](not-a-url)"],
  },
];

interface ParsedRegexInput {
  pattern: string;
  flags: string;
  sample: string | null;
  sampleSource: "Inline" | "Clipboard" | "None";
}

function parsePatternAndFlags(rawPattern: string): { pattern: string; flags: string } {
  const trimmed = rawPattern.trim();
  const slashMatch = trimmed.match(/^\/(.+)\/([dgimsuy]*)$/);
  if (slashMatch) {
    return { pattern: slashMatch[1], flags: slashMatch[2] };
  }
  return { pattern: trimmed, flags: "g" };
}

function parseQuery(query: string): ParsedRegexInput {
  const sepIdx = query.indexOf("::");
  if (sepIdx >= 0) {
    const left = query.slice(0, sepIdx).trim();
    const right = query.slice(sepIdx + 2).replace(/^\s/, "");
    const { pattern, flags } = parsePatternAndFlags(left);
    return { pattern, flags, sample: right, sampleSource: "Inline" };
  }
  const { pattern, flags } = parsePatternAndFlags(query);
  return { pattern, flags, sample: null, sampleSource: "None" };
}

interface MatchRecord {
  index: number;
  end: number;
  text: string;
  groups: Array<string | undefined>;
  namedGroups: Record<string, string | undefined>;
}

function runRegex(
  pattern: string,
  rawFlags: string,
  sample: string
): { matches: MatchRecord[]; effectiveFlags: string; truncated: boolean } {
  const uniqueFlags = Array.from(new Set((rawFlags.includes("g") ? rawFlags : `${rawFlags}g`).split(""))).join("");
  const re = new RegExp(pattern, uniqueFlags);
  const matches: MatchRecord[] = [];
  const MAX_MATCHES = 100;
  let truncated = false;

  let m: RegExpExecArray | null;
  while ((m = re.exec(sample)) !== null) {
    if (matches.length >= MAX_MATCHES) {
      truncated = true;
      break;
    }
    const text = m[0];
    matches.push({
      index: m.index,
      end: m.index + text.length,
      text,
      groups: m.slice(1),
      namedGroups: m.groups ? { ...m.groups } : {},
    });
    if (text.length === 0) {
      re.lastIndex++;
      if (re.lastIndex > sample.length) break;
    }
  }

  return { matches, effectiveFlags: uniqueFlags, truncated };
}

function highlightSample(sample: string, matches: MatchRecord[]): string {
  if (matches.length === 0) return sample.slice(0, 1200);
  let out = "";
  let cursor = 0;
  for (const m of matches) {
    if (m.index < cursor) continue;
    out += sample.slice(cursor, m.index);
    out += `【${m.text}】`;
    cursor = m.end;
    if (out.length > 2000) break;
  }
  if (cursor < sample.length && out.length <= 2000) {
    out += sample.slice(cursor, cursor + (2000 - out.length));
  }
  return out;
}

function buildCommonLibraryView(): ViewResult {
  const items: ListItem[] = COMMON_PATTERNS.map((item) => {
    const jsLiteral = `/${item.pattern}/${item.flags}`;
    return {
      id: item.id,
      title: item.name,
      subtitle: item.pattern,
      accessories: [item.flags ? `/${item.flags}` : "Pattern", "Copy"],
      detailMarkdown: [
        `# ${item.name}`,
        "",
        item.description,
        "",
        "## Pattern",
        "```regex",
        item.pattern,
        "```",
        "",
        `**JS Literal:** \`${jsLiteral}\``,
        "",
        "## Examples",
        `- **Matches:** ${item.matches.map((x) => `\`${x}\``).join(", ")}`,
        `- **Does Not Match:** ${item.nonMatches.map((x) => `\`${x}\``).join(", ")}`,
        "",
        "> Live test: type `re <pattern> :: <sample text>` or copy sample text to clipboard and type `re <pattern>`.",
      ].join("\n"),
      actions: [
        {
          title: "Copy Pattern",
          shortcut: "↵",
          onAction: { type: "copy", text: item.pattern },
        },
        {
          title: "Copy JS Regex Literal",
          shortcut: "Ctrl+J",
          onAction: { type: "copy", text: jsLiteral },
        },
      ],
    };
  });

  return {
    type: "list",
    placeholder: "Type '<pattern> :: <sample>' or '<pattern>' (tests clipboard)...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const trimmed = context.query.trim();
  if (trimmed.length === 0) {
    return buildCommonLibraryView();
  }

  const parsed = parseQuery(trimmed);
  let sample = parsed.sample;
  let sampleSource = parsed.sampleSource;

  if (sample === null) {
    try {
      const clip = await host.clipboard.readText();
      if (clip && clip.length > 0) {
        sample = clip;
        sampleSource = "Clipboard";
      }
    } catch {
      // ignore clipboard errors
    }
  }

  if (!parsed.pattern) {
    return buildCommonLibraryView();
  }

  if (sample === null || sample.length === 0) {
    // Still validate the regex syntax so the user gets immediate feedback
    try {
      new RegExp(parsed.pattern, parsed.flags);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        type: "list",
        placeholder: "Type '<pattern> :: <sample>' or copy sample text to clipboard...",
        items: [
          {
            id: "re-syntax-error",
            title: "Invalid Regular Expression",
            subtitle: msg,
            accessories: ["Syntax Error"],
            detailMarkdown: [
              "# Regex Syntax Error",
              "",
              `- **Pattern:** \`/${parsed.pattern}/${parsed.flags}\``,
              `- **Error:** ${msg}`,
            ].join("\n"),
            actions: [
              { title: "Copy Pattern", shortcut: "↵", onAction: { type: "copy", text: parsed.pattern } },
            ],
          },
        ],
      };
    }

    return {
      type: "list",
      placeholder: "Append ' :: <sample text>' or copy text to clipboard...",
      items: [
        {
          id: "re-need-sample",
          title: `Valid Pattern: /${parsed.pattern}/${parsed.flags} — Add sample text to test`,
          subtitle: "Clipboard is empty. Type '<pattern> :: <sample>' to test inline.",
          accessories: ["Ready"],
          detailMarkdown: [
            "# Regex Ready to Test",
            "",
            `- **Pattern:** \`/${parsed.pattern}/${parsed.flags}\``,
            "- **How to test:**",
            "  1. Append ` :: your test string` directly in the search bar, **or**",
            "  2. Copy sample text to your clipboard and re-run `re <pattern>`.",
          ].join("\n"),
          actions: [
            { title: "Copy Pattern", shortcut: "↵", onAction: { type: "copy", text: parsed.pattern } },
            {
              title: "Copy JS Literal",
              shortcut: "Ctrl+J",
              onAction: { type: "copy", text: `/${parsed.pattern}/${parsed.flags}` },
            },
          ],
        },
      ],
    };
  }

  let result: { matches: MatchRecord[]; effectiveFlags: string; truncated: boolean };
  try {
    result = runRegex(parsed.pattern, parsed.flags, sample);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      type: "list",
      placeholder: "Fix regex syntax...",
      items: [
        {
          id: "re-syntax-error",
          title: "Regex Syntax Error",
          subtitle: msg,
          accessories: ["Error"],
          detailMarkdown: [
            "# Regex Syntax Error",
            "",
            `- **Pattern:** \`/${parsed.pattern}/${parsed.flags}\``,
            `- **Error:** ${msg}`,
            "",
            "Check for unescaped brackets, parentheses, or invalid flags (`g`, `i`, `m`, `s`, `u`).",
          ].join("\n"),
          actions: [
            { title: "Copy Pattern", shortcut: "↵", onAction: { type: "copy", text: parsed.pattern } },
          ],
        },
      ],
    };
  }

  const { matches, effectiveFlags, truncated } = result;
  const highlighted = highlightSample(sample, matches);
  const allMatchText = matches.map((m) => m.text).join("\n");
  const allMatchJson = JSON.stringify(
    matches.map((m) => ({ match: m.text, index: m.index, groups: m.groups })),
    null,
    2
  );

  const items: ListItem[] = [
    {
      id: "re-summary",
      title:
        matches.length === 0
          ? `0 Matches for /${parsed.pattern}/${effectiveFlags}`
          : `${matches.length}${truncated ? "+" : ""} ${matches.length === 1 ? "Match" : "Matches"} Found`,
      subtitle: `Tested against ${sampleSource} (${sample.length} chars) · /${parsed.pattern}/${effectiveFlags}`,
      accessories: [`${matches.length}${truncated ? "+" : ""} hits`, sampleSource],
      detailMarkdown: [
        `# Regex Test — ${matches.length}${truncated ? "+" : ""} ${matches.length === 1 ? "Match" : "Matches"}`,
        "",
        `- **Regex:** \`/${parsed.pattern}/${effectiveFlags}\``,
        `- **Sample Source:** ${sampleSource} (${sample.length} chars)`,
        "",
        "## Highlighted Matches (`【match】`)",
        "```text",
        highlighted,
        "```",
        ...(matches.length > 0
          ? [
              "",
              "## Matched Values",
              ...matches
                .slice(0, 15)
                .map((m, idx) => `${idx + 1}. \`${m.text}\` *(index ${m.index}..${m.end})*`),
            ]
          : []),
      ].join("\n"),
      actions: [
        {
          title: matches.length > 0 ? "Copy All Matches (One per Line)" : "Copy Pattern",
          shortcut: "↵",
          onAction: { type: "copy", text: matches.length > 0 ? allMatchText : parsed.pattern },
        },
        {
          title: "Copy Matches as JSON",
          shortcut: "Ctrl+J",
          onAction: { type: "copy", text: allMatchJson },
        },
        {
          title: "Copy Regex Pattern",
          shortcut: "Ctrl+P",
          onAction: { type: "copy", text: `/${parsed.pattern}/${effectiveFlags}` },
        },
      ],
    },
  ];

  matches.slice(0, 30).forEach((m, idx) => {
    const groupEntries = m.groups.map(
      (g, gi) => `- **Group $${gi + 1}:** ${g === undefined ? "_undefined_" : `\`${g}\``}`
    );
    const namedEntries = Object.entries(m.namedGroups).map(
      ([k, v]) => `- **Named \`<${k}>\`:** ${v === undefined ? "_undefined_" : `\`${v}\``}`
    );

    const actions: ListItem["actions"] = [
      {
        title: "Copy Match",
        shortcut: "↵",
        onAction: { type: "copy", text: m.text },
      },
    ];
    if (m.groups.length > 0 && m.groups[0] !== undefined) {
      actions.push({
        title: "Copy Capture Group $1",
        shortcut: "Ctrl+1",
        onAction: { type: "copy", text: m.groups[0] },
      });
    }

    items.push({
      id: `re-match-${idx}`,
      title: `Match #${idx + 1}: "${m.text}"`,
      subtitle:
        m.groups.length > 0
          ? `Index ${m.index}..${m.end} · ${m.groups.length} capture ${m.groups.length === 1 ? "group" : "groups"}`
          : `Index ${m.index}..${m.end} · ${m.text.length} chars`,
      accessories: [`@${m.index}`, ...(m.groups.length > 0 ? [`${m.groups.length} groups`] : [])],
      detailMarkdown: [
        `# Match #${idx + 1}`,
        "",
        "```text",
        m.text,
        "```",
        "",
        `- **Range:** \`${m.index}..${m.end}\` (${m.text.length} chars)`,
        ...(groupEntries.length > 0 ? ["", "## Capture Groups", ...groupEntries] : []),
        ...(namedEntries.length > 0 ? ["", "## Named Groups", ...namedEntries] : []),
      ].join("\n"),
      actions,
    });
  });

  return {
    type: "list",
    placeholder: "Type '<pattern> :: <sample>' or '<pattern>' (tests clipboard)...",
    items,
  };
}
