import { useEffect, useRef, useState } from "react";
import { Check } from "@phosphor-icons/react";

import Candle from "@/components/newtab/Candle";
import { normalizeDomain } from "@/lib/blocked";
import { requestPassPillHostAccess } from "@/lib/extension";
import {
  appendIntentTask,
  clearPass,
  createPass,
  removeIntentTask,
  savePass,
} from "@/lib/intent";

const DURATIONS = [5, 10, 15, 30, 45, 60] as const;

/**
 * Choose intent, simple block flow step 3 (Figma v2 frames 05 and
 * 05b toast, Karl comments Dec 23, 2026; variant C header and
 * button copy Karl Dec 24, 2026). Reached from the block page
 * Continue anyway at #intent?domain=mail.google.com. Continue adds
 * the task to today's Notes with an inline time range, stores a
 * pass record for the pass pill and expiry redirect, shows the
 * toast with Undo, then redirects to the site.
 */
export default function IntentView({
  domain: rawDomain,
  theme,
  onToggleTheme,
}: {
  domain: string;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}) {
  const normalizedDomain = normalizeDomain(rawDomain);
  const domain = normalizedDomain || "this site";
  const [task, setTask] = useState("");
  const [duration, setDuration] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState<{
    day: string;
    blockId: string;
  } | null>(null);
  const redirectTimer = useRef<number | null>(null);
  const toggleLabel =
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  const canContinue =
    Boolean(normalizedDomain) && task.trim().length > 0 && duration !== null && !submitted;

  useEffect(
    () => () => {
      if (redirectTimer.current !== null) window.clearTimeout(redirectTimer.current);
    },
    [],
  );

  const submit = async () => {
    if (!canContinue || duration === null) return;
    // Pass pill host access, this domain only, inside the Continue
    // click gesture. Declining still opens the site, no pill.
    // Blocking itself never prompts.
    await requestPassPillHostAccess(normalizedDomain);
    const now = new Date();
    const { day, block } = appendIntentTask(task, now, duration);
    savePass(
      createPass(normalizedDomain, task, now, duration, {
        day,
        blockId: block.id,
      }),
    );
    setSubmitted({ day, blockId: block.id });
    redirectTimer.current = window.setTimeout(() => {
      window.location.href = `https://${normalizedDomain}`;
    }, 2000);
  };

  const undo = () => {
    if (!submitted) return;
    if (redirectTimer.current !== null) window.clearTimeout(redirectTimer.current);
    redirectTimer.current = null;
    removeIntentTask(submitted.day, submitted.blockId);
    clearPass(normalizedDomain);
    setSubmitted(null);
  };

  return (
    <div className="blocked-fade flex min-h-screen flex-col items-center justify-center bg-background px-5 py-16 text-foreground">
      <button
        type="button"
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={onToggleTheme}
        className="relative flex h-[120px] w-[80px] cursor-pointer items-end justify-center overflow-visible rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="absolute bottom-0 left-1/2 w-[52px] origin-bottom -translate-x-1/2 scale-[1.5]">
          <Candle radius={270} />
        </span>
      </button>

      <h1
        title={`Choose an intent for ${domain}`}
        className="mt-10 line-clamp-2 max-w-[600px] text-center text-[32px] font-semibold leading-10 text-ink-strong [overflow-wrap:anywhere]"
      >
        Choose an intent for {domain}
      </h1>
      <p className="mt-3 max-w-[600px] text-center text-[15px] leading-6 text-ink-muted">
        To continue, type out a task and select a duration.
        <br />
        The task will be added to your Notes for today.
      </p>

      <form
        className="mt-10 flex w-full max-w-[600px] flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label
          htmlFor="intent-task"
          className="text-[14px] font-medium leading-5 text-ink-muted"
        >
          What will you do?
        </label>
        <input
          id="intent-task"
          type="text"
          autoFocus
          value={task}
          onChange={(event) => setTask(event.target.value)}
          className="mt-3 h-[52px] w-full rounded-lg border border-border bg-background px-4 text-[15px] leading-6 text-foreground outline-none placeholder:text-ink-fainter focus-visible:ring-2 focus-visible:ring-ring"
        />

        <span
          id="intent-duration-label"
          className="mt-8 text-[14px] font-medium leading-5 text-ink-muted"
        >
          How long will it take?
        </span>
        <div
          role="group"
          aria-labelledby="intent-duration-label"
          className="mt-3 flex flex-wrap gap-2"
        >
          {DURATIONS.map((minutes) => {
            const selected = duration === minutes;
            return (
              <button
                key={minutes}
                type="button"
                aria-pressed={selected}
                onClick={() => setDuration(minutes)}
                className={`h-9 cursor-pointer rounded-full border px-[21px] text-[14px] font-medium leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selected
                    ? "border-transparent bg-[var(--donate)] text-white"
                    : "border-border bg-transparent text-foreground hover:bg-[var(--pill-hover)]"
                }`}
              >
                {minutes}m
              </button>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={!canContinue}
          className="mt-8 h-11 w-full rounded-md bg-[var(--donate)] text-[15px] font-medium leading-5 text-white transition-colors hover:bg-[var(--donate-hover)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {duration === null
            ? "Continue"
            : `Continue for ${duration} minutes`}
        </button>
        <button
          type="button"
          onClick={() => {
            window.location.hash = `blocked?domain=${encodeURIComponent(rawDomain)}`;
          }}
          className="mt-4 h-11 w-full cursor-pointer rounded-md border border-border bg-transparent text-[15px] font-medium leading-5 text-foreground transition-colors hover:bg-[var(--pill-hover)]"
        >
          Go back
        </button>
      </form>

      {submitted && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-6 rounded-lg border border-border bg-popover px-4 py-3 text-[14px] leading-5 text-popover-foreground shadow-lg"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Check size={16} aria-hidden="true" className="shrink-0" />
            <span className="truncate">
              Task added to Notes. Opening {domain}
            </span>
          </span>
          <button
            type="button"
            onClick={undo}
            className="shrink-0 cursor-pointer font-medium text-[var(--accent-strong)] hover:underline"
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
