-- ============================================================
-- Growup Team — per TOGLIERE la 083 («Ha pagato l'iscrizione»). Si incolla nell'SQL Editor di Supabase.
-- I segni «Ha pagato l'iscrizione» si perdono: per tutti torna il conteggio dei 30 giorni dalla mappa.
-- primo_ordine_esito torna quella della 073. Dopo, l'app deve tornare alla versione di prima (Revert della PR).
-- ============================================================
create or replace function public.primo_ordine_esito(p_partner uuid, p_oggi date default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  isc    date;
  o      public.primi_ordini;
  giorni int := coalesce((select giorni_scadenza from public.stage_requirements where chiave = 'primo_ordine'), 30);
  minimo numeric := coalesce((select vp_personali from public.stage_requirements where chiave = 'primo_ordine'), 50);
  oggi   date := coalesce(p_oggi, (now() at time zone 'Europe/Rome')::date);
begin
  select data_iscrizione into isc from public.partners where id = p_partner;
  if isc is null then
    return null;
  end if;
  select * into o from public.primi_ordini where partner_id = p_partner;
  if found and public.giorno_primo_ordine(o.mese, o.dati_al) - isc <= giorni then
    return case when o.vpp >= minimo then 'promozione' else 'sotto' end;
  end if;
  return case when oggi - isc > giorni or found then 'non_fatto' else 'attesa' end;
end;
$$;
revoke execute on function public.primo_ordine_esito(uuid, date) from public, anon, authenticated;
drop table if exists public.iscrizioni_pagate;
