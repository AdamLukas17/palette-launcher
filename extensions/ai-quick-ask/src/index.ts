import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
    finishReason?: string;
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

interface ProviderDef {
  id: string;
  name: string;
  badge: string;
  description: string;
  buildUrl: (prompt: string) => string;
  supportsUrlQuery: boolean;
}

const PROVIDERS: ProviderDef[] = [
  {
    id: "gemini-web",
    name: "Gemini Web",
    badge: "Google",
    description: "Open gemini.google.com/app (use Ctrl+C to copy prompt first)",
    buildUrl: () => "https://gemini.google.com/app",
    supportsUrlQuery: false,
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    badge: "OpenAI",
    description: "Launch ChatGPT with your prompt prefilled",
    buildUrl: (prompt) =>
      prompt
        ? `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`
        : "https://chatgpt.com/",
    supportsUrlQuery: true,
  },
  {
    id: "perplexity",
    name: "Perplexity",
    badge: "Web Search AI",
    description: "Ask Perplexity with live cited web answers",
    buildUrl: (prompt) =>
      prompt
        ? `https://www.perplexity.ai/search?q=${encodeURIComponent(prompt)}`
        : "https://www.perplexity.ai/",
    supportsUrlQuery: true,
  },
  {
    id: "claude",
    name: "Claude",
    badge: "Anthropic",
    description: "Start a new Claude conversation with your prompt",
    buildUrl: (prompt) =>
      prompt
        ? `https://claude.ai/new?q=${encodeURIComponent(prompt)}`
        : "https://claude.ai/new",
    supportsUrlQuery: true,
  },
];

async function callGeminiInline(
  prompt: string,
  apiKey: string
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

  try {
    const res = await host.fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-goog-api-key": apiKey.trim(),
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024,
        },
      }),
    });

    const json = (await res.json()) as GeminiGenerateResponse;

    if (res.status < 200 || res.status >= 300) {
      const msg = json.error?.message || `HTTP ${res.status}`;
      return { ok: false, error: msg };
    }

    const parts = json.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!text) {
      const reason = json.candidates?.[0]?.finishReason || "Empty response";
      return { ok: false, error: `No text returned (${reason})` };
    }

    return { ok: true, text };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg };
  }
}

function buildProviderItems(prompt: string): ListItem[] {
  return PROVIDERS.map((provider) => {
    const targetUrl = provider.buildUrl(prompt);
    const mdLines = [
      `# Ask ${provider.name}`,
      "",
      provider.description,
      "",
    ];
    if (prompt) {
      mdLines.push("## Prompt", "", `> ${prompt}`, "");
      if (!provider.supportsUrlQuery) {
        mdLines.push(
          "_Tip: Use **Copy Prompt & Prepare** (`Ctrl+Shift+C`) or **Copy Prompt** (`Ctrl+C`) to paste into Gemini Web immediately._"
        );
      }
    } else {
      mdLines.push("Type a prompt after `ai ` to ask directly or prefill your question.");
    }

    const actions: Action[] = [
      {
        title: `Open ${provider.name}`,
        shortcut: "↵",
        onAction: { type: "openUrl", url: targetUrl },
      },
    ];

    if (prompt) {
      actions.push({
        title: "Copy Prompt to Clipboard",
        shortcut: "Ctrl+C",
        onAction: { type: "copy", text: prompt },
      });
    }

    return {
      id: `provider:${provider.id}`,
      title: prompt ? `Ask ${provider.name}: "${prompt}"` : `Open ${provider.name}`,
      subtitle: provider.description,
      accessories: [provider.badge],
      detailMarkdown: mdLines.join("\n"),
      actions,
    };
  });
}

