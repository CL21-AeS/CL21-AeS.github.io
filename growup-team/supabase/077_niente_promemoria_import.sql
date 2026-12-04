-- ============================================================
-- Growup Team — 077: nessun promemoria di import nella notifica del mattino (4 dicembre 2026, punto 4 di Stefano)
-- Il promemoria dell'import ora è uno solo e lo vede solo l'admin, nell'app: «! Manca la mappa di chiusura di …: importala
-- quando puoi», finché per il mese appena chiuso manca la mappa di chiusura (076). Gli altri partner non vedono nessun
-- promemoria di import. Quindi dalla notifica «Growup · oggi» si toglie la frase «il report mappe ha N giorni» (039), per
-- tutti; le altre parti restano come nella 075 (persone e clienti da sentire, Seguimi, VP che mancano all'obiettivo).
-- Solo «create or replace» con la stessa firma. Per toglierla: rilanciare la parte della notifica di 075_senza_termine.sql.
-- ============================================================

-- ---- Cosa inviare (solo per il server): il riepilogo del mattino, gli avvisi degli appuntamenti, gli eventi ----
create or replace function public.notifiche_da_inviare(p_ora timestamptz default now())
returns table (telefono_id uuid, partner_id uuid, chiave text, endpoint text, p256dh text, auth text,
               titolo text, corpo text, url text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  locale    timestamp := p_ora at time zone 'Europe/Rome';
  oggi      date := locale::date;
  mesi      text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre',
                            'novembre','dicembre'];
  fine_mese date := (date_trunc('month', oggi) + interval '1 month - 1 day')::date;
begin
  /* il riepilogo del mattino: dalle 8:30 alle 8:34 (069: con il pianificatore ogni 5 minuti c'è un solo giro in questa
     finestra; in più notifiche_inviate impedisce di mandarlo due volte) */
  if locale::time >= time '08:30' and locale::time < time '08:35' then
    return query
    with chi as (
      select distinct t.partner_id as id from public.notifiche_telefoni t
       where not exists (select 1 from public.notifiche_inviate i
                          where i.partner_id = t.partner_id and i.chiave = 'mattino-' || oggi)
    ),
    vp as (
      select c.id,
             g.obiettivo_vp - n.vpp as manca,
             (n.dati_al at time zone 'Europe/Rome')::date as mappa_del
        from chi c
        join public.numeri_mese n on n.partner_id = c.id and n.mese = date_trunc('month', oggi)::date
        join public.monthly_goals g on g.partner_id = c.id and g.mese = date_trunc('month', oggi)::date
    ),
    parti as (
      select c.id,
             array_remove(array[
               case when coalesce(pv.persone, 0) = 1 then '1 persona da risentire'
                    when coalesce(pv.persone, 0) > 1 then pv.persone || ' persone da risentire' end,
               case when coalesce(pv.clienti, 0) = 1 then '1 cliente da sentire'
                    when coalesce(pv.clienti, 0) > 1 then pv.clienti || ' clienti da sentire' end,
               case when pv.seguimi then 'le azioni del Seguimi sono pronte' end,
               case when coalesce(v.manca, 0) > 0 and oggi > fine_mese - 5
                    then 'mancano ' || replace(rtrim(to_char(v.manca, 'FM999990.99'), '.'), '.', ',')
                         || ' VP al tuo obiettivo (mappa '
                         || case extract(day from v.mappa_del)::int when 1 then 'del 1°' when 8 then 'dell''8' when 11 then 'dell''11'
                                 else 'del ' || extract(day from v.mappa_del)::int end
                         || ' ' || mesi[extract(month from v.mappa_del)::int] || ')' end
             ], null) as p
        from chi c
        left join public.notifiche_previste pv on pv.partner_id = c.id and pv.giorno = oggi
        left join vp v on v.id = c.id
    )
    select t.id, t.partner_id, 'mattino-' || oggi, t.endpoint, t.p256dh, t.auth,
           'Growup · oggi', array_to_string(x.p, ' · '), './'
      from parti x join public.notifiche_telefoni t on t.partner_id = x.id
     where cardinality(x.p) > 0
     order by t.partner_id;
  end if;

  /* 069: gli avvisi degli appuntamenti con l'ora (Lista, Clienti, incontro con lo sponsor).
     «alle» è l'orario dell'avviso (ora italiana): parte nel primo giro da quell'orario a 5 minuti dopo, mai prima, una
     volta sola (notifiche_inviate), e solo se a quell'orario l'appuntamento era già salvato così («dal»).
     La chiave dell'avviso a 30 minuti resta quella di prima (040): un avviso già partito non riparte. */
  return query
  with app as (
    select p.id, p.proprietario as chi, p.esito, p.prossima_per as per, p.prossima_data as giorno, p.prossima_ora as ora,
           coalesce(p.prossima_avviso, 30) as anticipo, p.prossima_giorno_prima as ieri_ok, p.prossima_avviso_dal as dal
      from public.persone p
     where p.prossima_ora is not null and p.prossima_data between oggi - 1 and oggi + 8
  ),
  avvisi as (
    select a.chi, a.giorno, a.ora,
           'passo-' || a.id || '-' || a.giorno || '-' || to_char(a.ora, 'HH24:MI')
             || case when a.anticipo <> 30 then '-' || a.anticipo else '' end as k,
           (a.giorno + a.ora) - make_interval(mins => a.anticipo) as alle, a.dal,
           case when a.anticipo = 0 then 'È l''ora del tuo appuntamento. Tocca per aprire la sua scheda.'
                when a.esito = 'cliente' then 'Hai un passo da fare con un tuo cliente. Tocca per aprire la sua scheda.'
                else 'Hai un passo da fare con una persona della tua Lista. Tocca per aprire la sua scheda.' end as testo,
           './?apri=' || case when a.esito = 'cliente' then 'cliente' else 'contatto' end || '&id=' || a.id as dove
      from app a
     where a.anticipo >= 0
    union all
    /* il secondo avviso, solo per il piano: il giorno prima alla stessa ora (mai se l'avviso scelto è già il giorno prima) */
    select a.chi, a.giorno, a.ora,
           'piano-ieri-' || a.id || '-' || a.giorno || '-' || to_char(a.ora, 'HH24:MI'),
           (a.giorno + a.ora) - interval '1 day', a.dal,
           'Domani hai un piano: conferma l''appuntamento.',
           './?apri=' || case when a.esito = 'cliente' then 'cliente' else 'contatto' end || '&id=' || a.id
      from app a
     where a.per = 'piano' and a.ieri_ok and a.anticipo <> 1440
    union all
    /* l'incontro con lo sponsor (percorso di partenza): solo il partner stesso */
    select p.id, p.incontro_sponsor, p.incontro_sponsor_ora,
           'incontro-' || p.id || '-' || p.incontro_sponsor || '-' || to_char(p.incontro_sponsor_ora, 'HH24:MI')
             || '-' || coalesce(p.incontro_avviso, 30),
           (p.incontro_sponsor + p.incontro_sponsor_ora) - make_interval(mins => coalesce(p.incontro_avviso, 30)),
           p.incontro_avviso_dal,
           case when coalesce(p.incontro_avviso, 30) = 0 then 'È l''ora del tuo appuntamento. Tocca per aprire il percorso.'
                else 'Hai l''incontro con il tuo sponsor. Tocca per aprire il percorso.' end,
           './?apri=incontro'
      from public.partners p
     where p.incontro_sponsor_ora is not null and p.incontro_sponsor between oggi - 1 and oggi + 8
       and coalesce(p.incontro_avviso, 30) >= 0
  )
  select t.id, t.partner_id, v.k, t.endpoint, t.p256dh, t.auth,
         public.titolo_avviso(v.giorno, v.ora, oggi), v.testo, v.dove
    from avvisi v
    join public.notifiche_telefoni t on t.partner_id = v.chi
   where v.alle <= locale and v.alle >= locale - interval '5 minutes'
     and (v.dal is null or (v.alle at time zone 'Europe/Rome') >= v.dal)
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = v.chi and i.chiave = v.k)
   order by t.partner_id;

  /* 041: gli avvisi degli eventi (inviti usati, persone messe al loro posto), al primo giro dopo l'evento */
  return query
  select t.id, t.partner_id, 'evento-' || e.chiave, t.endpoint, t.p256dh, t.auth, e.titolo, e.corpo, e.url
    from public.notifiche_eventi e
    join public.notifiche_telefoni t on t.partner_id = e.partner_id
   where e.creato_il > p_ora - interval '2 days'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = e.partner_id
                      and i.chiave = 'evento-' || e.chiave)
   order by t.partner_id;
end;
$$;
revoke execute on function public.notifiche_da_inviare(timestamptz) from public, anon, authenticated;
grant execute on function public.notifiche_da_inviare(timestamptz) to service_role;
