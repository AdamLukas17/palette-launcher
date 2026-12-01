import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface SymbolEntry {
  char: string;
  name: string;
  category: string;
  keywords: string[];
}

const CATALOG: SymbolEntry[] = [
  // Smileys & Faces
  { char: "😀", name: "Grinning Face", category: "Smileys", keywords: ["smile", "happy", "grin", "joy"] },
  { char: "😄", name: "Grinning Face with Smiling Eyes", category: "Smileys", keywords: ["happy", "laugh", "cheerful"] },
  { char: "😁", name: "Beaming Face", category: "Smileys", keywords: ["grin", "cheese", "happy"] },
  { char: "😂", name: "Face with Tears of Joy", category: "Smileys", keywords: ["lol", "laugh", "cry", "funny", "haha"] },
  { char: "🤣", name: "Rolling on the Floor Laughing", category: "Smileys", keywords: ["rofl", "lmao", "hilarious"] },
  { char: "😊", name: "Smiling Face with Smiling Eyes", category: "Smileys", keywords: ["blush", "warm", "friendly"] },
  { char: "😉", name: "Winking Face", category: "Smileys", keywords: ["wink", "flirt", "joke"] },
  { char: "😍", name: "Smiling Face with Heart-Eyes", category: "Smileys", keywords: ["love", "crush", "adore"] },
  { char: "🥰", name: "Smiling Face with Hearts", category: "Smileys", keywords: ["love", "affection", "sweet"] },
  { char: "😎", name: "Smiling Face with Sunglasses", category: "Smileys", keywords: ["cool", "shades", "chill"] },
  { char: "🤔", name: "Thinking Face", category: "Smileys", keywords: ["hmm", "think", "ponder", "wonder"] },
  { char: "🤨", name: "Face with Raised Eyebrow", category: "Smileys", keywords: ["skeptical", "doubt", "sus"] },
  { char: "😐", name: "Neutral Face", category: "Smileys", keywords: ["meh", "blank", "deadpan"] },
  { char: "🙄", name: "Face with Rolling Eyes", category: "Smileys", keywords: ["eyeroll", "annoyed", "whatever"] },
  { char: "😮", name: "Face with Open Mouth", category: "Smileys", keywords: ["wow", "surprised", "whoa"] },
  { char: "🤯", name: "Exploding Head", category: "Smileys", keywords: ["mindblown", "shocked", "amazed"] },
  { char: "🥳", name: "Partying Face", category: "Smileys", keywords: ["party", "celebrate", "birthday", "hooray"] },
  { char: "😅", name: "Grinning Face with Sweat", category: "Smileys", keywords: ["phew", "nervous", "relief", "awkward"] },
  { char: "😬", name: "Grimacing Face", category: "Smileys", keywords: ["awkward", "yikes", "cringe"] },
  { char: "😢", name: "Crying Face", category: "Smileys", keywords: ["sad", "tear", "cry"] },
  { char: "😭", name: "Loudly Crying Face", category: "Smileys", keywords: ["sob", "bawl", "sad", "tears"] },
  { char: "😤", name: "Face with Steam from Nose", category: "Smileys", keywords: ["triumph", "huff", "frustrated"] },
  { char: "😡", name: "Pouting Face", category: "Smileys", keywords: ["angry", "mad", "rage"] },
  { char: "😴", name: "Sleeping Face", category: "Smileys", keywords: ["sleep", "zzz", "tired"] },
  { char: "🤓", name: "Nerd Face", category: "Smileys", keywords: ["geek", "glasses", "smart"] },
  { char: "🫡", name: "Saluting Face", category: "Smileys", keywords: ["salute", "respect", "yes sir", "roger"] },
  { char: "🫠", name: "Melting Face", category: "Smileys", keywords: ["melt", "hot", "embarrassed"] },
  { char: "👀", name: "Eyes", category: "Smileys", keywords: ["look", "watching", "peek", "see"] },

  // Gestures & Hands
  { char: "👍", name: "Thumbs Up", category: "Gestures", keywords: ["yes", "ok", "approve", "good", "like", "+1"] },
  { char: "👎", name: "Thumbs Down", category: "Gestures", keywords: ["no", "bad", "disapprove", "-1"] },
  { char: "👏", name: "Clapping Hands", category: "Gestures", keywords: ["clap", "bravo", "applause", "congrats"] },
  { char: "🙌", name: "Raising Hands", category: "Gestures", keywords: ["hooray", "praise", "celebrate", "yay"] },
  { char: "🙏", name: "Folded Hands", category: "Gestures", keywords: ["please", "thanks", "thank you", "pray"] },
  { char: "🤝", name: "Handshake", category: "Gestures", keywords: ["deal", "agree", "partner"] },
  { char: "👋", name: "Waving Hand", category: "Gestures", keywords: ["hello", "hi", "bye", "wave"] },
  { char: "✌️", name: "Victory Hand", category: "Gestures", keywords: ["peace", "two", "win"] },
  { char: "🤞", name: "Crossed Fingers", category: "Gestures", keywords: ["luck", "hope", "wish"] },
  { char: "👌", name: "OK Hand", category: "Gestures", keywords: ["perfect", "nice", "okay"] },
  { char: "💪", name: "Flexed Biceps", category: "Gestures", keywords: ["strong", "muscle", "power", "workout"] },
  { char: "👉", name: "Backhand Index Pointing Right", category: "Gestures", keywords: ["point", "right", "next"] },
  { char: "👈", name: "Backhand Index Pointing Left", category: "Gestures", keywords: ["point", "left", "back"] },
  { char: "☝️", name: "Index Pointing Up", category: "Gestures", keywords: ["point", "up", "idea", "one"] },

  // Hearts & Reactions
  { char: "❤️", name: "Red Heart", category: "Reactions", keywords: ["love", "heart", "like"] },
  { char: "🧡", name: "Orange Heart", category: "Reactions", keywords: ["love", "heart", "orange"] },
  { char: "💛", name: "Yellow Heart", category: "Reactions", keywords: ["love", "heart", "yellow"] },
  { char: "💚", name: "Green Heart", category: "Reactions", keywords: ["love", "heart", "green"] },
  { char: "💙", name: "Blue Heart", category: "Reactions", keywords: ["love", "heart", "blue"] },
  { char: "💜", name: "Purple Heart", category: "Reactions", keywords: ["love", "heart", "purple"] },
  { char: "🔥", name: "Fire", category: "Reactions", keywords: ["lit", "hot", "flame", "awesome", "trending"] },
  { char: "✨", name: "Sparkles", category: "Reactions", keywords: ["magic", "shine", "new", "clean", "stars"] },
  { char: "🎉", name: "Party Popper", category: "Reactions", keywords: ["tada", "celebrate", "congrats", "launch"] },
  { char: "💯", name: "Hundred Points", category: "Reactions", keywords: ["100", "perfect", "agree", "score"] },
  { char: "⚡", name: "High Voltage", category: "Reactions", keywords: ["lightning", "fast", "bolt", "zap", "power"] },
  { char: "💥", name: "Collision", category: "Reactions", keywords: ["boom", "bang", "crash"] },

  // Work, Tech & Objects
  { char: "🚀", name: "Rocket", category: "Tech", keywords: ["launch", "ship", "deploy", "fast", "space"] },
  { char: "💻", name: "Laptop", category: "Tech", keywords: ["computer", "code", "dev", "work"] },
  { char: "📱", name: "Mobile Phone", category: "Tech", keywords: ["android", "phone", "smartphone", "app"] },
  { char: "⚙️", name: "Gear", category: "Tech", keywords: ["settings", "config", "preferences", "cog"] },
  { char: "🔧", name: "Wrench", category: "Tech", keywords: ["tool", "fix", "repair", "build"] },
  { char: "🐛", name: "Bug", category: "Tech", keywords: ["issue", "defect", "debug", "insect"] },
  { char: "🧪", name: "Test Tube", category: "Tech", keywords: ["test", "experiment", "lab", "science"] },
  { char: "📦", name: "Package", category: "Tech", keywords: ["box", "release", "bundle", "npm", "ship"] },
  { char: "🔒", name: "Locked", category: "Tech", keywords: ["security", "private", "lock", "auth"] },
  { char: "🔓", name: "Unlocked", category: "Tech", keywords: ["open", "unlock", "public"] },
  { char: "🔑", name: "Key", category: "Tech", keywords: ["password", "token", "secret", "access"] },
  { char: "📝", name: "Memo", category: "Work", keywords: ["note", "write", "docs", "edit"] },
  { char: "📌", name: "Pushpin", category: "Work", keywords: ["pin", "important", "bookmark"] },
  { char: "📎", name: "Paperclip", category: "Work", keywords: ["attach", "file", "clip"] },
  { char: "📁", name: "File Folder", category: "Work", keywords: ["directory", "folder", "files"] },
  { char: "📅", name: "Calendar", category: "Work", keywords: ["date", "schedule", "event", "meeting"] },
  { char: "⏰", name: "Alarm Clock", category: "Work", keywords: ["time", "timer", "deadline", "clock"] },
  { char: "💡", name: "Light Bulb", category: "Work", keywords: ["idea", "tip", "insight", "bright"] },
  { char: "🎯", name: "Bullseye", category: "Work", keywords: ["target", "goal", "focus", "hit"] },
  { char: "📊", name: "Bar Chart", category: "Work", keywords: ["metrics", "analytics", "stats", "data"] },
  { char: "📈", name: "Chart Increasing", category: "Work", keywords: ["growth", "up", "stonks", "trend"] },
  { char: "🔗", name: "Link", category: "Work", keywords: ["url", "chain", "hyperlink"] },
  { char: "⚠️", name: "Warning", category: "Status", keywords: ["alert", "caution", "danger", "warn"] },
  { char: "✅", name: "Check Mark Button", category: "Status", keywords: ["done", "pass", "ok", "green", "yes"] },
  { char: "❌", name: "Cross Mark", category: "Status", keywords: ["fail", "error", "no", "wrong", "cancel"] },
  { char: "🚧", name: "Construction", category: "Status", keywords: ["wip", "progress", "building"] },
  { char: "🔍", name: "Magnifying Glass", category: "Status", keywords: ["search", "find", "inspect", "zoom"] },

  // Nature & Food
  { char: "☀️", name: "Sun", category: "Nature", keywords: ["sunny", "day", "bright", "weather"] },
  { char: "🌙", name: "Crescent Moon", category: "Nature", keywords: ["night", "dark", "sleep"] },
  { char: "⭐", name: "Star", category: "Nature", keywords: ["favorite", "rating", "gold"] },
  { char: "🌈", name: "Rainbow", category: "Nature", keywords: ["color", "pride", "sky"] },
  { char: "☁️", name: "Cloud", category: "Nature", keywords: ["weather", "sky", "saas"] },
  { char: "🌧️", name: "Cloud with Rain", category: "Nature", keywords: ["rain", "weather", "storm"] },
  { char: "❄️", name: "Snowflake", category: "Nature", keywords: ["snow", "cold", "winter", "freeze"] },
  { char: "🌱", name: "Seedling", category: "Nature", keywords: ["plant", "grow", "new", "sprout"] },
  { char: "🌍", name: "Globe Europe-Africa", category: "Nature", keywords: ["world", "earth", "global", "web"] },
  { char: "☕", name: "Hot Beverage", category: "Food", keywords: ["coffee", "tea", "cafe", "morning"] },
  { char: "🍕", name: "Pizza", category: "Food", keywords: ["food", "slice", "lunch", "dinner"] },
  { char: "🍔", name: "Hamburger", category: "Food", keywords: ["burger", "food", "lunch"] },
  { char: "🌮", name: "Taco", category: "Food", keywords: ["food", "mexican", "tuesday"] },
  { char: "🍣", name: "Sushi", category: "Food", keywords: ["food", "japanese"] },
  { char: "🎂", name: "Birthday Cake", category: "Food", keywords: ["cake", "birthday", "dessert"] },
  { char: "🍻", name: "Clinking Beer Mugs", category: "Food", keywords: ["cheers", "drinks", "beer"] },

  // Arrows & Keyboard Symbols
  { char: "→", name: "Rightwards Arrow", category: "Arrows", keywords: ["arrow", "right", "next", "to", "->"] },
  { char: "←", name: "Leftwards Arrow", category: "Arrows", keywords: ["arrow", "left", "back", "from", "<-"] },
  { char: "↑", name: "Upwards Arrow", category: "Arrows", keywords: ["arrow", "up", "increase"] },
  { char: "↓", name: "Downwards Arrow", category: "Arrows", keywords: ["arrow", "down", "decrease"] },
  { char: "↔", name: "Left Right Arrow", category: "Arrows", keywords: ["arrow", "both", "bidirectional", "<->"] },
  { char: "↕", name: "Up Down Arrow", category: "Arrows", keywords: ["arrow", "vertical"] },
  { char: "↗", name: "North East Arrow", category: "Arrows", keywords: ["arrow", "external", "diagonal", "up right"] },
  { char: "↘", name: "South East Arrow", category: "Arrows", keywords: ["arrow", "diagonal", "down right"] },
  { char: "⇒", name: "Rightwards Double Arrow", category: "Arrows", keywords: ["implies", "fat arrow", "=>"] },
  { char: "↵", name: "Downwards Arrow with Corner Leftwards", category: "Keyboard", keywords: ["enter", "return", "newline", "key"] },
  { char: "⌘", name: "Command Key", category: "Keyboard", keywords: ["cmd", "mac", "apple", "shortcut", "key"] },
  { char: "⌥", name: "Option Key", category: "Keyboard", keywords: ["alt", "option", "mac", "key"] },
  { char: "⇧", name: "Shift Key", category: "Keyboard", keywords: ["shift", "up", "modifier", "key"] },
  { char: "⌃", name: "Control Key", category: "Keyboard", keywords: ["ctrl", "control", "caret", "key"] },
  { char: "⌫", name: "Backspace Key", category: "Keyboard", keywords: ["delete", "backspace", "erase", "key"] },
  { char: "⇥", name: "Tab Key", category: "Keyboard", keywords: ["tab", "indent", "key"] },
  { char: "⎋", name: "Escape Key", category: "Keyboard", keywords: ["esc", "escape", "cancel", "key"] },

  // Checkmarks, Bullets & Punctuation
  { char: "✓", name: "Check Mark", category: "Symbols", keywords: ["check", "tick", "yes", "done", "ok"] },
  { char: "✔", name: "Heavy Check Mark", category: "Symbols", keywords: ["check", "bold", "tick", "done"] },
  { char: "✗", name: "Ballot X", category: "Symbols", keywords: ["cross", "x", "no", "fail", "wrong"] },
  { char: "✘", name: "Heavy Ballot X", category: "Symbols", keywords: ["cross", "bold", "x", "fail"] },
  { char: "★", name: "Black Star", category: "Symbols", keywords: ["star", "filled", "rating", "favorite"] },
  { char: "☆", name: "White Star", category: "Symbols", keywords: ["star", "outline", "empty", "rating"] },
  { char: "•", name: "Bullet", category: "Symbols", keywords: ["dot", "list", "bullet", "separator"] },
  { char: "·", name: "Middle Dot", category: "Symbols", keywords: ["interpunct", "dot", "separator", "middot"] },
  { char: "—", name: "Em Dash", category: "Symbols", keywords: ["dash", "mdash", "long dash", "--"] },
  { char: "–", name: "En Dash", category: "Symbols", keywords: ["dash", "ndash", "range"] },
  { char: "…", name: "Horizontal Ellipsis", category: "Symbols", keywords: ["dots", "ellipsis", "more", "..."] },
  { char: "§", name: "Section Sign", category: "Symbols", keywords: ["section", "legal", "law", "paragraph"] },
  { char: "©", name: "Copyright Sign", category: "Symbols", keywords: ["copyright", "legal", "(c)"] },
  { char: "®", name: "Registered Sign", category: "Symbols", keywords: ["registered", "trademark", "(r)"] },
  { char: "™", name: "Trade Mark Sign", category: "Symbols", keywords: ["tm", "trademark", "brand"] },

  // Math & Currency
  { char: "±", name: "Plus-Minus Sign", category: "Math", keywords: ["plus", "minus", "tolerance", "+-"] },
  { char: "×", name: "Multiplication Sign", category: "Math", keywords: ["multiply", "times", "cross", "x"] },
  { char: "÷", name: "Division Sign", category: "Math", keywords: ["divide", "obelus", "math"] },
  { char: "≈", name: "Almost Equal To", category: "Math", keywords: ["approx", "approximately", "about", "~="] },
  { char: "≠", name: "Not Equal To", category: "Math", keywords: ["not equal", "different", "!="] },
  { char: "≤", name: "Less-Than or Equal To", category: "Math", keywords: ["less", "lte", "<="] },
  { char: "≥", name: "Greater-Than or Equal To", category: "Math", keywords: ["greater", "gte", ">="] },
  { char: "°", name: "Degree Sign", category: "Math", keywords: ["degree", "temperature", "celsius", "angle"] },
  { char: "∞", name: "Infinity", category: "Math", keywords: ["infinity", "forever", "endless", "inf"] },
  { char: "π", name: "Greek Small Letter Pi", category: "Math", keywords: ["pi", "3.14", "circle", "math"] },
  { char: "∑", name: "N-Ary Summation", category: "Math", keywords: ["sum", "sigma", "total", "math"] },
  { char: "√", name: "Square Root", category: "Math", keywords: ["sqrt", "radical", "root", "math"] },
  { char: "∆", name: "Increment / Delta", category: "Math", keywords: ["delta", "change", "diff", "triangle"] },
  { char: "€", name: "Euro Sign", category: "Currency", keywords: ["euro", "eur", "money", "currency"] },
  { char: "£", name: "Pound Sign", category: "Currency", keywords: ["pound", "gbp", "sterling", "money"] },
  { char: "¥", name: "Yen / Yuan Sign", category: "Currency", keywords: ["yen", "jpy", "yuan", "cny", "money"] },
  { char: "¢", name: "Cent Sign", category: "Currency", keywords: ["cent", "cents", "money"] },
  { char: "₹", name: "Indian Rupee Sign", category: "Currency", keywords: ["rupee", "inr", "money"] },
];