function buildStandardView(prompt: string, hasApiKey: boolean): ViewResult {
  const items: ListItem[] = [];

  if (prompt) {
    if (hasApiKey) {
      items.push({
        id: "ai-ask-gemini-inline",
        title: `Ask Gemini Inline: "${prompt}"`,
        subtitle: "Press Enter to run gemini-2.0-flash and render the live answer right here",
        accessories: ["Gemini 2.0 Flash", "↵"],
        detailMarkdown: [
          "# Ask Gemini Inline",
          "",
          `> ${prompt}`,
          "",
          "Press **Enter** to generate a live Markdown answer inside this preview pane using your configured `gemini_api_key`.",
        ].join("\n"),
        actions: [
          {
            title: "Ask Gemini Inline",
            shortcut: "↵",
            onAction: { type: "callback", handlerId: `ask_inline:${prompt}` },
          },
          {
            title: "Copy Prompt",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: prompt },
          },
          {
            title: "Open Gemini Web",
            shortcut: "Ctrl+O",
            onAction: { type: "openUrl", url: "https://gemini.google.com/app" },
          },
        ],
      });
    } else {
      items.push({
        id: "ai-copy-and-gemini",
        title: `Copy Prompt & Open Gemini Web`,
        subtitle: `Prompt: "${prompt}" · Add a Gemini API Key in Extensions for inline answers`,
        accessories: ["Gemini Web"],
        detailMarkdown: [
          "# AI Quick Ask",
          "",
          `> ${prompt}`,
          "",
          "Press **Enter** to copy your prompt to the clipboard, or choose any AI web assistant below.",
          "",
          "---",
          "💡 **Want live inline answers here?** Add an optional `gemini_api_key` in Extension Preferences to query **Gemini 2.0 Flash** directly in this pane.",
        ].join("\n"),
        actions: [
          {
            title: "Copy Prompt for Gemini Web",
            shortcut: "↵",
            onAction: { type: "copy", text: prompt },
          },
          {
            title: "Open Gemini Web",
            shortcut: "Ctrl+O",
            onAction: { type: "openUrl", url: "https://gemini.google.com/app" },
          },
        ],
      });
    }
  } else {
    items.push({
      id: "ai-landing",
      title: hasApiKey
        ? "Gemini 2.0 Flash Ready — Type a prompt"
        : "Type a prompt to ask Gemini, ChatGPT, Perplexity, or Claude",
      subtitle: hasApiKey
        ? "Type any question after `ai ` and press Enter for an inline Markdown answer"
        : "Optional: add a Gemini API Key in Extension Preferences for instant inline answers",
      accessories: [hasApiKey ? "API Key Set" : "Web Launch"],
      detailMarkdown: [
        "# AI Quick Ask",
        "",
        hasApiKey
          ? "✅ **Gemini API Key detected** — type your prompt after `ai ` and press **Enter** for a live `gemini-2.0-flash` answer right here."
          : "Launch **Gemini Web**, **ChatGPT**, **Perplexity**, or **Claude** with one keystroke — or configure an optional `gemini_api_key` for inline Markdown answers.",
        "",
        "## Examples",
        "- `ai explain QuickJS memory limits in 3 bullets`",
        "- `ai write a regex for ISO-8601 dates`",
        "- `ai summarize difference between rebase and merge`",
      ].join("\n"),
      actions: [
        {
          title: "Open Gemini Web",
          shortcut: "↵",
          onAction: { type: "openUrl", url: "https://gemini.google.com/app" },
        },
        ...(hasApiKey
          ? [
              {
                title: "Ask Gemini About Clipboard",
                shortcut: "Ctrl+V",
                onAction: { type: "callback" as const, handlerId: "ask_clipboard" },
              },
            ]
          : []),
      ],
    });
  }

  items.push(...buildProviderItems(prompt));

  return {
    type: "list",
    placeholder: hasApiKey
      ? "Ask Gemini inline or launch ChatGPT / Perplexity / Claude..."
      : "Type a prompt for Gemini Web, ChatGPT, Perplexity, or Claude...",
    items,
  };
}

