-- ============================================================
-- Growup Team — 073: il primo ordine, deciso una volta sola (4 dicembre 2026, scelte di Stefano)
-- La regola unica del primo ordine:
-- * Conta la PRIMA mappa importata, dal mese di iscrizione in poi, in cui la persona ha VP personali maggiori di 0.
--   Appena c'è, si salva qui (mese, VP, data e ora della mappa) e da lì in poi nessuna mappa importata conta più per
--   il primo ordine: né una mappa più recente dello stesso mese (che può avere più VP), né quelle dei mesi dopo.
--   Prima il database teneva solo la mappa più recente di ogni mese (numeri_mese), e il primo ordine cambiava con lei.
-- * L'esito (primo_ordine_esito), con i 30 giorni e i 50 VP della tappa «Primo ordine» (stage_requirements):
--   - «promozione»: la prima mappa con VP arriva entro i 30 giorni dall'iscrizione e ha almeno 50 VP;
--   - «sotto»: arriva entro i 30 giorni con meno di 50 VP (resta così anche se le mappe dopo superano i 50);
--   - «non_fatto»: 30 giorni passati senza nessuna mappa con VP (anche se il primo ordine arriva dopo);
--   - «attesa»: nessuna mappa con VP, ancora dentro i 30 giorni.
--   Il giorno della mappa è quello in cui è stata scaricata; una mappa di un mese chiuso scaricata nei giorni di chiusura
--   conta nel suo mese, cioè al più tardi l'ultimo giorno di quel mese (la mappa di novembre scaricata il 1° dicembre
--   vale come 30 novembre). Il giorno dell'iscrizione è il giorno 0, il giorno 30 è l'ultimo.
-- * La stessa regola la usa l'app (esitoPrimoOrdine in app.js) per la scheda, la fase 3 del percorso, «Da seguire oggi»
--   e la festa; qui la usano l'avviso allo sponsor (avvisa_fasi_partenza) e partenze().
-- * L'avviso allo sponsor alla chiusura della fase 3: con la promozione resta quello di prima («… ha fatto il primo
--   ordine: è il momento di un complimento.»); sotto i 50, o dopo i 30 giorni, niente complimento («… ha fatto il primo
--   ordine.»). Uguale per chi ha invitato e per lo sponsor reale.
-- * Si scrive da sola: un trigger sulle mappe (numeri_mese) e uno sulla data di iscrizione (che spesso arriva con la mappa
--   stessa). Se la data di iscrizione cambia e il primo ordine salvato è di un mese prima della nuova data, si ricalcola.
--   Senza data di iscrizione si salva lo stesso (come partenze() della 063: da qualsiasi mese), ma l'esito non c'è.
-- * Chi la legge: la persona, chi la vede nel gruppo (vedo) e chi l'ha invitata. Dal telefono nessuno la scrive.
-- * Le persone che hanno già delle mappe si riempiono con quello che c'è oggi (la mappa più recente del loro primo mese
--   con VP: per i mesi passati il database non ha altro).
-- Solo aggiunte e «create or replace» con la stessa firma: nessun dato esistente cambiato.
-- Per toglierla: 073_primo_ordine_togli.sql.
-- ============================================================

-- ---- Il primo ordine di ognuno: una riga per persona, scritta una volta sola ----
create table if not exists public.primi_ordini (
  partner_id  uuid primary key references public.partners(id) on delete cascade,
  mese        date not null check (extract(day from mese) = 1),   -- il mese della mappa (mese di competenza Amway)
  vpp         numeric(12,2) not null check (vpp > 0),            -- i VP personali di quella mappa
  dati_al     timestamptz not null,                               -- data e ora di scaricamento di quella mappa
  salvato_il  timestamptz not null default now()
);
alter table public.primi_ordini enable row level security;
revoke all on public.primi_ordini from public, anon, authenticated;
grant select on public.primi_ordini to authenticated;
drop policy if exists primi_ordini_leggo on public.primi_ordini;
create policy primi_ordini_leggo on public.primi_ordini for select to authenticated
  using (partner_id = (select public.my_partner_id()) or public.vedo(partner_id) or public.invitato_da_me(partner_id));

