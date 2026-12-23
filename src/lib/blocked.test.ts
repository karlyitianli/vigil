import { describe, expect, it } from "vitest";

import {
  dayKey,
  isBlockedDomain,
  normalizeDomain,
  parseAttempts,
  parseBlockedDomains,
  recordAttempt,
  toggleBlockedDomain,
} from "@/lib/blocked";

describe("blocked domain matching", () => {
  it("matches the exact domain and subdomains", () => {
    expect(isBlockedDomain("google.com", ["google.com"])).toBe(true);
    expect(isBlockedDomain("mail.google.com", ["google.com"])).toBe(true);
    expect(isBlockedDomain("deep.mail.google.com", ["google.com"])).toBe(true);
  });

  it("does not match lookalike domains", () => {
    expect(isBlockedDomain("notgoogle.com", ["google.com"])).toBe(false);
    expect(isBlockedDomain("google.com.example.com", ["google.com"])).toBe(false);
    expect(isBlockedDomain("google.com", ["mail.google.com"])).toBe(false);
  });

  it("normalizes hosts before matching", () => {
    expect(normalizeDomain(" HTTPS://Mail.Google.com/inbox ")).toBe(
      "mail.google.com",
    );
    expect(isBlockedDomain("MAIL.google.com.", ["google.com"])).toBe(true);
  });
});

describe("blocked domain store", () => {
  it("toggles a domain on and off", () => {
    expect(toggleBlockedDomain([], "mail.google.com")).toEqual([
      "mail.google.com",
    ]);
    expect(toggleBlockedDomain(["mail.google.com"], "mail.google.com")).toEqual(
      [],
    );
  });

  it("allowing a covered subdomain removes the covering parent entry", () => {
    expect(toggleBlockedDomain(["google.com"], "mail.google.com")).toEqual([]);
  });

  it("parses persisted domains with a guard", () => {
    expect(parseBlockedDomains('["Mail.Google.com", "mail.google.com"]')).toEqual([
      "mail.google.com",
    ]);
    expect(parseBlockedDomains("not json")).toEqual([]);
    expect(parseBlockedDomains('{"domain":"google.com"}')).toEqual([]);
    expect(parseBlockedDomains('[42, "", "not a domain", "x.com"]')).toEqual([
      "x.com",
    ]);
    expect(parseBlockedDomains(null)).toEqual([]);
  });
});

describe("attempt counting", () => {
  it("increments per domain per day", () => {
    const first = recordAttempt({}, "mail.google.com", "2026-12-23");
    expect(first.count).toBe(1);
    const second = recordAttempt(first.store, "MAIL.google.com", "2026-12-23");
    expect(second.count).toBe(2);
    const otherDay = recordAttempt(second.store, "mail.google.com", "2026-12-24");
    expect(otherDay.count).toBe(1);
    const otherDomain = recordAttempt(second.store, "x.com", "2026-12-23");
    expect(otherDomain.count).toBe(1);
  });

  it("parses persisted attempts with a guard", () => {
    expect(
      parseAttempts('{"2026-12-23":{"mail.google.com":2,"bad":-1},"nope":{"x.com":3}}'),
    ).toEqual({ "2026-12-23": { "mail.google.com": 2 } });
    expect(parseAttempts("not json")).toEqual({});
    expect(parseAttempts(null)).toEqual({});
  });

  it("keys days in local time", () => {
    expect(dayKey(new Date(2026, 11, 23))).toBe("2026-12-23");
    expect(dayKey(new Date(2027, 0, 5))).toBe("2027-01-05");
  });
});
