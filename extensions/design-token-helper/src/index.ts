import type {
  ListItem,
  PluginContext,
  ViewResult,
} from "@gbook-launcher/api";

type TokenCategory =
  | "color"
  | "space"
  | "radius"
  | "shadow"
  | "typography"
  | "motion"
  | "opacity"
  | "size";

interface CategoryMeta {
  category: TokenCategory;
  cssPrefix: string;
  figmaRoot: string;
  androidPrefix: string;
  androidTag: string;
  w3cType: string;
  sampleValue: string;
  tailwindPrefix: string;
}

interface GeneratedTokens {
  concept: string;
  meta: CategoryMeta;
  cssVar: string;
  cssRule: string;
  composeName: string;
  composeDecl: string;
  figmaPath: string;
  tailwindKey: string;
  tailwindUtility: string;
  w3cJson: string;
  androidName: string;
  androidXmlLine: string;
}

const CATEGORY_CONFIG: Record<TokenCategory, CategoryMeta> = {
  color: {
    category: "color",
    cssPrefix: "color",
    figmaRoot: "Color",
    androidPrefix: "color",
    androidTag: "color",
    w3cType: "color",
    sampleValue: "{ref.palette.primary.500}",
    tailwindPrefix: "bg",
  },
  space: {
    category: "space",
    cssPrefix: "space",
    figmaRoot: "Spacing",
    androidPrefix: "space",
    androidTag: "dimen",
    w3cType: "dimension",
    sampleValue: "16px",
    tailwindPrefix: "p",
  },
  radius: {
    category: "radius",
    cssPrefix: "radius",
    figmaRoot: "Radius",
    androidPrefix: "radius",
    androidTag: "dimen",
    w3cType: "dimension",
    sampleValue: "12px",
    tailwindPrefix: "rounded",
  },
  shadow: {
    category: "shadow",
    cssPrefix: "elevation",
    figmaRoot: "Elevation",
    androidPrefix: "elevation",
    androidTag: "dimen",
    w3cType: "shadow",
    sampleValue: "0 4px 12px rgba(15, 23, 42, 0.12)",
    tailwindPrefix: "shadow",
  },
  typography: {
    category: "typography",
    cssPrefix: "type",
    figmaRoot: "Typography",
    androidPrefix: "text",
    androidTag: "dimen",
    w3cType: "typography",
    sampleValue: "16px",
    tailwindPrefix: "text",
  },
  motion: {
    category: "motion",
    cssPrefix: "motion",
    figmaRoot: "Motion",
    androidPrefix: "motion",
    androidTag: "integer",
    w3cType: "duration",
    sampleValue: "250ms",
    tailwindPrefix: "duration",
  },
  opacity: {
    category: "opacity",
    cssPrefix: "opacity",
    figmaRoot: "Opacity",
    androidPrefix: "alpha",
    androidTag: "item",
    w3cType: "number",
    sampleValue: "0.72",
    tailwindPrefix: "opacity",
  },
  size: {
    category: "size",
    cssPrefix: "size",
    figmaRoot: "Size",
    androidPrefix: "size",
    androidTag: "dimen",
    w3cType: "dimension",
    sampleValue: "40px",
    tailwindPrefix: "w",
  },
};

const COMPONENT_WORDS = new Set([
  "button",
  "btn",
  "card",
  "input",
  "field",
  "modal",
  "dialog",
  "sheet",
  "drawer",
  "badge",
  "chip",
  "pill",
  "tag",
  "nav",
  "navbar",
  "sidebar",
  "tab",
  "tabs",
  "menu",
  "popover",
  "tooltip",
  "toast",
  "snackbar",
  "banner",
  "alert",
  "avatar",
  "icon",
  "switch",
  "toggle",
  "checkbox",
  "radio",
  "slider",
  "fab",
  "header",
  "footer",
  "list",
  "row",
  "item",
  "surface",
  "panel",
  "overlay",
  "backdrop",
  "divider",
  "table",
  "code",
]);

const STOP_WORDS = new Set(["the", "a", "an", "for", "of", "with", "in", "to"]);

const EXPAND_ABBR: Record<string, string> = {
  btn: "button",
  bg: "background",
  fg: "foreground",
  txt: "text",
  bdr: "border",
  rad: "radius",
  pad: "padding",
  elev: "elevation",
  nav: "nav",
};

const COMPACT_CSS: Record<string, string> = {
  background: "bg",
  foreground: "fg",
};

const CATEGORY_REDUNDANT_TAILWIND = new Set(["color", "background", "bg", "colour"]);

