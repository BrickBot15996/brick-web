import type { APIRoute } from 'astro';
import { routes, SHOW_COVERAGE } from '../lib/site';
import { content } from '../lib/content';
import { projectPagesOf } from '../lib/projects';
/** One <url> per page with its hreflang alternates (CLAUDE.md §3). */
export const GET: APIRoute = async ({ site }) => {
  const [seasons, projects, blog] = await Promise.all([content.loadSeasons(), content.loadProjects(), content.loadBlog()]);
  const base = site ?? new URL('https://brickbot.ro');
  const abs = (p: string) => new URL(p, base).href;
  // lastmod only where the date is real: a post's last edit. Static pages and seasons carry none rather than the build time.
  const pairs: { en: string; ro: string; lastmod?: string }[] = [
    // /seasons/ is left out: it only redirects to the current season, whose permalink is listed below.
    // The BrickLog is left out (and noindex) until its first post: until then it is an "under construction" panel.
    ...Object.entries(routes).filter(([id]) => id !== 'seasons' && (id !== 'blog' || blog.posts.length > 0) && (id !== 'coverage' || SHOW_COVERAGE)).map(([, r]) => r),
    ...seasons.map((s) => ({ en: `${routes.seasons.en}${s.slug}/`, ro: `${routes.seasons.ro}${s.slug}/` })),
    ...projectPagesOf(projects).map((p) => ({ en: `${routes.projects.en}${p.slug}/`, ro: `${routes.projects.ro}${p.slug}/` })),
    ...blog.posts.map((p) => ({ en: `${routes.blog.en}${p.slug.en}/`, ro: `${routes.blog.ro}${p.slug.ro}/`, lastmod: p.updated ? p.updated.slice(0, 10) : undefined })),
  ];
  const alt = (p: { en: string; ro: string }) =>
    `<xhtml:link rel="alternate" hreflang="en" href="${abs(p.en)}"/><xhtml:link rel="alternate" hreflang="ro" href="${abs(p.ro)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${abs(p.en)}"/>`;
  const urls = pairs.flatMap((p) => [p.en, p.ro].map((loc) => `<url><loc>${abs(loc)}</loc>${p.lastmod ? `<lastmod>${p.lastmod}</lastmod>` : ''}${alt(p)}</url>`)).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
