-- ============================================================
-- Growup Team — 081: via il collegamento tra la Lista e gli inviti (10 dicembre 2026, scelta di Stefano)
-- Da oggi si invita solo dalla scheda del Gruppo, con il codice Amway della mappa (app v185), e chi inizia l'attività si
-- segue nel Gruppo («I miei nuovi»), non nella Lista: il collegamento della 080 non serve più. Torna come prima della 080:
-- crea_invito(nome, codice) senza il contatto, niente lista_partner(), niente inviti.persona_id (il collegamento si perde,
-- gli inviti restano). Si può applicare prima o dopo la nuova app: l'app chiama crea_invito con nome e codice, che funziona
-- con tutte e due le versioni.
-- Per rimettere la 080: 081_togli_lista_invito_togli.sql.
-- ============================================================
drop function if exists public.lista_partner();
drop function if exists public.crea_invito(text, text, uuid);
create or replace function public.crea_invito(p_nome text, p_codice_amway text)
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
  insert into public.inviti (codice_hash, creato_da, nome, codice_amway, scade_il)
  values (public.impronta(chiave), io, left(btrim(p_nome), 80), codice, now() + interval '7 days')
  returning * into i;
  return jsonb_build_object('id', i.id, 'codice', chiave, 'scade_il', i.scade_il);
end;
$$;
revoke execute on function public.crea_invito(text, text) from public, anon;
grant execute on function public.crea_invito(text, text) to authenticated;
drop index if exists public.inviti_persona_id;
alter table public.inviti drop column if exists persona_id;
