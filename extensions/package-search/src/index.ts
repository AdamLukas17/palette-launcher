import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

type Registry = "npm" | "py" | "mvn" | "rs";

interface NpmSearchResponse {
  objects?: Array<{
    package: {
      name: string;
      version: string;
      description?: string;
      keywords?: string[];
      date?: string;
      publisher?: { username?: string };
      links?: {
        npm?: string;
        homepage?: string;
        repository?: string;
      };
    };
  }>;
}

interface PyPiResponse {
  info?: {
    name?: string;
    version?: string;
    summary?: string;
    author?: string;
    author_email?: string;
    license?: string;
    home_page?: string;
    package_url?: string;
    project_url?: string;
    requires_python?: string;
    project_urls?: Record<string, string> | null;
  };
}

interface MavenResponse {
  response?: {
    docs?: Array<{
      id: string;
      g: string;
      a: string;
      latestVersion?: string;
      v?: string;
      p?: string;
      timestamp?: number;
      versionCount?: number;
    }>;
  };
}

interface CratesResponse {
  crates?: Array<{
    id: string;
    name: string;
    max_version?: string;
    newest_version?: string;
    description?: string | null;
    downloads?: number;
    recent_downloads?: number | null;
    homepage?: string | null;
    repository?: string | null;
    documentation?: string | null;
  }>;
}

const USER_AGENT = "gbook-launcher-package-search/1.0";

function formatDownloads(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}k`;
  return String(count);
}

function formatDate(isoOrMs: string | number | undefined): string {
  if (isoOrMs === undefined) return "Unknown";
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return String(isoOrMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseRegistryQuery(raw: string): { registry: Registry; term: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(npm|py|pypi|mvn|maven|rs|cargo|crate)\s+(.*)$/i);
  if (!match) {
    return { registry: "npm", term: trimmed };
  }
  const prefix = match[1].toLowerCase();
  const term = match[2].trim();
  if (prefix === "py" || prefix === "pypi") return { registry: "py", term };
  if (prefix === "mvn" || prefix === "maven") return { registry: "mvn", term };
  if (prefix === "rs" || prefix === "cargo" || prefix === "crate") {
    return { registry: "rs", term };
  }
  return { registry: "npm", term };
}

function buildLandingView(): ViewResult {
  const items: ListItem[] = [
    {
      id: "guide-npm",
      title: "npm Registry (Default)",
      subtitle: "Type `pkg <query>` or `pkg npm <query>` to search JavaScript/TypeScript packages",
      accessories: ["npm", "JS / TS"],
      detailMarkdown: [
        "# Package Search",
        "",
        "Search live registries directly from the command palette:",
        "",
        "| Prefix | Registry | Example |",
        "| --- | --- | --- |",
        "| *(default)* or `npm` | npmjs.com | `pkg zod` or `pkg npm express` |",
        "| `py` | PyPI | `pkg py requests` |",
        "| `mvn` | Maven Central | `pkg mvn okhttp` |",
        "| `rs` | crates.io | `pkg rs serde` |",
      ].join("\n"),
      actions: [
        {
          title: "Open npmjs.com",
          shortcut: "↵",
          onAction: { type: "openUrl", url: "https://www.npmjs.com/" },
        },
        {
          title: "Copy Example Query",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: "pkg npm zod" },
        },
      ],
    },
    {
      id: "guide-py",
      title: "PyPI (Python Packages)",
      subtitle: "Type `pkg py <package>` for Python version metadata & pip/uv install snippets",
      accessories: ["py", "Python"],
      detailMarkdown: [
        "# PyPI Search (`pkg py <package>`)",
        "",
        "Looks up package metadata directly from `pypi.org/pypi/<package>/json`.",
        "",
        "```bash",
        "pip install fastapi",
        "uv add fastapi",
        "```",
      ].join("\n"),
      actions: [
        {
          title: "Open PyPI.org",
          shortcut: "↵",
          onAction: { type: "openUrl", url: "https://pypi.org/" },
        },
      ],
    },
    {
      id: "guide-mvn",
      title: "Maven Central (JVM / Android)",
      subtitle: "Type `pkg mvn <artifact>` for Gradle Kotlin/Groovy & Maven coordinates",
      accessories: ["mvn", "Kotlin / Java"],
      detailMarkdown: [
        "# Maven Central Search (`pkg mvn <query>`)",
        "",
        "Queries `search.maven.org` and generates ready-to-paste Gradle & Maven snippets.",
        "",
        "```kotlin",
        'implementation("com.squareup.okhttp3:okhttp:4.12.0")',
        "```",
      ].join("\n"),
      actions: [
        {
          title: "Open Maven Central",
          shortcut: "↵",
          onAction: { type: "openUrl", url: "https://central.sonatype.com/" },
        },
      ],
    },
    {
      id: "guide-rs",
      title: "crates.io (Rust Crates)",
      subtitle: "Type `pkg rs <crate>` for Rust crate versions, downloads & cargo add",
      accessories: ["rs", "Rust"],
      detailMarkdown: [
        "# crates.io Search (`pkg rs <query>`)",
        "",
        "Searches Rust crates with download stats and `cargo add` commands.",
        "",
        "```bash",
        "cargo add tokio",
        "```",
      ].join("\n"),
      actions: [
        {
          title: "Open crates.io",
          shortcut: "↵",
          onAction: { type: "openUrl", url: "https://crates.io/" },
        },
      ],
    },
  ];

  return {
    type: "list",
    placeholder: "Search packages (npm, py <pkg>, mvn <q>, rs <q>)...",
    items,
  };
}

