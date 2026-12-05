/**
 * Page titles and descriptions per route and locale. Titles are written whole (under ~60 characters) and lead with the
 * words people search for: robotics, Focșani, the school, sponsorship, Form 230 (SEO-REVIEW.md H3). The page's H1 keeps its own voice.
 */
import type { Locale, RouteId } from './site';
type M = Record<Locale, { title: string; description: string }>;
const s = (en: [string, string], ro: [string, string]): M => ({ en: { title: en[0], description: en[1] }, ro: { title: ro[0], description: ro[1] } });

export const meta: Partial<Record<RouteId, M>> = {
  about: s(['Our story: the first FTC team in Vrancea · BrickBot', 'How a team of students in Focșani went from the first FTC team in Vrancea to the FIRST Championship.'], ['Povestea BrickBot: prima echipă FTC din Vrancea', 'Cum o echipă de elevi din Focșani a ajuns de la prima echipă FTC din Vrancea la Campionatul Mondial FIRST.']),
  team: s(['The team and its awards · BrickBot robotics, Focșani', 'Who BrickBot are, what drives us, and every award we’ve won since 2016.'], ['Echipa și premiile BrickBot · Robotică Focșani', 'Cine suntem, ce ne motivează și fiecare premiu câștigat din 2016 încoace.']),
  gallery: s(['Gallery · BrickBot robotics team, Focșani', 'Photos from competitions, classrooms and life on team BrickBot.'], ['Galerie foto · Echipa de robotică BrickBot', 'Fotografii de la competiții, din săli de clasă și din viața echipei BrickBot.']),
  seasons: s(['FTC seasons and results since 2016 · BrickBot #15996', 'Every BrickBot season since 2016: events, results and awards.'], ['Sezoane FTC și rezultate din 2016 · BrickBot #15996', 'Fiecare sezon BrickBot din 2016: competiții, rezultate și premii.']),
  projects: s(['STEAM projects in Focșani · BrickBot', 'The events, programmes and platforms BrickBot runs beyond the competition season.'], ['Proiecte STEAM în Focșani · BrickBot', 'Evenimentele, programele și platformele pe care BrickBot le derulează dincolo de competiții.']),
  blog: s(['BrickLog · News from the BrickBot robotics team', 'Competition recaps, engineering notes and team life from BrickBot.'], ['BrickLog · Noutăți de la echipa de robotică BrickBot', 'Povești de la competiții, note de inginerie și viața în echipa BrickBot.']),
  join: s(['Join the Robotics Team at “Unirea” National College Focșani', 'Study at “Unirea” National College in Focșani? Join the robotics team. No experience needed.'], ['Echipa de robotică a Colegiului „Unirea” Focșani · Înscrieri', 'Înveți la Colegiul Național „Unirea” din Focșani? Intră în echipa de robotică. Nu ai nevoie de experiență.']),
  partners: s(['Sponsor a Robotics Team in Romania · BrickBot', 'Sponsorship packages from €200 to €3,000 for a team that finished 2025⁠–⁠26 in the world’s top 10.'], ['Sponsorizare echipă de robotică în Focșani · BrickBot', 'Pachete de sponsorizare între 200 € și 3.000 € pentru o echipă din top 10 mondial în 2025⁠–⁠26.']),
  donate: s(['Donate to BrickBot: Form 230, card or bank transfer', 'Support BrickBot with Form 230, a Stripe donation or a bank transfer to Asociația BrickBot.'], ['Redirecționează 3,5% prin Formularul 230 · BrickBot', 'Susține BrickBot prin Formularul 230, o donație Stripe sau un transfer bancar către Asociația BrickBot.']),
  sponsors: s(['Our sponsors · BrickBot robotics team, Focșani', 'The companies and institutions behind BrickBot’s 2025⁠–⁠26 season.'], ['Sponsorii echipei de robotică BrickBot', 'Companiile și instituțiile din spatele sezonului 2025⁠–⁠26 al BrickBot.']),
  press: s(['Press kit: logos, photos, descriptions · BrickBot', 'BrickBot logos, photos and team descriptions for the press.'], ['Kit de presă: logo-uri și fotografii · BrickBot', 'Logo-uri, fotografii și descrieri ale echipei BrickBot pentru presă.']),
  contact: s(['Contact the BrickBot robotics team, Focșani', 'Write to BrickBot about sponsorship, events, press or anything else.'], ['Contact · Echipa de robotică BrickBot, Focșani', 'Scrie-i echipei BrickBot despre sponsorizare, evenimente, presă sau orice altceva.']),
  terms: s(['Terms and conditions · BrickBot', 'Terms for donations and sponsorships to Asociația BrickBot.'], ['Termeni și condiții · BrickBot', 'Termenii pentru donațiile și sponsorizările către Asociația BrickBot.']),
  privacy: s(['Privacy policy · BrickBot', 'What personal data BrickBot collects and how we use it.'], ['Politica de confidențialitate · BrickBot', 'Ce date personale colectează BrickBot și cum le folosim.']),
};
