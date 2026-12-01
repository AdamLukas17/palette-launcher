import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface ExpenseEntry {
  id: string;
  amount: number;
  label: string;
  category: string;
  createdAt: string;
}

interface ParsedSplit {
  subtotal: number;
  people: number;
  customTipPct: number | null;
  label: string;
}

interface ParsedExpense {
  amount: number;
  label: string;
}

const STORAGE_KEY = "expense_splitter_v1";

function money(val: number): string {
  return `$${val.toFixed(2)}`;
}

function monthKeyFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day} ${hh}:${mm}`;
}

function inferCategory(label: string): string {
  const lower = label.toLowerCase();
  if (/(lunch|dinner|breakfast|coffee|cafe|food|pizza|burger|sushi|grocer|snack|drink|bar|restaurant|brunch)/.test(lower)) {
    return "Food";
  }
  if (/(uber|lyft|taxi|gas|fuel|train|bus|flight|parking|metro|transit)/.test(lower)) {
    return "Transport";
  }
  if (/(movie|concert|ticket|game|netflix|spotify|museum|bowling)/.test(lower)) {
    return "Entertainment";
  }
  if (/(rent|electric|water|internet|phone|bill|utility|insurance)/.test(lower)) {
    return "Bills";
  }
  if (/(amazon|shirt|shoes|clothes|shop|gift|book|store|target|walmart)/.test(lower)) {
    return "Shopping";
  }
  return "General";
}

function makeExpenseId(): string {
  return `exp_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

async function loadExpenses(): Promise<ExpenseEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is ExpenseEntry =>
        typeof e === "object" &&
        e !== null &&
        typeof e.id === "string" &&
        typeof e.amount === "number" &&
        Number.isFinite(e.amount) &&
        typeof e.label === "string" &&
        typeof e.createdAt === "string"
    ).map((e) => ({
      ...e,
      category: typeof e.category === "string" ? e.category : inferCategory(e.label),
    }));
  } catch {
    return [];
  }
}

async function saveExpenses(entries: ExpenseEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(entries));
}

function parseSplitQuery(query: string): ParsedSplit | null {
  const trimmed = query.trim();
  if (!trimmed.includes("/")) return null;

  let working = trimmed;
  let customTipPct: number | null = null;

  const tipMatch = working.match(/\+\s*(\d+(?:\.\d+)?)\s*%/);
  if (tipMatch) {
    customTipPct = parseFloat(tipMatch[1]);
    working = working.replace(tipMatch[0], " ").trim();
  }

  const slashIdx = working.lastIndexOf("/");
  if (slashIdx < 0) return null;

  const left = working.slice(0, slashIdx).trim();
  const right = working.slice(slashIdx + 1).trim();

  const peopleMatch = right.match(/^(\d+)/);
  if (!peopleMatch) return null;
  const people = parseInt(peopleMatch[1], 10);
  if (!Number.isFinite(people) || people <= 0) return null;

  const trailingLabel = right.slice(peopleMatch[0].length).trim();

  const amountMatch = left.match(/^\$?(\d+(?:\.\d{1,2})?)\s*(.*)$/);
  if (!amountMatch) return null;

  const subtotal = parseFloat(amountMatch[1]);
  if (!Number.isFinite(subtotal) || subtotal <= 0) return null;

  const rawLabel = [amountMatch[2].trim(), trailingLabel].filter(Boolean).join(" ").trim();
  return {
    subtotal,
    people,
    customTipPct,
    label: rawLabel || "Shared Bill",
  };
}

function parseExpenseQuery(query: string): ParsedExpense | null {
  const trimmed = query.trim();
  if (!trimmed || trimmed.includes("/")) return null;

  const leading = trimmed.match(/^\$?(\d+(?:\.\d{1,2})?)\s+(.+)$/);
  if (leading) {
    const amount = parseFloat(leading[1]);
    const label = leading[2].trim();
    if (Number.isFinite(amount) && amount > 0 && label.length > 0) {
      return { amount, label };
    }
  }

  const trailing = trimmed.match(/^(.+?)\s+\$?(\d+(?:\.\d{1,2})?)$/);
  if (trailing) {
    const label = trailing[1].trim();
    const amount = parseFloat(trailing[2]);
    if (Number.isFinite(amount) && amount > 0 && label.length > 0) {
      return { amount, label };
    }
  }

  return null;
}