function buildErrorItem(
  registryLabel: string,
  term: string,
  webUrl: string,
  reason: string
): ViewResult {
  return {
    type: "list",
    placeholder: "Search packages (npm, py <pkg>, mvn <q>, rs <q>)...",
    items: [
      {
        id: "pkg-error",
        title: `Unable to reach ${registryLabel}`,
        subtitle: reason,
        accessories: ["Offline / Error"],
        detailMarkdown: [
          `# ${registryLabel} Lookup Failed`,
          "",
          `Could not fetch results for \`${term}\`.`,
          "",
          "```",
          reason,
          "```",
          "",
          "Press **Enter** to search in your browser instead.",
        ].join("\n"),
        actions: [
          {
            title: `Search ${registryLabel} in Browser`,
            shortcut: "↵",
            onAction: { type: "openUrl", url: webUrl },
          },
          {
            title: "Copy Query",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: term },
          },
        ],
      },
    ],
  };
}

async function searchNpm(term: string): Promise<ViewResult> {
  const webUrl = `https://www.npmjs.com/search?q=${encodeURIComponent(term)}`;
  const apiUrl = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(term)}&size=8`;

  try {
    const res = await host.fetch(apiUrl, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (res.status < 200 || res.status >= 300) {
      return buildErrorItem("npm", term, webUrl, `HTTP ${res.status}`);
    }

    const data = (await res.json()) as NpmSearchResponse;
    const objects = data.objects ?? [];
    if (objects.length === 0) {
      return {
        type: "list",
        placeholder: "Search npm packages...",
        items: [
          {
            id: "npm-empty",
            title: `No npm packages found for "${term}"`,
            subtitle: "Press Enter to search on npmjs.com",
            accessories: ["npm"],
            actions: [
              {
                title: "Search on npmjs.com",
                shortcut: "↵",
                onAction: { type: "openUrl", url: webUrl },
              },
            ],
          },
        ],
      };
    }

    const items: ListItem[] = objects.map((entry) => {
      const pkg = entry.package;
      const npmUrl =
        pkg.links?.npm ||
        `https://www.npmjs.com/package/${encodeURIComponent(pkg.name)}`;
      const installCmd = `npm install ${pkg.name}`;
      const lines: string[] = [
        `# ${pkg.name}`,
        "",
        pkg.description || "_No description provided._",
        "",
        `- **Version:** \`v${pkg.version}\``,
      ];
      if (pkg.publisher?.username) {
        lines.push(`- **Publisher:** ${pkg.publisher.username}`);
      }
      if (pkg.date) {
        lines.push(`- **Published:** ${formatDate(pkg.date)}`);
      }
      if (pkg.keywords && pkg.keywords.length > 0) {
        lines.push(
          `- **Keywords:** ${pkg.keywords
            .slice(0, 6)
            .map((k) => `\`${k}\``)
            .join(" ")}`
        );
      }
      lines.push(
        "",
        "## Install",
        "```bash",
        installCmd,
        `pnpm add ${pkg.name}`,
        `yarn add ${pkg.name}`,
        "```"
      );

      const actions = [
        {
          title: `Copy "${installCmd}"`,
          shortcut: "↵",
          onAction: { type: "copy" as const, text: installCmd },
        },
        {
          title: "Open on npmjs.com",
          shortcut: "Ctrl+O",
          onAction: { type: "openUrl" as const, url: npmUrl },
        },
        {
          title: "Copy Package Name",
          shortcut: "Ctrl+C",
          onAction: { type: "copy" as const, text: pkg.name },
        },
      ];
      const repoUrl = pkg.links?.repository || pkg.links?.homepage;
      if (repoUrl) {
        actions.push({
          title: "Open Repository / Homepage",
          shortcut: "Ctrl+H",
          onAction: { type: "openUrl" as const, url: repoUrl },
        });
      }

      return {
        id: `npm:${pkg.name}`,
        title: pkg.name,
        subtitle: pkg.description || "npm package",
        accessories: [`v${pkg.version}`, "npm"],
        detailMarkdown: lines.join("\n"),
        actions,
      };
    });

    return {
      type: "list",
      placeholder: "Search npm packages...",
      items,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return buildErrorItem("npm", term, webUrl, msg);
  }
}

