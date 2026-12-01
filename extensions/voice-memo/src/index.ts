import type { HostRecentFile, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

const AUDIO_EXTENSIONS = [".m4a", ".mp3", ".wav", ".ogg", ".aac", ".3gp"];

function isAudioFile(file: HostRecentFile): boolean {
  const lowerName = file.name.toLowerCase();
  if (AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return true;
  }
  return typeof file.mimeType === "string" && file.mimeType.toLowerCase().startsWith("audio/");
}

function getFileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot < 0 || dot === name.length - 1) return "AUDIO";
  return name.slice(dot + 1).toUpperCase();
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

function formatModifiedTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "Unknown date";
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "Unknown date";
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day} ${hh}:${mm}`;
}

function inferAudioMime(file: HostRecentFile): string {
  if (file.mimeType && file.mimeType.includes("/")) return file.mimeType;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  if (lower.endsWith(".aac")) return "audio/aac";
  if (lower.endsWith(".3gp")) return "audio/3gpp";
  return "audio/*";
}

async function fetchRecentAudioFiles(): Promise<{ files: HostRecentFile[]; error: string | null }> {
  try {
    const recent = await host.system.getRecentFiles(30);
    const audioFiles = (Array.isArray(recent) ? recent : [])
      .filter(isAudioFile)
      .sort((a, b) => (b.lastModifiedMs || 0) - (a.lastModifiedMs || 0));
    return { files: audioFiles, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { files: [], error: msg };
  }
}

function buildQuickItems(audioCount: number): ListItem[] {
  return [
    {
      id: "action-record-sound",
      title: "Start Voice Recording",
      subtitle: "Launch Android's built-in voice recorder immediately",
      accessories: ["Record", "↵"],
      detailMarkdown: [
        "# Instant Voice Recorder",
        "",
        "Press **Enter** to fire `android.provider.MediaStore.RECORD_SOUND` and start capturing a voice memo right away.",
        "",
        `- **Recent Audio Files Found:** ${audioCount}`,
        "- Supported playback formats: `.m4a`, `.mp3`, `.wav`, `.ogg`, `.aac`, `.3gp`",
      ].join("\n"),
      actions: [
        {
          title: "Launch Voice Recorder",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.provider.MediaStore.RECORD_SOUND",
          },
        },
        {
          title: "Open Google Recorder Web",
          shortcut: "Ctrl+G",
          onAction: {
            type: "openUrl",
            url: "https://recorder.google.com",
          },
        },
        {
          title: "Open Sound & Mic Settings",
          shortcut: "Ctrl+S",
          onAction: {
            type: "intent",
            action: "android.settings.SOUND_SETTINGS",
          },
        },
      ],
    },
    {
      id: "action-google-recorder",
      title: "Open Google Recorder Web",
      subtitle: "Browse AI-transcribed recordings at recorder.google.com",
      accessories: ["Web"],
      detailMarkdown: [
        "# Google Recorder Web",
        "",
        "Opens `https://recorder.google.com` to search transcripts, listen to synced voice memos, and share audio clips.",
      ].join("\n"),
      actions: [
        {
          title: "Open recorder.google.com",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://recorder.google.com",
          },
        },
      ],
    },
    {
      id: "action-sound-settings",
      title: "Audio & Sound Settings",
      subtitle: "Adjust microphone, media volume, and audio output devices",
      accessories: ["Settings"],
      detailMarkdown: [
        "# Android Sound Settings",
        "",
        "Fires `android.settings.SOUND_SETTINGS` to adjust volume levels, input devices, and sound preferences.",
      ].join("\n"),
      actions: [
        {
          title: "Open Sound Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.SOUND_SETTINGS",
          },
        },
      ],
    },
  ];
}

function buildView(files: HostRecentFile[], error: string | null, query: string): ViewResult {
  const lower = query.trim().toLowerCase();
  const quickItems = buildQuickItems(files.length).filter(
    (item) =>
      lower.length === 0 ||
      item.title.toLowerCase().includes(lower) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(lower))
  );

  const matchingFiles = files.filter(
    (f) =>
      lower.length === 0 ||
      f.name.toLowerCase().includes(lower) ||
      f.relativePath.toLowerCase().includes(lower)
  );

  const fileItems: ListItem[] = matchingFiles.map((file, idx) => {
    const ext = getFileExtension(file.name);
    const size = formatFileSize(file.sizeBytes);
    const modified = formatModifiedTime(file.lastModifiedMs);
    const mime = inferAudioMime(file);

    return {
      id: `audio-${idx}-${file.name}`,
      title: file.name,
      subtitle: `${file.relativePath || file.path} · ${modified}`,
      accessories: [ext, size],
      detailMarkdown: [
        `# ${file.name}`,
        "",
        `- **Format:** ${ext} (\`${mime}\`)`,
        `- **Size:** ${size}`,
        `- **Modified:** ${modified}`,
        `- **Location:** \`${file.relativePath || file.path}\``,
        "",
        "Press **Enter** to play this audio file in your default Android audio player.",
      ].join("\n"),
      actions: [
        {
          title: "Play Audio File",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `open:${mime}|${file.path}`,
          },
        },
        {
          title: "Start New Recording",
          shortcut: "Ctrl+R",
          onAction: {
            type: "intent",
            action: "android.provider.MediaStore.RECORD_SOUND",
          },
        },
      ],
    };
  });

  const items: ListItem[] = [...quickItems, ...fileItems];

  if (files.length === 0 && lower.length === 0) {
    items.push({
      id: "info-no-audio",
      title: error ? "Recent Audio Unavailable" : "No Recent Audio Files Found",
      subtitle: error
        ? "Grant storage access to list recent .m4a/.mp3/.wav recordings"
        : "Checked last 30 recent files for .m4a, .mp3, .wav, .ogg, .aac, .3gp",
      accessories: ["Info"],
      detailMarkdown: [
        "# Recent Audio Recordings",
        "",
        error
          ? `Could not scan recent files: \`${error}\``
          : "No recent audio recordings (`.m4a`, `.mp3`, `.wav`, `.ogg`, `.aac`, `.3gp`) were found in your last 30 files.",
        "",
        "Use **Start Voice Recording** above to capture a new memo.",
      ].join("\n"),
      actions: [
        {
          title: "Start Voice Recording",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.provider.MediaStore.RECORD_SOUND",
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Record a voice memo or filter recent audio files...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const { files, error } = await fetchRecentAudioFiles();
  return buildView(files, error, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  if (handlerId.startsWith("open:")) {
    const payload = handlerId.slice(5);
    const sep = payload.indexOf("|");
    if (sep > 0) {
      const mimeType = payload.slice(0, sep);
      const filePath = payload.slice(sep + 1);
      try {
        await host.system.openLocalFile(filePath, mimeType);
        host.toast("Opening audio recording", "success");
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        host.toast(`Could not open file: ${msg}`, "failure");
      }
    }
  }
  const { files, error } = await fetchRecentAudioFiles();
  return buildView(files, error, context.query);
}
