// Loads the synthetic fixtures into typed constants.
//
// The prototype's "today" is the last day in the dataset (Nov 30, 2026),
// so every report has complete, stable data to show. When real tracking
// arrives, this module is the seam: it gets replaced by reads from the
// extension's storage, behind the same Session shape.

import type { Intention, Session } from "../lib/aggregate";
import domainsJson from "./domains.json";
import intentionsJson from "./intentions.json";
import s202512 from "./sessions-2025-12.json";
import s202601 from "./sessions-2026-01.json";
import s202602 from "./sessions-2026-02.json";
import s202603 from "./sessions-2026-03.json";
import s202604 from "./sessions-2026-04.json";
import s202605 from "./sessions-2026-05.json";
import s202606 from "./sessions-2026-06.json";
import s202607 from "./sessions-2026-07.json";
import s202608 from "./sessions-2026-08.json";
import s202609 from "./sessions-2026-09.json";
import s202610 from "./sessions-2026-10.json";
import s202611 from "./sessions-2026-11.json";

export const SESSIONS: Session[] = [
  ...s202512,
  ...s202601,
  ...s202602,
  ...s202603,
  ...s202604,
  ...s202605,
  ...s202606,
  ...s202607,
  ...s202608,
  ...s202609,
  ...s202610,
  ...s202611,
] as Session[];

export const DOMAINS: { domain: string; category: string }[] = domainsJson;

export const INTENTIONS: Intention[] = intentionsJson as unknown as Intention[];

export const DATA_START = "2025-12-01";
export const DATA_END = "2026-11-30";

/** The prototype's "today": the last day in the dataset. */
export const TODAY = DATA_END;
