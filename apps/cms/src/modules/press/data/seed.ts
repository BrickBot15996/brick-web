/** Sample data for the preview: real content of the CMS, copied on 2026-12-29 (a selection); editors and edit times are invented. The PNG marks are left out, so the empty state shows. */
import { addPreviewMedia, daysAgo, PREVIEW_ME as ME } from '../../../lib/data/preview-kit';
import type { PressKit } from './types';

export const press: PressKit = {
  editedBy: ME, editedAt: daysAgo(7),
  marks: {
    logoSvgDark: 'brand/logo.svg', logoSvgLight: 'brand/logo-black.9wn18e.svg', logoPngDark: null, logoPngLight: null,
    wordmarkSvgDark: 'brand/wordmark.svg', wordmarkSvgLight: 'brand/wordmark-black.1uc03k.svg', wordmarkPngDark: null, wordmarkPngLight: null,
    lockupSvgDark: 'brand/lockup.svg', lockupSvgLight: 'brand/lockup-black.rvc0k5.svg', lockupPngDark: null, lockupPngLight: null,
  },
  photos: [
    { id: 'worlds-award', kind: 'team', file: 'press/photos/jfdo.rbn9dq', alt: { en: 'BrickBot receives an award at the FIRST Championship', ro: 'BrickBot primește un premiu la Campionatul Mondial' } },
    { id: 'practice-field', kind: 'robot', file: 'press/photos/dsc07177.9f12rl', alt: { en: 'BrickBot\'s robot on the practice field at the FIRST Championship', ro: 'Robotul BrickBot pe terenul de antrenament la Campionatul Mondial' } },
    { id: 'after-a-match', kind: 'team', file: 'press/photos/dsc08009.0j4xim', alt: { en: 'BrickBot celebrates after a match', ro: 'BrickBot se bucură la finalul unui meci' } },
  ],
  shortDescription: {
    en: 'BrickBot (FTC team #15996) is the FIRST Tech Challenge robotics team of “Unirea” National College in Focșani, Romania, made up of the school’s students. Founded in 2016 as the first FTC team in Vrancea county, it finished the 2025–26 season in the world’s top 10 and as a division finalist at the FIRST Championship in Houston.',
    ro: 'BrickBot (echipa FTC #15996) este echipa de robotică FIRST Tech Challenge a Colegiului Național „Unirea” din Focșani, România, formată din elevi ai colegiului. Înființată în 2016 ca prima echipă FTC din județul Vrancea, a încheiat sezonul 2025–26 în top 10 mondial și ca finalistă de divizie la Campionatul Mondial FIRST din Houston.',
  },
  longDescription: {
    en: 'BrickBot (FTC team #15996) is the FIRST Tech Challenge robotics team of “Unirea” National College in Focșani, Romania, made up of the school’s students, and the first FTC team in Vrancea county. Since 2016, its high-school students have designed, built and programmed a new competition robot every season. The same students also organize the team’s events, raise funds and take care of graphic design, photo and video, and social media.\n\nIn the 2025–26 DECODE season the team reached the FIRST Championship in Houston, where it was part of the finalist alliance in its division and won 2nd place for the Design Award, finishing the season in the world’s top 10. That season it was also part of the finalist alliance at the Romania Championship and at the Bucharest Twin Cup, the biggest offseason event in Europe.\n\nThe team also brings robotics to schools in Vrancea county and runs stands at public events. It is run legally by Asociația BrickBot, a Romanian NGO (CIF 50846996).',
    ro: 'BrickBot (echipa FTC #15996) este echipa de robotică FIRST Tech Challenge a Colegiului Național „Unirea” din Focșani, România, formată din elevi ai colegiului, și prima echipă FTC din județul Vrancea. Din 2016, liceenii din echipă proiectează, construiesc și programează în fiecare sezon un robot de competiție nou. Tot ei organizează evenimentele echipei, strâng fonduri și se ocupă de design grafic, foto-video și social media.\n\nÎn sezonul 2025–26 DECODE, echipa a ajuns la Campionatul Mondial FIRST din Houston, unde a făcut parte din alianța finalistă a diviziei sale și a câștigat locul 2 la Design Award, încheind sezonul în top 10 mondial. În același sezon, a făcut parte din alianța finalistă și la Campionatul Național, și la Bucharest Twin Cup, cel mai mare eveniment offseason din Europa.\n\nEchipa duce robotica și în școli din județul Vrancea și are standuri la evenimente publice. Din punct de vedere legal, este administrată de Asociația BrickBot, ONG înregistrat în România (CIF 50846996).',
  },
  contactEmail: 'contact@brickbot.ro',
};

addPreviewMedia(Object.values(press.marks));
addPreviewMedia(press.photos.map((p) => p.file));
