import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface MyMemoryMatch {
  id?: string | number;
  segment?: string;
  translation?: string;
  quality?: string | number;
  match?: number;
}

interface MyMemoryResponse {
  responseData?: {
    translatedText?: string;
    match?: number;
  };
  responseStatus?: number | string;
  responseDetails?: string;
  matches?: MyMemoryMatch[];
}

interface LangInfo {
  code: string;
  name: string;
  apiCode: string;
  googleCode: string;
}

const LANGUAGES: LangInfo[] = [
  { code: "es", name: "Spanish", apiCode: "es", googleCode: "es" },
  { code: "fr", name: "French", apiCode: "fr", googleCode: "fr" },
  { code: "de", name: "German", apiCode: "de", googleCode: "de" },
  { code: "ja", name: "Japanese", apiCode: "ja", googleCode: "ja" },
  { code: "ko", name: "Korean", apiCode: "ko", googleCode: "ko" },
  { code: "zh", name: "Chinese (Simplified)", apiCode: "zh-CN", googleCode: "zh-CN" },
  { code: "pt", name: "Portuguese", apiCode: "pt", googleCode: "pt" },
  { code: "it", name: "Italian", apiCode: "it", googleCode: "it" },
  { code: "hi", name: "Hindi", apiCode: "hi", googleCode: "hi" },
  { code: "ar", name: "Arabic", apiCode: "ar", googleCode: "ar" },
  { code: "ru", name: "Russian", apiCode: "ru", googleCode: "ru" },
  { code: "en", name: "English", apiCode: "en", googleCode: "en" },
];

const LANG_BY_CODE: Record<string, LangInfo> = {};
const LANG_ALIASES: Record<string, string> = {
  spanish: "es",
  french: "fr",
  german: "de",
  japanese: "ja",
  jp: "ja",
  korean: "ko",
  kr: "ko",
  chinese: "zh",
  mandarin: "zh",
  cn: "zh",
  portuguese: "pt",
  italian: "it",
  hindi: "hi",
  arabic: "ar",
  russian: "ru",
  english: "en",
};

for (const lang of LANGUAGES) {
  LANG_BY_CODE[lang.code] = lang;
}

function resolveLang(token: string): LangInfo | null {
  const lower = token.trim().toLowerCase();
  if (LANG_BY_CODE[lower]) return LANG_BY_CODE[lower];
  const alias = LANG_ALIASES[lower];
  if (alias && LANG_BY_CODE[alias]) return LANG_BY_CODE[alias];
  return null;
}

function parseTranslationQuery(raw: string): {
  source: LangInfo;
  target: LangInfo;
  text: string;
  explicitTarget: boolean;
} {
  const trimmed = raw.trim();
  const defaultEn = LANG_BY_CODE["en"];
  const defaultEs = LANG_BY_CODE["es"];

  if (!trimmed) {
    return { source: defaultEn, target: defaultEs, text: "", explicitTarget: false };
  }

  const parts = trimmed.split(/\s+/);
  const first = parts[0];

  // Support explicit pair like "fr>en bonjour" or "es:en hola"
  const pairMatch = first.match(/^([a-z]+)[>:\-]([a-z]+)$/i);
  if (pairMatch) {
    const src = resolveLang(pairMatch[1]);
    const tgt = resolveLang(pairMatch[2]);
    if (src && tgt) {
      return {
        source: src,
        target: tgt,
        text: parts.slice(1).join(" ").trim(),
        explicitTarget: true,
      };
    }
  }

  const maybeTarget = resolveLang(first);
  if (maybeTarget) {
    const source = maybeTarget.code === "en" ? defaultEs : defaultEn;
    return {
      source,
      target: maybeTarget,
      text: parts.slice(1).join(" ").trim(),
      explicitTarget: true,
    };
  }

  return {
    source: defaultEn,
    target: defaultEs,
    text: trimmed,
    explicitTarget: false,
  };
}

function buildGoogleTranslateUrl(
  sourceCode: string,
  targetCode: string,
  text: string
): string {
  return `https://translate.google.com/?sl=${encodeURIComponent(
    sourceCode
  )}&tl=${encodeURIComponent(targetCode)}&text=${encodeURIComponent(
    text
  )}&op=translate`;
}

