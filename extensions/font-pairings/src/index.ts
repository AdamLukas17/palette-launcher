import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface FontSpec {
  family: string;
  weights: number[];
  fallback: string;
}

interface FontPairing {
  id: string;
  title: string;
  vibe:
    | "Editorial"
    | "Modern SaaS"
    | "Minimal Swiss"
    | "Friendly Consumer"
    | "Luxury Serif"
    | "Brutalist Tech"
    | "Documentation"
    | "Creative Studio";
  display: FontSpec;
  body: FontSpec;
  mono: FontSpec;
  rationale: string;
  tags: string[];
}

const FONT_PAIRINGS: FontPairing[] = [
  {
    id: "playfair-source-jetbrains",
    title: "Playfair Display + Source Sans 3",
    vibe: "Editorial",
    display: { family: "Playfair Display", weights: [600, 700], fallback: "Georgia, serif" },
    body: { family: "Source Sans 3", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "JetBrains Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "High-contrast transitional serif headlines anchored by crisp, neutral humanist body copy.",
    tags: ["magazine", "blog", "journal", "serif", "classic", "article"],
  },
  {
    id: "fraunces-jakarta-plex",
    title: "Fraunces + Plus Jakarta Sans",
    vibe: "Editorial",
    display: { family: "Fraunces", weights: [600, 700], fallback: "Georgia, serif" },
    body: { family: "Plus Jakarta Sans", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "IBM Plex Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Warm soft-serif display character paired with contemporary geometric clarity for modern publications.",
    tags: ["warm", "soft serif", "substack", "essay", "publishing"],
  },
  {
    id: "newsreader-inter-fira",
    title: "Newsreader + Inter",
    vibe: "Editorial",
    display: { family: "Newsreader", weights: [500, 600, 700], fallback: "Georgia, serif" },
    body: { family: "Inter", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "Fira Code", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Optical-size news serif designed for longform reading alongside razor-sharp UI labels.",
    tags: ["news", "longform", "reading", "serif", "clean"],
  },
  {
    id: "jakarta-inter-jetbrains",
    title: "Plus Jakarta Sans + Inter",
    vibe: "Modern SaaS",
    display: { family: "Plus Jakarta Sans", weights: [600, 700, 800], fallback: "system-ui, sans-serif" },
    body: { family: "Inter", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "JetBrains Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Expressive geometric headings with Inter's unmatched tabular figures and small-size legibility.",
    tags: ["saas", "startup", "dashboard", "product", "app", "geometric"],
  },
  {
    id: "outfit-dm-fira",
    title: "Outfit + DM Sans",
    vibe: "Modern SaaS",
    display: { family: "Outfit", weights: [600, 700], fallback: "system-ui, sans-serif" },
    body: { family: "DM Sans", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "Fira Code", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Clean geometric precision with friendly open counters ideal for B2B product marketing and web apps.",
    tags: ["saas", "fintech", "clean", "geometric", "landing"],
  },
  {
    id: "manrope-inter-plex",
    title: "Manrope + Inter",
    vibe: "Modern SaaS",
    display: { family: "Manrope", weights: [600, 700, 800], fallback: "system-ui, sans-serif" },
    body: { family: "Inter", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "IBM Plex Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Semi-condensed modern grotesk headings that scale tightly in hero banners and pricing cards.",
    tags: ["saas", "modern", "b2b", "ai", "product"],
  },
  {
    id: "inter-swiss-jetbrains",
    title: "Inter + Inter (Swiss Grid)",
    vibe: "Minimal Swiss",
    display: { family: "Inter", weights: [600, 700], fallback: "Helvetica Neue, Arial, sans-serif" },
    body: { family: "Inter", weights: [400, 500], fallback: "Helvetica Neue, Arial, sans-serif" },
    mono: { family: "JetBrains Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Disciplined single-family International Typographic Style driven by weight, scale, and negative tracking.",
    tags: ["swiss", "minimal", "helvetica", "grid", "neutral", "clean"],
  },
  {
    id: "work-ibm-plex",
    title: "Work Sans + IBM Plex Sans",
    vibe: "Minimal Swiss",
    display: { family: "Work Sans", weights: [600, 700], fallback: "Helvetica Neue, sans-serif" },
    body: { family: "IBM Plex Sans", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "IBM Plex Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Neo-grotesque poise paired with IBM Plex's engineered neutrality for architectural and enterprise design.",
    tags: ["swiss", "enterprise", "grotesque", "minimal", "design system"],
  },
  {
    id: "archivo-public-roboto",
    title: "Archivo + Public Sans",
    vibe: "Minimal Swiss",
    display: { family: "Archivo", weights: [600, 700], fallback: "Arial, sans-serif" },
    body: { family: "Public Sans", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "Roboto Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Tight grotesque headlines built for high-density signage and civic-grade utilitarian interfaces.",
    tags: ["swiss", "utilitarian", "civic", "grotesk", "poster"],
  },
  {
    id: "nunito-opensans-sourcecode",
    title: "Nunito + Open Sans",
    vibe: "Friendly Consumer",
    display: { family: "Nunito", weights: [700, 800], fallback: "system-ui, sans-serif" },
    body: { family: "Open Sans", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "Source Code Pro", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Rounded, approachable terminals for consumer apps, edtech, wellness, and onboarding flows.",
    tags: ["friendly", "rounded", "consumer", "edtech", "wellness", "mobile"],
  },
  {
    id: "quicksand-lato-fira",
    title: "Quicksand + Lato",
    vibe: "Friendly Consumer",
    display: { family: "Quicksand", weights: [600, 700], fallback: "system-ui, sans-serif" },
    body: { family: "Lato", weights: [400, 700], fallback: "system-ui, sans-serif" },
    mono: { family: "Fira Code", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Airy geometric softness balanced by Lato's semi-rounded humanist warmth for lifestyle products.",
    tags: ["friendly", "lifestyle", "light", "warm", "consumer"],
  },
  {
    id: "poppins-mulish-roboto",
    title: "Poppins + Mulish",
    vibe: "Friendly Consumer",
    display: { family: "Poppins", weights: [600, 700], fallback: "system-ui, sans-serif" },
    body: { family: "Mulish", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "Roboto Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Cheerful circular geometry for headings paired with lighter, spacious body copy for commerce and apps.",
    tags: ["friendly", "ecommerce", "retail", "geometric", "playful"],
  },
  {
    id: "cormorant-montserrat-plex",
    title: "Cormorant Garamond + Montserrat",
    vibe: "Luxury Serif",
    display: { family: "Cormorant Garamond", weights: [500, 600, 700], fallback: "Garamond, serif" },
    body: { family: "Montserrat", weights: [400, 500], fallback: "system-ui, sans-serif" },
    mono: { family: "IBM Plex Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Sculptural hairline serifs contrasted with tracked geometric sans captions for fashion and hospitality.",
    tags: ["luxury", "fashion", "hotel", "boutique", "serif", "elegant"],
  },
  {
    id: "bodoni-jost-spacemono",
    title: "Bodoni Moda + Jost",
    vibe: "Luxury Serif",
    display: { family: "Bodoni Moda", weights: [500, 600, 700], fallback: "Didot, Georgia, serif" },
    body: { family: "Jost", weights: [400, 500], fallback: "Futura, sans-serif" },
    mono: { family: "Space Mono", weights: [400, 700], fallback: "ui-monospace, monospace" },
    rationale: "Dramatic Didone contrast paired with Futura-inspired geometric discipline for gallery and perfume brands.",
    tags: ["luxury", "didone", "gallery", "editorial", "couture", "serif"],
  },
  {
    id: "syne-spacegrotesk-spacemono",
    title: "Syne + Space Grotesk",
    vibe: "Brutalist Tech",
    display: { family: "Syne", weights: [700, 800], fallback: "sans-serif" },
    body: { family: "Space Grotesk", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "Space Mono", weights: [400, 700], fallback: "ui-monospace, monospace" },
    rationale: "Wide avant-garde display proportions with quirky technical ink-trap body glyphs for bold dev brands.",
    tags: ["brutalist", "tech", "web3", "avant-garde", "bold", "experimental"],
  },
  {
    id: "unbounded-archivo-jetbrains",
    title: "Unbounded + Archivo",
    vibe: "Brutalist Tech",
    display: { family: "Unbounded", weights: [600, 700], fallback: "sans-serif" },
    body: { family: "Archivo", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "JetBrains Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Hyper-wide futuristic headlines grounded by crisp neo-grotesque body copy and monospace telemetry.",
    tags: ["brutalist", "futuristic", "hardware", "cyber", "tech", "industrial"],
  },
  {
    id: "plexsans-sourceserif-plexmono",
    title: "IBM Plex Sans + Source Serif 4",
    vibe: "Documentation",
    display: { family: "IBM Plex Sans", weights: [600, 700], fallback: "system-ui, sans-serif" },
    body: { family: "Source Serif 4", weights: [400, 600], fallback: "Georgia, serif" },
    mono: { family: "IBM Plex Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Technical precision in headings and code blocks combined with effortless serif prose for manuals and specs.",
    tags: ["docs", "documentation", "technical", "wiki", "api", "readable"],
  },
  {
    id: "lexend-inter-jetbrains",
    title: "Lexend + Inter",
    vibe: "Documentation",
    display: { family: "Lexend", weights: [600, 700], fallback: "system-ui, sans-serif" },
    body: { family: "Inter", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "JetBrains Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Designed to reduce visual crowding and improve reading fluency across help centers and knowledge bases.",
    tags: ["docs", "accessibility", "a11y", "legible", "knowledge", "guide"],
  },
  {
    id: "bricolage-dm-spacemono",
    title: "Bricolage Grotesque + DM Sans",
    vibe: "Creative Studio",
    display: { family: "Bricolage Grotesque", weights: [600, 700, 800], fallback: "system-ui, sans-serif" },
    body: { family: "DM Sans", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "Space Mono", weights: [400, 700], fallback: "ui-monospace, monospace" },
    rationale: "Playful expressive grotesque character with restrained geometric body text for agencies and portfolios.",
    tags: ["creative", "studio", "agency", "portfolio", "expressive", "design"],
  },
  {
    id: "instrument-serif-sans-jetbrains",
    title: "Instrument Serif + Instrument Sans",
    vibe: "Creative Studio",
    display: { family: "Instrument Serif", weights: [400], fallback: "Georgia, serif" },
    body: { family: "Instrument Sans", weights: [400, 500, 600], fallback: "system-ui, sans-serif" },
    mono: { family: "JetBrains Mono", weights: [400, 500], fallback: "ui-monospace, monospace" },
    rationale: "Condensed editorial serif headlines harmoniously matched with its sibling sans family for design studios.",
    tags: ["creative", "studio", "condensed", "serif", "modern", "portfolio"],
  },
];

function encodeGoogleFamilyParam(spec: FontSpec): string {
  const familyEncoded = spec.family.trim().replace(/\s+/g, "+");
  const uniqueWeights = Array.from(new Set(spec.weights)).sort((a, b) => a - b);
  if (uniqueWeights.length === 1 && uniqueWeights[0] === 400) {
    return `family=${familyEncoded}`;
  }
  return `family=${familyEncoded}:wght@${uniqueWeights.join(";")}`;
}

function collectUniqueSpecs(pairing: FontPairing): FontSpec[] {
  const map = new Map<string, FontSpec>();
  for (const spec of [pairing.display, pairing.body, pairing.mono]) {
    const existing = map.get(spec.family);
    if (existing) {
      existing.weights = Array.from(new Set([...existing.weights, ...spec.weights])).sort(
        (a, b) => a - b
      );
    } else {
      map.set(spec.family, {
        family: spec.family,
        weights: [...spec.weights],
        fallback: spec.fallback,
      });
    }
  }
  return Array.from(map.values());
}

function buildGoogleFontsCssUrl(pairing: FontPairing): string {
  const specs = collectUniqueSpecs(pairing);
  const query = specs.map(encodeGoogleFamilyParam).join("&");
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

function buildHtmlLinkTag(pairing: FontPairing): string {
  const url = buildGoogleFontsCssUrl(pairing);
  return [
    `<link rel="preconnect" href="https://fonts.googleapis.com">`,
    `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`,
    `<link href="${url}" rel="stylesheet">`,
  ].join("\n");
}

function buildCssFontStack(pairing: FontPairing): string {
  return [
    ":root {",
    `  --font-display: "${pairing.display.family}", ${pairing.display.fallback};`,
    `  --font-body: "${pairing.body.family}", ${pairing.body.fallback};`,
    `  --font-mono: "${pairing.mono.family}", ${pairing.mono.fallback};`,
    "}",
  ].join("\n");
}

function buildCssImport(pairing: FontPairing): string {
  const url = buildGoogleFontsCssUrl(pairing);
  return `@import url("${url}");\n\n${buildCssFontStack(pairing)}`;
}

function buildGoogleFontsSpecimenUrl(family: string): string {
  return `https://fonts.google.com/specimen/${family.trim().replace(/\s+/g, "+")}`;
}

function buildGoogleFontsShareUrl(pairing: FontPairing): string {
  const families = collectUniqueSpecs(pairing)
    .map((s) => s.family.trim().replace(/\s+/g, "+"))
    .join("|");
  return `https://fonts.google.com/share?selection.family=${encodeURIComponent(families).replace(/%2B/g, "+").replace(/%7C/g, "|")}`;
}

function buildPairingMarkdown(pairing: FontPairing): string {
  const htmlLink = buildHtmlLinkTag(pairing);
  const cssStack = buildCssFontStack(pairing);

  return [
    `# ${pairing.title}`,
    `**Vibe:** ${pairing.vibe}`,
    "",
    `> ${pairing.rationale}`,
    "",
    "| Role | Font Family | Weights | Fallback |",
    "| :--- | :--- | :---: | :--- |",
    `| **Display** | \`${pairing.display.family}\` | ${pairing.display.weights.join(", ")} | \`${pairing.display.fallback}\` |`,
    `| **Body** | \`${pairing.body.family}\` | ${pairing.body.weights.join(", ")} | \`${pairing.body.fallback}\` |`,
    `| **Mono** | \`${pairing.mono.family}\` | ${pairing.mono.weights.join(", ")} | \`${pairing.mono.fallback}\` |`,
    "",
    "### HTML `<link>`",
    "```html",
    htmlLink,
    "```",
    "",
    "### CSS Variables",
    "```css",
    cssStack,
    "```",
  ].join("\n");
}

function buildPairingActions(pairing: FontPairing): Action[] {
  return [
    {
      title: "Copy Google Fonts <link> HTML",
      shortcut: "Enter",
      onAction: { type: "copy", text: buildHtmlLinkTag(pairing) },
    },
    {
      title: "Copy CSS @import + :root Stack",
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: buildCssImport(pairing) },
    },
    {
      title: "Copy CSS font-family Variables",
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: buildCssFontStack(pairing) },
    },
    {
      title: `Open ${pairing.display.family} on Google Fonts`,
      shortcut: "Ctrl+3",
      onAction: { type: "openUrl", url: buildGoogleFontsSpecimenUrl(pairing.display.family) },
    },
    {
      title: "Open Full Pairing on Google Fonts",
      shortcut: "Ctrl+4",
      onAction: { type: "openUrl", url: buildGoogleFontsShareUrl(pairing) },
    },
  ];
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim().toLowerCase();
  const tokens = query ? query.split(/\s+/).filter(Boolean) : [];

  const filtered = FONT_PAIRINGS.filter((p) => {
    if (tokens.length === 0) return true;
    const hay = [
      p.title,
      p.vibe,
      p.display.family,
      p.body.family,
      p.mono.family,
      p.rationale,
      ...p.tags,
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });

  const items: ListItem[] = filtered.map((p) => ({
    id: p.id,
    title: p.title,
    subtitle: `${p.vibe} · Mono: ${p.mono.family} — ${p.rationale}`,
    accessories: [p.vibe, "HTML ↵"],
    detailMarkdown: buildPairingMarkdown(p),
    actions: buildPairingActions(p),
  }));

  if (items.length === 0) {
    items.push({
      id: "font-no-match",
      title: `No font pairings matching "${ctx.query}"`,
      subtitle:
        "Try vibes: Editorial, Modern SaaS, Minimal Swiss, Friendly, Luxury, Brutalist, Documentation, Studio — or a font name like Inter or Playfair",
      accessories: ["20 Curated"],
      actions: [
        {
          title: "Browse Google Fonts Catalog",
          shortcut: "Enter",
          onAction: { type: "openUrl", url: "https://fonts.google.com" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Search vibe (editorial, saas, swiss, luxury, brutalist, docs, studio) or font name...",
    items,
  };
}
