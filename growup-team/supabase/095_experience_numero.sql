-- ============================================================
-- Growup Team — 095: Experience, il numero del Partner e il segno nel QR (25 dicembre 2026, passo 10.3 del piano di Stefano)
-- «Scambiamoci il numero» compare solo sul primo telefono arrivato inquadrando il QR: lo decide il database.
-- * experience_inviti.numero: il numero WhatsApp del Partner (solo cifre, con il prefisso), scritto a mano sul suo telefono come la firma.
--   Vuoto: niente numero. Ogni invito conserva il suo.
-- * experience_inviti.segno: 16 caratteri casuali, diversi per ogni invito. Sta solo nel QR, mai nel link.
-- * experience_inviti.dal_qr: il primo telefono è arrivato dal QR.
-- * experience_apri(codice, telefono, segno): il numero va solo al primo telefono, e solo se è arrivato con il segno giusto; poi lo riceve
--   anche riaprendo dal link. Un altro telefono, o chi apre il link, non lo riceve mai. Senza segno la risposta è quella di prima.
-- * experience_riapri («L'ho aperto io»): anche dal_qr riparte da capo.
-- * experience_numero(vecchio, nuovo): cambiando o togliendo il numero, cambia negli inviti già fatti con quello. Solo i propri.
-- * numero e segno li legge solo il proprietario (RLS della 089); non entrano in copia_dati.
-- Per toglierla: 095_experience_numero_togli.sql.
-- ============================================================

alter table public.experience_inviti add column if not exists numero text;
alter table public.experience_inviti drop constraint if exists experience_inviti_numero_check;
alter table public.experience_inviti add constraint experience_inviti_numero_check check (numero ~ '^[1-9][0-9]{7,14}$');
alter table public.experience_inviti add column if not exists segno text not null default left(public.nuova_chiave_segreta(), 12) || right(public.nuova_chiave_segreta(), 4);
alter table public.experience_inviti drop constraint if exists experience_inviti_segno_check;
alter table public.experience_inviti add constraint experience_inviti_segno_check check (segno ~ '^[0-9a-f]{16}$');
alter table public.experience_inviti add column if not exists dal_qr boolean not null default false;
grant select (numero, segno) on public.experience_inviti to authenticated;

-- le due funzioni cambiano parametri: quelle vecchie si tolgono, altrimenti ce ne sarebbero due con lo stesso nome. Chi le chiama senza il
-- parametro nuovo (l'app e la pagina di prima) continua a funzionare
drop function if exists public.experience_apri(text, text);
drop function if exists public.experience_crea(uuid, text, text);

-- ---- Per la landing: aprire l'invito ----
create or replace function public.experience_apri(p_codice text, p_telefono text, p_segno text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i       public.experience_inviti;
  tel     text;
  entrato boolean;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  select * into i from public.experience_inviti where codice = p_codice;
  if not found or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  entrato := exists (select 1 from public.experience_risposte r where r.invito_id = i.id and r.telefono_hash = tel and r.girato);
  -- chi è già entrato dal link girato non diventa mai «il primo», neanche dopo «L'ho aperto io»
  if i.telefono_hash is null and not entrato then
    -- due telefoni insieme: ne passa uno solo, l'altro trova già il posto preso
    update public.experience_inviti set telefono_hash = tel, aperto_il = now() where id = i.id and telefono_hash is null;
    select * into i from public.experience_inviti where id = i.id;
  end if;
  -- dal QR: solo il primo telefono, solo con il segno giusto. Si ricorda, così riaprendo dal link nella chat resta vero
  if i.telefono_hash = tel and not i.dal_qr and p_segno = i.segno then
    update public.experience_inviti set dal_qr = true where id = i.id and telefono_hash = tel returning * into i;
    if not found then
      return jsonb_build_object('stato', 'sconosciuto');   -- «L'ho aperto io» nello stesso istante: riaprendo si ricomincia
    end if;
  end if;
  if i.telefono_hash is distinct from tel then
    return jsonb_build_object('stato', 'altro', 'firma', i.firma, 'entrato', entrato);
  end if;
  return jsonb_build_object('stato', 'primo', 'saluto', i.saluto, 'firma', i.firma)
         || case when i.dal_qr and i.numero is not null then jsonb_build_object('numero', i.numero) else '{}'::jsonb end;
end;
$$;

-- ---- Creare l'invito, con il numero se c'è ----
create or replace function public.experience_crea(p_persona uuid, p_nome text, p_firma text, p_numero text default null)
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
  if p_numero is not null and p_numero !~ '^[1-9][0-9]{7,14}$' then
    raise exception 'numero_non_valido';
  end if;
  -- uno alla volta per Partner: il limite e «un invito per persona» valgono anche con due richieste insieme
  perform pg_advisory_xact_lock(hashtext('experience_crea:' || io::text));
  if p_persona is not null then
    select p.id, p.nome into persona, il_nome from public.experience_persone p where p.id = p_persona and p.proprietario = io;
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
    insert into public.experience_persone (proprietario, nome) values (io, il_nome) returning id into persona;
  end if;
  insert into public.experience_inviti (proprietario, persona_id, codice, saluto, firma, numero)
  values (io, persona, public.nuova_chiave_segreta(), left((regexp_split_to_array(btrim(il_nome), '\s+'))[1], 40), btrim(p_firma), p_numero)
  returning id into invito;
  return invito;
end;
$$;

-- ---- «L'ho aperto io» ----
create or replace function public.experience_riapri(p_invito uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  perform 1 from public.experience_inviti where id = p_invito and proprietario = io for update;
  if not found then
    raise exception 'non_autorizzato';
  end if;
  if exists (select 1 from public.experience_risposte r where r.invito_id = p_invito and not r.girato) then
    raise exception 'experience_ha_risposto';
  end if;
  update public.experience_inviti set telefono_hash = null, aperto_il = null, dal_qr = false where id = p_invito;
end;
$$;

-- ---- Il numero cambiato o tolto: vale anche per gli inviti già fatti con quello ----
create or replace function public.experience_numero(p_vecchio text, p_nuovo text)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  if p_nuovo is not null and p_nuovo !~ '^[1-9][0-9]{7,14}$' then
    raise exception 'numero_non_valido';
  end if;
  update public.experience_inviti set numero = p_nuovo where proprietario = io and numero = p_vecchio;
end;
$$;

revoke execute on function public.experience_apri(text, text, text), public.experience_crea(uuid, text, text, text),
  public.experience_riapri(uuid), public.experience_numero(text, text) from public, anon, authenticated;
grant execute on function public.experience_apri(text, text, text) to anon;
grant execute on function public.experience_crea(uuid, text, text, text), public.experience_riapri(uuid),
  public.experience_numero(text, text) to authenticated;
