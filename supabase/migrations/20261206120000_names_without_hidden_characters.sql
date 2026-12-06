-- Doctors' names without hidden characters.
--
-- The signup and profile forms now refuse control characters, zero-width
-- characters and the bidi overrides, embeddings and isolates in a name
-- (lib/personName.ts), because they can reorder text so one name reads as
-- another's, and they make a name unfindable: the search column keeps them, so
-- a query typed without them never matches, and a Hebrew name carrying one
-- never matches the registry. Names saved before that rule may still hold some.
--
-- This (1) strips them from the four name columns, (2) cleans the Arabic search
-- columns the same way and collapses the spaces they leave (what the app's
-- normalizeArabic would have produced for the stripped name), and (3) makes the
-- database refuse them from now on, whatever writes the row.
--
-- To see what it will change first (a count, and the names):
--   select id, arabic_full_name, hebrew_full_name from public.doctors
--   where arabic_first_name ~ '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]' or arabic_family_name ~ '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]'
--      or hebrew_first_name ~ '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]' or hebrew_family_name ~ '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]';
--
-- Apply in the Supabase SQL editor. Safe to run more than once.

do $$
declare
  hidden constant text := '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]';
  changed integer;
begin
  update public.doctors set
    arabic_first_name  = regexp_replace(arabic_first_name,  hidden, '', 'g'),
    arabic_family_name = regexp_replace(arabic_family_name, hidden, '', 'g'),
    hebrew_first_name  = regexp_replace(hebrew_first_name,  hidden, '', 'g'),
    hebrew_family_name = regexp_replace(hebrew_family_name, hidden, '', 'g'),
    arabic_first_name_normalized  = btrim(regexp_replace(regexp_replace(arabic_first_name_normalized,  hidden, '', 'g'), '\s+', ' ', 'g')),
    arabic_family_name_normalized = btrim(regexp_replace(regexp_replace(arabic_family_name_normalized, hidden, '', 'g'), '\s+', ' ', 'g')),
    arabic_full_name_normalized   = btrim(regexp_replace(regexp_replace(arabic_full_name_normalized,   hidden, '', 'g'), '\s+', ' ', 'g'))
  where arabic_first_name ~ hidden or arabic_family_name ~ hidden
     or hebrew_first_name ~ hidden or hebrew_family_name ~ hidden
     or arabic_first_name_normalized ~ hidden or arabic_family_name_normalized ~ hidden
     or arabic_full_name_normalized ~ hidden;
  get diagnostics changed = row_count;
  raise notice 'doctors cleaned of hidden characters in their names: %', changed;
end $$;

alter table public.doctors drop constraint if exists doctors_names_visible;
alter table public.doctors add constraint doctors_names_visible check (
  arabic_first_name !~ '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]'
  and arabic_family_name !~ '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]'
  and hebrew_first_name !~ '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]'
  and hebrew_family_name !~ '[\u0001-\u001F\u007F-\u009F\u200B\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]'
);

insert into public.applied_migrations (name) values ('20261206120000_names_without_hidden_characters') on conflict do nothing;
