-- A second bank account: `iban` stays the EUR account (English pages), `iban_ron` is the RON account (Romanian pages).
-- Nullable: a missing value shows no IBAN on the Romanian pages instead of falling back to the EUR one.
alter table public.site_settings add column iban_ron text check (iban_ron ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$');
update public.site_settings set iban_ron = 'RO55BTRLRONCRT0690572901' where id = 1;
grant select (iban_ron) on public.site_settings to anon;