const EXAMPLE_CONCEPTS = [
  "primary button hover background",
  "card border subtle",
  "error text on dark",
  "modal corner radius",
  "fab shadow elevation",
  "input focus ring border",
];

function tokenizeConcept(raw: string): string[] {
  const spaced = raw
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase();

  if (!spaced) return [];

  const rawWords = spaced.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const w of rawWords) {
    if (STOP_WORDS.has(w)) continue;
    const expanded = EXPAND_ABBR[w] ?? w;
    if (out[out.length - 1] !== expanded) {
      out.push(expanded);
    }
  }
  return out;
}

function detectCategory(words: string[]): TokenCategory {
  const set = new Set(words);
  const joined = words.join(" ");

  if (
    set.has("radius") ||
    set.has("corner") ||
    set.has("rounded") ||
    set.has("pill")
  ) {
    if (!set.has("background") && !set.has("border") && !set.has("color") && !set.has("text")) {
      return "radius";
    }
    if (set.has("radius") || set.has("corner")) return "radius";
  }

  if (set.has("shadow") || set.has("elevation") || set.has("glow")) {
    return "shadow";
  }

  if (
    set.has("duration") ||
    set.has("easing") ||
    set.has("ease") ||
    set.has("motion") ||
    set.has("spring") ||
    set.has("transition") ||
    set.has("delay")
  ) {
    return "motion";
  }

  if (
    set.has("font") ||
    set.has("typography") ||
    set.has("tracking") ||
    set.has("weight") ||
    joined.includes("line height") ||
    joined.includes("letter spacing")
  ) {
    return "typography";
  }

  if (set.has("opacity") || set.has("alpha")) {
    return "opacity";
  }

  if (
    set.has("spacing") ||
    set.has("space") ||
    set.has("padding") ||
    set.has("margin") ||
    set.has("gap") ||
    set.has("gutter") ||
    set.has("inset")
  ) {
    return "space";
  }

  if (
    (set.has("width") || set.has("height") || set.has("size")) &&
    !set.has("color") &&
    !set.has("background") &&
    !set.has("text")
  ) {
    return "size";
  }

  return "color";
}

function titleCase(word: string): string {
  if (!word) return "";
  return word[0].toUpperCase() + word.slice(1).toLowerCase();
}

function toCamelCase(words: string[]): string {
  if (words.length === 0) return "token";
  return words
    .map((w, idx) => (idx === 0 ? w.toLowerCase() : titleCase(w)))
    .join("");
}

function stripCategoryWord(words: string[], category: TokenCategory): string[] {
  const removable: Record<TokenCategory, Set<string>> = {
    color: new Set(["color", "colour"]),
    space: new Set(["space", "spacing"]),
    radius: new Set(["radius", "corner"]),
    shadow: new Set(["shadow", "elevation"]),
    typography: new Set(["typography", "type"]),
    motion: new Set(["motion"]),
    opacity: new Set(["opacity", "alpha"]),
    size: new Set(["size"]),
  };
  const filtered = words.filter((w) => !removable[category].has(w));
  return filtered.length > 0 ? filtered : words;
}

function buildFigmaPath(words: string[], meta: CategoryMeta): string {
  // Organize semantically: <Root>/<Component>/<Remaining without redundant "background" if color>
  const core = stripCategoryWord(words, meta.category);
  const compIdx = core.findIndex((w) => COMPONENT_WORDS.has(w));

  let ordered: string[];
  if (compIdx > 0) {
    const comp = core[compIdx];
    const rest = core.filter((_, i) => i !== compIdx);
    ordered = [comp, ...rest];
  } else {
    ordered = [...core];
  }

  // Combine "on" + "dark"/"light"/"surface"/"primary" into a clean single segment like "OnDark"
  const merged: string[] = [];
  for (let i = 0; i < ordered.length; i++) {
    if (ordered[i] === "on" && i + 1 < ordered.length) {
      merged.push(`On ${titleCase(ordered[i + 1])}`);
      i++;
    } else if (
      meta.category === "color" &&
      ordered[i] === "background" &&
      ordered.length >= 3
    ) {
      // Omit trailing redundant "Background" in Figma fill path if component + variant + state are already present
      continue;
    } else {
      merged.push(titleCase(ordered[i]));
    }
  }

  return [meta.figmaRoot, ...merged].join("/");
}

