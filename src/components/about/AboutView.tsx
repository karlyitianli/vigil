/** Simple About placeholder in the same shell, per Karl's Dec 22 call. */
export default function AboutView() {
  return (
    <div className="mx-auto flex w-full max-w-[1024px] flex-col gap-6 px-5 pb-16 pt-14 md:px-14 lg:px-5">
      <h1 className="text-[28px] font-medium leading-9 text-ink-strong">About Vigil</h1>
      <div className="flex max-w-[640px] flex-col gap-4 text-[16px] leading-6 text-ink-muted">
        <p>
          Vigil keeps watch over your screen time, so your time stays yours. It
          tracks time spent across websites and turns it into daily, weekly,
          monthly, quarterly, and annual reports.
        </p>
        <p>
          The goal is awareness and digital wellness: helping people develop
          intentional screen time. No monitoring of other people, no blocking,
          local-first.
        </p>
        <p className="text-ink-faint">More here soon.</p>
      </div>
    </div>
  );
}
