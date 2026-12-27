import { describe, expect, it } from "vitest";

// The shipped service worker imports this same module, so these tests
// cover the exact matcher Chrome receives.
import {
  blockedHostForUrl,
  hasLivePass,
  livePassForUrl,
  parseBlockedValue,
  parsePassMap,
} from "../../public/block-match.js";

const NOW = Date.parse("2026-12-24T12:00:00.000Z");
const EXT = "abcdefghijklmnopabcdefghijklmnop";

function pass(domain: string, expiryOffsetMinutes: number) {
  return {
    domain,
    task: "Check mail",
    start: new Date(NOW).toISOString(),
    expiry: new Date(NOW + expiryOffsetMinutes * 60_000).toISOString(),
  };
}

describe("blocked navigation matching", () => {
  it("matches the domain and subdomains, preserving the matched host", () => {
    expect(blockedHostForUrl("https://google.com/", ["google.com"], {}, NOW)).toBe(
      "google.com",
    );
    expect(
      blockedHostForUrl("https://mail.google.com/inbox?x=1", ["google.com"], {}, NOW),
    ).toBe("mail.google.com");
    expect(
      blockedHostForUrl("http://deep.mail.google.com:8080/a", ["google.com"], {}, NOW),
    ).toBe("deep.mail.google.com");
  });

  it("never matches lookalikes, extension pages, or non-http schemes", () => {
    const blocked = ["google.com"];
    expect(blockedHostForUrl("https://notgoogle.com/", blocked, {}, NOW)).toBeNull();
    expect(
      blockedHostForUrl("https://google.com.example.com/", blocked, {}, NOW),
    ).toBeNull();
    expect(
      blockedHostForUrl("https://example.com/?next=google.com", blocked, {}, NOW),
    ).toBeNull();
    expect(
      blockedHostForUrl(`chrome-extension://${EXT}/index.html`, blocked, {}, NOW),
    ).toBeNull();
    expect(blockedHostForUrl("chrome://newtab/", blocked, {}, NOW)).toBeNull();
    expect(blockedHostForUrl("about:blank", blocked, {}, NOW)).toBeNull();
    expect(blockedHostForUrl("not a url", blocked, {}, NOW)).toBeNull();
  });

  it("excludes the Vigil web domain to avoid a dashboard loop", () => {
    expect(
      blockedHostForUrl("https://karls.design/vigil/", ["karls.design"], {}, NOW),
    ).toBeNull();
    expect(parseBlockedValue(["karls.design", "x.com"])).toEqual(["x.com"]);
  });

  it("parses blocked values from arrays and JSON strings with a guard", () => {
    expect(parseBlockedValue('["Mail.Google.com", "bad"]')).toEqual([
      "mail.google.com",
    ]);
    expect(parseBlockedValue("not json")).toEqual([]);
    expect(parseBlockedValue(undefined)).toEqual([]);
    expect(
      blockedHostForUrl("https://x.com/", '["x.com"]', {}, NOW),
    ).toBe("x.com");
  });
});

describe("intent passes", () => {
  it("live pass lets the navigation through, including subdomains", () => {
    const passes = { "google.com": pass("google.com", 10) };
    expect(hasLivePass("mail.google.com", passes, NOW)).toBe(true);
    expect(
      blockedHostForUrl("https://mail.google.com/", ["google.com"], passes, NOW),
    ).toBeNull();
  });

  it("expired pass blocks again, no alarm needed", () => {
    const passes = { "mail.google.com": pass("mail.google.com", -1) };
    expect(hasLivePass("mail.google.com", passes, NOW)).toBe(false);
    expect(
      blockedHostForUrl("https://mail.google.com/", ["google.com"], passes, NOW),
    ).toBe("mail.google.com");
  });

  it("legacy single pass record migrates into the map", () => {
    const legacy = pass("mail.google.com", 10);
    expect(parsePassMap(legacy)).toEqual({ "mail.google.com": legacy });
    expect(
      blockedHostForUrl("https://mail.google.com/", ["google.com"], legacy, NOW),
    ).toBeNull();
  });

  it("livePassForUrl returns the covering pass for pill injection", () => {
    const passes = { "google.com": pass("google.com", 10) };
    expect(livePassForUrl("https://mail.google.com/inbox", passes, NOW)?.domain).toBe(
      "google.com",
    );
    expect(livePassForUrl("https://notgoogle.com/", passes, NOW)).toBeNull();
    expect(
      livePassForUrl(
        "https://mail.google.com/",
        { "google.com": pass("google.com", -1) },
        NOW,
      ),
    ).toBeNull();
    expect(livePassForUrl("chrome://newtab/", passes, NOW)).toBeNull();
  });

  it("pass for another domain does not unblock", () => {
    const passes = { "x.com": pass("x.com", 10) };
    expect(
      blockedHostForUrl("https://mail.google.com/", ["google.com"], passes, NOW),
    ).toBe("mail.google.com");
  });
});

describe("pass Notes reference", () => {
  it("worker parser preserves exact Notes day and block ID", () => {
    const withNote = {
      ...pass("reddit.com", 5),
      noteDay: "2026-12-26",
      noteBlockId: "block-1",
    };
    expect(parsePassMap({ "reddit.com": withNote })).toEqual({
      "reddit.com": withNote,
    });
    expect(livePassForUrl("https://reddit.com/", { "reddit.com": withNote }, NOW)).toEqual(
      withNote,
    );
  });
});
