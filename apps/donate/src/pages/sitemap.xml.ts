import type { APIRoute } from 'astro';
import { routes } from '../lib/copy';
import { isProduction } from '../lib/indexing';

/** Only the production host publishes a sitemap; the thank-you pages are never listed. */
export const GET: APIRoute = ({ site }) => {
  if (!isProduction(site)) return new Response('Not found', { status: 404 });
  const abs = (p: string) => new URL(p, site).href;
  const p = routes.home;
  const alt = `<xhtml:link rel="alternate" hreflang="en" href="${abs(p.en)}"/><xhtml:link rel="alternate" hreflang="ro" href="${abs(p.ro)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${abs(p.en)}"/>`;
  const urls = [p.en, p.ro].map((loc) => `<url><loc>${abs(loc)}</loc>${alt}</url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
