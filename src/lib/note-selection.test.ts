import { describe, expect, it } from "vitest";

import type { NoteBlock } from "@/lib/notes";
import {
  deleteSelection,
  emptyHistory,
  movePointChar,
  movePointParagraph,
  movePointWord,
  orderedRange,
  recordHistory,
  redoHistory,
  replaceSelectionWithBlocks,
  replaceSelectionWithText,
  selectAllSelection,
  selectedBlockIds,
  selectionInBlock,
  serializeSelection,
  snapshotOf,
  undoHistory,
  type NoteSelection,
} from "@/lib/note-selection";

const blocks: NoteBlock[] = [
  { id: "a", kind: "bullet", text: "Alpha plan", indent: 0 },
  { id: "b", kind: "task", text: "Write report 9a - 10a", done: false, indent: 1 },
  { id: "c", kind: "numbered", text: "First step", indent: 0 },
  { id: "d", kind: "numbered", text: "Second step", indent: 0 },
  { id: "e", kind: "text", text: "Closing note", indent: 0 },
];

function sel(
  anchorId: string,
  anchorOffset: number,
  focusId: string,
  focusOffset: number,
): NoteSelection {
  return {
    anchor: { blockId: anchorId, offset: anchorOffset },
    focus: { blockId: focusId, offset: focusOffset },
  };
}

describe("orderedRange and selectionInBlock", () => {
  it("orders backward selections and detects select-all", () => {
    const range = orderedRange(blocks, sel("d", 6, "b", 6));
    expect(range.start).toEqual({ blockId: "b", offset: 6 });
    expect(range.end).toEqual({ blockId: "d", offset: 6 });
    expect(range.all).toBe(false);
    expect(orderedRange(blocks, selectAllSelection(blocks)).all).toBe(true);
  });

  it("paints suffix, whole middle, and prefix ranges", () => {
    const selection = sel("b", 6, "d", 6);
    expect(selectionInBlock(blocks, selection, "a")).toBeNull();
    expect(selectionInBlock(blocks, selection, "b")).toEqual({ start: 6, end: 21 });
    expect(selectionInBlock(blocks, selection, "c")).toEqual({ start: 0, end: 10 });
    expect(selectionInBlock(blocks, selection, "d")).toEqual({ start: 0, end: 6 });
    expect(selectionInBlock(blocks, selection, "e")).toBeNull();
  });

  it("collapsed caret paints nothing, covered empty block still paints", () => {
    const withEmpty: NoteBlock[] = [
      { id: "a", kind: "bullet", text: "Alpha", indent: 0 },
      { id: "empty", kind: "bullet", text: "", indent: 0 },
      { id: "b", kind: "task", text: "Beta", done: false, indent: 0 },
    ];
    expect(selectionInBlock(withEmpty, sel("empty", 0, "empty", 0), "empty")).toBeNull();
    expect(selectionInBlock(withEmpty, sel("a", 2, "a", 2), "a")).toBeNull();
    expect(selectionInBlock(withEmpty, selectAllSelection(withEmpty), "empty")).toEqual({
      start: 0,
      end: 0,
    });
    expect(selectionInBlock(withEmpty, sel("a", 0, "b", 0), "empty")).toEqual({
      start: 0,
      end: 0,
    });
  });

  it("single empty block caret is collapsed, never select-all", () => {
    const single: NoteBlock[] = [
      { id: "only", kind: "bullet", text: "", indent: 2 },
    ];
    const caret = sel("only", 0, "only", 0);
    expect(orderedRange(single, caret)).toMatchObject({
      collapsed: true,
      all: false,
    });
    expect(orderedRange(single, selectAllSelection(single))).toMatchObject({
      collapsed: true,
      all: false,
    });
    expect(selectionInBlock(single, caret, "only")).toBeNull();
  });

  it("selectedBlockIds excludes a block touched only at offset 0", () => {
    expect(selectedBlockIds(blocks, sel("b", 0, "d", 0))).toEqual(["b", "c"]);
    expect(selectedBlockIds(blocks, sel("b", 3, "b", 3))).toEqual(["b"]);
  });
});