-- ---- Salva il primo ordine di una persona, se non c'è già: la prima mappa con VP dal mese di iscrizione ----
create or replace function public.salva_primo_ordine(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  insert into public.primi_ordini (partner_id, mese, vpp, dati_al)
  select n.partner_id, n.mese, n.vpp, n.dati_al
    from public.numeri_mese n join public.partners p on p.id = n.partner_id
   where n.partner_id = p_partner and n.vpp > 0 and n.dati_al is not null
     and n.mese >= date_trunc('month', coalesce(p.data_iscrizione, '2000-01-01'::date))::date   -- come partenze() della 063
   order by n.mese
   limit 1
  on conflict (partner_id) do nothing;   -- già deciso: nessuna mappa conta più
end;
$$;

-- una mappa salvata (nuova o più recente): se è il primo ordine, si salva; se il primo ordine c'è già, niente
create or replace function public.primo_ordine_da_mappa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.primi_ordini o where o.partner_id = new.partner_id) then
    perform public.salva_primo_ordine(new.partner_id);
  end if;
  return null;
end;
$$;
drop trigger if exists numeri_mese_primo_ordine on public.numeri_mese;
create trigger numeri_mese_primo_ordine after insert or update on public.numeri_mese
  for each row when (new.vpp > 0) execute function public.primo_ordine_da_mappa();

-- la data di iscrizione cambia: uno salvato prima del nuovo mese di iscrizione non vale più, e si cerca di nuovo
create or replace function public.primo_ordine_da_iscrizione()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.primi_ordini
   where partner_id = new.id and mese < date_trunc('month', coalesce(new.data_iscrizione, '2000-01-01'::date))::date;
  perform public.salva_primo_ordine(new.id);
  return null;
end;
$$;
drop trigger if exists partners_primo_ordine on public.partners;
create trigger partners_primo_ordine after update of data_iscrizione on public.partners
  for each row when (old.data_iscrizione is distinct from new.data_iscrizione)
  execute function public.primo_ordine_da_iscrizione();

-- ---- Il giorno della mappa del primo ordine: quello di scaricamento, al più tardi l'ultimo giorno del suo mese ----
create or replace function public.giorno_primo_ordine(p_mese date, p_dati_al timestamptz)
returns date
language sql
immutable
set search_path = public
as $$
  select least((p_dati_al at time zone 'Europe/Rome')::date, (p_mese + interval '1 month' - interval '1 day')::date)
$$;

-- ---- L'esito del primo ordine (null se manca la data di iscrizione) ----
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
  select * into o from public.primi_ordini where partner_id = p_partner;
  if found and public.giorno_primo_ordine(o.mese, o.dati_al) - isc <= giorni then
    return case when o.vpp >= minimo then 'promozione' else 'sotto' end;
  end if;
  return case when oggi - isc > giorni or found then 'non_fatto' else 'attesa' end;
end;
$$;

-- ---- L'avviso allo sponsor alla fase 3: dal primo ordine salvato; il complimento solo con la promozione ----
-- (la funzione della 065, uguale tranne la fase 3)
create or replace function public.avvisa_fasi_partenza(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  p     public.partners;
  chi   uuid;
  sopra uuid;
  f     text;
  cosa  text;
begin
  select * into p from public.partners where id = p_partner;
  if not found or not public.in_percorso(p) then
    return;   -- non è un nuovo nel percorso: niente da fare
  end if;
  -- chi ha invitato: dall'invito usato (041) o, per chi è entrato prima, da invitato_da (035); lo sponsor reale se è un
  -- altro e usa l'app (come partners_avvisi)
  chi := coalesce((select i.creato_da from public.inviti i where i.usato_da = p.id order by i.usato_il desc limit 1), p.invitato_da);
  sopra := case when p.sponsor_id is distinct from chi
                 and exists (select 1 from public.partners s where s.id = p.sponsor_id and s.stato <> 'gestito')
                then p.sponsor_id end;
  foreach f in array array['2', '3', '4'] loop
    -- una volta sola per fase: se è già stata annunciata (a chiunque) non si ripete, nemmeno a un nuovo sponsor
    continue when exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase' || f || '-' || p.id);
    if f = '2' then
      continue when p.incontro_sponsor is null
        or (select count(*) from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente') < 30;
      cosa := 'ha fissato il primo incontro con il suo sponsor e scritto 30 nomi nella Lista.';
    elsif f = '3' then
      -- 073: il primo ordine salvato (la prima mappa con VP); il complimento solo con la promozione
      continue when not exists (select 1 from public.primi_ordini o where o.partner_id = p.id);
      cosa := case when public.primo_ordine_esito(p.id) = 'promozione'
                   then 'ha fatto il primo ordine: è il momento di un complimento.'
                   else 'ha fatto il primo ordine.' end;
    else
      continue when not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'piano')
                 or not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'cliente');
      cosa := 'ha mostrato il primo piano e ha il primo cliente: è il momento di un complimento.';
    end if;
    perform public.avvisa(chi, 'fase' || f || '-' || p.id, 'Una persona che hai invitato ' || cosa);
    if sopra is not null then
      perform public.avvisa(sopra, 'fase' || f || '-' || p.id, 'Un nuovo partner del tuo gruppo, sotto di te, ' || cosa);
    end if;
  end loop;
