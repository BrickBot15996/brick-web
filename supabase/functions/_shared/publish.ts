// Pure parts of the publish function: targets, permissions, the callback secret check, deploy hook URLs.
import { safeEqual } from './crypto.ts';

export type Target = 'website' | 'links' | 'donate';
export const TARGETS: readonly Target[] = ['website', 'links', 'donate'];

/** The permission a member needs to publish each site (CLAUDE.md §5). */
export const PERMISSION_FOR: Record<Target, string> = { website: 'cms.website', links: 'cms.links', donate: 'cms.website' };

/** Name of the secret holding each target's Cloudflare deploy hook URL. */
export const HOOK_SECRET: Record<Target, string> = { website: 'DEPLOY_HOOK_WEBSITE', links: 'DEPLOY_HOOK_LINKS', donate: 'DEPLOY_HOOK_DONATE' };

export const SITE_LABEL: Record<Target, string> = { website: 'website', links: 'linktree', donate: 'donation site' };

export const isTarget = (v: unknown): v is Target => typeof v === 'string' && (TARGETS as readonly string[]).includes(v);

/** A non-empty, duplicate-free list of known targets, in the canonical order; null when the input is not one. */
export function parseTargets(v: unknown): Target[] | null {
  if (!Array.isArray(v) || v.length === 0 || !v.every(isTarget)) return null;
  const set = new Set<Target>(v);
  return TARGETS.filter((t) => set.has(t));
}

/** The targets the caller may not publish, given the permissions they hold. */
export const missingPermissions = (targets: Target[], held: (permission: string) => boolean): Target[] =>
  targets.filter((t) => !held(PERMISSION_FOR[t]));

/**
 * Does the `x-publish-secret` header match the configured secret? Constant time. An unset or empty secret never
 * matches anything (including an empty header), so a missing configuration fails closed.
 */
export function callbackAuthorized(configured: string | undefined | null, header: string | null): boolean {
  if (!configured || !header) return false;
  return safeEqual(configured, header);
}

/** A deploy hook must be an absolute http(s) URL. Returns it, or null (also for an unset secret). */
export function hookUrl(raw: string | undefined | null): URL | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null;
  } catch {
    return null;
  }
}