describe("serializeSelection", () => {
  it("copies a single-block substring plainly", () => {
    expect(serializeSelection(blocks, sel("b", 6, "b", 12))).toBe("report");
  });

  it("keeps hierarchy and document numbering across blocks", () => {
    expect(serializeSelection(blocks, sel("b", 6, "d", 6))).toBe(
      ["  - [ ] report 9a - 10a", "1. First step", "2. Second"].join("\n"),
    );
    expect(serializeSelection(blocks, sel("c", 0, "d", 6))).toBe(
      ["1. First step", "2. Second"].join("\n"),
    );
  });

  it("serializes backward selections in document order", () => {
    expect(serializeSelection(blocks, sel("d", 6, "c", 6))).toBe(
      ["1. step", "2. Second"].join("\n"),
    );
  });
});

describe("replace and delete selection", () => {
  it("merges prefix and suffix under the first block identity", () => {
    const result = replaceSelectionWithText(blocks, sel("b", 6, "d", 6), "X");
    expect(result.blocks.map((b) => b.id)).toEqual(["a", "b", "e"]);
    expect(result.blocks[1]).toMatchObject({
      kind: "task",
      done: false,
      indent: 1,
      text: "Write X step",
    });
    expect(result.caret).toEqual({ blockId: "b", offset: 7 });
  });

  it("delete everything leaves one blank task", () => {
    const result = deleteSelection(blocks, selectAllSelection(blocks));
    expect(result.blocks).toHaveLength(1);
    expect(result.blocks[0]).toMatchObject({ kind: "task", text: "", done: false });
    expect(result.caret.offset).toBe(0);
  });

  it("paste parsed blocks rides prefix and suffix", () => {
    const parsed: NoteBlock[] = [
      { id: "p1", kind: "bullet", text: "Pasted one", indent: 0 },
      { id: "p2", kind: "task", text: "Pasted two", done: true, indent: 1 },
    ];
    const result = replaceSelectionWithBlocks(blocks, sel("b", 6, "d", 6), parsed);
    expect(result.blocks.map((b) => [b.id, b.kind, b.text])).toEqual([
      ["a", "bullet", "Alpha plan"],
      ["b", "task", "Write Pasted one"],
      ["p2", "task", "Pasted two step"],
      ["e", "text", "Closing note"],
    ]);
    expect(result.caret).toEqual({ blockId: "p2", offset: 10 });
  });

  it("collapsed single-empty delete and paste keep the current block", () => {
    const single: NoteBlock[] = [
      { id: "only", kind: "task", text: "", done: false, indent: 1 },
    ];
    const caret = sel("only", 0, "only", 0);

    const deleted = deleteSelection(single, caret);
    expect(deleted.blocks).toEqual(single);
    expect(deleted.caret).toEqual({ blockId: "only", offset: 0 });

    const typed = replaceSelectionWithText(single, caret, "Hello");
    expect(typed.blocks).toEqual([{ ...single[0], text: "Hello" }]);

    const parsed: NoteBlock[] = [
      { id: "p1", kind: "bullet", text: "Pasted one", indent: 0 },
      { id: "p2", kind: "numbered", text: "Pasted two", indent: 0 },
    ];
    const pasted = replaceSelectionWithBlocks(single, caret, parsed);
    expect(pasted.blocks.map((b) => [b.id, b.kind, b.text, b.indent])).toEqual([
      ["only", "task", "Pasted one", 1],
      ["p2", "numbered", "Pasted two", 0],
    ]);
  });

  it("select-all paste keeps parsed kinds exactly", () => {
    const parsed: NoteBlock[] = [{ id: "p1", kind: "bullet", text: "Only", indent: 2 }];
    const result = replaceSelectionWithBlocks(blocks, selectAllSelection(blocks), parsed);
    expect(result.blocks).toEqual(parsed);
    expect(result.caret).toEqual({ blockId: "p1", offset: 4 });
  });
});

