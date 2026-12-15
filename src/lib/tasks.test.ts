import { describe, expect, it } from "vitest";

import {
  insertAfter,
  removeTask,
  setText,
  seedTasks,
  toggleTask,
  type Task,
} from "./tasks";

const t = (id: string, text = id, done = false): Task => ({ id, text, done });

describe("tasks", () => {
  it("seed opens with sample content from the concept frame", () => {
    const seeded = seedTasks();
    expect(seeded).toHaveLength(5);
    expect(seeded.filter((t) => !t.done)).toHaveLength(4);
    expect(seeded.filter((t) => t.done)).toHaveLength(1);
  });

  it("toggle flips one task only", () => {
    const tasks = [t("a"), t("b", "b", true)];
    expect(toggleTask(tasks, "a")).toEqual([t("a", "a", true), t("b", "b", true)]);
    expect(toggleTask(tasks, "missing")).toEqual(tasks);
  });

  it("insertAfter puts the new line right after the anchor", () => {
    const tasks = [t("a"), t("b")];
    const next = insertAfter(tasks, "a", t("n"));
    expect(next.map((t) => t.id)).toEqual(["a", "n", "b"]);
    expect(insertAfter(tasks, "missing", t("n")).map((t) => t.id)).toEqual([
      "a",
      "b",
      "n",
    ]);
  });

  it("removeTask deletes an empty line but keeps the last one", () => {
    const tasks = [t("a"), t("b")];
    expect(removeTask(tasks, "a").map((t) => t.id)).toEqual(["b"]);
    expect(removeTask([t("only")], "only")).toEqual([t("only")]);
  });

  it("setText edits one task", () => {
    expect(setText([t("a")], "a", "new")).toEqual([t("a", "new")]);
  });
});
