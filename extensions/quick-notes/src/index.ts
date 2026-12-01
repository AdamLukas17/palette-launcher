import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface NoteEntry {
  id: string;
  text: string;
  createdAt: string;
}

const STORAGE_KEY = "quick_notes_v1";

async function loadNotes(): Promise<NoteEntry[]> {
  const raw = await host.storage.get(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is NoteEntry =>
        typeof n === "object" &&
        n !== null &&
        typeof n.id === "string" &&
        typeof n.text === "string" &&
        typeof n.createdAt === "string"
    );
  } catch {
    return [];
  }
}

async function saveNotes(notes: NoteEntry[]): Promise<void> {
  await host.storage.set(STORAGE_KEY, JSON.stringify(notes));
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const mins = String(date.getMinutes()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day} ${hours}:${mins}`;
}

function makeNoteId(): string {
  return `n_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000).toString(36)}`;
}

function firstLine(text: string): string {
  const line = text.split("\n")[0]?.trim() || text.trim();
  return line.length > 68 ? `${line.slice(0, 68)}…` : line;
}

function buildNoteMarkdown(note: NoteEntry, index: number, total: number): string {
  const words = note.text.trim().split(/\s+/).filter(Boolean).length;
  return [
    `# Note #${total - index}`,
    "",
    `> Captured on **${formatTimestamp(note.createdAt)}** · ${words} ${
      words === 1 ? "word" : "words"
    }`,
    "",
    "---",
    "",
    note.text,
  ].join("\n");
}

function buildListView(notes: NoteEntry[], query: string): ViewResult {
  const trimmed = query.trim();
  const items: ListItem[] = [];

  if (trimmed.length > 0) {
    items.push({
      id: "action-add-note",
      title: `Save Note: "${firstLine(trimmed)}"`,
      subtitle: "Press Enter to append this timestamped note to your scratchpad",
      accessories: ["New Note", "↵"],
      detailMarkdown: [
        "# New Quick Note",
        "",
        "Press **Enter** to save this note locally:",
        "",
        "---",
        "",
        trimmed,
      ].join("\n"),
      actions: [
        {
          title: "Save Note",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: `add:${trimmed}`,
          },
        },
        {
          title: "Copy Draft Text",
          shortcut: "Ctrl+C",
          onAction: {
            type: "copy",
            text: trimmed,
          },
        },
      ],
    });
  } else {
    items.push({
      id: "action-paste-clipboard",
      title: "Save Clipboard as Note",
      subtitle: "Capture current clipboard text into Quick Notes",
      accessories: ["Clipboard"],
      detailMarkdown: [
        "# Quick Notes Scratchpad",
        "",
        `- **Saved Notes:** ${notes.length}`,
        "- Type anything after `note ` to create a new timestamped note or filter existing ones.",
        "- Press **Ctrl+K** on any note to copy or delete it.",
      ].join("\n"),
      actions: [
        {
          title: "Save Clipboard as Note",
          shortcut: "↵",
          onAction: {
            type: "callback",
            handlerId: "paste_clipboard",
          },
        },
      ],
    });
  }

  const lowerQuery = trimmed.toLowerCase();
  const matching =
    lowerQuery.length === 0
      ? notes
      : notes.filter((n) => n.text.toLowerCase().includes(lowerQuery));

  matching.forEach((note, idx) => {
    const formattedTime = formatTimestamp(note.createdAt);
    items.push({
      id: note.id,
      title: firstLine(note.text),
      subtitle: formattedTime,
      accessories: [`${note.text.length} chars`],
      detailMarkdown: buildNoteMarkdown(note, idx, matching.length),
      actions: [
        {
          title: "Copy Note",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: note.text,
          },
        },
        {
          title: "Copy as Markdown",
          shortcut: "Ctrl+M",
          onAction: {
            type: "copy",
            text: `- **${formattedTime}**: ${note.text}`,
          },
        },
        {
          title: "Delete Note",
          shortcut: "Ctrl+D",
          onAction: {
            type: "callback",
            handlerId: `delete:${note.id}`,
          },
        },
      ],
    });
  });

  if (notes.length > 0 && trimmed.length === 0) {
    items.push({
      id: "action-copy-all",
      title: `Export All Notes (${notes.length})`,
      subtitle: "Copy all saved notes as a Markdown list",
      accessories: ["Markdown"],
      detailMarkdown: notes
        .map((n) => `- **${formatTimestamp(n.createdAt)}** — ${n.text}`)
        .join("\n"),
      actions: [
        {
          title: "Copy All Notes as Markdown",
          shortcut: "↵",
          onAction: {
            type: "copy",
            text: notes
              .map((n) => `- **${formatTimestamp(n.createdAt)}** — ${n.text}`)
              .join("\n"),
          },
        },
        {
          title: "Clear All Notes",
          shortcut: "Ctrl+Shift+D",
          onAction: {
            type: "callback",
            handlerId: "clear_all",
          },
        },
      ],
    });
  }

  return {
    type: "list",
    placeholder: "Type a note to save or search saved notes...",
    items,
  };
}

export async function search(context: PluginContext): Promise<ViewResult> {
  const notes = await loadNotes();
  return buildListView(notes, context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  const notes = await loadNotes();

  if (handlerId.startsWith("add:")) {
    const content = handlerId.slice(4).trim();
    if (!content) {
      host.toast("Cannot save an empty note", "failure");
      return buildListView(notes, context.query);
    }
    const newNote: NoteEntry = {
      id: makeNoteId(),
      text: content,
      createdAt: new Date().toISOString(),
    };
    const updated = [newNote, ...notes];
    await saveNotes(updated);
    host.toast("Note saved", "success");
    return buildListView(updated, "");
  }

  if (handlerId === "paste_clipboard") {
    const clip = (await host.clipboard.readText()).trim();
    if (!clip) {
      host.toast("Clipboard is empty", "failure");
      return buildListView(notes, context.query);
    }
    const newNote: NoteEntry = {
      id: makeNoteId(),
      text: clip,
      createdAt: new Date().toISOString(),
    };
    const updated = [newNote, ...notes];
    await saveNotes(updated);
    host.toast("Saved clipboard to Quick Notes", "success");
    return buildListView(updated, "");
  }

  if (handlerId.startsWith("delete:")) {
    const targetId = handlerId.slice(7);
    const updated = notes.filter((n) => n.id !== targetId);
    await saveNotes(updated);
    host.toast("Note deleted", "success");
    return buildListView(updated, context.query);
  }

  if (handlerId === "clear_all") {
    await saveNotes([]);
    host.toast("Cleared all notes", "success");
    return buildListView([], "");
  }

  return buildListView(notes, context.query);
}
