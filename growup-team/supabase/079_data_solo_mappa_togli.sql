-- ============================================================
-- Growup Team — per TOGLIERE la 079 (la data di iscrizione solo dalla mappa) e tornare a com'era prima.
-- Si incolla nell'SQL Editor di Supabase. Rimette: la data scritta all'ingresso (entra_con_invito della 066), il permesso
-- di cambiare la propria data (002), il percorso deciso dalla data (in_percorso della 065), partenze() della 074.
-- NON tornano: le date tolte ai profili mai stati in una mappa e le vecchie funzioni degli inserimenti a mano (erano già
-- chiuse dalla 016: se servissero, sono nella 004, 008 e 015).
-- Dopo, l'app deve tornare alla versione di prima (Revert della PR): quella nuova chiama entra_con_invito senza data.
-- ============================================================

grant update (data_iscrizione) on public.partners to authenticated;

create or replace function public.in_percorso(p public.partners)
returns boolean
language sql
stable
set search_path = public
as $$
  select p.stato <> 'gestito' and p.partenza_completata_il is null and p.data_iscrizione is not null
     and coalesce(p.privacy_accettata_il, p.creato_il)::date - p.data_iscrizione <= 30
$$;

drop function if exists public.entra_con_invito(text, text, date, integer, integer);
create or replace function public.entra_con_invito(p_codice text, p_data_iscrizione date default null,
  p_qualifica text default null, p_qualifica_mese date default null, p_pagamenti integer default 0,
  p_percentuale integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  chiave  text := public.nuova_chiave_segreta();
  i       public.inviti;
  copia   uuid;
  p       public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.accessi where user_id = uid) then
    raise exception 'profilo_esistente';
  end if;
  if coalesce(p_codice, '') !~* '^[0-9a-f]{32}$' then
    raise exception 'invito_non_valido';
  end if;
  select * into i from public.inviti where codice_hash = public.impronta(p_codice) for update;
  if not found or not exists (select 1 from public.partners s where s.id = i.creato_da and s.bloccato_il is null) then
    raise exception 'invito_non_valido';
  end if;
  if i.usato_il is not null then raise exception 'invito_usato'; end if;
  if i.annullato_il is not null then raise exception 'invito_annullato'; end if;
  if i.scade_il <= now() then raise exception 'invito_scaduto'; end if;
  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;
  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;

  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato = 'gestito') then
    -- già nella mappa: prende il suo posto, solo se chi ha invitato le sta sopra
    select x.id into copia from public.partners x
     where x.codice_amway = i.codice_amway and x.stato = 'gestito'
       and exists (
         with recursive su(id, sponsor_id, livello) as (
           select y.id, y.sponsor_id, 0 from public.partners y where y.id = x.sponsor_id
           union all
           select y.id, y.sponsor_id, su.livello + 1 from public.partners y join su on y.id = su.sponsor_id
           where su.livello < 200
         )
         select 1 from su where su.id = i.creato_da)
     order by (x.gestore_id = i.creato_da) desc, public.profondita(x.gestore_id) desc, x.creato_il, x.id
     limit 1;
    if copia is null then
      raise exception 'codice_amway_altra_linea';
    end if;
    -- l'invito si segna prima: partners_avvisi lo legge per avvisare chi ha invitato
    update public.inviti set usato_il = now(), usato_da = copia where id = i.id;
    update public.partners
       set nome = i.nome, chiave_hash = public.impronta(chiave), data_iscrizione = p_data_iscrizione,
           qualifica_iniziale = p_qualifica, percentuale_iniziale = p_percentuale,
           qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
           pagamenti_iniziali = coalesce(p_pagamenti, 0), privacy_accettata_il = now(), ultimo_aggiornamento = now(),
           partenza_confermata_il = case when p_qualifica is null and p_percentuale is null then now() end,
           partenza_confermata_da = null,
           -- 066: chi ha invitato si segna anche per chi era già nella mappa (prima solo per chi entrava in attesa)
           invitato_da = i.creato_da, invitato_il = now()
     where id = copia;
    perform public.diventa_attivo(copia);   -- confermato subito; l'avviso «al suo posto» parte da partners_avvisi
    select * into p from public.partners where id = copia;
  else
    -- non ancora nella mappa: resta in attesa sotto chi l'ha invitato
    -- 052: invitato dall'admin nel gruppo di un Platino nascosto: entra sotto il Platino (o tra chi usa l'app e il suo
    -- sponsor) e può importare la sua mappa anche se è in attesa. Si ricontrolla adesso: se nel frattempo il Platino usa
    -- l'app (o il posto non è più nel suo gruppo), l'invito non vale più
    if i.area_platino is not null and (not public.platino_nascosto(i.area_platino)
         or (i.sotto_id is distinct from i.area_platino and not public.sotto_di(i.area_platino, i.sotto_id))) then
      raise exception 'invito_non_valido';
    end if;
    insert into public.partners (nome, sponsor_id, stato, chiave_hash, codice_amway, data_iscrizione,
                                 qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                                 privacy_accettata_il, ultimo_aggiornamento, area_platino)
    values (i.nome, coalesce(i.sotto_id, i.creato_da), 'attivo', public.impronta(chiave), i.codice_amway, p_data_iscrizione,
            p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date, coalesce(p_pagamenti, 0),
            now(), now(), i.area_platino)
    returning * into p;
    update public.partners set creato_da = p.id where id = p.id returning * into p;
    if i.sopra_di is not null and public.area_platino_di(i.sopra_di) is not distinct from i.area_platino then
      update public.partners set sponsor_id = p.id where id = i.sopra_di and sponsor_id is not distinct from i.sotto_id;
    end if;
    perform public.avvisa(i.creato_da, 'entrato-' || p.id,
      'Una persona che hai invitato è entrata in Growup. Resta in attesa finché una mappa importata non la mette al suo posto.');
  end if;

  update public.inviti set usato_il = now(), usato_da = p.id where id = i.id;
  -- gli altri inviti aperti con lo stesso codice non servono più
  update public.inviti set annullato_il = now()
   where codice_amway = i.codice_amway and id <> i.id and usato_il is null and annullato_il is null;
  insert into public.accessi (user_id, partner_id) values (uid, p.id);
  return jsonb_build_object('profilo', to_jsonb(p) - 'chiave_hash', 'chiave', chiave);
end;
$$;
revoke execute on function public.entra_con_invito(text, date, text, date, integer, integer) from public, anon;
grant execute on function public.entra_con_invito(text, date, text, date, integer, integer) to authenticated;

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

drop function if exists public.inizia_nuovo(public.partners);
