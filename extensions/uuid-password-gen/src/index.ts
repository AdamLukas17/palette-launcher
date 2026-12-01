import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

// Pure JS FIPS 180-4 SHA-256 constants
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function utf8Bytes(str: string): Uint8Array {
  const out: number[] = [];
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (cp <= 0x7f) {
      out.push(cp);
    } else if (cp <= 0x7ff) {
      out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp <= 0xffff) {
      out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return new Uint8Array(out);
}

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Hex(input: string): { hex: string; byteLength: number } {
  const data = utf8Bytes(input);
  const bitLen = data.length * 8;
  const totalLen = Math.ceil((data.length + 9) / 64) * 64;
  const buf = new Uint8Array(totalLen);
  buf.set(data);
  buf[data.length] = 0x80;

  const view = new DataView(buf.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(totalLen - 8, highBits, false);
  view.setUint32(totalLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const hex = [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
  return { hex, byteLength: data.length };
}

function randomInt(maxExclusive: number): number {
  return Math.floor(Math.random() * maxExclusive);
}

function generateUuidV4(): string {
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    bytes[i] = randomInt(256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // Version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // Variant 10xx
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function generateUlid(): string {
  let time = Date.now();
  let timeChars = "";
  for (let i = 0; i < 10; i++) {
    timeChars = CROCKFORD[time % 32] + timeChars;
    time = Math.floor(time / 32);
  }
  let randChars = "";
  for (let i = 0; i < 16; i++) {
    randChars += CROCKFORD[randomInt(32)];
  }
  return timeChars + randChars;
}

const LOWER = "abcdefghijkmnopqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%^&*-_=+?";
const ALL_CHARS = LOWER + UPPER + DIGITS + SYMBOLS;

function generatePassword(length: number): string {
  const chars: string[] = [
    LOWER[randomInt(LOWER.length)],
    UPPER[randomInt(UPPER.length)],
    DIGITS[randomInt(DIGITS.length)],
    SYMBOLS[randomInt(SYMBOLS.length)],
  ];
  while (chars.length < length) {
    chars.push(ALL_CHARS[randomInt(ALL_CHARS.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join("");
}

function generateHexToken(byteCount: number): string {
  let out = "";
  for (let i = 0; i < byteCount; i++) {
    out += randomInt(256).toString(16).padStart(2, "0");
  }
  return out;
}

const WORDLIST = [
  "amber", "anchor", "apple", "arctic", "arrow", "aspen", "atlas", "aurora",
  "badge", "bamboo", "beacon", "berry", "bison", "blaze", "bloom", "breeze",
  "bridge", "brook", "canyon", "carbon", "cedar", "chalk", "cider", "cipher",
  "citrus", "cliff", "cloud", "clover", "cobalt", "comet", "copper", "coral",
  "cosmos", "crane", "creek", "crest", "crown", "crystal", "cyprus", "dagger",
  "dawn", "delta", "desert", "dolphin", "drift", "dune", "eagle", "echo",
  "elm", "ember", "emerald", "falcon", "fern", "fjord", "flame", "flint",
  "flora", "forest", "forge", "fossil", "frost", "galaxy", "garden", "garnet",
  "geyser", "glacier", "globe", "granite", "grove", "harbor", "harvest", "haven",
  "hazel", "helium", "heron", "horizon", "indigo", "island", "ivory", "jade",
  "jasper", "juniper", "kayak", "kelp", "kernel", "kestrel", "kindle", "lagoon",
  "lantern", "larch", "laser", "laurel", "ledger", "lemon", "linden", "lotus",
  "lunar", "lynx", "magnet", "mango", "maple", "marble", "meadow", "mercury",
  "mesa", "meteor", "mint", "mirror", "mist", "monarch", "moss", "nebula",
  "nectar", "nickel", "nimbus", "north", "nova", "nutmeg", "oasis", "obsidian",
  "ocean", "olive", "onyx", "opal", "orbit", "orchid", "oriole", "osprey",
  "otter", "oxide", "ozone", "palm", "panda", "papaya", "pebble", "pelican",
  "pepper", "petal", "phoenix", "pine", "pixel", "planet", "plasma", "plover",
  "plume", "polar", "poplar", "prism", "pulsar", "quartz", "quasar", "quill",
  "radar", "radish", "raven", "reef", "ridge", "ripple", "river", "robin",
  "rocket", "ruby", "saffron", "sage", "salmon", "sapphire", "saturn", "scarlet",
  "sequoia", "shadow", "shell", "sierra", "signal", "silver", "slate", "solar",
  "sonic", "sparrow", "spectra", "spice", "spiral", "spruce", "star", "steel",
  "stone", "storm", "stream", "summit", "sunset", "swift", "sycamore", "tango",
  "teal", "tempo", "thistle", "thunder", "tiger", "timber", "titan", "topaz",
  "torrent", "trail", "trident", "tundra", "tulip", "turbo", "umber", "valiant",
  "valley", "vapor", "vector", "velvet", "verge", "vertex", "violet", "vortex",
  "walnut", "wave", "willow", "winter", "wolf", "zenith", "zephyr", "zinc",
];

function generatePassphrase(wordCount = 4): { hyphen: string; spaced: string; titled: string } {
  const picked: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    picked.push(WORDLIST[randomInt(WORDLIST.length)]);
  }
  const digit = randomInt(90) + 10;
  return {
    hyphen: picked.join("-"),
    spaced: picked.join(" "),
    titled: `${picked.map((w) => w[0].toUpperCase() + w.slice(1)).join("-")}-${digit}`,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const trimmed = context.query.trim();
  const lower = trimmed.toLowerCase();
  const items: ListItem[] = [];

  if (trimmed.length > 0) {
    const { hex, byteLength } = sha256Hex(trimmed);
    const shortHash = hex.slice(0, 12);
    items.push({
      id: "gen-sha256",
      title: `SHA-256: ${hex}`,
      subtitle: `Hash of "${trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed}" (${byteLength} UTF-8 bytes)`,
      accessories: ["SHA-256", "256-bit"],
      detailMarkdown: [
        "# SHA-256 Digest",
        "",
        `- **Input:** \`${trimmed.slice(0, 200)}\``,
        `- **UTF-8 Bytes:** ${byteLength}`,
        `- **Digest (Hex):**`,
        "```text",
        hex,
        "```",
        `- **Short (12 chars):** \`${shortHash}\``,
      ].join("\n"),
      actions: [
        {
          title: "Copy SHA-256 Hex",
          shortcut: "↵",
          onAction: { type: "copy", text: hex },
        },
        {
          title: "Copy Uppercase SHA-256",
          shortcut: "Ctrl+U",
          onAction: { type: "copy", text: hex.toUpperCase() },
        },
        {
          title: "Copy Short 12-Char Hash",
          shortcut: "Ctrl+S",
          onAction: { type: "copy", text: shortHash },
        },
      ],
    });
  }

  const uuid = generateUuidV4();
  const ulid = generateUlid();
  const pass16 = generatePassword(16);
  const pass24 = generatePassword(24);
  const phrase = generatePassphrase(4);
  const hex256 = generateHexToken(32);
  const hex128 = generateHexToken(16);

  const entropy16 = Math.round(16 * Math.log2(ALL_CHARS.length));
  const entropy24 = Math.round(24 * Math.log2(ALL_CHARS.length));
  const phraseBits = Math.round(4 * Math.log2(WORDLIST.length));

  const generators: Array<{ item: ListItem; tags: string }> = [
    {
      tags: "uuid v4 guid id unique",
      item: {
        id: "gen-uuid-v4",
        title: `UUID v4: ${uuid}`,
        subtitle: "RFC 4122 random 128-bit universally unique identifier",
        accessories: ["UUID v4", "36 chars"],
        detailMarkdown: [
          "# UUID v4",
          "",
          "```text",
          uuid,
          "```",
          "",
          `- **Uppercase:** \`${uuid.toUpperCase()}\``,
          `- **Compact (No Hyphens):** \`${uuid.replace(/-/g, "")}\``,
          "- **Format:** `8-4-4-4-12` (version 4, variant 1)",
        ].join("\n"),
        actions: [
          { title: "Copy UUID v4", shortcut: "↵", onAction: { type: "copy", text: uuid } },
          {
            title: "Copy Uppercase UUID",
            shortcut: "Ctrl+U",
            onAction: { type: "copy", text: uuid.toUpperCase() },
          },
          {
            title: "Copy Compact (No Hyphens)",
            shortcut: "Ctrl+C",
            onAction: { type: "copy", text: uuid.replace(/-/g, "") },
          },
        ],
      },
    },
    {
      tags: "ulid sortable id timestamp ksuid",
      item: {
        id: "gen-ulid",
        title: `ULID: ${ulid}`,
        subtitle: "Lexicographically sortable 26-char Crockford Base32 ID",
        accessories: ["ULID", "Sortable"],
        detailMarkdown: [
          "# ULID-Style Sortable ID",
          "",
          "```text",
          ulid,
          "```",
          "",
          `- **Timestamp Prefix (10 chars):** \`${ulid.slice(0, 10)}\` (${new Date().toISOString()})`,
          `- **Randomness (16 chars):** \`${ulid.slice(10)}\` (80 bits)`,
          "- Safe for URLs, database primary keys, and chronological sorting.",
        ].join("\n"),
        actions: [
          { title: "Copy ULID", shortcut: "↵", onAction: { type: "copy", text: ulid } },
          {
            title: "Copy Lowercase ULID",
            shortcut: "Ctrl+L",
            onAction: { type: "copy", text: ulid.toLowerCase() },
          },
        ],
      },
    },
    {
      tags: "password pass 16 strong secret",
      item: {
        id: "gen-pass-16",
        title: `Password (16 chars): ${pass16}`,
        subtitle: `Mixed upper, lower, digits & symbols · ~${entropy16} bits entropy`,
        accessories: ["16 chars", `~${entropy16}b`],
        detailMarkdown: [
          "# Strong Password (16 Characters)",
          "",
          "```text",
          pass16,
          "```",
          "",
          `- **Length:** 16 characters`,
          `- **Alphabet:** ${ALL_CHARS.length} unambiguous symbols (excludes \`0/O/1/l/I\`)`,
          `- **Estimated Entropy:** ~${entropy16} bits`,
        ].join("\n"),
        actions: [
          { title: "Copy 16-Char Password", shortcut: "↵", onAction: { type: "copy", text: pass16 } },
        ],
      },
    },
    {
      tags: "password pass 24 strong long secret",
      item: {
        id: "gen-pass-24",
        title: `Password (24 chars): ${pass24}`,
        subtitle: `High-security password · ~${entropy24} bits entropy`,
        accessories: ["24 chars", `~${entropy24}b`],
        detailMarkdown: [
          "# Strong Password (24 Characters)",
          "",
          "```text",
          pass24,
          "```",
          "",
          `- **Length:** 24 characters`,
          `- **Alphabet:** ${ALL_CHARS.length} unambiguous symbols`,
          `- **Estimated Entropy:** ~${entropy24} bits`,
        ].join("\n"),
        actions: [
          { title: "Copy 24-Char Password", shortcut: "↵", onAction: { type: "copy", text: pass24 } },
        ],
      },
    },
    {
      tags: "passphrase words memorable 4-word diceware",
      item: {
        id: "gen-passphrase",
        title: `Passphrase: ${phrase.hyphen}`,
        subtitle: `4 memorable words · ~${phraseBits} bits (${WORDLIST.length}-word list)`,
        accessories: ["4 Words", "Memorable"],
        detailMarkdown: [
          "# Memorable 4-Word Passphrase",
          "",
          "```text",
          phrase.hyphen,
          "```",
          "",
          `- **Hyphenated:** \`${phrase.hyphen}\``,
          `- **Space-Separated:** \`${phrase.spaced}\``,
          `- **Title-Case + Number:** \`${phrase.titled}\``,
        ].join("\n"),
        actions: [
          { title: "Copy Hyphenated Passphrase", shortcut: "↵", onAction: { type: "copy", text: phrase.hyphen } },
          {
            title: "Copy Title-Case + Number",
            shortcut: "Ctrl+T",
            onAction: { type: "copy", text: phrase.titled },
          },
          {
            title: "Copy Space-Separated",
            shortcut: "Ctrl+S",
            onAction: { type: "copy", text: phrase.spaced },
          },
        ],
      },
    },
    {
      tags: "hex token secret api key random bytes",
      item: {
        id: "gen-hex-token",
        title: `Hex Token (256-bit): ${hex256.slice(0, 32)}…`,
        subtitle: "64-char random hex secret (32 bytes) for API keys & signing secrets",
        accessories: ["256-bit", "Hex"],
        detailMarkdown: [
          "# Random Hex Token",
          "",
          "## 256-bit (64 hex chars)",
          "```text",
          hex256,
          "```",
          "",
          "## 128-bit (32 hex chars)",
          "```text",
          hex128,
          "```",
        ].join("\n"),
        actions: [
          { title: "Copy 256-bit Hex Token", shortcut: "↵", onAction: { type: "copy", text: hex256 } },
          { title: "Copy 128-bit Hex Token", shortcut: "Ctrl+S", onAction: { type: "copy", text: hex128 } },
        ],
      },
    },
  ];

  // If user typed a generator filter keyword (like "uuid" or "pass"), prioritize matching generators first;
  // always keep all generators accessible below SHA-256 so typing arbitrary text still gives hashes + IDs.
  const matchedGens = lower
    ? generators.filter((g) => g.tags.includes(lower) || g.item.title.toLowerCase().includes(lower))
    : generators;
  const remainingGens = lower
    ? generators.filter((g) => !matchedGens.includes(g))
    : [];

  for (const g of [...matchedGens, ...remainingGens]) {
    items.push(g.item);
  }

  return {
    type: "list",
    placeholder: "Generate IDs/passwords, or type any text to compute its SHA-256 hash...",
    items,
  };
}
