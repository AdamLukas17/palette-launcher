import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface IconDef {
  id: string;
  name: string;
  category:
    | "Navigation"
    | "Actions"
    | "Communication"
    | "UI & Layout"
    | "System"
    | "Files & Dev"
    | "Design & Media"
    | "Status";
  composeIcon: string;
  paths: string[];
  tags: string[];
}

const ICONS: IconDef[] = [
  {
    id: "arrow",
    name: "Arrow Right",
    category: "Navigation",
    composeIcon: "Icons.Rounded.ArrowForward",
    paths: ["M5 12h14", "M13 5l7 7-7 7"],
    tags: ["arrow", "right", "next", "forward", "direction", "navigate"],
  },
  {
    id: "arrow-left",
    name: "Arrow Left",
    category: "Navigation",
    composeIcon: "Icons.Rounded.ArrowBack",
    paths: ["M19 12H5", "M11 19l-7-7 7-7"],
    tags: ["arrow", "left", "back", "previous", "return"],
  },
  {
    id: "chevron-down",
    name: "Chevron Down",
    category: "Navigation",
    composeIcon: "Icons.Rounded.KeyboardArrowDown",
    paths: ["M6 9l6 6 6-6"],
    tags: ["chevron", "down", "dropdown", "expand", "caret"],
  },
  {
    id: "search",
    name: "Search",
    category: "Actions",
    composeIcon: "Icons.Rounded.Search",
    paths: ["M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M21 21l-4.35-4.35"],
    tags: ["search", "find", "magnifier", "lookup", "query"],
  },
  {
    id: "check",
    name: "Check",
    category: "Status",
    composeIcon: "Icons.Rounded.Check",
    paths: ["M20 6L9 17l-5-5"],
    tags: ["check", "checkmark", "done", "ok", "confirm", "tick"],
  },
  {
    id: "close",
    name: "Close",
    category: "Actions",
    composeIcon: "Icons.Rounded.Close",
    paths: ["M18 6L6 18", "M6 6l12 12"],
    tags: ["close", "cancel", "dismiss", "x", "remove", "exit"],
  },
  {
    id: "plus",
    name: "Plus",
    category: "Actions",
    composeIcon: "Icons.Rounded.Add",
    paths: ["M12 5v14", "M5 12h14"],
    tags: ["plus", "add", "new", "create", "insert"],
  },
  {
    id: "minus",
    name: "Minus",
    category: "Actions",
    composeIcon: "Icons.Rounded.Remove",
    paths: ["M5 12h14"],
    tags: ["minus", "remove", "subtract", "collapse", "dash"],
  },
  {
    id: "edit",
    name: "Edit",
    category: "Actions",
    composeIcon: "Icons.Rounded.Edit",
    paths: [
      "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7",
      "M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z",
    ],
    tags: ["edit", "pencil", "write", "modify", "rename", "compose"],
  },
  {
    id: "trash",
    name: "Trash",
    category: "Actions",
    composeIcon: "Icons.Rounded.Delete",
    paths: [
      "M3 6h18",
      "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
      "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6",
      "M10 11v6",
      "M14 11v6",
    ],
    tags: ["trash", "delete", "bin", "remove", "discard"],
  },
  {
    id: "copy",
    name: "Copy",
    category: "Actions",
    composeIcon: "Icons.Rounded.ContentCopy",
    paths: [
      "M9 9h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z",
      "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1",
    ],
    tags: ["copy", "duplicate", "clipboard", "clone"],
  },
  {
    id: "share",
    name: "Share",
    category: "Communication",
    composeIcon: "Icons.Rounded.Share",
    paths: [
      "M18 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
      "M6 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
      "M18 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
      "M8.59 13.51l6.83 3.98",
      "M15.41 6.51l-6.82 3.98",
    ],
    tags: ["share", "send", "export", "network", "nodes"],
  },
  {
    id: "download",
    name: "Download",
    category: "Actions",
    composeIcon: "Icons.Rounded.Download",
    paths: [
      "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
      "M7 10l5 5 5-5",
      "M12 15V3",
    ],
    tags: ["download", "save", "export", "fetch", "arrow"],
  },
  {
    id: "upload",
    name: "Upload",
    category: "Actions",
    composeIcon: "Icons.Rounded.Upload",
    paths: [
      "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
      "M17 8l-5-5-5 5",
      "M12 3v12",
    ],
    tags: ["upload", "import", "publish", "cloud", "arrow"],
  },
  {
    id: "star",
    name: "Star",
    category: "Actions",
    composeIcon: "Icons.Rounded.Star",
    paths: [
      "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
    ],
    tags: ["star", "favorite", "bookmark", "rating", "featured"],
  },
  {
    id: "heart",
    name: "Heart",
    category: "Actions",
    composeIcon: "Icons.Rounded.Favorite",
    paths: [
      "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z",
    ],
    tags: ["heart", "like", "love", "favorite", "save"],
  },
  {
    id: "home",
    name: "Home",
    category: "Navigation",
    composeIcon: "Icons.Rounded.Home",
    paths: [
      "M3 10.5L12 3l9 7.5V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9.5z",
      "M9 22V12h6v10",
    ],
    tags: ["home", "house", "dashboard", "start", "main"],
  },
  {
    id: "settings",
    name: "Settings",
    category: "System",
    composeIcon: "Icons.Rounded.Settings",
    paths: [
      "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
      "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
    ],
    tags: ["settings", "gear", "cog", "preferences", "config"],
  },
  {
    id: "user",
    name: "User",
    category: "Communication",
    composeIcon: "Icons.Rounded.Person",
    paths: [
      "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2",
      "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    ],
    tags: ["user", "person", "account", "profile", "avatar"],
  },
  {
    id: "bell",
    name: "Bell",
    category: "Communication",
    composeIcon: "Icons.Rounded.Notifications",
    paths: [
      "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9",
      "M13.73 21a2 2 0 0 1-3.46 0",
    ],
    tags: ["bell", "notification", "alert", "alarm", "updates"],
  },
  {
    id: "mail",
    name: "Mail",
    category: "Communication",
    composeIcon: "Icons.Rounded.Mail",
    paths: [
      "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
      "M22 6l-10 7L2 6",
    ],
    tags: ["mail", "email", "envelope", "inbox", "message"],
  },
  {
    id: "calendar",
    name: "Calendar",
    category: "System",
    composeIcon: "Icons.Rounded.CalendarToday",
    paths: [
      "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
      "M16 2v4",
      "M8 2v4",
      "M3 10h18",
    ],
    tags: ["calendar", "date", "schedule", "event", "day"],
  },
  {
    id: "clock",
    name: "Clock",
    category: "System",
    composeIcon: "Icons.Rounded.Schedule",
    paths: [
      "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z",
      "M12 6v6l4 2",
    ],
    tags: ["clock", "time", "schedule", "timer", "history"],
  },
  {
    id: "lock",
    name: "Lock",
    category: "System",
    composeIcon: "Icons.Rounded.Lock",
    paths: [
      "M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z",
      "M7 11V7a5 5 0 0 1 10 0v4",
    ],
    tags: ["lock", "security", "password", "private", "auth"],
  },
  {
    id: "eye",
    name: "Eye",
    category: "UI & Layout",
    composeIcon: "Icons.Rounded.Visibility",
    paths: [
      "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z",
      "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    ],
    tags: ["eye", "view", "show", "visible", "preview", "watch"],
  },
  {
    id: "eye-off",
    name: "Eye Off",
    category: "UI & Layout",
    composeIcon: "Icons.Rounded.VisibilityOff",
    paths: [
      "M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.5 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94",
      "M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19",
      "M14.12 14.12a3 3 0 1 1-4.24-4.24",
      "M2 2l20 20",
    ],
    tags: ["eye-off", "hide", "hidden", "invisible", "password", "private"],
  },
  {
    id: "sun",
    name: "Sun",
    category: "System",
    composeIcon: "Icons.Rounded.LightMode",
    paths: [
      "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
      "M12 2v2",
      "M12 20v2",
      "M4.93 4.93l1.41 1.41",
      "M17.66 17.66l1.41 1.41",
      "M2 12h2",
      "M20 12h2",
      "M4.93 19.07l1.41-1.41",
      "M17.66 6.34l1.41-1.41",
    ],
    tags: ["sun", "light", "theme", "day", "brightness"],
  },
  {
    id: "moon",
    name: "Moon",
    category: "System",
    composeIcon: "Icons.Rounded.DarkMode",
    paths: ["M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"],
    tags: ["moon", "dark", "night", "theme", "sleep"],
  },
  {
    id: "filter",
    name: "Filter",
    category: "UI & Layout",
    composeIcon: "Icons.Rounded.FilterList",
    paths: ["M22 3H2l8 9.46V19l4 2v-8.54L22 3z"],
    tags: ["filter", "funnel", "sort", "refine", "query"],
  },
  {
    id: "sliders",
    name: "Sliders",
    category: "UI & Layout",
    composeIcon: "Icons.Rounded.Tune",
    paths: [
      "M4 21v-7",
      "M4 10V3",
      "M12 21v-9",
      "M12 8V3",
      "M20 21v-5",
      "M20 12V3",
      "M2 14h4",
      "M10 8h4",
      "M18 16h4",
    ],
    tags: ["sliders", "tune", "adjust", "controls", "equalizer", "settings"],
  },
  {
    id: "menu",
    name: "Menu",
    category: "Navigation",
    composeIcon: "Icons.Rounded.Menu",
    paths: ["M3 6h18", "M3 12h18", "M3 18h18"],
    tags: ["menu", "hamburger", "nav", "drawer", "bars"],
  },
  {
    id: "grid",
    name: "Grid",
    category: "UI & Layout",
    composeIcon: "Icons.Rounded.GridView",
    paths: [
      "M3 3h7v7H3z",
      "M14 3h7v7h-7z",
      "M14 14h7v7h-7z",
      "M3 14h7v7H3z",
    ],
    tags: ["grid", "layout", "cards", "bento", "dashboard", "tiles"],
  },
  {
    id: "list",
    name: "List",
    category: "UI & Layout",
    composeIcon: "Icons.Rounded.FormatListBulleted",
    paths: [
      "M8 6h13",
      "M8 12h13",
      "M8 18h13",
      "M3 6h.01",
      "M3 12h.01",
      "M3 18h.01",
    ],
    tags: ["list", "rows", "bullets", "items", "outline"],
  },
  {
    id: "link",
    name: "Link",
    category: "Communication",
    composeIcon: "Icons.Rounded.Link",
    paths: [
      "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
      "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
    ],
    tags: ["link", "url", "chain", "hyperlink", "attach"],
  },
  {
    id: "external-link",
    name: "External Link",
    category: "Navigation",
    composeIcon: "Icons.Rounded.OpenInNew",
    paths: [
      "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
      "M15 3h6v6",
      "M10 14L21 3",
    ],
    tags: ["external-link", "open", "new-tab", "outbound", "launch"],
  },
  {
    id: "code",
    name: "Code",
    category: "Files & Dev",
    composeIcon: "Icons.Rounded.Code",
    paths: ["M16 18l6-6-6-6", "M8 6l-6 6 6 6"],
    tags: ["code", "dev", "html", "brackets", "source", "snippet"],
  },
  {
    id: "terminal",
    name: "Terminal",
    category: "Files & Dev",
    composeIcon: "Icons.Rounded.Terminal",
    paths: ["M4 17l6-5-6-5", "M12 19h8"],
    tags: ["terminal", "console", "cli", "shell", "command", "prompt"],
  },
  {
    id: "image",
    name: "Image",
    category: "Design & Media",
    composeIcon: "Icons.Rounded.Image",
    paths: [
      "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
      "M8.5 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
      "M21 15l-5-5L5 21",
    ],
    tags: ["image", "photo", "picture", "gallery", "media", "asset"],
  },
  {
    id: "folder",
    name: "Folder",
    category: "Files & Dev",
    composeIcon: "Icons.Rounded.Folder",
    paths: [
      "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z",
    ],
    tags: ["folder", "directory", "files", "project", "group"],
  },
  {
    id: "file",
    name: "File",
    category: "Files & Dev",
    composeIcon: "Icons.Rounded.Description",
    paths: [
      "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z",
      "M14 2v6h6",
      "M16 13H8",
      "M16 17H8",
      "M10 9H8",
    ],
    tags: ["file", "document", "page", "doc", "note"],
  },
  {
    id: "spark",
    name: "Spark",
    category: "Design & Media",
    composeIcon: "Icons.Rounded.AutoAwesome",
    paths: [
      "M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z",
      "M19 3l.8 2.2L22 6l-2.2.8L19 9l-.8-2.2L16 6l2.2-.8L19 3z",
    ],
    tags: ["spark", "sparkle", "ai", "magic", "generate", "stars"],
  },
  {
    id: "bolt",
    name: "Bolt",
    category: "Status",
    composeIcon: "Icons.Rounded.Bolt",
    paths: ["M13 2L3 14h9l-1 8 10-12h-9l1-8z"],
    tags: ["bolt", "lightning", "fast", "instant", "power", "zap"],
  },
  {
    id: "info",
    name: "Info",
    category: "Status",
    composeIcon: "Icons.Rounded.Info",
    paths: [
      "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z",
      "M12 16v-4",
      "M12 8h.01",
    ],
    tags: ["info", "information", "help", "details", "about"],
  },
  {
    id: "warning",
    name: "Warning",
    category: "Status",
    composeIcon: "Icons.Rounded.Warning",
    paths: [
      "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z",
      "M12 9v4",
      "M12 17h.01",
    ],
    tags: ["warning", "alert", "caution", "danger", "triangle", "error"],
  },
  {
    id: "check-circle",
    name: "Check Circle",
    category: "Status",
    composeIcon: "Icons.Rounded.CheckCircle",
    paths: [
      "M22 11.08V12a10 10 0 1 1-5.93-9.14",
      "M22 4L12 14.01l-3-3",
    ],
    tags: ["check-circle", "success", "verified", "complete", "ok"],
  },
  {
    id: "palette",
    name: "Palette",
    category: "Design & Media",
    composeIcon: "Icons.Rounded.Palette",
    paths: [
      "M12 2a10 10 0 0 0 0 20 2.5 2.5 0 0 0 2.5-2.5c0-.62-.23-1.18-.62-1.61a1.5 1.5 0 0 1 1.12-2.39H17a5 5 0 0 0 5-5c0-4.42-4.48-8.5-10-8.5z",
      "M7.5 10.5h.01",
      "M10.5 6.5h.01",
      "M15.5 7.5h.01",
      "M17.5 11.5h.01",
    ],
    tags: ["palette", "color", "paint", "design", "theme", "swatch"],
  },
  {
    id: "layers",
    name: "Layers",
    category: "Design & Media",
    composeIcon: "Icons.Rounded.Layers",
    paths: [
      "M12 2L2 7l10 5 10-5-10-5z",
      "M2 17l10 5 10-5",
      "M2 12l10 5 10-5",
    ],
    tags: ["layers", "stack", "z-index", "depth", "figma", "design"],
  },
  {
    id: "play",
    name: "Play",
    category: "Design & Media",
    composeIcon: "Icons.Rounded.PlayArrow",
    paths: ["M6 4l14 8-14 8V4z"],
    tags: ["play", "start", "video", "audio", "media", "run"],
  },
  {
    id: "pause",
    name: "Pause",
    category: "Design & Media",
    composeIcon: "Icons.Rounded.Pause",
    paths: ["M6 4h4v16H6z", "M14 4h4v16h-4z"],
    tags: ["pause", "stop", "hold", "video", "audio", "media"],
  },
  {
    id: "refresh",
    name: "Refresh",
    category: "Actions",
    composeIcon: "Icons.Rounded.Refresh",
    paths: [
      "M23 4v6h-6",
      "M1 20v-6h6",
      "M3.51 9a9 9 0 0 1 14.85-3.36L23 10",
      "M20.49 15a9 9 0 0 1-14.85 3.36L1 14",
    ],
    tags: ["refresh", "reload", "sync", "retry", "update"],
  },
];

function buildInlineSvg(icon: IconDef): string {
  const pathLines = icon.paths.map((d) => `  <path d="${d}" />`).join("\n");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
    pathLines,
    "</svg>",
  ].join("\n");
}

function buildVectorDrawableXml(icon: IconDef): string {
  const pathLines = icon.paths
    .map(
      (d) =>
        `    <path\n        android:pathData="${d}"\n        android:strokeColor="#FF000000"\n        android:strokeWidth="2"\n        android:strokeLineCap="round"\n        android:strokeLineJoin="round" />`
    )
    .join("\n");

  return [
    `<!-- res/drawable/ic_${icon.id.replace(/-/g, "_")}.xml -->`,
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"`,
    `    android:width="24dp"`,
    `    android:height="24dp"`,
    `    android:viewportWidth="24"`,
    `    android:viewportHeight="24">`,
    pathLines,
    "</vector>",
  ].join("\n");
}

function buildComposeSnippet(icon: IconDef): string {
  return `Icon(imageVector = ${icon.composeIcon}, contentDescription = "${icon.name}")`;
}

function buildIconDetailMarkdown(icon: IconDef): string {
  const svg = buildInlineSvg(icon);
  const vd = buildVectorDrawableXml(icon);

  return [
    `# ${icon.name} (\`${icon.id}\`)`,
    `**Category:** ${icon.category} · **Grid:** 24×24 · **Stroke:** 2px round`,
    `**Compose:** \`${icon.composeIcon}\``,
    "",
    "### Inline SVG (`Enter`)",
    "```xml",
    svg,
    "```",
    "",
    "### Android VectorDrawable (`Ctrl+1`)",
    "```xml",
    vd,
    "```",
    "",
    "### Jetpack Compose (`Ctrl+2` / `Ctrl+3`)",
    "```kotlin",
    buildComposeSnippet(icon),
    "```",
  ].join("\n");
}

function buildIconActions(icon: IconDef): Action[] {
  return [
    {
      title: `Copy Inline <svg> (${icon.id})`,
      shortcut: "Enter",
      onAction: { type: "copy", text: buildInlineSvg(icon) },
    },
    {
      title: `Copy Android VectorDrawable XML`,
      shortcut: "Ctrl+1",
      onAction: { type: "copy", text: buildVectorDrawableXml(icon) },
    },
    {
      title: `Copy Compose ${icon.composeIcon}`,
      shortcut: "Ctrl+2",
      onAction: { type: "copy", text: icon.composeIcon },
    },
    {
      title: "Copy Compose Icon(...) Composable",
      shortcut: "Ctrl+3",
      onAction: { type: "copy", text: buildComposeSnippet(icon) },
    },
    {
      title: "Copy Raw SVG Path Data",
      shortcut: "Ctrl+4",
      onAction: { type: "copy", text: icon.paths.join(" ") },
    },
  ];
}

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const raw = (ctx.query || "").trim();
  const lower = raw.toLowerCase();
  const tokens = lower ? lower.split(/\s+/).filter(Boolean) : [];

  const matched = ICONS.filter((icon) => {
    if (tokens.length === 0) return true;
    const hay = [
      icon.id,
      icon.name,
      icon.category,
      icon.composeIcon,
      ...icon.tags,
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });

  // Prioritize exact id/name prefix matches
  if (lower) {
    matched.sort((a, b) => {
      const aExact = a.id === lower || a.name.toLowerCase() === lower ? 0 : a.id.startsWith(lower) ? 1 : 2;
      const bExact = b.id === lower || b.name.toLowerCase() === lower ? 0 : b.id.startsWith(lower) ? 1 : 2;
      return aExact - bExact;
    });
  }

  const items: ListItem[] = matched.map((icon) => ({
    id: `icon-${icon.id}`,
    title: `${icon.name}  (${icon.id})`,
    subtitle: `${icon.category} · ${icon.composeIcon} · ${icon.paths.length} ${icon.paths.length === 1 ? "path" : "paths"}`,
    accessories: ["24×24", icon.category, "SVG ↵"],
    detailMarkdown: buildIconDetailMarkdown(icon),
    actions: buildIconActions(icon),
  }));

  if (items.length === 0) {
    items.push({
      id: "icon-no-match",
      title: `No icons matching "${raw}"`,
      subtitle:
        "Try: arrow, search, check, edit, trash, copy, share, lock, eye, sun, moon, sliders, code, spark, bolt, palette, layers, play",
      accessories: [`${ICONS.length} Icons`],
      actions: [],
    });
  }

  return {
    type: "list",
    placeholder: `Search ${ICONS.length} offline 24×24 icons (arrow, search, spark, palette, layers, code...)`,
    items,
  };
}
