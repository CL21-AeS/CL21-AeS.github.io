-- ============================================================
-- Growup Team — per TOGLIERE la 092 (la notifica «persona nuova» di Experience). Si incolla nell'SQL Editor di Supabase.
-- Il resto di Experience continua a funzionare; le persone nuove si vedono dal numero sulla barra.
-- ============================================================
drop trigger if exists experience_avvisa on public.experience_risposte;
drop function if exists public.experience_avvisa();
delete from public.notifiche_eventi where chiave like 'experience-%';
