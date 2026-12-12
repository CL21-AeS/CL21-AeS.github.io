-- ============================================================
-- Growup Team — per TOGLIERE la 085 (i «Fatto» della scheda Oggi nel database). Si incolla nell'SQL Editor di Supabase.
-- I «Fatto» segnati e i giorni dei complimenti si perdono: i motivi tornano nella scheda Oggi finché non si tocca di nuovo
-- Fatto. Tocca solo quello che ha creato la 085. Dopo, l'app deve tornare alla versione di prima (Revert della PR).
-- ============================================================
drop table if exists public.oggi_fatti;