function buildTailwindKey(words: string[], meta: CategoryMeta): { key: string; utility: string } {
  const core = stripCategoryWord(words, meta.category);
  let twPrefix = meta.tailwindPrefix;

  if (meta.category === "color") {
    if (core.includes("text") || core.includes("foreground") || core.includes("ink")) {
      twPrefix = "text";
    } else if (core.includes("border") || core.includes("stroke") || core.includes("ring")) {
      twPrefix = "border";
    } else {
      twPrefix = "bg";
    }
  }

  const trimmed =
    meta.category === "color" && core.length >= 3
      ? core.filter((w) => !CATEGORY_REDUNDANT_TAILWIND.has(w))
      : core;
  const finalWords = trimmed.length > 0 ? trimmed : core;
  const key = finalWords.join("-");
  return {
    key,
    utility: `${twPrefix}-${key}`,
  };
}

function buildW3cJson(words: string[], meta: CategoryMeta, concept: string): string {
  const core = stripCategoryWord(words, meta.category);
  const leafName = core.slice(1).join("-") || core[0] || "default";
  const groupName = core.length > 1 ? core[0] : "semantic";
  const obj = {
    [meta.cssPrefix]: {
      [groupName]: {
        [leafName]: {
          $value: meta.sampleValue,
          $type: meta.w3cType,
          $description: `Semantic token for ${concept}`,
        },
      },
    },
  };
  return JSON.stringify(obj, null, 2);
}

function generateTokens(concept: string): GeneratedTokens {
  const words = tokenizeConcept(concept);
  const safeWords = words.length > 0 ? words : ["primary", "surface"];
  const category = detectCategory(safeWords);
  const meta = CATEGORY_CONFIG[category];
  const core = stripCategoryWord(safeWords, category);

  // 1. CSS Custom Property
  const cssParts = core.map((w) => COMPACT_CSS[w] ?? w);
  const cssVar = `--sys-${meta.cssPrefix}-${cssParts.join("-")}`;
  const cssRule = `${cssVar}: ${meta.sampleValue};`;

  // 2. Material 3 / Compose
  const composeName = toCamelCase(safeWords);
  const composeType =
    category === "color"
      ? "Color"
      : category === "opacity"
        ? "Float"
        : category === "motion"
          ? "Int"
          : "Dp";
  const composeSample =
    category === "color"
      ? "Color(0xFF3B82F6)"
      : category === "opacity"
        ? "0.72f"
        : category === "motion"
          ? "250"
          : "12.dp";
  const composeDecl = `val ${composeName}: ${composeType} = ${composeSample}`;

  // 3. Figma Slash Path
  const figmaPath = buildFigmaPath(safeWords, meta);

  // 4. Tailwind Config Key
  const tw = buildTailwindKey(safeWords, meta);

  // 5. W3C Design Tokens JSON (DTCG)
  const w3cJson = buildW3cJson(safeWords, meta, concept);

  // 6. Android XML Resource
  const androidCore =
    category === "color" && core.length >= 3
      ? core.filter((w) => w !== "background")
      : core;
  const androidWords = androidCore.length > 0 ? androidCore : core;
  const androidName = `${meta.androidPrefix}_${androidWords.join("_")}`;
  const androidXmlLine =
    meta.androidTag === "item"
      ? `<item name="${androidName}" format="float" type="dimen">${meta.sampleValue}</item>`
      : `<${meta.androidTag} name="${androidName}">${category === "color" ? "#3B82F6" : meta.sampleValue}</${meta.androidTag}>`;

  return {
    concept,
    meta,
    cssVar,
    cssRule,
    composeName,
    composeDecl,
    figmaPath,
    tailwindKey: tw.key,
    tailwindUtility: tw.utility,
    w3cJson,
    androidName,
    androidXmlLine,
  };
}

function buildAllSixMarkdown(t: GeneratedTokens): string {
  return [
    `# Token: \`${t.concept}\``,
    `_Detected category: **${t.meta.figmaRoot}** (W3C \`$type: "${t.meta.w3cType}"\`)_`,
    "",
    "| System | Semantic Token |",
    "| :--- | :--- |",
    `| **CSS Custom Property** | \`${t.cssVar}\` |`,
    `| **Material 3 / Compose** | \`${t.composeName}\` |`,
    `| **Figma Slash Path** | \`${t.figmaPath}\` |`,
    `| **Tailwind Config Key** | \`${t.tailwindKey}\` (\`${t.tailwindUtility}\`) |`,
    `| **Android XML Resource** | \`${t.androidName}\` |`,
    "",
    "### W3C Design Tokens JSON (DTCG)",
    "```json",
    t.w3cJson,
    "```",
  ].join("\n");
}

