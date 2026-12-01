import type {
  HostRecentFile,
  ListItem,
  PluginContext,
  ViewResult,
} from "@gbook-launcher/api";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

function formatRelativeAge(timestampMs: number): string {
  if (!timestampMs || timestampMs <= 0) return "Unknown date";
  const diffMs = Date.now() - timestampMs;
  if (diffMs < 0) return "Just now";
  const secs = Math.floor(diffMs / 1000);
  if (secs < 60) return "Just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

function formatAbsoluteDate(timestampMs: number): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const mins = String(date.getMinutes()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day} ${hours}:${mins}`;
}

function extractExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx <= 0 || idx === name.length - 1) return "FILE";
  return name.slice(idx + 1).toUpperCase().slice(0, 8);
}

function extractFolderLabel(file: HostRecentFile): string {
  const rel = (file.relativePath || "").replace(/\/+$/, "").trim();
  if (rel) return rel;
  const slashIdx = file.path.lastIndexOf("/");
  if (slashIdx > 0) {
    const parent = file.path.slice(0, slashIdx);
    const segments = parent.split("/").filter(Boolean);
    return segments[segments.length - 1] || parent;
  }
  return "Storage";
}

function buildFileMarkdown(file: HostRecentFile): string {
  const folder = extractFolderLabel(file);
  const ext = extractExtension(file.name);
  return [
    `# ${file.name}`,
    "",
    "| Property | Value |",
    "| :--- | :--- |",
    `| **Folder** | \`${folder}\` |`,
    `| **Type** | ${ext} (\`${file.mimeType || "application/octet-stream"}\`) |`,
    `| **Size** | ${formatBytes(file.sizeBytes)} |`,
    `| **Modified** | ${formatRelativeAge(file.lastModifiedMs)} (${formatAbsoluteDate(file.lastModifiedMs)}) |`,
    `| **Full Path** | \`${file.path}\` |`,
    "",
    "---",
    "",
    "- Press **Enter** to open with the default Android viewer.",
    "- Press **Ctrl+C** to copy the full local file path.",
  ].join("\n");
}

async function buildListView(query: string): Promise<ViewResult> {
  let files: HostRecentFile[] = [];
  try {
    files = await host.system.getRecentFiles(25);
  } catch {
    return {
      type: "list",
      placeholder: "Filter recent files by name, extension, or folder...",
      items: [
        {
          id: "dl-error",
          title: "Unable to read recent files",
          subtitle: "Ensure local file access permission is granted for Palette",
          accessories: ["Permission"],
          detailMarkdown: [
            "# Storage Access Needed",
            "",
            "Could not query recent Downloads, Screenshots, and Documents.",
            "",
            "Check Android file access permissions in System Settings and try again.",
          ].join("\n"),
          actions: [],
        },
      ],
    };
  }

  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const matching =
    tokens.length === 0
      ? files
      : files.filter((f) => {
          const ext = extractExtension(f.name).toLowerCase();
          const folder = extractFolderLabel(f).toLowerCase();
          const hay = `${f.name} ${ext} .${ext} ${folder} ${f.path} ${f.mimeType}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        });

  const items: ListItem[] = matching.map((file, idx) => {
    const folder = extractFolderLabel(file);
    const size = formatBytes(file.sizeBytes);
    const age = formatRelativeAge(file.lastModifiedMs);
    const ext = extractExtension(file.name);
    const payload = JSON.stringify({
      p: file.path,
      m: file.mimeType || undefined,
      n: file.name,
    });

    return {
      id: `dl-${idx}-${file.name}`,
      title: file.name,
      subtitle: `${folder} · ${size} · ${age}`,
      accessories: [ext, size],
      detailMarkdown: buildFileMarkdown(file),
      actions: [
        {
          title: `Open ${file.name}`,
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `open:${payload}`,
          },
        },
        {
          title: "Copy Full Path",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: file.path,
          },
        },
        {
          title: "Copy File Name",
          shortcut: "Ctrl+Shift+C",
          onAction: {
            type: "copy",
            text: file.name,
          },
        },
      ],
    };
  });

  if (items.length === 0) {
    items.push({
      id: "dl-empty",
      title:
        files.length === 0
          ? "No recent files found"
          : `No recent files matching "${query.trim()}"`,
      subtitle:
        files.length === 0
          ? "Downloads, Screenshots, and Documents will appear here automatically"
          : `Searched ${files.length} newest files across Downloads, Screenshots, and Documents`,
      accessories: ["Empty"],
      detailMarkdown: [
        "# Recent Downloads & Files",
        "",
        files.length === 0
          ? "No files were returned from Downloads, Screenshots, or Documents."
          : `No files matched \`${query.trim()}\`. Try filtering by extension like \`pdf\`, \`png\`, \`jpg\`, \`zip\`, or \`apk\`.`,
      ].join("\n"),
      actions: [],
    });
  }

  return {
    type: "list",
    placeholder: "Filter recent Downloads, Screenshots & Documents (e.g. pdf, png)...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  return buildListView(context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  if (handlerId.startsWith("open:")) {
    try {
      const payload = JSON.parse(handlerId.slice(5)) as {
        p?: string;
        m?: string;
        n?: string;
      };
      if (!payload.p) {
        host.toast("Missing file path", "failure");
        return buildListView(context.query);
      }
      await host.system.openLocalFile(payload.p, payload.m);
      host.toast(`Opening ${payload.n ?? "file"}`, "success");
    } catch {
      host.toast("Could not open local file", "failure");
    }
  }
  return buildListView(context.query);
}
