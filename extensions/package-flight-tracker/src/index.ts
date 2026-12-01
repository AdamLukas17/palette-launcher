import type { Action, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

type TrackKind = "flight" | "package";

interface TrackedItem {
  id: string;
  code: string;
  kind: TrackKind;
  carrier: string;
  label: string;
  archived: boolean;
  addedAt: string;
}

interface DetectedCode {
  code: string;
  kind: TrackKind;
  carrier: string;
  detail: string;
  primaryUrl: string;
  primaryLabel: string;
  secondaryUrl: string;
  secondaryLabel: string;
}

const STORAGE_KEY = "package_flight_tracker_v1";

const AIRLINES: Record<string, string> = {
  AA: "American Airlines",
  AC: "Air Canada",
  AF: "Air France",
  AS: "Alaska Airlines",
  B6: "JetBlue",
  BA: "British Airways",
  CX: "Cathay Pacific",
  DL: "Delta Air Lines",
  EK: "Emirates",
  F9: "Frontier Airlines",
  HA: "Hawaiian Airlines",
  IB: "Iberia",
  JL: "Japan Airlines",
  KL: "KLM",
  LH: "Lufthansa",
  LX: "SWISS",
  NH: "ANA",
  NK: "Spirit Airlines",
  QF: "Qantas",
  QR: "Qatar Airways",
  SQ: "Singapore Airlines",
  TK: "Turkish Airlines",
  UA: "United Airlines",
  VS: "Virgin Atlantic",
  WN: "Southwest Airlines",
};

function makeTrackId(): string {
  return `trk_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day} ${hh}:${mm}`;
}

function detectCode(rawToken: string): DetectedCode | null {
  const clean = rawToken.replace(/[\s-]+/g, "").toUpperCase();
  if (clean.length < 3) return null;

  // UPS: 1Z + 16 alphanumeric chars
  if (/^1Z[0-9A-Z]{16}$/.test(clean)) {
    return {
      code: clean,
      kind: "package",
      carrier: "UPS",
      detail: "UPS Tracking Number (1Z format)",
      primaryUrl: `https://www.ups.com/track?tracknum=${encodeURIComponent(clean)}`,
      primaryLabel: "Open UPS Tracking",
      secondaryUrl: `https://t.17track.net/en#nums=${encodeURIComponent(clean)}`,
      secondaryLabel: "Open on 17TRACK",
    };
  }

  // Amazon Logistics: TBA...
  if (/^TBA[0-9]{9,15}$/.test(clean)) {
    return {
      code: clean,
      kind: "package",
      carrier: "Amazon",
      detail: "Amazon Logistics Tracking (TBA)",
      primaryUrl: "https://www.amazon.com/gp/your-account/order-history",
      primaryLabel: "Open Amazon Orders",
      secondaryUrl: `https://t.17track.net/en#nums=${encodeURIComponent(clean)}`,
      secondaryLabel: "Open on 17TRACK",
    };
  }

  // USPS: 20-26 digits starting with 94/93/92/95/91, or international 13-char ending in US
  if (/^(94|93|92|95|91)[0-9]{18,24}$/.test(clean) || /^[A-Z]{2}[0-9]{9}US$/.test(clean)) {
    return {
      code: clean,
      kind: "package",
      carrier: "USPS",
      detail: "USPS Package Tracking",
      primaryUrl: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(clean)}`,
      primaryLabel: "Open USPS Tracking",
      secondaryUrl: `https://t.17track.net/en#nums=${encodeURIComponent(clean)}`,
      secondaryLabel: "Open on 17TRACK",
    };
  }

  // FedEx: 12, 15, 20, or 22 digits
  if (/^([0-9]{12}|[0-9]{15}|[0-9]{20}|[0-9]{22})$/.test(clean)) {
    return {
      code: clean,
      kind: "package",
      carrier: "FedEx",
      detail: `FedEx Tracking (${clean.length}-digit)`,
      primaryUrl: `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(clean)}`,
      primaryLabel: "Open FedEx Tracking",
      secondaryUrl: `https://t.17track.net/en#nums=${encodeURIComponent(clean)}`,
      secondaryLabel: "Open on 17TRACK",
    };
  }

  // DHL: 10 digits, JD + 18 digits, or international ending in DE
  if (/^[0-9]{10}$/.test(clean) || /^JD[0-9]{18}$/.test(clean) || /^[A-Z]{2}[0-9]{9}DE$/.test(clean)) {
    return {
      code: clean,
      kind: "package",
      carrier: "DHL",
      detail: "DHL Express Tracking",
      primaryUrl: `https://www.dhl.com/en/express/tracking.html?AWB=${encodeURIComponent(clean)}`,
      primaryLabel: "Open DHL Tracking",
      secondaryUrl: `https://t.17track.net/en#nums=${encodeURIComponent(clean)}`,
      secondaryLabel: "Open on 17TRACK",
    };
  }

  // Flight number: 2-char IATA carrier code + 1..4 digits (e.g. UA418, DL1204, B6123, F9123)
  const flightMatch = clean.match(/^([A-Z]{2}|[A-Z][0-9]|[0-9][A-Z])([0-9]{1,4})$/);
  if (flightMatch) {
    const airlineCode = flightMatch[1];
    const flightNum = flightMatch[2];
    const airlineName = AIRLINES[airlineCode] || `Airline ${airlineCode}`;
    return {
      code: `${airlineCode}${flightNum}`,
      kind: "flight",
      carrier: airlineName,
      detail: `${airlineName} Flight ${airlineCode} ${flightNum}`,
      primaryUrl: `https://www.flightaware.com/live/flight/${encodeURIComponent(clean)}`,
      primaryLabel: "Open FlightAware Live",
      secondaryUrl: `https://www.google.com/search?q=${encodeURIComponent(clean + " flight status")}`,
      secondaryLabel: "Open Google Flight Status",
    };
  }

  // Generic tracking number fallback (8+ alphanumeric with at least 4 digits)
  if (/^[A-Z0-9]{8,30}$/.test(clean) && (clean.match(/[0-9]/g) || []).length >= 4) {
    return {
      code: clean,
      kind: "package",
      carrier: "Universal Carrier",
      detail: "Universal Package Tracking via 17TRACK",
      primaryUrl: `https://t.17track.net/en#nums=${encodeURIComponent(clean)}`,
      primaryLabel: "Track on 17TRACK",
      secondaryUrl: `https://www.google.com/search?q=${encodeURIComponent("track package " + clean)}`,
      secondaryLabel: "Search Tracking on Google",
    };
  }

  return null;
}

