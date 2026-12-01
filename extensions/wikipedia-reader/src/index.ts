import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface WikiSearchHit {
  pageid: number;
  title: string;
  snippet?: string;
  wordcount?: number;
  timestamp?: string;
}

interface WikiSearchResponse {
  query?: {
    search?: WikiSearchHit[];
  };
}

interface WikiSummaryResponse {
  title?: string;
  description?: string;
  extract?: string;
  content_urls?: {
    desktop?: { page?: string };
    mobile?: { page?: string };
  };
  timestamp?: string;
}

const USER_AGENT = "gbook-launcher-wikipedia-reader/1.0";

function cleanHtmlSnippet(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  const part = iso.split("T")[0];
  return part || iso;
}

function buildArticleUrl(title: string): string {
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(
    title.replace(/ /g, "_")
  )}`;
}

async function fetchSummary(title: string): Promise<WikiSummaryResponse | null> {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title.replace(/ /g, "_")
    )}`;
    const res = await host.fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (res.status < 200 || res.status >= 300) {
      return null;
    }
    return (await res.json()) as WikiSummaryResponse;
  } catch {
    return null;
  }
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const trimmed = context.query.trim();

  if (trimmed.length === 0) {
    return {
      type: "list",
      placeholder: "Search Wikipedia articles (e.g. QuickJS, Ada Lovelace)...",
      items: [
        {
          id: "wiki-home",
          title: "Search Wikipedia",
          subtitle: "Type any topic after `wiki ` to read live article summaries",
          accessories: ["Wikipedia"],
          detailMarkdown: [
            "# Wikipedia Reader",
            "",
            "Type any topic, person, concept, or place after `wiki `.",
            "",
            "- The top match automatically loads a full REST summary in this preview pane.",
            "- Press **Enter** to open the full article in your browser.",
            "- Press **Ctrl+C** to copy the summary text.",
          ].join("\n"),
          actions: [
            {
              title: "Open Wikipedia Main Page",
              shortcut: "↵",
              onAction: {
                type: "openUrl",
                url: "https://en.wikipedia.org/wiki/Main_Page",
              },
            },
            {
              title: "Open Random Wikipedia Article",
              shortcut: "Ctrl+R",
              onAction: {
                type: "openUrl",
                url: "https://en.wikipedia.org/wiki/Special:Random",
              },
            },
          ],
        },
      ],
    };
  }

  const webSearchUrl = `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(
    trimmed
  )}`;
  const searchApiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    trimmed
  )}&srlimit=8&utf8=1&format=json`;

  try {
    const res = await host.fetch(searchApiUrl, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (res.status < 200 || res.status >= 300) {
      return {
        type: "list",
        placeholder: "Search Wikipedia articles...",
        items: [
          {
            id: "wiki-http-error",
            title: `Wikipedia API error (HTTP ${res.status})`,
            subtitle: "Press Enter to search on wikipedia.org",
            accessories: [`HTTP ${res.status}`],
            actions: [
              {
                title: "Search on Wikipedia.org",
                shortcut: "↵",
                onAction: { type: "openUrl", url: webSearchUrl },
              },
            ],
          },
        ],
      };
    }

    const data = (await res.json()) as WikiSearchResponse;
    const hits = data.query?.search ?? [];

    if (hits.length === 0) {
      return {
        type: "list",
        placeholder: "Search Wikipedia articles...",
        items: [
          {
            id: "wiki-empty",
            title: `No Wikipedia articles found for "${trimmed}"`,
            subtitle: "Press Enter to try full search on wikipedia.org",
            accessories: ["0 results"],
            actions: [
              {
                title: "Search on Wikipedia.org",
                shortcut: "↵",
                onAction: { type: "openUrl", url: webSearchUrl },
              },
            ],
          },
        ],
      };
    }

    const topSummary = await fetchSummary(hits[0].title);

    const items: ListItem[] = hits.map((hit, idx) => {
      const cleanSnippet = cleanHtmlSnippet(hit.snippet || "");
      const isTopWithSummary = idx === 0 && topSummary !== null;
      const desktopUrl =
        (isTopWithSummary && topSummary?.content_urls?.desktop?.page) ||
        buildArticleUrl(hit.title);
      const mobileUrl =
        (isTopWithSummary && topSummary?.content_urls?.mobile?.page) ||
        `https://en.m.wikipedia.org/wiki/${encodeURIComponent(
          hit.title.replace(/ /g, "_")
        )}`;

      const summaryText =
        (isTopWithSummary && topSummary?.extract?.trim()) ||
        (cleanSnippet ? `${cleanSnippet}…` : "Open article on Wikipedia.");

      const mdLines: string[] = [`# ${hit.title}`, ""];
      if (isTopWithSummary && topSummary?.description) {
        mdLines.push(`> *${topSummary.description}*`, "");
      }
      mdLines.push(summaryText, "");

      const meta: string[] = [];
      if (typeof hit.wordcount === "number") {
        meta.push(`**Length:** ~${hit.wordcount.toLocaleString()} words`);
      }
      const updated = formatDate(
        (isTopWithSummary && topSummary?.timestamp) || hit.timestamp
      );
      if (updated) {
        meta.push(`**Updated:** ${updated}`);
      }
      if (meta.length > 0) {
        mdLines.push("---", meta.join(" · "));
      }
      mdLines.push("", `**Link:** ${desktopUrl}`);

      const accessories: string[] = [];
      if (isTopWithSummary) {
        accessories.push("Summary");
      }
      if (typeof hit.wordcount === "number") {
        accessories.push(`${hit.wordcount.toLocaleString()}w`);
      }

      return {
        id: `wiki:${hit.pageid}`,
        title: hit.title,
        subtitle:
          (isTopWithSummary && topSummary?.description) ||
          cleanSnippet ||
          "Wikipedia article",
        accessories,
        detailMarkdown: mdLines.join("\n"),
        actions: [
          {
            title: "Open Full Article",
            shortcut: "↵",
            onAction: { type: "openUrl", url: desktopUrl },
          },
          {
            title: "Copy Summary",
            shortcut: "Ctrl+C",
            onAction: {
              type: "copy",
              text: `${hit.title}\n\n${summaryText}\n\n${desktopUrl}`,
            },
          },
          {
            title: "Copy Article URL",
            shortcut: "Ctrl+U",
            onAction: { type: "copy", text: desktopUrl },
          },
          {
            title: "Open Mobile Version",
            shortcut: "Ctrl+M",
            onAction: { type: "openUrl", url: mobileUrl },
          },
        ],
      };
    });

    return {
      type: "list",
      placeholder: "Search Wikipedia articles...",
      items,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      type: "list",
      placeholder: "Search Wikipedia articles...",
      items: [
        {
          id: "wiki-network-error",
          title: "Unable to reach Wikipedia",
          subtitle: msg,
          accessories: ["Offline"],
          detailMarkdown: [
            "# Wikipedia Offline",
            "",
            `Could not query Wikipedia for \`${trimmed}\`.`,
            "",
            "```",
            msg,
            "```",
          ].join("\n"),
          actions: [
            {
              title: "Open Wikipedia in Browser",
              shortcut: "↵",
              onAction: { type: "openUrl", url: webSearchUrl },
            },
          ],
        },
      ],
    };
  }
}