function buildLanguageGuide(): ViewResult {
  const tableRows = LANGUAGES.map(
    (l) => `| \`${l.code}\` | ${l.name} | \`tr ${l.code} hello world\` |`
  );
  const guideMd = [
    "# Quick Translator",
    "",
    "Translate text instantly using `tr <lang> <text>` or `tr <src>><tgt> <text>`.",
    "Omit `<text>` (e.g. `tr ja`) to translate your current clipboard!",
    "",
    "| Code | Language | Example |",
    "| --- | --- | --- |",
    ...tableRows,
  ].join("\n");

  const items: ListItem[] = [
    {
      id: "tr-guide",
      title: "Type `tr <lang> <text>` to translate",
      subtitle: "Examples: `tr es hello how are you`, `tr ja good morning`, `tr fr>en merci`",
      accessories: ["12 Languages"],
      detailMarkdown: guideMd,
      actions: [
        {
          title: "Open Google Translate",
          shortcut: "↵",
          onAction: { type: "openUrl", url: "https://translate.google.com/" },
        },
        {
          title: "Copy Example (`tr es hello how are you`)",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: "tr es hello how are you" },
        },
      ],
    },
    ...LANGUAGES.map((lang) => ({
      id: `tr-lang:${lang.code}`,
      title: `${lang.name} (\`${lang.code}\`)`,
      subtitle: `Usage: tr ${lang.code} <text> — or copy text and type "tr ${lang.code}"`,
      accessories: [lang.code.toUpperCase()],
      detailMarkdown: guideMd,
      actions: [
        {
          title: `Open Google Translate → ${lang.name}`,
          shortcut: "↵",
          onAction: {
            type: "openUrl" as const,
            url: buildGoogleTranslateUrl("auto", lang.googleCode, ""),
          },
        },
      ],
    })),
  ];

  return {
    type: "list",
    placeholder: "Translate: tr es hello, tr ja good morning, tr fr (clipboard)...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const trimmed = context.query.trim();
  if (trimmed.length === 0) {
    return buildLanguageGuide();
  }

  const parsed = parseTranslationQuery(trimmed);
  const textToTranslate = parsed.text;

  if (!textToTranslate) {
    return {
      type: "list",
      placeholder: `Type text to translate to ${parsed.target.name}...`,
      items: [
        {
          id: "tr-need-text",
          title: `Translate Clipboard to ${parsed.target.name} (${parsed.target.code})`,
          subtitle: "Press Enter to send clipboard text, or keep typing a phrase",
          accessories: [`${parsed.source.code} → ${parsed.target.code}`, "↵"],
          detailMarkdown: [
            `# Translate to ${parsed.target.name}`,
            "",
            "For your privacy, clipboard contents are **never** sent to the translation API automatically.",
            "",
            `- Press **Enter** to explicitly translate your current clipboard to **${parsed.target.name}**.`,
            `- Or type a phrase directly: \`tr ${parsed.target.code} good morning\``,
          ].join("\n"),
          actions: [
            {
              title: `Translate Clipboard to ${parsed.target.name}`,
              shortcut: "↵",
              onAction: {
                type: "callback",
                handlerId: `translate_clipboard:${parsed.source.code}:${parsed.target.code}`,
              },
            },
            {
              title: "Open Google Translate",
              shortcut: "Ctrl+G",
              onAction: {
                type: "openUrl",
                url: buildGoogleTranslateUrl(
                  parsed.source.googleCode,
                  parsed.target.googleCode,
                  ""
                ),
              },
            },
          ],
        },
      ],
    };
  }

  return performTranslation(parsed.source, parsed.target, textToTranslate, false, trimmed);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  if (handlerId.startsWith("translate_clipboard:")) {
    const [, srcCode, tgtCode] = handlerId.split(":");
    const src = resolveLang(srcCode || "en") ?? LANG_BY_CODE["en"];
    const tgt = resolveLang(tgtCode || "es") ?? LANG_BY_CODE["es"];
    const clip = (await host.clipboard.readText()).trim().slice(0, 500);
    if (!clip) {
      host.toast("Clipboard is empty or marked sensitive", "failure");
      return buildLanguageGuide();
    }
    return performTranslation(src, tgt, clip, true, context.query);
  }
  return search(context);
}