end;
$$;

-- alla fine di ogni import (065): i nuovi nel percorso che ora hanno il primo ordine salvato
create or replace function public.avvisa_primi_ordini()
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  x uuid;
begin
  for x in select p.id from public.partners p
            where p.partenza_completata_il is null and p.data_iscrizione is not null and p.stato <> 'gestito'
              and public.in_percorso(p)
              and exists (select 1 from public.primi_ordini o where o.partner_id = p.id)
              and not exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase3-' || p.id) loop
    perform public.avvisa_fasi_partenza(x);
  end loop;
exception when others then
  null;   -- un avviso che non parte non deve mai fermare l'import della mappa
end;
$$;

-- ---- partenze() (063): vp_dal_ingresso è ora il primo ordine salvato (prima: la mappa più recente del primo mese) ----
create or replace function public.partenze(p_partner uuid default null)
returns table (id uuid, nome text, stato text, data_iscrizione date, ingresso date, incontro_sponsor date,
               partenza_completata_il timestamptz, punto_upline date, punto_upline_fatto date, ha_perche boolean,
               nomi_lista int, vp_dal_ingresso numeric, contatti int, invitati int, piani int, clienti int,
               ha_gruppo boolean, mappa_importata boolean, invitato_da_me boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  /* chi ho invitato lo vedo anche mentre è «in attesa della mappa» (ancora fuori dalla struttura) */
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id, p.nome, p.stato, p.data_iscrizione,
         coalesce(p.privacy_accettata_il, p.creato_il)::date,
         p.incontro_sponsor, p.partenza_completata_il, p.punto_upline, p.punto_upline_fatto,
         exists (select 1 from public.obiettivi o where o.partner_id = p.id and length(btrim(coalesce(o.perche, ''))) > 0),
         (select count(*)::int from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente'),
         (select o.vpp from public.primi_ordini o where o.partner_id = p.id),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'contatto'),
         (select count(*)::int from public.passi s where s.proprietario = p.id and s.tipo = 'invito'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'piano'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'cliente'),
         exists (select 1 from public.partners f where f.sponsor_id = p.id),
         exists (select 1 from public.numeri_mese n where n.importato_da = p.id),
         p.invitato_da = io
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end);
end;
$$;

-- ---- Permessi: dal telefono si legge solo la tabella (con la regola qui sopra) e l'esito ----
revoke execute on function public.salva_primo_ordine(uuid), public.primo_ordine_da_mappa(), public.primo_ordine_da_iscrizione(),
  public.avvisa_fasi_partenza(uuid), public.avvisa_primi_ordini() from public, anon, authenticated;
revoke execute on function public.giorno_primo_ordine(date, timestamptz), public.primo_ordine_esito(uuid, date) from public, anon, authenticated;
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;

-- ---- Chi ha già delle mappe: il primo ordine da quello che c'è oggi ----
select public.salva_primo_ordine(p.id) from public.partners p where p.data_iscrizione is not null;