function buildSplitBreakdown(split: ParsedSplit): {
  title: string;
  subtitle: string;
  markdown: string;
  summaryText: string;
  activePerPerson: number;
  activeTotal: number;
} {
  const tipRates = [0, 15, 18, 20];
  if (split.customTipPct !== null && !tipRates.includes(split.customTipPct)) {
    tipRates.push(split.customTipPct);
    tipRates.sort((a, b) => a - b);
  }

  const activeTipPct = split.customTipPct !== null ? split.customTipPct : 0;
  const activeTipAmount = split.subtotal * (activeTipPct / 100);
  const activeTotal = split.subtotal + activeTipAmount;
  const activePerPerson = activeTotal / split.people;

  const tableRows = tipRates.map((pct) => {
    const tipAmt = split.subtotal * (pct / 100);
    const total = split.subtotal + tipAmt;
    const each = total / split.people;
    const isSelected = pct === activeTipPct;
    const label = pct === 0 ? "No tip (0%)" : `${pct}% tip`;
    return isSelected
      ? `| **${label}** | **${money(tipAmt)}** | **${money(total)}** | **${money(each)}** |`
      : `| ${label} | ${money(tipAmt)} | ${money(total)} | ${money(each)} |`;
  });

  const summaryLines = [
    `${split.label} Split (${split.people} ways)`,
    `Subtotal: ${money(split.subtotal)}`,
    ...(activeTipPct > 0
      ? [`Tip (${activeTipPct}%): ${money(activeTipAmount)}`, `Total: ${money(activeTotal)}`]
      : []),
    `Each pays: ${money(activePerPerson)}`,
  ];

  const markdown = [
    `# ${split.label} — ${money(activePerPerson)} / person`,
    "",
    `- **Subtotal:** ${money(split.subtotal)}`,
    `- **Split Between:** ${split.people} ${split.people === 1 ? "person" : "people"}`,
    ...(activeTipPct > 0
      ? [`- **Selected Tip (${activeTipPct}%):** ${money(activeTipAmount)} → **Total ${money(activeTotal)}**`]
      : [`- **Even Split (0% tip):** ${money(activePerPerson)} each`]),
    "",
    "### Tip & Split Breakdown",
    "",
    "| Tip Rate | Tip Amount | Grand Total | Per Person |",
    "| :--- | :---: | :---: | :---: |",
    ...tableRows,
  ].join("\n");

  return {
    title: `${money(activePerPerson)} / person — ${split.label}`,
    subtitle: `${money(split.subtotal)} split ${split.people} ways${
      activeTipPct > 0 ? ` + ${activeTipPct}% tip (${money(activeTotal)} total)` : " (see 15/18/20% tip table)"
    }`,
    markdown,
    summaryText: summaryLines.join("\n"),
    activePerPerson,
    activeTotal,
  };
}