async function performTranslation(
  sourceLang: LangInfo,
  targetLang: LangInfo,
  textToTranslate: string,
  fromClipboard: boolean,
  trimmed: string
): Promise<ViewResult> {
  const parsed = { source: sourceLang, target: targetLang };

  const googleUrl = buildGoogleTranslateUrl(
    parsed.target.code === "en" && !trimmed.includes(">")
      ? "auto"
      : parsed.source.googleCode,
    parsed.target.googleCode,
    textToTranslate
  );

  const langPair = `${parsed.source.apiCode}|${parsed.target.apiCode}`;
  const apiUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    textToTranslate
  )}&langpair=${encodeURIComponent(langPair)}`;

  try {
    const res = await host.fetch(apiUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent": "gbook-launcher-quick-translator/1.0",
      },
    });
    if (res.status < 200 || res.status >= 300) {
      return {
        type: "list",
        placeholder: "Translate text...",
        items: [
          {
            id: "tr-http-error",
            title: `Translation API error (HTTP ${res.status})`,
            subtitle: "Press Enter to open in Google Translate",
            accessories: [`HTTP ${res.status}`],
            actions: [
              {
                title: "Open in Google Translate",
                shortcut: "↵",
                onAction: { type: "openUrl", url: googleUrl },
              },
            ],
          },
        ],
      };
    }

    const data = (await res.json()) as MyMemoryResponse;
    const translated = data.responseData?.translatedText?.trim();
    const statusNum = Number(data.responseStatus ?? 200);

    if (!translated || statusNum >= 400) {
      return {
        type: "list",
        placeholder: "Translate text...",
        items: [
          {
            id: "tr-api-msg",
            title: "Translation unavailable from MyMemory",
            subtitle: data.responseDetails || "Press Enter to translate in Google Translate",
            accessories: ["Fallback"],
            actions: [
              {
                title: "Open in Google Translate",
                shortcut: "↵",
                onAction: { type: "openUrl", url: googleUrl },
              },
            ],
          },
        ],
      };
    }

    const altTranslations: string[] = [];
    const seen = new Set<string>([translated.toLowerCase()]);
    for (const m of data.matches ?? []) {
      const candidate = m.translation?.trim();
      if (candidate && !seen.has(candidate.toLowerCase())) {
        seen.add(candidate.toLowerCase());
        altTranslations.push(candidate);
        if (altTranslations.length >= 4) break;
      }
    }

    const mdLines: string[] = [
      `# ${translated}`,
      "",
      `- **Direction:** ${parsed.source.name} (\`${parsed.source.code}\`) → ${parsed.target.name} (\`${parsed.target.code}\`)`,
      `- **Original${fromClipboard ? " (Clipboard)" : ""}:** ${textToTranslate}`,
    ];
    if (altTranslations.length > 0) {
      mdLines.push("", "## Alternative Translations", "");
      altTranslations.forEach((alt) => {
        mdLines.push(`- ${alt}`);
      });
    }
    const detailMarkdown = mdLines.join("\n");

    const items: ListItem[] = [
      {
        id: "tr-primary",
        title: translated,
        subtitle: `${parsed.source.name} → ${parsed.target.name}: "${textToTranslate}"`,
        accessories: [
          `${parsed.source.code.toUpperCase()} → ${parsed.target.code.toUpperCase()}`,
          ...(fromClipboard ? ["Clipboard"] : []),
        ],
        detailMarkdown,
        actions: [
          {
            title: "Copy Translation",
            shortcut: "↵",
            onAction: { type: "copy", text: translated },
          },
          {
            title: "Open in Google Translate",
            shortcut: "Ctrl+O",
            onAction: { type: "openUrl", url: googleUrl },
          },
          {
            title: "Copy Original + Translation",
            shortcut: "Ctrl+C",
            onAction: {
              type: "copy",
              text: `${textToTranslate}\n→ ${translated}`,
            },
          },
        ],
      },
    ];

    altTranslations.forEach((alt, idx) => {
      items.push({
        id: `tr-alt:${idx}`,
        title: alt,
        subtitle: `Alternative translation (${parsed.target.name})`,
        accessories: ["Alt"],
        detailMarkdown,
        actions: [
          {
            title: "Copy Alternative Translation",
            shortcut: "↵",
            onAction: { type: "copy", text: alt },
          },
          {
            title: "Open in Google Translate",
            shortcut: "Ctrl+O",
            onAction: { type: "openUrl", url: googleUrl },
          },
        ],
      });
    });

    return {
      type: "list",
      placeholder: "Translate: tr es hello, tr ja good morning, tr fr (clipboard)...",
      items,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      type: "list",
      placeholder: "Translate text...",
      items: [
        {
          id: "tr-network-error",
          title: "Unable to reach translation service",
          subtitle: msg,
          accessories: ["Offline"],
          detailMarkdown: [
            "# Translation Offline",
            "",
            `Could not translate \`${textToTranslate}\`.`,
            "",
            "```",
            msg,
            "```",
            "",
            "Press **Enter** to open Google Translate in your browser.",
          ].join("\n"),
          actions: [
            {
              title: "Open in Google Translate",
              shortcut: "↵",
              onAction: { type: "openUrl", url: googleUrl },
            },
            {
              title: "Copy Original Text",
              shortcut: "Ctrl+C",
              onAction: { type: "copy", text: textToTranslate },
            },
          ],
        },
      ],
    };
  }
}
