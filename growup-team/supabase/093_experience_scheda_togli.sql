-- ============================================================
-- Growup Team — per TOGLIERE la 093 (la scheda di Experience). Si incolla nell'SQL Editor di Supabase.
-- Le risposte restano salvate ma non si leggono più dall'app; le persone già unite restano unite. Dopo, Revert della PR.
-- ============================================================
drop function if exists public.experience_unisci(uuid, uuid);
revoke select (risposte, versione, consenso_versione) on public.experience_risposte from authenticated;
