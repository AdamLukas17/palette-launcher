import type {
  ListItem,
  MediaCommand,
  PluginContext,
  ViewResult,
} from "@gbook-launcher/api";

interface MediaControlSpec {
  id: string;
  command: MediaCommand;
  title: string;
  subtitle: string;
  badge: string;
  toastMessage: string;
  keywords: string[];
  description: string;
}

const MEDIA_CONTROLS: MediaControlSpec[] = [
  {
    id: "media-play-pause",
    command: "play_pause",
    title: "Play / Pause",
    subtitle: "Toggle playback on the active media session",
    badge: "Playback",
    toastMessage: "Toggled Play / Pause",
    keywords: ["play", "pause", "toggle", "resume", "stop", "music", "video"],
    description:
      "Sends a hardware **MEDIA_PLAY_PAUSE** key event to pause or resume your active music, podcast, or video player.",
  },
  {
    id: "media-next",
    command: "next",
    title: "Next Track",
    subtitle: "Skip forward to the next song, episode, or video",
    badge: "Skip",
    toastMessage: "Skipped to Next Track",
    keywords: ["next", "skip", "forward", "track", "song"],
    description:
      "Sends a **MEDIA_NEXT** key event to jump ahead to the next item in the active playback queue.",
  },
  {
    id: "media-previous",
    command: "previous",
    title: "Previous Track",
    subtitle: "Restart current track or return to the previous item",
    badge: "Back",
    toastMessage: "Jumped to Previous Track",
    keywords: ["previous", "prev", "back", "rewind", "last", "track"],
    description:
      "Sends a **MEDIA_PREVIOUS** key event to restart the current track or skip back to the previous one.",
  },
  {
    id: "media-vol-up",
    command: "vol_up",
    title: "Volume Up",
    subtitle: "Increase media output volume by one step",
    badge: "Vol +",
    toastMessage: "Volume Up",
    keywords: ["volume", "vol", "up", "louder", "increase", "raise", "+"],
    description:
      "Raises the system **Music / Media** audio stream volume by one step.",
  },
  {
    id: "media-vol-down",
    command: "vol_down",
    title: "Volume Down",
    subtitle: "Decrease media output volume by one step",
    badge: "Vol -",
    toastMessage: "Volume Down",
    keywords: ["volume", "vol", "down", "quieter", "decrease", "lower", "-"],
    description:
      "Lowers the system **Music / Media** audio stream volume by one step.",
  },
  {
    id: "media-mute",
    command: "mute",
    title: "Toggle Mute",
    subtitle: "Mute or unmute media audio output immediately",
    badge: "Mute",
    toastMessage: "Toggled Mute",
    keywords: ["mute", "unmute", "silent", "silence", "quiet", "off"],
    description:
      "Toggles mute on the system **Music / Media** audio stream without stopping playback.",
  },
];

const COMMAND_BY_NAME: Record<MediaCommand, MediaControlSpec> = {
  play_pause: MEDIA_CONTROLS[0],
  next: MEDIA_CONTROLS[1],
  previous: MEDIA_CONTROLS[2],
  vol_up: MEDIA_CONTROLS[3],
  vol_down: MEDIA_CONTROLS[4],
  mute: MEDIA_CONTROLS[5],
};

function isMediaCommand(value: string): value is MediaCommand {
  return (
    value === "play_pause" ||
    value === "next" ||
    value === "previous" ||
    value === "vol_up" ||
    value === "vol_down" ||
    value === "mute"
  );
}

function matchesQuery(tokens: string[], haystack: string): boolean {
  if (tokens.length === 0) return true;
  const lower = haystack.toLowerCase();
  return tokens.every((t) => lower.includes(t));
}

function buildListView(query: string): ViewResult {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const items: ListItem[] = [];

  for (const spec of MEDIA_CONTROLS) {
    const searchable = `${spec.title} ${spec.subtitle} ${spec.command} ${spec.keywords.join(" ")}`;
    if (!matchesQuery(tokens, searchable)) continue;

    items.push({
      id: spec.id,
      title: spec.title,
      subtitle: spec.subtitle,
      accessories: [spec.badge, "↵"],
      detailMarkdown: [
        `# ${spec.title}`,
        "",
        spec.description,
        "",
        `- **Command:** \`${spec.command}\``,
        "- **Shortcut:** Press **Enter** to execute immediately.",
      ].join("\n"),
      actions: [
        {
          title: spec.title,
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `media:${spec.command}`,
          },
        },
        {
          title: "Open Sound Settings",
          shortcut: "Ctrl+S",
          onAction: {
            type: "intent",
            action: "android.settings.SOUND_SETTINGS",
          },
        },
      ],
    });
  }

  const soundSearchable =
    "open sound settings audio mixer volume output bluetooth speaker headphones";
  if (matchesQuery(tokens, soundSearchable)) {
    items.push({
      id: "media-sound-settings",
      title: "Open Sound Settings",
      subtitle: "Adjust media, call, alarm volumes, and audio output",
      accessories: ["Settings", "↵"],
      detailMarkdown: [
        "# Open Sound Settings",
        "",
        "Launches Android's native **Sound & Vibration** settings panel.",
        "",
        "- **Intent:** `android.settings.SOUND_SETTINGS`",
        "- Configure media volume sliders, output devices, and notification sounds.",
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
    });
  }

  if (items.length === 0) {
    items.push({
      id: "media-no-match",
      title: `No media command matching "${query.trim()}"`,
      subtitle: "Try: next, prev, mute, vol up, vol down, or sound",
      accessories: ["Tip"],
      detailMarkdown: [
        "# Media Controller",
        "",
        "Available quick filters:",
        "",
        "- `play` — Play / Pause",
        "- `play next` — Next Track",
        "- `play prev` — Previous Track",
        "- `play vol up` / `play vol down` — Volume controls",
        "- `play mute` — Toggle Mute",
        "- `play sound` — Open Sound Settings",
      ].join("\n"),
      actions: [
        {
          title: "Toggle Play / Pause",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: "media:play_pause",
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Filter media controls (next, prev, mute, vol up, sound)...",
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
  if (handlerId.startsWith("media:")) {
    const cmd = handlerId.slice(6);
    if (isMediaCommand(cmd)) {
      try {
        await host.system.mediaControl(cmd);
        const spec = COMMAND_BY_NAME[cmd];
        host.toast(spec.toastMessage, "success");
      } catch {
        host.toast("Failed to send media control", "failure");
      }
    } else {
      host.toast("Unknown media command", "failure");
    }
  }
  return buildListView(context.query);
}