describe("point movement", () => {
  it("character movement crosses boundaries and graphemes", () => {
    expect(movePointChar(blocks, { blockId: "b", offset: 21 }, 1)).toEqual({
      blockId: "c",
      offset: 0,
    });
    expect(movePointChar(blocks, { blockId: "c", offset: 0 }, -1)).toEqual({
      blockId: "b",
      offset: 21,
    });
    const emoji: NoteBlock[] = [{ id: "x", kind: "text", text: "a👩‍💻b" }];
    expect(movePointChar(emoji, { blockId: "x", offset: 1 }, 1).offset).toBe(6);
    expect(movePointChar(emoji, { blockId: "x", offset: 6 }, -1).offset).toBe(1);
  });

  it("word movement crosses boundaries", () => {
    expect(movePointWord(blocks, { blockId: "b", offset: 0 }, 1)).toEqual({
      blockId: "b",
      offset: 5,
    });
    expect(movePointWord(blocks, { blockId: "b", offset: 21 }, 1)).toEqual({
      blockId: "c",
      offset: 5,
    });
    expect(movePointWord(blocks, { blockId: "c", offset: 0 }, -1)).toEqual({
      blockId: "b",
      offset: 18,
    });
  });

  it("paragraph movement uses blocks and newlines", () => {
    const multi: NoteBlock[] = [
      { id: "a", kind: "text", text: "one\ntwo" },
      { id: "b", kind: "text", text: "three" },
    ];
    expect(movePointParagraph(multi, { blockId: "a", offset: 5 }, -1)).toEqual({
      blockId: "a",
      offset: 4,
    });
    expect(movePointParagraph(multi, { blockId: "a", offset: 4 }, -1)).toEqual({
      blockId: "a",
      offset: 0,
    });
    expect(movePointParagraph(multi, { blockId: "a", offset: 1 }, 1)).toEqual({
      blockId: "a",
      offset: 3,
    });
    expect(movePointParagraph(multi, { blockId: "a", offset: 3 }, 1)).toEqual({
      blockId: "a",
      offset: 7,
    });
    expect(movePointParagraph(multi, { blockId: "a", offset: 7 }, 1)).toEqual({
      blockId: "b",
      offset: 5,
    });
  });
});

describe("document history", () => {
  it("undo and redo restore blocks and selection", () => {
    const before = snapshotOf(blocks, sel("b", 6, "d", 6));
    const afterBlocks = deleteSelection(blocks, sel("b", 6, "d", 6)).blocks;
    const after = snapshotOf(afterBlocks, sel("b", 6, "b", 6));
    let history = recordHistory(emptyHistory(), before, null, 1000);
    const undone = undoHistory(history, after);
    expect(undone?.snapshot.blocks.map((b) => b.id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(undone?.snapshot.selection).toEqual(sel("b", 6, "d", 6));
    history = undone!.history;
    const redone = redoHistory(history, undone!.snapshot);
    expect(redone?.snapshot.blocks.map((b) => b.id)).toEqual(["a", "b", "e"]);
  });

  it("coalesces typing bursts and invalidates redo on new edits", () => {
    const first = snapshotOf(blocks, null);
    let history = recordHistory(emptyHistory(), first, "type:b", 1000);
    history = recordHistory(history, snapshotOf(blocks, null), "type:b", 1500);
    expect(history.past).toHaveLength(1);
    history = recordHistory(history, snapshotOf(blocks, null), "type:b", 3000);
    expect(history.past).toHaveLength(2);
    const undone = undoHistory(history, snapshotOf(blocks, null))!;
    expect(undone.history.future).toHaveLength(1);
    const edited = recordHistory(undone.history, undone.snapshot, null, 4000);
    expect(edited.future).toEqual([]);
  });
});