async function searchPyPi(term: string): Promise<ViewResult> {
  const webUrl = `https://pypi.org/search/?q=${encodeURIComponent(term)}`;
  const normalized = term.toLowerCase().replace(/\s+/g, "-");
  const apiUrl = `https://pypi.org/pypi/${encodeURIComponent(normalized)}/json`;

  try {
    const res = await host.fetch(apiUrl, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    });

    if (res.status === 404) {
      const pipCmd = `pip install ${normalized}`;
      return {
        type: "list",
        placeholder: "Search PyPI (exact package name)...",
        items: [
          {
            id: "pypi-not-found",
            title: `No exact PyPI package named "${normalized}"`,
            subtitle: "Press Enter to search PyPI.org in browser",
            accessories: ["PyPI", "404"],
            detailMarkdown: [
              `# PyPI Search: \`${term}\``,
              "",
              "PyPI's JSON API looks up exact distribution names (e.g. `requests`, `fastapi`, `scikit-learn`).",
              "",
              "Press **Enter** to open full-text search on PyPI.org.",
            ].join("\n"),
            actions: [
              {
                title: "Search on PyPI.org",
                shortcut: "↵",
                onAction: { type: "openUrl", url: webUrl },
              },
              {
                title: `Copy "${pipCmd}"`,
                shortcut: "Ctrl+C",
                onAction: { type: "copy", text: pipCmd },
              },
            ],
          },
        ],
      };
    }

    if (res.status < 200 || res.status >= 300) {
      return buildErrorItem("PyPI", term, webUrl, `HTTP ${res.status}`);
    }

    const data = (await res.json()) as PyPiResponse;
    const info = data.info;
    if (!info || !info.name) {
      return buildErrorItem("PyPI", term, webUrl, "Unexpected PyPI response");
    }

    const name = info.name;
    const version = info.version || "latest";
    const pipCmd = `pip install ${name}`;
    const pkgUrl =
      info.package_url ||
      info.project_url ||
      `https://pypi.org/project/${encodeURIComponent(name)}/`;
    const homeUrl =
      info.home_page ||
      info.project_urls?.Homepage ||
      info.project_urls?.Source ||
      info.project_urls?.Repository;

    const lines: string[] = [
      `# ${name}`,
      "",
      info.summary || "_No summary provided._",
      "",
      `- **Version:** \`v${version}\``,
    ];
    if (info.author) lines.push(`- **Author:** ${info.author}`);
    if (info.requires_python) {
      lines.push(`- **Python:** \`${info.requires_python}\``);
    }
    if (info.license && info.license.length < 60) {
      lines.push(`- **License:** ${info.license}`);
    }
    lines.push(
      "",
      "## Install",
      "```bash",
      pipCmd,
      `pip install "${name}==${version}"`,
      `uv add ${name}`,
      "```"
    );

    const actions = [
      {
        title: `Copy "${pipCmd}"`,
        shortcut: "↵",
        onAction: { type: "copy" as const, text: pipCmd },
      },
      {
        title: "Open on PyPI.org",
        shortcut: "Ctrl+O",
        onAction: { type: "openUrl" as const, url: pkgUrl },
      },
      {
        title: "Copy Pinned Requirement",
        shortcut: "Ctrl+C",
        onAction: { type: "copy" as const, text: `${name}==${version}` },
      },
    ];
    if (homeUrl && /^https?:\/\//i.test(homeUrl)) {
      actions.push({
        title: "Open Homepage / Source",
        shortcut: "Ctrl+H",
        onAction: { type: "openUrl" as const, url: homeUrl },
      });
    }

    return {
      type: "list",
      placeholder: "Search PyPI packages...",
      items: [
        {
          id: `pypi:${name}`,
          title: name,
          subtitle: info.summary || "Python package on PyPI",
          accessories: [`v${version}`, "PyPI"],
          detailMarkdown: lines.join("\n"),
          actions,
        },
        {
          id: `pypi-search:${term}`,
          title: `Search PyPI for "${term}"`,
          subtitle: "Browse related Python packages on pypi.org",
          accessories: ["Web"],
          actions: [
            {
              title: "Open PyPI Search",
              shortcut: "↵",
              onAction: { type: "openUrl", url: webUrl },
            },
          ],
        },
      ],
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return buildErrorItem("PyPI", term, webUrl, msg);
  }
}

