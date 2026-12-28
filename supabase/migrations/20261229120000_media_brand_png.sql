-- PNGs uploaded to brand/ stay PNG (the press kit offers them as downloads). Same media key guard as
-- 20261221120000_media_donate_folder.sql with that case added; keep supabase/functions/_shared/keys.ts in step.
create or replace function public.media_row_valid(p_key text, p_kind text, p_widths int[], p_poster text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  segs text[];
  leaf text;
  d text;
  w int;
  name_re constant text := '[a-z0-9]+(-[a-z0-9]+)*';
begin
  if p_key is null or length(p_key) = 0 or length(p_key) > 200 then return false; end if;
  segs := string_to_array(p_key, '/');
  if array_length(segs, 1) < 2 or array_length(segs, 1) > 7 then return false; end if;
  if not (segs[1] = any (array['brand','site','seasons','gallery','blog','sponsors','documents','press','projects','links','external','donate'])) then return false; end if;
  leaf := segs[array_length(segs, 1)];
  for i in 1 .. array_length(segs, 1) - 1 loop
    d := segs[i];
    if d !~ ('^' || name_re || '$') then return false; end if;
  end loop;

  if p_kind = 'image' then
    -- a brand/ PNG is kept as it is, once
    if segs[1] = 'brand' and leaf ~ ('^' || name_re || '\.[a-z0-9]{6}\.png$') then
      return (p_widths is null or cardinality(p_widths) = 0) and p_poster is null;
    end if;
    -- the key is the base; every variant is {key}-{width}.webp
    if leaf !~ ('^' || name_re || '\.[a-z0-9]{6}$') then return false; end if;
    if p_widths is null or cardinality(p_widths) = 0 or cardinality(p_widths) > 4 then return false; end if;
    foreach w in array p_widths loop
      if w is null or w < 1 or w > 2560 then return false; end if;
    end loop;
    if (select count(distinct x) from unnest(p_widths) x) <> cardinality(p_widths) then return false; end if;
    return p_poster is null;
  elsif p_kind = 'svg' or p_kind = 'pdf' then
    if leaf !~ ('^' || name_re || '\.[a-z0-9]{6}\.' || p_kind || '$') then return false; end if;
    return (p_widths is null or cardinality(p_widths) = 0) and p_poster is null;
  elsif p_kind = 'video' then
    if leaf !~ ('^' || name_re || '\.[a-z0-9]{6}\.mp4$') then return false; end if;
    return (p_widths is null or cardinality(p_widths) = 0)
      and (p_poster is null or p_poster = regexp_replace(p_key, '\.mp4$', '.poster.webp'));
  end if;
  return false;
end $$;
