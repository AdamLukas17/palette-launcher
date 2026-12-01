import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface SiteDefinition {
  alias: string;
  name: string;
  category: string;
  urlTemplate: string;
  homeUrl: string;
  custom?: boolean;
}

const STORAGE_KEY = "site_search_custom_v1";

const BUILTIN_SITES: SiteDefinition[] = [
  {
    alias: "amz",
    name: "Amazon",
    category: "Shopping",
    urlTemplate: "https://www.amazon.com/s?k={q}",
    homeUrl: "https://www.amazon.com",
  },
  {
    alias: "r",
    name: "Reddit",
    category: "Community",
    urlTemplate: "https://www.reddit.com/search/?q={q}",
    homeUrl: "https://www.reddit.com",
  },
  {
    alias: "map",
    name: "Google Maps",
    category: "Navigation",
    urlTemplate: "https://www.google.com/maps/search/{q}",
    homeUrl: "https://maps.google.com",
  },
  {
    alias: "sp",
    name: "Spotify",
    category: "Music",
    urlTemplate: "https://open.spotify.com/search/{q}",
    homeUrl: "https://open.spotify.com",
  },
  {
    alias: "drive",
    name: "Google Drive",
    category: "Workspace",
    urlTemplate: "https://drive.google.com/drive/search?q={q}",
    homeUrl: "https://drive.google.com",
  },
  {
    alias: "mail",
    name: "Gmail",
    category: "Workspace",
    urlTemplate: "https://mail.google.com/mail/u/0/#search/{q}",
    homeUrl: "https://mail.google.com",
  },
  {
    alias: "imdb",
    name: "IMDb",
    category: "Entertainment",
    urlTemplate: "https://www.imdb.com/find/?q={q}",
    homeUrl: "https://www.imdb.com",
  },
  {
    alias: "ebay",
    name: "eBay",
    category: "Shopping",
    urlTemplate: "https://www.ebay.com/sch/i.html?_nkw={q}",
    homeUrl: "https://www.ebay.com",
  },
  {
    alias: "scholar",
    name: "Google Scholar",
    category: "Research",
    urlTemplate: "https://scholar.google.com/scholar?q={q}",
    homeUrl: "https://scholar.google.com",
  },
  {
    alias: "news",
    name: "Google News",
    category: "News",
    urlTemplate: "https://news.google.com/search?q={q}",
    homeUrl: "https://news.google.com",
  },
  {
    alias: "photos",
    name: "Google Photos",
    category: "Media",
    urlTemplate: "https://photos.google.com/search/{q}",
    homeUrl: "https://photos.google.com",
  },
  {
    alias: "docs",
    name: "Google Docs",
    category: "Workspace",
    urlTemplate: "https://docs.google.com/document/u/0/?q={q}",
    homeUrl: "https://docs.google.com",
  },
];

function extractOrigin(url: string): string {
  const match = url.match(/^(https?:\/\/[^/]+)/i);
  return match ? match[1] : url;
}

function buildSearchUrl(site: SiteDefinition, term: string): string {
  const encoded = encodeURIComponent(term);
  if (site.urlTemplate.includes("{q}")) {
    return site.urlTemplate.replace(/\{q\}/g, encoded);
  }
  return `${site.urlTemplate}${encoded}`;
}

async function loadCustomSites(): Promise<SiteDefinition[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (s): s is SiteDefinition =>
          typeof s === "object" &&
          s !== null &&
          typeof s.alias === "string" &&
          typeof s.name === "string" &&
          typeof s.urlTemplate === "string"
      )
      .map((s) => ({
        alias: s.alias.toLowerCase(),
        name: s.name,
        category: "Custom",
        urlTemplate: s.urlTemplate,
        homeUrl: typeof s.homeUrl === "string" ? s.homeUrl : extractOrigin(s.urlTemplate),
        custom: true,
      }));
  } catch {
    return [];
  }
}

async function saveCustomSites(sites: SiteDefinition[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(sites));
}

function mergeSites(customSites: SiteDefinition[]): SiteDefinition[] {
  const customAliases = new Set(customSites.map((s) => s.alias.toLowerCase()));
  const filteredBuiltins = BUILTIN_SITES.filter(
    (s) => !customAliases.has(s.alias.toLowerCase())
  );
  return [...customSites, ...filteredBuiltins];
}

