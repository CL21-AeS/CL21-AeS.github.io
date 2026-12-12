-- ============================================================
-- Growup Team — 085: i «Fatto» della scheda Oggi nel database (12 dicembre 2026, decisione B di Stefano, punto 4)
-- Prima il «Fatto» sui motivi della scheda Oggi (Da seguire oggi, «La aiuti», «! Vicina») e il giorno in cui l'app ha visto
-- un complimento la prima volta restavano solo su quel telefono: cambiando telefono tornavano. Ora stanno qui.
-- Regole:
-- * una riga per chi segna, la persona, il motivo e la cosa: «fatto» (il giorno in cui ha toccato Fatto) o «visto» (il
--   giorno in cui l'app ha visto un complimento la prima volta: la mappa non dice da quando);
-- * il motivo è solo un tipo, da un elenco fisso (es. «ordine», «fermo», «percentuale-21-2026-12»): niente nomi, niente
--   testo libero, niente numeri della persona;
-- * le righe sono solo di chi le segna (RLS): non le vede nessun altro, né la persona né l'upline;
-- * si segna solo una persona della propria downline o chi si è invitato (anche in attesa della mappa), mai sé stessi;
-- * si cancellano da sole con la persona o con chi le ha segnate (on delete cascade); non vanno nella copia dei dati.
-- Quando un motivo torna lo decide l'app (CLAUDE.md, «Il Fatto della scheda Oggi»).
-- SOLO COSE NUOVE: una tabella. Per toglierla: 085_oggi_fatti_togli.sql.
-- ============================================================

create table if not exists public.oggi_fatti (
  segnato_da uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  partner_id uuid not null references public.partners(id) on delete cascade,
  motivo     text not null,
  cosa       text not null default 'fatto',
  giorno     date not null,
  primary key (segnato_da, partner_id, motivo, cosa),
  constraint oggi_fatti_non_io check (partner_id <> segnato_da),
  constraint oggi_fatti_cosa check (cosa in ('fatto', 'visto')),
  -- l'elenco fisso dei motivi (le chiavi di daSeguireOggi e della lista di Oggi in app.js)
  constraint oggi_fatti_motivo check (motivo ~ ('^(obiettivo|incontro|incontro-oggi|pn-incontro|pn-incontro-oggi|ordine|ordine-non-fatto'
    || '|ordine-sotto|primo-ordine|primo-ordine-sotto|fermo|partenza|aiuta'
    || '|traguardo-[0-9]{1,2}-[0-9]{4}-[0-9]{2}|percentuale-[0-9]{1,2}-[0-9]{4}-[0-9]{2}|linea-[0-9]{4}-[0-9]{2})$'))
);
create index if not exists oggi_fatti_partner on public.oggi_fatti (partner_id);
alter table public.oggi_fatti enable row level security;
drop policy if exists oggi_fatti_miei on public.oggi_fatti;
create policy oggi_fatti_miei on public.oggi_fatti for all to authenticated
  using (segnato_da = public.my_partner_id())
  with check (segnato_da = public.my_partner_id() and partner_id <> public.my_partner_id()
              and (public.vedo(partner_id) or public.invitato_da_me(partner_id)));
revoke all on public.oggi_fatti from public, anon, authenticated;
grant select, delete on public.oggi_fatti to authenticated;
grant insert (partner_id, motivo, cosa, giorno), update (giorno) on public.oggi_fatti to authenticated;
