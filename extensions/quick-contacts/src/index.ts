import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

type ContactKind = "email" | "phone";

interface ContactEntry {
  id: string;
  name: string;
  contact: string;
  kind: ContactKind;
  createdAt: string;
}

const STORAGE_KEY = "quick_contacts_v1";

function makeId(): string {
  return `ct_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

function isEmail(value: string): boolean {
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value.trim());
}

function isPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!/^[+\d][\d\s\-().]{4,24}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 5 && digits.length <= 15;
}

function detectContactKind(value: string): ContactKind | null {
  if (isEmail(value)) return "email";
  if (isPhone(value)) return "phone";
  return null;
}

function formatDialNumber(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}

function formatWhatsAppDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

async function loadContacts(): Promise<ContactEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is ContactEntry =>
        typeof c === "object" &&
        c !== null &&
        typeof c.id === "string" &&
        typeof c.name === "string" &&
        typeof c.contact === "string" &&
        (c.kind === "email" || c.kind === "phone") &&
        typeof c.createdAt === "string"
    );
  } catch {
    return [];
  }
}

async function saveContacts(contacts: ContactEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(contacts));
}

function parseAddSyntax(query: string): {
  isAdd: boolean;
  name: string;
  contact: string;
  kind: ContactKind | null;
} {
  const trimmed = query.trim();
  if (!/^add\b/i.test(trimmed)) {
    return { isAdd: false, name: "", contact: "", kind: null };
  }
  const rest = trimmed.replace(/^add\b/i, "").trim();
  const pipeIdx = rest.indexOf("|");
  if (pipeIdx === -1) {
    return { isAdd: true, name: rest, contact: "", kind: null };
  }
  const name = rest.slice(0, pipeIdx).trim();
  const contact = rest.slice(pipeIdx + 1).trim();
  return {
    isAdd: true,
    name,
    contact,
    kind: detectContactKind(contact),
  };
}

function buildContactItem(entry: ContactEntry): ListItem {
  if (entry.kind === "email") {
    const mailto = `mailto:${entry.contact}`;
    return {
      id: entry.id,
      title: entry.name,
      subtitle: `Email · ${entry.contact}`,
      accessories: ["Email", "↵"],
      detailMarkdown: [
        `# ${entry.name}`,
        "",
        "| Field | Value |",
        "| :--- | :--- |",
        `| **Type** | Email |`,
        `| **Address** | \`${entry.contact}\` |`,
        `| **Compose URI** | \`${mailto}\` |`,
        "",
        "- Press **Enter** to compose an email.",
        "- Press **Ctrl+C** to copy address · **Ctrl+D** to remove VIP contact.",
      ].join("\n"),
      actions: [
        {
          title: `Email ${entry.name}`,
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: mailto,
          },
        },
        {
          title: "Copy Email Address",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: entry.contact,
          },
        },
        {
          title: "Remove Contact",
          shortcut: "Ctrl+D",
          onAction: {
            type: "callback",
            handlerId: `delete:${entry.id}`,
          },
        },
      ],
    };
  }

  const dial = formatDialNumber(entry.contact);
  const waDigits = formatWhatsAppDigits(entry.contact);
  const smsUrl = `sms:${dial}`;
  const waUrl = `https://wa.me/${waDigits}`;
  const telUrl = `tel:${dial}`;

  return {
    id: entry.id,
    title: entry.name,
    subtitle: `Phone · ${entry.contact}`,
    accessories: ["SMS / WA / Call", "↵"],
    detailMarkdown: [
      `# ${entry.name}`,
      "",
      "| Channel | Target |",
      "| :--- | :--- |",
      `| **SMS** | \`${smsUrl}\` |`,
      `| **WhatsApp** | \`${waUrl}\` |`,
      `| **Phone Dialer** | \`${telUrl}\` |`,
      "",
      "- Press **Enter** to send SMS.",
      "- Press **Ctrl+K** for WhatsApp, Phone Dialer, Copy, or Delete.",
    ].join("\n"),
    actions: [
      {
        title: `Send SMS to ${entry.name}`,
        shortcut: "↵",
        onAction: {
          type: "openUrl",
          url: smsUrl,
        },
      },
      {
        title: `WhatsApp ${entry.name}`,
        shortcut: "Ctrl+W",
        onAction: {
          type: "openUrl",
          url: waUrl,
        },
      },
      {
        title: `Call ${entry.name}`,
        shortcut: "Ctrl+P",
        onAction: {
          type: "openUrl",
          url: telUrl,
        },
      },
      {
        title: "Copy Phone Number",
        shortcut: "Ctrl+C",
        onAction: {
          type: "copy",
          text: entry.contact,
        },
      },
      {
        title: "Remove Contact",
        shortcut: "Ctrl+D",
        onAction: {
          type: "callback",
          handlerId: `delete:${entry.id}`,
        },
      },
    ],
  };
}

