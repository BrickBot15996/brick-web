/** llms.txt (llmstxt.org) for the link page: the same socials and cards as the page, as plain Markdown. */
import type { APIRoute } from 'astro';
import { loadLinks, siteUrl } from '../lib/links';
import { dayKey } from '../lib/day';

export const GET: APIRoute = async () => {
  const { links, socials } = await loadLinks();
  const today = dayKey();
  // A dated card says its dates: this file is only rebuilt on publish, and nothing filters it on the visitor's side.
  const cards = links.filter((l) => !l.end || today <= l.end).map((l) => {
    const when = [l.start && l.start > today && `from ${l.start}`, l.end && `until ${l.end}`].filter(Boolean).join(' ');
    return `- [${l.title}](${l.href})${when ? `: ${when}` : ''}`;
  });
  const body = [
    '# BrickBot links',
    '> Links from BrickBot, FIRST Tech Challenge team #15996, the robotics team of “Unirea” National College, Focșani, Romania.',
    '## Website',
    `- [brickbot.ro](${siteUrl}/): the team’s story, seasons, projects and ways to support it`,
    '## Social accounts',
    socials.map((s) => `- [${s.label}](${s.href})`).join('\n'),
    cards.length > 0 && '## Current links',
    cards.join('\n'),
  ];
  return new Response(`${body.filter(Boolean).join('\n\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
