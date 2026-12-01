import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface Phonetic {
  text?: string;
  audio?: string;
}

interface DefinitionItem {
  definition: string;
  example?: string;
  synonyms?: string[];
  antonyms?: string[];
}

interface Meaning {
  partOfSpeech: string;
  definitions: DefinitionItem[];
  synonyms?: string[];
  antonyms?: string[];
}

interface DictionaryEntry {
  word: string;
  phonetic?: string;
  phonetics?: Phonetic[];
  origin?: string;
  meanings?: Meaning[];
  sourceUrls?: string[];
}

function pickPhonetic(entry: DictionaryEntry): string {
  if (entry.phonetic && entry.phonetic.trim()) {
    return entry.phonetic.trim();
  }
  const found = entry.phonetics?.find((p) => p.text && p.text.trim().length > 0);
  return found?.text?.trim() || "";
}

function uniqueStrings(list: string[], limit: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
      if (out.length >= limit) break;
    }
  }
  return out;
}

function buildOverviewMarkdown(entries: DictionaryEntry[]): string {
  const primary = entries[0];
  const phonetic = pickPhonetic(primary);
  const lines: string[] = [
    `# ${primary.word}${phonetic ? `  \`${phonetic}\`` : ""}`,
    "",
  ];

  if (primary.origin) {
    lines.push(`*Origin:* ${primary.origin}`, "");
  }

  for (const entry of entries.slice(0, 2)) {
    for (const meaning of entry.meanings ?? []) {
      lines.push(`## *${meaning.partOfSpeech}*`);
      lines.push("");
      meaning.definitions.slice(0, 4).forEach((def, idx) => {
        lines.push(`${idx + 1}. ${def.definition}`);
        if (def.example) {
          lines.push(`   > *"${def.example}"*`);
        }
      });

      const syns = uniqueStrings(
        [
          ...(meaning.synonyms ?? []),
          ...meaning.definitions.flatMap((d) => d.synonyms ?? []),
        ],
        8
      );
      if (syns.length > 0) {
        lines.push("");
        lines.push(`**Synonyms:** ${syns.map((s) => `\`${s}\``).join(", ")}`);
      }
      const ants = uniqueStrings(
        [
          ...(meaning.antonyms ?? []),
          ...meaning.definitions.flatMap((d) => d.antonyms ?? []),
        ],
        6
      );
      if (ants.length > 0) {
        lines.push(`**Antonyms:** ${ants.map((a) => `\`${a}\``).join(", ")}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n").trim();
}

