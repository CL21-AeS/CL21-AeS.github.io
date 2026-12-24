-- ============================================================
-- Growup Team — per TOGLIERE la 094 (Experience a sé). Si incolla nell'SQL Editor di Supabase.
-- Le persone di Experience che non sono nella Lista ci entrano, «In lista» (senza le note di Experience); inviti e risposte tornano a puntare
-- alla Lista. Rimette le funzioni della 089-093 e della 055. Dopo, Revert della PR.
-- ============================================================
alter table public.experience_inviti drop constraint if exists experience_inviti_persona_id_fkey;
alter table public.experience_risposte drop constraint if exists experience_risposte_persona_id_fkey;
insert into public.persone (id, proprietario, nome, contatto, social, fonte, origine)
select e.id, e.proprietario, e.nome, e.contatto, e.social, e.fonte, e.origine from public.experience_persone e
on conflict (id) do nothing;
alter table public.experience_inviti add constraint experience_inviti_persona_id_fkey foreign key (persona_id) references public.persone(id) on delete cascade;
alter table public.experience_risposte add constraint experience_risposte_persona_id_fkey foreign key (persona_id) references public.persone(id) on delete cascade;

create or replace function public.experience_crea(p_persona uuid, p_nome text, p_firma text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io      uuid := public.my_partner_id();
  persona uuid;
  il_nome text;
  invito  uuid;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  if length(btrim(coalesce(p_firma, ''))) not between 1 and 40 then
    raise exception 'firma_mancante';
  end if;
  -- uno alla volta per Partner: il limite e «un invito per persona» valgono anche con due richieste insieme
  perform pg_advisory_xact_lock(hashtext('experience_crea:' || io::text));
  if p_persona is not null then
    select p.id, p.nome into persona, il_nome from public.persone p where p.id = p_persona and p.proprietario = io;
    if persona is null then
      raise exception 'non_autorizzato';
    end if;
    select i.id into invito from public.experience_inviti i where i.persona_id = persona order by i.creato_il desc limit 1;
    if invito is not null then
      return invito;
    end if;
  else
    il_nome := btrim(coalesce(p_nome, ''));
    if length(il_nome) not between 1 and 80 then
      raise exception 'nome_mancante';
    end if;
  end if;
  if (select count(*) from public.experience_inviti i where i.proprietario = io and i.creato_il > now() - interval '1 day') >= 30 then
    raise exception 'experience_troppi_inviti';
  end if;
  if persona is null then
    insert into public.persone (proprietario, nome) values (io, il_nome) returning id into persona;
  end if;
  insert into public.experience_inviti (proprietario, persona_id, codice, saluto, firma)
  values (io, persona, public.nuova_chiave_segreta(), left((regexp_split_to_array(btrim(il_nome), '\s+'))[1], 40), btrim(p_firma))
  returning id into invito;
  return invito;
end;
$$;

create or replace function public.experience_inviato(p_invito uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  i  public.experience_inviti;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  select * into i from public.experience_inviti where id = p_invito and proprietario = io for update;
  if not found then
    raise exception 'non_autorizzato';
  end if;
  if i.inviato_il is not null then
    return;   -- già segnato: il passo non si conta due volte
  end if;
  update public.experience_inviti set inviato_il = now() where id = i.id;
  if exists (select 1 from public.persone p where p.id = i.persona_id and p.fase = 'lista' and p.esito is null) then
    insert into public.passi (persona_id, tipo, come) values (i.persona_id, 'contatto', 'Experience');
  end if;
end;
$$;

create or replace function public.experience_entra(p_codice text, p_telefono text, p_nome text, p_whatsapp text, p_social text,
  p_consenso boolean, p_versione int)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i       public.experience_inviti;
  tel     text;
  il_nome text := public.experience_testo(p_nome);
  numero  text := public.experience_testo(p_whatsapp);
  altro   text := public.experience_testo(p_social);
  cifre   text;
  persona uuid;
  gia     boolean := false;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  select * into i from public.experience_inviti where codice = p_codice;
  -- il primo telefono non passa da qui; un invito mai aperto non ha ancora un «altro» telefono
  if not found or i.telefono_hash is null or i.telefono_hash = tel or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  -- uno alla volta per Partner: valgono i limiti, e due richieste uguali insieme non creano due persone
  perform pg_advisory_xact_lock(hashtext('experience_entra:' || i.proprietario::text));
  if exists (select 1 from public.experience_risposte r where r.invito_id = i.id and r.telefono_hash = tel and r.girato) then
    return jsonb_build_object('stato', 'ok');
  end if;
  if il_nome is null or length(il_nome) > 80 or length(altro) > 80 or (numero is null and altro is null)
     or (numero is not null and (length(numero) > 30 or regexp_replace(numero, '[ ()./-]', '', 'g') !~ '^(\+|00)?[0-9]{6,15}$'))
     or p_consenso is not true or p_versione is distinct from 1 then
    return jsonb_build_object('stato', 'non_valido');
  end if;
  if (select count(*) >= 20 or count(*) filter (where r.creato_il > now() - interval '1 hour') >= 5
        from public.experience_risposte r where r.invito_id = i.id and r.girato)
     or (select count(*) from public.experience_risposte r where r.proprietario = i.proprietario and r.girato
           and r.creato_il > now() - interval '1 day') >= 30 then
    return jsonb_build_object('stato', 'limite');
  end if;
  cifre := public.experience_cifre(numero);
  if cifre <> '' then
    -- prima la persona dell'invito stesso (ha cambiato telefono), poi la più vecchia
    select p.id into persona from public.persone p
     where p.proprietario = i.proprietario and public.experience_cifre(p.contatto) = cifre
     order by (p.id = i.persona_id) desc, p.creato_il limit 1;
    gia := persona is not null;
  end if;
  if persona is null then
    insert into public.persone (proprietario, nome, contatto, social) values (i.proprietario, il_nome, numero, altro) returning id into persona;
  end if;
  insert into public.experience_risposte (proprietario, persona_id, invito_id, telefono_hash, girato, nome_scritto, contatto_scritto,
                                          social_scritto, gia_in_lista, consenso_il, consenso_versione)
  values (i.proprietario, persona, i.id, tel, true, il_nome, numero, altro, gia, now(), p_versione);
  return jsonb_build_object('stato', 'ok');
end;
$$;

create or replace function public.experience_unisci(p_da uuid, p_a uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  da public.persone;
  a  public.persone;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) or p_da is null or p_a is null or p_da = p_a then
    raise exception 'non_autorizzato';
  end if;
  -- le due righe si bloccano sempre nello stesso ordine
  perform 1 from public.persone where id in (p_da, p_a) and proprietario = io order by id for update;
  select * into da from public.persone where id = p_da and proprietario = io;
  if not found then raise exception 'non_autorizzato'; end if;
  select * into a from public.persone where id = p_a and proprietario = io;
  if not found then raise exception 'non_autorizzato'; end if;
  if not exists (select 1 from public.experience_risposte r where r.persona_id = da.id and r.girato and not r.gia_in_lista)
     or da.esito is not null or da.fase <> 'lista' or da.invito_target_id is not null
     or exists (select 1 from public.passi s where s.persona_id = da.id)
     or exists (select 1 from public.ordini o where o.persona_id = da.id) then
    raise exception 'experience_non_si_unisce';
  end if;
  -- da qui la persona è una che c'era già: non si potrà unire a un'altra
  update public.experience_risposte set persona_id = a.id, gia_in_lista = true, visto_il = coalesce(visto_il, now()) where persona_id = da.id;
  update public.experience_inviti set persona_id = a.id where persona_id = da.id;
  insert into public.persone_cerchie (persona_id, cerchia_id, proprietario)
  select a.id, c.cerchia_id, io from public.persone_cerchie c where c.persona_id = da.id
  on conflict (persona_id, cerchia_id) do nothing;
  update public.persone set
    contatto = coalesce(nullif(btrim(a.contatto), ''), da.contatto),
    social = coalesce(nullif(btrim(a.social), ''), da.social),
    origine = coalesce(nullif(btrim(a.origine), ''), da.origine),
    fonte = coalesce(a.fonte, da.fonte),
    compleanno = coalesce(a.compleanno, da.compleanno),
    note = nullif(left(concat_ws(E'\n', nullif(btrim(a.note), ''), nullif(btrim(da.note), '')), 2000), '')
  where id = a.id;
  if a.prossima_data is null and da.prossima_data is not null then
    update public.persone set prossima_data = da.prossima_data, prossima_ora = da.prossima_ora, prossima_per = da.prossima_per, prossima_come = da.prossima_come,
      prossima_nota = da.prossima_nota, prossima_avviso = da.prossima_avviso, prossima_giorno_prima = da.prossima_giorno_prima
    where id = a.id;
  end if;
  delete from public.persone where id = da.id;
end;
$$;

create or replace function public.contatti_scadenze()
returns table (persona_id uuid, proprietario uuid, ultima timestamptz, si_cancella_il timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.proprietario, u.ultima, u.ultima + interval '24 months'
    from public.persone p
    cross join lateral (
      select least(now(), greatest(
               p.creato_il, p.aggiornato_il,
               (select max(greatest(s.creato_il, s.data::timestamptz)) from public.passi s where s.persona_id = p.id),
               (select max(greatest(o.creato_il, o.data::timestamptz)) from public.ordini o where o.persona_id = p.id),
               (select max(greatest(e.creato_il, e.finito_il)) from public.experience_risposte e where e.persona_id = p.id)
             )) as ultima
    ) u
$$;

create or replace function public.pulisci_contatti_scaduti()
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  ids uuid[];
begin
  select coalesce(array_agg(persona_id), '{}') into ids
    from public.contatti_scadenze() where si_cancella_il <= now();
  delete from public.inviti_target where persona_id = any(ids);
  delete from public.persone where id = any(ids);
  -- inviti del Target mai collegati a una persona: 24 mesi dalla creazione o dall'ultima risposta
  delete from public.inviti_target
   where persona_id is null and greatest(creato_il, coalesce(risposto_il, creato_il)) <= now() - interval '24 months';
  return coalesce(array_length(ids, 1), 0);
end;
$$;

drop table if exists public.experience_persone;
drop function if exists public.experience_persone_prima();
