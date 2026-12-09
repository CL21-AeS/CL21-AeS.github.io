-- ============================================================
-- Growup Team — per TOGLIERE la 078 (le linee nascoste dallo schema «La tua struttura reale») e tornare a com'era prima.
-- Si incolla nell'SQL Editor di Supabase. Cancella anche le linee nascoste dai partner (non si recuperano): nello schema
-- ricompaiono tutte. Tocca solo quello che ha creato la 078: nessuna tabella o funzione di prima.
-- ============================================================
drop trigger if exists partners_schema_linee_nascoste on public.partners;
drop function if exists public.schema_linee_nascoste_pulisci();
drop table if exists public.schema_linee_nascoste;   -- con la tabella se ne vanno anche la policy e l'indice
