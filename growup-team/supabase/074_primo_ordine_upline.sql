-- ============================================================
-- Growup Team — 074: il primo ordine lo vedono solo la persona e la sua upline (4 dicembre 2026, richiesta di Stefano)
-- La regola dell'app: un dato di una persona lo vedono lei e tutta la sua upline secondo la mappa, mai altre linee.
-- La 073 dava il primo ordine anche a chi aveva invitato la persona (invitato_da_me), anche se nella mappa la persona
-- è finita in un'altra linea. Ora:
-- * una funzione sola, vedo_primo_ordine(): la persona stessa, chi la vede nel gruppo (vedo) e chi l'ha invitata solo
--   finché la mappa non l'ha messa in una linea o se la mappa l'ha messa sotto di lui;
-- * primi_ordini e i VP del primo ordine in partenze() (vp_dal_ingresso) seguono quella funzione; in più «altra_linea»:
--   è una persona che ho invitato ma che la mappa ha messo in un'altra linea (l'app non mostra niente del primo ordine);
-- * ordini_in_attesa() («ordine confermato, in attesa della mappa») segue la stessa funzione;
-- * l'avviso della fase 3 (il primo ordine) va a chi ha invitato solo se nella mappa la persona sta sotto di lui;
--   lo sponsor reale (se usa l'app) lo riceve come prima.
-- Nessun dato cambiato. Per toglierla: 074_primo_ordine_upline_togli.sql.
-- ============================================================

create or replace function public.vedo_primo_ordine(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target = public.my_partner_id()
      or public.vedo(target)
      or exists (select 1 from public.partners p
                  where p.id = target and p.invitato_da = public.my_partner_id()
                    and (p.sponsor_id is null or public.sotto_di(public.my_partner_id(), p.id)));
$$;
revoke execute on function public.vedo_primo_ordine(uuid) from public, anon;
grant execute on function public.vedo_primo_ordine(uuid) to authenticated;

drop policy if exists primi_ordini_leggo on public.primi_ordini;
create policy primi_ordini_leggo on public.primi_ordini for select to authenticated
  using (public.vedo_primo_ordine(partner_id));

-- partenze(): una colonna in più (altra_linea), quindi si ricrea
drop function if exists public.partenze(uuid);
create function public.partenze(p_partner uuid default null)
returns table (id uuid, nome text, stato text, data_iscrizione date, ingresso date, incontro_sponsor date,
               partenza_completata_il timestamptz, punto_upline date, punto_upline_fatto date, ha_perche boolean,
               nomi_lista int, vp_dal_ingresso numeric, contatti int, invitati int, piani int, clienti int,
               ha_gruppo boolean, mappa_importata boolean, invitato_da_me boolean, altra_linea boolean)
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
         -- 074: il primo ordine solo alla persona e alla sua upline
         case when public.vedo_primo_ordine(p.id) then (select o.vpp from public.primi_ordini o where o.partner_id = p.id) end,
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'contatto'),
         (select count(*)::int from public.passi s where s.proprietario = p.id and s.tipo = 'invito'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'piano'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'cliente'),
         exists (select 1 from public.partners f where f.sponsor_id = p.id),
         exists (select 1 from public.numeri_mese n where n.importato_da = p.id),
         p.invitato_da = io,
         p.sponsor_id is not null and p.id <> io and not public.sotto_di(io, p.id)
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end);
end;
$$;
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;

-- l'avviso della fase 3: a chi ha invitato solo se la persona sta sotto di lui nella mappa (la funzione della 073,
-- uguale tranne questo)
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
  chi := coalesce((select i.creato_da from public.inviti i where i.usato_da = p.id order by i.usato_il desc limit 1), p.invitato_da);
  sopra := case when p.sponsor_id is distinct from chi
                 and exists (select 1 from public.partners s where s.id = p.sponsor_id and s.stato <> 'gestito')
                then p.sponsor_id end;
  foreach f in array array['2', '3', '4'] loop
    continue when exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase' || f || '-' || p.id);
    if f = '2' then
      continue when p.incontro_sponsor is null
        or (select count(*) from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente') < 30;
      cosa := 'ha fissato il primo incontro con il suo sponsor e scritto 30 nomi nella Lista.';
    elsif f = '3' then
      continue when not exists (select 1 from public.primi_ordini o where o.partner_id = p.id);
      cosa := case when public.primo_ordine_esito(p.id) = 'promozione'
                   then 'ha fatto il primo ordine: è il momento di un complimento.'
                   else 'ha fatto il primo ordine.' end;
    else
      continue when not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'piano')
                 or not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'cliente');
      cosa := 'ha mostrato il primo piano e ha il primo cliente: è il momento di un complimento.';
    end if;
    -- 074: il primo ordine non va a chi ha invitato se nella mappa la persona è in un'altra linea
    if not (f = '3' and chi is not null and p.sponsor_id is not null and not public.sotto_di(chi, p.id)) then
      perform public.avvisa(chi, 'fase' || f || '-' || p.id, 'Una persona che hai invitato ' || cosa);
    end if;
    if sopra is not null then
      perform public.avvisa(sopra, 'fase' || f || '-' || p.id, 'Un nuovo partner del tuo gruppo, sotto di te, ' || cosa);
    end if;
  end loop;
end;
$$;
revoke execute on function public.avvisa_fasi_partenza(uuid) from public, anon, authenticated;

-- «ordine confermato, in attesa della mappa» (la funzione della 064, uguale tranne questo)
create or replace function public.ordini_in_attesa(p_partner uuid default null)
returns table (id uuid)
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
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end)
     and public.vedo_primo_ordine(p.id)   -- 074: solo la persona e la sua upline
     and exists (select 1 from public.ordini_personali o
                  where o.proprietario = p.id and o.stato = 'confermato' and o.persona_id is null
                    and o.data >= coalesce(p.data_iscrizione, '2000-01-01'::date))
     and not exists (select 1 from public.numeri_mese n
                      where n.partner_id = p.id and n.vpp > 0
                        and n.mese >= date_trunc('month', coalesce(p.data_iscrizione, '2000-01-01'::date))::date);
end;
$$;
revoke execute on function public.ordini_in_attesa(uuid) from public, anon, authenticated;
grant execute on function public.ordini_in_attesa(uuid) to authenticated;
