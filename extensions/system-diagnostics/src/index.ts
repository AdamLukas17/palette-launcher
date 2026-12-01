import type { HostDeviceInfo, ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

const BYTES_PER_GB = 1024 * 1024 * 1024;

function toGb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0.00 GB";
  return `${(bytes / BYTES_PER_GB).toFixed(2)} GB`;
}

function clampPct(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

function progressBar(pct: number, width = 12): string {
  const clamped = clampPct(pct);
  const filled = Math.round((clamped / 100) * width);
  const empty = Math.max(0, width - filled);
  return `${"█".repeat(filled)}${"░".repeat(empty)} ${clamped}%`;
}

function buildDiagnosticReport(info: HostDeviceInfo): string {
  const batPct = clampPct(info.batteryPct);
  const usedStorage = Math.max(0, info.totalStorageBytes - info.freeStorageBytes);
  const storageUsedPct =
    info.totalStorageBytes > 0 ? clampPct((usedStorage / info.totalStorageBytes) * 100) : 0;

  const usedRam = Math.max(0, info.totalRamBytes - info.freeRamBytes);
  const ramUsedPct =
    info.totalRamBytes > 0 ? clampPct((usedRam / info.totalRamBytes) * 100) : 0;

  const scale = info.densityDpi > 0 ? info.densityDpi / 160 : 1;
  const dpW = Math.round(info.screenWidth / scale);
  const dpH = Math.round(info.screenHeight / scale);

  return [
    `# System Diagnostics — ${info.deviceModel}`,
    "",
    "| Metric | Status |",
    "| :--- | :--- |",
    `| **Device Model** | ${info.deviceModel} |`,
    `| **Android OS** | Android ${info.androidVersion} |`,
    `| **Battery** | \`${progressBar(batPct, 10)}\` (${info.isCharging ? "Charging" : "On Battery"}) |`,
    `| **Storage** | \`${progressBar(storageUsedPct, 10)}\` (${toGb(info.freeStorageBytes)} free / ${toGb(info.totalStorageBytes)}) |`,
    `| **Memory (RAM)** | \`${progressBar(ramUsedPct, 10)}\` (${toGb(info.freeRamBytes)} free / ${toGb(info.totalRamBytes)}) |`,
    `| **Display** | ${info.screenWidth} × ${info.screenHeight} px @ ${info.densityDpi} dpi (${dpW} × ${dpH} dp) |`,
    `| **Network** | ${info.networkType || "Unknown"} |`,
  ].join("\n");
}

function buildCompactSummary(info: HostDeviceInfo): string {
  const batPct = clampPct(info.batteryPct);
  return [
    `${info.deviceModel} (Android ${info.androidVersion})`,
    `Battery: ${batPct}% (${info.isCharging ? "Charging" : "Discharging"})`,
    `RAM: ${toGb(info.freeRamBytes)} free / ${toGb(info.totalRamBytes)}`,
    `Storage: ${toGb(info.freeStorageBytes)} free / ${toGb(info.totalStorageBytes)}`,
    `Display: ${info.screenWidth}x${info.screenHeight} @ ${info.densityDpi}dpi`,
    `Network: ${info.networkType || "Unknown"}`,
  ].join(" | ");
}

export async function search(context: PluginContext): Promise<ViewResult> {
  let info: HostDeviceInfo;
  try {
    info = await host.system.getDeviceInfo();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      type: "list",
      placeholder: "System diagnostics",
      items: [
        {
          id: "sys-error",
          title: "Could Not Read Device Info",
          subtitle: msg,
          accessories: ["Error"],
          detailMarkdown: [
            "# System Diagnostics Unavailable",
            "",
            `\`host.system.getDeviceInfo()\` returned an error: \`${msg}\``,
          ].join("\n"),
          actions: [
            {
              title: "Open Android Settings",
              shortcut: "↵",
              onAction: {
                type: "intent",
                action: "android.settings.SETTINGS",
              },
            },
          ],
        },
      ],
    };
  }

  const batPct = clampPct(info.batteryPct);
  const usedStorage = Math.max(0, info.totalStorageBytes - info.freeStorageBytes);
  const storageUsedPct =
    info.totalStorageBytes > 0 ? clampPct((usedStorage / info.totalStorageBytes) * 100) : 0;

  const usedRam = Math.max(0, info.totalRamBytes - info.freeRamBytes);
  const ramUsedPct =
    info.totalRamBytes > 0 ? clampPct((usedRam / info.totalRamBytes) * 100) : 0;

  const scale = info.densityDpi > 0 ? info.densityDpi / 160 : 1;
  const dpW = Math.round(info.screenWidth / scale);
  const dpH = Math.round(info.screenHeight / scale);

  const ramStatus =
    ramUsedPct >= 85 ? "High Pressure" : ramUsedPct >= 65 ? "Moderate" : "Healthy";
  const storageStatus =
    storageUsedPct >= 90 ? "Nearly Full" : storageUsedPct >= 75 ? "Filling Up" : "Plenty Free";

  const fullReport = buildDiagnosticReport(info);
  const compactSummary = buildCompactSummary(info);
  const netLabel = info.networkType || "Unknown";

  const dashboardItems: (ListItem & { keywords: string })[] = [
    {
      id: "sys-overview",
      keywords: "overview summary report dashboard markdown export all info",
      title: `${info.deviceModel} — Full Diagnostic Report`,
      subtitle: `Bat ${batPct}% · RAM ${toGb(info.freeRamBytes)} free · Disk ${toGb(info.freeStorageBytes)} free · ${netLabel}`,
      accessories: [`Android ${info.androidVersion}`, "Copy Report"],
      detailMarkdown: [
        fullReport,
        "",
        "---",
        "_Press **Enter** to copy the full Markdown diagnostic report._",
      ].join("\n"),
      actions: [
        {
          title: "Copy Full Markdown Report",
          shortcut: "↵",
          onAction: { type: "copy", text: fullReport },
        },
        {
          title: "Copy One-Line Summary",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: compactSummary },
        },
        {
          title: "Open System Settings",
          shortcut: "Ctrl+S",
          onAction: {
            type: "intent",
            action: "android.settings.SETTINGS",
          },
        },
      ],
    },
    {
      id: "sys-battery",
      keywords: "battery power charge charging saver percent energy",
      title: `Battery: ${batPct}% (${info.isCharging ? "Charging" : "On Battery"})`,
      subtitle: progressBar(batPct, 14),
      accessories: [info.isCharging ? "Charging" : "Discharging", `${batPct}%`],
      detailMarkdown: [
        `# Battery & Power`,
        "",
        `\`${progressBar(batPct, 16)}\``,
        "",
        `- **Charge Level:** ${batPct}%`,
        `- **Power State:** ${info.isCharging ? "Plugged in / Charging" : "Running on Battery"}`,
        `- **Status:** ${
          batPct <= 20 && !info.isCharging
            ? "Low battery — consider enabling Battery Saver"
            : batPct >= 95 && info.isCharging
              ? "Fully charged"
              : "Normal"
        }`,
      ].join("\n"),
      actions: [
        {
          title: "Open Battery Usage Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.intent.action.POWER_USAGE_SUMMARY",
          },
        },
        {
          title: "Open Battery Saver Settings",
          shortcut: "Ctrl+B",
          onAction: {
            type: "intent",
            action: "android.settings.BATTERY_SAVER_SETTINGS",
          },
        },
        {
          title: "Copy Battery Status",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: `Battery: ${batPct}% (${info.isCharging ? "Charging" : "On Battery"})`,
          },
        },
      ],
    },
    {
      id: "sys-storage",
      keywords: "storage disk space gb free internal files capacity",
      title: `Storage: ${toGb(info.freeStorageBytes)} Free of ${toGb(info.totalStorageBytes)}`,
      subtitle: `${progressBar(storageUsedPct, 14)} used · ${storageStatus}`,
      accessories: [`${storageUsedPct}% used`, toGb(info.freeStorageBytes)],
      detailMarkdown: [
        "# Internal Storage",
        "",
        `\`${progressBar(storageUsedPct, 16)}\` used`,
        "",
        `- **Free Space:** ${toGb(info.freeStorageBytes)}`,
        `- **Used Space:** ${toGb(usedStorage)} (${storageUsedPct}%)`,
        `- **Total Capacity:** ${toGb(info.totalStorageBytes)}`,
        `- **Health:** ${storageStatus}`,
      ].join("\n"),
      actions: [
        {
          title: "Open Storage Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.INTERNAL_STORAGE_SETTINGS",
          },
        },
        {
          title: "Copy Storage Info",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: `Storage: ${toGb(info.freeStorageBytes)} free / ${toGb(info.totalStorageBytes)} (${storageUsedPct}% used)`,
          },
        },
      ],
    },
    {
      id: "sys-ram",
      keywords: "ram memory free used gb performance pressure",
      title: `Memory (RAM): ${toGb(info.freeRamBytes)} Free of ${toGb(info.totalRamBytes)}`,
      subtitle: `${progressBar(ramUsedPct, 14)} used · ${ramStatus}`,
      accessories: [`${ramUsedPct}% used`, ramStatus],
      detailMarkdown: [
        "# System Memory (RAM)",
        "",
        `\`${progressBar(ramUsedPct, 16)}\` in use`,
        "",
        `- **Available RAM:** ${toGb(info.freeRamBytes)}`,
        `- **Used RAM:** ${toGb(usedRam)} (${ramUsedPct}%)`,
        `- **Total RAM:** ${toGb(info.totalRamBytes)}`,
        `- **Memory Pressure:** ${ramStatus}`,
      ].join("\n"),
      actions: [
        {
          title: "Copy RAM Info",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: `RAM: ${toGb(info.freeRamBytes)} free / ${toGb(info.totalRamBytes)} (${ramUsedPct}% used)`,
          },
        },
        {
          title: "Open Device Info Settings",
          shortcut: "Ctrl+S",
          onAction: {
            type: "intent",
            action: "android.settings.DEVICE_INFO_SETTINGS",
          },
        },
      ],
    },
    {
      id: "sys-network",
      keywords: "network wifi ethernet cellular internet connection signal",
      title: `Network: ${netLabel}`,
      subtitle: "Press Enter to open Wi-Fi settings",
      accessories: [netLabel],
      detailMarkdown: [
        "# Network & Connectivity",
        "",
        `- **Active Connection:** **${netLabel}**`,
        "- Press **Enter** to jump to Wi-Fi settings, or **Ctrl+N** for full Network & Internet settings.",
      ].join("\n"),
      actions: [
        {
          title: "Open Wi-Fi Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.WIFI_SETTINGS",
          },
        },
        {
          title: "Open Wireless & Network Settings",
          shortcut: "Ctrl+N",
          onAction: {
            type: "intent",
            action: "android.settings.WIRELESS_SETTINGS",
          },
        },
        {
          title: "Copy Network Type",
          shortcut: "Ctrl+C",
          onAction: { type: "copy", text: `Network: ${netLabel}` },
        },
      ],
    },
    {
      id: "sys-display",
      keywords: "display screen resolution dpi pixel density viewport",
      title: `Display: ${info.screenWidth} × ${info.screenHeight} px @ ${info.densityDpi} dpi`,
      subtitle: `Logical viewport ${dpW} × ${dpH} dp (${scale.toFixed(2)}x scale)`,
      accessories: [`${info.densityDpi} dpi`],
      detailMarkdown: [
        "# Display Hardware",
        "",
        `- **Physical Resolution:** \`${info.screenWidth} × ${info.screenHeight} px\``,
        `- **Logical Resolution:** \`${dpW} × ${dpH} dp\``,
        `- **Density:** \`${info.densityDpi} dpi\` (${scale.toFixed(2)}x)`,
      ].join("\n"),
      actions: [
        {
          title: "Open Display Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.DISPLAY_SETTINGS",
          },
        },
        {
          title: "Copy Display Specs",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: `Display: ${info.screenWidth}x${info.screenHeight} px @ ${info.densityDpi} dpi (${dpW}x${dpH} dp)`,
          },
        },
      ],
    },
    {
      id: "sys-device",
      keywords: "device model android os version about phone hardware",
      title: `Device & OS: ${info.deviceModel}`,
      subtitle: `Android ${info.androidVersion}`,
      accessories: [`Android ${info.androidVersion}`],
      detailMarkdown: [
        "# Device & Operating System",
        "",
        `- **Model:** ${info.deviceModel}`,
        `- **OS Version:** Android ${info.androidVersion}`,
      ].join("\n"),
      actions: [
        {
          title: "Open About Device Settings",
          shortcut: "↵",
          onAction: {
            type: "intent",
            action: "android.settings.DEVICE_INFO_SETTINGS",
          },
        },
        {
          title: "Copy Device & OS",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: `${info.deviceModel} — Android ${info.androidVersion}`,
          },
        },
      ],
    },
  ];

  const q = context.query.trim().toLowerCase();
  const filtered = dashboardItems
    .filter(
      (item) =>
        q.length === 0 ||
        item.title.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
        item.keywords.includes(q)
    )
    .map(({ keywords: _kw, ...item }) => item);

  return {
    type: "list",
    placeholder: "Filter diagnostics (battery, storage, ram, network, display, report)...",
    items: filtered.length > 0 ? filtered : dashboardItems.map(({ keywords: _kw, ...item }) => item),
  };
}