function toUnicodeCodepoints(str: string): string {
  const cps: string[] = [];
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) {
      cps.push(`U+${cp.toString(16).toUpperCase().padStart(4, "0")}`);
    }
  }
  return cps.join(" ");
}

function toJsEscape(str: string): string {
  let out = "";
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) {
      out += `\\u{${cp.toString(16).toUpperCase()}}`;
    }
  }
  return out;
}

function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
}

function scoreEntry(entry: SymbolEntry, query: string): number {
  const q = query.toLowerCase();
  if (entry.char === query) return 1000;
  const name = entry.name.toLowerCase();
  const cat = entry.category.toLowerCase();

  if (name === q) return 500;
  if (entry.keywords.some((k) => k === q)) return 450;
  if (name.startsWith(q)) return 350;
  if (entry.keywords.some((k) => k.startsWith(q))) return 300;
  if (name.includes(q)) return 220;
  if (entry.keywords.some((k) => k.includes(q))) return 180;
  if (cat.includes(q)) return 140;

  // Multi-word AND matching
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const blob = `${name} ${cat} ${entry.keywords.join(" ")}`;
    if (tokens.every((t) => blob.includes(t))) return 200;
  }

  // Fuzzy subsequence fallback
  if (q.length >= 2) {
    if (isSubsequence(q, name)) return 80;
    if (entry.keywords.some((k) => isSubsequence(q, k))) return 60;
  }

  return 0;
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const trimmed = context.query.trim();

  let matched: SymbolEntry[];
  if (!trimmed) {
    matched = CATALOG;
  } else {
    matched = CATALOG.map((entry) => ({ entry, score: scoreEntry(entry, trimmed) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.entry);
  }

  const items: ListItem[] = matched.slice(0, 60).map((entry, idx) => {
    const codepoints = toUnicodeCodepoints(entry.char);
    const jsEscape = toJsEscape(entry.char);

    return {
      id: `sym-${idx}-${codepoints}`,
      title: `${entry.char}  ${entry.name}`,
      subtitle: `${entry.category} · ${entry.keywords.slice(0, 5).join(", ")}`,
      accessories: [entry.category, codepoints],
      detailMarkdown: [
        `# ${entry.char}`,
        "",
        `## ${entry.name}`,
        "",
        `- **Category:** ${entry.category}`,
        `- **Unicode:** \`${codepoints}\``,
        `- **JS Escape:** \`${jsEscape}\``,
        `- **Keywords:** ${entry.keywords.map((k) => `\`${k}\``).join(" ")}`,
        "",
        "Press **Enter** to copy instantly to clipboard.",
      ].join("\n"),
      actions: [
        {
          title: `Copy ${entry.char}`,
          shortcut: "↵",
          onAction: { type: "copy", text: entry.char },
        },
        {
          title: "Copy Unicode Codepoint",
          shortcut: "Ctrl+U",
          onAction: { type: "copy", text: codepoints },
        },
        {
          title: "Copy JS Escape",
          shortcut: "Ctrl+E",
          onAction: { type: "copy", text: jsEscape },
        },
      ],
    };
  });

  if (items.length === 0) {
    items.push({
      id: "emoji-no-match",
      title: `No emoji or symbol matches "${trimmed}"`,
      subtitle: "Try keywords like 'arrow', 'check', 'math', 'cmd', 'fire', 'heart', or 'euro'",
      accessories: [`${CATALOG.length} symbols`],
      detailMarkdown: [
        "# Emoji & Symbols Catalog",
        "",
        `Contains **${CATALOG.length}** curated emojis, arrows, keyboard glyphs, punctuation, math, and currency symbols.`,
        "",
        "**Categories:** Smileys · Gestures · Reactions · Tech · Work · Status · Nature · Food · Arrows · Keyboard · Symbols · Math · Currency",
      ].join("\n"),
      actions: [
        {
          title: "Copy Sparkles ✨",
          shortcut: "↵",
          onAction: { type: "copy", text: "✨" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: `Search ${CATALOG.length} emojis, arrows, keyboard & math symbols...`,
    items,
  };
}
