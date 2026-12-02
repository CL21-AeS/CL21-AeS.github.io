-- ============================================================
-- Growup Team — 072b: attività pianificata della cancellazione delle fotografie dei mesi dopo 12 mesi (solo su Supabase)
-- Ogni notte alle 02:45 UTC cancella le fotografie più vecchie dei 12 mesi prima di quello in corso
-- (public.pulisci_fotografie, migrazione 072; la stessa pulizia parte anche a ogni import). Si applica dopo la 072.
-- ============================================================

create extension if not exists pg_cron;

select cron.schedule(
  'growup-fotografie-12-mesi',
  '45 2 * * *',
  $$select public.pulisci_fotografie()$$
);
