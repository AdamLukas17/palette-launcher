import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_CHARS.length; i++) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;
}
B64_LOOKUP["-".charCodeAt(0)] = 62;
B64_LOOKUP["_".charCodeAt(0)] = 63;

function stringToUtf8Bytes(str: string): Uint8Array {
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

function utf8BytesToString(bytes: Uint8Array): string | null {
  let result = "";
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 <= 0x7f) {
      result += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      if (i >= bytes.length) return null;
      const b1 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
      if (cp < 0x80) return null;
      result += String.fromCodePoint(cp);
    } else if ((b0 & 0xf0) === 0xe0) {
      if (i + 1 >= bytes.length) return null;
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) return null;
      const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
      if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) return null;
      result += String.fromCodePoint(cp);
    } else if ((b0 & 0xf8) === 0xf0) {
      if (i + 2 >= bytes.length) return null;
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) return null;
      const cp =
        ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      if (cp < 0x10000 || cp > 0x10ffff) return null;
      result += String.fromCodePoint(cp);
    } else {
      return null;
    }
  }
  return result;
}

function base64Encode(input: string, urlSafe = false): string {
  const bytes = stringToUtf8Bytes(input);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(triple >> 18) & 0x3f];
    out += B64_CHARS[(triple >> 12) & 0x3f];
    out += has1 ? B64_CHARS[(triple >> 6) & 0x3f] : "=";
    out += has2 ? B64_CHARS[triple & 0x3f] : "=";
  }
  if (urlSafe) {
    return out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  return out;
}

function base64DecodeToBytes(input: string): Uint8Array | null {
  const cleaned = input.replace(/\s+/g, "").replace(/=+$/, "");
  if (cleaned.length === 0 || cleaned.length % 4 === 1) return null;

  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = cleaned.charCodeAt(i);
    const c1 = cleaned.charCodeAt(i + 1);
    const has2 = i + 2 < cleaned.length;
    const has3 = i + 3 < cleaned.length;
    const c2 = has2 ? cleaned.charCodeAt(i + 2) : 0;
    const c3 = has3 ? cleaned.charCodeAt(i + 3) : 0;

    if (c0 >= 128 || c1 >= 128 || (has2 && c2 >= 128) || (has3 && c3 >= 128)) return null;
    const v0 = B64_LOOKUP[c0];
    const v1 = B64_LOOKUP[c1];
    const v2 = has2 ? B64_LOOKUP[c2] : 0;
    const v3 = has3 ? B64_LOOKUP[c3] : 0;
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return null;

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out.push((triple >> 16) & 0xff);
    if (has2) out.push((triple >> 8) & 0xff);
    if (has3) out.push(triple & 0xff);
  }
  return new Uint8Array(out);
}

function base64DecodeUtf8(input: string): string | null {
  const bytes = base64DecodeToBytes(input);
  if (!bytes) return null;
  const decoded = utf8BytesToString(bytes);
  if (decoded === null) return null;
  // Reject mostly binary control characters
  let controlCount = 0;
  for (let i = 0; i < decoded.length; i++) {
    const code = decoded.charCodeAt(i);
    if (code < 9 || (code > 13 && code < 32)) controlCount++;
  }
  if (decoded.length > 0 && controlCount / decoded.length > 0.15) return null;
  return decoded;
}

interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
}

function tryDecodeJwt(input: string): DecodedJwt | null {
  const trimmed = input.trim().replace(/^Bearer\s+/i, "");
  const parts = trimmed.split(".");
  if (parts.length !== 3) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]+$/.test(parts[1])) {
    return null;
  }
  const headerStr = base64DecodeUtf8(parts[0]);
  const payloadStr = base64DecodeUtf8(parts[1]);
  if (!headerStr || !payloadStr) return null;

  try {
    const header = JSON.parse(headerStr);
    const payload = JSON.parse(payloadStr);
    if (typeof header !== "object" || header === null || typeof payload !== "object" || payload === null) {
      return null;
    }
    return {
      header: header as Record<string, unknown>,
      payload: payload as Record<string, unknown>,
      signature: parts[2],
    };
  } catch {
    return null;
  }
}

