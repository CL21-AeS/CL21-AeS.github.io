-- ============================================================
-- Growup Team — per TOGLIERE la 088 (l'interruttore di Experience). Si incolla nell'SQL Editor di Supabase.
-- Tocca solo quello che ha creato la 088. L'app senza la 088 resta con le 4 voci per tutti (non serve il Revert).
-- ============================================================
drop function if exists public.experience_attiva();
drop function if exists public.experience_abilitato(uuid);
drop table if exists public.experience_impostazioni;
delete from public.settings where chiave = 'experience_per_tutti';
