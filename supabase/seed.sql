-- Real starting content for the CMS database (local development). Maintained by hand: the website's old data files it was generated from are gone.
-- Sources: apps/website/src/lib/*, the website's page components, CLAUDE.md, docs/legacy-content (see the script's header).
-- Idempotent: every insert is "on conflict do nothing". created_by / updated_by stay null (no users exist yet).
--
-- The audit triggers are switched off while seeding, so the seed does not show up as "changes waiting" to publish
-- or as audit rows: it is the starting state, not an edit.

do $$
declare t text;
begin
  for t in select distinct table_name from public.publish_tables loop
    execute format('alter table public.%I disable trigger trg_audit', t);
  end loop;
end $$;

-- seasons: 11
insert into public.seasons (id, game, years, ftc, current, game_logo, team_photo, robot, onshape, portfolio_pdf, portfolio_cover) values
  ('biobuzz', 'BioBuzz', '2026–27', 2026, true, null, 'seasons/biobuzz/team-photo.webp', null, '', null, null),
  ('decode', 'DECODE', '2025–26', 2025, false, null, 'seasons/decode/team-photo.webp', null, '', null, null),
  ('into-the-deep', 'Into the Deep', '2024–25', 2024, false, null, null, null, '', null, null),
  ('centerstage', 'CENTERSTAGE', '2023–24', 2023, false, null, null, null, '', null, null),
  ('powerplay', 'POWERPLAY', '2022–23', 2022, false, null, null, null, '', null, null),
  ('freight-frenzy', 'Freight Frenzy', '2021–22', 2021, false, null, null, null, '', null, null),
  ('ultimate-goal', 'Ultimate Goal', '2020–21', 2020, false, null, null, null, '', null, null),
  ('skystone', 'SKYSTONE', '2019–20', null, false, null, null, null, '', null, null),
  ('rover-ruckus', 'Rover Ruckus', '2018–19', null, false, null, null, null, '', null, null),
  ('relic-recovery', 'Relic Recovery', '2017–18', null, false, null, null, null, '', null, null),
  ('velocity-vortex', 'Velocity Vortex', '2016–17', null, false, null, null, null, '', null, null)
on conflict (id) do nothing;

-- season_events: 2
insert into public.season_events (id, season_id, name, date, place, place_url, result) values
  ('438f41ad-f9ed-4383-825b-aa1542b58309', 'into-the-deep', '{"en":"SparkHope Robotics Cup","ro":"SparkHope Robotics Cup"}'::jsonb, '2025-08', '{"en":"Romania","ro":"România"}'::jsonb, '', '{"en":"Winning alliance","ro":"Alianța câștigătoare"}'::jsonb),
  ('f5ec15f2-e2e2-9f39-2769-9e35614dde3e', 'powerplay', '{"en":"Quantum League","ro":"Quantum League"}'::jsonb, '2023', '{"en":"Romania","ro":"România"}'::jsonb, '', '{"en":"Winners","ro":"Câștigători"}'::jsonb)
on conflict (id) do nothing;

-- awards: 19
insert into public.awards (id, season_id, name, event, event_code, extra_id, type) values
  ('0ea031f3-aa42-a70f-65ad-10e02e3c6316', 'decode', '{"en":"Division finalist alliance","ro":"Alianța finalistă a diviziei"}'::jsonb, '{"en":"FIRST Championship","ro":"Campionatul Mondial FIRST"}'::jsonb, 'FTCCMP1GOOD', null, 'Finalist alliance'),
  ('f3efce94-5264-5645-c028-67c49bc5bb4a', 'decode', '{"en":"Design Award, 2nd place","ro":"Design Award, locul 2"}'::jsonb, '{"en":"FIRST Championship","ro":"Campionatul Mondial FIRST"}'::jsonb, 'FTCCMP1GOOD', null, 'Design'),
  ('09e8dd49-cbc6-dddd-5156-fcc8c14fd187', 'decode', '{"en":"Finalist alliance","ro":"Alianța finalistă"}'::jsonb, '{"en":"Romania National Championship","ro":"Campionatul Național al României"}'::jsonb, 'ROCMP', null, 'Finalist alliance'),
  ('72e22234-a769-6bf7-00c8-3fbd738304ee', 'decode', '{"en":"Think Award, 2nd place","ro":"Think Award, locul 2"}'::jsonb, '{"en":"East League Tournament","ro":"Turneul Ligii Est"}'::jsonb, 'ROELT', null, 'Think'),
  ('38818586-8731-5a0f-7734-066f46cfd514', 'decode', '{"en":"Finalist alliance","ro":"Alianța finalistă"}'::jsonb, '{"en":"Bucharest Twin Cup","ro":"Bucharest Twin Cup"}'::jsonb, 'ROBUOS1', null, 'Finalist alliance'),
  ('32674784-f184-3923-f1af-0198e5aa7b91', 'into-the-deep', '{"en":"Innovate Award, 2nd place","ro":"Innovate Award, locul 2"}'::jsonb, '{"en":"Italy Championship","ro":"Campionatul Italiei"}'::jsonb, 'ITCMP', null, 'Innovate'),
  ('a575cbae-93d2-b33b-54ac-eac149d54fd3', 'into-the-deep', '{"en":"Motivate Award, 2nd place","ro":"Motivate Award, locul 2"}'::jsonb, '{"en":"Romania East Championship","ro":"Regionala Est"}'::jsonb, 'ROELT', null, 'Motivate'),
  ('4a628164-4aa1-1e54-df61-1d4dca6566d7', 'centerstage', '{"en":"8th place","ro":"Locul 8"}'::jsonb, '{"en":"Bucharest Twin Cup","ro":"Bucharest Twin Cup"}'::jsonb, 'ROBUOS', null, 'Placement'),
  ('436ac4c7-accd-6978-8f35-c2323baba7f3', 'centerstage', '{"en":"Think Award, 3rd place","ro":"Think Award, locul 3"}'::jsonb, '{"en":"Romania East Championship","ro":"Regionala Est"}'::jsonb, 'RONR4LT', null, 'Think'),
  ('d097ce10-1271-d767-1b9e-6b79ec7c7264', 'powerplay', '{"en":"Finalist","ro":"Finalist"}'::jsonb, '{"en":"Dean’s List","ro":"Dean’s List"}'::jsonb, 'ROCMP1', null, null),
  ('68744545-4fd4-ed2f-626a-75b12a972406', 'powerplay', '{"en":"Innovate Award winners","ro":"Câștigători Innovate Award"}'::jsonb, '{"en":"Qualifying Tournament","ro":"Turneu de calificare"}'::jsonb, 'ROBUQ1', null, 'Innovate'),
  ('5d482aaa-d7ec-b8ba-518b-45171bbdcda8', 'freight-frenzy', '{"en":"Design Award winners","ro":"Câștigători Design Award"}'::jsonb, '{"en":"Romania Regional #3","ro":"Regionala #3"}'::jsonb, 'ROBUQ3', null, 'Design'),
  ('96a212bd-b187-8fe8-a9df-54ac56ae619d', 'ultimate-goal', '{"en":"Innovate Award, 2nd place","ro":"Innovate Award, locul 2"}'::jsonb, '{"en":"Romania National Championship","ro":"Campionatul Național"}'::jsonb, 'ROBUOS1', null, 'Innovate'),
  ('0d2d4789-528e-be45-7473-03e7f39479b7', 'ultimate-goal', '{"en":"Inspire Award winners","ro":"Câștigători Inspire Award"}'::jsonb, '{"en":"Romania Qualifying Tournament #3","ro":"Turneu de calificare #3"}'::jsonb, 'ROABBUQT3', null, 'Inspire'),
  ('67bb6f5d-5bc1-a81f-2140-66d683d47eec', 'skystone', '{"en":"Think Award, 2nd place","ro":"Think Award, locul 2"}'::jsonb, '{"en":"Romania Moldova Regional","ro":"Regionala Moldova"}'::jsonb, null, null, 'Think'),
  ('0d60a4ce-584b-83b3-be39-232c4649e269', 'rover-ruckus', '{"en":"Finalist","ro":"Finalist"}'::jsonb, '{"en":"Dean’s List","ro":"Dean’s List"}'::jsonb, null, null, null),
  ('845994e9-5a49-db8e-e7cd-8a7484593d1c', 'rover-ruckus', '{"en":"Finalists","ro":"Finaliști"}'::jsonb, '{"en":"Romania National Championship","ro":"Campionatul Național"}'::jsonb, null, null, null),
  ('a72c4b96-c5f8-c777-ad2a-beef4097f817', 'rover-ruckus', '{"en":"Control Award winners","ro":"Câștigători Control Award"}'::jsonb, '{"en":"Romania Moldova Regional","ro":"Regionala Moldova"}'::jsonb, null, null, 'Control'),
  ('f9dbd36f-441d-1b92-b499-899fc4e4b176', 'rover-ruckus', '{"en":"Winners","ro":"Câștigători"}'::jsonb, '{"en":"Romania Moldova Regional","ro":"Regionala Moldova"}'::jsonb, null, null, 'Winning alliance')
on conflict (id) do nothing;

-- projects: 6
insert into public.projects (id, slug, name, summary, logo, icon, external, stats, body, facts, photos, partners, sort) values
  ('focsani-tech-challenge', 'focsani-tech-challenge', '{"en":"Focșani Tech Challenge","ro":"Focșani Tech Challenge"}'::jsonb, '{"en":"A league meet we organise every year to bring the teams from our area to our town.","ro":"O etapă de ligă pe care o organizăm în fiecare an, ca să aducem echipele din zonă în orașul nostru."}'::jsonb, null, null, null, '[]'::jsonb, '{"en":[],"ro":[]}'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 0),
  ('brick-by-brick-school', 'brick-by-brick-school', '{"en":"Brick By Brick School","ro":"Brick By Brick School"}'::jsonb, '{"en":"Our structured preparation programme for new recruits.","ro":"Programul nostru structurat de pregătire pentru recruți."}'::jsonb, null, null, null, '[]'::jsonb, '{"en":[],"ro":[]}'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 1),
  ('brickbot-caravan', 'brickbot-caravan', '{"en":"BrickBot Caravan","ro":"BrickBot Caravan"}'::jsonb, '{"en":"A series of visits and presentations in the schools of our town.","ro":"O serie de vizite și prezentări în școlile din orașul nostru."}'::jsonb, null, null, null, '[]'::jsonb, '{"en":[],"ro":[]}'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 2),
  ('first-steps-into-steam', 'first-steps-into-steam', '{"en":"FIRST Step Into STEAM","ro":"FIRST Step Into STEAM"}'::jsonb, '{"en":"Technical and non-technical workshops that introduce secondary school students from rural areas to STEAM education.","ro":"Ateliere tehnice și non-tehnice prin care le prezentăm educația STEAM elevilor de gimnaziu din mediul rural."}'::jsonb, null, null, null, '[]'::jsonb, '{"en":[],"ro":[]}'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 3),
  ('ftc-sparks', 'ftc-sparks', '{"en":"FTC Sparks","ro":"FTC Sparks"}'::jsonb, '{"en":"Online meetups with teams from all over the world, where we share our experiences and perspectives.","ro":"Întâlniri online cu echipe din toată lumea, în care ne împărtășim experiențele și perspectivele."}'::jsonb, null, null, null, '[]'::jsonb, '{"en":[],"ro":[]}'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 4),
  ('brickdocs', 'brickdocs', '{"en":"BrickDocs","ro":"BrickDocs"}'::jsonb, '{"en":"Our documentation platform, where we collect everything we know.","ro":"Platforma noastră de documentație, unde adunăm tot ce știm."}'::jsonb, null, null, 'https://docs.brickbot.ro', '[]'::jsonb, '{"en":[],"ro":[]}'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 5)
on conflict (id) do nothing;

-- blog_topics: 9
insert into public.blog_topics (id, slug, name, sort) values
  ('competition', 'competition', '{"en":"Competition recaps","ro":"Competiții"}'::jsonb, 0),
  ('engineering', 'engineering', '{"en":"Engineering","ro":"Inginerie"}'::jsonb, 1),
  ('programming', 'programming', '{"en":"Programming","ro":"Programare"}'::jsonb, 2),
  ('design', 'design', '{"en":"Design","ro":"Design"}'::jsonb, 3),
  ('outreach', 'outreach', '{"en":"Outreach","ro":"Outreach"}'::jsonb, 4),
  ('sponsors', 'sponsors', '{"en":"Sponsors","ro":"Sponsori"}'::jsonb, 5),
  ('media', 'media', '{"en":"Media","ro":"Media"}'::jsonb, 6),
  ('team-life', 'team-life', '{"en":"Team life","ro":"Viața în echipă"}'::jsonb, 7),
  ('announcements', 'announcements', '{"en":"Announcements","ro":"Anunțuri"}'::jsonb, 8)
on conflict (id) do nothing;

-- timeline_milestones: 6
insert into public.timeline_milestones (id, occurred_on, title, text, image) values
  ('2016-team-15996-is-born', '2016', '{"en":"Team #15996 is born","ro":"Se naște echipa #15996"}'::jsonb, '{"en":"Students at “Unirea” National College start the first FIRST Tech Challenge team in Vrancea county.","ro":"Elevi de la Colegiul Național „Unirea” pornesc prima echipă FIRST Tech Challenge din județul Vrancea."}'::jsonb, null),
  ('2019-national-finalists', '2019', '{"en":"National finalists","ro":"Finaliști la Național"}'::jsonb, '{"en":"In Rover Ruckus we reach the final of the Romania National Championship, win the Romania Moldova Regional and have a Dean’s List finalist.","ro":"În Rover Ruckus ajungem în finala Campionatului Național, câștigăm Regionala Moldova și avem un finalist Dean’s List."}'::jsonb, null),
  ('2021-inspire-award', '2021', '{"en":"Inspire Award","ro":"Inspire Award"}'::jsonb, '{"en":"The top award in FTC, at a Romanian qualifying tournament, plus the Innovate Award, 2nd place, at the National Championship.","ro":"Cel mai important premiu din FTC, la un turneu de calificare, plus locul 2 la Innovate Award la Campionatul Național."}'::jsonb, null),
  ('2023-our-second-dean-s-list-finalist', '2023', '{"en":"Our second Dean’s List Finalist","ro":"Al doilea Dean’s List Finalist"}'::jsonb, '{"en":"In POWERPLAY one of our members reaches the Dean’s List finals.","ro":"În POWERPLAY unul dintre membrii noștri ajunge în finala Dean’s List."}'::jsonb, null),
  ('2025-abroad-in-schools-and-a-cup', '2025', '{"en":"Abroad, in schools, and a cup","ro":"În străinătate, în școli și o cupă"}'::jsonb, '{"en":"The Innovate Award, 2nd place, at the Italy Championship, robotics lessons in Focșani secondary schools, and the SparkHope Robotics Cup title.","ro":"Locul 2 la Innovate Award la Campionatul Italiei, lecții de robotică în școlile gimnaziale din Focșani și titlul la SparkHope Robotics Cup."}'::jsonb, null),
  ('2026-world-championship', '2026', '{"en":"World championship","ro":"Campionatul Mondial"}'::jsonb, '{"en":"DECODE takes us to the FIRST Championship in Houston: division finalists, Design Award 2nd place, and a season in the world’s top 10.","ro":"DECODE ne duce la Campionatul Mondial FIRST din Houston: finaliști de divizie, locul 2 la Design Award și un sezon în top 10 mondial."}'::jsonb, null)
on conflict (id) do nothing;

-- team_page: 1
insert into public.team_page (id, mission, drive, "values", students_do, team_photo) values
  (1, '{"en":"Our goal is simple: build a robot that can compete with anyone, and use it to get more young people in Vrancea into science and engineering. Four things keep us going.","ro":"Scopul nostru e simplu: un robot care să se poată bate cu oricine și, prin el, mai mulți tineri din Vrancea atrași de știință și inginerie. Patru lucruri ne țin în priză."}'::jsonb, '{"en":"High-school students from Focșani who build a competition robot every year, and everything around it, with nobody doing it for them.","ro":"Liceeni din Focșani care construiesc în fiecare an un robot de competiție, și tot ce ține de el, fără ca altcineva să o facă în locul lor."}'::jsonb, '[{"name":{"en":"Outreach","ro":"Outreach"},"line":{"en":"A robot is the best excuse to get kids curious. We take ours into schools and public events every year.","ro":"Un robot e cea mai bună scuză ca să-i faci pe copii curioși. Îl ducem în școli și la evenimente publice în fiecare an."}},{"name":{"en":"Creativity","ro":"Creativitate"},"line":{"en":"Every game is new, so every robot starts from a blank page. The weird ideas are usually the good ones.","ro":"Fiecare joc e nou, deci fiecare robot pornește de la o foaie albă. Ideile ciudate sunt de obicei cele bune."}},{"name":{"en":"Ambition","ro":"Ambiție"},"line":{"en":"We aim for the world stage, and in 2026 we got there.","ro":"Țintim scena mondială, iar în 2026 am ajuns acolo."}},{"name":{"en":"Team spirit","ro":"Spirit de echipă"},"line":{"en":"Older members teach newer ones, and nobody wins or loses alone.","ro":"Cei mai vechi îi învață pe cei noi și nimeni nu câștigă sau pierde singur."}}]'::jsonb, '{"en":"Nobody here is just “on the team”. In a season, our members:\n\n- design parts in CAD, then machine, print and assemble them\n- write the code that drives the robot, autonomous routines included\n- drive it under pressure, in front of a full hall\n- write and design an engineering portfolio judged against teams from all over the world\n- run our social media, shoot photo and video, and design everything you see from us\n- organise events, teach robotics to primary-school kids and pitch to sponsors","ro":"Nimeni nu e aici doar „în echipă”. Într-un sezon, membrii noștri:\n\n- proiectează piese în CAD, apoi le prelucrează, le printează și le asamblează\n- scriu codul care conduce robotul, inclusiv rutinele autonome\n- îl pilotează sub presiune, în fața unei săli pline\n- scriu și designează un portofoliu de inginerie jurizat alături de echipe din toată lumea\n- se ocupă de social media, fac foto și video și designează tot ce vezi de la noi\n- organizează evenimente, predau robotică copiilor de la primară și prezintă echipa sponsorilor"}'::jsonb, 'seasons/biobuzz/team-photo.webp')
on conflict (id) do nothing;

-- impact_numbers: 4
insert into public.impact_numbers (id, value, suffix, label, sort) values
  ('years', null, '', '{"en":"Years active","ro":"Ani de activitate"}'::jsonb, 0),
  ('awards', null, '', '{"en":"Awards won","ro":"Premii câștigate"}'::jsonb, 1),
  ('reached', null, '', '{"en":"People reached","ro":"Persoane atinse"}'::jsonb, 2),
  ('events', null, '', '{"en":"Outreach events","ro":"Evenimente de impact"}'::jsonb, 3)
on conflict (id) do nothing;

-- join_page: 1
insert into public.join_page (id, requirements) values
  (1, '{"en":"- You study at “Unirea” National College in Focșani.\n- You’re at least 13 years old.\n- That’s it. No prior experience needed: you start as a recruit and we teach you the rest.","ro":"- Înveți la Colegiul Național „Unirea” din Focșani.\n- Ai cel puțin 13 ani.\n- Atât. Nu ai nevoie de experiență: începi ca recrut și te învățăm noi restul."}'::jsonb)
on conflict (id) do nothing;

-- departments: 7
insert into public.departments (id, name, description, photos, sort) values
  ('assembly-3d-design', '{"en":"Assembly & 3D design","ro":"Asamblare și proiectare 3D"}'::jsonb, '{"en":"Design the robot in CAD, then cut, print and bolt it together. If you like taking things apart, start here.","ro":"Proiectezi robotul în CAD, apoi îl tai, îl printezi și îl înșurubezi. Dacă îți place să desfaci lucruri, începe de aici."}'::jsonb, '[]'::jsonb, 0),
  ('programming', '{"en":"Programming","ro":"Programare"}'::jsonb, '{"en":"Write the code that drives the robot, from the driver controls to the autonomous period.","ro":"Scrii codul care conduce robotul, de la controlul pilotului la perioada autonomă."}'::jsonb, '[]'::jsonb, 1),
  ('events', '{"en":"Events","ro":"Evenimente"}'::jsonb, '{"en":"Plan our stands, school visits and meetups, and make them run on the day.","ro":"Plănuiești standurile, vizitele în școli și întâlnirile și le faci să meargă în ziua respectivă."}'::jsonb, '[]'::jsonb, 2),
  ('social-media', '{"en":"Social media","ro":"Social media"}'::jsonb, '{"en":"Tell the team’s story on Instagram, TikTok, Facebook and LinkedIn.","ro":"Spui povestea echipei pe Instagram, TikTok, Facebook și LinkedIn."}'::jsonb, '[]'::jsonb, 3),
  ('graphic-design', '{"en":"Graphic design","ro":"Design grafic"}'::jsonb, '{"en":"Shirts, posters, the engineering portfolio, the robot’s livery: if it has our logo on it, design touched it.","ro":"Tricouri, afișe, portofoliul de inginerie, grafica robotului: dacă are logo-ul nostru, a trecut pe la design."}'::jsonb, '[]'::jsonb, 4),
  ('photo-video', '{"en":"Photo & video","ro":"Foto și video"}'::jsonb, '{"en":"Shoot competitions, edit reels and the season’s videos.","ro":"Fotografiezi competițiile, montezi reel-uri și videoclipurile sezonului."}'::jsonb, '[]'::jsonb, 5),
  ('fundraising', '{"en":"Fundraising","ro":"Fundraising"}'::jsonb, '{"en":"Find sponsors, pitch the team and manage the partnerships that pay for the season.","ro":"Găsești sponsori, prezinți echipa și te ocupi de parteneriatele care plătesc sezonul."}'::jsonb, '[]'::jsonb, 6)
on conflict (id) do nothing;

-- gallery_items: 8
insert into public.gallery_items (id, kind, key, youtube_id, width, height, season_id, date, featured, alt, caption) values
  ('027d8515-134f-e6b7-d534-93ae513089f8', 'photo', 'site/home/hero.webp', null, 1616, 1080, 'decode', '2026-03-01', true, '{"en":"BrickBot students in yellow shirts cheering with their arms up","ro":"Elevii BrickBot în tricouri galbene, aclamând cu brațele ridicate"}'::jsonb, '{"en":"Romania National Championship, March 2026","ro":"Campionatul Național, martie 2026"}'::jsonb),
  ('6a676a71-df85-8ddc-466b-c9651f9a5983', 'photo', 'seasons/decode/team-photo.webp', null, 960, 640, 'decode', '2026-05-01', false, '{"en":"The team with the robot and a Romanian flag in front of the FIRST Tech Challenge stage","ro":"Echipa cu robotul și un steag al României în fața scenei FIRST Tech Challenge"}'::jsonb, '{"en":"FIRST Championship, Houston, May 2026","ro":"Campionatul Mondial FIRST, Houston, mai 2026"}'::jsonb),
  ('18e4943c-d116-4a2d-ca63-103050e3ca1f', 'photo', 'gallery/decode/worlds-practice-field.webp', null, 1600, 1069, 'decode', '2026-04-01', false, '{"en":"The robot on a practice field while the team watches from the edge","ro":"Robotul pe un teren de antrenament, cu echipa privind de pe margine"}'::jsonb, '{"en":"Practice field at the FIRST Championship","ro":"Teren de antrenament la Campionatul Mondial"}'::jsonb),
  ('2da371a1-6c18-fdc6-e112-9879b45953cc', 'photo', 'site/join/sparkhope-2025.webp', null, 1280, 851, 'into-the-deep', '2025-08-01', true, '{"en":"The team cheering in front of the SparkHope Robotics Cup stage","ro":"Echipa aclamând în fața scenei SparkHope Robotics Cup"}'::jsonb, '{"en":"SparkHope Robotics Cup winners, August 2025","ro":"Câștigătorii SparkHope Robotics Cup, august 2025"}'::jsonb),
  ('fa9d09a6-6caf-6df7-2ce9-3bd0b0c6a25a', 'photo', 'site/home/schools-classroom.webp', null, 1280, 960, 'into-the-deep', '2025-05-01', false, '{"en":"Team members with a class and their teacher, showing a robot in a school classroom","ro":"Membri ai echipei cu o clasă și profesoara lor, prezentând un robot într-o sală de clasă"}'::jsonb, '{"en":"BrickBot in Schools, May 2025","ro":"BrickBot în școli, mai 2025"}'::jsonb),
  ('bfd5b8b2-7ca8-f61c-d1b2-55a51d351892', 'photo', 'site/home/schools-video.webp', null, 1280, 854, 'into-the-deep', '2025-05-01', false, '{"en":"Two team members presenting a robot video to a class of young pupils","ro":"Doi membri ai echipei prezentând un video cu robotul unei clase de elevi mici"}'::jsonb, '{"en":"BrickBot in Schools, May 2025","ro":"BrickBot în școli, mai 2025"}'::jsonb),
  ('48b6f642-aea6-848e-c7aa-9c1db8113ad2', 'photo', 'site/home/joy-in-motion.webp', null, 1680, 1120, null, null, false, '{"en":"Children trying the robots at the team’s outdoor stand in Focșani","ro":"Copii încercând roboții la standul echipei, în aer liber, în Focșani"}'::jsonb, '{"en":"Our stand at a public event in Focșani","ro":"Standul nostru la un eveniment public din Focșani"}'::jsonb),
  ('50151afa-fdfc-6556-b8b0-3068a089d2b5', 'photo', 'seasons/biobuzz/team-photo.webp', null, 1600, 1066, 'biobuzz', '2026-09-01', false, '{"en":"The 2026–27 team on the steps of “Unirea” National College","ro":"Echipa 2026–27 pe treptele Colegiului Național „Unirea”"}'::jsonb, '{"en":"The 2026–27 team","ro":"Echipa 2026–27"}'::jsonb)
on conflict (id) do nothing;

-- sponsor_tiers: 5
insert into public.sponsor_tiers (id, name, amount, benefits, sort) values
  ('bronze', '{"en":"Bronze","ro":"Bronz"}'::jsonb, 200, 2, 0),
  ('silver', '{"en":"Silver","ro":"Argint"}'::jsonb, 500, 3, 1),
  ('gold', '{"en":"Gold","ro":"Aur"}'::jsonb, 1000, 4, 2),
  ('diamond', '{"en":"Diamond","ro":"Diamant"}'::jsonb, 2000, 5, 3),
  ('ultimate', '{"en":"Ultimate","ro":"Ultimate"}'::jsonb, 3000, 7, 4)
on conflict (id) do nothing;

-- sponsor_benefits: 7
insert into public.sponsor_benefits (id, text, sort) values
  ('09187d3c-e21f-27da-6961-471bc76adc1c', '{"en":"Post on our social media","ro":"Postare pe rețelele noastre"}'::jsonb, 0),
  ('8d3515e0-3f81-08c1-9a93-5d77c6056d85', '{"en":"Logo in our engineering portfolio","ro":"Logo în portofoliul de inginerie"}'::jsonb, 1),
  ('d5d55f05-8a68-b124-5a0d-8e7532f7fea1', '{"en":"Logo on our website","ro":"Logo pe site-ul nostru"}'::jsonb, 2),
  ('bc480596-323f-e16e-78bc-9c6b7f5a7aaf', '{"en":"Logo on our roll-up banner","ro":"Logo pe roll-up-ul echipei"}'::jsonb, 3),
  ('a445bdc4-4b50-98d3-dcd6-dbbdaa4b5f62', '{"en":"Logo on the robot","ro":"Logo pe robot"}'::jsonb, 4),
  ('4b99887b-72af-c131-bf05-4b1cfcebfca9', '{"en":"Logo on our team shirts","ro":"Logo pe tricourile echipei"}'::jsonb, 5),
  ('aac4154e-7ac1-c292-a11c-17dcb95c5f46', '{"en":"Merch with your logo","ro":"Merch cu logo-ul tău"}'::jsonb, 6)
on conflict (id) do nothing;

-- sponsors: 22
insert into public.sponsors (id, name, logo, website, season_id, tier_id) values
  ('micromet', 'Micromet', 'sponsors/micromet.svg', 'https://www.micromet.ro/', 'decode', 'diamond'),
  ('primaria', 'Primăria Municipiului Focșani', 'sponsors/primaria.webp', 'https://www.focsani.info', 'decode', 'ultimate'),
  ('vivacredit', 'Viva Credit', 'sponsors/vivacredit.webp', 'https://vivacredit.ro', 'decode', 'ultimate'),
  ('unior', 'Unior', 'sponsors/unior.png', 'https://sculeserioase.ro', 'decode', 'diamond'),
  ('autovip', 'Autovip', 'sponsors/autovip.webp', 'https://autoviptransfer.ro', 'decode', 'diamond'),
  ('asociatia-uniristii', 'Asociația Uniriștii', 'sponsors/asociatia-uniristii.webp', 'http://uniristii.lufo.ro/index.php', 'decode', 'diamond'),
  ('gm-extractions', 'GM Extractions', 'sponsors/gm-extractions.png', '', 'decode', 'gold'),
  ('romans', 'Romans', 'sponsors/romans.png', 'https://romans.ro', 'decode', 'gold'),
  ('aviputna', 'Aviputna', 'sponsors/aviputna.webp', 'https://aviputna.ro', 'decode', 'silver'),
  ('banca-transilvania', 'Banca Transilvania', 'sponsors/banca-transilvania.webp', 'https://www.bancatransilvania.ro', 'decode', 'silver'),
  ('ceproinv', 'Ceproinv', 'sponsors/ceproinv.webp', 'https://ceproinv.ro', 'decode', 'silver'),
  ('deepserv', 'Deepserv', 'sponsors/deepserv.webp', 'https://deep-serv.ro/wp/', 'decode', 'silver'),
  ('dentrust', 'Dentrust', 'sponsors/dentrust.webp', 'https://dentrust.ro', 'decode', 'silver'),
  ('dr-de-zambete', 'Dr. de Zâmbete', 'sponsors/dr-de-zambete.webp', 'https://doctordezambete.ro/', 'decode', 'silver'),
  ('electric-srl', 'Electric SRL', 'sponsors/electric-srl.webp', 'https://www.electricsrl.ro', 'decode', 'silver'),
  ('ravenol', 'Ravenol', 'sponsors/ravenol.webp', 'https://www.ravenol.ro/', 'decode', 'silver'),
  ('cdp-smart', 'CDP Smart', 'sponsors/cdp-smart.webp', 'https://cdpsmart.ro', 'decode', 'bronze'),
  ('dentexcel', 'Dentexcel', 'sponsors/dentexcel.webp', 'https://www.hyperclinicadentexcel.ro', 'decode', 'bronze'),
  ('il-gusto', 'Il Gusto', 'sponsors/il-gusto.webp', 'https://ilgusto.ro', 'decode', 'bronze'),
  ('novagym', 'Nova Gym', 'sponsors/novagym.webp', 'https://www.novagym.ro/', 'decode', 'bronze'),
  ('scorpion', 'Scorpion', 'sponsors/scorpion.webp', 'https://scoalascorpion.ro', 'decode', 'bronze'),
  ('termofutura', 'Termofutura', 'sponsors/termofutura.webp', 'https://www.termofutura.ro', 'decode', 'bronze')
on conflict (id) do nothing;

-- support_docs: 1
insert into public.support_docs (id, contract, contract_text) values
  (1, null, '{"en":"1. **Get in touch.** Tell us which package you’re thinking of, or what you’d like to offer instead.\n2. **We send the contract.** A sponsorship contract between your company and Asociația BrickBot, with the benefits written in.\n3. **Sign and transfer.** Payment goes to the association’s account at Banca Transilvania. No middlemen.\n4. **We deliver, all season.** Your logo goes on everything your package covers, and we keep you posted from every competition.","ro":"1. **Ne scrii.** Spune-ne la ce pachet te gândești sau ce ai vrea să oferi în schimb.\n2. **Îți trimitem contractul.** Un contract de sponsorizare între firma ta și Asociația BrickBot, cu beneficiile trecute în el.\n3. **Semnezi și faci transferul.** Plata ajunge în contul asociației de la Banca Transilvania. Fără intermediari.\n4. **Livrăm tot sezonul.** Logo-ul tău apare peste tot unde prevede pachetul, iar noi te ținem la curent de la fiecare competiție."}'::jsonb)
on conflict (id) do nothing;

-- home_hero: 1
insert into public.home_hero (id, tagline, intro, media_type, media, poster) values
  (1, '{"en":"We build our future brick by brick!","ro":"Ne construim viitorul cărămidă cu cărămidă!"}'::jsonb, '{"en":"BrickBot is the robotics team of “Unirea” National College in Focșani, and the first FIRST Tech Challenge team in Vrancea county. Every season we design, build and program a new robot, and we run everything around it ourselves: events, design, photo and video, fundraising.","ro":"BrickBot este echipa de robotică a Colegiului Național „Unirea” din Focșani și prima echipă FIRST Tech Challenge din județul Vrancea. În fiecare sezon proiectăm, construim și programăm un robot nou și ne ocupăm singuri de tot ce ține de el: evenimente, design, foto-video, strângere de fonduri."}'::jsonb, 'image', 'site/home/hero.webp', null)
on conflict (id) do nothing;

-- faq_items: 5
insert into public.faq_items (id, question, answer, sort) values
  ('3b09e8db-c355-1a2b-62b0-4a298c03ee60', '{"en":"Who are we signing with?","ro":"Cu cine semnăm?"}'::jsonb, '{"en":"Asociația BrickBot, the NGO that runs the team (CIF 50846996). Every sponsorship and donation goes to the association, under a written contract.","ro":"Cu Asociația BrickBot, ONG-ul care administrează echipa (CIF 50846996). Fiecare sponsorizare și donație merge către asociație, pe bază de contract scris."}'::jsonb, 0),
  ('b4093ada-b060-aa1b-d2c3-e9cf4a6a9811', '{"en":"How does a sponsorship work?","ro":"Cum funcționează o sponsorizare?"}'::jsonb, '{"en":"You pick a package, or offer products or services instead, and we sign a sponsorship contract between your company and Asociația BrickBot. Write to contact@brickbot.ro and we’ll send you the details.","ro":"Alegi un pachet sau oferi produse ori servicii, iar noi semnăm un contract de sponsorizare între firma ta și Asociația BrickBot. Scrie-ne la contact@brickbot.ro și îți trimitem detaliile."}'::jsonb, 1),
  ('7bc67332-0b35-c99d-3363-36de93ed8f88', '{"en":"Where does the money go?","ro":"Pe ce se duc banii?"}'::jsonb, '{"en":"Into the season: robot parts and tools, field elements to practise on, competition registration fees, and travel to events in Romania and abroad. Our Partner page breaks down last season’s spending, category by category.","ro":"Pe sezon: piese și scule pentru robot, elemente de teren pentru antrenamente, taxe de înscriere la competiții și drumuri la evenimente din țară și din străinătate. Pe pagina de parteneriate găsești cheltuielile sezonului trecut, pe categorii."}'::jsonb, 2),
  ('4d7bbddd-1ae5-3003-7f3b-fc8e4c117ccb', '{"en":"Can we help without money?","ro":"Putem ajuta și fără bani?"}'::jsonb, '{"en":"Yes. You can sponsor with products or services, host a workshop for our team, or invite us and the robot to your school or event.","ro":"Da. Poți sponsoriza cu produse sau servicii, poți ține un atelier pentru echipa noastră sau ne poți invita cu robotul la școala sau evenimentul tău."}'::jsonb, 3),
  ('90a1978a-b2ff-bc61-aee5-804d0fc4ef56', '{"en":"What is FIRST Tech Challenge?","ro":"Ce este FIRST Tech Challenge?"}'::jsonb, '{"en":"A worldwide robotics competition for students aged 12 to 18. Each September a new game is announced, and teams have a few months to design, build and program a robot to play it. In Romania, FTC is run by Nație prin Educație.","ro":"O competiție internațională de robotică pentru elevi între 12 și 18 ani. În fiecare septembrie se anunță un joc nou, iar echipele au câteva luni să proiecteze, să construiască și să programeze un robot care să-l joace. În România, FTC este organizat de Nație prin Educație."}'::jsonb, 4)
on conflict (id) do nothing;

-- form230_callout: 1
insert into public.form230_callout (id, starts_on, ends_on, text, link) values
  (1, '2027-01-01', '2027-05-25', '{"en":"Redirect 3.5% of your income tax to BrickBot with Form 230, until 25 May.","ro":"Redirecționează 3,5% din impozitul pe venit către BrickBot prin Formularul 230, până pe 25 mai."}'::jsonb, 'https://formular230.ro/asociatia-brickbot')
on conflict (id) do nothing;

-- press_kit: 1
insert into public.press_kit (id, marks, photos, short_description, long_description, contact_email) values
  (1, '{"logoSvgDark":"brand/logo.svg","logoSvgLight":"brand/logo-black.svg","logoPngDark":null,"logoPngLight":null,"wordmarkSvgDark":"brand/wordmark.svg","wordmarkSvgLight":"brand/wordmark-black.svg","wordmarkPngDark":null,"wordmarkPngLight":null}'::jsonb, '[{"id":"site-home-hero","kind":"team","file":"site/home/hero.webp","alt":{"en":"Celebrating at the 2026 Romania National Championship","ro":"Bucurie la Campionatul Național 2026"}},{"id":"seasons-decode-team-photo","kind":"team","file":"seasons/decode/team-photo.webp","alt":{"en":"The team at the 2026 FIRST Championship","ro":"Echipa la Campionatul Mondial FIRST 2026"}},{"id":"gallery-decode-worlds-practice-field","kind":"robot","file":"gallery/decode/worlds-practice-field.webp","alt":{"en":"The DECODE robot on a practice field in Houston","ro":"Robotul DECODE pe un teren de antrenament în Houston"}},{"id":"seasons-biobuzz-team-photo","kind":"team","file":"seasons/biobuzz/team-photo.webp","alt":{"en":"The 2026–27 team","ro":"Echipa 2026–27"}}]'::jsonb, '{"en":"BrickBot (FTC team #15996) is the FIRST Tech Challenge robotics team from Focșani, Romania, with members mainly from “Unirea” National College. Founded in 2016 as the first FTC team in Vrancea county, it finished the 2025–26 season in the world’s top 10 and as a division finalist at the FIRST Championship in Houston.","ro":"BrickBot (echipa FTC #15996) este echipa de robotică FIRST Tech Challenge din Focșani, România, cu membri în principal de la Colegiul Național „Unirea”. Înființată în 2016 ca prima echipă FTC din județul Vrancea, a încheiat sezonul 2025–26 în top 10 mondial și ca finalistă de divizie la Campionatul Mondial FIRST din Houston."}'::jsonb, '{"en":"BrickBot (FTC team #15996) is the FIRST Tech Challenge robotics team from Focșani, Romania, with members mainly from “Unirea” National College, and the first FTC team in Vrancea county. Since 2016, its high-school students have designed, built and programmed a new competition robot every season, and run everything around it themselves: events, graphic design, photo and video, social media and fundraising.\n\nIn the 2025–26 DECODE season the team reached the FIRST Championship in Houston, where it was a division finalist alliance and won 2nd place for the Design Award, finishing the season in the world’s top 10. Earlier results include the SparkHope Robotics Cup title (2025), the Innovate Award, 2nd place, at the Italy Championship (2025) and an Inspire Award in Romania (2021).\n\nThe team also teaches robotics in Focșani secondary schools and runs stands at public events. It is run legally by Asociația BrickBot, a Romanian NGO (CIF 50846996).","ro":"BrickBot (echipa FTC #15996) este echipa de robotică FIRST Tech Challenge din Focșani, România, cu membri în principal de la Colegiul Național „Unirea”, și prima echipă FTC din județul Vrancea. Din 2016, liceenii din echipă proiectează, construiesc și programează în fiecare sezon un robot de competiție nou și se ocupă singuri de tot ce ține de el: evenimente, design grafic, foto-video, social media și strângere de fonduri.\n\nÎn sezonul 2025–26 DECODE, echipa a ajuns la Campionatul Mondial FIRST din Houston, unde a fost alianță finalistă a diviziei și a câștigat locul 2 la Design Award, încheind sezonul în top 10 mondial. Printre rezultatele anterioare se numără titlul la SparkHope Robotics Cup (2025), locul 2 la Innovate Award la Campionatul Italiei (2025) și un Inspire Award în România (2021).\n\nEchipa predă și robotică în școlile gimnaziale din Focșani și are standuri la evenimente publice. Din punct de vedere legal, este administrată de Asociația BrickBot, ONG înregistrat în România (CIF 50846996)."}'::jsonb, 'contact@brickbot.ro')
on conflict (id) do nothing;

-- site_settings: 1
insert into public.site_settings (id, email, address, maps_embed, maps_link, association_name, cif, bank, branch, iban, iban_ron, natie_bar) values
  (1, 'contact@brickbot.ro', '{"en":"15 Cezar Bolliac Street, Focșani, Vrancea, Romania","ro":"Str. Cezar Bolliac nr. 15, Focșani, Vrancea, România"}'::jsonb, 'https://www.google.com/maps?q=Strada%20Cezar%20Bolliac%2015%2C%20Foc%C8%99ani%2C%20Romania&output=embed', 'https://www.google.com/maps/search/?api=1&query=Strada%20Cezar%20Bolliac%2015%2C%20Foc%C8%99ani%2C%20Romania', 'Asociația BrickBot', '50846996', 'Banca Transilvania', '{"en":"Focșani branch","ro":"Sucursala Focșani"}'::jsonb, 'RO05BTRLEURCRT0690572901', 'RO55BTRLRONCRT0690572901', 'external/natie-prin-educatie.svg')
on conflict (id) do nothing;

-- social_links: 8
insert into public.social_links (network, url, sort) values
  ('website', 'https://brickbot.ro/en', 0),
  ('instagram', 'https://instagram.com/brickbotcnu', 1),
  ('facebook', 'https://facebook.com/brickbotcnu', 2),
  ('tiktok', 'https://tiktok.com/@brickbotcnu', 3),
  ('linkedin', 'https://linkedin.com/company/brickbot', 4),
  ('email', 'mailto:contact@brickbot.ro', 5),
  ('youtube', 'https://youtube.com/channel/UCRpA5UNXSZDl2GmPt_E91ew', 6),
  ('github', 'https://github.com/BrickBot15996', 7)
on conflict (network) do nothing;

-- link_cards: 3
insert into public.link_cards (id, title, display_url, url, icon, highlighted, starts_on, ends_on, sort, image, image_position, note) values
  ('52568d39-d7fd-30b7-e8b7-1566200c5d98', 'Join our global mentorship program, BrickBot Academy!', 'brickbot.ro/academy', 'https://brickbot.ro/academy', null, true, null, null, 0, 'site/home/schools-classroom.webp', '50% 35%', 'Our global mentorship program.'),
  ('edce210e-adcb-1201-2bd8-0c9585c357c1', 'Support BrickBot through a secure online donation!', 'brickbot.ro/en/donate', 'https://brickbot.ro/en/donate', null, false, null, null, 1, null, null, null),
  ('aafac1ea-dd4f-ac06-af82-cfcac24f07d5', 'Redirect 3.5% of your income tax to help BrickBot!', 'brickbot.ro/formular230', 'https://brickbot.ro/formular230', 'links/icons/form-230.svg', false, '2027-01-01', '2027-05-24', 2, null, null, null)
on conflict (id) do nothing;

-- short_urls: 6
insert into public.short_urls (slug, url) values
  ('apply', 'https://forms.gle/kr4LBrLzFzvTW4S18'),
  ('academy', 'https://forms.gle/16HcqxaW3yd2SXBd7'),
  ('submit-portfolio', 'https://forms.gle/YGcVdcwkANbtqKNs5'),
  ('formular230', 'https://formular230.ro/asociatia-brickbot'),
  ('stripe', 'https://donate.stripe.com/00w6oI2wK5wBfQT0Sw5J602'),
  ('docs', 'https://docs.brickbot.ro')
on conflict (slug) do nothing;


-- ───────────────────────── donation site: PLACEHOLDER catalogue and donations (dev only) ─────────────────────────
-- Not real needs, prices or donors. Do NOT push this section to production: the owner enters the real catalogue in the CMS.
insert into public.funding_categories (slug, name, sort) values
  ('robot', '{"en": "Robot", "ro": "Robot"}'::jsonb, 1),
  ('competitions', '{"en": "Competitions", "ro": "Competiții"}'::jsonb, 2),
  ('travel', '{"en": "Travel", "ro": "Deplasări"}'::jsonb, 3),
  ('events', '{"en": "Events we host", "ro": "Evenimente organizate de noi"}'::jsonb, 4),
  ('outreach', '{"en": "Outreach", "ro": "Outreach"}'::jsonb, 5),
  ('workshop', '{"en": "Workshop & team", "ro": "Atelier și echipă"}'::jsonb, 6)
on conflict (slug) do nothing;

insert into public.funding_items (category_id, slug, name, description, image, kind, unit_price_cents, unit_label, quantity, price_cents, offline_cents, status, bought_on, sort, published)
select c.id, v.slug, v.name, v.description, v.image, v.kind, v.unit_price_cents, v.unit_label, v.quantity, v.price_cents, v.offline_cents, v.status, v.bought_on::date, v.sort, true
from (values
  ('drive-motors', 'robot', '{"en": "Drive motors", "ro": "Motoare de deplasare"}'::jsonb, '{"en": "Motors for the drivetrain of this season’s robot.", "ro": "Motoare pentru sistemul de deplasare al robotului din acest sezon."}'::jsonb, 'gallery/working-on-robot.webp', 'unit', 4500, '{"en": "each", "ro": "bucată"}'::jsonb, 8, null::int, 0, 'bought', '2026-10-12', 1),
  ('servos', 'robot', '{"en": "Servos", "ro": "Servomotoare"}'::jsonb, '{"en": "Servos for the arm, claw and other mechanisms.", "ro": "Servomotoare pentru braț, gheară și alte mecanisme."}'::jsonb, null, 'unit', 1800, '{"en": "each", "ro": "bucată"}'::jsonb, 10, null::int, 3000, 'open', null, 2),
  ('control-hub', 'robot', '{"en": "Control Hub", "ro": "Control Hub"}'::jsonb, '{"en": "The robot’s brain: the controller that runs our code.", "ro": "Creierul robotului: controlerul pe care rulează codul nostru."}'::jsonb, 'gallery/robot-on-field.webp', 'single', null::int, null::jsonb, null::int, 62000, 0, 'bought', '2026-11-03', 3),
  ('battery-packs', 'robot', '{"en": "Battery packs", "ro": "Baterii"}'::jsonb, '{"en": "Spare 12 V packs, so the robot never sits out a match.", "ro": "Baterii de rezervă de 12 V, ca robotul să nu piardă niciun meci."}'::jsonb, null, 'unit', 3500, '{"en": "each", "ro": "bucată"}'::jsonb, 6, null::int, 4000, 'open', null, 4),
  ('registration', 'competitions', '{"en": "Competition registration fees", "ro": "Taxe de înscriere la competiții"}'::jsonb, '{"en": "Entry fees for this season’s official events.", "ro": "Taxe de participare la evenimentele oficiale din acest sezon."}'::jsonb, 'gallery/load-robotics.webp', 'single', null::int, null::jsonb, null::int, 60000, 0, 'bought', '2026-12-05', 5),
  ('spare-parts', 'competitions', '{"en": "Spare parts kit for competitions", "ro": "Set de piese de rezervă pentru competiții"}'::jsonb, '{"en": "Parts we carry to every event for quick repairs in the pits.", "ro": "Piese pe care le luăm la fiecare eveniment pentru reparații rapide în zona de pit."}'::jsonb, null, 'single', null::int, null::jsonb, null::int, 90000, 0, 'open', null, 6),
  ('travel-nationals', 'travel', '{"en": "Travel to the national championship", "ro": "Deplasare la campionatul național"}'::jsonb, '{"en": "A seat on the bus for a team member or mentor.", "ro": "Un loc în autocar pentru un membru al echipei sau un mentor."}'::jsonb, 'gallery/worlds-alliance.webp', 'unit', 4000, '{"en": "per seat", "ro": "pe loc"}'::jsonb, 16, null::int, 0, 'open', null, 7),
  ('accommodation', 'travel', '{"en": "Accommodation at events", "ro": "Cazare la evenimente"}'::jsonb, '{"en": "Nights in a hotel or hostel while we compete away from home.", "ro": "Nopți de cazare în timp ce concurăm departe de casă."}'::jsonb, null, 'unit', 3500, '{"en": "per person-night", "ro": "pe persoană-noapte"}'::jsonb, 24, null::int, 0, 'open', null, 8),
  ('team-van', 'travel', '{"en": "Van transport for the robot and tools", "ro": "Transport cu microbuz pentru robot și unelte"}'::jsonb, '{"en": "Moving the robot, the field and the toolboxes to events.", "ro": "Transportul robotului, al terenului și al cutiilor cu unelte la evenimente."}'::jsonb, null, 'single', null::int, null::jsonb, null::int, 70000, 0, 'open', null, 9),
  ('ftc-hosting', 'events', '{"en": "Hosting Focșani Tech Challenge", "ro": "Organizarea Focșani Tech Challenge"}'::jsonb, '{"en": "Venue, referees’ materials, refreshments and prizes for the teams we invite.", "ro": "Sala, materialele pentru arbitri, gustări și premii pentru echipele pe care le invităm."}'::jsonb, 'gallery/balcescu-field.webp', 'single', null::int, null::jsonb, null::int, 90000, 20000, 'open', null, 10),
  ('event-banners', 'events', '{"en": "Banners and signage", "ro": "Bannere și semnalistică"}'::jsonb, '{"en": "Roll-ups and signs for our events and stands.", "ro": "Roll-up-uri și indicatoare pentru evenimentele și standurile noastre."}'::jsonb, null, 'single', null::int, null::jsonb, null::int, 25000, 0, 'open', null, 11),
  ('event-medals', 'events', '{"en": "Medals and certificates", "ro": "Medalii și diplome"}'::jsonb, '{"en": "A keepsake for every participant of our events.", "ro": "O amintire pentru fiecare participant la evenimentele noastre."}'::jsonb, null, 'unit', 600, '{"en": "each", "ro": "bucată"}'::jsonb, 50, null::int, 0, 'open', null, 12),
  ('steam-kits', 'outreach', '{"en": "STEAM kits for village schools", "ro": "Truse STEAM pentru școli din mediul rural"}'::jsonb, '{"en": "A kit so one student can try building and coding hands-on.", "ro": "O trusă cu care un elev poate încerca să construiască și să programeze."}'::jsonb, 'gallery/june-first.webp', 'unit', 2500, '{"en": "per student", "ro": "pe elev"}'::jsonb, 40, null::int, 25000, 'open', null, 13),
  ('caravan-visits', 'outreach', '{"en": "BrickBot Caravan school visits", "ro": "Vizite BrickBot Caravan în școli"}'::jsonb, '{"en": "Transport and materials for one visit to a school.", "ro": "Transport și materiale pentru o vizită într-o școală."}'::jsonb, 'gallery/balcescu-pit.webp', 'unit', 1500, '{"en": "per visit", "ro": "pe vizită"}'::jsonb, 20, null::int, 0, 'open', null, 14),
  ('outreach-materials', 'outreach', '{"en": "Demo materials for workshops", "ro": "Materiale demonstrative pentru ateliere"}'::jsonb, '{"en": "Props and printed material for our public stands and workshops.", "ro": "Recuzită și materiale tipărite pentru standurile și atelierele noastre publice."}'::jsonb, null, 'single', null::int, null::jsonb, null::int, 40000, 0, 'open', null, 15),
  ('filament', 'workshop', '{"en": "3D printer filament", "ro": "Filament pentru imprimanta 3D"}'::jsonb, '{"en": "Material for prototypes and final robot parts.", "ro": "Material pentru prototipuri și piese finale ale robotului."}'::jsonb, null, 'unit', 2000, '{"en": "per kg", "ro": "pe kg"}'::jsonb, 25, null::int, 0, 'open', null, 16),
  ('practice-field', 'workshop', '{"en": "Practice field elements", "ro": "Elemente pentru terenul de antrenament"}'::jsonb, '{"en": "The game elements we need to practice on a field like the real one.", "ro": "Elementele de joc de care avem nevoie ca să ne antrenăm pe un teren ca cel real."}'::jsonb, 'gallery/made-at-cnu.webp', 'single', null::int, null::jsonb, null::int, 130000, 30000, 'open', null, 17),
  ('field-tiles', 'workshop', '{"en": "Field tiles", "ro": "Plăci pentru teren"}'::jsonb, '{"en": "Foam tiles for the practice field floor.", "ro": "Plăci din spumă pentru podeaua terenului de antrenament."}'::jsonb, null, 'unit', 1500, '{"en": "per tile", "ro": "pe placă"}'::jsonb, 24, null::int, 0, 'bought', '2026-11-20', 18),
  ('team-shirts', 'workshop', '{"en": "Team T-shirts", "ro": "Tricouri pentru echipă"}'::jsonb, '{"en": "One shirt per member, worn at every event.", "ro": "Un tricou pentru fiecare membru, purtat la fiecare eveniment."}'::jsonb, null, 'unit', 1200, '{"en": "each", "ro": "bucată"}'::jsonb, 30, null::int, 0, 'open', null, 19),
  ('workshop-tools', 'workshop', '{"en": "Workshop tools and consumables", "ro": "Unelte și consumabile pentru atelier"}'::jsonb, '{"en": "Hand tools, fasteners and wire for day-to-day building.", "ro": "Unelte de mână, elemente de fixare și cabluri pentru construcția de zi cu zi."}'::jsonb, null, 'single', null::int, null::jsonb, null::int, 53000, 0, 'open', null, 20)
) as v (slug, cat, name, description, image, kind, unit_price_cents, unit_label, quantity, price_cents, offline_cents, status, bought_on, sort)
join public.funding_categories c on c.slug = v.cat
on conflict (slug) do nothing;

insert into public.donations (stripe_session_id, amount_cents, item_id, donor_name, locale, created_at)
select v.sid, v.amount, (select id from public.funding_items where slug = v.item), v.name, v.locale, now() - make_interval(days => v.days)
from (values
  ('cs_test_seed_001', 10000, null, 'Andrei', 'ro', 60),
  ('cs_test_seed_002', 4000, null, null, 'en', 58),
  ('cs_test_seed_003', 20000, null, 'Ioana', 'ro', 56),
  ('cs_test_seed_004', 5000, null, 'Radu', 'en', 54),
  ('cs_test_seed_005', 3000, null, null, 'ro', 52),
  ('cs_test_seed_006', 40000, null, 'Vlad', 'en', 50),
  ('cs_test_seed_007', 6000, null, 'Daniela', 'ro', 48),
  ('cs_test_seed_008', 8000, null, null, 'en', 46),
  ('cs_test_seed_009', 2000, null, 'Andrei', 'ro', 44),
  ('cs_test_seed_010', 15000, 'servos', 'Maria', 'en', 42),
  ('cs_test_seed_011', 9000, 'servos', null, 'ro', 40),
  ('cs_test_seed_012', 10000, 'travel-nationals', 'Radu', 'en', 38),
  ('cs_test_seed_013', 16000, 'travel-nationals', 'Elena', 'ro', 36),
  ('cs_test_seed_014', 25000, 'steam-kits', null, 'en', 34),
  ('cs_test_seed_015', 5000, 'steam-kits', 'Daniela', 'ro', 32),
  ('cs_test_seed_016', 3000, 'caravan-visits', 'Tudor', 'en', 30),
  ('cs_test_seed_017', 30000, 'filament', null, 'ro', 28),
  ('cs_test_seed_018', 6000, 'practice-field', 'Maria', 'en', 26),
  ('cs_test_seed_019', 10000, 'practice-field', 'Ioana', 'ro', 24),
  ('cs_test_seed_020', 50000, 'ftc-hosting', null, 'en', 22),
  ('cs_test_seed_021', 12000, 'drive-motors', 'Elena', 'ro', 20),
  ('cs_test_seed_022', 20000, 'control-hub', 'Vlad', 'en', 18),
  ('cs_test_seed_023', 9000, 'team-shirts', null, 'ro', 16),
  ('cs_test_seed_024', 24000, 'battery-packs', 'Tudor', 'en', 14),
  ('cs_test_seed_025', 4000, 'spare-parts', 'Andrei', 'ro', 12)
) as v (sid, amount, item, name, locale, days)
on conflict (stripe_session_id) do nothing;

do $$
declare t text;
begin
  for t in select distinct table_name from public.publish_tables loop
    execute format('alter table public.%I enable trigger trg_audit', t);
  end loop;
end $$;
