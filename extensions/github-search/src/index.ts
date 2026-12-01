import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface GitHubRepo {
  id: number;
  full_name: string;
  name: string;
  html_url: string;
  clone_url: string;
  ssh_url?: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string | null;
  license?: { spdx_id?: string; name?: string } | null;
  topics?: string[];
  updated_at: string;
  default_branch?: string;
  homepage?: string | null;
}

interface GitHubSearchResponse {
  total_count: number;
  items?: GitHubRepo[];
  message?: string;
}

function formatCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}k`;
  return String(count);
}

function formatDate(iso: string): string {
  const datePart = iso.split("T")[0];
  return datePart || iso;
}

function buildDetailMarkdown(repo: GitHubRepo, readmeExcerpt?: string): string {
  const lines: string[] = [];
  lines.push(`# ${repo.full_name}`);
  lines.push("");
  if (repo.description) {
    lines.push(repo.description);
    lines.push("");
  }

  const stats: string[] = [
    `**Stars:** ★ ${repo.stargazers_count.toLocaleString()}`,
    `**Forks:** ${repo.forks_count.toLocaleString()}`,
    `**Open Issues:** ${repo.open_issues_count.toLocaleString()}`,
  ];
  if (repo.language) {
    stats.push(`**Language:** \`${repo.language}\``);
  }
  if (repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION") {
    stats.push(`**License:** ${repo.license.spdx_id}`);
  }
  stats.push(`**Updated:** ${formatDate(repo.updated_at)}`);

  lines.push(stats.map((s) => `- ${s}`).join("\n"));
  lines.push("");

  if (repo.topics && repo.topics.length > 0) {
    lines.push(
      `**Topics:** ${repo.topics
        .slice(0, 8)
        .map((t) => `\`${t}\``)
        .join(" ")}`
    );
    lines.push("");
  }

  lines.push("## Quick Clone");
  lines.push("```bash");
  lines.push(`git clone ${repo.clone_url}`);
  lines.push("```");

  if (repo.homepage) {
    lines.push("");
    lines.push(`**Homepage:** ${repo.homepage}`);
  }

  if (readmeExcerpt) {
    lines.push("");
    lines.push("---");
    lines.push("## README Preview");
    lines.push("");
    lines.push(readmeExcerpt);
  }

  return lines.join("\n");
}

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "gbook-launcher-github-search/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token && token.trim().length > 0) {
    headers["Authorization"] = `Bearer ${token.trim()}`;
  }
  return headers;
}

async function fetchReadmeExcerpt(
  repo: GitHubRepo,
  headers: Record<string, string>
): Promise<string | undefined> {
  try {
    const branch = repo.default_branch || "main";
    const rawUrl = `https://raw.githubusercontent.com/${repo.full_name}/${branch}/README.md`;
    const res = await host.fetch(rawUrl, {
      headers: { "User-Agent": headers["User-Agent"] },
    });
    if (res.status < 200 || res.status >= 300) {
      return undefined;
    }
    const text = (await res.text()).trim();
    if (!text) return undefined;
    const clipped = text.length > 1200 ? `${text.slice(0, 1200)}\n\n…` : text;
    return clipped;
  } catch {
    return undefined;
  }
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const trimmed = context.query.trim();
  const headers = buildHeaders(context.preferences["github_token"]);

  const searchQuery = trimmed.length > 0 ? trimmed : "stars:>80000";
  const sortParam = trimmed.length > 0 ? "" : "&sort=stars&order=desc";
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(
    searchQuery
  )}&per_page=10${sortParam}`;

  try {
    const response = await host.fetch(url, { headers });
    if (response.status === 403) {
      return {
        type: "list",
        placeholder: "Search GitHub repositories...",
        items: [
          {
            id: "rate-limit",
            title: "GitHub API rate limit reached",
            subtitle:
              "Add an optional GitHub token in Extensions settings or open search in browser",
            accessories: ["HTTP 403"],
            detailMarkdown:
              "# Rate Limit Exceeded\n\nGitHub limits unauthenticated requests to 10 searches/minute.\n\nOpen `extensions` to add a Personal Access Token, or press **Enter** to search on GitHub.com directly.",
            actions: [
              {
                title: "Search on GitHub.com",
                shortcut: "↵",
                onAction: {
                  type: "openUrl",
                  url: `https://github.com/search?q=${encodeURIComponent(trimmed || "android")}`,
                },
              },
            ],
          },
        ],
      };
    }

    if (response.status < 200 || response.status >= 300) {
      return {
        type: "toast",
        style: "failure",
        title: `GitHub API error (HTTP ${response.status})`,
      };
    }

    const data = (await response.json()) as GitHubSearchResponse;
    const repos = data.items ?? [];

    if (repos.length === 0) {
      return {
        type: "list",
        placeholder: "Search GitHub repositories...",
        items: [
          {
            id: "no-results",
            title: `No repositories found for "${trimmed}"`,
            subtitle: "Press Enter to search on GitHub.com",
            actions: [
              {
                title: "Open GitHub Web Search",
                shortcut: "↵",
                onAction: {
                  type: "openUrl",
                  url: `https://github.com/search?q=${encodeURIComponent(trimmed)}`,
                },
              },
            ],
          },
        ],
      };
    }

    // Fetch live README preview for the top matched repository when user typed a query
    const topReadme =
      trimmed.length > 0 ? await fetchReadmeExcerpt(repos[0], headers) : undefined;

    const items: ListItem[] = repos.map((repo, index) => {
      const accessories: string[] = [`★ ${formatCount(repo.stargazers_count)}`];
      if (repo.language) {
        accessories.push(repo.language);
      }

      return {
        id: String(repo.id),
        title: repo.full_name,
        subtitle: repo.description ?? "No description provided",
        accessories,
        detailMarkdown: buildDetailMarkdown(
          repo,
          index === 0 ? topReadme : undefined
        ),
        actions: [
          {
            title: "Open Repository",
            shortcut: "↵",
            onAction: {
              type: "openUrl",
              url: repo.html_url,
            },
          },
          {
            title: "Copy git clone Command",
            shortcut: "Ctrl+C",
            onAction: {
              type: "copy",
              text: `git clone ${repo.clone_url}`,
            },
          },
          {
            title: "Copy Repository URL",
            shortcut: "Ctrl+U",
            onAction: {
              type: "copy",
              text: repo.html_url,
            },
          },
          {
            title: "Open Issues",
            shortcut: "Ctrl+I",
            onAction: {
              type: "openUrl",
              url: `${repo.html_url}/issues`,
            },
          },
        ],
      };
    });

    return {
      type: "list",
      placeholder: "Search GitHub repositories...",
      items,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      type: "list",
      placeholder: "Search GitHub repositories...",
      items: [
        {
          id: "network-error",
          title: "Unable to reach GitHub API",
          subtitle: message,
          accessories: ["Offline"],
          detailMarkdown: `# Network Error\n\nCould not fetch results from \`api.github.com\`.\n\n\`\`\`\n${message}\n\`\`\``,
          actions: [
            {
              title: "Open GitHub in Browser",
              shortcut: "↵",
              onAction: {
                type: "openUrl",
                url: `https://github.com/search?q=${encodeURIComponent(trimmed || "")}`,
              },
            },
          ],
        },
      ],
    };
  }
}