function escapeCsvField(val: string): string {
  if (/[",\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function toCsv(entries: ExpenseEntry[]): string {
  const header = "Date,Category,Description,Amount";
  const rows = entries.map((e) =>
    [
      escapeCsvField(formatDateShort(e.createdAt)),
      escapeCsvField(e.category),
      escapeCsvField(e.label),
      e.amount.toFixed(2),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

function buildMonthlySummaryMarkdown(entries: ExpenseEntry[], monthKey: string): string {
  const monthEntries = entries.filter((e) => monthKeyFromIso(e.createdAt) === monthKey);
  const monthTotal = monthEntries.reduce((sum, e) => sum + e.amount, 0);
  const allTotal = entries.reduce((sum, e) => sum + e.amount, 0);

  const byCat = new Map<string, number>();
  for (const e of monthEntries) {
    byCat.set(e.category, (byCat.get(e.category) || 0) + e.amount);
  }
  const catRows = Array.from(byCat.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat, amt]) => {
      const pct = monthTotal > 0 ? Math.round((amt / monthTotal) * 100) : 0;
      return `| ${cat} | ${money(amt)} | ${pct}% |`;
    });

  return [
    `# Monthly Ledger (${monthKey})`,
    "",
    `- **This Month:** ${money(monthTotal)} (${monthEntries.length} ${monthEntries.length === 1 ? "entry" : "entries"})`,
    `- **All-Time Logged:** ${money(allTotal)} (${entries.length} total)`,
    "",
    ...(catRows.length > 0
      ? ["### By Category", "", "| Category | Total | Share |", "| :--- | :---: | :---: |", ...catRows]
      : ["_No expenses logged yet this month._"]),
    "",
    "---",
    "**Quick Syntax:**",
    "- Log expense: `spend 14.50 lunch`",
    "- Split bill: `spend 84 dinner / 3` or `spend 120 / 4 + 20%`",
  ].join("\n");
}

function buildListView(entries: ExpenseEntry[], query: string): ViewResult {
  const trimmed = query.trim();
  const items: ListItem[] = [];

  const split = parseSplitQuery(trimmed);
  if (split) {
    const info = buildSplitBreakdown(split);
    items.push({
      id: "calc-split",
      title: info.title,
      subtitle: info.subtitle,
      accessories: [
        `${split.people} ways`,
        split.customTipPct !== null ? `+${split.customTipPct}%` : "Split",
      ],
      detailMarkdown: info.markdown,
      actions: [
        {
          title: "Copy Split Summary",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: info.summaryText,
          },
        },
        {
          title: `Log My Share (${money(info.activePerPerson)})`,
          shortcut: "Ctrl+L",
          onAction: {
            type: "callback",
            handlerId: `add:${info.activePerPerson.toFixed(2)}|${split.label} (1/${split.people} share)`,
          },
        },
        {
          title: `Log Full Bill (${money(info.activeTotal)})`,
          shortcut: "Ctrl+Shift+L",
          onAction: {
            type: "callback",
            handlerId: `add:${info.activeTotal.toFixed(2)}|${split.label}`,
          },
        },
        {
          title: "Copy Per-Person Amount",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: info.activePerPerson.toFixed(2),
          },
        },
      ],
    });
  } else {
    const parsedExp = parseExpenseQuery(trimmed);
    if (parsedExp) {
      const cat = inferCategory(parsedExp.label);
      items.push({
        id: "action-log-expense",
        title: `Log Expense: ${money(parsedExp.amount)} — ${parsedExp.label}`,
        subtitle: `Category: ${cat} · Press Enter to add to monthly ledger`,
        accessories: [cat, "↵"],
        detailMarkdown: [
          `# Log New Expense`,
          "",
          `- **Amount:** ${money(parsedExp.amount)}`,
          `- **Description:** ${parsedExp.label}`,
          `- **Category:** ${cat}`,
          "",
          "Press **Enter** to save to your persistent ledger.",
        ].join("\n"),
        actions: [
          {
            title: "Log Expense",
            shortcut: "↵",
            onAction: {
              type: "callback",
              handlerId: `add:${parsedExp.amount.toFixed(2)}|${parsedExp.label}`,
            },
          },
          {
            title: "Copy Entry",
            shortcut: "Ctrl+C",
            onAction: {
              type: "copy",
              text: `${money(parsedExp.amount)} - ${parsedExp.label}`,
            },
          },
        ],
      });
    }
  }

  const thisMonth = currentMonthKey();
  const monthEntries = entries.filter((e) => monthKeyFromIso(e.createdAt) === thisMonth);
  const monthTotal = monthEntries.reduce((sum, e) => sum + e.amount, 0);

  if (!split && trimmed.length === 0) {
    items.push({
      id: "monthly-summary",
      title: `Monthly Total (${thisMonth}): ${money(monthTotal)}`,
      subtitle: `${monthEntries.length} logged this month · Enter to export CSV`,
      accessories: ["CSV", `${entries.length} total`],
      detailMarkdown: buildMonthlySummaryMarkdown(entries, thisMonth),
      actions: [
        {
          title: "Copy Monthly CSV",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: toCsv(monthEntries),
          },
        },
        {
          title: "Copy All-Time CSV",
          shortcut: "Ctrl+E",
          onAction: {
            type: "copy",
            text: toCsv(entries),
          },
        },
        {
          title: "Clear This Month",
          shortcut: "Ctrl+Shift+D",
          onAction: {
            type: "callback",
            handlerId: `clear_month:${thisMonth}`,
          },
        },
      ],
    });
  }

  const lower = trimmed.toLowerCase();
  const filteredEntries =
    split || lower.length === 0
      ? entries
      : entries.filter(
          (e) =>
            e.label.toLowerCase().includes(lower) ||
            e.category.toLowerCase().includes(lower) ||
            e.amount.toFixed(2).includes(lower)
        );

  for (const entry of filteredEntries) {
    const formattedDate = formatDateShort(entry.createdAt);
    items.push({
      id: entry.id,
      title: `${money(entry.amount)} — ${entry.label}`,
      subtitle: `${formattedDate} · ${entry.category}`,
      accessories: [entry.category, money(entry.amount)],
      detailMarkdown: [
        `# ${money(entry.amount)} — ${entry.label}`,
        "",
        `- **Category:** ${entry.category}`,
        `- **Logged:** ${formattedDate}`,
        `- **Month Total (${monthKeyFromIso(entry.createdAt)}):** ${money(
          entries
            .filter((x) => monthKeyFromIso(x.createdAt) === monthKeyFromIso(entry.createdAt))
            .reduce((s, x) => s + x.amount, 0)
        )}`,
      ].join("\n"),
      actions: [
        {
          title: "Copy Expense Line",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: `${formattedDate} | ${entry.category} | ${entry.label} | ${money(entry.amount)}`,
          },
        },
        {
          title: "Copy All as CSV",
          shortcut: "Ctrl+E",
          onAction: {
            type: "copy",
            text: toCsv(entries),
          },
        },
        {
          title: "Delete Expense",
          shortcut: "Ctrl+D",
          onAction: {
            type: "callback",
            handlerId: `delete:${entry.id}`,
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "e.g. '14.50 lunch' or '84 dinner / 3' or '120 / 4 + 20%'",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const entries = await loadExpenses();
  return buildListView(entries, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const entries = await loadExpenses();

  if (handlerId.startsWith("add:")) {
    const payload = handlerId.slice(4);
    const sepIdx = payload.indexOf("|");
    if (sepIdx < 0) {
      host.toast("Invalid expense payload", "failure");
      return buildListView(entries, context.query);
    }
    const amount = parseFloat(payload.slice(0, sepIdx));
    const label = payload.slice(sepIdx + 1).trim();
    if (!Number.isFinite(amount) || amount <= 0 || !label) {
      host.toast("Invalid amount or label", "failure");
      return buildListView(entries, context.query);
    }

    const entry: ExpenseEntry = {
      id: makeExpenseId(),
      amount: Math.round(amount * 100) / 100,
      label,
      category: inferCategory(label),
      createdAt: new Date().toISOString(),
    };
    const updated = [entry, ...entries];
    await saveExpenses(updated);
    host.toast(`Logged ${money(entry.amount)} (${entry.label})`, "success");
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("delete:")) {
    const id = handlerId.slice(7);
    const updated = entries.filter((e) => e.id !== id);
    await saveExpenses(updated);
    host.toast("Expense deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId.startsWith("clear_month:")) {
    const targetMonth = handlerId.slice(12);
    const updated = entries.filter((e) => monthKeyFromIso(e.createdAt) !== targetMonth);
    await saveExpenses(updated);
    host.toast(`Cleared expenses for ${targetMonth}`, "success");
    return buildListView(updated, "");
  }

  return buildListView(entries, context.query);
}
