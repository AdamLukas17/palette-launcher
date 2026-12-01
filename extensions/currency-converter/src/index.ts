import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface ErApiResponse {
  result?: string;
  base_code?: string;
  time_last_update_utc?: string;
  rates?: Record<string, number>;
}

interface CachedRates {
  base: string;
  updatedAt: string;
  fetchedAtMs: number;
  rates: Record<string, number>;
}

interface ParsedFxQuery {
  amount: number;
  base: string;
  target: string | null;
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

const POPULAR_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
  "CHF",
  "CNY",
  "INR",
  "KRW",
  "MXN",
  "SGD",
  "BRL",
];

const CURRENCY_NAMES: Record<string, string> = {
  USD: "US Dollar",
  EUR: "Euro",
  GBP: "British Pound",
  JPY: "Japanese Yen",
  CAD: "Canadian Dollar",
  AUD: "Australian Dollar",
  CHF: "Swiss Franc",
  CNY: "Chinese Yuan",
  INR: "Indian Rupee",
  KRW: "South Korean Won",
  MXN: "Mexican Peso",
  SGD: "Singapore Dollar",
  BRL: "Brazilian Real",
  HKD: "Hong Kong Dollar",
  NZD: "New Zealand Dollar",
  SEK: "Swedish Krona",
  NOK: "Norwegian Krone",
  PLN: "Polish Zloty",
  TRY: "Turkish Lira",
  ZAR: "South African Rand",
  AED: "UAE Dirham",
  THB: "Thai Baht",
  TWD: "New Taiwan Dollar",
  PHP: "Philippine Peso",
};

const ALIAS_MAP: Record<string, string> = {
  $: "USD",
  dollar: "USD",
  dollars: "USD",
  "€": "EUR",
  euro: "EUR",
  euros: "EUR",
  "£": "GBP",
  pound: "GBP",
  pounds: "GBP",
  "¥": "JPY",
  yen: "JPY",
  "₹": "INR",
  rupee: "INR",
  rupees: "INR",
  "₩": "KRW",
  won: "KRW",
  yuan: "CNY",
  rmb: "CNY",
  franc: "CHF",
  peso: "MXN",
};

function normalizeCurrency(token: string): string | null {
  const trimmed = token.trim();
  if (!trimmed) return null;
  if (ALIAS_MAP[trimmed]) return ALIAS_MAP[trimmed];
  const lower = trimmed.toLowerCase();
  if (ALIAS_MAP[lower]) return ALIAS_MAP[lower];
  if (/^[A-Za-z]{3}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return null;
}

function parseQuery(raw: string): ParsedFxQuery {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { amount: 1, base: "USD", target: null };
  }

  // Handle leading currency symbols like "$150 to eur" or "€50"
  let expanded = trimmed;
  const leadingSym = expanded.match(/^([$€£¥₹₩])\s*([\d,]+(?:\.\d+)?)(.*)$/);
  if (leadingSym) {
    const code = ALIAS_MAP[leadingSym[1]] || "USD";
    expanded = `${leadingSym[2]} ${code}${leadingSym[3]}`;
  }

  const tokens = expanded
    .replace(/\b(to|in|into|as|=|->)\b/gi, " ")
    .split(/\s+/)
    .filter(Boolean);

  let amount = 1;
  let base: string | null = null;
  let target: string | null = null;

  for (const tok of tokens) {
    const numeric = tok.replace(/,/g, "");
    if (/^\d+(?:\.\d+)?$/.test(numeric)) {
      const parsed = Number(numeric);
      if (Number.isFinite(parsed) && parsed >= 0) {
        amount = parsed;
      }
      continue;
    }
    const code = normalizeCurrency(tok);
    if (code) {
      if (!base) base = code;
      else if (!target) target = code;
    }
  }

  return {
    amount,
    base: base || "USD",
    target,
  };
}