async function searchMaven(term: string): Promise<ViewResult> {
  const webUrl = `https://central.sonatype.com/search?q=${encodeURIComponent(term)}`;
  const apiUrl = `https://search.maven.org/solrsearch/select?q=${encodeURIComponent(term)}&rows=8&wt=json`;

  try {
    const res = await host.fetch(apiUrl, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (res.status < 200 || res.status >= 300) {
      return buildErrorItem("Maven Central", term, webUrl, `HTTP ${res.status}`);
    }

    const data = (await res.json()) as MavenResponse;
    const docs = data.response?.docs ?? [];
    if (docs.length === 0) {
      return {
        type: "list",
        placeholder: "Search Maven Central...",
        items: [
          {
            id: "mvn-empty",
            title: `No Maven artifacts found for "${term}"`,
            subtitle: "Press Enter to search on central.sonatype.com",
            accessories: ["Maven"],
            actions: [
              {
                title: "Search Maven Central",
                shortcut: "↵",
                onAction: { type: "openUrl", url: webUrl },
              },
            ],
          },
        ],
      };
    }

    const items: ListItem[] = docs.map((doc) => {
      const version = doc.latestVersion || doc.v || "LATEST";
      const coord = `${doc.g}:${doc.a}:${version}`;
      const gradleKts = `implementation("${coord}")`;
      const mavenXml = [
        "<dependency>",
        `  <groupId>${doc.g}</groupId>`,
        `  <artifactId>${doc.a}</artifactId>`,
        `  <version>${version}</version>`,
        "</dependency>",
      ].join("\n");
      const artifactUrl = `https://central.sonatype.com/artifact/${encodeURIComponent(
        doc.g
      )}/${encodeURIComponent(doc.a)}/${encodeURIComponent(version)}`;

      const lines = [
        `# ${doc.a}`,
        "",
        `- **Group ID:** \`${doc.g}\``,
        `- **Artifact ID:** \`${doc.a}\``,
        `- **Latest Version:** \`${version}\``,
        `- **Packaging:** \`${doc.p || "jar"}\``,
        `- **Updated:** ${formatDate(doc.timestamp)}`,
        "",
        "## Gradle (Kotlin DSL)",
        "```kotlin",
        gradleKts,
        "```",
        "",
        "## Maven XML",
        "```xml",
        mavenXml,
        "```",
      ];

      return {
        id: `mvn:${doc.id}`,
        title: `${doc.g}:${doc.a}`,
        subtitle: `Latest: ${version} (${doc.p || "jar"})`,
        accessories: [`v${version}`, "Maven"],
        detailMarkdown: lines.join("\n"),
        actions: [
          {
            title: "Copy Gradle implementation(...)",
            shortcut: "↵",
            onAction: { type: "copy", text: gradleKts },
          },
          {
            title: "Open on Maven Central",
            shortcut: "Ctrl+O",
            onAction: { type: "openUrl", url: artifactUrl },
          },
          {
            title: "Copy Maven XML",
            shortcut: "Ctrl+M",
            onAction: { type: "copy", text: mavenXml },
          },
          {
            title: "Copy Coordinates",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: coord },
          },
        ],
      };
    });

    return {
      type: "list",
      placeholder: "Search Maven Central...",
      items,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return buildErrorItem("Maven Central", term, webUrl, msg);
  }
}

async function searchCrates(term: string): Promise<ViewResult> {
  const webUrl = `https://crates.io/search?q=${encodeURIComponent(term)}`;
  const apiUrl = `https://crates.io/api/v1/crates?q=${encodeURIComponent(term)}&per_page=8`;

  try {
    const res = await host.fetch(apiUrl, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    });
    if (res.status < 200 || res.status >= 300) {
      return buildErrorItem("crates.io", term, webUrl, `HTTP ${res.status}`);
    }

    const data = (await res.json()) as CratesResponse;
    const crates = data.crates ?? [];
    if (crates.length === 0) {
      return {
        type: "list",
        placeholder: "Search Rust crates...",
        items: [
          {
            id: "crates-empty",
            title: `No crates found for "${term}"`,
            subtitle: "Press Enter to search on crates.io",
            accessories: ["crates.io"],
            actions: [
              {
                title: "Search on crates.io",
                shortcut: "↵",
                onAction: { type: "openUrl", url: webUrl },
              },
            ],
          },
        ],
      };
    }

    const items: ListItem[] = crates.map((crate) => {
      const version = crate.max_version || crate.newest_version || "0.0.0";
      const cargoCmd = `cargo add ${crate.name}`;
      const tomlLine = `${crate.name} = "${version}"`;
      const crateUrl = `https://crates.io/crates/${encodeURIComponent(crate.name)}`;
      const docsUrl =
        crate.documentation ||
        `https://docs.rs/${encodeURIComponent(crate.name)}`;

      const lines = [
        `# ${crate.name}`,
        "",
        crate.description?.trim() || "_No description provided._",
        "",
        `- **Version:** \`v${version}\``,
        `- **Downloads:** ${(crate.downloads ?? 0).toLocaleString()}`,
      ];
      if (typeof crate.recent_downloads === "number") {
        lines.push(
          `- **Recent Downloads:** ${crate.recent_downloads.toLocaleString()}`
        );
      }
      lines.push(
        "",
        "## Install",
        "```bash",
        cargoCmd,
        "```",
        "",
        "## Cargo.toml",
        "```toml",
        tomlLine,
        "```"
      );

      const accessories: string[] = [`v${version}`];
      if (typeof crate.downloads === "number") {
        accessories.push(`↓ ${formatDownloads(crate.downloads)}`);
      }
      accessories.push("Rust");

      return {
        id: `rs:${crate.id}`,
        title: crate.name,
        subtitle: crate.description?.trim() || "Rust crate",
        accessories,
        detailMarkdown: lines.join("\n"),
        actions: [
          {
            title: `Copy "${cargoCmd}"`,
            shortcut: "↵",
            onAction: { type: "copy", text: cargoCmd },
          },
          {
            title: "Open on crates.io",
            shortcut: "Ctrl+O",
            onAction: { type: "openUrl", url: crateUrl },
          },
          {
            title: "Copy Cargo.toml Line",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: tomlLine },
          },
          {
            title: "Open docs.rs",
            shortcut: "Ctrl+D",
            onAction: { type: "openUrl", url: docsUrl },
          },
        ],
      };
    });

    return {
      type: "list",
      placeholder: "Search Rust crates...",
      items,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return buildErrorItem("crates.io", term, webUrl, msg);
  }
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const { registry, term } = parseRegistryQuery(context.query);
  if (term.length === 0) {
    return buildLandingView();
  }

  switch (registry) {
    case "py":
      return searchPyPi(term);
    case "mvn":
      return searchMaven(term);
    case "rs":
      return searchCrates(term);
    case "npm":
    default:
      return searchNpm(term);
  }
}
