import { useEffect, useState } from "react";

// Category colors: one stable hue per category, mid-toned so they read on
// both the light and dark backgrounds. Donut, timeline, and legends all
// use this map so a category is the same color everywhere.
export const CATEGORY_COLORS: Record<string, string> = {
  Work: "#5b7fa6",
  Communication: "#6a9e7e",
  Social: "#c19a00",
  Video: "#b0654a",
  News: "#7e6ba8",
  Reading: "#4f9da6",
  Shopping: "#c2708a",
  Reference: "#8a8f6a",
  Other: "#9a938a",
};

export interface ChartTheme {
  bar: string;
  barMuted: string;
  axis: string;
  grid: string;
}

function readTheme(): ChartTheme {
  const style = getComputedStyle(document.documentElement);
  return {
    bar: style.getPropertyValue("--chart-1").trim() || "#b58900",
    barMuted: style.getPropertyValue("--muted-foreground").trim() || "#6f6a61",
    axis: style.getPropertyValue("--muted-foreground").trim() || "#6f6a61",
    grid: style.getPropertyValue("--border").trim() || "rgba(18,18,18,0.1)",
  };
}

/** Chart colors from the shadcn CSS variables, refreshed when the theme flips. */
export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState<ChartTheme>(readTheme);
  useEffect(() => {
    const update = () => setTheme(readTheme());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);
  return theme;
}