function parseInputForTracking(query: string): { detected: DetectedCode; label: string } | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  // Handle spaced flight like "UA 418 SFO" or "DL 1204"
  const spacedFlight = trimmed.match(/^([A-Za-z]{2}|[A-Za-z][0-9]|[0-9][A-Za-z])\s+(\d{1,4})(?:\s+(.*))?$/);
  if (spacedFlight) {
    const detected = detectCode(`${spacedFlight[1]}${spacedFlight[2]}`);
    if (detected) {
      return { detected, label: (spacedFlight[3] || "").trim() };
    }
  }

  // First token is tracking code, rest is optional label
  const spaceIdx = trimmed.indexOf(" ");
  const firstToken = spaceIdx >= 0 ? trimmed.slice(0, spaceIdx) : trimmed;
  const restLabel = spaceIdx >= 0 ? trimmed.slice(spaceIdx + 1).trim() : "";

  const detected = detectCode(firstToken);
  if (detected) {
    return { detected, label: restLabel };
  }
  return null;
}

function urlsForSavedItem(item: TrackedItem): {
  primaryUrl: string;
  primaryLabel: string;
  secondaryUrl: string;
  secondaryLabel: string;
} {
  const detected = detectCode(item.code);
  if (detected) {
    return {
      primaryUrl: detected.primaryUrl,
      primaryLabel: detected.primaryLabel,
      secondaryUrl: detected.secondaryUrl,
      secondaryLabel: detected.secondaryLabel,
    };
  }
  if (item.kind === "flight") {
    return {
      primaryUrl: `https://www.flightaware.com/live/flight/${encodeURIComponent(item.code)}`,
      primaryLabel: "Open FlightAware Live",
      secondaryUrl: `https://www.google.com/search?q=${encodeURIComponent(item.code + " flight status")}`,
      secondaryLabel: "Open Google Flight Status",
    };
  }
  return {
    primaryUrl: `https://t.17track.net/en#nums=${encodeURIComponent(item.code)}`,
    primaryLabel: "Track on 17TRACK",
    secondaryUrl: `https://www.google.com/search?q=${encodeURIComponent(item.code)}`,
    secondaryLabel: "Search on Google",
  };
}

