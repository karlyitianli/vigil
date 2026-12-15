// Tasks list model for the Tasks card. Local-only in v1 (Karl, Dec 15):
// the web demo persists to localStorage, the extension can swap the same
// read/write pair for chrome.storage.local later without touching the UI.

export interface Task {
  id: string;
  text: string;
  done: boolean;
}

export const TASKS_STORAGE_KEY = "vigil.tasks.v1";

/** Sample content from the concept frame so the demo opens looking like the
    design; only used when nothing is stored yet. */
export function seedTasks(): Task[] {
  return [
    t("Order food"),
    t("Respond to Robin re: Dec 26 or 27th"),
    t("Apply to Van UX Strategist role"),
    t("Research and create a skill.md for frontend design and Figma"),
    { ...t("Research and create a skill.md for frontend design and Figma"), done: true },
  ];
}

function t(text: string): Task {
  return { id: newId(), text, done: false };
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `t-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export function toggleTask(tasks: Task[], id: string): Task[] {
  return tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
}

export function setText(tasks: Task[], id: string, text: string): Task[] {
  return tasks.map((task) => (task.id === id ? { ...task, text } : task));
}

/** Apple-Notes Enter: a new empty checkbox line opens right after this one. */
export function insertAfter(tasks: Task[], id: string, task: Task): Task[] {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return [...tasks, task];
  return [...tasks.slice(0, index + 1), task, ...tasks.slice(index + 1)];
}

/** Backspace on a completely empty line removes it. The list never empties
    past a single line: an empty list would leave nothing to type into. */
export function removeTask(tasks: Task[], id: string): Task[] {
  if (tasks.length <= 1) return tasks;
  return tasks.filter((t) => t.id !== id);
}

export function loadTasks(): Task[] | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed
      .filter(
        (t): t is Task =>
          !!t &&
          typeof t === "object" &&
          typeof (t as Task).id === "string" &&
          typeof (t as Task).text === "string" &&
          typeof (t as Task).done === "boolean",
      )
      .map((t) => ({ id: t.id, text: t.text, done: t.done }));
  } catch {
    return null;
  }
}

export function saveTasks(tasks: Task[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Storage full or blocked; the in-memory list keeps working.
  }
}
