import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface FocusItemSpec {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  keywords: string[];
  item: ListItem;
}

const FOCUS_ITEMS: FocusItemSpec[] = [
  {
    id: "focus-lofi-radio",
    title: "Lo-Fi Study Radio",
    subtitle: "24/7 mellow hip-hop beats for coding, writing, and studying",
    badge: "Stream",
    keywords: ["lofi", "lo-fi", "study", "radio", "beats", "music", "chill", "youtube"],
    item: {
      id: "focus-lofi-radio",
      title: "Lo-Fi Study Radio",
      subtitle: "24/7 mellow hip-hop beats for coding, writing, and studying",
      accessories: ["Stream", "↵"],
      detailMarkdown: [
        "# Lo-Fi Study Radio",
        "",
        "Continuous instrumental lo-fi hip-hop stream designed to keep steady momentum without distracting vocals.",
        "",
        "- **Best for:** Writing, coding, inbox triage, and afternoon sessions",
        "- **Source:** `youtube.com` (24/7 Live Radio)",
      ].join("\n"),
      actions: [
        {
          title: "Open Lo-Fi Study Radio",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
          },
        },
        {
          title: "Start 25m Focus Timer",
          shortcut: "Ctrl+T",
          onAction: {
            type: "intent",
            action: "android.intent.action.SET_TIMER",
            extras: {
              "android.intent.extra.alarm.LENGTH": 1500,
              "android.intent.extra.alarm.MESSAGE": "Focus Session (25m)",
              "android.intent.extra.alarm.SKIP_UI": true,
              LENGTH: 1500,
            },
          },
        },
      ],
    },
  },
  {
    id: "focus-rain-thunder",
    title: "Rain & Thunder",
    subtitle: "Natural rainfall and distant thunder to mask background chatter",
    badge: "Ambient",
    keywords: ["rain", "thunder", "storm", "weather", "nature", "ambient", "relax"],
    item: {
      id: "focus-rain-thunder",
      title: "Rain & Thunder",
      subtitle: "Natural rainfall and distant thunder to mask background chatter",
      accessories: ["Ambient", "↵"],
      detailMarkdown: [
        "# Rain & Thunder",
        "",
        "Rich rainstorm ambience that naturally masks unpredictable room noise and office chatter.",
        "",
        "- **Best for:** Deep reading, journaling, and blocking ambient noise",
        "- **Primary:** Rainy Mood (`rainymood.com`)",
        "- **Alt:** myNoise Customizable Rain Generator",
      ].join("\n"),
      actions: [
        {
          title: "Open Rain & Thunder",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://rainymood.com/",
          },
        },
        {
          title: "Open Customizable Rain Mixer (myNoise)",
          shortcut: "Ctrl+O",
          onAction: {
            type: "openUrl",
            url: "https://mynoise.net/NoiseMachines/rainNoiseGenerator.php",
          },
        },
      ],
    },
  },
  {
    id: "focus-brown-noise",
    title: "Brown Noise for Deep Focus",
    subtitle: "Warm, low-frequency rumble to quiet racing thoughts",
    badge: "Noise",
    keywords: ["brown", "noise", "deep", "adhd", "focus", "rumble", "pink", "white"],
    item: {
      id: "focus-brown-noise",
      title: "Brown Noise for Deep Focus",
      subtitle: "Warm, low-frequency rumble to quiet racing thoughts",
      accessories: ["Noise", "↵"],
      detailMarkdown: [
        "# Brown Noise for Deep Focus",
        "",
        "Softer and deeper than white noise, **Brown Noise** emphasizes low frequencies like a steady waterfall or distant ocean surf.",
        "",
        "- **Best for:** Intense concentration, debugging, and zoning out distractions",
        "- **Source:** 12-hour uninterrupted stream + myNoise generator",
      ].join("\n"),
      actions: [
        {
          title: "Play Brown Noise Stream",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://www.youtube.com/watch?v=RqzGzwTY-6w",
          },
        },
        {
          title: "Open myNoise Noise Generator",
          shortcut: "Ctrl+O",
          onAction: {
            type: "openUrl",
            url: "https://mynoise.net/NoiseMachines/whiteNoiseGenerator.php",
          },
        },
      ],
    },
  },
  {
    id: "focus-coffee-shop",
    title: "Coffee Shop Ambience",
    subtitle: "Gentle cafe murmur and espresso bar atmosphere",
    badge: "Cafe",
    keywords: ["coffee", "cafe", "shop", "ambience", "chatter", "creative", "jazz"],
    item: {
      id: "focus-coffee-shop",
      title: "Coffee Shop Ambience",
      subtitle: "Gentle cafe murmur and espresso bar atmosphere",
      accessories: ["Cafe", "↵"],
      detailMarkdown: [
        "# Coffee Shop Ambience",
        "",
        "Moderate ambient cafe noise (~70 dB) is linked to higher creative throughput compared to total silence.",
        "",
        "- **Best for:** Brainstorming, design work, and long writing sessions",
        "- **Primary:** myNoise Cafe Restaurant Generator",
      ].join("\n"),
      actions: [
        {
          title: "Open Coffee Shop Ambience",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://mynoise.net/NoiseMachines/cafeRestaurantNoiseGenerator.php",
          },
        },
        {
          title: "Open Coffitivity",
          shortcut: "Ctrl+O",
          onAction: {
            type: "openUrl",
            url: "https://coffitivity.com/",
          },
        },
      ],
    },
  },
  {
    id: "focus-binaural-beats",
    title: "Binaural Beats",
    subtitle: "40 Hz gamma & alpha wave tones for sustained alertness (use headphones)",
    badge: "Binaural",
    keywords: ["binaural", "beats", "gamma", "alpha", "40hz", "brainwave", "headphones"],
    item: {
      id: "focus-binaural-beats",
      title: "Binaural Beats",
      subtitle: "40 Hz gamma & alpha wave tones for sustained alertness (use headphones)",
      accessories: ["Binaural", "↵"],
      detailMarkdown: [
        "# Binaural Beats",
        "",
        "Subtle stereo frequency differentials designed to support calm alertness and sustained focus.",
        "",
        "- **Tip:** Wear stereo headphones for full binaural effect.",
        "- **Source:** myNoise Binaural Brainwave Generator",
      ].join("\n"),
      actions: [
        {
          title: "Open Binaural Beats Generator",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://mynoise.net/NoiseMachines/binauralBrainwaveGenerator.php",
          },
        },
      ],
    },
  },
  {
    id: "focus-timer-25m",
    title: "Start 25m Focus Timer",
    subtitle: "Launch a 25-minute Pomodoro sprint in the Clock app (1500s)",
    badge: "25m Timer",
    keywords: ["timer", "pomodoro", "25", "25m", "sprint", "clock", "alarm", "countdown"],
    item: {
      id: "focus-timer-25m",
      title: "Start 25m Focus Timer",
      subtitle: "Launch a 25-minute Pomodoro sprint in the Clock app (1500s)",
      accessories: ["25m Timer", "↵"],
      detailMarkdown: [
        "# Start 25m Focus Timer",
        "",
        "Triggers Android's native `SET_TIMER` intent for a classic **25-minute Pomodoro** block.",
        "",
        "| Parameter | Value |",
        "| :--- | :--- |",
        "| **Intent** | `android.intent.action.SET_TIMER` |",
        "| **Length** | `1500` seconds (25 minutes) |",
        "| **Label** | Focus Session (25m) |",
      ].join("\n"),
      actions: [
        {
          title: "Start 25m Focus Timer",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.intent.action.SET_TIMER",
            extras: {
              "android.intent.extra.alarm.LENGTH": 1500,
              "android.intent.extra.alarm.MESSAGE": "Focus Session (25m)",
              "android.intent.extra.alarm.SKIP_UI": true,
              LENGTH: 1500,
            },
          },
        },
        {
          title: "Open Do Not Disturb Settings",
          shortcut: "Ctrl+D",
          onAction: {
            type: "intent",
            action: "android.settings.ZEN_MODE_SETTINGS",
          },
        },
      ],
    },
  },
  {
    id: "focus-dnd-settings",
    title: "Do Not Disturb Settings",
    subtitle: "Silence notifications and configure Zen Mode schedules",
    badge: "DND",
    keywords: ["dnd", "do not disturb", "zen", "silence", "notifications", "mute", "settings"],
    item: {
      id: "focus-dnd-settings",
      title: "Do Not Disturb Settings",
      subtitle: "Silence notifications and configure Zen Mode schedules",
      accessories: ["DND", "↵"],
      detailMarkdown: [
        "# Do Not Disturb Settings",
        "",
        "Opens Android's **Do Not Disturb (Zen Mode)** configuration to block pings and alerts during deep work.",
        "",
        "- **Intent:** `android.settings.ZEN_MODE_SETTINGS`",
      ].join("\n"),
      actions: [
        {
          title: "Open Do Not Disturb Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.ZEN_MODE_SETTINGS",
          },
        },
      ],
    },
  },
];