async function runInlineAnswerView(
  prompt: string,
  apiKey: string
): Promise<ViewResult> {
  if (!apiKey) {
    host.toast("Set gemini_api_key in Extensions settings for inline answers", "failure");
    return buildStandardView(prompt, false);
  }

  const result = await callGeminiInline(prompt, apiKey);

  if (!result.ok) {
    const errorItem: ListItem = {
      id: "ai-gemini-error",
      title: "Gemini Inline Request Failed",
      subtitle: result.error,
      accessories: ["Error"],
      detailMarkdown: [
        "# Gemini API Error",
        "",
        "Could not generate an inline answer:",
        "",
        "```",
        result.error,
        "```",
        "",
        "You can retry or open Gemini Web / ChatGPT / Perplexity / Claude below.",
      ].join("\n"),
      actions: [
        {
          title: "Retry Gemini Inline",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: `ask_inline:${prompt}` },
        },
        {
          title: "Copy Prompt",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: prompt },
        },
        {
          title: "Open Gemini Web",
          shortcut: "Ctrl+O",
          onAction: { type: "openUrl", url: "https://gemini.google.com/app" },
        },
      ],
    };

    return {
      type: "list",
      placeholder: "Ask Gemini inline...",
      items: [errorItem, ...buildProviderItems(prompt)],
    };
  }

  const firstLine =
    result.text
      .split("\n")
      .map((l) => l.replace(/^#+\s*/, "").trim())
      .find((l) => l.length > 0) || "Answer ready";
  const previewTitle =
    firstLine.length > 68 ? `${firstLine.slice(0, 68)}…` : firstLine;

  const answerMarkdown = [
    `# Gemini 2.0 Flash`,
    "",
    `> **Prompt:** ${prompt}`,
    "",
    "---",
    "",
    result.text,
  ].join("\n");

  const answerItem: ListItem = {
    id: "ai-gemini-answer",
    title: previewTitle,
    subtitle: `Gemini 2.0 Flash · Press Enter to copy full answer`,
    accessories: ["Gemini", "Answer"],
    detailMarkdown: answerMarkdown,
    actions: [
      {
        title: "Copy Answer",
        shortcut: "↵",
        onAction: { type: "copy", text: result.text },
      },
      {
        title: "Copy Prompt + Answer",
        shortcut: "Ctrl+M",
        onAction: { type: "copy", text: answerMarkdown },
      },
      {
        title: "Regenerate Answer",
        shortcut: "Ctrl+R",
        onAction: { type: "callback", handlerId: `ask_inline:${prompt}` },
      },
      {
        title: "Open Gemini Web",
        shortcut: "Ctrl+O",
        onAction: { type: "openUrl", url: "https://gemini.google.com/app" },
      },
    ],
  };

  return {
    type: "list",
    placeholder: "Ask Gemini inline...",
    items: [answerItem, ...buildProviderItems(prompt)],
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const prompt = context.query.trim();
  const apiKey = (context.preferences["gemini_api_key"] ?? "").trim();

  // Offer instant inline trigger + web launches without burning API quota on every keystroke;
  // pressing Enter on "Ask Gemini Inline" (or invoking callback) executes the live Gemini call.
  return buildStandardView(prompt, apiKey.length > 0);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const apiKey = (context.preferences["gemini_api_key"] ?? "").trim();

  if (handlerId.startsWith("ask_inline:")) {
    const prompt = handlerId.slice("ask_inline:".length).trim();
    if (!prompt) {
      host.toast("Enter a prompt first", "failure");
      return buildStandardView("", apiKey.length > 0);
    }
    return runInlineAnswerView(prompt, apiKey);
  }

  if (handlerId === "ask_clipboard") {
    let clip = "";
    try {
      clip = (await host.clipboard.readText()).trim();
    } catch {
      clip = "";
    }
    if (!clip) {
      host.toast("Clipboard is empty", "failure");
      return buildStandardView("", apiKey.length > 0);
    }
    return runInlineAnswerView(`Explain or summarize this:\n\n${clip}`, apiKey);
  }

  return buildStandardView(context.query.trim(), apiKey.length > 0);
}
