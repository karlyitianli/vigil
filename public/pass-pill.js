// Vigil pass pill, injected into a pass site by the service worker
// after navigation (chrome.scripting, host access granted at Choose
// intent Continue for that domain only). Shadow DOM keeps the pill
// styles isolated from the host page. Reads the live pass from
// chrome.storage.local, counts down mm:ss, End clears the pass via
// the worker, queues the Notes task shortening, and returns the
// tab to the block page. At expiry, with
// no 30 second warning (Karl, Dec 24, 2026, the intent button copy
// sets the expectation), the pill tells the worker, which checks
// storage for a renewed pass before redirecting this tab to the
// normal block page. Denied host access means no pill and no
// expiry redirect; the next navigation blocks instead.
(() => {
  const PASS_KEY = "vigil.pass.v1";
  const HOST_ID = "vigil-pass-pill-host";

  function normalizeDomain(value) {
    return String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
      .split(/[/?#]/)[0]
      .replace(/:\d+$/, "")
      .replace(/\.$/, "");
  }

  function covers(entry, host) {
    return host === entry || host.endsWith(`.${entry}`);
  }

  function livePassForHost(value, host, now) {
    let parsed = value;
    if (typeof value === "string") {
      try {
        parsed = JSON.parse(value);
      } catch {
        return null;
      }
    }
    if (!parsed || typeof parsed !== "object") return null;
    const records = Array.isArray(parsed)
      ? []
      : parsed.domain
        ? [parsed]
        : Object.values(parsed);
    for (const raw of records) {
      if (!raw || typeof raw !== "object") continue;
      const domain = normalizeDomain(raw.domain);
      if (!domain || typeof raw.task !== "string") continue;
      if (!covers(domain, host)) continue;
      const start = Date.parse(raw.start);
      const expiry = Date.parse(raw.expiry);
      if (Number.isNaN(start) || Number.isNaN(expiry) || expiry <= now) continue;
      return { domain, task: raw.task, start, expiry };
    }
    return null;
  }

  function formatLeft(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  async function main() {
    if (document.getElementById(HOST_ID)) return;
    const host = normalizeDomain(window.location.hostname);
    let store;
    try {
      store = await chrome.storage.local.get(PASS_KEY);
    } catch {
      return;
    }
    let pass = livePassForHost(store[PASS_KEY], host, Date.now());
    if (!pass || document.getElementById(HOST_ID)) return;

    const hostEl = document.createElement("div");
    hostEl.id = HOST_ID;
    hostEl.style.cssText =
      "position:fixed;right:20px;bottom:20px;z-index:2147483647;";
    const shadow = hostEl.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>
        .pill{display:flex;align-items:center;gap:10px;max-width:min(480px,calc(100vw - 40px));
          padding:10px 12px 10px 16px;border-radius:999px;background:#17171c;color:#fafafa;
          border:1px solid rgba(255,255,255,.16);box-shadow:0 12px 32px rgba(0,0,0,.35);
          font:500 14px/20px "IBM Plex Sans",system-ui,-apple-system,sans-serif}
        .dot{width:8px;height:8px;border-radius:50%;background:#34d37a;flex:none}
        .label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .time{color:#c7d6ff;font-variant-numeric:tabular-nums;white-space:nowrap}
        button{flex:none;cursor:pointer;border:1px solid rgba(255,255,255,.24);
          background:transparent;color:#fafafa;border-radius:999px;padding:4px 12px;
          font:600 13px/18px "IBM Plex Sans",system-ui,-apple-system,sans-serif}
        button:hover{background:rgba(255,255,255,.12)}
        button:focus-visible{outline:2px solid #7a9bff;outline-offset:2px}
      </style>
      <div class="pill" role="status" aria-label="Vigil pass">
        <span class="dot" aria-hidden="true"></span>
        <span class="label"></span>
        <span class="time"></span>
        <button type="button">End</button>
      </div>`;
    const labelEl = shadow.querySelector(".label");
    labelEl.textContent = pass.task;
    const timeEl = shadow.querySelector(".time");
    const endButton = shadow.querySelector("button");

    let interval = null;
    const cleanup = () => {
      if (interval !== null) window.clearInterval(interval);
      interval = null;
      try {
        chrome.storage.onChanged.removeListener(onStorageChanged);
      } catch {
        // Listener already gone.
      }
      hostEl.remove();
    };

    let finished = false;
    const sendToWorker = (type) => {
      try {
        chrome.runtime.sendMessage({
          type,
          domain: pass.domain,
          host,
          start: new Date(pass.start).toISOString(),
          expiry: new Date(pass.expiry).toISOString(),
        });
      } catch {
        // Worker unavailable; the next navigation still blocks.
      }
    };

    const tick = () => {
      const left = pass.expiry - Date.now();
      if (left <= 0) {
        if (!finished) {
          finished = true;
          cleanup();
          // Worker re-checks storage first, so a pass renewed in
          // another tab is not killed by this stale pill.
          sendToWorker("vigil-pass-expired");
        }
        return;
      }
      timeEl.textContent = `${formatLeft(left)} left`;
    };

    function onStorageChanged(changes, area) {
      if (area !== "local" || !changes[PASS_KEY]) return;
      const next = livePassForHost(
        changes[PASS_KEY].newValue,
        host,
        Date.now(),
      );
      if (!next) {
        // Pass cleared elsewhere. If this pill's own expiry has
        // already passed, another tab may have ended the shared
        // record first; this tab still earns its expiry redirect.
        if (Date.now() >= pass.expiry && !finished) {
          finished = true;
          cleanup();
          sendToWorker("vigil-pass-expired");
          return;
        }
        cleanup();
        return;
      }
      if (
        next.domain !== pass.domain ||
        next.start !== pass.start ||
        next.expiry !== pass.expiry
      ) {
        // Renewed pass: adopt it instead of dying, so this tab
        // counts down the new pass.
        pass = next;
        labelEl.textContent = pass.task;
        tick();
      }
    }

    endButton.addEventListener("click", () => {
      if (finished) return;
      finished = true;
      cleanup();
      sendToWorker("vigil-pass-end");
    });

    document.documentElement.appendChild(hostEl);
    tick();
    interval = window.setInterval(tick, 1000);
    try {
      chrome.storage.onChanged.addListener(onStorageChanged);
    } catch {
      // Countdown and End still work without storage watching.
    }
  }

  void main();
})();
