# Vigil

Keeping watch over your screen time, so your time stays yours.

Vigil tracks time spent across websites and turns it into daily, weekly,
monthly, quarterly, and annual reports. The goal is awareness and digital
wellness: helping people develop intentional screen time. No monitoring of
other people, no blocking in v1, local-first.

**This repo currently holds a front-end-only prototype.** It runs on
synthetic, fictional data so the reports and visualizations can be designed
and judged before any tracking code exists. There is no capture, no backend,
and no account system here.

## Prototype plan

1. Scaffold: Vite + React + TypeScript shell with the six report views as
   tabs, deployed to GitHub Pages. UI is Tailwind CSS v4 + shadcn/ui.
2. Synthetic dataset (this state): one fictional persona, 12 months of
   session-level browsing, generated with a fixed seed. See
   `src/data/README.md` for the dataset and the story baked into it.
3. Aggregation library: sessions to rollups, period math, intention grading.
4. Dashboard, Daily, and Weekly reports.
5. Monthly, Quarterly, and Annual reports.
6. Site detail, polish, dark mode pass.
7. Review: keep or kill each view, tone-check the narrative summaries.

Full plan: "Vigil: Front-End Prototype Plan" (Google Doc, Karl's Drive).
Product definition: "Technical PRD: Intentional Screen Time Tracker"
(Google Doc, Karl's Drive).

## Develop

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
```

Deploys to GitHub Pages via the workflow in `.github/workflows/deploy.yml`
and is served at karls.design/vigil/.
