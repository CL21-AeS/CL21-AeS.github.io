-- ============================================================
-- Growup Team — 083: «Ha pagato l'iscrizione» (12 dicembre 2026, decisione di Stefano)
-- Il primo ordine va sempre fatto. I 30 giorni servono solo per non pagare i 40 € di iscrizione (e per i complimenti):
-- chi ha pagato i 40 € non ha più nessun conteggio dei 30 giorni, ma deve comunque fare il primo ordine per andare avanti.
-- Il segno lo mette a mano lo sponsor o chiunque della upline, dalla scheda della persona (Azioni); la persona lo vede e
-- basta. Si toglie con «Annulla iscrizione pagata» (la riga si cancella) e tutto torna come prima secondo la mappa.
-- Regole:
-- * una riga per persona: chi l'ha segnato (segnata_da) e quando (segnata_il), li mette il database;
-- * la vedono la persona, il suo sponsor e la sua upline secondo la mappa (vedo); mai altre linee;
-- * la scrivono e la cancellano solo sponsor e upline (vedo, mai sé stessi); nessun update;
-- * primi_ordini NON si tocca (resta scritta solo dal database dalla mappa, 073-074);
-- * primo_ordine_esito dà «pagata» a chi ha il segno: l'avviso alla fase 3 diventa «… ha fatto il primo ordine.», mai
--   il complimento (la funzione della 073, uguale tranne la prima riga dopo la data di iscrizione).
-- Per toglierla: 083_iscrizione_pagata_togli.sql.
-- ============================================================

create table if not exists public.iscrizioni_pagate (
  partner_id uuid primary key references public.partners(id) on delete cascade,
  segnata_da uuid default public.my_partner_id() references public.partners(id) on delete set null,
  segnata_il timestamptz not null default now()
);
create index if not exists iscrizioni_pagate_segnata_da on public.iscrizioni_pagate (segnata_da);
alter table public.iscrizioni_pagate enable row level security;
revoke all on public.iscrizioni_pagate from public, anon, authenticated;
grant select, delete on public.iscrizioni_pagate to authenticated;
grant insert (partner_id) on public.iscrizioni_pagate to authenticated;

drop policy if exists iscrizioni_pagate_leggo on public.iscrizioni_pagate;
create policy iscrizioni_pagate_leggo on public.iscrizioni_pagate for select to authenticated
  using (public.vedo(partner_id));
drop policy if exists iscrizioni_pagate_segno on public.iscrizioni_pagate;
create policy iscrizioni_pagate_segno on public.iscrizioni_pagate for insert to authenticated
  with check (segnata_da = public.my_partner_id() and partner_id <> public.my_partner_id() and public.vedo(partner_id));
drop policy if exists iscrizioni_pagate_annullo on public.iscrizioni_pagate;
create policy iscrizioni_pagate_annullo on public.iscrizioni_pagate for delete to authenticated
  using (partner_id <> public.my_partner_id() and public.vedo(partner_id));

-- ---- L'esito del primo ordine: «pagata» con il segno (null se manca la data di iscrizione, come prima) ----
create or replace function public.primo_ordine_esito(p_partner uuid, p_oggi date default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  isc    date;
  o      public.primi_ordini;
  giorni int := coalesce((select giorni_scadenza from public.stage_requirements where chiave = 'primo_ordine'), 30);
  minimo numeric := coalesce((select vp_personali from public.stage_requirements where chiave = 'primo_ordine'), 50);
  oggi   date := coalesce(p_oggi, (now() at time zone 'Europe/Rome')::date);
begin
  select data_iscrizione into isc from public.partners where id = p_partner;
  if isc is null then
    return null;
  end if;
  -- 083: iscrizione pagata a mano: niente 30 giorni, niente promozione
  if exists (select 1 from public.iscrizioni_pagate i where i.partner_id = p_partner) then
    return 'pagata';
  end if;
  select * into o from public.primi_ordini where partner_id = p_partner;
  if found and public.giorno_primo_ordine(o.mese, o.dati_al) - isc <= giorni then
    return case when o.vpp >= minimo then 'promozione' else 'sotto' end;
  end if;
  return case when oggi - isc > giorni or found then 'non_fatto' else 'attesa' end;
end;
$$;
revoke execute on function public.primo_ordine_esito(uuid, date) from public, anon, authenticated;
