-- ============================================================
-- Growup Team — 075b: si ferma l'attività pianificata della chiusura del giorno 5 (solo su Supabase, dopo la 075)
-- Toglie «growup-chiusura-mese» (006b): lo storico congelato non lo legge più nessuno. La tabella monthly_totals resta.
-- Per rimetterla: rilanciare 006b_chiusura_pianificata.sql.
-- ============================================================

select cron.unschedule(jobid) from cron.job where jobname = 'growup-chiusura-mese';
