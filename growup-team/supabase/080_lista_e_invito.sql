-- ============================================================
-- Growup Team — 080: il contatto della Lista resta collegato al suo invito (10 dicembre 2026, punto 3 di Stefano)
-- «Invitalo in Growup» dalla scheda di un contatto della Lista crea un invito che ricorda da quale contatto parte
-- (inviti.persona_id). Così il contatto prende il codice Amway che lo sponsor scrive in Invita, senza campi nuovi da compilare.
-- Regole di Stefano:
-- * il collegamento resta anche se l'invito scade, viene annullato o rigenerato; se dal contatto si fa un invito nuovo con un
--   codice diverso, vale l'ultimo;
-- * la data di iscrizione si dà solo se quel codice è di una persona della propria downline nella mappa (vedo, mai sé stessi):
--   mai upline o altre linee, e un codice fuori dalla propria struttura non dice niente;
-- * la Lista resta privata: persona_id non si legge dal telefono (nessun permesso sulla colonna) e lista_partner() dà solo
--   i contatti di chi chiama; l'upline non vede mai il contatto né il collegamento.
-- SOLO COSE NUOVE: una colonna (vuota per gli inviti di prima), la funzione crea_invito con un parametro in più (facoltativo),
-- una funzione nuova. Per toglierla: 080_lista_e_invito_togli.sql.
-- ============================================================

alter table public.inviti add column if not exists persona_id uuid references public.persone(id) on delete set null;
create index if not exists inviti_persona_id on public.inviti (persona_id);
-- nessun grant su persona_id: il collegamento si legge solo con lista_partner()

drop function if exists public.crea_invito(text, text);
create or replace function public.crea_invito(p_nome text, p_codice_amway text, p_persona uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  me     public.partners;
  codice text := nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '');
  chiave text := public.nuova_chiave_segreta();
  i      public.inviti;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  -- 080: la persona della Lista da cui parte l'invito, solo una delle proprie
  if p_persona is not null and not exists (select 1 from public.persone where id = p_persona and proprietario = io) then
    raise exception 'non_autorizzato';
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if codice is null then
    raise exception 'codice_amway_mancante';
  end if;
  if codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  if exists (select 1 from public.codici_tolti where codice_amway = codice) then
    raise exception 'codice_tolto';
  end if;
  if exists (select 1 from public.partners where codice_amway = codice and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;
  -- già nella mappa: l'invito lo crea solo chi le sta sopra
  if exists (select 1 from public.partners where codice_amway = codice and stato = 'gestito')
     and not exists (select 1 from public.partners x where x.codice_amway = codice and x.stato = 'gestito'
                      and x.id <> io and public.is_in_downline(x.id)) then
    raise exception 'codice_amway_altra_linea';
  end if;
  if (select count(*) from public.inviti where creato_da = io and usato_il is null and annullato_il is null
        and scade_il > now()) >= 50 then
    raise exception 'troppi_inviti';
  end if;
  insert into public.inviti (codice_hash, creato_da, nome, codice_amway, scade_il, persona_id)
  values (public.impronta(chiave), io, left(btrim(p_nome), 80), codice, now() + interval '7 days', p_persona)
  returning * into i;
  return jsonb_build_object('id', i.id, 'codice', chiave, 'scade_il', i.scade_il);
end;
$$;

revoke execute on function public.crea_invito(text, text, uuid) from public, anon;
grant execute on function public.crea_invito(text, text, uuid) to authenticated;

-- ---- I contatti della mia Lista che sono partner nella mia downline: la data di iscrizione della mappa ----
-- Per ogni mio contatto con un mio invito collegato: il codice Amway dell'ultimo invito (anche scaduto, annullato o usato);
-- se quel codice è di una persona che vedo nella mia downline (vedo, mai io) e che è in una mappa, il suo id e la sua data di
-- iscrizione (solo dalla mappa, 079). Un codice fuori dalla mia struttura non dà nessuna riga.
create or replace function public.lista_partner()
returns table (persona_id uuid, partner_id uuid, data_iscrizione date)
language sql
stable
security definer
set search_path = public
as $$
  with ultimo as (
    select distinct on (i.persona_id) i.persona_id, i.codice_amway
      from public.inviti i
      join public.persone x on x.id = i.persona_id and x.proprietario = public.my_partner_id()
     where i.creato_da = public.my_partner_id()
     order by i.persona_id, i.creato_il desc, i.id desc
  )
  select u.persona_id, p.id, p.data_iscrizione
    from ultimo u
    join lateral (
      select y.id, y.data_iscrizione from public.partners y
       where y.codice_amway = u.codice_amway and y.id <> public.my_partner_id() and y.mappa_mese is not null
         and public.vedo(y.id)
       order by (y.stato <> 'gestito') desc, y.id
       limit 1) p on true
$$;
revoke execute on function public.lista_partner() from public, anon;
grant execute on function public.lista_partner() to authenticated;