function buildSiteItem(site: SiteDefinition, searchTerm: string, isExactMatch: boolean): ListItem {
  const hasTerm = searchTerm.length > 0;
  const targetUrl = hasTerm ? buildSearchUrl(site, searchTerm) : site.homeUrl;

  const actions = [
    {
      title: hasTerm ? `Search ${site.name}` : `Open ${site.name}`,
      shortcut: "↵",
      onAction: { type: "openUrl" as const, url: targetUrl },
    },
    {
      title: "Copy URL",
      shortcut: "Ctrl+C",
      onAction: { type: "copy" as const, text: targetUrl },
    },
    ...(hasTerm
      ? [
          {
            title: `Open ${site.name} Homepage`,
            shortcut: "Ctrl+H",
            onAction: { type: "openUrl" as const, url: site.homeUrl },
          },
        ]
      : []),
    ...(site.custom
      ? [
          {
            title: "Remove Custom Site",
            shortcut: "Ctrl+D",
            onAction: { type: "callback" as const, handlerId: `delete:${site.alias}` },
          },
        ]
      : []),
  ];

  return {
    id: `site-${site.alias}-${hasTerm ? "q" : "home"}`,
    title: hasTerm ? `Search ${site.name} for "${searchTerm}"` : `${site.name}`,
    subtitle: hasTerm
      ? targetUrl
      : `Prefix: site ${site.alias} <query>  ·  ${site.homeUrl}`,
    accessories: [
      site.alias,
      site.custom ? "Custom" : site.category,
      ...(isExactMatch ? ["↵"] : []),
    ],
    detailMarkdown: [
      `# ${site.name}`,
      "",
      `- **Shortcut Prefix:** \`site ${site.alias} <query>\``,
      `- **Category:** ${site.custom ? "Custom" : site.category}`,
      `- **Destination URL:** \`${targetUrl}\``,
      "",
      hasTerm
        ? `Press **Enter** to search **${site.name}** for \`${searchTerm}\`.`
        : `Type \`site ${site.alias} your query\` to jump straight to search results, or press **Enter** to open ${site.name}.`,
    ].join("\n"),
    actions,
  };
}