export async function search(context: PluginContext): Promise<ViewResult> {
  const tokens = context.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered =
    tokens.length === 0
      ? FOCUS_ITEMS
      : FOCUS_ITEMS.filter((spec) => {
          const hay = `${spec.title} ${spec.subtitle} ${spec.badge} ${spec.keywords.join(" ")}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        });

  const items: ListItem[] = filtered.map((spec) => spec.item);

  if (items.length === 0) {
    items.push({
      id: "focus-no-match",
      title: `No focus ritual matching "${context.query.trim()}"`,
      subtitle: "Try: lofi, rain, brown noise, coffee, binaural, timer, or dnd",
      accessories: ["Tip"],
      detailMarkdown: [
        "# Focus Soundscapes & Rituals",
        "",
        ...FOCUS_ITEMS.map((f) => `- **${f.title}** — ${f.subtitle}`),
      ].join("\n"),
      actions: [
        {
          title: "Start 25m Focus Timer",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.intent.action.SET_TIMER",
            extras: {
              "android.intent.extra.alarm.LENGTH": 1500,
              "android.intent.extra.alarm.MESSAGE": "Focus Session (25m)",
              "android.intent.extra.alarm.SKIP_UI": true,
              LENGTH: 1500,
            },
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Pick a soundscape (lofi, rain, brown, coffee, binaural), timer, or DND...",
    items,
  };
}