function formatEpochClaim(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const d = new Date(value * 1000);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function preview(text: string, max = 64): string {
  const single = text.replace(/\s+/g, " ").trim();
  return single.length > max ? `${single.slice(0, max)}…` : single;
}

function codeBlock(lang: string, body: string): string {
  const clipped = body.length > 4000 ? `${body.slice(0, 4000)}\n…(truncated)` : body;
  return `\`\`\`${lang}\n${clipped}\n\`\`\``;
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const rawQuery = context.query;
  let input = rawQuery;
  let source: "Query" | "Clipboard" = "Query";

  if (input.trim().length === 0) {
    try {
      const clip = await host.clipboard.readText();
      if (clip && clip.trim().length > 0) {
        input = clip;
        source = "Clipboard";
      }
    } catch {
      // ignore clipboard read failure
    }
  }

  const trimmed = input.trim();

  if (trimmed.length === 0) {
    return {
      type: "list",
      placeholder: "Type/paste JSON, Base64, URL, or JWT — or copy text to clipboard first...",
      items: [
        {
          id: "dev-empty-guide",
          title: "Dev Toolbox — Paste or Type Any Developer Payload",
          subtitle: "Auto-reads your clipboard when query is empty",
          accessories: ["JSON", "Base64", "URL", "JWT"],
          detailMarkdown: [
            "# Dev Toolbox",
            "",
            "Type directly after `dev ` or copy data to your clipboard and open `dev`:",
            "",
            "- **Pretty-Print & Minify JSON** — Validates and formats JSON payloads",
            "- **Base64 Encode & Decode** — Pure UTF-8 Base64 + Base64URL",
            "- **URL Encode & Decode** — Percent-encoding & decoding",
            "- **JWT Decoder** — Auto-detects `header.payload.signature` tokens and checks `exp`/`iat` claims",
          ].join("\n"),
          actions: [
            {
              title: "Copy Sample JSON",
              shortcut: "↵",
              onAction: { type: "copy", text: '{"name":"Palette","version":2,"fast":true}' },
            },
          ],
        },
      ],
    };
  }

  const items: ListItem[] = [];
  const utf8Len = stringToUtf8Bytes(input).length;

  // 1. Auto-detect JWT
  const jwt = tryDecodeJwt(trimmed);
  if (jwt) {
    const headerPretty = JSON.stringify(jwt.header, null, 2);
    const payloadPretty = JSON.stringify(jwt.payload, null, 2);
    const fullPretty = JSON.stringify({ header: jwt.header, payload: jwt.payload }, null, 2);

    const claimLines: string[] = [];
    const alg = typeof jwt.header.alg === "string" ? jwt.header.alg : "unknown";
    if (typeof jwt.payload.sub === "string") claimLines.push(`- **Subject (\`sub\`):** \`${jwt.payload.sub}\``);
    if (typeof jwt.payload.iss === "string") claimLines.push(`- **Issuer (\`iss\`):** \`${jwt.payload.iss}\``);
    const iatIso = formatEpochClaim(jwt.payload.iat);
    if (iatIso) claimLines.push(`- **Issued At (\`iat\`):** \`${iatIso}\``);

    let statusBadge = `alg: ${alg}`;
    const expIso = formatEpochClaim(jwt.payload.exp);
    if (expIso && typeof jwt.payload.exp === "number") {
      const expired = jwt.payload.exp * 1000 < Date.now();
      statusBadge = expired ? "Expired" : "Valid";
      claimLines.push(
        `- **Expires (\`exp\`):** \`${expIso}\` (${expired ? "**EXPIRED**" : "Active"})`
      );
    }

    items.push({
      id: "dev-jwt-decode",
      title: "Decode JWT Payload & Header",
      subtitle: `Detected JWT (${alg}) · ${Object.keys(jwt.payload).length} payload claims`,
      accessories: ["JWT", statusBadge, source],
      detailMarkdown: [
        "# JWT Decoded",
        "",
        ...claimLines,
        "",
        "## Header",
        codeBlock("json", headerPretty),
        "",
        "## Payload",
        codeBlock("json", payloadPretty),
      ].join("\n"),
      actions: [
        {
          title: "Copy Decoded Payload JSON",
          shortcut: "↵",
          onAction: { type: "copy", text: payloadPretty },
        },
        {
          title: "Copy Full Decoded JWT (Header + Payload)",
          shortcut: "Ctrl+F",
          onAction: { type: "copy", text: fullPretty },
        },
        {
          title: "Copy Header JSON",
          shortcut: "Ctrl+H",
          onAction: { type: "copy", text: headerPretty },
        },
      ],
    });
  }

  // 2. JSON Pretty-Print & Minify
  let parsedJson: unknown = undefined;
  let isValidJson = false;
  let jsonError = "";
  try {
    parsedJson = JSON.parse(trimmed);
    isValidJson = true;
  } catch (err) {
    jsonError = err instanceof Error ? err.message : "Invalid JSON";
  }

  if (isValidJson) {
    const prettyJson = JSON.stringify(parsedJson, null, 2);
    const minifiedJson = JSON.stringify(parsedJson);
    const jsonType = Array.isArray(parsedJson)
      ? `Array (${parsedJson.length})`
      : parsedJson !== null && typeof parsedJson === "object"
        ? `Object (${Object.keys(parsedJson as Record<string, unknown>).length} keys)`
        : typeof parsedJson;

    items.push({
      id: "dev-json-pretty",
      title: "Pretty-Print JSON",
      subtitle: `${jsonType} · ${prettyJson.split("\n").length} lines`,
      accessories: ["JSON", source],
      detailMarkdown: [
        "# Pretty-Printed JSON",
        "",
        `- **Type:** ${jsonType}`,
        `- **Formatted Size:** ${prettyJson.length} chars`,
        "",
        codeBlock("json", prettyJson),
      ].join("\n"),
      actions: [
        {
          title: "Copy Pretty JSON",
          shortcut: "↵",
          onAction: { type: "copy", text: prettyJson },
        },
        {
          title: "Copy Minified JSON",
          shortcut: "Ctrl+M",
          onAction: { type: "copy", text: minifiedJson },
        },
      ],
    });

    items.push({
      id: "dev-json-minify",
      title: "Minify JSON",
      subtitle: `${minifiedJson.length} chars (saved ${Math.max(0, trimmed.length - minifiedJson.length)} chars)`,
      accessories: ["JSON", `${minifiedJson.length} chars`],
      detailMarkdown: [
        "# Minified JSON",
        "",
        `- **Original:** ${trimmed.length} chars`,
        `- **Minified:** ${minifiedJson.length} chars`,
        "",
        codeBlock("json", minifiedJson),
      ].join("\n"),
      actions: [
        {
          title: "Copy Minified JSON",
          shortcut: "↵",
          onAction: { type: "copy", text: minifiedJson },
        },
      ],
    });
  } else if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    items.push({
      id: "dev-json-invalid",
      title: "JSON Syntax Error",
      subtitle: jsonError,
      accessories: ["Invalid JSON", source],
      detailMarkdown: [
        "# Invalid JSON Input",
        "",
        `**Error:** \`${jsonError}\``,
        "",
        codeBlock("text", trimmed),
      ].join("\n"),
      actions: [
        {
          title: "Copy Error Message",
          shortcut: "↵",
          onAction: { type: "copy", text: jsonError },
        },
      ],
    });
  }

  // 3. Base64 Decode (if valid Base64 and decodes to clean UTF-8)
  const b64Decoded = !jwt && trimmed.length >= 4 ? base64DecodeUtf8(trimmed) : null;
  if (b64Decoded !== null && b64Decoded !== trimmed) {
    items.push({
      id: "dev-b64-decode",
      title: `Base64 Decode → ${preview(b64Decoded)}`,
      subtitle: `Decoded ${b64Decoded.length} UTF-8 chars from ${trimmed.length} Base64 chars`,
      accessories: ["Base64 Decode", source],
      detailMarkdown: [
        "# Base64 Decoded (UTF-8)",
        "",
        `- **Input Length:** ${trimmed.length} chars`,
        `- **Decoded Length:** ${b64Decoded.length} chars`,
        "",
        codeBlock("text", b64Decoded),
      ].join("\n"),
      actions: [
        {
          title: "Copy Decoded Text",
          shortcut: "↵",
          onAction: { type: "copy", text: b64Decoded },
        },
      ],
    });
  }

  // 4. URL Decode (prioritize if %XX sequences present)
  let urlDecoded: string | null = null;
  try {
    const dec = decodeURIComponent(input);
    if (dec !== input) {
      urlDecoded = dec;
    }
  } catch {
    urlDecoded = null;
  }

  if (urlDecoded !== null) {
    items.push({
      id: "dev-url-decode",
      title: `URL Decode → ${preview(urlDecoded)}`,
      subtitle: "Decoded percent-encoded URI component",
      accessories: ["URL Decode", source],
      detailMarkdown: [
        "# URL Decoded",
        "",
        codeBlock("text", urlDecoded),
      ].join("\n"),
      actions: [
        {
          title: "Copy URL-Decoded Text",
          shortcut: "↵",
          onAction: { type: "copy", text: urlDecoded },
        },
      ],
    });
  }

  // 5. Base64 Encode (always available)
  const b64Encoded = base64Encode(input, false);
  const b64UrlEncoded = base64Encode(input, true);
  items.push({
    id: "dev-b64-encode",
    title: `Base64 Encode → ${preview(b64Encoded)}`,
    subtitle: `${utf8Len} UTF-8 bytes → ${b64Encoded.length} Base64 chars`,
    accessories: ["Base64 Encode", source],
    detailMarkdown: [
      "# Base64 Encoded",
      "",
      `- **Source:** ${source} (${input.length} chars, ${utf8Len} UTF-8 bytes)`,
      `- **Standard Base64 (${b64Encoded.length} chars):**`,
      codeBlock("text", b64Encoded),
      "",
      `- **Base64URL (${b64UrlEncoded.length} chars):**`,
      codeBlock("text", b64UrlEncoded),
    ].join("\n"),
    actions: [
      {
        title: "Copy Base64",
        shortcut: "↵",
        onAction: { type: "copy", text: b64Encoded },
      },
      {
        title: "Copy Base64URL (No Padding)",
        shortcut: "Ctrl+U",
        onAction: { type: "copy", text: b64UrlEncoded },
      },
    ],
  });

  // 6. URL Encode (always available)
  const urlEncoded = encodeURIComponent(input);
  items.push({
    id: "dev-url-encode",
    title: `URL Encode → ${preview(urlEncoded)}`,
    subtitle: `${urlEncoded.length} chars via encodeURIComponent`,
    accessories: ["URL Encode", source],
    detailMarkdown: [
      "# URL Encoded",
      "",
      `- **Input:** \`${preview(input, 80)}\``,
      `- **Encoded Length:** ${urlEncoded.length} chars`,
      "",
      codeBlock("text", urlEncoded),
    ].join("\n"),
    actions: [
      {
        title: "Copy URL-Encoded Text",
        shortcut: "↵",
        onAction: { type: "copy", text: urlEncoded },
      },
    ],
  });

  // 7. JSON String Escape / Stats utility
  const jsonEscaped = JSON.stringify(input);
  items.push({
    id: "dev-json-escape",
    title: `Escape as JSON String → ${preview(jsonEscaped)}`,
    subtitle: `${input.length} chars · ${utf8Len} UTF-8 bytes · ${input.split("\n").length} lines`,
    accessories: ["String Escape", source],
    detailMarkdown: [
      "# JSON-Escaped String & Payload Stats",
      "",
      `- **Source:** ${source}`,
      `- **Characters:** ${input.length}`,
      `- **UTF-8 Bytes:** ${utf8Len}`,
      `- **Lines:** ${input.split("\n").length}`,
      "",
      codeBlock("json", jsonEscaped),
    ].join("\n"),
    actions: [
      {
        title: "Copy JSON-Escaped String",
        shortcut: "↵",
        onAction: { type: "copy", text: jsonEscaped },
      },
    ],
  });

  return {
    type: "list",
    placeholder: `Transforming ${source} (${input.length} chars) — or type new input...`,
    items,
  };
}