function formatMoney(value: number, code: string): string {
  const zeroDecimal = code === "JPY" || code === "KRW";
  if (zeroDecimal) {
    return Math.round(value).toLocaleString();
  }
  if (Math.abs(value) >= 1) {
    return value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return value.toFixed(4);
}

function formatPlainValue(value: number, code: string): string {
  const zeroDecimal = code === "JPY" || code === "KRW";
  if (zeroDecimal) return String(Math.round(value));
  if (Math.abs(value) >= 1) return value.toFixed(2);
  return value.toFixed(4);
}

function cacheKey(base: string): string {
  return `fx_rates_cache_v1_${base}`;
}

async function readCache(base: string): Promise<CachedRates | null> {
  try {
    const raw = await host.storage.get(cacheKey(base));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRates;
    if (
      parsed &&
      typeof parsed.base === "string" &&
      typeof parsed.fetchedAtMs === "number" &&
      parsed.rates &&
      typeof parsed.rates === "object"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeCache(data: CachedRates): Promise<void> {
  try {
    await host.storage.set(cacheKey(data.base), JSON.stringify(data));
  } catch {
    // Ignore storage write errors
  }
}

async function fetchRates(
  base: string,
  forceRefresh: boolean
): Promise<{ data: CachedRates | null; fromCache: boolean; stale: boolean; error?: string }> {
  const cached = await readCache(base);
  const now = Date.now();

  if (!forceRefresh && cached && now - cached.fetchedAtMs < CACHE_TTL_MS) {
    return { data: cached, fromCache: true, stale: false };
  }

  const url = `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`;
  try {
    const res = await host.fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "gbook-launcher-currency-converter/1.0",
      },
    });
    if (res.status < 200 || res.status >= 300) {
      if (cached) {
        return {
          data: cached,
          fromCache: true,
          stale: true,
          error: `HTTP ${res.status}`,
        };
      }
      return {
        data: null,
        fromCache: false,
        stale: false,
        error: `HTTP ${res.status}`,
      };
    }

    const json = (await res.json()) as ErApiResponse;
    if (json.result !== "success" || !json.rates) {
      if (cached) {
        return {
          data: cached,
          fromCache: true,
          stale: true,
          error: `Unsupported currency "${base}"`,
        };
      }
      return {
        data: null,
        fromCache: false,
        stale: false,
        error: `Currency "${base}" not found`,
      };
    }

    const fresh: CachedRates = {
      base: json.base_code || base,
      updatedAt: json.time_last_update_utc || new Date().toISOString(),
      fetchedAtMs: now,
      rates: json.rates,
    };
    await writeCache(fresh);
    return { data: fresh, fromCache: false, stale: false };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (cached) {
      return { data: cached, fromCache: true, stale: true, error: msg };
    }
    return { data: null, fromCache: false, stale: false, error: msg };
  }
}

function buildConversionItem(
  amount: number,
  base: string,
  target: string,
  rate: number,
  updatedAt: string,
  statusBadge: string
): ListItem {
  const converted = amount * rate;
  const formattedConverted = formatMoney(converted, target);
  const plainConverted = formatPlainValue(converted, target);
  const formattedBase = formatMoney(amount, base);
  const inverse = rate > 0 ? 1 / rate : 0;
  const targetName = CURRENCY_NAMES[target] || target;
  const baseName = CURRENCY_NAMES[base] || base;

  const quickAmounts = [1, 10, 50, 100, 500, 1000];
  const tableRows = quickAmounts.map(
    (qty) => `| ${qty.toLocaleString()} ${base} | ${formatMoney(qty * rate, target)} ${target} |`
  );

  const md = [
    `# ${formattedConverted} ${target}`,
    "",
    `**${formattedBase} ${base}** (${baseName}) = **${formattedConverted} ${target}** (${targetName})`,
    "",
    `- **Rate:** \`1 ${base} = ${rate.toFixed(4)} ${target}\``,
    `- **Inverse:** \`1 ${target} = ${inverse.toFixed(4)} ${base}\``,
    `- **Updated:** ${updatedAt} (${statusBadge})`,
    "",
    "## Quick Reference",
    "",
    `| ${base} | ${target} |`,
    "| ---: | ---: |",
    ...tableRows,
  ].join("\n");

  return {
    id: `fx:${base}:${target}`,
    title: `${formattedBase} ${base} = ${formattedConverted} ${target}`,
    subtitle: `${targetName} · 1 ${base} = ${rate.toFixed(4)} ${target}`,
    accessories: [target, statusBadge],
    detailMarkdown: md,
    actions: [
      {
        title: `Copy ${plainConverted}`,
        shortcut: "↵",
        onAction: { type: "copy", text: plainConverted },
      },
      {
        title: "Copy Full Conversion",
        shortcut: "Ctrl+C",
        onAction: {
          type: "copy",
          text: `${formattedBase} ${base} = ${formattedConverted} ${target}`,
        },
      },
      {
        title: "Copy Exchange Rate",
        shortcut: "Ctrl+R",
        onAction: {
          type: "copy",
          text: `1 ${base} = ${rate.toFixed(4)} ${target}`,
        },
      },
      {
        title: "Refresh Live Rates",
        shortcut: "Ctrl+Shift+R",
        onAction: { type: "callback", handlerId: `refresh:${base}` },
      },
    ],
  };
}

async function renderView(
  query: string,
  forceRefresh: boolean
): Promise<ViewResult> {
  const parsed = parseQuery(query);
  const { data, fromCache, stale, error } = await fetchRates(
    parsed.base,
    forceRefresh
  );

  if (!data) {
    return {
      type: "list",
      placeholder: "Convert currency (e.g. 150 usd to eur, 50 gbp)...",
      items: [
        {
          id: "fx-error",
          title: `Could not load rates for ${parsed.base}`,
          subtitle: error || "Check network connection or currency code",
          accessories: ["Offline"],
          detailMarkdown: [
            "# Exchange Rates Unavailable",
            "",
            `Failed to fetch live rates for \`${parsed.base}\` and no cached rates are stored yet.`,
            "",
            "```",
            error || "Network error",
            "```",
            "",
            "Examples: `fx 150 usd to eur`, `fx 10000 jpy to usd`, `fx 50 gbp`.",
          ].join("\n"),
          actions: [
            {
              title: "Retry Live Fetch",
              shortcut: "↵",
              onAction: { type: "callback", handlerId: `refresh:${parsed.base}` },
            },
            {
              title: "Open XE Converter",
              shortcut: "Ctrl+O",
              onAction: {
                type: "openUrl",
                url: `https://www.xe.com/currencyconverter/convert/?Amount=${encodeURIComponent(
                  String(parsed.amount)
                )}&From=${encodeURIComponent(parsed.base)}&To=${encodeURIComponent(
                  parsed.target || "EUR"
                )}`,
              },
            },
          ],
        },
      ],
    };
  }

  const statusBadge = stale ? "Offline Cache" : fromCache ? "Cached" : "Live";
  const items: ListItem[] = [];

  if (parsed.target) {
    const rate = data.rates[parsed.target];
    if (typeof rate === "number") {
      items.push(
        buildConversionItem(
          parsed.amount,
          data.base,
          parsed.target,
          rate,
          data.updatedAt,
          statusBadge
        )
      );
    } else {
      items.push({
        id: "fx-unknown-target",
        title: `Unknown target currency "${parsed.target}"`,
        subtitle: "Showing popular currencies below instead",
        accessories: ["Invalid Code"],
        actions: [
          {
            title: "Copy Query",
            shortcut: "↵",
            onAction: { type: "copy", text: query },
          },
        ],
      });
    }
  }

  for (const code of POPULAR_CURRENCIES) {
    if (code === data.base || code === parsed.target) continue;
    const rate = data.rates[code];
    if (typeof rate === "number") {
      items.push(
        buildConversionItem(
          parsed.amount,
          data.base,
          code,
          rate,
          data.updatedAt,
          statusBadge
        )
      );
    }
  }

  return {
    type: "list",
    placeholder: "Convert currency (e.g. 150 usd to eur, 50 gbp)...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  return renderView(context.query, false);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  if (handlerId.startsWith("refresh:")) {
    const view = await renderView(context.query, true);
    host.toast("Exchange rates refreshed", "success");
    return view;
  }
  return renderView(context.query, false);
}
