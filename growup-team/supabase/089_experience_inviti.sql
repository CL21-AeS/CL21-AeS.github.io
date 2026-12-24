-- ============================================================
-- Growup Team — 089: Experience, gli inviti (24 dicembre 2026, fase 3 del piano di Stefano)
-- Il Partner scrive un nome: la persona entra nella sua Lista e nasce un invito con un codice casuale (32 caratteri), lo stesso
-- per il QR e per il link. Il codice resta leggibile, solo dal proprietario, perché QR e link si devono poter rivedere (gli
-- inviti in Growup della 041 invece conservano solo l'impronta).
-- * Una persona ha un invito solo: chiedendone un altro si riapre quello.
-- * saluto: come la pagina saluterà («Ciao Massimo!»), la prima parola del nome, modificabile. firma: «Un invito da …», scelta
--   sul telefono di chi invita, resta quella dell'invito.
-- * experience_inviato: al primo tocco su WhatsApp, Condividi, Copia o «Fatto» segna la data e, solo se la persona era ancora
--   «In lista», il passo Contatto («Experience»), una volta sola: conta nei contatti della settimana (passi_prima, 020).
-- * Al massimo 30 inviti al giorno per Partner. Ogni funzione controlla experience_abilitato (088).
-- * Tolta la persona dalla Lista (a mano o dopo 24 mesi, 055) l'invito si cancella con lei: un invito senza persona non esiste.
-- * Righe solo del proprietario: né sponsor, né upline, né admin; non entrano in copia_dati.
-- SOLO COSE NUOVE: una tabella e due funzioni. Per toglierla: 089_experience_inviti_togli.sql.
-- ============================================================

create table if not exists public.experience_inviti (
  id           uuid primary key default gen_random_uuid(),
  proprietario uuid not null references public.partners(id) on delete cascade,
  persona_id   uuid not null references public.persone(id) on delete cascade,
  codice       text not null unique check (codice ~ '^[0-9a-f]{32}$'),
  saluto       text not null check (length(btrim(saluto)) between 1 and 40),
  firma        text not null check (length(btrim(firma)) between 1 and 40),
  creato_il    timestamptz not null default now(),
  inviato_il   timestamptz
);
create index if not exists experience_inviti_proprietario on public.experience_inviti (proprietario, creato_il);
create index if not exists experience_inviti_persona on public.experience_inviti (persona_id);

alter table public.experience_inviti enable row level security;
revoke all on public.experience_inviti from public, anon, authenticated;
-- colonne una per una: quelle delle prossime fasi non si leggono finché non lo si decide
grant select (id, persona_id, codice, saluto, firma, creato_il, inviato_il) on public.experience_inviti to authenticated;
grant update (saluto) on public.experience_inviti to authenticated;
drop policy if exists experience_inviti_leggo on public.experience_inviti;
create policy experience_inviti_leggo on public.experience_inviti for select to authenticated
  using (proprietario = public.my_partner_id());
drop policy if exists experience_inviti_saluto on public.experience_inviti;
create policy experience_inviti_saluto on public.experience_inviti for update to authenticated
  using (proprietario = public.my_partner_id() and public.experience_attiva())
  with check (proprietario = public.my_partner_id() and public.experience_attiva());

-- ---- Creare l'invito: per una persona nuova (p_nome) o per una che è già nella mia Lista (p_persona) ----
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

-- ---- L'invito è partito (o è stato mostrato): la data e, se serve, il passo Contatto ----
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

revoke execute on function public.experience_crea(uuid, text, text), public.experience_inviato(uuid) from public, anon, authenticated;
grant execute on function public.experience_crea(uuid, text, text), public.experience_inviato(uuid) to authenticated;
