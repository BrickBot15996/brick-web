import type { IconName } from '@brickbot/ui';

export type Permission = 'cms.website' | 'cms.links' | 'cms.donate' | 'admin';
/** What a module asks for: one permission, "any cms.*", or "any" (every signed-in member). */
export type Requirement = Permission | 'cms.*' | 'any';
export type ModuleGroup = 'general' | 'website' | 'links' | 'admin';

export interface CmsModule {
  id: string;
  label: string;
  path: string;
  icon: IconName;
  requires: Requirement;
  group: ModuleGroup;
  /** What it is for, one short line (palette hints, placeholders). */
  blurb: string;
}

/** Every module of CLAUDE.md §5 plus Home, in sidebar order. Labels follow the website's own words. */
export const MODULES: CmsModule[] = [
  { id: 'home', label: 'Home', path: '/', icon: 'home', requires: 'any', group: 'general', blurb: 'What to do and what changed' },
  { id: 'media', label: 'Media library', path: '/media', icon: 'media', requires: 'cms.*', group: 'general', blurb: 'Every uploaded photo, video and file' },
  { id: 'home-faq', label: 'Homepage', path: '/home-faq', icon: 'faq', requires: 'cms.website', group: 'website', blurb: 'Hero, impact numbers, FAQ, Form 230' },
  { id: 'team', label: 'Story & team', path: '/team', icon: 'team', requires: 'cms.website', group: 'website', blurb: 'Timeline and mission' },
  { id: 'gallery', label: 'Gallery', path: '/gallery', icon: 'gallery', requires: 'cms.website', group: 'website', blurb: 'Photos, clips and YouTube videos' },
  { id: 'seasons', label: 'Seasons & awards', path: '/seasons', icon: 'seasons', requires: 'cms.website', group: 'website', blurb: 'Games, robots, events, results, awards' },
  { id: 'projects', label: 'Projects', path: '/projects', icon: 'projects', requires: 'cms.website', group: 'website', blurb: 'Project pages and logos' },
  { id: 'blog', label: 'BrickLog', path: '/blog', icon: 'blog', requires: 'cms.website', group: 'website', blurb: 'Posts and topics' },
  { id: 'join', label: 'Join page', path: '/join', icon: 'join', requires: 'cms.website', group: 'website', blurb: 'Departments and who can join' },
  { id: 'support', label: 'Sponsors', path: '/support', icon: 'support', requires: 'cms.website', group: 'website', blurb: 'Sponsors, packages, documents' },
  { id: 'coverage', label: 'In the press', path: '/coverage', icon: 'megaphone', requires: 'cms.website', group: 'website', blurb: 'What the press wrote about us' },
  { id: 'press', label: 'Press kit', path: '/press', icon: 'press', requires: 'cms.website', group: 'website', blurb: 'Logos, photos and texts for the press' },
  { id: 'settings', label: 'Site settings', path: '/settings', icon: 'settings', requires: 'cms.website', group: 'website', blurb: 'Contact, address, bank details, social links, footer' },
  { id: 'linktree', label: 'Linktree', path: '/linktree', icon: 'link', requires: 'cms.links', group: 'links', blurb: 'Link cards and icon order' },
  { id: 'short-urls', label: 'Short links', path: '/short-urls', icon: 'short', requires: 'cms.links', group: 'links', blurb: 'brickbot.ro/name links' },
  { id: 'donate', label: 'Donation site', path: '/donate', icon: 'donate', requires: 'cms.donate', group: 'links', blurb: 'Items, categories and donations' },
  { id: 'users', label: 'Users', path: '/admin/users', icon: 'users', requires: 'admin', group: 'admin', blurb: 'Invite and deactivate members' },
  { id: 'permissions', label: 'Permissions', path: '/admin/permissions', icon: 'key', requires: 'admin', group: 'admin', blurb: 'Who can do what' },
  { id: 'audit', label: 'Activity log', path: '/admin/audit', icon: 'log', requires: 'admin', group: 'admin', blurb: 'Who changed what, and when' },
];

/** Sidebar and Home captions; the general group has none. */
export const GROUPS: { id: ModuleGroup; label: string }[] = [
  { id: 'general', label: '' },
  { id: 'website', label: 'Website' },
  { id: 'links', label: 'Links & donations' },
  { id: 'admin', label: 'Admin' },
];

export function hasCms(permissions: readonly string[]): boolean {
  return permissions.some((p) => p.startsWith('cms.'));
}

export function can(permissions: readonly string[], req: Requirement): boolean {
  if (req === 'any') return permissions.length > 0;
  return req === 'cms.*' ? hasCms(permissions) : permissions.includes(req);
}

/** The modules a member may see, in rail order. */
export function modulesFor(permissions: readonly string[]): CmsModule[] {
  return MODULES.filter((m) => can(permissions, m.requires));
}

export function moduleById(id: string): CmsModule | undefined {
  return MODULES.find((m) => m.id === id);
}

/** Longest matching module for a pathname (so /projects/abc is "Projects"). */
export function moduleForPath(pathname: string): CmsModule | undefined {
  if (pathname === '/') return MODULES[0];
  return MODULES.filter((m) => m.path !== '/' && (pathname === m.path || pathname.startsWith(m.path + '/'))).sort((a, b) => b.path.length - a.path.length)[0];
}

export const PERMISSIONS: Permission[] = ['cms.website', 'cms.links', 'cms.donate', 'admin'];

/** Saved activity rows keep the addresses of their day: these two pages have moved. */
const MOVED: Record<string, string> = { '/team/impact': '/home-faq/impact', '/team/join': '/join' };

/** What to call the place an activity row points at, today. Rows with no place (a publish) keep their own word. */
export function placeName(href: string, stored: string): string {
  const path = href.split(/[?#]/)[0];
  return path === '/' ? stored : moduleForPath(MOVED[path] ?? path)?.label ?? stored;
}
