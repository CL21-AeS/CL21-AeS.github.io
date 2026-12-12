-- ============================================================
-- Growup Team — per TOGLIERE la 084 (la nota del perché). Si incolla nell'SQL Editor di Supabase.
-- Le note scritte si perdono; i passi segnati («Ne avete parlato» con la data) restano. Dopo, Revert della PR.
-- ============================================================
revoke insert (perche_nota), update (perche_nota) on public.nuovi_seguiti from authenticated;
alter table public.nuovi_seguiti drop constraint if exists nuovi_seguiti_perche_nota_segno;
alter table public.nuovi_seguiti drop constraint if exists nuovi_seguiti_perche_nota_300;
alter table public.nuovi_seguiti drop column if exists perche_nota;