export async function search(context: PluginContext): Promise<ViewResult> {
  let word = context.query.trim();

  if (word.length === 0) {
    let clipboardWord = "";
    try {
      const clip = (await host.clipboard.readText()).trim();
      if (/^[a-zA-Z][a-zA-Z'-]{1,28}$/.test(clip)) {
        clipboardWord = clip;
      }
    } catch {
      clipboardWord = "";
    }

    if (clipboardWord) {
      word = clipboardWord;
    } else {
      return {
        type: "list",
        placeholder: "Type an English word to define (e.g. ephemeral)...",
        items: [
          {
            id: "def-prompt",
            title: "Type a word to look up its definition",
            subtitle: "Example: `def ephemeral`, `def ubiquitous`, `def pragmatic`",
            accessories: ["English"],
            detailMarkdown: [
              "# English Dictionary",
              "",
              "Type any English word after `def ` to see:",
              "",
              "- Phonetic pronunciation",
              "- Parts of speech & numbered definitions",
              "- Real usage examples",
              "- Synonyms & antonyms",
              "",
              "Tip: Copy any single word to your clipboard and open `def` to define it automatically.",
            ].join("\n"),
            actions: [
              {
                title: "Open Wiktionary",
                shortcut: "↵",
                onAction: {
                  type: "openUrl",
                  url: "https://en.wiktionary.org/",
                },
              },
            ],
          },
        ],
      };
    }
  }

  const wiktionaryUrl = `https://en.wiktionary.org/wiki/${encodeURIComponent(
    word.toLowerCase()
  )}`;
  const apiUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(
    word.toLowerCase()
  )}`;

  try {
    const res = await host.fetch(apiUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent": "gbook-launcher-dictionary/1.0",
      },
    });

    if (res.status === 404) {
      return {
        type: "list",
        placeholder: "Type an English word to define...",
        items: [
          {
            id: "def-not-found",
            title: `No definition found for "${word}"`,
            subtitle: "Check spelling or press Enter to look up on Wiktionary",
            accessories: ["Not Found"],
            detailMarkdown: [
              `# "${word}" Not Found`,
              "",
              "No exact entry was returned by `dictionaryapi.dev`.",
              "",
              "Press **Enter** to search Wiktionary directly.",
            ].join("\n"),
            actions: [
              {
                title: "Open on Wiktionary",
                shortcut: "↵",
                onAction: { type: "openUrl", url: wiktionaryUrl },
              },
              {
                title: "Copy Word",
                shortcut: "Ctrl+C",
                onAction: { type: "copy", text: word },
              },
            ],
          },
        ],
      };
    }

    if (res.status < 200 || res.status >= 300) {
      return {
        type: "list",
        placeholder: "Type an English word to define...",
        items: [
          {
            id: "def-http-error",
            title: `Dictionary API error (HTTP ${res.status})`,
            subtitle: "Press Enter to open on Wiktionary",
            accessories: [`HTTP ${res.status}`],
            actions: [
              {
                title: "Open on Wiktionary",
                shortcut: "↵",
                onAction: { type: "openUrl", url: wiktionaryUrl },
              },
            ],
          },
        ],
      };
    }

    const parsed = await res.json();
    const entries: DictionaryEntry[] = Array.isArray(parsed) ? parsed : [];
    if (entries.length === 0) {
      return {
        type: "list",
        placeholder: "Type an English word to define...",
        items: [
          {
            id: "def-empty",
            title: `No definitions returned for "${word}"`,
            subtitle: "Press Enter to search Wiktionary",
            actions: [
              {
                title: "Open on Wiktionary",
                shortcut: "↵",
                onAction: { type: "openUrl", url: wiktionaryUrl },
              },
            ],
          },
        ],
      };
    }

    const primary = entries[0];
    const phonetic = pickPhonetic(primary);
    const overviewMd = buildOverviewMarkdown(entries);
    const firstDefText =
      primary.meanings?.[0]?.definitions?.[0]?.definition ?? primary.word;
    const sourceUrl = primary.sourceUrls?.[0] || wiktionaryUrl;

    const items: ListItem[] = [
      {
        id: `overview:${primary.word}`,
        title: `${primary.word}${phonetic ? `  ${phonetic}` : ""}`,
        subtitle: firstDefText,
        accessories: [
          primary.meanings?.[0]?.partOfSpeech || "overview",
          context.query.trim().length === 0 ? "Clipboard" : "Full Entry",
        ],
        detailMarkdown: overviewMd,
        actions: [
          {
            title: "Copy Top Definition",
            shortcut: "↵",
            onAction: {
              type: "copy",
              text: `${primary.word}: ${firstDefText}`,
            },
          },
          {
            title: "Open on Wiktionary",
            shortcut: "Ctrl+O",
            onAction: { type: "openUrl", url: wiktionaryUrl },
          },
          {
            title: "Copy Full Markdown Entry",
            shortcut: "Ctrl+M",
            onAction: { type: "copy", text: overviewMd },
          },
          {
            title: "Open Source Entry",
            shortcut: "Ctrl+S",
            onAction: { type: "openUrl", url: sourceUrl },
          },
        ],
      },
    ];

    let defCounter = 0;
    for (const entry of entries) {
      for (const meaning of entry.meanings ?? []) {
        const meaningSyns = meaning.synonyms ?? [];
        const meaningAnts = meaning.antonyms ?? [];
        for (const def of meaning.definitions) {
          if (defCounter >= 10) break;
          defCounter += 1;
          const syns = uniqueStrings([...(def.synonyms ?? []), ...meaningSyns], 8);
          const ants = uniqueStrings([...(def.antonyms ?? []), ...meaningAnts], 6);

          const mdLines = [
            `# ${entry.word}${phonetic ? `  \`${phonetic}\`` : ""}`,
            "",
            `**Part of Speech:** *${meaning.partOfSpeech}*`,
            "",
            def.definition,
          ];
          if (def.example) {
            mdLines.push("", `> *"${def.example}"*`);
          }
          if (syns.length > 0) {
            mdLines.push(
              "",
              `**Synonyms:** ${syns.map((s) => `\`${s}\``).join(", ")}`
            );
          }
          if (ants.length > 0) {
            mdLines.push(
              `**Antonyms:** ${ants.map((a) => `\`${a}\``).join(", ")}`
            );
          }

          items.push({
            id: `def:${defCounter}`,
            title: def.definition,
            subtitle: def.example ? `"${def.example}"` : `${entry.word} (${meaning.partOfSpeech})`,
            accessories: [meaning.partOfSpeech],
            detailMarkdown: mdLines.join("\n"),
            actions: [
              {
                title: "Copy Definition",
                shortcut: "↵",
                onAction: {
                  type: "copy",
                  text: `${entry.word} (${meaning.partOfSpeech}): ${def.definition}`,
                },
              },
              {
                title: "Open on Wiktionary",
                shortcut: "Ctrl+O",
                onAction: { type: "openUrl", url: wiktionaryUrl },
              },
            ],
          });
        }
      }
    }

    return {
      type: "list",
      placeholder: "Type an English word to define...",
      items,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      type: "list",
      placeholder: "Type an English word to define...",
      items: [
        {
          id: "def-network-error",
          title: "Unable to reach Dictionary API",
          subtitle: msg,
          accessories: ["Offline"],
          detailMarkdown: [
            "# Dictionary Lookup Failed",
            "",
            `Could not fetch definition for \`${word}\`.`,
            "",
            "```",
            msg,
            "```",
          ].join("\n"),
          actions: [
            {
              title: "Open on Wiktionary",
              shortcut: "↵",
              onAction: { type: "openUrl", url: wiktionaryUrl },
            },
          ],
        },
      ],
    };
  }
}