function buildDirectComposeItems(query: string): ListItem[] {
  const trimmed = query.trim();
  const kind = detectContactKind(trimmed);
  if (!kind) return [];

  if (kind === "email") {
    const mailto = `mailto:${trimmed}`;
    return [
      {
        id: "msg-direct-email",
        title: `Compose Email to ${trimmed}`,
        subtitle: `Open default mail app (${mailto})`,
        accessories: ["Instant Email", "↵"],
        detailMarkdown: [
          "# Instant Email Compose",
          "",
          `- **Recipient:** \`${trimmed}\``,
          `- **Action:** Launches \`${mailto}\``,
          "",
          "Tip: Save this person with `msg add Name | " + trimmed + "`.",
        ].join("\n"),
        actions: [
          {
            title: `Email ${trimmed}`,
            shortcut: "↵",
            onAction: {
              type: "openUrl",
              url: mailto,
            },
          },
          {
            title: "Copy Email Address",
            shortcut: "Ctrl+C",
            onAction: {
              type: "copy",
              text: trimmed,
            },
          },
        ],
      },
    ];
  }

  const dial = formatDialNumber(trimmed);
  const waDigits = formatWhatsAppDigits(trimmed);
  return [
    {
      id: "msg-direct-sms",
      title: `Send SMS to ${trimmed}`,
      subtitle: `Open Messages app (sms:${dial})`,
      accessories: ["SMS", "↵"],
      detailMarkdown: [
        "# Instant Message / Call",
        "",
        `- **Number:** \`${dial}\``,
        `- **SMS:** \`sms:${dial}\``,
        `- **WhatsApp:** \`https://wa.me/${waDigits}\``,
        `- **Dialer:** \`tel:${dial}\``,
      ].join("\n"),
      actions: [
        {
          title: `Send SMS to ${dial}`,
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: `sms:${dial}`,
          },
        },
        {
          title: `Message on WhatsApp`,
          shortcut: "Ctrl+W",
          onAction: {
            type: "openUrl",
            url: `https://wa.me/${waDigits}`,
          },
        },
        {
          title: `Call ${dial}`,
          shortcut: "Ctrl+P",
          onAction: {
            type: "openUrl",
            url: `tel:${dial}`,
          },
        },
        {
          title: "Copy Number",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: dial,
          },
        },
      ],
    },
    {
      id: "msg-direct-whatsapp",
      title: `WhatsApp ${trimmed}`,
      subtitle: `Open WhatsApp chat (https://wa.me/${waDigits})`,
      accessories: ["WhatsApp", "↵"],
      detailMarkdown: [
        "# Instant WhatsApp Chat",
        "",
        `Opens **WhatsApp** directly to \`+${waDigits}\` without needing to save the number first.`,
      ].join("\n"),
      actions: [
        {
          title: `Open WhatsApp Chat`,
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: `https://wa.me/${waDigits}`,
          },
        },
        {
          title: "Copy WhatsApp Link",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: `https://wa.me/${waDigits}`,
          },
        },
      ],
    },
    {
      id: "msg-direct-call",
      title: `Call ${trimmed}`,
      subtitle: `Open phone dialer (tel:${dial})`,
      accessories: ["Dialer", "↵"],
      detailMarkdown: [
        "# Instant Phone Call",
        "",
        `Opens the phone dialer prefilled with \`${dial}\`.`,
      ].join("\n"),
      actions: [
        {
          title: `Dial ${dial}`,
          shortcut: "↵",
          onAction: {
            type: "openUrl",
            url: `tel:${dial}`,
          },
        },
      ],
    },
  ];
}