function buildListView(customSites: SiteDefinition[], query: string): ViewResult {
  const allSites = mergeSites(customSites);
  const trimmed = query.trim();
  const items: ListItem[] = [];

  // Custom site creation: "add <alias> | <Name> | <URL template>"
  const addMatch = trimmed.match(/^add\s+([a-zA-Z0-9_-]+)\s*\|\s*([^|]+)\|\s*(https?:\/\/\S+)$/i);
  if (addMatch) {
    const alias = addMatch[1].trim().toLowerCase();
    const name = addMatch[2].trim();
    const urlTemplate = addMatch[3].trim();
    const sampleUrl = buildSearchUrl(
      { alias, name, category: "Custom", urlTemplate, homeUrl: extractOrigin(urlTemplate) },
      "example"
    );

    items.push({
      id: "action-add-site",
      title: `Save Custom Site: ${name} (prefix "${alias}")`,
      subtitle: urlTemplate,
      accessories: ["New Site", "↵"],
      detailMarkdown: [
        `# Add Custom Search Site`,
        "",
        `- **Alias:** \`${alias}\``,
        `- **Name:** ${name}`,
        `- **Template:** \`${urlTemplate}\``,
        `- **Preview URL:** \`${sampleUrl}\``,
        "",
        `After saving, type \`site ${alias} <query>\` to search immediately.`,
      ].join("\n"),
      actions: [
        {
          title: "Save Custom Site",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `add:${alias}|${name}|${urlTemplate}`,
          },
        },
        {
          title: "Test Preview URL",
          shortcut: "Ctrl+O",
          onAction: { type: "openUrl", url: sampleUrl },
        },
      ],
    });
  } else if (/^add(?:\s|$)/i.test(trimmed)) {
    items.push({
      id: "hint-add-site",
      title: "Add Custom Search Site",
      subtitle: "Syntax: site add <alias> | <Name> | <https://example.com/search?q={q}>",
      accessories: ["Syntax"],
      detailMarkdown: [
        "# Add a Custom Site Search",
        "",
        "Format:",
        "```",
        "site add <alias> | <Name> | <URL with {q}>",
        "```",
        "",
        "Examples:",
        "- `site add wiki | Wikipedia | https://en.wikipedia.org/w/index.php?search={q}`",
        "- `site add yt | YouTube | https://www.youtube.com/results?search_query={q}`",
        "- `site add wolfram | WolframAlpha | https://www.wolframalpha.com/input?i={q}`",
      ].join("\n"),
      actions: [
        {
          title: "Copy Example Command",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: "site add wiki | Wikipedia | https://en.wikipedia.org/w/index.php?search={q}",
          },
        },
      ],
    });
  }

  if (trimmed.length === 0) {
    for (const site of allSites) {
      items.push(buildSiteItem(site, "", false));
    }
    items.push({
      id: "help-custom-site",
      title: "Tip: Add Your Own Custom Site",
      subtitle: "Type: site add wiki | Wikipedia | https://en.wikipedia.org/w/index.php?search={q}",
      accessories: ["Custom"],
      detailMarkdown: [
        "# Site Search Shortcuts",
        "",
        "| Prefix | Site | Example |",
        "| :--- | :--- | :--- |",
        ...allSites.map((s) => `| \`${s.alias}\` | ${s.name} | \`site ${s.alias} query\` |`),
        "",
        "Add your own anytime with:",
        "`site add <alias> | <Name> | <https://site.com/search?q={q}>`",
      ].join("\n"),
      actions: [
        {
          title: "Copy Custom Site Example",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: "site add wiki | Wikipedia | https://en.wikipedia.org/w/index.php?search={q}",
          },
        },
      ],
    });

    return {
      type: "list",
      placeholder: "e.g. 'r mechanical keyboards', 'map coffee nearby', 'amz usb-c hub'",
      items,
    };
  }

  if (addMatch) {
    return {
      type: "list",
      placeholder: "Press Enter to save custom site...",
      items,
    };
  }

  // Split first token vs remainder
  const spaceIdx = trimmed.indexOf(" ");
  const firstToken = (spaceIdx >= 0 ? trimmed.slice(0, spaceIdx) : trimmed).toLowerCase();
  const restQuery = spaceIdx >= 0 ? trimmed.slice(spaceIdx + 1).trim() : "";

  const exactSite = allSites.find((s) => s.alias.toLowerCase() === firstToken);

  if (exactSite) {
    items.push(buildSiteItem(exactSite, restQuery, true));
    // Also show quick alternatives if user provided a search term
    if (restQuery.length > 0) {
      for (const other of allSites) {
        if (other.alias !== exactSite.alias) {
          items.push(buildSiteItem(other, restQuery, false));
        }
      }
    }
  } else {
    // Check if query matches site aliases/names when single token
    const matchingSites = allSites.filter(
      (s) =>
        s.alias.toLowerCase().includes(firstToken) ||
        s.name.toLowerCase().includes(trimmed.toLowerCase()) ||
        s.category.toLowerCase().includes(trimmed.toLowerCase())
    );

    if (spaceIdx < 0 && matchingSites.length > 0) {
      for (const site of matchingSites) {
        items.push(buildSiteItem(site, "", false));
      }
      // Also allow searching all sites for this single word
      for (const site of allSites) {
        if (!matchingSites.includes(site)) {
          items.push(buildSiteItem(site, trimmed, false));
        }
      }
    } else {
      // Treat entire query as search term across all sites
      for (const site of allSites) {
        items.push(buildSiteItem(site, trimmed, false));
      }
    }
  }

  return {
    type: "list",
    placeholder: "e.g. 'r mechanical keyboards', 'map coffee nearby', 'amz usb-c hub'",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const customSites = await loadCustomSites();
  return buildListView(customSites, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const customSites = await loadCustomSites();

  if (handlerId.startsWith("add:")) {
    const parts = handlerId.slice(4).split("|");
    if (parts.length < 3) {
      host.toast("Invalid site definition", "failure");
      return buildListView(customSites, context.query);
    }
    const alias = parts[0].trim().toLowerCase();
    const name = parts[1].trim();
    const urlTemplate = parts.slice(2).join("|").trim();

    if (!alias || !name || !/^https?:\/\//i.test(urlTemplate)) {
      host.toast("Invalid alias, name, or URL", "failure");
      return buildListView(customSites, context.query);
    }

    const newSite: SiteDefinition = {
      alias,
      name,
      category: "Custom",
      urlTemplate,
      homeUrl: extractOrigin(urlTemplate),
      custom: true,
    };

    const updated = [
      newSite,
      ...customSites.filter((s) => s.alias.toLowerCase() !== alias),
    ];
    await saveCustomSites(updated);
    host.toast(`Saved custom site "${name}" (${alias})`, "success");
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("delete:")) {
    const targetAlias = handlerId.slice(7).toLowerCase();
    const updated = customSites.filter((s) => s.alias.toLowerCase() !== targetAlias);
    await saveCustomSites(updated);
    host.toast(`Removed custom site "${targetAlias}"`, "success");
    return buildListView(updated, "");
  }

  return buildListView(customSites, context.query);
}
