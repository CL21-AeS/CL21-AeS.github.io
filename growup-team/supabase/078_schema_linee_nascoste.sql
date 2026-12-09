-- ============================================================
-- Growup Team — 078: le linee nascoste dallo schema «La tua struttura reale» (9 dicembre 2026, scelta di Stefano)
-- Nella scheda Obiettivo, sotto «Il modello da duplicare», la card «La tua struttura reale» mostra un pallino per ogni linea
-- frontale della mappa del mese. Ogni pallino si può nascondere (per le linee "morte") e rimostrare.
-- Regole di Stefano:
-- * le linee nascoste le vede e le cambia SOLO il partner (come strategia_caselle: nessun upline, nessun admin);
-- * si nasconde solo una propria linea frontale, che il partner vede (vedo);
-- * nascondere vale solo per lo schema: la persona resta nel Gruppo e in tutto il resto dell'app (nessun'altra tabella o
--   funzione la legge);
-- * se la linea esce dalla mappa (fuori_report_dal) o non è più una sua linea frontale (cambia lo sponsor), la scelta si
--   cancella da sola; con la persona cancellata se ne va anche la riga (on delete cascade).
-- SOLO COSE NUOVE: una tabella, una funzione, un trigger su partners (dopo l'aggiornamento: non cambia la riga).
-- Per toglierla: 078_schema_linee_nascoste_togli.sql.
-- ============================================================

create table if not exists public.schema_linee_nascoste (
  partner_id   uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  persona_id   uuid not null references public.partners(id) on delete cascade,
  nascosta_il  timestamptz not null default now(),
  primary key (partner_id, persona_id),
  check (persona_id <> partner_id)
);
-- la chiave primaria copre partner_id; persona_id serve al trigger qui sotto e alla cancellazione a cascata
create index if not exists schema_linee_nascoste_persona_idx on public.schema_linee_nascoste (persona_id);

alter table public.schema_linee_nascoste enable row level security;
drop policy if exists schema_linee_nascoste_mie on public.schema_linee_nascoste;
create policy schema_linee_nascoste_mie on public.schema_linee_nascoste for all to authenticated
  using (partner_id = (select public.my_partner_id()))
  with check (partner_id = (select public.my_partner_id())
              and exists (select 1 from public.partners f
                           where f.id = persona_id and f.sponsor_id = partner_id
                             and f.fuori_report_dal is null and public.vedo(f.id)));
revoke all on public.schema_linee_nascoste from public, anon, authenticated;
grant select, insert, delete on public.schema_linee_nascoste to authenticated;

/* la linea esce dalla mappa o cambia sponsor: la sua scelta si cancella da sola */
create or replace function public.schema_linee_nascoste_pulisci()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.schema_linee_nascoste n
   where n.persona_id = new.id
     and (new.fuori_report_dal is not null or n.partner_id is distinct from new.sponsor_id);
  return null;
end;
$$;
revoke execute on function public.schema_linee_nascoste_pulisci() from public, anon, authenticated;
drop trigger if exists partners_schema_linee_nascoste on public.partners;
create trigger partners_schema_linee_nascoste after update of sponsor_id, fuori_report_dal on public.partners
  for each row
  when (new.sponsor_id is distinct from old.sponsor_id or new.fuori_report_dal is distinct from old.fuori_report_dal)
  execute function public.schema_linee_nascoste_pulisci();