function buildListView(contacts: ContactEntry[], query: string): ViewResult {
  const trimmed = query.trim();
  const items: ListItem[] = [];

  const parsedAdd = parseAddSyntax(trimmed);
  if (parsedAdd.isAdd) {
    const ready = parsedAdd.name.length > 0 && parsedAdd.kind !== null;
    items.push({
      id: "msg-add-contact",
      title: ready
        ? `Save VIP Contact: ${parsedAdd.name} (${parsedAdd.contact})`
        : "Add VIP Contact: msg add <Name> | <email or phone>",
      subtitle: ready
        ? `Detected ${parsedAdd.kind === "email" ? "Email address" : "Phone number"} — press Enter to save`
        : "Example: msg add Alex | alex@example.com  or  msg add Mom | +15551234567",
      accessories: [ready ? "Save ↵" : "Draft"],
      detailMarkdown: [
        "# Add VIP Contact",
        "",
        `- **Name:** ${parsedAdd.name || "_Enter a name before `|`_"}`,
        `- **Contact:** ${parsedAdd.contact || "_Enter an email or phone number after `|`_"}`,
        `- **Detected Type:** ${
          parsedAdd.kind
            ? parsedAdd.kind === "email"
              ? "Email (`mailto:`)"
              : "Phone (`sms:`, `wa.me`, `tel:`)"
            : "_Waiting for valid email or phone_"
        }`,
      ].join("\n"),
      actions: ready
        ? [
            {
              title: "Save VIP Contact",
              shortcut: "↵",
              onAction: {
                type: "callback",
                handlerId: `add:${JSON.stringify({
                  name: parsedAdd.name,
                  contact: parsedAdd.contact,
                })}`,
              },
            },
          ]
        : [],
    });
  } else {
    items.push(...buildDirectComposeItems(trimmed));
  }

  const tokens =
    parsedAdd.isAdd || trimmed.length === 0
      ? []
      : trimmed
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);

  const matching =
    tokens.length === 0
      ? contacts
      : contacts.filter((c) => {
          const hay = `${c.name} ${c.contact} ${c.kind}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        });

  for (const entry of matching) {
    items.push(buildContactItem(entry));
  }

  if (items.length === 0) {
    items.push({
      id: "msg-empty-guide",
      title:
        contacts.length === 0
          ? "No VIP Contacts Saved Yet"
          : `No contacts matching "${trimmed}"`,
      subtitle: "Type 'msg add Name | email/phone' or type any email/phone directly",
      accessories: ["Guide"],
      detailMarkdown: [
        "# Quick Contacts",
        "",
        "### Save a VIP Contact",
        "- `msg add Sarah | sarah@company.com`",
        "- `msg add Alex | +1 555 234 5678`",
        "",
        "### Instant Compose (No Saving Required)",
        "- Type any email (e.g. `msg hello@example.com`) to compose immediately.",
        "- Type any phone number (e.g. `msg +15551234567`) for **SMS**, **WhatsApp**, or **Call**.",
      ].join("\n"),
      actions: [],
    });
  }

  return {
    type: "list",
    placeholder: "Search VIPs, type an email/phone, or 'add Name | contact'...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const contacts = await loadContacts();
  return buildListView(contacts, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const contacts = await loadContacts();

  if (handlerId.startsWith("add:")) {
    try {
      const payload = JSON.parse(handlerId.slice(4)) as {
        name?: string;
        contact?: string;
      };
      const name = (payload.name ?? "").trim();
      const contact = (payload.contact ?? "").trim();
      const kind = detectContactKind(contact);
      if (!name || !kind) {
        host.toast("Enter a valid name and email or phone number", "failure");
        return buildListView(contacts, context.query);
      }
      const newEntry: ContactEntry = {
        id: makeId(),
        name,
        contact,
        kind,
        createdAt: new Date().toISOString(),
      };
      const updated = [newEntry, ...contacts];
      await saveContacts(updated);
      host.toast(`Saved VIP contact "${name}"`, "success");
      return buildListView(updated, "");
    } catch {
      host.toast("Could not save contact", "failure");
      return buildListView(contacts, context.query);
    }
  }

  if (handlerId.startsWith("delete:")) {
    const id = handlerId.slice(7);
    const target = contacts.find((c) => c.id === id);
    const updated = contacts.filter((c) => c.id !== id);
    await saveContacts(updated);
    host.toast(
      target ? `Removed "${target.name}"` : "Contact removed",
      "success"
    );
    return buildListView(updated, context.query);
  }

  return buildListView(contacts, context.query);
}
