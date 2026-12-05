import type { APIRoute } from 'astro';
import { content } from '../lib/content';
import { renderRedirects } from '../lib/redirects';

/** Becomes `dist/_redirects` (astro.config.mjs renames it): legacy redirects plus the CMS short URLs (CLAUDE.md §3.12). */
export const GET: APIRoute = async () => {
  const [shorts, projects, seasons] = await Promise.all([content.loadShortUrls(), content.loadProjects(), content.loadSeasons()]);
  return new Response(renderRedirects(shorts, projects, seasons), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
