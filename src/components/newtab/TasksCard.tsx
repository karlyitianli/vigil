import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import {
  insertAfter,
  loadTasks,
  newId,
  removeTask,
  saveTasks,
  seedTasks,
  setText,
  toggleTask,
  type Task,
} from "@/lib/tasks";

const COLUMN_HEADER =
  "text-[16px] font-semibold leading-[24px] text-foreground";

/** The Tasks page of the carousel (Karl's Dec 15 concept): one card at the
    timer's exact height, two flat ongoing columns, Apple-Notes editing.
    Enter opens a new checkbox line; backspacing an empty line removes it;
    clicking text edits inline; checking moves the task into Done. */
export default function TasksCard() {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks() ?? seedTasks());
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  // A just-inserted (or re-focused after delete) row receives the caret at
  // the end of its text.
  const rowsRef = useRef(new Map<string, HTMLTextAreaElement>());
  useEffect(() => {
    if (!focusId) return;
    const el = rowsRef.current.get(focusId);
    if (el) {
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }
    setFocusId(null);
  }, [focusId, tasks]);

  const notStarted = tasks.filter((task) => !task.done);
  const done = tasks.filter((task) => task.done);

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>,
    task: Task,
  ) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const fresh: Task = { id: newId(), text: "", done: false };
      setTasks((current) => insertAfter(current, task.id, fresh));
      setFocusId(fresh.id);
      return;
    }
    if (event.key === "Backspace" && task.text === "") {
      event.preventDefault();
      setTasks((current) => {
        const index = current.findIndex((t) => t.id === task.id);
        const next = removeTask(current, task.id);
        if (next !== current) {
          const neighbour = current[Math.max(0, index - 1)];
          if (neighbour && neighbour.id !== task.id) setFocusId(neighbour.id);
        }
        return next;
      });
    }
  };

  return (
    <Card className="rounded-lg border-border bg-card py-6 shadow-none">
      <CardContent className="flex h-[88px] flex-col gap-2 md:h-[117px]">
        <div className="grid grid-cols-2 gap-8">
          <span className={COLUMN_HEADER}>Not started</span>
          <span className={COLUMN_HEADER}>Done</span>
        </div>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-2 items-start gap-8">
            <ul className="flex flex-col gap-1">
              {notStarted.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  registerRef={(el) => {
                    if (el) rowsRef.current.set(task.id, el);
                    else rowsRef.current.delete(task.id);
                  }}
                  onToggle={() => setTasks((current) => toggleTask(current, task.id))}
                  onChangeText={(text) =>
                    setTasks((current) => setText(current, task.id, text))
                  }
                  onKeyDown={(event) => handleKeyDown(event, task)}
                />
              ))}
            </ul>
            <ul className="flex flex-col gap-1">
              {done.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  registerRef={(el) => {
                    if (el) rowsRef.current.set(task.id, el);
                    else rowsRef.current.delete(task.id);
                  }}
                  onToggle={() => setTasks((current) => toggleTask(current, task.id))}
                  onChangeText={(text) =>
                    setTasks((current) => setText(current, task.id, text))
                  }
                  onKeyDown={(event) => handleKeyDown(event, task)}
                />
              ))}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface TaskRowProps {
  task: Task;
  registerRef: (el: HTMLTextAreaElement | null) => void;
  onToggle: () => void;
  onChangeText: (text: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}

function TaskRow({
  task,
  registerRef,
  onToggle,
  onChangeText,
  onKeyDown,
}: TaskRowProps) {
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  // Grow with the text so a wrapped task looks like one Notes line.
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [task.text]);

  return (
    <li className="flex items-start gap-3">
      <button
        type="button"
        aria-label={task.done ? "Mark as not started" : "Mark as done"}
        aria-pressed={task.done}
        onClick={onToggle}
        className={`mt-[3px] flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
          task.done
            ? "border-transparent bg-ring text-primary-foreground"
            : "border-muted-foreground/60 hover:border-muted-foreground"
        }`}
      >
        {task.done ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
      </button>
      <textarea
        ref={(el) => {
          areaRef.current = el;
          registerRef(el);
        }}
        value={task.text}
        rows={1}
        spellCheck={false}
        placeholder="Add a task"
        onChange={(event) => onChangeText(event.target.value)}
        onKeyDown={onKeyDown}
        className="no-scrollbar w-full resize-none bg-transparent text-[15px] leading-[24px] text-foreground outline-none placeholder:text-muted-foreground"
      />
    </li>
  );
}
