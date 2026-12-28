/**
 * Project helpers (CLAUDE.md §3.10). The projects come from the CMS (`content.loadProjects()`); each has its own page at
 * /en/projects/{slug}/ and /ro/proiecte/{slug}/, except an `external` one, whose card links straight out.
 *
 * Logos live at `projects/{slug}/logo.svg` on the CDN. Until one is uploaded the team logo stands in for it.
 */
import type { ImageRef, Locale, MediaIndex, Project } from '@brickbot/content';

export type { Project, Stat, Fact, ProjectPhoto, Partner } from '@brickbot/content';

/** A project as rendered: the data plus, in development only, a marker that placeholder content was filled in. */
export type ShownProject = Project & { sample?: boolean };

/** Projects that get a page of their own. */
export const projectPagesOf = (projects: Project[]) => projects.filter((p) => !p.external);

export const projectLogo = (p: Project, media: MediaIndex): ImageRef => p.logo ?? media.img('brand/logo.svg');
export const projectIcon = (p: Project, media: MediaIndex): ImageRef => p.icon ?? projectLogo(p, media);

/**
 * Development only: a project with no page content yet gets clearly marked placeholder content, so the page layout can
 * be reviewed. Production builds never fill it in, and the page shows a "sample" notice when it applies.
 */
export function withSample(p: Project, media: MediaIndex): ShownProject {
  if (!import.meta.env.DEV || p.stats.length || p.body.en.length || p.body.ro.length || p.photos.length) return p;
  const photo = (key: string, alt: { en: string; ro: string }, caption?: { en: string; ro: string }) => ({ image: media.img(key), alt, caption });
  const sampleAlt = { en: 'Sample photo', ro: 'Fotografie exemplu' };
  return {
    ...p, sample: true,
    stats: [
      { value: '1,200+', label: { en: 'People reached', ro: 'Persoane implicate' } },
      { value: '4', label: { en: 'Editions', ro: 'Ediții' } },
      { value: '18', label: { en: 'Schools', ro: 'Școli' } },
    ],
    body: {
      en: [
        'This is where the longer description goes. Start with why the project exists: the problem you saw, or the people you wanted to reach.',
        'Then say what actually happens. Who takes part, what they do on the day, how long it runs and how the team prepares it.',
        'End with what changed because of it: what participants went on to do, what you learned, and what the next edition will do differently.',
      ],
      ro: [
        'Aici vine descrierea lungă. Începe cu motivul pentru care există proiectul: problema pe care ați observat-o sau oamenii la care voiați să ajungeți.',
        'Apoi spune ce se întâmplă de fapt. Cine participă, ce fac în ziua respectivă, cât durează și cum îl pregătește echipa.',
        'Încheie cu ce s-a schimbat datorită lui: ce au făcut participanții mai departe, ce ați învățat și ce va face altfel ediția următoare.',
      ],
    },
    facts: [
      { label: { en: 'Started', ro: 'Început' }, value: { en: '2023', ro: '2023' } },
      { label: { en: 'How often', ro: 'Cât de des' }, value: { en: 'Every year', ro: 'În fiecare an' } },
      { label: { en: 'Who it’s for', ro: 'Pentru cine' }, value: { en: 'Secondary school students', ro: 'Elevi de gimnaziu' } },
      { label: { en: 'Where', ro: 'Unde' }, value: { en: 'Focșani', ro: 'Focșani' } },
    ],
    photos: [
      photo('site/home/schools-classroom.webp', sampleAlt, { en: 'A caption can sit under any photo.', ro: 'Orice fotografie poate avea o descriere.' }),
      photo('site/home/joy-in-motion.webp', sampleAlt),
      photo('site/home/schools-video.webp', sampleAlt),
      photo('site/join/sparkhope-2025.webp', sampleAlt),
      photo('gallery/decode/worlds-practice-field.webp', sampleAlt),
    ],
    partners: [
      { name: 'Micromet', logo: media.img('sponsors/micromet.svg'), href: 'https://www.micromet.ro/' },
      { name: 'Primăria Municipiului Focșani', logo: media.img('sponsors/primaria.webp'), href: 'https://www.focsani.info' },
      { name: 'Banca Transilvania', logo: media.img('sponsors/banca-transilvania.webp'), href: 'https://www.bancatransilvania.ro' },
    ],
  };
}

/** The meta description of a project page: its summary, then the opening sentences of its longer text, up to 210 characters (search results cut the end at about 155). */
export function projectDescription(p: Project, locale: Locale): string {
  let out = p.summary[locale].trim();
  for (const { segment } of new Intl.Segmenter(locale, { granularity: 'sentence' }).segment(p.body[locale].join(' '))) {
    const longer = `${out} ${segment.trim()}`;
    if (longer.length > 210) break;
    out = longer;
  }
  return out;
}
