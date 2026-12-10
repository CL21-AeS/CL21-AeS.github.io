-- ============================================================
-- Growup Team — 079: la data di iscrizione arriva solo dalla mappa (10 dicembre 2026, decisione di Stefano)
-- La data di iscrizione di un partner (partners.data_iscrizione) si prende SOLO dalla «Data di ingresso» delle mappe Amway
-- importate (044b). Nessun'altra data (scritta a mano all'ingresso, passi della Lista, inviti) è una data di iscrizione.
-- Cosa cambia:
-- 1. entra_con_invito non chiede più la data: chi è già nella mappa tiene quella della mappa (prima veniva sostituita da
--    quella scritta a mano, o cancellata se il campo restava vuoto); chi non è ancora nella mappa resta senza data finché una
--    mappa importata non la porta.
-- 2. Nessuno può più cambiare la propria data direttamente (il permesso c'era dalla 002 e non si usava nell'app).
-- 3. Il percorso di partenza lo decide la qualifica dichiarata all'ingresso (scelta di Stefano): chi sceglie «Inizio» ha il
--    percorso, chi dichiara una percentuale o una qualifica ha l'app per chi è già in attività (inizia_nuovo, in_percorso;
--    come inAttivita() nell'app). Prima lo decideva la data scritta a mano (entro 30 giorni dall'ingresso nell'app).
--    partenze() dà anche inizia_nuovo, così lo sponsor vede la stessa regola.
-- 4. Tolte del tutto le vecchie funzioni degli inserimenti a mano (aggiungi_partner, aggiungi_con_codice, inserisci_in_mezzo,
--    inserisci_in_mezzo_con_codice): erano già chiuse per tutti dalla 016 e accettavano una data scritta a mano.
-- 5. Dati: le date scritte a mano di chi usa l'app e non è mai stato in una mappa si tolgono (oggi 2 profili di prova).
-- L'import della mappa resta l'unico punto che scrive la data: se una riga della mappa non ha una data valida resta quella
-- della mappa precedente (che ora può venire solo da una mappa).
-- Per toglierla: 079_data_solo_mappa_togli.sql (le date tolte al punto 5 e le funzioni del punto 4 non tornano).
-- ============================================================

-- ---- 2: la data non si cambia a mano ----
revoke update (data_iscrizione) on public.partners from authenticated;

-- ---- 3: chi inizia da nuovo, dalla qualifica dichiarata all'ingresso ----
-- «Inizio» = nessuna qualifica (o solo una tappa del percorso) e nessuna percentuale; l'admin (la radice) mai
create or replace function public.inizia_nuovo(p public.partners)
returns boolean
language sql
stable
set search_path = public
as $$
  select p.stato <> 'gestito' and not p.is_admin   -- la radice non è mai nel percorso
     and (p.qualifica_iniziale is null or p.qualifica_iniziale in ('primo_ordine', 'primi_clienti'))
     and coalesce(p.percentuale_iniziale, 0) = 0
$$;

-- il nuovo nel percorso di partenza (come percorsoAttivo() nell'app): ha scelto «Inizio» e non ha finito la partenza
create or replace function public.in_percorso(p public.partners)
returns boolean
language sql
stable
set search_path = public
as $$
  select public.inizia_nuovo(p) and p.partenza_completata_il is null
$$;
revoke execute on function public.inizia_nuovo(public.partners), public.in_percorso(public.partners)
  from public, anon, authenticated;

-- ---- 1: si entra con l'invito senza data di iscrizione ----
drop function if exists public.entra_con_invito(text, date, text, date, integer, integer);
create or replace function public.entra_con_invito(p_codice text,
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
       set nome = i.nome, chiave_hash = public.impronta(chiave),   -- 079: la data di iscrizione resta quella della mappa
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
    -- 079: senza data di iscrizione: arriva solo dalla mappa, quando la persona compare in una mappa importata
    insert into public.partners (nome, sponsor_id, stato, chiave_hash, codice_amway,
                                 qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                                 privacy_accettata_il, ultimo_aggiornamento, area_platino)
    values (i.nome, coalesce(i.sotto_id, i.creato_da), 'attivo', public.impronta(chiave), i.codice_amway,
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
revoke execute on function public.entra_con_invito(text, text, date, integer, integer) from public, anon;
grant execute on function public.entra_con_invito(text, text, date, integer, integer) to authenticated;

-- ---- 3: partenze() con inizia_nuovo (una colonna in più, quindi si ricrea) ----
drop function if exists public.partenze(uuid);
create function public.partenze(p_partner uuid default null)
returns table (id uuid, nome text, stato text, data_iscrizione date, ingresso date, incontro_sponsor date,
               partenza_completata_il timestamptz, punto_upline date, punto_upline_fatto date, ha_perche boolean,
               nomi_lista int, vp_dal_ingresso numeric, contatti int, invitati int, piani int, clienti int,
               ha_gruppo boolean, mappa_importata boolean, invitato_da_me boolean, altra_linea boolean,
               inizia_nuovo boolean)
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
         p.sponsor_id is not null and p.id <> io and not public.sotto_di(io, p.id),
         public.inizia_nuovo(p)   -- 079: il percorso lo decide la qualifica dichiarata all'ingresso
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end);
end;
$$;
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;
-- ---- 4: via le vecchie funzioni degli inserimenti a mano (prima i due «con codice», che chiamano le altre) ----
drop function if exists public.aggiungi_con_codice(text, uuid, text, date, text, int, date, int);
drop function if exists public.inserisci_in_mezzo_con_codice(text, uuid[], text, date, text, int, date, int);
drop function if exists public.aggiungi_partner(text, uuid, date, text, int, date, int);
drop function if exists public.inserisci_in_mezzo(text, uuid[], date, text, int, date, int);

-- ---- 5: le date scritte a mano di chi non è mai stato in una mappa ----
update public.partners set data_iscrizione = null
 where stato <> 'gestito' and data_iscrizione is not null and mappa_mese is null and posizione_importata_il is null;
