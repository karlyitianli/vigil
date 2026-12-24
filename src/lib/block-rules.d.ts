// Types for public/block-rules.js, the plain JS module shared by the
// MV3 service worker and the unit tests.
declare module "*/public/block-rules.js" {
  export interface BlockRule {
    id: number;
    priority: number;
    action: {
      type: string;
      redirect?: { regexSubstitution: string };
    };
    condition: {
      regexFilter?: string;
      requestDomains?: string[];
      resourceTypes: string[];
    };
  }
  export function buildBlockRules(input: {
    blocked: unknown;
    passes: unknown;
    now: number;
    extensionId: string;
  }): BlockRule[];
  export function nextPassExpiry(passes: unknown, now: number): number | null;
  export function parseBlockedValue(value: unknown): string[];
  export function parsePassMap(
    value: unknown,
  ): Record<string, { domain: string; task: string; start: string; expiry: string }>;
}
