-- ============================================================
-- Growup Team — 093: Experience, la scheda della persona (24 dicembre 2026, fase 7 del piano di Stefano)
-- * Le risposte alle 6 domande si leggono: solo il proprietario (la regola della 090 non cambia, si aggiungono tre colonne).
-- * experience_unisci(da, a): «È una persona che ho già in lista». Vale solo per chi è arrivato dal link girato come persona nuova e
--   non ha ancora passi, ordini, un esito o un invito del Target: resta la scheda «a», con risposte, consenso e inviti di «da».
--   Di «a» si riempiono solo i campi vuoti; le note di «da» vanno in fondo; l'agenda passa solo se «a» non ne ha; le cerchie si
--   sommano. Poi «da» si cancella. Tutte e due le persone devono essere di chi chiama.
-- SOLO COSE NUOVE: tre colonne leggibili e una funzione. Per toglierla: 093_experience_scheda_togli.sql.
-- ============================================================

grant select (risposte, versione, consenso_versione) on public.experience_risposte to authenticated;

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
revoke execute on function public.experience_unisci(uuid, uuid) from public, anon, authenticated;
grant execute on function public.experience_unisci(uuid, uuid) to authenticated;
