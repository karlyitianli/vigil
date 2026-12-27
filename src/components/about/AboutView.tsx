/**
 * About page in the main shell. Copy reflects the current alpha:
 * time reports, Notes, blocking with intentional passes, and
 * local-first storage (Karl, Dec 24, 2026).
 */
export default function AboutView() {
  return (
    <div className="mx-auto flex w-full max-w-[1024px] flex-col gap-8 px-5 pb-16 pt-14 md:px-14 lg:px-5">
      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-4">
        <h1 className="text-[28px] font-medium leading-9 text-ink-strong">
          About
        </h1>
        <p className="text-[16px] leading-6 text-ink-muted">
          Vigil keeps watch over your screen time, so your time stays yours.
          It combines website time reports, daily Notes, and site blocking in
          the browser new-tab page.
        </p>
      </div>

      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-7 text-[16px] leading-6 text-ink-muted">
        <section className="flex flex-col gap-2">
          <h2 className="text-[18px] font-medium leading-6 text-ink-strong">
            Time and Notes
          </h2>
          <p>
            The extension tracks active browsing time by domain and turns it
            into Today, Week, Month, Quarter, and Year reports. Notes keeps a
            page for each day, and inline times in tasks build the day
            calendar.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-[18px] font-medium leading-6 text-ink-strong">
            Blocking with intent
          </h2>
          <p>
            Mark a site Blocked in Top sites and Vigil redirects visits to an
            under-watch page. Continue anyway asks for a task and a duration,
            adds the task to today&apos;s Notes, and opens the site for that
            pass. A pass pill can show the task and countdown on the site.
            Ending early shortens the Notes task to the actual end time and
            marks it done. When time expires, that tab returns to the block
            page and the planned task range stays.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-[18px] font-medium leading-6 text-ink-strong">
            Private by default
          </h2>
          <p>
            Vigil is for your own browsing, not monitoring other people.
            Tracker data, Notes, blocked sites, attempts, and passes stay in
            your browser profile. There is no Vigil account or backend. The
            public web demo uses sample data, has no analytics, and its
            Notes do not sync with the extension.
          </p>
        </section>

        <p className="text-[15px] leading-6 text-ink-faint">
          Vigil is currently an alpha and is not in the Chrome Web Store yet.{" "}
          <a
            className="font-medium text-[var(--accent-strong)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            href="https://github.com/karlyitianli/vigil"
            target="_blank"
            rel="noreferrer"
          >
            View the source and install instructions on GitHub
          </a>
          .
        </p>
      </div>
    </div>
  );
}
