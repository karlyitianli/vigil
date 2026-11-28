import { useState } from "react";

const VIEWS = [
  {
    id: "dashboard",
    label: "Today",
    title: "Dashboard",
    blurb:
      "Today so far: total time, top sites, category mix, and intention pace. Sample data arrives in Step 2 of the prototype plan.",
  },
  {
    id: "day",
    label: "Day",
    title: "Daily report",
    blurb:
      "One completed day in review: the session timeline across waking hours, total vs a typical day, top sites, and bookends.",
  },
  {
    id: "week",
    label: "Week",
    title: "Weekly report",
    blurb:
      "The week in review: daily bars, top movers vs last week, and intention pace, on track or not.",
  },
  {
    id: "month",
    label: "Month",
    title: "Monthly report",
    blurb:
      "The month in review: totals, top movers, category mix change, the intention scorecard, and the narrative summary.",
  },
  {
    id: "quarter",
    label: "Quarter",
    title: "Quarterly report",
    blurb:
      "The quarter in review: monthly trend, category drift, the rhythm heatmap, and intention results.",
  },
  {
    id: "year",
    label: "Year",
    title: "Annual report",
    blurb:
      "The year in review: totals in hours and days, the monthly area chart, top sites of the year, and highlight cards.",
  },
] as const;

type ViewId = (typeof VIEWS)[number]["id"];

export default function App() {
  const [view, setView] = useState<ViewId>("dashboard");
  const active = VIEWS.find((v) => v.id === view) ?? VIEWS[0];

  return (
    <div className="app">
      <header className="app-header">
        <h1>Vigil</h1>
        <span className="sample-badge">Prototype · sample data</span>
      </header>
      <p className="tagline">Keeping watch over your screen time, so your time stays yours.</p>

      <nav className="tabs" aria-label="Report period">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            className={v.id === view ? "tab active" : "tab"}
            onClick={() => setView(v.id)}
            aria-pressed={v.id === view}
          >
            {v.label}
          </button>
        ))}
      </nav>

      <main className="panel">
        <h2>{active.title}</h2>
        <p>{active.blurb}</p>
      </main>
    </div>
  );
}
