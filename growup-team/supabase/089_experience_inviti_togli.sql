-- ============================================================
-- Growup Team — per TOGLIERE la 089 (gli inviti di Experience). Si incolla nell'SQL Editor di Supabase.
-- Gli inviti si perdono e i loro link smettono di valere; le persone restano nella Lista con i loro passi.
-- Dopo, l'app deve tornare alla versione di prima (Revert della PR).
-- ============================================================
drop function if exists public.experience_inviato(uuid);
drop function if exists public.experience_crea(uuid, text, text);
drop table if exists public.experience_inviti;
