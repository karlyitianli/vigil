import { describe, expect, it } from "vitest";

// The shipped service worker imports this same module, so these tests
// cover the exact rule generation Chrome receives.
import {
  buildBlockRules,
  nextPassExpiry,
  parseBlockedValue,
  parsePassMap,
} from "../../public/block-rules.js";

const NOW = Date.parse("2026-12-23T12:00:00.000Z");
const EXT = "abcdefghijklmnopabcdefghijklmnop";

function rules(blocked: unknown, passes: unknown = {}) {
  return buildBlockRules({ blocked, passes, now: NOW, extensionId: EXT });
}

function pass(domain: string, expiryOffsetMinutes: number) {
  return {
    domain,
    task: "Check mail",
    start: new Date(NOW).toISOString(),
    expiry: new Date(NOW + expiryOffsetMinutes * 60_000).toISOString(),
  };
}

describe("block rule generation", () => {
  it("redirects the domain and subdomains, preserving the matched host", () => {
    const rule = rules(["google.com"])[0]!;
    expect(rule.action.type).toBe("redirect");
    expect(rule.action.redirect!.regexSubstitution).toBe(
      `chrome-extension://${EXT}/index.html#blocked?domain=\\1`,
    );
    expect(rule.condition.resourceTypes).toEqual(["main_frame"]);
    const regex = new RegExp(rule.condition.regexFilter!);
    expect(regex.exec("https://google.com/")?.[1]).toBe("google.com");
    expect(regex.exec("https://mail.google.com/inbox?x=1")?.[1]).toBe(
      "mail.google.com",
    );
    expect(regex.exec("http://deep.mail.google.com:8080/a")?.[1]).toBe(
      "deep.mail.google.com",
    );
  });

  it("never matches lookalikes or extension pages", () => {
    const rule = rules(["google.com"])[0]!;
    const regex = new RegExp(rule.condition.regexFilter!);
    expect(regex.test("https://notgoogle.com/")).toBe(false);
    expect(regex.test("https://google.com.example.com/")).toBe(false);
    expect(regex.test(`chrome-extension://${EXT}/index.html`)).toBe(false);
    expect(regex.test("https://example.com/?next=google.com")).toBe(false);
  });

  it("excludes the Vigil web domain to avoid a dashboard loop", () => {
    expect(rules(["karls.design", "www.karls.design"])).toEqual([]);
    expect(parseBlockedValue(["karls.design", "x.com"])).toEqual(["x.com"]);
  });

  it("assigns stable ids in sorted domain order", () => {
    const first = rules(["x.com", "google.com"]);
    const second = rules(["google.com", "x.com", "google.com"]);
    expect(first).toEqual(second);
    expect(first.map((rule: { id: number }) => rule.id)).toEqual([1000, 1001]);
  });

  it("parses blocked values from arrays and JSON strings with a guard", () => {
    expect(parseBlockedValue('["Mail.Google.com", "bad"]')).toEqual([
      "mail.google.com",
    ]);
    expect(parseBlockedValue("not json")).toEqual([]);
    expect(parseBlockedValue(undefined)).toEqual([]);
  });
});

describe("pass allow rules", () => {
  it("live pass becomes a higher priority allow rule", () => {
    const built = rules(["google.com"], {
      "mail.google.com": pass("mail.google.com", 10),
    });
    expect(built).toHaveLength(2);
    const allow = built.find(
      (rule: { action: { type: string } }) => rule.action.type === "allow",
    );
    expect(allow!.priority).toBe(2);
    expect(allow!.condition.requestDomains).toEqual(["mail.google.com"]);
    expect(allow!.condition.resourceTypes).toEqual(["main_frame"]);
  });

  it("expired passes produce no allow rule, block resumes", () => {
    const built = rules(["google.com"], {
      "mail.google.com": pass("mail.google.com", -1),
    });
    expect(built).toHaveLength(1);
    expect(built[0]!.action.type).toBe("redirect");
  });

  it("legacy single pass record migrates into the map", () => {
    const legacy = pass("mail.google.com", 10);
    expect(parsePassMap(legacy)).toEqual({ "mail.google.com": legacy });
    expect(rules(["google.com"], legacy)).toHaveLength(2);
  });

  it("next expiry is the earliest live pass", () => {
    const passes = {
      "a.com": pass("a.com", 30),
      "b.com": pass("b.com", 5),
      "c.com": pass("c.com", -5),
    };
    expect(nextPassExpiry(passes, NOW)).toBe(NOW + 5 * 60_000);
    expect(nextPassExpiry({}, NOW)).toBeNull();
  });
});
