import { describe, expect, it } from "vitest";

import {
  isBlockedDomain,
  normalizeDomain,
  parseBlockedDomains,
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
