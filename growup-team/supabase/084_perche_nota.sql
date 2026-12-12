-- ============================================================
-- Growup Team — 084: «Il suo perché» per chi non usa l'app (12 dicembre 2026, punto 3 di Stefano, decisione D)
-- Il perché di una persona lo vede solo lei (resta così). In più chi segue una persona nuova che non usa l'app, nel suo
-- percorso («I miei nuovi», 082), può segnare «✓ Ne avete parlato» con la data (la colonna perche della 082) e una nota
-- facoltativa, al massimo 300 caratteri, con il perché che la persona gli ha detto.
-- Regole:
-- * la nota sta nella riga di nuovi_seguiti di chi segue: la vede e la cambia solo chi l'ha scritta (la RLS della 082:
--   seguito_da = my_partner_id()); mai la persona, mai la sua upline, mai gli altri che la seguono;
-- * al massimo 300 caratteri (anche dal database), vuota = niente nota;
-- * non entra nella copia dei dati (copia_dati non legge nuovi_seguiti) né negli avvisi;
-- * si cancella con le stesse regole della riga: con la persona o con chi segue (on delete cascade), o quando chi segue
--   toglie il segno; con × («Non lo seguo più») la riga resta (tolto_il) e la nota con lei.
-- SOLO COSE NUOVE: una colonna. Per toglierla: 084_perche_nota_togli.sql.
-- ============================================================

alter table public.nuovi_seguiti add column if not exists perche_nota text;
alter table public.nuovi_seguiti drop constraint if exists nuovi_seguiti_perche_nota_300;
alter table public.nuovi_seguiti add constraint nuovi_seguiti_perche_nota_300 check (perche_nota is null or char_length(perche_nota) <= 300);
-- la nota senza il segno non ha senso: tolto il segno, si toglie anche la nota
alter table public.nuovi_seguiti drop constraint if exists nuovi_seguiti_perche_nota_segno;
alter table public.nuovi_seguiti add constraint nuovi_seguiti_perche_nota_segno check (perche_nota is null or perche is not null);
grant insert (perche_nota), update (perche_nota) on public.nuovi_seguiti to authenticated;
