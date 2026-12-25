// Types for public/block-match.js, the plain JS module shared by the
// MV3 service worker and the unit tests.
declare module "*/public/block-match.js" {
  export function parseBlockedValue(value: unknown): string[];
  export function parsePassMap(
    value: unknown,
  ): Record<string, { domain: string; task: string; start: string; expiry: string }>;
  export function hasLivePass(host: string, passes: unknown, now: number): boolean;
  export function livePassForUrl(
    url: string,
    passes: unknown,
    now: number,
  ): { domain: string; task: string; start: string; expiry: string } | null;
  export function blockedHostForUrl(
    url: string,
    blocked: unknown,
    passes: unknown,
    now: number,
  ): string | null;
}