function buildAllSixBundleText(t: GeneratedTokens): string {
  return [
    `/* Concept: ${t.concept} */`,
    `CSS:      ${t.cssVar}`,
    `Compose:  ${t.composeName}`,
    `Figma:    ${t.figmaPath}`,
    `Tailwind: ${t.tailwindKey} (${t.tailwindUtility})`,
    `Android:  ${t.androidName}`,
    "",
    t.w3cJson,
  ].join("\n");
}

function buildConceptResultItems(concept: string): ListItem[] {
  const t = generateTokens(concept);
  const summaryMd = buildAllSixMarkdown(t);

  return [
    {
      id: "token-css",
      title: t.cssVar,
      subtitle: `CSS Custom Property · ${t.cssRule}`,
      accessories: ["CSS", t.meta.figmaRoot],
      detailMarkdown: [
        `# CSS Custom Property`,
        "",
        "```css",
        `:root {\n  ${t.cssRule}\n}`,
        "```",
        "",
        "### Usage",
        "```css",
        `var(${t.cssVar})`,
        "```",
        "",
        summaryMd,
      ].join("\n"),
      actions: [
        {
          title: `Copy ${t.cssVar}`,
          shortcut: "Enter",
          onAction: { type: "copy", text: t.cssVar },
        },
        {
          title: `Copy var(${t.cssVar})`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: `var(${t.cssVar})` },
        },
        {
          title: "Copy Full CSS Declaration",
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: t.cssRule },
        },
      ],
    },
    {
      id: "token-compose",
      title: t.composeName,
      subtitle: `Material 3 / Jetpack Compose · ${t.composeDecl}`,
      accessories: ["Compose", "Kotlin"],
      detailMarkdown: [
        "# Material 3 / Jetpack Compose Token",
        "",
        "```kotlin",
        t.composeDecl,
        "```",
        "",
        summaryMd,
      ].join("\n"),
      actions: [
        {
          title: `Copy ${t.composeName}`,
          shortcut: "Enter",
          onAction: { type: "copy", text: t.composeName },
        },
        {
          title: "Copy Kotlin val Declaration",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: t.composeDecl },
        },
      ],
    },
    {
      id: "token-figma",
      title: t.figmaPath,
      subtitle: "Figma Variables / Styles Slash Path",
      accessories: ["Figma", "Slash Path"],
      detailMarkdown: [
        "# Figma Variable / Style Path",
        "",
        `\`${t.figmaPath}\``,
        "",
        "Paste directly into Figma Variables or Color/Effect Style names to auto-group nested folders.",
        "",
        summaryMd,
      ].join("\n"),
      actions: [
        {
          title: `Copy ${t.figmaPath}`,
          shortcut: "Enter",
          onAction: { type: "copy", text: t.figmaPath },
        },
      ],
    },
    {
      id: "token-tailwind",
      title: t.tailwindKey,
      subtitle: `Tailwind Config Key · Class: ${t.tailwindUtility}`,
      accessories: ["Tailwind", t.tailwindUtility],
      detailMarkdown: [
        "# Tailwind Config Token",
        "",
        "```js",
        `// tailwind.config.js`,
        `'${t.tailwindKey}': 'var(${t.cssVar})',`,
        "```",
        "",
        `Utility class: \`${t.tailwindUtility}\``,
        "",
        summaryMd,
      ].join("\n"),
      actions: [
        {
          title: `Copy Key (${t.tailwindKey})`,
          shortcut: "Enter",
          onAction: { type: "copy", text: t.tailwindKey },
        },
        {
          title: `Copy Utility Class (${t.tailwindUtility})`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: t.tailwindUtility },
        },
        {
          title: "Copy Config Entry",
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: `'${t.tailwindKey}': 'var(${t.cssVar})',` },
        },
      ],
    },
    {
      id: "token-w3c",
      title: `W3C Design Tokens JSON ($type: "${t.meta.w3cType}")`,
      subtitle: "DTCG-compliant nested JSON with $value, $type, and $description",
      accessories: ["W3C DTCG", "JSON"],
      detailMarkdown: [
        "# W3C Design Tokens Community Group (DTCG) JSON",
        "",
        "```json",
        t.w3cJson,
        "```",
        "",
        summaryMd,
      ].join("\n"),
      actions: [
        {
          title: "Copy W3C DTCG JSON",
          shortcut: "Enter",
          onAction: { type: "copy", text: t.w3cJson },
        },
      ],
    },
    {
      id: "token-android",
      title: t.androidName,
      subtitle: `Android XML Resource · ${t.androidXmlLine}`,
      accessories: ["Android", "XML"],
      detailMarkdown: [
        "# Android XML Resource Token",
        "",
        "```xml",
        t.androidXmlLine,
        "```",
        "",
        summaryMd,
      ].join("\n"),
      actions: [
        {
          title: `Copy ${t.androidName}`,
          shortcut: "Enter",
          onAction: { type: "copy", text: t.androidName },
        },
        {
          title: "Copy XML Tag",
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: t.androidXmlLine },
        },
      ],
    },
    {
      id: "token-all",
      title: "Copy All 6 Token Formats Bundle",
      subtitle: "CSS, Compose, Figma, Tailwind, Android XML & W3C JSON in one clipboard paste",
      accessories: ["Bundle", "6 Systems"],
      detailMarkdown: summaryMd,
      actions: [
        {
          title: "Copy All 6 Formats",
          shortcut: "Enter",
          onAction: { type: "copy", text: buildAllSixBundleText(t) },
        },
      ],
    },
  ];
}