async function loadTracked(): Promise<TrackedItem[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is TrackedItem =>
          typeof t === "object" &&
          t !== null &&
          typeof t.id === "string" &&
          typeof t.code === "string" &&
          typeof t.carrier === "string"
      )
      .map((t) => ({
        id: t.id,
        code: t.code,
        kind: t.kind === "flight" ? "flight" : "package",
        carrier: t.carrier,
        label: typeof t.label === "string" ? t.label : "",
        archived: Boolean(t.archived),
        addedAt: typeof t.addedAt === "string" ? t.addedAt : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

async function saveTracked(items: TrackedItem[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(items));
}

function buildListView(saved: TrackedItem[], query: string): ViewResult {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const items: ListItem[] = [];

  const parsed = parseInputForTracking(trimmed);
  if (parsed) {
    const { detected, label } = parsed;
    const displayLabel = label || detected.detail;
    const payload = `${detected.kind}|${detected.carrier}|${detected.code}|${label}`;

    items.push({
      id: `detected-${detected.code}`,
      title: `${detected.kind === "flight" ? "Track Flight" : "Track Package"}: ${detected.code}`,
      subtitle: `${detected.carrier}${label ? ` · ${label}` : ""} · Enter to open live tracking`,
      accessories: [detected.carrier, detected.kind === "flight" ? "Flight" : "Package"],
      detailMarkdown: [
        `# ${detected.code} (${detected.carrier})`,
        "",
        `- **Detected Type:** ${detected.kind === "flight" ? "Commercial Flight" : "Package Shipment"}`,
        `- **Carrier / Airline:** ${detected.carrier}`,
        ...(label ? [`- **Note / Label:** ${label}`] : []),
        `- **Live Tracker:** \`${detected.primaryUrl}\``,
        `- **Alternate Tracker:** \`${detected.secondaryUrl}\``,
        "",
        "Use **Save to Tracker** to keep this item pinned for quick status checks.",
      ].join("\n"),
      actions: [
        {
          title: detected.primaryLabel,
          shortcut: "↵",
          onAction: { type: "openUrl", url: detected.primaryUrl },
        },
        {
          title: `Save "${detected.code}" Locally`,
          shortcut: "Ctrl+S",
          onAction: { type: "callback", handlerId: `save:${payload}` },
        },
        {
          title: detected.secondaryLabel,
          shortcut: "Ctrl+O",
          onAction: { type: "openUrl", url: detected.secondaryUrl },
        },
        {
          title: "Copy Code",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: detected.code },
        },
      ],
    });

    items.push({
      id: `save-detected-${detected.code}`,
      title: `Save ${detected.carrier} ${detected.code} to Local Tracker`,
      subtitle: `Store "${displayLabel}" in your active shipments & flights list`,
      accessories: ["Save", "↵"],
      detailMarkdown: [
        `# Save ${detected.code}`,
        "",
        `Press **Enter** to save **${detected.code}** (${detected.carrier}) locally.`,
        "",
        "Tip: Add a custom note after the code, e.g. `track UA418 Trip to NYC`.",
      ].join("\n"),
      actions: [
        {
          title: "Save to Local Tracker",
          shortcut: "↵",
          onAction: { type: "callback", handlerId: `save:${payload}` },
        },
        {
          title: detected.primaryLabel,
          shortcut: "Ctrl+O",
          onAction: { type: "openUrl", url: detected.primaryUrl },
        },
      ],
    });
  }

  const showArchivedOnly = lower === "archived" || lower === "archive";
  const activeSaved = saved.filter((s) => !s.archived);
  const archivedSaved = saved.filter((s) => s.archived);

  const filterList = (list: TrackedItem[]): TrackedItem[] => {
    if (!lower || showArchivedOnly || parsed) return list;
    return list.filter(
      (s) =>
        s.code.toLowerCase().includes(lower) ||
        s.carrier.toLowerCase().includes(lower) ||
        s.label.toLowerCase().includes(lower) ||
        s.kind.includes(lower)
    );
  };

  const toRender = showArchivedOnly
    ? archivedSaved
    : [...filterList(activeSaved), ...(lower.length > 0 ? filterList(archivedSaved) : [])];

  for (const entry of toRender) {
    const urls = urlsForSavedItem(entry);
    const titleLabel = entry.label ? `${entry.code} — ${entry.label}` : `${entry.code} (${entry.carrier})`;
    const actions: Action[] = [
      {
        title: urls.primaryLabel,
        shortcut: "↵",
        onAction: { type: "openUrl", url: urls.primaryUrl },
      },
      {
        title: urls.secondaryLabel,
        shortcut: "Ctrl+O",
        onAction: { type: "openUrl", url: urls.secondaryUrl },
      },
      {
        title: "Copy Code",
        shortcut: "Ctrl+C",
        onAction: { type: "copy", text: entry.code },
      },
      {
        title: entry.archived ? "Restore to Active" : "Archive Item",
        shortcut: "Ctrl+A",
        onAction: {
          type: "callback",
          handlerId: `${entry.archived ? "unarchive" : "archive"}:${entry.id}`,
        },
      },
      {
        title: "Delete Permanently",
        shortcut: "Ctrl+D",
        onAction: {
          type: "callback",
          handlerId: `delete:${entry.id}`,
        },
      },
    ];

    items.push({
      id: entry.id,
      title: entry.archived ? `[Archived] ${titleLabel}` : titleLabel,
      subtitle: `${entry.carrier} · ${entry.kind === "flight" ? "Flight" : "Shipment"} · Added ${formatDate(entry.addedAt)}`,
      accessories: [entry.carrier, entry.archived ? "Archived" : entry.kind === "flight" ? "Flight" : "Active"],
      detailMarkdown: [
        `# ${entry.code}`,
        "",
        `- **Type:** ${entry.kind === "flight" ? "Flight" : "Package"}`,
        `- **Carrier:** ${entry.carrier}`,
        ...(entry.label ? [`- **Label:** ${entry.label}`] : []),
        `- **Status:** ${entry.archived ? "Archived" : "Active"}`,
        `- **Added:** ${formatDate(entry.addedAt)}`,
        "",
        `Live URL: \`${urls.primaryUrl}\``,
      ].join("\n"),
      actions,
    });
  }

  if (trimmed.length === 0 && archivedSaved.length > 0) {
    items.push({
      id: "archived-summary",
      title: `Archived Items (${archivedSaved.length})`,
      subtitle: "Type 'track archived' to view or restore archived shipments & flights",
      accessories: ["Archive"],
      detailMarkdown: [
        `# Archived Shipments & Flights (${archivedSaved.length})`,
        "",
        ...archivedSaved.map(
          (a) => `- \`${a.code}\` (${a.carrier})${a.label ? ` — ${a.label}` : ""}`
        ),
        "",
        "Type `track archived` to restore or remove items.",
      ].join("\n"),
      actions: [
        {
          title: "Clear All Archived",
          shortcut: "Ctrl+D",
          onAction: { type: "callback", handlerId: "clear_archived" },
        },
      ],
    });
  }

  if (items.length === 0) {
    items.push({
      id: "empty-guide",
      title: "Paste a Tracking Number or Flight Code",
      subtitle: "Auto-detects UPS (1Z...), FedEx, USPS, DHL, Amazon (TBA...), and Flights (UA418, DL1204)",
      accessories: ["Guide"],
      detailMarkdown: [
        "# Package & Flight Tracker",
        "",
        "Type or paste any tracking number or flight code after `track `:",
        "",
        "| Carrier / Type | Example |",
        "| :--- | :--- |",
        "| **UPS** | `track 1Z999AA10123456784 New Headphones` |",
        "| **USPS** | `track 9400111899223100012345` |",
        "| **FedEx** | `track 794644790138` |",
        "| **DHL** | `track 1234567890` |",
        "| **Amazon** | `track TBA123456789012` |",
        "| **Flights** | `track UA418`, `track DL1204`, `track AA100`, `track BA285` |",
        "",
        "Optional: Add a label after the number so you remember what's in the box!",
      ].join("\n"),
      actions: [
        {
          title: "Track Sample Flight UA418",
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: "https://www.flightaware.com/live/flight/UA418",
          },
        },
        {
          title: "Open 17TRACK Universal Tracker",
          shortcut: "Ctrl+O",
          onAction: { type: "openUrl", url: "https://t.17track.net/en" },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Paste UPS/FedEx/USPS/DHL/Amazon code or flight (e.g. UA418)...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const saved = await loadTracked();
  return buildListView(saved, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const saved = await loadTracked();

  if (handlerId.startsWith("save:")) {
    const parts = handlerId.slice(5).split("|");
    if (parts.length < 3) {
      host.toast("Invalid tracking data", "failure");
      return buildListView(saved, context.query);
    }
    const kind: TrackKind = parts[0] === "flight" ? "flight" : "package";
    const carrier = parts[1];
    const code = parts[2].toUpperCase();
    const label = parts.slice(3).join("|").trim();

    const existing = saved.find((s) => s.code === code);
    let updated: TrackedItem[];
    if (existing) {
      updated = saved.map((s) =>
        s.code === code
          ? { ...s, carrier, label: label || s.label, archived: false }
          : s
      );
      host.toast(`Updated ${code} in tracker`, "success");
    } else {
      const entry: TrackedItem = {
        id: makeTrackId(),
        code,
        kind,
        carrier,
        label,
        archived: false,
        addedAt: new Date().toISOString(),
      };
      updated = [entry, ...saved];
      host.toast(`Saved ${carrier} ${code}`, "success");
    }
    await saveTracked(updated);
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("archive:")) {
    const id = handlerId.slice(8);
    const updated = saved.map((s) => (s.id === id ? { ...s, archived: true } : s));
    await saveTracked(updated);
    host.toast("Moved to archive", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId.startsWith("unarchive:")) {
    const id = handlerId.slice(10);
    const updated = saved.map((s) => (s.id === id ? { ...s, archived: false } : s));
    await saveTracked(updated);
    host.toast("Restored to active list", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId.startsWith("delete:")) {
    const id = handlerId.slice(7);
    const updated = saved.filter((s) => s.id !== id);
    await saveTracked(updated);
    host.toast("Tracking entry deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId === "clear_archived") {
    const updated = saved.filter((s) => !s.archived);
    await saveTracked(updated);
    host.toast("Cleared all archived items", "success");
    return buildListView(updated, "");
  }

  return buildListView(saved, context.query);
}
