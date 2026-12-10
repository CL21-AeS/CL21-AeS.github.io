-- ============================================================
-- Growup Team — 082: «I miei nuovi» nel Gruppo (10 dicembre 2026, scelta di Stefano)
-- Chi inizia l'attività si segue nel Gruppo, non nella Lista. «I miei nuovi» sono le persone che ognuno sceglie di seguire:
-- entrano da sole quelle sponsorizzate da sé (la mappa le mostra in prima linea, appena iscritte) e chi si è invitato; più in
-- profondità si aggiungono a mano dalla scheda («Seguilo come nuovo»). Restano finché chi segue non tocca × («Non lo seguo
-- più»): niente scadenze. Per chi non usa ancora l'app i passi del percorso (gli stessi di sempre) li segna chi lo segue.
-- Regole:
-- * una riga per chi segue e la persona seguita; le righe sono solo di chi segue (RLS): nessun altro le vede, né la persona
--   seguita né l'upline;
-- * si segue solo una persona della propria downline (mai sé stessi, l'upline o altre linee), o chi si è invitato mentre è
--   ancora in attesa della mappa;
-- * i passi segnati a mano sono date: il giorno in cui è stato fatto (il suo perché, la Lista da 30 nomi, il primo piano, il
--   primo cliente) e il giorno dell'incontro «Partenza con te» (fissato o fatto); il primo ordine arriva solo dalla mappa;
-- * tolto_il: chi si è tolto con ×; la riga resta, così non rientra da solo; «Seguilo come nuovo» lo rimette.
-- SOLO COSE NUOVE: una tabella. Per toglierla: 082_miei_nuovi_togli.sql.
-- ============================================================

create table if not exists public.nuovi_seguiti (
  seguito_da uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  partner_id uuid not null references public.partners(id) on delete cascade,
  dal        timestamptz not null default now(),
  tolto_il   timestamptz,
  perche     date,
  incontro   date,
  lista      date,
  piano      date,
  cliente    date,
  primary key (seguito_da, partner_id),
  check (partner_id <> seguito_da)
);
create index if not exists nuovi_seguiti_partner on public.nuovi_seguiti (partner_id);
alter table public.nuovi_seguiti enable row level security;
drop policy if exists nuovi_seguiti_miei on public.nuovi_seguiti;
create policy nuovi_seguiti_miei on public.nuovi_seguiti for all to authenticated
  using (seguito_da = public.my_partner_id())
  with check (seguito_da = public.my_partner_id() and partner_id <> public.my_partner_id()
              and (public.vedo(partner_id) or public.invitato_da_me(partner_id)));
revoke all on public.nuovi_seguiti from public, anon, authenticated;
grant select, delete on public.nuovi_seguiti to authenticated;
grant insert (partner_id, tolto_il, perche, incontro, lista, piano, cliente),
      update (tolto_il, perche, incontro, lista, piano, cliente) on public.nuovi_seguiti to authenticated;
