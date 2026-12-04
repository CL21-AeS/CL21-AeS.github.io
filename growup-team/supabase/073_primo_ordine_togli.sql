-- ============================================================
-- Growup Team — per TOGLIERE la 073 (il primo ordine deciso una volta sola). Si incolla nell'SQL Editor di Supabase.
-- ATTENZIONE: si cancellano i primi ordini salvati (la tabella sparisce). L'avviso della fase 3 e partenze() tornano
-- quelli della 065 e della 063: il primo ordine torna a essere la mappa più recente del primo mese con VP, con il
-- complimento per qualsiasi VP. Le mappe (numeri_mese) restano.
-- ============================================================
drop trigger if exists numeri_mese_primo_ordine on public.numeri_mese;
drop trigger if exists partners_primo_ordine on public.partners;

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
      continue when not exists (select 1 from public.numeri_mese n
                                 where n.partner_id = p.id and n.vpp > 0
                                   and n.mese >= date_trunc('month', p.data_iscrizione)::date);
      cosa := 'ha fatto il primo ordine: è il momento di un complimento.';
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
              and exists (select 1 from public.numeri_mese n where n.partner_id = p.id and n.vpp > 0
                            and n.mese >= date_trunc('month', p.data_iscrizione)::date)
              and not exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase3-' || p.id) loop
    perform public.avvisa_fasi_partenza(x);
  end loop;
exception when others then
  null;   -- un avviso che non parte non deve mai fermare l'import della mappa
end;
$$;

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
         (select n.vpp from public.numeri_mese n
           where n.partner_id = p.id and n.vpp > 0
             and n.mese >= date_trunc('month', coalesce(p.data_iscrizione, '2000-01-01'::date))::date
           order by n.mese limit 1),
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
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;
revoke execute on function public.avvisa_fasi_partenza(uuid), public.avvisa_primi_ordini() from public, anon, authenticated;

drop function if exists public.primo_ordine_esito(uuid, date);
drop function if exists public.giorno_primo_ordine(date, timestamptz);
drop function if exists public.primo_ordine_da_mappa();
drop function if exists public.primo_ordine_da_iscrizione();
drop function if exists public.salva_primo_ordine(uuid);
drop table if exists public.primi_ordini;