function buildTaxonomyReferenceItems(): ListItem[] {
  const taxonomyMd = [
    "# Design Token Naming Taxonomy",
    "",
    "Type any rough UI concept (like `primary button hover background` or `card border subtle`) to generate semantic tokens across **6 naming systems**.",
    "",
    "### 3-Tier Architecture",
    "| Tier | Role | Example |",
    "| :--- | :--- | :--- |",
    "| **1. Reference (Primitive)** | Raw scale values, context-free | `--ref-blue-500`, `Space4` |",
    "| **2. System (Semantic)** | Intent & surface roles | `--sys-color-primary`, `Color/Text/Error` |",
    "| **3. Component** | Scoped overrides for UI parts | `--sys-color-primary-button-hover-bg` |",
    "",
    "### Recommended Anatomy",
    "`[tier] - [category] - [component] - [variant] - [state] - [property]`",
    "",
    "### Auto-Detected Categories",
    "- **Color**: `bg`, `background`, `text`, `border`, `error`, `surface`, `hover`, `on dark`",
    "- **Radius**: `radius`, `corner`, `rounded`, `pill`",
    "- **Spacing**: `space`, `padding`, `margin`, `gap`, `inset`",
    "- **Elevation**: `shadow`, `elevation`, `glow`",
    "- **Typography**: `font`, `line height`, `tracking`, `weight`",
    "- **Motion**: `duration`, `ease`, `spring`, `transition`",
  ].join("\n");

  const items: ListItem[] = [
    {
      id: "token-taxonomy-guide",
      title: "Token Naming Taxonomy & Anatomy Reference",
      subtitle: "Tier 1 Primitive → Tier 2 Semantic → Tier 3 Component · Type a concept above",
      accessories: ["Guide", "6 Systems"],
      detailMarkdown: taxonomyMd,
      actions: [
        {
          title: "Copy Anatomy Pattern",
          shortcut: "Enter",
          onAction: {
            type: "copy",
            text: "--sys-<category>-<component>-<variant>-<state>-<property>",
          },
        },
      ],
    },
  ];

  for (const example of EXAMPLE_CONCEPTS) {
    const t = generateTokens(example);
    items.push({
      id: `example-${t.tailwindKey}`,
      title: `Example: "${example}"`,
      subtitle: `${t.cssVar}  ·  ${t.figmaPath}  ·  ${t.composeName}`,
      accessories: [t.meta.figmaRoot, "Example"],
      detailMarkdown: buildAllSixMarkdown(t),
      actions: [
        {
          title: `Copy CSS (${t.cssVar})`,
          shortcut: "Enter",
          onAction: { type: "copy", text: t.cssVar },
        },
        {
          title: `Copy Figma (${t.figmaPath})`,
          shortcut: "Ctrl+1",
          onAction: { type: "copy", text: t.figmaPath },
        },
        {
          title: `Copy Compose (${t.composeName})`,
          shortcut: "Ctrl+2",
          onAction: { type: "copy", text: t.composeName },
        },
        {
          title: "Copy All 6 Formats",
          shortcut: "Ctrl+3",
          onAction: { type: "copy", text: buildAllSixBundleText(t) },
        },
      ],
    });
  }

  return items;
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const query = (ctx.query || "").trim();

  if (!query) {
    return {
      type: "list",
      placeholder: "Type a UI concept (e.g. primary button hover background, card border subtle)...",
      items: buildTaxonomyReferenceItems(),
    };
  }

  return {
    type: "list",
    placeholder: "Type a UI concept (e.g. primary button hover background, error text on dark)...",
    items: buildConceptResultItems(query),
  };
}
