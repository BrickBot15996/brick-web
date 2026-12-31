/** llms.txt (llmstxt.org): a plain-Markdown map of the site for AI assistants. Built from the CMS, so it stays current. */
import type { APIRoute } from 'astro';
import { routes, site as team, SHOW_COVERAGE, type RouteId } from '../lib/site';
import { content } from '../lib/content';
import { meta } from '../lib/meta';
import { cdn } from '../lib/cdn';
import { seasonDescription } from '../lib/seasons';

export const GET: APIRoute = async ({ site }) => {
  const [settings, press, seasons, projects, blog] = await Promise.all([
    content.loadSiteSettings(), content.loadPress(), content.loadSeasons(), content.loadProjects(), content.loadBlog(),
  ]);
  const abs = (p: string) => new URL(p, site).href;
  const link = (name: string, url: string, about?: string) => `- [${name}](${url})${about ? `: ${about}` : ''}`;
  const page = (id: RouteId, name: string) => link(name, abs(routes[id].en), meta[id]?.en.description);
  const body = [
    `# ${team.name}, FIRST Tech Challenge team #${team.team}`,
    `> ${press.shortDescription.en.trim()}`,
    [
      `- Team: ${team.name}, FTC #${team.team}, active since ${team.founded}, the first FTC team in Vrancea county`,
      `- School: “Unirea” National College, ${team.locality}, ${team.region}, Romania`,
      `- Legal entity: ${settings.association.name} (NGO), CIF ${settings.association.cif}`,
      `- Contact: ${settings.email}`,
      `- Languages: English (${abs(routes.home.en)}) and Romanian (${abs(routes.home.ro)})`,
    ].join('\n'),
    '## The team',
    [page('about', 'Our story'), page('team', 'Team and awards'), page('join', 'Join the team'), page('gallery', 'Gallery')].join('\n'),
    '## Seasons',
    seasons.map((s) => [
      link(`${s.name} ${s.years}`, abs(`${routes.seasons.en}${s.slug}/`), seasonDescription(s, 'en')),
      s.portfolio && link(`${s.name} engineering portfolio (PDF)`, abs(cdn(s.portfolio.pdf))),
    ].filter(Boolean).join('\n')).join('\n'),
    '## Projects',
    projects.map((p) => link(p.name.en, p.external ?? abs(`${routes.projects.en}${p.slug}/`), p.summary.en)).join('\n'),
    blog.posts.length > 0 && '## BrickLog',
    blog.posts.map((p) => link(p.title.en, abs(`${routes.blog.en}${p.slug.en}/`), p.excerpt.en)).join('\n'),
    '## Support and press',
    [page('partners', 'Partner with us'), page('donate', 'Donate'), page('sponsors', 'Sponsors'), page('press', 'Press kit'), SHOW_COVERAGE && page('coverage', 'In the press'), page('contact', 'Contact')].filter(Boolean).join('\n'),
    '## Optional',
    [
      link('Team apps', 'https://apps.brickbot.ro/llms.txt', 'the software the team builds, with public demos'),
      link('Links', 'https://links.brickbot.ro/llms.txt', 'social accounts and current links'),
      link('BrickDocs', 'https://docs.brickbot.ro', 'the team’s documentation platform'),
    ].join('\n'),
  ];
  // the word joiners that keep "2025–26" on one line in pages are noise here
  return new Response(`${body.filter(Boolean).join('\n\n').replace(/\u2060/g, '')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
